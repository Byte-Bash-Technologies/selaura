import React from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useEditorStore } from '../../stores/editorStore';

export type CodeEditorToolbarAction =
  | 'backspace'
  | 'enter'
  | 'tab'
  | 'dedent'
  | 'cursorLeft'
  | 'cursorRight'
  | 'cursorUp'
  | 'cursorDown'
  | 'undo'
  | 'redo'
  | 'comment'
  | 'format';

interface CodeEditorToolbarProps {
  language: string;
  isDark: boolean;
  onAction: (action: CodeEditorToolbarAction) => void;
  onChar: (char: string) => void;
}

const actionForSymbol: Record<string, { label: string; action: CodeEditorToolbarAction }> = {
  tab: { label: 'TAB', action: 'tab' },
  backspace: { label: '⌫', action: 'backspace' },
  enter: { label: '↩', action: 'enter' },
  undo: { label: '⟲', action: 'undo' },
  redo: { label: '⟳', action: 'redo' },
  comment: { label: '//', action: 'comment' },
  format: { label: '⇥', action: 'format' },
};

const actionButtonStyle = (isDark: boolean) => ({
  minWidth: 40,
  height: 38,
  paddingHorizontal: 12,
  borderRadius: 8,
  backgroundColor: isDark ? '#1C2733' : '#FFFFFF',
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
  borderWidth: 1,
  borderColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)',
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 1 },
  shadowOpacity: isDark ? 0.2 : 0.05,
  shadowRadius: 2,
  elevation: 1,
});

const actionButtonText = (isDark: boolean) => ({
  color: isDark ? '#8B949E' : '#64748B',
  fontSize: 16,
  fontWeight: '700' as const,
  fontFamily: 'monospace',
});

/** On-screen quick-action symbols used by touch keyboards. Hidden on desktop. */
export function CodeEditorToolbar({
  language,
  isDark,
  onAction,
  onChar,
}: CodeEditorToolbarProps) {
  const { editorTheme, toolbarRows, toolbarSymbols } = useEditorStore();
  const activeSymbols = toolbarSymbols[language] || toolbarSymbols['java'] || [];
  const half = Math.ceil(activeSymbols.length / 2);
  const rows = toolbarRows === 2
    ? [activeSymbols.slice(0, half), activeSymbols.slice(half)]
    : [activeSymbols];

  return (
    <View style={{
      backgroundColor: editorTheme === 'vs' ? '#F2F8F7' : editorTheme === 'hc-black' ? '#0A0A0A' : '#141D26',
      borderTopWidth: 1,
      borderTopColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)',
      paddingVertical: 8,
      flexDirection: 'row',
      alignItems: 'center',
    }}>
      <View style={{ flex: 1, gap: 8 }}>
        {rows.map((row, rowIndex) => (
          <ScrollView
            key={rowIndex}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="always"
            contentContainerStyle={{ paddingHorizontal: 12, gap: 8, alignItems: 'center' }}
          >
            {row.map((symbol) => {
              const action = actionForSymbol[symbol];
              return (
                <TouchableOpacity
                  key={symbol}
                  onPress={() => (action ? onAction(action.action) : onChar(symbol))}
                  style={actionButtonStyle(isDark)}
                >
                  <Text style={actionButtonText(isDark)}>{action ? action.label : symbol}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        ))}
      </View>
    </View>
  );
}
