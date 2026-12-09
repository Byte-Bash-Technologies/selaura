import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, TextInput, KeyboardAvoidingView,
    Platform, Animated, ScrollView, Alert, Image, Modal, ImageBackground, ActivityIndicator
} from 'react-native';
import { useNeuColors, neuRaised, neuInset, neuSilkyRaised } from '../../theme/neuTheme';
import { useTheme } from '../../theme/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing } from '../../theme/tokens';
import {
    X, Paperclip, FileText, ArrowLeft, Calendar, CaretLeft, CaretRight,
    FilePdf, Image as ImageIcon, Trash, Warning, NotePencil, Timer, Stack,
    Check, SquaresFour, ClipboardText, Megaphone, Brain, ChartBar, Plus, GearSix, Sparkle
} from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';
import * as DocumentPicker from 'expo-document-picker';
import { BlurView } from 'expo-blur';
import { useUIStore } from '../../stores/uiStore';
import { assignmentService, classService } from '../../services/dataService';
import { Assignment } from '../../types';
import { countWords, MAX_DESC_WORDS, MAX_TITLE_WORDS } from '../../utils/words';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Badge } from '../../components/ui/Badge';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { ClassDesktopNav } from '../../components/nav/ClassDesktopNav';
import { ClassSwitcherModal } from '../../components/ui/ClassSwitcherModal';

const AnimatedDots = ({ color }: { color: string }) => {
    const anim1 = useRef(new Animated.Value(0)).current;
    const anim2 = useRef(new Animated.Value(0)).current;
    const anim3 = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        const animate = (anim: Animated.Value, delay: number) => {
            Animated.loop(
                Animated.sequence([
                    Animated.timing(anim, { toValue: 1, duration: 400, delay, useNativeDriver: Platform.OS !== 'web' }),
                    Animated.timing(anim, { toValue: 0, duration: 400, useNativeDriver: Platform.OS !== 'web' }),
                ])
            ).start();
        };
        animate(anim1, 0); animate(anim2, 150); animate(anim3, 300);
    }, []);

    const Dot = ({ anim, color }: { anim: Animated.Value; color: string }) => (
        <Animated.View style={{
            width: 5, height: 5, borderRadius: 2.5, backgroundColor: color, marginHorizontal: 3,
            opacity: anim.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }),
            transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }]
        }} />
    );

    return (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 20 }}>
            <Dot anim={anim1} color={color} /><Dot anim={anim2} color={color} /><Dot anim={anim3} color={color} />
        </View>
    );
};

const toDateKey = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const getDaysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
// Returns day numbers for a month, padded with nulls so the grid starts on the correct weekday.
const buildMonthGrid = (y: number, m: number): (number | null)[] => {
    const firstDay = new Date(y, m, 1).getDay();
    const days = getDaysInMonth(y, m);
    const grid: (number | null)[] = [];
    for (let i = 0; i < firstDay; i++) grid.push(null);
    for (let d = 1; d <= days; d++) grid.push(d);
    return grid;
};

const CalendarGrid = ({
    calMonth, dueDate, onPick, c,
}: {
    calMonth: Date; dueDate: string; onPick: (key: string) => void; c: any;
}) => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const todayKey = toDateKey(new Date());
    const selectedKey = dueDate.trim() && isValidDateString(dueDate) ? dueDate : null;
    const grid = buildMonthGrid(year, month);

    return (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {grid.map((day, i) => {
                if (day === null) return <View key={`empty-${i}`} style={styles.calCell} />;
                const key = toDateKey(new Date(year, month, day));
                const isToday = key === todayKey;
                const isSelected = key === selectedKey;
                const isPast = key < todayKey;
                return (
                    <TouchableOpacity key={key} disabled={isPast} activeOpacity={0.7} onPress={() => onPick(key)} style={styles.calCell}>
                        <View
                            style={{
                                width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center',
                                backgroundColor: isSelected ? c.primary : 'transparent',
                                borderWidth: isSelected ? 0 : (isToday ? 1 : 0),
                                borderColor: c.primary,
                            }}
                        >
                            <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: isSelected ? '#ffffff' : (isPast ? c.outlineVariant : c.onSurface) }}>
                                {day}
                            </Text>
                        </View>
                    </TouchableOpacity>
                );
            })}
        </View>
    );
};

const topHeaderBg = require('../../../assets/header-bg.png');

const isValidDateString = (s: string): boolean => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.trim());
    if (!m) return false;
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    const dt = new Date(year, month - 1, day);
    return dt.getFullYear() === year && dt.getMonth() === month - 1 && dt.getDate() === day;
};

