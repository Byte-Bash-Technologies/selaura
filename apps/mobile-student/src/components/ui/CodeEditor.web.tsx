import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { useEditorStore } from '../../stores/editorStore';
import { useIsWebWide } from '../../hooks/useIsWebWide';
import { buildMonacoHtml, monacoBackground } from './codeEditorHtml';
import { CodeEditorToolbar, CodeEditorToolbarAction } from './CodeEditorToolbar';
import type { CodeEditorProps, CodeEditorRef } from './codeEditorTypes';

export type { MarkerData, DecorationData, CodeEditorRef, CodeEditorProps } from './codeEditorTypes';

// The native editor embeds JetBrains Mono as a base64 payload. On web we can
// pull the same face from the CDN and keep the app bundle small.
const monacoFontFace = `@font-face {
  font-family: 'JetBrains Mono Bold';
  src: url(https://cdn.jsdelivr.net/npm/@fontsource/jetbrains-mono@5.2.5/files/jetbrains-mono-latin-700-normal.woff2) format('woff2');
  font-weight: 700;
  font-style: normal;
  font-display: swap;
}`;

/**
 * Web implementation of the Monaco editor.
 *
 * `react-native-webview` is not available in browsers, so the same Monaco
 * document is hosted in a plain iframe and messages are exchanged with
 * `postMessage` instead of the WebView bridge. The native editor remains in
 * `CodeEditor.tsx`.
 */
