// class inside nav for studnet side maybe in teacehr side too 
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, Modal, FlatList, ImageBackground, Platform, ScrollView, TextInput, useWindowDimensions
} from 'react-native';
import Reanimated, { FadeInRight, FadeInLeft, FadeOutRight, FadeOutLeft } from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme/ThemeContext';

const bannerBg = require('../../../assets/prof_banner_bg.png');
const topHeaderBg = require('../../../assets/header-bg.png');
import { useNeuColors, neuRaised, neuInset, neuSilkyRaised } from '../../theme/neuTheme';
import { useAuthStore } from '../../stores/authStore';
import { classService } from '../../services/dataService';
import { StreamTab } from './tabs/StreamTab';
import { AssessmentsTab } from './tabs/AssessmentsTab';
import { AssignmentsTab } from './tabs/AssignmentsTab';
import { ChatTab } from './tabs/ChatTab';
import { ExamModeTab } from './tabs/ExamModeTab';
import { StudentExamModeScreen } from '../student/StudentExamModeScreen';
import { SelauraAvatar } from '../../components/ui/SelauraAvatar';
import { NeuInlineTabBar } from '../../components/ui/NeuTabBar';
import { ClassDesktopNav } from '../../components/nav/ClassDesktopNav';
import { ClassSwitcherModal } from '../../components/ui/ClassSwitcherModal';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { spacing } from '../../theme/tokens';
import {
    Megaphone, NotePencil, FileText, ArrowLeft, GearSix, CaretDown, GraduationCap,
    ChatCircle, Brain, MagnifyingGlass, BookOpen, Faders, ClipboardText
} from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';
import type { Class } from '../../types';
import { StudentFeedbackTab } from '../../feedback/StudentFeedbackTab';


import { TeacherClassViewScreen } from '../teacher/TeacherClassViewScreen';

const tabs = [
    { id: 'stream' as const, label: 'Stream', icon: Megaphone },
    { id: 'assignments' as const, label: 'Work', icon: FileText },
    { id: 'assessments' as const, label: 'Tests', icon: BookOpen },
    // { id: 'chat' as const, label: 'Chat', icon: ChatCircle },
    { id: 'exam' as const, label: 'Exam', icon: Brain },
    { id: 'feedback' as const, label: 'Feedback', icon: ClipboardText },
];

