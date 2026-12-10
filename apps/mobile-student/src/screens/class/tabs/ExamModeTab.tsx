import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, ScrollView, RefreshControl,
    ActivityIndicator, Linking, Platform, TextInput, useWindowDimensions
} from 'react-native';
import AnimatedReanimated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withSequence,
    withTiming,
} from 'react-native-reanimated';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import * as DocumentPicker from 'expo-document-picker';
import { format } from 'date-fns';
import {
    Sparkle, CalendarBlank, BookOpen, GraduationCap, CheckCircle,
    Clock, Lightning, Fire, Star, Lock, CaretRight, Plus,
    DownloadSimple, FileText, LinkSimple, Trophy, Check, ArrowRight, Warning, Brain, Compass,
    ChartBar, Eye, Users, PencilSimple, PlusCircle, PaperPlaneTilt
} from 'phosphor-react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuthStore } from '../../../stores/authStore';
import { useTheme } from '../../../theme/ThemeContext';
import { useNeuColors, neuRaised } from '../../../theme/neuTheme';
import { spacing, borderRadius } from '../../../theme/tokens';
import { useResponsiveLayout } from '../../../hooks/useResponsiveLayout';
import { useWebTrackpadSwipe } from '../../../hooks/useWebTrackpadSwipe';
import { useUIStore } from '../../../stores/uiStore';
import { examPrepService, examService, publishService, teacherService, classService, peopleService } from '../../../services/dataService';
import type {
    ExamTimetable, ExamPrepTask, StudentExamPreference, LearningPathType,
    ChapterRevision, ExamResource, SyllabusUnit, Student
} from '../../../types';
import { TimetableManagerModal } from './TimetableManagerModal';
import { ChapterRevisionModal } from '../../student/ChapterRevisionModal';
import { ExamUnitQuizModal } from '../../student/ExamUnitQuizModal';
import { GlassBottomSheet } from '../../../components/ui/GlassBottomSheet';
import { IOSDatePickerDropdown } from '../../../components/ui/IOSDatePickerModal';
import { CurvedPathConnector, JumpAheadModal, getNodeOffset, PulsingCircleWrapper, Duolingo3DButton } from './DuolingoPathComponents';

const TEACHER_TABS = [
    { key: 'tracker', label: 'Progressive Tracker', icon: ChartBar },
    { key: 'preview', label: 'Preview Student Roadmap', icon: Eye },
    { key: 'create', label: 'Roadmap Creator', icon: PencilSimple },
] as const;

type TeacherTabKey = (typeof TEACHER_TABS)[number]['key'];

interface ExamModeTabProps {
    classId: string;
    searchQuery?: string;
}