const CodeEditor = forwardRef<CodeEditorRef, CodeEditorProps>(({
  value,
  onChangeText,
  language = 'java',
  isDark = false,
  style,
  editable = true,
  markers = [],
  decorations = [],
  showMinimap = false,
  fontSize = 14,
  fontFamily = "'Courier New', Consolas, monospace",
  wordWrap = 'on',
  disableCopyPaste = true,
  forceShowToolbar = false,
}, ref) => {
  const isWebWide = useIsWebWide();
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const isReady = useRef(false);
  const pendingValue = useRef<string | null>(null);
  const lastSentValue = useRef<string>(value);
  const emittedValues = useRef(new Set<string>());

  const [editorReady, setEditorReady] = useState(false);
  const [loadTimedOut, setLoadTimedOut] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [currentFontSize, setCurrentFontSize] = useState(fontSize);

  const { editorTheme } = useEditorStore();

  // Keep the latest props available to the long-lived message listener
  // without re-subscribing it on every keystroke.
  const onChangeRef = useRef(onChangeText);
  onChangeRef.current = onChangeText;
  const markersRef = useRef(markers);
  markersRef.current = markers;
  const decorationsRef = useRef(decorations);
  decorationsRef.current = decorations;

  useEffect(() => { setCurrentFontSize(fontSize); }, [fontSize]);

  const staticHtml = useRef(
    buildMonacoHtml({
      value,
      language,
      editorTheme,
      editable,
      showMinimap,
      fontSize,
      fontFamily,
      markers,
      decorations,
      disableCopyPaste,
      wordWrap,
      fontFaceCss: monacoFontFace,
    })
  );

  const send = useCallback((msg: object) => {
    iframeRef.current?.contentWindow?.postMessage(JSON.stringify(msg), '*');
  }, []);

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;

      let msg: any;
      try { msg = JSON.parse(String(event.data)); } catch (_) { return; }

      if (msg.type === 'ready') {
        isReady.current = true;
        setEditorReady(true);
        setLoadTimedOut(false);

        if (pendingValue.current !== null) {
          lastSentValue.current = pendingValue.current;
          send({ type: 'setValue', value: pendingValue.current });
          pendingValue.current = null;
        }
        send({ type: 'setMarkers', markers: markersRef.current });
        send({ type: 'setDecorations', decorations: decorationsRef.current });
      } else if (msg.type === 'change') {
        emittedValues.current.add(msg.value);
        if (emittedValues.current.size > 20) {
          const arr = Array.from(emittedValues.current);
          emittedValues.current = new Set(arr.slice(arr.length - 10));
        }
        lastSentValue.current = msg.value;
        onChangeRef.current(msg.value);
      }
    };

    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [send]);

  useEffect(() => {
    if (editorReady) return;
    const timer = setTimeout(() => setLoadTimedOut(true), 15000);
    return () => clearTimeout(timer);
  }, [editorReady, reloadKey]);

  useEffect(() => {
    if (value === lastSentValue.current) return;
    if (emittedValues.current.has(value)) return;
    emittedValues.current.clear();
    if (!isReady.current) { pendingValue.current = value; return; }
    lastSentValue.current = value;
    send({ type: 'setValue', value });
  }, [value, send]);

  useEffect(() => {
    if (!isReady.current) return;
    send({
      type: 'setOptions',
      options: {
        fontSize: currentFontSize,
        lineHeight: Math.round(currentFontSize * 1.5),
        fontFamily: fontFamily + ', monospace',
        wordWrap,
      },
    });
  }, [currentFontSize, fontFamily, wordWrap, send]);

  useEffect(() => {
    if (!isReady.current) return;
    send({ type: 'setMarkers', markers });
  }, [markers, send]);

  useEffect(() => {
    if (!isReady.current) return;
    send({ type: 'setDecorations', decorations });
  }, [decorations, send]);

  useEffect(() => {
    if (!isReady.current) return;
    send({ type: 'setTheme', theme: editorTheme });
  }, [editorTheme, send]);

  useEffect(() => {
    if (!isReady.current) return;
    send({ type: 'setLanguage', language });
  }, [language, send]);

  const handleAction = useCallback((action: 'undo' | 'redo' | 'format') => {
    send({ type: action });
    iframeRef.current?.contentWindow?.focus();
  }, [send]);

  const handleToolbarAction = useCallback((action: CodeEditorToolbarAction) => {
    send({ type: action === 'comment' ? 'commentLine' : action });
    iframeRef.current?.contentWindow?.focus();
  }, [send]);

  const handleChar = useCallback((char: string) => {
    send({ type: 'insertChar', char });
    iframeRef.current?.contentWindow?.focus();
  }, [send]);

  useImperativeHandle(ref, () => ({
    undo: () => handleAction('undo'),
    redo: () => handleAction('redo'),
    format: () => handleAction('format'),
  }), [handleAction]);

  const retry = () => {
    isReady.current = false;
    pendingValue.current = value;
    setEditorReady(false);
    setLoadTimedOut(false);
    setReloadKey((key) => key + 1);
  };

  const background = monacoBackground(editorTheme);

  return (
    <View style={[{ flex: 1 }, style]}>
      <View style={{ flex: 1, backgroundColor: background }}>
        <iframe
          key={reloadKey}
          ref={iframeRef}
          title="Code editor"
          srcDoc={staticHtml.current}
          style={{
            border: 'none',
            width: '100%',
            height: '100%',
            display: 'block',
            backgroundColor: background,
          }}
        />

        {!editorReady && (
          <View
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              justifyContent: 'center',
              alignItems: 'center',
              backgroundColor: background,
              zIndex: 10,
            }}
          >
            {loadTimedOut ? (
              <>
                <Text style={{ color: isDark ? '#8B949E' : '#64748B', fontFamily: 'monospace', fontSize: 12 }}>
                  The editor could not load.
                </Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Retry loading editor"
                  onPress={retry}
                  style={{
                    marginTop: 12,
                    paddingHorizontal: 18,
                    paddingVertical: 8,
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: isDark ? 'rgba(255,255,255,0.18)' : 'rgba(15,23,42,0.18)',
                  }}
                >
                  <Text style={{ color: isDark ? '#E2E8F0' : '#334155', fontFamily: 'Outfit-Bold', fontSize: 12 }}>
                    Retry
                  </Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <ActivityIndicator size="large" color={isDark ? '#56B6C2' : '#1E8C81'} />
                <Text style={{ marginTop: 12, color: isDark ? '#8B949E' : '#64748B', fontFamily: 'monospace', fontSize: 12 }}>
                  Loading Editor...
                </Text>
              </>
            )}
          </View>
        )}
      </View>

      {!isWebWide && (editable || forceShowToolbar) && (
        <CodeEditorToolbar
          language={language}
          isDark={isDark}
          onAction={handleToolbarAction}
          onChar={handleChar}
        />
      )}
    </View>
  );
});

export default CodeEditor;
