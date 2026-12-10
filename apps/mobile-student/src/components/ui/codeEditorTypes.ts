import type { StyleProp, ViewStyle } from 'react-native';

export interface MarkerData {
  startLineNumber: number;
  startColumn: number;
  endLineNumber: number;
  endColumn: number;
  message: string;
  severity: 'error' | 'warning' | 'info' | 'hint';
}

export interface DecorationData {
  startLineNumber: number;
  endLineNumber: number;
  type?: 'execution' | 'highlight' | 'error';
}

export interface CodeEditorRef {
  undo: () => void;
  redo: () => void;
  format: () => void;
}

export interface CodeEditorProps {
  value: string;
  onChangeText: (text: string) => void;
  language?: string;
  isDark?: boolean;
  style?: StyleProp<ViewStyle>;
  editable?: boolean;
  markers?: MarkerData[];
  decorations?: DecorationData[];
  showMinimap?: boolean;
  fontSize?: number;
  fontFamily?: string;
  wordWrap?: 'on' | 'off';
  disableCopyPaste?: boolean;
  forceShowToolbar?: boolean;
}
