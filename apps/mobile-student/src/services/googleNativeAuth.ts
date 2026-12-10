import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import { Platform } from 'react-native';

const googleWebClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();

let configured = false;

function ensureConfigured() {
    if (configured) return;
    GoogleSignin.configure({ webClientId: googleWebClientId });
    configured = true;
}

export type NativeGoogleResult =
    | { type: 'success'; idToken: string }
    | { type: 'cancelled' }
    | { type: 'unavailable' }
    | { type: 'error'; message: string };

/**
 * Fully in-app Google sign-in: native account picker -> Google ID token.
 * The token goes to the backend (POST /auth/google/native), which verifies
 * it and mints the Supabase session. No browser, no Supabase keys in the app.
 */
export async function signInWithGoogleNative(): Promise<NativeGoogleResult> {
    if (Platform.OS === 'web' || !googleWebClientId) return { type: 'unavailable' };
    try {
        ensureConfigured();
        await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
        const resp: any = await GoogleSignin.signIn();
        if (!resp || resp.type === 'cancelled' || resp.data === null) {
            return { type: 'cancelled' };
        }
        let idToken: string | undefined | null =
            resp?.data?.idToken ?? resp?.idToken ?? resp?.data?.id_token;
        if (!idToken) {
            try {
                const tokens = await GoogleSignin.getTokens();
                idToken = (tokens as any)?.idToken;
            } catch { /* ignore */ }
        }
        if (!idToken) {
            return { type: 'error', message: 'Google did not return an ID token' };
        }
        return { type: 'success', idToken };
    } catch (e: any) {
        if (e?.code === statusCodes.SIGN_IN_CANCELLED) return { type: 'cancelled' };
        if (e?.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
            return { type: 'error', message: 'Google Play Services not available' };
        }
        if (e?.code === statusCodes.SIGN_IN_REQUIRED) {
            return { type: 'error', message: 'Google sign-in required' };
        }
        return { type: 'error', message: e?.message || 'Google sign-in failed' };
    }
}

/** Clear the native Google session so the next sign-in shows the picker. */
export async function signOutGoogleNative() {
    try {
        await GoogleSignin.signOut();
    } catch { /* ignore */ }
}

export { statusCodes as GoogleSignInStatusCodes };
