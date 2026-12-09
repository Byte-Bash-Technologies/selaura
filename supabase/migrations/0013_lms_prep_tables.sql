begin;

-- ============================================================
-- 0013_lms_prep_tables.sql (generated)
-- lms: 53 tables | prep: 46 tables
-- ============================================================

-- ---------- lms tables (53) ----------

CREATE TABLE lms.article_feedback (
    id uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
    user_id uuid NOT NULL,
    article_title text NOT NULL,
    is_helpful boolean NOT NULL,
    comments text,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE lms.assessment_responses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    institution_id uuid NOT NULL,
    assessment_id uuid NOT NULL,
    student_id uuid NOT NULL,
    answers jsonb DEFAULT '[]'::jsonb NOT NULL,
    score integer,
    completed_at timestamp with time zone DEFAULT now()
);

CREATE TABLE lms.assessments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    institution_id uuid NOT NULL,
    subject_id uuid NOT NULL,
    teacher_id uuid NOT NULL,
    topic_name text NOT NULL,
    unit_id text NOT NULL,
    flashcards jsonb DEFAULT '[]'::jsonb NOT NULL,
    status text DEFAULT 'draft'::text,
    created_at timestamp with time zone DEFAULT now(),
    scheduled_at timestamp with time zone,
    summary jsonb,
    study_flashcards jsonb,
    CONSTRAINT assessments_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'published'::text, 'scheduled'::text, 'closed'::text])))
);

CREATE TABLE lms.assignment_attachments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    assignment_id uuid NOT NULL,
    file_url text NOT NULL,
    file_name text NOT NULL,
    file_type text NOT NULL,
    file_size bigint DEFAULT 0 NOT NULL,
    uploaded_by uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    storage_path text NOT NULL,
    CONSTRAINT assignment_attachments_file_size_check CHECK ((file_size <= 52428800))
);

CREATE TABLE lms.assignment_submission_attachments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    submission_id uuid NOT NULL,
    attempt_number integer NOT NULL,
    file_url text NOT NULL,
    storage_path text NOT NULL,
    file_name text NOT NULL,
    file_type text NOT NULL,
    file_size bigint NOT NULL,
    uploaded_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT assignment_submission_attachments_attempt_number_check CHECK (((attempt_number >= 1) AND (attempt_number <= 3))),
    CONSTRAINT assignment_submission_attachments_file_size_check CHECK (((file_size >= 1) AND (file_size <= 52428800)))
);

CREATE TABLE lms.assignment_submissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    institution_id uuid NOT NULL,
    assignment_id uuid NOT NULL,
    student_id uuid NOT NULL,
    text_content text,
    teacher_comment text,
    submitted_at timestamp with time zone DEFAULT now() NOT NULL,
    status text DEFAULT 'submitted'::text NOT NULL,
    score numeric,
    current_attempt integer DEFAULT 1 NOT NULL,
    is_late boolean DEFAULT false NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    graded_at timestamp with time zone,
    graded_by uuid,
    CONSTRAINT assignment_submissions_current_attempt_check CHECK (((current_attempt >= 1) AND (current_attempt <= 3))),
    CONSTRAINT assignment_submissions_score_check CHECK (((score IS NULL) OR (score >= (0)::numeric))),
    CONSTRAINT assignment_submissions_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'submitted'::text, 'graded'::text, 'returned_for_resubmission'::text])))
);

CREATE TABLE lms.assignments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    institution_id uuid NOT NULL,
    subject_id uuid NOT NULL,
    teacher_id uuid NOT NULL,
    title text NOT NULL,
    description text,
    due_date timestamp with time zone,
    status text DEFAULT 'draft'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    assignment_type text DEFAULT 'theory'::text NOT NULL,
    instructions text,
    learning_outcomes jsonb DEFAULT '[]'::jsonb,
    questions jsonb DEFAULT '[]'::jsonb,
    version_number integer DEFAULT 1 NOT NULL,
    original_assignment_id uuid,
    schedule_publish_date timestamp with time zone,
    late_submission_deadline timestamp with time zone,
    total_marks integer DEFAULT 100 NOT NULL,
    difficulty text DEFAULT 'medium'::text NOT NULL,
    section text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    max_attempts integer DEFAULT 3 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by uuid,
    pre_delete_status text,
    purge_after timestamp with time zone,
    CONSTRAINT assignments_assignment_type_check CHECK ((assignment_type = ANY (ARRAY['theory'::text, 'case_study'::text, 'research'::text, 'file_upload'::text, 'project'::text]))),
    CONSTRAINT assignments_difficulty_check CHECK ((difficulty = ANY (ARRAY['easy'::text, 'medium'::text, 'hard'::text, 'mixed'::text]))),
    CONSTRAINT assignments_late_deadline_check CHECK (((late_submission_deadline IS NULL) OR (due_date IS NULL) OR (late_submission_deadline >= due_date))),
    CONSTRAINT assignments_lo_array_check CHECK (((learning_outcomes IS NULL) OR (jsonb_typeof(learning_outcomes) = 'array'::text))),
    CONSTRAINT assignments_max_attempts_check CHECK (((max_attempts >= 1) AND (max_attempts <= 3))),
    CONSTRAINT assignments_questions_array_check CHECK (((questions IS NULL) OR (jsonb_typeof(questions) = 'array'::text))),
    CONSTRAINT assignments_schedule_date_check CHECK (((schedule_publish_date IS NULL) OR (due_date IS NULL) OR (schedule_publish_date <= due_date))),
    CONSTRAINT assignments_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'approved'::text, 'scheduled'::text, 'active'::text, 'submission_closed'::text, 'archived'::text]))),
    CONSTRAINT assignments_total_marks_check CHECK ((total_marks > 0))
);

