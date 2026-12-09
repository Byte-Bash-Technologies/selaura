import { usePagerResize } from '../../hooks/usePagerResize';
import React, { useState, useCallback, useEffect, useRef } from 'react';
import { View, Text, ScrollView, RefreshControl, TouchableOpacity, ImageBackground, Animated, Dimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { CaretRight, CheckCircle, Desktop, ListChecks, Trophy } from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised, neuInset } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import { dsaService, DsaCourse, ChapterProgress, DsaProgressSummary } from '../services/dsa';
import * as Haptics from 'expo-haptics';
import { LoadingView } from '../../components/ui/StateViews';
import { NeuInlineTabBar, useBottomSpacing } from '../../components/ui/NeuTabBar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore } from '../../stores/authStore';
import { useIsWebWide } from '../../hooks/useIsWebWide';
import { CodingTab, tabFromParams } from '../constants';
import { courseLabel } from '../utils';
import { HeroStats } from '../components/HeroStats';
import { Overview } from '../tabs/Overview';
import { Problems } from '../tabs/Problems';
import { Contests } from '../tabs/Contests';
import { Practice } from '../tabs/Practice';
import { Playground } from '../tabs/Playground';
import { styles } from '../styles';

const CODING_MOBILE_TABS = [
    { id: 'problems', label: 'Problems', icon: ListChecks },
    { id: 'contests', label: 'Contests', icon: Trophy },
];

