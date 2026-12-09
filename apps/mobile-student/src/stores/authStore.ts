import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useUIStore } from './uiStore';
import { useOnboardingStore } from './onboardingStore';
import { readWebAuthCallback } from '../services/webAuthCallback';
import { User } from '../types';

interface AuthState {
    user: User | null;
    token: string | null;
    refreshToken: string | null;
    isLoading: boolean;
    isAuthenticated: boolean;
    keepSignedIn: boolean;
    setKeepSignedIn: (value: boolean) => void;
    setAuth: (user: User, token: string, refreshToken?: string, keepSignedIn?: boolean) => void;
    setUser: (user: User) => void;
    setLoading: (loading: boolean) => void;
    logout: () => void;
}

export const useAuthStore = create<AuthState>()(
    persist(
        (set) => ({
            user: null,
            token: null,
            refreshToken: null,
            isLoading: true,
            isAuthenticated: false,
            keepSignedIn: true,
            setKeepSignedIn: (value) => set({ keepSignedIn: value }),
            setAuth: (user, token, refreshToken?: string | null, keepSignedIn?: boolean) =>
                set((state) => ({
                    user,
                    token,
                    refreshToken: refreshToken ?? null,
                    isAuthenticated: true,
                    isLoading: false,
                    keepSignedIn: keepSignedIn ?? state.keepSignedIn,
                })),
            setUser: (user) => set({ user }),
            setLoading: (isLoading) => set({ isLoading }),
            logout: () => {
                // Snapshot device_id BEFORE clearing auth state so the API call
                // still has a valid auth token in the Axios interceptor.
                AsyncStorage.getItem('device_id').then(deviceId => {
                    import('../services/dataService').then(({ deviceService }) => {
                        if (deviceId) {
                            deviceService.unregisterToken(undefined, deviceId).catch(() => {});
                        }
                    });
                });

                set({ user: null, token: null, refreshToken: null, isAuthenticated: false, isLoading: false });
                // Clear native Google + Supabase sessions too, so the next
                // sign-in shows the account picker instead of reusing the old session.
                import('../services/googleNativeAuth').then(({ signOutGoogleNative }) => {
                    signOutGoogleNative().catch(() => {});
                }).catch(() => {});
                try {
                    useOnboardingStore.getState().finish();
                } catch (e) {
                    console.warn('Failed to reset onboarding state:', e);
                }
                try {
                    useUIStore.getState().showAlert('Successfully logged out!', 'info');
                } catch (e) {
                    console.warn('Failed to show logout alert:', e);
                }
            },
        }),
        {
            name: 'Selaura-auth',
            storage: createJSONStorage(() => AsyncStorage),
            partialize: (state) => {
                const base = { keepSignedIn: state.keepSignedIn };
                if (!state.keepSignedIn) return base as any;
                return {
                    ...base,
                    user: state.user,
                    token: state.token,
                    refreshToken: state.refreshToken,
                    isAuthenticated: state.isAuthenticated,
                };
            },
            onRehydrateStorage: () => () => {
                // The web OAuth round trip ends in a full page reload carrying
                // the result in the query string. It has to be applied here,
                // not from the login screen: if a session from a previous
                // account survived in storage, the login screen never mounts
                // and the result is silently dropped — leaving the tab
                // navigator showing the old account while the fresh token
                // rots in the address bar. Whoever is mid-redirect has, by
                // definition, just changed accounts, so this wins over
                // whatever was rehydrated.
                const callback = readWebAuthCallback();

                if (callback?.kind === 'success') {
                    useAuthStore
                        .getState()
                        .setAuth(callback.user, callback.token, callback.refreshToken);
                    // A first sign-in that came back as a fresh page load left
                    // no in-memory "new account" flag behind, so the login
                    // screen's wizard trigger never runs. The backend marks the
                    // redirect instead; open the wizard here to match the
                    // in-process paths.
                    if (callback.isNew) {
                        useOnboardingStore.getState().start();
                    }
                    return;
                }

                if (callback?.kind === 'googleError') {
                    // Not signed in yet — the account does not exist until a
                    // role is chosen. Drop any stale session so the role
                    // prompt can actually mount; the code itself is handed to
                    // the login screen via takePendingGoogleError().
                    useAuthStore.setState({
                        user: null,
                        token: null,
                        refreshToken: null,
                        isAuthenticated: false,
                        isLoading: false,
                    });
                    return;
                }

                useAuthStore.setState({ isLoading: false });
            },
        }
    )
);
