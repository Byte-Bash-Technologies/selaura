import api from './api';
import { API_BASE_URL } from '../config/api';
import { useAuthStore } from '../stores/authStore';
import { uploadFileViaXHR, getValidToken } from './upload';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
    Class, Post, Resource, ChatMessage, Assessment, Assignment,
    CalendarEvent, ExamSpace, ExamTopic, Student, Department,
    Flashcard, TopicOverview, AssignmentSubmission, AssignmentAttachment,
    TeacherSubject, UploadResult, SyllabusDetail, AppNotification,
    Reaction, Comment, AssessmentResponse,
    StudyFlashcard, MyProgression, AchievementCatalogItem, LeaderboardEntry,
    StudyActionResult, AssessmentProgressPayload, TeacherClassOverview,
    ExamTimetable, ExamPrepTask, StudentTaskProgress, StudentExamPreference,
    LearningPathType, ChapterRevision, FinalRevisionOverview, TaskLearningContent, TaskQuickRevisionData,
    ExamPrepQuizData, ExamPrepQuizQuestion, ExamStudentStats
} from '../types';

const ensureArray = (items: any, label: string): any[] => {
    if (Array.isArray(items)) return items;
    const raw = items && typeof items === 'object' ? JSON.stringify(items).slice(0, 500) : String(items);
    console.warn(`dataService: ${label} expected array, got ${typeof items}`, raw);
    throw new Error(`${label}: unexpected response format`);
};

// Minutes the device's clock is ahead of UTC (positive east of Greenwich).
// Sent to the backend so streaks and the daily challenge use the student's
// local day boundary instead of the server timezone (e.g. UTC on Render).
const getTzOffsetMinutes = (): number => -new Date().getTimezoneOffset();

const extractStoragePath = (fileUrl: string): string | undefined => {
    const marker = '/storage/v1/object/public/';
    const index = fileUrl.indexOf(marker);
    if (index === -1) return undefined;
    const path = fileUrl.slice(index + marker.length);
    try {
        return decodeURIComponent(path);
    } catch {
        return path;
    }
};

// The API contract is camelCase: the backend TransformInterceptor
// camelizes every snake_case DB key (total_xp -> totalXp, ...), while app
// types/consumers use snake_case. Normalize progression stats here (accept
// both casings) so numeric fields are never undefined — an unguarded
// `total_xp.toLocaleString()` previously crashed ProfileScreen.
const normalizeProgressionStats = (raw: any) => ({
    total_xp: raw?.total_xp ?? raw?.totalXp ?? 0,
    total_coins: raw?.total_coins ?? raw?.totalCoins ?? 0,
    current_level: raw?.current_level ?? raw?.currentLevel ?? 1,
    current_streak: raw?.current_streak ?? raw?.currentStreak ?? 0,
    longest_streak: raw?.longest_streak ?? raw?.longestStreak ?? 0,
    last_activity_date: raw?.last_activity_date ?? raw?.lastActivityDate ?? '',
    modules_completed: raw?.modules_completed ?? raw?.modulesCompleted ?? 0,
});

const mapStudyAction = (data: any): StudyActionResult => ({
    already_awarded: data?.awarded !== true,
    xp_earned: data?.awarded ? (data.xp ?? 0) : 0,
    coins_earned: data?.awarded ? (data.coins ?? 0) : 0,
    total_xp: data?.stats?.total_xp ?? data?.stats?.totalXp ?? 0,
    total_coins: data?.stats?.total_coins ?? data?.stats?.totalCoins ?? 0,
    current_level: data?.stats?.current_level ?? data?.stats?.currentLevel ?? 1,
    current_streak: data?.stats?.current_streak ?? data?.stats?.currentStreak ?? 0,
    longest_streak: data?.stats?.longest_streak ?? data?.stats?.longestStreak ?? 0,
    achievements_unlocked: data?.achievements_unlocked ?? data?.achievementsUnlocked ?? [],
});

// Classes
export interface EnrollmentPage {
    enrollments: Class[];
    page: number;
    limit: number;
    total: number;
    hasMore: boolean;
}

export const classService = {
    listForTeacher: async (): Promise<Class[]> => {
        const { data } = await api.get('/teacher/subjects');
        return ensureArray(data.subjects || data.data || data, 'classService.listForTeacher');
    },
    listForStudent: async (signal?: AbortSignal): Promise<Class[]> => {
        const { data } = await api.get('/student/enrollments', signal ? { signal } : undefined);
        return ensureArray(data.enrollments || data.classes || data.data || data, 'classService.listForStudent');
    },
    /**
     * Paginated enrollment list. The backend returns an envelope
     * `{ enrollments, page, limit, total, hasMore }` when `page`/`limit`
     * are supplied, and the legacy plain array otherwise.
     */
    listForStudentPage: async (
        page = 1,
        limit = 21,
        signal?: AbortSignal,
    ): Promise<EnrollmentPage> => {
        const { data } = await api.get('/student/enrollments', {
            params: { page, limit },
            ...(signal ? { signal } : {}),
        });
        const enrollments = ensureArray(
            data.enrollments || data.classes || data.data || data,
            'classService.listForStudentPage',
        );
        const total = typeof data.total === 'number' ? data.total : enrollments.length;
        return {
            enrollments,
            page: typeof data.page === 'number' ? data.page : page,
            limit: typeof data.limit === 'number' ? data.limit : limit,
            total,
            hasMore: typeof data.hasMore === 'boolean' ? data.hasMore : page * limit < total,
        };
    },
    get: async (id: string, role: 'teacher' | 'student' = 'teacher'): Promise<Class> => {
        const { data } = await api.get(`/${role}/classes/${id}/overview`);
        return data;
    },
    create: async (payload: Partial<Class>): Promise<Class> => {
        const { data } = await api.post('/teacher/classes', payload);
        return data;
    },
    update: async (id: string, payload: Partial<Class>): Promise<Class> => {
        const { data } = await api.patch(`/teacher/classes/${id}`, payload);
        return data;
    },
    updateClassCode: async (id: string, courseId: string): Promise<void> => {
        await api.patch(`/teacher/classes/${id}`, { courseId });
    },
    delete: async (id: string): Promise<void> => {
        await api.delete(`/teacher/classes/${id}`);
    },
    getSyllabusTopics: async (subjectId: string): Promise<{ units: { id: string; name: string; topics: { id: string; name: string }[] }[] }> => {
        const { data } = await api.get(`/teacher/subjects/${subjectId}/syllabus`);
        return data;
    },
};

const mapPost = (p: any): Post => {
    const currentUser = useAuthStore.getState().user;
    const reactions: Reaction[] | undefined = p.reactions || p.post_reactions?.filter((r: any) => r.user_id) || undefined;
    const userReaction = p.user_reaction ?? (currentUser?.id && Array.isArray(reactions)
        ? reactions.find((r: any) => r.user_id === currentUser.id)
        : undefined);
    const authorRaw = p.author || p.teacher;
    const authorName = authorRaw?.full_name || authorRaw?.name || (currentUser && p.teacher_id === currentUser.id ? currentUser.full_name : undefined);
    return {
        ...p,
        id: p.id,
        content: p.content,
        class_id: p.class_id,
        author_id: p.author_id || p.teacher_id,
        author: authorName ? { full_name: authorName, email: authorRaw?.email || currentUser?.email || '' } : undefined,
        reactions,
        user_reaction: userReaction || null,
        has_reacted: !!userReaction || !!p.has_reacted,
        _count: {
            comments: p.post_comments?.[0]?.count ?? p._count?.comments ?? 0,
            reactions: p.post_reactions?.[0]?.count ?? p._count?.reactions ?? 0,
        },
    };
};