CREATE TABLE lms.chat_attachments (
    id uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
    message_id uuid NOT NULL,
    file_url text NOT NULL,
    file_name text NOT NULL,
    file_type character varying(100),
    file_size bigint,
    uploaded_at timestamp with time zone DEFAULT now()
);

CREATE TABLE lms.chat_message_reactions (
    id uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
    message_id uuid NOT NULL,
    user_id uuid NOT NULL,
    emoji character varying(20) NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE lms.chat_message_reads (
    id uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
    message_id uuid NOT NULL,
    user_id uuid NOT NULL,
    read_at timestamp with time zone DEFAULT now()
);

CREATE TABLE lms.chat_message_stars (
    message_id uuid NOT NULL,
    user_id uuid NOT NULL,
    class_id uuid,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now())
);

CREATE TABLE lms.chat_messages (
    id uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
    class_id uuid NOT NULL,
    sender_id uuid NOT NULL,
    content text NOT NULL,
    message_type character varying(50) DEFAULT 'TEXT'::character varying NOT NULL,
    reply_to_id uuid,
    is_pinned boolean DEFAULT false,
    is_deleted boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    pinned_until timestamp with time zone,
    CONSTRAINT chat_messages_message_type_check CHECK (((message_type)::text = ANY ((ARRAY['TEXT'::character varying, 'IMAGE'::character varying, 'FILE'::character varying, 'POLL'::character varying])::text[])))
);

CREATE TABLE lms.chat_poll_options (
    id uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
    poll_id uuid NOT NULL,
    option_text text NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE lms.chat_poll_votes (
    id uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
    poll_option_id uuid NOT NULL,
    user_id uuid NOT NULL,
    voted_at timestamp with time zone DEFAULT now()
);

CREATE TABLE lms.chat_polls (
    id uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
    message_id uuid NOT NULL,
    question text NOT NULL,
    expires_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE lms.chat_presence (
    class_id uuid NOT NULL,
    user_id uuid NOT NULL,
    user_name text NOT NULL,
    is_typing boolean DEFAULT false NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE lms.chat_read_receipts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    message_id uuid NOT NULL,
    user_id uuid NOT NULL,
    class_id uuid NOT NULL,
    read_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE lms.class_posts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    class_id uuid NOT NULL,
    teacher_id uuid NOT NULL,
    type text NOT NULL,
    title text NOT NULL,
    content text NOT NULL,
    allow_comments boolean DEFAULT true,
    is_pinned boolean DEFAULT false,
    scheduled_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    unit_id uuid,
    due_date timestamp with time zone,
    semester text,
    section text,
    CONSTRAINT class_posts_type_check CHECK ((type = ANY (ARRAY['ANNOUNCEMENT'::text, 'STUDY_MATERIAL'::text, 'REMINDER'::text, 'POLL'::text, 'QUESTION_OF_DAY'::text])))
);

CREATE TABLE lms.class_resources (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    class_id uuid NOT NULL,
    title text NOT NULL,
    description text,
    file_url text NOT NULL,
    type text,
    is_pinned boolean DEFAULT false,
    uploaded_by uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    file_name text,
    storage_path text,
    mime_type text,
    file_size bigint
);

CREATE TABLE lms.exam_prep_tasks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    timetable_id uuid NOT NULL,
    unit_id uuid,
    topic_id uuid,
    title text NOT NULL,
    chapter_name text,
    topic_name text,
    scheduled_date date NOT NULL,
    estimated_minutes integer DEFAULT 30 NOT NULL,
    sequence_order integer DEFAULT 0 NOT NULL,
    learning_content jsonb DEFAULT '{}'::jsonb,
    quick_revision_data jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    node_type text DEFAULT 'study'::text,
    quiz_data jsonb,
    sub_topics jsonb,
    importance text DEFAULT 'HIGH'::text,
    marks_weightage integer DEFAULT 10
);

CREATE TABLE lms.exam_resources (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exam_space_id uuid NOT NULL,
    title text NOT NULL,
    description text,
    file_url text NOT NULL,
    type text,
    uploaded_by uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    file_name text,
    storage_path text,
    mime_type text,
    file_size bigint
);

CREATE TABLE lms.exam_spaces (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    class_id uuid NOT NULL,
    title text NOT NULL,
    description text,
    exam_date timestamp with time zone NOT NULL,
    created_by uuid NOT NULL,
    is_archived boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE lms.exam_student_stats (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    timetable_id uuid NOT NULL,
    total_xp integer DEFAULT 0,
    current_streak integer DEFAULT 0,
    longest_streak integer DEFAULT 0,
    last_activity_date date,
    learning_progress_pct integer DEFAULT 0,
    revision_progress_pct integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE lms.exam_submissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    institution_id uuid NOT NULL,
    exam_id uuid NOT NULL,
    student_id uuid NOT NULL,
    answers jsonb DEFAULT '[]'::jsonb,
    tab_switch_log jsonb DEFAULT '[]'::jsonb,
    started_at timestamp with time zone,
    submitted_at timestamp with time zone,
    auto_submitted boolean DEFAULT false,
    status text DEFAULT 'in_progress'::text,
    CONSTRAINT exam_submissions_status_check CHECK ((status = ANY (ARRAY['in_progress'::text, 'submitted'::text])))
);

CREATE TABLE lms.exam_timetables (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    class_id uuid NOT NULL,
    title text NOT NULL,
    exam_date timestamp with time zone NOT NULL,
    prep_start_date timestamp with time zone NOT NULL,
    syllabus_version_id uuid,
    status text DEFAULT 'draft'::text NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT exam_timetables_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'published'::text, 'archived'::text])))
);

