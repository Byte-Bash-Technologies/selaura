const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
let parsedUrl: URL | undefined;
try {
  if (apiUrl) parsedUrl = new URL(apiUrl);
} catch {
  // The app shows the configuration error before sign-in.
}

export const API_BASE_URL = parsedUrl && ['https:', 'http:'].includes(parsedUrl.protocol)
  && !parsedUrl.username && !parsedUrl.password && !parsedUrl.search && !parsedUrl.hash
  ? parsedUrl.href.replace(/\/+$/, '')
  : '';