export const CreateAssignmentScreen = ({ navigation, route }: { navigation: any; route: any }) => {
    const editingAssignment = route.params?.assignment as (Assignment | undefined) || route.params?.editing as (Assignment | undefined);
    const isEditing = !!editingAssignment;
    const initialClassId = route.params?.classId || editingAssignment?.class_id || editingAssignment?.subject_id || '';
    const initialClassName = route.params?.className || (editingAssignment as any)?.subjects?.name || (editingAssignment as any)?.class?.name || '';
    const [selectedClassId, setSelectedClassId] = useState<string>(initialClassId);
    const [className, setClassName] = useState<string>(initialClassName);
    const [allClasses, setAllClasses] = useState<any[]>([]);
    const [loadingClasses, setLoadingClasses] = useState(false);
    const [showClassList, setShowClassList] = useState(false);

    const { isDark, colors } = useTheme();
    const c = useNeuColors(isDark);
    const insets = useSafeAreaInsets();
    const { isDesktop } = useResponsiveLayout();
    const { showAlert, showToast } = useUIStore();
    const safeHeaderPaddingTop = Math.max(insets.top, Platform.OS === 'ios' ? 44 : 20) + spacing.xs;

    const classId = selectedClassId || initialClassId;

    const [title, setTitle] = useState(editingAssignment?.title || '');
    const [desc, setDesc] = useState(editingAssignment?.description || '');
    const [dueDate, setDueDate] = useState(
        editingAssignment?.due_date ? editingAssignment.due_date.split('T')[0] : ''
    ); // Empty = no due date (assignment stays open)
    const [dueOpen, setDueOpen] = useState(false);
    const [calMonth, setCalMonth] = useState(() => {
        const base = dueDate.trim() && isValidDateString(dueDate) ? new Date(dueDate) : new Date();
        return new Date(base.getFullYear(), base.getMonth(), 1);
    });
    const [maxScore, setMaxScore] = useState(editingAssignment?.max_score != null ? String(editingAssignment.max_score) : '100');
    const [selectedFiles, setSelectedFiles] = useState<{ uri: string; name: string; type: string; size: number }[]>([]);
    const [existingFiles, setExistingFiles] = useState<{ id: string; file_name: string; file_type: string; file_size?: number; file_url?: string }[]>(
        (editingAssignment?.assignment_attachments || []).map(a => ({
            id: a.id,
            file_name: a.file_name,
            file_type: a.file_type,
            file_size: a.file_size,
            file_url: a.file_url,
        }))
    );
    const [uploading, setUploading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [removingAttachments, setRemovingAttachments] = useState(false);
    const [processingRemove, setProcessingRemove] = useState(false);
    const [pendingRemoveFiles, setPendingRemoveFiles] = useState<{ id: string; file_name: string; file_type: string; file_size?: number }[]>([]);
    const [attachmentToRemove, setAttachmentToRemove] = useState<{ id: string; file_name: string } | null>(null);
    const [deleteAssignmentVisible, setDeleteAssignmentVisible] = useState(false);
    const [deletingAssignment, setDeletingAssignment] = useState(false);
    const [previewImage, setPreviewImage] = useState<string | null>(null);

    const MAX_FILE_SIZE = 50 * 1024 * 1024;

    useEffect(() => {
        let mounted = true;
        setLoadingClasses(true);
        classService.listForTeacher()
            .then((list: any[]) => {
                if (!mounted) return;
                const classes = list || [];
                setAllClasses(classes);
                if (!selectedClassId && classes.length > 0) {
                    const first = classes[0];
                    const firstId = first.id || first.subject_id;
                    const firstName = first.subjects?.class_name || first.subjects?.name || first.name || 'Untitled Class';
                    setSelectedClassId(firstId);
                    setClassName(firstName);
                } else if (selectedClassId && !className) {
                    const match = classes.find((c: any) => (c.id || c.subject_id) === selectedClassId);
                    if (match) {
                        const name = match.subjects?.class_name || match.subjects?.name || match.name || '';
                        if (name) setClassName(name);
                    }
                }
            })
            .catch(() => {})
            .finally(() => { if (mounted) setLoadingClasses(false); });
        return () => { mounted = false; };
    }, [selectedClassId, className]);

    const sidebarItems = [
        { id: 'modules', label: 'Modules', icon: SquaresFour },
        { id: 'assessments', label: 'Assessments', icon: ClipboardText },
        { id: 'stream', label: 'Stream', icon: Megaphone },
        { id: 'assignments', label: 'Assignments', icon: FileText },
        { id: 'exam', label: 'Exam Mode', icon: Brain },
        { id: 'gradebook', label: 'Gradebook', icon: ChartBar },
    ];

    const selectSidebarItem = (id: string) => {
        const effectiveClassId = selectedClassId || classId;
        if (id === 'gradebook') {
            navigation.navigate('TeacherAnalytics', { classId: effectiveClassId, className });
            return;
        }
        if (id === 'assessments') {
            navigation.navigate('ClassView', {
                classId: effectiveClassId,
                className,
                initialTab: 'modules',
                initialSubTab: 'Assessments',
            });
            return;
        }
        navigation.navigate('ClassView', { classId: effectiveClassId, className, initialTab: id });
    };

    const navActions = [
        {
            label: 'Create Module',
            icon: Plus,
            onPress: () => navigation.navigate('SyllabusList', { subjectId: selectedClassId || classId, className }),
        },
        {
            label: 'Analytics',
            icon: ChartBar,
            onPress: () => navigation.navigate('TeacherProgression', { classId: selectedClassId || classId }),
        },
        {
            label: 'Class Settings',
            icon: GearSix,
            onPress: () => navigation.navigate('ClassSettings', { classId: selectedClassId || classId, className }),
        },
    ];

    const switchClass = (cls: any) => {
        setShowClassList(false);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        const newId = cls.id || cls.subject_id;
        const newName = cls.subjects?.class_name || cls.subjects?.name || cls.name || 'Untitled Class';
        setSelectedClassId(newId);
        setClassName(newName);
    };

    useEffect(() => {
        if (!isEditing || !editingAssignment) return;
        let mounted = true;
        assignmentService.get(editingAssignment.id)
            .then((data: any) => {
                if (!mounted) return;
                const atts = data?.assignment_attachments || editingAssignment.assignment_attachments || [];
                setExistingFiles(atts.map((a: any) => ({
                    id: a.id,
                    file_name: a.file_name,
                    file_type: a.file_type,
                    file_size: a.file_size,
                    file_url: a.file_url,
                })));
            })
            .catch(() => { /* keep already-known attachments */ });
        return () => { mounted = false; };
    }, []);

    const pickFile = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: true });
            if (result.canceled || !result.assets?.length) return;

            const validFiles = result.assets.filter(f => {
                if (f.size && f.size > MAX_FILE_SIZE) {
                    Alert.alert('File too large', `File ${f.name} is over 50 MB and was skipped.`);
                    return false;
                }
                return true;
            });

            if (validFiles.length) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

            setSelectedFiles(prev => [...prev, ...validFiles.map(f => ({
                uri: f.uri,
                name: f.name,
                type: f.mimeType || 'application/octet-stream',
                size: f.size || 0
            }))]);
        } catch (err) {
            console.warn('[CreateAssignment] pickFile failed:', err);
            showToast('Could not open file picker');
        }
    };

    const handleRequestRemoveExistingFile = (item: { id: string; file_name: string }) => {
        if (!isEditing || !editingAssignment) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setAttachmentToRemove(item);
    };

    const handleConfirmRemoveExistingFile = () => {
        if (!attachmentToRemove) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setProcessingRemove(true);
        setTimeout(() => {
            setExistingFiles(prev => prev.filter(f => f.id !== attachmentToRemove.id));
            setPendingRemoveFiles(prev => [...prev, {
                id: attachmentToRemove.id,
                file_name: attachmentToRemove.file_name,
                file_type: '',
            }]);
            setAttachmentToRemove(null);
            setProcessingRemove(false);
            showToast('File will be removed when you save changes');
        }, 500);
    };

    const handleCreateAssignment = async () => {
        if (!title.trim()) return;
        const score = parseInt(maxScore);
        if (maxScore.trim() && (isNaN(score) || score <= 0 || score > 1000)) {
            showAlert('Score points must be between 1 and 1000', 'error');
            return;
        }
        if (dueDate.trim() && !isValidDateString(dueDate)) {
            showAlert('Due date must be a valid date in YYYY-MM-DD format (e.g. 2026-12-31)', 'error');
            return;
        }
        setSubmitting(true);
        try {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

            const effectiveClassId = selectedClassId || classId;
            if (!effectiveClassId) {
                showAlert('Please select a class for this assignment', 'error');
                return;
            }

            const payload = {
                title: title.trim(),
                description: desc.trim(),
                due_date: dueDate.trim() ? new Date(dueDate).toISOString() : null,
                max_score: maxScore.trim() ? (parseInt(maxScore) || 100) : 100
            };
            const created = isEditing && editingAssignment
                ? await assignmentService.update(editingAssignment.id, payload)
                : await assignmentService.create(effectiveClassId, payload);
            const targetId = created?.assignment?.id || created?.id || editingAssignment?.id;

            if (pendingRemoveFiles.length > 0 && targetId) {
                setRemovingAttachments(true);
                for (const file of pendingRemoveFiles) {
                    try {
                        await assignmentService.removeAttachment(targetId, file.id);
                    } catch (err: any) {
                        console.warn('[CreateAssignment] remove file failed:', err?.response?.data || err?.message);
                        showAlert(`Failed to remove "${file.file_name}"`, 'error');
                    }
                }
                setRemovingAttachments(false);
            }

            const uploadFailed: string[] = [];
            if (selectedFiles.length > 0 && targetId) {
                setUploading(true);
                for (const file of selectedFiles) {
                    try {
                        const result = await assignmentService.uploadAttachmentFile(file.uri, file.name, file.type);
                        await assignmentService.addAttachment(targetId, {
                            file_url: result.file_url,
                            file_name: result.file_name,
                            file_type: result.file_type,
                            file_size: result.file_size
                        }, isEditing);
                    } catch (err: any) {
                        console.warn('[CreateAssignment] upload file failed:', err?.response?.data || err?.message);
                        uploadFailed.push(file.name);
                    }
                }
                setUploading(false);
            }

            showToast(isEditing ? 'Assignment updated successfully!' : 'Assignment created successfully!');
            if (uploadFailed.length > 0 && selectedFiles.length > 0) {
                showAlert(
                    `Assignment saved, but ${uploadFailed.length} of ${selectedFiles.length} file${selectedFiles.length > 1 ? 's' : ''} failed to upload`,
                    'error'
                );
            }
            navigation.goBack();
        } catch (err: any) {
            showAlert(err?.response?.data?.message || err.message || (isEditing ? 'Failed to update assignment' : 'Failed to create assignment'), 'error');
        } finally {
            setSubmitting(false);
            setUploading(false);
            setRemovingAttachments(false);
        }
    };

    const handleDeleteAssignment = async () => {
        if (!isEditing || !editingAssignment) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setDeletingAssignment(true);
        try {
            await assignmentService.delete(editingAssignment.id);
            showToast('Assignment deleted successfully');
            navigation.goBack();
        } catch (err: any) {
            showAlert(err?.response?.data?.message || 'Failed to delete assignment', 'error');
            setDeletingAssignment(false);
        }
    };

    const closeDeleteModal = () => {
        if (!deletingAssignment) setDeleteAssignmentVisible(false);
    };

    const isSubmitDisabled = !title.trim() || uploading || submitting || removingAttachments;

    const getFileIcon = (mime: string, name: string) => {
        if (mime.includes('pdf') || name.toLowerCase().endsWith('.pdf')) return <FilePdf size={20} color="#EF4444" weight="duotone" />;
        if (mime.includes('image') || name.match(/\.(jpeg|jpg|gif|png)$/i)) return <ImageIcon size={20} color="#3B82F6" weight="duotone" />;
        return <FileText size={20} color={c.primary} weight="duotone" />;
    };

    const isImageFile = (name: string, type?: string | null) => {
        const ext = name.split('.').pop()?.toLowerCase() || '';
        return ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext) || type?.startsWith('image/');
    };

    const previewableFile = (file: { file_name: string; file_type?: string; file_url?: string; uri?: string }) => {
        if (!isImageFile(file.file_name, file.file_type)) return null;
        return file.file_url || file.uri || null;
    };

    const totalFileCount = existingFiles.length + selectedFiles.length;

    return (
        <View
            style={[
                styles.container,
                { backgroundColor: c.bg, minHeight: 0, overflow: 'hidden' },
                isDesktop && { flexDirection: 'row' },
            ]}
        >
            {isDesktop && (
                <ClassDesktopNav
                    className={className || 'Class'}
                    items={sidebarItems}
                    activeId="assignments"
                    onSelect={selectSidebarItem}
                    onBack={() => navigation.navigate('TeacherMain', { screen: 'MyClasses' })}
                    onOpenClasses={() => setShowClassList(true)}
                    actions={navActions}
                />
            )}

            <View style={{ flex: 1, overflow: 'hidden' }}>
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    style={{ flex: 1, backgroundColor: isDesktop ? c.surface : c.bg }}
                >
                    {/* Header: Desktop TopBar or Mobile Wave Banner */}
                    {isDesktop ? (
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
                                <View style={styles.desktopHeaderLeft}>
                                    <View style={{ minWidth: 0, flex: 1 }}>
                                        <View style={styles.desktopBreadcrumbs}>
                                            <Text style={[styles.breadcrumbText, { color: c.onSurfaceVariant }]}>
                                                {(className || 'CLASS').toUpperCase()}
                                            </Text>
                                            <CaretRight size={12} color={c.onSurfaceVariant} weight="bold" />
                                            <Text style={[styles.breadcrumbText, { color: c.onSurfaceVariant }]}>
                                                ASSIGNMENTS
                                            </Text>
                                            <CaretRight size={12} color={c.onSurfaceVariant} weight="bold" />
                                            <Text style={[styles.breadcrumbText, { color: c.primary, fontFamily: 'Outfit-Bold' }]}>
                                                {isEditing ? 'EDIT ASSIGNMENT' : 'CREATE ASSIGNMENT'}
                                            </Text>
                                        </View>
                                        <View style={styles.desktopTitleRow}>
                                            <TouchableOpacity
                                                onPress={() => {
                                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                                    navigation.goBack();
                                                }}
                                                activeOpacity={0.7}
                                                style={[
                                                    styles.desktopBackBtn,
                                                    {
                                                        backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.035)',
                                                        borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
                                                    },
                                                ]}
                                            >
                                                <ArrowLeft size={18} color={c.onSurface} weight="bold" />
                                            </TouchableOpacity>
                                            <Text style={[styles.desktopTitle, { color: c.onSurface }]}>
                                                {isEditing ? 'Edit Assignment' : 'Create Assignment'}
                                            </Text>
                                            <View
                                                style={[
                                                    styles.desktopMetaPill,
                                                    {
                                                        backgroundColor: isDark ? 'rgba(77,182,172,0.15)' : 'rgba(15,118,110,0.08)',
                                                        borderColor: isDark ? 'rgba(77,182,172,0.25)' : 'rgba(15,118,110,0.15)',
                                                    },
                                                ]}
                                            >
                                                <NotePencil size={13} color={c.primary} weight="fill" />
                                                <Text style={[styles.desktopMetaText, { color: c.primary }]}>
                                                    {isEditing ? 'Editing' : 'New Assignment'}
                                                </Text>
                                            </View>
                                        </View>
                                    </View>
                                </View>

                                <View style={styles.desktopHeaderRight}>
                                    {isEditing && (
                                        <TouchableOpacity
                                            activeOpacity={0.8}
                                            onPress={() => setDeleteAssignmentVisible(true)}
                                            style={[
                                                styles.desktopSecondaryBtn,
                                                {
                                                    borderColor: c.error + '40',
                                                    backgroundColor: isDark ? 'rgba(239,68,68,0.1)' : 'rgba(239,68,68,0.06)',
                                                },
                                            ]}
                                        >
                                            <Trash size={16} color={c.error} weight="bold" />
                                            <Text style={[styles.desktopSecondaryBtnText, { color: c.error }]}>Delete</Text>
                                        </TouchableOpacity>
                                    )}
                                    <TouchableOpacity
                                        activeOpacity={0.85}
                                        disabled={isSubmitDisabled}
                                        onPress={handleCreateAssignment}
                                        style={[
                                            styles.desktopPrimaryBtn,
                                            {
                                                backgroundColor: isSubmitDisabled ? (isDark ? 'rgba(255,255,255,0.1)' : '#94A3B8') : c.primary,
                                                opacity: isSubmitDisabled ? 0.6 : 1,
                                            },
                                        ]}
                                    >
                                        {submitting || uploading || removingAttachments ? (
                                            <ActivityIndicator size="small" color="#ffffff" />
                                        ) : (
                                            <>
                                                <Check size={16} color="#ffffff" weight="bold" />
                                                <Text style={styles.desktopPrimaryBtnText}>
                                                    {isEditing ? 'Save Changes' : 'Create Assignment'}
                                                </Text>
                                            </>
                                        )}
                                    </TouchableOpacity>
                                </View>
                            </View>
                        </View>
                    ) : (
                        <ImageBackground
                            source={topHeaderBg}
                            resizeMode="cover"
                            style={[styles.newHeader, { paddingTop: safeHeaderPaddingTop, minHeight: 110 + insets.top, justifyContent: 'flex-end' }]}
                            imageStyle={{ opacity: isDark ? 0.15 : 0.4, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, transform: [{ scale: 1.25 }] }}
                        >
                            <View style={[styles.headerControlsRow, { justifyContent: 'flex-start', gap: spacing.md }]}>
                                <TouchableOpacity
                                    onPress={() => {
                                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                        navigation.goBack();
                                    }}
                                    style={[styles.circleActionBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.15)" : "#ffffff" }]}
                                >
                                    <ArrowLeft size={16} color={isDark ? "#ffffff" : "#000000"} weight="bold" />
                                </TouchableOpacity>
                                <Text style={[styles.headerTitle, { color: '#ffffff', marginTop: 0 }]} numberOfLines={1}>
                                    {isEditing ? 'Edit Assignment' : 'Create Assignment'}
                                </Text>
                                {isEditing ? (
                                    <Badge text="Editing" variant="success" size="sm" />
                                ) : (
                                    <Badge text="New" variant="brand" size="sm" />
                                )}
                            </View>
                        </ImageBackground>
                    )}

                    <ScrollView
                        contentContainerStyle={{
                            paddingTop: spacing.xl,
                            paddingHorizontal: isDesktop ? spacing['2xl'] : spacing.lg,
                            paddingBottom: spacing['3xl'] + Math.max(insets.bottom, 20),
                            width: '100%',
                        }}
                        showsVerticalScrollIndicator={false}
                    >

                        {/* Assignment Details */}
                        <View style={[styles.sectionCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant }]}>
                            <View style={styles.sectionCardHeader}>
                                <View style={[styles.sectionIconCircle, { backgroundColor: 'rgba(77,182,172,0.12)' }]}>
                                    <NotePencil size={18} color="#4DB6AC" weight="fill" />
                                </View>
                                <Text style={[styles.sectionCardTitle, { color: colors.textPrimary }]}>Assignment Details</Text>
                                <View style={[styles.sectionBadge, { backgroundColor: 'rgba(77,182,172,0.12)' }]}>
                                    <Text style={[styles.sectionBadgeText, { color: '#4DB6AC' }]}>{countWords(title)}/{MAX_TITLE_WORDS} words</Text>
                                </View>
                            </View>

                            <View style={[styles.sectionContent, { borderTopWidth: 1, borderTopColor: colors.border }]}>
                                <TextInput
                                    style={{ color: colors.textPrimary, fontSize: 15, fontFamily: 'Outfit-Medium', paddingVertical: 12 }}
                                    placeholder="Enter assignment title..."
                                    placeholderTextColor={c.secondary}
                                    value={title}
                                    onChangeText={(t) => {
                                        if (countWords(t) <= MAX_TITLE_WORDS) {
                                            setTitle(t);
                                        } else {
                                            const words = t.trim().split(/\s+/);
                                            setTitle(words.slice(0, MAX_TITLE_WORDS).join(' '));
                                        }
                                    }}
                                />
                                <View style={{ height: 1, backgroundColor: colors.border }} />
                                <TextInput
                                    style={{ minHeight: 110, color: colors.textPrimary, fontSize: 14, fontFamily: 'Outfit-Regular', paddingVertical: 12, textAlignVertical: 'top' }}
                                    placeholder="Describe task requirements, guidelines..."
                                    placeholderTextColor={c.secondary}
                                    value={desc}
                                    onChangeText={(t) => {
                                        if (countWords(t) <= MAX_DESC_WORDS) {
                                            setDesc(t);
                                        } else {
                                            const words = t.trim().split(/\s+/);
                                            setDesc(words.slice(0, MAX_DESC_WORDS).join(' '));
                                        }
                                    }}
                                    multiline
                                    maxLength={10000}
                                />
                            </View>
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: spacing.xs, paddingHorizontal: 16, paddingBottom: 12, marginTop: -6 }}>
                                {countWords(desc) >= MAX_DESC_WORDS - 100 && countWords(desc) < MAX_DESC_WORDS && (
                                    <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: c.error }}>
                                        Nearly at the {MAX_DESC_WORDS}-word limit
                                    </Text>
                                )}
                                <Text style={{ fontSize: 11, fontFamily: 'Outfit-Medium', color: countWords(desc) >= MAX_DESC_WORDS ? c.error : c.onSurfaceVariant }}>
                                    {countWords(desc)}/{MAX_DESC_WORDS} words
                                </Text>
                            </View>
                        </View>

                        {/* Schedule & Score */}
                        <View style={[styles.sectionCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant }]}>
                            <View style={styles.sectionCardHeader}>
                                <View style={[styles.sectionIconCircle, { backgroundColor: 'rgba(255,167,38,0.12)' }]}>
                                    <Timer size={18} color="#FFA726" weight="fill" />
                                </View>
                                <Text style={[styles.sectionCardTitle, { color: colors.textPrimary }]}>Schedule & Score</Text>
                                <View style={[styles.sectionBadge, { backgroundColor: dueDate.trim() ? 'rgba(0,121,107,0.12)' : 'rgba(128,128,128,0.12)' }]}>
                                    <Text style={[styles.sectionBadgeText, { color: dueDate.trim() ? '#00796B' : '#64748B' }]}>{dueDate.trim() ? 'Dated' : 'Open'}</Text>
                                </View>
                            </View>

                            <View style={[styles.sectionListItem, { borderTopWidth: 1, borderTopColor: colors.border, paddingRight: 16 }]}>
                                <View style={styles.sectionItemDot} />
                                <View style={{ flex: 1 }}>
                                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant }}>Due Date (optional)</Text>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                                        <Text style={{ flex: 1, color: dueDate.trim() ? colors.textPrimary : c.onSurfaceVariant, fontSize: 15, fontFamily: 'Outfit-Medium', paddingVertical: spacing.xs }}>
                                            {dueDate.trim() || 'No date selected'}
                                        </Text>
                                        <TouchableOpacity
                                            onPress={() => {
                                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                                const base = dueDate.trim() && isValidDateString(dueDate) ? new Date(dueDate) : new Date();
                                                setCalMonth(new Date(base.getFullYear(), base.getMonth(), 1));
                                                setDueOpen(true);
                                            }}
                                            style={[styles.calIconBtn, { backgroundColor: c.primary }]}
                                            activeOpacity={0.8}
                                        >
                                            <Calendar size={20} color="#ffffff" weight="fill" />
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            </View>
                            <Text style={{ fontSize: 12, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant, paddingHorizontal: 16, paddingBottom: 8, marginTop: -6 }}>
                                {dueDate.trim() ? '' : 'No date = stays open'}
                            </Text>

                            <View style={[styles.sectionListItem, { borderTopWidth: 1, borderTopColor: colors.border, paddingRight: 16 }]}>
                                <View style={styles.sectionItemDot} />
                                <View style={{ flex: 1 }}>
                                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant }}>Score Points</Text>
                                    <TextInput
                                        style={{ color: colors.textPrimary, fontSize: 15, fontFamily: 'Outfit-Medium', paddingVertical: spacing.xs }}
                                        placeholder="100"
                                        keyboardType="numeric"
                                        placeholderTextColor={c.secondary}
                                        value={maxScore}
                                        onChangeText={(t) => {
                                            const clean = t.replace(/[^0-9]/g, '');
                                            const num = parseInt(clean, 10);
                                            if (clean !== '' && (isNaN(num) || num > 1000)) return;
                                            setMaxScore(clean);
                                        }}
                                    />
                                </View>
                                <Text style={{ fontSize: 12, fontFamily: 'Outfit-Medium', color: maxScore && parseInt(maxScore) > 1000 ? c.error : c.onSurfaceVariant }}>max 1000</Text>
                            </View>
                        </View>

                        {/* Attachments */}
                        <View style={[styles.sectionCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant }]}>
                            <View style={styles.sectionCardHeader}>
                                <View style={[styles.sectionIconCircle, { backgroundColor: 'rgba(100,181,246,0.15)' }]}>
                                    <Stack size={18} color="#64B5F6" weight="fill" />
                                </View>
                                <Text style={[styles.sectionCardTitle, { color: colors.textPrimary }]}>Reference Attachments</Text>
                                <View style={[styles.sectionBadge, { backgroundColor: 'rgba(100,181,246,0.15)' }]}>
                                    <Text style={[styles.sectionBadgeText, { color: '#64B5F6' }]}>{totalFileCount} file{totalFileCount === 1 ? '' : 's'}</Text>
                                </View>
                            </View>

                            {existingFiles.length > 0 && (
                                <View>
                                    {existingFiles.map((file, idx) => {
                                        const imgSrc = previewableFile(file);
                                        return (
                                            <TouchableOpacity
                                                key={file.id}
                                                activeOpacity={imgSrc ? 0.7 : 1}
                                                onPress={imgSrc ? () => setPreviewImage(imgSrc) : undefined}
                                                disabled={!imgSrc}
                                                style={[styles.sectionListItem, idx < existingFiles.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border }]}
                                            >
                                                {imgSrc ? (
                                                    <Image source={{ uri: imgSrc }} style={{ width: 36, height: 36, borderRadius: 8, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)' }} resizeMode="cover" />
                                                ) : (
                                                    <View style={{ width: 32, justifyContent: 'center', alignItems: 'center' }}>{getFileIcon(file.file_type, file.file_name)}</View>
                                                )}
                                                <View style={{ flex: 1 }}>
                                                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: colors.textPrimary }} numberOfLines={1}>{file.file_name}</Text>
                                                    <Text style={{ fontSize: 11, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant }}>
                                                        {imgSrc ? 'Tap to preview' : (file.file_size ? `${(file.file_size / 1024 / 1024).toFixed(2)} MB` : 'Attached file')}
                                                    </Text>
                                                </View>
                                                <TouchableOpacity accessibilityLabel="Remove existing file" onPress={() => handleRequestRemoveExistingFile(file)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} style={[styles.removeBtn, { backgroundColor: isDark ? 'rgba(239,68,68,0.1)' : 'rgba(239,68,68,0.05)' }]}>
                                                    <X size={14} color={c.error} weight="bold" />
                                                </TouchableOpacity>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                            )}

                            {selectedFiles.length > 0 && (
                                <View style={{ borderTopWidth: existingFiles.length > 0 ? 1 : 0, borderTopColor: colors.border }}>
                                    {selectedFiles.map((file, idx) => {
                                        const imgSrc = previewableFile({ file_name: file.name, file_type: file.type, uri: file.uri });
                                        return (
                                            <TouchableOpacity
                                                key={`new-${idx}`}
                                                activeOpacity={imgSrc ? 0.7 : 1}
                                                onPress={imgSrc ? () => setPreviewImage(imgSrc) : undefined}
                                                disabled={!imgSrc}
                                                style={[styles.sectionListItem, idx < selectedFiles.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border }]}
                                            >
                                                {imgSrc ? (
                                                    <Image source={{ uri: imgSrc }} style={{ width: 36, height: 36, borderRadius: 8, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)' }} resizeMode="cover" />
                                                ) : (
                                                    <View style={{ width: 32, justifyContent: 'center', alignItems: 'center' }}>{getFileIcon(file.type, file.name)}</View>
                                                )}
                                                <View style={{ flex: 1 }}>
                                                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: colors.textPrimary }} numberOfLines={1}>{file.name}</Text>
                                                    <Text style={{ fontSize: 11, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant }}>
                                                        {imgSrc ? 'Tap to preview' : (file.size ? `${(file.size / 1024 / 1024).toFixed(2)} MB` : 'Attached file')}
                                                    </Text>
                                                </View>
                                                <TouchableOpacity accessibilityLabel="Remove file" onPress={() => {
                                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                                    setSelectedFiles(prev => prev.filter((_, i) => i !== idx));
                                                }} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} style={[styles.removeBtn, { backgroundColor: isDark ? 'rgba(239,68,68,0.1)' : 'rgba(239,68,68,0.05)' }]}>
                                                    <X size={14} color={c.error} weight="bold" />
                                                </TouchableOpacity>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                            )}

                            <View style={[styles.attachRow, { borderTopWidth: totalFileCount > 0 ? 1 : 0, borderTopColor: colors.border }]}>
                                <Input
                                    placeholder={totalFileCount > 0 ? 'Tap to attach more resources' : 'Attach reading materials, rubrics, or resource files'}
                                    value=""
                                    icon={<Paperclip size={20} color={colors.textSecondary} />}
                                    onFocus={() => pickFile()}
                                    showSoftInputOnFocus={false}
                                    containerStyle={{ marginBottom: 0, flex: 1 }}
                                />
                            </View>
                        </View>

                        <Button
                            title={isEditing ? 'Save Changes' : 'Publish Assignment'}
                            onPress={handleCreateAssignment}
                            loading={submitting || uploading || removingAttachments}
                            disabled={isSubmitDisabled}
                            fullWidth
                            style={{ marginTop: spacing.xl }}
                        />

                        {isEditing && (
                            <TouchableOpacity
                                accessibilityLabel="Delete assignment"
                                activeOpacity={0.8}
                                disabled={submitting || deletingAssignment}
                                onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setDeleteAssignmentVisible(true); }}
                                style={[styles.deleteAssignmentBtn, neuInset(isDark, 14), { opacity: submitting ? 0.5 : 1 }]}
                            >
                                <Trash size={16} color={c.error} weight="fill" />
                                <Text style={[styles.deleteAssignmentText, { color: c.error }]}>Delete Assignment</Text>
                            </TouchableOpacity>
                        )}
                    </ScrollView>

            {/* Remove-attachment confirmation bottom sheet (Overlay without nested Modal) */}
            {!!attachmentToRemove && (
                <View style={[StyleSheet.absoluteFill, { zIndex: 9999, elevation: 9999 }]} pointerEvents="box-none">
                    <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => { if (!processingRemove) setAttachmentToRemove(null); }}>
                        <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
                        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)' }]} />
                    </TouchableOpacity>
                    <View style={[StyleSheet.absoluteFill, { justifyContent: 'flex-end' }]} pointerEvents="box-none">
                        <View style={[styles.bottomSheet, neuSilkyRaised(isDark, 24, '#ffffff'), { backgroundColor: c.surface }]}>
                            <View style={[styles.sheetHandle, { backgroundColor: c.outlineVariant }]} />
                            <View style={[styles.iconCircle, neuInset(isDark, 12), { width: 56, height: 56 }]}>
                                <FileText size={26} color={c.error} />
                            </View>
                            <Text style={[styles.sheetTitle, { color: c.onSurface }]}>Remove Attachment?</Text>
                            <Text style={[styles.sheetDesc, { color: c.secondary }]}>
                                "{attachmentToRemove?.file_name}" will be removed from this assignment.
                            </Text>
                            <View style={[styles.sheetNoteRow, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(30,140,129,0.06)' }]}>
                                <Warning size={14} color={c.primary} />
                                <Text style={[styles.sheetNote, { color: c.onSurfaceVariant }]}>
                                    Applied when you save changes. If you leave without saving, the file stays attached.
                                </Text>
                            </View>
                            <View style={{ flexDirection: 'row', gap: spacing.md, width: '100%' }}>
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    disabled={processingRemove}
                                    onPress={() => setAttachmentToRemove(null)}
                                    style={[styles.sheetBtn, neuSilkyRaised(isDark, 19, '#ffffff'), { flex: 1, opacity: processingRemove ? 0.5 : 1 }]}
                                >
                                    <Text style={[styles.sheetBtnText, { color: c.onSurface }]}>Cancel</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    disabled={processingRemove}
                                    onPress={handleConfirmRemoveExistingFile}
                                    style={[styles.sheetBtnDestructive, neuSilkyRaised(isDark, 19, '#ffffff'), { flex: 1, backgroundColor: c.error }]}
                                >
                                    {processingRemove ? (
                                        <AnimatedDots color="#ffffff" />
                                    ) : (
                                        <>
                                            <Trash size={15} color="#fff" />
                                            <Text style={[styles.sheetBtnText, { color: '#fff' }]}>Remove</Text>
                                        </>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </View>
            )}

            {/* Delete-assignment confirmation bottom sheet (Overlay without nested Modal) */}
            {deleteAssignmentVisible && (
                <View style={[StyleSheet.absoluteFill, { zIndex: 9999, elevation: 9999 }]} pointerEvents="box-none">
                    <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={closeDeleteModal}>
                        <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
                        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)' }]} />
                    </TouchableOpacity>
                    <View style={[StyleSheet.absoluteFill, { justifyContent: 'flex-end' }]} pointerEvents="box-none">
                        <View style={[styles.bottomSheet, neuSilkyRaised(isDark, 24, '#ffffff'), { backgroundColor: c.surface }]}>
                            <View style={[styles.sheetHandle, { backgroundColor: c.outlineVariant }]} />
                            <View style={[styles.iconCircle, neuInset(isDark, 12), { width: 56, height: 56 }]}>
                                <Trash size={26} color={c.error} weight="fill" />
                            </View>
                            <Text style={[styles.sheetTitle, { color: c.onSurface }]}>Delete Assignment?</Text>
                            <Text style={[styles.sheetDesc, { color: c.secondary }]}>
                                "{editingAssignment?.title}" and all of its attachments and student submissions will be permanently deleted. This cannot be undone.
                            </Text>
                            <View style={{ flexDirection: 'row', gap: spacing.md, width: '100%' }}>
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    disabled={deletingAssignment}
                                    onPress={closeDeleteModal}
                                    style={[styles.sheetBtn, neuSilkyRaised(isDark, 19, '#ffffff'), { flex: 1, opacity: deletingAssignment ? 0.5 : 1 }]}
                                >
                                    <Text style={[styles.sheetBtnText, { color: c.onSurface }]}>Cancel</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    disabled={deletingAssignment}
                                    onPress={handleDeleteAssignment}
                                    style={[styles.sheetBtnDestructive, neuSilkyRaised(isDark, 19, '#ffffff'), { flex: 1, backgroundColor: c.error }]}
                                >
                                    {deletingAssignment ? (
                                        <AnimatedDots color="#ffffff" />
                                    ) : (
                                        <>
                                            <Trash size={15} color="#fff" />
                                            <Text style={[styles.sheetBtnText, { color: '#fff' }]}>Delete</Text>
                                        </>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </View>
            )}

            {dueOpen && Platform.OS === 'ios' && (
                <View style={{
                    position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 9999, elevation: 9999,
                    backgroundColor: isDark ? '#1a2230' : '#ffffff',
                    borderTopLeftRadius: 32, borderTopRightRadius: 32,
                    paddingBottom: Math.max(insets.bottom, 24),
                    paddingHorizontal: spacing.lg, paddingTop: spacing.lg,
                }}>
                    <View style={{ width: 40, height: 5, backgroundColor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.1)', borderRadius: 3, alignSelf: 'center', marginBottom: spacing.md }} />
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm }}>
                        <Text style={{ fontSize: 18, fontFamily: 'Outfit-Bold', color: c.onSurface, flex: 1 }}>
                            Set due date
                        </Text>
                        <TouchableOpacity
                            onPress={() => setDueOpen(false)}
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                            <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: c.primary }}>Done</Text>
                        </TouchableOpacity>
                    </View>
                    <DateTimePicker
                        value={dueDate.trim() && isValidDateString(dueDate) ? new Date(dueDate) : new Date()}
                        mode="date"
                        display="inline"
                        minimumDate={new Date()}
                        onChange={(event: any, date?: Date) => {
                            if (date) setDueDate(toDateKey(date));
                        }}
                    />
                    <TouchableOpacity
                        onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            setDueDate('');
                            setDueOpen(false);
                        }}
                        style={{
                            paddingVertical: 12, paddingHorizontal: spacing.md, borderRadius: 12, marginTop: spacing.md,
                            flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
                            backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)',
                        }}
                    >
                        <X size={16} color={c.onSurfaceVariant} weight="bold" />
                        <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: c.onSurfaceVariant }}>
                            No due date (stays open)
                        </Text>
                    </TouchableOpacity>
                </View>
            )}
            {dueOpen && Platform.OS === 'web' && (
                <Modal transparent visible animationType="fade" onRequestClose={() => setDueOpen(false)}>
                    <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg }}>
                        <View style={{
                            width: '100%', maxWidth: 380, borderRadius: 24,
                            backgroundColor: isDark ? '#1a2230' : '#ffffff',
                            padding: spacing.lg,
                            shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.25, shadowRadius: 16, elevation: 8,
                        }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md }}>
                                <Text style={{ fontSize: 18, fontFamily: 'Outfit-Bold', color: c.onSurface, flex: 1 }}>Set due date</Text>
                                <TouchableOpacity onPress={() => setDueOpen(false)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                                    <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: c.primary }}>Done</Text>
                                </TouchableOpacity>
                            </View>
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md }}>
                                <TouchableOpacity onPress={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))} style={styles.calNavBtn}>
                                    <CaretLeft size={18} color={c.onSurface} weight="bold" />
                                </TouchableOpacity>
                                <Text style={{ fontSize: 15, fontFamily: 'Outfit-Bold', color: c.onSurface }}>
                                    {calMonth.toLocaleString('en-US', { month: 'long', year: 'numeric' })}
                                </Text>
                                <TouchableOpacity onPress={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))} style={styles.calNavBtn}>
                                    <CaretRight size={18} color={c.onSurface} weight="bold" />
                                </TouchableOpacity>
                            </View>
                            <View style={{ flexDirection: 'row', marginBottom: spacing.xs }}>
                                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                                    <View key={i} style={{ flex: 1, alignItems: 'center' }}>
                                        <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: c.onSurfaceVariant }}>{d}</Text>
                                    </View>
                                ))}
                            </View>
                            <CalendarGrid
                                calMonth={calMonth}
                                dueDate={dueDate}
                                onPick={(key) => {
                                    setDueDate(key);
                                    setDueOpen(false);
                                }}
                                c={c}
                            />
                            <TouchableOpacity
                                onPress={() => {
                                    setDueDate('');
                                    setDueOpen(false);
                                }}
                                style={{
                                    paddingVertical: 12, paddingHorizontal: spacing.md, borderRadius: 12, marginTop: spacing.md,
                                    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
                                    backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)',
                                }}
                            >
                                <X size={16} color={c.onSurfaceVariant} weight="bold" />
                                <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: c.onSurfaceVariant }}>No due date (stays open)</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </Modal>
            )}
            {dueOpen && Platform.OS === 'android' && (
                <DateTimePicker
                    value={dueDate.trim() && isValidDateString(dueDate) ? new Date(dueDate) : new Date()}
                    mode="date"
                    display="default"
                    minimumDate={new Date()}
                    onChange={(event: any, date?: Date) => {
                        setDueOpen(false);
                        if (date && event.type !== 'dismissed') {
                            setDueDate(toDateKey(date));
                        }
                    }}
                />
            )}
                </KeyboardAvoidingView>
            </View>

            <ClassSwitcherModal
                visible={showClassList}
                onClose={() => setShowClassList(false)}
                currentClassId={selectedClassId || classId}
                classes={allClasses}
                onSelectClass={switchClass}
                loading={loadingClasses}
                onViewAllClasses={() => {
                    setShowClassList(false);
                    navigation.navigate('TeacherMain', { screen: 'MyClasses' });
                }}
            />
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    /* Desktop Content Shell with rounded borders and floating shadow */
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
    /* Desktop TopBar matching ClassView, CreateNotice, AddAssessment */
    desktopHeader: {
        borderBottomWidth: 1,
        paddingVertical: 18,
        paddingHorizontal: spacing['2xl'],
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 3,
        elevation: 1,
        zIndex: 20,
    },
    desktopHeaderInner: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '100%',
    },
    desktopHeaderLeft: {
        flex: 1,
        minWidth: 0,
    },
    desktopBreadcrumbs: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 16,
    },
    breadcrumbText: {
        fontSize: 11,
        fontFamily: 'Outfit-Medium',
        letterSpacing: 0.5,
    },
    desktopTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    desktopBackBtn: {
        width: 40,
        height: 40,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },
    desktopTitle: {
        fontSize: 26,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.5,
    },
    desktopMetaPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 999,
        borderWidth: 1,
    },
    desktopMetaText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    desktopHeaderRight: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    desktopPrimaryBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 20,
        paddingVertical: 11,
        borderRadius: 14,
        shadowColor: '#0F766E',
        shadowOffset: { width: 0, height: 4 },
        shadowRadius: 10,
        elevation: 4,
    },
    desktopPrimaryBtnText: {
        color: '#FFFFFF',
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    desktopSecondaryBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 14,
        borderWidth: 1,
    },
    desktopSecondaryBtnText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    newHeader: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl + 8, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, overflow: 'hidden' },
    headerControlsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    calIconBtn: {
        width: 34,
        height: 34,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 4,
        elevation: 3,
    },
    calNavBtn: {
        width: 34,
        height: 34,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0,0,0,0.04)',
    },
    calCell: {
        width: '14.2857%',
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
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
    headerTitle: { fontSize: 24, fontFamily: 'Outfit-ExtraBold', letterSpacing: -0.5, flex: 1, marginTop: 4 },
    sectionCard: {
        borderRadius: 20,
        borderWidth: 1,
        marginBottom: spacing.xl,
        overflow: 'hidden',
    },
    sectionCardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 16,
        gap: 12,
    },
    sectionIconCircle: {
        width: 36,
        height: 36,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    sectionCardTitle: {
        flex: 1,
        fontSize: 18,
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
    sectionListItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 12,
        gap: 12,
    },
    sectionItemDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: '#4DB6AC',
    },
    sectionContent: {
        flexDirection: 'column',
        paddingHorizontal: 16,
        paddingBottom: 8,
        gap: 0,
    },
    attachRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 12,
    },
    removeBtn: { padding: spacing.xs, borderRadius: 8 },
    deleteAssignmentBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
        paddingVertical: spacing.md,
        borderRadius: 14,
        marginTop: spacing.md,
    },
    deleteAssignmentText: { fontSize: 14, fontFamily: 'Outfit-Bold' },
    // ─── Confirmation Bottom Sheet ───
    bottomSheet: {
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: spacing.xl,
        paddingBottom: spacing['2xl'],
        alignItems: 'center',
    },
    sheetHandle: { width: 36, height: 4, borderRadius: 2, marginBottom: spacing.lg },
    iconCircle: {
        width: 52,
        height: 52,
        borderRadius: 26,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#ffffff',
    },
    sheetTitle: { fontSize: 19, fontFamily: 'Outfit-Bold', marginBottom: spacing.sm, marginTop: spacing.md },
    sheetDesc: {
        fontSize: 14,
        fontFamily: 'Outfit-Regular',
        lineHeight: 20,
        textAlign: 'center',
        marginBottom: spacing.lg,
    },
    sheetNoteRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing.sm,
        borderRadius: 12,
        padding: spacing.md,
        marginBottom: spacing.xl,
        width: '100%',
    },
    sheetNote: { flex: 1, fontSize: 12, fontFamily: 'Outfit-Regular', lineHeight: 17 },
    sheetBtn: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: spacing.md,
        borderRadius: 12,
    },
    sheetBtnText: { fontSize: 15, fontFamily: 'Outfit-Bold' },
    sheetBtnDestructive: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
        paddingVertical: spacing.md,
        borderRadius: 12,
    },
});
