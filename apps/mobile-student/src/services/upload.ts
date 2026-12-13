import { Platform } from 'react-native';
import { API_BASE_URL } from '../config/api';
import { useAuthStore } from '../stores/authStore';
import { refreshAccessToken } from './api';

interface UploadFile {
  uri: string;
  name: string;
  type: string;
  size?: number;
}

// Worst-case uplink this deployment actually sees. Measured live: ~25 KB/s to
// the Supabase bucket, so a fixed 120s timeout kills any file over ~2-3 MB
// (the user got an "upload timed out" alert for a resource attachment).
// Every large file must be allowed to finish, not half-upload and die.
const PLANNED_UPLOAD_BYTES_PER_SEC = 15_000;
const DEFAULT_MAX_UPLOAD_TIMEOUT = 30 * 60 * 1000;

function computeUploadTimeout(fileSizeBytes?: number): number {
  if (fileSizeBytes && fileSizeBytes > 0) {
    const estimatedMs = (fileSizeBytes / PLANNED_UPLOAD_BYTES_PER_SEC) * 1000;
    const timeout = Math.max(120_000, estimatedMs * 1.6 + 10_000);
    return Math.min(timeout, DEFAULT_MAX_UPLOAD_TIMEOUT);
  }
  return 120_000;
}

// The API camelizes upload responses (file_url -> fileUrl, ...) via its
// TransformInterceptor, while existing callers read snake_case
// (result.file_url). Expose both casings so no caller silently gets
// `undefined` upload results — that previously broke assignment submits
// (files went to the backend with no url and the insert failed).
const UPLOAD_KEY_ALIASES: Array<[string, string]> = [
  ['file_url', 'fileUrl'],
  ['file_name', 'fileName'],
  ['file_type', 'fileType'],
  ['file_size', 'fileSize'],
];

function withUploadAliases(body: any): any {
  if (!body || typeof body !== 'object') return body;
  const out = { ...body };
  for (const [snake, camel] of UPLOAD_KEY_ALIASES) {
    if (out[snake] === undefined && out[camel] !== undefined) out[snake] = out[camel];
    if (out[camel] === undefined && out[snake] !== undefined) out[camel] = out[snake];
  }
  return out;
}

// Fetch the current access token, refreshing it silently if the stored token
// is missing or expired. Raw XHR uploads bypass the axios interceptor, so
// without this an expired token makes every upload fail with 401 forever.
export async function getValidToken(): Promise<string | null> {
  const token = useAuthStore.getState().token;
  if (token) {
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      if (typeof payload?.exp === 'number' && payload.exp * 1000 > Date.now()) {
        return token;
      }
    } catch {
      // Not a JWT we can decode — fall through to a refresh attempt below.
    }
  }
  const refreshed = await refreshAccessToken();
  return refreshed?.access ?? null;
}

export async function uploadFileViaXHR(
  url: string,
  file: UploadFile,
  fieldName: string = 'file',
  timeout?: number,
  onProgress?: (pct: number) => void,
): Promise<any> {
  if (Platform.OS === 'web') {
    return uploadWeb(url, file, fieldName, timeout, onProgress);
  }
  return uploadNative(url, file, fieldName, onProgress, timeout);
}

async function uploadNative(
  url: string,
  file: UploadFile,
  fieldName: string,
  onProgress?: (pct: number) => void,
  timeout?: number,
): Promise<any> {
  const token = await getValidToken();
  const t = timeout ?? computeUploadTimeout(file.size);

  return new Promise<any>((resolve, reject) => {
    const fd = new FormData();
    fd.append(fieldName, {
      uri: file.uri,
      name: file.name,
      type: file.type || 'application/octet-stream',
    } as any);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE_URL}${url}`, true);
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.timeout = t;

    if (onProgress) {
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          onProgress(Math.round((e.loaded / e.total) * 100));
        }
      };
    }

    xhr.onload = () => {
      try {
        const body = JSON.parse(xhr.responseText);
        if (xhr.status >= 400) {
          reject({ response: { data: body, status: xhr.status } });
        } else {
          resolve(withUploadAliases(body));
        }
      } catch {
        reject(new Error(xhr.statusText || 'Upload failed'));
      }
    };

    xhr.onerror = () => reject(new Error('Network request failed'));
    xhr.ontimeout = () => reject(new Error('Upload timed out'));
    xhr.send(fd);
  });
}

async function uploadWeb(
  url: string,
  file: UploadFile,
  fieldName: string,
  timeout?: number,
  onProgress?: (pct: number) => void,
): Promise<any> {
  const token = await getValidToken();
  const t = timeout ?? computeUploadTimeout(file.size);

  const blob = await new Promise<Blob>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', file.uri, true);
    xhr.responseType = 'blob';
    xhr.onload = () => resolve(xhr.response);
    xhr.onerror = () => reject(new Error('Failed to read file'));
    xhr.send();
  });

  return new Promise<any>((resolve, reject) => {
    const fd = new FormData();
    fd.append(fieldName, blob, file.name);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE_URL}${url}`, true);
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.timeout = t;

    if (onProgress) {
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          onProgress(Math.round((e.loaded / e.total) * 100));
        }
      };
    }

    xhr.onload = () => {
      try {
        const body = JSON.parse(xhr.responseText);
        if (xhr.status >= 400) {
          reject({ response: { data: body, status: xhr.status } });
        } else {
          resolve(withUploadAliases(body));
        }
      } catch {
        reject(new Error(xhr.statusText || 'Upload failed'));
      }
    };

    xhr.onerror = () => reject(new Error('Network request failed'));
    xhr.ontimeout = () => reject(new Error('Upload timed out'));
    xhr.send(fd);
  });
}
