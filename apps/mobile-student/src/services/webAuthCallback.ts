import { Platform } from 'react-native';

export type WebAuthCallback =
    | {
          kind: 'success';
          token: string;
          refreshToken?: string;
          user: any;
          /**
           * True when this redirect created the account. `isNew=1` is set by
           * the backend on a first sign-in so the post-signup wizard can open
           * even though the flow returns as a fresh page load.
           */
          isNew?: boolean;
      }
    | {
          kind: 'googleError';
          code: string;
          /**
           * Session minted before the role was found to be missing. Lets the
           * role dialog finish the sign-in without a second trip to Google.
           */
          resumeToken?: string;
          resumeRefresh?: string;
      }
    | null;

export interface PendingGoogleError {
    code: string;
    resumeToken?: string;
    resumeRefresh?: string;
}

// The URL is cleared by whoever reads it first, but the login screen is not
// always mounted when the redirect lands — a stale persisted session routes
// straight to the tab navigator. The bootstrap reader therefore hands the
// result off here for the login screen to pick up when it does mount.
let pendingGoogleError: PendingGoogleError | null = null;

/**
 * Take and clear the deferred redirect result from the most recent round trip.
 *
 * Called by the login screen once, on mount. Returns null on every subsequent
 * call so the same failure cannot be replayed.
 */
export const takePendingGoogleError = (): PendingGoogleError | null => {
    const pending = pendingGoogleError;
    pendingGoogleError = null;
    return pending;
};

const isWeb = Platform.OS === 'web';

/**
 * Where the backend should send the browser back to.
 *
 * A browser tab can never receive the `selaura-student://auth/callback` custom scheme the
 * native build relies on, so on web we hand the backend an ordinary HTTP URL on
 * this origin instead. The whole page reloads there, and `readWebAuthCallback`
 * picks the session out of the query string on boot.
 */
export const getWebAuthReturnUrl = (): string => {
    if (!isWeb || typeof window === 'undefined') return 'selaura-student://auth/callback';
    const { origin, pathname } = window.location;
    return `${origin}${pathname || '/'}`;
};

/**
 * Reads and clears a post-OAuth redirect left by the backend.
 *
 * The params carry a live session, so they are stripped from the address bar
 * immediately — otherwise they linger in history and in any screenshot or
 * shared link. Because a stray session can keep the login screen from ever
 * mounting, this must be called at bootstrap rather than from a screen.
 */
export const readWebAuthCallback = (): WebAuthCallback => {
    if (!isWeb || typeof window === 'undefined') return null;

    const { search, hash, pathname } = window.location;

    const readParams = (raw: string): URLSearchParams => {
        if (!raw) return new URLSearchParams();
        return new URLSearchParams(raw.replace(/^[?#]/, ''));
    };

    // Backend sends query params; fragments are accepted too in case the
    // redirect format ever changes.
    const query = readParams(search);
    const fragment = readParams(hash);

    const pick = (key: string): string | null => query.get(key) || fragment.get(key);

    const googleError = pick('google_error');
    const token = pick('token') || pick('access_token');
    const refreshToken = pick('refreshToken') || pick('refresh_token');
    const userJson = pick('user');

    const consumed = Boolean(googleError) || Boolean(token && userJson);
    if (!consumed) return null;

    // Clear before returning so a re-render can never consume it twice.
    try {
        window.history.replaceState({}, '', `${pathname || '/'}`);
    } catch {
        window.location.hash = '';
    }

    if (googleError) {
        const resumeToken = pick('resume_token') ?? undefined;
        const resumeRefresh = pick('resume_refresh') ?? undefined;
        pendingGoogleError = { code: googleError, resumeToken, resumeRefresh };
        return { kind: 'googleError', code: googleError, resumeToken, resumeRefresh };
    }

    let user: any;
    try {
        user = JSON.parse(decodeURIComponent(userJson as string));
    } catch {
        user = JSON.parse(userJson as string);
    }

    if (!user?.role) return null;

    return {
        kind: 'success',
        token: token as string,
        refreshToken: refreshToken ?? undefined,
        user,
        isNew: pick('isNew') === '1',
    };
};

/**
 * Full-page navigation to the OAuth URL. A popup is not an option on web: the
 * page that opens it is cross-origin, so COOP severs the opener handle and the
 * `window.closed` polling that detects completion can never work.
 */
export const startWebAuthNavigation = (url: string): boolean => {
    if (!isWeb || typeof window === 'undefined') return false;
    window.location.assign(url);
    return true;
};