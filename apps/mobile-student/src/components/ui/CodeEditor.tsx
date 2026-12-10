import React, { useRef, useCallback, useEffect, useState, useImperativeHandle, forwardRef } from 'react';
import {
  View,
  Text,
  ActivityIndicator,

} from 'react-native';
import WebView, { WebViewMessageEvent } from './WebView';
import * as Haptics from 'expo-haptics';
import { JetBrainsMonoBoldBase64 } from '../../assets/fonts/JetBrainsMonoBold';
import { useEditorStore } from '../../stores/editorStore';
import { useIsWebWide } from '../../hooks/useIsWebWide';
import { buildMonacoHtml, monacoBackground } from './codeEditorHtml';
import { CodeEditorToolbar, CodeEditorToolbarAction } from './CodeEditorToolbar';
import type { MarkerData, DecorationData, CodeEditorRef, CodeEditorProps } from './codeEditorTypes';

export type { MarkerData, DecorationData, CodeEditorRef, CodeEditorProps } from './codeEditorTypes';

const monacoFontFace = `@font-face {
  font-family: 'JetBrains Mono Bold';
  src: url(data:font/truetype;charset=utf-8;base64,${JetBrainsMonoBoldBase64}) format('truetype');
  font-weight: normal;
  font-style: normal;
}`;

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
  const webviewRef = useRef<WebView>(null);
  const isReady = useRef(false);
  const [editorReady, setEditorReady] = useState(false);
  const [currentFontSize, setCurrentFontSize] = useState(fontSize);
  const pendingValue = useRef<string | null>(null);
  const lastSentValue = useRef<string>(value);
  const emittedValues = useRef(new Set<string>());
  
  const { editorTheme } = useEditorStore();
  const isWebWide = useIsWebWide();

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
    const js = `window.dispatchEvent(new MessageEvent('message',{data:${JSON.stringify(JSON.stringify(msg))}}));true;`;
    webviewRef.current?.injectJavaScript(js);
  }, []);

  useEffect(() => {
    if (value === lastSentValue.current) return;
    if (emittedValues.current.has(value)) {
      return;
    }
    emittedValues.current.clear();
    if (!isReady.current) { pendingValue.current = value; return; }
    lastSentValue.current = value;
    send({ type: 'setValue', value });
  }, [value, send]);

  useEffect(() => {
    if (!isReady.current) return;
    send({ type: 'setOptions', options: { fontSize: currentFontSize, lineHeight: Math.round(currentFontSize * 1.5), fontFamily: fontFamily + ', monospace', wordWrap } });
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

  const onMessage = useCallback((event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'ready') {
        isReady.current = true;
        setEditorReady(true);
        if (pendingValue.current !== null) {
          lastSentValue.current = pendingValue.current;
          send({ type: 'setValue', value: pendingValue.current });
          pendingValue.current = null;
        }
        send({ type: 'setMarkers', markers });
        send({ type: 'setDecorations', decorations });
      } else if (msg.type === 'change') {
        emittedValues.current.add(msg.value);
        if (emittedValues.current.size > 20) {
            const arr = Array.from(emittedValues.current);
            emittedValues.current = new Set(arr.slice(arr.length - 10));
        }
        lastSentValue.current = msg.value;
        onChangeText(msg.value);
      }
    } catch (_) { }
  }, [onChangeText, markers, decorations, send]);

  const handleChar = useCallback((ch: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    send({ type: 'insertChar', char: ch });
  }, [send]);

  const handleAction = useCallback((action: CodeEditorToolbarAction) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    switch (action) {
      case 'backspace': send({ type: 'backspace' }); break;
      case 'enter': send({ type: 'enter' }); break;
      case 'tab': send({ type: 'tab' }); break;
      case 'dedent': send({ type: 'dedent' }); break;
      case 'cursorLeft': send({ type: 'cursorLeft' }); break;
      case 'cursorRight': send({ type: 'cursorRight' }); break;
      case 'cursorUp': send({ type: 'cursorUp' }); break;
      case 'cursorDown': send({ type: 'cursorDown' }); break;
      case 'undo': send({ type: 'undo' }); break;
      case 'redo': send({ type: 'redo' }); break;
      case 'comment': send({ type: 'commentLine' }); break;
      case 'format': send({ type: 'format' }); break;
    }
    webviewRef.current?.requestFocus();
    send({ type: 'focus' });
  }, [send]);
  useImperativeHandle(ref, () => ({
    undo: () => handleAction('undo'),
    redo: () => handleAction('redo'),
    format: () => handleAction('format')
  }), [handleAction]);


  const handleTouchStart = useCallback(() => {
    if (!editable) return;
    webviewRef.current?.requestFocus();
  }, [editable]);

  return (
    <View style={[{ flex: 1 }, style]}>
      <View style={{ flex: 1, backgroundColor: monacoBackground(editorTheme) }}>
        {!editorReady && (
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center', zIndex: 10 }}>
            <ActivityIndicator size="large" color={isDark ? '#56B6C2' : '#1E8C81'} />
            <Text style={{ marginTop: 12, color: isDark ? '#8B949E' : '#64748B', fontFamily: 'monospace', fontSize: 12 }}>Loading Editor...</Text>
          </View>
        )}
        <WebView
          ref={webviewRef}
          source={{ html: staticHtml.current }}
          style={{ flex: 1, backgroundColor: 'transparent' }}
          originWhitelist={['*']}
          javaScriptEnabled
          domStorageEnabled
          onMessage={onMessage}
          onTouchStart={handleTouchStart}
          scrollEnabled={false}
          keyboardDisplayRequiresUserAction={false}
          showsVerticalScrollIndicator={false}
          overScrollMode="never"
          mixedContentMode="always"
          allowUniversalAccessFromFileURLs
          allowFileAccessFromFileURLs
        />
      </View>

      {!isWebWide && (editable || forceShowToolbar) && (
        <CodeEditorToolbar
          language={language}
          isDark={isDark}
          onAction={handleAction}
          onChar={handleChar}
        />
      )}

      
    </View>
  );
});

export default CodeEditor;
