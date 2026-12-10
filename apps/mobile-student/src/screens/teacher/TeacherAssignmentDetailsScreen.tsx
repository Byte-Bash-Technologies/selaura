import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, TextInput, ActivityIndicator, Platform, KeyboardAvoidingView, Keyboard, Animated, Easing, ImageBackground, Image, Linking, Dimensions } from 'react-native';
import Reanimated, { useSharedValue, useAnimatedStyle, withSpring, withTiming, withSequence } from 'react-native-reanimated';
import { WebView } from '../../components/ui/WebView';
import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library';

const topHeaderBg = require('../../../assets/header-bg.png');
import { useTheme } from '../../theme/ThemeContext';
import { useUIStore } from '../../stores/uiStore';
import { useAuthStore } from '../../stores/authStore';
import { assignmentService, peopleService, notificationService_api } from '../../services/dataService';
import { downloadAndNotify } from '../../services/fileDownloadService';
import { EmptyView, ErrorView } from '../../components/ui/StateViews';
import { spacing } from '../../theme/tokens';
import { Assignment, AssignmentSubmission } from '../../types';
import { useNeuColors, neuRaised, neuSilkyRaised, neuLiquefiedBead, neuInset } from '../../theme/neuTheme';
import { ArrowLeft, PencilLine, Clipboard, X, CaretDown, CaretUp, DownloadSimple, ArrowUpRight, CaretLeft, CaretRight, FilePdf, FileDoc, FileXls, FilePpt, FileZip, FileVideo, FileAudio, ImageSquare, File, WarningCircle, Calendar, Paperclip, ClockCounterClockwise, Clock, UsersThree, FileText, CheckCircle, CircleIcon, MagnifyingGlass, Minus, Plus } from 'phosphor-react-native';
import { formatDueDate } from '../../utils/dateUtils';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { SelauraAvatar } from '../../components/ui/SelauraAvatar';

const PremiumSegmentedControl = ({
    tabs,
    activeTab,
    onTabChange,
    isDark,
    c,
}: { tabs: { id: string, label: string }[], activeTab: string, onTabChange: (id: string) => void, isDark: boolean, c: any }) => {
    const [internalTab, setInternalTab] = useState(activeTab);
    const [segWidth, setSegWidth] = useState(0);
    const segItemWidth = segWidth > 0 && tabs.length > 0 ? Math.round((segWidth - 8) / tabs.length) : 0;

    useEffect(() => {
        setInternalTab(activeTab);
    }, [activeTab]);

    const activeIndex = Math.max(0, tabs.findIndex((t) => t.id === internalTab));
    const pillOffset = useSharedValue(0);
    const pillScale = useSharedValue(1);
    useEffect(() => {
        pillScale.value = withSequence(
            withTiming(0.93, { duration: 90 }),
            withSpring(1, { damping: 18, stiffness: 240, mass: 0.6 })
        );
        pillOffset.value = withSpring(activeIndex * segItemWidth, {
            damping: 18,
            stiffness: 220,
            mass: 0.65,
        });
    }, [activeIndex, segItemWidth, pillOffset, pillScale]);

    const pillStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: pillOffset.value }, { scale: pillScale.value }] as const,
    }));

    return (
        <View
            onLayout={(e) => setSegWidth(e.nativeEvent.layout.width)}
            style={[
                neuInset(isDark, 23),
                {
                    flexDirection: "row",
                    height: 46,
                    padding: 4,
                    marginHorizontal: spacing.lg,
                    marginBottom: spacing.lg,
                    borderRadius: 23,
                    position: 'relative',
                    backgroundColor: isDark ? c.surface : '#ffffff',
                },
            ]}
        >
            {segItemWidth > 0 && (
                <Reanimated.View
                    pointerEvents="none"
                    style={[
                        {
                            position: 'absolute',
                            top: 4,
                            bottom: 4,
                            left: 4,
                            width: segItemWidth,
                            borderRadius: 18,
                            backgroundColor: c.primary,
                            shadowOpacity: 0,
                            elevation: 0,
                        },
                        pillStyle,
                    ]}
                />
            )}
            {tabs.map((tab) => {
                const isActive = tab.id === internalTab;
                return (
                    <TouchableOpacity
                        key={tab.id}
                        activeOpacity={0.9}
                        onPress={() => {
                            if (!isActive) {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                setInternalTab(tab.id);
                                requestAnimationFrame(() => {
                                    setTimeout(() => {
                                        onTabChange(tab.id);
                                    }, 0);
                                });
                            }
                        }}
                        style={{
                            flex: 1,
                            alignItems: "center",
                            justifyContent: "center",
                            zIndex: 1,
                        }}
                    >
                        <Text
                            style={{
                                fontSize: 14,
                                fontFamily: isActive ? "Outfit-Bold" : "Outfit-Medium",
                                color: isActive ? c.onPrimary : c.secondary,
                                letterSpacing: 0.2,
                            }}
                            numberOfLines={1}
                        >
                            {tab.label}
                        </Text>
                    </TouchableOpacity>
                );
            })}
        </View>
    );
};

type SubmissionAttemptView = {
    key: string;
    attemptNumber: number;
    textContent: string;
    files: NonNullable<AssignmentSubmission['files']>;
    score: number | null;
    teacherComment: string;
    submittedAt: string | null;
    isLate: boolean;
    isLatest: boolean;
};

const normalizeScore = (value: any): number | null => {
    if (value === null || value === undefined || value === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
};

const getSubmissionAttempts = (sub: AssignmentSubmission): SubmissionAttemptView[] => {
    const history = Array.isArray(sub.submission_history)
        ? [...sub.submission_history].sort((a, b) => a.attempt_number - b.attempt_number)
        : [];
    const allFiles = Array.isArray(sub.files) ? sub.files : [];
    const fallbackFiles: NonNullable<AssignmentSubmission['files']> = sub.file_url
        ? [{ url: sub.file_url, name: 'Attached file', attempt_number: null }]
        : [];
    const currentAttempt = sub.current_attempt
        ?? (history.length > 0 ? history[history.length - 1].attempt_number : 1);

    if (history.length === 0) {
        return [{
            key: `${sub.id}-current`,
            attemptNumber: currentAttempt,
            textContent: sub.text_content || '',
            files: allFiles.length > 0 ? allFiles : fallbackFiles,
            score: normalizeScore(sub.score),
            teacherComment: sub.teacher_comment || '',
            submittedAt: sub.submitted_at || null,
            isLate: false,
            isLatest: true,
        }];
    }

    return history.map((entry, index) => {
        const attemptNumber = entry.attempt_number ?? index + 1;
        const isLatest = attemptNumber === currentAttempt;
        let files = allFiles.filter((file) => file.attempt_number === attemptNumber);
        if (files.length === 0 && isLatest) {
            const unnumberedFiles = allFiles.filter((file) => file.attempt_number == null);
            files = unnumberedFiles.length > 0 ? unnumberedFiles : fallbackFiles;
        }
        const historyScore = normalizeScore(entry.score);
        return {
            key: entry.id || `${sub.id}-attempt-${attemptNumber}`,
            attemptNumber,
            textContent: entry.text_content ?? (isLatest ? sub.text_content || '' : ''),
            files,
            score: historyScore ?? (isLatest ? normalizeScore(sub.score) : null),
            teacherComment: entry.teacher_comment ?? (isLatest ? sub.teacher_comment || '' : ''),
            submittedAt: entry.submitted_at ?? (isLatest ? sub.submitted_at || null : null),
            isLate: !!entry.is_late,
            isLatest,
        };
    });
};

type DesktopStudentEntry = {
    key: string;
    sub: AssignmentSubmission | null;
    name: string;
    email?: string;
    studentId?: string;
    attempts: SubmissionAttemptView[];
    isGraded: boolean;
    submittedAt: string | null;
};

const PREVIEW_ZOOM_MIN = 0.5;
const PREVIEW_ZOOM_MAX = 2;
const PREVIEW_ZOOM_STEP = 0.25;

const getNativePreviewZoomScript = (zoom: number) =>
    `document.body.style.zoom = "${zoom}"; document.documentElement.style.zoom = "${zoom}"; true;`;

const LinedPreviewBackdrop = ({ color }: { color: string }) => {
    const [height, setHeight] = useState(0);

    if (Platform.OS === 'web') {
        return React.createElement('div', {
            style: {
                position: 'absolute',
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                pointerEvents: 'none',
                backgroundImage: `repeating-linear-gradient(to bottom, transparent 0px, transparent 31px, ${color} 31px, ${color} 32px)`,
            },
        });
    }

    return (
        <View
            pointerEvents="none"
            onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
            style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}
        >
            {Array.from({ length: Math.ceil(height / 32) }).map((_, index) => (
                <View
                    key={`preview-line-${index}`}
                    style={{
                        position: 'absolute',
                        top: index * 32,
                        left: 0,
                        right: 0,
                        height: StyleSheet.hairlineWidth,
                        backgroundColor: color,
                    }}
                />
            ))}
        </View>
    );
};

const formatDesktopDate = (value?: string | null) => {
    if (!value) return '';
    return new Date(value).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

const formatDesktopTime = (value?: string | null) => {
    if (!value) return '';
    return new Date(value).toLocaleTimeString(undefined, {
        hour: '2-digit',
        minute: '2-digit',
    });
};

const GradingSkeletonBlock = ({
    width,
    height,
    color,
    radius = 8,
    style,
}: {
    width: number | string;
    height: number;
    color: string;
    radius?: number;
    style?: any;
}) => {
    const opacity = useRef(new Animated.Value(0.35)).current;

    useEffect(() => {
        const animation = Animated.loop(
            Animated.sequence([
                Animated.timing(opacity, { toValue: 0.7, duration: 850, useNativeDriver: Platform.OS !== 'web' }),
                Animated.timing(opacity, { toValue: 0.35, duration: 850, useNativeDriver: Platform.OS !== 'web' }),
            ]),
        );
        animation.start();
        return () => animation.stop();
    }, [opacity]);

    return <Animated.View style={[{ width, height, borderRadius: radius, backgroundColor: color, opacity }, style]} />;
};

const GradingHubSkeleton = ({
    isDesktop,
    isDark,
    colors,
    embedded,
    headerPaddingTop,
}: {
    isDesktop: boolean;
    isDark: boolean;
    colors: ReturnType<typeof useNeuColors>;
    embedded: boolean;
    headerPaddingTop: number;
}) => {
    const surface = isDark ? '#10161D' : '#FFFFFF';
    const workspace = isDark ? '#0A0F14' : '#F1F5F9';
    const skeleton = colors.skeleton;
    const border = colors.outlineVariant;

    const studentRows = Array.from({ length: 4 }, (_, index) => (
        <View
            key={`grading-skeleton-student-${index}`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderWidth: 1, borderColor: border, borderRadius: 12, marginBottom: spacing.sm }}
        >
            <GradingSkeletonBlock width={36} height={36} radius={9} color={skeleton} />
            <View style={{ flex: 1, gap: 7 }}>
                <GradingSkeletonBlock width={index % 2 === 0 ? '68%' : '54%'} height={12} color={skeleton} />
                <GradingSkeletonBlock width={index % 2 === 0 ? '45%' : '38%'} height={9} color={skeleton} />
            </View>
            <GradingSkeletonBlock width={48} height={18} radius={999} color={skeleton} />
        </View>
    ));

    const mobileCards = Array.from({ length: 3 }, (_, index) => (
        <View
            key={`grading-skeleton-mobile-${index}`}
            style={{ padding: spacing.md, borderWidth: 1, borderColor: border, borderRadius: 16, backgroundColor: surface, marginBottom: spacing.md }}
        >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <GradingSkeletonBlock width={38} height={38} radius={10} color={skeleton} />
                <View style={{ flex: 1, gap: 7 }}>
                    <GradingSkeletonBlock width={index % 2 === 0 ? '64%' : '52%'} height={13} color={skeleton} />
                    <GradingSkeletonBlock width="36%" height={9} color={skeleton} />
                </View>
                <GradingSkeletonBlock width={52} height={18} radius={999} color={skeleton} />
            </View>
            <GradingSkeletonBlock width="100%" height={10} color={skeleton} style={{ marginTop: spacing.md }} />
            <GradingSkeletonBlock width="74%" height={10} color={skeleton} style={{ marginTop: 7 }} />
        </View>
    ));

    return (
        <View style={{ flex: 1, backgroundColor: embedded ? 'transparent' : colors.bg }}>
            {!embedded && (
                <View
                    style={isDesktop
                        ? { paddingHorizontal: spacing['2xl'], paddingTop: spacing['2xl'], paddingBottom: spacing.xl, backgroundColor: surface, borderBottomWidth: 1, borderBottomColor: border, gap: spacing.md }
                        : { minHeight: 110, paddingTop: headerPaddingTop, paddingHorizontal: spacing.lg, justifyContent: 'flex-end', paddingBottom: spacing.lg, backgroundColor: colors.primary, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 }}
                >
                    {isDesktop ? (
                        <>
                            <GradingSkeletonBlock width={150} height={10} color={skeleton} />
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                                <GradingSkeletonBlock width={40} height={40} radius={20} color={skeleton} />
                                <GradingSkeletonBlock width={180} height={32} color={skeleton} />
                                <GradingSkeletonBlock width={132} height={28} radius={999} color={skeleton} />
                            </View>
                        </>
                    ) : (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                            <GradingSkeletonBlock width={38} height={38} radius={19} color="rgba(255,255,255,0.35)" />
                            <GradingSkeletonBlock width={150} height={24} color="rgba(255,255,255,0.35)" />
                        </View>
                    )}
                </View>
            )}

            {isDesktop ? (
                <ScrollView contentContainerStyle={{ padding: 24, maxWidth: 1280, width: '100%', alignSelf: 'center', gap: 20 }} showsVerticalScrollIndicator={false}>
                    {/* Hero card skeleton */}
                    <View style={{ padding: 22, borderWidth: 1, borderColor: border, borderRadius: 20, backgroundColor: surface, gap: 14 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                            <GradingSkeletonBlock width={120} height={32} radius={10} color={skeleton} />
                            <View style={{ flexDirection: 'row', gap: 8 }}>
                                <GradingSkeletonBlock width={70} height={24} radius={6} color={skeleton} />
                                <GradingSkeletonBlock width={60} height={24} radius={6} color={skeleton} />
                            </View>
                        </View>
                        <GradingSkeletonBlock width="45%" height={26} color={skeleton} />
                        <GradingSkeletonBlock width="60%" height={14} color={skeleton} />
                    </View>

                    {/* Stats row skeleton */}
                    <View style={{ flexDirection: 'row', gap: 16 }}>
                        {[0, 1, 2].map((i) => (
                            <View key={`skel-stat-${i}`} style={{ flex: 1, padding: 20, borderWidth: 1, borderColor: border, borderRadius: 20, backgroundColor: surface, gap: 12 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                    <GradingSkeletonBlock width={42} height={42} radius={12} color={skeleton} />
                                    <GradingSkeletonBlock width={100} height={14} color={skeleton} />
                                </View>
                                <GradingSkeletonBlock width={70} height={28} color={skeleton} />
                            </View>
                        ))}
                    </View>

                    {/* Filter bar skeleton */}
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 14 }}>
                        <GradingSkeletonBlock width="50%" height={46} radius={12} color={skeleton} />
                        <View style={{ flexDirection: 'row', gap: 8 }}>
                            {[0, 1, 2, 3].map((i) => (
                                <GradingSkeletonBlock key={`skel-tab-${i}`} width={80} height={46} radius={12} color={skeleton} />
                            ))}
                        </View>
                    </View>

                    {/* Submissions rows skeleton */}
                    <View style={{ gap: 14 }}>
                        {[0, 1, 2, 3].map((i) => (
                            <View key={`skel-row-${i}`} style={{ padding: 20, borderWidth: 1, borderColor: border, borderRadius: 20, backgroundColor: surface, flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                                <GradingSkeletonBlock width={48} height={48} radius={14} color={skeleton} />
                                <View style={{ flex: 1, gap: 8 }}>
                                    <GradingSkeletonBlock width={i % 2 === 0 ? '38%' : '28%'} height={16} color={skeleton} />
                                    <GradingSkeletonBlock width={i % 2 === 0 ? '24%' : '32%'} height={12} color={skeleton} />
                                </View>
                                <GradingSkeletonBlock width={90} height={30} radius={999} color={skeleton} />
                            </View>
                        ))}
                    </View>
                </ScrollView>
            ) : (
                <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing['3xl'] }} showsVerticalScrollIndicator={false}>
                    <View style={{ padding: spacing.md, borderWidth: 1, borderColor: border, borderRadius: 18, backgroundColor: surface, marginBottom: spacing.lg, gap: spacing.sm }}>
                        <GradingSkeletonBlock width="34%" height={10} color={skeleton} />
                        <GradingSkeletonBlock width="76%" height={20} color={skeleton} />
                        <GradingSkeletonBlock width="100%" height={10} color={skeleton} />
                        <GradingSkeletonBlock width="68%" height={10} color={skeleton} />
                    </View>
                    <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg }}>
                        {[0, 1, 2].map((index) => <GradingSkeletonBlock key={`grading-skeleton-stat-${index}`} width="31%" height={72} radius={12} color={skeleton} />)}
                    </View>
                    <View style={{ flexDirection: 'row', gap: 7, marginBottom: spacing.md }}>
                        {[0, 1, 2].map((index) => <GradingSkeletonBlock key={`grading-skeleton-tab-${index}`} width="30%" height={34} radius={999} color={skeleton} />)}
                    </View>
                    {mobileCards}
                </ScrollView>
            )}
        </View>
    );
};

