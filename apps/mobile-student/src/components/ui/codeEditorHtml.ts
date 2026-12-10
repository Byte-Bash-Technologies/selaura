import type { DecorationData, MarkerData } from './codeEditorTypes';

export const monacoBackground = (theme: string) =>
  theme === 'vs' ? '#FFFFFF' : theme === 'hc-black' ? '#000000' : '#141D26';

export interface BuildMonacoHtmlOptions {
  value: string;
  language: string;
  editorTheme: string;
  editable: boolean;
  showMinimap: boolean;
  fontSize: number;
  fontFamily: string;
  markers: MarkerData[];
  decorations: DecorationData[];
  disableCopyPaste: boolean;
  wordWrap: 'on' | 'off';
  /** Optional @font-face CSS for the editor's mono font. */
  fontFaceCss?: string;
}

/**
 * Builds the self-contained Monaco document used by both the native WebView
 * and the web iframe editor. The page posts messages back to the host via
 * `window.ReactNativeWebView` when running in a WebView, or `window.parent`
 * when running inside a browser iframe.
 */
export function buildMonacoHtml({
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
  fontFaceCss = '',
}: BuildMonacoHtmlOptions): string {
  const bg = monacoBackground(editorTheme);
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"/>
<style>
  ${fontFaceCss}
  html, body { width:100%; height:100%; margin:0; padding:0; overflow:hidden; background:${bg}; }
  #editor { width:100%; height:100%; }
  .execution-line { background:rgba(255,165,0,0.12)!important; border-left:3px solid orange!important; }
  .highlight-line { background:rgba(86,182,194,0.10)!important; }
  .error-line     { background:rgba(239,68,68,0.10)!important; }
</style>
</head>
<body>
<div id="editor"></div>
<script src="https://cdn.jsdelivr.net/npm/monaco-editor@0.52.0/min/vs/loader.js"></script>
<script>
var INIT_VAL = ${JSON.stringify(value)};
var LANG     = ${JSON.stringify(language)};
var THEME_V  = ${JSON.stringify(editorTheme)};
var EDITABLE = ${editable};
var MINIMAP  = ${showMinimap};
var FSIZE    = ${fontSize};
var FFAMILY  = ${JSON.stringify(fontFamily + ', monospace')};
var MARKERS0 = ${JSON.stringify(markers)};
var DECO0    = ${JSON.stringify(decorations)};
var NO_COPY  = ${disableCopyPaste};
var WORDWRAP_V = ${JSON.stringify(wordWrap)};
var editor, decoIds = [], ignoreNext = false;

function postToHost(payload) {
  try {
    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
      window.ReactNativeWebView.postMessage(payload);
    } else if (window.parent && window.parent !== window) {
      window.parent.postMessage(payload, '*');
    }
  } catch (_) {}
}

