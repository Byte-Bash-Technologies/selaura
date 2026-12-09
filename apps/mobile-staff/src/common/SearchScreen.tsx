import React, { useEffect, useState, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuRaised, neuInset } from '../../theme/neuTheme';
import { SelauraLogo } from '../../components/ui/SelauraLogo';
import { classService } from '../../services/dataService';
import { useTypewriter } from '../../hooks/useTypewriter';
import { spacing } from '../../theme/tokens';
import { Search, X, Clock, BookOpen, Bell } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';

const RECENT_KEY = 'recent_searches';

export const SearchScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const insets = useSafeAreaInsets();
    const { isDesktop } = useResponsiveLayout();
    const [query, setQuery] = useState('');
    const [classes, setClasses] = useState<any[]>([]);
    const [recent, setRecent] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [isFocused, setIsFocused] = useState(false);
    const searchInputRef = useRef<TextInput>(null);

    const searchPlaceholder = useTypewriter([
        'Search classes...',
        'Find subjects...',
        'Search by title...'
    ], 50, 30, 2000);

    useEffect(() => {
        setTimeout(() => {
            searchInputRef.current?.focus();
        }, 100);
    }, []);

    useEffect(() => {
        (async () => {
            try {
                const data = await classService.listForTeacher();
                setClasses(data || []);
            } catch { } finally { setLoading(false); }
        })();
        try {
            const stored = '[]';
            setRecent(JSON.parse(stored));
        } catch { }
    }, []);

    const saveRecent = useCallback((term: string) => {
        setRecent(prev => {
            const updated = [term, ...prev.filter(r => r !== term)].slice(0, 5);
            try { } catch { }
            return updated;
        });
    }, []);

    const clearRecent = () => setRecent([]);

    const filtered = classes.filter(cls => {
        if (!query.trim()) return false;
        const name = cls.subjects?.class_name || cls.subjects?.name || cls.name || '';
        const section = cls.section || '';
        return name.toLowerCase().includes(query.toLowerCase()) || section.toLowerCase().includes(query.toLowerCase());
    });

    const handleSelect = (cls: any) => {
        saveRecent(query || cls.subjects?.class_name || cls.subjects?.name || cls.name || 'Untitled Class');
        const name = cls.subjects?.class_name || cls.subjects?.name || cls.name || 'Untitled Class';
        navigation.navigate('ClassView', { classId: cls.subject_id || cls.subjects?.id || cls.id, className: name });
    };

    const handleRecentTap = (term: string) => {
        setQuery(term);
        saveRecent(term);
    };

    return (
        <View style={[styles.container, { backgroundColor: c.bg, paddingTop: insets.top }]}>
            <View style={[neuRaised(isDark, 12), { flexDirection: 'row', alignItems: 'center', margin: spacing.md, marginBottom: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, ...(isDesktop ? { width: '100%', maxWidth: 1000, alignSelf: 'center' } : {}) }]}>
                <SelauraLogo size={40} />
                <Text style={{ fontSize: 18, fontWeight: '700', color: c.primary, letterSpacing: -0.3, marginLeft: spacing.sm }}>Search</Text>
                <View style={{ flex: 1 }} />
                <TouchableOpacity onPress={() => navigation.goBack()} style={[neuInset(isDark, 10), { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }]}>
                    <X size={18} color={c.secondary} />
                </TouchableOpacity>
            </View>

            <View style={[neuInset(isDark, 12), { marginHorizontal: spacing.md, marginBottom: spacing.md, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', ...(isDesktop ? { width: '100%', maxWidth: 968, alignSelf: 'center' } : {}) }]}>
                <Search size={18} color={c.secondary} />
                <TextInput
                    ref={searchInputRef}
                    onFocus={() => setIsFocused(true)}
                    onBlur={() => setIsFocused(false)}
                    style={{ flex: 1, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, fontSize: 15, color: c.onSurface }}
                    placeholder={isFocused ? ' ' : searchPlaceholder + '|'}
                    placeholderTextColor={c.secondary}
                    value={query}
                    onChangeText={setQuery}
                    autoFocus
                />
                {query ? (
                    <TouchableOpacity onPress={() => setQuery('')}>
                        <X size={16} color={c.secondary} />
                    </TouchableOpacity>
                ) : null}
            </View>

            <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.md, paddingBottom: spacing['3xl'] + insets.bottom, ...(isDesktop ? { width: '100%', maxWidth: 1000, alignSelf: 'center' as const } : {}) }}>
                {query ? (
                    loading ? (
                        <View style={[neuInset(isDark, 12), { padding: spacing.xl, alignItems: 'center' }]}>
                            <Text style={{ color: c.secondary, fontSize: 14 }}>Searching classes...</Text>
                        </View>
                    ) : filtered.length === 0 ? (
                        <View style={[neuInset(isDark, 12), { padding: spacing.xl, alignItems: 'center' }]}>
                            <Text style={{ color: c.secondary, fontSize: 14 }}>No results for "{query}"</Text>
                        </View>
                    ) : (
                        filtered.map(cls => {
                            const name = cls.subjects?.class_name || cls.subjects?.name || cls.name || 'Untitled Class';
                            return (
                                <TouchableOpacity
                                    key={cls.id}
                                    activeOpacity={1}
                                    onPress={() => handleSelect(cls)}
                                    style={[neuRaised(isDark, 12), { padding: spacing.md, marginBottom: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.md }]}
                                >
                                    <View style={[neuInset(isDark, 10), { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }]}>
                                        <BookOpen size={18} color={c.primary} />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={{ fontSize: 14, fontWeight: '600', color: c.onSurface }}>{name}</Text>
                                        {cls.section && <Text style={{ fontSize: 12, color: c.secondary, marginTop: 1 }}>{cls.section}</Text>}
                                    </View>
                                </TouchableOpacity>
                            );
                        })
                    )
                ) : (
                    <>
                        {recent.length > 0 && (
                            <View style={[neuRaised(isDark, 12), { padding: spacing.md, marginBottom: spacing.md }]}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm }}>
                                    <Text style={{ fontSize: 14, fontWeight: '700', color: c.onSurface }}>Recent Searches</Text>
                                    <TouchableOpacity onPress={clearRecent}><Text style={{ fontSize: 12, color: c.primary }}>Clear</Text></TouchableOpacity>
                                </View>
                                {recent.map((term, i) => (
                                    <TouchableOpacity key={i} onPress={() => handleRecentTap(term)} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs }}>
                                        <Clock size={14} color={c.secondary} />
                                        <Text style={{ fontSize: 13, color: c.onSurface }}>{term}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        )}
                        <View style={[neuInset(isDark, 12), { padding: spacing.xl, alignItems: 'center' }]}>
                            <Search size={24} color={c.secondary} />
                            <Text style={{ color: c.secondary, fontSize: 14, marginTop: spacing.sm }}>Type to search classes</Text>
                        </View>
                    </>
                )}
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, overflow: 'hidden' },
});
