begin;

-- ============================================================
-- 0014_lms_prep_constraints_indexes.sql (generated)
-- Keys/checks/FKs, indexes, and updated_at triggers.
-- ============================================================

-- ---------- lms: constraints (195) ----------

ALTER TABLE ONLY lms.article_feedback
    ADD CONSTRAINT article_feedback_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.article_feedback
    ADD CONSTRAINT article_feedback_user_id_article_title_key UNIQUE (user_id, article_title);

ALTER TABLE ONLY lms.assessment_responses
    ADD CONSTRAINT assessment_responses_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.assessments
    ADD CONSTRAINT assessments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.assignment_attachments
    ADD CONSTRAINT assignment_attachments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.assignment_submission_attachments
    ADD CONSTRAINT assignment_submission_attachments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.assignment_submissions
    ADD CONSTRAINT assignment_submissions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.assignment_submissions
    ADD CONSTRAINT assignment_submissions_student_assignment_key UNIQUE (student_id, assignment_id);

ALTER TABLE ONLY lms.assignments
    ADD CONSTRAINT assignments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.assignments
    ADD CONSTRAINT assignments_version_unique UNIQUE (original_assignment_id, version_number);

ALTER TABLE ONLY lms.chat_attachments
    ADD CONSTRAINT chat_attachments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.chat_message_reactions
    ADD CONSTRAINT chat_message_reactions_message_id_user_id_emoji_key UNIQUE (message_id, user_id, emoji);

ALTER TABLE ONLY lms.chat_message_reactions
    ADD CONSTRAINT chat_message_reactions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.chat_message_reads
    ADD CONSTRAINT chat_message_reads_message_id_user_id_key UNIQUE (message_id, user_id);

ALTER TABLE ONLY lms.chat_message_reads
    ADD CONSTRAINT chat_message_reads_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.chat_message_stars
    ADD CONSTRAINT chat_message_stars_pkey PRIMARY KEY (message_id, user_id);

ALTER TABLE ONLY lms.chat_messages
    ADD CONSTRAINT chat_messages_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.chat_poll_options
    ADD CONSTRAINT chat_poll_options_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.chat_poll_votes
    ADD CONSTRAINT chat_poll_votes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.chat_poll_votes
    ADD CONSTRAINT chat_poll_votes_poll_option_id_user_id_key UNIQUE (poll_option_id, user_id);

ALTER TABLE ONLY lms.chat_polls
    ADD CONSTRAINT chat_polls_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.chat_presence
    ADD CONSTRAINT chat_presence_pkey PRIMARY KEY (class_id, user_id);

ALTER TABLE ONLY lms.chat_read_receipts
    ADD CONSTRAINT chat_read_receipts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.chat_read_receipts
    ADD CONSTRAINT chat_read_receipts_user_id_message_id_key UNIQUE (user_id, message_id);

ALTER TABLE ONLY lms.class_posts
    ADD CONSTRAINT class_posts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.class_resources
    ADD CONSTRAINT class_resources_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.exam_prep_tasks
    ADD CONSTRAINT exam_prep_tasks_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.exam_resources
    ADD CONSTRAINT exam_resources_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.exam_spaces
    ADD CONSTRAINT exam_spaces_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.exam_student_stats
    ADD CONSTRAINT exam_student_stats_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.exam_student_stats
    ADD CONSTRAINT exam_student_stats_student_id_timetable_id_key UNIQUE (student_id, timetable_id);

ALTER TABLE ONLY lms.exam_submissions
    ADD CONSTRAINT exam_submissions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.exam_timetables
    ADD CONSTRAINT exam_timetables_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.exam_topic_attachments
    ADD CONSTRAINT exam_topic_attachments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.exam_topic_sources
    ADD CONSTRAINT exam_topic_sources_exam_topic_id_source_type_source_id_key UNIQUE (exam_topic_id, source_type, source_id);

ALTER TABLE ONLY lms.exam_topic_sources
    ADD CONSTRAINT exam_topic_sources_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.exam_topic_weightage
    ADD CONSTRAINT exam_topic_weightage_exam_topic_id_key UNIQUE (exam_topic_id);

ALTER TABLE ONLY lms.exam_topic_weightage
    ADD CONSTRAINT exam_topic_weightage_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.exam_topics
    ADD CONSTRAINT exam_topics_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.exams
    ADD CONSTRAINT exams_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.faculty_feedback_forms
    ADD CONSTRAINT faculty_feedback_forms_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.faculty_feedback_forms
    ADD CONSTRAINT faculty_feedback_forms_subject_id_version_key UNIQUE (subject_id, version);

ALTER TABLE ONLY lms.faculty_feedback_responses
    ADD CONSTRAINT faculty_feedback_responses_form_id_student_id_key UNIQUE (form_id, student_id);

ALTER TABLE ONLY lms.faculty_feedback_responses
    ADD CONSTRAINT faculty_feedback_responses_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.faculty_feedback_templates
    ADD CONSTRAINT faculty_feedback_templates_pkey PRIMARY KEY (institution_id);

ALTER TABLE ONLY lms.module_progress
    ADD CONSTRAINT module_progress_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.module_progress
    ADD CONSTRAINT module_progress_student_id_assessment_id_key UNIQUE (student_id, assessment_id);

ALTER TABLE ONLY lms.poll_options
    ADD CONSTRAINT poll_options_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.poll_votes
    ADD CONSTRAINT poll_votes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.poll_votes
    ADD CONSTRAINT poll_votes_poll_option_id_student_id_key UNIQUE (poll_option_id, student_id);

ALTER TABLE ONLY lms.post_attachments
    ADD CONSTRAINT post_attachments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.post_comments
    ADD CONSTRAINT post_comments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.post_reactions
    ADD CONSTRAINT post_reactions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.post_reactions
    ADD CONSTRAINT post_reactions_post_id_user_id_reaction_type_key UNIQUE (post_id, user_id, reaction_type);

ALTER TABLE ONLY lms.quiz_answers
    ADD CONSTRAINT quiz_answers_contest_id_participant_id_question_id_key UNIQUE (contest_id, participant_id, question_id);

ALTER TABLE ONLY lms.quiz_answers
    ADD CONSTRAINT quiz_answers_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.quiz_contest_participants
    ADD CONSTRAINT quiz_contest_participants_contest_id_student_id_key UNIQUE (contest_id, student_id);

ALTER TABLE ONLY lms.quiz_contest_participants
    ADD CONSTRAINT quiz_contest_participants_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.quiz_contests
    ADD CONSTRAINT quiz_contests_contest_code_key UNIQUE (contest_code);

ALTER TABLE ONLY lms.quiz_contests
    ADD CONSTRAINT quiz_contests_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.quiz_question_options
    ADD CONSTRAINT quiz_question_options_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.quiz_questions
    ADD CONSTRAINT quiz_questions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.quizzes
    ADD CONSTRAINT quizzes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.student_exam_preferences
    ADD CONSTRAINT student_exam_preferences_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.student_exam_progress
    ADD CONSTRAINT student_exam_progress_exam_topic_id_student_id_key UNIQUE (exam_topic_id, student_id);

ALTER TABLE ONLY lms.student_exam_progress
    ADD CONSTRAINT student_exam_progress_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.student_task_progress
    ADD CONSTRAINT student_task_progress_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.submission_history
    ADD CONSTRAINT submission_history_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.submission_history
    ADD CONSTRAINT submission_history_submission_id_attempt_number_key UNIQUE (submission_id, attempt_number);

ALTER TABLE ONLY lms.syllabus_topics
    ADD CONSTRAINT syllabus_topics_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.syllabus_units
    ADD CONSTRAINT syllabus_units_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.syllabus_versions
    ADD CONSTRAINT syllabus_versions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.syllabus_versions
    ADD CONSTRAINT syllabus_versions_subject_id_version_number_key UNIQUE (subject_id, version_number);

ALTER TABLE ONLY lms.syllabuses
    ADD CONSTRAINT syllabuses_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lms.student_exam_preferences
    ADD CONSTRAINT uq_student_exam_pref UNIQUE (student_id, timetable_id);

ALTER TABLE ONLY lms.student_task_progress
    ADD CONSTRAINT uq_student_task UNIQUE (student_id, task_id);

