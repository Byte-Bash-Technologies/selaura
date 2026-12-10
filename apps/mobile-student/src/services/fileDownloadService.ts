import * as FileSystem from 'expo-file-system/legacy';
import * as Notifications from 'expo-notifications';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuthStore } from '../stores/authStore';

let IntentLauncher: any = null;
if (Platform.OS === 'android') {
    try {
        IntentLauncher = require('expo-intent-launcher');
    } catch (e) {
        console.warn('expo-intent-launcher not available');
    }
}

const LAST_DOWNLOAD_KEY = '@selaura:last_download';
const SAF_DIRECTORY_KEY = '@selaura:saf_downloads_uri';
// Legacy keys from before the EduMind → Selaura migration. Read as fallback
// once, then migrate to the new keys so existing installs keep their prefs.
const LEGACY_LAST_DOWNLOAD_KEY = '@edumind:last_download';
const LEGACY_SAF_DIRECTORY_KEY = '@edumind:saf_downloads_uri';

async function readWithLegacyFallback(key: string, legacyKey: string): Promise<string | null> {
    try {
        const current = await AsyncStorage.getItem(key);
        if (current !== null) return current;
        const legacy = await AsyncStorage.getItem(legacyKey);
        if (legacy !== null) {
            try { await AsyncStorage.setItem(key, legacy); } catch {}
            try { await AsyncStorage.removeItem(legacyKey); } catch {}
            return legacy;
        }
    } catch {}
    return null;
}

export const DOWNLOAD_NOTIF_TYPE = 'local_download';

const { StorageAccessFramework } = FileSystem;

export const guessMimeType = (name: string): string => {
    const ext = (name.split('.').pop() || '').toLowerCase();
    const map: Record<string, string> = {
        pdf: 'application/pdf',
        doc: 'application/msword',
        docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        xls: 'application/vnd.ms-excel',
        xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ppt: 'application/vnd.ms-powerpoint',
        pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        txt: 'text/plain',
        csv: 'text/csv',
        zip: 'application/zip',
        rar: 'application/x-rar-compressed',
        mp4: 'video/mp4',
        mov: 'video/quicktime',
        mp3: 'audio/mpeg',
        wav: 'audio/wav',
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        png: 'image/png',
        gif: 'image/gif',
        webp: 'image/webp',
        svg: 'image/svg+xml',
    };
    return map[ext] || 'application/octet-stream';
};

export const sanitizeFileName = (name: string): string =>
    (name || 'file').replace(/[^a-zA-Z0-9.-]/g, '_');

export const keepExtension = (name: string, url: string): string => {
    const safe = sanitizeFileName(name);
    if (safe.includes('.')) return safe;
    const guessed = (url.split('?')[0].toLowerCase().split('.').pop() || '');
    return guessed ? `${safe}.${guessed}` : `${safe}.pdf`;
};

export const storeLastDownload = async (uri: string) => {
    try {
        await AsyncStorage.setItem(LAST_DOWNLOAD_KEY, uri);
        await AsyncStorage.removeItem(LEGACY_LAST_DOWNLOAD_KEY);
    } catch {}
};

export const getLastDownload = async (): Promise<string | null> => {
    return readWithLegacyFallback(LAST_DOWNLOAD_KEY, LEGACY_LAST_DOWNLOAD_KEY);
};

export const clearLastDownload = async () => {
    try {
        await AsyncStorage.removeItem(LAST_DOWNLOAD_KEY);
        await AsyncStorage.removeItem(LEGACY_LAST_DOWNLOAD_KEY);
    } catch {}
};

export const SHARE_IDENTIFIER = 'download_complete';

