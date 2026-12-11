export type UserRole = 'institution' | 'admin' | 'teacher' | 'student';

export interface UserProgression {
    total_xp: number;
    total_coins: number;
    current_level: number;
    current_streak: number;
    longest_streak: number;
    modules_completed: number;
}

export interface User {
    id: string;
    email: string;
    role: UserRole;
    persona?: string | null;
    institution_id: string;
    full_name: string;
    department_id?: string | null;
    institution_name?: string;
    department_name?: string;
    /** Lightweight gamification snapshot embedded by GET /auth/me (students only, null otherwise). */
    progression?: UserProgression | null;
    avatar?: number | null;
    status?: 'active' | 'pending' | 'rejected';
    // Profile details collected during post-signup onboarding (or editable later
    // from the profile screen).
    semester?: number | null;
    year?: number | null;
    birthday?: string | null;
    phone_number?: string | null;
    sex?: string | null;
    register_number?: string | null;
    roll_number?: string | null;
    year_section?: string | null;
    address?: string | null;
    bio?: string | null;
}

export interface Session {
    access_token: string;
    refresh_token?: string;
}

export interface LoginResponse {
    user: User;
    session: Session;
}

export interface Class {
    id: string;
    name: string;
    subject?: string;
    subject_id?: string;
    class_name?: string;
    section?: string;
    description?: string;
    avatar_url?: string;
    invite_code?: string;
    teacher_id: string;
    institution_id: string;
    department_id?: string;
    created_at: string;
    updated_at: string;
    teacher?: { full_name: string; email: string };
    _count?: { students: number };
    subjects?: {
        id: string;
        name: string;
        class_name?: string;
        code?: string;
        semester?: string | number;
        updated_at?: string;
        departments?: { name?: string } | { name?: string }[];
    };
}

export interface Post {
    id: string;
    content: string;
    class_id: string;
    author_id: string;
    is_pinned: boolean;
    allow_comments?: boolean;
    type?: string;
    title?: string;
    unit_id?: string;
    due_date?: string | null;
    semester?: string;
    section?: string;
    created_at: string;
    author?: { full_name: string; email: string };
    unit?: { id: string; name: string; sort_order: number };
    post_attachments?: PostAttachment[];
    reactions?: Reaction[];
    comments?: Comment[];
    _count?: { comments: number; reactions: number };
    user_reaction?: Reaction | null;
    has_reacted?: boolean;
}

export interface PostAttachment {
    id: string;
    post_id: string;
    file_url: string;
    file_name: string;
    file_type: string;
    uploaded_at: string;
}

export interface Comment {
    id: string;
    content: string;
    post_id: string;
    author_id: string;
    created_at: string;
    author?: { full_name: string; email: string; role?: UserRole; avatar?: number | null };
}

export interface Reaction {
    id: string;
    reaction_type: string;
    user_id: string;
    post_id?: string;
    message_id?: string;
}

export interface Resource {
    id: string;
    name: string;
    file_url: string;
    file_type: string;
    file_size: number;
    is_pinned: boolean;
    class_id: string;
    uploaded_by: string;
    created_at: string;
    uploader?: { full_name: string };
}

export interface ChatMessage {
    id: string;
    content: string;
    message_type: 'TEXT' | 'IMAGE' | 'FILE' | 'POLL';
    class_id: string;
    sender_id: string;
    reply_to_id?: string;
    is_pinned: boolean;
    pinned_until?: string;
    is_deleted?: boolean;
    is_forwarded?: boolean;
    file_url?: string;
    file_name?: string;
    edited_at?: string;
    created_at: string;
    sender?: { full_name: string; email: string; avatar_no?: number | null; role?: string };
    reactions?: Reaction[];
    reply_to?: ChatMessage;
    poll?: Poll;
}

export interface Poll {
    id: string;
    question: string;
    options: PollOption[];
    message_id: string;
    status?: string;
}