CREATE TABLE lms.exam_topic_attachments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exam_topic_id uuid NOT NULL,
    file_url text NOT NULL,
    file_name text NOT NULL,
    file_type text,
    file_size bigint DEFAULT 0,
    uploaded_by uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE lms.exam_topic_sources (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exam_topic_id uuid NOT NULL,
    source_type text NOT NULL,
    source_id uuid,
    source_title text,
    created_by uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT exam_topic_sources_source_type_check CHECK ((source_type = ANY (ARRAY['NOTE'::text, 'ASSIGNMENT'::text, 'ASSESSMENT'::text, 'QUESTION'::text, 'MANUAL'::text])))
);

CREATE TABLE lms.exam_topic_weightage (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exam_topic_id uuid NOT NULL,
    importance text DEFAULT 'MEDIUM'::text,
    reinforcement_count integer DEFAULT 0,
    last_updated timestamp with time zone DEFAULT now(),
    CONSTRAINT exam_topic_weightage_importance_check CHECK ((importance = ANY (ARRAY['LOW'::text, 'MEDIUM'::text, 'HIGH'::text, 'VERY_HIGH'::text])))
);

CREATE TABLE lms.exam_topics (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exam_space_id uuid NOT NULL,
    title text NOT NULL,
    description text,
    source_type text,
    source_id uuid,
    is_manual boolean DEFAULT false,
    created_by uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    source_title text,
    source_summary text,
    reinforcement_count integer DEFAULT 0 NOT NULL,
    CONSTRAINT exam_topics_source_type_check CHECK ((source_type = ANY (ARRAY['NOTE'::text, 'ASSIGNMENT'::text, 'ASSESSMENT'::text, 'QUESTION'::text, 'MANUAL'::text, NULL::text])))
);

CREATE TABLE lms.exams (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    institution_id uuid NOT NULL,
    subject_id uuid NOT NULL,
    teacher_id uuid NOT NULL,
    title text NOT NULL,
    questions jsonb DEFAULT '[]'::jsonb NOT NULL,
    duration_minutes integer NOT NULL,
    scheduled_at timestamp with time zone,
    status text DEFAULT 'scheduled'::text,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT exams_status_check CHECK ((status = ANY (ARRAY['scheduled'::text, 'live'::text, 'closed'::text])))
);

CREATE TABLE lms.faculty_feedback_forms (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    institution_id uuid NOT NULL,
    subject_id uuid,
    subject_name text NOT NULL,
    teacher_id uuid,
    teacher_name text NOT NULL,
    version integer NOT NULL,
    questions jsonb NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    published_by uuid,
    published_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT faculty_feedback_forms_questions_check CHECK ((jsonb_typeof(questions) = 'array'::text)),
    CONSTRAINT faculty_feedback_forms_version_check CHECK ((version > 0))
);

CREATE TABLE lms.faculty_feedback_responses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    form_id uuid NOT NULL,
    institution_id uuid NOT NULL,
    student_id uuid NOT NULL,
    answers jsonb NOT NULL,
    submitted_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT faculty_feedback_responses_answers_check CHECK ((jsonb_typeof(answers) = 'object'::text))
);

CREATE TABLE lms.faculty_feedback_templates (
    institution_id uuid NOT NULL,
    questions jsonb NOT NULL,
    updated_by uuid,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT faculty_feedback_templates_questions_check CHECK ((jsonb_typeof(questions) = 'array'::text))
);

CREATE TABLE lms.module_progress (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    assessment_id uuid NOT NULL,
    institution_id uuid,
    first_completed_at timestamp with time zone,
    completion_count integer DEFAULT 0 NOT NULL,
    best_score numeric(5,2),
    best_score_at timestamp with time zone,
    xp_awarded boolean DEFAULT false NOT NULL,
    coins_awarded boolean DEFAULT false NOT NULL,
    summary_read_xp_awarded boolean DEFAULT false NOT NULL,
    flashcards_xp_awarded boolean DEFAULT false NOT NULL,
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT module_progress_completion_count_check CHECK ((completion_count >= 0))
);

CREATE TABLE lms.poll_options (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    post_id uuid NOT NULL,
    option_text text NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE lms.poll_votes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    poll_option_id uuid NOT NULL,
    student_id uuid NOT NULL,
    voted_at timestamp with time zone DEFAULT now()
);

CREATE TABLE lms.post_attachments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    post_id uuid NOT NULL,
    file_url text NOT NULL,
    file_name text NOT NULL,
    file_type text,
    uploaded_at timestamp with time zone DEFAULT now(),
    storage_path text,
    mime_type text,
    file_size bigint
);

CREATE TABLE lms.post_comments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    post_id uuid NOT NULL,
    user_id uuid NOT NULL,
    parent_comment_id uuid,
    content text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE lms.post_reactions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    post_id uuid NOT NULL,
    user_id uuid NOT NULL,
    reaction_type text NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE lms.quiz_answers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    contest_id uuid NOT NULL,
    participant_id uuid NOT NULL,
    question_id uuid NOT NULL,
    selected_option_id uuid,
    is_correct boolean DEFAULT false NOT NULL,
    points_awarded integer DEFAULT 0 NOT NULL,
    response_time_ms integer,
    submitted_at timestamp with time zone DEFAULT now()
);

