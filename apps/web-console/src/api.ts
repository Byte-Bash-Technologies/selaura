import axios from 'axios';
import { authStore } from './store';

/**
 * Selaura API adapter.
 *
 * This UI was written against the legacy Edumind backend, which served
 * snake_case JSON at its root (`VITE_API_URL=http://host:3000`, calls like
 * `POST /auth/login` expecting `{ user, session: { access_token } }`).
 *
 * The unified Selaura API (`apps/api`) differs in three ways, all handled
 * here in one place so the copied pages stay untouched:
 *
 *  1. Base path — every route lives under `/api/v1`, so the default base
 *     URL (and devtunnel rewrite) appends it. Set `VITE_API_URL` to e.g.
 *     `http://localhost:3000/api/v1` in production.
 *  2. Casing — the backend's TransformInterceptor camelizes every response
 *     key (`institution_id` -> `institutionId`). Responses are snake_cased
 *     back here; requests get both casings (`institution_id` +
 *     `institutionId`) so DTOs written in either style accept them
 *     (unknown keys are stripped by the backend whitelist pipe).
 *  3. Auth payloads — login/register/refresh return flat camelCase tokens
 *     (`accessToken`/`refreshToken`, no nested `session`), and
 *     `GET /auth/me` returns a bootstrap object (`{ account,
 *     activeMembership, ... }`) instead of the legacy flat `user`.
 *     The legacy shapes are synthesized below.
 */

