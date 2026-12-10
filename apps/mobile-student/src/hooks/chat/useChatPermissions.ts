import { useMemo } from 'react';
import { useAuthStore } from '../../stores/authStore';
import { ChatPermissions } from '../../types';

export function useChatPermissions(): ChatPermissions {
    const user = useAuthStore(s => s.user);

    return useMemo(() => {
        const role = user?.role;
        const isAdminOrHigher = role === 'admin' || role === 'institution';
        const isTeacher = role === 'teacher' || isAdminOrHigher;

        return {
            canDeleteAny: isTeacher,
            // Any chat member can pin (WhatsApp-style); deleting/management stay teacher-only.
            canPin: true,
            canClosePoll: isTeacher,
            canManageAttachments: isTeacher,
            canModerate: isTeacher,
        };
    }, [user?.role]);
}