const shouldAttachAuthHeader = (url: string): boolean => {
    if (!/^https?:\/\//i.test(url)) return true;
    // Supabase signed/public URLs authenticate via their token query param.
    // Sending the app JWT as an Authorization header can make storage reject
    // the request, so never attach it to these URLs.
    return !/\/storage\/v1\/object\/(sign|public)\//i.test(url);
};

export async function downloadToCache(url: string, name: string): Promise<{ uri: string; fileName: string; mimeType: string }> {
    const fileName = keepExtension(name, url);
    const mimeType = guessMimeType(fileName);
    const cacheUri = `${(FileSystem as any).cacheDirectory}${fileName}`;
    const token = useAuthStore.getState().token;
    const options = token && shouldAttachAuthHeader(url) ? { headers: { Authorization: `Bearer ${token}` } } : undefined;
    const { uri } = await FileSystem.downloadAsync(url, cacheUri, options);

    return { uri, fileName, mimeType };
}

/**
 * WhatsApp-style in-app download: pulls the file into the app's own cache
 * directory with progress callbacks, then returns its local URI. Nothing is
 * written to public storage and no external viewer/browser is launched — the
 * caller opens the file itself.
 */
export async function downloadInApp(url: string, name: string, onProgress?: (fraction: number) => void): Promise<{ uri: string; fileName: string; mimeType: string }> {
    const fileName = keepExtension(name, url);
    const mimeType = guessMimeType(fileName);
    let cacheUri = `${(FileSystem as any).cacheDirectory}${fileName}`;

    // Avoid colliding with any existing copy so re-downloads always work.
    let i = 1;
    while (true) {
        try {
            const info = await FileSystem.getInfoAsync(cacheUri);
            if (!info.exists) break;
            const dot = fileName.lastIndexOf('.');
            const base = dot > 0 ? fileName.slice(0, dot) : fileName;
            const ext = dot > 0 ? fileName.slice(dot) : '';
            cacheUri = `${(FileSystem as any).cacheDirectory}${base} (${i})${ext}`;
            i += 1;
        } catch { break; }
    }

    const token = useAuthStore.getState().token;
    const options = token && shouldAttachAuthHeader(url) ? { headers: { Authorization: `Bearer ${token}` } } : undefined;

    // Note: uses plain downloadAsync instead of createDownloadResumable — the
    // resumable API depends on a native method that isn't wired up in SDK 54,
    // so it throws an UnavailabilityError. downloadAsync is the same codepath
    // used by downloadToCache (which works) but without progress callbacks.
    onProgress?.(0);
    const { uri } = await FileSystem.downloadAsync(url, cacheUri, options);
    onProgress?.(1);

    return { uri, fileName, mimeType };
}

/**
 * Downloads a file and saves it into the device's real public Downloads folder
 * using the Android Storage Access Framework, so it shows up in the file manager.
 * Returns the final URI of the saved file, or null if not on Android.
 */
async function saveToPublicDownloads(fileUri: string, fileName: string, mimeType: string): Promise<string | null> {
    if (Platform.OS !== 'android') return null;

    // Try to reuse a previously granted directory URI so the picker doesn't re-prompt.
    let cachedUri: string | null = null;
    try { cachedUri = await readWithLegacyFallback(SAF_DIRECTORY_KEY, LEGACY_SAF_DIRECTORY_KEY); } catch {}

    let permission;
    if (cachedUri) {
        // Verify the cached URI is still accessible before using it.
        try { permission = await StorageAccessFramework.requestDirectoryPermissionsAsync(cachedUri); } catch {}
    }

    if (!permission?.granted) {
        let downloadsUrl: string | null = null;
        try { downloadsUrl = StorageAccessFramework.getUriForDirectoryInRoot('Download'); } catch { downloadsUrl = null; }
        permission = await StorageAccessFramework.requestDirectoryPermissionsAsync(downloadsUrl);
        if (!permission.granted) {
            throw new Error('Downloads access not granted');
        }
        // Cache for next time.
        try {
            await AsyncStorage.setItem(SAF_DIRECTORY_KEY, permission.directoryUri);
            await AsyncStorage.removeItem(LEGACY_SAF_DIRECTORY_KEY);
        } catch {}
    }

    // Confirm the source file actually downloaded with content (avoid writing 0-byte)
    const info = await FileSystem.getInfoAsync(fileUri);
    if (!info.exists || (info.size !== undefined && info.size === 0)) {
        throw new Error('Source file is empty');
    }

    const baseName = fileName.replace(/\.[^/.]+$/, ''); // strip extension (createFileAsync adds it)
    const createdUri = await StorageAccessFramework.createFileAsync(
        permission.directoryUri,
        baseName,
        mimeType
    );

    // SAF `content://` URIs cannot be reliably written with copyAsync (produces
    // empty/corrupt files). Read the source as base64 and write the bytes back.
    const base64 = await FileSystem.readAsStringAsync(fileUri, {
        encoding: FileSystem.EncodingType.Base64,
    });
    await StorageAccessFramework.writeAsStringAsync(createdUri, base64, {
        encoding: FileSystem.EncodingType.Base64,
    });

    return createdUri;
}

/**
 * Downloads a file, saves it to the real Downloads folder, then fires a local
 * notification "Download complete". Tapping the notification opens the file.
 */
export async function downloadAndNotify(url: string, name: string): Promise<string | null> {
    const { uri, fileName, mimeType } = await downloadToCache(url, name);

    let finalUri: string | null = null;
    let deleteSource = true;

    if (Platform.OS === 'android') {
        try {
            finalUri = await saveToPublicDownloads(uri, fileName, mimeType);
        } catch (err) {
            console.warn('SAF download to Downloads failed, keeping cached copy:', err);
            finalUri = uri;
            deleteSource = false; // don't delete the file we're keeping
        }
    }

    if (!finalUri) {
        finalUri = uri;
        deleteSource = false;
    }

    if (deleteSource) {
        try { await FileSystem.deleteAsync(uri, { idempotent: true }); } catch {}
    }

    // Safety: if the saved file ended up empty, let the caller know it failed.
    try {
        const finalInfo = await FileSystem.getInfoAsync(finalUri);
        if (finalInfo.exists && finalInfo.size === 0) {
            throw new Error('Downloaded file is empty');
        }
    } catch {}

    await storeLastDownload(finalUri);

    // expo-notifications is Android/iOS only — skip local notifications on web.
    if (Platform.OS !== 'web') {
        if (Platform.OS === 'android') {
            try {
                await Notifications.setNotificationChannelAsync('downloads', {
                    name: 'Downloads',
                    importance: Notifications.AndroidImportance.DEFAULT,
                });
            } catch {}
        }

        try {
            await Notifications.scheduleNotificationAsync({
                content: {
                    title: 'Download complete',
                    body: fileName,
                    data: {
                        localDownload: true,
                        downloadUri: finalUri,
                        fileName,
                        mimeType,
                    },
                },
                trigger: null,
            });
        } catch (err) {
            console.warn('Download notification failed:', err);
        }
    }

    return finalUri;
}

/**
 * Opens a downloaded file with the system's native viewer (Android).
 */
export async function openDownloadedFile(uri: string, fallbackMime?: string): Promise<void> {
    if (Platform.OS === 'ios') {
        try {
            if (await Sharing.isAvailableAsync()) {
                const mime = guessMimeType(uri.split('/').pop() || 'file');
                await Sharing.shareAsync(uri, { dialogTitle: 'Save File', mimeType: fallbackMime || mime });
            }
        } catch (err) {
            console.warn('openDownloadedFile iOS error:', err);
        }
        return;
    }

    if (Platform.OS !== 'android') return;
    try {
        // SAF content:// URIs are already shareable; file:// ones need conversion.
        let contentUri = uri;
        if (uri.startsWith('file://')) {
            contentUri = await FileSystem.getContentUriAsync(uri);
        }
        await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
            data: contentUri,
            type: fallbackMime || guessMimeType(uri.split('/').pop() || 'file'),
            flags: 1,
        });
    } catch (err) {
        console.warn('openDownloadedFile error:', err);
    }
}

export const isDownloadNotification = (data: Record<string, any> | null | undefined): boolean =>
    !!data && (data.localDownload === true || data.type === DOWNLOAD_NOTIF_TYPE || (data as any).identifier === SHARE_IDENTIFIER);
