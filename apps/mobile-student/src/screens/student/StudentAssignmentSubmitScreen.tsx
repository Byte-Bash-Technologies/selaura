//Assignment submission
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Linking, TextInput, Image, Modal, Platform, KeyboardAvoidingView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library';
import { downloadAndNotify } from '../../services/fileDownloadService';
import { useTheme } from '../../theme/ThemeContext';
import { useUIStore } from '../../stores/uiStore';
import { assignmentService } from '../../services/dataService';
import { spacing } from '../../theme/tokens';
import { useNeuColors, neuRaised, neuSilkyRaised, neuInset } from '../../theme/neuTheme';
import * as WebBrowser from 'expo-web-browser';
import { ImageBackground } from 'react-native';
import { ArrowLeft, ArrowSquareOut, UploadSimple as Upload, FileText, X, Clock, NotePencil, Files, CaretRight, CheckCircle, Megaphone, BookOpen, Brain, GearSix, Bell, CaretDown, DownloadSimple } from 'phosphor-react-native';

const topHeaderBg = require('../../../assets/header-bg.png');
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { ClassDesktopNav } from '../../components/nav/ClassDesktopNav';
import { useAuthStore } from '../../stores/authStore';
import { useNotificationStore } from '../../stores/notificationStore';
import { SelauraAvatar } from '../../components/ui/SelauraAvatar';

const MAX_FILE_SIZE = 50 * 1024 * 1024;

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

const CLASS_TABS = [
    { id: 'stream', label: 'Stream', icon: Megaphone },
    { id: 'assignments', label: 'Work', icon: FileText },
    { id: 'assessments', label: 'Tests', icon: BookOpen },
    { id: 'exam', label: 'Exam', icon: Brain },
];

const ASSIGNMENT_TYPE_LABELS: Record<string, string> = {
    theory: 'Theory',
    case_study: 'Case Study',
    research: 'Research',
    file_upload: 'File Upload',
    project: 'Project',
};

interface SubmissionFile {
    uri: string;
    name: string;
    mimeType: string;
    size: number;
    uploadedUrl?: string;
}

