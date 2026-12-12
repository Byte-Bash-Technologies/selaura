import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

interface User {
    id: string;
    email: string;
    role: 'super_admin' | 'institution' | 'admin' | 'teacher' | 'student';
    institution_id: string;
    full_name: string;
    department_id?: string | null;
    department_name?: string | null;
    institution_name?: string | null;
    avatar_no?: number;
    status?: 'pending' | 'active' | 'rejected' | string;
}

interface AuthState {
    user: User | null;
    token: string | null;
    refreshToken: string | null;
    setAuth: (user: User, token: string, refreshToken?: string) => void;
    logout: () => void;
}

interface ThemeState {
    theme: 'light' | 'dark';
    toggleTheme: () => void;
}

interface UIState {
    alert: { isOpen: boolean; message: string };
    showAlert: (message: string) => void;
    hideAlert: () => void;
}

export const authStore = create<AuthState>()(
    persist(
        (set, get) => ({
            user: null,
            token: null,
            refreshToken: null,
            setAuth: (user, token, refreshToken) => set((state) => ({ 
                user, 
                token, 
                refreshToken: refreshToken !== undefined ? refreshToken : state.refreshToken 
            })),
            logout: () => {
                sessionStorage.removeItem('hasSeenWelcome');
                // Capture the token before clearing: the Selaura API
                // requires a Bearer token for POST /auth/logout.
                const token = get().token;
                set({ user: null, token: null, refreshToken: null });
                const apiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1').replace(/\/$/, '');
                fetch(`${apiUrl}/auth/logout`, {
                    method: 'POST',
                    credentials: 'include',
                    headers: token ? { Authorization: `Bearer ${token}` } : {},
                }).catch(console.error);
            },
        }),
        {
            name: 'selaura-auth',
            storage: createJSONStorage(() => localStorage),
        }
    )
);

export const themeStore = create<ThemeState>()(
    persist(
        (set) => ({
            theme: 'light',
            toggleTheme: () => set((state) => ({ theme: state.theme === 'light' ? 'dark' : 'light' })),
        }),
        {
            name: 'selaura-theme',
            storage: createJSONStorage(() => localStorage),
        }
    )
);


export const uiStore = create<UIState>((set) => ({
    alert: { isOpen: false, message: "" },
    showAlert: (message: string) => set({ alert: { isOpen: true, message } }),
    hideAlert: () => set({ alert: { isOpen: false, message: "" } }),
}));