CREATE TABLE lms.quiz_contest_participants (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    contest_id uuid NOT NULL,
    student_id uuid NOT NULL,
    score integer DEFAULT 0 NOT NULL,
    correct_answers integer DEFAULT 0 NOT NULL,
    wrong_answers integer DEFAULT 0 NOT NULL,
    rank integer,
    joined_at timestamp with time zone DEFAULT now(),
    completed_at timestamp with time zone
);

CREATE TABLE lms.quiz_contests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    quiz_id uuid NOT NULL,
    teacher_id uuid NOT NULL,
    contest_code character varying(10) NOT NULL,
    status text DEFAULT 'waiting'::text NOT NULL,
    current_question integer,
    started_at timestamp with time zone,
    ended_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT quiz_contests_status_check CHECK ((status = ANY (ARRAY['waiting'::text, 'active'::text, 'completed'::text, 'cancelled'::text])))
);

CREATE TABLE lms.quiz_question_options (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    question_id uuid NOT NULL,
    option_text text NOT NULL,
    "position" integer NOT NULL,
    is_correct boolean DEFAULT false NOT NULL
);

CREATE TABLE lms.quiz_questions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    quiz_id uuid NOT NULL,
    question_text text NOT NULL,
    question_type text DEFAULT 'mcq'::text NOT NULL,
    "position" integer DEFAULT 1 NOT NULL,
    points integer DEFAULT 100 NOT NULL,
    explanation text,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT quiz_questions_question_type_check CHECK ((question_type = 'mcq'::text))
);

CREATE TABLE lms.quizzes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    teacher_id uuid NOT NULL,
    subject_id uuid,
    title text NOT NULL,
    topic text,
    description text,
    difficulty text DEFAULT 'medium'::text NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT quizzes_difficulty_check CHECK ((difficulty = ANY (ARRAY['easy'::text, 'medium'::text, 'hard'::text, 'mixed'::text]))),
    CONSTRAINT quizzes_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'ready'::text, 'archived'::text])))
);

CREATE TABLE lms.student_exam_preferences (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    timetable_id uuid NOT NULL,
    selected_path text DEFAULT 'detailed'::text NOT NULL,
    bookmarked_topic_ids uuid[] DEFAULT '{}'::uuid[],
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT student_exam_preferences_selected_path_check CHECK ((selected_path = ANY (ARRAY['detailed'::text, 'quick'::text, 'intensive'::text])))
);

CREATE TABLE lms.student_exam_progress (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exam_topic_id uuid NOT NULL,
    student_id uuid NOT NULL,
    completed boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    exam_space_id uuid,
    checked_at timestamp with time zone,
    notes text
);

CREATE TABLE lms.student_task_progress (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    task_id uuid NOT NULL,
    status text DEFAULT 'not_started'::text NOT NULL,
    active_learning_path text DEFAULT 'detailed'::text NOT NULL,
    completed_at timestamp with time zone,
    revision_completed_at timestamp with time zone,
    rescheduled_date date,
    notes text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    quiz_score integer,
    quiz_total integer,
    xp_earned integer DEFAULT 0,
    time_spent_seconds integer DEFAULT 0,
    CONSTRAINT student_task_progress_active_learning_path_check CHECK ((active_learning_path = ANY (ARRAY['detailed'::text, 'quick'::text, 'intensive'::text]))),
    CONSTRAINT student_task_progress_status_check CHECK ((status = ANY (ARRAY['not_started'::text, 'in_progress'::text, 'completed'::text, 'revision_completed'::text])))
);

CREATE TABLE lms.submission_history (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    submission_id uuid NOT NULL,
    attempt_number integer NOT NULL,
    text_content text,
    is_late boolean DEFAULT false NOT NULL,
    submitted_at timestamp with time zone DEFAULT now() NOT NULL,
    score numeric,
    teacher_comment text,
    graded_by uuid,
    graded_at timestamp with time zone,
    idempotency_key text,
    CONSTRAINT submission_history_attempt_number_check CHECK (((attempt_number >= 1) AND (attempt_number <= 3))),
    CONSTRAINT submission_history_score_check CHECK ((score >= (0)::numeric))
);

CREATE TABLE lms.syllabus_topics (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    unit_id uuid NOT NULL,
    name text NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    confidence numeric(5,2),
    approved boolean DEFAULT false NOT NULL,
    parent_topic_id uuid,
    created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE lms.syllabus_units (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    syllabus_version_id uuid NOT NULL,
    name text NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE lms.syllabus_versions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    institution_id uuid NOT NULL,
    subject_id uuid NOT NULL,
    teacher_id uuid NOT NULL,
    version_number integer NOT NULL,
    status text DEFAULT 'DRAFT'::text NOT NULL,
    course_id text,
    subject_name text,
    source_file_name text NOT NULL,
    source_file_path text NOT NULL,
    raw_content text,
    ai_metadata jsonb DEFAULT '{}'::jsonb,
    published_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT syllabus_versions_status_check CHECK ((status = ANY (ARRAY['DRAFT'::text, 'UNDER_REVIEW'::text, 'APPROVED'::text, 'ARCHIVED'::text])))
);

CREATE TABLE lms.syllabuses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    institution_id uuid NOT NULL,
    subject_id uuid NOT NULL,
    teacher_id uuid NOT NULL,
    raw_content text,
    file_url text,
    ai_parsed jsonb,
    status text DEFAULT 'pending'::text,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT syllabuses_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'processing'::text, 'parsed'::text, 'error'::text])))
);

-- ---------- prep tables (46) ----------

