import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';

export type WebViewMessageEvent = {
  nativeEvent: { data: string };
};

export type WebViewNavigation = {
  url: string;
  title: string;
  loading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
};

export type WebViewSource = {
  uri?: string;
  html?: string;
  baseUrl?: string;
};

/**
 * Web implementation of the subset of `react-native-webview` used by the app.
 *
 * Browser content is hosted in an iframe. The `ReactNativeWebView` bridge is
 * injected into HTML sources so existing `window.ReactNativeWebView.postMessage`
 * calls keep working, and iframe messages are forwarded to `onMessage` using
 * the same `{ nativeEvent: { data } }` shape as the native module.
 */
export type WebViewProps = {
  source?: WebViewSource;
  style?: StyleProp<ViewStyle>;
  onMessage?: (event: WebViewMessageEvent) => void;
  onLoadStart?: () => void;
  onLoad?: () => void;
  onLoadEnd?: () => void;
  onError?: () => void;
  startInLoadingState?: boolean;
  renderLoading?: () => React.ReactNode;
  injectedJavaScript?: string;
};

export type WebViewHandle = {
  goBack: () => void;
  goForward: () => void;
  reload: () => void;
  stopLoading: () => void;
  injectJavaScript: (script: string) => void;
  requestFocus: () => void;
  postMessage: (message: string) => void;
};

const ALLOWED_PROTOCOL = /^(https?:|about:blank|data:|blob:)/i;

/** Keep iframe navigation from being tricked into executing javascript: URLs. */
function safeUri(uri: string): string {
  const trimmed = uri.trim();
  return ALLOWED_PROTOCOL.test(trimmed) ? trimmed : 'about:blank';
}

const BRIDGE_SCRIPT = `<script>
(function () {
  if (window.ReactNativeWebView) return;
  window.ReactNativeWebView = {
    postMessage: function (data) {
      window.parent.postMessage(typeof data === 'string' ? data : JSON.stringify(data), '*');
    }
  };
})();
</script>`;

function injectIntoHead(html: string, snippet: string): string {
  const head = /<head(?:\s[^>]*)?>/i;
  if (head.test(html)) return html.replace(head, (match) => `${match}${snippet}`);

  const htmlTag = /<html(?:\s[^>]*)?>/i;
  if (htmlTag.test(html)) {
    return html.replace(htmlTag, (match) => `${match}<head>${snippet}</head>`);
  }

  return `${snippet}${html}`;
}

function prepareHtml(source: WebViewSource): string {
  const html = source.html || '';
  const base = source.baseUrl && !/<base\b/i.test(html)
    ? `<base href="${source.baseUrl.replace(/"/g, '&quot;')}">`
    : '';

  return injectIntoHead(html, `${base}${BRIDGE_SCRIPT}`);
}

const WebView = forwardRef<WebViewHandle, WebViewProps>(function WebView(
  {
    source,
    style,
    onMessage,
    onLoadStart,
    onLoad,
    onLoadEnd,
    onError,
    startInLoadingState,
    renderLoading,
    injectedJavaScript,
  },
  ref,
) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;
  const onLoadStartRef = useRef(onLoadStart);
  onLoadStartRef.current = onLoadStart;
  const onLoadRef = useRef(onLoad);
  onLoadRef.current = onLoad;
  const onLoadEndRef = useRef(onLoadEnd);
  onLoadEndRef.current = onLoadEnd;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const injectedJavaScriptRef = useRef(injectedJavaScript);
  injectedJavaScriptRef.current = injectedJavaScript;

  const src = useMemo(
    () => (source?.uri ? safeUri(source.uri) : undefined),
    [source?.uri],
  );
  const srcDoc = useMemo(
    () => (source?.html ? prepareHtml(source) : undefined),
    [source?.html, source?.baseUrl],
  );
  const sourceKey = src || srcDoc || '';
  const [loadedSourceKey, setLoadedSourceKey] = useState<string | null>(null);
  const loading = Boolean(startInLoadingState) && Boolean(sourceKey) && loadedSourceKey !== sourceKey;

  useEffect(() => {
    onLoadStartRef.current?.();
  }, [sourceKey, reloadKey]);

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const data = typeof event.data === 'string' ? event.data : JSON.stringify(event.data);
      onMessageRef.current?.({ nativeEvent: { data } });
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, []);

  const runInFrame = useCallback((script: string) => {
    const frameWindow = iframeRef.current?.contentWindow as
      | (Window & { eval: (code: string) => unknown })
      | null
      | undefined;
    try {
      frameWindow?.eval(script);
    } catch {
      // Cross-origin frames cannot be scripted by the host page.
    }
  }, []);

  const handleLoad = useCallback(() => {
    setLoadedSourceKey(sourceKey);
    if (injectedJavaScriptRef.current) runInFrame(injectedJavaScriptRef.current);
    onLoadRef.current?.();
    onLoadEndRef.current?.();
  }, [sourceKey, runInFrame]);

  const handleError = useCallback(() => {
    onErrorRef.current?.();
    onLoadEndRef.current?.();
  }, []);

  useImperativeHandle(ref, () => ({
    goBack: () => {
      try {
        iframeRef.current?.contentWindow?.history.back();
      } catch {
        // Cross-origin frames cannot be scripted by the host page.
      }
    },
    goForward: () => {
      try {
        iframeRef.current?.contentWindow?.history.forward();
      } catch {
        // Cross-origin frames cannot be scripted by the host page.
      }
    },
    reload: () => setReloadKey((key) => key + 1),
    stopLoading: () => {},
    injectJavaScript: runInFrame,
    requestFocus: () => {
      iframeRef.current?.focus();
      try {
        iframeRef.current?.contentWindow?.focus();
      } catch {
        // Cross-origin frames cannot be focused by the host page.
      }
    },
    postMessage: (message: string) => {
      iframeRef.current?.contentWindow?.postMessage(message, '*');
    },
  }), [runInFrame]);

  return (
    <View style={[styles.container, style]}>
      <iframe
        key={reloadKey}
        ref={iframeRef}
        title="Embedded content"
        src={src}
        srcDoc={srcDoc}
        onLoad={handleLoad}
        onError={handleError}
        allow="fullscreen; autoplay; clipboard-write; encrypted-media"
        allowFullScreen
        style={frameStyle}
      />
      {loading && (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.overlay]}>
          {renderLoading ? renderLoading() : <ActivityIndicator size="large" />}
        </View>
      )}
    </View>
  );
});

export { WebView };
export default WebView;

const frameStyle: React.CSSProperties = {
  flex: 1,
  width: '100%',
  height: '100%',
  border: 'none',
  display: 'block',
  backgroundColor: 'transparent',
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    overflow: 'hidden',
  },
  overlay: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
