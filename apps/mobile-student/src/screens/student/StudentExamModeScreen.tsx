import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, ScrollView, RefreshControl,
    Platform, ActivityIndicator, Modal, useWindowDimensions
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
    BookOpen, Lightning, Fire, Sparkle, CalendarBlank, Clock, CaretRight,
    Star, CheckCircle, Warning, DownloadSimple, ShareNetwork, GraduationCap,
    ArrowsClockwise, BookmarkSimple, CaretLeft, Trophy, Check, Lock, Brain, Compass,
    X, MapPin
} from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuRaised } from '../../theme/neuTheme';
import { spacing, borderRadius } from '../../theme/tokens';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { GlassBottomSheet } from '../../components/ui/GlassBottomSheet';
import { examPrepService } from '../../services/dataService';
import type {
    ExamTimetable, ExamPrepTask, StudentExamPreference, LearningPathType, ChapterRevision
} from '../../types';
import { ChapterRevisionModal } from './ChapterRevisionModal';
import { ExamUnitQuizModal } from './ExamUnitQuizModal';
import { RescheduleModal } from './RescheduleModal';
import { useUIStore } from '../../stores/uiStore';
import {
    CurvedPathConnector, JumpAheadModal, getNodeOffset, PulsingCircleWrapper, Duolingo3DButton
} from '../class/tabs/DuolingoPathComponents';
import {
    StudentReadingCharacterIllustration,
    StudentExamQuizCharacterIllustration,
    StudentThinkingCharacterIllustration,
    StudentCelebrationCharacterIllustration
} from '../../components/ui/RoadmapExamIllustrations';

interface StudentExamModeScreenProps {
    classId?: string;
    isInsideClass?: boolean;
}