CREATE TABLE prep.achievement_definitions (
    key text NOT NULL,
    name text NOT NULL,
    description text NOT NULL,
    icon text,
    xp_reward integer DEFAULT 0 NOT NULL,
    coins_reward integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE prep.aptitude_activity_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    institution_id uuid,
    activity_type text NOT NULL,
    activity_id uuid,
    unit_id uuid,
    question_count integer DEFAULT 0 NOT NULL,
    correct_count integer DEFAULT 0 NOT NULL,
    incorrect_count integer DEFAULT 0 NOT NULL,
    time_taken_ms integer DEFAULT 0 NOT NULL,
    xp_earned integer DEFAULT 0 NOT NULL,
    details jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT aptitude_activity_events_activity_type_check CHECK ((activity_type = ANY (ARRAY['node'::text, 'practice'::text, 'mock_test'::text, 'contest'::text, 'mistakes'::text, 'speed'::text])))
);

CREATE TABLE prep.aptitude_cards (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    node_id uuid NOT NULL,
    card_type text DEFAULT 'concept'::text NOT NULL,
    title text NOT NULL,
    body text,
    visual_type text DEFAULT 'none'::text NOT NULL,
    visual_config jsonb DEFAULT '{}'::jsonb NOT NULL,
    sort_order numeric DEFAULT 1000 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT aptitude_cards_card_type_check CHECK ((card_type = ANY (ARRAY['concept'::text, 'formula'::text, 'example'::text, 'visual'::text, 'summary'::text]))),
    CONSTRAINT aptitude_cards_visual_type_check CHECK ((visual_type = ANY (ARRAY['none'::text, 'coin'::text, 'dice'::text, 'playing_cards'::text, 'spinner'::text, 'bar'::text, 'pie'::text])))
);

CREATE TABLE prep.aptitude_contest_answers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    attempt_id uuid NOT NULL,
    question_id uuid NOT NULL,
    answer text,
    is_correct boolean DEFAULT false NOT NULL,
    time_taken_ms integer DEFAULT 0 NOT NULL,
    marks_awarded numeric(6,2) DEFAULT 0 NOT NULL
);

CREATE TABLE prep.aptitude_contest_attempts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    contest_id uuid NOT NULL,
    user_id uuid NOT NULL,
    status text DEFAULT 'in_progress'::text NOT NULL,
    score numeric(8,2) DEFAULT 0 NOT NULL,
    correct_count integer DEFAULT 0 NOT NULL,
    rank integer,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    submitted_at timestamp with time zone,
    CONSTRAINT aptitude_contest_attempts_status_check CHECK ((status = ANY (ARRAY['in_progress'::text, 'submitted'::text, 'abandoned'::text])))
);

CREATE TABLE prep.aptitude_contest_questions (
    contest_id uuid NOT NULL,
    question_id uuid NOT NULL,
    sort_order numeric DEFAULT 1000 NOT NULL,
    marks numeric(6,2) DEFAULT 1 NOT NULL
);

CREATE TABLE prep.aptitude_contests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    institution_id uuid,
    title text NOT NULL,
    description text,
    status text DEFAULT 'upcoming'::text NOT NULL,
    duration_seconds integer DEFAULT 1800 NOT NULL,
    question_count integer DEFAULT 20 NOT NULL,
    starts_at timestamp with time zone,
    ends_at timestamp with time zone,
    is_published boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    max_score numeric(8,2) DEFAULT 0 NOT NULL,
    created_by uuid,
    CONSTRAINT aptitude_contests_status_check CHECK ((status = ANY (ARRAY['upcoming'::text, 'live'::text, 'completed'::text, 'cancelled'::text])))
);

CREATE TABLE prep.aptitude_formula_shortcuts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    unit_id uuid,
    title text NOT NULL,
    topic text DEFAULT 'General'::text NOT NULL,
    formula text NOT NULL,
    explanation text,
    example text,
    shortcut_tip text,
    difficulty_level integer DEFAULT 1 NOT NULL,
    is_published boolean DEFAULT true NOT NULL,
    sort_order numeric DEFAULT 1000 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT aptitude_formula_shortcuts_difficulty_level_check CHECK (((difficulty_level >= 1) AND (difficulty_level <= 5)))
);

CREATE TABLE prep.aptitude_mistakes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    question_id uuid NOT NULL,
    mistake_count integer DEFAULT 1 NOT NULL,
    last_answer text,
    mastered boolean DEFAULT false NOT NULL,
    last_mistake_at timestamp with time zone DEFAULT now() NOT NULL,
    mastered_at timestamp with time zone
);

CREATE TABLE prep.aptitude_mock_attempt_answers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    attempt_id uuid NOT NULL,
    question_id uuid NOT NULL,
    answer text,
    is_correct boolean,
    time_taken_ms integer DEFAULT 0 NOT NULL,
    marks_awarded numeric(6,2) DEFAULT 0 NOT NULL
);

CREATE TABLE prep.aptitude_mock_attempts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    test_id uuid NOT NULL,
    user_id uuid NOT NULL,
    institution_id uuid,
    status text DEFAULT 'in_progress'::text NOT NULL,
    score numeric(8,2) DEFAULT 0 NOT NULL,
    correct_count integer DEFAULT 0 NOT NULL,
    incorrect_count integer DEFAULT 0 NOT NULL,
    unanswered_count integer DEFAULT 0 NOT NULL,
    accuracy_pct numeric(5,2) DEFAULT 0 NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    submitted_at timestamp with time zone,
    time_taken_seconds integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT aptitude_mock_attempts_status_check CHECK ((status = ANY (ARRAY['in_progress'::text, 'submitted'::text, 'abandoned'::text])))
);

