import api from './api';
import { LoginResponse, User } from '../types';

type PasswordAuthResponse = LoginResponse | {
    user: User;
    accessToken: string;
    refreshToken?: string;
};

function readPasswordSession(response: PasswordAuthResponse): LoginResponse {
    const session = 'session' in response
        ? response.session
        : { access_token: response.accessToken, refresh_token: response.refreshToken };
    if (!response.user || !session?.access_token) {
        throw new Error('The server did not return a sign-in session.');
    }
    return { user: response.user, session };
}

export interface GoogleProbeResult {
    exists: boolean;
    role?: string;
    status?: string;
    session?: {
        access_token: string;
        refresh_token?: string;
        expires_in?: number;
        expires_at?: number;
        token_type?: string;
    };
}

export const authService = {
    login: async (email: string, password: string): Promise<LoginResponse> => {
        const { data } = await api.post<PasswordAuthResponse>('/auth/login', { email, password });
        return readPasswordSession(data);
    },

    /**
     * Write-free check run right after the Google ID token is obtained.
     *
     * exists:true  -> returning account, backend already handed back a session.
     * exists:false -> brand new account; the caller must collect a role and
     *                 then call googleNative() with it. Nothing is stored yet,
     *                 so abandoning here leaves no user behind.
     */
    googleProbe: async (idToken: string): Promise<GoogleProbeResult> => {
        const { data } = await api.post('/auth/google/probe', { id_token: idToken });
        return data;
    },

    /**
     * Completes Google sign-in. `roleIntent` is only needed the first time an
     * account signs in; for an existing account the stored role wins and the
     * field is ignored.
     */
    googleNative: async (
        idToken: string,
        roleIntent?: 'student' | 'teacher',
        staffCode?: string,
    ): Promise<LoginResponse> => {
        const { data } = await api.post('/auth/google/native', {
            id_token: idToken,
            ...(roleIntent ? { role_intent: roleIntent } : {}),
            ...(staffCode?.trim() ? { staff_code: staffCode.trim() } : {}),
        });
        return data;
    },

    /**
     * Finishes a browser sign-in that stopped at the role dialog.
     *
     * The first round trip already verified the account and the callback handed
     * the resulting session back as a resume token, so the role is applied
     * without sending the user through Google a second time. Rejects with a 401
     * once the token has expired, which is the cue to restart the round trip.
     */
    googleResume: async (
        accessToken: string,
        refreshToken: string | undefined,
        roleIntent: 'student' | 'teacher',
        staffCode?: string,
    ): Promise<LoginResponse> => {
        const { data } = await api.post('/auth/google/resume', {
            access_token: accessToken,
            ...(refreshToken ? { refresh_token: refreshToken } : {}),
            role_intent: roleIntent,
            ...(staffCode?.trim() ? { staff_code: staffCode.trim() } : {}),
        });
        return data;
    },

    /**
     * `accessToken` lets a caller fetch the profile with a session that has not
     * been written to the store yet (Google probe), instead of getting a 401.
     */
    getMe: async (accessToken?: string): Promise<{ user: User }> => {
        const { data } = await api.get<{ user?: User }>('/auth/me', {
            ...(accessToken ? { headers: { Authorization: `Bearer ${accessToken}` } } : {}),
        });
        if (!data.user) throw new Error('The server did not return a user profile.');
        return { user: data.user };
    },

    getStatus: async (): Promise<{ status: 'pending' | 'rejected' | 'active' }> => {
        const { data } = await api.get('/auth/me/status');
        return data;
    },

    logout: async (): Promise<void> => {
        await api.post('/auth/logout');
    },

    joinDepartment: async (code: string): Promise<any> => {
        const { data } = await api.post('/auth/join-department', { access_code: code });
        return data;
    },

    getDepartments: async (): Promise<{ id: string; name: string }[]> => {
        const { data } = await api.get('/student/departments');
        return Array.isArray(data) ? data : [];
    },

    setDepartment: async (departmentId: string): Promise<{ department_id: string; department_name: string }> => {
        const { data } = await api.patch('/student/department', { departmentId });
        return data;
    },

    updateProfile: async (updates: Record<string, any>): Promise<{ user: User }> => {
        const { data } = await api.patch('/auth/me', updates);
        return data;
    },

    resolveClassCode: async (code: string): Promise<{ institution_id: string; subject_id: string }> => {
        // This hits the backend's public-institution.controller.ts
        const { data } = await api.get(`/public/institutions/classes/login-code/${code}`);
        return data;
    },

    register: async (payload: {
        fullName: string;
        email: string;
        password: string;
        role: 'institution' | 'admin' | 'teacher' | 'student';
        institutionName?: string;
        departmentId?: string;
        institutionId?: string;
        accessCode?: string;
        semester?: number;
        year?: number;
        birthday?: string;
        phoneNumber?: string;
        sex?: string;
        registerNumber?: string;
        rollNumber?: string;
        yearSection?: string;
        address?: string;
        bio?: string;
    }): Promise<LoginResponse> => {
        const { data } = await api.post<PasswordAuthResponse>('/auth/register', payload);
        return readPasswordSession(data);
    },
};
