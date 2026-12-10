import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
    Modal,
    View,
    Text,
    TextInput,
    TouchableOpacity,
    FlatList,
    StyleSheet,
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    Keyboard
} from 'react-native';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MagnifyingGlass, X, ChatCircle, NavigationArrow, ArrowLeft } from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuInset, neuSilkyRaised } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import { chatService } from '../../services/dataService';
import * as Haptics from 'expo-haptics';
import { GlassBottomSheet } from '../ui/GlassBottomSheet';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';

interface GlobalChatSearchModalProps {
    visible: boolean;
    onClose: () => void;
    classes: any[];
    onResultPress: (classId: string, className: string, targetMessageId: string) => void;
}

export const GlobalChatSearchModal: React.FC<GlobalChatSearchModalProps> = ({
    visible,
    onClose,
    classes,
    onResultPress
}) => {
    const { isDark } = useTheme();
    const { isDesktop, height } = useResponsiveLayout();
    const c = useNeuColors(isDark);
    const insets = useSafeAreaInsets();
    const [query, setQuery] = useState('');
    const [loading, setLoading] = useState(false);
    const [results, setResults] = useState<any[]>([]);
    const [hasSearched, setHasSearched] = useState(false);
    const searchInputRef = useRef<TextInput>(null);

    // Build a class map for quick lookup
    const classMap = useMemo(() => {
        const map: Record<string, string> = {};
        classes.forEach(cls => {
            const classId = cls.subject_id || cls.id;
            const className = cls.subjects?.class_name || cls.subjects?.name || cls.name || "Untitled Class";
            map[classId] = className;
        });
        return map;
    }, [classes]);

    useEffect(() => {
        if (!visible) {
            setQuery('');
            setResults([]);
            setHasSearched(false);
        }
    }, [visible]);

    const handleSearch = useCallback(async (searchQuery: string) => {
        const trimmedQuery = searchQuery.trim();
        if (!trimmedQuery) {
            setResults([]);
            setHasSearched(false);
            return;
        }
        setLoading(true);
        setHasSearched(true);
        try {
            const classIds = Object.keys(classMap);
            const rawResults = await chatService.globalSearchMessages(classIds, trimmedQuery);
            setResults(rawResults || []);
        } catch (e) {
            console.error('Global search error:', e);
            setResults([]);
        } finally {
            setLoading(false);
        }
    }, [classMap]);

    // Debounced Search Effect
    useEffect(() => {
        const timer = setTimeout(() => {
            if (query.trim()) {
                handleSearch(query);
            } else {
                setResults([]);
                setHasSearched(false);
            }
        }, 400);
        return () => clearTimeout(timer);
    }, [query, handleSearch]);

    // Highlighting helper
    const renderHighlightedText = (text: string, highlight: string) => {
        if (!highlight.trim()) return <Text style={{ color: c.onSurface }}>{text}</Text>;
        const regex = new RegExp(`(${highlight})`, 'gi');
        const parts = text.split(regex);
        return (
            <Text style={{ color: c.onSurface, fontSize: 14, fontFamily: 'Outfit-Regular', lineHeight: 20 }} numberOfLines={3}>
                {parts.map((part, index) =>
                    regex.test(part) ? (
                        <Text key={index} style={{ fontWeight: '800', color: '#F59E0B' }}>
                            {part}
                        </Text>
                    ) : (
                        <Text key={index}>{part}</Text>
                    )
                )}
            </Text>
        );
    };

    const renderItem = ({ item, index }: { item: any, index: number }) => {
        const className = classMap[item._classId] || 'Unknown Class';
        return (
            <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    onResultPress(item._classId, className, item.id);
                }}
                style={{ 
                    paddingVertical: spacing.md, 
                    paddingHorizontal: spacing.lg, 
                    backgroundColor: 'transparent', 
                    borderBottomWidth: index === results.length - 1 ? 0 : StyleSheet.hairlineWidth, 
                    borderBottomColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)',
                    flexDirection: 'row',
                    alignItems: 'center'
                }}
            >
                <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={{ color: c.secondary, fontSize: 12, marginBottom: 4 }}>{item.sender?.full_name || 'Someone'}</Text>
                    {renderHighlightedText(item.content || '', query)}
                </View>
                <Text style={{ fontSize: 11, color: c.secondary, flexShrink: 0, maxWidth: 120 }} numberOfLines={1}>{className}</Text>
            </TouchableOpacity>
        );
    };

    return (
        <GlassBottomSheet
            desktopWidth={680}
            visible={visible}
            onClose={onClose}
            onShow={() => { setTimeout(() => searchInputRef.current?.focus(), 100); }}
        >
            <KeyboardAvoidingView 
                behavior={Platform.OS === 'ios' ? 'padding' : undefined} 
                style={{
                    backgroundColor: isDark ? '#1a2230' : '#ffffff',
                    borderTopLeftRadius: 32,
                    borderTopRightRadius: 32,
                    paddingBottom: Math.max(insets.bottom, 24),
                    height: isDesktop ? Math.min(620, height - 64) : height * 0.75,
                    paddingHorizontal: spacing.md,
                    paddingTop: spacing.xl,
                }}
            >
                <View style={{ width: 40, height: 5, backgroundColor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.1)', borderRadius: 3, alignSelf: 'center', marginBottom: spacing.md }} />
                
                {/* Header with Search */}
                <View style={[styles.header, { paddingBottom: spacing.sm }]}>
                    <TouchableOpacity onPress={() => { setQuery(''); onClose(); }} style={styles.backBtn}>
                        <ArrowLeft size={18} color="#000000" />
                    </TouchableOpacity>
                    <TextInput
                        ref={searchInputRef}
                        // @ts-ignore
                        style={{ flex: 1, height: 40, backgroundColor: '#ffffff', borderRadius: 20, paddingHorizontal: 16, color: c.onSurface, borderWidth: 1, borderColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)', ...(Platform.OS === 'web' ? { outlineStyle: 'none' } : {}) }}
                        placeholder="Search all messages..."
                        placeholderTextColor={c.secondary}
                        value={query}
                        onChangeText={setQuery}
                        autoFocus
                    />
                </View>

                {/* Main Results Container */}
                <View style={{ flex: 1, backgroundColor: '#cceae3', margin: spacing.md, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 12 }}>
                    {query.trim().length === 0 && !hasSearched ? (
                        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                            <Text style={{ textAlign: 'center', color: c.secondary }}>Type to search</Text>
                        </View>
                    ) : (
                        <FlatList
                            data={results}
                            keyExtractor={(item) => item.id}
                            renderItem={renderItem}
                            contentContainerStyle={{ paddingVertical: spacing.sm }}
                            showsVerticalScrollIndicator={false}
                            ListEmptyComponent={() => (
                                <View style={{ paddingVertical: 40, alignItems: 'center' }}>
                                    {loading ? (
                                        <ActivityIndicator size="small" color={c.primary} />
                                    ) : (
                                        <Text style={{ textAlign: 'center', color: c.secondary }}>
                                            No messages found.
                                        </Text>
                                    )}
                                </View>
                            )}
                        />
                    )}
                </View>
            </KeyboardAvoidingView>
        </GlassBottomSheet>
    );
};

const styles = StyleSheet.create({
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.lg,
        paddingBottom: spacing.sm,
    },
    backBtn: { backgroundColor: '#ffffff',
        padding: spacing.sm,
        marginRight: spacing.sm,
    },
});