CREATE TABLE prep.aptitude_mock_test_questions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    test_id uuid NOT NULL,
    question_id uuid NOT NULL,
    section_name text DEFAULT 'General'::text NOT NULL,
    sort_order numeric DEFAULT 1000 NOT NULL,
    marks numeric(6,2) DEFAULT 1 NOT NULL
);

CREATE TABLE prep.aptitude_mock_tests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    institution_id uuid,
    slug text,
    title text NOT NULL,
    description text,
    category text DEFAULT 'Mixed'::text NOT NULL,
    difficulty text DEFAULT 'intermediate'::text NOT NULL,
    duration_seconds integer DEFAULT 1800 NOT NULL,
    question_count integer DEFAULT 25 NOT NULL,
    negative_marking numeric(4,2) DEFAULT 0 NOT NULL,
    max_score numeric(8,2) DEFAULT 100 NOT NULL,
    pass_score numeric(8,2) DEFAULT 40 NOT NULL,
    is_published boolean DEFAULT true NOT NULL,
    starts_at timestamp with time zone,
    ends_at timestamp with time zone,
    sort_order numeric DEFAULT 1000 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT aptitude_mock_tests_difficulty_check CHECK ((difficulty = ANY (ARRAY['beginner'::text, 'intermediate'::text, 'advanced'::text]))),
    CONSTRAINT aptitude_mock_tests_duration_seconds_check CHECK ((duration_seconds > 0))
);

CREATE TABLE prep.aptitude_node_completion (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    node_id uuid NOT NULL,
    completed_at timestamp with time zone DEFAULT now() NOT NULL,
    xp_earned integer DEFAULT 0 NOT NULL,
    bonus_xp integer DEFAULT 0 NOT NULL,
    is_perfect boolean DEFAULT false NOT NULL,
    streak_days integer DEFAULT 0 NOT NULL
);

CREATE TABLE prep.aptitude_nodes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    unit_id uuid NOT NULL,
    node_number integer NOT NULL,
    title text NOT NULL,
    concept character varying(800),
    sort_order numeric DEFAULT 1000 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT aptitude_nodes_node_number_check CHECK (((node_number >= 1) AND (node_number <= 20)))
);

CREATE TABLE prep.aptitude_practice_answers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    session_id uuid NOT NULL,
    question_id uuid NOT NULL,
    answer text,
    is_correct boolean DEFAULT false NOT NULL,
    time_taken_ms integer DEFAULT 0 NOT NULL,
    xp_earned integer DEFAULT 0 NOT NULL,
    answered_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE prep.aptitude_practice_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    institution_id uuid,
    unit_id uuid,
    mode text NOT NULL,
    difficulty_level integer,
    question_count integer DEFAULT 10 NOT NULL,
    time_limit_seconds integer,
    status text DEFAULT 'in_progress'::text NOT NULL,
    score integer DEFAULT 0 NOT NULL,
    correct_count integer DEFAULT 0 NOT NULL,
    xp_earned integer DEFAULT 0 NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT aptitude_practice_sessions_difficulty_level_check CHECK (((difficulty_level >= 1) AND (difficulty_level <= 5))),
    CONSTRAINT aptitude_practice_sessions_mode_check CHECK ((mode = ANY (ARRAY['topic'::text, 'difficulty'::text, 'random'::text, 'mistakes'::text, 'untimed'::text, 'timed'::text, 'adaptive'::text]))),
    CONSTRAINT aptitude_practice_sessions_question_count_check CHECK ((question_count > 0)),
    CONSTRAINT aptitude_practice_sessions_status_check CHECK ((status = ANY (ARRAY['in_progress'::text, 'completed'::text, 'abandoned'::text])))
);

CREATE TABLE prep.aptitude_questions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    node_id uuid NOT NULL,
    question_type text NOT NULL,
    question_text text NOT NULL,
    options jsonb,
    correct_answer text NOT NULL,
    accepted_answers jsonb DEFAULT '[]'::jsonb NOT NULL,
    hint text,
    visual_type text DEFAULT 'none'::text NOT NULL,
    visual_config jsonb DEFAULT '{}'::jsonb NOT NULL,
    sort_order numeric DEFAULT 1000 NOT NULL,
    difficulty_level integer DEFAULT 1 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT aptitude_questions_difficulty_level_check CHECK (((difficulty_level >= 1) AND (difficulty_level <= 5))),
    CONSTRAINT aptitude_questions_question_type_check CHECK ((question_type = ANY (ARRAY['multiple_choice'::text, 'fill_in_the_blank'::text, 'true_false'::text]))),
    CONSTRAINT aptitude_questions_visual_type_check CHECK ((visual_type = ANY (ARRAY['none'::text, 'coin'::text, 'dice'::text, 'playing_cards'::text, 'spinner'::text, 'bar'::text, 'pie'::text])))
);

CREATE TABLE prep.aptitude_saved_shortcuts (
    user_id uuid NOT NULL,
    shortcut_id uuid NOT NULL,
    saved_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE prep.aptitude_speed_runs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    institution_id uuid,
    mode text NOT NULL,
    unit_id uuid,
    status text DEFAULT 'in_progress'::text NOT NULL,
    question_count integer DEFAULT 0 NOT NULL,
    correct_count integer DEFAULT 0 NOT NULL,
    score integer DEFAULT 0 NOT NULL,
    time_limit_seconds integer,
    xp_earned integer DEFAULT 0 NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    completed_at timestamp with time zone,
    CONSTRAINT aptitude_speed_runs_mode_check CHECK ((mode = ANY (ARRAY['60_second_sprint'::text, '3_minute_blitz'::text, '5_question_round'::text, 'survival'::text, 'perfect_run'::text]))),
    CONSTRAINT aptitude_speed_runs_status_check CHECK ((status = ANY (ARRAY['in_progress'::text, 'completed'::text, 'abandoned'::text])))
);

