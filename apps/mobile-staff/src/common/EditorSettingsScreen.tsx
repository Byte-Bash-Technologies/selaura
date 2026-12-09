import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Platform, Modal } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors } from '../../theme/neuTheme';
import { spacing, typography, borderRadius } from '../../theme/tokens';
import { useEditorStore, EditorTheme, ButtonSize } from '../../stores/editorStore';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import CodeEditor from '../../components/ui/CodeEditor';
import { useIsWebWide } from '../../hooks/useIsWebWide';
import { ArrowLeft } from 'lucide-react-native';
import { BlurView } from 'expo-blur';
import { Warning } from 'phosphor-react-native';


import { Play, CheckCircle } from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';

export function EditorSettingsScreen() {
    const { colors, isDark } = useTheme();
    const route = useRoute<any>();
    const initialLang = route.params?.language || 'javascript';
    const [editingLang, setEditingLang] = React.useState(initialLang);
    const [pendingNavAction, setPendingNavAction] = React.useState<any>(null);
    const [selectedSwapIdx, setSelectedSwapIdx] = React.useState<number | null>(null);
    const c = useNeuColors(isDark);
    const navigation = useNavigation();
    const insets = useSafeAreaInsets();
    const isWebWide = useIsWebWide();
    
    const { 
        runButtonSize, setRunButtonSize, 
        editorTheme, setEditorTheme, 
        toolbarRows, setToolbarRows,
        fontSize, setFontSize,
        fontFamily, setFontFamily,
        wordWrap, setWordWrap, toolbarSymbols, setToolbarSymbols, resetToolbarSymbols
    } = useEditorStore();

    
    const initialState = React.useRef({
        runButtonSize,
        editorTheme,
        toolbarRows,
        toolbarSymbols: JSON.stringify(toolbarSymbols),
        fontSize,
        fontFamily,
        wordWrap
    }).current;

    const restoreState = () => {
        setRunButtonSize(initialState.runButtonSize);
        setEditorTheme(initialState.editorTheme);
        setToolbarRows(initialState.toolbarRows);
        setFontSize(initialState.fontSize);
        setFontFamily(initialState.fontFamily);
        setWordWrap(initialState.wordWrap);
        
        const parsedSymbols = JSON.parse(initialState.toolbarSymbols);
        Object.keys(parsedSymbols).forEach(lang => {
             setToolbarSymbols(lang, parsedSymbols[lang]);
        });
    };

    
    React.useEffect(() => {
        const unsubscribe = navigation.addListener('beforeRemove', (e) => {
            if (pendingNavAction !== null) return;
            const hasChanges = 
                runButtonSize !== initialState.runButtonSize ||
                editorTheme !== initialState.editorTheme ||
                toolbarRows !== initialState.toolbarRows ||
                fontSize !== initialState.fontSize ||
                fontFamily !== initialState.fontFamily ||
                wordWrap !== initialState.wordWrap ||
                JSON.stringify(toolbarSymbols) !== initialState.toolbarSymbols;
            
            if (!hasChanges) {
                return;
            }

            e.preventDefault();
            setPendingNavAction(e.data.action);
        });

        return unsubscribe;
    }, [navigation, runButtonSize, editorTheme, toolbarRows, fontSize, fontFamily, wordWrap, toolbarSymbols, pendingNavAction]);


    const handlePress = (action: () => void) => {
        if (Platform.OS !== 'web') {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        action();
    };

    const renderOption = (label: string, isSelected: boolean, onPress: () => void) => (
        <TouchableOpacity 
            style={[
                styles.option, 
                { 
                    borderColor: isSelected ? colors.brand : colors.border, 
                    backgroundColor: isSelected ? (isDark ? colors.brand + '25' : colors.brand + '15') : colors.cardBg 
                }
            ]} 
            onPress={() => handlePress(onPress)}
        >
            <Text style={[styles.optionText, { color: isSelected ? colors.brand : colors.textPrimary }]}>{label}</Text>
        </TouchableOpacity>
    );

    
    const codeSnippets = {
        javascript: "function helloWorld() {\n  console.log('Hello, World!');\n}\n\nhelloWorld();",
        java: "public class Main {\n    public static void main(String[] args) {\n        System.out.println(\"Hello, World!\");\n    }\n}",
        python: "def hello_world():\n    print('Hello, World!')\n\nhello_world()"
    };
    
    return (
        
        <View style={[styles.container, { backgroundColor: colors.bg }]}>
            {/* Simple Custom Header for Settings */}
            <View style={[styles.header, { backgroundColor: colors.cardBg, borderBottomColor: colors.border, paddingTop: insets.top > 0 ? insets.top + spacing.xs : spacing.lg }]}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
                    <ArrowLeft size={24} color={colors.textPrimary} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Editor Settings</Text>
                <View style={{ width: 24 }} />
            </View>

            
            
            {/* Fixed Editor Preview Area */}
            <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.lg, zIndex: 10 }}>
                <View style={[styles.card, { backgroundColor: colors.cardBg, borderColor: colors.border, padding: 0, overflow: 'hidden', height: 220 }]}>
                    <CodeEditor
                        value={codeSnippets[editingLang as keyof typeof codeSnippets] || codeSnippets.javascript}
                        onChangeText={() => {}}
                        language={editingLang}
                        isDark={isDark}
                        editable={false}
                        forceShowToolbar={true}
                        showMinimap={false}
                        fontSize={fontSize}
                        fontFamily={fontFamily}
                        wordWrap={wordWrap}
                    />
                </View>
                
                {/* Run / Submit Preview Buttons */}
                <View style={{ flexDirection: 'row', gap: spacing.md, marginTop: spacing.md }}>
                    <TouchableOpacity
                        style={{ flex: 1, borderRadius: 100, paddingVertical: runButtonSize === 'small' ? 6 : runButtonSize === 'large' ? 14 : 10, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 6, backgroundColor: isDark ? colors.cardBg : '#fff', borderWidth: 1, borderColor: colors.border }}
                        activeOpacity={0.8}
                    >
                        <Play size={runButtonSize === 'small' ? 14 : runButtonSize === 'large' ? 18 : 16} color={colors.brand} weight="fill" />
                        <Text style={{ fontFamily: 'Outfit-Bold', color: colors.brand, fontSize: runButtonSize === 'small' ? 11 : runButtonSize === 'large' ? 15 : 13 }}>Run</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={{ flex: 1, borderRadius: 100, paddingVertical: runButtonSize === 'small' ? 6 : runButtonSize === 'large' ? 14 : 10, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 6, backgroundColor: colors.brand }}
                        activeOpacity={0.8}
                    >
                        <CheckCircle size={runButtonSize === 'small' ? 14 : runButtonSize === 'large' ? 18 : 16} color="#fff" weight="fill" />
                        <Text style={{ fontFamily: 'Outfit-Bold', color: '#fff', fontSize: runButtonSize === 'small' ? 11 : runButtonSize === 'large' ? 15 : 13 }}>Submit</Text>
                    </TouchableOpacity>
                </View>
            </View>


            <ScrollView contentContainerStyle={styles.content}>


                <View style={[styles.card, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
                    <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Font Size</Text>
                    <Text style={[styles.sectionDesc, { color: colors.textMuted }]}>Adjust the size of the editor text.</Text>
                    <View style={styles.row}>
                        <TouchableOpacity onPress={() => setFontSize(Math.max(10, fontSize - 1))} style={styles.option}>
                            <Text style={[styles.optionText, { color: colors.textPrimary, fontSize: 18, fontFamily: 'Outfit-Bold' }]}>-</Text>
                        </TouchableOpacity>
                        <View style={{ justifyContent: 'center', paddingHorizontal: spacing.md }}>
                            <Text style={[styles.optionText, { color: colors.textPrimary, fontSize: 16, fontFamily: 'Outfit-Bold' }]}>{fontSize}</Text>
                        </View>
                        <TouchableOpacity onPress={() => setFontSize(Math.min(24, fontSize + 1))} style={styles.option}>
                            <Text style={[styles.optionText, { color: colors.textPrimary, fontSize: 18, fontFamily: 'Outfit-Bold' }]}>+</Text>
                        </TouchableOpacity>
                    </View>
                </View>

                <View style={[styles.card, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
                    <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Font Family</Text>
                    <Text style={[styles.sectionDesc, { color: colors.textMuted }]}>Choose the editor font.</Text>
                    <View style={styles.row}>
                        {renderOption('Monospace', fontFamily === 'monospace', () => setFontFamily('monospace'))}
                        {renderOption('Courier New', fontFamily === 'Courier New', () => setFontFamily('Courier New'))}
                        {renderOption('JetBrains', fontFamily === 'JetBrains Mono Bold', () => setFontFamily('JetBrains Mono Bold'))}
                    </View>
                </View>

                <View style={[styles.card, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
                    <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Word Wrap</Text>
                    <Text style={[styles.sectionDesc, { color: colors.textMuted }]}>Wrap long lines of code.</Text>
                    <View style={styles.row}>
                        {renderOption('On', wordWrap === 'on', () => setWordWrap('on'))}
                        {renderOption('Off', wordWrap === 'off', () => setWordWrap('off'))}
                    </View>
                </View>

                <View style={[styles.card, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
                    <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Editor Theme</Text>
                    <Text style={[styles.sectionDesc, { color: colors.textMuted }]}>Choose the visual appearance of the code editor.</Text>
                    <View style={styles.row}>
                        {renderOption('Light', editorTheme === 'vs', () => setEditorTheme('vs'))}
                        {renderOption('Dark', editorTheme === 'vs-dark', () => setEditorTheme('vs-dark'))}
                        {renderOption('High Contrast', editorTheme === 'hc-black', () => setEditorTheme('hc-black'))}
                    </View>
                </View>

                {!isWebWide && (
                    <View style={[styles.card, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
                        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Keyboard Toolbar Rows</Text>
                        <Text style={[styles.sectionDesc, { color: colors.textMuted }]}>Select how many rows of quick-action symbols you want visible.</Text>
                        <View style={styles.row}>
                            {renderOption('1 Row', toolbarRows === 1, () => setToolbarRows(1))}
                            {renderOption('2 Rows', toolbarRows === 2, () => setToolbarRows(2))}
                        </View>
                    </View>
                )}

                <View style={[styles.card, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
                    <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Run Button Size</Text>
                    <Text style={[styles.sectionDesc, { color: colors.textMuted }]}>Adjust the size of the code execution button.</Text>
                    <View style={styles.row}>
                        {renderOption('Small', runButtonSize === 'small', () => setRunButtonSize('small'))}
                        {renderOption('Medium', runButtonSize === 'medium', () => setRunButtonSize('medium'))}
                        {renderOption('Large', runButtonSize === 'large', () => setRunButtonSize('large'))}
                    </View>
                </View>

            


                
                
                {/* Symbol Editor UI — mobile/touch only */}
                {!isWebWide && (
                <View style={[styles.card, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <View style={{ flex: 1 }}>
                            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Edit Symbols & Positions</Text>
                            <Text style={[styles.sectionDesc, { color: colors.textMuted }]}>Customize toolbar symbols for your quick-actions row.</Text>
                        </View>
                        <TouchableOpacity onPress={() => resetToolbarSymbols(editingLang)} style={{ paddingHorizontal: 10, paddingVertical: 6, backgroundColor: isDark ? colors.brand + '30' : colors.brand + '15', borderRadius: 100, marginLeft: 12, borderWidth: 1, borderColor: colors.brand + '40' }}>
                            <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: colors.brand }}>Reset Default</Text>
                        </TouchableOpacity>
                    </View>
                    
                    {/* Language Selector */}
                    <View style={[styles.row, { marginBottom: spacing.md }]}>
                        {['javascript', 'java', 'python'].map(l => (
                            <TouchableOpacity key={l} onPress={() => { setEditingLang(l); setSelectedSwapIdx(null); }} style={[styles.option, { borderColor: editingLang === l ? colors.brand : colors.border, backgroundColor: editingLang === l ? (isDark ? colors.brand + '25' : colors.brand + '15') : colors.cardBg }]}>
                                <Text style={[styles.optionText, { color: editingLang === l ? colors.brand : colors.textPrimary }]}>{l}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    {(() => {
                        const mapSym = (s: string) => {
                            if (s === 'tab') return 'TAB';
                            if (s === 'backspace') return '⌫';
                            if (s === 'enter') return '↩';
                            if (s === 'undo') return '⟲';
                            if (s === 'redo') return '⟳';
                            if (s === 'comment') return '//';
                            if (s === 'format') return '⇥';
                            return s;
                        };
                        const allAvailable = ['{', '}', '[', ']', '(', ')', ';', ':', '=', '"', "'", '<', '>', '+', '-', '*', '/', '_', 'tab', 'backspace', 'enter', 'comment', 'format'];
                        const activeList = toolbarSymbols[editingLang] || toolbarSymbols['java'] || [];
                        
                        return (
                            <>
                                <Text style={{ color: colors.textSecondary, fontSize: 12, marginBottom: 8, fontFamily: 'Outfit-Bold' }}>Active Symbols (Tap one, then tap another to swap!)</Text>
                                
                                
                                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 24 }}>
                                    {activeList.map((sym: string, idx: number) => {
                                        const isSelected = selectedSwapIdx === idx;
                                        return (
                                            <TouchableOpacity 
                                                key={sym} 
                                                activeOpacity={0.7}
                                                onPress={() => {
                                                    if (selectedSwapIdx === null) {
                                                        setSelectedSwapIdx(idx);
                                                    } else if (selectedSwapIdx === idx) {
                                                        setSelectedSwapIdx(null);
                                                    } else {
                                                        const arr = [...activeList];
                                                        const temp = arr[idx];
                                                        arr[idx] = arr[selectedSwapIdx];
                                                        arr[selectedSwapIdx] = temp;
                                                        setToolbarSymbols(editingLang, arr);
                                                        setSelectedSwapIdx(null);
                                                    }
                                                }}
                                                style={{ 
                                                    flexDirection: 'row', 
                                                    alignItems: 'center', 
                                                    backgroundColor: isSelected ? colors.brand : (isDark ? colors.bg : '#F1F5F9'), 
                                                    borderRadius: 8, 
                                                    overflow: 'hidden', 
                                                    borderWidth: 1, 
                                                    borderColor: isSelected ? colors.brand : colors.border 
                                                }}
                                            >
                                                <Text style={{ paddingHorizontal: 12, paddingVertical: 10, fontWeight: 'bold', color: isSelected ? '#FFF' : colors.textPrimary, fontFamily: 'monospace' }}>
                                                    {mapSym(sym)}
                                                </Text>
                                                <TouchableOpacity 
                                                    onPress={() => {
                                                        if (selectedSwapIdx === idx) setSelectedSwapIdx(null);
                                                        setToolbarSymbols(editingLang, activeList.filter((s: string) => s !== sym));
                                                    }} 
                                                    style={{ padding: 10, paddingHorizontal: 12, backgroundColor: isSelected ? 'rgba(0,0,0,0.2)' : '#EF4444', justifyContent: 'center', alignItems: 'center' }}
                                                >
                                                    <Text style={{ color: '#FFF', fontWeight: 'bold' }}>×</Text>
                                                </TouchableOpacity>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>

<Text style={{ color: colors.textSecondary, fontSize: 12, marginBottom: 8, fontFamily: 'Outfit-Bold' }}>Available Symbols (Tap to Add)</Text>
                                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                                    {allAvailable.filter(s => !activeList.includes(s)).map(sym => (
                                        <TouchableOpacity 
                                            key={sym} 
                                            onPress={() => setToolbarSymbols(editingLang, [...activeList, sym])} 
                                            style={{ paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 8, backgroundColor: isDark ? colors.bg : '#F8FAFC' }}
                                        >
                                            <Text style={{ color: colors.brand, fontWeight: 'bold', fontFamily: 'monospace' }}>{mapSym(sym)}</Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </>
                        )
                    })()}
                </View>
                )}
            </ScrollView>
        
            {/* Custom Confirm Modal */}
            <Modal
                visible={!!pendingNavAction}
                transparent
                animationType="fade"
                onRequestClose={() => setPendingNavAction(null)}
                statusBarTranslucent
            >
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg }}>
                    <TouchableOpacity
                        style={StyleSheet.absoluteFill}
                        activeOpacity={1}
                        onPress={() => setPendingNavAction(null)}
                    >
                        <BlurView intensity={24} tint="dark" style={StyleSheet.absoluteFill} />
                        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)' }]} />
                    </TouchableOpacity>
                    
                    <View style={{ backgroundColor: c.surface, borderRadius: 20, padding: spacing.xl, width: '85%', maxWidth: 400, alignItems: 'center' }}>
                        <View style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md, backgroundColor: isDark ? 'rgba(255, 170, 0, 0.2)' : '#FFF3CD' }}>
                            <Warning size={24} color="#FFAA00" weight="fill" />
                        </View>
                        
                        <Text style={{ fontSize: 18, fontFamily: 'Outfit-ExtraBold', marginBottom: spacing.sm, textAlign: 'center', color: c.onSurface }}>
                            Unsaved Changes
                        </Text>
                        <Text style={{ fontSize: 14, fontFamily: 'Outfit-Regular', lineHeight: 20, textAlign: 'center', marginBottom: spacing.xl, color: c.secondary }}>
                            You have modified your editor settings. What would you like to do before leaving?
                        </Text>
                        
                        <View style={{ width: '100%', gap: spacing.md }}>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => {
                                    const action = pendingNavAction;
                                    setPendingNavAction(null);
                                    // Save changes by doing nothing except proceeding
                                    navigation.dispatch(action);
                                }}
                                style={{ width: '100%', paddingVertical: 14, borderRadius: 12, alignItems: 'center', backgroundColor: colors.brand }}
                            >
                                <Text style={{ fontSize: 14, fontFamily: 'Outfit-ExtraBold', color: '#fff' }}>Save & Leave</Text>
                            </TouchableOpacity>
                            
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => {
                                    const action = pendingNavAction;
                                    setPendingNavAction(null);
                                    restoreState();
                                    navigation.dispatch(action);
                                }}
                                style={{ width: '100%', paddingVertical: 14, borderRadius: 12, alignItems: 'center', backgroundColor: c.errorLight }}
                            >
                                <Text style={{ fontSize: 14, fontFamily: 'Outfit-ExtraBold', color: c.error }}>Discard & Leave</Text>
                            </TouchableOpacity>
                            
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => setPendingNavAction(null)}
                                style={{ width: '100%', paddingVertical: 14, borderRadius: 12, alignItems: 'center', backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)' }}
                            >
                                <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: c.onSurface }}>Keep Editing</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

        </View>
        
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.lg,
        paddingBottom: spacing.md,
        borderBottomWidth: 1,
    },
    backButton: {
        padding: spacing.xs,
    },
    headerTitle: {
        ...typography.h3,
        fontFamily: 'Outfit-Bold',
    },
    content: { 
        padding: spacing.lg, 
        gap: spacing.lg 
    },
    card: { 
        padding: spacing.lg, 
        borderRadius: borderRadius.lg, 
        borderWidth: 1, 
        gap: spacing.md,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 1,
    },
    sectionTitle: { ...typography.h4, fontFamily: 'Outfit-Bold' },
    sectionDesc: { ...typography.body, marginBottom: spacing.xs, fontFamily: 'Outfit-Regular' },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    option: { 
        paddingVertical: spacing.sm, 
        paddingHorizontal: spacing.md, 
        borderRadius: borderRadius.md, 
        borderWidth: 1 
    },
    optionText: { ...typography.bodyMedium, fontFamily: 'Outfit-Medium' },
});