require.config({ paths:{ vs:'https://cdn.jsdelivr.net/npm/monaco-editor@0.52.0/min/vs' } });
require(['vs/editor/editor.main'], function() {
  editor = monaco.editor.create(document.getElementById('editor'), {
    value: INIT_VAL,
    language: LANG,
    theme: THEME_V,
    readOnly: !EDITABLE,
    fontSize: FSIZE,
    lineHeight: Math.round(FSIZE * 1.5),
    fontFamily: FFAMILY,
    lineNumbers: 'on',
    minimap: { enabled: MINIMAP },
    wordWrap: WORDWRAP_V,
    automaticLayout: true,
    scrollBeyondLastLine: false,
    autoClosingBrackets: 'always',
    autoClosingQuotes: 'always',
    autoIndent: 'full',
    formatOnType: true,
    folding: false,
    lineNumbersMinChars: 2,
    renderLineHighlight: 'all',
    occurrencesHighlight: 'multiFile',
    cursorBlinking: 'smooth',
    cursorSmoothCaretAnimation: 'on',
    smoothScrolling: true,
    roundedSelection: true,
    glyphMargin: false,
    lineDecorationsWidth: 0,
    overviewRulerBorder: false,
    padding: { top: 8, bottom: 24 },
    scrollbar: { verticalScrollbarSize: 6, horizontalScrollbarSize: 6 },
    bracketPairColorization: { enabled: true },
    guides: { bracketPairs: true, indentation: true },
    hover: { enabled: true },
    parameterHints: { enabled: true },
    suggestOnTriggerCharacters: true,
    quickSuggestions: { other: true, comments: true, strings: false },
    tabSize: 4,
    insertSpaces: true,
    detectIndentation: false,
  });

  if (NO_COPY) {
    ['paste','copy','cut'].forEach(function(ev) {
      document.addEventListener(ev, function(e){ e.preventDefault(); e.stopPropagation(); }, true);
    });
    document.addEventListener('contextmenu', function(e){ e.preventDefault(); e.stopImmediatePropagation(); }, true);
    document.addEventListener('beforeinput', function(e) {
      var t = e.inputType || '';
      if (t.indexOf('Paste') !== -1 || t === 'insertFromDrop' || t === 'insertFromYank') {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);
  }

  function setMarkers(ms) {
    var model = editor.getModel(); if (!model) return;
    monaco.editor.setModelMarkers(model, 'edumind', ms.map(function(m) {
      return {
        startLineNumber: m.startLineNumber, startColumn: m.startColumn,
        endLineNumber: m.endLineNumber, endColumn: m.endColumn,
        message: m.message,
        severity: m.severity==='error' ? monaco.MarkerSeverity.Error
                : m.severity==='warning' ? monaco.MarkerSeverity.Warning
                : m.severity==='info' ? monaco.MarkerSeverity.Info : monaco.MarkerSeverity.Hint,
      };
    }));
  }

  function setDecorations(ds) {
    decoIds = editor.deltaDecorations(decoIds, ds.map(function(d) {
      var cls = d.type==='execution' ? 'execution-line' : d.type==='error' ? 'error-line' : 'highlight-line';
      return { range: new monaco.Range(d.startLineNumber,1,d.endLineNumber,1), options: { isWholeLine:true, className:cls } };
    }));
  }

  setMarkers(MARKERS0);
  setDecorations(DECO0);

  editor.onDidChangeModelContent(function() {
    if (ignoreNext) { ignoreNext=false; return; }
    postToHost(JSON.stringify({ type:'change', value:editor.getValue() }));
  });

  window.addEventListener('message', function(e) {
    var msg; try { msg=JSON.parse(e.data); } catch(_){ return; }
    if (!editor) return;
    switch(msg.type) {
      case 'setValue':
        if (editor.getValue()!==msg.value) { ignoreNext=true; var p=editor.getPosition(); editor.setValue(msg.value); if(p) editor.setPosition(p); }
        break;
      case 'setLanguage': monaco.editor.setModelLanguage(editor.getModel(), msg.language); break;
      case 'setTheme':    monaco.editor.setTheme(msg.theme); break;
      case 'setMarkers':  setMarkers(msg.markers); break;
      case 'setDecorations': setDecorations(msg.decorations); break;
      case 'setOptions':  editor.updateOptions(msg.options); break;

      case 'insertChar': editor.trigger('keyboard', 'type', { text: msg.char }); editor.focus(); break;
      case 'backspace': editor.trigger('kb','deleteLeft',null); break;
      case 'enter':
        var pos = editor.getPosition();
        var model = editor.getModel();
        var lineText = model.getLineContent(pos.lineNumber);
        var leadingSpaces = lineText.match(/^\\s*/)[0] || '';
        var lastChar = lineText.substring(0, pos.column - 1).trim().slice(-1);
        var extra = '';
        if (lastChar === '{' || lastChar === '[' || lastChar === '(') extra = '    ';
        editor.trigger('kb', 'type', { text: '\\n' + leadingSpaces + extra });
        break;
      case 'tab': editor.trigger('kb','tab',null); break;
      case 'dedent': editor.trigger('kb','editor.action.outdentLines',null); break;
      case 'cursorLeft': editor.trigger('kb','cursorLeft',null); break;
      case 'cursorRight': editor.trigger('kb','cursorRight',null); break;
      case 'cursorUp': editor.trigger('kb','cursorUp',null); break;
      case 'cursorDown': editor.trigger('kb','cursorDown',null); break;
      case 'undo': editor.trigger('kb','undo',null); break;
      case 'redo': editor.trigger('kb','redo',null); break;
      case 'selectAll': editor.trigger('kb','editor.action.selectAll',null); break;
      case 'commentLine': editor.trigger('kb','editor.action.commentLine',null); break;
      case 'format': editor.getAction('editor.action.formatDocument')?.run(); break;
      case 'focus': editor.focus(); break;
    }
  });

  if (NO_COPY) {
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyC, function(){ return null; });
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyV, function(){ return null; });
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyX, function(){ return null; });
    ['editor.action.clipboardCopyAction','editor.action.clipboardCutAction','editor.action.clipboardPasteAction'].forEach(function(id){
      var a = editor.getAction(id);
      if (a && a.run) a.run = function(){ return null; };
    });
  }

  if (EDITABLE) editor.focus();
  postToHost(JSON.stringify({ type:'ready' }));
});
</script>
</body>
</html>`;
}