CREATE TABLE prep.aptitude_units (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text,
    title text NOT NULL,
    description text,
    category text DEFAULT 'Arithmetic'::text NOT NULL,
    difficulty text DEFAULT 'beginner'::text NOT NULL,
    estimated_minutes integer DEFAULT 20 NOT NULL,
    emoji text DEFAULT '🧠'::text NOT NULL,
    accent_color text DEFAULT '#1E8C81'::text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    sort_order numeric DEFAULT 1000 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT aptitude_units_difficulty_check CHECK ((difficulty = ANY (ARRAY['beginner'::text, 'intermediate'::text, 'advanced'::text])))
);

CREATE TABLE prep.aptitude_user_progress (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    unit_id uuid NOT NULL,
    node_id uuid NOT NULL,
    question_id uuid NOT NULL,
    is_correct boolean DEFAULT false NOT NULL,
    ever_failed boolean DEFAULT false NOT NULL,
    answer_given text,
    attempts integer DEFAULT 0 NOT NULL,
    xp_earned integer DEFAULT 0 NOT NULL,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE prep.aptitude_user_stats (
    user_id uuid NOT NULL,
    institution_id uuid,
    total_xp integer DEFAULT 0 NOT NULL,
    nodes_completed integer DEFAULT 0 NOT NULL,
    current_streak integer DEFAULT 0 NOT NULL,
    longest_streak integer DEFAULT 0 NOT NULL,
    last_activity_date date,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT aptitude_user_stats_current_streak_check CHECK ((current_streak >= 0)),
    CONSTRAINT aptitude_user_stats_longest_streak_check CHECK ((longest_streak >= 0)),
    CONSTRAINT aptitude_user_stats_nodes_completed_check CHECK ((nodes_completed >= 0)),
    CONSTRAINT aptitude_user_stats_total_xp_check CHECK ((total_xp >= 0))
);

CREATE TABLE prep.coding_contest_participants (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    contest_id uuid NOT NULL,
    user_id uuid NOT NULL,
    institution_id uuid,
    status text DEFAULT 'in_progress'::text NOT NULL,
    joined_at timestamp with time zone DEFAULT now() NOT NULL,
    deadline_at timestamp with time zone NOT NULL,
    total_score integer DEFAULT 0 NOT NULL,
    solved_count integer DEFAULT 0 NOT NULL,
    last_accepted_at timestamp with time zone,
    submitted_at timestamp with time zone,
    CONSTRAINT coding_contest_participants_status_check CHECK ((status = ANY (ARRAY['in_progress'::text, 'submitted'::text, 'disqualified'::text])))
);

CREATE TABLE prep.coding_contest_problems (
    contest_id uuid NOT NULL,
    problem_id uuid NOT NULL,
    sort_order numeric DEFAULT 1000 NOT NULL,
    points integer DEFAULT 10 NOT NULL,
    CONSTRAINT coding_contest_problems_points_check CHECK ((points >= 0))
);

CREATE TABLE prep.coding_contest_submissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    contest_id uuid NOT NULL,
    problem_id uuid NOT NULL,
    user_id uuid NOT NULL,
    language_id uuid NOT NULL,
    source_code text NOT NULL,
    status text NOT NULL,
    passed_test_cases integer DEFAULT 0 NOT NULL,
    total_test_cases integer DEFAULT 0 NOT NULL,
    score integer DEFAULT 0 NOT NULL,
    contest_points integer DEFAULT 0 NOT NULL,
    is_accepted boolean DEFAULT false NOT NULL,
    execution_time_ms integer,
    dsa_submission_id uuid,
    submitted_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE prep.coding_contests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    institution_id uuid,
    title text NOT NULL,
    slug text,
    description text,
    starts_at timestamp with time zone NOT NULL,
    ends_at timestamp with time zone NOT NULL,
    duration_seconds integer DEFAULT 7200 NOT NULL,
    is_published boolean DEFAULT false NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT coding_contests_duration_seconds_check CHECK ((duration_seconds > 0)),
    CONSTRAINT coding_contests_window_check CHECK ((ends_at > starts_at))
);

CREATE TABLE prep.daily_challenges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    institution_id uuid,
    challenge_date date NOT NULL,
    title text NOT NULL,
    description text,
    xp_reward integer DEFAULT 0 NOT NULL,
    coins_reward integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT daily_challenges_coins_reward_check CHECK ((coins_reward >= 0)),
    CONSTRAINT daily_challenges_xp_reward_check CHECK ((xp_reward >= 0))
);

CREATE TABLE prep.dsa_chapters (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    course_id uuid NOT NULL,
    title text NOT NULL,
    slug text,
    description text,
    sort_order numeric DEFAULT 1000 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE prep.dsa_course_languages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    course_id uuid NOT NULL,
    language_id uuid NOT NULL,
    is_default boolean DEFAULT false NOT NULL
);

