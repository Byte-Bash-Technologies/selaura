import React, { useState, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity, ImageBackground } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { ArrowLeft, CheckCircle, Code, CaretRight, MinusCircle } from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised, neuInset } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import { dsaService, DsaLevel, DsaProblem, ProblemProgress } from '../services/dsa';
import * as Haptics from 'expo-haptics';
import { LoadingView } from '../../components/ui/StateViews';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsWebWide } from '../../hooks/useIsWebWide';
import { CODING_TABS, CodingTab } from '../constants';
import { SectionNav } from '../../components/nav/SectionNav';
import { openCodingSection } from '../utils';

const courseLanguage = (slug?: string) => {
    if (slug === 'python-dsa') return 'Python';
    if (slug === 'javascript-dsa') return 'JavaScript';
    if (slug === 'java-dsa') return 'Java';
    return null;
};

export const LevelScreen = ({ navigation, route }: { navigation: any, route: any }) => {
    const { chapterId, chapterTitle, courseSlug } = route.params;
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const insets = useSafeAreaInsets();
    const isWebWide = useIsWebWide();

    const [levels, setLevels] = useState<DsaLevel[]>([]);
    const [problemsByLevel, setProblemsByLevel] = useState<Record<string, DsaProblem[]>>({});
    const [userProgress, setUserProgress] = useState<Record<string, ProblemProgress>>({});
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const hasDataRef = useRef(false);
    const requestIdRef = useRef(0);

    const fetchData = useCallback(async (opts?: { force?: boolean; silent?: boolean }) => {
        const silent = opts?.silent && hasDataRef.current;
        if (!silent && !hasDataRef.current) setLoading(true);
        const requestId = ++requestIdRef.current;
        try {
            // Single bulk call (cached ~30s): levels + problems + progress.
            // Falls back to the legacy fan-out on old backends.
            const curriculum = await dsaService.getChapterCurriculum(chapterId, opts?.force);
            if (requestId !== requestIdRef.current) return;

            // Build progress dict
            const pDict: Record<string, ProblemProgress> = {};
            curriculum.progress.forEach(p => { pDict[p.problem_id] = p; });
            setUserProgress(pDict);

            setLevels([...curriculum.levels].sort((a, b) => a.sort_order - b.sort_order));
            setProblemsByLevel(curriculum.problemsByLevel);
            hasDataRef.current = true;
        } catch (error) {
            console.error('Error fetching DSA levels config', error);
        } finally {
            if (requestId === requestIdRef.current) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    }, [chapterId]);

    // Stale-while-revalidate: instant render from cache, silent background
    // refresh on refocus so returning from a problem is immediate.
    useFocusEffect(useCallback(() => {
        if (hasDataRef.current) {
            fetchData({ silent: true });
        } else {
            fetchData();
        }
    }, [fetchData]));

    const onRefresh = () => {
        setRefreshing(true);
        fetchData({ force: true });
    };

    if (loading) return <LoadingView message="Loading levels..." />;

    const getDifficultyColor = (diff: string) => {
        if (diff === 'beginner') return '#60A5FA';
        if (diff === 'easy') return '#34D399';
        if (diff === 'intermediate') return '#FBBF24';
        if (diff === 'advanced') return '#F87171';
        return c.secondary;
    };

    const language = courseLanguage(courseSlug);
    const totalProblems = levels.reduce((sum, level) => sum + (problemsByLevel[level.id]?.length ?? 0), 0);
    const solvedProblems = Object.values(userProgress).filter((p) => p.status === 'solved').length;
    const chapterPct = totalProblems > 0 ? Math.min(100, Math.round((solvedProblems / totalProblems) * 100)) : 0;
    const hasProblems = levels.some((level) => (problemsByLevel[level.id]?.length ?? 0) > 0);

    const openSection = (key: CodingTab) => openCodingSection(navigation, key);
    const goBack = () => {
        if (navigation.canGoBack?.()) {
            navigation.goBack();
        } else {
            openSection('problems');
        }
    };

    if (isWebWide) {
        return (
            <View style={[styles.desktopShell, { backgroundColor: isDark ? c.bg : '#F0F9F8' }]}>
                <StatusBar style={isDark ? 'light' : 'dark'} />
                <View style={styles.desktopBody}>
                    <SectionNav
                        items={CODING_TABS}
                        activeKey="problems"
                        onSelect={(key) => openSection(key as CodingTab)}
                    />

                    <ScrollView
                        style={styles.desktopMain}
                        contentContainerStyle={styles.desktopContent}
                        showsVerticalScrollIndicator={false}
                        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />}
                    >
                        <View style={styles.desktopHeader}>
                            <View style={styles.desktopHeaderCopy}>
                                <TouchableOpacity
                                    accessibilityRole="button"
                                    accessibilityLabel="Back to problems"
                                    activeOpacity={0.7}
                                    onPress={goBack}
                                    style={styles.desktopBackRow}
                                >
                                    <ArrowLeft size={16} color={c.onSurfaceVariant} weight="bold" />
                                    <Text style={[styles.desktopBackText, { color: c.onSurfaceVariant }]}>
                                        Back to Problems
                                    </Text>
                                </TouchableOpacity>

                                <Text style={[styles.desktopTitle, { color: c.onSurface }]} numberOfLines={2}>
                                    {chapterTitle}
                                </Text>
                                <Text style={[styles.desktopSubtitle, { color: c.onSurfaceVariant }]}>
                                    {levels.length} {levels.length === 1 ? 'level' : 'levels'} · {totalProblems} problems
                                    {language ? ` · ${language}` : ''}
                                </Text>
                            </View>

                            <View style={[styles.desktopProgressCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant }]}>
                                <View style={styles.desktopProgressTop}>
                                    <Text style={[styles.desktopProgressLabel, { color: c.onSurfaceVariant }]}>
                                        CHAPTER PROGRESS
                                    </Text>
                                    <Text style={[styles.desktopProgressPct, { color: c.primary }]}>
                                        {chapterPct}%
                                    </Text>
                                </View>
                                <View style={[styles.desktopProgressTrack, { backgroundColor: c.outlineVariant }]}>
                                    <View style={[styles.desktopProgressFill, { backgroundColor: c.primary, width: `${chapterPct}%` }]} />
                                </View>
                                <Text style={[styles.desktopProgressMeta, { color: c.onSurfaceVariant }]}>
                                    {solvedProblems} of {totalProblems} problems solved
                                </Text>
                            </View>
                        </View>

                        {!hasProblems ? (
                            <View style={[styles.desktopEmptyCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant }]}>
                                <Code size={26} color={c.secondary} />
                                <Text style={[styles.desktopEmptyTitle, { color: c.onSurface }]}>
                                    No problems in this chapter yet
                                </Text>
                                <Text style={[styles.desktopEmptyText, { color: c.onSurfaceVariant }]}>
                                    Check back soon — new exercises are on the way.
                                </Text>
                            </View>
                        ) : levels.map((level, levelIndex) => {
                            const problems = problemsByLevel[level.id] || [];
                            if (problems.length === 0) return null;

                            const solvedInLevel = problems.filter((p) => userProgress[p.id]?.status === 'solved').length;
                            const levelPct = Math.round((solvedInLevel / problems.length) * 100);
                            const levelDiffColor = getDifficultyColor(level.difficulty);

                            return (
                                <View
                                    key={level.id}
                                    style={[styles.desktopLevelCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant }]}
                                >
                                    <View style={styles.desktopLevelHeader}>
                                        <View style={[styles.desktopLevelIndex, { backgroundColor: isDark ? 'rgba(77,182,172,0.15)' : '#D1FAE5' }]}>
                                            <Text style={[styles.desktopLevelIndexText, { color: c.primary }]}>
                                                {String(levelIndex + 1).padStart(2, '0')}
                                            </Text>
                                        </View>

                                        <View style={styles.desktopLevelCopy}>
                                            <Text style={[styles.desktopLevelTitle, { color: c.onSurface }]} numberOfLines={1}>
                                                {level.title}
                                            </Text>
                                            <View style={styles.desktopLevelMetaRow}>
                                                <Text style={[styles.desktopLevelDiff, { color: levelDiffColor }]}>
                                                    {level.difficulty}
                                                </Text>
                                                <Text style={[styles.desktopLevelMeta, { color: c.onSurfaceVariant }]} numberOfLines={1}>
                                                    · {problems.length} problems{level.description ? ` · ${level.description}` : ''}
                                                </Text>
                                            </View>
                                        </View>

                                        <View style={styles.desktopLevelRight}>
                                            <Text style={[styles.desktopLevelSolved, { color: c.onSurface }]}>
                                                {solvedInLevel}/{problems.length}
                                            </Text>
                                            <Text style={[styles.desktopLevelSolvedLabel, { color: c.onSurfaceVariant }]}>
                                                solved
                                            </Text>
                                            <View style={[styles.desktopLevelBar, { backgroundColor: c.outlineVariant }]}>
                                                <View style={[styles.desktopLevelBarFill, { backgroundColor: levelPct === 100 ? c.success : c.primary, width: `${levelPct}%` }]} />
                                            </View>
                                        </View>
                                    </View>

                                    <View style={[styles.desktopTableHead, { backgroundColor: isDark ? c.surfaceContainer : '#F8FAFC', borderColor: c.outlineVariant }]}>
                                        <Text style={[styles.desktopHeadText, { color: c.onSurfaceVariant, width: 44 }]}>STATUS</Text>
                                        <Text style={[styles.desktopHeadText, { color: c.onSurfaceVariant, flex: 1 }]}>PROBLEM</Text>
                                        <Text style={[styles.desktopHeadText, { color: c.onSurfaceVariant, width: 120 }]}>DIFFICULTY</Text>
                                        <Text style={[styles.desktopHeadText, { color: c.onSurfaceVariant, width: 90, textAlign: 'right' }]}>POINTS</Text>
                                        <View style={{ width: 28 }} />
                                    </View>

                                    {problems.map((prob, problemIndex) => {
                                        const progress = userProgress[prob.id];
                                        const solved = progress?.status === 'solved';
                                        const attempted = progress?.status === 'attempted';
                                        const diffColor = getDifficultyColor(prob.difficulty);
                                        const statusBg = solved
                                            ? (isDark ? 'rgba(16,185,129,0.16)' : '#D1FAE5')
                                            : attempted
                                                ? (isDark ? 'rgba(245,158,11,0.16)' : '#FEF3C7')
                                                : (isDark ? c.surfaceContainer : '#F1F5F9');

                                        return (
                                            <TouchableOpacity
                                                key={prob.id}
                                                accessibilityRole="button"
                                                accessibilityLabel={prob.title}
                                                activeOpacity={0.78}
                                                onPress={() => {
                                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                                    navigation.navigate('DSAProblem', { problemId: prob.id, courseSlug });
                                                }}
                                                style={[
                                                    styles.desktopProblemRow,
                                                    problemIndex < problems.length - 1 && {
                                                        borderBottomWidth: 1,
                                                        borderBottomColor: c.outlineVariant,
                                                    },
                                                ]}
                                            >
                                                <View style={{ width: 44 }}>
                                                    <View style={[styles.desktopStatusIcon, { backgroundColor: statusBg }]}>
                                                        {solved ? (
                                                            <CheckCircle size={18} color="#10B981" weight="fill" />
                                                        ) : attempted ? (
                                                            <MinusCircle size={18} color="#F59E0B" weight="fill" />
                                                        ) : (
                                                            <Code size={16} color={c.onSurfaceVariant} />
                                                        )}
                                                    </View>
                                                </View>

                                                <View style={{ flex: 1, minWidth: 0 }}>
                                                    <Text style={[styles.desktopProblemTitle, { color: c.onSurface }]} numberOfLines={1}>
                                                        {prob.title}
                                                    </Text>
                                                    <Text style={[styles.desktopProblemMeta, { color: c.onSurfaceVariant }]} numberOfLines={1}>
                                                        {solved
                                                            ? 'Solved'
                                                            : attempted
                                                                ? `Attempted · ${progress?.attempt_count ?? 1} ${(progress?.attempt_count ?? 1) === 1 ? 'try' : 'tries'}`
                                                                : 'Not started'}
                                                    </Text>
                                                </View>

                                                <View style={{ width: 120 }}>
                                                    <View style={[styles.desktopDiffPill, { backgroundColor: `${diffColor}18` }]}>
                                                        <Text style={[styles.desktopDiffText, { color: diffColor }]}>
                                                            {prob.difficulty}
                                                        </Text>
                                                    </View>
                                                </View>
                                                <Text style={[styles.desktopPoints, { color: c.onSurfaceVariant, width: 90 }]}>
                                                    {prob.points} PT
                                                </Text>
                                                <View style={{ width: 28, alignItems: 'flex-end' }}>
                                                    <CaretRight size={16} color={c.onSurfaceVariant} weight="bold" />
                                                </View>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                            );
                        })}
                    </ScrollView>
                </View>
            </View>
        );
    }

    return (
        <View style={[styles.container, { backgroundColor: c.bg }]}>
            <StatusBar style={isDark ? "light" : "dark"} backgroundColor="transparent" translucent={true} />

            <ImageBackground
                source={require('../../../assets/header-bg.png')}
                style={{
                    height: 135 + insets.top,
                    paddingTop: insets.top + 32,
                    paddingHorizontal: spacing.xl,
                    borderBottomLeftRadius: 24,
                    borderBottomRightRadius: 24,
                    overflow: 'hidden',
                    backgroundColor: isDark ? c.surface : c.primary,
                }}
                imageStyle={{
                    borderBottomLeftRadius: 24,
                    borderBottomRightRadius: 24,
                    transform: [{ scale: 1.25 }],
                    opacity: isDark ? 0.15 : 1,
                }}
                resizeMode="cover"
            >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                    <TouchableOpacity
                        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); navigation.goBack(); }}
                        style={[neuSilkyRaised(isDark, 22), { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: isDark ? c.surface : '#fff' }]}
                    >
                        <ArrowLeft size={20} color={c.onSurface} weight="bold" />
                    </TouchableOpacity>
                    <View style={{ flex: 1, height: 48, justifyContent: 'center' }}>
                        <Text style={{ fontSize: 24, fontFamily: 'Outfit-Bold', color: isDark ? c.onSurface : '#ffffff', letterSpacing: -0.5 }} numberOfLines={1}>{chapterTitle}</Text>
                        <Text style={{ fontSize: 13, fontFamily: 'Outfit-Regular', color: isDark ? c.secondary : 'rgba(255,255,255,0.9)', marginTop: 2, textTransform: 'uppercase', letterSpacing: 1 }}>CHAPTER</Text>
                    </View>
                </View>
            </ImageBackground>
            
            <ScrollView
                contentContainerStyle={{ padding: spacing.xl, paddingBottom: 100, gap: spacing['2xl'], width: '100%', maxWidth: 1120, alignSelf: 'center' }}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />}
            >
                {levels.map((level) => {
                    const problems = problemsByLevel[level.id] || [];
                    if (problems.length === 0) return null;

                    return (
                        <View key={level.id}>
                            <View style={{ marginBottom: spacing.md, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                                <View>
                                    <Text style={{ fontSize: 18, fontFamily: 'Outfit-Bold', color: c.onSurface }}>{level.title}</Text>
                                    <Text style={{ fontSize: 12, fontFamily: 'Outfit-Regular', color: c.secondary, marginTop: 2, textTransform: 'capitalize' }}>
                                        {level.difficulty}
                                    </Text>
                                </View>
                                <Text style={{ fontSize: 12, fontFamily: 'Outfit-Regular', color: c.secondary }}>
                                    {problems.length} Problems
                                </Text>
                            </View>

                            <View style={{ gap: spacing.sm }}>
                                {problems.map((prob) => {
                                    const progress = userProgress[prob.id];
                                    const solved = progress?.status === 'solved';
                                    const attempted = progress?.status === 'attempted';

                                    return (
                                        <TouchableOpacity
                                            key={prob.id}
                                            style={[neuSilkyRaised(isDark, 16), { padding: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.md }]}
                                            activeOpacity={0.8}
                                            onPress={() => {
                                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                                navigation.navigate('DSAProblem', { problemId: prob.id, courseSlug });
                                            }}
                                        >
                                            <View style={[neuInset(isDark, 10), { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }]}>
                                                {solved ? (
                                                    <CheckCircle size={20} color={c.success} weight="fill" />
                                                ) : attempted ? (
                                                    <MinusCircle size={20} color={'#FBBF24'} weight="fill" />
                                                ) : (
                                                    <Code size={18} color={c.secondary} />
                                                )}
                                            </View>
                                            <View style={{ flex: 1 }}>
                                                <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: c.onSurface }}>{prob.title}</Text>
                                                <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: 4, alignItems: 'center' }}>
                                                    <Text style={{ fontSize: 10, fontFamily: 'Outfit-Bold', color: getDifficultyColor(prob.difficulty), textTransform: 'uppercase' }}>
                                                        {prob.difficulty}
                                                    </Text>
                                                    <Text style={{ fontSize: 10, fontFamily: 'Outfit-Bold', color: c.secondary }}>
                                                        · {prob.points} PT
                                                    </Text>
                                                </View>
                                            </View>
                                            <CaretRight size={16} color={c.secondary} />
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        </View>
                    );
                })}
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },

    // ─── Desktop ─────────────────────────────────────────────────────────────
    desktopShell: { flex: 1 },
    desktopBody: { flex: 1, flexDirection: 'row', minHeight: 0 },
    desktopMain: { flex: 1, minWidth: 0 },
    desktopContent: {
        width: '100%',
        maxWidth: 1440,
        alignSelf: 'center',
        paddingHorizontal: 24,
        paddingTop: 24,
        paddingBottom: 64,
    },
    desktopHeader: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 32,
        marginBottom: 24,
    },
    desktopHeaderCopy: { flex: 1, minWidth: 0 },
    desktopBackRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        alignSelf: 'flex-start',
        paddingVertical: 4,
        cursor: 'pointer',
    },
    desktopBackText: { fontSize: 13, fontFamily: 'Outfit-Bold' },
    desktopTitle: {
        fontSize: 34,
        lineHeight: 40,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.8,
        marginTop: 6,
    },
    desktopSubtitle: {
        fontSize: 14,
        fontFamily: 'Outfit-Regular',
        marginTop: 4,
    },
    desktopProgressCard: {
        width: 300,
        flexShrink: 0,
        padding: 18,
        borderRadius: 18,
        borderWidth: 1,
    },
    desktopProgressTop: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 10,
    },
    desktopProgressLabel: {
        fontSize: 10.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 1.2,
    },
    desktopProgressPct: {
        fontSize: 24,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.5,
    },
    desktopProgressTrack: {
        height: 6,
        borderRadius: 3,
        overflow: 'hidden',
    },
    desktopProgressFill: { height: '100%', borderRadius: 3 },
    desktopProgressMeta: {
        fontSize: 12,
        fontFamily: 'Outfit-Regular',
        marginTop: 8,
    },
    desktopLevelCard: {
        borderRadius: 18,
        borderWidth: 1,
        marginBottom: 18,
        overflow: 'hidden',
    },
    desktopLevelHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        paddingHorizontal: 22,
        paddingVertical: 18,
    },
    desktopLevelIndex: {
        width: 44,
        height: 44,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
    },
    desktopLevelIndexText: { fontSize: 14, fontFamily: 'Outfit-Bold' },
    desktopLevelCopy: { flex: 1, minWidth: 0 },
    desktopLevelTitle: { fontSize: 17, fontFamily: 'Outfit-Bold' },
    desktopLevelMetaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginTop: 3,
    },
    desktopLevelDiff: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        textTransform: 'uppercase',
        letterSpacing: 0.4,
    },
    desktopLevelMeta: { fontSize: 12, fontFamily: 'Outfit-Regular', flex: 1, minWidth: 0 },
    desktopLevelRight: { width: 130, flexShrink: 0, alignItems: 'flex-end' },
    desktopLevelSolved: { fontSize: 15, fontFamily: 'Outfit-Bold' },
    desktopLevelSolvedLabel: { fontSize: 10, fontFamily: 'Outfit-Regular', marginTop: -1 },
    desktopLevelBar: {
        width: '100%',
        height: 4,
        borderRadius: 2,
        overflow: 'hidden',
        marginTop: 6,
    },
    desktopLevelBarFill: { height: '100%', borderRadius: 2 },
    desktopTableHead: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 22,
        paddingVertical: 9,
        borderTopWidth: 1,
        borderBottomWidth: 1,
    },
    desktopHeadText: {
        fontSize: 10,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 1,
    },
    desktopProblemRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 22,
        paddingVertical: 12,
        minHeight: 62,
        cursor: 'pointer',
    },
    desktopStatusIcon: {
        width: 34,
        height: 34,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    desktopProblemTitle: { fontSize: 14, fontFamily: 'Outfit-Bold' },
    desktopProblemMeta: { fontSize: 11.5, fontFamily: 'Outfit-Regular', marginTop: 2 },
    desktopDiffPill: {
        alignSelf: 'flex-start',
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 6,
    },
    desktopDiffText: {
        fontSize: 10,
        fontFamily: 'Outfit-Bold',
        textTransform: 'uppercase',
        letterSpacing: 0.3,
    },
    desktopPoints: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
        textAlign: 'right',
    },
    desktopEmptyCard: {
        borderRadius: 18,
        borderWidth: 1,
        paddingVertical: 56,
        paddingHorizontal: 32,
        alignItems: 'center',
        gap: 8,
    },
    desktopEmptyTitle: { fontSize: 17, fontFamily: 'Outfit-Bold', marginTop: 4 },
    desktopEmptyText: { fontSize: 13, fontFamily: 'Outfit-Regular', textAlign: 'center' },
});