export const TeacherAssignmentDetailsScreen: React.FC<{ route: any; navigation: any; embedded?: boolean }> = ({ route, navigation, embedded = false }) => {
    const { assignmentId } = route.params;
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const insets = useSafeAreaInsets();
    const { showAlert, showToast } = useUIStore();
    const { user } = useAuthStore();
    const { isDesktop, width: windowWidth } = useResponsiveLayout();
    const safeHeaderPaddingTop = Math.max(insets.top, Platform.OS === 'ios' ? 44 : 20) + spacing.xs;
    const headerSurface = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.02)';

    const [assignment, setAssignment] = useState<Assignment | null>(null);
    const [submissions, setSubmissions] = useState<AssignmentSubmission[]>([]);
    const [enrolledStudents, setEnrolledStudents] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [fileLoadFailed, setFileLoadFailed] = useState(false);

    const [selectedSub, setSelectedSub] = useState<AssignmentSubmission | null>(null);
    const [expandedSubId, setExpandedSubId] = useState<string | null>(null);
    const [activeFilter, setActiveFilter] = useState<'submitted' | 'pending' | 'graded'>('submitted');
    const [score, setScore] = useState('');
    const [feedback, setFeedback] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [focusedField, setFocusedField] = useState<'score' | 'feedback' | null>(null);
    const [viewingFile, setViewingFile] = useState<{ files: { url: string; name: string }[]; index: number } | null>(null);
    const [desktopFilter, setDesktopFilter] = useState<'all' | 'needs_grading' | 'graded' | 'not_submitted'>('all');
    const [desktopSearch, setDesktopSearch] = useState('');
    const [desktopSelectedSubId, setDesktopSelectedSubId] = useState<string | null>(null);
    const [desktopSelectedAttemptKey, setDesktopSelectedAttemptKey] = useState<string | null>(null);
    const [desktopScore, setDesktopScore] = useState('');
    const [desktopFeedback, setDesktopFeedback] = useState('');
    const [desktopSaving, setDesktopSaving] = useState(false);
    const [previewZoom, setPreviewZoom] = useState(1);
    const previewWebViewRef = useRef<WebView>(null);

    // Keyboard tracking for transparent modal on Android (WhatsApp-style: follow keyboard)
    const keyboardAnim = React.useRef(new Animated.Value(0)).current;
    useEffect(() => {
        const showSub = Keyboard.addListener(
            Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
            (e) => {
                Animated.timing(keyboardAnim, {
                    toValue: Platform.OS === 'ios' ? 0 : e.endCoordinates.height,
                    duration: (e as any).duration || 250,
                    easing: Easing.out(Easing.cubic),
                    useNativeDriver: true,
                }).start();
            }
        );
        const hideSub = Keyboard.addListener('keyboardWillHide', (e) => {
            Animated.timing(keyboardAnim, {
                toValue: 0,
                duration: (e as any).duration || 250,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
            }).start();
        });
        const hideSub2 = Keyboard.addListener('keyboardDidHide', () => {
            keyboardAnim.setValue(0);
        });
        return () => { showSub.remove(); hideSub.remove(); hideSub2.remove(); };
    }, [keyboardAnim]);

    const dismissKeyboard = () => {
        Keyboard.dismiss();
        keyboardAnim.setValue(0);
    };

    const getInitials = (name: string) => {
        if (!name || name === 'Student') return 'ST';
        const parts = name.split(' ');
        if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
        return parts[0].substring(0, 2).toUpperCase();
    };

    const loadData = async () => {
        try {
            console.log('TeacherAssignmentDetailsScreen loading assignmentId:', assignmentId);
            const data = await assignmentService.get(assignmentId);
            setAssignment(data);

            const rawData: any = data;
            const classId = rawData.subject_id || rawData.class_id;
            let enrolledStudents: any[] = [];
            if (classId) {
                try {
                    enrolledStudents = await peopleService.getStudents(classId) || [];
                    setEnrolledStudents(enrolledStudents);
                } catch (e) {
                    console.warn('Failed to load class students for grading hub:', e);
                }
            }

            // Fetch submissions directly using dedicated endpoint
            let subsList: any[] = [];
            try {
                const subsData = await assignmentService.getSubmissions(assignmentId);
                subsList = Array.isArray(subsData) ? subsData : [];
                console.log('Directly fetched submissions:', JSON.stringify(subsList));
            } catch (subErr) {
                console.warn('Failed direct submissions fetch:', subErr);
                const rawData: any = data;
                subsList = rawData.submissions || rawData.assignment_submissions || rawData.assignmentSubmissions || [];
            }

            // Only show submissions where the student actually submitted something
            subsList = subsList.filter((sub: any) =>
                sub.text_content || sub.file_url || (sub.files && sub.files.length > 0) || sub.submitted_at
            );

            console.log('Final resolved submissions list:', JSON.stringify(subsList));
            setSubmissions(subsList);
        } catch (err: any) {
            console.error('Failed to load assignment details:', err);
            setLoadError(err?.response?.data?.message || err?.message || 'Failed to load assignment data');
        } finally {
            setLoading(false);
        }
    };

    const handleRetry = () => {
        setLoading(true);
        setLoadError('');
        loadData();
    };

    useEffect(() => {
        loadData();
    }, [assignmentId]);

    useEffect(() => {
        if (loading || desktopSelectedSubId || submissions.length === 0) return;
        const first = submissions[0];
        const attempts = getSubmissionAttempts(first);
        const latest = attempts[attempts.length - 1] || null;
        setDesktopSelectedSubId(first.id);
        setDesktopSelectedAttemptKey(latest?.key || null);
        setPreviewZoom(1);
        setDesktopScore(latest?.score !== null && latest?.score !== undefined ? String(latest.score) : '');
        setDesktopFeedback(latest?.teacherComment || '');
    }, [loading, submissions, desktopSelectedSubId]);

    const handleOpenGradeModal = (sub: AssignmentSubmission) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setSelectedSub(sub);
        setScore(sub.score !== undefined && sub.score !== null ? sub.score.toString() : '');
        setFeedback(sub.teacher_comment || '');
    };

    const handleOpenDoc = (url: string, name?: string, allFiles?: { url: string; name: string }[]) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        const files = allFiles || [{ url, name: name || 'File' }];
        const index = files.findIndex(f => f.url === url);
        setFileLoadFailed(false);
        setViewingFile({ files, index: index >= 0 ? index : 0 });
    };

    const isGoogleDocsViewable = (url: string) => {
        return /\.(pdf|doc|docx|xls|xlsx|ppt|pptx|txt|rtf|odt|ods|odp|csv)(\?.*)?$/i.test(url);
    };

    const openExternalUrl = (url: string) => {
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
            window.open(url, '_blank', 'noopener,noreferrer');
            return;
        }
        Linking.openURL(url);
    };

    const handleOpenInDocs = (url: string, name?: string, allFiles?: { url: string; name: string }[]) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        if (isImageUrl(url)) {
            handleOpenDoc(url, name, allFiles);
            return;
        }
        if (isGoogleDocsViewable(url)) {
            openExternalUrl(`https://docs.google.com/viewer?url=${encodeURIComponent(url)}`);
            return;
        }
        // Unsupported by Google Docs (e.g. zip/video) — let the browser decide.
        openExternalUrl(url);
    };

    const isImageUrl = (url: string) => {
        return /\.(jpg|jpeg|png|gif|webp|bmp|svg)(\?.*)?$/i.test(url);
    };

    const isPdfUrl = (url: string) => {
        return /\.pdf(\?.*)?$/i.test(url) || (url.split('?')[0].toLowerCase().split('.').pop() === 'pdf');
    };

    const getFileIcon = (url: string) => {
        const ext = (url.split('?')[0].toLowerCase().split('.').pop() || '');
        if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg'].includes(ext)) return { name: 'image', color: '#22C55E' };
        if (ext === 'pdf') return { name: 'pdf', color: '#EF4444' };
        if (['doc', 'docx'].includes(ext)) return { name: 'word', color: '#3B82F6' };
        if (['xls', 'xlsx', 'csv'].includes(ext)) return { name: 'sheets', color: '#10B981' };
        if (['ppt', 'pptx'].includes(ext)) return { name: 'slides', color: '#F59E0B' };
        if (['zip', 'rar', '7z'].includes(ext)) return { name: 'archive', color: '#8B5CF6' };
        if (['mp4', 'mov', 'avi', 'mkv', 'webm'].includes(ext)) return { name: 'video', color: '#EC4899' };
        if (['mp3', 'wav', 'ogg', 'm4a'].includes(ext)) return { name: 'audio', color: '#06B6D4' };
        return { name: 'file', color: c.primary };
    };

    const handleDownloadFile = async (url: string, name: string) => {
        try {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            showToast('Downloading...');

            const safeName = (name || 'file').replace(/[^a-zA-Z0-9.-]/g, '_');

            if (Platform.OS === 'web' && typeof document !== 'undefined') {
                const isSupabaseUrl = /\/storage\/v1\/object\/(sign|public)\//i.test(url);
                const token = useAuthStore.getState().token;
                const fetchOptions = token && !isSupabaseUrl
                    ? { headers: { Authorization: `Bearer ${token}` } }
                    : undefined;
                const showSaveFilePicker = (globalThis as any).showSaveFilePicker;

                const triggerDirectDownload = (downloadUrl: string) => {
                    const link = document.createElement('a');
                    link.href = downloadUrl;
                    link.download = safeName;
                    document.body.appendChild(link);
                    link.click();
                    link.remove();
                };

                const downloadBlob = (blob: Blob) => {
                    if (blob.size === 0) throw new Error('Downloaded file is empty');
                    const objectUrl = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = objectUrl;
                    link.download = safeName;
                    document.body.appendChild(link);
                    link.click();
                    link.remove();
                    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
                };

                if (typeof showSaveFilePicker === 'function') {
                    try {
                        const fileHandle = await showSaveFilePicker({ suggestedName: safeName });
                        const response = await fetch(url, fetchOptions);
                        if (!response.ok) throw new Error(`HTTP ${response.status}`);
                        const blob = await response.blob();
                        if (blob.size === 0) throw new Error('Downloaded file is empty');
                        const writable = await fileHandle.createWritable();
                        await writable.write(blob);
                        await writable.close();
                        showToast('Download complete');
                        return;
                    } catch (err: any) {
                        if (err?.name === 'AbortError') {
                            showToast('Download cancelled');
                            return;
                        }
                        console.warn('Save picker failed, falling back to browser download:', err);
                    }
                }

                if (isSupabaseUrl) {
                    const signedDownloadUrl = new URL(url, window.location.href);
                    signedDownloadUrl.searchParams.set('download', safeName);
                    triggerDirectDownload(signedDownloadUrl.toString());
                    showToast('Download started');
                    return;
                }

                const response = await fetch(url, fetchOptions);
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                downloadBlob(await response.blob());
                showToast('Download started');
                return;
            }

            const ext = (safeName.split('.').pop() || '').toLowerCase();

            // Images & videos -> save straight to the device gallery (Photos app)
            const isVisual = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg', 'mp4', 'mov', 'avi', 'mkv', 'webm'].includes(ext);
            if (isVisual) {
                const tempUri = `${(FileSystem as any).cacheDirectory}${safeName}`;
                const { uri } = await FileSystem.downloadAsync(url, tempUri);
                const { status } = await MediaLibrary.requestPermissionsAsync();
                if (status === 'granted') {
                    try {
                        await MediaLibrary.saveToLibraryAsync(uri);
                        showToast('Saved to device');
                        try { await FileSystem.deleteAsync(uri, { idempotent: true }); } catch {}
                        return;
                    } catch (e) {
                        console.warn('Gallery save failed:', e);
                    }
                }
                try { await FileSystem.deleteAsync(uri, { idempotent: true }); } catch {}
            }

            // Documents (pdf/word/excel/etc) -> save to the real Downloads folder
            // and fire a "Download complete" notification that opens the file on tap.
            await downloadAndNotify(url, safeName);
        } catch (err) {
            console.warn('Download error:', err);
            showToast('Could not download file');
        }
    };

    const notifyStudentOfGrade = async (studentId: string, finalScore: number) => {
        if (!assignment) return;
        const instId = user?.institution_id;
        if (!instId) {
            console.warn('Cannot create grade notification: missing institution_id');
            return;
        }
        try {
            await notificationService_api.create({
                institution_id: instId,
                user_id: studentId,
                subject_id: assignment.class_id || (assignment as any).subject_id || null,
                type: 'grade',
                title: `New Grade Posted`,
                body: `Your submission for "${assignment.title}" has been scored: ${finalScore}/${assignment.max_score || 100}`,
                reference_id: assignment.id,
                read: false,
            });
        } catch (notifErr: any) {
            console.warn('Failed to create grade notification:', notifErr?.response?.data || notifErr?.message || notifErr);
        }
    };

    const handleSubmitGrade = async () => {
        if (!selectedSub) return;
        if (!score.trim()) {
            showAlert('Enter a score before submitting', 'error');
            return;
        }
        const parsedScore = parseInt(score, 10);
        if (isNaN(parsedScore) || parsedScore < 1) {
            showAlert('Score must be at least 1', 'error');
            return;
        }
        const finalScore = Math.min(parsedScore, maxScore);
        if (parsedScore > maxScore) {
            showAlert(`Score capped at the max of ${maxScore}`, 'error');
            return;
        }
        setSubmitting(true);
        try {
            await assignmentService.grade(selectedSub.id, {
                score: finalScore,
                feedback: feedback.trim(),
            });

            if (selectedSub.student_id) {
                await notifyStudentOfGrade(selectedSub.student_id, finalScore);
            }

            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            showAlert('Grade submitted successfully!', 'success');
            setSelectedSub(null);
            loadData();
        } catch (err) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            showAlert('Failed to submit grade', 'error');
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <GradingHubSkeleton
                isDesktop={isDesktop}
                isDark={isDark}
                colors={c}
                embedded={embedded}
                headerPaddingTop={safeHeaderPaddingTop}
            />
        );
    }
    if (loadError) return <ErrorView message={loadError} onRetry={handleRetry} />;

    const totalSubmissions = submissions.length;
    const gradedCount = submissions.filter(s => s.score !== undefined && s.score !== null).length;
    const submittedIds = new Set<string>();
    submissions.forEach(s => {
        if (s.student_id) submittedIds.add(s.student_id);
        if ((s as any).student?.id) submittedIds.add((s as any).student.id);
        if ((s as any).student?.user_id) submittedIds.add((s as any).student.user_id);
        if ((s as any).users?.id) submittedIds.add((s as any).users.id);
    });
    const notSubmitted = enrolledStudents.filter(st => {
        const stId = st.student_id || st.users?.id || st.id || st.user_id;
        return !submittedIds.has(stId);
    });

    const pendingCount = notSubmitted.length;
    const maxScore = assignment?.max_score || 100;
    const gradedWithScore = submissions.filter(s => s.score !== undefined && s.score !== null);
    const averageScore = gradedWithScore.length > 0
        ? Math.round(gradedWithScore.reduce((acc, s) => acc + (s.score || 0), 0) / gradedWithScore.length)
        : null;
    const progressPercent = totalSubmissions > 0 ? (gradedCount / totalSubmissions) * 100 : 0;

    const filteredSubmissions = submissions.filter(sub => {
        const isGraded = sub.score !== undefined && sub.score !== null;
        if (activeFilter === 'submitted') return true;
        if (activeFilter === 'graded') return isGraded;
        return true;
    });
    const isPendingTab = activeFilter === 'pending';
    const showPendingEmpty = isPendingTab && notSubmitted.length === 0;
    const showSubsEmpty = !isPendingTab && filteredSubmissions.length === 0;

    const className = assignment?.class?.name || 'Class';
    const attachments = assignment?.assignment_attachments || [];
    const assignmentTypeLabel = assignment?.assignment_type || 'Assignment';
    const assignmentPastDue = assignment?.due_date ? new Date(assignment.due_date).getTime() < Date.now() : false;
    const isClosed = assignment?.status === 'closed' || assignmentPastDue;
    const neutralTagBg = isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9';
    const filterTabs = [
        { id: 'submitted' as const, label: `Submitted (${totalSubmissions})` },
        { id: 'pending' as const, label: `Pending (${pendingCount})` },
        { id: 'graded' as const, label: `Graded (${gradedCount})` },
    ];

    const desktopEntries: DesktopStudentEntry[] = [
        ...submissions.map((sub, index) => {
            const attempts = getSubmissionAttempts(sub);
            return {
                key: sub.id || `desktop-sub-${index}`,
                sub,
                name: sub.student?.full_name || (sub as any).users?.full_name || 'Student',
                email: sub.student?.email || (sub as any).users?.email,
                studentId: sub.student_id,
                attempts,
                isGraded: sub.score !== undefined && sub.score !== null,
                submittedAt: sub.submitted_at || attempts[attempts.length - 1]?.submittedAt || null,
            };
        }),
        ...notSubmitted.map((student, index) => {
            const name = student.users?.full_name || student.full_name || student.name || 'Student';
            return {
                key: `desktop-pending-${student.id || student.student_id || index}`,
                sub: null,
                name,
                email: student.users?.email || student.email,
                studentId: student.student_id || student.users?.id || student.id,
                attempts: [],
                isGraded: false,
                submittedAt: null,
            };
        }),
    ];

    const desktopSearchTerm = desktopSearch.trim().toLowerCase();
    const needsGradingCount = Math.max(0, submissions.length - gradedCount);
    const desktopTabs: { id: 'all' | 'needs_grading' | 'graded' | 'not_submitted'; label: string }[] = [
        { id: 'all', label: `All (${desktopEntries.length})` },
        { id: 'needs_grading', label: `Needs Grading (${needsGradingCount})` },
        { id: 'graded', label: `Graded (${gradedCount})` },
        { id: 'not_submitted', label: `Not Submitted (${notSubmitted.length})` },
    ];

    const desktopFilteredEntries = desktopEntries.filter((entry) => {
        if (desktopFilter === 'needs_grading' && (!entry.sub || entry.isGraded)) return false;
        if (desktopFilter === 'graded' && !entry.isGraded) return false;
        if (desktopFilter === 'not_submitted' && entry.sub) return false;
        if (!desktopSearchTerm) return true;
        return entry.name.toLowerCase().includes(desktopSearchTerm)
            || (entry.email || '').toLowerCase().includes(desktopSearchTerm)
            || (entry.studentId || '').toLowerCase().includes(desktopSearchTerm);
    });

    const desktopSelectedEntry = desktopEntries.find((entry) => entry.key === desktopSelectedSubId) || null;
    const desktopSelectedAttempts = desktopSelectedEntry?.attempts || [];
    const desktopSelectedAttempt = desktopSelectedAttempts.find((attempt) => attempt.key === desktopSelectedAttemptKey)
        || desktopSelectedAttempts[desktopSelectedAttempts.length - 1]
        || null;
    const desktopSelectedSub = desktopSelectedEntry?.sub || null;
    const desktopPrimaryFile = desktopSelectedAttempt?.files?.[0] || null;
    const desktopImageFile = desktopPrimaryFile && isImageUrl(desktopPrimaryFile.url) ? desktopPrimaryFile : null;
    const desktopHasEmbeddedPreview = !!desktopPrimaryFile && !desktopImageFile && isGoogleDocsViewable(desktopPrimaryFile.url);
    const desktopCanGrade = !!desktopSelectedSub && !!desktopSelectedAttempt?.isLatest;

    const applyDesktopEditorValues = (attempt: SubmissionAttemptView | null) => {
        setDesktopScore(attempt && attempt.score !== null && attempt.score !== undefined ? String(attempt.score) : '');
        setDesktopFeedback(attempt?.teacherComment || '');
    };

    const applyPreviewZoom = (nextZoom: number) => {
        const clamped = Math.min(PREVIEW_ZOOM_MAX, Math.max(PREVIEW_ZOOM_MIN, Math.round(nextZoom * 100) / 100));
        setPreviewZoom(clamped);
        if (Platform.OS !== 'web') {
            previewWebViewRef.current?.injectJavaScript(getNativePreviewZoomScript(clamped));
        }
    };

    const handleDesktopSelectEntry = (entry: DesktopStudentEntry) => {
        Haptics.selectionAsync();
        setDesktopSelectedSubId(entry.key);
        const latest = entry.attempts[entry.attempts.length - 1] || null;
        setDesktopSelectedAttemptKey(latest?.key || null);
        setPreviewZoom(1);
        applyDesktopEditorValues(latest);
    };

    const handleDesktopSelectAttempt = (entry: DesktopStudentEntry, attempt: SubmissionAttemptView) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setDesktopSelectedSubId(entry.key);
        setDesktopSelectedAttemptKey(attempt.key);
        setPreviewZoom(1);
        applyDesktopEditorValues(attempt);
    };

    const handleDesktopFilterChange = (nextFilter: 'all' | 'needs_grading' | 'graded' | 'not_submitted') => {
        Haptics.selectionAsync();
        setDesktopFilter(nextFilter);
    };

    const handleDesktopSaveGrade = async () => {
        if (!desktopSelectedSub || !desktopSelectedAttempt) return;
        if (!desktopSelectedAttempt.isLatest) {
            showAlert('Only the latest attempt can be graded', 'error');
            return;
        }
        const parsedScore = parseInt(desktopScore, 10);
        if (isNaN(parsedScore) || parsedScore < 0 || parsedScore > maxScore) {
            showAlert(`Enter a score between 0 and ${maxScore}`, 'error');
            return;
        }
        setDesktopSaving(true);
        try {
            await assignmentService.grade(desktopSelectedSub.id, {
                score: parsedScore,
                feedback: desktopFeedback.trim(),
            });
            if (desktopSelectedSub.student_id) {
                await notifyStudentOfGrade(desktopSelectedSub.student_id, parsedScore);
            }
            setDesktopScore(String(parsedScore));
            setDesktopFeedback(desktopFeedback.trim());
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            showAlert('Grade submitted successfully!', 'success');
            await loadData();
        } catch {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            showAlert('Failed to submit grade', 'error');
        } finally {
            setDesktopSaving(false);
        }
    };

    const goBack = () => {
        Haptics.selectionAsync();
        navigation.goBack();
    };

    return (
        <View style={[styles.container, { backgroundColor: embedded ? 'transparent' : c.bg }]}>
            {/* Header */}
            {!embedded && (isDesktop ? (
                <View
                    style={[
                        styles.desktopHeader,
                        {
                            backgroundColor: isDark ? c.surface : '#FFFFFF',
                            borderBottomColor: c.outlineVariant,
                        },
                    ]}
                >
                    <View style={styles.desktopHeaderInner}>
                        <View style={{ flex: 1, minWidth: 0 }}>
                            <View style={styles.desktopBreadcrumbRow}>
                                <Text style={[styles.desktopBreadcrumbText, { color: c.onSurfaceVariant }]}>
                                    {className}
                                </Text>
                                <CaretRight size={10} color={c.onSurfaceVariant} weight="bold" />
                                <TouchableOpacity activeOpacity={0.7} onPress={goBack}>
                                    <Text style={[styles.desktopBreadcrumbText, { color: c.onSurfaceVariant }]}>
                                        Assignments
                                    </Text>
                                </TouchableOpacity>
                                <CaretRight size={10} color={c.onSurfaceVariant} weight="bold" />
                                <Text style={[styles.desktopBreadcrumbText, styles.desktopBreadcrumbActive, { color: c.primary }]}>
                                    Grading Hub
                                </Text>
                            </View>

                            <View style={styles.desktopTitleRow}>
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    accessibilityLabel="Back to assignments"
                                    onPress={goBack}
                                    style={[
                                        styles.desktopBackBtn,
                                        { backgroundColor: headerSurface, borderColor: c.outlineVariant },
                                    ]}
                                >
                                    <ArrowLeft size={18} color={c.onSurface} weight="bold" />
                                </TouchableOpacity>
                                <Text style={[styles.desktopTitle, { color: c.onSurface }]}>Grading Hub</Text>
                                <View
                                    style={[
                                        styles.desktopMetaPill,
                                        { backgroundColor: headerSurface, borderColor: c.outlineVariant },
                                    ]}
                                >
                                    <Text style={[styles.desktopMetaPillText, { color: c.onSurfaceVariant }]}>
                                        {totalSubmissions} Submission{totalSubmissions === 1 ? '' : 's'}
                                    </Text>
                                    <View style={[styles.desktopMetaDot, { backgroundColor: c.outlineVariant }]} />
                                    <Text style={[styles.desktopMetaPillText, { color: c.onSurfaceVariant }]}>
                                        {gradedCount} Graded
                                    </Text>
                                </View>
                            </View>
                        </View>
                    </View>
                </View>
            ) : (
                <ImageBackground
                    source={topHeaderBg}
                    resizeMode="cover"
                    style={[styles.headerBg, { paddingTop: safeHeaderPaddingTop, minHeight: 110 + insets.top, justifyContent: 'flex-end' }]}
                    imageStyle={{ opacity: isDark ? 0.15 : 0.4, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, transform: [{ scale: 1.25 }] }}
                >
                    <View style={[styles.headerBar, { justifyContent: 'flex-start', gap: spacing.md }]}>
                        <TouchableOpacity
                            onPress={goBack}
                            style={[
                                styles.circleActionBtn,
                                { backgroundColor: isDark ? 'rgba(255,255,255,0.15)' : '#ffffff' },
                            ]}
                        >
                            <ArrowLeft size={16} color={isDark ? '#ffffff' : '#000000'} weight="bold" />
                        </TouchableOpacity>
                        <Text style={[styles.headerTitle, { color: '#ffffff', marginTop: 0 }]} numberOfLines={1}>
                            Grading Hub
                        </Text>
                    </View>
                </ImageBackground>
            ))}

            {isDesktop ? (
                <ScrollView
                    style={{ flex: 1 }}
                    contentContainerStyle={[
                        styles.desktopScrollContent,
                        {
                            backgroundColor: isDark ? c.bg : '#F8FAFC',
                        }
                    ]}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    <View style={styles.desktopMainContainer}>
                        {/* Assignment Hero Card */}
                        <View
                            style={[
                                styles.desktopAssignmentHeroCard,
                                {
                                    backgroundColor: isDark ? c.surface : '#FFFFFF',
                                    borderColor: c.outlineVariant,
                                }
                            ]}
                        >
                            <View style={styles.heroTopRow}>
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={goBack}
                                    style={[
                                        styles.heroBackBtn,
                                        {
                                            backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9',
                                            borderColor: c.outlineVariant,
                                        }
                                    ]}
                                >
                                    <ArrowLeft size={16} color={c.onSurface} weight="bold" />
                                    <Text style={[styles.heroBackText, { color: c.onSurface }]}>Back to Hub</Text>
                                </TouchableOpacity>

                                <View style={styles.heroTagsRow}>
                                    <View style={[styles.heroTag, { backgroundColor: neutralTagBg }]}>
                                        <Text style={[styles.heroTagText, { color: c.onSurfaceVariant }]}>{assignmentTypeLabel}</Text>
                                    </View>
                                    <View
                                        style={[
                                            styles.heroTag,
                                            { backgroundColor: isClosed ? (isDark ? 'rgba(239,68,68,0.16)' : '#FEE2E2') : (isDark ? 'rgba(16,185,129,0.16)' : '#D1FAE5') }
                                        ]}
                                    >
                                        <Text style={[styles.heroTagText, { color: isClosed ? '#EF4444' : '#059669' }]}>
                                            {isClosed ? 'Closed' : 'Open'}
                                        </Text>
                                    </View>
                                    <View style={[styles.heroTag, { backgroundColor: neutralTagBg }]}>
                                        <Text style={[styles.heroTagText, { color: c.onSurfaceVariant }]}>{maxScore} pts max</Text>
                                    </View>
                                </View>
                            </View>

                            <Text style={[styles.heroTitle, { color: c.onSurface }]}>
                                {assignment?.title || 'Assignment'}
                            </Text>

                            <Text style={[styles.heroSubtitle, { color: c.onSurfaceVariant }]}>
                                {className} • {assignment?.description ? assignment.description.slice(0, 160) : 'Review student attempts, evaluate submissions, and publish grades.'}
                            </Text>
                        </View>

                        {/* 3 Soft Island Stat Cards */}
                        <View style={styles.desktopStatsRow}>
                            <View
                                style={[
                                    styles.desktopStatCard,
                                    {
                                        backgroundColor: isDark ? c.surface : '#FFFFFF',
                                        borderColor: c.outlineVariant,
                                    }
                                ]}
                            >
                                <View style={styles.desktopStatHeaderRow}>
                                    <View
                                        style={[
                                            styles.desktopStatSquircle,
                                            {
                                                backgroundColor: isDark ? 'rgba(45,212,191,0.15)' : 'rgba(30,140,129,0.1)',
                                                borderColor: isDark ? 'rgba(45,212,191,0.25)' : 'rgba(30,140,129,0.2)',
                                            }
                                        ]}
                                    >
                                        <UsersThree size={22} color={c.primary} weight="duotone" />
                                    </View>
                                    <Text style={[styles.desktopStatLabel, { color: c.onSurfaceVariant }]}>Total Submissions</Text>
                                </View>
                                <Text style={[styles.desktopStatValue, { color: c.onSurface }]}>
                                    {submissions.length}/{desktopEntries.length}
                                </Text>
                            </View>

                            <View
                                style={[
                                    styles.desktopStatCard,
                                    {
                                        backgroundColor: isDark ? c.surface : '#FFFFFF',
                                        borderColor: c.outlineVariant,
                                    }
                                ]}
                            >
                                <View style={styles.desktopStatHeaderRow}>
                                    <View
                                        style={[
                                            styles.desktopStatSquircle,
                                            {
                                                backgroundColor: isDark ? 'rgba(249,115,22,0.15)' : '#FFF7ED',
                                                borderColor: isDark ? 'rgba(249,115,22,0.25)' : '#FFEDD5',
                                            }
                                        ]}
                                    >
                                        <CheckCircle size={22} color="#F97316" weight="duotone" />
                                    </View>
                                    <Text style={[styles.desktopStatLabel, { color: c.onSurfaceVariant }]}>Grading Progress</Text>
                                </View>
                                <Text style={[styles.desktopStatValue, { color: c.onSurface }]}>
                                    {Math.round(progressPercent)}%
                                </Text>
                            </View>

                            <View
                                style={[
                                    styles.desktopStatCard,
                                    {
                                        backgroundColor: isDark ? c.surface : '#FFFFFF',
                                        borderColor: c.outlineVariant,
                                    }
                                ]}
                            >
                                <View style={styles.desktopStatHeaderRow}>
                                    <View
                                        style={[
                                            styles.desktopStatSquircle,
                                            {
                                                backgroundColor: isDark ? 'rgba(99,102,241,0.15)' : '#EEF2FF',
                                                borderColor: isDark ? 'rgba(99,102,241,0.25)' : '#E0E7FF',
                                            }
                                        ]}
                                    >
                                        <Calendar size={22} color="#6366F1" weight="duotone" />
                                    </View>
                                    <Text style={[styles.desktopStatLabel, { color: c.onSurfaceVariant }]}>Due Date</Text>
                                </View>
                                <Text style={[styles.desktopStatValue, { color: c.onSurface, fontSize: 24, lineHeight: 30 }]} numberOfLines={1}>
                                    {assignment?.due_date ? formatDueDate(assignment.due_date) : 'No due date'}
                                </Text>
                            </View>
                        </View>

                        {/* Search & Filter Bar */}
                        <View style={styles.desktopFilterBarRow}>
                            <View
                                style={[
                                    styles.desktopSearchBox,
                                    {
                                        backgroundColor: isDark ? c.surface : '#FFFFFF',
                                        borderColor: c.outlineVariant,
                                    }
                                ]}
                            >
                                <MagnifyingGlass size={16} color={c.onSurfaceVariant} weight="bold" />
                                <TextInput
                                    value={desktopSearch}
                                    onChangeText={setDesktopSearch}
                                    placeholder="Search student name, email, or ID..."
                                    placeholderTextColor={c.secondary}
                                    style={[styles.desktopSearchInput, { color: c.onSurface }]}
                                />
                                {desktopSearch ? (
                                    <TouchableOpacity onPress={() => setDesktopSearch('')}>
                                        <X size={16} color={c.onSurfaceVariant} weight="bold" />
                                    </TouchableOpacity>
                                ) : null}
                            </View>

                            <View style={styles.desktopFilterTabsRow}>
                                {desktopTabs.map((tab) => {
                                    const active = desktopFilter === tab.id;
                                    return (
                                        <TouchableOpacity
                                            key={tab.id}
                                            activeOpacity={0.8}
                                            onPress={() => handleDesktopFilterChange(tab.id)}
                                            style={[
                                                styles.desktopFilterTabBtn,
                                                {
                                                    backgroundColor: active ? c.primary : (isDark ? c.surface : '#FFFFFF'),
                                                    borderColor: active ? c.primary : c.outlineVariant,
                                                }
                                            ]}
                                        >
                                            <Text
                                                style={[
                                                    styles.desktopFilterTabText,
                                                    { color: active ? c.onPrimary : c.onSurfaceVariant }
                                                ]}
                                            >
                                                {tab.label}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        </View>

                        {/* Submissions List - Full-width Soft Island Rows */}
                        <View style={styles.desktopSubmissionsList}>
                            {desktopFilteredEntries.map((entry) => {
                                const isExpanded = desktopSelectedSubId === entry.key;
                                const statusLabel = entry.isGraded
                                    ? `Graded (${entry.sub?.score !== null && entry.sub?.score !== undefined ? entry.sub.score : ''}/${maxScore} pts)`
                                    : entry.sub
                                        ? 'Needs Grading'
                                        : 'Not Submitted';

                                return (
                                    <View
                                        key={entry.key}
                                        style={[
                                            styles.desktopSubmissionCard,
                                            {
                                                backgroundColor: isDark ? c.surface : '#FFFFFF',
                                                borderColor: isExpanded ? c.primary : c.outlineVariant,
                                                borderWidth: isExpanded ? 1.5 : 1,
                                            }
                                        ]}
                                    >
                                        <TouchableOpacity
                                            activeOpacity={0.85}
                                            onPress={() => {
                                                if (isExpanded) {
                                                    setDesktopSelectedSubId(null);
                                                } else {
                                                    handleDesktopSelectEntry(entry);
                                                }
                                            }}
                                            style={styles.desktopSubmissionMainRow}
                                        >
                                            <View style={styles.avatarSquircle}>
                                                <SelauraAvatar
                                                    index={(((entry.name.charCodeAt(0) || 0) % 15) + 1)}
                                                    size={48}
                                                    type="student"
                                                />
                                            </View>

                                            <View style={{ flex: 1, minWidth: 0 }}>
                                                <Text style={[styles.studentRowName, { color: c.onSurface }]} numberOfLines={1}>
                                                    {entry.name}
                                                </Text>
                                                <Text style={[styles.studentRowSubtitle, { color: c.onSurfaceVariant }]} numberOfLines={1}>
                                                    {entry.submittedAt
                                                        ? `Submitted ${formatDesktopDate(entry.submittedAt)} • ${entry.attempts.length} attempt${entry.attempts.length === 1 ? '' : 's'}`
                                                        : (entry.email || 'No submission yet')}
                                                </Text>
                                            </View>

                                            <View style={styles.submissionRowActions}>
                                                <View
                                                    style={[
                                                        styles.attemptBadge,
                                                        {
                                                            backgroundColor: entry.isGraded
                                                                ? (isDark ? 'rgba(16,185,129,0.14)' : '#ECFDF5')
                                                                : entry.sub
                                                                    ? (isDark ? 'rgba(245,158,11,0.14)' : '#FFFBEB')
                                                                    : (isDark ? 'rgba(148,163,184,0.12)' : '#F1F5F9'),
                                                            borderColor: entry.isGraded
                                                                ? (isDark ? 'rgba(16,185,129,0.3)' : '#A7F3D0')
                                                                : entry.sub
                                                                    ? (isDark ? 'rgba(245,158,11,0.3)' : '#FDE68A')
                                                                    : (isDark ? 'rgba(148,163,184,0.3)' : '#E2E8F0'),
                                                        }
                                                    ]}
                                                >
                                                    {entry.isGraded ? (
                                                        <CheckCircle size={14} color="#059669" weight="bold" />
                                                    ) : entry.sub ? (
                                                        <Clock size={14} color="#D97706" weight="bold" />
                                                    ) : (
                                                        <ClockCounterClockwise size={14} color={c.onSurfaceVariant} weight="bold" />
                                                    )}
                                                    <Text
                                                        style={[
                                                            styles.attemptBadgeText,
                                                            { color: entry.isGraded ? '#059669' : entry.sub ? '#D97706' : c.onSurfaceVariant }
                                                        ]}
                                                    >
                                                        {statusLabel}
                                                    </Text>
                                                </View>

                                                <View style={[styles.expandCaretBox, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F8FAFC' }]}>
                                                    {isExpanded
                                                        ? <CaretUp size={16} color={c.onSurfaceVariant} weight="bold" />
                                                        : <CaretDown size={16} color={c.onSurfaceVariant} weight="bold" />}
                                                </View>
                                            </View>
                                        </TouchableOpacity>

                                        {isExpanded && (
                                            <View style={[styles.submissionExpandedBox, { borderTopColor: c.outlineVariant }]}>
                                                {entry.attempts.length > 0 ? (
                                                    <>
                                                        {/* Attempts selector if > 1 */}
                                                        {entry.attempts.length > 1 && (
                                                            <View style={styles.expandedAttemptsRow}>
                                                                {entry.attempts.map((attempt) => {
                                                                    const active = desktopSelectedAttempt?.key === attempt.key;
                                                                    return (
                                                                        <TouchableOpacity
                                                                            key={attempt.key}
                                                                            activeOpacity={0.8}
                                                                            onPress={() => handleDesktopSelectAttempt(entry, attempt)}
                                                                            style={[
                                                                                styles.attemptPillBtn,
                                                                                {
                                                                                    backgroundColor: active ? c.primary : (isDark ? 'rgba(255,255,255,0.05)' : '#F1F5F9'),
                                                                                    borderColor: active ? c.primary : c.outlineVariant,
                                                                                }
                                                                            ]}
                                                                        >
                                                                            <Text style={[styles.attemptPillText, { color: active ? c.onPrimary : c.onSurface }]}>
                                                                                Attempt {attempt.attemptNumber}
                                                                            </Text>
                                                                            {attempt.isLatest && (
                                                                                <View style={[styles.attemptLatestBadge, { backgroundColor: active ? 'rgba(255,255,255,0.25)' : c.primary }]}>
                                                                                    <Text style={[styles.attemptLatestText, { color: '#FFFFFF' }]}>LATEST</Text>
                                                                                </View>
                                                                            )}
                                                                        </TouchableOpacity>
                                                                    );
                                                                })}
                                                            </View>
                                                        )}

                                                        {/* Written response if present */}
                                                        {desktopSelectedAttempt?.textContent ? (
                                                            <View style={[styles.submittedTextBox, { backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : '#F8FAFC', borderColor: c.outlineVariant }]}>
                                                                <Text style={[styles.sectionMiniHeader, { color: c.onSurfaceVariant }]}>WRITTEN RESPONSE</Text>
                                                                <Text style={[styles.submittedTextContent, { color: c.onSurface }]}>
                                                                    {desktopSelectedAttempt.textContent}
                                                                </Text>
                                                            </View>
                                                        ) : null}

                                                        {/* Attached files */}
                                                        {desktopSelectedAttempt && desktopSelectedAttempt.files && desktopSelectedAttempt.files.length > 0 && (
                                                            <View style={styles.submittedFilesSection}>
                                                                <Text style={[styles.sectionMiniHeader, { color: c.onSurfaceVariant }]}>
                                                                    ATTACHED FILES ({desktopSelectedAttempt.files.length})
                                                                </Text>
                                                                <View style={styles.submittedFilesGrid}>
                                                                    {desktopSelectedAttempt.files.map((file, fIdx) => (
                                                                        <View
                                                                            key={fIdx}
                                                                            style={[
                                                                                styles.fileCardRow,
                                                                                {
                                                                                    backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : '#F8FAFC',
                                                                                    borderColor: c.outlineVariant,
                                                                                }
                                                                            ]}
                                                                        >
                                                                            <View style={styles.fileCardLeft}>
                                                                                <View style={[styles.fileIconBox, { backgroundColor: isDark ? 'rgba(45,212,191,0.12)' : 'rgba(30,140,129,0.08)' }]}>
                                                                                    <FileText size={18} color={c.primary} weight="duotone" />
                                                                                </View>
                                                                                <Text style={[styles.fileNameText, { color: c.onSurface }]} numberOfLines={1}>
                                                                                    {file.name || 'Submitted File'}
                                                                                </Text>
                                                                            </View>
                                                                            <View style={styles.fileActionsRow}>
                                                                                <TouchableOpacity
                                                                                    activeOpacity={0.8}
                                                                                    onPress={() => handleOpenInDocs(file.url, file.name, desktopSelectedAttempt.files.map(f => ({ url: f.url, name: f.name || 'File' })))}
                                                                                    style={[styles.fileActionBtn, { backgroundColor: isDark ? 'rgba(45,212,191,0.15)' : 'rgba(30,140,129,0.1)', borderColor: c.primary + '55' }]}
                                                                                >
                                                                                    <ArrowUpRight size={14} color={c.primary} weight="bold" />
                                                                                    <Text style={[styles.fileActionText, { color: c.primary }]}>Open</Text>
                                                                                </TouchableOpacity>
                                                                                <TouchableOpacity
                                                                                    activeOpacity={0.8}
                                                                                    onPress={() => handleDownloadFile(file.url, file.name || 'submission-file')}
                                                                                    style={[styles.fileActionBtn, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#FFFFFF', borderColor: c.outlineVariant }]}
                                                                                >
                                                                                    <DownloadSimple size={14} color={c.onSurface} weight="bold" />
                                                                                    <Text style={[styles.fileActionText, { color: c.onSurface }]}>Download</Text>
                                                                                </TouchableOpacity>
                                                                            </View>
                                                                        </View>
                                                                    ))}
                                                                </View>
                                                            </View>
                                                        )}

                                                        {/* Inline Grading Station */}
                                                        <View style={[styles.inlineGradingPanel, { backgroundColor: isDark ? 'rgba(255,255,255,0.025)' : '#F8FAFC', borderColor: c.outlineVariant }]}>
                                                            <View style={styles.gradingTopInputsRow}>
                                                                {/* Score input */}
                                                                <View style={styles.gradingScoreInputBlock}>
                                                                    <Text style={[styles.sectionMiniHeader, { color: c.onSurfaceVariant }]}>SCORE (MAX {maxScore})</Text>
                                                                    <View style={styles.scoreInputWrapper}>
                                                                        <TextInput
                                                                            value={desktopScore}
                                                                            onChangeText={setDesktopScore}
                                                                            keyboardType="numeric"
                                                                            editable={desktopCanGrade}
                                                                            placeholder="0"
                                                                            placeholderTextColor={c.secondary}
                                                                            style={[
                                                                                styles.scoreInputField,
                                                                                {
                                                                                    backgroundColor: isDark ? c.surface : '#FFFFFF',
                                                                                    borderColor: c.outlineVariant,
                                                                                    color: c.onSurface,
                                                                                }
                                                                            ]}
                                                                        />
                                                                        <Text style={[styles.scoreMaxLabel, { color: c.onSurfaceVariant }]}>/{maxScore} pts</Text>
                                                                    </View>
                                                                </View>

                                                                {/* Quick presets */}
                                                                <View style={styles.gradingPresetsBlock}>
                                                                    <Text style={[styles.sectionMiniHeader, { color: c.onSurfaceVariant }]}>QUICK PRESETS</Text>
                                                                    <View style={styles.presetButtonsRow}>
                                                                        {[100, 90, 80, 75, 50].map((percent) => (
                                                                            <TouchableOpacity
                                                                                key={percent}
                                                                                activeOpacity={0.8}
                                                                                disabled={!desktopCanGrade}
                                                                                onPress={() => setDesktopScore(String(Math.round((maxScore * percent) / 100)))}
                                                                                style={[
                                                                                    styles.presetPill,
                                                                                    {
                                                                                        backgroundColor: isDark ? c.surface : '#FFFFFF',
                                                                                        borderColor: c.outlineVariant,
                                                                                        opacity: desktopCanGrade ? 1 : 0.45,
                                                                                    }
                                                                                ]}
                                                                            >
                                                                                <Text style={[styles.presetPillText, { color: c.onSurface }]}>{percent}%</Text>
                                                                            </TouchableOpacity>
                                                                        ))}
                                                                    </View>
                                                                </View>
                                                            </View>

                                                            {/* Feedback input */}
                                                            <View style={styles.gradingFeedbackBlock}>
                                                                <Text style={[styles.sectionMiniHeader, { color: c.onSurfaceVariant }]}>TEACHER FEEDBACK</Text>
                                                                <TextInput
                                                                    value={desktopFeedback}
                                                                    onChangeText={setDesktopFeedback}
                                                                    multiline
                                                                    numberOfLines={3}
                                                                    editable={desktopCanGrade}
                                                                    placeholder={desktopCanGrade ? "Add constructive comments or notes for this attempt..." : "Only the latest attempt can be graded"}
                                                                    placeholderTextColor={c.secondary}
                                                                    style={[
                                                                        styles.feedbackInputField,
                                                                        {
                                                                            backgroundColor: isDark ? c.surface : '#FFFFFF',
                                                                            borderColor: c.outlineVariant,
                                                                            color: c.onSurface,
                                                                        }
                                                                    ]}
                                                                />
                                                            </View>

                                                            {/* Save Grade Button */}
                                                            <View style={styles.gradingActionRow}>
                                                                <TouchableOpacity
                                                                    activeOpacity={0.8}
                                                                    disabled={!desktopCanGrade || desktopSaving}
                                                                    onPress={handleDesktopSaveGrade}
                                                                    style={[
                                                                        styles.saveGradeBtn,
                                                                        {
                                                                            backgroundColor: c.primary,
                                                                            opacity: (!desktopCanGrade || desktopSaving) ? 0.5 : 1,
                                                                        }
                                                                    ]}
                                                                >
                                                                    {desktopSaving ? (
                                                                        <ActivityIndicator size="small" color={c.onPrimary} />
                                                                    ) : (
                                                                        <>
                                                                            <CheckCircle size={18} color={c.onPrimary} weight="bold" />
                                                                            <Text style={[styles.saveGradeBtnText, { color: c.onPrimary }]}>
                                                                                {entry.isGraded ? 'Update Grade' : 'Save & Publish Grade'}
                                                                            </Text>
                                                                        </>
                                                                    )}
                                                                </TouchableOpacity>
                                                            </View>
                                                        </View>
                                                    </>
                                                ) : (
                                                    <View style={[styles.unsubmittedNoticeBox, { backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : '#F8FAFC', borderColor: c.outlineVariant }]}>
                                                        <ClockCounterClockwise size={24} color={c.onSurfaceVariant} weight="duotone" />
                                                        <Text style={[styles.unsubmittedNoticeTitle, { color: c.onSurface }]}>No Submissions Recorded</Text>
                                                        <Text style={[styles.unsubmittedNoticeText, { color: c.onSurfaceVariant }]}>
                                                            {entry.name} has not submitted any files or answers for this assignment yet.
                                                        </Text>
                                                    </View>
                                                )}
                                            </View>
                                        )}
                                    </View>
                                );
                            })}

                            {desktopFilteredEntries.length === 0 && (
                                <View style={[styles.emptyFilteredBox, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant }]}>
                                    <MagnifyingGlass size={32} color={c.onSurfaceVariant} weight="duotone" />
                                    <Text style={[styles.emptyFilteredTitle, { color: c.onSurface }]}>No students found</Text>
                                    <Text style={[styles.emptyFilteredDesc, { color: c.onSurfaceVariant }]}>
                                        Try adjusting your search query or filter options above.
                                    </Text>
                                </View>
                            )}
                        </View>
                    </View>
                </ScrollView>
            ) : (
            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={[styles.scroll, { width: '100%', maxWidth: 1120, alignSelf: 'center' }]}
                showsVerticalScrollIndicator={false}
                keyboardDismissMode="on-drag"
                keyboardShouldPersistTaps="handled"
            >
                {embedded && (
                    <View style={styles.embeddedHeader}>
                        <TouchableOpacity
                            accessibilityLabel="Back to assignments"
                            activeOpacity={0.8}
                            onPress={goBack}
                            style={[
                                styles.embeddedBackBtn,
                                {
                                    borderColor: c.outlineVariant,
                                    backgroundColor: isDark ? 'transparent' : '#FFFFFF',
                                },
                            ]}
                        >
                            <ArrowLeft size={15} color={c.onSurface} weight="bold" />
                            <Text style={[styles.embeddedBackText, { color: c.onSurface }]}>Back</Text>
                        </TouchableOpacity>
                        <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={[styles.embeddedTitle, { color: c.onSurface }]}>Grading Hub</Text>
                            <Text style={[styles.embeddedSubtitle, { color: c.onSurfaceVariant }]} numberOfLines={1}>
                                {className} • {totalSubmissions} submission{totalSubmissions === 1 ? '' : 's'} • {gradedCount} graded
                            </Text>
                        </View>
                    </View>
                )}

                {/* Assignment specs Card */}
                {assignment && (
                    <View
                        style={[
                            styles.assignmentCard,
                            {
                                backgroundColor: isDark ? c.surface : '#FFFFFF',
                                borderColor: c.outlineVariant,
                            },
                        ]}
                    >
                        <View style={styles.desktopTagsRow}>
                            <View style={[styles.desktopTag, { backgroundColor: neutralTagBg }]}>
                                <Text style={[styles.desktopTagText, { color: c.onSurfaceVariant }]}>
                                    {assignmentTypeLabel}
                                </Text>
                            </View>
                            <View
                                style={[
                                    styles.desktopTag,
                                    { backgroundColor: isClosed ? (isDark ? 'rgba(239,68,68,0.16)' : '#FEE2E2') : (isDark ? 'rgba(16,185,129,0.16)' : '#D1FAE5') },
                                ]}
                            >
                                <Text style={[styles.desktopTagText, { color: isClosed ? '#EF4444' : '#059669' }]}>
                                    {isClosed ? 'Closed' : 'Open'}
                                </Text>
                            </View>
                            <View style={[styles.desktopTag, { backgroundColor: neutralTagBg }]}>
                                <Text style={[styles.desktopTagText, { color: c.onSurfaceVariant }]}>
                                    {maxScore} pts
                                </Text>
                            </View>
                            {attachments.length > 0 && (
                                <View style={[styles.desktopTag, { backgroundColor: neutralTagBg }]}>
                                    <Paperclip size={10} color={c.onSurfaceVariant} weight="bold" />
                                    <Text style={[styles.desktopTagText, { color: c.onSurfaceVariant }]}>
                                        {attachments.length} File{attachments.length > 1 ? 's' : ''}
                                    </Text>
                                </View>
                            )}
                        </View>

                        <Text style={[styles.assignmentTitle, { color: c.onSurface }]}>{assignment.title}</Text>
                        {!!assignment.description && (
                            <Text style={[styles.assignmentDesc, { color: c.onSurfaceVariant }]} numberOfLines={2}>
                                {assignment.description}
                            </Text>
                        )}

                        <View style={styles.desktopMetaRow}>
                            <View style={styles.desktopMetaItem}>
                                <Calendar size={14} color={assignmentPastDue ? c.error : c.onSurfaceVariant} weight="regular" />
                                <Text style={[styles.desktopMetaText, { color: assignmentPastDue ? c.error : c.onSurfaceVariant }]}>
                                    {formatDueDate(assignment.due_date)}
                                </Text>
                            </View>
                            <View style={styles.desktopMetaItem}>
                                <Clipboard size={14} color={c.onSurfaceVariant} weight="regular" />
                                <Text style={[styles.desktopMetaText, { color: c.onSurfaceVariant }]}>
                                    {totalSubmissions} submission{totalSubmissions === 1 ? '' : 's'}
                                </Text>
                            </View>
                            {attachments.length > 0 && (
                                <View style={styles.desktopMetaItem}>
                                    <Paperclip size={14} color={c.onSurfaceVariant} weight="regular" />
                                    <Text style={[styles.desktopMetaText, { color: c.onSurfaceVariant }]}>
                                        Open attachment{attachments.length > 1 ? 's' : ''}
                                    </Text>
                                </View>
                            )}
                        </View>

                        {/* Grading Progress Bar */}
                        <View style={{ gap: 5, marginTop: spacing.lg }}>
                            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                                <Text style={{ fontSize: 10, fontWeight: "800", color: c.secondary, letterSpacing: 0.5 }}>GRADING PROGRESS</Text>
                                <Text style={{ fontSize: 11, fontWeight: "800", color: c.primary }}>{gradedCount}/{totalSubmissions} ({Math.round(progressPercent)}%)</Text>
                            </View>
                            <View style={[{ height: 8, borderRadius: 4, overflow: 'hidden' }, neuInset(isDark, 4)]}>
                                <View style={{ width: `${progressPercent}%`, height: "100%", backgroundColor: c.primary, borderRadius: 4 }} />
                            </View>
                        </View>

                        {averageScore !== null && (
                            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: spacing.md, gap: spacing.xs }}>
                                <Text style={{ fontSize: 10, fontWeight: '800', color: c.secondary, letterSpacing: 0.5 }}>AVERAGE SCORE:</Text>
                                <Text style={{ fontSize: 14, fontWeight: '800', color: '#F59E0B' }}>{averageScore} / {maxScore}</Text>
                            </View>
                        )}
                    </View>
                )}

                {isDesktop ? (
                    <View
                        style={[
                            styles.desktopFilterPills,
                            {
                                backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.7)',
                                borderColor: c.outlineVariant,
                            },
                        ]}
                    >
                        {filterTabs.map((tab) => {
                            const active = activeFilter === tab.id;
                            return (
                                <TouchableOpacity
                                    key={tab.id}
                                    activeOpacity={0.8}
                                    onPress={() => {
                                        Haptics.selectionAsync();
                                        setActiveFilter(tab.id);
                                    }}
                                    style={[
                                        styles.desktopFilterPill,
                                        {
                                            backgroundColor: active ? c.primary : 'transparent',
                                        },
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.desktopFilterText,
                                            { color: active ? c.onPrimary : c.onSurfaceVariant },
                                        ]}
                                    >
                                        {tab.label}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                ) : (
                    <PremiumSegmentedControl
                        tabs={filterTabs}
                        activeTab={activeFilter}
                        onTabChange={(tabId: string) => setActiveFilter(tabId as any)}
                        isDark={isDark}
                        c={c}
                    />
                )}

                {/* Student Submissions */}
                <View
                    style={[
                        styles.submissionsCard,
                        {
                            backgroundColor: isDark ? c.surface : '#FFFFFF',
                            borderColor: c.outlineVariant,
                        },
                    ]}
                >
                    <View style={[styles.submissionsCardHeader, { borderBottomColor: c.outlineVariant }]}>
                        <Text style={[styles.submissionsCardTitle, { color: c.onSurface }]}>Student Submissions</Text>
                        <View style={[styles.sectionBadge, { backgroundColor: isDark ? 'rgba(100,181,246,0.15)' : 'rgba(100,181,246,0.12)' }]}>
                            <Text style={[styles.sectionBadgeText, { color: '#64B5F6' }]}>
                                {isPendingTab ? `${pendingCount} pending` : `${gradedCount}/${totalSubmissions} graded`}
                            </Text>
                        </View>
                    </View>

                    <View style={styles.submissionsCardContent}>
                    {showPendingEmpty && (
                        <EmptyView title="No pending submissions" message="All students have submitted this assignment" />
                    )}
                    {showSubsEmpty && (
                        <EmptyView title="No submissions yet" message="No students have submitted this assignment yet" />
                    )}

                    {isPendingTab && !showPendingEmpty && notSubmitted.map((student, idx) => {
                        const studentName = student.users?.full_name || student.full_name || student.name || 'Student';
                        const initials = getInitials(studentName);

                        return (
                            <View key={student.id || student.student_id || student.users?.id || `pending-${idx}`} style={[styles.sectionRow, idx === notSubmitted.length - 1 && styles.sectionRowLast, { borderBottomColor: c.outlineVariant }]}>
                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                    <View style={[styles.avatarCircle, neuInset(isDark, 12), { marginRight: spacing.md }]}>
                                        <Text style={[styles.avatarText, { color: c.primary }]}>{initials}</Text>
                                    </View>
                                    <View style={{ flex: 1, marginRight: spacing.xs }}>
                                        <Text style={[styles.studentName, { color: c.onSurface }]} numberOfLines={1}>{studentName}</Text>
                                        <Text style={[styles.timeText, { color: c.onSurfaceVariant }]}>Has not submitted yet</Text>
                                    </View>
                                    <View style={[styles.badgeBase, { backgroundColor: '#EF444410', borderColor: '#EF444430' }]}>
                                        <View style={[styles.badgeDot, { backgroundColor: '#EF4444' }]} />
                                        <Text style={[styles.badgeText, { color: '#EF4444' }]}>Not Submitted</Text>
                                    </View>
                                </View>
                            </View>
                        );
                    })}

                    {!isPendingTab && !showSubsEmpty && filteredSubmissions.map((sub, idx) => {
                        const isGraded = sub.score !== undefined && sub.score !== null;
                        const studentName = sub.student?.full_name || 'Student';
                        const initials = getInitials(studentName);
                        const isExpanded = expandedSubId === sub.id;
                        const attempts = getSubmissionAttempts(sub);

                        return (
                            <View key={sub.id || `sub-${idx}`} style={[styles.sectionRow, idx === filteredSubmissions.length - 1 && styles.sectionRowLast, { borderBottomColor: c.outlineVariant }]}>
                                <TouchableOpacity
                                    activeOpacity={0.7}
                                    onPress={() => {
                                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                        setExpandedSubId(isExpanded ? null : sub.id);
                                    }}
                                    style={{ flexDirection: 'row', alignItems: 'center' }}
                                >
                                    <View style={[styles.avatarCircle, neuInset(isDark, 12), { marginRight: spacing.md }]}>
                                        <Text style={[styles.avatarText, { color: c.primary }]}>{initials}</Text>
                                    </View>

                                    <View style={{ flex: 1, marginRight: spacing.xs }}>
                                        <Text style={[styles.studentName, { color: c.onSurface }]} numberOfLines={1}>{studentName}</Text>
                                        <Text style={[styles.timeText, { color: c.onSurfaceVariant }]}>
                                            {sub.submitted_at ? new Date(sub.submitted_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}
                                            {attempts.length > 1 ? ` · ${attempts.length} attempts` : ''}
                                        </Text>
                                    </View>

                                    <View style={[styles.badgeBase, isGraded ? { borderColor: c.success + '30', backgroundColor: c.success + '10' } : { borderColor: '#F59E0B30', backgroundColor: '#F59E0B10' }, { marginRight: spacing.sm }]}>
                                        <View style={[styles.badgeDot, { backgroundColor: isGraded ? c.success : '#F59E0B' }]} />
                                        <Text style={[styles.badgeText, { color: isGraded ? c.success : '#F59E0B' }]}>
                                            {isGraded ? `${sub.score}/${maxScore}` : 'Pending'}
                                        </Text>
                                    </View>

                                    {isExpanded ? (
                                        <CaretUp size={16} color={c.secondary} weight="bold" />
                                    ) : (
                                        <CaretDown size={16} color={c.secondary} weight="bold" />
                                    )}
                                </TouchableOpacity>

                                {isExpanded && (
                                    <View style={{ marginTop: spacing.md, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)' }}>
                                        <View style={styles.historyHeader}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                                <ClockCounterClockwise size={14} color={c.primary} weight="bold" />
                                                <Text style={[styles.historyTitle, { color: c.secondary }]}>SUBMISSION HISTORY</Text>
                                            </View>
                                            <Text style={[styles.historyCount, { color: c.onSurfaceVariant }]}>
                                                {attempts.length} attempt{attempts.length === 1 ? '' : 's'}
                                            </Text>
                                        </View>

                                        {attempts.map((attempt) => {
                                            const attemptFiles = attempt.files || [];
                                            const allFiles = attemptFiles.map((f) => ({ url: f.url, name: f.name || 'Attached file' }));
                                            const isAttemptGraded = attempt.score !== null && attempt.score !== undefined;

                                            return (
                                                <View
                                                    key={attempt.key}
                                                    style={[
                                                        styles.attemptCard,
                                                        {
                                                            borderColor: attempt.isLatest ? c.primary + '55' : c.outlineVariant,
                                                            backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                                                        },
                                                    ]}
                                                >
                                                    <View style={styles.attemptHeader}>
                                                        <View style={{ flex: 1, minWidth: 0 }}>
                                                            <View style={styles.attemptTitleRow}>
                                                                <Text style={[styles.attemptTitle, { color: c.onSurface }]}>
                                                                    Attempt {attempt.attemptNumber}
                                                                </Text>
                                                                {attempt.isLatest && (
                                                                    <View style={[styles.attemptTag, { backgroundColor: c.primary + '18', borderColor: c.primary + '45' }]}>
                                                                        <Text style={[styles.attemptTagText, { color: c.primary }]}>LATEST</Text>
                                                                    </View>
                                                                )}
                                                                {attempt.isLate && (
                                                                    <View style={[styles.attemptTag, { backgroundColor: '#EF444418', borderColor: '#EF444445' }]}>
                                                                        <Text style={[styles.attemptTagText, { color: '#EF4444' }]}>LATE</Text>
                                                                    </View>
                                                                )}
                                                            </View>
                                                            {!!attempt.submittedAt && (
                                                                <Text style={[styles.attemptDate, { color: c.onSurfaceVariant }]}>
                                                                    {new Date(attempt.submittedAt).toLocaleString()}
                                                                </Text>
                                                            )}
                                                        </View>
                                                        <View style={[styles.badgeBase, isAttemptGraded ? { borderColor: c.success + '30', backgroundColor: c.success + '10' } : { borderColor: '#F59E0B30', backgroundColor: '#F59E0B10' }]}>
                                                            <View style={[styles.badgeDot, { backgroundColor: isAttemptGraded ? c.success : '#F59E0B' }]} />
                                                            <Text style={[styles.badgeText, { color: isAttemptGraded ? c.success : '#F59E0B' }]}>
                                                                {isAttemptGraded ? `${attempt.score}/${maxScore}` : 'Not graded'}
                                                            </Text>
                                                        </View>
                                                    </View>

                                                    {!!attempt.textContent && (
                                                        <View style={[styles.textContentContainer, neuInset(isDark, 12)]}>
                                                            <Text style={[styles.subContentText, { color: c.onSurface }]}>{attempt.textContent}</Text>
                                                        </View>
                                                    )}

                                                    {attemptFiles.map((file, i) => (
                                                        <View key={`${attempt.key}-file-${i}`} style={[styles.fileRow, neuInset(isDark, 12)]}>
                                                            <TouchableOpacity
                                                                onPress={() => handleOpenDoc(file.url, file.name, allFiles)}
                                                                style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}
                                                                activeOpacity={0.8}
                                                            >
                                                                {isImageUrl(file.url) ? (
                                                                    <Image source={{ uri: file.url }} style={{ width: 20, height: 20, borderRadius: 4 }} />
                                                                ) : (
                                                                    <IconBadge icon={getFileIcon(file.url)} />
                                                                )}
                                                                <Text style={[styles.fileLinkName, { color: c.primary }]} numberOfLines={1}>
                                                                    {file.name || 'Attached file'}
                                                                </Text>
                                                            </TouchableOpacity>
                                                            <TouchableOpacity
                                                                onPress={() => handleDownloadFile(file.url, file.name || 'attached-file')}
                                                                style={{ paddingHorizontal: spacing.xs }}
                                                                activeOpacity={0.7}
                                                            >
                                                                <DownloadSimple size={16} color={c.secondary} weight="bold" />
                                                            </TouchableOpacity>
                                                        </View>
                                                    ))}

                                                    {!attempt.textContent && attemptFiles.length === 0 && (
                                                        <Text style={[styles.attemptEmptyText, { color: c.onSurfaceVariant }]}>
                                                            No written content or files for this attempt.
                                                        </Text>
                                                    )}

                                                    {!!attempt.teacherComment && (
                                                        <View style={{ marginTop: spacing.sm, padding: spacing.sm, borderLeftWidth: 3, borderLeftColor: c.success + '60', gap: 2 }}>
                                                            <Text style={{ fontSize: 9, fontWeight: '800', color: c.secondary, letterSpacing: 0.5 }}>TEACHER FEEDBACK</Text>
                                                            <Text style={{ fontSize: 11, color: c.onSurfaceVariant, fontStyle: 'italic' }}>"{attempt.teacherComment}"</Text>
                                                        </View>
                                                    )}
                                                </View>
                                            );
                                        })}

                                        <TouchableOpacity
                                            activeOpacity={0.85}
                                            onPress={() => handleOpenGradeModal(sub)}
                                            style={[
                                                styles.gradeActionButton,
                                                isGraded
                                                    ? { borderColor: c.outlineVariant, borderWidth: 1 }
                                                    : [neuRaised(isDark, 10), { backgroundColor: c.primary }]
                                            ]}
                                        >
                                            <PencilLine size={15} color={isGraded ? c.secondary : c.onPrimary} weight="bold" />
                                            <Text style={[
                                                styles.gradeActionButtonText,
                                                { color: isGraded ? c.secondary : c.onPrimary }
                                            ]}>
                                                {isGraded ? 'Modify Grade' : 'Grade Submission'}
                                            </Text>
                                        </TouchableOpacity>
                                    </View>
                                )}
                            </View>
                        );
                    })}
                    </View>
                </View>

            </ScrollView>
            )}

            {/* Grading bottom sheet */}
            {selectedSub && (
                <Modal visible={true} transparent animationType="slide" onRequestClose={() => setSelectedSub(null)}>
                    <KeyboardAvoidingView
                        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                        keyboardVerticalOffset={0}
                        style={{ flex: 1, justifyContent: 'flex-end' }}
                    >
                        <View style={[styles.modalOverlay, { backgroundColor: c.overlay }]}>
                            <TouchableOpacity style={StyleSheet.absoluteFill} onPress={() => { dismissKeyboard(); setSelectedSub(null); }} />

                            <Animated.View
                                style={[
                                    styles.modalContent,
                                    neuSilkyRaised(isDark, 24),
                                    {
                                        backgroundColor: isDark ? c.surface : '#FFFFFF',
                                        paddingBottom: Platform.OS === 'ios' ? 40 : 24,
                                        transform: Platform.OS === 'android'
                                            ? [{ translateY: keyboardAnim.interpolate({ inputRange: [0, 1000], outputRange: [0, -1000] }) }]
                                            : undefined,
                                    },
                                ]}
                            >
                                <View style={[styles.modalDragHandle, { backgroundColor: c.outlineVariant }]} />

                                <View style={styles.modalHeader}>
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.modalTitle, { color: c.onSurface }]}>Grade Submission</Text>
                                        <Text style={[styles.modalSubtitle, { color: c.secondary }]}>{selectedSub.student?.full_name}</Text>
                                    </View>
                                    <TouchableOpacity
                                        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); dismissKeyboard(); setSelectedSub(null); }}
                                        style={[neuLiquefiedBead(isDark, 34)]}
                                    >
                                        <X size={16} color={c.primary} weight="bold" />
                                    </TouchableOpacity>
                                </View>

                                <View style={styles.fieldContainer}>
                                    <Text style={[styles.fieldLabel, { color: c.secondary }]}>
                                        SCORE (MAX {maxScore})
                                    </Text>
                                    <View
                                        style={[
                                            neuInset(isDark, 12),
                                            styles.inputWrapper,
                                            focusedField === 'score' && { borderColor: c.primary, borderWidth: 1.5 }
                                        ]}
                                    >
                                        <TextInput
                                            value={score}
                                            onChangeText={setScore}
                                            keyboardType="numeric"
                                            placeholder="Enter points obtained"
                                            placeholderTextColor={c.secondary}
                                            style={[styles.modalTextInput, { color: c.onSurface }]}
                                            onFocus={() => setFocusedField('score')}
                                            onBlur={() => setFocusedField(null)}
                                        />
                                    </View>
                                </View>

                                <View style={styles.fieldContainer}>
                                    <Text style={[styles.fieldLabel, { color: c.secondary }]}>
                                        FEEDBACK COMMENTS
                                    </Text>
                                    <View
                                        style={[
                                            neuInset(isDark, 12),
                                            styles.inputWrapper,
                                            focusedField === 'feedback' && { borderColor: c.primary, borderWidth: 1.5 },
                                            { height: 80, alignItems: 'flex-start', paddingTop: spacing.sm }
                                        ]}
                                    >
                                        <TextInput
                                            value={feedback}
                                            onChangeText={setFeedback}
                                            placeholder="Give helpful notes or recommendations..."
                                            placeholderTextColor={c.secondary}
                                            multiline
                                            numberOfLines={3}
                                            style={[styles.modalTextInput, { color: c.onSurface, height: '100%', textAlignVertical: 'top' }]}
                                            onFocus={() => setFocusedField('feedback')}
                                            onBlur={() => setFocusedField(null)}
                                        />
                                    </View>
                                </View>

                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={() => { dismissKeyboard(); handleSubmitGrade(); }}
                                    disabled={submitting || !score.trim()}
                                    style={[
                                        styles.submitButton,
                                        neuRaised(isDark, 12),
                                        { backgroundColor: c.primary },
                                        (submitting || !score.trim()) && { opacity: 0.7 }
                                    ]}
                                >
                                    {submitting ? (
                                        <ActivityIndicator size="small" color={c.onPrimary} />
                                    ) : (
                                        <Text style={[styles.submitButtonText, { color: c.onPrimary }]}>Save Grade Changes</Text>
                                    )}
                                </TouchableOpacity>
                            </Animated.View>
                        </View>
                    </KeyboardAvoidingView>
                </Modal>
            )}

            {/* In-app File Viewer Modal */}
            {viewingFile && (
                <Modal visible={true} transparent animationType="slide" onRequestClose={() => { Keyboard.dismiss(); setViewingFile(null); }}>
                    <View style={[styles.fileViewerOverlay, { backgroundColor: isDark ? '#000' : '#f5f5f5' }]}>
                        {/* Header */}
                        <View style={[styles.fileViewerHeader, { backgroundColor: isDark ? '#0A1816' : '#ffffff', borderBottomColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)', paddingTop: insets.top }]}>
                            <TouchableOpacity
                                onPress={() => { Keyboard.dismiss(); setViewingFile(null); }}
                                style={[neuLiquefiedBead(isDark, 38)]}
                            >
                                <X size={18} color={c.primary} weight="bold" />
                            </TouchableOpacity>
                            <Text style={{ flex: 1, textAlign: 'center', fontSize: 13, fontWeight: '700', color: c.onSurface, fontFamily: 'Outfit-Bold' }} numberOfLines={1}>
                                {viewingFile.files[viewingFile.index].name}
                            </Text>
                            <TouchableOpacity
                                onPress={() => handleDownloadFile(viewingFile.files[viewingFile.index].url, viewingFile.files[viewingFile.index].name)}
                                style={[neuLiquefiedBead(isDark, 38)]}
                            >
                                <DownloadSimple size={18} color={c.primary} weight="bold" />
                            </TouchableOpacity>
                        </View>

                        {/* Content */}
                        <View style={{ flex: 1 }}>
                            {isImageUrl(viewingFile.files[viewingFile.index].url) ? (
                                <Image
                                    source={{ uri: viewingFile.files[viewingFile.index].url }}
                                    style={{ flex: 1, resizeMode: 'contain' }}
                                />
                            ) : isGoogleDocsViewable(viewingFile.files[viewingFile.index].url) ? (
                                <>
                                    <WebView
                                        source={{ uri: `https://docs.google.com/gview?url=${encodeURIComponent(viewingFile.files[viewingFile.index].url)}&embedded=true` }}
                                        style={{ flex: 1, backgroundColor: isDark ? '#000' : '#fff' }}
                                        startInLoadingState
                                        onLoadStart={() => setFileLoadFailed(false)}
                                        onError={() => setFileLoadFailed(true)}
                                        renderLoading={() => (
                                            <View style={[StyleSheet.absoluteFill, { justifyContent: 'center', alignItems: 'center', backgroundColor: isDark ? '#000' : '#fff' }]}>
                                                <ActivityIndicator size="large" color={c.primary} />
                                                <Text style={{ marginTop: 10, color: c.secondary, fontFamily: 'Outfit-Medium' }}>Loading document preview...</Text>
                                            </View>
                                        )}
                                    />
                                    <View style={[styles.openDocsBar, { backgroundColor: isDark ? '#0A1816' : '#ffffff', borderTopColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)' }]}>
                                        <TouchableOpacity
                                            activeOpacity={0.85}
                                            onPress={() => handleOpenInDocs(viewingFile.files[viewingFile.index].url, viewingFile.files[viewingFile.index].name)}
                                            style={[styles.openDocsBtn, { backgroundColor: c.primary }]}
                                        >
                                            <Text style={[styles.openDocsBtnText, { color: c.onPrimary }]}>Open in Google Docs</Text>
                                            <ArrowUpRight size={16} color={c.onPrimary} weight="bold" />
                                        </TouchableOpacity>
                                    </View>
                                </>
                            ) : (
                                <WebView
                                    source={{ uri: viewingFile.files[viewingFile.index].url }}
                                    style={{ flex: 1, backgroundColor: isDark ? '#000' : '#fff' }}
                                    startInLoadingState
                                    onLoadStart={() => setFileLoadFailed(false)}
                                    onError={() => setFileLoadFailed(true)}
                                    renderLoading={() => (
                                        <View style={[StyleSheet.absoluteFill, { justifyContent: 'center', alignItems: 'center', backgroundColor: isDark ? '#000' : '#fff' }]}>
                                            <ActivityIndicator size="large" color={c.primary} />
                                            <Text style={{ marginTop: 10, color: c.secondary, fontFamily: 'Outfit-Medium' }}>Loading file...</Text>
                                        </View>
                                    )}
                                />
                            )}

                            {/* File-load error fallback */}
                            {fileLoadFailed && (
                                <View style={[StyleSheet.absoluteFill, { zIndex: 10, justifyContent: 'center', alignItems: 'center', padding: spacing.lg, backgroundColor: isDark ? '#000' : '#fff' }]}>
                                    <WarningCircle size={40} color={c.secondary} />
                                    <Text style={{ marginTop: spacing.md, fontSize: 15, fontFamily: 'Outfit-SemiBold', color: c.onSurface, textAlign: 'center' }}>
                                        Could not open this file
                                    </Text>
                                    <Text style={{ marginTop: spacing.xs, fontSize: 12, fontFamily: 'Outfit-Medium', color: c.secondary, textAlign: 'center' }}>
                                        The file may be unavailable. Try again or download it instead.
                                    </Text>
                                    <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg }}>
                                        <TouchableOpacity
                                            activeOpacity={0.85}
                                            onPress={() => setFileLoadFailed(false)}
                                            style={[styles.openDocsBtn, { backgroundColor: c.primary + '22' }]}
                                        >
                                            <Text style={[styles.openDocsBtnText, { color: c.primary }]}>Retry</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            activeOpacity={0.85}
                                            onPress={() => handleDownloadFile(viewingFile.files[viewingFile.index].url, viewingFile.files[viewingFile.index].name)}
                                            style={[styles.openDocsBtn, { backgroundColor: c.primary }]}
                                        >
                                            <DownloadSimple size={16} color={c.onPrimary} weight="bold" />
                                            <Text style={[styles.openDocsBtnText, { color: c.onPrimary }]}>Download</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            )}
                        </View>

                        {/* Multi-file navigation */}
                        {viewingFile.files.length > 1 && (
                            <View style={[styles.fileNavContainer, { backgroundColor: isDark ? '#0A1816' : '#ffffff', borderTopColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)' }]}>
                                {viewingFile.index > 0 ? (
                                    <TouchableOpacity
                                        onPress={() => { setFileLoadFailed(false); setViewingFile(prev => prev && { ...prev, index: Math.max(0, prev.index - 1) }); }}
                                        style={[styles.fileNavBtn, neuInset(isDark, 30)]}
                                        activeOpacity={0.7}
                                    >
                                        <CaretLeft size={18} color={c.primary} weight="bold" />
                                    </TouchableOpacity>
                                ) : (
                                    <View style={styles.fileNavBtn} />
                                )}

                                <View style={styles.fileCountPill}>
                                    <Text style={[styles.fileCountText, { color: c.onSurface }]}>
                                        {viewingFile.index + 1} / {viewingFile.files.length}
                                    </Text>
                                </View>

                                {viewingFile.index < viewingFile.files.length - 1 ? (
                                    <TouchableOpacity
                                        onPress={() => { setFileLoadFailed(false); setViewingFile(prev => prev && { ...prev, index: Math.min(prev.files.length - 1, prev.index + 1) }); }}
                                        style={[styles.fileNavBtn, neuInset(isDark, 30)]}
                                        activeOpacity={0.7}
                                    >
                                        <CaretRight size={18} color={c.primary} weight="bold" />
                                    </TouchableOpacity>
                                ) : (
                                    <View style={styles.fileNavBtn} />
                                )}
                            </View>
                        )}
                    </View>
                </Modal>
            )}
        </View>
    );
};

const Star: React.FC<any> = (props) => {
    // Basic inline representation if Star is custom
    return <Clipboard {...props} />;
};

const IconBadge: React.FC<{ icon: { name: string; color: string } }> = ({ icon }) => {
    const iconMap: any = {
        pdf: FilePdf,
        word: FileDoc,
        sheets: FileXls,
        slides: FilePpt,
        archive: FileZip,
        video: FileVideo,
        audio: FileAudio,
        image: ImageSquare,
        file: File,
    };

    const Icon = iconMap[icon.name] || File;
    return (
        <View style={{ width: 24, height: 24, alignItems: 'center', justifyContent: 'center' }}>
            <Icon size={18} color={icon.color} weight="duotone" />
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, overflow: 'hidden' },
    headerBg: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl + 8, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, overflow: 'hidden' },
    headerBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        width: '100%',
        minHeight: 44,
    },
    circleActionBtn: {
        width: 38,
        height: 38,
        borderRadius: 19,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#ffffff',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 2,
    },
    headerTitle: { fontSize: 24, fontFamily: 'Outfit-ExtraBold', letterSpacing: -0.5, flex: 1 },
    desktopHeader: { borderBottomWidth: 1 },
    desktopHeaderInner: {
        width: '100%',
        paddingHorizontal: spacing['2xl'],
        paddingTop: spacing['2xl'],
        paddingBottom: spacing.xl,
    },
    desktopBreadcrumbRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 6,
        marginBottom: spacing.sm,
    },
    desktopBreadcrumbText: {
        fontSize: 11,
        fontFamily: 'Outfit-Medium',
        letterSpacing: 0.3,
    },
    desktopBreadcrumbActive: {
        fontFamily: 'Outfit-Bold',
    },
    desktopTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: spacing.md,
    },
    desktopBackBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },
    desktopTitle: {
        fontSize: 34,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.8,
        lineHeight: 40,
    },
    desktopMetaPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingHorizontal: spacing.md,
        paddingVertical: 6,
        borderRadius: 999,
        borderWidth: 1,
    },
    desktopMetaPillText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
    },
    desktopMetaDot: {
        width: 4,
        height: 4,
        borderRadius: 2,
    },
    embeddedHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        marginBottom: spacing.lg,
    },
    embeddedBackBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingHorizontal: spacing.lg,
        paddingVertical: 10,
        borderRadius: 12,
        borderWidth: 1,
    },
    embeddedBackText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    embeddedTitle: {
        fontSize: 22,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.4,
    },
    embeddedSubtitle: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
        marginTop: 2,
    },
    assignmentCard: {
        borderRadius: 18,
        borderWidth: 1,
        padding: spacing.lg,
        marginBottom: spacing.lg,
    },
    desktopTagsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 6,
        marginBottom: spacing.sm,
    },
    desktopTag: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 10,
        paddingVertical: 4.5,
        borderRadius: 8,
    },
    desktopTagText: {
        fontSize: 11.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.2,
    },
    desktopMetaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: spacing.lg,
        marginTop: spacing.md,
    },
    desktopMetaItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
    },
    desktopMetaText: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
    },
    desktopFilterPills: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: 2,
        padding: 4,
        borderRadius: 999,
        borderWidth: 1,
        marginBottom: spacing.lg,
    },
    desktopFilterPill: {
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 999,
    },
    desktopFilterText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    submissionsCard: {
        borderRadius: 18,
        borderWidth: 1,
        overflow: 'hidden',
        marginBottom: spacing.lg,
    },
    submissionsCardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.md,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.md,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    submissionsCardTitle: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.2,
    },
    submissionsCardContent: {
        paddingHorizontal: spacing.lg,
        paddingBottom: spacing.md,
    },
    scroll: { paddingHorizontal: spacing.lg, paddingTop: spacing.xl },
    header: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.lg },
    title: { fontSize: 20, fontFamily: 'Outfit-Bold', lineHeight: 26, marginBottom: spacing.sm },
    sectionCard: { borderRadius: 16, marginBottom: spacing.lg },
    sectionCardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 14,
        gap: 10,
    },
    sectionIconCircle: {
        width: 28,
        height: 28,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    sectionCardTitle: {
        flex: 1,
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.2,
    },
    sectionBadge: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 10,
    },
    sectionBadgeText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    sectionContent: {
        flexDirection: 'column',
        paddingHorizontal: 16,
        paddingBottom: 14,
        gap: 0,
    },
    sectionRow: {
        paddingVertical: spacing.md,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    sectionRowLast: { borderBottomWidth: 0, paddingBottom: 0 },
    liveIndicator: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
    liveDot: { width: 6, height: 6, borderRadius: 3 },
    liveText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },

    headerCard: { padding: spacing.md, marginBottom: spacing.lg },
    assignmentTitle: { fontSize: 17, fontFamily: 'Outfit-Bold', lineHeight: 22, letterSpacing: -0.2, marginBottom: 4 },
    assignmentDesc: { fontSize: 13, fontFamily: 'Outfit-Regular', lineHeight: 19, marginBottom: spacing.sm },
    pointsBadge: { paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: 8 },
    pointsText: { fontSize: 11, fontWeight: '800' },

    statsGrid: { gap: spacing.sm, marginBottom: spacing.lg },
    statsRow: { flexDirection: 'row', gap: spacing.sm, width: '100%' },
    statBoxThreeCol: { flex: 1, padding: spacing.sm, alignItems: 'center', justifyContent: 'center' },
    statBoxTwoCol: { flex: 1, padding: spacing.sm, alignItems: 'center', justifyContent: 'center' },
    statIconBadge: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
    statValue: { fontSize: 18, fontWeight: '900', letterSpacing: -0.3, marginVertical: 2 },
    statLabel: { fontSize: 9, fontWeight: '700', letterSpacing: 0.2 },

    sectionTitle: { fontSize: 12, fontWeight: '800', letterSpacing: 0.5, marginBottom: spacing.sm, textTransform: 'uppercase' },
    submissionCard: { padding: spacing.md, marginBottom: spacing.md },
    pendingCard: { padding: spacing.md },
    cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
    avatarCircle: {
        width: 38,
        height: 38,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#ffffff',
    },
    avatarText: { fontSize: 13, fontWeight: '800' },
    studentName: { fontSize: 13, fontWeight: '800', letterSpacing: -0.1 },
    timeText: { fontSize: 9, fontWeight: '600', marginTop: 2 },

    badgeBase: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, borderWidth: 0.5 },
    badgeDot: { width: 5, height: 5, borderRadius: 2.5 },
    badgeText: { fontSize: 10, fontWeight: '800' },

    historyHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginBottom: spacing.sm },
    historyTitle: { fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
    historyCount: { fontSize: 10, fontWeight: '700' },
    attemptCard: { borderWidth: 1, borderRadius: 12, padding: spacing.sm, marginBottom: spacing.sm },
    attemptHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginBottom: spacing.xs },
    attemptTitleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 5 },
    attemptTitle: { fontSize: 12, fontWeight: '800' },
    attemptTag: { paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4, borderWidth: 0.5 },
    attemptTagText: { fontSize: 8, fontWeight: '800', letterSpacing: 0.4 },
    attemptDate: { fontSize: 9, fontWeight: '600', marginTop: 2 },
    attemptEmptyText: { fontSize: 10, fontStyle: 'italic', paddingVertical: spacing.xs },
    textContentContainer: { padding: spacing.sm, marginVertical: spacing.xs },
    subContentText: { fontSize: 11, lineHeight: 16, fontWeight: '500' },

    fileRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, padding: spacing.xs, paddingHorizontal: spacing.sm, marginVertical: spacing.xs },
    fileLinkName: { fontSize: 10, fontWeight: '700', textDecorationLine: 'underline' },

    gradeActionButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, height: 36, borderRadius: 10, marginTop: spacing.sm },
    gradeActionButtonText: { fontSize: 11, fontWeight: '800' },

    modalOverlay: { flex: 1, justifyContent: 'flex-end' },
    modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: spacing.lg },
    modalDragHandle: { width: 44, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: spacing.lg },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
    modalSubtitle: { fontSize: 12, fontWeight: '600', marginTop: 2 },
    modalTitle: { fontSize: 17, fontWeight: '800', letterSpacing: -0.2 },

    fieldContainer: { marginBottom: spacing.md, gap: 4 },
    fieldLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
    inputWrapper: { height: 42, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm },
    modalTextInput: { flex: 1, fontSize: 13, paddingVertical: 0 },

    submitButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 42, borderRadius: 12, marginTop: spacing.md },
    submitButtonText: { fontSize: 13, fontWeight: '800' },

    fileViewerOverlay: { flex: 1 },
    fileViewerHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth },
    fileNavContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderTopWidth: StyleSheet.hairlineWidth },
    fileNavBtn: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
    fileCountPill: { paddingHorizontal: spacing.lg, paddingVertical: spacing.xs, borderRadius: 16, backgroundColor: 'transparent' },
    fileCountText: { fontSize: 13, fontWeight: '700', fontFamily: 'Outfit-Bold' },
    openDocsBar: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.md, borderTopWidth: StyleSheet.hairlineWidth },
    openDocsBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, alignSelf: 'center', paddingVertical: 10, paddingHorizontal: spacing.xl, borderRadius: 24, elevation: 3 },
    openDocsBtnText: { fontSize: 13, fontWeight: '700', fontFamily: 'Outfit-Bold' },

    desktopScrollContent: { flexGrow: 1, padding: 24, paddingBottom: 60 },
    desktopMainContainer: { maxWidth: 1280, width: '100%', alignSelf: 'center', gap: 20 },
    desktopAssignmentHeroCard: { borderRadius: 20, borderWidth: 1, padding: 22, gap: 14, shadowColor: '#000000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 10, elevation: 2 },
    heroTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 },
    heroBackBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
    heroBackText: { fontSize: 13.5, fontFamily: 'Outfit-Bold' },
    heroTagsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    heroTag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
    heroTagText: { fontSize: 12, fontFamily: 'Outfit-Bold' },
    heroTitle: { fontSize: 26, fontFamily: 'Outfit-Bold', letterSpacing: -0.4 },
    heroSubtitle: { fontSize: 15, fontFamily: 'Outfit-Medium', lineHeight: 22 },

    desktopStatsRow: { flexDirection: 'row', alignItems: 'stretch', gap: 16 },
    desktopStatCard: { flex: 1, minWidth: 200, borderRadius: 20, borderWidth: 1, padding: 20, gap: 12, shadowColor: '#000000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 10, elevation: 2 },
    desktopStatHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    desktopStatSquircle: { width: 44, height: 44, borderRadius: 13, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    desktopStatLabel: { fontSize: 14.5, fontFamily: 'Outfit-Bold' },
    desktopStatValue: { fontSize: 30, fontFamily: 'Outfit-ExtraBold', letterSpacing: -0.5 },

    desktopFilterBarRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 },
    desktopSearchBox: { flex: 1, minWidth: 280, height: 48, borderRadius: 14, borderWidth: 1, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
    desktopSearchInput: { flex: 1, fontSize: 14.5, fontFamily: 'Outfit-Medium', paddingVertical: 0 },
    desktopFilterTabsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    desktopFilterTabBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, borderWidth: 1 },
    desktopFilterTabText: { fontSize: 13.5, fontFamily: 'Outfit-Bold' },

    desktopSubmissionsList: { gap: 14 },
    desktopSubmissionCard: { width: '100%', borderRadius: 20, borderWidth: 1, padding: 20, shadowColor: '#000000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 10, elevation: 2 },
    desktopSubmissionMainRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
    avatarSquircle: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    studentRowName: { fontSize: 18, fontFamily: 'Outfit-Bold', letterSpacing: -0.3 },
    studentRowSubtitle: { fontSize: 14.5, fontFamily: 'Outfit-Medium', marginTop: 3 },
    submissionRowActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    attemptBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 13, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
    attemptBadgeText: { fontSize: 13.5, fontFamily: 'Outfit-Bold' },
    expandCaretBox: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },

    submissionExpandedBox: { marginTop: 18, paddingTop: 18, borderTopWidth: 1, gap: 16 },
    expandedAttemptsRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
    attemptPillBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
    attemptPillText: { fontSize: 13, fontFamily: 'Outfit-Bold' },
    attemptLatestBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
    attemptLatestText: { fontSize: 9.5, fontFamily: 'Outfit-Bold', letterSpacing: 0.5 },

    sectionMiniHeader: { fontSize: 12, fontFamily: 'Outfit-Bold', letterSpacing: 0.5, marginBottom: 8 },
    submittedTextBox: { padding: 16, borderRadius: 14, borderWidth: 1 },
    submittedTextContent: { fontSize: 14.5, fontFamily: 'Outfit-Regular', lineHeight: 22 },

    submittedFilesSection: { gap: 10 },
    submittedFilesGrid: { gap: 8 },
    fileCardRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, borderRadius: 14, borderWidth: 1, gap: 12 },
    fileCardLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 },
    fileIconBox: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    fileNameText: { fontSize: 14.5, fontFamily: 'Outfit-Bold', flexShrink: 1 },
    fileActionsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    fileActionBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 9, borderWidth: 1 },
    fileActionText: { fontSize: 12.5, fontFamily: 'Outfit-Bold' },

    inlineGradingPanel: { padding: 18, borderRadius: 16, borderWidth: 1, gap: 16 },
    gradingTopInputsRow: { flexDirection: 'row', alignItems: 'flex-start', flexWrap: 'wrap', gap: 20 },
    gradingScoreInputBlock: { gap: 4 },
    scoreInputWrapper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    scoreInputField: { width: 84, height: 46, borderRadius: 12, borderWidth: 1, textAlign: 'center', fontSize: 17, fontFamily: 'Outfit-Bold' },
    scoreMaxLabel: { fontSize: 14.5, fontFamily: 'Outfit-Bold' },
    gradingPresetsBlock: { gap: 4 },
    presetButtonsRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    presetPill: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 10, borderWidth: 1 },
    presetPillText: { fontSize: 13, fontFamily: 'Outfit-Bold' },
    gradingFeedbackBlock: { gap: 4 },
    feedbackInputField: { minHeight: 70, borderRadius: 12, borderWidth: 1, padding: 12, fontSize: 14.5, fontFamily: 'Outfit-Medium', textAlignVertical: 'top' },
    gradingActionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 12 },
    saveGradeBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 46, paddingHorizontal: 22, borderRadius: 12, gap: 8 },
    saveGradeBtnText: { fontSize: 14.5, fontFamily: 'Outfit-Bold' },

    unsubmittedNoticeBox: { padding: 28, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
    unsubmittedNoticeTitle: { fontSize: 16, fontFamily: 'Outfit-Bold' },
    unsubmittedNoticeText: { fontSize: 14, fontFamily: 'Outfit-Regular', textAlign: 'center', maxWidth: 420 },

    emptyFilteredBox: { padding: 44, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
    emptyFilteredTitle: { fontSize: 18, fontFamily: 'Outfit-Bold' },
    emptyFilteredDesc: { fontSize: 14.5, fontFamily: 'Outfit-Regular', textAlign: 'center', maxWidth: 400 },
});