export const ClassViewScreen: React.FC<{ route: any; navigation: any }> = ({ route, navigation }) => {
    const { classId, className } = route.params;
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const { user } = useAuthStore();
    const insets = useSafeAreaInsets();
    const { isDesktop } = useResponsiveLayout();

    const isTeacher = user?.role === 'teacher' || user?.role === 'admin' || user?.role === 'institution';

    if (isTeacher) {
        return <TeacherClassViewScreen route={route} navigation={navigation} />;
    }

    // The URL tab is `tab`; `initialTab` is kept for existing in-app callers.
    const requestedTab = route.params?.tab || route.params?.initialTab;
    const [activeTab, setActiveTab] = useState<'stream' | 'assignments' | 'assessments' | 'exam' | 'feedback'>(() => {
        if (requestedTab && tabs.some(t => t.id === requestedTab)) {
            return requestedTab;
        }
        return route.params?.openAssessment ? 'assessments' : 'stream';
    });
    const scrollViewRef = useRef<ScrollView>(null);
    const isProgrammaticScroll = useRef(false);
    const slideDirection = useRef<'left' | 'right'>('right');
    const { width: windowWidth } = useWindowDimensions();
    const [pageWidth, setPageWidth] = useState(windowWidth);
    const [pendingGenerate, setPendingGenerate] = useState(!!route.params?.openAssessment);
    const [examSearchQuery, setExamSearchQuery] = useState('');
    const [showChatSearch, setShowChatSearch] = useState(false);
    const [showClassList, setShowClassList] = useState(false);
    const [allClasses, setAllClasses] = useState<Class[]>([]);
    const [loadingClasses, setLoadingClasses] = useState(false);

    const loadClasses = useCallback(async () => {
        if (allClasses.length > 0) return;
        setLoadingClasses(true);
        try {
            const data = await (isTeacher ? classService.listForTeacher() : classService.listForStudent());
            setAllClasses(data || []);
        } catch { /* ignore */ } finally { setLoadingClasses(false); }
    }, [isTeacher, allClasses.length]);

    // Loading the class list eagerly made merely opening a class cost an extra
    // request. It is only needed by the switch-class sheet, so fetch it when
    // that sheet is actually opened.
    const openClassList = useCallback(() => {
        setShowClassList(true);
        loadClasses();
    }, [loadClasses]);

    useEffect(() => { if (pendingGenerate) setPendingGenerate(false); }, []);

    useEffect(() => {
        const nextTab = route.params?.tab || route.params?.initialTab;
        if (nextTab && tabs.some(t => t.id === nextTab)) {
            setActiveTab(nextTab);
        }
    }, [route.params?.tab, route.params?.initialTab]);

    // Keep the browser URL in sync with the visible class tab.
    useEffect(() => {
        if (route.params?.tab !== activeTab) {
            navigation.setParams({ tab: activeTab });
        }
    }, [activeTab, navigation, route.params?.tab]);

    useEffect(() => {
        if (route.params?.openClassList) {
            openClassList();
            navigation.setParams({ openClassList: false });
        }
    }, [route.params?.openClassList, openClassList, navigation]);

    const switchClass = (cls: any) => {
        setShowClassList(false);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        const newName = cls.subjects?.class_name || cls.subjects?.name || cls.name || 'Untitled Class';
        navigation.replace('ClassView', { classId: cls.subject_id || cls.id, className: newName, tab: activeTab });
    };


    const currentClass = allClasses.find((cls: any) => (cls.subject_id || cls.id) === classId) as any;
    const professorName = isTeacher
        ? (user?.full_name || 'Teacher')
        : (currentClass?.subjects?.teachers?.[0]?.users?.full_name || currentClass?.subjects?.teacher?.full_name || currentClass?.teacher?.full_name || currentClass?.teacher_name || 'Your Professor');
    const avatarIndex = currentClass?.subjects?.teachers?.[0]?.users?.avatar || currentClass?.subjects?.teacher?.avatar || currentClass?.teacher?.avatar || 4;

    const safeHeaderPaddingTop = Math.max(insets.top, Platform.OS === 'ios' ? 44 : 20) + spacing.xs;

    const selectTab = (id: typeof activeTab) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        const index = tabs.findIndex(t => t.id === id);
        const oldIndex = tabs.findIndex(t => t.id === activeTab);
        slideDirection.current = index > oldIndex ? 'right' : 'left';
        setActiveTab(id as typeof activeTab);
        if (!isDesktop && scrollViewRef.current) {
            isProgrammaticScroll.current = true;
            scrollViewRef.current.scrollTo({ x: index * pageWidth, animated: true });
            setTimeout(() => { isProgrammaticScroll.current = false; }, 500);
        }
    };

    const renderTabContent = (tabId: string) => {
        switch (tabId) {
            case 'stream':
                return <StreamTab classId={classId} className={className} teacherAvatar={avatarIndex} />;
            case 'assignments':
                return (
                    <AssignmentsTab
                        classId={classId}
                        className={className}
                        navigation={navigation}
                    />
                );
            case 'assessments':
                return <AssessmentsTab classId={classId} navigation={navigation} autoGenerate={pendingGenerate} />;
            case 'exam':
                return <StudentExamModeScreen classId={classId} isInsideClass={true} />;
            case 'feedback':
                return <StudentFeedbackTab classId={classId} />;
            default:
                return null;
        }
    };

    const isDesktopPage = isDesktop && (activeTab === 'assignments' || activeTab === 'stream' || activeTab === 'exam' || activeTab === 'feedback');

    return (
        <View style={[styles.container, { backgroundColor: c.bg, overflow: 'hidden' }, isDesktop && { flexDirection: 'row' }]}>
            {isDesktop && (
                <ClassDesktopNav
                    className={className}
                    items={tabs.map(t => ({
                        id: t.id,
                        label: t.label,
                        icon: t.icon,
                    }))}
                    activeId={activeTab}
                    onSelect={selectTab}
                    onBack={() => {
                        if (isTeacher) {
                            navigation.navigate('TeacherMain', { screen: 'MyClasses' });
                        } else {
                            navigation.popTo('StudentMain', { screen: 'MyClasses' });
                        }
                    }}
                    onOpenClasses={openClassList}
                    actions={[
                        {
                            label: 'Class Settings',
                            icon: GearSix,
                            onPress: () => navigation.navigate('ClassSettings', { classId, className }),
                        },
                    ]}
                />
            )}
            <View
                style={[
                    { flex: 1, overflow: 'hidden' },
                    isDesktop && [
                        styles.desktopContentShell,
                        {
                            backgroundColor: c.surface,
                            borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(30,140,129,0.2)',
                            shadowColor: isDark ? '#000000' : '#0F766E',
                            shadowOpacity: isDark ? 0.5 : 0.18,
                            boxShadow: isDark
                                ? '0 24px 64px rgba(0,0,0,0.55)'
                                : '0 24px 64px rgba(15,118,110,0.18)',
                        } as any,
                    ],
                ]}
            >
            {!isDesktopPage && (
            <ImageBackground
                source={topHeaderBg}
                style={[styles.newHeader, { paddingTop: safeHeaderPaddingTop }]}
                imageStyle={{ opacity: isDark ? 0.15 : 0.4, resizeMode: 'cover', transform: [{ scale: 1.25 }] }}
            >
                {!isDesktop && (
                <View style={styles.headerControlsRow}>
                    <TouchableOpacity
                        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); navigation.goBack(); }}
                        style={[styles.circleActionBtn, { backgroundColor: isDark ? 'rgba(255,255,255,0.15)' : '#ffffff' }]}
                    >
                        <ArrowLeft size={18} color={isDark ? '#ffffff' : '#000000'} weight="bold" />
                    </TouchableOpacity>

                    <TouchableOpacity
                        activeOpacity={1}
                        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); openClassList(); }}
                        style={[styles.classSelectorBtn, { backgroundColor: isDark ? 'rgba(255,255,255,0.15)' : '#ffffff' }]}
                    >
                        <GraduationCap size={16} color={isDark ? '#ffffff' : '#000000'} weight="bold" />
                        <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: isDark ? '#ffffff' : '#000000' }} numberOfLines={1}>{className}</Text>
                        <CaretDown size={12} color={isDark ? '#ffffff' : '#000000'} weight="bold" />
                    </TouchableOpacity>

                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>

                        <TouchableOpacity
                            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); navigation.navigate('ClassSettings', { classId, className }); }}
                            style={[styles.circleActionBtn, { backgroundColor: isDark ? 'rgba(255,255,255,0.15)' : '#ffffff' }]}
                        >
                            <GearSix size={18} color={isDark ? '#ffffff' : '#000000'} weight="bold" />
                        </TouchableOpacity>
                    </View>
                </View>
                )}

                <View style={styles.professorSection}>
                    <View style={styles.profTextContainer}>
                        <Text style={[styles.profLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>{currentClass?.teacher?.name || 'Class Overview'}</Text>
                        <View style={{ position: 'relative', justifyContent: 'center' }}>
                            <Text style={[styles.profName, { opacity: 0 }]}>
                                {tabs.find(t => t.id === activeTab)?.label || 'Stream'}
                            </Text>
                            <Reanimated.Text
                                key={activeTab}
                                entering={
                                    slideDirection.current === 'right'
                                        ? FadeInLeft.duration(300).springify().damping(14).stiffness(150)
                                        : FadeInRight.duration(300).springify().damping(14).stiffness(150)
                                }
                                exiting={
                                    slideDirection.current === 'right'
                                        ? FadeOutRight.duration(200)
                                        : FadeOutLeft.duration(200)
                                }
                                style={[styles.profName, { color: c.onSurface, position: 'absolute' }]}
                            >
                                {tabs.find(t => t.id === activeTab)?.label || 'Stream'}
                            </Reanimated.Text>
                        </View>
                    </View>

                    <View
                        style={[styles.avatarCapsule, { backgroundColor: isDark ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.5)', borderColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.8)', borderWidth: 1, borderRightWidth: 0 }]}
                    >
                        <View style={[styles.avatarCapsuleOverlay]}>
                            <View style={styles.avatarWrapper}>
                                <SelauraAvatar index={avatarIndex} size={48} />
                            </View>
                        </View>
                    </View>
                </View>
            </ImageBackground>
            )}

            <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: isDesktopPage ? 0 : spacing.lg, overflow: 'hidden', zIndex: 10 }} onLayout={(e) => { const w = e.nativeEvent.layout.width; if (Math.abs(w - pageWidth) > 1) setPageWidth(w); }}>

                {isDesktop ? (
                    <View style={{ flex: 1 }}>{renderTabContent(activeTab)}</View>
                ) : (
                    <ScrollView
                        ref={scrollViewRef}
                        horizontal
                        pagingEnabled
                        showsHorizontalScrollIndicator={false}
                        style={{ flex: 1 }}
                        scrollEventThrottle={16}
                        contentOffset={{ x: Math.max(0, tabs.findIndex(t => t.id === (route.params?.tab || route.params?.initialTab || (route.params?.openAssessment ? 'assessments' : 'stream')))) * pageWidth, y: 0 }}
                        onScroll={(e) => {
                            if (isProgrammaticScroll.current) return;
                            const index = Math.round(e.nativeEvent.contentOffset.x / pageWidth);
                            const newTabId = tabs[index]?.id;
                            if (newTabId && activeTab !== newTabId) {
                                const oldIndex = tabs.findIndex(t => t.id === activeTab);
                                const newIndex = tabs.findIndex(t => t.id === newTabId);
                                slideDirection.current = newIndex > oldIndex ? 'right' : 'left';
                                setActiveTab(newTabId as any);
                            }
                        }}
                    >
                        {tabs.map(tab => (
                            <View key={tab.id} style={{ width: pageWidth, flex: 1 }}>
                                {/* Mount only the visible tab. Rendering every
                                    page here made one class open fire the
                                    stream, assignments, assessments and exam
                                    requests at the same time. */}
                                {tab.id === activeTab ? renderTabContent(tab.id) : null}
                            </View>
                        ))}
                    </ScrollView>
                )}
            </View>

            {!isDesktop && (
                <NeuInlineTabBar tabs={tabs} activeTab={activeTab} onTabChange={(id) => selectTab(id as typeof activeTab)} />
            )}

            <ClassSwitcherModal
                visible={showClassList}
                onClose={() => setShowClassList(false)}
                classes={allClasses}
                currentClassId={classId}
                onSelectClass={switchClass}
                loading={loadingClasses}
                onViewAllClasses={() => {
                    setShowClassList(false);
                    if (isTeacher) {
                        navigation.navigate('TeacherMain', { screen: 'MyClasses' });
                    } else {
                        navigation.popTo('StudentMain', { screen: 'MyClasses' });
                    }
                }}
            />
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, overflow: 'hidden' },
    desktopContentShell: {
        marginTop: spacing.lg,
        marginBottom: spacing.lg,
        marginRight: spacing.lg,
        borderRadius: 28,
        borderWidth: 1,
        overflow: 'hidden',
        shadowOffset: { width: 0, height: 18 },
        shadowRadius: 32,
        elevation: 10,
    },
    newHeader: {
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.md,
        paddingBottom: spacing.xl + 8,
        borderBottomLeftRadius: 0,
        borderBottomRightRadius: 0,
        overflow: 'hidden',
    },
    headerControlsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: spacing.md,
        gap: spacing.sm,
    },
    circleActionBtn: {
        backgroundColor: '#ffffff',
        width: 38,
        height: 38,
        borderRadius: 19,
        alignItems: 'center',
        justifyContent: 'center',
    },
    classSelectorBtn: {
        flex: 1,
        height: 38,
        borderRadius: 19,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.xs,
        paddingHorizontal: spacing.md,
    },
    professorSection: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: spacing.md,
    },
    profTextContainer: {
        flex: 1,
        justifyContent: 'center',
    },
    avatarCapsule: {
        height: 60,
        width: 90,
        borderTopLeftRadius: 30,
        borderBottomLeftRadius: 30,
        marginRight: -spacing.lg,
        overflow: 'hidden',
    },
    avatarCapsuleOverlay: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-start',
        paddingLeft: 6,
    },
    profLabel: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    profName: {
        fontSize: 22,
        fontFamily: 'Outfit-Bold',
        marginTop: 2,
    },
    avatarWrapper: {
        borderRadius: 99,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
    },
    iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    classTitleArea: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    title: { fontSize: 17, fontFamily: 'Outfit-Bold' },
    modalOverlay: { flex: 1, justifyContent: 'flex-end' },
    sheetHandle: { width: 36, height: 4, borderRadius: 2, marginBottom: spacing.lg, alignSelf: 'center' },
    sheetTitle: { fontSize: 17, fontFamily: 'Outfit-Bold', marginBottom: spacing.lg },
    classRow: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.md },
    classIcon: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    classRowName: { fontSize: 14, fontFamily: 'Outfit-Bold' },
    classRowSub: { fontSize: 12, fontFamily: 'Outfit-Regular', marginTop: 1 },
    checkDot: { width: 8, height: 8, borderRadius: 4 },
});