let defaultApiUrl = (import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api/v1').replace(/\/$/, '');
if (typeof window !== 'undefined' && window.location.hostname.includes('devtunnels.ms')) {
    defaultApiUrl = `https://${window.location.hostname.replace('-5173', '-3000')}`;
    if (!defaultApiUrl.endsWith('/api/v1')) {
        defaultApiUrl = `${defaultApiUrl}/api/v1`;
    }
}
export const API_BASE_URL = defaultApiUrl;

// ─── casing helpers ────────────────────────────────────────────────────────

function camelToSnake(key: string): string {
    return key
        .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
        .replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2')
        .toLowerCase();
}

function snakeToCamel(key: string): string {
    return key.replace(/_([a-z0-9])/g, (_, char: string) => char.toUpperCase());
}

function isPlainObject(value: unknown): value is Record<string, any> {
    if (typeof value !== 'object' || value === null) return false;
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
}

/** Responses: camelCase (Selaura) -> snake_case (legacy UI contract). */
function snakeize(value: unknown, depth = 0): unknown {
    if (value === null || value === undefined || depth > 12) return value;
    if (Array.isArray(value)) return value.map((item) => snakeize(item, depth + 1));
    if (!isPlainObject(value)) return value;

    const result: Record<string, any> = {};
    for (const [key, item] of Object.entries(value)) {
        result[camelToSnake(key)] = snakeize(item, depth + 1);
    }
    return result;
}

/** Requests: keep the original key and add its casing twin. */
function twinKeys(value: unknown, depth = 0): unknown {
    if (value === null || value === undefined || depth > 12) return value;
    if (Array.isArray(value)) return value.map((item) => twinKeys(item, depth + 1));
    if (!isPlainObject(value)) return value;

    const result: Record<string, any> = {};
    for (const [key, item] of Object.entries(value)) {
        const twinned = twinKeys(item, depth + 1);
        result[key] = twinned;
        const camel = snakeToCamel(key);
        if (camel !== key && !(camel in result)) result[camel] = twinned;
        const snake = camelToSnake(key);
        if (snake !== key && !(snake in result)) result[snake] = twinned;
    }
    return result;
}

// ─── legacy auth payload synthesis ─────────────────────────────────────────

function legacyUserFromBootstrap(data: Record<string, any>): Record<string, any> {
    const account = isPlainObject(data.account) ? data.account : {};
    const memberships = Array.isArray(data.memberships) ? data.memberships : [];
    const membership =
        (isPlainObject(data.active_membership) && data.active_membership) ||
        memberships.find((m: any) => isPlainObject(m) && m.id === account.membership_id) ||
        memberships[0] ||
        {};
    const stored = authStore.getState().user as Record<string, any> | null;
    const token = authStore.getState().token;

    return {
        // Fill anything the bootstrap lacks from the persisted legacy user.
        ...(stored ?? {}),
        id: account.id ?? stored?.id,
        email: account.email ?? stored?.email,
        full_name: account.full_name ?? stored?.full_name,
        phone_number: account.phone_number ?? stored?.phone_number,
        avatar_no: account.avatar_no ?? stored?.avatar_no,
        role: membership.legacy_role ?? stored?.role ?? null,
        institution_id: membership.institution_id ?? stored?.institution_id ?? null,
        institution_name: membership.institution_name ?? stored?.institution_name ?? null,
        department_id: membership.department_id ?? stored?.department_id ?? null,
        department_name: membership.department_name ?? stored?.department_name ?? null,
        // Legacy `status` is the membership/approval status, not the
        // account status.
        status: membership.status ?? stored?.status ?? account.status,
        membership_status: membership.status ?? null,
        // App.tsx reads `user.accessToken` (camelCase) — keep both keys.
        access_token: token ?? undefined,
        accessToken: token ?? undefined,
    };
}

function adaptAuthPayloads(data: Record<string, any>, url: string): Record<string, any> {
    // Legacy clients read `data.session.access_token`; the Selaura API
    // returns flat tokens (refresh also nests them, already snakeized).
    if (typeof data.access_token === 'string' && !data.session) {
        data.session = {
            access_token: data.access_token,
            refresh_token: data.refresh_token,
            expires_in: data.expires_in,
            token_type: data.token_type,
        };
    }

    if (isPlainObject(data.user) && typeof data.user.membership_status === 'string') {
        data.user.status = data.user.membership_status;
    }

    if (url.includes('/auth/me/status')) {
        data.status =
            data.membership_status ??
            (data.pending ? 'pending' : data.rejected ? 'rejected' : 'active');
    } else if (url.includes('/auth/me') && data.account && !data.user) {
        // GET /auth/me bootstrap + PATCH /auth/me { account }.
        data.user = legacyUserFromBootstrap(data);
    }

    return data;
}

// ─── axios instance ────────────────────────────────────────────────────────

const api = axios.create({
    baseURL: API_BASE_URL,
    withCredentials: true,
});

api.interceptors.request.use(async (config) => {
    const token = authStore.getState().token;
    if (token) {
        config.headers.set('Authorization', `Bearer ${token}`);
    }

    const body = config.data;
    const isFormBody =
        typeof FormData !== 'undefined' && body instanceof FormData;
    if (!isFormBody && isPlainObject(body)) {
        config.data = twinKeys(body);
    }
    if (isPlainObject(config.params)) {
        config.params = twinKeys(config.params);
    }
    return config;
});

let isRefreshing = false;
let failedQueue: any[] = [];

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
    (response) => {
        const url = response.config?.url ?? '';
        const isBinary =
            response.config?.responseType === 'blob' ||
            response.config?.responseType === 'arraybuffer';
        if (!isBinary && (isPlainObject(response.data) || Array.isArray(response.data))) {
            response.data = snakeize(response.data);
            if (isPlainObject(response.data)) {
                response.data = adaptAuthPayloads(response.data, url);
            }
        }
        return response;
    },
    async (error) => {
        const originalRequest = error.config;
        
        // Sign-in endpoints answer 401 for bad credentials — that is a form
        // error, not an expired session. Never enter the refresh/logout
        // flow for them (mirrors the mobile clients' api.ts).
        const isAuthRequest =
            originalRequest.url?.includes('/auth/login') ||
            originalRequest.url?.includes('/auth/register') ||
            originalRequest.url?.includes('/auth/refresh') ||
            originalRequest.url?.includes('/auth/google/');

        if (error.response && error.response.status === 401 && !originalRequest._retry && !isAuthRequest) {
            if (isRefreshing) {
                return new Promise(function(resolve, reject) {
                    failedQueue.push({ resolve, reject });
                }).then(token => {
                    originalRequest.headers['Authorization'] = 'Bearer ' + token;
                    return api(originalRequest);
                }).catch(err => {
                    return Promise.reject(err);
                });
            }

            originalRequest._retry = true;
            isRefreshing = true;

            const refreshToken = authStore.getState().refreshToken;
            
            if (!refreshToken) {
                isRefreshing = false;
                authStore.getState().logout();
                return Promise.reject(error);
            }

            return new Promise(function (resolve, reject) {
                axios.post(`${API_BASE_URL}/auth/refresh`, { refresh_token: refreshToken }, { withCredentials: true })
                    .then(({ data }) => {
                        // Raw axios bypasses the interceptors above, so the
                        // payload is still in the Selaura camelCase shape.
                        const session = data?.session ?? {};
                        const newAccessToken =
                            session.access_token ?? session.accessToken ?? data.accessToken;
                        const newRefreshToken =
                            session.refresh_token ?? session.refreshToken ?? data.refreshToken;
                        const user = authStore.getState().user;
                        
                        if (user) {
                           authStore.getState().setAuth(user, newAccessToken, newRefreshToken);
                        }
                        
                        originalRequest.headers['Authorization'] = 'Bearer ' + newAccessToken;
                        processQueue(null, newAccessToken);
                        resolve(api(originalRequest));
                    })
                    .catch((err) => {
                        processQueue(err, null);
                        authStore.getState().logout();
                        reject(err);
                    })
                    .finally(() => {
                        isRefreshing = false;
                    });
            });
        }
        
        // Pending-approval gate: a staff/HOD account not yet approved by the
        // institution gets 403 { code: 'AWAITING_APPROVAL' }. The blocking
        // ApprovalGate modal (polls /auth/me/status) handles that state, so we
        // must NOT navigate away here. Only a rejected account goes to the
        // status page.
        if (
            error.response &&
            error.response.status === 403 &&
            error.response.data?.code === 'ACCOUNT_REJECTED' &&
            typeof window !== 'undefined' &&
            window.location.pathname !== '/pending-approval'
        ) {
            window.location.href = '/pending-approval';
        }

        return Promise.reject(error);
    }
);

export default api;