CREATE TABLE prep.dsa_courses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    slug text NOT NULL,
    description text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE prep.dsa_languages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    slug text NOT NULL,
    version text,
    execution_language text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE prep.dsa_levels (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    chapter_id uuid NOT NULL,
    title text NOT NULL,
    description text,
    difficulty text DEFAULT 'beginner'::text NOT NULL,
    sort_order numeric DEFAULT 1000 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT dsa_levels_difficulty_check CHECK ((difficulty = ANY (ARRAY['beginner'::text, 'easy'::text, 'intermediate'::text, 'advanced'::text, 'challenge'::text])))
);

CREATE TABLE prep.dsa_problem_examples (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    problem_id uuid NOT NULL,
    input text,
    expected_output text NOT NULL,
    explanation text,
    sort_order numeric DEFAULT 1000 NOT NULL
);

CREATE TABLE prep.dsa_problem_hints (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    problem_id uuid NOT NULL,
    title text NOT NULL,
    content text NOT NULL,
    sort_order numeric DEFAULT 1000 NOT NULL,
    penalty_points integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL
);

CREATE TABLE prep.dsa_problem_language_content (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    problem_id uuid NOT NULL,
    language_id uuid NOT NULL,
    starter_code text,
    solution_code text,
    language_hint text,
    editor_template text,
    points integer
);

CREATE TABLE prep.dsa_problem_tags (
    problem_id uuid NOT NULL,
    tag_id uuid NOT NULL
);

CREATE TABLE prep.dsa_problems (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    level_id uuid NOT NULL,
    title text NOT NULL,
    slug text NOT NULL,
    short_description text,
    problem_statement text NOT NULL,
    input_format text,
    output_format text,
    constraints text,
    explanation text,
    difficulty text DEFAULT 'easy'::text NOT NULL,
    points integer DEFAULT 10 NOT NULL,
    sort_order numeric DEFAULT 1000 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    is_published boolean DEFAULT false NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT dsa_problems_difficulty_check CHECK ((difficulty = ANY (ARRAY['beginner'::text, 'easy'::text, 'intermediate'::text, 'advanced'::text, 'challenge'::text])))
);

CREATE TABLE prep.dsa_student_problem_progress (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    problem_id uuid NOT NULL,
    status text DEFAULT 'not_started'::text NOT NULL,
    attempt_count integer DEFAULT 0 NOT NULL,
    best_score integer DEFAULT 0 NOT NULL,
    first_attempted_at timestamp with time zone,
    first_solved_at timestamp with time zone,
    last_attempted_at timestamp with time zone,
    language_id uuid NOT NULL,
    CONSTRAINT dsa_student_problem_progress_status_check CHECK ((status = ANY (ARRAY['not_started'::text, 'attempted'::text, 'solved'::text])))
);

CREATE TABLE prep.dsa_submissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    problem_id uuid NOT NULL,
    language_id uuid NOT NULL,
    source_code text NOT NULL,
    status text DEFAULT 'queued'::text NOT NULL,
    passed_test_cases integer DEFAULT 0 NOT NULL,
    total_test_cases integer DEFAULT 0 NOT NULL,
    score integer DEFAULT 0 NOT NULL,
    execution_time_ms integer,
    memory_kb integer,
    submitted_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT dsa_submissions_status_check CHECK ((status = ANY (ARRAY['queued'::text, 'running'::text, 'accepted'::text, 'wrong_answer'::text, 'runtime_error'::text, 'compile_error'::text, 'time_limit_exceeded'::text, 'internal_error'::text])))
);

CREATE TABLE prep.dsa_tags (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    slug text NOT NULL
);

CREATE TABLE prep.dsa_test_cases (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    problem_id uuid NOT NULL,
    input text DEFAULT ''::text NOT NULL,
    expected_output text NOT NULL,
    is_hidden boolean DEFAULT true NOT NULL,
    sort_order numeric DEFAULT 1000 NOT NULL,
    weight integer DEFAULT 1 NOT NULL,
    is_active boolean DEFAULT true NOT NULL
);

CREATE TABLE prep.student_achievements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    achievement_key text NOT NULL,
    earned_at timestamp with time zone DEFAULT now()
);

CREATE TABLE prep.student_daily_challenges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    challenge_id uuid NOT NULL,
    claimed_at timestamp with time zone DEFAULT now()
);

CREATE TABLE prep.student_stats (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    institution_id uuid,
    total_xp integer DEFAULT 0 NOT NULL,
    total_coins integer DEFAULT 0 NOT NULL,
    current_level integer DEFAULT 1 NOT NULL,
    current_streak integer DEFAULT 0 NOT NULL,
    longest_streak integer DEFAULT 0 NOT NULL,
    last_activity_date date,
    modules_completed integer DEFAULT 0 NOT NULL,
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT student_stats_current_level_check CHECK ((current_level >= 1)),
    CONSTRAINT student_stats_current_streak_check CHECK ((current_streak >= 0)),
    CONSTRAINT student_stats_longest_streak_check CHECK ((longest_streak >= 0)),
    CONSTRAINT student_stats_modules_completed_check CHECK ((modules_completed >= 0)),
    CONSTRAINT student_stats_total_coins_check CHECK ((total_coins >= 0)),
    CONSTRAINT student_stats_total_xp_check CHECK ((total_xp >= 0))
);

CREATE TABLE prep.xp_transactions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    institution_id uuid,
    action text NOT NULL,
    reference_id uuid,
    reference_type text,
    xp integer DEFAULT 0 NOT NULL,
    coins integer DEFAULT 0 NOT NULL,
    metadata jsonb,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT xp_transactions_coins_check CHECK ((coins >= 0)),
    CONSTRAINT xp_transactions_xp_check CHECK ((xp >= 0))
);

commit;