export interface PollOption {
    id: string;
    text: string;
    poll_id: string;
    _count?: { votes: number };
    votes?: { user_id: string }[];
}

export interface Assessment {
    id: string;
    title?: string;
    topic?: string;
    topic_name?: string;
    subject?: string;
    question_count: number;
    duration_minutes: number;
    duration?: number;
    class_id: string;
    teacher_id: string;
    status: 'draft' | 'published' | 'closed';
    scheduled_at?: string;
    created_at: string;
    class?: { name: string };
    teacher?: { full_name: string };
    _count?: { responses: number };
    taken?: boolean;
    completed?: boolean;
    best_score?: number | null;
    progress?: {
        completed: boolean;
        revision_mode: boolean;
        completion_count: number;
        best_score: number | null;
        first_completed_at: string | null;
        rewards_awarded: boolean;
        summary_read: boolean;
        flashcards_completed: boolean;
    };
    flashcards?: Flashcard[];
    summary?: TopicOverview | null;
    study_flashcards?: StudyFlashcard[];
}

export interface Flashcard {
    id: string;
    question: string;
    options: string[];
    correct_answer: string;
    explanation?: string;
    assessment_id: string;
}

export interface AssessmentResponse {
    id: string;
    assessment_id: string;
    student_id: string;
    answers: { flashcard_id: string; student_answer: string }[];
    score?: number;
    total?: number;
    submitted_at: string;
}

export interface TopicOverview {
    overview: string;
    keyConcepts: string[];
    importantPoints: string[];
    quickSummary: string;
}

export interface StudyFlashcard {
    id: string;
    question: string;
    answer: string;
    teacher_edited?: boolean;
}

export interface AssignmentAttachment {
    id: string;
    assignment_id: string;
    file_url: string;
    file_name: string;
    file_type: string;
    file_size: number;
    uploaded_by: string;
    created_at: string;
}

export interface Assignment {
    id: string;
    title: string;
    description: string;
    due_date: string | null;
    class_id?: string;
    subject_id?: string;
    teacher_id: string;
    max_score?: number;
    assignment_type?: string;
    difficulty?: string;
    instructions?: string;
    status?: string;
    section?: string;
    created_at: string;
    updated_at?: string;
    class?: { name: string };
    submissions?: AssignmentSubmission[];
    submission?: AssignmentSubmission;
    assignment_attachments?: AssignmentAttachment[];
    _count?: { submissions: number };
}

export interface SubmissionHistoryEntry {
    id: string;
    submission_id: string;
    attempt_number: number;
    text_content?: string | null;
    is_late?: boolean;
    submitted_at: string;
    score?: number | null;
    teacher_comment?: string | null;
    graded_by?: string | null;
    graded_at?: string | null;
}

export interface AssignmentSubmission {
    id: string;
    assignment_id: string;
    student_id: string;
    text_content?: string;
    file_url?: string;
    files?: Array<{ url: string; name: string; size?: number; type?: string; attempt_number?: number | null }>;
    score?: number;
    teacher_comment?: string;
    status?: string;
    submitted_at: string;
    graded_at?: string;
    current_attempt?: number;
    submission_history?: SubmissionHistoryEntry[];
    student?: { full_name: string; email: string; avatar_url?: string; avatar_no?: number };
}

export interface CalendarEvent {
    id: string;
    title: string;
    description?: string;
    date: string;
    type: 'event' | 'deadline';
    class_id: string;
    created_at: string;
}

export interface ExamSpace {
    id: string;
    title: string;
    description?: string;
    class_id: string;
    is_important?: boolean;
    exam_date?: string;
    created_at: string;
    topics?: ExamTopic[];
    exam_resources?: ExamResource[];
    _count?: { topics: number };
}

export interface ExamResource {
    id: string;
    exam_space_id: string;
    title: string;
    description?: string;
    file_url: string;
    type?: string;
    uploaded_by: string;
    created_at: string;
}