export const CourseScreen = ({ navigation, route }: { navigation: any; route?: any }) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const insets = useSafeAreaInsets();
    const isWebWide = useIsWebWide();
    const { bottomSpacing } = useBottomSpacing();

    const user = useAuthStore((s) => s.user);

    const [allCourses, setAllCourses] = useState<DsaCourse[]>([]);
    const [course, setCourse] = useState<DsaCourse | null>(null);
    const [chaptersByCourse, setChaptersByCourse] = useState<Record<string, ChapterProgress[]>>({});
    const [summary, setSummary] = useState<DsaProgressSummary | null>(null);
    const scrollViewRef = useRef<ScrollView>(null);
    const isProgrammaticScroll = useRef(false);
    const [pageWidth, setPageWidth] = useState(Dimensions.get('window').width);
    const pagerResizing = usePagerResize(scrollViewRef, pageWidth, allCourses.findIndex(item => item.id === course?.id));
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [activeWebTab, setActiveWebTab] = useState<CodingTab>(
        () => tabFromParams(route?.params?.section) ?? (isWebWide ? 'overview' : 'problems'),
    );
    const routeSection = tabFromParams(route?.params?.section);

    // Deep links / browser back-forward change the `section` param — keep the
    // rail and content in sync without remounting the screen.
    useEffect(() => {
        if (routeSection && routeSection !== activeWebTab) {
            setActiveWebTab(routeSection);
        }
    }, [routeSection, activeWebTab]);

    // Selecting a section also reflects in the URL (`/dsa/problems`, ...).
    const selectWebTab = useCallback((key: CodingTab) => {
        setActiveWebTab(key);
        navigation.setParams?.({ section: key });
    }, [navigation]);
    // True once the first payload has rendered — later focus events refresh
    // silently in the background instead of flashing the full loader.
    const hasDataRef = useRef(false);
    const requestIdRef = useRef(0);

    const fetchData = useCallback(async (selectedId?: string, opts?: { force?: boolean; silent?: boolean }) => {
        const silent = opts?.silent && hasDataRef.current;
        if (!silent && !hasDataRef.current) setLoading(true);
        const requestId = ++requestIdRef.current;
        try {
            // Single bulk call (cached ~30s): courses + chapter progress +
            // summary. Falls back to the legacy fan-out on old backends.
            const overview = await dsaService.getOverview(opts?.force);
            if (requestId !== requestIdRef.current) return;
            const courses = overview.courses;
            if (courses.length > 0) {
                setAllCourses(courses);
                setCourse(prev => {
                    const idToUse = selectedId || prev?.id;
                    return (idToUse ? courses.find(c => c.id === idToUse) : null) || courses[0];
                });

                const chaptersMap: Record<string, ChapterProgress[]> = {};
                courses.forEach((c) => {
                    chaptersMap[c.id] = [...(overview.chaptersByCourse[c.id] ?? [])].sort((a, b) => a.sort_order - b.sort_order);
                });
                setChaptersByCourse(chaptersMap);
                setSummary(overview.summary);
                hasDataRef.current = true;
            }
        } catch (error) {
            console.error('Error fetching DSA course config', error);
        } finally {
            if (requestId === requestIdRef.current) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    }, []);

    // Stale-while-revalidate: cached overview renders instantly; refetch in
    // the background without blocking the UI. Only the very first visit
    // shows the full-screen loader.
    useFocusEffect(useCallback(() => {
        if (hasDataRef.current) {
            fetchData(undefined, { silent: true });
        } else {
            fetchData();
        }
    }, [fetchData]));

    const onRefresh = () => {
        setRefreshing(true);
        fetchData(course?.id, { force: true });
    };

    const scrollX = useRef(new Animated.Value(0)).current;

    if (loading) return <LoadingView message="Loading DSA Curriculum..." />;
    if (!user?.institution_id) return (
        <View style={[styles.container, { backgroundColor: c.bg, justifyContent: 'center', alignItems: 'center', padding: spacing.xl }]}>
            <Text style={{ color: c.onSurface, fontFamily: 'Outfit-Bold', fontSize: 17, textAlign: 'center' }}>DSA is not available</Text>
            <Text style={{ color: c.secondary, fontFamily: 'Outfit-Regular', fontSize: 13, textAlign: 'center', marginTop: spacing.sm }}>
                Only students within an institution can access DSA practice.
            </Text>
        </View>
    );
    if (!course) return (
        <View style={[styles.container, { backgroundColor: c.bg, justifyContent: 'center', alignItems: 'center' }]}>
            <Text style={{ color: c.onSurface }}>No DSA Course available</Text>
        </View>
    );

    const activeChapters = chaptersByCourse[course.id] || [];
    const activeMobileTab = activeWebTab === 'contests' ? 'contests' : 'problems';
    const totalProblems = activeChapters.reduce((a, ch) => a + ch.total_problems, 0);
    const overallPct = totalProblems > 0 && summary
        ? Math.min(100, Math.round((summary.problems_solved / totalProblems) * 100))
        : 0;

    const openChapter = (chapter: ChapterProgress) => {
        navigation.navigate('DSALevel', { chapterId: chapter.id, chapterTitle: chapter.title, courseSlug: course.slug });
    };

    const renderTabContent = () => {
        switch (activeWebTab) {
            case 'overview':
                return (
                    <Overview
                        isDark={isDark}
                        c={c}
                        courses={allCourses}
                        course={course}
                        chapters={activeChapters}
                        onSelectCourse={setCourse}
                        onViewAll={() => selectWebTab('problems')}
                        onOpenChapter={openChapter}
                    />
                );
            case 'problems':
                return (
                    <Problems
                        isDark={isDark}
                        c={c}
                        courses={allCourses}
                        course={course}
                        chapters={activeChapters}
                        onSelectCourse={setCourse}
                        onOpenChapter={openChapter}
                    />
                );
            case 'contests':
                return <Contests isDark={isDark} c={c} navigation={navigation} />;
            case 'practice':
                return <Practice isDark={isDark} c={c} />;
            case 'playground':
                return <Playground isDark={isDark} c={c} />;
        }
    };

    return (
        isWebWide ? (
            <View style={[styles.desktopContainer, { backgroundColor: isDark ? c.bg : '#F0F9F8' }]}>
                <StatusBar style={isDark ? 'light' : 'dark'} />
                <View style={styles.desktopBody}>
                    <ScrollView
                        style={styles.desktopScroll}
                        contentContainerStyle={styles.desktopScrollContent}
                        showsVerticalScrollIndicator={false}
                        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />}
                    >
                        {/* Hero + Stats — overview only */}
                        {activeWebTab === 'overview' && (
                            <HeroStats
                                isDark={isDark}
                                c={c}
                                summary={summary}
                                overallPct={overallPct}
                                onStart={() => {
                                    const first = activeChapters[0];
                                    if (first) openChapter(first);
                                }}
                            />
                        )}

                        {/* ── Active section content ── */}
                        <View style={styles.desktopSectionContent}>
                            {renderTabContent()}
                        </View>
                    </ScrollView>
                </View>
            </View>
        ) : (
        <View style={[styles.container, { backgroundColor: c.bg }]} onLayout={(e) => { const w = e.nativeEvent.layout.width; if (Math.abs(w - pageWidth) > 1) setPageWidth(w); }}>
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
                    <View style={{ flex: 1, height: 48, justifyContent: 'center', paddingLeft: spacing.xs }}>
                        {allCourses.length > 0 ? allCourses.map((cItem, i) => {
                            const inputRange = [
                                (i - 1) * pageWidth,
                                i * pageWidth,
                                (i + 1) * pageWidth
                            ];
                            const opacity = scrollX.interpolate({
                                inputRange,
                                outputRange: [0, 1, 0],
                                extrapolate: 'clamp',
                            });
                            const translateXAnim = scrollX.interpolate({
                                inputRange,
                                outputRange: [pageWidth / 2, 0, -pageWidth / 2],
                                extrapolate: 'clamp',
                            });
                            return (
                                <Animated.View pointerEvents="none" key={cItem.id} style={{ position: 'absolute', top: 0, left: 0, right: 0, opacity, transform: [{ translateX: translateXAnim }] }}>
                                    <Text style={{ fontSize: 24, fontFamily: 'Outfit-Bold', color: isDark ? c.onSurface : '#ffffff', letterSpacing: -0.5 }} numberOfLines={1}>{cItem.title}</Text>
<Text style={{ fontSize: 13, fontFamily: 'Outfit-Regular', color: isDark ? c.secondary : 'rgba(255,255,255,0.9)', marginTop: 2 }} numberOfLines={1}>
{summary ? `${summary.best_language?.points ?? 0} pts${summary.best_language?.name ? ` (${summary.best_language.name})` : ''} · best ${summary.highest_score} · ${summary.problems_solved} solved` : 'DSA Curriculum'}
                                    </Text>
                                </Animated.View>
                            );
                        }) : (
                            <View>
                                <Text style={{ fontSize: 24, fontFamily: 'Outfit-Bold', color: isDark ? c.onSurface : '#ffffff', letterSpacing: -0.5 }} numberOfLines={1}>{course.title}</Text>
                                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Regular', color: isDark ? c.secondary : 'rgba(255,255,255,0.9)', marginTop: 2 }} numberOfLines={1}>
                                    {summary ? `${summary.total_points} pts · ${summary.problems_solved} solved` : 'DSA Curriculum'}
                                </Text>
                            </View>
                        )}
                    
                    </View>
                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => {
                            Haptics.selectionAsync();
                            selectWebTab('contests');
                        }}
                        style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.25)', borderRadius: 100, borderWidth: 1, borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.4)' }}
                    >
                        <Trophy size={17} color={isDark ? c.onSurface : '#ffffff'} weight="fill" />
                    </TouchableOpacity>
                    <View style={{ paddingHorizontal: 12, paddingVertical: 6, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.25)', borderRadius: 100, flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.4)' }}>
                        <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: isDark ? c.onSurface : '#ffffff' }}>⭐ {summary?.total_points || 0}</Text>
                    </View>
                </View>
            </ImageBackground>

            {activeMobileTab === 'contests' ? (
                <ScrollView
                    contentContainerStyle={{
                        padding: spacing.xl,
                        paddingBottom: bottomSpacing + spacing.xl,
                    }}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />}
                >
                    <Contests isDark={isDark} c={c} navigation={navigation} />
                </ScrollView>
            ) : (
            <>
            {allCourses.length >= 1 && (
                <View style={{ marginTop: spacing.lg, marginBottom: spacing.sm, zIndex: 10 }}>
                    <ScrollView 
                        horizontal 
                        showsHorizontalScrollIndicator={false} 
                        contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.xl }}
                    >
                        {allCourses.map(courseItem => {
                            const isSelected = courseItem.id === course.id;
                            return (
                                <TouchableOpacity
                                    key={courseItem.id}
                                    activeOpacity={0.8}
                                    onPress={() => {
                                        if (!isSelected) {
                                            Haptics.selectionAsync();
                                            setCourse(courseItem);
                                            const idx = allCourses.findIndex(c => c.id === courseItem.id);
                                            isProgrammaticScroll.current = true;
                                            scrollViewRef.current?.scrollTo({ x: idx * pageWidth, animated: true });
                                            setTimeout(() => { isProgrammaticScroll.current = false; }, 300);
                                        }
                                    }}
                                    style={[
                                        isSelected ? neuSilkyRaised(isDark, 100) : neuInset(isDark, 100),
                                        { paddingHorizontal: spacing.xl, paddingVertical: 12, borderRadius: 100 }
                                    ]}
                                >
                                    <Text
                                        style={{
                                            fontSize: 14,
                                            fontFamily: isSelected ? 'Outfit-Bold' : 'Outfit-Medium',
                                            color: isSelected ? c.primary : c.onSurfaceVariant,
                                            letterSpacing: 0.2,
                                        }}
                                    >
                                        {courseLabel(courseItem)}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </ScrollView>
                </View>
            )}

            <Animated.ScrollView
                ref={scrollViewRef as any}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                scrollEventThrottle={16}
                style={{ flex: 1, width: '100%' }}
                onScroll={Animated.event(
                    [{ nativeEvent: { contentOffset: { x: scrollX } } }],
                    { 
                        useNativeDriver: true,
                        listener: (e: any) => {
                            if (isProgrammaticScroll.current || pagerResizing.current) return;
                            const offsetX = e.nativeEvent.contentOffset.x;
                            const idx = Math.round(offsetX / pageWidth);
                            if (idx >= 0 && idx < allCourses.length) {
                                const newCourse = allCourses[idx];
                                if (newCourse.id !== course.id) {
                                    setCourse(newCourse);
                                }
                            }
                        }
                    }
                )}
            >
                {allCourses.map((cItem) => {
                    const courseChapters = chaptersByCourse[cItem.id] || [];
                    return (
                        <View key={cItem.id} style={{ width: pageWidth, flex: 1 }}>
                            <ScrollView
                                contentContainerStyle={{ padding: spacing.xl, paddingBottom: bottomSpacing + spacing.xl, gap: spacing.md, width: '100%', maxWidth: 1120, alignSelf: 'center' }}
                                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />}
                            >
                                <Text style={{ fontSize: 13, textTransform: 'uppercase', letterSpacing: 1, color: c.secondary, fontFamily: 'Outfit-Bold', marginBottom: spacing.xs }}>
                                    Curriculum Map
                                </Text>

                                {courseChapters.map((chapter) => {
                                    const isCompleted = chapter.total_problems > 0 && chapter.solved_problems === chapter.total_problems;
                                    const valPct = chapter.progress_pct || 0;

                                    return (
                                        <TouchableOpacity
                                            key={chapter.id}
                                            style={[neuSilkyRaised(isDark, 20), { padding: spacing.lg }]}
                                            activeOpacity={0.8}
                                            onPress={() => {
                                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                                navigation.navigate('DSALevel', { 
                                                    chapterId: chapter.id, 
                                                    chapterTitle: chapter.title,
                                                    courseSlug: cItem.slug
                                                });
                                            }}
                                        >
                                            <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
                                                <View style={[neuInset(isDark, 12), { width: 42, height: 42, flexShrink: 0, alignItems: 'center', justifyContent: 'center' }]}> 
                                                    {isCompleted ? (
                                                        <CheckCircle size={20} color={c.success} weight="fill" />
                                                    ) : (
                                                        <Desktop size={20} color={c.primary} />
                                                    )}
                                                </View>
                                                <View style={{ flex: 1, minWidth: 0 }}>
                                                    <Text numberOfLines={2} ellipsizeMode="tail" style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: c.onSurface, marginBottom: 2 }}>{chapter.title}</Text>
                                                    <Text style={{ fontSize: 12, fontFamily: 'Outfit-Regular', color: c.secondary }}>
                                                        {chapter.solved_problems} / {chapter.total_problems} Solved
                                                    </Text>
                                                </View>
                                                <View style={[neuInset(isDark, 999), { width: 28, height: 28, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: 14 }]}> 
                                                    <CaretRight size={14} color={c.secondary} weight="bold" />
                                                </View>
                                            </View>

                                            <View style={{ height: 6, backgroundColor: c.outlineVariant, borderRadius: 3, marginTop: spacing.md, overflow: 'hidden' }}>
                                                <View style={{ width: `${valPct}%`, height: '100%', backgroundColor: isCompleted ? c.success : c.primary, borderRadius: 3 }} />
                                            </View>
                                        </TouchableOpacity>
                                    );
                                })}
                            </ScrollView>
                        </View>
                    );
                })}
            </Animated.ScrollView>
            </>
            )}
            <NeuInlineTabBar
                tabs={CODING_MOBILE_TABS}
                activeTab={activeMobileTab}
                onTabChange={(tab) => selectWebTab(tab as CodingTab)}
            />
        </View>
        )
    );
};