ALTER TABLE ONLY lms.article_feedback
    ADD CONSTRAINT article_feedback_user_id_fkey FOREIGN KEY (user_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.assessment_responses
    ADD CONSTRAINT assessment_responses_assessment_id_fkey FOREIGN KEY (assessment_id) REFERENCES lms.assessments(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.assessment_responses
    ADD CONSTRAINT assessment_responses_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES core.institutions(id);

ALTER TABLE ONLY lms.assessment_responses
    ADD CONSTRAINT assessment_responses_student_id_fkey FOREIGN KEY (student_id) REFERENCES core.accounts(id);

ALTER TABLE ONLY lms.assessments
    ADD CONSTRAINT assessments_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES core.institutions(id);

ALTER TABLE ONLY lms.assessments
    ADD CONSTRAINT assessments_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES lms.subjects(id);

ALTER TABLE ONLY lms.assessments
    ADD CONSTRAINT assessments_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES core.accounts(id);

ALTER TABLE ONLY lms.assignment_attachments
    ADD CONSTRAINT assignment_attachments_assignment_id_fkey FOREIGN KEY (assignment_id) REFERENCES lms.assignments(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.assignment_attachments
    ADD CONSTRAINT assignment_attachments_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES core.accounts(id);

ALTER TABLE ONLY lms.assignment_submission_attachments
    ADD CONSTRAINT assignment_submission_attachments_submission_id_fkey FOREIGN KEY (submission_id) REFERENCES lms.assignment_submissions(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.assignment_submissions
    ADD CONSTRAINT assignment_submissions_assignment_id_fkey FOREIGN KEY (assignment_id) REFERENCES lms.assignments(id);

ALTER TABLE ONLY lms.assignment_submissions
    ADD CONSTRAINT assignment_submissions_graded_by_fkey FOREIGN KEY (graded_by) REFERENCES core.accounts(id);

ALTER TABLE ONLY lms.assignment_submissions
    ADD CONSTRAINT assignment_submissions_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES core.institutions(id);

ALTER TABLE ONLY lms.assignment_submissions
    ADD CONSTRAINT assignment_submissions_student_id_fkey FOREIGN KEY (student_id) REFERENCES core.accounts(id);

ALTER TABLE ONLY lms.assignments
    ADD CONSTRAINT assignments_deleted_by_fkey FOREIGN KEY (deleted_by) REFERENCES core.accounts(id);

ALTER TABLE ONLY lms.assignments
    ADD CONSTRAINT assignments_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES core.institutions(id);

ALTER TABLE ONLY lms.assignments
    ADD CONSTRAINT assignments_original_assignment_id_fkey FOREIGN KEY (original_assignment_id) REFERENCES lms.assignments(id) ON DELETE SET NULL;

ALTER TABLE ONLY lms.assignments
    ADD CONSTRAINT assignments_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES lms.subjects(id);

ALTER TABLE ONLY lms.assignments
    ADD CONSTRAINT assignments_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES core.accounts(id);

ALTER TABLE ONLY lms.chat_attachments
    ADD CONSTRAINT chat_attachments_message_id_fkey FOREIGN KEY (message_id) REFERENCES lms.chat_messages(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.chat_message_reactions
    ADD CONSTRAINT chat_message_reactions_message_id_fkey FOREIGN KEY (message_id) REFERENCES lms.chat_messages(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.chat_message_reactions
    ADD CONSTRAINT chat_message_reactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.chat_message_reads
    ADD CONSTRAINT chat_message_reads_message_id_fkey FOREIGN KEY (message_id) REFERENCES lms.chat_messages(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.chat_message_reads
    ADD CONSTRAINT chat_message_reads_user_id_fkey FOREIGN KEY (user_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.chat_message_stars
    ADD CONSTRAINT chat_message_stars_class_id_fkey FOREIGN KEY (class_id) REFERENCES lms.subjects(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.chat_message_stars
    ADD CONSTRAINT chat_message_stars_message_id_fkey FOREIGN KEY (message_id) REFERENCES lms.chat_messages(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.chat_message_stars
    ADD CONSTRAINT chat_message_stars_user_id_fkey FOREIGN KEY (user_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.chat_messages
    ADD CONSTRAINT chat_messages_class_id_fkey FOREIGN KEY (class_id) REFERENCES lms.subjects(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.chat_messages
    ADD CONSTRAINT chat_messages_reply_to_id_fkey FOREIGN KEY (reply_to_id) REFERENCES lms.chat_messages(id) ON DELETE SET NULL;

ALTER TABLE ONLY lms.chat_messages
    ADD CONSTRAINT chat_messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.chat_poll_options
    ADD CONSTRAINT chat_poll_options_poll_id_fkey FOREIGN KEY (poll_id) REFERENCES lms.chat_polls(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.chat_poll_votes
    ADD CONSTRAINT chat_poll_votes_poll_option_id_fkey FOREIGN KEY (poll_option_id) REFERENCES lms.chat_poll_options(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.chat_poll_votes
    ADD CONSTRAINT chat_poll_votes_user_id_fkey FOREIGN KEY (user_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.chat_polls
    ADD CONSTRAINT chat_polls_message_id_fkey FOREIGN KEY (message_id) REFERENCES lms.chat_messages(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.chat_presence
    ADD CONSTRAINT chat_presence_class_id_fkey FOREIGN KEY (class_id) REFERENCES lms.subjects(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.chat_presence
    ADD CONSTRAINT chat_presence_user_id_fkey FOREIGN KEY (user_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.chat_read_receipts
    ADD CONSTRAINT chat_read_receipts_class_id_fkey FOREIGN KEY (class_id) REFERENCES lms.subjects(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.chat_read_receipts
    ADD CONSTRAINT chat_read_receipts_message_id_fkey FOREIGN KEY (message_id) REFERENCES lms.chat_messages(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.chat_read_receipts
    ADD CONSTRAINT chat_read_receipts_user_id_fkey FOREIGN KEY (user_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.class_posts
    ADD CONSTRAINT class_posts_class_id_fkey FOREIGN KEY (class_id) REFERENCES lms.subjects(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.class_posts
    ADD CONSTRAINT class_posts_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES core.accounts(id);

ALTER TABLE ONLY lms.class_posts
    ADD CONSTRAINT class_posts_unit_id_fkey FOREIGN KEY (unit_id) REFERENCES lms.syllabus_units(id);

ALTER TABLE ONLY lms.class_resources
    ADD CONSTRAINT class_resources_class_id_fkey FOREIGN KEY (class_id) REFERENCES lms.subjects(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.class_resources
    ADD CONSTRAINT class_resources_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES core.accounts(id);

ALTER TABLE ONLY lms.exam_prep_tasks
    ADD CONSTRAINT exam_prep_tasks_timetable_id_fkey FOREIGN KEY (timetable_id) REFERENCES lms.exam_timetables(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.exam_prep_tasks
    ADD CONSTRAINT exam_prep_tasks_topic_id_fkey FOREIGN KEY (topic_id) REFERENCES lms.syllabus_topics(id) ON DELETE SET NULL;

ALTER TABLE ONLY lms.exam_prep_tasks
    ADD CONSTRAINT exam_prep_tasks_unit_id_fkey FOREIGN KEY (unit_id) REFERENCES lms.syllabus_units(id) ON DELETE SET NULL;

ALTER TABLE ONLY lms.exam_resources
    ADD CONSTRAINT exam_resources_exam_space_id_fkey FOREIGN KEY (exam_space_id) REFERENCES lms.exam_spaces(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.exam_resources
    ADD CONSTRAINT exam_resources_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES core.accounts(id);

ALTER TABLE ONLY lms.exam_spaces
    ADD CONSTRAINT exam_spaces_class_id_fkey FOREIGN KEY (class_id) REFERENCES lms.subjects(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.exam_spaces
    ADD CONSTRAINT exam_spaces_created_by_fkey FOREIGN KEY (created_by) REFERENCES core.accounts(id);

ALTER TABLE ONLY lms.exam_student_stats
    ADD CONSTRAINT exam_student_stats_timetable_id_fkey FOREIGN KEY (timetable_id) REFERENCES lms.exam_timetables(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.exam_submissions
    ADD CONSTRAINT exam_submissions_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES lms.exams(id);

ALTER TABLE ONLY lms.exam_submissions
    ADD CONSTRAINT exam_submissions_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES core.institutions(id);

ALTER TABLE ONLY lms.exam_submissions
    ADD CONSTRAINT exam_submissions_student_id_fkey FOREIGN KEY (student_id) REFERENCES core.accounts(id);

ALTER TABLE ONLY lms.exam_timetables
    ADD CONSTRAINT exam_timetables_class_id_fkey FOREIGN KEY (class_id) REFERENCES lms.subjects(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.exam_timetables
    ADD CONSTRAINT exam_timetables_created_by_fkey FOREIGN KEY (created_by) REFERENCES core.accounts(id) ON DELETE SET NULL;

ALTER TABLE ONLY lms.exam_timetables
    ADD CONSTRAINT exam_timetables_syllabus_version_id_fkey FOREIGN KEY (syllabus_version_id) REFERENCES lms.syllabus_versions(id) ON DELETE SET NULL;

ALTER TABLE ONLY lms.exam_topic_attachments
    ADD CONSTRAINT exam_topic_attachments_exam_topic_id_fkey FOREIGN KEY (exam_topic_id) REFERENCES lms.exam_topics(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.exam_topic_attachments
    ADD CONSTRAINT exam_topic_attachments_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES core.accounts(id);

ALTER TABLE ONLY lms.exam_topic_sources
    ADD CONSTRAINT exam_topic_sources_created_by_fkey FOREIGN KEY (created_by) REFERENCES core.accounts(id);

ALTER TABLE ONLY lms.exam_topic_sources
    ADD CONSTRAINT exam_topic_sources_exam_topic_id_fkey FOREIGN KEY (exam_topic_id) REFERENCES lms.exam_topics(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.exam_topic_weightage
    ADD CONSTRAINT exam_topic_weightage_exam_topic_id_fkey FOREIGN KEY (exam_topic_id) REFERENCES lms.exam_topics(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.exam_topics
    ADD CONSTRAINT exam_topics_created_by_fkey FOREIGN KEY (created_by) REFERENCES core.accounts(id);

ALTER TABLE ONLY lms.exam_topics
    ADD CONSTRAINT exam_topics_exam_space_id_fkey FOREIGN KEY (exam_space_id) REFERENCES lms.exam_spaces(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.exams
    ADD CONSTRAINT exams_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES core.institutions(id);

ALTER TABLE ONLY lms.exams
    ADD CONSTRAINT exams_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES lms.subjects(id);

ALTER TABLE ONLY lms.exams
    ADD CONSTRAINT exams_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES core.accounts(id);

ALTER TABLE ONLY lms.faculty_feedback_forms
    ADD CONSTRAINT faculty_feedback_forms_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES core.institutions(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.faculty_feedback_forms
    ADD CONSTRAINT faculty_feedback_forms_published_by_fkey FOREIGN KEY (published_by) REFERENCES core.accounts(id) ON DELETE SET NULL;

ALTER TABLE ONLY lms.faculty_feedback_forms
    ADD CONSTRAINT faculty_feedback_forms_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES lms.subjects(id) ON DELETE SET NULL;

ALTER TABLE ONLY lms.faculty_feedback_forms
    ADD CONSTRAINT faculty_feedback_forms_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES core.accounts(id) ON DELETE SET NULL;

ALTER TABLE ONLY lms.faculty_feedback_responses
    ADD CONSTRAINT faculty_feedback_responses_form_id_fkey FOREIGN KEY (form_id) REFERENCES lms.faculty_feedback_forms(id) ON DELETE RESTRICT;

ALTER TABLE ONLY lms.faculty_feedback_responses
    ADD CONSTRAINT faculty_feedback_responses_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES core.institutions(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.faculty_feedback_responses
    ADD CONSTRAINT faculty_feedback_responses_student_id_fkey FOREIGN KEY (student_id) REFERENCES core.accounts(id) ON DELETE RESTRICT;

ALTER TABLE ONLY lms.faculty_feedback_templates
    ADD CONSTRAINT faculty_feedback_templates_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES core.institutions(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.faculty_feedback_templates
    ADD CONSTRAINT faculty_feedback_templates_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES core.accounts(id) ON DELETE SET NULL;

ALTER TABLE ONLY lms.module_progress
    ADD CONSTRAINT module_progress_assessment_id_fkey FOREIGN KEY (assessment_id) REFERENCES lms.assessments(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.module_progress
    ADD CONSTRAINT module_progress_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES core.institutions(id);

ALTER TABLE ONLY lms.module_progress
    ADD CONSTRAINT module_progress_student_id_fkey FOREIGN KEY (student_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.poll_options
    ADD CONSTRAINT poll_options_post_id_fkey FOREIGN KEY (post_id) REFERENCES lms.class_posts(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.poll_votes
    ADD CONSTRAINT poll_votes_poll_option_id_fkey FOREIGN KEY (poll_option_id) REFERENCES lms.poll_options(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.poll_votes
    ADD CONSTRAINT poll_votes_student_id_fkey FOREIGN KEY (student_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.post_attachments
    ADD CONSTRAINT post_attachments_post_id_fkey FOREIGN KEY (post_id) REFERENCES lms.class_posts(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.post_comments
    ADD CONSTRAINT post_comments_parent_comment_id_fkey FOREIGN KEY (parent_comment_id) REFERENCES lms.post_comments(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.post_comments
    ADD CONSTRAINT post_comments_post_id_fkey FOREIGN KEY (post_id) REFERENCES lms.class_posts(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.post_comments
    ADD CONSTRAINT post_comments_user_id_fkey FOREIGN KEY (user_id) REFERENCES core.accounts(id);

ALTER TABLE ONLY lms.post_reactions
    ADD CONSTRAINT post_reactions_post_id_fkey FOREIGN KEY (post_id) REFERENCES lms.class_posts(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.post_reactions
    ADD CONSTRAINT post_reactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES core.accounts(id);

ALTER TABLE ONLY lms.quiz_answers
    ADD CONSTRAINT quiz_answers_contest_id_fkey FOREIGN KEY (contest_id) REFERENCES lms.quiz_contests(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.quiz_answers
    ADD CONSTRAINT quiz_answers_participant_id_fkey FOREIGN KEY (participant_id) REFERENCES lms.quiz_contest_participants(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.quiz_answers
    ADD CONSTRAINT quiz_answers_question_id_fkey FOREIGN KEY (question_id) REFERENCES lms.quiz_questions(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.quiz_answers
    ADD CONSTRAINT quiz_answers_selected_option_id_fkey FOREIGN KEY (selected_option_id) REFERENCES lms.quiz_question_options(id) ON DELETE SET NULL;

ALTER TABLE ONLY lms.quiz_contest_participants
    ADD CONSTRAINT quiz_contest_participants_contest_id_fkey FOREIGN KEY (contest_id) REFERENCES lms.quiz_contests(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.quiz_contest_participants
    ADD CONSTRAINT quiz_contest_participants_student_id_fkey FOREIGN KEY (student_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.quiz_contests
    ADD CONSTRAINT quiz_contests_quiz_id_fkey FOREIGN KEY (quiz_id) REFERENCES lms.quizzes(id) ON DELETE RESTRICT;

ALTER TABLE ONLY lms.quiz_contests
    ADD CONSTRAINT quiz_contests_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.quiz_question_options
    ADD CONSTRAINT quiz_question_options_question_id_fkey FOREIGN KEY (question_id) REFERENCES lms.quiz_questions(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.quiz_questions
    ADD CONSTRAINT quiz_questions_quiz_id_fkey FOREIGN KEY (quiz_id) REFERENCES lms.quizzes(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.quizzes
    ADD CONSTRAINT quizzes_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES lms.subjects(id) ON DELETE SET NULL;

ALTER TABLE ONLY lms.quizzes
    ADD CONSTRAINT quizzes_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.student_exam_preferences
    ADD CONSTRAINT student_exam_preferences_student_id_fkey FOREIGN KEY (student_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.student_exam_preferences
    ADD CONSTRAINT student_exam_preferences_timetable_id_fkey FOREIGN KEY (timetable_id) REFERENCES lms.exam_timetables(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.student_exam_progress
    ADD CONSTRAINT student_exam_progress_exam_space_id_fkey FOREIGN KEY (exam_space_id) REFERENCES lms.exam_spaces(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.student_exam_progress
    ADD CONSTRAINT student_exam_progress_exam_topic_id_fkey FOREIGN KEY (exam_topic_id) REFERENCES lms.exam_topics(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.student_exam_progress
    ADD CONSTRAINT student_exam_progress_student_id_fkey FOREIGN KEY (student_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.student_task_progress
    ADD CONSTRAINT student_task_progress_student_id_fkey FOREIGN KEY (student_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.student_task_progress
    ADD CONSTRAINT student_task_progress_task_id_fkey FOREIGN KEY (task_id) REFERENCES lms.exam_prep_tasks(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.submission_history
    ADD CONSTRAINT submission_history_graded_by_fkey FOREIGN KEY (graded_by) REFERENCES core.accounts(id);

ALTER TABLE ONLY lms.submission_history
    ADD CONSTRAINT submission_history_submission_id_fkey FOREIGN KEY (submission_id) REFERENCES lms.assignment_submissions(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.syllabus_topics
    ADD CONSTRAINT syllabus_topics_parent_topic_id_fkey FOREIGN KEY (parent_topic_id) REFERENCES lms.syllabus_topics(id) ON DELETE SET NULL;

ALTER TABLE ONLY lms.syllabus_topics
    ADD CONSTRAINT syllabus_topics_unit_id_fkey FOREIGN KEY (unit_id) REFERENCES lms.syllabus_units(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.syllabus_units
    ADD CONSTRAINT syllabus_units_syllabus_version_id_fkey FOREIGN KEY (syllabus_version_id) REFERENCES lms.syllabus_versions(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.syllabus_versions
    ADD CONSTRAINT syllabus_versions_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES core.institutions(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.syllabus_versions
    ADD CONSTRAINT syllabus_versions_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES lms.subjects(id) ON DELETE CASCADE;

ALTER TABLE ONLY lms.syllabus_versions
    ADD CONSTRAINT syllabus_versions_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES core.accounts(id);

ALTER TABLE ONLY lms.syllabuses
    ADD CONSTRAINT syllabuses_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES core.institutions(id);

ALTER TABLE ONLY lms.syllabuses
    ADD CONSTRAINT syllabuses_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES lms.subjects(id);

ALTER TABLE ONLY lms.syllabuses
    ADD CONSTRAINT syllabuses_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES core.accounts(id);

-- ---------- lms: indexes (80) ----------

CREATE INDEX idx_asa_submission_attempt ON lms.assignment_submission_attachments USING btree (submission_id, attempt_number);

CREATE INDEX idx_assessments_inst_created ON lms.assessments USING btree (institution_id, created_at);

CREATE INDEX idx_assessments_subject_created ON lms.assessments USING btree (subject_id, created_at);

CREATE INDEX idx_assessments_subject_status ON lms.assessments USING btree (subject_id, status);

CREATE INDEX idx_assignment_attachments_assignment_id ON lms.assignment_attachments USING btree (assignment_id);

CREATE INDEX idx_assignments_inst_created ON lms.assignments USING btree (institution_id, created_at);

CREATE INDEX idx_assignments_institution_status ON lms.assignments USING btree (institution_id, status) WHERE (deleted_at IS NULL);

CREATE INDEX idx_assignments_purge ON lms.assignments USING btree (purge_after) WHERE ((deleted_at IS NOT NULL) AND (purge_after IS NOT NULL));

CREATE INDEX idx_assignments_subject ON lms.assignments USING btree (subject_id, status);

CREATE INDEX idx_assignments_subject_created ON lms.assignments USING btree (subject_id, created_at);

CREATE INDEX idx_assignments_subject_status_active ON lms.assignments USING btree (subject_id, status) WHERE (deleted_at IS NULL);

CREATE INDEX idx_assignments_teacher_active ON lms.assignments USING btree (teacher_id) WHERE (deleted_at IS NULL);

CREATE INDEX idx_assignments_teacher_trash ON lms.assignments USING btree (teacher_id, deleted_at) WHERE (deleted_at IS NOT NULL);

CREATE INDEX idx_asub_assignment_id ON lms.assignment_submissions USING btree (assignment_id);

CREATE INDEX idx_asub_assignment_status ON lms.assignment_submissions USING btree (assignment_id, status);

CREATE INDEX idx_asub_institution_id ON lms.assignment_submissions USING btree (institution_id);

CREATE INDEX idx_asub_student_id ON lms.assignment_submissions USING btree (student_id);

CREATE INDEX idx_chat_message_stars_message ON lms.chat_message_stars USING btree (message_id);

CREATE INDEX idx_chat_message_stars_user_class ON lms.chat_message_stars USING btree (user_id, class_id);

CREATE INDEX idx_chat_messages_class ON lms.chat_messages USING btree (class_id, created_at DESC);

CREATE INDEX idx_chat_messages_pinned_until ON lms.chat_messages USING btree (is_pinned, pinned_until) WHERE (is_pinned = true);

CREATE INDEX idx_chat_presence_class_updated ON lms.chat_presence USING btree (class_id, updated_at DESC);

CREATE INDEX idx_chat_read_receipts_user_class ON lms.chat_read_receipts USING btree (user_id, class_id, read_at DESC);

CREATE INDEX idx_class_posts_class_id ON lms.class_posts USING btree (class_id);

CREATE INDEX idx_class_posts_created_at ON lms.class_posts USING btree (created_at);

CREATE INDEX idx_class_posts_due_date ON lms.class_posts USING btree (due_date);

CREATE INDEX idx_class_posts_teacher_id ON lms.class_posts USING btree (teacher_id);

CREATE INDEX idx_class_posts_unit_id ON lms.class_posts USING btree (unit_id);

CREATE INDEX idx_class_resources_class_id ON lms.class_resources USING btree (class_id);

CREATE INDEX idx_class_resources_is_pinned ON lms.class_resources USING btree (is_pinned);

CREATE INDEX idx_exam_prep_tasks_date ON lms.exam_prep_tasks USING btree (scheduled_date);

CREATE INDEX idx_exam_prep_tasks_timetable ON lms.exam_prep_tasks USING btree (timetable_id);

CREATE INDEX idx_exam_prep_tasks_unit ON lms.exam_prep_tasks USING btree (unit_id);

CREATE INDEX idx_exam_resources_exam_space_id ON lms.exam_resources USING btree (exam_space_id);

CREATE INDEX idx_exam_spaces_class_id ON lms.exam_spaces USING btree (class_id);

CREATE INDEX idx_exam_spaces_exam_date ON lms.exam_spaces USING btree (exam_date);

CREATE INDEX idx_exam_submissions_student ON lms.exam_submissions USING btree (student_id, exam_id);

CREATE INDEX idx_exam_timetables_class_id ON lms.exam_timetables USING btree (class_id);

CREATE INDEX idx_exam_timetables_status ON lms.exam_timetables USING btree (status);

CREATE INDEX idx_exam_topic_attachments_topic_id ON lms.exam_topic_attachments USING btree (exam_topic_id);

CREATE INDEX idx_exam_topic_sources_exam_topic_id ON lms.exam_topic_sources USING btree (exam_topic_id);

CREATE INDEX idx_exam_topic_sources_source_type ON lms.exam_topic_sources USING btree (source_type);

CREATE INDEX idx_exam_topics_exam_space_id ON lms.exam_topics USING btree (exam_space_id);

CREATE INDEX idx_exam_topics_source_id ON lms.exam_topics USING btree (source_id);

CREATE INDEX idx_faculty_feedback_forms_institution ON lms.faculty_feedback_forms USING btree (institution_id, published_at DESC);

CREATE INDEX idx_faculty_feedback_forms_teacher ON lms.faculty_feedback_forms USING btree (teacher_id, published_at DESC);

CREATE INDEX idx_faculty_feedback_responses_form ON lms.faculty_feedback_responses USING btree (form_id, submitted_at DESC);

CREATE INDEX idx_faculty_feedback_responses_institution ON lms.faculty_feedback_responses USING btree (institution_id, submitted_at DESC);

CREATE INDEX idx_module_progress_assessment ON lms.module_progress USING btree (assessment_id);

CREATE INDEX idx_module_progress_student ON lms.module_progress USING btree (student_id);

CREATE INDEX idx_poll_votes_poll_option_id ON lms.poll_votes USING btree (poll_option_id);

CREATE INDEX idx_post_comments_post_id ON lms.post_comments USING btree (post_id);

CREATE INDEX idx_post_comments_user_id ON lms.post_comments USING btree (user_id);

CREATE INDEX idx_post_reactions_post_id ON lms.post_reactions USING btree (post_id);

CREATE INDEX idx_quiz_answers_contest ON lms.quiz_answers USING btree (contest_id);

CREATE INDEX idx_quiz_answers_participant ON lms.quiz_answers USING btree (participant_id);

CREATE INDEX idx_quiz_contests_code ON lms.quiz_contests USING btree (contest_code);

CREATE INDEX idx_quiz_contests_teacher_id ON lms.quiz_contests USING btree (teacher_id);

CREATE INDEX idx_quiz_options_question_id ON lms.quiz_question_options USING btree (question_id);

CREATE INDEX idx_quiz_participants_contest ON lms.quiz_contest_participants USING btree (contest_id);

CREATE INDEX idx_quiz_participants_student ON lms.quiz_contest_participants USING btree (student_id);

CREATE INDEX idx_quiz_questions_quiz_id ON lms.quiz_questions USING btree (quiz_id);

CREATE INDEX idx_quizzes_teacher_id ON lms.quizzes USING btree (teacher_id);

CREATE UNIQUE INDEX idx_sh_submission_idempotency_key ON lms.submission_history USING btree (submission_id, idempotency_key) WHERE (idempotency_key IS NOT NULL);

CREATE INDEX idx_student_exam_preferences_student ON lms.student_exam_preferences USING btree (student_id);

CREATE INDEX idx_student_exam_preferences_timetable ON lms.student_exam_preferences USING btree (timetable_id);

CREATE INDEX idx_student_exam_progress_exam_space_id ON lms.student_exam_progress USING btree (exam_space_id);

CREATE INDEX idx_student_exam_progress_exam_topic_id ON lms.student_exam_progress USING btree (exam_topic_id);

CREATE INDEX idx_student_exam_progress_student_id ON lms.student_exam_progress USING btree (student_id);

CREATE INDEX idx_student_task_progress_status ON lms.student_task_progress USING btree (status);

CREATE INDEX idx_student_task_progress_student ON lms.student_task_progress USING btree (student_id);

CREATE INDEX idx_student_task_progress_task ON lms.student_task_progress USING btree (task_id);

CREATE INDEX idx_submission_history_graded_at ON lms.submission_history USING btree (graded_at) WHERE (graded_at IS NOT NULL);

CREATE INDEX idx_submission_history_submission_id ON lms.submission_history USING btree (submission_id);

CREATE INDEX idx_syllabus_topics_unit ON lms.syllabus_topics USING btree (unit_id, sort_order);

CREATE INDEX idx_syllabus_units_version ON lms.syllabus_units USING btree (syllabus_version_id, sort_order);

CREATE INDEX idx_syllabus_versions_course ON lms.syllabus_versions USING btree (institution_id, course_id, status);

CREATE INDEX idx_syllabus_versions_subject ON lms.syllabus_versions USING btree (subject_id);

CREATE INDEX idx_syllabuses_subject ON lms.syllabuses USING btree (subject_id, teacher_id);

CREATE UNIQUE INDEX uq_faculty_feedback_active_subject ON lms.faculty_feedback_forms USING btree (subject_id) WHERE (is_active AND (subject_id IS NOT NULL));

-- ---------- lms: updated_at triggers (20) ----------

create trigger trg_assignment_submissions_updated_at before update on lms.assignment_submissions
  for each row execute function core.set_updated_at();

create trigger trg_assignments_updated_at before update on lms.assignments
  for each row execute function core.set_updated_at();

create trigger trg_chat_messages_updated_at before update on lms.chat_messages
  for each row execute function core.set_updated_at();

create trigger trg_chat_presence_updated_at before update on lms.chat_presence
  for each row execute function core.set_updated_at();

create trigger trg_class_posts_updated_at before update on lms.class_posts
  for each row execute function core.set_updated_at();

create trigger trg_class_resources_updated_at before update on lms.class_resources
  for each row execute function core.set_updated_at();

create trigger trg_exam_prep_tasks_updated_at before update on lms.exam_prep_tasks
  for each row execute function core.set_updated_at();

create trigger trg_exam_resources_updated_at before update on lms.exam_resources
  for each row execute function core.set_updated_at();

create trigger trg_exam_spaces_updated_at before update on lms.exam_spaces
  for each row execute function core.set_updated_at();

create trigger trg_exam_student_stats_updated_at before update on lms.exam_student_stats
  for each row execute function core.set_updated_at();

create trigger trg_exam_timetables_updated_at before update on lms.exam_timetables
  for each row execute function core.set_updated_at();

create trigger trg_exam_topics_updated_at before update on lms.exam_topics
  for each row execute function core.set_updated_at();

create trigger trg_faculty_feedback_templates_updated_at before update on lms.faculty_feedback_templates
  for each row execute function core.set_updated_at();

create trigger trg_module_progress_updated_at before update on lms.module_progress
  for each row execute function core.set_updated_at();

create trigger trg_post_comments_updated_at before update on lms.post_comments
  for each row execute function core.set_updated_at();

create trigger trg_quizzes_updated_at before update on lms.quizzes
  for each row execute function core.set_updated_at();

create trigger trg_student_exam_preferences_updated_at before update on lms.student_exam_preferences
  for each row execute function core.set_updated_at();

create trigger trg_student_exam_progress_updated_at before update on lms.student_exam_progress
  for each row execute function core.set_updated_at();

create trigger trg_student_task_progress_updated_at before update on lms.student_task_progress
  for each row execute function core.set_updated_at();

create trigger trg_syllabus_versions_updated_at before update on lms.syllabus_versions
  for each row execute function core.set_updated_at();

-- ---------- prep: constraints (153) ----------

ALTER TABLE ONLY prep.achievement_definitions
    ADD CONSTRAINT achievement_definitions_pkey PRIMARY KEY (key);

ALTER TABLE ONLY prep.aptitude_activity_events
    ADD CONSTRAINT aptitude_activity_events_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.aptitude_cards
    ADD CONSTRAINT aptitude_cards_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.aptitude_contest_answers
    ADD CONSTRAINT aptitude_contest_answers_attempt_id_question_id_key UNIQUE (attempt_id, question_id);

ALTER TABLE ONLY prep.aptitude_contest_answers
    ADD CONSTRAINT aptitude_contest_answers_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.aptitude_contest_attempts
    ADD CONSTRAINT aptitude_contest_attempts_contest_id_user_id_key UNIQUE (contest_id, user_id);

ALTER TABLE ONLY prep.aptitude_contest_attempts
    ADD CONSTRAINT aptitude_contest_attempts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.aptitude_contest_questions
    ADD CONSTRAINT aptitude_contest_questions_pkey PRIMARY KEY (contest_id, question_id);

ALTER TABLE ONLY prep.aptitude_contests
    ADD CONSTRAINT aptitude_contests_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.aptitude_formula_shortcuts
    ADD CONSTRAINT aptitude_formula_shortcuts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.aptitude_mistakes
    ADD CONSTRAINT aptitude_mistakes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.aptitude_mistakes
    ADD CONSTRAINT aptitude_mistakes_user_id_question_id_key UNIQUE (user_id, question_id);

ALTER TABLE ONLY prep.aptitude_mock_attempt_answers
    ADD CONSTRAINT aptitude_mock_attempt_answers_attempt_id_question_id_key UNIQUE (attempt_id, question_id);

ALTER TABLE ONLY prep.aptitude_mock_attempt_answers
    ADD CONSTRAINT aptitude_mock_attempt_answers_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.aptitude_mock_attempts
    ADD CONSTRAINT aptitude_mock_attempts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.aptitude_mock_test_questions
    ADD CONSTRAINT aptitude_mock_test_questions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.aptitude_mock_test_questions
    ADD CONSTRAINT aptitude_mock_test_questions_test_id_question_id_key UNIQUE (test_id, question_id);

ALTER TABLE ONLY prep.aptitude_mock_tests
    ADD CONSTRAINT aptitude_mock_tests_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.aptitude_mock_tests
    ADD CONSTRAINT aptitude_mock_tests_slug_key UNIQUE (slug);

ALTER TABLE ONLY prep.aptitude_node_completion
    ADD CONSTRAINT aptitude_node_completion_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.aptitude_node_completion
    ADD CONSTRAINT aptitude_node_completion_user_id_node_id_key UNIQUE (user_id, node_id);

ALTER TABLE ONLY prep.aptitude_nodes
    ADD CONSTRAINT aptitude_nodes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.aptitude_nodes
    ADD CONSTRAINT aptitude_nodes_unit_id_node_number_key UNIQUE (unit_id, node_number);

ALTER TABLE ONLY prep.aptitude_practice_answers
    ADD CONSTRAINT aptitude_practice_answers_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.aptitude_practice_answers
    ADD CONSTRAINT aptitude_practice_answers_session_id_question_id_key UNIQUE (session_id, question_id);

ALTER TABLE ONLY prep.aptitude_practice_sessions
    ADD CONSTRAINT aptitude_practice_sessions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.aptitude_questions
    ADD CONSTRAINT aptitude_questions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.aptitude_saved_shortcuts
    ADD CONSTRAINT aptitude_saved_shortcuts_pkey PRIMARY KEY (user_id, shortcut_id);

ALTER TABLE ONLY prep.aptitude_speed_runs
    ADD CONSTRAINT aptitude_speed_runs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.aptitude_units
    ADD CONSTRAINT aptitude_units_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.aptitude_units
    ADD CONSTRAINT aptitude_units_slug_key UNIQUE (slug);

ALTER TABLE ONLY prep.aptitude_user_progress
    ADD CONSTRAINT aptitude_user_progress_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.aptitude_user_stats
    ADD CONSTRAINT aptitude_user_stats_pkey PRIMARY KEY (user_id);

ALTER TABLE ONLY prep.coding_contest_participants
    ADD CONSTRAINT coding_contest_participants_contest_id_user_id_key UNIQUE (contest_id, user_id);

ALTER TABLE ONLY prep.coding_contest_participants
    ADD CONSTRAINT coding_contest_participants_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.coding_contest_problems
    ADD CONSTRAINT coding_contest_problems_pkey PRIMARY KEY (contest_id, problem_id);

ALTER TABLE ONLY prep.coding_contest_submissions
    ADD CONSTRAINT coding_contest_submissions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.coding_contests
    ADD CONSTRAINT coding_contests_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.coding_contests
    ADD CONSTRAINT coding_contests_slug_key UNIQUE (slug);

ALTER TABLE ONLY prep.daily_challenges
    ADD CONSTRAINT daily_challenges_institution_id_challenge_date_key UNIQUE (institution_id, challenge_date);

ALTER TABLE ONLY prep.daily_challenges
    ADD CONSTRAINT daily_challenges_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.dsa_chapters
    ADD CONSTRAINT dsa_chapters_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.dsa_course_languages
    ADD CONSTRAINT dsa_course_languages_course_id_language_id_key UNIQUE (course_id, language_id);

ALTER TABLE ONLY prep.dsa_course_languages
    ADD CONSTRAINT dsa_course_languages_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.dsa_courses
    ADD CONSTRAINT dsa_courses_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.dsa_courses
    ADD CONSTRAINT dsa_courses_slug_key UNIQUE (slug);

ALTER TABLE ONLY prep.dsa_languages
    ADD CONSTRAINT dsa_languages_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.dsa_languages
    ADD CONSTRAINT dsa_languages_slug_key UNIQUE (slug);

ALTER TABLE ONLY prep.dsa_levels
    ADD CONSTRAINT dsa_levels_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.dsa_problem_examples
    ADD CONSTRAINT dsa_problem_examples_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.dsa_problem_hints
    ADD CONSTRAINT dsa_problem_hints_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.dsa_problem_language_content
    ADD CONSTRAINT dsa_problem_language_content_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.dsa_problem_language_content
    ADD CONSTRAINT dsa_problem_language_content_problem_id_language_id_key UNIQUE (problem_id, language_id);

ALTER TABLE ONLY prep.dsa_problem_tags
    ADD CONSTRAINT dsa_problem_tags_pkey PRIMARY KEY (problem_id, tag_id);

ALTER TABLE ONLY prep.dsa_problems
    ADD CONSTRAINT dsa_problems_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.dsa_problems
    ADD CONSTRAINT dsa_problems_slug_key UNIQUE (slug);

ALTER TABLE ONLY prep.dsa_student_problem_progress
    ADD CONSTRAINT dsa_student_problem_progress_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.dsa_student_problem_progress
    ADD CONSTRAINT dsa_student_problem_progress_student_id_problem_id_language_id_ UNIQUE (student_id, problem_id, language_id);

ALTER TABLE ONLY prep.dsa_submissions
    ADD CONSTRAINT dsa_submissions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.dsa_tags
    ADD CONSTRAINT dsa_tags_name_key UNIQUE (name);

ALTER TABLE ONLY prep.dsa_tags
    ADD CONSTRAINT dsa_tags_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.dsa_tags
    ADD CONSTRAINT dsa_tags_slug_key UNIQUE (slug);

ALTER TABLE ONLY prep.dsa_test_cases
    ADD CONSTRAINT dsa_test_cases_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.student_achievements
    ADD CONSTRAINT student_achievements_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.student_achievements
    ADD CONSTRAINT student_achievements_student_id_achievement_key_key UNIQUE (student_id, achievement_key);

ALTER TABLE ONLY prep.student_daily_challenges
    ADD CONSTRAINT student_daily_challenges_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.student_daily_challenges
    ADD CONSTRAINT student_daily_challenges_student_id_challenge_id_key UNIQUE (student_id, challenge_id);

ALTER TABLE ONLY prep.student_stats
    ADD CONSTRAINT student_stats_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.student_stats
    ADD CONSTRAINT student_stats_student_id_key UNIQUE (student_id);

ALTER TABLE ONLY prep.xp_transactions
    ADD CONSTRAINT xp_transactions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prep.aptitude_activity_events
    ADD CONSTRAINT aptitude_activity_events_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES core.institutions(id) ON DELETE SET NULL;

ALTER TABLE ONLY prep.aptitude_activity_events
    ADD CONSTRAINT aptitude_activity_events_unit_id_fkey FOREIGN KEY (unit_id) REFERENCES prep.aptitude_units(id) ON DELETE SET NULL;

ALTER TABLE ONLY prep.aptitude_activity_events
    ADD CONSTRAINT aptitude_activity_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_cards
    ADD CONSTRAINT aptitude_cards_node_id_fkey FOREIGN KEY (node_id) REFERENCES prep.aptitude_nodes(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_contest_answers
    ADD CONSTRAINT aptitude_contest_answers_attempt_id_fkey FOREIGN KEY (attempt_id) REFERENCES prep.aptitude_contest_attempts(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_contest_answers
    ADD CONSTRAINT aptitude_contest_answers_question_id_fkey FOREIGN KEY (question_id) REFERENCES prep.aptitude_questions(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_contest_attempts
    ADD CONSTRAINT aptitude_contest_attempts_contest_id_fkey FOREIGN KEY (contest_id) REFERENCES prep.aptitude_contests(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_contest_attempts
    ADD CONSTRAINT aptitude_contest_attempts_user_id_fkey FOREIGN KEY (user_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_contest_questions
    ADD CONSTRAINT aptitude_contest_questions_contest_id_fkey FOREIGN KEY (contest_id) REFERENCES prep.aptitude_contests(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_contest_questions
    ADD CONSTRAINT aptitude_contest_questions_question_id_fkey FOREIGN KEY (question_id) REFERENCES prep.aptitude_questions(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_contests
    ADD CONSTRAINT aptitude_contests_created_by_fkey FOREIGN KEY (created_by) REFERENCES core.accounts(id) ON DELETE SET NULL;

ALTER TABLE ONLY prep.aptitude_contests
    ADD CONSTRAINT aptitude_contests_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES core.institutions(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_formula_shortcuts
    ADD CONSTRAINT aptitude_formula_shortcuts_unit_id_fkey FOREIGN KEY (unit_id) REFERENCES prep.aptitude_units(id) ON DELETE SET NULL;

ALTER TABLE ONLY prep.aptitude_mistakes
    ADD CONSTRAINT aptitude_mistakes_question_id_fkey FOREIGN KEY (question_id) REFERENCES prep.aptitude_questions(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_mistakes
    ADD CONSTRAINT aptitude_mistakes_user_id_fkey FOREIGN KEY (user_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_mock_attempt_answers
    ADD CONSTRAINT aptitude_mock_attempt_answers_attempt_id_fkey FOREIGN KEY (attempt_id) REFERENCES prep.aptitude_mock_attempts(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_mock_attempt_answers
    ADD CONSTRAINT aptitude_mock_attempt_answers_question_id_fkey FOREIGN KEY (question_id) REFERENCES prep.aptitude_questions(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_mock_attempts
    ADD CONSTRAINT aptitude_mock_attempts_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES core.institutions(id) ON DELETE SET NULL;

ALTER TABLE ONLY prep.aptitude_mock_attempts
    ADD CONSTRAINT aptitude_mock_attempts_test_id_fkey FOREIGN KEY (test_id) REFERENCES prep.aptitude_mock_tests(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_mock_attempts
    ADD CONSTRAINT aptitude_mock_attempts_user_id_fkey FOREIGN KEY (user_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_mock_test_questions
    ADD CONSTRAINT aptitude_mock_test_questions_question_id_fkey FOREIGN KEY (question_id) REFERENCES prep.aptitude_questions(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_mock_test_questions
    ADD CONSTRAINT aptitude_mock_test_questions_test_id_fkey FOREIGN KEY (test_id) REFERENCES prep.aptitude_mock_tests(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_mock_tests
    ADD CONSTRAINT aptitude_mock_tests_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES core.institutions(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_node_completion
    ADD CONSTRAINT aptitude_node_completion_node_id_fkey FOREIGN KEY (node_id) REFERENCES prep.aptitude_nodes(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_node_completion
    ADD CONSTRAINT aptitude_node_completion_user_id_fkey FOREIGN KEY (user_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_nodes
    ADD CONSTRAINT aptitude_nodes_unit_id_fkey FOREIGN KEY (unit_id) REFERENCES prep.aptitude_units(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_practice_answers
    ADD CONSTRAINT aptitude_practice_answers_question_id_fkey FOREIGN KEY (question_id) REFERENCES prep.aptitude_questions(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_practice_answers
    ADD CONSTRAINT aptitude_practice_answers_session_id_fkey FOREIGN KEY (session_id) REFERENCES prep.aptitude_practice_sessions(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_practice_sessions
    ADD CONSTRAINT aptitude_practice_sessions_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES core.institutions(id) ON DELETE SET NULL;

ALTER TABLE ONLY prep.aptitude_practice_sessions
    ADD CONSTRAINT aptitude_practice_sessions_unit_id_fkey FOREIGN KEY (unit_id) REFERENCES prep.aptitude_units(id) ON DELETE SET NULL;

ALTER TABLE ONLY prep.aptitude_practice_sessions
    ADD CONSTRAINT aptitude_practice_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_questions
    ADD CONSTRAINT aptitude_questions_node_id_fkey FOREIGN KEY (node_id) REFERENCES prep.aptitude_nodes(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_saved_shortcuts
    ADD CONSTRAINT aptitude_saved_shortcuts_shortcut_id_fkey FOREIGN KEY (shortcut_id) REFERENCES prep.aptitude_formula_shortcuts(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_saved_shortcuts
    ADD CONSTRAINT aptitude_saved_shortcuts_user_id_fkey FOREIGN KEY (user_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_speed_runs
    ADD CONSTRAINT aptitude_speed_runs_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES core.institutions(id) ON DELETE SET NULL;

ALTER TABLE ONLY prep.aptitude_speed_runs
    ADD CONSTRAINT aptitude_speed_runs_unit_id_fkey FOREIGN KEY (unit_id) REFERENCES prep.aptitude_units(id) ON DELETE SET NULL;

ALTER TABLE ONLY prep.aptitude_speed_runs
    ADD CONSTRAINT aptitude_speed_runs_user_id_fkey FOREIGN KEY (user_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_user_progress
    ADD CONSTRAINT aptitude_user_progress_node_id_fkey FOREIGN KEY (node_id) REFERENCES prep.aptitude_nodes(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_user_progress
    ADD CONSTRAINT aptitude_user_progress_question_id_fkey FOREIGN KEY (question_id) REFERENCES prep.aptitude_questions(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_user_progress
    ADD CONSTRAINT aptitude_user_progress_unit_id_fkey FOREIGN KEY (unit_id) REFERENCES prep.aptitude_units(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_user_progress
    ADD CONSTRAINT aptitude_user_progress_user_id_fkey FOREIGN KEY (user_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.aptitude_user_stats
    ADD CONSTRAINT aptitude_user_stats_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES core.institutions(id) ON DELETE SET NULL;

ALTER TABLE ONLY prep.aptitude_user_stats
    ADD CONSTRAINT aptitude_user_stats_user_id_fkey FOREIGN KEY (user_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.coding_contest_participants
    ADD CONSTRAINT coding_contest_participants_contest_id_fkey FOREIGN KEY (contest_id) REFERENCES prep.coding_contests(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.coding_contest_participants
    ADD CONSTRAINT coding_contest_participants_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES core.institutions(id) ON DELETE SET NULL;

ALTER TABLE ONLY prep.coding_contest_participants
    ADD CONSTRAINT coding_contest_participants_user_id_fkey FOREIGN KEY (user_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.coding_contest_problems
    ADD CONSTRAINT coding_contest_problems_contest_id_fkey FOREIGN KEY (contest_id) REFERENCES prep.coding_contests(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.coding_contest_problems
    ADD CONSTRAINT coding_contest_problems_problem_id_fkey FOREIGN KEY (problem_id) REFERENCES prep.dsa_problems(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.coding_contest_submissions
    ADD CONSTRAINT coding_contest_submissions_contest_id_fkey FOREIGN KEY (contest_id) REFERENCES prep.coding_contests(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.coding_contest_submissions
    ADD CONSTRAINT coding_contest_submissions_dsa_submission_id_fkey FOREIGN KEY (dsa_submission_id) REFERENCES prep.dsa_submissions(id) ON DELETE SET NULL;

ALTER TABLE ONLY prep.coding_contest_submissions
    ADD CONSTRAINT coding_contest_submissions_language_id_fkey FOREIGN KEY (language_id) REFERENCES prep.dsa_languages(id);

ALTER TABLE ONLY prep.coding_contest_submissions
    ADD CONSTRAINT coding_contest_submissions_problem_id_fkey FOREIGN KEY (problem_id) REFERENCES prep.dsa_problems(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.coding_contest_submissions
    ADD CONSTRAINT coding_contest_submissions_user_id_fkey FOREIGN KEY (user_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.coding_contests
    ADD CONSTRAINT coding_contests_created_by_fkey FOREIGN KEY (created_by) REFERENCES core.accounts(id) ON DELETE SET NULL;

ALTER TABLE ONLY prep.coding_contests
    ADD CONSTRAINT coding_contests_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES core.institutions(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.daily_challenges
    ADD CONSTRAINT daily_challenges_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES core.institutions(id);

ALTER TABLE ONLY prep.dsa_chapters
    ADD CONSTRAINT dsa_chapters_course_id_fkey FOREIGN KEY (course_id) REFERENCES prep.dsa_courses(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.dsa_course_languages
    ADD CONSTRAINT dsa_course_languages_course_id_fkey FOREIGN KEY (course_id) REFERENCES prep.dsa_courses(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.dsa_course_languages
    ADD CONSTRAINT dsa_course_languages_language_id_fkey FOREIGN KEY (language_id) REFERENCES prep.dsa_languages(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.dsa_levels
    ADD CONSTRAINT dsa_levels_chapter_id_fkey FOREIGN KEY (chapter_id) REFERENCES prep.dsa_chapters(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.dsa_problem_examples
    ADD CONSTRAINT dsa_problem_examples_problem_id_fkey FOREIGN KEY (problem_id) REFERENCES prep.dsa_problems(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.dsa_problem_hints
    ADD CONSTRAINT dsa_problem_hints_problem_id_fkey FOREIGN KEY (problem_id) REFERENCES prep.dsa_problems(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.dsa_problem_language_content
    ADD CONSTRAINT dsa_problem_language_content_language_id_fkey FOREIGN KEY (language_id) REFERENCES prep.dsa_languages(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.dsa_problem_language_content
    ADD CONSTRAINT dsa_problem_language_content_problem_id_fkey FOREIGN KEY (problem_id) REFERENCES prep.dsa_problems(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.dsa_problem_tags
    ADD CONSTRAINT dsa_problem_tags_problem_id_fkey FOREIGN KEY (problem_id) REFERENCES prep.dsa_problems(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.dsa_problem_tags
    ADD CONSTRAINT dsa_problem_tags_tag_id_fkey FOREIGN KEY (tag_id) REFERENCES prep.dsa_tags(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.dsa_problems
    ADD CONSTRAINT dsa_problems_created_by_fkey FOREIGN KEY (created_by) REFERENCES core.accounts(id);

ALTER TABLE ONLY prep.dsa_problems
    ADD CONSTRAINT dsa_problems_level_id_fkey FOREIGN KEY (level_id) REFERENCES prep.dsa_levels(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.dsa_student_problem_progress
    ADD CONSTRAINT dsa_student_problem_progress_language_id_fkey FOREIGN KEY (language_id) REFERENCES prep.dsa_languages(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.dsa_student_problem_progress
    ADD CONSTRAINT dsa_student_problem_progress_problem_id_fkey FOREIGN KEY (problem_id) REFERENCES prep.dsa_problems(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.dsa_student_problem_progress
    ADD CONSTRAINT dsa_student_problem_progress_student_id_fkey FOREIGN KEY (student_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.dsa_submissions
    ADD CONSTRAINT dsa_submissions_language_id_fkey FOREIGN KEY (language_id) REFERENCES prep.dsa_languages(id);

ALTER TABLE ONLY prep.dsa_submissions
    ADD CONSTRAINT dsa_submissions_problem_id_fkey FOREIGN KEY (problem_id) REFERENCES prep.dsa_problems(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.dsa_submissions
    ADD CONSTRAINT dsa_submissions_student_id_fkey FOREIGN KEY (student_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.dsa_test_cases
    ADD CONSTRAINT dsa_test_cases_problem_id_fkey FOREIGN KEY (problem_id) REFERENCES prep.dsa_problems(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.student_achievements
    ADD CONSTRAINT student_achievements_achievement_key_fkey FOREIGN KEY (achievement_key) REFERENCES prep.achievement_definitions(key) ON DELETE CASCADE;

ALTER TABLE ONLY prep.student_achievements
    ADD CONSTRAINT student_achievements_student_id_fkey FOREIGN KEY (student_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.student_daily_challenges
    ADD CONSTRAINT student_daily_challenges_challenge_id_fkey FOREIGN KEY (challenge_id) REFERENCES prep.daily_challenges(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.student_daily_challenges
    ADD CONSTRAINT student_daily_challenges_student_id_fkey FOREIGN KEY (student_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.student_stats
    ADD CONSTRAINT student_stats_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES core.institutions(id);

ALTER TABLE ONLY prep.student_stats
    ADD CONSTRAINT student_stats_student_id_fkey FOREIGN KEY (student_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY prep.xp_transactions
    ADD CONSTRAINT xp_transactions_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES core.institutions(id);

ALTER TABLE ONLY prep.xp_transactions
    ADD CONSTRAINT xp_transactions_student_id_fkey FOREIGN KEY (student_id) REFERENCES core.accounts(id) ON DELETE CASCADE;

-- ---------- prep: indexes (58) ----------

CREATE INDEX idx_apt_activity_user ON prep.aptitude_activity_events USING btree (user_id, created_at DESC);

CREATE INDEX idx_apt_contest_attempt_contest ON prep.aptitude_contest_attempts USING btree (contest_id, score DESC);

CREATE INDEX idx_apt_contests_institution ON prep.aptitude_contests USING btree (institution_id, starts_at);

CREATE INDEX idx_apt_contests_institution_window ON prep.aptitude_contests USING btree (institution_id, starts_at, ends_at);

CREATE INDEX idx_apt_contests_published_window ON prep.aptitude_contests USING btree (is_published, starts_at, ends_at);

CREATE INDEX idx_apt_formula_topic ON prep.aptitude_formula_shortcuts USING btree (topic, sort_order);

CREATE INDEX idx_apt_mistakes_user ON prep.aptitude_mistakes USING btree (user_id, mastered, last_mistake_at DESC);

CREATE INDEX idx_apt_mock_attempt_user ON prep.aptitude_mock_attempts USING btree (user_id, started_at DESC);

CREATE INDEX idx_apt_mock_tests_institution ON prep.aptitude_mock_tests USING btree (institution_id, sort_order);

CREATE INDEX idx_apt_node_completion_node_id ON prep.aptitude_node_completion USING btree (node_id);

CREATE INDEX idx_apt_node_completion_user_id ON prep.aptitude_node_completion USING btree (user_id);

CREATE INDEX idx_apt_practice_answers_session ON prep.aptitude_practice_answers USING btree (session_id);

CREATE INDEX idx_apt_practice_user ON prep.aptitude_practice_sessions USING btree (user_id, started_at DESC);

CREATE INDEX idx_apt_progress_node_id ON prep.aptitude_user_progress USING btree (node_id);

CREATE INDEX idx_apt_progress_unit_id ON prep.aptitude_user_progress USING btree (unit_id);

CREATE INDEX idx_apt_progress_user_id ON prep.aptitude_user_progress USING btree (user_id);

CREATE UNIQUE INDEX idx_apt_progress_user_question ON prep.aptitude_user_progress USING btree (user_id, question_id);

CREATE INDEX idx_apt_speed_user ON prep.aptitude_speed_runs USING btree (user_id, started_at DESC);

CREATE INDEX idx_apt_user_stats_institution ON prep.aptitude_user_stats USING btree (institution_id);

CREATE INDEX idx_aptitude_cards_node_id ON prep.aptitude_cards USING btree (node_id);

CREATE INDEX idx_aptitude_cards_sort_order ON prep.aptitude_cards USING btree (sort_order);

CREATE INDEX idx_aptitude_nodes_sort_order ON prep.aptitude_nodes USING btree (sort_order);

CREATE INDEX idx_aptitude_nodes_unit_id ON prep.aptitude_nodes USING btree (unit_id);

CREATE INDEX idx_aptitude_questions_node_id ON prep.aptitude_questions USING btree (node_id);

CREATE INDEX idx_aptitude_questions_sort_order ON prep.aptitude_questions USING btree (sort_order);

CREATE INDEX idx_aptitude_questions_text_lookup ON prep.aptitude_questions USING gin (to_tsvector('simple'::regconfig, question_text));

CREATE INDEX idx_aptitude_questions_type ON prep.aptitude_questions USING btree (question_type);

CREATE UNIQUE INDEX idx_aptitude_units_slug ON prep.aptitude_units USING btree (slug);

CREATE INDEX idx_aptitude_units_sort_order ON prep.aptitude_units USING btree (sort_order);

CREATE INDEX idx_aptitude_units_topic ON prep.aptitude_units USING btree (category);

CREATE INDEX idx_coding_contest_problems_problem ON prep.coding_contest_problems USING btree (problem_id);

CREATE INDEX idx_coding_contests_institution ON prep.coding_contests USING btree (institution_id, starts_at, ends_at);

CREATE INDEX idx_coding_contests_window ON prep.coding_contests USING btree (is_published, starts_at, ends_at);

CREATE INDEX idx_coding_participants_leaderboard ON prep.coding_contest_participants USING btree (contest_id, total_score DESC, last_accepted_at);

CREATE INDEX idx_coding_participants_user ON prep.coding_contest_participants USING btree (user_id, joined_at DESC);

CREATE INDEX idx_coding_submissions_contest_problem ON prep.coding_contest_submissions USING btree (contest_id, problem_id, submitted_at DESC);

CREATE INDEX idx_coding_submissions_contest_user ON prep.coding_contest_submissions USING btree (contest_id, user_id, submitted_at DESC);

CREATE UNIQUE INDEX idx_coding_submissions_one_accepted ON prep.coding_contest_submissions USING btree (contest_id, problem_id, user_id) WHERE (is_accepted = true);

CREATE UNIQUE INDEX idx_daily_challenges_system_date ON prep.daily_challenges USING btree (challenge_date) WHERE (institution_id IS NULL);

CREATE INDEX idx_dsa_chapters_course_id ON prep.dsa_chapters USING btree (course_id);

CREATE INDEX idx_dsa_chapters_sort_order ON prep.dsa_chapters USING btree (sort_order);

CREATE INDEX idx_dsa_hints_problem_id ON prep.dsa_problem_hints USING btree (problem_id);

CREATE INDEX idx_dsa_lang_content_problem ON prep.dsa_problem_language_content USING btree (problem_id);

CREATE INDEX idx_dsa_levels_chapter_id ON prep.dsa_levels USING btree (chapter_id);

CREATE INDEX idx_dsa_levels_sort_order ON prep.dsa_levels USING btree (sort_order);

CREATE INDEX idx_dsa_problem_examples_problem_id ON prep.dsa_problem_examples USING btree (problem_id);

CREATE INDEX idx_dsa_problems_level_id ON prep.dsa_problems USING btree (level_id);

CREATE INDEX idx_dsa_problems_sort_order ON prep.dsa_problems USING btree (sort_order);

CREATE INDEX idx_dsa_progress_problem_id ON prep.dsa_student_problem_progress USING btree (problem_id);

CREATE INDEX idx_dsa_progress_student_id ON prep.dsa_student_problem_progress USING btree (student_id);

CREATE INDEX idx_dsa_submissions_problem_id ON prep.dsa_submissions USING btree (problem_id);

CREATE INDEX idx_dsa_submissions_student_id ON prep.dsa_submissions USING btree (student_id);

CREATE INDEX idx_dsa_submissions_submitted_at ON prep.dsa_submissions USING btree (submitted_at DESC);

CREATE INDEX idx_dsa_test_cases_problem_id ON prep.dsa_test_cases USING btree (problem_id);

CREATE INDEX idx_student_daily_challenges_student ON prep.student_daily_challenges USING btree (student_id);

CREATE INDEX idx_student_stats_institution ON prep.student_stats USING btree (institution_id);

CREATE INDEX idx_xp_transactions_created ON prep.xp_transactions USING btree (created_at);

CREATE INDEX idx_xp_transactions_student ON prep.xp_transactions USING btree (student_id, created_at DESC);

-- ---------- prep: updated_at triggers (14) ----------

create trigger trg_aptitude_cards_updated_at before update on prep.aptitude_cards
  for each row execute function core.set_updated_at();

create trigger trg_aptitude_contests_updated_at before update on prep.aptitude_contests
  for each row execute function core.set_updated_at();

create trigger trg_aptitude_mock_tests_updated_at before update on prep.aptitude_mock_tests
  for each row execute function core.set_updated_at();

create trigger trg_aptitude_nodes_updated_at before update on prep.aptitude_nodes
  for each row execute function core.set_updated_at();

create trigger trg_aptitude_questions_updated_at before update on prep.aptitude_questions
  for each row execute function core.set_updated_at();

create trigger trg_aptitude_units_updated_at before update on prep.aptitude_units
  for each row execute function core.set_updated_at();

create trigger trg_aptitude_user_progress_updated_at before update on prep.aptitude_user_progress
  for each row execute function core.set_updated_at();

create trigger trg_aptitude_user_stats_updated_at before update on prep.aptitude_user_stats
  for each row execute function core.set_updated_at();

create trigger trg_coding_contests_updated_at before update on prep.coding_contests
  for each row execute function core.set_updated_at();

create trigger trg_dsa_chapters_updated_at before update on prep.dsa_chapters
  for each row execute function core.set_updated_at();

create trigger trg_dsa_courses_updated_at before update on prep.dsa_courses
  for each row execute function core.set_updated_at();

create trigger trg_dsa_levels_updated_at before update on prep.dsa_levels
  for each row execute function core.set_updated_at();

create trigger trg_dsa_problems_updated_at before update on prep.dsa_problems
  for each row execute function core.set_updated_at();

create trigger trg_student_stats_updated_at before update on prep.student_stats
  for each row execute function core.set_updated_at();

commit;