export interface ExamTopicAttachment {
    id: string;
    exam_topic_id: string;
    file_url: string;
    file_name: string;
    file_type?: string;
    file_size?: number;
    uploaded_by: string;
    created_at: string;
}

export interface ExamTopic {
    id: string;
    title: string;
    description?: string;
    priority?: 'high' | 'medium' | 'low';
    importance?: 'LOW' | 'MEDIUM' | 'HIGH' | 'VERY_HIGH';
    is_completed?: boolean;
    completed?: boolean;
    exam_space_id?: string;
    checklist?: ChecklistItem[];
    attachments?: ExamTopicAttachment[];
    exam_topic_attachments?: ExamTopicAttachment[];
    source_type?: string;
    unit?: string;
    exam_topic_weightage?: Array<{ importance: string }>;
}

// ── Exam Mode Re-Architecture Types ─────────────────────────

export type LearningPathType = 'detailed' | 'quick' | 'intensive';
export type ExamTimetableStatus = 'draft' | 'published' | 'archived';
export type ExamTaskStatus = 'not_started' | 'in_progress' | 'completed' | 'revision_completed';

export interface TaskLearningContent {
    detailed?: {
        summary?: string;
        fullExplanation?: string;
        keyConcepts?: string[];
        examples?: Array<{ title: string; explanation: string }>;
        diagramsOrVisuals?: Array<{ title: string; description: string; imageUrl?: string }>;
    };
    quick?: {
        overview?: string;
        bulletPoints?: string[];
        keyDefinitions?: Array<{ term: string; definition: string }>;
        formulae?: string[];
    };
    intensive?: {
        examTips?: string[];
        mustKnowPoints?: string[];
        frequentlyAskedQuestions?: Array<{ question: string; answer: string }>;
        mnemonics?: string[];
    };
}

export interface TaskQuickRevisionData {
    summary: string;
    keyDefinitions: Array<{ term: string; definition: string }>;
    keyFormulas?: string[];
    flashcardQuestions: Array<{ q: string; a: string }>;
}

export interface ExamTimetable {
    id: string;
    class_id: string;
    title: string;
    exam_date: string;
    prep_start_date: string;
    syllabus_version_id?: string | null;
    status: ExamTimetableStatus;
    created_by?: string | null;
    created_at?: string;
    updated_at?: string;
    class_name?: string;
    subject_name?: string;
    tasks_count?: number;
    completed_tasks_count?: number;
}

export interface StudentTaskProgress {
    id: string;
    student_id: string;
    task_id: string;
    status: ExamTaskStatus;
    active_learning_path: LearningPathType;
    completed_at?: string | null;
    revision_completed_at?: string | null;
    rescheduled_date?: string | null;
    notes?: string | null;
    xp_awarded?: boolean;
    quiz_score?: number | null;
    quiz_total?: number | null;
    xp_earned?: number | null;
    time_spent_seconds?: number | null;
    created_at?: string;
    updated_at?: string;
}

export interface ExamStudentStats {
    id?: string;
    student_id: string;
    timetable_id: string;
    total_xp: number;
    current_streak: number;
    longest_streak: number;
    last_activity_date?: string | null;
    learning_progress_pct: number;
    revision_progress_pct: number;
    created_at?: string;
    updated_at?: string;
}

export interface ExamPrepQuizQuestion {
    id: string;
    question: string;
    options: string[];
    correct_index: number;
    explanation: string;
    topic_hint?: string;
}

export interface ExamPrepQuizData {
    questions: ExamPrepQuizQuestion[];
    sub_headings?: string[];
    passing_score?: number;
}

