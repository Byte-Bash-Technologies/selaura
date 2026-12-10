import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import Reanimated, { useSharedValue, useAnimatedStyle, withSpring, withTiming, withSequence, FadeIn } from 'react-native-reanimated';
import { useFocusEffect } from '@react-navigation/native';
import {
    View, Text, StyleSheet, FlatList, TouchableOpacity, Pressable, Modal, ScrollView, TextInput, Animated, Image, Platform, Dimensions, KeyboardAvoidingView
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BlurView } from 'expo-blur';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library';
import * as WebBrowser from 'expo-web-browser';
import { downloadAndNotify } from '../../../services/fileDownloadService';
import { formatDueDate } from '../../../utils/dateUtils';
import { useTheme } from '../../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised, neuRaised, neuInset } from '../../../theme/neuTheme';
import { useAuthStore } from '../../../stores/authStore';
import { useUIStore } from '../../../stores/uiStore';
import { useNotificationStore } from '../../../stores/notificationStore';
import { assignmentService } from '../../../services/dataService';
import { LoadingView, EmptyView } from '../../../components/ui/StateViews';
import { ConfirmModal } from '../../../components/ui/ConfirmModal';
import { SelauraAvatar } from '../../../components/ui/SelauraAvatar';
import { TeacherAssignmentDetailsScreen } from '../../teacher/TeacherAssignmentDetailsScreen';
import { useResponsiveLayout } from '../../../hooks/useResponsiveLayout';
import { spacing, fabStyle, fabMetrics } from '../../../theme/tokens';
import { useFloatingActionBottom } from '../../../components/ui/NeuTabBar';
import { Assignment, AssignmentAttachment } from '../../../types';
import { Plus, Calendar, FileText, Upload, Paperclip, NotePencil, PencilSimple, Download, ClipboardText, CheckCircle, Clock, CircleDashed, XCircle, WarningCircle, ArrowSquareOut, ArrowLeft, X, DotsThreeVertical, MagnifyingGlass, ArrowsDownUp, CaretDown, CaretRight, CaretLeft, Bell, Trash, Medal, GraduationCap } from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';

const NO_ASSIGNMENTS_ILLUSTRATION = require('../../../../assets/illustartions/no-assignment2.png');

const downloadOnWeb = async (url: string, fileName: string) => {
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const blob = await response.blob();
        const doc = (globalThis as any).document;
        const objectUrl = (globalThis as any).URL.createObjectURL(blob);
        const link = doc.createElement('a');
        link.href = objectUrl;
        link.download = fileName;
        doc.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => (globalThis as any).URL.revokeObjectURL(objectUrl), 1000);
    } catch (err) {
        console.warn('Web download failed, opening in new tab:', err);
        (globalThis as any).open?.(url, '_blank');
    }
};

const ASSIGNMENT_TYPE_OPTIONS = [
    { value: 'theory', label: 'Theory' },
    { value: 'case_study', label: 'Case Study' },
    { value: 'research', label: 'Research' },
    { value: 'file_upload', label: 'File Upload' },
    { value: 'project', label: 'Project' },
];

const toDateKey = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const WEB_INPUT_RESET = Platform.OS === 'web'
    ? ({
        outlineStyle: 'none',
        outlineWidth: 0,
        outlineColor: 'transparent',
        boxShadow: 'none',
        backgroundColor: 'transparent',
    } as any)
    : undefined;

const isValidDateKey = (value: string): boolean => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
    if (!match) return false;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
};

const buildMonthGrid = (year: number, month: number): Array<number | null> => {
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const grid: Array<number | null> = [];
    for (let i = 0; i < firstDay; i++) grid.push(null);
    for (let day = 1; day <= daysInMonth; day++) grid.push(day);
    return grid;
};

const formatFileSize = (bytes: number): string => {
    if (!bytes) return '';
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

const formatRelativeTime = (timestamp?: number | string | Date | null) => {
    if (!timestamp) return '2h ago';
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return 'Recently';
    const diffMs = Date.now() - date.getTime();
    if (diffMs < 60 * 1000) return 'Just now';
    const diffMins = Math.floor(diffMs / (60 * 1000));
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMs / (3600 * 1000));
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffMs / (86400 * 1000));
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
};

const AssignmentCalendar = ({
    calMonth,
    selectedDate,
    minDateKey,
    onPick,
    c,
}: {
    calMonth: Date;
    selectedDate: string;
    minDateKey: string;
    onPick: (dateKey: string) => void;
    c: ReturnType<typeof useNeuColors>;
}) => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const grid = buildMonthGrid(year, month);

    return (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {grid.map((day, index) => {
                if (day === null) return <View key={`empty-${index}`} style={{ width: '14.2857%', height: 36 }} />;
                const dateKey = toDateKey(new Date(year, month, day));
                const isSelected = dateKey === selectedDate;
                const isDisabled = dateKey < minDateKey;
                const isToday = dateKey === toDateKey(new Date());
                return (
                    <View key={dateKey} style={{ width: '14.2857%', height: 36, alignItems: 'center', justifyContent: 'center' }}>
                        <TouchableOpacity
                            activeOpacity={0.75}
                            disabled={isDisabled}
                            onPress={() => onPick(dateKey)}
                            style={{
                                width: 32,
                                height: 32,
                                borderRadius: 16,
                                alignItems: 'center',
                                justifyContent: 'center',
                                backgroundColor: isSelected ? c.primary : 'transparent',
                                borderWidth: isToday && !isSelected ? 1 : 0,
                                borderColor: c.primary,
                            }}
                        >
                            <Text
                                style={{
                                    fontSize: 13,
                                    fontFamily: 'Outfit-Bold',
                                    color: isSelected ? c.onPrimary : isDisabled ? c.outlineVariant : c.onSurface,
                                }}
                            >
                                {day}
                            </Text>
                        </TouchableOpacity>
                    </View>
                );
            })}
        </View>
    );
};

const AssignmentsSkeleton = ({ c, isDark }: { c: ReturnType<typeof useNeuColors>; isDark: boolean }) => {
    const { isDesktop } = useResponsiveLayout();
    const opacity = useRef(new Animated.Value(0.3)).current;
    useEffect(() => {
        const anim = Animated.loop(
            Animated.sequence([
                Animated.timing(opacity, { toValue: 0.7, duration: 900, useNativeDriver: Platform.OS !== 'web' }),
                Animated.timing(opacity, { toValue: 0.3, duration: 900, useNativeDriver: Platform.OS !== 'web' }),
            ]),
        );
        anim.start();
        return () => anim.stop();
    }, []);

    const Block = ({ width, height, style, rounded = false, radius }: { width?: number | string; height: number; style?: any; rounded?: boolean; radius?: number }) => (
        <Animated.View style={[{ width, height, borderRadius: radius ?? (rounded ? 999 : 6), backgroundColor: c.skeleton, opacity }, style]} />
    );

    // ── Desktop row card — matches renderDesktopCard (tags / title / desc / meta / actions) ──
    const DesktopCard = ({ index }: { index: number }) => (
        <View style={[styles.desktopCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant }]}>
            <View style={styles.desktopCardInner}>
                <View style={styles.desktopCardTop}>
                    <View style={styles.desktopCardMain}>
                        {/* Top tags: type + status + (optional) overdue */}
                        <View style={styles.desktopTagsRow}>
                            <Block width={index % 2 === 0 ? 72 : 84} height={16} radius={6} />
                            <Block width={index % 2 === 0 ? 58 : 66} height={16} radius={6} />
                            {index !== 1 && <Block width={62} height={16} radius={6} />}
                        </View>
                        {/* Title + description */}
                        <Block width={index % 2 === 0 ? '58%' : '44%'} height={17} style={{ marginBottom: 6 }} />
                        <Block width="88%" height={13} style={{ marginBottom: 4 }} />
                        <Block width="64%" height={13} style={{ marginBottom: spacing.md }} />
                        {/* Meta row: due date / score / files */}
                        <View style={styles.desktopMetaRow}>
                            <Block width={96} height={12} />
                            <Block width={104} height={12} />
                            {index !== 2 && <Block width={78} height={12} />}
                        </View>
                    </View>
                    {/* Right actions: primary button + kebab */}
                    <View style={styles.desktopCardActions}>
                        <Block width={118} height={32} radius={10} />
                        <Block width={36} height={36} radius={10} />
                    </View>
                </View>
            </View>
        </View>
    );

    // ── Mobile card — matches renderMobileCard (badge + subject / title / subtitle / kebab) ──
    const MobileCard = ({ index }: { index: number }) => (
        <View
            style={[
                styles.mobileCard,
                { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant },
            ]}
        >
            <View style={styles.mobileCardContent}>
                <View style={styles.mobileCardTopRow}>
                    <Block width={index % 2 === 0 ? 72 : 84} height={18} rounded />
                    <Block width={index % 2 === 0 ? 92 : 76} height={12} />
                </View>
                <Block width={index % 2 === 0 ? '72%' : '60%'} height={16} style={{ marginTop: 2 }} />
                <Block width={index % 2 === 0 ? '48%' : '56%'} height={12} style={{ marginTop: 8 }} />
            </View>
            <Block width={38} height={38} rounded />
        </View>
    );

    if (isDesktop) {
        return (
            <View style={{ flex: 1 }}>
                {/* Desktop breadcrumb header — mirrors desktopHeader (breadcrumb left, bell + profile right) */}
                <View style={[styles.desktopHeader, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderBottomColor: c.outlineVariant }]}>
                    <View style={styles.desktopHeaderInner}>
                        <View style={styles.desktopHeaderTop}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <Block width={64} height={10} />
                                <Block width={10} height={10} />
                                <Block width={78} height={10} />
                            </View>
                            <View style={styles.desktopHeaderActions}>
                                <Block width={40} height={40} rounded />
                                <View style={[styles.desktopProfileChip, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant }]}>
                                    <Block width={32} height={32} rounded />
                                    <View style={{ gap: 4 }}>
                                        <Block width={88} height={10} />
                                        <Block width={52} height={8} />
                                    </View>
                                </View>
                            </View>
                        </View>
                    </View>
                </View>

                <View style={[styles.listContainer, styles.desktopListContainer, { backgroundColor: 'transparent', borderWidth: 0 }]}>
                    <View style={styles.desktopListHeaderWrap}>
                        {/* Title row: title + meta pill + create button */}
                        <View style={styles.desktopPageHeaderRow}>
                            <View style={styles.desktopTitleRow}>
                                <Block width={196} height={34} radius={8} />
                                <Block width={128} height={24} rounded />
                            </View>
                            <Block width={152} height={38} rounded />
                        </View>
                        {/* Toolbar: filter pills + search + sort */}
                        <View style={styles.desktopToolbar}>
                            <View style={{ flexDirection: 'row', gap: 2, padding: 4, borderRadius: 999, borderWidth: 1, borderColor: c.outlineVariant, backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.7)' }}>
                                <Block width={62} height={28} rounded />
                                <Block width={84} height={28} rounded />
                                <Block width={84} height={28} rounded />
                                <Block width={72} height={28} rounded />
                            </View>
                            <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
                                <Block width={240} height={40} radius={12} />
                                <Block width={118} height={40} radius={12} />
                            </View>
                        </View>
                    </View>
                    {/* Row list */}
                    <View style={styles.listContent}>
                        {[0, 1, 2].map(i => <DesktopCard key={i} index={i} />)}
                    </View>
                </View>
            </View>
        );
    }

    return (
        <View style={{ flex: 1 }}>
            {/* Mobile header — mirrors mobileHeaderWrap (subtitle + tabs) */}
            <View style={styles.mobileHeaderWrap}>
                <View style={{ paddingHorizontal: spacing.xl, marginBottom: spacing.md }}>
                    <Block width={180} height={14} />
                </View>
                <View style={[styles.mobileTabsRow, { borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                    {[96, 118, 84].map((w, i) => (
                        <View key={i} style={{ paddingVertical: 10, alignItems: 'center', position: 'relative' }}>
                            <Block width={w} height={15} />
                            {i === 0 && <View style={{ position: 'absolute', bottom: -1, left: 0, right: 0, height: 2.5, borderRadius: 2, backgroundColor: c.skeleton }} />}
                        </View>
                    ))}
                </View>
            </View>
            <View style={{ paddingTop: spacing.md }}>
                {[0, 1, 2].map(i => <MobileCard key={i} index={i} />)}
            </View>
        </View>
    );
};

interface AttachedFile { uri: string; name: string; mimeType: string; size: number; uploadedUrl?: string; }
export interface AssignmentsTabProps {
    classId: string;
    navigation: any;
    className?: string;
    onCountChange?: (count: number) => void;
}

type AssignmentFilter = 'all' | 'upcoming' | 'urgent' | 'graded';
type AssignmentSort = 'default' | 'due' | 'recent';

const ASSIGNMENT_FILTERS: Array<{ id: AssignmentFilter; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'upcoming', label: 'Upcoming' },
    { id: 'urgent', label: 'Urgent' },
    { id: 'graded', label: 'Graded' },
];

const SORT_LABELS: Record<AssignmentSort, string> = {
    default: 'Default',
    due: 'Due date',
    recent: 'Recent',
};

const AnimatedPressable = Reanimated.createAnimatedComponent(Pressable);

const DesktopAnimatedFilterPills = ({
    filters,
    activeFilter,
    onSelectFilter,
    filterCounts,
    c,
    isDark,
}: {
    filters: Array<{ id: AssignmentFilter; label: string }>;
    activeFilter: AssignmentFilter;
    onSelectFilter: (id: AssignmentFilter) => void;
    filterCounts: Record<AssignmentFilter, number>;
    c: any;
    isDark: boolean;
}) => {
    const pillLayouts = useRef<Record<string, { x: number; width: number }>>({});
    const indicatorX = useSharedValue(0);
    const indicatorW = useSharedValue(0);
    const indicatorScale = useSharedValue(1);
    const isReady = useSharedValue(0);

    const updateIndicator = useCallback((id: string, animate: boolean) => {
        const layout = pillLayouts.current[id];
        if (layout && layout.width > 0) {
            if (!animate || isReady.value === 0) {
                indicatorX.value = layout.x;
                indicatorW.value = layout.width;
                indicatorScale.value = 1;
                isReady.value = withTiming(1, { duration: 150 });
            } else {
                indicatorScale.value = withSequence(
                    withTiming(0.93, { duration: 90 }),
                    withSpring(1, { damping: 18, stiffness: 240, mass: 0.6 })
                );
                indicatorX.value = withSpring(layout.x, {
                    damping: 18,
                    stiffness: 220,
                    mass: 0.65,
                });
                indicatorW.value = withSpring(layout.width, {
                    damping: 18,
                    stiffness: 220,
                    mass: 0.65,
                });
            }
        }
    }, [indicatorX, indicatorW, indicatorScale, isReady]);

    useEffect(() => {
        updateIndicator(activeFilter, true);
    }, [activeFilter, updateIndicator]);

    const handlePillLayout = (id: string, layout: { x: number; width: number }) => {
        pillLayouts.current[id] = layout;
        if (id === activeFilter) {
            updateIndicator(id, false);
        }
    };

    const animatedIndicatorStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: indicatorX.value }, { scale: indicatorScale.value }] as const,
        width: indicatorW.value,
        opacity: isReady.value,
    }));

    return (
        <View
            style={[
                styles.desktopFilterPills,
                {
                    backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.7)',
                    borderColor: c.outlineVariant,
                    position: 'relative',
                },
            ]}
        >
            <Reanimated.View
                pointerEvents="none"
                style={[
                    {
                        position: 'absolute',
                        top: 4,
                        bottom: 4,
                        left: 0,
                        borderRadius: 999,
                        backgroundColor: c.primary,
                        shadowOpacity: 0,
                        elevation: 0,
                    },
                    animatedIndicatorStyle,
                ]}
            />
            {filters.map((filter) => {
                const active = activeFilter === filter.id;
                return (
                    <TouchableOpacity
                        key={filter.id}
                        activeOpacity={0.8}
                        onLayout={(e) => handlePillLayout(filter.id, e.nativeEvent.layout)}
                        onPress={() => {
                            if (filter.id !== activeFilter) {
                                Haptics.selectionAsync();
                                onSelectFilter(filter.id);
                            }
                        }}
                        style={[styles.desktopFilterPill, { zIndex: 1, backgroundColor: 'transparent' }]}
                    >
                        {filter.id === 'urgent' && (
                            <View
                                style={[
                                    styles.desktopFilterDot,
                                    { backgroundColor: active ? c.onPrimary : '#F59E0B' },
                                ]}
                            />
                        )}
                        <Text
                            style={[
                                styles.desktopFilterText,
                                {
                                    color: active ? c.onPrimary : c.onSurfaceVariant,
                                    fontWeight: active ? '700' : '500',
                                },
                            ]}
                        >
                            {filter.label} ({filterCounts[filter.id] ?? 0})
                        </Text>
                    </TouchableOpacity>
                );
            })}
        </View>
    );
};