// Posts / Stream
export const postService = {
    list: async (classId: string, page = 1, limit = 20): Promise<{ posts: Post[]; total: number; page: number; limit: number; has_more: boolean }> => {
        const { data } = await api.get(`/general/posts/${classId}`, { params: { page, limit } });
        const rawPosts = data.posts || data.data || data;
        const posts = ensureArray(rawPosts, 'postService.list').map(mapPost);
        return {
            posts,
            total: data.total ?? 0,
            page: data.page ?? page,
            limit: data.limit ?? limit,
            has_more: data.has_more ?? false,
        };
    },
    create: async (classId: string, content: string, type = 'ANNOUNCEMENT', extra?: { title?: string; allow_comments?: boolean }): Promise<Post> => {
        const { data } = await api.post('/general/posts', {
            class_id: classId,
            type,
            title: extra?.title || content.split('\n')[0].substring(0, 100) || type,
            content,
            allow_comments: extra?.allow_comments ?? true,
        });
        return data;
    },
    uploadAttachment: async (file: { uri: string; name: string; type: string; size?: number }, onProgress?: (pct: number) => void): Promise<{ file_url: string; file_name: string; file_type: string; file_size: number }> => {
        return uploadFileViaXHR('/general/upload', file, 'file', undefined, onProgress);
    },
    addAttachment: async (postId: string, attachment: { file_url: string; file_name: string; file_type: string; file_size?: number }): Promise<void> => {
        await api.post(`/general/posts/${postId}/attachments`, attachment);
    },
    removeAttachment: async (attachmentId: string): Promise<void> => {
        await api.delete(`/general/posts/attachments/${attachmentId}`);
    },
    react: async (postId: string, emoji: string): Promise<{ reaction: Reaction | null; removed: boolean }> => {
        const token = await getValidToken();
        const res = await fetch(`${API_BASE_URL}/general/posts/${postId}/reactions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ reaction_type: emoji }),
        });
        if (!res.ok) throw new Error(await res.text());
        return res.json();
    },
    comment: async (postId: string, content: string): Promise<Comment> => {
        const { data } = await api.post(`/general/posts/${postId}/comments`, { content });
        return data;
    },
    deleteComment: async (postId: string, commentId: string): Promise<void> => {
        // Trying alternative routes because the previous one returned 'Cannot DELETE /general/posts/...' (404)
        try {
            await api.delete(`/general/comments/${commentId}`);
        } catch (e: any) {
            if (e.response?.status === 404) {
                await api.delete(`/general/posts/comments/${commentId}`);
            } else {
                throw e;
            }
        }
    },
    pin: async (postId: string, isPinned = true): Promise<void> => {
        await api.put(`/general/posts/${postId}`, { is_pinned: isPinned });
    },
    listComments: async (postId: string): Promise<Comment[]> => {
        const { data } = await api.get(`/general/posts/${postId}/comments`);
        const items = Array.isArray(data) ? data : [];
        return items.map((c: any) => ({
            id: c.id,
            content: c.content,
            post_id: c.post_id,
            author_id: c.user_id,
            created_at: c.created_at,
            author: c.users ? {
                full_name: c.users.full_name,
                email: c.users.email || '',
                role: c.users.role,
                avatar: c.users.avatar_no ?? c.users.avatar ?? null,
            } : undefined,
        }));
    },
    update: async (postId: string, payload: { title?: string; content?: string }): Promise<Post> => {
        const { data } = await api.put(`/general/posts/${postId}`, payload);
        return data;
    },
    delete: async (postId: string): Promise<void> => {
        await api.delete(`/general/posts/${postId}`);
    },
};

// Resources
export const resourceService = {
    list: async (classId: string): Promise<Resource[]> => {
        const { data } = await api.get(`/general/resources/${classId}`);
        return ensureArray(data.resources || data.data || data, 'resourceService.list');
    },
    upload: async (classId: string, file: { uri: string; name: string; type: string; size?: number }): Promise<Resource> => {
        const uploaded = await uploadFileViaXHR('/general/upload', file);
        const { data } = await api.post('/general/resources', {
            class_id: classId,
            title: file.name,
            file_url: uploaded.file_url,
            file_name: uploaded.file_name,
        });
        return data;
    },
    uploadWithProgress: async (
        classId: string,
        file: { uri: string; name: string; type: string; size?: number },
        onProgress?: (pct: number) => void,
    ): Promise<Resource> => {
        const uploaded = await uploadFileViaXHR('/general/upload', file, 'file', undefined, onProgress);
        const { data } = await api.post('/general/resources', {
            class_id: classId,
            title: file.name,
            file_url: uploaded.file_url,
            file_name: uploaded.file_name,
        });
        return data;
    },
    delete: async (resourceId: string): Promise<void> => {
        await api.delete(`/general/resources/${resourceId}`);
    },
    rename: async (resourceId: string, name: string): Promise<void> => {
        await api.put(`/general/resources/${resourceId}`, { title: name });
    },
    pin: async (classId: string, resourceId: string): Promise<void> => {
        await api.put(`/general/resources/${resourceId}/pin`);
    },
    unpin: async (classId: string, resourceId: string): Promise<void> => {
        await api.put(`/general/resources/${resourceId}/unpin`);
    },
    download: async (classId: string, resourceId: string): Promise<{ url: string }> => {
        const { data } = await api.post(`/general/resources/${resourceId}/download`);
        return data;
    },
};

// Chat
export function normalizeMessage(raw: any): ChatMessage {
    const attachment = raw.chat_attachments?.[0];
    const pollData = raw.chat_polls?.[0];
    return {
        id: raw.id,
        content: raw.content,
        message_type: raw.message_type,
        class_id: raw.class_id,
        sender_id: raw.sender_id,
        reply_to_id: raw.reply_to_id,
        reply_to: (raw.reply_to) ? {
            id: Array.isArray(raw.reply_to) ? raw.reply_to[0]?.id : raw.reply_to.id,
            content: Array.isArray(raw.reply_to) ? raw.reply_to[0]?.content : raw.reply_to.content,
            sender: (Array.isArray(raw.reply_to) ? raw.reply_to[0]?.sender : raw.reply_to.sender) ? {
                full_name: Array.isArray(raw.reply_to) ? raw.reply_to[0]?.sender?.full_name : raw.reply_to.sender?.full_name,
            } : undefined
        } as any : undefined,
        is_pinned: raw.is_pinned,
        pinned_until: raw.pinned_until || undefined,
        is_deleted: raw.is_deleted,
        created_at: raw.created_at,
        edited_at: (raw.updated_at && raw.updated_at !== raw.created_at) ? raw.updated_at : undefined,
        file_url: attachment?.file_url,
        file_name: attachment?.file_name,
        sender: raw.sender ? { full_name: raw.sender.full_name, email: raw.sender.email || '', avatar_no: raw.sender.avatar_no ?? null, role: raw.sender.role } : undefined,
        reactions: (raw.chat_message_reactions || []).map((r: any) => ({
            id: `${r.emoji}_${r.user_id}_${raw.id}`,
            reaction_type: r.emoji,
            user_id: r.user_id,
            message_id: raw.id,
        })),
        poll: pollData ? {
            id: pollData.id,
            question: pollData.question,
            message_id: raw.id,
            options: (pollData.chat_poll_options || []).map((o: any) => ({
                id: o.id,
                text: o.option_text,
                poll_id: pollData.id,
                votes: (o.chat_poll_votes || []).map((v: any) => ({ user_id: v.user_id })),
            })),
            status: (pollData.expires_at && new Date(pollData.expires_at) < new Date()) ? 'closed' : 'active',
        } : undefined,
    };
}

export const chatService = {
    getMessages: async (classId: string): Promise<ChatMessage[]> => {
        const { data } = await api.get(`/general/chat/${classId}/messages`);
        const raw = ensureArray(data.messages || data.data || data, 'chatService.getMessages');
        return raw.map(normalizeMessage);
    },
    sendMessage: async (classId: string, content: string, messageType = 'TEXT', replyToId?: string): Promise<ChatMessage> => {
        const dto: any = { content, message_type: messageType };
        if (replyToId) dto.reply_to_id = replyToId;
        const { data } = await api.post(`/general/chat/${classId}/messages`, dto);
        return normalizeMessage(data);
    },
    toggleStar: async (classId: string, messageId: string) => {
        const { data } = await api.post(`/general/chat/${classId}/messages/${messageId}/star`);
        return data;
    },
    getStarredMessages: async (classId: string): Promise<string[]> => {
        const { data } = await api.get(`/general/chat/${classId}/messages/stars`);
        return data || [];
    },
    sendFile: async (classId: string, formData: FormData, config?: { signal?: AbortSignal }): Promise<ChatMessage> => {
        const { data } = await api.post(`/general/chat/${classId}/messages/attach`, formData, {
            signal: config?.signal
        });
        return normalizeMessage(data);
    },
    createPoll: async (classId: string, question: string, options: string[]): Promise<ChatMessage> => {
        const { data } = await api.post(`/general/chat/${classId}/polls`, { question, options });
        return normalizeMessage(data);
    },
    closePoll: async (pollId: string): Promise<void> => {
        await api.post(`/general/chat/polls/${pollId}/close`);
    },
    react: async (messageId: string, emoji: string): Promise<void> => {
        await api.post(`/general/chat/messages/${messageId}/react`, { emoji });
    },
    vote: async (optionId: string): Promise<void> => {
        await api.post(`/general/chat/polls/${optionId}/vote`);
    },
    delete: async (messageId: string): Promise<void> => {
        await api.delete(`/general/chat/messages/${messageId}`);
    },
    pin: async (classId: string, messageId: string, isPinned: boolean, pinnedUntil?: string | null): Promise<void> => {
        await api.patch(`/general/chat/${classId}/messages/${messageId}/pin`, { isPinned, pinned_until: pinnedUntil ?? null });
    },
    getMessagesCursor: async (classId: string, cursor?: string, limit = 30): Promise<{ messages: ChatMessage[]; nextCursor: string | null }> => {
        const params: any = { limit };
        if (cursor) params.before = cursor;
        const { data } = await api.get(`/general/chat/${classId}/messages`, { params });
        const raw = ensureArray(data.messages || data.data || data, 'chatService.getMessages');
        const messages = raw.map(normalizeMessage);
        const nextCursor = messages.length >= limit ? messages[messages.length - 1].created_at : null;
        return { messages, nextCursor };
    },
    editMessage: async (messageId: string, content: string): Promise<ChatMessage> => {
        const { data } = await api.patch(`/general/chat/messages/${messageId}`, { content });
        return normalizeMessage(data);
    },

    /**
     * Incremental message sync — replaces the `newChatMessage` /
     * `chatMessageUpdated` socket events.
     *
     * Returns every message touched since the cursor (new, edited, pinned,
     * deleted, reacted, poll-voted) oldest-first, plus the next cursor. A
     * `hasMore` page is followed immediately so a burst of traffic cannot leave
     * the client permanently a page behind.
     */
    syncMessages: async (
        classId: string,
        since?: string | null,
        limit = 100,
        signal?: AbortSignal,
    ): Promise<{ messages: ChatMessage[]; cursor: string; hasMore: boolean }> => {
        const collected: ChatMessage[] = [];
        let cursor = since || undefined;
        let hasMore = true;
        let guard = 0;

        // Bounded so a pathological backlog cannot spin forever; the next
        // scheduled poll picks up where this leaves off.
        while (hasMore && guard < 5) {
            guard += 1;
            const params: any = { limit };
            if (cursor) params.since = cursor;
            const { data } = await api.get(`/general/chat/${classId}/messages/sync`, {
                params,
                signal,
            });
            const page = ensureArray(data?.messages, 'chatService.syncMessages');
            collected.push(...page.map(normalizeMessage));
            cursor = data?.cursor || cursor;
            hasMore = !!data?.hasMore;
            if (page.length === 0) break;
        }

        return {
            messages: collected,
            cursor: cursor || new Date().toISOString(),
            hasMore,
        };
    },

    // ----- presence & typing (replaces the typing/stopTyping socket events) -----

    /**
     * Heartbeats this user's presence into the chat. Called on open and on an
     * interval; the row expires server-side if the client dies, and its
     * freshness is also what suppresses duplicate push notifications.
     */
    touchPresence: async (classId: string, isTyping: boolean, userName?: string): Promise<void> => {
        await api.post(`/general/chat/${classId}/presence`, { isTyping, userName });
    },

    clearPresence: async (classId: string): Promise<void> => {
        await api.post(`/general/chat/${classId}/presence/leave`);
    },

    getPresence: async (classId: string, signal?: AbortSignal): Promise<{ typingUsers: { user_id: string; user_name: string }[]; onlineCount: number }> => {
        const { data } = await api.get(`/general/chat/${classId}/presence`, { signal });
        return {
            typingUsers: Array.isArray(data?.typingUsers) ? data.typingUsers : [],
            onlineCount: data?.onlineCount ?? 0,
        };
    },
    forwardMessage: async (classId: string, messageId: string): Promise<ChatMessage> => {
        const { data } = await api.post(`/general/chat/${classId}/messages/forward/${messageId}`);
        return normalizeMessage(data);
    },
    searchMessages: async (classId: string, query: string, cursor?: string, limit = 20): Promise<{ messages: ChatMessage[]; total: number; nextCursor: string | null }> => {
        const params: any = { query, limit };
        if (cursor) params.cursor = cursor;
        const { data } = await api.get(`/general/chat/${classId}/messages/search`, { params });
        const raw = ensureArray(data.messages || data.data || [], 'chatService.searchMessages');
        return { messages: raw.map(normalizeMessage), total: data.total || 0, nextCursor: data.nextCursor || null };
    },
    globalSearchMessages: async (classIds: string[], query: string): Promise<ChatMessage[]> => {
        const promises = classIds.map(classId =>
            chatService.searchMessages(classId, query, undefined, 20)
                .then(res => res.messages.map(m => ({ ...m, _classId: classId })))
                .catch(err => {
                    console.warn(`Failed to search messages for class ${classId}`, err);
                    return [] as ChatMessage[];
                })
        );
        const results = await Promise.all(promises);
        const allMessages = results.flat();
        return allMessages.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    },
    markAsRead: async (classId: string, messageId: string): Promise<void> => {
        await api.post(`/general/chat/${classId}/messages/${messageId}/read`);
    },
    markAllRead: async (classId: string): Promise<void> => {
        await api.post(`/general/chat/${classId}/read-all`);
    },
    getMessageReaders: async (classId: string, messageId: string): Promise<{ readers: { user_id: string; full_name: string; role: string; read_at: string }[]; total: number }> => {
        const { data } = await api.get(`/general/chat/${classId}/messages/${messageId}/readers`);
        return { readers: ensureArray(data.readers || data.data || [], 'chatService.getMessageReaders'), total: data.total || 0 };
    },
    getUnreadCount: async (classId: string): Promise<number> => {
        const { data } = await api.get(`/general/chat/${classId}/unread`);
        return data.count || 0;
    },
    uploadFile: async (classId: string, formData: FormData, onProgress?: (pct: number) => void): Promise<ChatMessage> => {
        if (onProgress) {
            const { data } = await api.post(`/general/chat/${classId}/messages/attach`, formData, {
                onUploadProgress: (e) => { if (e.total) onProgress(Math.round((e.loaded / e.total) * 100)); },
            });
            return normalizeMessage(data);
        }
        return chatService.sendFile(classId, formData);
    },
};

export interface ChatPreview {
    text: string;
    sender: string;
    time: string;
    timestamp: number;
}

export const buildChatPreview = (last: ChatMessage, currentUserId?: string): ChatPreview => {
    const isYou = last.sender_id === currentUserId;
    const senderName = isYou ? 'You' : (last.sender?.full_name?.split(' ')[0] || 'Unknown');
    let text = last.content?.replace(/\n/g, ' ');
    if (!text && last.file_url) {
        const name = last.file_name || 'Document';
        text = `📄 ${name}`;
    } else if (!text) {
        text = '📎 Attachment';
    }
    const d = new Date(last.created_at);
    const now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    const time = sameDay
        ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    const timestamp = isNaN(d.getTime()) ? Date.now() : d.getTime();
    return { text, sender: senderName, time, timestamp };
};

// People
export const peopleService = {
    getStudents: async (classId: string): Promise<Student[]> => {
        const { data } = await api.get(`/classes/${classId}/people`);
        return data.students || data;
    },
    inviteStudent: async (classId: string, email: string): Promise<void> => {
        await api.post(`/classes/${classId}/invite-students`, { email });
    },
    getClassCode: async (classId: string): Promise<string> => {
        const { data } = await api.get(`/classes/${classId}/class-code`);
        return typeof data === 'string' ? data : data.code || data.class_code || '';
    },
    addCoTeacher: async (classId: string, email: string): Promise<void> => {
        await api.post(`/classes/${classId}/teachers`, { email });
    },
    removeStudent: async (classId: string, studentId: string): Promise<void> => {
        await api.delete(`/classes/${classId}/students/${studentId}`);
    },
    /**
     * Removes several students in one call. Falls back to individual deletes
     * against older backends that only expose the singular route.
     */
    removeStudents: async (classId: string, studentIds: string[]): Promise<{ removed: number }> => {
        if (!studentIds.length) return { removed: 0 };
        try {
            const { data } = await api.delete(`/classes/${classId}/students`, {
                data: { student_ids: studentIds },
            });
            return { removed: data?.removed ?? studentIds.length };
        } catch (error: any) {
            const status = error?.response?.status;
            if (status !== 404 && status !== 405) throw error;
            await Promise.all(
                studentIds.map((studentId) => api.delete(`/classes/${classId}/students/${studentId}`)),
            );
            return { removed: studentIds.length };
        }
    },
    removeTeacher: async (classId: string, teacherId: string): Promise<void> => {
        await api.delete(`/classes/${classId}/teachers/${teacherId}`);
    },
};

// Calendar
export const calendarService = {
    getEvents: async (classId: string): Promise<CalendarEvent[]> => {
        const { data } = await api.get(`/general/calendar/${classId}`);
        return ensureArray(data.events || data.data || data, 'calendarService.getEvents');
    },
    createEvent: async (classId: string, payload: Partial<CalendarEvent>): Promise<CalendarEvent> => {
        const { data } = await api.post(`/general/calendar/${classId}/events`, payload);
        return data;
    },
    getDeadlines: async (classId: string): Promise<CalendarEvent[]> => {
        const { data } = await api.get(`/general/calendar/${classId}/deadlines`);
        return ensureArray(data.events || data.data || data, 'calendarService.getDeadlines');
    },
};

// Assessments
export const assessmentService = {
    listForTeacher: async (): Promise<Assessment[]> => {
        const { data } = await api.get('/assessments/teacher');
        return data;
    },
    listForStudent: async (): Promise<Assessment[]> => {
        const { data } = await api.get('/assessments/student');
        return data;
    },
    get: async (id: string): Promise<Assessment> => {
        const { data } = await api.get(`/assessments/${id}/detail`);
        return data;
    },
    getStudentDetail: async (id: string): Promise<Assessment & {
        flashcards?: Flashcard[];
        study_flashcards?: StudyFlashcard[];
        summary?: TopicOverview | null;
        results?: AssessmentResponse;
        response?: AssessmentResponse;
    }> => {
        const { data } = await api.get(`/assessments/${id}/student-detail`);
        return data;
    },
    getTopicOverview: async (id: string): Promise<TopicOverview> => {
        const { data } = await api.get(`/assessments/${id}/topic-overview`);
        return data;
    },
    updateSummary: async (id: string, summary: TopicOverview): Promise<any> => {
        const { data } = await api.patch(`/assessments/${id}/summary`, summary);
        return data;
    },
    updateStudyFlashcards: async (id: string, studyFlashcards: any[]): Promise<any> => {
        const { data } = await api.patch(`/assessments/${id}/study-flashcards`, studyFlashcards);
        return data;
    },
    askDoubt: async (id: string, question: string): Promise<{ answer: string }> => {
        const { data } = await api.post(`/assessments/${id}/doubt`, { question });
        return data;
    },
    submit: async (id: string, answers: { flashcard_id: string; student_answer: string }[]): Promise<any> => {
        const { data } = await api.post(`/assessments/${id}/respond`, { answers, timezone_offset: getTzOffsetMinutes() });
        return data;
    },
    getAnalytics: async (id: string): Promise<any> => {
        const { data } = await api.get(`/assessments/${id}/analytics`);
        return data;
    },
    /**
     * Cheap change-detector for live analytics: response count + the timestamp
     * of the most recent submission. Far lighter than `getAnalytics`, which
     * returns every response and the full per-question breakdown.
     */
    getAnalyticsSummary: async (id: string): Promise<{ assessmentId: string; responseCount: number; lastResponseAt: string | null; serverTime: string }> => {
        const { data } = await api.get(`/assessments/${id}/analytics/summary`);
        return data;
    },
    createTopicAssessment: async (payload: {
        subjectId: string;
        subjectName: string;
        unitId: string;
        unitName: string;
        topicName: string;
        count: number;
        difficulty: string;
        assessmentName: string;
        durationMinutes: number;
    }): Promise<any> => {
        const { data } = await api.post('/assessments/create-topic', payload, {
            timeout: 180000, // 3 minutes timeout for AI question generation
        });
        return data;
    },
    approveAll: async (id: string): Promise<any> => {
        const { data } = await api.post(`/assessments/${id}/approve-all`);
        return data;
    },
    schedule: async (id: string, section: string): Promise<any> => {
        const { data } = await api.post(`/assessments/${id}/schedule`, { section });
        return data;
    },
    delete: async (id: string): Promise<any> => {
        const { data } = await api.delete(`/assessments/${id}`);
        return data;
    },
    toggleStatus: async (id: string, status: string): Promise<any> => {
        const { data } = await api.patch(`/assessments/${id}/status`, { status });
        return data;
    },
    duplicate: async (id: string): Promise<Assessment> => {
        const { data } = await api.post(`/assessments/${id}/duplicate`);
        return data;
    },
};

// Assignments
const countSubmissions = (subs: any): number =>
    (Array.isArray(subs) ? subs : subs?.submissions || [])
        .filter((sub: any) => sub?.status && sub.status !== 'unsubmitted')
        .length;

// The API camelizes every response key (due_date -> dueDate, file_url ->
// fileUrl, ...), while the app's types/screens read snake_case. Normalize
// assignment payloads here (accept both casings) — without this, student
// assignment pages silently lose due dates, marks, attachments, submitted
// text/feedback, and the class-tab subject filter never matches.
const mapAssignmentAttachment = (att: any): any => {
    if (!att || typeof att !== 'object') return att;
    return {
        ...att,
        assignment_id: att.assignment_id ?? att.assignmentId,
        file_url: att.file_url ?? att.fileUrl,
        file_name: att.file_name ?? att.fileName,
        file_type: att.file_type ?? att.fileType,
        file_size: att.file_size ?? att.fileSize ?? 0,
        uploaded_by: att.uploaded_by ?? att.uploadedBy,
        created_at: att.created_at ?? att.createdAt,
        attempt_number: att.attempt_number ?? att.attemptNumber ?? null,
    };
};

const mapAssignmentSubmission = (sub: any): AssignmentSubmission => {
    if (!sub) return sub;
    const rawHistory = Array.isArray(sub.submission_history)
        ? sub.submission_history
        : Array.isArray(sub.submissionHistory)
            ? sub.submissionHistory
            : [];
    const history = rawHistory.map((h: any) => ({
        ...h,
        attempt_number: h.attempt_number ?? h.attemptNumber,
        text_content: h.text_content ?? h.textContent,
        is_late: h.is_late ?? h.isLate,
        submitted_at: h.submitted_at ?? h.submittedAt,
    }));
    const latestHistory = history.length > 0 ? history[history.length - 1] : null;
    const rawAttachments = Array.isArray(sub.assignment_submission_attachments)
        ? sub.assignment_submission_attachments
        : Array.isArray(sub.assignmentSubmissionAttachments)
            ? sub.assignmentSubmissionAttachments
            : [];
    const attachments = rawAttachments.map(mapAssignmentAttachment);
    const mappedFiles = attachments.length > 0
        ? attachments.map((att: any) => ({
            url: att.file_url,
            name: att.file_name || 'Attached file',
            size: att.file_size ?? 0,
            type: att.file_type || 'application/octet-stream',
            attempt_number: att.attempt_number ?? null,
        }))
        : Array.isArray(sub.files)
            ? sub.files.map((f: any) => ({
                ...f,
                attempt_number: f.attempt_number ?? f.attemptNumber ?? null,
            }))
            : [];
    const rawStudent = sub.users || sub.student;
    return {
        ...sub,
        assignment_id: sub.assignment_id ?? sub.assignmentId,
        student_id: sub.student_id ?? sub.studentId,
        text_content: sub.text_content ?? sub.textContent ?? latestHistory?.text_content ?? '',
        files: mappedFiles,
        file_url: sub.file_url ?? sub.fileUrl ?? mappedFiles[0]?.url,
        student: rawStudent
            ? {
                ...rawStudent,
                full_name: rawStudent.full_name ?? rawStudent.fullName ?? '',
                avatar_no: rawStudent.avatar_no ?? rawStudent.avatarNo,
            }
            : rawStudent,
        submitted_at: sub.submitted_at ?? sub.submittedAt,
        graded_at: sub.graded_at ?? sub.gradedAt,
        teacher_comment: sub.teacher_comment ?? sub.teacherComment,
        current_attempt: sub.current_attempt ?? sub.currentAttempt,
        is_late: sub.is_late ?? sub.isLate,
        submission_history: history,
        assignment_submission_attachments: attachments,
    };
};

const mapAssignment = (a: any): any => {
    if (!a || typeof a !== 'object') return a;
    const subjectsRaw = a.subjects || a.subject || null;
    const subjects = subjectsRaw
        ? {
            ...subjectsRaw,
            class_name: subjectsRaw.class_name ?? subjectsRaw.className ?? subjectsRaw.name,
        }
        : subjectsRaw;
    const rawAttachments = a.assignment_attachments ?? a.assignmentAttachments ?? [];
    return {
        ...a,
        subject_id: a.subject_id ?? a.subjectId,
        teacher_id: a.teacher_id ?? a.teacherId,
        institution_id: a.institution_id ?? a.institutionId,
        due_date: a.due_date ?? a.dueDate ?? null,
        total_marks: a.total_marks ?? a.totalMarks,
        max_score: a.max_score ?? a.total_marks ?? a.totalMarks,
        assignment_type: a.assignment_type ?? a.assignmentType,
        late_submission_deadline: a.late_submission_deadline ?? a.lateSubmissionDeadline,
        schedule_publish_date: a.schedule_publish_date ?? a.schedulePublishDate,
        max_attempts: a.max_attempts ?? a.maxAttempts,
        learning_outcomes: a.learning_outcomes ?? a.learningOutcomes,
        version_number: a.version_number ?? a.versionNumber,
        original_assignment_id: a.original_assignment_id ?? a.originalAssignmentId,
        created_at: a.created_at ?? a.createdAt,
        updated_at: a.updated_at ?? a.updatedAt,
        assignment_attachments: Array.isArray(rawAttachments) ? rawAttachments.map(mapAssignmentAttachment) : [],
        subjects,
        class: a.class ?? (subjects ? { name: subjects.name } : undefined),
        submission: a.submission ? mapAssignmentSubmission(a.submission) : (a.submission ?? null),
        submissions: Array.isArray(a.submissions) ? a.submissions.map(mapAssignmentSubmission) : a.submissions,
        _count: {
            ...(a._count || {}),
            submissions: a._count?.submissions ?? a.submission_count ?? a.submissionCount ?? 0,
        },
    };
};

export const assignmentService = {
    listForSubject: async (subjectId: string): Promise<Assignment[]> => {
        const { data } = await api.get(`/assignments/subject/${subjectId}`);
        const list = ensureArray(data, 'assignmentService.listForSubject');
        return list.map(mapAssignment);
    },
    listForTeacher: async (): Promise<Assignment[]> => {
        const { data } = await api.get('/assignments/teacher');
        const list = ensureArray(data, 'assignmentService.listForTeacher');
        return list.map(mapAssignment);
    },
    listForStudent: async (): Promise<Assignment[]> => {
        const { data } = await api.get('/assignments/student');
        const list = ensureArray(data, 'assignmentService.listForStudent');
        return list.map(mapAssignment);
    },
    create: async (classId: string, payload: Partial<Assignment>): Promise<Assignment> => {
        const { data } = await api.post('/assignments', {
            subjectId: classId,
            title: payload.title,
            description: payload.description,
            dueDate: payload.due_date,
            totalMarks: payload.max_score,
            assignmentType: payload.assignment_type,
            difficulty: payload.difficulty,
            instructions: payload.instructions,
            section: payload.section,
            status: 'active',
        });
        return mapAssignment(data?.assignment ?? data);
    },
    update: async (id: string, payload: Partial<Assignment>): Promise<any> => {
        const { data } = await api.patch(`/assignments/${id}`, {
            title: payload.title,
            description: payload.description,
            dueDate: payload.due_date,
            totalMarks: payload.max_score,
        });
        return mapAssignment(data?.assignment ?? data);
    },
    get: async (id: string): Promise<Assignment & { submissions: AssignmentSubmission[]; submission?: AssignmentSubmission }> => {
        const { data } = await api.get(`/assignments/${id}`);
        const assignment: any = mapAssignment(data);
        if (useAuthStore.getState().user?.role === 'student') {
            try {
                const { data: mine } = await api.get(`/assignments/${id}/my-submission`);
                if (mine && typeof mine === 'object') {
                    assignment.submission = mapAssignmentSubmission(mine);
                }
            } catch (err: any) {
                if (err?.response?.status !== 404 && err?.response?.status !== 403 && err?.response?.status !== 401) {
                    console.warn('Failed to fetch my submission:', err);
                }
            }
        }
        if (!Array.isArray(assignment.submissions) || assignment.submissions.length === 0) {
            const nested = assignment.submissions || assignment.assignment_submissions || assignment.assignmentSubmissions;
            if (Array.isArray(nested) && nested.length > 0) {
                assignment.submissions = nested.map(mapAssignmentSubmission);
            } else {
                try {
                    const { data: subs } = await api.get(`/assignments/${id}/submissions`);
                    const subList = Array.isArray(subs) ? subs : (subs?.submissions ?? []);
                    assignment.submissions = subList.map(mapAssignmentSubmission);
                } catch (err) {
                    console.warn('Failed to fetch individual submissions:', err);
                    assignment.submissions = assignment.submissions || [];
                }
            }
        }
        return assignment;
    },
    getSubmissions: async (assignmentId: string): Promise<AssignmentSubmission[]> => {
        const { data } = await api.get(`/assignments/${assignmentId}/submissions`);
        const list = Array.isArray(data) ? data : (data?.submissions ?? []);
        return list.map(mapAssignmentSubmission);
    },
    upload: async (id: string, file: any): Promise<{ url: string; name: string; size: number; type: string }> => {
        const result = await uploadFileViaXHR('/general/upload', {
            uri: file.uri,
            name: file.name,
            type: file.type || 'application/octet-stream',
            size: file.size,
        });
        return {
            url: result.file_url,
            name: result.file_name,
            size: result.file_size,
            type: result.file_type,
        };
    },
    submit: async (id: string, payload: {
        textContent: string;
        fileUrl?: string;
        files?: Array<{ url: string; name: string; size: number; type: string }>;
    }): Promise<void> => {
        await api.post(`/assignments/${id}/submit`, payload);
    },
    grade: async (submissionId: string, payload: { score: number; feedback: string }): Promise<void> => {
        await api.patch(`/assignments/submissions/${submissionId}/grade`, {
            grade: String(payload.score),
            score: payload.score,
            comment: payload.feedback,
            status: 'graded',
        });
    },
    uploadAttachmentFile: async (fileUri: string, fileName: string, mimeType: string, fileSize?: number): Promise<UploadResult> => {
        return uploadFileViaXHR('/general/upload', {
            uri: fileUri,
            name: fileName,
            type: mimeType || 'application/octet-stream',
            size: fileSize,
        });
    },
    addAttachment: async (assignmentId: string, attachment: {
        file_url: string;
        file_name: string;
        file_type: string;
        file_size?: number;
        storage_path?: string;
    }, notify = true): Promise<AssignmentAttachment> => {
        const storage_path = attachment.storage_path
            || extractStoragePath(attachment.file_url)
            || attachment.file_name;
        const { data } = await api.post(`/assignments/${assignmentId}/attachments`, {
            ...attachment,
            storage_path,
            notify,
        });
        return data;
    },
    removeAttachment: async (assignmentId: string, attachmentId: string): Promise<void> => {
        await api.delete(`/assignments/${assignmentId}/attachments/${attachmentId}`);
    },
    delete: async (id: string): Promise<void> => {
        await api.delete(`/assignments/${id}`);
    },
};

// Exam Mode
export const examService = {
    listSpaces: async (classId: string): Promise<ExamSpace[]> => {
        const { data } = await api.get(`/exam-spaces/class/${classId}`);
        return data;
    },
    createSpace: async (classId: string, payload: Partial<ExamSpace>): Promise<ExamSpace> => {
        const { data } = await api.post('/exam-spaces', { ...payload, class_id: classId });
        return data;
    },
    getSpace: async (id: string): Promise<ExamSpace> => {
        const { data } = await api.get(`/exam-spaces/${id}`);
        return data;
    },
    updateSpace: async (id: string, payload: Partial<ExamSpace>): Promise<ExamSpace> => {
        const { data } = await api.put(`/exam-spaces/${id}`, payload);
        return data;
    },
    deleteSpace: async (id: string): Promise<void> => {
        await api.delete(`/exam-spaces/${id}`);
    },
    getTopics: async (spaceId: string): Promise<ExamTopic[]> => {
        const { data } = await api.get(`/exam-spaces/${spaceId}/topics`);
        return data;
    },
    createTopic: async (spaceId: string, payload: Partial<ExamTopic>): Promise<ExamTopic> => {
        const { data } = await api.post(`/exam-spaces/${spaceId}/topics`, payload);
        return data;
    },
    updateTopic: async (spaceId: string, topicId: string, payload: Partial<ExamTopic>): Promise<ExamTopic> => {
        const { data } = await api.put(`/exam-spaces/${spaceId}/topics/${topicId}`, payload);
        return data;
    },
    deleteTopic: async (spaceId: string, topicId: string): Promise<void> => {
        await api.delete(`/exam-spaces/${spaceId}/topics/${topicId}`);
    },
    getStudentProgress: async (spaceId: string, studentId: string): Promise<ExamTopic[]> => {
        const { data } = await api.get(`/exam-spaces/${spaceId}/checklist/student/${studentId}`);
        return data?.topics ?? [];
    },
    toggleTopicProgress: async (spaceId: string, studentId: string, topicId: string, completed: boolean): Promise<any> => {
        const { data } = await api.patch(`/exam-spaces/${spaceId}/checklist/student/${studentId}`, {
            exam_topic_id: topicId,
            completed,
        });
        return data;
    },
    createImportantTopic: async (classId: string, payload: { title: string, unit: string, attachments?: any[] }): Promise<ExamTopic> => {
        const { data } = await api.post(`/exam-spaces/important/${classId}/topics`, payload);
        return data;
    },
    getResources: async (spaceId: string): Promise<any[]> => {
        const { data } = await api.get(`/exam-spaces/${spaceId}/resources`);
        return data;
    },
    createResource: async (spaceId: string, payload: { title: string; description?: string; file_url?: string; type?: string; attachments?: any[] }): Promise<any> => {
        const { data } = await api.post(`/exam-spaces/${spaceId}/resources`, { ...payload, exam_space_id: spaceId });
        return data;
    },
    deleteResource: async (spaceId: string, resourceId: string): Promise<void> => {
        await api.delete(`/exam-spaces/${spaceId}/resources/${resourceId}`);
    },
};

// Departments
export const departmentService = {
    list: async (): Promise<Department[]> => {
        const { data } = await api.get('/institution/departments');
        return data;
    },
    create: async (payload: { name: string }): Promise<Department> => {
        const { data } = await api.post('/institution/departments', payload);
        return data;
    },
};

// Join flows
export const joinService = {
    hodJoin: async (token: string, departmentId: string): Promise<any> => {
        const { data } = await api.post('/institution/departments/hod/join', { token, department_id: departmentId });
        return data;
    },
    teacherJoin: async (token: string): Promise<any> => {
        const { data } = await api.post('/teacher/join', { token });
        return data;
    },
    studentJoin: async (code: string): Promise<any> => {
        const { data } = await api.post('/classes/join-by-code', { class_code: code });
        return data;
    },
};

// Device tokens
export const deviceService = {
    registerToken: async (token: string, platform: 'ios' | 'android', deviceId?: string): Promise<void> => {
        await api.post('/notifications/devices', { token, platform, deviceId });
    },
    unregisterToken: async (token?: string, deviceId?: string): Promise<void> => {
        await api.delete('/notifications/devices', { data: { token, deviceId } });
    }
};

// In-app notifications
const mapNotification = (raw: any): AppNotification => ({
    ...raw,
    read: raw?.read ?? raw?.is_read ?? false,
});

export const notificationService_api = {
    list: async (): Promise<AppNotification[]> => {
        const { data } = await api.get('/notifications');
        return Array.isArray(data) ? data.map(mapNotification) : [];
    },
    /**
     * Incremental sync. Uses the backend `GET /notifications/sync`, which
     * returns the newest notifications plus a `cursor` to pass back on the next
     * call, and the unread count for badge rendering.
     *
     * Note: the cursor is a `created_at` timestamp, not an id.
     */
    sync: async (params: { cursor?: string | null; limit?: number } = {}): Promise<{ notifications: AppNotification[]; cursor: string | null; hasMore: boolean; unreadCount: number }> => {
        const { data } = await api.get('/notifications/sync', { params });
        return {
            notifications: (data?.notifications ?? []).map(mapNotification),
            cursor: data?.cursor ?? null,
            hasMore: data?.hasMore ?? false,
            unreadCount: data?.unreadCount ?? 0,
        };
    },
    markRead: async (id: string): Promise<void> => {
        await api.patch(`/notifications/${id}/read`);
    },
    /** Marks every notification for the signed-in user as read. */
    markAllRead: async (): Promise<void> => {
        await api.patch('/notifications/read-all');
    },
    create: async (payload: Partial<AppNotification>): Promise<AppNotification> => {
        const { data } = await api.post('/notifications', payload);
        return data;
    }
};

// Teacher subjects
export const teacherService = {
    listSubjects: async (): Promise<TeacherSubject[]> => {
        const { data } = await api.get('/teacher/subjects');
        return ensureArray(data.subjects || data.data || data, 'teacherService.listSubjects');
    },
    getSyllabus: async (subjectId: string): Promise<SyllabusDetail | null> => {
        const { data } = await api.get(`/teacher/subjects/${subjectId}/syllabus`);
        return data;
    },
    getSyllabusForStudent: async (subjectId: string): Promise<SyllabusDetail | null> => {
        const { data } = await api.get(`/student/classes/${subjectId}/syllabus`);
        return data;
    },
};

// Publish study materials
export const publishService = {
    uploadFile: async (fileUri: string, fileName: string, mimeType: string, onProgress?: (pct: number) => void, fileSize?: number): Promise<UploadResult> => {
        return uploadFileViaXHR('/general/upload', {
            uri: fileUri,
            name: fileName,
            type: mimeType || 'application/octet-stream',
            size: fileSize,
        }, 'file', undefined, onProgress);
    },
    createPost: async (payload: {
        class_id: string;
        type: string;
        title: string;
        content: string;
        unit_id?: string;
        due_date?: string;
        semester?: string;
        section?: string;
    }): Promise<Post> => {
        const { data } = await api.post('/general/posts', payload);
        return data;
    },
    addAttachment: async (postId: string, attachment: {
        file_url: string;
        file_name: string;
        file_type: string;
        file_size?: number;
    }): Promise<void> => {
        await api.post(`/general/posts/${postId}/attachments`, attachment);
    },
};

// Student progression
export const progressionService = {
    getMyStats: async (): Promise<MyProgression> => {
        const { data } = await api.get('/progression/me', { params: { tz_offset: getTzOffsetMinutes() } });
        const earned = data?.achievements?.earned ?? [];
        return {
            stats: normalizeProgressionStats(data?.stats),
            level: {
                level: data?.level?.level ?? 1,
                xp: data?.level?.xpIntoLevel ?? data?.level?.xp_into_level ?? 0,
                xpForNext: data?.level?.xpForNextLevel ?? data?.level?.xp_for_next_level ?? 500,
                progressPct: data?.level?.progressPercent ?? data?.level?.progress_percent ?? 0,
            },
            achievements_unlocked: earned.map((e: any) => e.key),
            daily_challenge: data?.daily_challenge ?? data?.dailyChallenge ?? null,
        };
    },
    getUserStats: async (userId: string): Promise<MyProgression> => {
        const { data } = await api.get(`/progression/user/${userId}`, { params: { tz_offset: getTzOffsetMinutes() } });
        const earned = data?.achievements?.earned ?? [];
        return {
            stats: normalizeProgressionStats(data?.stats),
            level: {
                level: data?.level?.level ?? 1,
                xp: data?.level?.xpIntoLevel ?? data?.level?.xp_into_level ?? 0,
                xpForNext: data?.level?.xpForNextLevel ?? data?.level?.xp_for_next_level ?? 500,
                progressPct: data?.level?.progressPercent ?? data?.level?.progress_percent ?? 0,
            },
            achievements_unlocked: earned.map((e: any) => e.key),
            daily_challenge: null,
        };
    },
    getAchievements: async (): Promise<AchievementCatalogItem[]> => {
        const { data } = await api.get('/progression/achievements');
        const catalog = data?.catalog ?? [];
        return catalog.map((a: any) => ({
            id: a.id ?? a.key,
            key: a.key,
            name: a.name,
            description: a.description,
            icon: a.icon,
            xp_reward: a.xp_reward ?? 0,
            coins_reward: a.coins_reward ?? 0,
            unlocked: !!a.earned,
            unlocked_at: a.earned_at ?? null,
        }));
    },
    markSummaryRead: async (assessmentId: string): Promise<StudyActionResult> => {
        const { data } = await api.post('/progression/study/summary', { assessment_id: assessmentId, timezone_offset: getTzOffsetMinutes() });
        return mapStudyAction(data);
    },
    markFlashcardsCompleted: async (assessmentId: string): Promise<StudyActionResult> => {
        const { data } = await api.post('/progression/study/flashcards', { assessment_id: assessmentId, timezone_offset: getTzOffsetMinutes() });
        return mapStudyAction(data);
    },
    getLeaderboard: async (params?: {
        scope?: 'institution' | 'department' | 'class';
        scopeId?: string;
        period?: 'all' | 'weekly' | 'monthly';
        limit?: number;
    }): Promise<LeaderboardEntry[]> => {
        const { data } = await api.get('/progression/leaderboard', { params });
        const raw = data?.entries ?? data;
        return ensureArray(raw, 'progressionService.getLeaderboard').map((e: any) => ({
            student_id: e.student_id ?? e.studentId ?? '',
            full_name: e.full_name ?? e.fullName ?? '',
            avatar: e.avatar_no ?? e.avatarNo ?? null,
            total_xp: e.total_xp ?? e.totalXp ?? 0,
            current_level: e.current_level ?? e.currentLevel ?? 1,
            current_streak: e.current_streak ?? e.currentStreak ?? 0,
            modules_completed: e.modules_completed ?? e.modulesCompleted ?? 0,
            rank: e.rank ?? 0,
        }));
    },
    getClassOverview: async (classId: string): Promise<TeacherClassOverview> => {
        const { data } = await api.get(`/progression/teacher/class/${classId}/overview`);
        return data;
    },
};

// ── Exam Preparation Service (Student-Centric Re-Architecture) ──

const generateClientSideLearningContent = (topicName: string, chapterName: string, subTopics?: string[]): TaskLearningContent => {
    const topicListStr = subTopics && subTopics.length > 1 ? subTopics.join(', ') : topicName;
    return {
        detailed: {
            summary: `Comprehensive study quest covering foundational concepts, working mechanics, and academic applications of ${topicName} and related concepts (${topicListStr}) in ${chapterName}.`,
            fullExplanation: `${topicName} represents a key conceptual milestone within ${chapterName}.\n\nThis quest unites ${subTopics && subTopics.length > 1 ? `${subTopics.length} interconnected syllabus topics: ${topicListStr}` : topicName}.\n\nWhen preparing this milestone for examinations, focus on theoretical rationale, governing principles, and standard procedural steps. Ensure you can articulate formal definitions, identify underlying constraints, and compare comparative trade-offs.\n\nIntegrated scenario-based examination questions frequently assess how these concepts connect and interact.`,
            keyConcepts: subTopics && subTopics.length > 1
                ? subTopics.map(st => `Core principles & examination mechanics of ${st}`)
                : [
                    `Core theoretical framework of ${topicName}`,
                    `Operational principles and step-by-step methodology`,
                    `Boundary conditions, edge cases, and algorithmic limitations`,
                    `Comparative advantages against neighboring concepts in ${chapterName}`,
                ],
            examples: [
                {
                    title: `Primary Examination Application: ${topicName}`,
                    explanation: `Consider a real-world scenario where ${topicName} is executed. The initial state defines operational constraints, the algorithm transforms state invariants, and the output verifies correctness against performance metrics.`
                },
                {
                    title: `Analytical Derivation & Problem Solving`,
                    explanation: `Step-by-step evaluation showing how input variations and boundary conditions affect stability, complexity, and final output correctness.`
                }
            ],
            diagramsOrVisuals: [
                {
                    title: `${topicName} Process & Architecture Flow`,
                    description: `Step-by-step sequential block diagram tracing input state validation, core transform logic, and verified output bounds.`
                }
            ]
        },
        quick: {
            overview: `Fast high-yield quest summary: core concepts, essential formulas, and immediate takeaways for ${topicName}.`,
            bulletPoints: subTopics && subTopics.length > 1
                ? subTopics.map(st => `Mastery requirement: understand the governing mechanism and exam formulation of ${st}.`)
                : [
                    `${topicName} is the primary mechanism for solving problem states in ${chapterName}.`,
                    `Key requirement: All input preconditions must be strictly validated before execution.`,
                    `Output guarantee: Produces predictable, verifiable results within bounded time complexity.`,
                    `Top examination question angle: Comparing performance and efficiency characteristics.`
                ],
            keyDefinitions: [
                { term: topicName, definition: `The canonical method or principle governing behavior and transformations in ${chapterName}.` },
                { term: 'Primary Constraint', definition: 'The essential boundary condition required for mathematical/logical validity.' }
            ],
            formulae: [
                `Standard Formulation: f(x) = ∑ [${topicName}_weight * factor]`,
                `Efficiency Threshold: η ≥ Target_Specification`
            ]
        },
        intensive: {
            examTips: [
                `Frequently appears as a 10-mark or 16-mark structured question in Part B.`,
                `Always begin by stating the formal definition and drawing the architecture/state diagram before explaining steps.`,
                `Explicitly highlight advantages, edge cases, and limitations to secure maximum evaluation credits.`
            ],
            mustKnowPoints: subTopics && subTopics.length > 1
                ? subTopics.map(st => `Core formulation and exam significance of ${st}`)
                : [
                    `Definition and significance in ${chapterName}`,
                    `Core mathematical or algorithmic steps`,
                    `Two distinct real-world applications`,
                    `Differences from alternative approaches`
                ],
            frequentlyAskedQuestions: [
                {
                    question: `Explain the fundamental working principle of ${topicName} with an illustrative diagram.`,
                    answer: `State the formal definition, provide the system block diagram, delineate the 3 core phases (Initialization, Execution, Termination), and summarize the output guarantees.`
                },
                {
                    question: `What are the key trade-offs and edge cases associated with ${topicName}?`,
                    answer: `Analyze computational overhead versus precision, sensitivity to input perturbations, and fallback mitigation strategies.`
                }
            ],
            mnemonics: [
                `Remember 'IDEA': Identify preconditions, Define mechanics, Execute steps, Analyze results.`
            ]
        }
    };
};

const generateClientSideRevisionData = (topicName: string, chapterName: string, subTopics?: string[]): TaskQuickRevisionData => {
    return {
        summary: `Rapid 60-second recap: Key definition, governing rule, and primary exam criteria for ${topicName} in ${chapterName}.`,
        keyDefinitions: subTopics && subTopics.length > 1
            ? subTopics.slice(0, 3).map(st => ({ term: st, definition: `Key concept in ${chapterName} responsible for structural evaluation and core performance.` }))
            : [
                { term: topicName, definition: `The core concept in ${chapterName} responsible for processing, evaluation, and structural guarantees.` }
            ],
        keyFormulas: [
            `Key Metric: Eff(${topicName}) = Output / Input`,
            `Boundary Constraint: Lim [Var] <= Spec_Threshold`
        ],
        flashcardQuestions: [
            {
                q: `What is the primary function of ${topicName}?`,
                a: `To establish the core operational baseline and provide structured transformations within ${chapterName}.`
            },
            {
                q: `State the critical condition required when applying ${topicName}.`,
                a: `Boundary constraints must be verified and inputs must satisfy defined operational invariants.`
            },
            ...(subTopics && subTopics.length > 1 ? [
                {
                    q: `How do the topics in this quest (${subTopics.slice(0, 2).join(' and ')}) interconnect?`,
                    a: `They form a continuous pipeline where early foundational principles constrain and validate the subsequent operational transformations.`
                }
            ] : [])
        ]
    };
};

export const generateClientSideQuizData = (unitName: string, subTopics: string[]): ExamPrepQuizData => {
    const list = subTopics && subTopics.length > 0 ? subTopics : [unitName];
    const questions: ExamPrepQuizQuestion[] = [
        {
            id: 'q1',
            question: `Which fundamental principle is central to ${list[0]} in ${unitName}?`,
            options: [
                `Establishing formal state invariants and boundary constraints`,
                `Eliminating all iterative optimization procedures`,
                `Bypassing systematic validation checks entirely`,
                `Restricting execution strictly to offline batch execution`
            ],
            correct_index: 0,
            explanation: `Formal state invariants and boundary constraints guarantee that ${list[0]} executes correctly across varying conditions.`,
            topic_hint: list[0]
        },
        {
            id: 'q2',
            question: `In the context of ${list[1] || list[0]}, what is the critical trade-off to analyze during evaluation?`,
            options: [
                `Arbitrary memory allocation versus visual appearance`,
                `Computational complexity and latency versus accuracy and optimality`,
                `Network latency versus file storage naming conventions`,
                `Static code size versus font display rendering`
            ],
            correct_index: 1,
            explanation: `Computational complexity versus solution accuracy/optimality is the primary metric evaluated in academic examinations for ${list[1] || list[0]}.`,
            topic_hint: list[1] || list[0]
        },
        {
            id: 'q3',
            question: `When implementing ${list[2] || list[0]}, which technique is primarily employed to maintain stability?`,
            options: [
                `Unconstrained exponential feedback loops`,
                `Heuristic pruning and bounded search spaces`,
                `Random parameter perturbation without termination checks`,
                `Ignoring input variance and noise distribution`
            ],
            correct_index: 1,
            explanation: `Heuristic pruning and bounding search spaces ensure convergence and prevent uncontrolled exponential expansion.`,
            topic_hint: list[2] || list[0]
        },
        {
            id: 'q4',
            question: `How does ${list[list.length - 1]} integrate with the overall framework of ${unitName}?`,
            options: [
                `It serves as an isolated component with no relation to previous stages`,
                `It acts as the final verification or synthesis stage verifying cumulative outputs`,
                `It deprecates all foundational axioms established earlier`,
                `It replaces all procedural algorithms with heuristic guesses`
            ],
            correct_index: 1,
            explanation: `It synthesizes the preceding foundational methods to provide verifiable end-to-end results.`,
            topic_hint: list[list.length - 1]
        },
        {
            id: 'q5',
            question: `What distinguishes high-yield examination answers regarding ${unitName}?`,
            options: [
                `Articulating formal definitions, structural diagrams, and comparative trade-offs`,
                `Writing single-word intuitive assertions without mathematical justification`,
                `Omitting algorithmic steps and theoretical limitations`,
                `Focusing solely on trivia rather than systematic methodologies`
            ],
            correct_index: 0,
            explanation: `Academic scoring criteria prioritize rigorous mathematical rationale, clear procedural flowcharts, and comparative trade-off analyses.`,
            topic_hint: unitName
        }
    ];

    return {
        questions,
        sub_headings: list,
        passing_score: 4
    };
};

export const clusterTasksIntoQuests = (rawTasks: ExamPrepTask[]): ExamPrepTask[] => {
    if (!Array.isArray(rawTasks) || rawTasks.length === 0) return rawTasks;

    // If tasks are already structured with 1 study + 1 quiz per unit, preserve them
    const hasStudy = rawTasks.some(t => t.node_type === 'study');
    const hasQuiz = rawTasks.some(t => t.node_type === 'quiz');
    if (hasStudy && hasQuiz && rawTasks.length <= 16) {
        return rawTasks;
    }

    const chapterMap: Record<string, ExamPrepTask[]> = {};
    rawTasks.forEach(t => {
        const cName = t.chapter_name || t.unit_id || 'Unit 1';
        if (!chapterMap[cName]) chapterMap[cName] = [];
        chapterMap[cName].push(t);
    });

    const clustered: ExamPrepTask[] = [];
    let order = 1;

    Object.keys(chapterMap).forEach((cName, uIdx) => {
        const cTasks = chapterMap[cName];
        const primary = cTasks[0];
        // Collect all distinct topics in this unit
        const subTopics: string[] = [];
        cTasks.forEach(t => {
            if (t.sub_topics && t.sub_topics.length > 0) {
                t.sub_topics.forEach(st => {
                    if (!subTopics.includes(st)) subTopics.push(st);
                });
            } else {
                const name = t.topic_name || t.title.replace(/^Quest \d+:\s*/i, '');
                if (name && !subTopics.includes(name)) subTopics.push(name);
            }
        });

        const studyDone = cTasks.some(t => t.student_progress?.status === 'completed' || t.student_progress?.status === 'revision_completed');
        const quizDone = cTasks.some(t => t.student_progress?.status === 'revision_completed');

        // Circle 1: Comprehensive Study Quest for this Unit
        clustered.push({
            ...primary,
            id: `task_${primary.timetable_id || 'tt'}_u${uIdx + 1}_study`,
            title: `Quest ${order}: ${cName} Study Quest`,
            chapter_name: cName,
            topic_name: primary.topic_name || primary.title,
            node_type: 'study',
            sub_topics: subTopics,
            importance: 'VERY_HIGH',
            marks_weightage: 16,
            estimated_minutes: 35,
            sequence_order: order++,
            scheduled_date: primary.scheduled_date,
            student_progress: studyDone ? {
                id: 'prog_' + (primary.id || order),
                task_id: `task_${primary.timetable_id || 'tt'}_u${uIdx + 1}_study`,
                student_id: 'current_user',
                status: 'completed',
                active_learning_path: 'detailed',
                completed_at: new Date().toISOString(),
                xp_earned: 35
            } : undefined,
            learning_content: generateClientSideLearningContent(primary.topic_name || primary.title, cName, subTopics),
            quick_revision_data: generateClientSideRevisionData(primary.topic_name || primary.title, cName, subTopics),
            quiz_data: generateClientSideQuizData(cName, subTopics),
        });

        // Circle 2: Unit Mastery Quiz (Restored as requested)
        clustered.push({
            ...primary,
            id: `task_${primary.timetable_id || 'tt'}_u${uIdx + 1}_quiz`,
            title: `Quiz: ${cName} Mastery Quiz`,
            chapter_name: cName,
            topic_name: primary.topic_name || primary.title,
            node_type: 'quiz',
            sub_topics: subTopics,
            importance: 'VERY_HIGH',
            marks_weightage: 10,
            estimated_minutes: 15,
            sequence_order: order++,
            scheduled_date: primary.scheduled_date,
            student_progress: quizDone ? {
                id: 'prog_quiz_' + (primary.id || order),
                task_id: `task_${primary.timetable_id || 'tt'}_u${uIdx + 1}_quiz`,
                student_id: 'current_user',
                status: 'completed',
                active_learning_path: 'detailed',
                completed_at: new Date().toISOString(),
                xp_earned: 50
            } : undefined,
            learning_content: generateClientSideLearningContent(primary.topic_name || primary.title, cName, subTopics),
            quick_revision_data: generateClientSideRevisionData(primary.topic_name || primary.title, cName, subTopics),
            quiz_data: generateClientSideQuizData(cName, subTopics),
        });
    });

    return clustered;
};

export const examPrepService = {
    // ── Staff: Timetable Management ──────────────────────────────
    listTimetables: async (classId: string): Promise<ExamTimetable[]> => {
        try {
            const { data } = await api.get(`/exam-prep/class/${classId}/timetables`);
            if (Array.isArray(data)) return data;
        } catch (e) {
            // fallback to local cache
        }
        const cached = await AsyncStorage.getItem(`@selaura_timetables_${classId}`);
        return cached ? JSON.parse(cached) : [];
    },

    createTimetable: async (payload: {
        classId: string;
        title: string;
        examDate: string;
        prepStartDate: string;
        syllabusVersionId?: string | null;
    }): Promise<ExamTimetable> => {
        let created: ExamTimetable | null = null;
        try {
            const { data } = await api.post('/exam-prep/timetables', payload);
            if (data?.id) created = data;
        } catch (e) {
            // fallback
        }
        if (!created) {
            created = {
                id: 'tt_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 6),
                class_id: payload.classId,
                title: payload.title,
                exam_date: payload.examDate,
                prep_start_date: payload.prepStartDate,
                syllabus_version_id: payload.syllabusVersionId ?? null,
                status: 'draft',
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
            };
        }
        // update local cache
        const key = `@selaura_timetables_${payload.classId}`;
        const existing = await AsyncStorage.getItem(key);
        const list: ExamTimetable[] = existing ? JSON.parse(existing) : [];
        list.unshift(created);
        await AsyncStorage.setItem(key, JSON.stringify(list));
        return created;
    },

    getTimetable: async (timetableId: string, classId?: string): Promise<{ timetable: ExamTimetable; tasks: ExamPrepTask[] }> => {
        try {
            const { data } = await api.get(`/exam-prep/timetables/${timetableId}`);
            if (data?.timetable) return data;
        } catch (e) {
            // fallback
        }
        // Check cache
        const tKey = `@selaura_tasks_${timetableId}`;
        const cachedTasks = await AsyncStorage.getItem(tKey);
        const tasks: ExamPrepTask[] = cachedTasks ? JSON.parse(cachedTasks) : [];

        let timetable: ExamTimetable | null = null;
        if (classId) {
            const cList = await AsyncStorage.getItem(`@selaura_timetables_${classId}`);
            if (cList) {
                timetable = (JSON.parse(cList) as ExamTimetable[]).find(t => t.id === timetableId) || null;
            }
        }
        if (!timetable) {
            timetable = {
                id: timetableId,
                class_id: classId || '',
                title: 'Examination Preparation Schedule',
                exam_date: new Date(Date.now() + 14 * 86400000).toISOString(),
                prep_start_date: new Date().toISOString(),
                status: 'published',
            };
        }
        return { timetable, tasks: clusterTasksIntoQuests(tasks) };
    },

    // ── Staff: Task Distribution Engine ──────────────────────────
    generateTasks: async (
        timetableId: string,
        syllabusUnits: Array<{ id: string; name: string; topics: Array<{ id: string; name: string }> }>,
        examDateStr: string,
        prepStartDateStr: string,
        classId?: string
    ): Promise<ExamPrepTask[]> => {
        try {
            const { data } = await api.post(`/exam-prep/timetables/${timetableId}/generate-tasks`, {
                syllabusUnits,
                examDate: examDateStr,
                prepStartDate: prepStartDateStr
            });
            const taskList = Array.isArray(data) ? data : data?.tasks;
            if (Array.isArray(taskList) && taskList.length > 0) return clusterTasksIntoQuests(taskList);
        } catch (e) {
            // Fall back to client distribution engine
        }

        // Group topics by unit
        const unitGroups: Array<{
            unitId: string;
            unitName: string;
            topics: Array<{ topicId: string; topicName: string }>;
        }> = [];

        syllabusUnits.forEach(unit => {
            const unitTopics: Array<{ topicId: string; topicName: string }> = [];
            (unit.topics || []).forEach((topic: any) => {
                const topicName = (topic.name || topic.title || topic.topic_name || topic.topic || '').trim();
                if (topicName) {
                    unitTopics.push({
                        topicId: topic.id || 'topic_' + Math.random().toString(36).substr(2, 6),
                        topicName
                    });
                }
            });
            if (unitTopics.length > 0) {
                unitGroups.push({
                    unitId: unit.id,
                    unitName: (unit.name || (unit as any).unit_name || (unit as any).title || 'Unit').trim(),
                    topics: unitTopics
                });
            }
        });

        if (unitGroups.length === 0) {
            return [];
        }

        const startDate = new Date(prepStartDateStr);
        const examDate = new Date(examDateStr);
        const diffDays = Math.floor((examDate.getTime() - startDate.getTime()) / 86400000);
        // Reserve 2 buffer days prior to exam for overall revision when sufficient preparation time exists (> 3 days)
        const bufferDays = diffDays > 3 ? 2 : 0;
        const prepEndTimestamp = examDate.getTime() - (bufferDays * 86400000);
        const totalDurationDays = Math.max(1, Math.floor((prepEndTimestamp - startDate.getTime()) / 86400000));

        // Generate 1 Comprehensive Study Quest Task + 1 Mastery Quiz Task per Unit
        const generatedTasks: ExamPrepTask[] = [];
        let order = 1;

        unitGroups.forEach((group, uIdx) => {
            const subTopicNames = group.topics.map(t => t.topicName);
            const primaryTopic = group.topics[0]?.topicName || group.unitName;
            const dayOffset = Math.min(totalDurationDays - 1, Math.floor((uIdx / unitGroups.length) * totalDurationDays));
            const taskDate = new Date(startDate.getTime() + dayOffset * 86400000);
            const dateOnlyStr = taskDate.toISOString().split('T')[0];

            // 1. Study Task Circle
            generatedTasks.push({
                id: `task_${timetableId}_u${uIdx + 1}_study`,
                timetable_id: timetableId,
                unit_id: group.unitId,
                topic_id: group.topics[0]?.topicId,
                title: `${group.unitName}: Study Quest`,
                chapter_name: group.unitName,
                topic_name: primaryTopic,
                node_type: 'study',
                sub_topics: subTopicNames,
                importance: 'VERY_HIGH',
                marks_weightage: 16,
                scheduled_date: dateOnlyStr,
                estimated_minutes: 35,
                sequence_order: order++,
                learning_content: generateClientSideLearningContent(primaryTopic, group.unitName, subTopicNames),
                quick_revision_data: generateClientSideRevisionData(primaryTopic, group.unitName, subTopicNames),
                quiz_data: generateClientSideQuizData(group.unitName, subTopicNames),
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
            });

            // 2. Mastery Quiz Task Circle
            generatedTasks.push({
                id: `task_${timetableId}_u${uIdx + 1}_quiz`,
                timetable_id: timetableId,
                unit_id: group.unitId,
                topic_id: group.topics[0]?.topicId,
                title: `${group.unitName}: Mastery Quiz`,
                chapter_name: group.unitName,
                topic_name: primaryTopic,
                node_type: 'quiz',
                sub_topics: subTopicNames,
                importance: 'VERY_HIGH',
                marks_weightage: 10,
                scheduled_date: dateOnlyStr,
                estimated_minutes: 15,
                sequence_order: order++,
                learning_content: generateClientSideLearningContent(primaryTopic, group.unitName, subTopicNames),
                quick_revision_data: generateClientSideRevisionData(primaryTopic, group.unitName, subTopicNames),
                quiz_data: generateClientSideQuizData(group.unitName, subTopicNames),
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
            });
        });

        // Save generated tasks to local storage
        await AsyncStorage.setItem(`@selaura_tasks_${timetableId}`, JSON.stringify(generatedTasks));
        return generatedTasks;
    },

    updateTask: async (taskId: string, payload: Partial<ExamPrepTask>): Promise<ExamPrepTask> => {
        try {
            const { data } = await api.patch(`/exam-prep/tasks/${taskId}`, payload);
            if (data?.id) return data;
        } catch (e) {
            // fallback
        }
        return payload as ExamPrepTask;
    },

    deleteTask: async (timetableId: string, taskId: string): Promise<void> => {
        try {
            await api.delete(`/exam-prep/tasks/${taskId}`);
        } catch (e) {
            // fallback
        }
        const tKey = `@selaura_tasks_${timetableId}`;
        const cached = await AsyncStorage.getItem(tKey);
        if (cached) {
            const list: ExamPrepTask[] = JSON.parse(cached);
            const filtered = list.filter(t => t.id !== taskId);
            await AsyncStorage.setItem(tKey, JSON.stringify(filtered));
        }
    },

    publishTimetable: async (timetableId: string, classId: string): Promise<ExamTimetable> => {
        try {
            const { data } = await api.post(`/exam-prep/timetables/${timetableId}/publish`);
            if (data?.id) return data;
        } catch (e) {
            // fallback
        }
        const key = `@selaura_timetables_${classId}`;
        const cached = await AsyncStorage.getItem(key);
        let updatedItem: ExamTimetable | null = null;
        if (cached) {
            const list: ExamTimetable[] = JSON.parse(cached);
            const idx = list.findIndex(t => t.id === timetableId);
            if (idx >= 0) {
                list[idx].status = 'published';
                list[idx].updated_at = new Date().toISOString();
                updatedItem = list[idx];
                await AsyncStorage.setItem(key, JSON.stringify(list));
            }
        }
        return updatedItem || {
            id: timetableId,
            class_id: classId,
            title: 'Examination Preparation Schedule',
            exam_date: new Date().toISOString(),
            prep_start_date: new Date().toISOString(),
            status: 'published'
        };
    },

    // ── Student: Dashboard & Preparation Flow ──────────────────────
    getStudentDashboard: async (): Promise<{
        upcomingExams: ExamTimetable[];
        todaysTasks: ExamPrepTask[];
        overdueTasks: ExamPrepTask[];
        overallLearningProgress: number;
        overallRevisionProgress: number;
        activeTimetable?: ExamTimetable;
        allTasks: ExamPrepTask[];
    }> => {
        try {
            const { data } = await api.get('/exam-prep/student/dashboard');
            if (data?.upcomingExams) return data;
        } catch (e) {
            // fallback to client-side aggregation
        }

        const studentUser = useAuthStore.getState().user;
        const studentId = studentUser?.id || 'guest';

        // Load all cached timetables and tasks across classes
        const allKeys = await AsyncStorage.getAllKeys();
        const timetableKeys = allKeys.filter(k => k.startsWith('@selaura_timetables_'));
        let allTimetables: ExamTimetable[] = [];

        for (const k of timetableKeys) {
            const val = await AsyncStorage.getItem(k);
            if (val) {
                try {
                    const parsed: ExamTimetable[] = JSON.parse(val);
                    allTimetables.push(...parsed.filter(t => t.status === 'published'));
                } catch { }
            }
        }

        // If no timetables exist yet, create a default sample timetable for instant ready-to-test experience
        if (allTimetables.length === 0) {
            const sampleTimetable: ExamTimetable = {
                id: 'sample_tt_semester_exam',
                class_id: 'sample_class_1',
                title: 'Semester Final Examinations',
                subject_name: 'Artificial Intelligence & Machine Learning',
                exam_date: new Date(Date.now() + 10 * 86400000).toISOString(),
                prep_start_date: new Date(Date.now() - 4 * 86400000).toISOString(),
                status: 'published',
                created_at: new Date().toISOString()
            };
            allTimetables.push(sampleTimetable);

            // Generate sample tasks
            const sampleUnits = [
                {
                    id: 'u1',
                    name: 'Unit I: Intelligent Agents & Problem Solving',
                    topics: [
                        { id: 't1_1', name: 'Agents and Environments Architecture' },
                        { id: 't1_2', name: 'Uninformed Search: BFS, DFS and Uniform Cost' },
                        { id: 't1_3', name: 'Informed Search: A* Search and Heuristic Functions' }
                    ]
                },
                {
                    id: 'u2',
                    name: 'Unit II: Probabilistic Reasoning & Uncertainty',
                    topics: [
                        { id: 't2_1', name: 'Bayesian Networks and Conditional Independence' },
                        { id: 't2_2', name: 'Hidden Markov Models and Viterbi Decoding' },
                        { id: 't2_3', name: 'Decision Trees and Information Gain Entropy' }
                    ]
                },
                {
                    id: 'u3',
                    name: 'Unit III: Supervised & Neural Learning',
                    topics: [
                        { id: 't3_1', name: 'Linear Regression and Gradient Descent Optimization' },
                        { id: 't3_2', name: 'Multilayer Perceptron and Backpropagation' },
                        { id: 't3_3', name: 'Convolutional Neural Networks and Feature Maps' }
                    ]
                }
            ];
            await examPrepService.generateTasks(
                sampleTimetable.id,
                sampleUnits,
                sampleTimetable.exam_date,
                sampleTimetable.prep_start_date
            );
        }

        // Active timetable is the one with nearest exam_date in the future
        allTimetables.sort((a, b) => new Date(a.exam_date).getTime() - new Date(b.exam_date).getTime());
        const activeTimetable = allTimetables[0];

        let allTasks: ExamPrepTask[] = [];
        if (activeTimetable) {
            const cachedTasks = await AsyncStorage.getItem(`@selaura_tasks_${activeTimetable.id}`);
            if (cachedTasks) {
                allTasks = JSON.parse(cachedTasks);
            }
        }

        // Attach student progress
        const progKey = `@selaura_student_progress_${studentId}`;
        const rawProg = await AsyncStorage.getItem(progKey);
        const progressMap: Record<string, StudentTaskProgress> = rawProg ? JSON.parse(rawProg) : {};

        const todayStr = new Date().toISOString().split('T')[0];
        let completedCount = 0;
        let revisionCompletedCount = 0;

        const todaysTasks: ExamPrepTask[] = [];
        const overdueTasks: ExamPrepTask[] = [];

        allTasks = allTasks.map(t => {
            const prog = progressMap[t.id] || {
                id: 'prog_' + t.id,
                student_id: studentId,
                task_id: t.id,
                status: 'not_started',
                active_learning_path: 'detailed'
            };

            if (prog.status === 'completed' || prog.status === 'revision_completed') {
                completedCount++;
            }
            if (prog.status === 'revision_completed') {
                revisionCompletedCount++;
            }

            const effectiveDate = prog.rescheduled_date || t.scheduled_date;
            const taskWithProg = { ...t, student_progress: prog, scheduled_date: effectiveDate };

            if (effectiveDate === todayStr && prog.status !== 'revision_completed') {
                todaysTasks.push(taskWithProg);
            } else if (effectiveDate < todayStr && prog.status === 'not_started') {
                overdueTasks.push(taskWithProg);
            }

            return taskWithProg;
        });

        const total = Math.max(1, allTasks.length);
        const overallLearningProgress = Math.round((completedCount / total) * 100);
        const overallRevisionProgress = Math.round((revisionCompletedCount / total) * 100);

        return {
            upcomingExams: allTimetables,
            todaysTasks,
            overdueTasks,
            overallLearningProgress,
            overallRevisionProgress,
            activeTimetable,
            allTasks
        };
    },

    getTasksForTimetable: async (timetableId: string): Promise<{
        timetable: ExamTimetable;
        tasks: ExamPrepTask[];
        preference: StudentExamPreference;
    }> => {
        try {
            const { data } = await api.get(`/exam-prep/student/timetables/${timetableId}/tasks`);
            if (data?.tasks) return data;
        } catch (e) {
            // fallback
        }

        const studentUser = useAuthStore.getState().user;
        const studentId = studentUser?.id || 'guest';

        const { timetable, tasks } = await examPrepService.getTimetable(timetableId);

        // Fetch student preference
        const prefKey = `@selaura_pref_${studentId}_${timetableId}`;
        const rawPref = await AsyncStorage.getItem(prefKey);
        const preference: StudentExamPreference = rawPref ? JSON.parse(rawPref) : {
            id: 'pref_' + timetableId,
            student_id: studentId,
            timetable_id: timetableId,
            selected_path: 'detailed',
            bookmarked_topic_ids: []
        };

        // Fetch student task progress
        const progKey = `@selaura_student_progress_${studentId}`;
        const rawProg = await AsyncStorage.getItem(progKey);
        const progressMap: Record<string, StudentTaskProgress> = rawProg ? JSON.parse(rawProg) : {};

        const augmentedTasks: ExamPrepTask[] = tasks.map(t => {
            const prog = progressMap[t.id] || {
                id: 'prog_' + t.id,
                student_id: studentId,
                task_id: t.id,
                status: 'not_started',
                active_learning_path: preference.selected_path
            };
            const isBookmarked = preference.bookmarked_topic_ids.includes(t.topic_id || t.id);
            return {
                ...t,
                student_progress: prog,
                is_bookmarked: isBookmarked,
                scheduled_date: prog.rescheduled_date || t.scheduled_date
            };
        });

        return { timetable, tasks: augmentedTasks, preference };
    },

    updateLearningPreference: async (timetableId: string, path: LearningPathType): Promise<StudentExamPreference> => {
        try {
            const { data } = await api.post(`/exam-prep/student/timetables/${timetableId}/preference`, { path });
            if (data?.selected_path) return data;
        } catch (e) {
            // fallback
        }
        const studentId = useAuthStore.getState().user?.id || 'guest';
        const prefKey = `@selaura_pref_${studentId}_${timetableId}`;
        const rawPref = await AsyncStorage.getItem(prefKey);
        const pref: StudentExamPreference = rawPref ? JSON.parse(rawPref) : {
            id: 'pref_' + timetableId,
            student_id: studentId,
            timetable_id: timetableId,
            selected_path: path,
            bookmarked_topic_ids: []
        };
        pref.selected_path = path;
        await AsyncStorage.setItem(prefKey, JSON.stringify(pref));
        return pref;
    },

    getExamStudentStats: async (timetableId: string): Promise<ExamStudentStats> => {
        const studentId = useAuthStore.getState().user?.id || 'guest';
        const key = `@selaura_exam_stats_${studentId}_${timetableId}`;
        const cached = await AsyncStorage.getItem(key);
        if (cached) {
            try { return JSON.parse(cached); } catch { }
        }
        // Calculate from existing progress
        const progKey = `@selaura_student_progress_${studentId}`;
        const rawProg = await AsyncStorage.getItem(progKey);
        const map: Record<string, StudentTaskProgress> = rawProg ? JSON.parse(rawProg) : {};
        let totalXp = 0;
        let lastDate: string | null = null;
        Object.values(map).forEach(p => {
            if (p.status === 'completed' || p.status === 'revision_completed') {
                totalXp += (p.xp_earned || 35);
                const d = p.completed_at ? p.completed_at.split('T')[0] : null;
                if (d && (!lastDate || d > lastDate)) lastDate = d;
            }
        });
        const stats: ExamStudentStats = {
            student_id: studentId,
            timetable_id: timetableId,
            total_xp: totalXp,
            current_streak: totalXp > 0 ? 1 : 0,
            longest_streak: totalXp > 0 ? 1 : 0,
            last_activity_date: lastDate,
            learning_progress_pct: 0,
            revision_progress_pct: 0
        };
        await AsyncStorage.setItem(key, JSON.stringify(stats));
        return stats;
    },

    completeTask: async (
        taskId: string,
        extra?: string | { notes?: string; quiz_score?: number; quiz_total?: number; xp_earned?: number; timetableId?: string }
    ): Promise<StudentTaskProgress> => {
        const opts = typeof extra === 'string' ? { notes: extra } : (extra || {});
        try {
            const { data } = await api.post(`/exam-prep/student/tasks/${taskId}/complete`, opts);
            if (data?.id) return data;
        } catch (e) {
            // fallback
        }
        const studentId = useAuthStore.getState().user?.id || 'guest';
        const progKey = `@selaura_student_progress_${studentId}`;
        const rawProg = await AsyncStorage.getItem(progKey);
        const map: Record<string, StudentTaskProgress> = rawProg ? JSON.parse(rawProg) : {};

        const isQuiz = taskId.includes('_quiz');
        const defaultXp = isQuiz ? 50 : 35;
        const awardedXp = opts.xp_earned ?? defaultXp;
        const isFirstCompletion = !map[taskId] || (map[taskId].status !== 'completed' && map[taskId].status !== 'revision_completed');

        const updated: StudentTaskProgress = {
            id: map[taskId]?.id || 'prog_' + taskId,
            student_id: studentId,
            task_id: taskId,
            status: 'completed',
            active_learning_path: map[taskId]?.active_learning_path || 'detailed',
            completed_at: new Date().toISOString(),
            notes: opts.notes || map[taskId]?.notes || null,
            quiz_score: opts.quiz_score ?? map[taskId]?.quiz_score ?? null,
            quiz_total: opts.quiz_total ?? map[taskId]?.quiz_total ?? null,
            xp_earned: awardedXp,
            xp_awarded: true
        };
        map[taskId] = updated;
        await AsyncStorage.setItem(progKey, JSON.stringify(map));

        // Update exam_student_stats and global user progression
        if (isFirstCompletion) {
            const todayStr = new Date().toISOString().split('T')[0];
            const timetableId = opts.timetableId || 'default';
            const statsKey = `@selaura_exam_stats_${studentId}_${timetableId}`;
            const rawStats = await AsyncStorage.getItem(statsKey);
            let stats: ExamStudentStats = rawStats ? JSON.parse(rawStats) : {
                student_id: studentId,
                timetable_id: timetableId,
                total_xp: 0,
                current_streak: 0,
                longest_streak: 0,
                learning_progress_pct: 0,
                revision_progress_pct: 0,
                last_activity_date: null
            };

            stats.total_xp = (stats.total_xp || 0) + awardedXp;

            // Streak calculation
            const lastDate = stats.last_activity_date;
            if (!lastDate) {
                stats.current_streak = 1;
            } else if (lastDate === todayStr) {
                stats.current_streak = Math.max(1, stats.current_streak);
            } else {
                const diffDays = Math.round((new Date(todayStr).getTime() - new Date(lastDate).getTime()) / 86400000);
                if (diffDays === 1) {
                    stats.current_streak = (stats.current_streak || 0) + 1;
                } else {
                    stats.current_streak = 1;
                }
            }
            stats.longest_streak = Math.max(stats.longest_streak || 0, stats.current_streak);
            stats.last_activity_date = todayStr;
            await AsyncStorage.setItem(statsKey, JSON.stringify(stats));

            // Also update global auth progression live
            const authState = useAuthStore.getState();
            const user = authState.user;
            if (user) {
                const curProg = user.progression || {
                    total_xp: 0,
                    total_coins: 0,
                    current_level: 1,
                    current_streak: 1,
                    longest_streak: 1,
                    modules_completed: 0,
                };
                authState.setUser({
                    ...user,
                    progression: {
                        ...curProg,
                        total_xp: (curProg.total_xp || 0) + awardedXp,
                        current_streak: Math.max(curProg.current_streak || 1, stats.current_streak)
                    }
                });
            }
        }

        return updated;
    },

    completeTaskRevision: async (taskId: string): Promise<StudentTaskProgress & { already_awarded: boolean; xp_earned: number }> => {
        try {
            const { data } = await api.post(`/exam-prep/student/tasks/${taskId}/revision-complete`);
            if (data?.id) return { ...data, already_awarded: !!data.already_awarded, xp_earned: data.xp_earned ?? (data.already_awarded ? 0 : 35) };
        } catch (e) {
            // fallback
        }
        const studentId = useAuthStore.getState().user?.id || 'guest';
        const progKey = `@selaura_student_progress_${studentId}`;
        const rawProg = await AsyncStorage.getItem(progKey);
        const map: Record<string, StudentTaskProgress> = rawProg ? JSON.parse(rawProg) : {};

        const alreadyAwarded = map[taskId]?.status === 'revision_completed' || !!map[taskId]?.xp_awarded;

        if (!alreadyAwarded) {
            const authState = useAuthStore.getState();
            const user = authState.user;
            if (user) {
                const curProg = user.progression || {
                    total_xp: 0,
                    total_coins: 0,
                    current_level: 1,
                    current_streak: 1,
                    longest_streak: 1,
                    modules_completed: 0,
                };
                const newXp = (curProg.total_xp || 0) + 35;
                authState.setUser({
                    ...user,
                    progression: { ...curProg, total_xp: newXp }
                });
            }
        }

        const updated: StudentTaskProgress = {
            id: map[taskId]?.id || 'prog_' + taskId,
            student_id: studentId,
            task_id: taskId,
            status: 'revision_completed',
            active_learning_path: map[taskId]?.active_learning_path || 'detailed',
            completed_at: map[taskId]?.completed_at || new Date().toISOString(),
            revision_completed_at: new Date().toISOString(),
            notes: map[taskId]?.notes || null,
            xp_awarded: true
        };
        map[taskId] = updated;
        await AsyncStorage.setItem(progKey, JSON.stringify(map));
        return { ...updated, already_awarded: alreadyAwarded, xp_earned: alreadyAwarded ? 0 : 35 };
    },

    rescheduleTask: async (taskId: string, newDateStr: string): Promise<StudentTaskProgress> => {
        try {
            const { data } = await api.post(`/exam-prep/student/tasks/${taskId}/reschedule`, { newDate: newDateStr });
            if (data?.id) return data;
        } catch (e) {
            // fallback
        }
        const studentId = useAuthStore.getState().user?.id || 'guest';
        const progKey = `@selaura_student_progress_${studentId}`;
        const rawProg = await AsyncStorage.getItem(progKey);
        const map: Record<string, StudentTaskProgress> = rawProg ? JSON.parse(rawProg) : {};

        const existing = map[taskId] || {
            id: 'prog_' + taskId,
            student_id: studentId,
            task_id: taskId,
            status: 'not_started',
            active_learning_path: 'detailed'
        };
        existing.rescheduled_date = newDateStr;
        map[taskId] = existing;
        await AsyncStorage.setItem(progKey, JSON.stringify(map));
        return existing;
    },

    toggleBookmark: async (timetableId: string, topicId: string): Promise<{ bookmarked: boolean; bookmarkedTopicIds: string[] }> => {
        try {
            const { data } = await api.post(`/exam-prep/student/timetables/${timetableId}/bookmark`, { topicId });
            if (data?.bookmarkedTopicIds) return data;
        } catch (e) {
            // fallback
        }
        const studentId = useAuthStore.getState().user?.id || 'guest';
        const prefKey = `@selaura_pref_${studentId}_${timetableId}`;
        const rawPref = await AsyncStorage.getItem(prefKey);
        const pref: StudentExamPreference = rawPref ? JSON.parse(rawPref) : {
            id: 'pref_' + timetableId,
            student_id: studentId,
            timetable_id: timetableId,
            selected_path: 'detailed',
            bookmarked_topic_ids: []
        };
        let isBookmarked = false;
        if (pref.bookmarked_topic_ids.includes(topicId)) {
            pref.bookmarked_topic_ids = pref.bookmarked_topic_ids.filter(id => id !== topicId);
            isBookmarked = false;
        } else {
            pref.bookmarked_topic_ids.push(topicId);
            isBookmarked = true;
        }
        await AsyncStorage.setItem(prefKey, JSON.stringify(pref));
        return { bookmarked: isBookmarked, bookmarkedTopicIds: pref.bookmarked_topic_ids };
    },

    getChapterRevision: async (timetableId: string, unitId: string): Promise<ChapterRevision> => {
        const { tasks } = await examPrepService.getTasksForTimetable(timetableId);
        const unitTasks = tasks.filter(t => t.unit_id === unitId);
        const completedTasks = unitTasks.filter(t => t.student_progress?.status === 'completed' || t.student_progress?.status === 'revision_completed');

        return {
            unit_id: unitId,
            chapter_name: unitTasks[0]?.chapter_name || 'Unit Revision',
            total_tasks: unitTasks.length,
            completed_tasks: completedTasks.length,
            all_completed: unitTasks.length > 0 && completedTasks.length === unitTasks.length,
            quick_revision_notes: unitTasks.map(t => ({
                topic_name: t.title,
                keyDefinitions: t.quick_revision_data?.keyDefinitions || [],
                keyFormulas: t.quick_revision_data?.keyFormulas || [],
                summary: t.quick_revision_data?.summary || ''
            }))
        };
    },

    getFinalRevision: async (timetableId: string): Promise<FinalRevisionOverview> => {
        const { timetable, tasks } = await examPrepService.getTasksForTimetable(timetableId);

        // Group tasks by unit_id
        const unitMap: Record<string, ExamPrepTask[]> = {};
        tasks.forEach(t => {
            const uid = t.unit_id || 'general';
            if (!unitMap[uid]) unitMap[uid] = [];
            unitMap[uid].push(t);
        });

        const chapters: ChapterRevision[] = Object.keys(unitMap).map(uid => {
            const uTasks = unitMap[uid];
            const completed = uTasks.filter(t => t.student_progress?.status === 'completed' || t.student_progress?.status === 'revision_completed');
            return {
                unit_id: uid,
                chapter_name: uTasks[0]?.chapter_name || 'Chapter',
                total_tasks: uTasks.length,
                completed_tasks: completed.length,
                all_completed: completed.length === uTasks.length,
                quick_revision_notes: uTasks.map(t => ({
                    topic_name: t.title,
                    keyDefinitions: t.quick_revision_data?.keyDefinitions || [],
                    keyFormulas: t.quick_revision_data?.keyFormulas || [],
                    summary: t.quick_revision_data?.summary || ''
                }))
            };
        });

        const allFormulas: Array<{ topic: string; formula: string }> = [];
        const allFaqs: Array<{ question: string; answer: string; topic: string }> = [];

        tasks.forEach(t => {
            if (t.quick_revision_data?.keyFormulas) {
                t.quick_revision_data.keyFormulas.forEach(f => {
                    allFormulas.push({ topic: t.title, formula: f });
                });
            }
            if (t.learning_content?.intensive?.frequentlyAskedQuestions) {
                t.learning_content.intensive.frequentlyAskedQuestions.forEach(faq => {
                    allFaqs.push({ question: faq.question, answer: faq.answer, topic: t.title });
                });
            }
        });

        const completedCount = tasks.filter(t => t.student_progress?.status === 'completed' || t.student_progress?.status === 'revision_completed').length;
        const revisionCount = tasks.filter(t => t.student_progress?.status === 'revision_completed').length;

        return {
            timetable,
            total_tasks: tasks.length,
            completed_tasks: completedCount,
            revision_tasks_count: revisionCount,
            chapters,
            all_formulas: allFormulas,
            all_faqs: allFaqs,
            bookmarked_tasks: tasks.filter(t => t.is_bookmarked)
        };
    }
};