export interface ExamPrepTask {
    id: string;
    timetable_id: string;
    unit_id?: string | null;
    topic_id?: string | null;
    title: string;
    chapter_name?: string;
    topic_name?: string;
    node_type?: 'study' | 'quiz';
    sub_topics?: string[];
    importance?: 'VERY_HIGH' | 'HIGH' | 'MEDIUM' | 'LOW';
    marks_weightage?: number;
    scheduled_date: string;
    estimated_minutes: number;
    sequence_order: number;
    learning_content?: TaskLearningContent;
    quick_revision_data?: TaskQuickRevisionData;
    quiz_data?: ExamPrepQuizData;
    created_at?: string;
    updated_at?: string;
    student_progress?: StudentTaskProgress;
    is_bookmarked?: boolean;
}

export interface StudentExamPreference {
    id: string;
    student_id: string;
    timetable_id: string;
    selected_path: LearningPathType;
    bookmarked_topic_ids: string[];
    created_at?: string;
    updated_at?: string;
}

export interface ChapterRevision {
    unit_id: string;
    chapter_name: string;
    total_tasks: number;
    completed_tasks: number;
    all_completed: boolean;
    quick_revision_notes: Array<{
        topic_name: string;
        keyDefinitions: Array<{ term: string; definition: string }>;
        keyFormulas?: string[];
        summary?: string;
    }>;
}

export interface FinalRevisionOverview {
    timetable: ExamTimetable;
    total_tasks: number;
    completed_tasks: number;
    revision_tasks_count: number;
    chapters: ChapterRevision[];
    all_formulas: Array<{ topic: string; formula: string }>;
    all_faqs: Array<{ question: string; answer: string; topic: string }>;
    bookmarked_tasks: ExamPrepTask[];
}

export interface ChecklistItem {
    id: string;
    text: string;
    is_checked: boolean;
    topic_id: string;
}

export interface Department {
    id: string;
    name: string;
    institution_id: string;
    hod_id?: string;
    hod?: { full_name: string; email: string };
    _count?: { teachers: number };
}

export interface SyllabusTopic {
    id: string;
    name: string;
    sort_order: number;
    confidence: number | null;
    approved: boolean;
}

export interface SyllabusUnit {
    id: string;
    name: string;
    sort_order: number;
    topics: SyllabusTopic[];
}

export interface SyllabusVersion {
    id: string;
    version_number: number;
    status: string;
    units: SyllabusUnit[];
    warnings: string[];
    subject_name?: string;
    course_id?: string;
    source_file_name?: string;
    published_at?: string;
    ai_metadata?: Record<string, any>;
}

export interface SyllabusMatch {
    id: string;
    subjectName: string;
    courseId: string;
    versionNumber: number;
    publishedAt: string;
    totalUnits: number;
    totalTopics: number;
}

export interface TeacherSubject {
    id: string;
    subject_id: string;
    section: string;
    subjects: {
        id: string;
        name: string;
        code: string;
        semester: number;
        class_name: string;
        year: string;
        course_id: string;
        departments: { name: string };
    };
    approvedSyllabus?: {
        id: string;
        version_number: number;
        status: string;
        published_at: string;
    } | null;
}

export interface UploadResult {
    file_url: string;
    file_name: string;
    file_type: string;
    file_size: number;
}

export interface SyllabusDetail {
    id: string;
    version_number: number;
    status: string;
    subject_name: string;
    units: SyllabusUnit[];
}

export interface Student {
    id: string;
    full_name: string;
    email: string;
    user_id: string;
}

export interface AppNotification {
    id: string;
    institution_id: string;
    user_id: string | null;
    subject_id: string | null;
    section: string | null;
    type: 'assignment' | 'assessment' | 'exam' | 'grade' | 'submission_pending' | 'student_enrolled' | 'new_question' | 'approval_request' | 'general' | 'chat_message';
    title: string;
    body: string | null;
    reference_id: string | null;
    read: boolean;
    created_at: string;
}

export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'read' | 'failed';
export type ChatRole = 'admin' | 'moderator' | 'member';