export interface AssignmentsTabRef {
    handleCreateAction: () => void;
}

export const AssignmentsTab = React.forwardRef<AssignmentsTabRef, AssignmentsTabProps>(({ classId, navigation, className, onCountChange }, ref) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const { user } = useAuthStore();
    const { showAlert, showToast } = useUIStore();
    const unreadCount = useNotificationStore((state) => state.unreadCount);
    const { isDesktop } = useResponsiveLayout();

    // FAB + list clearance follows the floating pill: bottomSpacing already
    // includes navbarHeight + navbarBottomOffset + gap, so this stays above
    // the app nav on both gesture and 3-button system navigation.
    const fabBottom = useFloatingActionBottom();
    const listBottom = fabBottom + fabMetrics.size + spacing.lg;

    React.useImperativeHandle(ref, () => ({
        handleCreateAction: () => {
            openCreate();
        }
    }));

    const [assignments, setAssignments] = useState<Assignment[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadError, setLoadError] = useState('');
    const [previewFile, setPreviewFile] = useState<{ url: string; name: string; type: string | null; downloadName?: string } | null>(null);
    const [filesPreview, setFilesPreview] = useState<{ attachments: any[]; activeIndex: number; assignmentTitle?: string } | null>(null);
    const [menuItem, setMenuItem] = useState<Assignment | null>(null);
    const [mobileTab, setMobileTab] = useState<'ongoing' | 'completed' | 'drafts'>('ongoing');
    const [savedDrafts, setSavedDrafts] = useState<Record<string, any>>({});
    const [activeFilter, setActiveFilter] = useState<AssignmentFilter>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [sortMode, setSortMode] = useState<AssignmentSort>('default');
    const [createOpen, setCreateOpen] = useState(false);
    const [detailsAssignmentId, setDetailsAssignmentId] = useState<string | null>(null);
    const [newTitle, setNewTitle] = useState('');
    const [newDesc, setNewDesc] = useState('');
    const [newDueDate, setNewDueDate] = useState('');
    const [newDateOpen, setNewDateOpen] = useState(false);
    const [newCalMonth, setNewCalMonth] = useState(() => {
        const now = new Date();
        return new Date(now.getFullYear(), now.getMonth(), 1);
    });
    const [newPoints, setNewPoints] = useState('100');
    const [newType, setNewType] = useState('theory');
    const [newFiles, setNewFiles] = useState<AttachedFile[]>([]);
    const [uploadingFiles, setUploadingFiles] = useState(false);
    const [creating, setCreating] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<Assignment | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [focusedField, setFocusedField] = useState<string | null>(null);
    const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(null);
    const [existingAttachments, setExistingAttachments] = useState<AssignmentAttachment[]>([]);
    const [removedAttachmentIds, setRemovedAttachmentIds] = useState<string[]>([]);

    const searchInputRef = useRef<TextInput>(null);
    const createTitleRef = useRef<TextInput>(null);

    const MAX_FILE_SIZE = 50 * 1024 * 1024;
    const titleWordCount = newTitle.trim() ? newTitle.trim().split(/\s+/).length : 0;

    const isTeacher = user?.role === 'teacher' || user?.role === 'admin' || user?.role === 'institution';

    const assignmentFilters = useMemo<Array<{ id: AssignmentFilter; label: string }>>(() => {
        if (isTeacher) {
            return [
                { id: 'all', label: 'All' },
                { id: 'upcoming', label: 'Active' },
                { id: 'urgent', label: 'Due Soon' },
                { id: 'graded', label: 'To Grade' },
            ];
        }
        return [
            { id: 'all', label: 'All' },
            { id: 'upcoming', label: 'To-Do' },
            { id: 'urgent', label: 'Due Soon' },
            { id: 'graded', label: 'Graded' },
        ];
    }, [isTeacher]);

    const loadAssignments = useCallback(async () => {
        if (!classId) { setLoadError('Invalid class'); setLoading(false); setRefreshing(false); return; }
        try {
            const data = await (isTeacher ? assignmentService.listForSubject(classId) : assignmentService.listForStudent());
            if (!Array.isArray(data)) { setLoadError('Failed to load assignments'); return; }
            setLoadError('');
            const filteredAssignments = isTeacher ? data : data.filter((a: any) => a.subject_id === classId || a.class_id === classId);
            const sortedAssignments = filteredAssignments.sort((a: any, b: any) => {
                if (!isTeacher) {
                    if (a.submission && !b.submission) return 1;
                    if (!a.submission && b.submission) return -1;
                }
                const ta = new Date(a.created_at || '').getTime();
                const tb = new Date(b.created_at || '').getTime();
                return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0);
            });
            setAssignments(sortedAssignments);
        } catch (err: any) { setLoadError(err?.response?.data?.message || err?.message || 'Failed to load assignments'); }
        finally { setLoading(false); setRefreshing(false); }
    }, [classId, isTeacher]);

    const resetCreateForm = () => {
        setNewTitle('');
        setNewDesc('');
        setNewDueDate('');
        setNewDateOpen(false);
        const now = new Date();
        setNewCalMonth(new Date(now.getFullYear(), now.getMonth(), 1));
        setNewPoints('100');
        setNewType('theory');
        setNewFiles([]);
        setUploadingFiles(false);
        setFocusedField(null);
        setEditingAssignment(null);
        setExistingAttachments([]);
        setRemovedAttachmentIds([]);
    };

    const openCreate = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        if (isDesktop) {
            searchInputRef.current?.blur();
            resetCreateForm();
            setCreateOpen(true);
            return;
        }
        navigation.navigate('CreateAssignment', { classId, className });
    };

    const closeCreate = () => {
        if (creating) return;
        setCreateOpen(false);
        resetCreateForm();
    };

    const openEditAssignment = (item: Assignment) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        searchInputRef.current?.blur();
        resetCreateForm();
        setEditingAssignment(item);
        setNewTitle(item.title || '');
        setNewDesc(item.description || '');
        setNewDueDate(item.due_date ? item.due_date.split('T')[0] : '');
        setNewPoints(item.max_score != null ? String(item.max_score) : '100');
        setNewType(item.assignment_type || 'theory');
        setExistingAttachments(item.assignment_attachments || []);
        const base = item.due_date ? new Date(item.due_date) : new Date();
        if (!Number.isNaN(base.getTime())) {
            setNewCalMonth(new Date(base.getFullYear(), base.getMonth(), 1));
        }
        setCreateOpen(true);

        assignmentService.get(item.id)
            .then((full: any) => {
                setExistingAttachments(full?.assignment_attachments || item.assignment_attachments || []);
            })
            .catch(() => { /* keep card attachments */ });
    };

    const removeExistingAttachment = (attachmentId: string) => {
        Haptics.selectionAsync();
        setExistingAttachments(prev => prev.filter(file => file.id !== attachmentId));
        setRemovedAttachmentIds(prev => prev.includes(attachmentId) ? prev : [...prev, attachmentId]);
    };

    useEffect(() => {
        if (!createOpen) return;
        const timer = setTimeout(() => createTitleRef.current?.focus(), 380);
        return () => clearTimeout(timer);
    }, [createOpen]);

    const toggleDueDateCalendar = () => {
        Haptics.selectionAsync();
        if (!newDateOpen) {
            const base = newDueDate && isValidDateKey(newDueDate)
                ? new Date(`${newDueDate}T12:00:00`)
                : new Date();
            setNewCalMonth(new Date(base.getFullYear(), base.getMonth(), 1));
        }
        setNewDateOpen(prev => !prev);
    };

    const pickAssignmentFiles = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: '*/*',
                copyToCacheDirectory: true,
                multiple: true,
            });
            if (result.canceled || !result.assets?.length) return;

            const tooLarge = result.assets.filter(file => (file.size ?? 0) > MAX_FILE_SIZE);
            const validFiles = result.assets.filter(file => (file.size ?? 0) <= MAX_FILE_SIZE);

            if (tooLarge.length > 0) {
                showAlert(
                    `${tooLarge.length} file${tooLarge.length > 1 ? 's were' : ' was'} skipped because the limit is 50 MB per file`,
                    'error'
                );
            }
            if (validFiles.length === 0) return;

            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setNewFiles(prev => [
                ...prev,
                ...validFiles.map(file => ({
                    uri: file.uri,
                    name: file.name,
                    mimeType: file.mimeType || 'application/octet-stream',
                    size: file.size || 0,
                })),
            ]);
        } catch {
            showAlert('Could not open the file picker', 'error');
        }
    };

    const removeSelectedFile = (index: number) => {
        Haptics.selectionAsync();
        setNewFiles(prev => prev.filter((_, fileIndex) => fileIndex !== index));
    };

    const handleCreateAssignment = async () => {
        const title = newTitle.trim();
        if (!title) {
            showAlert('Assignment title is required', 'error');
            return;
        }
        if (title.split(/\s+/).length > 10) {
            showAlert('Assignment title must be 10 words or fewer', 'error');
            return;
        }
        const dueDateInput = newDueDate.trim();
        if (dueDateInput && !isValidDateKey(dueDateInput)) {
            showAlert('Select a valid due date', 'error');
            return;
        }
        const points = parseInt(newPoints, 10) || 100;
        if (points < 1 || points > 1000) {
            showAlert('Points must be between 1 and 1000', 'error');
            return;
        }
        let dueDate: Date | null = null;
        if (dueDateInput) {
            dueDate = new Date(`${dueDateInput}T23:59:59`);
            if (Number.isNaN(dueDate.getTime()) || toDateKey(dueDate) !== dueDateInput) {
                showAlert('Enter a valid due date', 'error');
                return;
            }
        }
        setCreating(true);
        const editing = editingAssignment;
        const failedUploads: string[] = [];
        let failedRemovals = 0;
        try {
            const payload = {
                title,
                description: newDesc.trim(),
                due_date: dueDate ? dueDate.toISOString() : editing ? null : undefined,
                max_score: points,
                assignment_type: newType,
            };
            const saved: any = editing
                ? await assignmentService.update(editing.id, payload)
                : await assignmentService.create(classId, payload);
            const targetId = saved?.assignment?.id || saved?.id || editing?.id;

            if (editing && targetId) {
                for (const attachmentId of removedAttachmentIds) {
                    try {
                        await assignmentService.removeAttachment(targetId, attachmentId);
                    } catch {
                        failedRemovals += 1;
                    }
                }
            }

            if (newFiles.length > 0) {
                if (!targetId) {
                    failedUploads.push(...newFiles.map(file => file.name));
                } else {
                    setUploadingFiles(true);
                    for (const file of newFiles) {
                        try {
                            const uploaded = await assignmentService.uploadAttachmentFile(
                                file.uri,
                                file.name,
                                file.mimeType,
                                file.size
                            );
                            await assignmentService.addAttachment(targetId, {
                                file_url: uploaded.file_url,
                                file_name: uploaded.file_name,
                                file_type: uploaded.file_type,
                                file_size: uploaded.file_size,
                            }, !!editing);
                        } catch (err: any) {
                            console.warn('[AssignmentsTab] attachment upload failed:', err?.response?.data || err?.message);
                            failedUploads.push(file.name);
                        }
                    }
                }
            }

            showToast(editing ? 'Assignment updated successfully' : 'Assignment created successfully');
            setCreateOpen(false);
            resetCreateForm();
            await loadAssignments();

            if (failedUploads.length > 0) {
                showAlert(
                    `${editing ? 'Assignment updated' : 'Assignment created'}, but ${failedUploads.length} file${failedUploads.length > 1 ? 's' : ''} failed to upload`,
                    'error'
                );
            }
            if (failedRemovals > 0) {
                showAlert(
                    `${failedRemovals} existing file${failedRemovals > 1 ? 's' : ''} could not be removed`,
                    'error'
                );
            }
        } catch (err: any) {
            const message = err?.response?.data?.message;
            showAlert(
                Array.isArray(message)
                    ? message[0]
                    : message || (editing ? 'Failed to update assignment' : 'Failed to create assignment'),
                'error'
            );
        } finally {
            setCreating(false);
            setUploadingFiles(false);
        }
    };

    const handleDeleteAssignment = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            await assignmentService.delete(deleteTarget.id);
            setAssignments(prev => prev.filter(item => item.id !== deleteTarget.id));
            setDeleteTarget(null);
            showToast('Assignment deleted successfully');
        } catch {
            showAlert('Failed to delete assignment', 'error');
        } finally {
            setDeleting(false);
        }
    };

    const loadLocalDrafts = useCallback(async () => {
        try {
            const keys = await AsyncStorage.getAllKeys();
            const draftKeys = keys.filter(k => k.startsWith('assignment_draft_'));
            if (draftKeys.length > 0) {
                const pairs = await AsyncStorage.multiGet(draftKeys);
                const map: Record<string, any> = {};
                pairs.forEach(([k, v]) => {
                    if (v) {
                        try {
                            const parsed = JSON.parse(v);
                            const id = k.replace('assignment_draft_', '');
                            map[id] = parsed;
                        } catch {}
                    }
                });
                setSavedDrafts(map);
            } else {
                setSavedDrafts({});
            }
        } catch {}
    }, []);

    useFocusEffect(
        useCallback(() => {
            loadAssignments();
            loadLocalDrafts();
        }, [loadAssignments, loadLocalDrafts])
    );

    useEffect(() => {
        onCountChange?.(assignments.length);
    }, [assignments.length, onCountChange]);



    const buildReferenceDownloadName = useCallback((assignmentTitle: string | undefined, originalName: string, index: number = 0, total: number = 1) => {
        const ext = /\.[a-z0-9]+$/i.exec(originalName || '')?.[0] || '';
        const base = `${className || 'Class'}-${assignmentTitle || 'Assignment'}`;
        const suffix = total > 1 ? `-${index + 1}` : '';
        return `${base}${suffix}${ext}`;
    }, [className]);

    const handleOpenAttachment = useCallback(async (url: string, name: string, type: string = '', downloadName?: string) => {
        try {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            const fileExtension = name.split('.').pop()?.toLowerCase() || '';
            const isImg = ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(fileExtension) || type?.startsWith('image/');
            if (isImg) {
                setPreviewFile({ url, name, type, downloadName });
            } else {
                WebBrowser.openBrowserAsync(url).catch(() => {
                    showToast('Could not open file');
                });
            }
        } catch { showAlert('Could not open file', 'error'); }
    }, [showAlert, showToast]);

    const isImageFile = (name: string, type?: string | null) => {
        const ext = name.split('.').pop()?.toLowerCase() || '';
        return ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext) || type?.startsWith('image/');
    };

    const openFilesPreview = useCallback((attachments: any[], assignmentTitle?: string) => {
        if (!attachments.length) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        const firstImage = attachments.findIndex(a => isImageFile(a.file_name, a.file_type));
        setFilesPreview({ attachments, activeIndex: firstImage >= 0 ? firstImage : 0, assignmentTitle });
    }, []);