export const StudentAssignmentSubmitScreen: React.FC<{ route: any; navigation: any }> = ({ route, navigation }) => {
    const { assignmentId, title, className: routeClassName, classId: routeClassId } = route.params;
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const { showAlert, showToast } = useUIStore();
    const insets = useSafeAreaInsets();
    const { isDesktop } = useResponsiveLayout();
    const { user } = useAuthStore();
    const unreadCount = useNotificationStore((state) => state.unreadCount);

    const [notes, setNotes] = useState('');
    const [isResubmitting, setIsResubmitting] = useState(false);
    const [files, setFiles] = useState<SubmissionFile[]>([]);
    const [uploading, setUploading] = useState(false);
    const [assignment, setAssignment] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [previewFile, setPreviewFile] = useState<{ url: string; name: string } | null>(null);

    useEffect(() => {
        (async () => {
            try {
                const data = await assignmentService.get(assignmentId);
                const sub = data?.submission || (data?.submissions?.length ? data.submissions[0] : null);
                setAssignment({ ...data, submission: sub });
                if (sub) {
                    setNotes(sub.text_content || '');
                    const mappedFiles = sub.files?.map((f: any) => ({
                        uri: f.url,
                        uploadedUrl: f.url,
                        name: f.name,
                        mimeType: f.type || 'application/octet-stream',
                        size: f.size || 0
                    })) || [];
                    if (sub.file_url && mappedFiles.length === 0) {
                        mappedFiles.push({
                            uri: sub.file_url,
                            uploadedUrl: sub.file_url,
                            name: 'Submitted_File',
                            mimeType: 'application/octet-stream',
                            size: 0
                        })
                    }
                    setFiles(mappedFiles);
                } else {
                    try {
                        const savedDraftStr = await AsyncStorage.getItem(`assignment_draft_${assignmentId}`);
                        if (savedDraftStr) {
                            const parsed = JSON.parse(savedDraftStr);
                            if (parsed.notes) setNotes(parsed.notes);
                            if (parsed.files?.length) setFiles(parsed.files);
                            showToast('Loaded saved draft');
                        }
                    } catch {}
                }
            } catch (err) {
                console.warn('Failed to load assignment details:', err);
            } finally {
                setLoading(false);
            }
        })();
    }, [assignmentId]);

    const handleSaveDraft = async () => {
        try {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            const draftData = {
                assignmentId,
                title: assignment?.title || title || 'Assignment Draft',
                className: routeClassName || assignment?.class?.name || 'Physics 101',
                notes,
                files,
                savedAt: Date.now(),
            };
            await AsyncStorage.setItem(`assignment_draft_${assignmentId}`, JSON.stringify(draftData));
            showToast('Draft saved successfully');
        } catch {
            showAlert('Failed to save draft', 'error');
        }
    };

    const handleOpenAttachment = async (url: string, name: string = '', type: string = '') => {
        try {
            const fileExtension = name.split('.').pop()?.toLowerCase() || '';
            const isImg = ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(fileExtension) || type?.startsWith('image/');
            if (isImg) {
                setPreviewFile({ url, name });
            } else {
                const isDoc = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt'].includes(fileExtension) || type?.includes('pdf');
                const viewerUrl = isDoc
                    ? `https://docs.google.com/viewer?url=${encodeURIComponent(url)}&embedded=true`
                    : url;
                WebBrowser.openBrowserAsync(viewerUrl, {
                    dismissButtonStyle: 'close',
                    presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN,
                }).catch(() => {
                    Linking.openURL(viewerUrl);
                });
            }
        } catch (err) {
            console.warn('Failed to open attachment:', err);
            showAlert('Could not open file', 'error');
        }
    };

    const handlePickDocuments = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: [
                    'application/pdf',
                    'application/msword',
                    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                    'image/*',
                    'text/plain',
                    'application/vnd.ms-powerpoint',
                    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
                ],
                copyToCacheDirectory: true,
                multiple: true,
            });

            if (result.canceled || !result.assets || result.assets.length === 0) return;
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

            const newFiles: SubmissionFile[] = result.assets.map(a => ({
                uri: a.uri,
                name: a.name,
                mimeType: a.mimeType || 'application/octet-stream',
                size: a.size || 0,
            }));
            const oversized = newFiles.filter(f => f.size > MAX_FILE_SIZE);
            if (oversized.length > 0) {
                const file = oversized[0];
                showAlert(
                    `${file.name} is ${(file.size / (1024 * 1024)).toFixed(1)} MB. Maximum allowed file size is 50 MB.`,
                    'error',
                );
            }
            const accepted = newFiles.filter(f => f.size <= MAX_FILE_SIZE);
            if (accepted.length > 0) {
                setFiles(prev => [...prev, ...accepted]);
            }
        } catch (err) {
            showAlert('Failed to pick documents', 'error');
        }
    };

    const removeFile = (index: number) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setFiles(prev => prev.filter((_, i) => i !== index));
    };

    const formatFileSize = (bytes: number) => {
        if (!bytes) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    };

    const handleSubmit = async () => {
        if (files.length === 0 && !notes.trim()) {
            showAlert('Please add files or notes before submitting', 'error');
            return;
        }
        const oversized = files.filter(f => !f.uploadedUrl && f.size > MAX_FILE_SIZE);
        if (oversized.length > 0) {
            showAlert(
                `${oversized[0].name} is ${(oversized[0].size / (1024 * 1024)).toFixed(1)} MB. Maximum allowed file size is 50 MB.`,
                'error',
            );
            return;
        }
        setUploading(true);
        try {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

            const uploadedFiles: Array<{ url: string; name: string; size: number; type: string }> = [];
            for (const file of files) {
                if (file.uploadedUrl) {
                    uploadedFiles.push({
                        url: file.uploadedUrl,
                        name: file.name,
                        size: file.size,
                        type: file.mimeType || 'application/octet-stream',
                    });
                } else {
                    const uploadResult = await assignmentService.upload(assignmentId, {
                        uri: file.uri,
                        name: file.name,
                        type: file.mimeType || 'application/octet-stream',
                    } as any);
                    uploadedFiles.push({
                        url: uploadResult.url,
                        name: uploadResult.name,
                        size: uploadResult.size,
                        type: uploadResult.type,
                    });
                }
            }

            await assignmentService.submit(assignmentId, {
                textContent: notes.trim(),
                fileUrl: uploadedFiles[0]?.url || '',
                files: uploadedFiles.length > 0 ? uploadedFiles : undefined,
            });

            await AsyncStorage.removeItem(`assignment_draft_${assignmentId}`).catch(() => {});

            showAlert('Assignment submitted successfully!', 'success');
            navigation.goBack();
        } catch (err: any) {
            const body = err?.response?.data;
            console.error('Submit server response:', JSON.stringify(body));
            const msg = typeof body === 'object' && body !== null
                ? (body.message || body.error || JSON.stringify(body))
                : (err?.message || 'Failed to submit assignment');
            console.error('Submit error:', msg, err);
            showAlert(msg, 'error');
        } finally {
            setUploading(false);
        }
    };

    const submission = assignment?.submission;
    const showSubmitted = !!submission && !isResubmitting;
    const maxAttempts = assignment?.max_attempts ?? assignment?.maxAttempts ?? 3;
    const currentAttempt = submission?.current_attempt ?? 1;
    const remainingEdits = Math.max(0, maxAttempts - currentAttempt);
    const maxScore = assignment?.max_score ?? assignment?.total_marks ?? 100;
    const classId = routeClassId || assignment?.subject_id || assignment?.class_id;
    const classLabel = routeClassName
        || assignment?.subjects?.class_name
        || assignment?.subjects?.name
        || assignment?.class?.name
        || assignment?.class_name
        || 'Class';

    const buildReferenceDownloadName = (originalName: string, index: number, total: number) => {
        const ext = /\.[a-z0-9]+$/i.exec(originalName || '')?.[0] || '';
        const base = `${classLabel}-${assignment?.title || title || 'Assignment'}`;
        const suffix = total > 1 ? `-${index + 1}` : '';
        return `${base}${suffix}${ext}`;
    };

    const handleDownloadReference = async (url: string, name: string, index: number, total: number) => {
        try {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            showToast('Downloading...');

            const safeName = buildReferenceDownloadName(name, index, total).replace(/[^a-zA-Z0-9.-]/g, '_');
            const fileExtension = safeName.split('.').pop()?.toLowerCase() || '';

            if (Platform.OS === 'web') {
                await downloadOnWeb(url, safeName);
                showToast('Download started');
                return;
            }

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

            await downloadAndNotify(url, safeName);
        } catch (err) {
            console.warn('Download error:', err);
            showToast('Could not download file');
        }
    };

    const openClassTab = (tabId: string) => {
        if (!classId) return;
        Haptics.selectionAsync();
        navigation.navigate('ClassView', { classId, className: classLabel, initialTab: tabId });
    };

    const openClassList = () => {
        if (!classId) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        navigation.navigate('ClassView', { classId, className: classLabel, openClassList: true });
    };
    const typeLabel = assignment?.assignment_type
        ? ASSIGNMENT_TYPE_LABELS[assignment.assignment_type] || assignment.assignment_type.replace(/_/g, ' ')
        : 'Assignment';
    const dueLabel = assignment?.due_date
        ? `Due ${new Date(assignment.due_date).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}`
        : 'No due date';
    const statusColor = submission?.status === 'graded' ? c.success : '#3B82F6';
    const statusBg = submission?.status === 'graded'
        ? (isDark ? 'rgba(16,185,129,0.15)' : 'rgba(16,185,129,0.1)')
        : (isDark ? 'rgba(59,130,246,0.15)' : 'rgba(59,130,246,0.1)');
    const statusLabel = submission?.status === 'graded'
        ? `Graded · ${submission.score ?? '?'}/${maxScore}`
        : 'Submitted';
    const displayName = user?.full_name || 'Student';
    const roleLabel = user?.role === 'teacher' ? 'Teacher' : 'Student';
    const headerSurface = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.02)';
    const headerBorder = c.outlineVariant;

    const MainColumn: any = isDesktop ? ScrollView : View;
    const SideColumn: any = isDesktop ? ScrollView : View;
    const PageScroll: any = isDesktop ? View : ScrollView;
    const columnScrollProps = isDesktop
        ? { contentContainerStyle: styles.columnScrollContent, showsVerticalScrollIndicator: true, keyboardShouldPersistTaps: 'handled' }
        : {};
    const pageScrollProps = isDesktop
        ? { style: { flex: 1, minHeight: 0, zIndex: 10 } }
        : {
            style: { flex: 1, zIndex: 10 },
            contentContainerStyle: styles.scroll,
            keyboardShouldPersistTaps: 'handled',
            showsVerticalScrollIndicator: false,
        };

    return (
        <View style={[styles.container, { backgroundColor: c.bg, overflow: 'hidden' }, isDesktop && { flexDirection: 'row' }]}>
            {isDesktop && (
                <ClassDesktopNav
                    className={classLabel}
                    items={CLASS_TABS}
                    activeId="assignments"
                    onSelect={openClassTab}
                    onBack={() => navigation.popTo('StudentMain', { screen: 'MyClasses' })}
                    onOpenClasses={openClassList}
                    actions={classId ? [
                        {
                            label: 'Class Settings',
                            icon: GearSix,
                            onPress: () => navigation.navigate('ClassSettings', { classId, className: classLabel }),
                        },
                    ] : undefined}
                />
            )}
            <View
                style={[
                    { flex: 1, overflow: 'hidden' },
                    isDesktop && [
                        styles.desktopContentShell,
                        {
                            backgroundColor: c.surface,
                            borderColor: c.outlineVariant,
                            shadowColor: isDark ? '#000000' : '#0F766E',
                            shadowOpacity: isDark ? 0.5 : 0.18,
                            boxShadow: isDark
                                ? '0 24px 64px rgba(0,0,0,0.55)'
                                : '0 24px 64px rgba(15,118,110,0.18)',
                        } as any,
                    ],
                ]}
            >
            <KeyboardAvoidingView style={[styles.container, { backgroundColor: isDesktop ? c.surface : c.bg }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            {!isDesktop && (
                <ImageBackground
                    source={topHeaderBg}
                    style={[styles.headerBg, { paddingTop: insets.top + 8 }]}
                    imageStyle={{ opacity: isDark ? 0.15 : 0.4, transform: [{ scale: 1.1 }] }}
                >
                    <View style={styles.mobileHeaderRow}>
                        <TouchableOpacity onPress={() => navigation.goBack()} style={[styles.circleActionBtn, { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : '#ffffff', borderWidth: 1, borderColor: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.05)' }]}>
                            <ArrowLeft size={18} color={isDark ? "#ffffff" : "#000000"} weight="bold" />
                        </TouchableOpacity>
                        <Text style={[styles.title, { color: isDark ? '#ffffff' : '#000000', flex: 1, textAlign: 'center' }]} numberOfLines={1}>Submit Assignment</Text>
                        <View style={{ width: 38 }} />
                    </View>
                </ImageBackground>
            )}

            {isDesktop && (
                <View style={[styles.topBar, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderBottomColor: headerBorder }]}>
                    <View style={styles.topBarInner}>
                        <View style={styles.topBarRow}>
                            <View style={styles.topBarBreadcrumbRow}>
                                <Text style={[styles.topBarBreadcrumbText, { color: c.onSurfaceVariant }]} numberOfLines={1}>{classLabel}</Text>
                                <CaretRight size={10} color={c.onSurfaceVariant} weight="bold" />
                                <TouchableOpacity activeOpacity={0.7} onPress={() => openClassTab('assignments')}>
                                    <Text style={[styles.topBarBreadcrumbText, { color: c.onSurfaceVariant }]}>Assignments</Text>
                                </TouchableOpacity>
                                <CaretRight size={10} color={c.onSurfaceVariant} weight="bold" />
                                <Text style={[styles.topBarBreadcrumbText, styles.topBarBreadcrumbActive, { color: c.primary }]} numberOfLines={1}>
                                    {showSubmitted ? 'Submission' : 'Submit Assignment'}
                                </Text>
                            </View>

                            <View style={styles.topBarActions}>
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={() => navigation.navigate('Notifications')}
                                    style={[styles.topBarIconBtn, { backgroundColor: headerSurface, borderColor: headerBorder }]}
                                >
                                    <Bell size={18} color={c.onSurface} weight="duotone" />
                                    {unreadCount > 0 && (
                                        <View style={[styles.topBarBellDot, { borderColor: isDark ? c.surface : '#ffffff' }]} />
                                    )}
                                </TouchableOpacity>

                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    accessibilityRole="button"
                                    accessibilityLabel="Open profile"
                                    onPress={() => navigation.navigate('Profile')}
                                    style={[styles.topBarProfileChip, { backgroundColor: headerSurface, borderColor: headerBorder }]}
                                >
                                    <SelauraAvatar index={user?.avatar ?? 4} size={32} />
                                    <View style={{ minWidth: 0 }}>
                                        <Text style={[styles.topBarProfileName, { color: c.onSurface }]} numberOfLines={1}>
                                            {displayName}
                                        </Text>
                                        <Text style={[styles.topBarProfileRole, { color: c.onSurfaceVariant }]}>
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

            <PageScroll {...pageScrollProps}>
                <View style={isDesktop ? styles.desktopScroll : undefined}>
                {isDesktop && (
                    <View style={styles.desktopHeader}>
                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => navigation.goBack()}
                            style={[styles.desktopBackBtn, { backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF', borderColor: c.outlineVariant }]}
                        >
                            <ArrowLeft size={15} color={c.onSurface} weight="bold" />
                            <Text style={[styles.desktopBackText, { color: c.onSurface }]}>Back</Text>
                        </TouchableOpacity>

                        <View style={styles.desktopHeaderCopy}>
                            <View style={[styles.desktopHeaderIcon, { backgroundColor: isDark ? 'rgba(13,148,136,0.18)' : 'rgba(30,140,129,0.1)' }]}>
                                {showSubmitted
                                    ? <CheckCircle size={24} color={c.primary} weight="bold" />
                                    : <Upload size={24} color={c.primary} weight="bold" />}
                            </View>
                            <View style={{ flex: 1, minWidth: 0 }}>
                                <Text style={[styles.desktopTitle, { color: c.onSurface }]} numberOfLines={1}>
                                    {showSubmitted ? 'Your Submission' : 'Submit Assignment'}
                                </Text>
                                <Text style={[styles.desktopSubtitle, { color: c.onSurfaceVariant }]} numberOfLines={1}>
                                    {assignment?.title || title || 'Assignment'} · {classLabel}
                                </Text>
                            </View>
                        </View>
                    </View>
                )}

                {loading ? (
                    <ActivityIndicator size="small" color={c.primary} style={{ marginVertical: spacing.lg }} />
                ) : (
                    <View style={[styles.contentCard, neuSilkyRaised(isDark, isDesktop ? 24 : 20), { backgroundColor: isDark ? c.surface : isDesktop ? '#F8FAFC' : '#ffffff' }, isDesktop && styles.desktopCard]}>
                        <View style={isDesktop ? styles.contentColumns : undefined}>
                            <MainColumn
                                style={isDesktop ? styles.contentMain : undefined}
                                {...columnScrollProps}
                            >
                                <Text style={[styles.sectionTitle, { color: c.onSurface }]}>Assignment details</Text>
                                <Text style={[styles.detailsTitle, { color: c.onSurface }]} numberOfLines={2}>
                                    {assignment?.title || title || 'Assignment'}
                                </Text>
                                {assignment?.description ? (
                                    <Text style={[styles.detailsDesc, { color: c.onSurfaceVariant }]}>{assignment.description}</Text>
                                ) : null}

                                <View style={styles.metaRow}>
                                    <View style={[styles.metaChip, neuInset(isDark, 10)]}>
                                        <Clock size={14} color={c.secondary} weight="duotone" />
                                        <Text style={[styles.metaChipText, { color: c.onSurfaceVariant }]}>{dueLabel}</Text>
                                    </View>
                                    <View style={[styles.metaChip, neuInset(isDark, 10)]}>
                                        <CheckCircle size={14} color={c.primary} weight="duotone" />
                                        <Text style={[styles.metaChipText, { color: c.primary }]}>Max score: {maxScore}</Text>
                                    </View>
                                    <View style={[styles.metaChip, neuInset(isDark, 10)]}>
                                        <FileText size={14} color={c.secondary} weight="duotone" />
                                        <Text style={[styles.metaChipText, { color: c.onSurfaceVariant }]}>{typeLabel}</Text>
                                    </View>
                                </View>

                                {assignment?.assignment_attachments?.length > 0 && (
                                    <View style={{ marginTop: spacing.lg }}>
                                        <Text style={[styles.subLabel, { color: c.secondary }]}>Reference materials</Text>
                                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm, paddingVertical: 2 }}>
                                            {assignment.assignment_attachments.map((att: any, index: number) => (
                                                <View key={att.id} style={[styles.attachChip, neuInset(isDark, 14)]}>
                                                    <TouchableOpacity
                                                        activeOpacity={0.75}
                                                        onPress={() => handleOpenAttachment(att.file_url, att.file_name, att.file_type)}
                                                        style={styles.attachChipOpen}
                                                    >
                                                        <FileText size={16} color={c.primary} weight="duotone" />
                                                        <Text style={[styles.attachChipText, { color: c.onSurface }]} numberOfLines={1}>
                                                            {att.file_name}
                                                        </Text>
                                                    </TouchableOpacity>
                                                    <TouchableOpacity
                                                        accessibilityLabel={`Download ${att.file_name}`}
                                                        activeOpacity={0.75}
                                                        onPress={() => handleDownloadReference(att.file_url, att.file_name, index, assignment.assignment_attachments.length)}
                                                        style={styles.attachDownloadBtn}
                                                    >
                                                        <DownloadSimple size={16} color={c.primary} weight="bold" />
                                                    </TouchableOpacity>
                                                </View>
                                            ))}
                                        </ScrollView>
                                    </View>
                                )}
                            </MainColumn>

                            {isDesktop ? (
                                <View style={[styles.verticalDivider, { backgroundColor: c.outlineVariant }]} />
                            ) : (
                                <View style={[styles.horizontalDivider, { backgroundColor: c.outlineVariant }]} />
                            )}

                            <SideColumn
                                style={isDesktop ? styles.contentSide : undefined}
                                {...columnScrollProps}
                            >
                                {showSubmitted ? (
                                    <>
                                        <View style={styles.submissionHeaderRow}>
                                            <Text style={[styles.sectionTitle, { color: c.onSurface }]}>Your submission</Text>
                                            <View style={[styles.statusPill, { backgroundColor: statusBg }]}>
                                                <Text style={[styles.statusPillText, { color: statusColor }]}>{statusLabel}</Text>
                                            </View>
                                        </View>

                                        {submission?.submitted_at && (
                                            <View style={[styles.submittedChip, neuInset(isDark, 10)]}>
                                                <Clock size={14} color={c.secondary} weight="duotone" />
                                                <Text style={[styles.submittedChipText, { color: c.onSurfaceVariant }]}>
                                                    Submitted {new Date(submission.submitted_at).toLocaleString(undefined, {
                                                        year: 'numeric',
                                                        month: 'short',
                                                        day: 'numeric',
                                                        hour: '2-digit',
                                                        minute: '2-digit',
                                                    })}
                                                </Text>
                                            </View>
                                        )}

                                        {notes ? (
                                            <View style={[styles.notesBox, neuInset(isDark, 12)]}>
                                                <View style={styles.boxHeader}>
                                                    <NotePencil size={14} color={c.secondary} weight="duotone" />
                                                    <Text style={[styles.subLabel, { color: c.secondary }]}>Your notes</Text>
                                                </View>
                                                <Text style={[styles.notesText, { color: c.onSurface }]}>{notes}</Text>
                                            </View>
                                        ) : null}

                                        {files.length > 0 && (
                                            <View style={styles.fileList}>
                                                <Text style={[styles.subLabel, { color: c.secondary }]}>Uploaded files</Text>
                                                {files.map((file, index) => (
                                                    <View key={`${file.name}-${index}`} style={[styles.fileItem, neuInset(isDark, 14)]}>
                                                        <FileText size={20} color={c.primary} weight="duotone" />
                                                        <View style={styles.fileInfo}>
                                                            <Text style={[styles.fileName, { color: c.onSurface }]} numberOfLines={1}>{file.name}</Text>
                                                            <Text style={[styles.fileSize, { color: c.secondary }]}>{formatFileSize(file.size)}</Text>
                                                        </View>
                                                        {file.uploadedUrl && (
                                                            <TouchableOpacity
                                                                onPress={() => handleOpenAttachment(file.uploadedUrl!, file.name, file.mimeType)}
                                                                style={[styles.openFileBtn, { backgroundColor: isDark ? 'rgba(30,140,129,0.15)' : 'rgba(13,148,136,0.1)' }]}
                                                            >
                                                                <ArrowSquareOut size={14} color={c.primary} weight="bold" />
                                                                <Text style={[styles.openFileText, { color: c.primary }]}>Open</Text>
                                                            </TouchableOpacity>
                                                        )}
                                                    </View>
                                                ))}
                                            </View>
                                        )}

                                        {submission?.teacher_comment ? (
                                            <View style={[styles.feedbackBox, {
                                                backgroundColor: isDark ? 'rgba(16,185,129,0.08)' : 'rgba(16,185,129,0.05)',
                                                borderColor: isDark ? 'rgba(16,185,129,0.15)' : 'rgba(16,185,129,0.1)',
                                            }]}>
                                                <Text style={[styles.subLabel, { color: c.success }]}>Teacher feedback</Text>
                                                <Text style={[styles.feedbackText, { color: c.onSurface }]}>"{submission.teacher_comment}"</Text>
                                            </View>
                                        ) : null}

                                        <TouchableOpacity
                                            activeOpacity={0.85}
                                            onPress={() => setIsResubmitting(true)}
                                            style={[styles.primaryBtn, neuRaised(isDark, 20), { backgroundColor: c.primary, marginTop: spacing.lg }]}
                                        >
                                            <Text style={styles.primaryBtnText}>Edit Submission</Text>
                                        </TouchableOpacity>
                                    </>
                                ) : (
                                    <>
                                        <Text style={[styles.sectionTitle, { color: c.onSurface }]}>Your submission</Text>

                                        {isResubmitting && assignment?.submission && (
                                            <View style={[styles.resubmitWarning, {
                                                backgroundColor: isDark ? 'rgba(239,68,68,0.15)' : 'rgba(239,68,68,0.1)',
                                            }]}>
                                                <Text style={[styles.resubmitWarningText, { color: c.error }]}>
                                                    You can edit this submission {remainingEdits} more {remainingEdits === 1 ? 'time' : 'times'}.
                                                </Text>
                                            </View>
                                        )}

                                        <View style={[styles.sectionHeader, { borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)' }]}>
                                            <View style={[styles.sectionIcon, { backgroundColor: isDark ? 'rgba(30,140,129,0.15)' : 'rgba(13,148,136,0.1)' }]}>
                                                <NotePencil size={18} color={c.primary} weight="duotone" />
                                            </View>
                                            <View style={{ flex: 1 }}>
                                                <Text style={[styles.sectionTitle, { color: c.onSurface }]}>Notes</Text>
                                                <Text style={[styles.sectionHint, { color: c.onSurfaceVariant }]}>Add an optional explanation to your teacher.</Text>
                                            </View>
                                        </View>

                                        <TextInput
                                            placeholder="Write your notes here..."
                                            placeholderTextColor={c.secondary}
                                            value={notes}
                                            onChangeText={setNotes}
                                            multiline
                                            numberOfLines={4}
                                            style={[styles.notesInput, {
                                                color: c.onSurface,
                                                backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
                                                borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)',
                                            }]}
                                        />
                                        {notes.trim() ? (
                                            <Text style={[styles.charCount, { color: c.onSurfaceVariant }]}>{notes.trim().length} characters</Text>
                                        ) : null}

                                        <View style={[styles.sectionHeader, { borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)', marginTop: spacing.sm }]}>
                                            <View style={[styles.sectionIcon, { backgroundColor: isDark ? 'rgba(30,140,129,0.15)' : 'rgba(13,148,136,0.1)' }]}>
                                                <Files size={18} color={c.primary} weight="duotone" />
                                            </View>
                                            <View style={{ flex: 1 }}>
                                                <Text style={[styles.sectionTitle, { color: c.onSurface }]}>Attachments</Text>
                                                <Text style={[styles.sectionHint, { color: c.onSurfaceVariant }]}>PDF, DOC, or image files.</Text>
                                            </View>
                                        </View>

                                        {files.length > 0 && (
                                            <View style={styles.fileList}>
                                                {files.map((file, index) => (
                                                    <View key={`${file.name}-${index}`} style={[styles.fileItem, {
                                                        borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)',
                                                        backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                                                    }]}>
                                                        <View style={[styles.fileTypeBox, { backgroundColor: isDark ? 'rgba(30,140,129,0.15)' : 'rgba(13,148,136,0.1)' }]}>
                                                            <FileText size={18} color={c.primary} weight="duotone" />
                                                        </View>
                                                        <View style={styles.fileInfo}>
                                                            <Text style={[styles.fileName, { color: c.onSurface }]} numberOfLines={1}>{file.name}</Text>
                                                            <Text style={[styles.fileSize, { color: c.secondary }]}>{formatFileSize(file.size)}</Text>
                                                        </View>
                                                        <TouchableOpacity onPress={() => removeFile(index)} style={[styles.removeBtn, { backgroundColor: isDark ? 'rgba(239,68,68,0.1)' : 'rgba(239,68,68,0.05)' }]}>
                                                            <X size={14} color={c.error} weight="bold" />
                                                        </TouchableOpacity>
                                                    </View>
                                                ))}
                                            </View>
                                        )}

                                        <TouchableOpacity
                                            style={[styles.uploadBox, { borderColor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(13,148,136,0.25)' }]}
                                            onPress={handlePickDocuments}
                                        >
                                            <View style={[styles.uploadIconWrap, { backgroundColor: isDark ? 'rgba(30,140,129,0.15)' : 'rgba(13,148,136,0.1)' }]}>
                                                <Upload size={22} color={c.primary} />
                                            </View>
                                            <View style={{ flex: 1, minWidth: 0 }}>
                                                <Text style={[styles.uploadText, { color: c.onSurface }]}>Add files</Text>
                                                <Text style={[styles.uploadHint, { color: c.onSurfaceVariant }]}>PDF, DOC, images · up to 50 MB</Text>
                                            </View>
                                        </TouchableOpacity>

                                        <TouchableOpacity
                                            activeOpacity={0.85}
                                            disabled={files.length === 0 && !notes.trim()}
                                            onPress={handleSubmit}
                                            style={[
                                                styles.primaryBtn,
                                                neuRaised(isDark, 20),
                                                { marginTop: spacing.lg },
                                                (files.length === 0 && !notes.trim())
                                                    ? { backgroundColor: c.secondary, opacity: 0.6 }
                                                    : { backgroundColor: c.primary },
                                            ]}
                                        >
                                            {uploading ? (
                                                <ActivityIndicator size="small" color="#fff" />
                                            ) : (
                                                <Text style={styles.primaryBtnText}>
                                                    {files.length === 0 && !notes.trim() ? 'Add files or notes to submit' : 'Submit Assignment'}
                                                </Text>
                                            )}
                                        </TouchableOpacity>

                                        {!showSubmitted && (
                                            <TouchableOpacity
                                                activeOpacity={0.8}
                                                disabled={uploading || (files.length === 0 && !notes.trim())}
                                                onPress={handleSaveDraft}
                                                style={[
                                                    styles.secondaryBtn,
                                                    {
                                                        borderColor: c.primary,
                                                        marginTop: spacing.sm,
                                                        flexDirection: 'row',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        gap: 6,
                                                        opacity: (files.length === 0 && !notes.trim()) ? 0.5 : 1,
                                                    },
                                                ]}
                                            >
                                                <NotePencil size={16} color={c.primary} />
                                                <Text style={[styles.secondaryBtnText, { color: c.primary }]}>Save as Draft</Text>
                                            </TouchableOpacity>
                                        )}

                                        {isResubmitting && (
                                            <TouchableOpacity
                                                activeOpacity={0.8}
                                                disabled={uploading}
                                                onPress={() => setIsResubmitting(false)}
                                                style={[styles.secondaryBtn, { borderColor: c.outlineVariant }]}
                                            >
                                                <Text style={[styles.secondaryBtnText, { color: c.onSurfaceVariant }]}>Cancel edit</Text>
                                            </TouchableOpacity>
                                        )}
                                    </>
                                )}
                            </SideColumn>
                        </View>
                    </View>
                )}
                </View>
            </PageScroll>

            <Modal visible={!!previewFile} transparent animationType="fade" onRequestClose={() => setPreviewFile(null)}>
                <TouchableOpacity activeOpacity={1} onPress={() => setPreviewFile(null)} style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                    <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.45)' }]} />
                    {previewFile && (
                        <View style={{ width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center', position: 'relative' }}>
                            <Image source={{ uri: previewFile.url }} style={{ width: '90%', height: '80%' }} resizeMode="contain" />
                            <TouchableOpacity accessibilityLabel="Close preview" onPress={() => setPreviewFile(null)} style={{ position: 'absolute', top: 48, right: 24, width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' }}>
                                <X size={20} color="#fff" weight="bold" />
                            </TouchableOpacity>
                        </View>
                    )}
                </TouchableOpacity>
            </Modal>
            </KeyboardAvoidingView>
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
    scroll: { padding: spacing.lg, paddingBottom: spacing['3xl'] + 60 },
    desktopScroll: {
        flex: 1,
        minHeight: 0,
        width: '100%',
        maxWidth: 1440,
        alignSelf: 'center',
        paddingHorizontal: spacing['2xl'],
        paddingTop: spacing.xl,
        paddingBottom: spacing.xl,
    },
    headerBg: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, overflow: 'hidden' },
    mobileHeaderRow: { flexDirection: 'row', alignItems: 'center', width: '100%' },
    circleActionBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
    title: { fontSize: 24, fontFamily: 'Outfit-Bold' },

    topBar: { borderBottomWidth: 1 },
    topBarInner: {
        width: '100%',
        paddingHorizontal: spacing['2xl'],
        paddingTop: spacing['2xl'],
        paddingBottom: spacing.xl,
    },
    topBarRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: spacing.lg,
    },
    topBarBreadcrumbRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 6,
        flexShrink: 1,
    },
    topBarBreadcrumbText: { fontSize: 11, fontFamily: 'Outfit-Medium', letterSpacing: 0.3 },
    topBarBreadcrumbActive: { fontFamily: 'Outfit-Bold' },
    topBarActions: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: spacing.sm,
    },
    topBarIconBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },
    topBarBellDot: {
        position: 'absolute',
        top: 9,
        right: 10,
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: '#EF4444',
        borderWidth: 1.5,
    },
    topBarProfileChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingLeft: 4,
        paddingRight: spacing.md,
        paddingVertical: 4,
        borderRadius: 999,
        borderWidth: 1,
        maxWidth: 220,
    },
    topBarProfileName: { fontSize: 13, fontFamily: 'Outfit-Bold' },
    topBarProfileRole: { fontSize: 11, fontFamily: 'Outfit-Medium' },

    desktopHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: spacing.lg,
        marginBottom: spacing.xl,
    },
    desktopBackBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingHorizontal: spacing.lg,
        paddingVertical: 10,
        borderRadius: 12,
        borderWidth: 1,
    },
    desktopBackText: { fontSize: 14, fontFamily: 'Outfit-Bold' },
    desktopHeaderCopy: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        flex: 1,
        minWidth: 280,
    },
    desktopHeaderIcon: {
        width: 52,
        height: 52,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    desktopTitle: {
        fontSize: 30,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.6,
        lineHeight: 36,
    },
    desktopSubtitle: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
        lineHeight: 17,
        marginTop: 3,
    },

    contentCard: {
        padding: spacing.lg,
        borderRadius: 24,
        overflow: 'hidden',
    },
    desktopCard: {
        flex: 1,
        minHeight: 0,
    },
    contentColumns: {
        flex: 1,
        minHeight: 0,
        flexDirection: 'row',
        alignItems: 'stretch',
    },
    contentMain: { flex: 1.5, minWidth: 0, minHeight: 0 },
    contentSide: { flex: 1, minWidth: 0, minHeight: 0 },
    columnScrollContent: { paddingRight: spacing.md, paddingBottom: spacing.lg },
    verticalDivider: {
        width: 1,
        alignSelf: 'stretch',
        marginHorizontal: spacing.xl,
    },
    horizontalDivider: {
        height: 1,
        marginVertical: spacing.lg,
    },

    sectionTitle: { fontSize: 15, fontFamily: 'Outfit-Bold' },
    sectionHint: { fontSize: 11, fontFamily: 'Outfit-Medium', marginTop: 2 },
    subLabel: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
        textTransform: 'uppercase',
        letterSpacing: 0.4,
        marginBottom: spacing.sm,
    },
    detailsTitle: { fontSize: 20, fontFamily: 'Outfit-ExtraBold', lineHeight: 26, marginTop: spacing.xs },
    detailsDesc: { fontSize: 13, fontFamily: 'Outfit-Regular', lineHeight: 20, marginTop: spacing.sm },
    metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
    metaChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 10,
    },
    metaChipText: { fontSize: 12, fontFamily: 'Outfit-Medium' },
    attachChip: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.md,
        borderRadius: 14,
        borderWidth: 1,
        gap: spacing.sm,
        maxWidth: 240,
    },
    attachChipText: { fontSize: 13, flexShrink: 1, fontFamily: 'Outfit-Bold' },
    attachChipOpen: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexShrink: 1 },
    attachDownloadBtn: { padding: 2 },

    submissionHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.sm,
        flexWrap: 'wrap',
        marginBottom: spacing.md,
    },
    statusPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
    statusPillText: { fontFamily: 'Outfit-Bold', fontSize: 12 },
    submittedChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 12,
        paddingVertical: 9,
        alignSelf: 'flex-start',
        marginBottom: spacing.md,
    },
    submittedChipText: { fontSize: 12, fontFamily: 'Outfit-Medium' },
    notesBox: { padding: spacing.md, marginBottom: spacing.md },
    boxHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: spacing.sm },
    notesText: { fontFamily: 'Outfit-Medium', lineHeight: 19 },
    fileList: { marginBottom: spacing.md },
    fileItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: spacing.sm,
        borderRadius: 12,
        borderWidth: 1,
        marginBottom: spacing.xs,
        gap: spacing.sm,
    },
    fileInfo: { flex: 1, minWidth: 0 },
    fileName: { fontSize: 13, fontFamily: 'Outfit-Bold' },
    fileSize: { fontSize: 11, marginTop: 1 },
    openFileBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 10,
    },
    openFileText: { fontSize: 12, fontFamily: 'Outfit-Bold' },
    feedbackBox: {
        padding: spacing.md,
        borderRadius: 12,
        borderWidth: 1,
        marginBottom: spacing.sm,
    },
    feedbackText: { fontFamily: 'Outfit-Medium', fontStyle: 'italic', lineHeight: 18 },

    resubmitWarning: { marginBottom: spacing.md, padding: spacing.sm, borderRadius: 12 },
    resubmitWarningText: { fontFamily: 'Outfit-Medium', fontSize: 13, textAlign: 'center' },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingBottom: spacing.sm,
        borderBottomWidth: 1,
        marginTop: spacing.sm,
    },
    sectionIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    notesInput: {
        borderRadius: 12,
        borderWidth: 1,
        padding: spacing.md,
        minHeight: 110,
        fontSize: 13,
        fontFamily: 'Outfit-Regular',
        textAlignVertical: 'top',
        lineHeight: 19,
        marginTop: spacing.sm,
    },
    charCount: { fontSize: 11, fontFamily: 'Outfit-Medium', marginTop: spacing.xs },
    fileTypeBox: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    removeBtn: { padding: spacing.xs },
    uploadBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: spacing.md,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderRadius: 16,
        marginTop: spacing.sm,
    },
    uploadIconWrap: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    uploadText: { fontSize: 13, fontFamily: 'Outfit-Bold' },
    uploadHint: { fontSize: 11, fontFamily: 'Outfit-Medium', marginTop: 2 },
    primaryBtn: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 15,
        borderRadius: 16,
    },
    primaryBtnText: { fontSize: 15, fontFamily: 'Outfit-Bold', color: '#fff' },
    secondaryBtn: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 12,
        borderRadius: 14,
        borderWidth: 1,
        marginTop: spacing.sm,
    },
    secondaryBtnText: { fontSize: 13, fontFamily: 'Outfit-Bold' },
});