export interface ExtendedChatMessage extends ChatMessage {
    status?: MessageStatus;
    edited_at?: string;
    forwarded_from?: {
        sender_id: string;
        sender_name: string;
    };
    mentions?: string[];
    file_size?: number;
    file_type?: string;
    uploadId?: string;
}

export interface UploadProgress {
    id: string;
    fileName: string;
    fileSize: number;
    progress: number;
    status: 'pending' | 'uploading' | 'done' | 'failed' | 'cancelled';
    error?: string;
    abortController?: AbortController;
    fileInfo?: { uri: string; name: string; type: string; size: number };
}

export interface TypingUser {
    userId: string;
    userName: string;
    classId: string;
    timestamp: number;
}

export interface ChatPermissions {
    canDeleteAny: boolean;
    canPin: boolean;
    canClosePoll: boolean;
    canManageAttachments: boolean;
    canModerate: boolean;
}

export interface ChatSearchResult {
    messages: ExtendedChatMessage[];
    total: number;
    hasMore: boolean;
}

export interface PendingMessage {
    id: string;
    classId: string;
    content: string;
    messageType: 'TEXT' | 'IMAGE' | 'FILE' | 'POLL';
    replyToId?: string;
    fileUri?: string;
    fileName?: string;
    fileType?: string;
    createdAt: string;
    retryCount: number;
}

export interface MessageGroup {
    date: string;
    messages: ExtendedChatMessage[];
    senderId: string;
}

// ── Student Progression ──────────────────────────────────────

export interface LevelInfo {
    level: number;
    xp: number;
    xpForNext: number;
    progressPct: number;
}

export interface MyProgression {
    stats: {
        total_xp: number;
        total_coins: number;
        current_level: number;
        current_streak: number;
        longest_streak: number;
        last_activity_date: string;
        modules_completed: number;
    };
    level: LevelInfo;
    achievements_unlocked: string[];
    daily_challenge: {
        id: string;
        title: string;
        description: string;
        xp_reward: number;
        coins_reward: number;
        claimed: boolean;
    } | null;
}

export interface AchievementCatalogItem {
    id: string;
    key: string;
    name: string;
    description: string;
    icon: string;
    xp_reward: number;
    coins_reward: number;
    unlocked: boolean;
    unlocked_at: string | null;
}

export interface RewardEntry {
    action: string;
    xp: number;
    coins: number;
}

export interface AssessmentProgressPayload {
    module_progress: {
        id: string;
        first_completed_at: string | null;
        completion_count: number;
        best_score: number | null;
    };
    is_first_completion: boolean;
    improved: boolean;
    rewards: RewardEntry[];
    total_xp_earned: number;
    total_coins_earned: number;
    stats: {
        total_xp: number;
        total_coins: number;
        current_level: number;
        current_streak: number;
        longest_streak: number;
        modules_completed: number;
        last_activity_date: string;
    };
    achievements_unlocked: { key: string; name: string }[];
    daily_challenge_claimed: boolean;
}

export interface LeaderboardEntry {
    student_id: string;
    full_name: string;
    avatar: number | null;
    total_xp: number;
    current_level: number;
    current_streak: number;
    modules_completed: number;
    rank: number;
}

export interface TeacherClassOverview {
    classId: string;
    className: string;
    total_students: number;
    active_students: number;
    at_risk_students: number;
    avg_xp: number;
    avg_streak: number;
    top_student: LeaderboardEntry | null;
    class_leaderboard: LeaderboardEntry[];
    at_risk: {
        student_id: string;
        full_name: string;
        last_activity_date: string;
        current_streak: number;
        total_xp: number;
    }[];
}

export interface StudyActionResult {
    already_awarded: boolean;
    xp_earned: number;
    coins_earned: number;
    total_xp: number;
    total_coins: number;
    current_level: number;
    current_streak: number;
    longest_streak: number;
    achievements_unlocked: { key: string; name: string }[];
}