const handleDownloadFile = useCallback(async (url: string, name: string) => {
        try {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            showToast('Downloading...');

            const safeName = (name || 'file').replace(/[^a-zA-Z0-9.-]/g, '_');
            const fileExtension = safeName.split('.').pop()?.toLowerCase() || '';

            if (Platform.OS === 'web') {
                await downloadOnWeb(url, safeName);
                showToast('Download started');
                return;
            }

            // Images & videos -> save straight to the device gallery (Photos app)
            const isVisual = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg', 'mp4', 'mov', 'avi', 'mkv', 'webm'].includes(fileExtension);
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

            // Documents -> real Downloads folder (Android SAF) + "Download complete"
            // notification that opens the file on tap (iOS share sheet on tap).
            await downloadAndNotify(url, safeName);
        } catch (err) {
            console.warn('Download error:', err);
            showToast('Could not download file');
        }
    }, [showToast]);

    const getDueTime = useCallback((item: Assignment) => {
        if (!item.due_date) return null;
        const time = new Date(item.due_date).getTime();
        return Number.isFinite(time) ? time : null;
    }, []);

    const isAssignmentPastDue = useCallback((item: Assignment) => {
        const due = getDueTime(item);
        return due !== null && due < Date.now();
    }, [getDueTime]);

    const isAssignmentUrgent = useCallback((item: Assignment) => {
        const due = getDueTime(item);
        const current = Date.now();
        return due !== null && due >= current && due - current <= 24 * 60 * 60 * 1000;
    }, [getDueTime]);

    const isAssignmentUpcoming = useCallback((item: Assignment) => {
        const due = getDueTime(item);
        if (due === null || due <= Date.now()) return false;
        // A submitted assignment is no longer an action item for the student,
        // but it stays visible under All (and moves to Graded once marked).
        if (!isTeacher && item.submission) return false;
        return true;
    }, [getDueTime, isTeacher]);

    const isAssignmentGraded = useCallback((item: Assignment) => (
        isTeacher ? isAssignmentPastDue(item) : item.submission?.status === 'graded'
    ), [isTeacher, isAssignmentPastDue]);

    const getStatusInfo = useCallback((item: Assignment) => {
        const isPastDue = isAssignmentPastDue(item);
        if (isTeacher) {
            return isPastDue
                ? { label: 'Closed', tone: 'closed' as const }
                : { label: 'Open', tone: 'open' as const };
        }
        if (!item.submission) {
            const urgent = isAssignmentUrgent(item);
            if (isPastDue) return { label: 'Overdue', tone: 'overdue' as const };
            if (urgent) return { label: 'Due Soon', tone: 'urgent' as const };
            return { label: 'Not Submitted', tone: 'pending' as const };
        }
        if (item.submission.status === 'graded') return { label: `Graded · ${item.submission.score ?? '?'}/${item.max_score || 100}`, tone: 'graded' as const };
        return { label: 'Submitted', tone: 'submitted' as const };
    }, [isTeacher, isAssignmentPastDue, isAssignmentUrgent]);

    const getStatusConfig = useCallback((tone: string) => {
        switch (tone) {
            case 'graded':
                return { bg: isDark ? 'rgba(16,185,129,0.16)' : 'rgba(16,185,129,0.1)', fg: c.success, Icon: CheckCircle };
            case 'submitted':
                return { bg: isDark ? 'rgba(59,130,246,0.16)' : 'rgba(59,130,246,0.1)', fg: '#3B82F6', Icon: CheckCircle };
            case 'overdue':
            case 'closed':
                return { bg: isDark ? 'rgba(239,68,68,0.16)' : 'rgba(239,68,68,0.1)', fg: c.error, Icon: tone === 'overdue' ? WarningCircle : XCircle };
            case 'urgent':
                return { bg: isDark ? 'rgba(245,158,11,0.2)' : '#FEF3C7', fg: isDark ? '#FBBF24' : '#D97706', Icon: Clock };
            case 'pending':
                return { bg: isDark ? 'rgba(245,158,11,0.14)' : 'rgba(245,158,11,0.1)', fg: isDark ? '#F59E0B' : '#D97706', Icon: CircleDashed };
            case 'open':
                return { bg: isDark ? 'rgba(45,212,191,0.14)' : 'rgba(13,148,136,0.08)', fg: c.primary, Icon: CircleDashed };
            default:
                return { bg: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)', fg: c.onSurfaceVariant, Icon: CircleDashed };
        }
    }, [isDark, c]);

    const now = Date.now();

    const upcomingCount = assignments.filter(isAssignmentUpcoming).length;
    const urgentCount = assignments.filter(isAssignmentUrgent).length;
    const gradedCount = assignments.filter(isAssignmentGraded).length;
    const filterCounts: Record<AssignmentFilter, number> = {
        all: assignments.length,
        upcoming: upcomingCount,
        urgent: urgentCount,
        graded: gradedCount,
    };

    const visibleAssignments = (() => {
        let list = [...assignments];
        if (activeFilter === 'upcoming') list = list.filter(isAssignmentUpcoming);
        else if (activeFilter === 'urgent') list = list.filter(isAssignmentUrgent);
        else if (activeFilter === 'graded') list = list.filter(isAssignmentGraded);

        const query = searchQuery.trim().toLowerCase();
        if (query) {
            list = list.filter((item) => (
                item.title?.toLowerCase().includes(query)
                || item.description?.toLowerCase().includes(query)
            ));
        }

        if (sortMode === 'default') {
            const rank = (item: Assignment) => {
                const due = getDueTime(item);
                if (due !== null && due >= now && due - now <= 24 * 60 * 60 * 1000) return 0;
                if (due !== null && due > now) return 1;
                if (due === null) return 3;
                return 2;
            };
            list.sort((a, b) => {
                const ra = rank(a);
                const rb = rank(b);
                if (ra !== rb) return ra - rb;
                const ta = getDueTime(a);
                const tb = getDueTime(b);
                if (ra === 2) return (tb ?? 0) - (ta ?? 0);
                if (ta !== null && tb !== null) return ta - tb;
                const ca = new Date(a.created_at || '').getTime();
                const cb = new Date(b.created_at || '').getTime();
                return (Number.isFinite(cb) ? cb : 0) - (Number.isFinite(ca) ? ca : 0);
            });
        } else if (sortMode === 'due') {
            list.sort((a, b) => {
                const ta = getDueTime(a);
                const tb = getDueTime(b);
                if (ta === null && tb === null) return 0;
                if (ta === null) return 1;
                if (tb === null) return -1;
                return ta - tb;
            });
        } else if (sortMode === 'recent') {
            list.sort((a, b) => {
                const ta = new Date(a.created_at || '').getTime();
                const tb = new Date(b.created_at || '').getTime();
                return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0);
            });
        }
        return list;
    })();

    const pendingCount = useMemo(() => {
        if (isTeacher) {
            return assignments.filter(a => a.status !== 'draft' && !isAssignmentPastDue(a)).length;
        }
        return assignments.filter(a => !a.submission).length;
    }, [assignments, isTeacher, isAssignmentPastDue]);

    const mobileAssignments = useMemo(() => {
        if (mobileTab === 'ongoing') {
            if (isTeacher) {
                return assignments.filter(a => a.status !== 'draft' && !isAssignmentPastDue(a));
            }
            return assignments.filter(a => !a.submission);
        }
        if (mobileTab === 'completed') {
            if (isTeacher) {
                return assignments.filter(a => a.status === 'closed' || isAssignmentPastDue(a));
            }
            return assignments.filter(a => !!a.submission);
        }
        if (mobileTab === 'drafts') {
            if (isTeacher) {
                return assignments.filter(a => a.status === 'draft');
            }
            const matched = assignments.filter(a => !!savedDrafts[a.id] || a.status === 'draft');
            const matchedIds = new Set(matched.map(m => m.id));
            const extraDrafts: Assignment[] = Object.entries(savedDrafts)
                .filter(([id]) => !matchedIds.has(id))
                .map(([id, d]: [string, any]) => ({
                    id,
                    title: d.title || 'Untitled Draft',
                    description: d.notes || '',
                    due_date: d.savedAt ? new Date(d.savedAt).toISOString() : '',
                    max_score: 100,
                    status: 'draft',
                    teacher_id: '',
                    updated_at: d.savedAt ? new Date(d.savedAt).toISOString() : '',
                    created_at: d.savedAt ? new Date(d.savedAt).toISOString() : '',
                } as unknown as Assignment));
            return [...matched, ...extraDrafts];
        }
        return assignments;
    }, [assignments, mobileTab, isTeacher, isAssignmentPastDue, savedDrafts]);

    const cycleSort = () => {
        Haptics.selectionAsync();
        setSortMode((current) => (
            current === 'default' ? 'due' : current === 'due' ? 'recent' : 'default'
        ));
    };

    const clearDesktopFilters = () => {
        setActiveFilter('all');
        setSearchQuery('');
        setSortMode('default');
    };

    const handleDiscardDraft = async (assignmentId: string) => {
        try {
            await AsyncStorage.removeItem(`assignment_draft_${assignmentId}`);
            setSavedDrafts(prev => {
                const next = { ...prev };
                delete next[assignmentId];
                return next;
            });
            showToast('Draft discarded');
        } catch {
            showAlert('Failed to discard draft', 'error');
        }
    };

    const buildMenuItems = (item: Assignment) => {
        if (isTeacher) {
            return [
                {
                    key: 'submissions',
                    label: 'Submission details',
                    Icon: ClipboardText,
                    color: c.primary,
                    onPress: () => {
                        if (isDesktop) {
                            setDetailsAssignmentId(item.id);
                        } else {
                            navigation.navigate('TeacherAssignmentDetails', { assignmentId: item.id });
                        }
                    },
                },
                { key: 'edit', label: 'Edit assignment', Icon: PencilSimple, color: c.onSurface, onPress: () => navigation.navigate('CreateAssignment', { classId, className, assignment: item }) },
                { key: 'delete', label: 'Delete assignment', Icon: Trash, color: c.error, onPress: () => setDeleteTarget(item) },
            ];
        }

        if (savedDrafts[item.id] || item.status === 'draft') {
            return [
                {
                    key: 'continue_draft',
                    label: 'Continue Draft',
                    Icon: PencilSimple,
                    color: c.primary,
                    onPress: () => navigation.navigate('StudentAssignmentSubmit', { assignmentId: item.id, title: item.title, className, classId }),
                },
                {
                    key: 'discard_draft',
                    label: 'Discard Draft',
                    Icon: Trash,
                    color: c.error,
                    onPress: () => handleDiscardDraft(item.id),
                },
            ];
        }

        if (item.submission) {
            return [
                { key: 'view', label: 'View submission', Icon: FileText, color: c.onSurface, onPress: () => navigation.navigate('StudentAssignmentSubmit', { assignmentId: item.id, title: item.title, className, classId }) },
            ];
        }

        return [
            { key: 'submit', label: 'Submit assignment', Icon: Upload, color: c.primary, onPress: () => navigation.navigate('StudentAssignmentSubmit', { assignmentId: item.id, title: item.title, className, classId }) },
        ];
    };

    const renderCard = useCallback(({ item }: { item: Assignment }) => {
        const attachments = item.assignment_attachments || [];
        const status = getStatusInfo(item);
        const isPastDue = isAssignmentPastDue(item);
        const urgent = isAssignmentUrgent(item);
        const isUnsubmitted = !isTeacher && !item.submission;
        const cfg = getStatusConfig(status.tone);

        // Customize the left bar color based on status tone
        let barColor = cfg.fg;
        if (status.tone === 'pending' || status.tone === 'urgent') {
            barColor = '#F59E0B'; // Orange/amber for pending/urgent
        } else if (status.tone === 'submitted') {
            barColor = '#3B82F6'; // Blue for submitted
        } else if (status.tone === 'open' || status.tone === 'graded') {
            barColor = '#10B981'; // Green for open/graded
        } else if (status.tone === 'closed' || status.tone === 'overdue') {
            barColor = '#EF4444'; // Red for closed/overdue
        }

        const cardBg = isUnsubmitted
            ? isPastDue
                ? (isDark ? 'rgba(239,68,68,0.06)' : '#FFF8F8')
                : urgent
                    ? (isDark ? 'rgba(245,158,11,0.08)' : '#FFFDF2')
                    : (isDark ? 'rgba(245,158,11,0.04)' : '#FFFCF5')
            : undefined;

        return (
            <View
                style={[
                    styles.card,
                    { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.outlineVariant },
                    isUnsubmitted && {
                        borderLeftWidth: 4,
                        borderLeftColor: barColor,
                        paddingLeft: spacing.md,
                        backgroundColor: cardBg,
                    },
                ]}
            >
                <View style={{ flex: 1, paddingVertical: spacing.lg }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs }}>
                        <Text style={[styles.assignTitle, { color: c.onSurface, flex: 1 }]} numberOfLines={2}>
                            {item.title}
                        </Text>
                        {isUnsubmitted && (
                            <View
                                style={[
                                    styles.desktopTag,
                                    {
                                        backgroundColor: isPastDue
                                            ? (isDark ? 'rgba(239,68,68,0.18)' : '#FEE2E2')
                                            : (isDark ? 'rgba(245,158,11,0.18)' : '#FEF3C7'),
                                        borderColor: isPastDue
                                            ? (isDark ? 'rgba(239,68,68,0.35)' : '#FCA5A5')
                                            : (isDark ? 'rgba(245,158,11,0.35)' : '#FCD34D'),
                                        borderWidth: 1,
                                        marginLeft: spacing.sm,
                                    },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.desktopTagText,
                                        { color: isPastDue ? c.error : '#D97706', fontWeight: '700', fontSize: 10 },
                                    ]}
                                >
                                    {isPastDue ? 'OVERDUE' : urgent ? 'DUE SOON' : 'TO SUBMIT'}
                                </Text>
                            </View>
                        )}
                    </View>

                    {item.description ? (
                        <Text style={[styles.assignDesc, { color: c.onSurfaceVariant }]} numberOfLines={2}>
                            {item.description}
                        </Text>
                    ) : null}

                    {item.submission?.teacher_comment ? (
                        <Text style={[styles.feedbackLine, { color: c.success }]} numberOfLines={1}>
                            “{item.submission.teacher_comment}”
                        </Text>
                    ) : null}

                    <View style={styles.bottomRow}>
                        <View style={styles.rowMeta}>
                            {/* Calendar / Due Date */}
                            <View style={styles.metaTextWrapper}>
                                <Calendar size={14} color={isPastDue ? c.error : c.onSurfaceVariant} weight="regular" />
                                <Text style={[styles.metaText, { color: isPastDue ? c.error : c.onSurfaceVariant }]}>
                                    {formatDueDate(item.due_date)}
                                </Text>
                            </View>

                            {/* Attachments */}
                            {attachments.length > 0 && (
                                <TouchableOpacity 
                                    activeOpacity={0.7} 
                                    onPress={() => attachments.length > 1 ? openFilesPreview(attachments, item.title) : handleOpenAttachment(attachments[0].file_url, attachments[0].file_name, attachments[0].file_type, buildReferenceDownloadName(item.title, attachments[0].file_name, 0, attachments.length))} 
                                    style={styles.metaTextWrapper}
                                >
                                    <Paperclip size={14} color={c.onSurfaceVariant} weight="regular" />
                                    <Text style={[styles.metaText, { color: c.onSurfaceVariant }]}>
                                        {attachments.length} File{attachments.length > 1 ? 's' : ''}
                                    </Text>
                                </TouchableOpacity>
                            )}

                            {/* Status Badge */}
                            {((!isTeacher) || (status.tone !== 'open')) && (
                                <View style={[styles.statusBadge, { backgroundColor: cfg.bg }]}>
                                    <Text style={[styles.statusText, { color: cfg.fg, fontWeight: isUnsubmitted ? '700' : '600' }]}>{status.label}</Text>
                                </View>
                            )}
                        </View>

                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                style={[
                                    styles.actionBtn,
                                    neuSilkyRaised(isDark, 8),
                                    {
                                        backgroundColor: isUnsubmitted
                                            ? (isPastDue ? c.error : c.primary)
                                            : (isTeacher || item.submission ? c.surface : c.primary)
                                    }
                                ]}
                                onPress={() => {
                                    if (isTeacher) {
                                        navigation.navigate('TeacherAssignmentDetails', { assignmentId: item.id });
                                    } else {
                                        navigation.navigate('StudentAssignmentSubmit', { assignmentId: item.id, title: item.title, className, classId });
                                    }
                                }}
                            >
                                <Text
                                    style={[
                                        styles.actionBtnText,
                                        {
                                            color: isUnsubmitted ? '#ffffff' : (isTeacher || item.submission ? c.primary : '#ffffff'),
                                            fontWeight: isUnsubmitted ? '700' : '600',
                                        }
                                    ]}
                                >
                                    {isTeacher ? 'View' : (item.submission ? 'View' : 'Submit')}
                                </Text>
                            </TouchableOpacity>

                            {isTeacher && (
                                <TouchableOpacity activeOpacity={0.8} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setMenuItem(item); }} style={styles.kebabBtn}>
                                    <DotsThreeVertical size={20} color={c.onSurface} weight="bold" />
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>
                </View>
            </View>
        );
    }, [isDark, c, navigation, classId, className, isTeacher, getStatusInfo, getStatusConfig, isAssignmentPastDue, isAssignmentUrgent, handleOpenAttachment, openFilesPreview, buildReferenceDownloadName]);

    const renderDesktopCard = useCallback(({ item }: { item: Assignment }) => {
        const attachments = item.assignment_attachments || [];
        const status = getStatusInfo(item);
        const cfg = getStatusConfig(status.tone);
        const urgent = isAssignmentUrgent(item);
        const pastDue = isAssignmentPastDue(item);
        const isUnsubmitted = !isTeacher && !item.submission;
        const submissions = item._count?.submissions ?? 0;
        const actionLabel = isTeacher
            ? 'View Submissions'
            : (item.submission ? 'View' : 'Submit');
        const neutralTagBg = isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9';
        const typeLabel = ASSIGNMENT_TYPE_OPTIONS.find(option => option.value === item.assignment_type)?.label || 'Assignment';

        const cardBg = isUnsubmitted
            ? pastDue
                ? (isDark ? 'rgba(239,68,68,0.06)' : '#FFF8F8')
                : urgent
                    ? (isDark ? 'rgba(245,158,11,0.08)' : '#FFFDF2')
                    : (isDark ? 'rgba(245,158,11,0.04)' : '#FFFCF5')
            : urgent
                ? (isDark ? 'rgba(245,158,11,0.05)' : '#FFFDF6')
                : undefined;

        const leftBorderColor = isUnsubmitted
            ? (pastDue ? c.error : '#F59E0B')
            : (urgent ? '#F59E0B' : undefined);

        const openAssignment = () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            if (isTeacher) {
                setDetailsAssignmentId(item.id);
            } else {
                navigation.navigate('StudentAssignmentSubmit', { assignmentId: item.id, title: item.title, className, classId });
            }
        };

        return (
            <AnimatedPressable
                entering={FadeIn.duration(200)}
                accessibilityRole="button"
                accessibilityLabel={`Open ${item.title}`}
                onPress={openAssignment}
                style={[
                    styles.desktopCard,
                    {
                        backgroundColor: cardBg || (isDark ? c.surface : '#FFFFFF'),
                        borderColor: leftBorderColor || c.outlineVariant,
                    },
                    (isUnsubmitted || urgent) && leftBorderColor && {
                        borderLeftWidth: 4,
                        borderLeftColor: leftBorderColor,
                    },
                    Platform.OS === 'web' && ({ cursor: 'pointer' } as any),
                ]}
            >
                <View style={styles.desktopCardInner}>
                    <View style={styles.desktopCardTop}>
                        <View style={styles.desktopCardMain}>
                            <View style={styles.desktopTagsRow}>
                                <View style={[styles.desktopTag, { backgroundColor: neutralTagBg }]}>
                                    <Text style={[styles.desktopTagText, { color: c.onSurfaceVariant }]}>{typeLabel}</Text>
                                </View>
                                <View style={[styles.desktopTag, { backgroundColor: cfg.bg }]}>
                                    <Text style={[styles.desktopTagText, { color: cfg.fg, fontWeight: isUnsubmitted ? '700' : '600' }]}>{status.label}</Text>
                                </View>
                                {isUnsubmitted && (
                                    <View
                                        style={[
                                            styles.desktopTag,
                                            {
                                                backgroundColor: pastDue
                                                    ? (isDark ? 'rgba(239,68,68,0.16)' : '#FEE2E2')
                                                    : (isDark ? 'rgba(245,158,11,0.16)' : '#FEF3C7'),
                                                borderColor: pastDue
                                                    ? (isDark ? 'rgba(239,68,68,0.35)' : '#FCA5A5')
                                                    : (isDark ? 'rgba(245,158,11,0.35)' : '#FCD34D'),
                                                borderWidth: 1,
                                            },
                                        ]}
                                    >
                                        <WarningCircle size={10} color={pastDue ? c.error : '#D97706'} weight="bold" />
                                        <Text
                                            style={[
                                                styles.desktopTagText,
                                                { color: pastDue ? c.error : '#D97706', fontWeight: '700' },
                                            ]}
                                        >
                                            {pastDue ? 'OVERDUE' : urgent ? 'DUE SOON' : 'TO-DO'}
                                        </Text>
                                    </View>
                                )}
                                {urgent && !isUnsubmitted && (
                                    <View style={[styles.desktopTag, { backgroundColor: isDark ? 'rgba(245,158,11,0.16)' : '#FEF3C7' }]}>
                                        <Clock size={10} color="#B45309" weight="bold" />
                                        <Text style={[styles.desktopTagText, { color: '#B45309' }]}>{formatDueDate(item.due_date)}</Text>
                                    </View>
                                )}
                                {attachments.length > 0 && (
                                    <View style={[styles.desktopTag, { backgroundColor: neutralTagBg }]}>
                                        <Paperclip size={10} color={c.onSurfaceVariant} weight="bold" />
                                        <Text style={[styles.desktopTagText, { color: c.onSurfaceVariant }]}>
                                            {attachments.length} File{attachments.length > 1 ? 's' : ''}
                                        </Text>
                                    </View>
                                )}
                            </View>

                            <Text style={[styles.desktopCardTitle, { color: c.onSurface }]} numberOfLines={2}>
                                {item.title}
                            </Text>

                            {item.description ? (
                                <Text style={[styles.desktopCardDesc, { color: c.onSurfaceVariant }]} numberOfLines={2}>
                                    {item.description}
                                </Text>
                            ) : null}

                            {item.submission?.teacher_comment ? (
                                <Text style={[styles.desktopFeedback, { color: c.success }]} numberOfLines={1}>
                                    “{item.submission.teacher_comment}”
                                </Text>
                            ) : null}

                            <View style={styles.desktopMetaRow}>
                                <View style={styles.desktopMetaItem}>
                                    <Calendar size={14} color={pastDue ? c.error : c.onSurfaceVariant} weight="regular" />
                                    <Text style={[styles.desktopMetaText, { color: pastDue ? c.error : c.onSurfaceVariant }]}>
                                        {formatDueDate(item.due_date)}
                                    </Text>
                                </View>

                                {isTeacher ? (
                                    <View style={styles.desktopMetaItem}>
                                        <ClipboardText size={14} color={c.onSurfaceVariant} weight="regular" />
                                        <Text style={[styles.desktopMetaText, { color: c.onSurfaceVariant }]}>
                                            {submissions} submission{submissions === 1 ? '' : 's'}
                                        </Text>
                                    </View>
                                ) : item.max_score ? (
                                    <View style={styles.desktopMetaItem}>
                                        <CheckCircle size={14} color={c.onSurfaceVariant} weight="regular" />
                                        <Text style={[styles.desktopMetaText, { color: c.onSurfaceVariant }]}>
                                            {item.max_score} pts
                                        </Text>
                                    </View>
                                ) : null}

                                {isTeacher && item.max_score ? (
                                    <View style={styles.desktopMetaItem}>
                                        <Medal size={14} color={c.onSurfaceVariant} weight="regular" />
                                        <Text style={[styles.desktopMetaText, { color: c.onSurfaceVariant }]}>
                                            {item.max_score} points
                                        </Text>
                                    </View>
                                ) : null}

                                {attachments.length > 0 && (
                                    <TouchableOpacity
                                        activeOpacity={0.7}
                                        onPress={(event) => {
                                            event.stopPropagation();
                                            if (attachments.length > 1) {
                                                openFilesPreview(attachments, item.title);
                                            } else {
                                                handleOpenAttachment(attachments[0].file_url, attachments[0].file_name, attachments[0].file_type, buildReferenceDownloadName(item.title, attachments[0].file_name, 0, attachments.length));
                                            }
                                        }}
                                        style={styles.desktopMetaItem}
                                    >
                                        <Paperclip size={14} color={c.onSurfaceVariant} weight="regular" />
                                        <Text style={[styles.desktopMetaText, { color: c.onSurfaceVariant }]}>
                                            Open attachment{attachments.length > 1 ? 's' : ''}
                                        </Text>
                                    </TouchableOpacity>
                                )}
                            </View>
                        </View>

                        <View style={styles.desktopCardActions}>
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={(event) => {
                                    event.stopPropagation();
                                    openAssignment();
                                }}
                                style={[
                                    styles.desktopActionBtn,
                                    {
                                        backgroundColor: isUnsubmitted
                                            ? (pastDue ? c.error : c.primary)
                                            : urgent
                                                ? c.primary
                                                : isDark ? 'rgba(255,255,255,0.04)' : '#ffffff',
                                        borderColor: isUnsubmitted
                                            ? (pastDue ? c.error : c.primary)
                                            : urgent
                                                ? c.primary
                                                : c.outlineVariant,
                                    },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.desktopActionText,
                                        {
                                            color: (isUnsubmitted || urgent) ? c.onPrimary : c.primary,
                                            fontWeight: isUnsubmitted ? '700' : '600',
                                        },
                                    ]}
                                >
                                    {actionLabel}
                                </Text>
                                <CaretRight
                                    size={13}
                                    color={(isUnsubmitted || urgent) ? c.onPrimary : c.primary}
                                    weight="bold"
                                />
                            </TouchableOpacity>

                            {isTeacher && (
                                <>
                                    <TouchableOpacity
                                        accessibilityLabel="Edit assignment"
                                        activeOpacity={0.8}
                                        onPress={(event) => {
                                            event.stopPropagation();
                                            openEditAssignment(item);
                                        }}
                                        style={[
                                            styles.desktopActionBtn,
                                            {
                                                backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#ffffff',
                                                borderColor: c.outlineVariant,
                                            },
                                        ]}
                                    >
                                        <PencilSimple size={14} color={c.onSurface} weight="bold" />
                                        <Text style={[styles.desktopActionText, { color: c.onSurface }]}>Edit</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        accessibilityLabel="Delete assignment"
                                        activeOpacity={0.7}
                                        onPress={(event) => {
                                            event.stopPropagation();
                                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                            setDeleteTarget(item);
                                        }}
                                        style={[
                                            styles.desktopKebab,
                                            {
                                                backgroundColor: isDark ? 'rgba(239,68,68,0.08)' : '#ffffff',
                                                borderColor: isDark ? 'rgba(239,68,68,0.24)' : '#FECACA',
                                            },
                                        ]}
                                    >
                                        <Trash size={16} color={c.error} weight="regular" />
                                    </TouchableOpacity>
                                </>
                            )}
                        </View>
                    </View>
                </View>
            </AnimatedPressable>
        );
    }, [isDark, c, navigation, className, classId, isTeacher, getStatusInfo, getStatusConfig, isAssignmentPastDue, isAssignmentUrgent, handleOpenAttachment, openFilesPreview, openEditAssignment, buildReferenceDownloadName]);

    const renderMobileCard = useCallback(({ item }: { item: Assignment }) => {
        const hasDraft = mobileTab === 'drafts' || item.status === 'draft' || !!savedDrafts[item.id];
        const isPastDue = isAssignmentPastDue(item);
        const isUrgent = isAssignmentUrgent(item);
        const hasSubmitted = !!item.submission;
        const isGraded = item.submission?.status === 'graded';

        // Badge text & colors matching the pill in screenshot
        let badgeLabel = 'Draft Saved';
        let badgeBg = isDark ? 'rgba(255,255,255,0.08)' : '#F1F5F9';
        let badgeFg = isDark ? '#E2E8F0' : '#334155';

        if (mobileTab === 'drafts' || hasDraft) {
            badgeLabel = 'Draft Saved';
            badgeBg = isDark ? 'rgba(255,255,255,0.08)' : '#F1F5F9';
            badgeFg = isDark ? '#E2E8F0' : '#334155';
        } else if (mobileTab === 'completed' || hasSubmitted) {
            if (isGraded) {
                badgeLabel = 'Graded';
                badgeBg = isDark ? 'rgba(16,185,129,0.18)' : '#D1FAE5';
                badgeFg = '#059669';
            } else {
                badgeLabel = 'Submitted';
                badgeBg = isDark ? 'rgba(59,130,246,0.18)' : '#DBEAFE';
                badgeFg = '#2563EB';
            }
        } else {
            if (isPastDue) {
                badgeLabel = 'Overdue';
                badgeBg = isDark ? 'rgba(239,68,68,0.18)' : '#FEE2E2';
                badgeFg = '#EF4444';
            } else if (isUrgent) {
                badgeLabel = 'Due Soon';
                badgeBg = isDark ? 'rgba(245,158,11,0.18)' : '#FEF3C7';
                badgeFg = '#D97706';
            } else {
                badgeLabel = isTeacher ? 'Open' : 'To-Do';
                badgeBg = isDark ? 'rgba(13,148,136,0.15)' : 'rgba(13,148,136,0.1)';
                badgeFg = c.primary;
            }
        }

        // Subtitle text (e.g. "Last edited 2h ago" or "Due: ...")
        let subtitleText = '';
        if (mobileTab === 'drafts' || hasDraft) {
            const draftTime = savedDrafts[item.id]?.savedAt || (item as any).updated_at || item.created_at;
            subtitleText = `Last edited ${formatRelativeTime(draftTime)}`;
        } else if (mobileTab === 'completed' || hasSubmitted) {
            const subDate = item.submission?.submitted_at || item.due_date;
            if (isGraded) {
                subtitleText = `Score: ${item.submission?.score}/${item.max_score || 100} · Submitted ${formatDueDate(subDate)}`;
            } else {
                subtitleText = `Submitted ${formatDueDate(subDate)}`;
            }
        } else {
            subtitleText = item.due_date ? `Due: ${formatDueDate(item.due_date)}` : 'No due date';
        }

        const subjectLabel = className || item.class?.name || (item as any).subject_name || (item as any).class_name || 'Physics 101';

        const handleCardPress = () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            if (isTeacher) {
                navigation.navigate('TeacherAssignmentDetails', { assignmentId: item.id });
            } else {
                navigation.navigate('StudentAssignmentSubmit', {
                    assignmentId: item.id,
                    title: item.title,
                    className,
                    classId,
                });
            }
        };

        return (
            <AnimatedPressable
                entering={FadeIn.duration(200)}
                accessibilityRole="button"
                accessibilityLabel={`Open ${item.title}`}
                onPress={handleCardPress}
                style={[
                    styles.mobileCard,
                    {
                        backgroundColor: isDark ? c.surface : '#FFFFFF',
                        borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0',
                    },
                ]}
            >
                <View style={styles.mobileCardContent}>
                    {/* Top Row: Pill Badge + Course / Subject name */}
                    <View style={styles.mobileCardTopRow}>
                        <View style={[styles.mobileBadgePill, { backgroundColor: badgeBg }]}>
                            <Text style={[styles.mobileBadgeText, { color: badgeFg }]}>
                                {badgeLabel}
                            </Text>
                        </View>
                        <Text
                            style={[
                                styles.mobileSubjectText,
                                { color: isDark ? c.onSurfaceVariant : '#94A3B8' },
                            ]}
                            numberOfLines={1}
                        >
                            {subjectLabel}
                        </Text>
                    </View>

                    {/* Assignment Title */}
                    <Text
                        style={[styles.mobileCardTitle, { color: c.onSurface }]}
                        numberOfLines={2}
                    >
                        {item.title}
                    </Text>

                    {/* Subtitle / Timestamp */}
                    <Text
                        style={[
                            styles.mobileCardSubtitle,
                            { color: isDark ? c.onSurfaceVariant : '#94A3B8' },
                        ]}
                        numberOfLines={1}
                    >
                        {subtitleText}
                    </Text>
                </View>

                {/* Right Circular Teal Button with 3 vertical white dots */}
                <TouchableOpacity
                    activeOpacity={0.8}
                    accessibilityLabel="Assignment options"
                    onPress={(e) => {
                        e.stopPropagation();
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setMenuItem(item);
                    }}
                    style={[styles.mobileKebabCircle, { backgroundColor: c.primary }]}
                >
                    <DotsThreeVertical size={18} color="#FFFFFF" weight="bold" />
                </TouchableOpacity>
            </AnimatedPressable>
        );
    }, [isDark, c, navigation, className, classId, isTeacher, isAssignmentPastDue, isAssignmentUrgent, savedDrafts, mobileTab]);

    const renderMobileEmptyState = () => {
        if (loadError) {
            return (
                <View style={styles.mobileEmptyWrap}>
                    <Text style={[styles.mobileEmptyTitle, { color: c.onSurface }]}>Failed to load assignments</Text>
                    <Text style={[styles.mobileEmptyMsg, { color: c.onSurfaceVariant }]}>{loadError}</Text>
                    <TouchableOpacity activeOpacity={0.8} onPress={() => loadAssignments()} style={[styles.mobileRetryBtn, { backgroundColor: c.primary }]}>
                        <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: '#fff' }}>Retry</Text>
                    </TouchableOpacity>
                </View>
            );
        }
        if (mobileTab === 'drafts') {
            return (
                <View style={styles.mobileEmptyWrap}>
                    <Image source={NO_ASSIGNMENTS_ILLUSTRATION} style={styles.mobileEmptyImage} resizeMode="contain" />
                    <Text style={[styles.mobileEmptyTitle, { color: c.onSurface }]}>No drafts saved</Text>
                    <Text style={[styles.mobileEmptyMsg, { color: c.onSurfaceVariant }]}>
                        {isTeacher ? 'Assignments you save as draft will appear here.' : 'Any submissions you save as draft will appear here.'}
                    </Text>
                </View>
            );
        }
        if (mobileTab === 'completed') {
            return (
                <View style={styles.mobileEmptyWrap}>
                    <Image source={NO_ASSIGNMENTS_ILLUSTRATION} style={styles.mobileEmptyImage} resizeMode="contain" />
                    <Text style={[styles.mobileEmptyTitle, { color: c.onSurface }]}>No completed assignments</Text>
                    <Text style={[styles.mobileEmptyMsg, { color: c.onSurfaceVariant }]}>
                        {isTeacher ? 'Closed or graded assignments will appear here.' : 'Submitted assignments will appear here once turned in.'}
                    </Text>
                </View>
            );
        }
        return (
            <View style={styles.mobileEmptyWrap}>
                <Image source={NO_ASSIGNMENTS_ILLUSTRATION} style={styles.mobileEmptyImage} resizeMode="contain" />
                <Text style={[styles.mobileEmptyTitle, { color: c.onSurface }]}>All caught up!</Text>
                <Text style={[styles.mobileEmptyMsg, { color: c.onSurfaceVariant }]}>
                    {isTeacher ? 'You have no active assignments right now.' : 'You have no pending assignments to submit right now.'}
                </Text>
            </View>
        );
    };

    const displayName = user?.full_name || (isTeacher ? 'Teacher' : 'Student');
    const roleLabel = isTeacher ? 'Teacher' : 'Student';
    const headerSurface = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.02)';
    const headerBorder = c.outlineVariant;

    const desktopListHeader = (
        <View>
            <View style={styles.desktopPageHeaderRow}>
                <View style={styles.desktopTitleRow}>
                    <Text style={[styles.desktopTitle, { color: c.onSurface }]}>Assignments</Text>
                    <View
                        style={[
                            styles.desktopMetaPill,
                            { backgroundColor: headerSurface, borderColor: headerBorder },
                        ]}
                    >
                        <Text style={[styles.desktopMetaPillText, { color: c.onSurfaceVariant }]}>
                            {filterCounts.all} Total
                        </Text>
                        <View style={[styles.desktopMetaDot, { backgroundColor: c.outlineVariant }]} />
                        <View
                            style={[
                                styles.desktopMetaDot,
                                { backgroundColor: urgentCount > 0 ? '#F59E0B' : c.outlineVariant },
                            ]}
                        />
                        <Text
                            style={[
                                styles.desktopMetaPillText,
                                { color: urgentCount > 0 ? '#B45309' : c.onSurfaceVariant },
                            ]}
                        >
                            {urgentCount} Due Soon
                        </Text>
                    </View>
                </View>

                {isTeacher && (
                    <TouchableOpacity
                        accessibilityLabel={createOpen ? 'Close create assignment form' : 'Create assignment'}
                        activeOpacity={0.9}
                        disabled={createOpen && creating}
                        onPress={createOpen ? closeCreate : openCreate}
                        style={[
                            styles.desktopCreateBtn,
                            {
                                backgroundColor: createOpen
                                    ? (isDark ? 'rgba(239,68,68,0.14)' : '#FEF2F2')
                                    : c.primary,
                                borderWidth: createOpen ? 1 : 0,
                                borderColor: createOpen ? c.error + '44' : 'transparent',
                                opacity: createOpen && creating ? 0.6 : 1,
                            },
                        ]}
                    >
                        {!createOpen && <ClipboardText size={16} color={c.onPrimary} weight="bold" />}
                        <Text style={[styles.desktopCreateText, { color: createOpen ? c.error : c.onPrimary }]}>
                            {createOpen ? 'Close' : 'Create Assignment'}
                        </Text>
                    </TouchableOpacity>
                )}
            </View>

            <View style={styles.desktopToolbar}>
                <DesktopAnimatedFilterPills
                    filters={assignmentFilters}
                    activeFilter={activeFilter}
                    onSelectFilter={setActiveFilter}
                    filterCounts={filterCounts}
                    c={c}
                    isDark={isDark}
                />

                <View style={styles.desktopToolbarRight}>
                    <View
                        style={[
                            styles.desktopSearchBox,
                            {
                                backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF',
                                borderColor: c.outlineVariant,
                            },
                        ]}
                    >
                        <MagnifyingGlass size={16} color={c.onSurfaceVariant} weight="regular" />
                        <TextInput
                            ref={searchInputRef}
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                            placeholder="Search assignments..."
                            placeholderTextColor={c.onSurfaceVariant}
                            style={[styles.desktopSearchInput, WEB_INPUT_RESET, { color: c.onSurface }]}
                        />
                        {searchQuery.length > 0 && (
                            <TouchableOpacity activeOpacity={0.7} onPress={() => setSearchQuery('')}>
                                <X size={14} color={c.onSurfaceVariant} weight="bold" />
                            </TouchableOpacity>
                        )}
                    </View>

                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={cycleSort}
                        style={[
                            styles.desktopSortBtn,
                            {
                                backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF',
                                borderColor: c.outlineVariant,
                            },
                        ]}
                    >
                        <ArrowsDownUp size={15} color={c.onSurfaceVariant} weight="bold" />
                        <Text style={[styles.desktopSortText, { color: c.onSurface }]}>
                            Sort: {SORT_LABELS[sortMode]}
                        </Text>
                        <CaretDown size={11} color={c.onSurfaceVariant} weight="bold" />
                    </TouchableOpacity>
                </View>
            </View>
        </View>
    );

    const renderIllustratedEmpty = (title: string, message: string, action?: React.ReactNode) => (
        <View
            style={[
                styles.emptyCard,
                isDesktop
                    ? styles.emptyCardBare
                    : { backgroundColor: isDark ? c.surface : '#ffffff', borderColor: c.outlineVariant },
            ]}
        >
            <Image source={NO_ASSIGNMENTS_ILLUSTRATION} style={styles.emptyIllustration} resizeMode="contain" />
            <Text style={[styles.emptyCardTitle, { color: c.onSurface }]}>{title}</Text>
            <Text style={[styles.emptyCardMessage, { color: c.onSurfaceVariant }]}>{message}</Text>
            {action ? <View style={{ marginTop: spacing.xl }}>{action}</View> : null}
        </View>
    );

    const renderEmptyState = () => {
        if (loadError) {
            return (
                <EmptyView
                    title="Failed to load assignments"
                    message={loadError}
                    action={
                        <TouchableOpacity activeOpacity={0.8} onPress={() => loadAssignments()} style={{ paddingVertical: 10, paddingHorizontal: 22, borderRadius: 999, backgroundColor: c.primary }}>
                            <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: '#fff' }}>Retry</Text>
                        </TouchableOpacity>
                    }
                />
            );
        }
        if (assignments.length > 0) {
            return renderIllustratedEmpty(
                'No assignments found',
                'No assignments match your search or selected filter. Try resetting them.',
                <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={clearDesktopFilters}
                    style={styles.emptyFilterBtn}
                >
                    <Text style={[styles.emptyFilterBtnText, { color: c.primary }]}>Clear filters</Text>
                </TouchableOpacity>
            );
        }
        return renderIllustratedEmpty(
            'No assignments found',
            isTeacher ? 'Assignments you create will appear here' : 'You have no assignments in this class',
            isTeacher ? (
                <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={openCreate}
                    style={[
                        styles.emptyCreateBtn,
                        {
                            backgroundColor: isDark ? 'rgba(13,148,136,0.15)' : 'rgba(30,140,129,0.08)',
                            borderColor: c.primary + '44',
                        },
                    ]}
                >
                    <Plus size={16} color={c.primary} weight="bold" />
                    <Text style={[styles.emptyCreateBtnText, { color: c.primary }]}>Create Assignment</Text>
                </TouchableOpacity>
            ) : undefined
        );
    };

    if (loading) return <AssignmentsSkeleton c={c} isDark={isDark} />;

    return (
        <View style={styles.container}>
            {isDesktop && (
                <View
                    style={[
                        styles.desktopHeader,
                        {
                            backgroundColor: isDark ? c.surface : '#FFFFFF',
                            borderBottomColor: headerBorder,
                        },
                    ]}
                >
                    <View style={styles.desktopHeaderInner}>
                        <View style={styles.desktopHeaderTop}>
                            <View style={styles.desktopBreadcrumbRow}>
                                <Text style={[styles.desktopBreadcrumbText, { color: c.onSurfaceVariant }]}>
                                    {className || 'Class'}
                                </Text>
                                <CaretRight size={10} color={c.onSurfaceVariant} weight="bold" />
                                {createOpen || detailsAssignmentId ? (
                                    <TouchableOpacity
                                        activeOpacity={0.7}
                                        disabled={creating}
                                        onPress={() => {
                                            if (createOpen) closeCreate();
                                            else setDetailsAssignmentId(null);
                                        }}
                                    >
                                        <Text style={[styles.desktopBreadcrumbText, { color: c.onSurfaceVariant }]}>
                                            Assignments
                                        </Text>
                                    </TouchableOpacity>
                                ) : (
                                    <Text style={[styles.desktopBreadcrumbText, { color: c.primary }]}>
                                        Assignments
                                    </Text>
                                )}
                                {createOpen && (
                                    <>
                                        <CaretRight size={10} color={c.onSurfaceVariant} weight="bold" />
                                        <Text
                                            style={[
                                                styles.desktopBreadcrumbText,
                                                styles.desktopBreadcrumbActive,
                                                { color: c.primary },
                                            ]}
                                        >
                                            {editingAssignment ? 'Edit Assignment' : 'Create Assignment'}
                                        </Text>
                                    </>
                                )}
                                {detailsAssignmentId && (
                                    <>
                                        <CaretRight size={10} color={c.onSurfaceVariant} weight="bold" />
                                        <Text
                                            style={[
                                                styles.desktopBreadcrumbText,
                                                styles.desktopBreadcrumbActive,
                                                { color: c.primary },
                                            ]}
                                        >
                                            Grading Hub
                                        </Text>
                                    </>
                                )}
                            </View>

                            <View style={styles.desktopHeaderActions}>
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={() => navigation.navigate('Notifications')}
                                    style={[
                                        styles.desktopIconBtn,
                                        { backgroundColor: headerSurface, borderColor: headerBorder },
                                    ]}
                                >
                                    <Bell size={18} color={c.onSurface} weight="duotone" />
                                    {unreadCount > 0 && (
                                        <View
                                            style={[
                                                styles.desktopBellDot,
                                                { borderColor: isDark ? c.surface : '#ffffff' },
                                            ]}
                                        />
                                    )}
                                </TouchableOpacity>

                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    accessibilityRole="button"
                                    accessibilityLabel="Open profile"
                                    onPress={() => navigation.navigate('Profile')}
                                    style={[
                                        styles.desktopProfileChip,
                                        { backgroundColor: headerSurface, borderColor: headerBorder },
                                    ]}
                                >
                                    <SelauraAvatar index={user?.avatar ?? 4} size={32} />
                                    <View style={{ minWidth: 0 }}>
                                        <Text
                                            style={[styles.desktopProfileName, { color: c.onSurface }]}
                                            numberOfLines={1}
                                        >
                                            {displayName}
                                        </Text>
                                        <Text style={[styles.desktopProfileRole, { color: c.onSurfaceVariant }]}>
                                            {roleLabel}
                                        </Text>
                                    </View>
                                    <CaretDown size={12} color={c.secondary} weight="bold" />
                                </TouchableOpacity>
                            </View>
                        </View>

                    </View>
                </View>
            )}

            <View style={styles.bodyRow}>
                {isDesktop && detailsAssignmentId ? (
                    <View style={styles.detailsPageShell}>
                        <TeacherAssignmentDetailsScreen
                            embedded
                            route={{ params: { assignmentId: detailsAssignmentId } }}
                            navigation={{ ...navigation, goBack: () => setDetailsAssignmentId(null) }}
                        />
                    </View>
                ) : (
                    <>
                {(!isDesktop || !createOpen) && (
                    <View style={styles.listColumn}>
                        {isDesktop && (
                            <View style={styles.desktopListHeaderWrap}>
                                {desktopListHeader}
                            </View>
                        )}
                        {!isDesktop && (
                            <View style={styles.mobileHeaderWrap}>
                                <Text style={[styles.mobilePendingSubtitle, { color: isDark ? c.onSurfaceVariant : '#64748B' }]}>
                                    {pendingCount} total assignment{pendingCount === 1 ? '' : 's'} pending
                                </Text>

                                <View style={[styles.mobileTabsRow, { borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                                    {(['ongoing', 'completed', 'drafts'] as const).map((tabKey) => {
                                        const label = tabKey === 'ongoing' ? 'Ongoing' : tabKey === 'completed' ? 'Completed' : 'Drafts';
                                        const isActive = mobileTab === tabKey;
                                        return (
                                            <TouchableOpacity
                                                key={tabKey}
                                                activeOpacity={0.8}
                                                onPress={() => {
                                                    Haptics.selectionAsync();
                                                    setMobileTab(tabKey);
                                                }}
                                                style={styles.mobileTabButton}
                                            >
                                                <Text
                                                    style={[
                                                        styles.mobileTabText,
                                                        {
                                                            color: isActive ? c.primary : (isDark ? c.onSurfaceVariant : '#64748B'),
                                                            fontFamily: isActive ? 'Outfit-Bold' : 'Outfit-SemiBold',
                                                            fontWeight: isActive ? '700' : '600',
                                                        }
                                                    ]}
                                                >
                                                    {label}
                                                </Text>
                                                {isActive && (
                                                    <View style={[styles.mobileTabIndicator, { backgroundColor: c.primary }]} />
                                                )}
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                            </View>
                        )}
                        <View
                            style={[
                                styles.listContainer,
                                isDesktop
                                    ? {
                                        backgroundColor: 'transparent',
                                        borderWidth: 0,
                                        minHeight: 460,
                                    }
                                    : styles.listContainerMobile,
                                isDesktop && styles.desktopListContainer,
                            ]}
                        >
                            <FlatList
                                key={isDesktop ? 'assignments-desktop' : 'assignments-mobile'}
                                data={isDesktop ? visibleAssignments : mobileAssignments}
                                keyExtractor={item => item.id}
                                renderItem={isDesktop ? renderDesktopCard : renderMobileCard}
                                refreshing={refreshing}
                                onRefresh={() => { setRefreshing(true); loadAssignments(); loadLocalDrafts(); }}
                                contentContainerStyle={
                                    isDesktop
                                        ? [
                                            styles.desktopListContent,
                                            visibleAssignments.length === 0 && {
                                                flexGrow: 1,
                                                justifyContent: 'center',
                                                alignItems: 'center',
                                            },
                                        ]
                                        : [
                                            styles.listContent,
                                            { paddingBottom: listBottom + 40 },
                                            mobileAssignments.length === 0 && { flexGrow: 1, justifyContent: 'center' },
                                        ]
                                }
                                ListEmptyComponent={isDesktop ? renderEmptyState() : renderMobileEmptyState()}
                            />
                        </View>
                    </View>
                )}

                {isDesktop && createOpen && (
                    <View style={styles.createPageShell}>
                        <ScrollView
                            style={styles.createPageScroll}
                            contentContainerStyle={styles.createPageContent}
                            showsVerticalScrollIndicator={false}
                            keyboardShouldPersistTaps="handled"
                        >
                            <View style={styles.createPageHeader}>
                                <TouchableOpacity
                                    accessibilityLabel="Back to assignments"
                                    activeOpacity={0.8}
                                    disabled={creating}
                                    onPress={closeCreate}
                                    style={[
                                        styles.createPageBackBtn,
                                        {
                                            backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9',
                                            borderColor: c.outlineVariant,
                                            opacity: creating ? 0.5 : 1,
                                        },
                                    ]}
                                >
                                    <ArrowLeft size={18} color={c.onSurface} weight="bold" />
                                </TouchableOpacity>

                                <View style={styles.createPageHeaderCopy}>
                                    <View style={[styles.createPageIcon, { backgroundColor: isDark ? 'rgba(13,148,136,0.18)' : 'rgba(30,140,129,0.1)' }]}>
                                        {editingAssignment
                                            ? <PencilSimple size={24} color={c.primary} weight="duotone" />
                                            : <ClipboardText size={24} color={c.primary} weight="duotone" />}
                                    </View>
                                    <View style={{ flex: 1, minWidth: 0 }}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                                            <Text style={[styles.createPageTitle, { color: c.onSurface }]}>
                                                {editingAssignment ? 'Edit Assignment' : 'Create Assignment'}
                                            </Text>
                                            {className ? (
                                                <View style={[styles.classPillBadge, { backgroundColor: isDark ? 'rgba(30,140,129,0.18)' : '#E6F4F1', borderColor: isDark ? 'rgba(30,140,129,0.3)' : '#B2DFDB' }]}>
                                                    <GraduationCap size={15} color="#00796B" weight="bold" />
                                                    <Text style={[styles.classPillText, { color: '#00796B' }]}>{className}</Text>
                                                </View>
                                            ) : null}
                                        </View>
                                        <Text style={[styles.createPageSubtitle, { color: c.onSurfaceVariant }]}>
                                            {editingAssignment
                                                ? 'Update the assignment details and save your changes'
                                                : 'Fill in the details below to publish a new assignment'}
                                        </Text>
                                    </View>
                                </View>
                            </View>

                            <View style={styles.createPageBody}>
                                <View
                                    style={[
                                        styles.createPageCard,
                                        {
                                            backgroundColor: isDark ? c.surface : '#FFFFFF',
                                            borderColor: c.outlineVariant,
                                        },
                                    ]}
                                >
                                    <View style={styles.createSection}>
                                        <View style={styles.createSectionHeader}>
                                            <Text style={[styles.createSectionTitle, { color: c.onSurface }]}>Assignment details</Text>
                                        <Text style={[styles.createWordCount, { color: titleWordCount > 10 ? c.error : c.onSurfaceVariant }]}>
                                            {titleWordCount}/10 words
                                        </Text>
                                    </View>

                                    <Text style={[styles.createLabel, { color: c.onSurface }]}>
                                        Title <Text style={{ color: c.error }}>*</Text>
                                    </Text>
                                    <TextInput
                                        ref={createTitleRef}
                                        value={newTitle}
                                        onChangeText={(value) => {
                                            const words = value.trim().split(/\s+/).filter(Boolean);
                                            setNewTitle(words.length > 10 ? words.slice(0, 10).join(' ') : value);
                                        }}
                                        placeholder="Enter assignment title"
                                        placeholderTextColor={c.onSurfaceVariant}
                                        onFocus={() => setFocusedField('title')}
                                        onBlur={() => setFocusedField(null)}
                                        style={[
                                            styles.createInput,
                                            WEB_INPUT_RESET,
                                            {
                                                backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#F8FAFC',
                                                borderColor: focusedField === 'title' ? c.primary : c.outlineVariant,
                                                color: c.onSurface,
                                            },
                                        ]}
                                    />

                                    <Text style={[styles.createLabel, styles.createLabelSpaced, { color: c.onSurface }]}>Description</Text>
                                    <TextInput
                                        value={newDesc}
                                        onChangeText={setNewDesc}
                                        placeholder="Describe requirements, expectations and guidelines..."
                                        placeholderTextColor={c.onSurfaceVariant}
                                        multiline
                                        maxLength={10000}
                                        textAlignVertical="top"
                                        onFocus={() => setFocusedField('description')}
                                        onBlur={() => setFocusedField(null)}
                                        style={[
                                            styles.createInput,
                                            styles.createTextarea,
                                            WEB_INPUT_RESET,
                                            {
                                                backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#F8FAFC',
                                                borderColor: focusedField === 'description' ? c.primary : c.outlineVariant,
                                                color: c.onSurface,
                                            },
                                        ]}
                                    />
                                </View>

                                <View style={[styles.createSectionDivider, { backgroundColor: c.outlineVariant }]} />

                                <View style={styles.createSection}>
                                    <View style={styles.createSectionHeader}>
                                        <Text style={[styles.createSectionTitle, { color: c.onSurface }]}>Attachments</Text>
                                        <Text style={[styles.createSectionHint, { color: c.onSurfaceVariant }]}>Optional</Text>
                                    </View>

                                    {editingAssignment && existingAttachments.length > 0 && (
                                        <View style={styles.createExistingFiles}>
                                            <Text style={[styles.createExistingLabel, { color: c.onSurfaceVariant }]}>
                                                Uploaded files
                                            </Text>
                                            {existingAttachments.map(file => (
                                                <View
                                                    key={file.id}
                                                    style={[
                                                        styles.createFileRow,
                                                        {
                                                            backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#F8FAFC',
                                                            borderColor: c.outlineVariant,
                                                        },
                                                    ]}
                                                >
                                                    <View style={[styles.createFileIcon, { backgroundColor: c.primary + '14' }]}>
                                                        <FileText size={16} color={c.primary} weight="duotone" />
                                                    </View>
                                                    <View style={{ flex: 1, minWidth: 0 }}>
                                                        <Text style={[styles.createFileName, { color: c.onSurface }]} numberOfLines={1}>
                                                            {file.file_name}
                                                        </Text>
                                                        {!!file.file_size && (
                                                            <Text style={[styles.createFileSize, { color: c.onSurfaceVariant }]}>
                                                                {formatFileSize(file.file_size)}
                                                            </Text>
                                                        )}
                                                    </View>
                                                    <TouchableOpacity
                                                        activeOpacity={0.7}
                                                        accessibilityLabel={`Remove ${file.file_name}`}
                                                        onPress={() => removeExistingAttachment(file.id)}
                                                        style={styles.createFileRemove}
                                                    >
                                                        <X size={14} color={c.onSurfaceVariant} weight="bold" />
                                                    </TouchableOpacity>
                                                </View>
                                            ))}
                                        </View>
                                    )}

                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        disabled={creating}
                                        onPress={pickAssignmentFiles}
                                        style={[
                                            styles.createUploadBtn,
                                            {
                                                borderColor: c.primary + '55',
                                                backgroundColor: isDark ? 'rgba(13,148,136,0.12)' : 'rgba(30,140,129,0.045)',
                                            },
                                        ]}
                                    >
                                        <View style={[styles.createUploadIcon, { backgroundColor: c.primary + '18' }]}>
                                            <Upload size={22} color={c.primary} weight="bold" />
                                        </View>
                                        <View style={{ flex: 1, minWidth: 0 }}>
                                            <Text style={[styles.createUploadTitle, { color: c.primary }]}>
                                                {newFiles.length > 0 ? 'Add more files' : 'Attach files'}
                                            </Text>
                                            <Text style={[styles.createUploadHint, { color: c.onSurfaceVariant }]}>
                                                Any file type, up to 50 MB each
                                            </Text>
                                        </View>
                                    </TouchableOpacity>

                                    {newFiles.length > 0 && (
                                        <View style={styles.createFileList}>
                                            {newFiles.map((file, index) => (
                                                <View
                                                    key={`${file.uri}-${index}`}
                                                    style={[
                                                        styles.createFileRow,
                                                        {
                                                            backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#F8FAFC',
                                                            borderColor: c.outlineVariant,
                                                        },
                                                    ]}
                                                >
                                                    <View style={[styles.createFileIcon, { backgroundColor: c.primary + '14' }]}>
                                                        <FileText size={16} color={c.primary} weight="duotone" />
                                                    </View>
                                                    <View style={{ flex: 1, minWidth: 0 }}>
                                                        <Text
                                                            style={[styles.createFileName, { color: c.onSurface }]}
                                                            numberOfLines={1}
                                                        >
                                                            {file.name}
                                                        </Text>
                                                        {!!file.size && (
                                                            <Text style={[styles.createFileSize, { color: c.onSurfaceVariant }]}>
                                                                {formatFileSize(file.size)}
                                                            </Text>
                                                        )}
                                                    </View>
                                                    <TouchableOpacity
                                                        activeOpacity={0.7}
                                                        accessibilityLabel={`Remove ${file.name}`}
                                                        onPress={() => removeSelectedFile(index)}
                                                        style={styles.createFileRemove}
                                                    >
                                                        <X size={14} color={c.onSurfaceVariant} weight="bold" />
                                                    </TouchableOpacity>
                                                </View>
                                            ))}
                                        </View>
                                    )}
                                    </View>
                                </View>

                                <View
                                    style={[
                                        styles.createPageCard,
                                        styles.createPageCardSide,
                                        {
                                            backgroundColor: isDark ? c.surface : '#FFFFFF',
                                            borderColor: c.outlineVariant,
                                        },
                                    ]}
                                >
                                    <View style={styles.createSection}>
                                        <View style={styles.createSectionHeader}>
                                            <Text style={[styles.createSectionTitle, { color: c.onSurface }]}>Schedule & grading</Text>
                                        <Text style={[styles.createSectionHint, { color: c.onSurfaceVariant }]}>Optional due date</Text>
                                    </View>

                                    <View style={styles.createRow}>
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.createLabel, { color: c.onSurface }]}>Due Date</Text>
                                            <TouchableOpacity
                                                activeOpacity={0.8}
                                                onPress={toggleDueDateCalendar}
                                                style={[
                                                    styles.createInput,
                                                    styles.createDateField,
                                                    {
                                                        backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#FFFFFF',
                                                        borderColor: newDateOpen ? c.primary : c.outlineVariant,
                                                    },
                                                ]}
                                            >
                                                <Calendar size={20} color={c.primary} weight="duotone" />
                                                <Text
                                                    style={[
                                                        styles.createDateText,
                                                        { color: newDueDate && isValidDateKey(newDueDate) ? c.onSurface : c.onSurfaceVariant },
                                                    ]}
                                                    numberOfLines={1}
                                                >
                                                    {newDueDate && isValidDateKey(newDueDate)
                                                        ? new Date(`${newDueDate}T12:00:00`).toLocaleDateString(undefined, {
                                                            day: 'numeric',
                                                            month: 'short',
                                                            year: 'numeric',
                                                        })
                                                        : 'Select date'}
                                                </Text>
                                                <CaretDown size={14} color={c.onSurfaceVariant} weight="bold" />
                                            </TouchableOpacity>
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.createLabel, { color: c.onSurface }]}>Points</Text>
                                            <TextInput
                                                value={newPoints}
                                                onChangeText={(value) => setNewPoints(value.replace(/[^0-9]/g, ''))}
                                                placeholder="100"
                                                keyboardType="numeric"
                                                placeholderTextColor={c.onSurfaceVariant}
                                                onFocus={() => setFocusedField('points')}
                                                onBlur={() => setFocusedField(null)}
                                                style={[
                                                    styles.createInput,
                                                    WEB_INPUT_RESET,
                                                    {
                                                        backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#FFFFFF',
                                                        borderColor: focusedField === 'points' ? c.primary : c.outlineVariant,
                                                        color: c.onSurface,
                                                    },
                                                ]}
                                            />
                                        </View>
                                    </View>
                                </View>

                                <View style={[styles.createSectionDivider, { backgroundColor: c.outlineVariant }]} />

                                <View style={styles.createSection}>
                                    <View style={styles.createSectionHeader}>
                                        <Text style={[styles.createSectionTitle, { color: c.onSurface }]}>Assignment type</Text>
                                    </View>
                                    <View style={styles.createTypeRow}>
                                        {ASSIGNMENT_TYPE_OPTIONS.map(option => {
                                            const selected = newType === option.value;
                                            return (
                                                <TouchableOpacity
                                                    key={option.value}
                                                    activeOpacity={0.8}
                                                    onPress={() => {
                                                        Haptics.selectionAsync();
                                                        setNewType(option.value);
                                                    }}
                                                    style={[
                                                        styles.createTypeChip,
                                                        {
                                                            backgroundColor: selected ? c.primary : isDark ? 'rgba(255,255,255,0.05)' : '#FFFFFF',
                                                            borderColor: selected ? c.primary : c.outlineVariant,
                                                        },
                                                    ]}
                                                >
                                                    <Text style={[styles.createTypeChipText, { color: selected ? c.onPrimary : c.onSurfaceVariant }]}>
                                                        {option.label}
                                                    </Text>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>
                                </View>
                            </View>
                        </View>
                        </ScrollView>

                            {newDateOpen && (
                                <View style={styles.createCalendarOverlay}>
                                    <TouchableOpacity
                                        style={StyleSheet.absoluteFill}
                                        activeOpacity={1}
                                        onPress={() => setNewDateOpen(false)}
                                    />
                                    <View
                                        style={[
                                            styles.createCalendarPanel,
                                            { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant },
                                        ]}
                                    >
                                        <View style={styles.createCalendarPanelHeader}>
                                            <View style={{ flex: 1, minWidth: 0 }}>
                                                <Text style={[styles.createCalendarPanelTitle, { color: c.onSurface }]}>
                                                    Choose due date
                                                </Text>
                                                <Text style={[styles.createCalendarPanelSubtitle, { color: c.onSurfaceVariant }]}>
                                                    Pick a date for this assignment
                                                </Text>
                                            </View>
                                            <TouchableOpacity
                                                accessibilityLabel="Close calendar"
                                                activeOpacity={0.7}
                                                onPress={() => setNewDateOpen(false)}
                                                style={styles.createCalendarClose}
                                            >
                                                <X size={16} color={c.onSurfaceVariant} weight="bold" />
                                            </TouchableOpacity>
                                        </View>
        
                                        <View style={styles.createCalendarHeader}>
                                            <TouchableOpacity
                                                activeOpacity={0.7}
                                                onPress={() => setNewCalMonth(new Date(newCalMonth.getFullYear(), newCalMonth.getMonth() - 1, 1))}
                                                style={styles.createCalendarNav}
                                            >
                                                <CaretLeft size={17} color={c.onSurface} weight="bold" />
                                            </TouchableOpacity>
                                            <Text style={[styles.createCalendarMonth, { color: c.onSurface }]}>
                                                {newCalMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
                                            </Text>
                                            <TouchableOpacity
                                                activeOpacity={0.7}
                                                onPress={() => setNewCalMonth(new Date(newCalMonth.getFullYear(), newCalMonth.getMonth() + 1, 1))}
                                                style={styles.createCalendarNav}
                                            >
                                                <CaretRight size={17} color={c.onSurface} weight="bold" />
                                            </TouchableOpacity>
                                        </View>
                                        <View style={styles.createCalendarWeekRow}>
                                            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, index) => (
                                                <Text
                                                    key={`${day}-${index}`}
                                                    style={[styles.createCalendarWeekday, { color: c.onSurfaceVariant }]}
                                                >
                                                    {day}
                                                </Text>
                                            ))}
                                        </View>
                                        <AssignmentCalendar
                                            calMonth={newCalMonth}
                                            selectedDate={newDueDate}
                                            minDateKey={toDateKey(new Date())}
                                            onPick={(dateKey) => {
                                                Haptics.selectionAsync();
                                                setNewDueDate(dateKey);
                                                setNewDateOpen(false);
                                            }}
                                            c={c}
                                        />
                                        <View style={styles.createCalendarFooter}>
                                            <TouchableOpacity
                                                activeOpacity={0.8}
                                                onPress={() => {
                                                    setNewDueDate('');
                                                    setNewDateOpen(false);
                                                }}
                                            >
                                                <Text style={[styles.createCalendarAction, { color: c.onSurfaceVariant }]}>Clear date</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity activeOpacity={0.8} onPress={() => setNewDateOpen(false)}>
                                                <Text style={[styles.createCalendarAction, { color: c.primary }]}>Done</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                </View>
                            )}
        
                            <View
                                style={[
                                    styles.createFooter,
                                    {
                                        borderTopColor: c.outlineVariant,
                                        backgroundColor: isDark ? 'rgba(255,255,255,0.025)' : '#F8FAFC',
                                    },
                                ]}
                            >
                                <View style={styles.createFooterInner}>
                                    <Text style={[styles.createFooterHint, { color: c.onSurfaceVariant }]}>
                                        {editingAssignment
                                            ? 'Changes will be visible to students immediately.'
                                            : 'You can edit this assignment after publishing.'}
                                    </Text>
                                    <View style={styles.createFooterActions}>
                                        <TouchableOpacity
                                            activeOpacity={0.8}
                                            onPress={closeCreate}
                                            disabled={creating}
                                            style={[
                                                styles.createCancelBtn,
                                                {
                                                    borderColor: c.outlineVariant,
                                                    backgroundColor: isDark ? 'transparent' : '#FFFFFF',
                                                },
                                            ]}
                                        >
                                            <Text style={[styles.createCancelText, { color: c.onSurfaceVariant }]}>Cancel</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            activeOpacity={0.85}
                                            disabled={creating}
                                            onPress={handleCreateAssignment}
                                            style={[styles.createSubmitBtn, { backgroundColor: c.primary, opacity: creating ? 0.7 : 1 }]}
                                        >
                                            {!creating && <CheckCircle size={18} color={c.onPrimary} weight="bold" />}
                                            <Text style={[styles.createSubmitText, { color: c.onPrimary }]}>
                                                {creating
                                                    ? (uploadingFiles ? 'Uploading files...' : (editingAssignment ? 'Saving...' : 'Publishing...'))
                                                    : (editingAssignment ? 'Save Changes' : 'Publish Assignment')}
                                            </Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            </View>
                    </View>
                )}
                    </>
                )}
            </View>

            {isTeacher && !isDesktop && (
                <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={openCreate}
                    style={[fabStyle, neuSilkyRaised(isDark, 24, '#ffffff'), { backgroundColor: c.primary, bottom: fabBottom }]}
                >
                    <Plus size={24} color="#ffffff" weight="bold" />
                </TouchableOpacity>
            )}

            {/* Card action menu */}
            <Modal visible={!!menuItem} transparent animationType="fade" onRequestClose={() => setMenuItem(null)}>
                <View style={[StyleSheet.absoluteFill, styles.menuBackdrop]}>
                    <TouchableOpacity activeOpacity={1} onPress={() => setMenuItem(null)} style={StyleSheet.absoluteFill} />
                    <View style={[styles.menuCard, neuSilkyRaised(isDark, 20), { backgroundColor: isDark ? c.surface : '#ffffff' }]}>
                        <View style={[styles.menuHeader, { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.outlineVariant }]}>
                            <Text style={[styles.menuHeaderText, { color: c.onSurfaceVariant }]} numberOfLines={1}>{menuItem?.title}</Text>
                        </View>
                        {(menuItem ? buildMenuItems(menuItem) : []).map((opt, i, arr) => (
                            <TouchableOpacity
                                key={opt.key}
                                activeOpacity={0.7}
                                onPress={() => { const fn = opt.onPress; setMenuItem(null); setTimeout(fn, 0); }}
                                style={[styles.menuRow, i < arr.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.outlineVariant }]}
                            >
                                <opt.Icon size={18} color={opt.color} weight="duotone" />
                                <Text style={[styles.menuRowText, { color: opt.color }]}>{opt.label}</Text>
                            </TouchableOpacity>
                        ))}
                        <TouchableOpacity activeOpacity={0.7} onPress={() => setMenuItem(null)} style={[styles.menuRow, styles.menuCancel, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.outlineVariant }]}>
                            <Text style={[styles.menuRowText, { color: c.secondary }]}>Cancel</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            <Modal visible={!!previewFile} transparent animationType="fade" onRequestClose={() => setPreviewFile(null)}>
                <TouchableOpacity activeOpacity={1} onPress={() => setPreviewFile(null)} style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                    <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
                    <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)' }]} />
                    {previewFile && (
                        <View style={{ width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center', position: 'relative' }}>
                            <Image source={{ uri: previewFile.url }} style={{ width: '90%', height: '80%' }} resizeMode="contain" />
                            <TouchableOpacity accessibilityLabel="Download file" onPress={() => handleDownloadFile(previewFile.url, previewFile.downloadName || previewFile.name)} style={{ position: 'absolute', top: 48, right: 76, width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' }}>
                                <Download size={20} color="#fff" />
                            </TouchableOpacity>
                            <TouchableOpacity accessibilityLabel="Close preview" onPress={() => setPreviewFile(null)} style={{ position: 'absolute', top: 48, right: 24, width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' }}>
                                <X size={20} color="#fff" weight="bold" />
                            </TouchableOpacity>
                        </View>
                    )}
                </TouchableOpacity>
            </Modal>

            {/* Files Preview Sheet */}
            {filesPreview && (
                <Modal visible transparent animationType="slide" onRequestClose={() => setFilesPreview(null)}>
                    <View style={{ flex: 1, justifyContent: 'flex-end' }}>
                        <TouchableOpacity activeOpacity={1} onPress={() => setFilesPreview(null)} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)' }]} />
                        <View style={[styles.filesSheet, { backgroundColor: c.bg }]}>
                            <View style={[styles.filesSheetHandle, { backgroundColor: isDark ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.2)' }]} />
                            <Text style={[styles.filesSheetTitle, { color: c.onSurface }]}>
                                Attachments{' '}
                                <Text style={{ color: c.onSurfaceVariant, fontFamily: 'Outfit-Medium' }}>
                                    ({filesPreview.attachments.length})
                                </Text>
                            </Text>

                            <View style={[styles.previewArea, neuInset(isDark, 16)]}>
                                {(() => {
                                    const active = filesPreview.attachments[filesPreview.activeIndex];
                                    if (isImageFile(active.file_name, active.file_type)) {
                                        return (
                                            <TouchableOpacity activeOpacity={0.9} onPress={() => setPreviewFile({ url: active.file_url, name: active.file_name, type: active.file_type || null, downloadName: buildReferenceDownloadName(filesPreview.assignmentTitle, active.file_name, filesPreview.activeIndex, filesPreview.attachments.length) })} style={{ flex: 1 }}>
                                                <Image source={{ uri: active.file_url }} style={styles.previewImage} resizeMode="contain" />
                                                <Text style={[styles.previewFileName, { color: c.onSurfaceVariant }]} numberOfLines={1}>
                                                    {active.file_name}
                                                </Text>
                                            </TouchableOpacity>
                                        );
                                    }
                                    return (
                                        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                                            <View style={[neuInset(isDark, 16), { width: 64, height: 64, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }]}>
                                                <FileText size={28} color={c.primary} weight="duotone" />
                                            </View>
                                            <Text style={[styles.previewFileName, { color: c.onSurface, marginTop: spacing.md, maxWidth: '90%' }]} numberOfLines={1}>
                                                {active.file_name}
                                            </Text>
                                            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
                                                <TouchableOpacity activeOpacity={0.85} onPress={() => handleOpenAttachment(active.file_url, active.file_name, active.file_type)} style={[styles.filesSheetOpenBtn, { backgroundColor: c.primary }]}>
                                                    <ArrowSquareOut size={16} color={c.onPrimary} weight="bold" />
                                                    <Text style={[styles.filesSheetOpenText, { color: c.onPrimary }]}>Open {active.file_name.split('.').pop()?.toUpperCase()}</Text>
                                                </TouchableOpacity>
                                                <TouchableOpacity activeOpacity={0.85} onPress={() => handleDownloadFile(active.file_url, buildReferenceDownloadName(filesPreview.assignmentTitle, active.file_name, filesPreview.activeIndex, filesPreview.attachments.length))} style={[styles.filesSheetOpenBtn, { borderWidth: 1, borderColor: c.outlineVariant, backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)' }]}>
                                                    <Download size={16} color={c.secondary} weight="bold" />
                                                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: c.secondary }}>Download</Text>
                                                </TouchableOpacity>
                                            </View>
                                        </View>
                                    );
                                })()}
                            </View>

                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbRow}>
                                {filesPreview.attachments.map((att, index) => {
                                    const isActive = index === filesPreview.activeIndex;
                                    return (
                                        <TouchableOpacity
                                            key={att.id ?? index}
                                            onPress={() => setFilesPreview(prev => prev ? { ...prev, activeIndex: index } : prev)}
                                            style={[
                                                styles.thumb,
                                                neuRaised(isDark, 12),
                                                { backgroundColor: c.surface },
                                                isActive && { borderWidth: 2, borderColor: c.primary },
                                            ]}
                                        >
                                            {isImageFile(att.file_name, att.file_type) ? (
                                                <Image source={{ uri: att.file_url }} style={styles.thumbImage} resizeMode="cover" />
                                            ) : (
                                                <View style={styles.thumbIconWrap}>
                                                    <FileText size={20} color={c.primary} weight="duotone" />
                                                </View>
                                            )}
                                            <Text style={[styles.thumbLabel, { color: isActive ? c.primary : c.onSurfaceVariant }]} numberOfLines={1}>
                                                {att.file_name}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </ScrollView>
                        </View>
                    </View>
                </Modal>
            )}


            <ConfirmModal
                visible={!!deleteTarget}
                title="Delete Assignment?"
                description={`"${deleteTarget?.title || 'This assignment'}" and all of its submissions will be permanently deleted.`}
                confirmLabel="Delete"
                cancelLabel="Keep It"
                loading={deleting}
                onConfirm={handleDeleteAssignment}
                onCancel={() => { if (!deleting) setDeleteTarget(null); }}
            />
        </View>
    );
});

const styles = StyleSheet.create({
    container: { flex: 1, overflow: 'hidden' },
    bodyRow: { flex: 1, minHeight: 0 },
    listColumn: { flex: 1, minWidth: 0 },
    detailsPageShell: {
        flex: 1,
        minHeight: 0,
        backgroundColor: 'transparent',
    },
    createPageShell: {
        flex: 1,
        minHeight: 0,
        backgroundColor: 'transparent',
    },
    createPageScroll: {
        flex: 1,
        minHeight: 0,
    },
    createPageContent: {
        width: '100%',
        paddingHorizontal: spacing['2xl'],
        paddingTop: spacing.xl,
        paddingBottom: spacing['4xl'],
    },
    createPageBody: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        flexWrap: 'wrap',
        gap: spacing['2xl'],
        width: '100%',
    },
    createPageCard: {
        flex: 1.4,
        minWidth: 420,
        borderRadius: 20,
        borderWidth: 1,
        padding: 24,
        shadowColor: '#0F766E',
        shadowOpacity: 0.06,
        shadowOffset: { width: 0, height: 4 },
        shadowRadius: 16,
        elevation: 2,
    },
    createPageCardSide: {
        flex: 1,
        minWidth: 340,
    },
    createPageHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.lg,
        marginBottom: spacing['2xl'],
        width: '100%',
    },
    createPageHeaderCopy: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        flex: 1,
        minWidth: 280,
    },
    createPageIcon: {
        width: 44,
        height: 44,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    createPageTitle: {
        fontSize: 26,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.5,
        lineHeight: 32,
    },
    classPillBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 999,
        borderWidth: 1,
    },
    classPillText: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Bold',
    },
    createPageSubtitle: {
        fontSize: 14,
        fontFamily: 'Outfit-Regular',
        lineHeight: 20,
        marginTop: 3,
    },
    createPageBackBtn: {
        width: 40,
        height: 40,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },
    createPageBackText: {
        fontSize: 14.5,
        fontFamily: 'Outfit-Bold',
    },
    listContainer: {
        flex: 1,
        marginHorizontal: spacing.lg,
        marginBottom: spacing.lg,
        borderRadius: 24,
        borderWidth: 1,
        overflow: 'hidden',
    },
    listContainerMobile: {
        marginHorizontal: 0,
        borderRadius: 0,
        borderWidth: 0,
        backgroundColor: 'transparent',
    },
    mobileHeaderWrap: {
        paddingTop: spacing.md,
        backgroundColor: 'transparent',
    },
    mobilePendingSubtitle: {
        fontSize: 14,
        fontFamily: 'Outfit-Medium',
        paddingHorizontal: spacing.xl,
        marginBottom: spacing.md,
    },
    mobileTabsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        gap: spacing['2xl'],
        borderBottomWidth: 1,
    },
    mobileTabButton: {
        paddingVertical: 10,
        position: 'relative',
        alignItems: 'center',
    },
    mobileTabText: {
        fontSize: 15,
    },
    mobileTabIndicator: {
        position: 'absolute',
        bottom: -1,
        left: 0,
        right: 0,
        height: 2.5,
        borderRadius: 2,
    },
    mobileCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: spacing.lg,
        borderRadius: 16,
        borderWidth: 1,
        marginBottom: spacing.md,
        marginHorizontal: spacing.lg,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 1,
    },
    mobileCardContent: {
        flex: 1,
        paddingRight: spacing.md,
    },
    mobileCardTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 6,
    },
    mobileBadgePill: {
        paddingHorizontal: 10,
        paddingVertical: 3,
        borderRadius: 999,
        alignSelf: 'flex-start',
    },
    mobileBadgeText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.2,
    },
    mobileSubjectText: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
        flexShrink: 1,
    },
    mobileCardTitle: {
        fontSize: 16,
        fontFamily: 'Outfit-Bold',
        lineHeight: 22,
        marginTop: 2,
    },
    mobileCardSubtitle: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
        marginTop: 6,
    },
    mobileKebabCircle: {
        width: 38,
        height: 38,
        borderRadius: 19,
        alignItems: 'center',
        justifyContent: 'center',
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 4,
    },
    mobileEmptyWrap: {
        paddingVertical: 48,
        paddingHorizontal: spacing.xl,
        alignItems: 'center',
        justifyContent: 'center',
    },
    mobileEmptyImage: {
        width: 160,
        height: 140,
        marginBottom: spacing.md,
    },
    mobileEmptyTitle: {
        fontSize: 18,
        fontFamily: 'Outfit-Bold',
        textAlign: 'center',
    },
    mobileEmptyMsg: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
        textAlign: 'center',
        lineHeight: 18,
        marginTop: 4,
        maxWidth: 280,
    },
    mobileRetryBtn: {
        marginTop: spacing.lg,
        paddingHorizontal: 22,
        paddingVertical: 10,
        borderRadius: 999,
    },
    desktopListHeaderWrap: {
        marginHorizontal: spacing.lg,
        paddingTop: spacing.lg,
    },
    desktopListContainer: {
        marginHorizontal: spacing.lg,
        marginBottom: spacing.lg,
    },
    listContent: { padding: spacing.lg, paddingBottom: 120, width: '100%' },

    desktopHeader: {
        borderBottomWidth: 1,
    },
    desktopHeaderInner: {
        width: '100%',
        paddingHorizontal: spacing['2xl'],
        paddingVertical: 14,
    },
    desktopHeaderTop: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: spacing.lg,
        minHeight: 40,
    },
    desktopPageHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: spacing.lg,
        marginBottom: 18,
    },
    desktopBreadcrumbRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: spacing.sm,
    },
    desktopBreadcrumbText: {
        fontSize: 13.5,
        fontFamily: 'Outfit-Medium',
        letterSpacing: 0.2,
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
    desktopHeaderActions: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: spacing.sm,
    },
    desktopIconBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },
    desktopBellDot: {
        position: 'absolute',
        top: 9,
        right: 10,
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: '#EF4444',
        borderWidth: 1.5,
    },
    desktopProfileChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        height: 40,
        paddingLeft: 4,
        paddingRight: 14,
        borderRadius: 999,
        borderWidth: 1,
        maxWidth: 240,
    },
    desktopProfileName: {
        fontSize: 13.5,
        fontFamily: 'Outfit-Bold',
    },
    desktopProfileRole: {
        fontSize: 11,
        fontFamily: 'Outfit-Medium',
    },
    desktopCreateBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingHorizontal: spacing.lg,
        paddingVertical: 11,
        borderRadius: 999,
    },
    desktopCreateText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    desktopListContent: {
        width: '100%',
        paddingHorizontal: spacing.lg,
    },
    desktopToolbar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: spacing.md,
        marginBottom: spacing.lg,
    },
    desktopFilterPills: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 2,
        padding: 4,
        borderRadius: 999,
        borderWidth: 1,
    },
    desktopFilterPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 13,
        paddingVertical: 8,
        borderRadius: 999,
    },
    desktopFilterDot: {
        width: 5,
        height: 5,
        borderRadius: 3,
    },
    desktopFilterText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    desktopToolbarRight: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: spacing.sm,
        flexGrow: 1,
        justifyContent: 'flex-end',
    },
    desktopSearchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        height: 40,
        paddingHorizontal: 16,
        borderRadius: 999,
        borderWidth: 1,
        flexGrow: 1,
        maxWidth: 320,
        minWidth: 220,
    },
    desktopSearchInput: {
        flex: 1,
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
        paddingVertical: 0,
        ...(Platform.OS === 'web' ? { outlineStyle: 'none' as any, outlineWidth: 0 } : {}),
    },
    desktopSortBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        height: 40,
        paddingHorizontal: 16,
        borderRadius: 999,
        borderWidth: 1,
    },
    desktopSortText: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Bold',
    },
    desktopCard: {
        borderRadius: 20,
        borderWidth: 1,
        marginBottom: 14,
        overflow: 'hidden',
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 10,
        elevation: 2,
    },
    desktopCardInner: {
        padding: 20,
    },
    desktopCardTop: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: spacing.lg,
    },
    desktopCardMain: {
        flex: 1,
        minWidth: 0,
    },
    desktopTagsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: 10,
    },
    desktopTag: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 8,
    },
    desktopTagText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.2,
    },
    desktopCardTitle: {
        fontSize: 18.5,
        fontFamily: 'Outfit-Bold',
        lineHeight: 24,
        marginBottom: 6,
    },
    desktopCardDesc: {
        fontSize: 14.5,
        fontFamily: 'Outfit-Regular',
        lineHeight: 22,
        marginBottom: 14,
        maxWidth: 840,
    },
    desktopFeedback: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
        fontStyle: 'italic',
        marginBottom: spacing.sm,
    },
    desktopMetaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 20,
    },
    desktopMetaItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    desktopMetaText: {
        fontSize: 13.5,
        fontFamily: 'Outfit-Medium',
    },
    desktopCardActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
    },
    desktopActionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 12,
        borderWidth: 1,
    },
    desktopActionText: {
        fontSize: 13.5,
        fontFamily: 'Outfit-Bold',
    },
    desktopKebab: {
        width: 36,
        height: 36,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },

    card: {
        flexDirection: 'row',
        overflow: 'hidden',
        backgroundColor: 'transparent',
    },
    assignTitle: { fontSize: 16, fontFamily: 'Outfit-Bold', lineHeight: 22, marginBottom: 4 },
    assignDesc: { fontSize: 14, fontFamily: 'Outfit-Regular', lineHeight: 20 },
    bottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.md },
    rowMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md, flex: 1 },
    metaTextWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    metaText: { fontSize: 13, fontFamily: 'Outfit-Medium' },
    feedbackLine: { fontSize: 12, fontFamily: 'Outfit-Medium', fontStyle: 'italic', marginTop: 5 },
    actionBtn: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    actionBtnText: {
        fontFamily: 'Outfit-Bold',
        fontSize: 13,
    },
    kebabBtn: {
        width: 32,
        height: 32,
        alignItems: 'flex-end',
        justifyContent: 'center',
    },
    statusBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 999,
    },
    statusText: { fontSize: 12, fontFamily: 'Outfit-Bold' },

    menuBackdrop: { backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
    menuCard: { width: '100%', maxWidth: 320, borderRadius: 18, overflow: 'hidden' },
    menuHeader: { paddingHorizontal: 18, paddingVertical: 13 },
    menuHeaderText: { fontSize: 12, fontFamily: 'Outfit-Medium' },
    menuRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 18,
        paddingVertical: 15,
    },
    menuRowText: { fontSize: 15, fontFamily: 'Outfit-Medium' },
    menuCancel: { justifyContent: 'center' },

    filesSheet: {
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.sm,
        paddingBottom: 32,
    },
    filesSheetHandle: {
        width: 36,
        height: 4.5,
        borderRadius: 2,
        alignSelf: 'center',
        marginBottom: spacing.sm,
    },
    filesSheetTitle: {
        fontSize: 17,
        fontFamily: 'Outfit-Bold',
        marginBottom: spacing.md,
    },
    previewArea: {
        height: 260,
        borderRadius: 18,
        padding: spacing.sm,
        marginBottom: spacing.md,
        overflow: 'hidden',
    },
    previewImage: {
        width: '100%',
        height: '100%',
    },
    previewFileName: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
        textAlign: 'center',
        marginTop: spacing.xs,
    },
    filesSheetOpenBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 12,
        marginTop: spacing.md,
    },
    filesSheetOpenText: {
        color: '#fff',
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    thumbRow: {
        gap: spacing.sm,
        paddingVertical: 4,
    },
    thumb: {
        width: 92,
        borderRadius: 14,
        padding: 6,
    },
    thumbImage: {
        width: 78,
        height: 62,
        borderRadius: 10,
    },
    thumbIconWrap: {
        width: 78,
        height: 62,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(128,128,128,0.08)',
    },
    thumbLabel: {
        fontSize: 10,
        fontFamily: 'Outfit-Medium',
        marginTop: 5,
        textAlign: 'center',
    },

    emptyCard: {
        width: '100%',
        minHeight: 380,
        borderRadius: 24,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: spacing.xl,
        paddingVertical: spacing['4xl'],
    },
    emptyCardBare: {
        backgroundColor: 'transparent',
        borderWidth: 0,
    },
    emptyIllustration: {
        width: 190,
        height: 170,
        marginBottom: spacing.sm,
    },
    emptyCardTitle: {
        fontSize: 20,
        fontFamily: 'Outfit-Bold',
        textAlign: 'center',
    },
    emptyCardMessage: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
        lineHeight: 19,
        textAlign: 'center',
        maxWidth: 380,
        marginTop: 6,
    },
    emptyCreateBtn: {
        paddingVertical: 10,
        paddingHorizontal: 18,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        borderRadius: 999,
        borderWidth: 1.5,
    },
    emptyCreateBtnText: {
        fontFamily: 'Outfit-Bold',
        fontSize: 14,
    },
    emptyFilterBtn: {
        paddingVertical: 10,
        paddingHorizontal: 18,
        borderRadius: 999,
        borderWidth: 1.5,
        borderColor: 'rgba(30,140,129,0.27)',
    },
    emptyFilterBtnText: {
        fontFamily: 'Outfit-Bold',
        fontSize: 14,
    },

    createSection: {
        width: '100%',
    },
    createSectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.md,
        marginBottom: spacing.md,
    },
    createSectionTitle: {
        fontSize: 18,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.2,
    },
    createSectionHint: {
        fontSize: 13.5,
        fontFamily: 'Outfit-Medium',
    },
    createWordCount: {
        fontSize: 13.5,
        fontFamily: 'Outfit-Bold',
    },
    createSectionDivider: {
        height: StyleSheet.hairlineWidth,
        marginVertical: spacing['2xl'],
    },
    createLabel: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
        marginBottom: 8,
    },
    createLabelSpaced: {
        marginTop: spacing.xl,
    },
    createInput: {
        width: '100%',
        minHeight: 52,
        borderWidth: 1,
        borderRadius: 14,
        paddingHorizontal: 16,
        paddingVertical: 14,
        fontSize: 16,
        fontFamily: 'Outfit-Medium',
        ...(Platform.OS === 'web' ? { outlineStyle: 'none' as any, outlineWidth: 0 } : {}),
    },
    createTextarea: {
        minHeight: 140,
        fontSize: 16,
        lineHeight: 24,
    },
    createDateField: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
    },
    createDateText: {
        flex: 1,
        fontSize: 15.5,
        fontFamily: 'Outfit-Medium',
    },
    createCalendarOverlay: {
        ...StyleSheet.absoluteFill,
        zIndex: 30,
        alignItems: 'center',
        justifyContent: 'center',
        padding: spacing.lg,
        backgroundColor: 'rgba(6,20,19,0.32)',
    },
    createCalendarPanel: {
        width: '100%',
        maxWidth: 360,
        borderWidth: 1,
        borderRadius: 20,
        padding: spacing.lg,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 14 },
        shadowOpacity: 0.22,
        shadowRadius: 28,
        elevation: 12,
    },
    createCalendarPanelHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing.sm,
        marginBottom: spacing.md,
    },
    createCalendarPanelTitle: {
        fontSize: 16,
        fontFamily: 'Outfit-ExtraBold',
    },
    createCalendarPanelSubtitle: {
        fontSize: 11,
        fontFamily: 'Outfit-Medium',
        marginTop: 2,
    },
    createCalendarClose: {
        width: 30,
        height: 30,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    createCalendarHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: spacing.sm,
    },
    createCalendarNav: {
        width: 32,
        height: 32,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    createCalendarMonth: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    createCalendarWeekRow: {
        flexDirection: 'row',
        marginBottom: 4,
    },
    createCalendarWeekday: {
        width: '14.2857%',
        textAlign: 'center',
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
    },
    createCalendarFooter: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: spacing.sm,
        paddingTop: spacing.sm,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: 'rgba(128,128,128,0.18)',
    },
    createCalendarAction: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    createUploadBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.lg,
        padding: 20,
        borderRadius: 16,
        borderWidth: 1,
        borderStyle: 'dashed',
    },
    createUploadIcon: {
        width: 46,
        height: 46,
        borderRadius: 13,
        alignItems: 'center',
        justifyContent: 'center',
    },
    createUploadTitle: {
        fontSize: 16,
        fontFamily: 'Outfit-Bold',
    },
    createUploadHint: {
        fontSize: 14,
        fontFamily: 'Outfit-Regular',
        marginTop: 3,
    },
    createFileList: {
        gap: spacing.sm,
        marginTop: spacing.sm,
    },
    createExistingFiles: {
        gap: spacing.sm,
        marginBottom: spacing.md,
    },
    createExistingLabel: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.6,
        textTransform: 'uppercase',
    },
    createFileRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: 12,
        borderRadius: 14,
        borderWidth: 1,
    },
    createFileIcon: {
        width: 38,
        height: 38,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    createFileName: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
    },
    createFileSize: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
        marginTop: 2,
    },
    createFileRemove: {
        width: 32,
        height: 32,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    createRow: {
        flexDirection: 'row',
        gap: spacing.md,
    },
    createTypeRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.md,
    },
    createTypeChip: {
        paddingHorizontal: 18,
        paddingVertical: 10,
        borderRadius: 999,
        borderWidth: 1,
    },
    createTypeChipText: {
        fontSize: 14.5,
        fontFamily: 'Outfit-Bold',
    },
    createFooter: {
        borderTopWidth: 1,
    },
    createFooterInner: {
        width: '100%',
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: spacing.md,
        paddingHorizontal: spacing['2xl'],
        paddingVertical: spacing.lg,
    },
    createFooterHint: {
        flex: 1,
        fontSize: 14,
        fontFamily: 'Outfit-Medium',
        lineHeight: 20,
    },
    createFooterActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
    },
    createCancelBtn: {
        paddingHorizontal: 22,
        paddingVertical: 12,
        borderRadius: 14,
        borderWidth: 1,
    },
    createCancelText: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
    },
    createSubmitBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 26,
        paddingVertical: 12,
        borderRadius: 14,
    },
    createSubmitText: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
    },
});
