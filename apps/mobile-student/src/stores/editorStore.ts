import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type EditorTheme = 'vs' | 'vs-dark' | 'hc-black';
export type ButtonSize = 'small' | 'medium' | 'large';

export interface EditorState {
    runButtonSize: ButtonSize;
    setRunButtonSize: (size: ButtonSize) => void;
    editorTheme: EditorTheme;
    setEditorTheme: (theme: EditorTheme) => void;
    toolbarRows: 1 | 2;
    setToolbarRows: (rows: 1 | 2) => void;
    toolbarSymbols: { [lang: string]: string[] };
    setToolbarSymbols: (lang: string, symbols: string[]) => void;
    resetToolbarSymbols: (lang: string) => void;
    fontSize: number;
    setFontSize: (size: number) => void;
    fontFamily: string;
    setFontFamily: (family: string) => void;
    wordWrap: 'on' | 'off';
    setWordWrap: (wrap: 'on' | 'off') => void;
}

const defaultJava = ['{', '}', '[', ']', '(', ')', ';', '=', '"', "'", '<', '>', '+', '-', '*', '/', 'tab', 'backspace', 'enter', 'comment', 'format'];
const defaultPython = [':', '[', ']', '(', ')', '=', '"', "'", '_', '+', '-', '*', '/', '<', '>', 'tab', 'backspace', 'enter', 'comment', 'format'];

export const useEditorStore = create<EditorState>()(
    persist(
        (set) => ({
            runButtonSize: 'medium',
            setRunButtonSize: (size) => set({ runButtonSize: size }),
            editorTheme: 'vs-dark',
            setEditorTheme: (theme) => set({ editorTheme: theme }),
            toolbarRows: 1,
            setToolbarRows: (rows) => set({ toolbarRows: rows }),
            toolbarSymbols: {
                java: defaultJava,
                javascript: defaultJava,
                python: defaultPython,
            },
            setToolbarSymbols: (lang, symbols) => set((state) => ({
                toolbarSymbols: { ...state.toolbarSymbols, [lang]: symbols }
            })),
            resetToolbarSymbols: (lang) => set((state) => ({
                toolbarSymbols: {
                    ...state.toolbarSymbols,
                    [lang]: lang === 'python' ? defaultPython : defaultJava
                }
            })),
            fontSize: 14,
            setFontSize: (size) => set({ fontSize: size }),
            fontFamily: 'JetBrains Mono Bold',
            setFontFamily: (family) => set({ fontFamily: family }),
            wordWrap: 'on',
            setWordWrap: (wrap) => set({ wordWrap: wrap }),
        }),
        {
            name: 'Selaura-editor-prefs',
            storage: createJSONStorage(() => AsyncStorage),
        }
    )
);
