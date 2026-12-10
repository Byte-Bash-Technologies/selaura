import React, { useEffect, useState, useCallback } from 'react';
import {
    View, Text, StyleSheet, FlatList, TouchableOpacity, Alert, Platform, TextInput, Modal, KeyboardAvoidingView,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as WebBrowser from 'expo-web-browser';
import { formatDistanceToNow } from 'date-fns';
import { useTheme } from '../../../theme/ThemeContext';
import { useAuthStore } from '../../../stores/authStore';
import { useUIStore } from '../../../stores/uiStore';
import { resourceService } from '../../../services/dataService';
import { usePolling } from '../../../hooks/usePolling';
import { useNetworkStatus } from '../../../hooks/useNetworkStatus';
import { useResponsiveLayout } from '../../../hooks/useResponsiveLayout';
import { Card } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { LoadingView, ErrorView, EmptyView } from '../../../components/ui/StateViews';
import { spacing, borderRadius } from '../../../theme/tokens';
import { Resource } from '../../../types';
import { FileDown, Pin, Upload, FileText, Download, Trash, Wifi, WifiOff, Pencil, X, ArrowUpDown } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';

type SortMode = 'newest' | 'name' | 'size';

interface UploadItem {
    name: string;
    uri: string;
    type: string;
    size?: number;
    progress: number;
    status: 'pending' | 'uploading' | 'done' | 'error';
    error?: string;
}

interface ResourcesTabProps {
    classId: string;
}

export const ResourcesTab: React.FC<ResourcesTabProps> = ({ classId }) => {
    const { colors } = useTheme();
    const { isDesktop } = useResponsiveLayout();
    const { user } = useAuthStore();
    const { showAlert } = useUIStore();
    const [resources, setResources] = useState<Resource[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [sortBy, setSortBy] = useState<SortMode>('newest');
    const [showSortPicker, setShowSortPicker] = useState(false);

    // Drives the Live/Offline banner. Previously this reflected the socket's
    // connection state; the equivalent signal now is whether the device has
    // connectivity, since updates arrive by polling.
    const { isConnected } = useNetworkStatus();
    const isLive = isConnected !== false;

    const [uploadQueue, setUploadQueue] = useState<UploadItem[]>([]);
    const [uploading, setUploading] = useState(false);

    const [renameTarget, setRenameTarget] = useState<Resource | null>(null);
    const [renameText, setRenameText] = useState('');
    const [renaming, setRenaming] = useState(false);

    const isTeacher = user?.role === 'teacher' || user?.role === 'admin' || user?.role === 'institution';

    const sortResources = useCallback((list: Resource[], mode: SortMode) => {
        const copy = [...list];
        switch (mode) {
            case 'newest':
                return copy.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
            case 'name':
                return copy.sort((a, b) => a.name.localeCompare(b.name));
            case 'size':
                return copy.sort((a, b) => (b.file_size || 0) - (a.file_size || 0));
        }
    }, []);

    const loadResources = async () => {
        if (!classId) {
            showAlert('Invalid class', 'error');
            setLoading(false);
            setRefreshing(false);
            return;
        }
        try {
            const data = await resourceService.list(classId);
            if (!Array.isArray(data)) {
                console.warn('ResourcesTab: resourceService.list returned non-array', typeof data);
                showAlert('Unexpected response from server', 'error');
                return;
            }
            const sorted = sortResources(data, sortBy);
            setResources(sorted);
        } catch (err: any) {
            const msg = err?.response?.data?.message || err?.message || 'Failed to load resources';
            console.warn('ResourcesTab load error:', msg, err?.response?.status);
            showAlert(msg, 'error');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        loadResources();
    }, [classId, sortBy]);

    // Resource changes are picked up by polling the list.
    //
    // The old `newResource` / `resourceDeleted` socket listeners never fired:
    // the backend emitted no such events, so additions and deletions only
    // appeared on a manual refresh. This poll is what actually keeps the list
    // current.
    usePolling(
        async () => {
            if (!classId) return;
            const data = await resourceService.list(classId);
            if (!Array.isArray(data)) {
                console.warn('ResourcesTab: resourceService.list returned non-array', typeof data);
                return;
            }
            // Deliberately not gated on `data.length`: an empty list is a real
            // state, and skipping it would leave a deleted last resource on
            // screen forever.
            setResources(sortResources(data, sortBy));
        },
        15_000,
        !!classId,
    );

    const pickFiles = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: '*/*',
                copyToCacheDirectory: true,
                multiple: true,
            });

            if (result.canceled || !result.assets || result.assets.length === 0) return;

            const newItems: UploadItem[] = result.assets.map(f => ({
                name: f.name,
                uri: f.uri,
                type: f.mimeType || 'application/octet-stream',
                size: f.size,
                progress: 0,
                status: 'pending' as const,
            }));

            setUploadQueue(prev => [...prev, ...newItems]);
        } catch (err) {
            console.warn('pickFiles error:', err);
        }
    };

    const startUploadQueue = async () => {
        if (uploading || uploadQueue.length === 0) return;
        setUploading(true);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

        for (let i = 0; i < uploadQueue.length; i++) {
            const item = uploadQueue[i];
            if (item.status === 'done') continue;

            setUploadQueue(prev => prev.map((it, idx) =>
                idx === i ? { ...it, status: 'uploading', progress: 0 } : it
            ));

            try {
                await resourceService.uploadWithProgress(
                    classId,
                    { uri: item.uri, name: item.name, type: item.type, size: item.size },
                    (pct) => {
                        setUploadQueue(prev => prev.map((it, idx) =>
                            idx === i ? { ...it, progress: pct } : it
                        ));
                    },
                );
                setUploadQueue(prev => prev.map((it, idx) =>
                    idx === i ? { ...it, status: 'done', progress: 100 } : it
                ));
            } catch (err: any) {
                const msg = err?.response?.data?.message || err?.message || 'Upload failed';
                setUploadQueue(prev => prev.map((it, idx) =>
                    idx === i ? { ...it, status: 'error', error: msg } : it
                ));
            }
        }

        setUploading(false);
        loadResources();
        showAlert('Upload complete!', 'success');
    };

    const clearUploadQueue = () => setUploadQueue([]);
    const removeUploadItem = (index: number) => {
        setUploadQueue(prev => prev.filter((_, i) => i !== index));
    };

    const handleDelete = (resource: Resource) => {
        Alert.alert('Delete Resource', `Delete "${resource.name}"?`, [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete',
                style: 'destructive',
                onPress: async () => {
                    try {
                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                        await resourceService.delete(resource.id);
                        setResources(prev => prev.filter(r => r.id !== resource.id));
                        showAlert('Resource deleted', 'success');
                    } catch (err) {
                        showAlert('Failed to delete resource', 'error');
                    }
                },
            },
        ]);
    };

    const handleRename = async () => {
        if (!renameTarget || !renameText.trim()) return;
        setRenaming(true);
        try {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            await resourceService.rename(renameTarget.id, renameText.trim());
            setResources(prev => prev.map(r =>
                r.id === renameTarget.id ? { ...r, name: renameText.trim() } : r
            ));
            showAlert('Resource renamed', 'success');
            setRenameTarget(null);
            setRenameText('');
        } catch (err) {
            showAlert('Failed to rename resource', 'error');
        } finally {
            setRenaming(false);
        }
    };

    const handleDownload = async (resource: Resource) => {
        try {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            const res = await resourceService.download(classId, resource.id);
            if (res && res.url) {
                await WebBrowser.openBrowserAsync(res.url);
            } else {
                await WebBrowser.openBrowserAsync(resource.file_url);
            }
        } catch (err) {
            try {
                await WebBrowser.openBrowserAsync(resource.file_url);
            } catch (inner) {
                showAlert('Could not open file link', 'error');
            }
        }
    };

    const handlePin = async (resource: Resource) => {
        try {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            if (resource.is_pinned) {
                await resourceService.unpin(classId, resource.id);
            } else {
                await resourceService.pin(classId, resource.id);
            }
            showAlert(resource.is_pinned ? 'Unpinned' : 'Pinned', 'success');
            loadResources();
        } catch (err) {
            showAlert('Failed to update pin', 'error');
        }
    };

    const formatSize = (bytes: number) => {
        if (!bytes) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    };

    const relativeDate = (dateStr: string) => {
        try {
            return formatDistanceToNow(new Date(dateStr), { addSuffix: true });
        } catch {
            return dateStr;
        }
    };

    const sortOptions: { key: SortMode; label: string }[] = [
        { key: 'newest', label: 'Newest' },
        { key: 'name', label: 'Name A-Z' },
        { key: 'size', label: 'Largest' },
    ];

    const renderResource = ({ item }: { item: Resource }) => {
        return (
            <Card style={[styles.resourceCard, isDesktop && styles.resourceCardDesktop]}>
                <TouchableOpacity
                    style={styles.resourceMain}
                    onPress={() => handleDownload(item)}
                    onLongPress={() => {
                        if (isTeacher) {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                            Alert.alert(item.name, undefined, [
                                { text: 'Download', onPress: () => handleDownload(item) },
                                { text: 'Rename', onPress: () => { setRenameTarget(item); setRenameText(item.name); } },
                                { text: item.is_pinned ? 'Unpin' : 'Pin', onPress: () => handlePin(item) },
                                { text: 'Delete', style: 'destructive', onPress: () => handleDelete(item) },
                                { text: 'Cancel', style: 'cancel' },
                            ]);
                        }
                    }}
                >
                    <View style={[styles.iconWrapper, { backgroundColor: colors.brand + '10' }]}>
                        <FileText size={24} color={colors.brand} />
                    </View>
                    <View style={styles.resourceInfo}>
                        <Text style={[styles.resourceName, { color: colors.textPrimary }]} numberOfLines={1}>
                            {item.is_pinned ? '📌 ' : ''}{item.name}
                        </Text>
                        <Text style={[styles.resMetadata, { color: colors.textMuted }]}>
                            {formatSize(item.file_size)} • {relativeDate(item.created_at)}
                        </Text>
                    </View>
                </TouchableOpacity>
                <View style={styles.resourceActions}>
                    <TouchableOpacity onPress={() => handleDownload(item)} style={styles.actionBtn}>
                        <Download size={18} color={colors.brand} />
                    </TouchableOpacity>
                    {isTeacher && (
                        <TouchableOpacity onPress={() => handlePin(item)} style={styles.actionBtn}>
                            <Pin size={18} color={item.is_pinned ? colors.brand : colors.textMuted} fill={item.is_pinned ? colors.brand : 'none'} />
                        </TouchableOpacity>
                    )}
                </View>
            </Card>
        );
    };

    const renderUploadQueue = () => {
        if (uploadQueue.length === 0) return null;
        const done = uploadQueue.filter(i => i.status === 'done').length;
        return (
            <View style={[styles.uploadQueueCard, { backgroundColor: colors.tertiaryBg, borderColor: colors.border }]}>
                <View style={styles.uploadQueueHeader}>
                    <Text style={[styles.uploadQueueTitle, { color: colors.textPrimary }]}>
                        Uploading {done}/{uploadQueue.length}
                    </Text>
                    {!uploading && (
                        <TouchableOpacity onPress={clearUploadQueue}>
                            <X size={18} color={colors.textMuted} />
                        </TouchableOpacity>
                    )}
                </View>
                {uploadQueue.map((item, idx) => (
                    <View key={idx} style={styles.uploadQueueItem}>
                        <View style={styles.uploadQueueInfo}>
                            <Text style={[styles.uploadQueueName, { color: colors.textPrimary }]} numberOfLines={1}>
                                {item.name}
                            </Text>
                            <Text style={[styles.uploadQueueStatus, {
                                color: item.status === 'done' ? colors.success
                                    : item.status === 'error' ? colors.error
                                        : colors.textMuted
                            }]}>
                                {item.status === 'pending' ? 'Waiting...'
                                    : item.status === 'uploading' ? `${item.progress}%`
                                        : item.status === 'done' ? 'Complete'
                                            : item.error || 'Error'}
                            </Text>
                        </View>
                        {item.status === 'uploading' && (
                            <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
                                <View style={[styles.progressFill, {
                                    width: `${item.progress}%`,
                                    backgroundColor: colors.brand,
                                }]} />
                            </View>
                        )}
                        {item.status === 'pending' && !uploading && (
                            <TouchableOpacity onPress={() => removeUploadItem(idx)}>
                                <X size={16} color={colors.error} />
                            </TouchableOpacity>
                        )}
                    </View>
                ))}
                {!uploading && uploadQueue.some(i => i.status === 'pending') && (
                    <Button title={`Upload ${uploadQueue.filter(i => i.status === 'pending').length} files`} onPress={startUploadQueue} fullWidth />
                )}
            </View>
        );
    };

    if (loading) return <LoadingView message="Loading resources..." />;

    return (
        <View style={styles.container}>
            <View style={[styles.connBanner, { backgroundColor: isLive ? colors.success + '20' : colors.warning + '20', borderColor: isLive ? colors.success : colors.warning }]}>
                {isLive ? <Wifi size={14} color={colors.success} /> : <WifiOff size={14} color={colors.warning} />}
                <Text style={[styles.connText, { color: isLive ? colors.success : colors.warning }]}>
                    {isLive ? 'Live' : 'Offline'}
                </Text>
            </View>

            {isTeacher && (
                <View style={styles.uploadSection}>
                    <Button
                        title="Select Files to Upload"
                        onPress={pickFiles}
                        fullWidth
                        icon={<Upload size={18} color="#fff" />}
                    />
                </View>
            )}

            {renderUploadQueue()}

            {/* Sort Controls */}
            <View style={styles.sortRow}>
                <Text style={[styles.sortLabel, { color: colors.textMuted }]}>Sort by:</Text>
                <View style={styles.sortChips}>
                    {sortOptions.map(opt => {
                        const active = sortBy === opt.key;
                        return (
                            <TouchableOpacity
                                key={opt.key}
                                style={[styles.sortChip, {
                                    backgroundColor: active ? colors.brand : colors.tertiaryBg,
                                    borderColor: active ? colors.brand : colors.border,
                                }]}
                                onPress={() => {
                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                    setSortBy(opt.key);
                                }}
                            >
                                <ArrowUpDown size={12} color={active ? '#fff' : colors.textSecondary} />
                                <Text style={[styles.sortChipText, { color: active ? '#fff' : colors.textSecondary }]}>
                                    {opt.label}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </View>

            <FlatList
                key={isDesktop ? 'desktop' : 'mobile'}
                data={sortResources(resources, sortBy)}
                numColumns={isDesktop ? 2 : 1}
                columnWrapperStyle={isDesktop ? styles.column : undefined}
                keyExtractor={item => item.id}
                renderItem={renderResource}
                refreshing={refreshing}
                onRefresh={() => {
                    setRefreshing(true);
                    loadResources();
                }}
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={
                    <EmptyView
                        title="No resources yet"
                        message="Upload PDFs, slides, and learning assets to make them accessible"
                    />
                }
            />

            {/* Rename Modal */}
            <Modal visible={!!renameTarget} transparent animationType="slide">
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined} style={{ flex: 1 }}>
                <TouchableOpacity
                    style={styles.sheetOverlay}
                    activeOpacity={1}
                    onPress={() => { setRenameTarget(null); setRenameText(''); }}
                >
                    <View style={[styles.modalContent, { backgroundColor: colors.cardBg }]}>
                        <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Rename Resource</Text>
                        <TextInput
                            style={[styles.renameInput, { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.tertiaryBg }]}
                            value={renameText}
                            onChangeText={setRenameText}
                            autoFocus
                            placeholder="Enter new name"
                            placeholderTextColor={colors.textMuted}
                        />
                        <View style={styles.modalActions}>
                            <Button
                                title="Cancel"
                                variant="outline"
                                onPress={() => { setRenameTarget(null); setRenameText(''); }}
                                style={{ flex: 1 }}
                            />
                            <Button
                                title="Save"
                                onPress={handleRename}
                                loading={renaming}
                                disabled={!renameText.trim()}
                                style={{ flex: 1 }}
                            />
                        </View>
                    </View>
                </TouchableOpacity>
                </KeyboardAvoidingView>
            </Modal>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, overflow: 'hidden' },
    connBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
        paddingVertical: spacing.xs,
        borderBottomWidth: 1,
    },
    connText: { fontSize: 11, fontWeight: '600' },
    uploadSection: { padding: spacing.lg, paddingBottom: 0 },
    uploadQueueCard: {
        marginHorizontal: spacing.lg,
        marginTop: spacing.md,
        padding: spacing.md,
        borderRadius: borderRadius.md,
        borderWidth: 1,
    },
    uploadQueueHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.sm,
    },
    uploadQueueTitle: { fontSize: 14, fontWeight: '600' },
    uploadQueueItem: {
        marginBottom: spacing.sm,
    },
    uploadQueueInfo: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    uploadQueueName: { fontSize: 13, flex: 1, marginRight: spacing.sm },
    uploadQueueStatus: { fontSize: 11 },
    progressTrack: {
        height: 4,
        borderRadius: 2,
        marginTop: spacing.xs,
        overflow: 'hidden',
    },
    progressFill: {
        height: '100%',
        borderRadius: 2,
    },
    sortRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.sm,
        gap: spacing.sm,
    },
    sortLabel: { fontSize: 12, fontWeight: '500' },
    sortChips: {
        flexDirection: 'row',
        gap: spacing.xs,
    },
    sortChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xs,
        borderRadius: borderRadius.sm,
        borderWidth: 1,
    },
    sortChipText: { fontSize: 11, fontWeight: '600' },
    listContent: { padding: spacing.lg, paddingBottom: 50, width: '100%', maxWidth: 1120, alignSelf: 'center' },
    column: { gap: spacing.md },
    resourceCard: {
        marginBottom: spacing.md,
    },
    resourceCardDesktop: {
        flex: 1,
    },
    resourceMain: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    iconWrapper: {
        width: 44,
        height: 44,
        borderRadius: borderRadius.sm,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: spacing.md,
    },
    resourceInfo: { flex: 1 },
    resourceName: { fontSize: 14, fontWeight: '600' },
    resMetadata: { fontSize: 11, marginTop: 2 },
    resourceActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        marginTop: spacing.sm,
        paddingLeft: 52,
    },
    actionBtn: { padding: spacing.sm },
    sheetOverlay: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(0,0,0,0.4)',
    },
    modalContent: {
        borderTopLeftRadius: borderRadius.xl,
        borderTopRightRadius: borderRadius.xl,
        padding: spacing.xl,
        paddingBottom: Platform.OS === 'ios' ? 40 : spacing.xl,
    },
    modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: spacing.lg },
    renameInput: {
        borderWidth: 1,
        borderRadius: borderRadius.md,
        padding: spacing.md,
        fontSize: 14,
        marginBottom: spacing.lg,
    },
    modalActions: { flexDirection: 'row', gap: spacing.md },
});
