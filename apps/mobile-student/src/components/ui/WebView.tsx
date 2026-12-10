/**
 * Native implementation.
 *
 * `react-native-webview` only supports iOS/Android/macOS/Windows. The web
 * implementation lives in `WebView.web.tsx` and renders an iframe instead.
 * Import this module everywhere so Metro can pick the right platform file.
 */
export { WebView, default } from 'react-native-webview';
export type {
  WebViewMessageEvent,
  WebViewNavigation,
  WebViewProps,
} from 'react-native-webview';