export const StudentExamModeScreen: React.FC<StudentExamModeScreenProps> = ({
    classId: propClassId,
    isInsideClass = false
}) => {
    const navigation = useNavigation<any>();
    const route = useRoute<any>();
    const insets = useSafeAreaInsets();
    const { isDark, colors } = useTheme();
    const c = useNeuColors(isDark);
    const { showAlert } = useUIStore();
    const { isDesktop } = useResponsiveLayout();

    const effectiveClassId = propClassId || route.params?.classId;

    // Data state
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [activeTimetable, setActiveTimetable] = useState<ExamTimetable | null>(null);
    const [allTimetables, setAllTimetables] = useState<ExamTimetable[]>([]);
    const [tasks, setTasks] = useState<ExamPrepTask[]>([]);
    const [preference, setPreference] = useState<StudentExamPreference | null>(null);
    const [todaysTasks, setTodaysTasks] = useState<ExamPrepTask[]>([]);
    const [overdueTasks, setOverdueTasks] = useState<ExamPrepTask[]>([]);
    const [learningPct, setLearningPct] = useState(0);
    const [revisionPct, setRevisionPct] = useState(0);
    const [totalXp, setTotalXp] = useState(0);
    const [currentStreak, setCurrentStreak] = useState(1);

    // Filter: 'all' | 'bookmarked'
    const [filter, setFilter] = useState<'all' | 'bookmarked'>('all');

    // Modals
    const [showPathModal, setShowPathModal] = useState(false);
    const [showRescheduleModal, setShowRescheduleModal] = useState(false);
    const [selectedChapterRevision, setSelectedChapterRevision] = useState<ChapterRevision | null>(null);
    const [selectedQuizTask, setSelectedQuizTask] = useState<ExamPrepTask | null>(null);
    const [jumpAheadTask, setJumpAheadTask] = useState<ExamPrepTask | null>(null);

    // Duolingo Popover & Hover State
    const [hoveredTaskId, setHoveredTaskId] = useState<string | null>(null);
    const [activePopoverTaskId, setActivePopoverTaskId] = useState<string | null>(null);
    const [hoveredCapstone, setHoveredCapstone] = useState(false);
    const [activePopoverCapstone, setActivePopoverCapstone] = useState(false);

    // Section Slider & Full-Screen Roadmap State
    const { width: windowWidth } = useWindowDimensions();
    const [containerWidth, setContainerWidth] = useState(windowWidth);
    const [activeSectionIndex, setActiveSectionIndex] = useState(0);
    const [isRoadmapFullScreen, setIsRoadmapFullScreen] = useState(false);

    const pagerRef = useRef<ScrollView>(null);
    const menuScrollRef = useRef<ScrollView>(null);
    const roadmapScrollRef = useRef<ScrollView>(null);

    const loadData = async () => {
        try {
            const dashboard = await examPrepService.getStudentDashboard();
            setAllTimetables(dashboard.upcomingExams);

            let active: ExamTimetable | null = null;
            if (effectiveClassId) {
                active = dashboard.upcomingExams.find(e => e.class_id === effectiveClassId) || null;
                if (!active) {
                    const classTimetables = await examPrepService.listTimetables(effectiveClassId);
                    const published = classTimetables.filter(t => t.status === 'published');
                    if (published.length > 0) {
                        active = published[0];
                    }
                }
            }
            if (!active) {
                active = dashboard.activeTimetable || null;
            }

            setActiveTimetable(active);
            setTodaysTasks(dashboard.todaysTasks);
            setOverdueTasks(dashboard.overdueTasks);
            setLearningPct(dashboard.overallLearningProgress);
            setRevisionPct(dashboard.overallRevisionProgress);

            if (active) {
                const ttData = await examPrepService.getTasksForTimetable(active.id);
                setTasks(ttData.tasks);
                setPreference(ttData.preference);

                try {
                    const stats = await examPrepService.getExamStudentStats(active.id);
                    setTotalXp(stats.total_xp || 0);
                    setCurrentStreak(stats.current_streak || 1);
                } catch { }

                // Dynamic progress calculation from tasks
                const total = Math.max(1, ttData.tasks.length);
                const doneCount = ttData.tasks.filter(t => t.student_progress?.status === 'completed' || t.student_progress?.status === 'revision_completed').length;
                const revCount = ttData.tasks.filter(t => t.student_progress?.status === 'revision_completed').length;
                setLearningPct(Math.round((doneCount / total) * 100));
                setRevisionPct(Math.round((revCount / total) * 100));
            }
        } catch (e: any) {
            console.warn('Student Exam Hub load error:', e);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            loadData();
        }, [])
    );

    const handleRefresh = async () => {
        setRefreshing(true);
        await loadData();
    };

    const handleSwitchLearningPath = async (newPath: LearningPathType) => {
        if (!activeTimetable) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        try {
            const updated = await examPrepService.updateLearningPreference(activeTimetable.id, newPath);
            setPreference(updated);
            setShowPathModal(false);
            showAlert(`Switched learning path to ${newPath.toUpperCase()}`, 'success');
            await loadData();
        } catch (e: any) {
            showAlert('Failed to switch learning path', 'error');
        }
    };

    const handleConfirmJumpAhead = async () => {
        if (!jumpAheadTask || !activeTimetable) return;
        const targetUnit = jumpAheadTask.chapter_name || jumpAheadTask.unit_id;

        // 1. Extract unit tasks and ensure Study Quest comes first, Mastery Quiz comes next
        const unitTasks = tasks.filter(t => (t.chapter_name || t.unit_id) === targetUnit);
        const sortedUnitTasks = [...unitTasks].sort((a, b) => {
            if (a.node_type === 'study') return -1;
            if (b.node_type === 'study') return 1;
            return 0;
        });

        // 2. Extract remaining tasks
        const remainingTasks = tasks.filter(t => (t.chapter_name || t.unit_id) !== targetUnit);

        // 3. Find first incomplete task in remainingTasks to insert right before it (after completed tasks)
        const firstIncompleteIdx = remainingTasks.findIndex(t =>
            t.student_progress?.status !== 'completed' && t.student_progress?.status !== 'revision_completed'
        );
        const insertIdx = firstIncompleteIdx === -1 ? remainingTasks.length : firstIncompleteIdx;

        // 4. Combine into reordered array
        const reorderedTasks = [
            ...remainingTasks.slice(0, insertIdx),
            ...sortedUnitTasks,
            ...remainingTasks.slice(insertIdx)
        ];

        // 5. Update sequence_order sequentially
        reorderedTasks.forEach((t, idx) => {
            t.sequence_order = idx + 1;
        });

        // 6. Persist & update state
        setTasks(reorderedTasks);
        try {
            await AsyncStorage.setItem(`@selaura_tasks_${activeTimetable.id}`, JSON.stringify(reorderedTasks));
        } catch (e) {
            console.warn('Failed to persist rearranged tasks', e);
        }

        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setJumpAheadTask(null);
        showAlert(`Roadmap rearranged! Focus shifted to ${targetUnit}.`, 'success');

        // Automatically trigger the first task of the rearranged unit
        const studyTask = sortedUnitTasks.find(t => t.node_type === 'study') || sortedUnitTasks[0];
        if (studyTask) {
            setTimeout(() => {
                handleOpenTask(studyTask, reorderedTasks);
            }, 300);
        }
    };

    const handleOpenTask = (task: ExamPrepTask, customList?: ExamPrepTask[]) => {
        if (!activeTimetable) return;
        const currentList = customList || tasks;

        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        if (task.node_type === 'quiz') {
            const unitTasks = currentList.filter(t => (t.chapter_name || t.unit_id) === (task.chapter_name || task.unit_id));
            const studyTask = unitTasks.find(t => t.node_type === 'study');
            const studyDone = !studyTask || studyTask.student_progress?.status === 'completed' || studyTask.student_progress?.status === 'revision_completed';
            if (!studyDone) {
                showAlert(`Please complete the Study Quest for ${task.chapter_name || 'this unit'} first before taking the Quiz!`, 'info');
                return;
            }
            setIsRoadmapFullScreen(false);
            setSelectedQuizTask(task);
        } else {
            setIsRoadmapFullScreen(false);
            navigation.navigate('ExamTaskLearn', {
                task,
                timetableId: activeTimetable?.id,
                initialPath: preference?.selected_path || 'detailed'
            });
        }
    };

    const handleOpenChapterRevision = async (unitId: string, isUnlocked: boolean, chapterName: string) => {
        if (!isUnlocked) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            showAlert(`Complete all topics in ${chapterName} to unlock Chapter Revision Notes.`, 'info');
            return;
        }
        if (!activeTimetable) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        try {
            const rev = await examPrepService.getChapterRevision(activeTimetable.id, unitId);
            setIsRoadmapFullScreen(false);
            setSelectedChapterRevision(rev);
        } catch (e) {
            showAlert('Failed to load chapter revision notes', 'error');
        }
    };

    const handleToggleBookmark = async (task: ExamPrepTask) => {
        if (!activeTimetable) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        const topicId = task.topic_id || task.id;
        const res = await examPrepService.toggleBookmark(activeTimetable.id, topicId);
        setTasks(tasks.map(t => (t.topic_id === topicId || t.id === topicId) ? { ...t, is_bookmarked: res.bookmarked } : t));
    };

    const handleOpenFinalRevision = () => {
        if (!activeTimetable) return;
        setIsRoadmapFullScreen(false);
        navigation.navigate('FinalOverallRevision', { timetableId: activeTimetable.id });
    };

    // Calculate days remaining dynamically from exam_date or last scheduled task date
    const daysRemaining = useMemo(() => {
        if (activeTimetable?.exam_date) {
            const examDate = new Date(activeTimetable.exam_date);
            const today = new Date();
            examDate.setHours(0, 0, 0, 0);
            today.setHours(0, 0, 0, 0);
            const diffDays = Math.ceil((examDate.getTime() - today.getTime()) / 86400000);
            return Math.max(0, diffDays);
        }
        if (tasks.length > 0) {
            const dates = tasks.map(t => t.scheduled_date).filter(Boolean).sort();
            if (dates.length > 0) {
                const lastDate = new Date(dates[dates.length - 1]);
                const today = new Date();
                lastDate.setHours(0, 0, 0, 0);
                today.setHours(0, 0, 0, 0);
                return Math.max(0, Math.ceil((lastDate.getTime() - today.getTime()) / 86400000));
            }
        }
        return 0;
    }, [activeTimetable?.exam_date, tasks]);

    const daysRemainingText = daysRemaining === 0 ? 'Exam Today' : `${daysRemaining} ${daysRemaining === 1 ? 'Day' : 'Days'} Left`;

    // Restored quiz circles: displayedTasks contains BOTH study quests and mastery quizzes!
    const displayedTasks = useMemo(() => {
        if (filter === 'bookmarked') {
            return tasks.filter(t => t.is_bookmarked);
        }
        return tasks;
    }, [tasks, filter]);

    const nextActiveTask = useMemo(() => {
        return displayedTasks.find(t => {
            const s = t.student_progress?.status;
            return s !== 'completed' && s !== 'revision_completed';
        }) || null;
    }, [displayedTasks]);

    const completedTasksCount = useMemo(() => {
        return displayedTasks.filter(t => {
            const s = t.student_progress?.status;
            return s === 'completed' || s === 'revision_completed';
        }).length;
    }, [displayedTasks]);

    // Group displayed tasks by Unit / Chapter
    const chaptersMap: Record<string, ExamPrepTask[]> = {};
    displayedTasks.forEach(t => {
        const key = t.chapter_name || 'Unit I';
        if (!chaptersMap[key]) chaptersMap[key] = [];
        chaptersMap[key].push(t);
    });

    // Section Tabs: 1) Near Tasks, 2) Overall Topics
    const totalTopicsCount = useMemo(() => {
        let count = 0;
        Object.keys(chaptersMap).forEach(key => {
            const uTasks = (chaptersMap[key] || []).filter(t => t.node_type !== 'quiz');
            uTasks.forEach(t => {
                if (t.sub_topics && t.sub_topics.length > 0) {
                    count += t.sub_topics.length;
                } else {
                    count += 1;
                }
            });
        });
        return count;
    }, [chaptersMap]);

    const sectionTabs = useMemo(() => [
        {
            id: 'near_tasks',
            title: 'Near Tasks',
            shortTitle: 'Near Tasks',
            count: todaysTasks.length,
        },
        {
            id: 'overall_topics',
            title: 'Overall Topics',
            shortTitle: 'Overall Topics',
            count: totalTopicsCount || Object.keys(chaptersMap).length,
        },
    ], [todaysTasks.length, totalTopicsCount, Object.keys(chaptersMap).length]);

    const activePathLabel = preference?.selected_path === 'intensive' ? 'Intensive Revision' :
        preference?.selected_path === 'quick' ? 'Quick Learning' : 'Detailed Learning';

    // RENDER: Fullscreen Interactive Quest Roadmap
    const renderRoadmapContent = () => {
        const taskCount = displayedTasks.length;
        const illuWidth = isDesktop ? 140 : 90;
        const illuHeight = isDesktop ? 130 : 85;

        // Strictly equal milestone distribution from Circle 0 to Capstone Trophy:
        // Index 0: Reading Illustration (Right) - beside Circle 0 (START)
        // Index k1: Checklist Illustration (Left) - at ~1/3 of path
        // Index k2: Thinking Illustration (Right) - at ~2/3 of path
        // Capstone Trophy: Victory Celebration Illustration (Left) - beside Capstone Trophy (FINAL)
        const k1 = Math.max(1, Math.min(taskCount - 1, Math.round(taskCount / 3)));
        const k2 = Math.max(k1 + 1, Math.min(taskCount - 1, Math.round((2 * taskCount) / 3)));

        return (
            <View style={[styles.duoPathContainer, { width: isDesktop ? 540 : '100%', maxWidth: '100%', alignSelf: 'center' }]}>

                {displayedTasks.map((task, tIdx) => {
                    const status = task.student_progress?.status || 'not_started';
                    const isDone = status === 'completed' || status === 'revision_completed';
                    const isRevised = status === 'revision_completed';
                    const isNextActive = !isDone && (tIdx === 0 || displayedTasks[tIdx - 1]?.student_progress?.status === 'completed' || displayedTasks[tIdx - 1]?.student_progress?.status === 'revision_completed');

                    const prevOffset = tIdx > 0 ? getNodeOffset(tIdx - 1, isDesktop) : 0;
                    const currOffset = getNodeOffset(tIdx, isDesktop);

                    return (
                        <React.Fragment key={task.id}>
                            {/* Curving Bezier Road Line Connector from Previous Circle */}
                            {tIdx > 0 && (
                                <CurvedPathConnector
                                    prevOffset={prevOffset}
                                    currOffset={currOffset}
                                    connectorHeight={96}
                                    svgWidth={isDesktop ? 460 : 320}
                                    isCompleted={
                                        displayedTasks[tIdx - 1]?.student_progress?.status === 'completed' ||
                                        displayedTasks[tIdx - 1]?.student_progress?.status === 'revision_completed'
                                    }
                                    isDark={isDark}
                                    shadeColor="#FCD24E"
                                    underShadeColor="#F49C13"
                                />
                            )}

                            {/* Interactive Stepping Stone Node */}
                            {(() => {
                                const showPopover = isDesktop ? hoveredTaskId === task.id : activePopoverTaskId === task.id;
                                // Milestone illustrations anchored to circles:
                                const hasIllu1Right = (tIdx === 0);
                                const hasIllu2Left = (taskCount > 1 && tIdx === k1);
                                const hasIllu3Right = (taskCount > 2 && tIdx === k2 && k2 !== k1);

                                // Strict 1-2-1-2 alternating sequence:
                                // Even indices (0, 2, 4...) open RIGHT (1)
                                // Odd indices (1, 3, 5...) open LEFT (2)
                                const isRightSide = (tIdx % 2 === 0);
                                const hasIlluOnSameSide = (hasIllu1Right && isRightSide) || (hasIllu2Left && !isRightSide) || (hasIllu3Right && isRightSide);
                                // If an illustration is on the same side, extend edge length so card floats past it
                                const edgeLength = hasIlluOnSameSide ? 220 : 80;

                                return (
                                <View
                                    style={[
                                        styles.duoNodeWrapper,
                                        {
                                            transform: [{ translateX: currOffset }],
                                            zIndex: (hoveredTaskId === task.id || activePopoverTaskId === task.id) ? 9999 : (100 - tIdx),
                                        }
                                    ]}
                                    {...Platform.select({
                                        web: {
                                            onMouseEnter: () => setHoveredTaskId(task.id),
                                            onMouseLeave: () => setHoveredTaskId(null),
                                        } as any,
                                        default: {}
                                    })}
                                >
                                    {/* Milestone Illustration 1 (Right): Student Reading beside Circle 0 */}
                                    {hasIllu1Right && (
                                        <View style={[styles.roadmapNodeIllustrationRight, { marginTop: -illuHeight / 2 }]} pointerEvents="none">
                                            <StudentReadingCharacterIllustration width={illuWidth} height={illuHeight} />
                                        </View>
                                    )}

                                    {/* Milestone Illustration 2 (Left): Student Exam Quiz Checklist beside Circle k1 */}
                                    {hasIllu2Left && (
                                        <View style={[styles.roadmapNodeIllustrationLeft, { marginTop: -illuHeight / 2 }]} pointerEvents="none">
                                            <StudentExamQuizCharacterIllustration width={illuWidth} height={illuHeight} />
                                        </View>
                                    )}

                                    {/* Milestone Illustration 3 (Right): Student Thinking beside Circle k2 */}
                                    {hasIllu3Right && (
                                        <View style={[styles.roadmapNodeIllustrationRight, { marginTop: -illuHeight / 2 }]} pointerEvents="none">
                                            <StudentThinkingCharacterIllustration width={illuWidth} height={illuHeight} />
                                        </View>
                                    )}

                                    {/* Stepping Stone Button */}
                                    {(() => {
                                        const isQuiz = task.node_type === 'quiz';
                                        const activeFace = '#FCD24E';
                                        const activeBase = '#F49C13';

                                        return (
                                            <PulsingCircleWrapper isPulsing={isNextActive} waveColor="#F49C13">
                                                <TouchableOpacity
                                                    activeOpacity={0.85}
                                                    onPress={() => {
                                                        handleOpenTask(task);
                                                    }}
                                                    style={styles.duoCircleTouch}
                                                >
                                                    <Duolingo3DButton
                                                        size={86}
                                                        depth={7}
                                                        faceColor={
                                                            isDone || isRevised ? activeFace :
                                                            isNextActive ? activeFace :
                                                            (isDark ? '#273549' : '#E5E5E5')
                                                        }
                                                        baseColor={
                                                            isDone || isRevised ? activeBase :
                                                            isNextActive ? activeBase :
                                                            (isDark ? '#192433' : '#CECECE')
                                                        }
                                                    >
                                                        {isRevised ? (
                                                            <Star size={36} color="#FFFFFF" weight="fill" />
                                                        ) : isDone ? (
                                                            <Check size={38} color="#FFFFFF" weight="bold" />
                                                        ) : isNextActive ? (
                                                            isQuiz ? (
                                                                <Brain size={38} color="#FFFFFF" weight="fill" />
                                                            ) : (
                                                                <BookOpen size={38} color="#FFFFFF" weight="fill" />
                                                            )
                                                        ) : (
                                                            isQuiz ? (
                                                                <Brain size={32} color={isDark ? '#64748B' : '#AFAFAF'} weight="bold" />
                                                            ) : (
                                                                <Lock size={30} color={isDark ? '#64748B' : '#AFAFAF'} weight="bold" />
                                                            )
                                                        )}
                                                    </Duolingo3DButton>

                                                    {/* Floating Badge on Active/Quiz Stepping Stone (Consistently Orange) */}
                                                    {(isNextActive || isQuiz) && (
                                                        <View style={[
                                                            styles.startBadgePill,
                                                            { borderColor: '#FCD24E' }
                                                        ]}>
                                                            <Text style={[
                                                                styles.startBadgeText,
                                                                { color: '#F49C13' }
                                                            ]}>
                                                                {isNextActive ? 'START' : 'QUIZ'}
                                                            </Text>
                                                        </View>
                                                    )}
                                                </TouchableOpacity>
                                            </PulsingCircleWrapper>
                                        );
                                    })()}

                                    {/* Floating Description Card Connected to Circle (Consistently Orange, No Teal) */}
                                    {showPopover && (() => {
                                        const isQuiz = task.node_type === 'quiz';
                                        const popoverAccent = '#F49C13';

                                        return (
                                        <View
                                            style={[
                                                isDesktop
                                                    ? (isRightSide ? styles.hoverCardAnchorRight : styles.hoverCardAnchorLeft)
                                                    : styles.hoverCardAnchorBottom,
                                            ]}
                                        >
                                            {isDesktop && (
                                                <>
                                                    <View style={[styles.connectorDot, { backgroundColor: popoverAccent, borderColor: isDark ? '#141D26' : '#FFFFFF' }]} />
                                                    <View style={[styles.connectorLine, { backgroundColor: popoverAccent, width: edgeLength }]} />
                                                </>
                                            )}
                                            <View
                                                style={[
                                                    styles.duoPopoverCard,
                                                    {
                                                        backgroundColor: isDark ? '#141D26' : '#FFFFFF',
                                                        borderColor: popoverAccent,
                                                    }
                                                ]}
                                            >
                                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                                        <View style={[
                                                            styles.questNumPill,
                                                            {
                                                                backgroundColor: isDone
                                                                    ? (isDark ? 'rgba(245,158,11,0.18)' : '#FEF3C7')
                                                                    : (isDark ? '#0D1117' : '#F1F5F9')
                                                            }
                                                        ]}>
                                                            <Text style={{
                                                                fontSize: 11,
                                                                fontFamily: 'Outfit-Bold',
                                                                color: isDone ? '#D97706' : colors.textSecondary
                                                            }}>
                                                                {isQuiz ? 'MASTERY QUIZ' : 'STUDY QUEST'}
                                                            </Text>
                                                        </View>
                                                        <View style={styles.highYieldTag}>
                                                            <Text style={styles.highYieldText}>
                                                                {isQuiz ? '10 Marks Quiz' : '16 Marks High-Yield'}
                                                            </Text>
                                                        </View>
                                                    </View>
                                                    <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: '#D97706' }}>
                                                        {isDone ? `+${isQuiz ? 50 : 35} XP Earned` : `+${isQuiz ? 50 : 35} XP`}
                                                    </Text>
                                                </View>

                                                <Text style={[styles.duoCardTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]} numberOfLines={2}>
                                                    {task.title.replace(/^(Quest \d+:\s*|Quiz:\s*)/i, '')}
                                                </Text>

                                                {/* Bundled Syllabus Topics Preview */}
                                                {task.sub_topics && task.sub_topics.length > 0 && (
                                                    <View style={{ gap: 3, marginTop: 2 }}>
                                                        <Text style={{ fontSize: 11, color: isDark ? '#8B949E' : colors.textSecondary, fontFamily: 'Outfit-Medium' }}>
                                                            {isQuiz ? 'Tests understanding across:' : `Bundles ${task.sub_topics.length} syllabus topics:`}
                                                        </Text>
                                                        <Text style={{ fontSize: 12, color: isDark ? '#CBD5E1' : colors.textPrimary }} numberOfLines={2}>
                                                            {task.sub_topics.join(' • ')}
                                                        </Text>
                                                    </View>
                                                )}

                                                <View style={styles.duoCardMeta}>
                                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                                                        <Clock size={13} color={colors.textSecondary} />
                                                        <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                                                            ~{task.estimated_minutes || (isQuiz ? 15 : 45)} mins
                                                        </Text>
                                                    </View>
                                                    <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: popoverAccent }}>
                                                        {isDone ? (isQuiz ? 'Review Quiz →' : 'Review Quest →') : (isQuiz ? 'Start Quiz →' : 'Start Quest →')}
                                                    </Text>
                                                </View>

                                                {/* Direct Action Button */}
                                                <TouchableOpacity
                                                    activeOpacity={0.85}
                                                    onPress={() => handleOpenTask(task)}
                                                    style={[styles.popoverActionBtn, { backgroundColor: popoverAccent }]}
                                                >
                                                    <Text style={[styles.popoverActionBtnText, { color: '#FFFFFF' }]}>
                                                        {isDone ? (isQuiz ? 'Review Mastery Quiz' : 'Review Quest') : (isQuiz ? 'Start Mastery Quiz' : 'Start Study Quest')}
                                                    </Text>
                                                </TouchableOpacity>
                                            </View>
                                        </View>
                                        );
                                    })()}
                                </View>
                            );
                        })()}
                    </React.Fragment>
                );
            })}

            {/* Curved Connector to Capstone Final Revision Node */}
            {displayedTasks.length > 0 && (
                <CurvedPathConnector
                    prevOffset={getNodeOffset(displayedTasks.length - 1, isDesktop)}
                    currOffset={0}
                    connectorHeight={96}
                    svgWidth={isDesktop ? 460 : 320}
                    isCompleted={displayedTasks.every(t => t.student_progress?.status === 'completed' || t.student_progress?.status === 'revision_completed')}
                    isDark={isDark}
                    primaryColor="#F49C13"
                    shadeColor="#FCD24E"
                    underShadeColor="#F49C13"
                />
            )}

            {/* Capstone Final Revision Node at End of All Units */}
            {displayedTasks.length > 0 && (
                <View
                    style={[
                        styles.capstoneContainer,
                        { zIndex: (hoveredCapstone || activePopoverCapstone) ? 9999 : 10 }
                    ]}
                    {...Platform.select({
                        web: {
                            onMouseEnter: () => setHoveredCapstone(true),
                            onMouseLeave: () => setHoveredCapstone(false),
                        } as any,
                        default: {}
                    })}
                >
                    <View style={styles.duoNodeWrapper}>
                        {/* Milestone Illustration 4 (Left): Student Victory Celebration beside Final Trophy */}
                        {taskCount > 0 && (
                            <View style={[styles.roadmapNodeIllustrationLeft, { marginTop: -illuHeight / 2 }]} pointerEvents="none">
                                <StudentCelebrationCharacterIllustration width={illuWidth} height={illuHeight} />
                            </View>
                        )}

                        <PulsingCircleWrapper isPulsing={displayedTasks.every(t => t.student_progress?.status === 'completed' || t.student_progress?.status === 'revision_completed')}>
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={() => {
                                    if (Platform.OS !== 'web' || !hoveredCapstone) {
                                        if (activePopoverCapstone) {
                                            handleOpenFinalRevision();
                                        } else {
                                            setActivePopoverCapstone(true);
                                        }
                                    } else {
                                        handleOpenFinalRevision();
                                    }
                                }}
                                style={styles.duoCircleTouch}
                            >
                                <Duolingo3DButton
                                    size={86}
                                    depth={7}
                                    faceColor="#FCD24E"
                                    baseColor="#F49C13"
                                >
                                    <Trophy size={42} color="#FFFFFF" weight="fill" />
                                </Duolingo3DButton>
                                <View style={[styles.startBadgePill, { borderColor: '#FCD24E' }]}>
                                    <Text style={[styles.startBadgeText, { color: '#F49C13' }]}>FINAL</Text>
                                </View>
                            </TouchableOpacity>
                        </PulsingCircleWrapper>

                        {/* Floating Popover on Hover/Click - Opens on Right so it never obscures Illustration 4 on Left */}
                        {(hoveredCapstone || activePopoverCapstone) && (
                            <View
                                style={[
                                    isDesktop
                                        ? styles.hoverCardAnchorRight
                                        : styles.hoverCardAnchorBottom,
                                ]}
                            >
                                {isDesktop && (
                                    <>
                                        <View style={[styles.connectorDot, { backgroundColor: '#F49C13', borderColor: isDark ? '#141D26' : '#FFFFFF' }]} />
                                        <View style={[styles.connectorLine, { backgroundColor: '#F49C13', width: 80 }]} />
                                    </>
                                )}
                                <View
                                    style={[
                                        styles.duoPopoverCard,
                                        {
                                            backgroundColor: isDark ? '#141D26' : '#FFFFFF',
                                            borderColor: '#F49C13',
                                        }
                                    ]}
                                >
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                        <View style={[styles.trophyCircle, { backgroundColor: '#FEF3C7' }]}>
                                            <Trophy size={28} color="#D97706" weight="fill" />
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <View style={[styles.questNumPill, { backgroundColor: '#FEF3C7', alignSelf: 'flex-start' }]}>
                                                <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: '#D97706' }}>CAPSTONE RECAP & FINAL QUIZ</Text>
                                            </View>
                                            <Text style={[styles.capstoneTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary, marginTop: 4, fontSize: 15 }]}>
                                                Subject Recap & Final Exam
                                            </Text>
                                        </View>
                                    </View>

                                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 4 }}>
                                        Comprehensive formula sheet, key recall flashcards, and final comprehensive subject assessment.
                                    </Text>

                                    <TouchableOpacity
                                        activeOpacity={0.85}
                                        onPress={handleOpenFinalRevision}
                                        style={[styles.popoverActionBtn, { backgroundColor: '#F49C13' }]}
                                    >
                                        <Text style={[styles.popoverActionBtnText, { color: '#FFFFFF' }]}>
                                            Launch Final Revision →
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        )}
                    </View>
                </View>
            )}

            {Object.keys(chaptersMap).length === 0 && !loading && (
                <View style={[styles.emptyTasksBox, { backgroundColor: isDark ? '#141D26' : '#FFFFFF', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                    <CalendarBlank size={36} color={c.primary} weight="duotone" />
                    <Text style={[styles.emptyTasksTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                        No Examination Roadmap Yet
                    </Text>
                    <Text style={[styles.emptyTasksSubtitle, { color: isDark ? '#8B949E' : colors.textSecondary }]}>
                        Your teacher has not published an examination preparation schedule for this subject yet. When published, your personalized daily study plan and revision milestones will appear here.
                    </Text>
                </View>
            )}
        </View>
    );
    };

    // RENDER: Page 0 - Near Tasks & Preparation Overview (Flat, Cardless, No Shortcuts)
    const renderNearTasksPage = () => (
        <View style={{ width: '100%', gap: spacing.xl }}>
            {/* Distinctive Hero Progress Header (Flat, Zero 3D) */}
            {activeTimetable && (
                <View
                    style={[
                        styles.duoHeroContainer,
                        {
                            backgroundColor: isDark ? '#141D26' : '#FFFFFF',
                            borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0',
                        }
                    ]}
                >
                    {/* Top Row: Title, Pill & Flat Countdown Box */}
                    <View style={styles.duoHeroTopRow}>
                        <View style={{ flex: 1, minWidth: 0, marginRight: 16 }}>
                            <View style={[styles.duoHeroBadge, { backgroundColor: isDark ? 'rgba(20,184,166,0.15)' : '#F0F9F8' }]}>
                                <Sparkle size={13} color={c.primary} weight="bold" />
                                <Text style={[styles.duoHeroBadgeText, { color: c.primary }]}>EXAM PREPARATION</Text>
                            </View>
                            <Text style={[styles.duoHeroTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]} numberOfLines={1}>
                                {activeTimetable.title}
                            </Text>
                            <View style={styles.duoHeroDateRow}>
                                <CalendarBlank size={15} color={colors.textSecondary} weight="bold" />
                                <Text style={[styles.duoHeroDateText, { color: colors.textSecondary }]}>
                                    Target Date: {new Date(activeTimetable.exam_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                                </Text>
                            </View>
                        </View>

                        {/* Flat Distinctive Countdown Box (No 3D) */}
                        <View style={[styles.duoCountdownBox, { backgroundColor: isDark ? 'rgba(20,184,166,0.15)' : '#E6F4EA', borderColor: isDark ? 'rgba(20,184,166,0.25)' : 'rgba(20,184,166,0.2)' }]}>
                            <Text style={[styles.duoCountdownNum, { color: c.primary }]}>{daysRemaining}</Text>
                            <Text style={[styles.duoCountdownLabel, { color: c.primary }]}>{daysRemaining === 1 ? 'DAY LEFT' : 'DAYS LEFT'}</Text>
                        </View>
                    </View>

                    {/* Progress Section: Chunky Flat Progress Capsules (No 3D) */}
                    <View style={[styles.duoProgressSection, { flexDirection: isDesktop ? 'row' : 'column', gap: isDesktop ? spacing.xl : spacing.md }]}>
                        {/* Learning Coverage */}
                        <View style={{ flex: 1, gap: 6 }}>
                            <View style={styles.duoProgressHeader}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                    <BookOpen size={16} color={c.primary} weight="bold" />
                                    <Text style={[styles.duoProgressLabel, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>Learning Coverage</Text>
                                </View>
                                <Text style={[styles.duoProgressVal, { color: c.primary }]}>{learningPct}%</Text>
                            </View>
                            <View style={[styles.duoProgressBarTrack, { backgroundColor: isDark ? '#0D1117' : '#E2E8F0' }]}>
                                <View
                                    style={[
                                        styles.duoProgressBarFill,
                                        {
                                            width: `${Math.max(3, learningPct)}%`,
                                            backgroundColor: c.primary,
                                        }
                                    ]}
                                />
                            </View>
                        </View>

                        {/* Revision Mastery */}
                        <View style={{ flex: 1, gap: 6 }}>
                            <View style={styles.duoProgressHeader}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                    <Fire size={16} color="#F59E0B" weight="fill" />
                                    <Text style={[styles.duoProgressLabel, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>Revision Mastery</Text>
                                </View>
                                <Text style={[styles.duoProgressVal, { color: '#F59E0B' }]}>{revisionPct}%</Text>
                            </View>
                            <View style={[styles.duoProgressBarTrack, { backgroundColor: isDark ? '#0D1117' : '#E2E8F0' }]}>
                                <View
                                    style={[
                                        styles.duoProgressBarFill,
                                        {
                                            width: `${Math.max(3, revisionPct)}%`,
                                            backgroundColor: '#F59E0B',
                                        }
                                    ]}
                                />
                            </View>
                        </View>
                    </View>
                </View>
            )}

            {/* Vibrant Circle-Orange Roadmap Card (as requested) */}
            <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    setIsRoadmapFullScreen(true);
                }}
                style={[
                    styles.proRoadmapActionRow,
                    {
                        backgroundColor: isDark ? '#141D26' : '#FFFFFF',
                        borderColor: '#F49C13',
                        borderWidth: 1.5,
                        ...Platform.select({
                            web: { boxShadow: '0 6px 18px rgba(244, 156, 19, 0.16)' },
                            default: { elevation: 3 },
                        }),
                    }
                ]}
            >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1, minWidth: 0 }}>
                    <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: '#F49C13', alignItems: 'center', justifyContent: 'center' }}>
                        <Compass size={24} color="#FFFFFF" weight="fill" />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={[styles.proRoadmapTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]} numberOfLines={1}>
                            Interactive Learning Roadmap
                        </Text>
                        <Text style={[styles.proRoadmapSub, { color: isDark ? '#94A3B8' : colors.textSecondary }]} numberOfLines={1}>
                            Visual learning path with sequential study milestones
                        </Text>
                    </View>
                </View>
                <View style={[styles.proGoBtn, { backgroundColor: '#F49C13', borderColor: '#EA580C' }]}>
                    <Text style={[styles.proGoBtnText, { color: '#FFFFFF', fontFamily: 'Outfit-Bold' }]}>Go to Roadmap</Text>
                    <CaretRight size={14} color="#FFFFFF" weight="bold" />
                </View>
            </TouchableOpacity>

            {/* Near Tasks: Flat Syllabus Queue (Strictly Informative, No Cards, No Shortcuts) */}
            <View style={styles.flatNearSection}>
                <View style={[styles.flatSectionHeader, { borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                    <Text style={[styles.flatSectionHeaderTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                        Near Tasks ({todaysTasks.length})
                    </Text>
                    <Text style={{ fontSize: 12, color: isDark ? '#8B949E' : colors.textSecondary, fontFamily: 'Outfit-Medium' }}>
                        Open Roadmap to start
                    </Text>
                </View>

                {todaysTasks.length > 0 ? (
                    todaysTasks.map((t, idx) => {
                        const status = t.student_progress?.status || 'not_started';
                        const isDone = status === 'completed' || status === 'revision_completed';
                        const isLast = idx === todaysTasks.length - 1;

                        return (
                            <View
                                key={t.id}
                                style={[
                                    styles.flatTaskRow,
                                    !isLast && { borderBottomWidth: 1, borderBottomColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9' },
                                ]}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                                    {isDone ? (
                                        <CheckCircle size={18} color="#10B981" weight="fill" />
                                    ) : (
                                        <View style={[styles.proStatusDot, { backgroundColor: t.node_type === 'quiz' ? '#0F766E' : '#F49C13' }]} />
                                    )}
                                    <View style={[styles.proUnitBadge, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9' }]}>
                                        <Text style={[styles.proUnitBadgeText, { color: isDark ? '#94A3B8' : colors.textSecondary }]}>
                                            {t.chapter_name ? t.chapter_name.split(':')[0] : 'Unit Task'}
                                        </Text>
                                    </View>
                                    <Text style={[styles.flatTaskTitleText, { color: isDark ? '#F0F6FC' : colors.textPrimary }]} numberOfLines={1}>
                                        {t.title.replace(/^(Quest \d+:\s*|Quiz:\s*)/i, '')}
                                    </Text>
                                </View>
                            </View>
                        );
                    })
                ) : (
                    <View style={{ paddingVertical: spacing.xl, alignItems: 'center' }}>
                        <Text style={{ fontSize: 14, color: isDark ? '#94A3B8' : colors.textSecondary, fontFamily: 'Outfit-Medium' }}>
                            All near tasks completed. Open Roadmap to continue.
                        </Text>
                    </View>
                )}
            </View>
        </View>
    );

    // RENDER: Page 1 - Overall Topics for the Exam (Flat Layout, Showing All Topics Under Each Task, No Quizzes/Revisions/Cards/Shortcuts)
    const renderOverallTopicsPage = () => (
        <View style={{ width: '100%', gap: spacing['2xl'] }}>
            {/* Clean Flat Action Card: Go to Roadmap (Circle-Orange Styled) */}
            <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    setIsRoadmapFullScreen(true);
                }}
                style={[
                    styles.proRoadmapActionRow,
                    {
                        backgroundColor: isDark ? '#141D26' : '#FFFFFF',
                        borderColor: '#F49C13',
                        borderWidth: 1.5,
                        ...Platform.select({
                            web: { boxShadow: '0 6px 18px rgba(244, 156, 19, 0.16)' },
                            default: { elevation: 3 },
                        }),
                    }
                ]}
            >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1, minWidth: 0 }}>
                    <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: '#F49C13', alignItems: 'center', justifyContent: 'center' }}>
                        <Compass size={24} color="#FFFFFF" weight="fill" />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={[styles.proRoadmapTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]} numberOfLines={1}>
                            Interactive Learning Roadmap
                        </Text>
                        <Text style={[styles.proRoadmapSub, { color: isDark ? '#94A3B8' : colors.textSecondary }]}>
                            Visual learning path with sequential study milestones
                        </Text>
                    </View>
                </View>
                <View style={[styles.proGoBtn, { backgroundColor: '#F49C13', borderColor: '#EA580C' }]}>
                    <Text style={[styles.proGoBtnText, { color: '#FFFFFF', fontFamily: 'Outfit-Bold' }]}>Go to Roadmap</Text>
                    <CaretRight size={14} color="#FFFFFF" weight="bold" />
                </View>
            </TouchableOpacity>

            {Object.keys(chaptersMap).map((unitKey) => {
                const unitTasks = chaptersMap[unitKey] || [];
                // Filter out quizzes, revisions, practice: only study syllabus tasks!
                const studyTasks = unitTasks.filter(t => t.node_type !== 'quiz');

                // Compute total topics for this unit
                const unitTopicsCount = studyTasks.reduce((acc, t) => {
                    return acc + (t.sub_topics && t.sub_topics.length > 0 ? t.sub_topics.length : 1);
                }, 0);

                return (
                    <View key={unitKey} style={styles.flatUnitBlock}>
                        {/* Frameless Flat Unit Header */}
                        <View style={[styles.flatUnitHeader, { borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                                <View style={[styles.flatUnitAccentBar, { backgroundColor: c.primary }]} />
                                <Text style={[styles.flatUnitTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]} numberOfLines={1}>
                                    {unitKey}
                                </Text>
                            </View>

                            <View style={[styles.flatUnitMetaPill, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F0F9F8' }]}>
                                <Text style={[styles.flatUnitMetaText, { color: c.primary }]}>
                                    {unitTopicsCount} {unitTopicsCount === 1 ? 'Topic' : 'Topics'}
                                </Text>
                            </View>
                        </View>

                        {/* Flat Topics Breakdown (All Topics Under Each Task) */}
                        <View style={styles.flatTopicsContainer}>
                            {studyTasks.map((task, taskIdx) => {
                                const topics = (task.sub_topics && task.sub_topics.length > 0)
                                    ? task.sub_topics
                                    : [task.topic_name || task.title.replace(/^(Quest \d+:\s*|Study Quest:\s*)/i, '')];

                                return (
                                    <View key={task.id || taskIdx} style={styles.flatTaskGroup}>
                                        {studyTasks.length > 1 && (
                                            <View style={styles.flatTaskSubHeader}>
                                                <Text style={[styles.flatTaskSubTitle, { color: isDark ? '#94A3B8' : colors.textSecondary }]}>
                                                    {task.title.replace(/^(Quest \d+:\s*|Study Quest:\s*)/i, '')}
                                                </Text>
                                            </View>
                                        )}

                                        {topics.map((topicName, tIdx) => {
                                            const isLast = tIdx === topics.length - 1 && taskIdx === studyTasks.length - 1;
                                            return (
                                                <View
                                                    key={`${task.id || taskIdx}_${tIdx}`}
                                                    style={[
                                                        styles.flatTopicRow,
                                                        !isLast && { borderBottomWidth: 1, borderBottomColor: isDark ? 'rgba(255,255,255,0.05)' : '#F1F5F9' },
                                                    ]}
                                                >
                                                    <View style={styles.flatTopicNumberBox}>
                                                        <Text style={[styles.flatTopicNumberText, { color: isDark ? '#64748B' : '#94A3B8' }]}>
                                                            {String(tIdx + 1).padStart(2, '0')}
                                                        </Text>
                                                    </View>
                                                    <Text style={[styles.flatTopicName, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                                        {topicName}
                                                    </Text>
                                                </View>
                                            );
                                        })}
                                    </View>
                                );
                            })}

                            {studyTasks.length === 0 && (
                                <View style={{ paddingVertical: spacing.md }}>
                                    <Text style={{ fontSize: 13, color: isDark ? '#94A3B8' : colors.textSecondary, fontFamily: 'Outfit-Medium' }}>
                                        No study syllabus topics recorded for this unit.
                                    </Text>
                                </View>
                            )}
                        </View>
                    </View>
                );
            })}

            {Object.keys(chaptersMap).length === 0 && (
                <View style={{ paddingVertical: spacing.xl, alignItems: 'center' }}>
                    <Text style={{ fontSize: 14, color: isDark ? '#94A3B8' : colors.textSecondary, fontFamily: 'Outfit-Medium' }}>
                        No syllabus units available yet.
                    </Text>
                </View>
            )}
        </View>
    );

    if (loading) {
        return (
            <View style={[styles.loadingContainer, { backgroundColor: isDark ? c.bg : '#F8FAFC' }]}>
                <ActivityIndicator size="large" color={c.primary} />
                <Text style={{ marginTop: spacing.md, color: colors.textSecondary, fontFamily: 'Outfit-Medium' }}>
                    Loading your personalized preparation hub...
                </Text>
            </View>
        );
    }

    return (
        <View style={[styles.container, { backgroundColor: isDark ? c.bg : '#F8FAFC', paddingTop: isInsideClass ? 0 : insets.top }]}>
            {/* Top Bar / Header */}
            <View style={[
                styles.topBar,
                {
                    backgroundColor: isDark ? '#141D26' : '#FFFFFF',
                    borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,118,110,0.14)',
                }
            ]}>
                <View style={{ flex: 1, minWidth: 0, marginRight: spacing.md }}>
                    <View style={styles.breadcrumbRow}>
                        {!isInsideClass && (
                            <TouchableOpacity
                                onPress={() => navigation.goBack()}
                                style={[styles.backBtn, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F0F9F8', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0', marginRight: 8 }]}
                            >
                                <CaretLeft size={16} color={isDark ? '#F0F6FC' : colors.textPrimary} />
                            </TouchableOpacity>
                        )}
                        <Text style={[styles.breadcrumbText, { color: c.primary, fontFamily: 'Outfit-Bold' }]}>
                            EXAM PREPARATION
                        </Text>
                        <CaretRight size={10} color={isDark ? '#8B949E' : colors.textSecondary} weight="bold" />
                        <Text style={[styles.breadcrumbText, { color: isDark ? '#8B949E' : colors.textSecondary }]}>
                            {activeTimetable?.subject_name || 'COURSE'}
                        </Text>
                    </View>

                    <View style={styles.titleRow}>
                        <Text style={[styles.hubTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]} numberOfLines={1}>
                            {activeTimetable?.title || activeTimetable?.subject_name || 'Exam Mode'}
                        </Text>
                        <View style={[
                            styles.headerMetaPill,
                            {
                                backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F0F9F8',
                                borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(30,140,129,0.18)',
                            }
                        ]}>
                            <Text style={[styles.headerMetaText, { color: isDark ? '#94A3B8' : colors.textSecondary }]}>
                                {daysRemainingText}
                            </Text>
                            <View style={[styles.headerMetaDot, { backgroundColor: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.15)' }]} />
                            <Text style={[styles.headerMetaText, { color: c.primary, fontFamily: 'Outfit-Bold' }]}>
                                {learningPct}% Completed
                            </Text>
                        </View>
                    </View>
                </View>

                {activeTimetable && (
                    <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => navigation.navigate('FinalOverallRevision', { timetableId: activeTimetable.id })}
                        style={[styles.fullRevisionBtn, { backgroundColor: isDark ? 'rgba(20,184,166,0.18)' : '#F0FDFA', borderColor: c.primary }]}
                    >
                        <Sparkle size={15} color={c.primary} weight="bold" />
                        <Text style={[styles.fullRevisionBtnText, { color: c.primary }]}>Master Revision</Text>
                    </TouchableOpacity>
                )}
            </View>

            {/* Top Menubar (Near Tasks & Overall Topics + Open Roadmap) */}
            <View style={[
                styles.slidingMenuContainer,
                {
                    backgroundColor: isDark ? '#141D26' : '#FFFFFF',
                    borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,118,110,0.14)',
                }
            ]}>
                <View style={styles.slidingMenuContent}>
                    {/* Left: Filter Pills Group */}
                    <View style={[
                        styles.slidingFilterPills,
                        {
                            backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF',
                            borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(30,140,129,0.18)',
                        }
                    ]}>
                        {sectionTabs.map((tab, idx) => {
                            const isActive = activeSectionIndex === idx;
                            return (
                                <TouchableOpacity
                                    key={tab.id}
                                    activeOpacity={0.8}
                                    onPress={() => {
                                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                        setActiveSectionIndex(idx);
                                        pagerRef.current?.scrollTo({ x: idx * (containerWidth || windowWidth), animated: true });
                                    }}
                                    style={[
                                        styles.slidingFilterPill,
                                        isActive && {
                                            backgroundColor: isDark ? '#FFFFFF' : '#0F766E',
                                        }
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.slidingFilterText,
                                            {
                                                color: isActive
                                                    ? (isDark ? '#0F172A' : '#FFFFFF')
                                                    : (isDark ? '#94A3B8' : colors.textSecondary),
                                            }
                                        ]}
                                    >
                                        {tab.shortTitle}
                                    </Text>
                                    <View style={[
                                        styles.slidingBadge,
                                        {
                                            backgroundColor: isActive
                                                ? (isDark ? '#0F172A' : '#14B8A6')
                                                : (isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0'),
                                        }
                                    ]}>
                                        <Text style={[
                                            styles.slidingBadgeText,
                                            {
                                                color: isActive ? '#FFFFFF' : (isDark ? '#94A3B8' : colors.textSecondary),
                                            }
                                        ]}>
                                            {tab.count}
                                        </Text>
                                    </View>
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                    {/* Right: Vibrant Circle-Orange Open Roadmap Button (as requested) */}
                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            setIsRoadmapFullScreen(true);
                        }}
                        style={[
                            styles.slidingRoadmapBtn,
                            {
                                backgroundColor: '#F49C13',
                                borderColor: '#EA580C',
                                ...Platform.select({
                                    web: { boxShadow: '0 4px 12px rgba(244, 156, 19, 0.35)' },
                                    default: { elevation: 3 },
                                }),
                            }
                        ]}
                    >
                        <Compass size={16} color="#FFFFFF" weight="fill" />
                        <Text style={[styles.slidingRoadmapBtnText, { color: '#FFFFFF', fontFamily: 'Outfit-Bold' }]}>
                            Open Roadmap
                        </Text>
                        <CaretRight size={13} color="#FFFFFF" weight="bold" />
                    </TouchableOpacity>
                </View>
            </View>

            {/* Horizontal Paging Screen with Smooth Slide Transition Effect */}
            <View
                style={{ flex: 1 }}
                onLayout={(e) => {
                    const w = e.nativeEvent.layout.width;
                    if (w > 0 && Math.abs(w - containerWidth) > 2) {
                        setContainerWidth(w);
                    }
                }}
            >
                <ScrollView
                    ref={pagerRef}
                    horizontal
                    pagingEnabled
                    showsHorizontalScrollIndicator={false}
                    scrollEventThrottle={16}
                    onMomentumScrollEnd={(e) => {
                        const pageW = containerWidth || windowWidth;
                        const newIdx = Math.round(e.nativeEvent.contentOffset.x / pageW);
                        if (newIdx !== activeSectionIndex && newIdx >= 0 && newIdx < sectionTabs.length) {
                            setActiveSectionIndex(newIdx);
                        }
                    }}
                    style={{ flex: 1 }}
                >
                    {/* Slide 0: Near Tasks Page */}
                    <View style={{ width: containerWidth || windowWidth, flex: 1 }}>
                        <ScrollView
                            style={{ flex: 1, width: '100%' }}
                            contentContainerStyle={{
                                paddingHorizontal: spacing['2xl'],
                                paddingVertical: spacing.xl,
                                paddingBottom: 140,
                                width: '100%',
                            }}
                            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={c.primary} colors={[c.primary]} />}
                            showsVerticalScrollIndicator={false}
                        >
                            {renderNearTasksPage()}
                        </ScrollView>
                    </View>

                    {/* Slide 1: Overall Topics Page */}
                    <View style={{ width: containerWidth || windowWidth, flex: 1 }}>
                        <ScrollView
                            style={{ flex: 1, width: '100%' }}
                            contentContainerStyle={{
                                paddingHorizontal: spacing['2xl'],
                                paddingVertical: spacing.xl,
                                paddingBottom: 140,
                                width: '100%',
                            }}
                            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={c.primary} colors={[c.primary]} />}
                            showsVerticalScrollIndicator={false}
                        >
                            {renderOverallTopicsPage()}
                        </ScrollView>
                    </View>
                </ScrollView>
            </View>

            {/* FULL SCREEN INTERACTIVE PREPARATION ROADMAP MODAL */}
            <Modal
                visible={isRoadmapFullScreen}
                animationType="slide"
                onRequestClose={() => setIsRoadmapFullScreen(false)}
            >
                <View style={[styles.fullScreenModalRoot, { backgroundColor: isDark ? c.bg : '#F8FAFC', paddingTop: insets.top }]}>
                    {/* Fullscreen Header (Enlarged & More Prominent) */}
                    <View style={[styles.fullScreenHeader, { backgroundColor: isDark ? '#141D26' : '#FFFFFF', borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => setIsRoadmapFullScreen(false)}
                            style={[styles.fullScreenCloseBtn, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#F1F5F9' }]}
                        >
                            <X size={22} color={isDark ? '#F0F6FC' : colors.textPrimary} weight="bold" />
                        </TouchableOpacity>

                        <View style={{ flex: 1, minWidth: 0, marginHorizontal: 16 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                                <Compass size={15} color="#F49C13" weight="bold" />
                                <Text style={[styles.fullScreenSubTitle, { color: '#F49C13' }]}>EXAM PREPARATION ROADMAP</Text>
                            </View>
                            <Text style={[styles.fullScreenTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]} numberOfLines={1}>
                                {activeTimetable?.subject_name || activeTimetable?.title || 'Exam Preparation'}
                            </Text>
                        </View>

                        {/* Progress Indicator & Filter Toggle */}
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                            <View style={[styles.roadmapHeaderProgressPill, { backgroundColor: isDark ? 'rgba(20,184,166,0.15)' : '#F0FDFA', borderColor: isDark ? 'rgba(20,184,166,0.3)' : 'rgba(20,184,166,0.25)' }]}>
                                <Text style={[styles.roadmapHeaderProgressText, { color: c.primary }]}>
                                    {completedTasksCount}/{displayedTasks.length} Done
                                </Text>
                            </View>

                            <View style={styles.filterPillsRow}>
                                <TouchableOpacity
                                    onPress={() => setFilter('all')}
                                    style={[styles.filterPill, filter === 'all' && [styles.filterPillActive, { backgroundColor: c.primary }]]}
                                >
                                    <Text style={[styles.filterPillText, { color: filter === 'all' ? '#FFFFFF' : colors.textSecondary }]}>All</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    onPress={() => setFilter('bookmarked')}
                                    style={[styles.filterPill, filter === 'bookmarked' && [styles.filterPillActive, { backgroundColor: '#F59E0B' }]]}
                                >
                                    <Star size={12} color={filter === 'bookmarked' ? '#FFFFFF' : '#F59E0B'} weight="fill" />
                                    <Text style={[styles.filterPillText, { color: filter === 'bookmarked' ? '#FFFFFF' : colors.textSecondary }]}>Saved</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>

                    {/* Continuous Curved Learning Roadmap in Fullscreen */}
                    <ScrollView
                        ref={roadmapScrollRef}
                        style={{ flex: 1 }}
                        contentContainerStyle={{ paddingVertical: spacing['2xl'], paddingBottom: spacing['3xl'] + 80, alignItems: 'center' }}
                        showsVerticalScrollIndicator={true}
                    >
                        {renderRoadmapContent()}
                    </ScrollView>

                    {/* Dedicated Sticky Footer in Roadmap */}
                    <View style={[
                        styles.fullScreenFooter,
                        {
                            backgroundColor: isDark ? '#141D26' : '#FFFFFF',
                            borderTopColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0',
                            paddingBottom: Math.max(insets.bottom, 16),
                        }
                    ]}>
                        <View style={styles.roadmapFooterContent}>
                            {/* Left: Current Quest / Status */}
                            <View style={{ flex: 1, minWidth: 0, marginRight: 16 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                                    <View style={[styles.roadmapFooterDot, { backgroundColor: nextActiveTask ? '#F49C13' : '#10B981' }]} />
                                    <Text style={[styles.roadmapFooterLabel, { color: isDark ? '#94A3B8' : colors.textSecondary }]}>
                                        {nextActiveTask ? 'CURRENT QUEST' : 'ROADMAP COMPLETE'}
                                    </Text>
                                </View>
                                <Text style={[styles.roadmapFooterTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]} numberOfLines={1}>
                                    {nextActiveTask ? nextActiveTask.title.replace(/^(Quest \d+:\s*|Quiz:\s*)/i, '') : 'All Milestones Mastered! 🎉'}
                                </Text>
                            </View>

                            {/* Right: Quick Action Button */}
                            {nextActiveTask ? (
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={() => handleOpenTask(nextActiveTask)}
                                    style={[styles.roadmapFooterBtn, { backgroundColor: '#F49C13' }]}
                                >
                                    <Text style={styles.roadmapFooterBtnText}>Continue Quest</Text>
                                    <CaretRight size={15} color="#FFFFFF" weight="bold" />
                                </TouchableOpacity>
                            ) : (
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={() => setIsRoadmapFullScreen(false)}
                                    style={[styles.roadmapFooterBtn, { backgroundColor: c.primary }]}
                                >
                                    <Text style={styles.roadmapFooterBtnText}>Done</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Learning Path Selector Bottom Sheet (Phase 4) */}
            <GlassBottomSheet desktopWidth={580} visible={showPathModal} onClose={() => setShowPathModal(false)}>
                <View style={[styles.pathModalContent, neuRaised(isDark), { backgroundColor: isDark ? '#141D26' : '#FFFFFF' }]}>
                    <Text style={[styles.pathModalTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                        Choose Your Learning Path
                    </Text>
                    <Text style={[styles.pathModalSubtitle, { color: isDark ? '#8B949E' : colors.textSecondary }]}>
                        "Your examination. Your pace. Your way of learning." Select how you prefer to study. You can switch anytime without losing your progress.
                    </Text>

                    <View style={{ gap: spacing.md, marginTop: spacing.md }}>
                        {/* Option A: Detailed Learning */}
                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={() => handleSwitchLearningPath('detailed')}
                            style={[
                                styles.pathOptionCard,
                                {
                                    backgroundColor: preference?.selected_path === 'detailed' ? (isDark ? 'rgba(20,184,166,0.15)' : '#F0FDF4') : (isDark ? '#0D1117' : '#F8FAFC'),
                                    borderColor: preference?.selected_path === 'detailed' ? c.primary : (isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0')
                                }
                            ]}
                        >
                            <View style={[styles.pathOptionIcon, { backgroundColor: isDark ? 'rgba(20,184,166,0.18)' : '#E6F4EA' }]}>
                                <BookOpen size={22} color={c.primary} weight="duotone" />
                            </View>
                            <View style={{ flex: 1 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <Text style={[styles.pathOptionHeading, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                        Detailed Learning
                                    </Text>
                                    {preference?.selected_path === 'detailed' && (
                                        <CheckCircle size={18} color={c.primary} weight="fill" />
                                    )}
                                </View>
                                <Text style={[styles.pathOptionBody, { color: isDark ? '#CBD5E1' : colors.textSecondary }]}>
                                    Comprehensive explanations, deep topic coverage, step-by-step examples, and conceptual architecture visuals.
                                </Text>
                            </View>
                        </TouchableOpacity>

                        {/* Option B: Quick Learning */}
                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={() => handleSwitchLearningPath('quick')}
                            style={[
                                styles.pathOptionCard,
                                {
                                    backgroundColor: preference?.selected_path === 'quick' ? (isDark ? 'rgba(20,184,166,0.15)' : '#F0FDF4') : (isDark ? '#0D1117' : '#F8FAFC'),
                                    borderColor: preference?.selected_path === 'quick' ? c.primary : (isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0')
                                }
                            ]}
                        >
                            <View style={[styles.pathOptionIcon, { backgroundColor: isDark ? 'rgba(20,184,166,0.18)' : '#E6F4EA' }]}>
                                <Lightning size={22} color={c.primary} weight="fill" />
                            </View>
                            <View style={{ flex: 1 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <Text style={[styles.pathOptionHeading, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                        Quick Learning
                                    </Text>
                                    {preference?.selected_path === 'quick' && (
                                        <CheckCircle size={18} color={c.primary} weight="fill" />
                                    )}
                                </View>
                                <Text style={[styles.pathOptionBody, { color: isDark ? '#CBD5E1' : colors.textSecondary }]}>
                                    Concise explanations, important definitions, high-yield bullet points, and core formula takeaways.
                                </Text>
                            </View>
                        </TouchableOpacity>

                        {/* Option C: Intensive Revision */}
                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={() => handleSwitchLearningPath('intensive')}
                            style={[
                                styles.pathOptionCard,
                                {
                                    backgroundColor: preference?.selected_path === 'intensive' ? (isDark ? 'rgba(245,158,11,0.15)' : '#FFFBEB') : (isDark ? '#0D1117' : '#F8FAFC'),
                                    borderColor: preference?.selected_path === 'intensive' ? '#F59E0B' : (isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0')
                                }
                            ]}
                        >
                            <View style={[styles.pathOptionIcon, { backgroundColor: isDark ? 'rgba(245,158,11,0.18)' : '#FEF3C7' }]}>
                                <Fire size={22} color="#F59E0B" weight="fill" />
                            </View>
                            <View style={{ flex: 1 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <Text style={[styles.pathOptionHeading, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                        Intensive Revision
                                    </Text>
                                    {preference?.selected_path === 'intensive' && (
                                        <CheckCircle size={18} color="#F59E0B" weight="fill" />
                                    )}
                                </View>
                                <Text style={[styles.pathOptionBody, { color: isDark ? '#CBD5E1' : colors.textSecondary }]}>
                                    High-frequency examination points, top FAQs with model solutions, condensed exam tips, and memory mnemonics.
                                </Text>
                            </View>
                        </TouchableOpacity>
                    </View>
                </View>
            </GlassBottomSheet>

            {/* Chapter Revision Modal (Phase 5) */}
            <ChapterRevisionModal
                visible={!!selectedChapterRevision}
                onClose={() => setSelectedChapterRevision(null)}
                revision={selectedChapterRevision}
            />

            {/* Dedicated Unit Quiz Modal */}
            <ExamUnitQuizModal
                visible={!!selectedQuizTask}
                onClose={() => setSelectedQuizTask(null)}
                task={selectedQuizTask}
                onQuizCompleted={loadData}
            />

            {/* Reschedule Modal (Phase 6) */}
            <RescheduleModal
                visible={showRescheduleModal}
                onClose={() => setShowRescheduleModal(false)}
                tasks={overdueTasks}
                examDate={activeTimetable?.exam_date}
                onRescheduled={loadData}
            />

            {/* Jump Ahead & Reorder Confirmation Modal */}
            <JumpAheadModal
                visible={!!jumpAheadTask}
                targetTask={jumpAheadTask}
                onClose={() => setJumpAheadTask(null)}
                onConfirm={handleConfirmJumpAhead}
                isDark={isDark}
                primaryColor={c.primary}
            />
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    loadingContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    topBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing['2xl'],
        paddingTop: spacing.xl,
        paddingBottom: spacing.lg,
        borderBottomWidth: 1,
    },
    breadcrumbRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 4,
    },
    breadcrumbText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.5,
    },
    titleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        flexWrap: 'wrap',
    },
    headerMetaPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingHorizontal: spacing.md,
        paddingVertical: 5,
        borderRadius: 14,
        borderWidth: 1,
    },
    headerMetaText: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
    },
    headerMetaDot: {
        width: 4,
        height: 4,
        borderRadius: 2,
    },
    backBtn: {
        width: 36,
        height: 36,
        borderRadius: 12,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    hubBadge: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.6,
    },
    hubTitle: {
        fontSize: 32,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.6,
        lineHeight: 38,
    },
    fullRevisionBtn: {
        height: 38,
        paddingHorizontal: 16,
        borderRadius: 12,
        borderWidth: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    fullRevisionBtnText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    heroCard: {
        borderRadius: 24,
        borderWidth: 1,
        padding: spacing.xl,
        marginBottom: spacing.lg,
    },
    heroTopRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
    },
    heroExamName: {
        fontSize: 22,
        fontFamily: 'Outfit-Bold',
    },
    countdownBox: {
        paddingHorizontal: 18,
        paddingVertical: 12,
        borderRadius: 16,
        alignItems: 'center',
    },
    countdownNum: {
        fontSize: 30,
        fontFamily: 'Outfit-ExtraBold',
        lineHeight: 32,
    },
    countdownLabel: {
        fontSize: 10,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.8,
    },
    progressMetricLabel: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    progressMetricVal: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    progressBarTrack: {
        height: 8,
        borderRadius: 4,
        overflow: 'hidden',
    },
    progressBarFill: {
        height: 8,
        borderRadius: 4,
    },
    pathSelectorBanner: {
        borderRadius: 20,
        borderWidth: 1,
        padding: spacing.lg,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: spacing.lg,
    },
    pathIconCircle: {
        width: 48,
        height: 48,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    pathSelectorLabel: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
    },
    pathSelectorVal: {
        fontSize: 16,
        fontFamily: 'Outfit-Bold',
        marginTop: 2,
    },
    switchBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 12,
    },
    overdueBanner: {
        borderRadius: 18,
        borderWidth: 1,
        padding: spacing.lg,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: spacing.lg,
    },
    overdueText: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    rescheduleBtn: {
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 10,
    },
    rescheduleBtnText: {
        color: '#FFFFFF',
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    sectionContainer: {
        marginBottom: spacing.xl,
    },
    sectionHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: spacing.sm,
    },
    sectionTitle: {
        fontSize: 20,
        fontFamily: 'Outfit-Bold',
    },
    todayTaskCard: {
        padding: spacing.lg,
        borderRadius: 20,
        borderWidth: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    taskChapterBadge: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.5,
    },
    todayTaskTitle: {
        fontSize: 16,
        fontFamily: 'Outfit-Bold',
        marginTop: 3,
        lineHeight: 22,
    },
    startBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 12,
    },
    startBtnText: {
        color: '#FFFFFF',
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    filterPillsRow: {
        flexDirection: 'row',
        gap: 6,
    },
    filterPill: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        backgroundColor: 'rgba(0,0,0,0.04)',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    filterPillActive: {},
    filterPillText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
    },
    floatingUnitMarker: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        alignSelf: 'center',
        marginTop: spacing['2xl'],
        marginBottom: spacing.md,
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        borderWidth: 1,
        ...Platform.select({
            web: { boxShadow: '0 4px 12px rgba(0,0,0,0.06)' },
            default: { elevation: 2 },
        }),
    },
    unitNumberPill: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
    },
    chapterBox: {
        borderRadius: 18,
        borderWidth: 1,
        padding: spacing.md,
    },
    chapterBoxHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingBottom: spacing.sm,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(0,0,0,0.06)',
    },
    chapterBoxName: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    chapterRevisionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 10,
        borderWidth: 1,
    },
    chapterRevisionBtnText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    duoPathContainer: {
        position: 'relative',
        paddingVertical: spacing.sm,
    },
    duoNodeWrapper: {
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        width: 92,
        height: 92,
        alignSelf: 'center',
    },
    duoPopoverCard: {
        width: 340,
        maxWidth: 360,
        padding: spacing.md,
        borderRadius: 18,
        borderWidth: 1.5,
        gap: 6,
        zIndex: 1000,
        ...Platform.select({
            web: { boxShadow: '0 12px 32px rgba(0,0,0,0.18)' },
            default: { elevation: 10 }
        })
    },
    hoverCardAnchorRight: {
        position: 'absolute',
        left: 92,
        top: -80,
        bottom: -80,
        flexDirection: 'row',
        alignItems: 'center',
        zIndex: 9999,
        ...Platform.select({
            web: { pointerEvents: 'box-none' } as any,
            default: {}
        }),
    },
    hoverCardAnchorLeft: {
        position: 'absolute',
        right: 92,
        top: -80,
        bottom: -80,
        flexDirection: 'row-reverse',
        alignItems: 'center',
        zIndex: 9999,
        ...Platform.select({
            web: { pointerEvents: 'box-none' } as any,
            default: {}
        }),
    },
    hoverCardAnchorBottom: {
        position: 'absolute',
        top: 104,
        alignSelf: 'center',
        zIndex: 9999,
    },
    connectorDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        borderWidth: 2,
        zIndex: 2,
    },
    connectorLine: {
        width: 100,
        height: 3,
        borderRadius: 2,
        zIndex: 1,
    },
    popoverActionBtn: {
        marginTop: 6,
        paddingVertical: 9,
        paddingHorizontal: 14,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    popoverActionBtnText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    duoTrackLine: {
        position: 'absolute',
        top: -44,
        width: 6,
        height: 44,
        zIndex: 0,
    },
    duoCircleTouch: {
        width: 86,
        height: 86,
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 2,
    },
    duoCircleBtn: {
        width: 92,
        height: 92,
        borderRadius: 46,
        borderWidth: 5,
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 2,
        ...Platform.select({
            web: { boxShadow: '0 8px 24px rgba(0,0,0,0.14)' },
            default: { elevation: 8 },
        }),
    },
    startBadgePill: {
        position: 'absolute',
        top: -14,
        backgroundColor: '#FFFFFF',
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 12,
        ...Platform.select({
            web: { boxShadow: '0 2px 8px rgba(0,0,0,0.2)' },
            default: { elevation: 4 },
        }),
    },
    startBadgeText: {
        fontSize: 12,
        fontFamily: 'Outfit-ExtraBold',
        color: '#F49C13',
        letterSpacing: 0.5,
    },
    duoCard: {
        width: 380,
        maxWidth: '92%',
        padding: spacing.lg,
        borderRadius: 18,
        borderWidth: 1.5,
        marginTop: 14,
        gap: 6,
        ...Platform.select({
            web: { boxShadow: '0 6px 18px rgba(0,0,0,0.07)' },
            default: { elevation: 3 },
        }),
    },
    questNumPill: {
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 8,
    },
    highYieldTag: {
        backgroundColor: '#FEF3C7',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
    },
    highYieldText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        color: '#D97706',
    },
    duoCardTitle: {
        fontSize: 16,
        fontFamily: 'Outfit-Bold',
        lineHeight: 22,
    },
    duoCardMeta: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 8,
        paddingTop: 8,
        borderTopWidth: 1,
        borderTopColor: 'rgba(0,0,0,0.06)',
    },
    tasksList: {
        gap: 8,
        marginTop: spacing.sm,
    },
    taskRowItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        padding: spacing.sm,
        borderRadius: 12,
        borderWidth: 1,
    },
    statusNode: {
        width: 24,
        height: 24,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    pendingNodeNum: {
        fontSize: 10,
        fontFamily: 'Outfit-Bold',
        color: '#64748B',
    },
    taskItemTitle: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    bookmarkTouch: {
        padding: 4,
    },
    pathModalContent: {
        width: '100%',
        borderRadius: 24,
        padding: spacing.xl,
    },
    pathModalTitle: {
        fontSize: 18,
        fontFamily: 'Outfit-Bold',
    },
    pathModalSubtitle: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
        marginTop: 4,
        lineHeight: 18,
    },
    pathOptionCard: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        padding: spacing.md,
        borderRadius: 16,
        borderWidth: 1,
    },
    pathOptionIcon: {
        width: 44,
        height: 44,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    pathOptionHeading: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
    },
    pathOptionBody: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
        lineHeight: 16,
        marginTop: 4,
    },
    emptyTasksBox: {
        borderRadius: 20,
        borderWidth: 1,
        padding: spacing.xl,
        alignItems: 'center',
        justifyContent: 'center',
        marginVertical: spacing.md,
    },
    emptyTasksTitle: {
        fontSize: 16,
        fontFamily: 'Outfit-Bold',
        marginTop: spacing.md,
        textAlign: 'center',
    },
    emptyTasksSubtitle: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
        marginTop: spacing.xs,
        textAlign: 'center',
        lineHeight: 18,
        maxWidth: 400,
    },
    capstoneContainer: {
        marginTop: 6,
        marginBottom: 50,
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        width: 92,
        height: 92,
        alignSelf: 'center',
    },
    capstoneCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        padding: spacing.xl,
        borderRadius: 22,
        borderWidth: 2,
        width: '100%',
        maxWidth: 620
    },
    trophyCircle: {
        width: 64,
        height: 64,
        borderRadius: 32,
        alignItems: 'center',
        justifyContent: 'center'
    },
    capstoneTitle: {
        fontSize: 18,
        fontFamily: 'Outfit-Bold'
    },
    quizBulletCard: {
        padding: spacing.md,
        borderRadius: 12,
        marginTop: 6,
    },
    quizBulletHeader: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        marginBottom: 4,
    },
    quizBulletRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    quizBulletDot: {
        fontSize: 13,
        color: '#0F766E',
        marginRight: 6,
    },
    quizBulletText: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
        flex: 1,
    },
    // Top Menubar
    slidingMenuContainer: {
        borderBottomWidth: 1,
        paddingHorizontal: spacing['2xl'],
        paddingVertical: spacing.md,
    },
    slidingMenuContent: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '100%',
    },
    slidingFilterPills: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: 22,
        padding: 4,
        gap: 4,
    },
    slidingFilterPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 18,
    },
    slidingFilterText: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    slidingBadge: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 10,
    },
    slidingBadgeText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
    },
    slidingRoadmapBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: 12,
        borderWidth: 1,
        ...Platform.select({
            web: { cursor: 'pointer' } as any,
        }),
    },
    slidingRoadmapBtnText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    // Fullscreen Roadmap Modal
    fullScreenModalRoot: {
        flex: 1,
    },
    fullScreenHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing['2xl'],
        paddingVertical: spacing.lg,
        borderBottomWidth: 1,
    },
    fullScreenCloseBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    fullScreenTitle: {
        fontSize: 22,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.4,
    },
    fullScreenSubTitle: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.8,
    },
    roadmapHeaderProgressPill: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 14,
        borderWidth: 1,
    },
    roadmapHeaderProgressText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    fullScreenFooter: {
        borderTopWidth: 1,
        paddingHorizontal: spacing['2xl'],
        paddingTop: spacing.md,
    },
    roadmapFooterContent: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    roadmapFooterDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    roadmapFooterLabel: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.6,
    },
    roadmapFooterTitle: {
        fontSize: 16,
        fontFamily: 'Outfit-Bold',
    },
    roadmapFooterBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 18,
        paddingVertical: 10,
        borderRadius: 14,
    },
    roadmapFooterBtnText: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
        color: '#FFFFFF',
    },
    roadmapNodeIllustrationRight: {
        position: 'absolute',
        top: '50%',
        left: '50%',
        marginLeft: 75,
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1,
        ...Platform.select({
            web: { pointerEvents: 'none' } as any,
            default: {},
        }),
    },
    roadmapNodeIllustrationLeft: {
        position: 'absolute',
        top: '50%',
        right: '50%',
        marginRight: 75,
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1,
        ...Platform.select({
            web: { pointerEvents: 'none' } as any,
            default: {},
        }),
    },
    heroStatBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 10,
        borderWidth: 1,
    },
    heroStatBadgeText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    // Overview Roadmap Banner
    overviewRoadmapBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        padding: spacing.xl,
        borderRadius: 24,
        borderWidth: 1.5,
    },
    overviewRoadmapBannerTitle: {
        fontSize: 18,
        fontFamily: 'Outfit-Bold',
    },
    overviewRoadmapBannerSub: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
        marginTop: 3,
    },
    // Unit Page Components
    unitPageHeader: {
        padding: spacing.xl,
        borderRadius: 24,
        borderWidth: 1,
        gap: 8,
        marginBottom: spacing.md,
    },
    unitPageTag: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
    },
    unitPageTagText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.5,
    },
    unitPageTitle: {
        fontSize: 22,
        fontFamily: 'Outfit-Bold',
        marginTop: 2,
        lineHeight: 28,
    },
    unitExploreRoadmapBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 12,
        borderWidth: 1,
    },
    unitExploreRoadmapBtnText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    unitTaskCard: {
        padding: spacing.lg,
        borderRadius: 18,
        borderWidth: 1,
        gap: 8,
    },
    unitTaskCardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    unitTaskTypeBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 6,
    },
    unitTaskTypeText: {
        fontSize: 10,
        fontFamily: 'Outfit-Bold',
    },
    unitTaskStatusPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
    },
    unitTaskStatusText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
    },
    // Pro Clean UI Styles
    proHeroStrip: {
        borderRadius: 24,
        borderWidth: 1,
        padding: spacing.xl,
        marginBottom: spacing.sm,
    },
    proHeroTop: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
    },
    proExamTitle: {
        fontSize: 22,
        fontFamily: 'Outfit-Bold',
    },
    proRoadmapActionRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.md + 4,
        borderRadius: 18,
        borderWidth: 1,
        marginBottom: spacing.xs,
        ...Platform.select({
            web: { cursor: 'pointer' } as any,
        }),
    },
    proRoadmapTitle: {
        fontSize: 16,
        fontFamily: 'Outfit-Bold',
    },
    proRoadmapSub: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
        marginTop: 2,
    },
    proGoBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 10,
        borderWidth: 1,
        ...Platform.select({
            web: { cursor: 'pointer' } as any,
        }),
    },
    proGoBtnText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    duoHeroContainer: {
        width: '100%',
        borderRadius: 20,
        borderWidth: 1,
        padding: spacing.xl,
        gap: spacing.lg,
    },
    duoHeroTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    duoHeroBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        alignSelf: 'flex-start',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
        marginBottom: 8,
    },
    duoHeroBadgeText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.8,
    },
    duoHeroTitle: {
        fontSize: 32,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.5,
        lineHeight: 38,
    },
    duoHeroDateRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginTop: 6,
    },
    duoHeroDateText: {
        fontSize: 14,
        fontFamily: 'Outfit-Medium',
    },
    duoCountdownBox: {
        borderWidth: 1,
        borderRadius: 16,
        paddingHorizontal: 18,
        paddingVertical: 12,
        alignItems: 'center',
        minWidth: 90,
    },
    duoCountdownNum: {
        fontSize: 32,
        fontFamily: 'Outfit-ExtraBold',
        lineHeight: 34,
    },
    duoCountdownLabel: {
        fontSize: 10,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.8,
        marginTop: 2,
    },
    duoProgressSection: {
        paddingTop: spacing.xs,
    },
    duoProgressHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    duoProgressLabel: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    duoProgressVal: {
        fontSize: 15,
        fontFamily: 'Outfit-ExtraBold',
    },
    duoProgressBarTrack: {
        height: 12,
        borderRadius: 6,
        overflow: 'hidden',
    },
    duoProgressBarFill: {
        height: '100%',
        borderRadius: 6,
    },
    flatHeroSection: {
        width: '100%',
        paddingBottom: spacing.sm,
    },
    flatNearSection: {
        width: '100%',
    },
    flatSectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingBottom: spacing.sm,
        borderBottomWidth: 1,
        marginBottom: 4,
    },
    flatSectionHeaderTitle: {
        fontSize: 17,
        fontFamily: 'Outfit-Bold',
    },
    flatTaskRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 14,
    },
    flatTaskTitleText: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
        flex: 1,
    },
    flatUnitBlock: {
        width: '100%',
    },
    flatUnitHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingBottom: spacing.sm,
        borderBottomWidth: 1,
        marginBottom: 6,
    },
    flatUnitAccentBar: {
        width: 4,
        height: 18,
        borderRadius: 2,
    },
    flatUnitTitle: {
        fontSize: 17,
        fontFamily: 'Outfit-Bold',
    },
    flatUnitMetaPill: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 10,
    },
    flatUnitMetaText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    flatTopicsContainer: {
        marginTop: 2,
    },
    flatTaskGroup: {
        width: '100%',
    },
    flatTaskSubHeader: {
        paddingTop: spacing.sm,
        paddingBottom: 4,
    },
    flatTaskSubTitle: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    flatTopicRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        gap: 12,
    },
    flatTopicNumberBox: {
        width: 24,
        alignItems: 'center',
    },
    flatTopicNumberText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    flatTopicName: {
        fontSize: 15,
        fontFamily: 'Outfit-Medium',
        flex: 1,
        lineHeight: 22,
    },
    proListContainer: {
        borderRadius: 20,
        borderWidth: 1,
        overflow: 'hidden',
    },
    proListHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.xl,
        paddingVertical: spacing.md,
        borderBottomWidth: 1,
    },
    proListHeaderTitle: {
        fontSize: 16,
        fontFamily: 'Outfit-Bold',
    },
    proYieldTag: {
        backgroundColor: '#FEF3C7',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 6,
    },
    proYieldTagText: {
        fontSize: 10,
        fontFamily: 'Outfit-Bold',
        color: '#D97706',
    },
    proRevisionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
        borderWidth: 1,
    },
    proRevisionBtnText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
    },
    proTaskRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.xl,
        paddingVertical: 14,
    },
    proStatusDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
    },
    proUnitBadge: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 6,
    },
    proUnitBadgeText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
    },
    proTaskTitle: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
        flex: 1,
    },
    proQuizTag: {
        backgroundColor: '#F0FDFA',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
    },
    proQuizTagText: {
        fontSize: 10,
        fontFamily: 'Outfit-Bold',
        color: '#0F766E',
    },
});
