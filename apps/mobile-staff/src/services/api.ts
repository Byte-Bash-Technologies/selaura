import axios, { AxiosInstance, InternalAxiosRequestConfig, AxiosResponse, AxiosError } from 'axios';
import { API_BASE_URL } from '../config/api';
import { useAuthStore } from '../stores/authStore';
import { syncServerTime } from '../utils/serverTime';

const api: AxiosInstance = axios.create({
    baseURL: API_BASE_URL,
    // AI generation (quizzes/assessments) makes several sequential model
    // calls and can take minutes for large counts, so keep a generous cap.
    timeout: 300000,
});

// Request interceptor: attach Bearer token
api.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
        const token = useAuthStore.getState().token;
        // Never clobber a token the caller passed on the request itself. Needed
        // during sign-in, where the backend hands back a session that is not in
        // the store yet (Google probe) and the next call must use it.
        const explicit = config.headers?.Authorization ?? config.headers?.get?.('Authorization');
        if (token && !explicit) {
            if (config.headers && typeof config.headers.set === 'function') {
                config.headers.set('Authorization', `Bearer ${token}`);
            } else {
                // Fallback for environments where AxiosHeaders is not strictly enforced
                // @ts-ignore
                config.headers = {
                    ...config.headers,
                    Authorization: `Bearer ${token}`
                };
            }
        }
        return config;
    },
    (error: AxiosError) => Promise.reject(error)
);

// Shared token refresh used by both the axios interceptor and raw XHR uploads
// (the latter have no interceptor, so an expired access token would otherwise
// keep failing with 401 forever). Refreshes once and updates the auth store.
export const refreshAccessToken = async (): Promise<{ access: string; refresh: string } | null> => {
    const { refreshToken, setAuth, user } = useAuthStore.getState();
    if (!refreshToken || !user) return null;
    try {
        const { data } = await axios.post(`${API_BASE_URL}/auth/refresh`, { refresh_token: refreshToken });
        if (data && data.session) {
            const newAccessToken = data.session.access_token;
            const newRefreshToken = data.session.refresh_token;
            setAuth(user, newAccessToken, newRefreshToken);
            return { access: newAccessToken, refresh: newRefreshToken };
        }
    } catch (refreshError) {
        console.warn('Access token refresh failed:', refreshError);
    }
    return null;
};

// Response interceptor: handle 401 and token refresh
let isRefreshing = false;
let failedQueue: Array<{ resolve: (value?: unknown) => void; reject: (reason?: any) => void }> = [];

const processQueue = (error: any, token: string | null = null) => {
    failedQueue.forEach(prom => {
        if (error) {
            prom.reject(error);
        } else {
            prom.resolve(token);
        }
    });
    failedQueue = [];
};

api.interceptors.response.use(
    (response: AxiosResponse) => {
        try {
            const dateHdr = response.headers?.['date'] || (response.headers as any)?.get?.('date');
            if (dateHdr) {
                syncServerTime(new Date(dateHdr).getTime());
            }
        } catch {}
        return response;
    },
    async (error: AxiosError) => {
        try {
            const dateHdr = error.response?.headers?.['date'] || (error.response?.headers as any)?.get?.('date');
            if (dateHdr) {
                syncServerTime(new Date(dateHdr).getTime());
            }
        } catch {}
        const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

        // Sign-in requests answer 401 for bad credentials. That is an expected
        // form error, not an expired session — handling it like one would fire
        // the global "logged out" alert and wipe any existing session.
        const requestUrl = originalRequest.url || '';
        const isAuthRequest =
            requestUrl.includes('/auth/login') ||
            requestUrl.includes('/auth/google/') ||
            requestUrl.includes('/auth/refresh');

        if (!isAuthRequest && error.response?.status === 401 && !originalRequest._retry) {
            if (isRefreshing) {
                return new Promise((resolve, reject) => {
                    failedQueue.push({ resolve, reject });
                })
                    .then(token => {
                        if (originalRequest.headers && typeof originalRequest.headers.set === 'function') {
                            originalRequest.headers.set('Authorization', `Bearer ${token}`);
                        } else {
                            // @ts-ignore
                            originalRequest.headers = { ...originalRequest.headers, Authorization: `Bearer ${token}` };
                        }
                        return api(originalRequest);
                    })
                    .catch(err => Promise.reject(err));
            }

            originalRequest._retry = true;
            isRefreshing = true;

            const { refreshToken, setAuth, user, logout } = useAuthStore.getState();

            if (refreshToken && user) {
                try {
                    const { data } = await axios.post(`${API_BASE_URL}/auth/refresh`, { refresh_token: refreshToken });
                    
                    if (data && data.session) {
                        const newAccessToken = data.session.access_token;
                        const newRefreshToken = data.session.refresh_token;
                        
                        setAuth(user, newAccessToken, newRefreshToken);
                        processQueue(null, newAccessToken);
                        
                        if (originalRequest.headers && typeof originalRequest.headers.set === 'function') {
                            originalRequest.headers.set('Authorization', `Bearer ${newAccessToken}`);
                        } else {
                            // @ts-ignore
                            originalRequest.headers = { ...originalRequest.headers, Authorization: `Bearer ${newAccessToken}` };
                        }
                        return api(originalRequest);
                    }
                } catch (refreshError) {
                    processQueue(refreshError, null);
                    logout();
                    return Promise.reject(refreshError);
                } finally {
                    isRefreshing = false;
                }
            }
            
            // If no refresh token or it failed
            isRefreshing = false;
            logout();
        }
        if (!isAuthRequest && error.response?.status === 401) {
            const { logout } = useAuthStore.getState();
            logout();
        }
        // Pending-approval gate: staff/HOD accounts awaiting approval come
        // back 403 with code AWAITING_APPROVAL. The router confines them to the
        // pending-approval screen, which polls /auth/me/status, so do NOT log
        // the user out here. Only a rejected account is signed out.
        const errorCode = (error.response?.data as any)?.code;
        if (
            error.response?.status === 403 &&
            errorCode === 'ACCOUNT_REJECTED'
        ) {
            const { logout } = useAuthStore.getState();
            logout();
        }
        return Promise.reject(error);
    }
);

export default api;