export const ExamModeTab: React.FC<ExamModeTabProps> = ({ classId, searchQuery = '' }) => {
    const { isDark, colors } = useTheme();
    const c = useNeuColors(isDark);
    const navigation = useNavigation<any>();
    const user = useAuthStore((s) => s.user);
    const isTeacher = user?.role === 'teacher' || user?.role === 'admin' || user?.role === 'institution';
    const isStudent = !isTeacher;
    const { isDesktop } = useResponsiveLayout();
    const { showAlert } = useUIStore();

    // Data state
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [activeTimetable, setActiveTimetable] = useState<ExamTimetable | null>(null);
    const [tasks, setTasks] = useState<ExamPrepTask[]>([]);
    const [preference, setPreference] = useState<StudentExamPreference | null>(null);
    const [resources, setResources] = useState<ExamResource[]>([]);
    const [learningPct, setLearningPct] = useState(0);
    const [revisionPct, setRevisionPct] = useState(0);

    // Filter: 'all' | 'high_yield' | 'bookmarked'
    const [filter, setFilter] = useState<'all' | 'high_yield' | 'bookmarked'>('all');

    // Roadmap Node Hover & Popover State
    const [hoveredTaskId, setHoveredTaskId] = useState<string | null>(null);
    const [activePopoverTaskId, setActivePopoverTaskId] = useState<string | null>(null);
    const [hoveredCapstone, setHoveredCapstone] = useState(false);
    const [activePopoverCapstone, setActivePopoverCapstone] = useState(false);

    // Teacher navigation & creator state
    const [teacherTab, setTeacherTab] = useState<'tracker' | 'preview' | 'create'>('tracker');
    const { width: windowWidth } = useWindowDimensions();
    const [viewportWidth, setViewportWidth] = useState(windowWidth);

    // Underline sliding tab indicator (iOS liquid spring tube physics)
    const tabLayouts = useRef<Record<string, { x: number; width: number }>>({});
    const indicatorOffset = useSharedValue(0);
    const indicatorWidth = useSharedValue(0);
    const stretchAnim = useSharedValue(1);
    const isFirstMount = useRef(true);

    const updateIndicatorPosition = useCallback((tabKey: TeacherTabKey, animate = true) => {
        const layout = tabLayouts.current[tabKey];
        if (!layout || layout.width <= 0) return;

        if (!animate || isFirstMount.current) {
            indicatorOffset.value = layout.x;
            indicatorWidth.value = layout.width;
            isFirstMount.current = false;
        } else {
            indicatorOffset.value = withSpring(layout.x, { damping: 14, stiffness: 140, mass: 0.7 });
            indicatorWidth.value = withSpring(layout.width, { damping: 14, stiffness: 140, mass: 0.7 });
            stretchAnim.value = withSequence(
                withTiming(1.3, { duration: 100 }),
                withSpring(1, { damping: 10, stiffness: 160, mass: 0.6 })
            );
        }
    }, [indicatorOffset, indicatorWidth, stretchAnim]);

    useEffect(() => {
        updateIndicatorPosition(teacherTab);
    }, [teacherTab, updateIndicatorPosition]);

    const indicatorStyle = useAnimatedStyle(() => {
        const scaleX = stretchAnim.value;
        const scaleY = 1 / Math.sqrt(Math.max(scaleX, 0.4));
        return {
            transform: [
                { translateX: indicatorOffset.value },
                { scaleX },
                { scaleY },
            ] as const,
            width: indicatorWidth.value,
        };
    });

    // Slide Pager Transition
    const pagerTranslateX = useSharedValue(0);
    const isFirstPagerMount = useRef(true);
    const activePageIndex = teacherTab === 'tracker' ? 0 : teacherTab === 'preview' ? 1 : 2;

    useEffect(() => {
        if (viewportWidth > 0) {
            const targetX = -activePageIndex * viewportWidth;
            if (isFirstPagerMount.current) {
                pagerTranslateX.value = targetX;
                isFirstPagerMount.current = false;
            } else {
                pagerTranslateX.value = withSpring(targetX, {
                    damping: 22,
                    stiffness: 180,
                    mass: 0.8,
                });
            }
        }
    }, [activePageIndex, viewportWidth, pagerTranslateX]);

    const pagerAnimatedStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: pagerTranslateX.value }],
    }));

    useWebTrackpadSwipe(['tracker', 'preview', 'create'], teacherTab, (newTab) => {
        setTeacherTab(newTab as any);
    });
    const [createTitle, setCreateTitle] = useState('');
    const [createExamDate, setCreateExamDate] = useState(new Date(Date.now() + 14 * 86400000));
    const [createStartDate, setCreateStartDate] = useState(new Date());
    const [showCreateExamPicker, setShowCreateExamPicker] = useState(false);
    const [showCreateStartPicker, setShowCreateStartPicker] = useState(false);
    const [units, setUnits] = useState<SyllabusUnit[]>([]);
    const [selectedUnitIds, setSelectedUnitIds] = useState<string[]>([]);
    const [creatingTimetable, setCreatingTimetable] = useState(false);
    const [classStudents, setClassStudents] = useState<Student[]>([]);
    const [studentsProgress, setStudentsProgress] = useState<Record<string, Record<string, any>>>({});

    // Modals
    const [showTimetableModal, setShowTimetableModal] = useState(false);
    const [showPathModal, setShowPathModal] = useState(false);
    const [selectedChapterRevision, setSelectedChapterRevision] = useState<ChapterRevision | null>(null);
    const [selectedQuizTask, setSelectedQuizTask] = useState<ExamPrepTask | null>(null);
    const [jumpAheadTask, setJumpAheadTask] = useState<ExamPrepTask | null>(null);
    const [uploadingResource, setUploadingResource] = useState(false);

    const loadData = useCallback(async () => {
        if (!classId) return;
        try {
            // 1. Fetch class timetables
            const timetables = await examPrepService.listTimetables(classId);
            const published = timetables.filter(t => t.status === 'published');
            const targetTt = published[0] || timetables[0] || null;
            setActiveTimetable(targetTt);

            if (targetTt) {
                const ttData = await examPrepService.getTasksForTimetable(targetTt.id);
                setTasks(ttData.tasks || []);
                setPreference(ttData.preference || null);

                // Calculate progress
                const completed = (ttData.tasks || []).filter(t => t.student_progress?.status === 'completed' || t.student_progress?.status === 'revision_completed');
                const revised = (ttData.tasks || []).filter(t => t.student_progress?.status === 'revision_completed');
                const total = Math.max(1, (ttData.tasks || []).length);
                setLearningPct(Math.round((completed.length / total) * 100));
                setRevisionPct(Math.round((revised.length / total) * 100));
            } else {
                setTasks([]);
                setLearningPct(0);
                setRevisionPct(0);
                if (isTeacher) {
                    setTeacherTab('create');
                }
            }

            // Load syllabus units & class students for teachers from DB
            if (isTeacher) {
                try {
                    const syl = await teacherService.getSyllabus(classId).catch(() => null);
                    if (syl && Array.isArray(syl.units) && syl.units.length > 0) {
                        setUnits(syl.units);
                        setSelectedUnitIds(syl.units.map(u => u.id));
                    } else {
                        const classSyl = await classService.getSyllabusTopics(classId).catch(() => null);
                        if (classSyl && Array.isArray(classSyl.units) && classSyl.units.length > 0) {
                            setUnits(classSyl.units as any);
                            setSelectedUnitIds(classSyl.units.map((u: any) => u.id));
                        } else {
                            setUnits([]);
                            setSelectedUnitIds([]);
                        }
                    }
                } catch {
                    setUnits([]);
                    setSelectedUnitIds([]);
                }

                try {
                    const studs = await peopleService.getStudents(classId).catch(() => []);
                    const studentList = Array.isArray(studs) ? studs : [];
                    setClassStudents(studentList);

                    const progMap: Record<string, Record<string, any>> = {};
                    for (const s of studentList) {
                        if (s.id) {
                            const raw = await AsyncStorage.getItem(`@selaura_student_progress_${s.id}`);
                            if (raw) {
                                try {
                                    progMap[s.id] = JSON.parse(raw);
                                } catch {}
                            }
                        }
                    }
                    setStudentsProgress(progMap);
                } catch {
                    setClassStudents([]);
                    setStudentsProgress({});
                }
            }

            // 2. Fetch class exam resources (from Exam Spaces)
            try {
                const spaces = await examService.listSpaces(classId);
                const allRes: ExamResource[] = [];
                for (const space of (spaces || [])) {
                    if (space.id) {
                        const rList = await examService.getResources(space.id).catch(() => []);
                        if (Array.isArray(rList)) allRes.push(...rList);
                    }
                }
                setResources(allRes);
            } catch {
                // Silently fallback
            }
        } catch (e: any) {
            console.warn('Failed to load Exam Mode data:', e);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [classId]);

    useEffect(() => {
        loadData();
    }, [loadData]);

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
            showAlert(`Learning mode set to ${newPath.toUpperCase()}`, 'success');
        } catch {
            showAlert('Failed to update preference', 'error');
        }
    };

    const handlePickResource = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: '*/*',
                copyToCacheDirectory: true
            });
            if (result.canceled || !result.assets?.length) return;
            const asset = result.assets[0];
            setUploadingResource(true);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

            const upload = await publishService.uploadFile(asset.uri, asset.name, asset.mimeType || 'application/pdf');
            // Attach to first exam space or create space placeholder
            const spaces = await examService.listSpaces(classId);
            let targetSpaceId = spaces[0]?.id;
            if (!targetSpaceId) {
                const created = await examService.createSpace(classId, {
                    title: 'Course Exam Materials',
                    description: JSON.stringify({ syllabus: [], todos: [] }),
                    exam_date: activeTimetable?.exam_date || new Date().toISOString()
                } as any);
                targetSpaceId = created.id;
            }

            await examService.createResource(targetSpaceId, {
                title: asset.name,
                file_url: upload.file_url,
                type: asset.mimeType || 'application/pdf'
            });

            showAlert('Study material uploaded successfully!', 'success');
            await loadData();
        } catch (e: any) {
            showAlert(e?.message || 'Failed to upload resource', 'error');
        } finally {
            setUploadingResource(false);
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
        const tIdx = currentList.findIndex(t => t.id === task.id);
        const status = task.student_progress?.status || 'not_started';
        const isDone = status === 'completed' || status === 'revision_completed';
        const isNextActive = !isDone && (tIdx === 0 || currentList[tIdx - 1]?.student_progress?.status === 'completed' || currentList[tIdx - 1]?.student_progress?.status === 'revision_completed');

        // If not completed and not the next active task, user is jumping ahead
        if (!isDone && !isNextActive) {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            setJumpAheadTask(task);
            return;
        }

        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        if (task.node_type === 'quiz') {
            const unitTasks = currentList.filter(t => (t.chapter_name || t.unit_id) === (task.chapter_name || task.unit_id));
            const studyTask = unitTasks.find(t => t.node_type === 'study');
            const studyDone = !studyTask || studyTask.student_progress?.status === 'completed' || studyTask.student_progress?.status === 'revision_completed';
            if (!studyDone) {
                showAlert(`Please complete the Study Quest for ${task.chapter_name} first before taking the Quiz!`, 'info');
                return;
            }
            setSelectedQuizTask(task);
        } else {
            navigation.navigate('ExamTaskLearn', {
                task,
                timetableId: activeTimetable.id,
                initialPath: preference?.selected_path || 'detailed'
            });
        }
    };

    const handleOpenChapterRevision = async (unitId: string, unlocked: boolean, chapterName: string) => {
        if (!activeTimetable) return;
        if (!unlocked) {
            showAlert(`Complete all quests in ${chapterName} to unlock chapter notes and formulas!`, 'info');
            return;
        }
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        try {
            const rev = await examPrepService.getChapterRevision(activeTimetable.id, unitId);
            setSelectedChapterRevision(rev);
        } catch {
            showAlert('Failed to load chapter revision', 'error');
        }
    };

    const handleOpenFinalRevision = () => {
        if (!activeTimetable) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        navigation.navigate('FinalOverallRevision', { timetableId: activeTimetable.id });
    };

    const handleCreateAndPublishFromPage = async () => {
        if (!createTitle.trim()) {
            showAlert('Please enter an examination name', 'error');
            return;
        }
        if (selectedUnitIds.length === 0) {
            showAlert('Please select at least one syllabus unit', 'error');
            return;
        }
        setCreatingTimetable(true);
        try {
            const created = await examPrepService.createTimetable({
                classId,
                title: createTitle.trim(),
                examDate: createExamDate.toISOString(),
                prepStartDate: createStartDate.toISOString()
            });

            const selectedUnits = units.filter(u => selectedUnitIds.includes(u.id));
            await examPrepService.generateTasks(
                created.id,
                selectedUnits,
                createExamDate.toISOString(),
                createStartDate.toISOString()
            );

            await examPrepService.publishTimetable(created.id, classId);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            showAlert('Examination roadmap deployed successfully!', 'success');
            await loadData();
            setTeacherTab('tracker');
        } catch (e: any) {
            showAlert(e?.message || 'Failed to create roadmap', 'error');
        } finally {
            setCreatingTimetable(false);
        }
    };

    // Filter quests
    const filteredTasks = tasks.filter(t => {
        const matchesSearch = !searchQuery ||
            t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (t.chapter_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (t.sub_topics || []).some(st => st.toLowerCase().includes(searchQuery.toLowerCase()));

        if (!matchesSearch) return false;
        if (filter === 'high_yield') return t.importance === 'VERY_HIGH';
        if (filter === 'bookmarked') return t.is_bookmarked;
        return true;
    });

    // Group filtered tasks by Chapter / Unit
    const chaptersMap: Record<string, ExamPrepTask[]> = {};
    filteredTasks.forEach(t => {
        const cName = t.chapter_name || 'Unit I: Core Foundations';
        if (!chaptersMap[cName]) chaptersMap[cName] = [];
        chaptersMap[cName].push(t);
    });

    const daysRemaining = activeTimetable
        ? Math.max(0, Math.ceil((new Date(activeTimetable.exam_date).getTime() - Date.now()) / 86400000))
        : 0;

    const activePathLabel = preference?.selected_path === 'intensive'
        ? 'Intensive Revision (High Yield)'
        : preference?.selected_path === 'quick'
            ? 'Quick Learning (Summary & Recaps)'
            : 'Detailed Learning (Comprehensive)';

    const renderRoadmapCreator = () => (
        <View style={styles.creationPageWrapper}>
            <View style={[styles.stackedDashboardContainer, { backgroundColor: isDark ? '#141D26' : '#FFFFFF', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                {/* Header Strip */}
                <View style={styles.trackerTopStrip}>
                    <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                            <View style={[styles.iconBadge, { backgroundColor: isDark ? 'rgba(20,184,166,0.18)' : '#F0FDF4' }]}>
                                <Sparkle size={18} color={c.primary} weight="bold" />
                            </View>
                            <Text style={[styles.trackerHeading, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                {activeTimetable ? 'Edit & Update Examination Roadmap' : 'Configure & Deploy Examination Roadmap'}
                            </Text>
                        </View>
                        <Text style={{ fontSize: 13, color: isDark ? '#8B949E' : colors.textSecondary }}>
                            Distribute syllabus units into structured Duolingo-style milestones (1 Study Quest + 1 Mastery Quiz per unit).
                        </Text>
                    </View>
                </View>

                {/* Stacked Form Section */}
                <View style={styles.stackedFormSection}>
                    {/* Examination Name */}
                    <View style={styles.formFieldBlock}>
                        <Text style={[styles.fieldLabel, { color: isDark ? '#E2E8F0' : colors.textPrimary }]}>
                            Examination Name *
                        </Text>
                        <TextInput
                            value={createTitle}
                            onChangeText={setCreateTitle}
                            placeholder="e.g. Semester 5 Finals, Midterm Examination"
                            placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                            style={[styles.textInput, {
                                backgroundColor: isDark ? '#0D1117' : '#F8FAFC',
                                borderColor: isDark ? 'rgba(255,255,255,0.1)' : '#CBD5E1',
                                color: isDark ? '#F0F6FC' : colors.textPrimary
                            }]}
                        />
                    </View>

                    {/* Date Pickers */}
                    <View style={styles.dateRow}>
                        <View style={{ flex: 1, position: 'relative' }}>
                            <Text style={[styles.fieldLabel, { color: isDark ? '#E2E8F0' : colors.textPrimary }]}>
                                Prep Start Date
                            </Text>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => setShowCreateStartPicker(!showCreateStartPicker)}
                                style={[styles.datePickerBtn, {
                                    backgroundColor: isDark ? '#0D1117' : '#F8FAFC',
                                    borderColor: isDark ? 'rgba(255,255,255,0.1)' : '#CBD5E1'
                                }]}
                            >
                                <CalendarBlank size={16} color={c.primary} />
                                <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: isDark ? '#F0F6FC' : colors.textPrimary }}>
                                    {format(createStartDate, 'MMM d, yyyy')}
                                </Text>
                            </TouchableOpacity>

                            {showCreateStartPicker && (
                                <IOSDatePickerDropdown
                                    value={createStartDate}
                                    onChange={(d) => {
                                        setCreateStartDate(d);
                                        setShowCreateStartPicker(false);
                                        if (d > createExamDate) {
                                            setCreateExamDate(new Date(d.getTime() + 7 * 86400000));
                                        }
                                    }}
                                    onClose={() => setShowCreateStartPicker(false)}
                                    title="Select Prep Start Date"
                                    minimumDate={new Date()}
                                    disablePastDates={true}
                                />
                            )}
                        </View>

                        <View style={{ flex: 1, position: 'relative' }}>
                            <Text style={[styles.fieldLabel, { color: isDark ? '#E2E8F0' : colors.textPrimary }]}>
                                Examination Date *
                            </Text>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => setShowCreateExamPicker(!showCreateExamPicker)}
                                style={[styles.datePickerBtn, {
                                    backgroundColor: isDark ? '#0D1117' : '#F8FAFC',
                                    borderColor: isDark ? 'rgba(255,255,255,0.1)' : '#CBD5E1'
                                }]}
                            >
                                <CalendarBlank size={16} color={c.primary} />
                                <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: isDark ? '#F0F6FC' : colors.textPrimary }}>
                                    {format(createExamDate, 'MMM d, yyyy')}
                                </Text>
                            </TouchableOpacity>

                            {showCreateExamPicker && (
                                <IOSDatePickerDropdown
                                    value={createExamDate}
                                    onChange={(d) => {
                                        setCreateExamDate(d);
                                        setShowCreateExamPicker(false);
                                    }}
                                    onClose={() => setShowCreateExamPicker(false)}
                                    title="Select Examination Date"
                                    minimumDate={createStartDate}
                                    disablePastDates={true}
                                />
                            )}
                        </View>
                    </View>

                    {/* Preparation Window Summary Notice */}
                    <View style={[styles.prepWindowNotice, { backgroundColor: isDark ? 'rgba(20,184,166,0.12)' : '#F0FDF4', borderColor: isDark ? 'rgba(20,184,166,0.25)' : '#BBF7D0' }]}>
                        <Clock size={16} color={c.primary} weight="bold" />
                        <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: c.primary, flex: 1 }}>
                            {Math.max(1, Math.ceil((createExamDate.getTime() - createStartDate.getTime()) / 86400000))} days preparation window (final 2 days reserved for subject recap & final quiz).
                        </Text>
                    </View>
                </View>

                {/* Unified Syllabus Units Table Stack */}
                <View style={[styles.stackedSection, { borderTopWidth: 1, borderTopColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9' }]}>
                    <View style={styles.sectionHeaderRow}>
                        <View>
                            <Text style={[styles.sectionSubHeading, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                Relevant Syllabus Units ({selectedUnitIds.length}/{units.length} selected)
                            </Text>
                            <Text style={{ fontSize: 12, color: isDark ? '#8B949E' : colors.textSecondary }}>
                                Select the syllabus units to bundle into Duolingo quests for this subject
                            </Text>
                        </View>

                        <TouchableOpacity
                            onPress={() => {
                                if (selectedUnitIds.length === units.length) {
                                    setSelectedUnitIds([]);
                                } else {
                                    setSelectedUnitIds(units.map(u => u.id));
                                }
                            }}
                        >
                            <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: c.primary }}>
                                {selectedUnitIds.length === units.length ? 'Deselect All' : 'Select All'}
                            </Text>
                        </TouchableOpacity>
                    </View>

                    {/* Stacked Unit Rows in a unified container */}
                    <View style={[styles.stackedTableBox, { borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                        {units.length === 0 ? (
                            <View style={{ padding: spacing.lg, alignItems: 'center' }}>
                                <Text style={{ fontSize: 13, color: isDark ? '#8B949E' : colors.textSecondary }}>
                                    No syllabus units loaded for this subject yet.
                                </Text>
                            </View>
                        ) : (
                            units.map((unit, uIdx) => {
                                const isSelected = selectedUnitIds.includes(unit.id);
                                return (
                                    <TouchableOpacity
                                        key={unit.id}
                                        activeOpacity={0.8}
                                        onPress={() => {
                                            if (isSelected) {
                                                setSelectedUnitIds(selectedUnitIds.filter(id => id !== unit.id));
                                            } else {
                                                setSelectedUnitIds([...selectedUnitIds, unit.id]);
                                            }
                                        }}
                                        style={[
                                            styles.stackedUnitRow,
                                            uIdx > 0 && { borderTopWidth: 1, borderTopColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9' },
                                            isSelected && { backgroundColor: isDark ? 'rgba(20,184,166,0.08)' : '#F0FDF4' }
                                        ]}
                                    >
                                        <View style={[styles.checkboxCircle, isSelected && { backgroundColor: c.primary, borderColor: c.primary }]}>
                                            {isSelected && <Check size={14} color="#FFFFFF" weight="bold" />}
                                        </View>

                                        <View style={[styles.unitNumberPill, { backgroundColor: isDark ? 'rgba(20,184,166,0.18)' : '#F0FDF4' }]}>
                                            <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: c.primary }}>UNIT {uIdx + 1}</Text>
                                        </View>

                                        <View style={{ flex: 1, paddingHorizontal: 6 }}>
                                            <Text style={[styles.unitSelectTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]} numberOfLines={1}>
                                                {unit.name}
                                            </Text>
                                            <Text style={{ fontSize: 12, color: isDark ? '#8B949E' : colors.textSecondary, marginTop: 1 }}>
                                                {unit.topics?.length || 1} topics included • 1 Study Quest + 1 Mastery Quiz
                                            </Text>
                                        </View>

                                        <View style={[styles.highYieldTag, { backgroundColor: isDark ? 'rgba(245,158,11,0.15)' : '#FEF3C7' }]}>
                                            <Text style={[styles.highYieldText, { color: '#F59E0B' }]}>16M High-Yield</Text>
                                        </View>
                                    </TouchableOpacity>
                                );
                            })
                        )}
                    </View>
                </View>

                {/* Stacked Footer Action Bar */}
                <View style={[styles.stackedFooterBar, { borderTopWidth: 1, borderTopColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9' }]}>
                    <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={handleCreateAndPublishFromPage}
                        disabled={creatingTimetable}
                        style={[styles.deployBtn, { backgroundColor: c.primary, opacity: creatingTimetable ? 0.7 : 1 }]}
                    >
                        {creatingTimetable ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                            <>
                                <Sparkle size={18} color="#FFFFFF" weight="bold" />
                                <Text style={styles.deployBtnText}>
                                    Publish & Deploy Student Roadmap
                                </Text>
                            </>
                        )}
                    </TouchableOpacity>
                </View>
            </View>
        </View>
    );

    const renderProgressiveTracker = () => {
        const totalEnrolled = classStudents.length;

        // Calculate student completion metrics
        const studentStats = classStudents.map(stud => {
            const sId = stud.id;
            const sProg = studentsProgress[sId] || {};
            let completedTasks = 0;
            let masteredUnits = 0;

            Object.keys(chaptersMap).forEach(cName => {
                const cTasks = chaptersMap[cName] || [];
                const studyTask = cTasks.find(t => t.node_type === 'study');
                const quizTask = cTasks.find(t => t.node_type === 'quiz');

                const studyDone = studyTask ? (sProg[studyTask.id]?.status === 'completed' || sProg[studyTask.id]?.status === 'revision_completed') : false;
                const quizDone = quizTask ? (sProg[quizTask.id]?.status === 'completed' || sProg[quizTask.id]?.status === 'revision_completed') : false;

                if (studyDone) completedTasks++;
                if (quizDone) completedTasks++;
                if ((!studyTask || studyDone) && (!quizTask || quizDone)) {
                    masteredUnits++;
                }
            });

            const totalTasksCount = Math.max(1, tasks.length);
            const progressPct = Math.round((completedTasks / totalTasksCount) * 100);

            return {
                student: stud,
                completedTasks,
                masteredUnits,
                progressPct,
                status: progressPct === 100 ? 'Mastered' : progressPct >= 50 ? 'On Track' : progressPct > 0 ? 'In Progress' : 'Not Started',
            };
        });

        const totalUnitsCount = Object.keys(chaptersMap).length;
        const classAvgCoverage = totalEnrolled > 0
            ? Math.round(studentStats.reduce((acc, curr) => acc + curr.progressPct, 0) / totalEnrolled)
            : 0;

        const onTrackCount = studentStats.filter(s => s.status === 'On Track' || s.status === 'Mastered').length;
        const atRiskCount = studentStats.filter(s => s.status === 'Not Started' || (s.progressPct < 30 && totalUnitsCount > 0)).length;

        return (
            <View style={styles.trackerWrapper}>
                {activeTimetable ? (
                    <View style={[styles.stackedDashboardContainer, { backgroundColor: isDark ? '#141D26' : '#FFFFFF', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                        {/* Header & Overview stats strip */}
                        <View style={styles.trackerTopStrip}>
                            <View style={{ flex: 1 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                                    <View style={[styles.activeStatusDot, { backgroundColor: '#10B981' }]} />
                                    <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: '#10B981', letterSpacing: 0.5 }}>
                                        PUBLISHED & ACTIVE
                                    </Text>
                                    <Text style={{ fontSize: 12, color: isDark ? '#8B949E' : colors.textSecondary }}>• Exam on {format(new Date(activeTimetable.exam_date), 'MMM d, yyyy')}</Text>
                                </View>
                                <Text style={[styles.trackerHeading, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                    {activeTimetable.title} — Student Progressive Tracker
                                </Text>
                                <Text style={{ fontSize: 13, color: isDark ? '#8B949E' : colors.textSecondary }}>
                                    Real-time syllabus completion and mastery monitoring across all {totalEnrolled} enrolled students.
                                </Text>
                            </View>

                            <TouchableOpacity
                                onPress={() => setTeacherTab('preview')}
                                style={[styles.previewPillBtn, { backgroundColor: isDark ? 'rgba(20,184,166,0.15)' : '#F0FDF4', borderColor: isDark ? 'rgba(20,184,166,0.3)' : '#BBF7D0' }]}
                            >
                                <Eye size={14} color={c.primary} weight="bold" />
                                <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: c.primary }}>Preview Student View →</Text>
                            </TouchableOpacity>
                        </View>

                        {/* Metric Summary Bar Stacked inside header */}
                        <View style={[styles.overviewStatsRow, { borderTopColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9', borderBottomColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9' }]}>
                            <View style={styles.compactStatPill}>
                                <Text style={[styles.compactStatVal, { color: c.primary }]}>{classAvgCoverage}%</Text>
                                <Text style={[styles.compactStatLabel, { color: isDark ? '#8B949E' : colors.textSecondary }]}>Class Syllabus Coverage</Text>
                            </View>
                            <View style={[styles.statDivider, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]} />
                            <View style={styles.compactStatPill}>
                                <Text style={[styles.compactStatVal, { color: '#10B981' }]}>{onTrackCount}</Text>
                                <Text style={[styles.compactStatLabel, { color: isDark ? '#8B949E' : colors.textSecondary }]}>Students On Track</Text>
                            </View>
                            <View style={[styles.statDivider, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]} />
                            <View style={styles.compactStatPill}>
                                <Text style={[styles.compactStatVal, { color: atRiskCount > 0 ? '#F43F5E' : '#10B981' }]}>{atRiskCount}</Text>
                                <Text style={[styles.compactStatLabel, { color: isDark ? '#8B949E' : colors.textSecondary }]}>At-Risk Students</Text>
                            </View>
                            <View style={[styles.statDivider, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]} />
                            <View style={styles.compactStatPill}>
                                <Text style={[styles.compactStatVal, { color: '#6366F1' }]}>{daysRemaining}d</Text>
                                <Text style={[styles.compactStatLabel, { color: isDark ? '#8B949E' : colors.textSecondary }]}>Days to Exam</Text>
                            </View>
                        </View>

                        {/* Section 1: Unit Progressive Mastery Table */}
                        <View style={styles.stackedSection}>
                            <View style={styles.sectionHeaderRow}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                    <GraduationCap size={16} color={c.primary} weight="bold" />
                                    <Text style={[styles.sectionSubHeading, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                        Syllabus Units Mastery Breakdown ({totalUnitsCount} Units)
                                    </Text>
                                </View>
                                <Text style={{ fontSize: 12, color: isDark ? '#8B949E' : colors.textSecondary }}>
                                    Aggregated across enrolled students
                                </Text>
                            </View>

                            {/* Table Header */}
                            <View style={[styles.tableHeaderRow, { backgroundColor: isDark ? '#0D1117' : '#F8FAFC' }]}>
                                <Text style={[styles.tableColHeader, { flex: 2.5, color: isDark ? '#94A3B8' : colors.textSecondary }]}>UNIT & CONTENT</Text>
                                <Text style={[styles.tableColHeader, { flex: 1.5, color: isDark ? '#94A3B8' : colors.textSecondary }]}>STUDY QUEST</Text>
                                <Text style={[styles.tableColHeader, { flex: 1.5, color: isDark ? '#94A3B8' : colors.textSecondary }]}>MASTERY QUIZ</Text>
                                <Text style={[styles.tableColHeader, { flex: 2, color: isDark ? '#94A3B8' : colors.textSecondary }]}>CLASS PROGRESS</Text>
                                <Text style={[styles.tableColHeader, { width: 90, textAlign: 'right', color: isDark ? '#94A3B8' : colors.textSecondary }]}>ACTION</Text>
                            </View>

                            {/* Stacked Rows with divider */}
                            {Object.keys(chaptersMap).map((chapterName, idx) => {
                                const chTasks = chaptersMap[chapterName] || [];
                                const studyTask = chTasks.find(t => t.node_type === 'study');
                                const quizTask = chTasks.find(t => t.node_type === 'quiz');

                                let studyDoneCount = 0;
                                let quizDoneCount = 0;
                                classStudents.forEach(s => {
                                    const sProg = studentsProgress[s.id] || {};
                                    if (studyTask && (sProg[studyTask.id]?.status === 'completed' || sProg[studyTask.id]?.status === 'revision_completed')) {
                                        studyDoneCount++;
                                    }
                                    if (quizTask && (sProg[quizTask.id]?.status === 'completed' || sProg[quizTask.id]?.status === 'revision_completed')) {
                                        quizDoneCount++;
                                    }
                                });

                                const unitTasksTotal = (studyTask ? 1 : 0) + (quizTask ? 1 : 0);
                                const totalPossible = totalEnrolled * Math.max(1, unitTasksTotal);
                                const totalDone = studyDoneCount + quizDoneCount;
                                const unitPct = totalPossible > 0 ? Math.round((totalDone / totalPossible) * 100) : 0;

                                return (
                                    <View key={idx} style={[styles.stackedRow, { borderBottomColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9' }]}>
                                        <View style={{ flex: 2.5, paddingRight: 8 }}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                                                <View style={[styles.unitNumberPill, { backgroundColor: isDark ? 'rgba(20,184,166,0.18)' : '#F0FDF4' }]}>
                                                    <Text style={{ fontSize: 10, fontFamily: 'Outfit-Bold', color: c.primary }}>UNIT {idx + 1}</Text>
                                                </View>
                                                <Text style={{ fontSize: 11, color: '#F59E0B', fontFamily: 'Outfit-Bold' }}>16M High-Yield</Text>
                                            </View>
                                            <Text style={[styles.stackedUnitTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]} numberOfLines={1}>
                                                {chapterName}
                                            </Text>
                                            <Text style={{ fontSize: 11, color: isDark ? '#8B949E' : colors.textSecondary }}>
                                                {chTasks.length} Milestones ({studyTask?.sub_topics?.length || 0} Topics)
                                            </Text>
                                        </View>

                                        <View style={{ flex: 1.5 }}>
                                            <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: isDark ? '#E2E8F0' : colors.textPrimary }}>
                                                {studyDoneCount}/{totalEnrolled} Done
                                            </Text>
                                            <Text style={{ fontSize: 11, color: isDark ? '#8B949E' : colors.textSecondary }}>
                                                {totalEnrolled > 0 ? `${Math.round((studyDoneCount / totalEnrolled) * 100)}%` : '0%'}
                                            </Text>
                                        </View>

                                        <View style={{ flex: 1.5 }}>
                                            <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: isDark ? '#E2E8F0' : colors.textPrimary }}>
                                                {quizDoneCount}/{totalEnrolled} Done
                                            </Text>
                                            <Text style={{ fontSize: 11, color: isDark ? '#8B949E' : colors.textSecondary }}>
                                                {totalEnrolled > 0 ? `${Math.round((quizDoneCount / totalEnrolled) * 100)}%` : '0%'}
                                            </Text>
                                        </View>

                                        <View style={{ flex: 2, paddingRight: 12 }}>
                                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                                                <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: c.primary }}>{unitPct}%</Text>
                                                <Text style={{ fontSize: 10, color: isDark ? '#8B949E' : colors.textSecondary }}>Class Mastery</Text>
                                            </View>
                                            <View style={[styles.progTrack, { backgroundColor: isDark ? '#0D1117' : '#E2E8F0', height: 6 }]}>
                                                <View style={[styles.progFill, { width: `${unitPct}%`, backgroundColor: unitPct === 100 ? '#10B981' : c.primary }]} />
                                            </View>
                                        </View>

                                        <View style={{ width: 90, alignItems: 'flex-end' }}>
                                            <TouchableOpacity
                                                onPress={() => {
                                                    if (studyTask) handleOpenTask(studyTask);
                                                }}
                                                style={[styles.inspectBtn, { borderColor: isDark ? 'rgba(255,255,255,0.1)' : '#CBD5E1' }]}
                                            >
                                                <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: c.primary }}>Inspect →</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                );
                            })}
                        </View>

                        {/* Section 2: Student Preparation Roster */}
                        <View style={[styles.stackedSection, { borderTopWidth: 1, borderTopColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9' }]}>
                            <View style={styles.sectionHeaderRow}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                    <Users size={16} color={c.primary} weight="bold" />
                                    <Text style={[styles.sectionSubHeading, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                        Student Preparation Roster ({classStudents.length} Enrolled)
                                    </Text>
                                </View>

                                {classStudents.length > 0 && (
                                    <TouchableOpacity
                                        onPress={() => showAlert(`Push notification reminder sent to all ${classStudents.length} students!`, 'success')}
                                        style={[styles.remindBtn, { backgroundColor: isDark ? 'rgba(20,184,166,0.15)' : '#F0FDF4', borderColor: isDark ? 'rgba(20,184,166,0.3)' : '#BBF7D0' }]}
                                    >
                                        <PaperPlaneTilt size={13} color={c.primary} weight="bold" />
                                        <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: c.primary }}>
                                            Nudge All ({classStudents.length})
                                        </Text>
                                    </TouchableOpacity>
                                )}
                            </View>

                            {/* Table Header */}
                            <View style={[styles.tableHeaderRow, { backgroundColor: isDark ? '#0D1117' : '#F8FAFC' }]}>
                                <Text style={[styles.tableColHeader, { flex: 2.5, color: isDark ? '#94A3B8' : colors.textSecondary }]}>STUDENT</Text>
                                <Text style={[styles.tableColHeader, { flex: 1.5, color: isDark ? '#94A3B8' : colors.textSecondary }]}>UNITS MASTERED</Text>
                                <Text style={[styles.tableColHeader, { flex: 2, color: isDark ? '#94A3B8' : colors.textSecondary }]}>SYLLABUS PROGRESS</Text>
                                <Text style={[styles.tableColHeader, { flex: 1.2, color: isDark ? '#94A3B8' : colors.textSecondary }]}>STATUS</Text>
                                <Text style={[styles.tableColHeader, { width: 80, textAlign: 'right', color: isDark ? '#94A3B8' : colors.textSecondary }]}>NUDGE</Text>
                            </View>

                            {studentStats.length === 0 ? (
                                <View style={{ padding: spacing.xl, alignItems: 'center', justifyContent: 'center' }}>
                                    <Text style={{ fontSize: 13, color: isDark ? '#8B949E' : colors.textSecondary }}>
                                        No students currently enrolled in this class.
                                    </Text>
                                </View>
                            ) : (
                                studentStats.map((stat, sIdx) => {
                                    const stud = stat.student as any;
                                    const studentName = stud.full_name || stud.name || stud.user?.full_name || 'Student';
                                    const studentEmail = stud.email || stud.user?.email || '';
                                    const regNo = stud.register_number || stud.role || '';

                                    return (
                                        <View key={stud.id || sIdx} style={[styles.stackedRow, { borderBottomColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9' }]}>
                                            <View style={{ flex: 2.5, flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 8 }}>
                                                <View style={[styles.avatarCircle, { backgroundColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
                                                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: c.primary }}>
                                                        {studentName?.[0]?.toUpperCase() || 'S'}
                                                    </Text>
                                                </View>
                                                <View style={{ flex: 1 }}>
                                                    <Text style={[styles.studentRosterName, { color: isDark ? '#F0F6FC' : colors.textPrimary }]} numberOfLines={1}>
                                                        {studentName}
                                                    </Text>
                                                    <Text style={{ fontSize: 11, color: isDark ? '#8B949E' : colors.textSecondary }} numberOfLines={1}>
                                                        {regNo ? `${regNo} • ` : ''}{studentEmail}
                                                    </Text>
                                                </View>
                                            </View>

                                            <View style={{ flex: 1.5 }}>
                                                <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: isDark ? '#E2E8F0' : colors.textPrimary }}>
                                                    {stat.masteredUnits} / {totalUnitsCount} Units
                                                </Text>
                                                <Text style={{ fontSize: 11, color: isDark ? '#8B949E' : colors.textSecondary }}>
                                                    {stat.completedTasks} Tasks Done
                                                </Text>
                                            </View>

                                            <View style={{ flex: 2, paddingRight: 12 }}>
                                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                                                    <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: stat.progressPct === 100 ? '#10B981' : c.primary }}>
                                                        {stat.progressPct}%
                                                    </Text>
                                                </View>
                                                <View style={[styles.progTrack, { backgroundColor: isDark ? '#0D1117' : '#E2E8F0', height: 6 }]}>
                                                    <View style={[styles.progFill, { width: `${stat.progressPct}%`, backgroundColor: stat.progressPct === 100 ? '#10B981' : c.primary }]} />
                                                </View>
                                            </View>

                                            <View style={{ flex: 1.2 }}>
                                                <View style={[styles.statusTagPill, {
                                                    backgroundColor: stat.status === 'Mastered' ? (isDark ? 'rgba(16,185,129,0.15)' : '#ECFDF5') :
                                                        stat.status === 'On Track' ? (isDark ? 'rgba(20,184,166,0.15)' : '#F0FDF4') :
                                                        stat.status === 'In Progress' ? (isDark ? 'rgba(99,102,241,0.15)' : '#EEF2FF') :
                                                        (isDark ? 'rgba(245,158,11,0.15)' : '#FEF3C7')
                                                }]}>
                                                    <Text style={{
                                                        fontSize: 10,
                                                        fontFamily: 'Outfit-Bold',
                                                        color: stat.status === 'Mastered' ? '#10B981' :
                                                            stat.status === 'On Track' ? c.primary :
                                                            stat.status === 'In Progress' ? '#6366F1' : '#F59E0B'
                                                    }}>
                                                        {stat.status.toUpperCase()}
                                                    </Text>
                                                </View>
                                            </View>

                                            <View style={{ width: 80, alignItems: 'flex-end' }}>
                                                <TouchableOpacity
                                                    onPress={() => showAlert(`Reminder sent to ${studentName}`, 'success')}
                                                    style={[styles.smallNudgeBtn, { borderColor: isDark ? 'rgba(255,255,255,0.1)' : '#CBD5E1' }]}
                                                >
                                                    <PaperPlaneTilt size={11} color={c.primary} />
                                                    <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: c.primary }}>Nudge</Text>
                                                </TouchableOpacity>
                                            </View>
                                        </View>
                                    );
                                })
                            )}
                        </View>
                    </View>
                ) : (
                    <View style={[styles.emptyCard, { backgroundColor: isDark ? '#141D26' : '#FFFFFF', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                        <View style={[styles.emptyIconCircle, { backgroundColor: isDark ? 'rgba(20,184,166,0.18)' : '#F0FDF4' }]}>
                            <Sparkle size={44} color={c.primary} weight="duotone" />
                        </View>
                        <Text style={[styles.emptyTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                            No Examination Roadmap Yet
                        </Text>
                        <Text style={[styles.emptyDesc, { color: isDark ? '#8B949E' : colors.textSecondary }]}>
                            Create a structured Duolingo-style exam preparation roadmap for your students to track their daily syllabus learning and revision.
                        </Text>
                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={() => setTeacherTab('create')}
                            style={[styles.primaryActionBtn, { backgroundColor: c.primary, marginTop: spacing.lg }]}
                        >
                            <PlusCircle size={18} color="#FFFFFF" weight="bold" />
                            <Text style={styles.primaryActionText}>Create Examination Roadmap</Text>
                        </TouchableOpacity>
                    </View>
                )}
            </View>
        );
    };

    const renderRoadmap = (previewMode: boolean) => (
        <View>
                                {/* Teacher Preview Sticky Header */}
                                {previewMode && (
                                    <View style={[styles.previewModeBanner, { backgroundColor: isDark ? 'rgba(245,158,11,0.15)' : '#FEF3C7', borderColor: '#F59E0B' }]}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                                            <Eye size={18} color="#D97706" weight="bold" />
                                            <View style={{ flex: 1 }}>
                                                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: '#D97706' }}>
                                                    STUDENT PREVIEW MODE
                                                </Text>
                                                <Text style={{ fontSize: 11, color: isDark ? '#FDE68A' : '#92400E' }}>
                                                    Experiencing the live interactive Duolingo roadmap as students see it
                                                </Text>
                                            </View>
                                        </View>
                                        <TouchableOpacity
                                            onPress={() => setTeacherTab('tracker')}
                                            style={[styles.exitPreviewBtn, { backgroundColor: '#D97706' }]}
                                        >
                                            <Text style={styles.exitPreviewBtnText}>Exit Preview</Text>
                                        </TouchableOpacity>
                                    </View>
                                )}

                                {/* ── Active Exam Countdown & Progress Hero Card ── */}
                                {activeTimetable ? (
                                    <View style={[styles.heroCard, { backgroundColor: isDark ? '#141D26' : '#FFFFFF', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                                        <View style={styles.heroTopRow}>
                                            <View style={{ flex: 1 }}>
                                                <Text style={[styles.heroExamTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]} numberOfLines={1}>
                                                    {activeTimetable.title}
                                                </Text>
                                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                                                    <CalendarBlank size={14} color={isDark ? '#8B949E' : colors.textSecondary} />
                                                    <Text style={{ fontSize: 13, color: isDark ? '#8B949E' : colors.textSecondary }}>
                                                        Exam on {format(new Date(activeTimetable.exam_date), 'MMMM d, yyyy')}
                                                    </Text>
                                                </View>
                                            </View>

                                            <View style={[styles.countdownBox, { backgroundColor: isDark ? 'rgba(20,184,166,0.18)' : '#E6F4EA' }]}>
                                                <Text style={[styles.countdownNum, { color: c.primary }]}>{daysRemaining}</Text>
                                                <Text style={[styles.countdownLabel, { color: c.primary }]}>DAYS LEFT</Text>
                                            </View>
                                        </View>

                                        {/* Dual Progress Bars */}
                                        <View style={{ marginTop: spacing.md, gap: 8 }}>
                                            <View>
                                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                                                    <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: isDark ? '#E2E8F0' : colors.textPrimary }}>
                                                        Quest Learning Coverage
                                                    </Text>
                                                    <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: c.primary }}>{learningPct}%</Text>
                                                </View>
                                                <View style={[styles.progTrack, { backgroundColor: isDark ? '#0D1117' : '#E2E8F0' }]}>
                                                    <View style={[styles.progFill, { width: `${learningPct}%`, backgroundColor: c.primary }]} />
                                                </View>
                                            </View>

                                            <View>
                                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                                                    <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: isDark ? '#E2E8F0' : colors.textPrimary }}>
                                                        Revision Mastery
                                                    </Text>
                                                    <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: '#F59E0B' }}>{revisionPct}%</Text>
                                                </View>
                                                <View style={[styles.progTrack, { backgroundColor: isDark ? '#0D1117' : '#E2E8F0' }]}>
                                                    <View style={[styles.progFill, { width: `${revisionPct}%`, backgroundColor: '#F59E0B' }]} />
                                                </View>
                                            </View>
                                        </View>
                                    </View>
                                ) : (
                                    <View style={[styles.emptyCard, { backgroundColor: isDark ? '#141D26' : '#FFFFFF', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                                        <View style={[styles.emptyIconCircle, { backgroundColor: isDark ? 'rgba(20,184,166,0.18)' : '#F0FDF4' }]}>
                                            <Sparkle size={44} color={c.primary} weight="duotone" />
                                        </View>
                                        <Text style={[styles.emptyTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                            No Examination Roadmap Yet
                                        </Text>
                                        <Text style={[styles.emptyDesc, { color: isDark ? '#8B949E' : colors.textSecondary }]}>
                                            Your teacher has not published an examination preparation schedule for this subject yet.
                                        </Text>
                                    </View>
                                )}

                        {/* ── Course Study Materials Carousel (Essential from Exam Spaces) ── */}
                        {resources.length > 0 && (
                            <View style={styles.resourceSection}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                        <FileText size={16} color={c.primary} weight="bold" />
                                        <Text style={[styles.sectionHeading, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                            Course Study Materials ({resources.length})
                                        </Text>
                                    </View>
                                </View>

                                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
                                    {resources.map((res, rIdx) => (
                                        <TouchableOpacity
                                            key={res.id || rIdx}
                                            activeOpacity={0.8}
                                            onPress={() => {
                                                if (res.file_url) Linking.openURL(res.file_url).catch(() => showAlert('Cannot open resource URL', 'error'));
                                            }}
                                            style={[
                                                styles.resourceCard,
                                                {
                                                    backgroundColor: isDark ? '#141D26' : '#FFFFFF',
                                                    borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0'
                                                }
                                            ]}
                                        >
                                            <View style={[styles.resourceIconCircle, { backgroundColor: isDark ? 'rgba(20,184,166,0.18)' : '#F0FDF4' }]}>
                                                <FileText size={18} color={c.primary} weight="bold" />
                                            </View>
                                            <View style={{ flex: 1, minWidth: 100, maxWidth: 180 }}>
                                                <Text style={[styles.resourceTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]} numberOfLines={1}>
                                                    {res.title || 'Study Guide'}
                                                </Text>
                                                <Text style={{ fontSize: 11, color: isDark ? '#8B949E' : colors.textSecondary, marginTop: 2 }}>
                                                    {res.type?.split('/')[1]?.toUpperCase() || 'PDF'}
                                                </Text>
                                            </View>
                                            <DownloadSimple size={16} color={c.primary} />
                                        </TouchableOpacity>
                                    ))}
                                </ScrollView>
                            </View>
                        )}

                        {/* ── High-Yield Filter Strip (Essential from Important Topics) ── */}
                        {tasks.length > 0 && (
                            <View style={styles.filterBarRow}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                    <GraduationCap size={16} color={c.primary} weight="bold" />
                                    <Text style={[styles.sectionHeading, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                        Learning Quest Map ({tasks.length} Quests)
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
                                        onPress={() => setFilter('high_yield')}
                                        style={[styles.filterPill, filter === 'high_yield' && [styles.filterPillActive, { backgroundColor: '#F59E0B' }]]}
                                    >
                                        <Text style={[styles.filterPillText, { color: filter === 'high_yield' ? '#FFFFFF' : colors.textSecondary }]}>High Yield (16M)</Text>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        onPress={() => setFilter('bookmarked')}
                                        style={[styles.filterPill, filter === 'bookmarked' && [styles.filterPillActive, { backgroundColor: c.primary }]]}
                                    >
                                        <Star size={11} color={filter === 'bookmarked' ? '#FFFFFF' : '#F59E0B'} weight="fill" />
                                        <Text style={[styles.filterPillText, { color: filter === 'bookmarked' ? '#FFFFFF' : colors.textSecondary }]}>Saved</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        )}

                        {/* ── DUOLINGO-STYLE CONTINUOUS CURVED LEARNING ROADMAP ── */}
                        <View style={styles.duoPathContainer}>
                            {filteredTasks.map((task, tIdx) => {
                                const status = task.student_progress?.status || 'not_started';
                                const isDone = status === 'completed' || status === 'revision_completed';
                                const isRevised = status === 'revision_completed';
                                const isNextActive = !isDone && (tIdx === 0 || filteredTasks[tIdx - 1]?.student_progress?.status === 'completed' || filteredTasks[tIdx - 1]?.student_progress?.status === 'revision_completed');

                                const prevOffset = tIdx > 0 ? getNodeOffset(tIdx - 1, isDesktop) : 0;
                                const currOffset = getNodeOffset(tIdx, isDesktop);

                                const isNewUnit = tIdx === 0 || (task.chapter_name && task.chapter_name !== filteredTasks[tIdx - 1]?.chapter_name);

                                const isHovered = hoveredTaskId === task.id;
                                const isPopoverActive = activePopoverTaskId === task.id;
                                const showPopover = isHovered || isPopoverActive;

                                return (
                                    <React.Fragment key={task.id}>
                                        {/* Curving Bezier Road Line Connector directly from Previous Circle */}
                                        {tIdx > 0 && (
                                            <CurvedPathConnector
                                                prevOffset={prevOffset}
                                                currOffset={currOffset}
                                                connectorHeight={84}
                                                svgWidth={isDesktop ? 440 : 280}
                                                isCompleted={
                                                    filteredTasks[tIdx - 1]?.student_progress?.status === 'completed' ||
                                                    filteredTasks[tIdx - 1]?.student_progress?.status === 'revision_completed'
                                                }
                                                isDark={isDark}
                                                shadeColor="#FCD24E"
                                                underShadeColor="#F49C13"
                                            />
                                        )}

                                        {/* Interactive Stepping Stone Node */}
                                        <View
                                            style={[
                                                styles.duoNodeWrapper,
                                                {
                                                    transform: [{ translateX: currOffset }],
                                                    zIndex: showPopover ? 9999 : (100 - tIdx),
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
                                            {/* Duolingo 3D Tactile Stepping Stone Button (Pulses the circle itself when active) */}
                                            <PulsingCircleWrapper isPulsing={isNextActive}>
                                                <TouchableOpacity
                                                    activeOpacity={0.85}
                                                    onPress={() => {
                                                        if (Platform.OS === 'web') {
                                                            handleOpenTask(task);
                                                        } else {
                                                            if (activePopoverTaskId === task.id) {
                                                                handleOpenTask(task);
                                                            } else {
                                                                setActivePopoverTaskId(task.id);
                                                            }
                                                        }
                                                    }}
                                                    style={styles.duoCircleTouch}
                                                >
                                                    <Duolingo3DButton
                                                        size={86}
                                                        depth={7}
                                                        faceColor={
                                                            isDone || isRevised ? '#FCD24E' :
                                                            isNextActive ? '#FCD24E' :
                                                            (isDark ? '#273549' : '#E5E5E5')
                                                        }
                                                        baseColor={
                                                            isDone || isRevised ? '#F49C13' :
                                                            isNextActive ? '#F49C13' :
                                                            (isDark ? '#192433' : '#CECECE')
                                                        }
                                                    >
                                                        {isRevised ? (
                                                            <Star size={36} color="#FFFFFF" weight="fill" />
                                                        ) : isDone ? (
                                                            <Check size={38} color="#FFFFFF" weight="bold" />
                                                        ) : isNextActive ? (
                                                            task.node_type === 'quiz' ? (
                                                                <Brain size={38} color="#FFFFFF" weight="bold" />
                                                            ) : (
                                                                <BookOpen size={38} color="#FFFFFF" weight="fill" />
                                                            )
                                                        ) : (
                                                            task.node_type === 'quiz' ? (
                                                                <Brain size={30} color={isDark ? '#64748B' : '#AFAFAF'} />
                                                            ) : (
                                                                <Lock size={30} color={isDark ? '#64748B' : '#AFAFAF'} weight="bold" />
                                                            )
                                                        )}
                                                    </Duolingo3DButton>

                                                    {/* Floating Start Bubble on Next Active Quest */}
                                                    {isNextActive && (
                                                        <View style={[styles.startBadgePill, { borderColor: '#FCD24E' }]}>
                                                            <Text style={[styles.startBadgeText, { color: '#F49C13' }]}>
                                                                {task.node_type === 'quiz' ? 'QUIZ' : 'START'}
                                                            </Text>
                                                        </View>
                                                    )}
                                                </TouchableOpacity>
                                            </PulsingCircleWrapper>

                                            {/* Floating Description Card Connected to Circle (Shown on Hover / Tap) */}
                                            {showPopover && (
                                                <View
                                                    style={[
                                                        isDesktop
                                                            ? (currOffset >= 0 ? styles.hoverCardAnchorRight : styles.hoverCardAnchorLeft)
                                                            : styles.hoverCardAnchorBottom,
                                                    ]}
                                                >
                                                    {isDesktop && (
                                                        <>
                                                            <View style={[styles.connectorDot, { backgroundColor: '#F49C13', borderColor: isDark ? '#141D26' : '#FFFFFF' }]} />
                                                            <View style={[styles.connectorLine, { backgroundColor: '#F49C13' }]} />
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
                                                                    {task.node_type === 'quiz' ? 'MASTERY QUIZ' : 'STUDY QUEST'}
                                                                </Text>
                                                            </View>
                                                            <View style={styles.highYieldTag}>
                                                                <Text style={styles.highYieldText}>
                                                                    {task.node_type === 'quiz' ? '10 Marks Core' : '16 Marks High-Yield'}
                                                                </Text>
                                                            </View>
                                                        </View>

                                                        {isDone && (
                                                            <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: '#D97706' }}>
                                                                {task.node_type === 'quiz' ? '+50 XP Earned' : '+35 XP Earned'}
                                                            </Text>
                                                        )}
                                                    </View>

                                                    <Text style={[styles.duoCardTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]} numberOfLines={2}>
                                                        {task.title.replace(/^(Quest \d+:\s*|Quiz:\s*)/i, '')}
                                                    </Text>

                                                    {/* QUIZ: Subheadings in Bulletin Points for Quick Remembrance */}
                                                    {task.node_type === 'quiz' && task.sub_topics && task.sub_topics.length > 0 && (
                                                        <View style={[styles.quizBulletCard, { backgroundColor: isDark ? '#0D1117' : '#F8FAFC' }]}>
                                                            <Text style={[styles.quizBulletHeader, { color: isDark ? '#94A3B8' : colors.textSecondary }]}>
                                                                Key Syllabus Subheadings for Fast Recall:
                                                            </Text>
                                                            <View style={{ gap: 4, marginTop: 4 }}>
                                                                {task.sub_topics.slice(0, 6).map((st, sIdx) => (
                                                                    <View key={sIdx} style={styles.quizBulletRow}>
                                                                        <Text style={styles.quizBulletDot}>•</Text>
                                                                        <Text style={[styles.quizBulletText, { color: isDark ? '#E2E8F0' : colors.textPrimary }]} numberOfLines={1}>
                                                                            {st}
                                                                        </Text>
                                                                    </View>
                                                                ))}
                                                                {task.sub_topics.length > 6 && (
                                                                    <Text style={{ fontSize: 11, color: isDark ? '#64748B' : colors.textMuted, marginLeft: 8 }}>
                                                                        +{task.sub_topics.length - 6} more subheadings
                                                                    </Text>
                                                                )}
                                                            </View>
                                                        </View>
                                                    )}

                                                    {/* STUDY QUEST: Bundled Syllabus Topics Preview */}
                                                    {task.node_type !== 'quiz' && task.sub_topics && task.sub_topics.length > 0 && (
                                                        <View style={{ gap: 4, marginTop: 4 }}>
                                                            <Text style={{ fontSize: 12, color: isDark ? '#8B949E' : colors.textSecondary, fontFamily: 'Outfit-Medium' }}>
                                                                Bundles {task.sub_topics.length} syllabus topics:
                                                            </Text>
                                                            <Text style={{ fontSize: 13, color: isDark ? '#CBD5E1' : colors.textPrimary }} numberOfLines={2}>
                                                                {task.sub_topics.join(' • ')}
                                                            </Text>
                                                        </View>
                                                    )}

                                                    <View style={styles.duoCardMeta}>
                                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                                                            <Clock size={13} color={colors.textSecondary} />
                                                            <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                                                                {task.node_type === 'quiz' ? '~10 mins • 5 Questions' : `~${task.estimated_minutes} mins`}
                                                            </Text>
                                                        </View>
                                                    </View>

                                                    <TouchableOpacity
                                                        activeOpacity={0.85}
                                                        onPress={() => handleOpenTask(task)}
                                                        style={[
                                                            styles.popoverActionBtn,
                                                            {
                                                                backgroundColor: isDone
                                                                    ? (isDark ? 'rgba(245,158,11,0.2)' : '#FEF3C7')
                                                                    : '#F49C13'
                                                            }
                                                        ]}
                                                    >
                                                        <Text style={[
                                                            styles.popoverActionBtnText,
                                                            { color: isDone ? '#D97706' : '#FFFFFF' }
                                                        ]}>
                                                            {isDone
                                                                ? (task.node_type === 'quiz' ? 'Review Quiz Score →' : 'Review Quest →')
                                                                : (task.node_type === 'quiz' ? 'Start Mastery Quiz →' : 'Start Study Quest →')}
                                                        </Text>
                                                    </TouchableOpacity>
                                                </View>
                                            </View>
                                        )}
                                        </View>
                                    </React.Fragment>
                                );
                            })}
                        </View>

                        {/* ── Curved Connector to Capstone Final Revision Node ── */}
                        {filteredTasks.length > 0 && (
                            <CurvedPathConnector
                                prevOffset={getNodeOffset(filteredTasks.length - 1, isDesktop)}
                                currOffset={0}
                                connectorHeight={84}
                                svgWidth={isDesktop ? 440 : 280}
                                isCompleted={filteredTasks.every(t => t.student_progress?.status === 'completed' || t.student_progress?.status === 'revision_completed')}
                                isDark={isDark}
                                primaryColor="#F49C13"
                                shadeColor="#FCD24E"
                                underShadeColor="#F49C13"
                            />
                        )}

                        {/* ── Capstone Final Revision Node at End of All Units ── */}
                        {filteredTasks.length > 0 && (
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
                                <PulsingCircleWrapper isPulsing={filteredTasks.length > 0 && filteredTasks.every(t => t.student_progress?.status === 'completed' || t.student_progress?.status === 'revision_completed')}>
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

                                {/* Floating Popover on Hover/Click */}
                                {(hoveredCapstone || activePopoverCapstone) && (
                                    <View
                                        style={[
                                            isDesktop ? styles.hoverCardAnchorRight : styles.hoverCardAnchorBottom,
                                        ]}
                                    >
                                        {isDesktop && (
                                            <>
                                                <View style={[styles.connectorDot, { backgroundColor: '#F49C13', borderColor: isDark ? '#141D26' : '#FFFFFF' }]} />
                                                <View style={[styles.connectorLine, { backgroundColor: '#F49C13' }]} />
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
                                        <Text style={{ fontSize: 12, color: isDark ? '#8B949E' : colors.textSecondary, marginTop: 8 }}>
                                            Comprehensive formula sheet, key recall flashcards, and final comprehensive subject assessment.
                                        </Text>
                                        <TouchableOpacity
                                            activeOpacity={0.85}
                                            onPress={handleOpenFinalRevision}
                                            style={[styles.popoverActionBtn, { backgroundColor: '#F49C13', marginTop: 12 }]}
                                        >
                                            <Text style={[styles.popoverActionBtnText, { color: '#FFFFFF' }]}>
                                                Start Capstone Recap & Quiz →
                                            </Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            )}
                            </View>
                        )}
                            </View>
    );

    if (loading) {
        return (
            <View style={[styles.loadingContainer, { backgroundColor: isDark ? c.bg : '#F8FAFC' }]}>
                <ActivityIndicator size="large" color={c.primary} />
                <Text style={{ marginTop: 12, color: colors.textSecondary, fontFamily: 'Outfit-Medium' }}>
                    Loading Exam Preparation Mode...
                </Text>
            </View>
        );
    }

    return (
        <View style={[styles.container, { backgroundColor: isDark ? c.bg : '#F8FAFC' }]}>
            {/* Top Toolbar */}
            <View style={[styles.topToolbar, isDesktop && styles.desktopTopToolbar, isTeacher && { borderBottomWidth: 0, borderBottomColor: 'transparent' }]}>
                <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <View style={[styles.iconBadge, { backgroundColor: isDark ? 'rgba(20,184,166,0.18)' : '#F0FDF4' }]}>
                            <Sparkle size={18} color={c.primary} weight="bold" />
                        </View>
                        <Text style={[styles.toolbarTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                            {isTeacher ? 'Exam Mode • Educator Control Center' : 'Exam Mode'}
                        </Text>
                    </View>
                    <Text style={{ fontSize: 12, color: isDark ? '#8B949E' : colors.textSecondary, marginTop: 2 }}>
                        {isTeacher
                            ? (activeTimetable ? `${activeTimetable.title} • Live class preparation hub` : 'Create and publish structured exam preparation roadmaps')
                            : (activeTimetable ? activeTimetable.title : 'Structured Duolingo-style exam preparation quest')}
                    </Text>
                </View>

                {isTeacher ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={handlePickResource}
                            disabled={uploadingResource}
                            style={[styles.outlineActionBtn, { borderColor: isDark ? 'rgba(255,255,255,0.15)' : '#CBD5E1' }]}
                        >
                            {uploadingResource ? (
                                <ActivityIndicator size="small" color={c.primary} />
                            ) : (
                                <>
                                    <Plus size={15} color={isDark ? '#F0F6FC' : colors.textPrimary} weight="bold" />
                                    <Text style={[styles.outlineActionText, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>Add Material</Text>
                                </>
                            )}
                        </TouchableOpacity>

                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={() => setTeacherTab('create')}
                            style={[styles.primaryActionBtn, { backgroundColor: c.primary }]}
                        >
                            <PlusCircle size={16} color="#FFFFFF" weight="bold" />
                            <Text style={styles.primaryActionText}>
                                {activeTimetable ? 'New Roadmap' : '+ Create Roadmap'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => setShowPathModal(true)}
                        style={[styles.pathChipBtn, { backgroundColor: isDark ? 'rgba(20,184,166,0.15)' : '#F0FDF4', borderColor: c.primary }]}
                    >
                        {preference?.selected_path === 'intensive' ? (
                            <Fire size={14} color="#F59E0B" weight="fill" />
                        ) : preference?.selected_path === 'quick' ? (
                            <Lightning size={14} color={c.primary} weight="fill" />
                        ) : (
                            <BookOpen size={14} color={c.primary} weight="bold" />
                        )}
                        <Text style={[styles.pathChipText, { color: c.primary }]}>
                            {preference?.selected_path?.toUpperCase() || 'DETAILED'}
                        </Text>
                    </TouchableOpacity>
                )}
            </View>

            {/* ── TEACHER NAVIGATION MENU BAR (Distinguished Segmented Style) ── */}
            {isTeacher && (
                <View style={[
                    styles.underlineMenuBarContainer,
                    isDesktop && styles.desktopUnderlineMenuBar,
                    {
                        backgroundColor: isDark ? '#141D26' : '#FFFFFF',
                        borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0',
                    }
                ]}>
                    <View style={styles.underlineTrack}>
                        <View style={styles.tabsRow}>
                            {TEACHER_TABS.map((tab) => {
                                const isActive = teacherTab === tab.key;
                                const IconComp = tab.icon;
                                const label = tab.key === 'create' && activeTimetable ? 'Edit / New Roadmap' : tab.label;
                                return (
                                    <TouchableOpacity
                                        key={tab.key}
                                        accessibilityRole="tab"
                                        accessibilityState={{ selected: isActive }}
                                        activeOpacity={0.75}
                                        onLayout={(e) => {
                                            const { x, width } = e.nativeEvent.layout;
                                            tabLayouts.current[tab.key] = { x, width };
                                            if (teacherTab === tab.key) {
                                                updateIndicatorPosition(tab.key, false);
                                            }
                                        }}
                                        onPress={() => {
                                            Haptics.selectionAsync();
                                            setTeacherTab(tab.key);
                                            updateIndicatorPosition(tab.key, true);
                                        }}
                                        style={[
                                            styles.tabBtn,
                                            isActive && {
                                                backgroundColor: isDark ? 'rgba(20,184,166,0.12)' : 'rgba(20,184,166,0.07)',
                                            }
                                        ]}
                                    >
                                        <IconComp
                                            size={17}
                                            color={isActive ? c.primary : (isDark ? '#94A3B8' : '#64748B')}
                                            weight={isActive ? 'duotone' : 'regular'}
                                        />
                                        <Text
                                            style={[
                                                styles.tabText,
                                                { color: isActive ? (isDark ? '#F1F5F9' : colors.textPrimary) : (isDark ? '#94A3B8' : '#64748B') },
                                                isActive && styles.tabTextActive,
                                            ]}
                                        >
                                            {label}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        {/* Animated Sliding Spring Tube Indicator (Matte Greyish-Teal Underline) */}
                        <AnimatedReanimated.View
                            pointerEvents="none"
                            style={[
                                styles.tabIndicatorContainer,
                                indicatorStyle,
                            ]}
                        >
                            <View
                                style={[
                                    styles.tabIndicatorBar,
                                    { backgroundColor: isDark ? c.primary : '#498E87' },
                                ]}
                            />
                        </AnimatedReanimated.View>
                    </View>
                </View>
            )}

            {isTeacher ? (
                /* ── TEACHER SLIDE PAGER (Smooth Horizontal Spring Transitions) ── */
                <View
                    style={styles.pagerViewport}
                    onLayout={(e) => {
                        const w = e.nativeEvent.layout.width;
                        if (w > 0 && w !== viewportWidth) {
                            setViewportWidth(w);
                        }
                    }}
                >
                    <AnimatedReanimated.View
                        style={[
                            styles.pagerTrack,
                            { width: viewportWidth * 3 },
                            pagerAnimatedStyle,
                        ]}
                    >
                        {/* Page 0: Progressive Tracker */}
                        <View style={[styles.pagerSlide, { width: viewportWidth }]}>
                            <ScrollView
                                style={{ flex: 1 }}
                                contentContainerStyle={[styles.scrollContent, isDesktop && styles.desktopScrollContent]}
                                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={c.primary} colors={[c.primary]} />}
                                showsVerticalScrollIndicator={false}
                            >
                                {renderProgressiveTracker()}
                            </ScrollView>
                        </View>

                        {/* Page 1: Preview Student Roadmap */}
                        <View style={[styles.pagerSlide, { width: viewportWidth }]}>
                            <ScrollView
                                style={{ flex: 1 }}
                                contentContainerStyle={[styles.scrollContent, isDesktop && styles.desktopScrollContent]}
                                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={c.primary} colors={[c.primary]} />}
                                showsVerticalScrollIndicator={false}
                            >
                                {renderRoadmap(true)}
                            </ScrollView>
                        </View>

                        {/* Page 2: Roadmap Creator */}
                        <View style={[styles.pagerSlide, { width: viewportWidth }]}>
                            <ScrollView
                                style={{ flex: 1 }}
                                contentContainerStyle={[styles.scrollContent, isDesktop && styles.desktopScrollContent]}
                                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={c.primary} colors={[c.primary]} />}
                                showsVerticalScrollIndicator={false}
                            >
                                {renderRoadmapCreator()}
                            </ScrollView>
                        </View>
                    </AnimatedReanimated.View>
                </View>
            ) : (
                /* ── STUDENT DIRECT ROADMAP VIEW ── */
                <ScrollView
                    style={{ flex: 1 }}
                    contentContainerStyle={[styles.scrollContent, isDesktop && styles.desktopScrollContent]}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={c.primary} colors={[c.primary]} />}
                    showsVerticalScrollIndicator={false}
                >
                    {renderRoadmap(false)}
                </ScrollView>
            )}

            {/* Unit Mastery Quiz Modal */}
            <ExamUnitQuizModal
                visible={!!selectedQuizTask}
                onClose={() => setSelectedQuizTask(null)}
                task={selectedQuizTask}
                onQuizCompleted={() => loadData()}
            />

            {/* Timetable Configuration Modal (Immediate Pop Out & Publish) */}
            <TimetableManagerModal
                visible={showTimetableModal}
                onClose={() => setShowTimetableModal(false)}
                classId={classId}
                onPublished={() => loadData()}
            />

            {/* Chapter Revision Modal */}
            {selectedChapterRevision && (
                <ChapterRevisionModal
                    visible={!!selectedChapterRevision}
                    onClose={() => setSelectedChapterRevision(null)}
                    revision={selectedChapterRevision}
                />
            )}

            {/* Jump Ahead & Reorder Confirmation Modal */}
            <JumpAheadModal
                visible={!!jumpAheadTask}
                targetTask={jumpAheadTask}
                onClose={() => setJumpAheadTask(null)}
                onConfirm={handleConfirmJumpAhead}
                isDark={isDark}
                primaryColor={c.primary}
            />

            {/* Student Learning Path Selection Modal */}
            <GlassBottomSheet desktopWidth={540} visible={showPathModal} onClose={() => setShowPathModal(false)}>
                <View style={[styles.pathModalCard, { backgroundColor: isDark ? '#141D26' : '#FFFFFF', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                    <Text style={[styles.modalTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                        Choose Your Learning Mode
                    </Text>
                    <Text style={{ fontSize: 13, color: isDark ? '#8B949E' : colors.textSecondary, marginTop: 4, marginBottom: spacing.md }}>
                        Switch learning modes at any time. Your task progress and earned XP are always preserved.
                    </Text>

                    <View style={{ gap: spacing.sm }}>
                        <TouchableOpacity
                            onPress={() => handleSwitchLearningPath('detailed')}
                            style={[
                                styles.pathOptionCard,
                                preference?.selected_path === 'detailed' && { borderColor: c.primary, backgroundColor: isDark ? 'rgba(20,184,166,0.12)' : '#F0FDF4' }
                            ]}
                        >
                            <BookOpen size={24} color={c.primary} weight="bold" />
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.pathOptionTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>Detailed Learning</Text>
                                <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                                    Full theoretical explanations, architectures, step-by-step examples.
                                </Text>
                            </View>
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={() => handleSwitchLearningPath('quick')}
                            style={[
                                styles.pathOptionCard,
                                preference?.selected_path === 'quick' && { borderColor: c.primary, backgroundColor: isDark ? 'rgba(20,184,166,0.12)' : '#F0FDF4' }
                            ]}
                        >
                            <Lightning size={24} color={c.primary} weight="fill" />
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.pathOptionTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>Quick Learning</Text>
                                <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                                    High-yield bullet points, essential formulas, and core takeaways.
                                </Text>
                            </View>
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={() => handleSwitchLearningPath('intensive')}
                            style={[
                                styles.pathOptionCard,
                                preference?.selected_path === 'intensive' && { borderColor: '#F59E0B', backgroundColor: isDark ? 'rgba(245,158,11,0.12)' : '#FEF3C7' }
                            ]}
                        >
                            <Fire size={24} color="#F59E0B" weight="fill" />
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.pathOptionTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>Intensive Revision</Text>
                                <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                                    Exam question focus, 16-mark scoring tips, and mnemonics.
                                </Text>
                            </View>
                        </TouchableOpacity>
                    </View>
                </View>
            </GlassBottomSheet>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, width: '100%' },
    loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    topToolbar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.md,
        paddingTop: spacing.sm,
        paddingBottom: spacing.sm,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(0,0,0,0.06)'
    },
    desktopTopToolbar: {
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.md,
        paddingBottom: spacing.md
    },
    toolbarTitle: {
        fontSize: 20,
        fontFamily: 'Outfit-Bold'
    },
    iconBadge: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center'
    },
    primaryActionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: 10
    },
    primaryActionText: {
        color: '#FFFFFF',
        fontFamily: 'Outfit-Bold',
        fontSize: 13
    },
    outlineActionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 10,
        borderWidth: 1
    },
    outlineActionText: {
        fontFamily: 'Outfit-Medium',
        fontSize: 13
    },
    pathChipBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 20,
        borderWidth: 1
    },
    pathChipText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold'
    },
    scrollContent: {
        padding: spacing.md,
        paddingBottom: 90
    },
    desktopScrollContent: {
        paddingHorizontal: spacing['2xl'],
        paddingBottom: 120,
        width: '100%'
    },
    heroCard: {
        borderRadius: 20,
        borderWidth: 1,
        padding: spacing.xl,
        marginBottom: spacing.lg
    },
    heroTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between'
    },
    heroExamTitle: {
        fontSize: 24,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.3
    },
    countdownBox: {
        paddingHorizontal: 22,
        paddingVertical: 12,
        borderRadius: 16,
        alignItems: 'center'
    },
    countdownNum: {
        fontSize: 34,
        fontFamily: 'Outfit-Bold',
        lineHeight: 38
    },
    countdownLabel: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.6
    },
    progTrack: {
        height: 10,
        borderRadius: 5,
        overflow: 'hidden'
    },
    progFill: {
        height: '100%',
        borderRadius: 5
    },
    emptyCard: {
        borderRadius: 22,
        borderWidth: 1,
        padding: spacing['2xl'],
        alignItems: 'center',
        marginVertical: spacing.lg
    },
    emptyIconCircle: {
        width: 80,
        height: 80,
        borderRadius: 40,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.md
    },
    emptyTitle: {
        fontSize: 20,
        fontFamily: 'Outfit-Bold',
        marginBottom: 8
    },
    emptyDesc: {
        fontSize: 14,
        textAlign: 'center',
        maxWidth: 480,
        lineHeight: 22
    },
    resourceSection: {
        marginBottom: spacing.lg
    },
    sectionHeading: {
        fontSize: 18,
        fontFamily: 'Outfit-Bold'
    },
    resourceCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 16,
        borderWidth: 1
    },
    resourceIconCircle: {
        width: 42,
        height: 42,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center'
    },
    resourceTitle: {
        fontSize: 14,
        fontFamily: 'Outfit-Medium'
    },
    filterBarRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: spacing.md,
        marginBottom: spacing.lg
    },
    filterPillsRow: {
        flexDirection: 'row',
        gap: 8
    },
    filterPill: {
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: 20,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6
    },
    filterPillActive: {},
    filterPillText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold'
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
    chapterSection: {
        marginBottom: spacing['2xl']
    },
    chapterBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: spacing.lg,
        borderRadius: 20,
        borderWidth: 1,
        marginBottom: spacing.xl
    },
    unitNumberPill: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8
    },
    chapterTitleText: {
        fontSize: 20,
        fontFamily: 'Outfit-Bold',
        marginTop: 4
    },
    chapterGateBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 12,
        borderWidth: 1
    },
    chapterGateText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold'
    },
    duoPathContainer: {
        position: 'relative',
        paddingVertical: spacing.md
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
        left: 88,
        top: -120,
        bottom: -120,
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
        right: 88,
        top: -120,
        bottom: -120,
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
        width: 44,
        height: 3,
        borderRadius: 2,
        zIndex: 1,
    },
    duoPopoverLeft: {
        position: 'absolute',
        right: 108,
        top: -16,
    },
    duoPopoverRight: {
        position: 'absolute',
        left: 108,
        top: -16,
    },
    duoPopoverBottom: {
        position: 'absolute',
        top: 102,
        alignSelf: 'center',
    },
    popoverArrow: {
        position: 'absolute',
        width: 14,
        height: 14,
        transform: [{ rotate: '45deg' }],
        zIndex: 1,
    },
    popoverArrowLeft: {
        left: -8,
        top: 38,
        borderLeftWidth: 1.5,
        borderBottomWidth: 1.5,
    },
    popoverArrowRight: {
        right: -8,
        top: 38,
        borderRightWidth: 1.5,
        borderTopWidth: 1.5,
    },
    popoverArrowTop: {
        top: -8,
        alignSelf: 'center',
        borderTopWidth: 1.5,
        borderLeftWidth: 1.5,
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
        zIndex: 0
    },
    duoCircleTouch: {
        width: 86,
        height: 86,
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 2,
        ...Platform.select({
            web: { filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.12))' } as any,
            default: { elevation: 6 },
        }),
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
            default: { elevation: 8 }
        })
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
            default: { elevation: 4 }
        })
    },
    startBadgeText: {
        fontSize: 12,
        fontFamily: 'Outfit-ExtraBold',
        color: '#F49C13',
        letterSpacing: 0.5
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
            default: { elevation: 3 }
        })
    },
    questNumPill: {
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 8
    },
    highYieldTag: {
        backgroundColor: '#FEF3C7',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8
    },
    highYieldText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        color: '#D97706'
    },
    duoCardTitle: {
        fontSize: 16,
        fontFamily: 'Outfit-Bold',
        lineHeight: 22
    },
    duoCardMeta: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 8,
        paddingTop: 8,
        borderTopWidth: 1,
        borderTopColor: 'rgba(0,0,0,0.06)'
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
    pathModalCard: {
        padding: spacing.xl,
        borderRadius: 24,
        borderWidth: 1
    },
    modalTitle: {
        fontSize: 20,
        fontFamily: 'Outfit-Bold'
    },
    pathOptionCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        padding: spacing.lg,
        borderRadius: 18,
        borderWidth: 1.5,
        borderColor: 'transparent'
    },
    pathOptionTitle: {
        fontSize: 16,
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
        color: '#6366F1',
        marginRight: 6,
    },
    quizBulletText: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
        flex: 1,
    },
    // Teacher bar & tabs
    teacherTopBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        borderBottomWidth: 0,
    },
    underlineMenuBarContainer: {
        paddingHorizontal: 8,
        paddingVertical: 5,
        borderRadius: 16,
        marginHorizontal: spacing.md,
        marginTop: 4,
        marginBottom: spacing.md,
        borderWidth: 1,
        alignSelf: 'flex-start',
        ...Platform.select({
            web: { boxShadow: '0 2px 12px rgba(0,0,0,0.05)' },
            default: { elevation: 2 },
        }),
    },
    desktopUnderlineMenuBar: {
        marginHorizontal: spacing['2xl'],
        paddingHorizontal: 10,
    },
    underlineTrack: {
        position: 'relative',
        alignSelf: 'flex-start',
    },
    tabsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    tabBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingTop: 8,
        paddingBottom: 12,
        paddingHorizontal: 16,
        borderRadius: 12,
    },
    tabText: {
        fontSize: 14,
        fontFamily: 'Outfit-Medium',
    },
    tabTextActive: {
        fontFamily: 'Outfit-Bold',
    },
    tabIndicatorContainer: {
        position: 'absolute',
        bottom: 2,
        height: 4,
        alignItems: 'center',
        justifyContent: 'center',
    },
    tabIndicatorBar: {
        width: '64%',
        height: 4,
        borderRadius: 999,
    },
    pagerViewport: {
        flex: 1,
        overflow: 'hidden',
        width: '100%',
    },
    pagerTrack: {
        flex: 1,
        flexDirection: 'row',
    },
    pagerSlide: {
        flex: 1,
        height: '100%',
    },
    previewModeBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: spacing.md,
        borderRadius: 16,
        borderWidth: 1.5,
        marginBottom: spacing.md,
    },
    exitPreviewBtn: {
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 10,
    },
    exitPreviewBtnText: {
        color: '#FFFFFF',
        fontFamily: 'Outfit-Bold',
        fontSize: 12,
    },
    // Creation page
    creationPageWrapper: {
        paddingBottom: spacing['2xl'],
    },
    creatorCard: {
        borderRadius: 20,
        borderWidth: 1,
        padding: spacing.xl,
        gap: 16,
        ...Platform.select({
            web: { boxShadow: '0 4px 20px rgba(0,0,0,0.06)' },
            default: { elevation: 3 },
        }),
    },
    creatorHeading: {
        fontSize: 18,
        fontFamily: 'Outfit-Bold',
    },
    formFieldBlock: {
        gap: 6,
    },
    fieldLabel: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    textInput: {
        height: 48,
        borderRadius: 12,
        borderWidth: 1,
        paddingHorizontal: 14,
        fontSize: 14,
        fontFamily: 'Outfit-Medium',
    },
    dateRow: {
        flexDirection: 'row',
        gap: 12,
    },
    datePickerBtn: {
        height: 48,
        borderRadius: 12,
        borderWidth: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 14,
        marginTop: 6,
    },
    prepWindowNotice: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        padding: 12,
        borderRadius: 12,
        borderWidth: 1,
    },
    checkboxCircle: {
        width: 24,
        height: 24,
        borderRadius: 12,
        borderWidth: 2,
        borderColor: '#94A3B8',
        alignItems: 'center',
        justifyContent: 'center',
    },
    unitSelectTitle: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    deployBtn: {
        height: 48,
        borderRadius: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingHorizontal: 20,
    },
    deployBtnText: {
        color: '#FFFFFF',
        fontFamily: 'Outfit-Bold',
        fontSize: 14,
    },
    // Stacked Cohesive Dashboard Styles
    trackerWrapper: {
        paddingBottom: spacing['2xl'],
    },
    stackedDashboardContainer: {
        borderRadius: 20,
        borderWidth: 1,
        overflow: 'hidden',
        ...Platform.select({
            web: { boxShadow: '0 4px 20px rgba(0,0,0,0.06)' },
            default: { elevation: 3 },
        }),
    },
    trackerTopStrip: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: spacing.xl,
        gap: 16,
    },
    activeStatusDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    trackerHeading: {
        fontSize: 18,
        fontFamily: 'Outfit-Bold',
    },
    previewPillBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 10,
        borderWidth: 1,
    },
    overviewStatsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        borderTopWidth: 1,
        borderBottomWidth: 1,
        paddingVertical: 14,
        paddingHorizontal: spacing.lg,
    },
    compactStatPill: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    compactStatVal: {
        fontSize: 22,
        fontFamily: 'Outfit-ExtraBold',
    },
    compactStatLabel: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
        marginTop: 2,
        textAlign: 'center',
    },
    statDivider: {
        width: 1,
        height: 32,
    },
    stackedSection: {
        padding: spacing.xl,
    },
    sectionHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: spacing.md,
    },
    sectionSubHeading: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
    },
    tableHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 8,
        marginBottom: 4,
    },
    tableColHeader: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.5,
    },
    stackedRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 14,
        borderBottomWidth: 1,
    },
    stackedUnitTitle: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    inspectBtn: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
        borderWidth: 1,
    },
    smallNudgeBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 8,
        borderWidth: 1,
    },
    stackedFormSection: {
        padding: spacing.xl,
        gap: 16,
    },
    stackedTableBox: {
        borderRadius: 14,
        borderWidth: 1,
        overflow: 'hidden',
        marginTop: 4,
    },
    stackedUnitRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 14,
    },
    stackedFooterBar: {
        padding: spacing.xl,
        alignItems: 'flex-end',
    },
    remindBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 10,
        borderWidth: 1,
    },
    avatarCircle: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
    },
    studentRosterName: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    statusTagPill: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 6,
    }
});
