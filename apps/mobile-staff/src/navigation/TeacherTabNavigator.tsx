import React, { useEffect, useState, useCallback, useMemo, useSyncExternalStore } from 'react';
import { View, Text, TouchableOpacity, ScrollView, useWindowDimensions, ImageBackground, Platform, Modal, StyleSheet, RefreshControl, ActivityIndicator } from 'react-native';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { usePolling } from '../hooks/usePolling';
import { isChatConversationOpen, subscribeChatConversation } from '../hooks/chatLock';
import { BlurView } from 'expo-blur';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTheme } from '../theme/ThemeContext';
import { useNeuColors, neuRaised, neuInset, neuSilkyRaised } from '../theme/neuTheme';
import { useBottomSpacing } from '../components/ui/NeuTabBar';
import { TeacherResponsiveTabBar, TEACHER_WEB_CONTENT_OFFSET } from '../components/nav/TeacherWebSidebar';
import { WEB_RAIL_WIDTH } from '../theme/navTheme';
import { useUIStore } from '../stores/uiStore';
import { useIsWebWide } from '../hooks/useIsWebWide';
import { desktopScreenLayout } from '../components/layout/DesktopContent';
import { ClassCard } from '../components/ui/ClassCard';
import { SelauraAvatar } from '../components/ui/SelauraAvatar';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import { BrainChemistryIllustration } from '../components/ui/BrainChemistryIllustration';
import { House, BookOpen, User, Bell, CaretLeft, ChatCircle, Brain, MagnifyingGlass, Info, Trash, Check, MagnifyingGlass as SearchIcon, Star, DotsThreeVertical, ArrowLeft, CaretRight, CaretDown } from 'phosphor-react-native';
import { SelauraLogo } from '../components/ui/SelauraLogo';
import { useAuthStore } from '../stores/authStore';
import { useChatStore } from '../stores/chatStore';

import { TeacherDashboardScreen, getSubjectMonogram, getMonogramPalette } from '../screens/teacher/TeacherDashboardScreen';
import { ClassesListScreen } from '../screens/teacher/ClassesListScreen';
import { CreateClassScreen } from '../screens/teacher/CreateClassScreen';
import { ProfileScreen } from '../screens/common/ProfileScreen';
import { ChatsListScreen } from '../screens/common/ChatsListScreen';
import { SettingsScreen } from '../screens/common/SettingsScreen';
import { EditorSettingsScreen } from '../screens/common/EditorSettingsScreen';

import { ClassViewScreen } from '../screens/class/ClassViewScreen';

import { SyllabusUploadScreen } from '../screens/teacher/SyllabusUploadScreen';
import { SyllabusReviewScreen } from '../screens/teacher/SyllabusReviewScreen';
import { SyllabusEditScreen } from '../screens/teacher/SyllabusEditScreen';
import { SyllabusListScreen } from '../screens/teacher/SyllabusListScreen';
import { TeacherAnalyticsScreen } from '../screens/teacher/TeacherAnalyticsScreen';
import { TeacherProgressionScreen } from '../screens/teacher/TeacherProgressionScreen';
import { TeacherAssignmentDetailsScreen } from '../screens/teacher/TeacherAssignmentDetailsScreen';
import { ViewAssessmentScreen } from '../screens/teacher/assessment/ViewAssessmentScreen';
import { PublishMaterialScreen } from '../screens/teacher/PublishMaterialScreen';
import { UnlockWithAIScreen } from '../screens/teacher/assessment/UnlockWithAIScreen';
import { AddAssessmentScreen } from '../screens/teacher/assessment/AddAssessmentScreen';
import { ClassSettingsScreen } from '../screens/teacher/ClassSettingsScreen';
import { ClassInfoScreen } from '../screens/class/ClassInfoScreen';
import { NotificationsScreen } from '../screens/notifications/NotificationsScreen';
import { HelpCenterScreen } from '../screens/common/HelpCenterScreen';
import { ExamModeTab } from '../screens/class/tabs/ExamModeTab';
import { ExamTaskLearnScreen } from '../screens/student/ExamTaskLearnScreen';
import { FinalOverallRevisionScreen } from '../screens/student/FinalOverallRevisionScreen';
import { ChatTab } from '../screens/class/tabs/ChatTab';
import { CreateNoticeScreen } from '../screens/class/CreateNoticeScreen';
import { CreateAssignmentScreen } from '../screens/teacher/CreateAssignmentScreen';
import { AssessmentNavigator } from './AssessmentNavigator';
import { ClassListSkeleton } from '../components/ui/StateViews';
import { ModernLoader } from '../components/ui/ModernLoader';
import { spacing } from '../theme/tokens';
import { RealtimeDateBadge } from '../components/ui/RealtimeDateBadge';
import { classService, chatService, buildChatPreview, normalizeMessage } from '../services/dataService';
import { useNotificationStore } from '../stores/notificationStore';
import { HOME_ROUTE, showApprovalPopup } from './pendingApproval';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlobalChatSearchModal } from '../components/chat/GlobalChatSearchModal';
import { GlassBottomSheet } from '../components/ui/GlassBottomSheet';
import * as Haptics from 'expo-haptics';
import { StreakCelebrationScreen } from '../screens/student/StreakCelebrationScreen';
import { TeacherQuizScreen } from '../screens/teacher/quiz/TeacherQuizScreen';
import { CreateQuizScreen } from '../screens/teacher/quiz/CreateQuizScreen';
import { QuizReviewScreen } from '../screens/teacher/quiz/QuizReviewScreen';
import { TeacherContestLobbyScreen } from '../screens/teacher/quiz/TeacherContestLobbyScreen';
import { TeacherLiveQuizScreen } from '../screens/teacher/quiz/TeacherLiveQuizScreen';
import { QuizResultsScreen } from '../screens/teacher/quiz/QuizResultsScreen';
import { EditQuizScreen } from '../screens/teacher/quiz/EditQuizScreen';

const Tab = createMaterialTopTabNavigator();
const Stack = createNativeStackNavigator();

const SeluraBar = ({ isDark, navigation }: { isDark: boolean; navigation: any }) => {
    const c = useNeuColors(isDark);
    const { width } = useWindowDimensions();
    const btnSize = Math.min(36, Math.round(width * 0.094));
    const unreadCount = useNotificationStore((s) => s.unreadCount);
    return (
        <View style={[neuRaised(isDark, 12), { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', margin: spacing.md, marginBottom: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <SelauraLogo size={Math.min(40, Math.round(width * 0.1))} />
                <Text style={{ fontSize: Math.min(18, Math.round(width * 0.048)), fontWeight: '700', color: c.primary, letterSpacing: -0.3 }} maxFontSizeMultiplier={1}>Selaura</Text>
            </View>
            <TouchableOpacity onPress={() => navigation?.navigate('Notifications')} style={[neuInset(isDark, 10), { width: btnSize, height: btnSize, alignItems: 'center', justifyContent: 'center' }]}>
                <View>
                    <Bell size={18} color={c.secondary} />
                    {unreadCount > 0 && (
                        <View style={{ position: 'absolute', top: -4, right: -6, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: '#ef4444', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 }}>
                            <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
                        </View>
                    )}
                </View>
            </TouchableOpacity>
        </View>
    );
};

const TeacherChatScreen = ({ navigation, route }: { navigation: any; route: any }) => {
    const { isDark } = useTheme();
    const isWebWide = useIsWebWide();
    const c = useNeuColors(isDark);
    const insets = useSafeAreaInsets();
    const { bottomSpacing } = useBottomSpacing();
    const { width } = useWindowDimensions();
    const user = useAuthStore((s) => s.user);
    const unreadNotificationsCount = useNotificationStore((s) => s.unreadCount);
    const currentUserId = user?.id;
    const [classes, setClasses] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
    const [selectedClassName, setSelectedClassName] = useState<string | null>(null);
    const [lastMessages, setLastMessages] = useState<Record<string, { text: string; sender: string; time: string; timestamp?: number }>>({});
    const [fetchingPreviews, setFetchingPreviews] = useState<Record<string, boolean>>({});
    const [searchModalVisible, setSearchModalVisible] = useState(false);
    const [showInnerChatSearch, setShowInnerChatSearch] = useState(false);
    const [showStarredMessages, setShowStarredMessages] = useState(false);
    const [autoScrollTrigger, setAutoScrollTrigger] = useState<{ id: string, t: number } | null>(null);
    const [showOptionsMenu, setShowOptionsMenu] = useState(false);
    const chatStore = useChatStore();
    const unreadCounts = chatStore.unreadCounts;

    const sortedClasses = useMemo(() => {
        return [...classes].sort((a, b) => {
            const classIdA = a.subject_id || a.id;
            const classIdB = b.subject_id || b.id;
            const timeA = lastMessages[classIdA]?.timestamp || 0;
            const timeB = lastMessages[classIdB]?.timestamp || 0;

            if (timeA !== timeB) {
                return timeB - timeA;
            }

            const nameA = a.subjects?.class_name || a.subjects?.name || a.name || "";
            const nameB = b.subjects?.class_name || b.subjects?.name || b.name || "";
            return nameA.localeCompare(nameB);
        });
    }, [classes, lastMessages]);

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        try {
            const data = await classService.listForTeacher();
            setClasses(data || []);
            setFetchingPreviews(Object.fromEntries((data || []).map((x: any) => [x.subject_id || x.id, true])));
            const fresh: Record<string, { text: string; sender: string; time: string; timestamp?: number }> = {};
            await Promise.allSettled((data || []).map(async (cls: any) => {
                const classId = cls.subject_id || cls.id;
                try {
                    const [ms, unread] = await Promise.all([
                        chatService.getMessages(classId),
                        chatService.getUnreadCount(classId).catch(() => 0),
                    ]);
                    const last = ms[0];
                    if (last) fresh[classId] = buildChatPreview(last, currentUserId);
                    useChatStore.setState((s) => ({
                        unreadCounts: { ...s.unreadCounts, [classId]: unread }
                    }));
                } catch { }
                finally {
                    setFetchingPreviews((prev) => ({ ...prev, [classId]: false }));
                }
            }));
            setLastMessages((prev) => ({ ...prev, ...fresh }));
        } catch { }
        finally { setRefreshing(false); setLoading(false); }
    }, [currentUserId]);

    const handleClearChat = () => {
        if (!selectedClassId) return;
        chatStore.setMessages(selectedClassId, []);
        alert('Chat cleared locally.');
    };

    useEffect(() => {
        // On desktop the sidebar is the primary navigation; keep it visible
        // inside a conversation so the scene offset still matches it.
        navigation.setOptions({
            tabBarStyle: selectedClassId && !isWebWide ? { display: 'none' } : undefined,
        });
    }, [selectedClassId, isWebWide]);

    useEffect(() => {
        if (route.params?.openSearch) {
            setShowInnerChatSearch(true);
            navigation.setParams({ openSearch: undefined });
        }
        if (route.params?.openStarred) {
            setShowStarredMessages(true);
            navigation.setParams({ openStarred: undefined });
        }
        if (route.params?.classId) {
            setSelectedClassId(route.params.classId);
            if (route.params?.className) setSelectedClassName(route.params.className);
            navigation.setParams({ classId: undefined, className: undefined });
        }
        if (route.params?.autoScrollToMessageId) {
            const msgId = route.params.autoScrollToMessageId;
            navigation.setParams({ autoScrollToMessageId: undefined });
            setAutoScrollTrigger({ id: msgId, t: Date.now() });
        }
    }, [route.params]);

    // Pull the newest message + unread count for every class. Shared by the
    // initial load and the background poll below.
    const refreshPreviews = useCallback(async (): Promise<Record<string, { text: string; sender: string; time: string; timestamp?: number }>> => {
        const data = classes.length ? classes : await classService.listForTeacher();
        if (!classes.length) setClasses(data || []);
        const list = data || [];

        setFetchingPreviews(Object.fromEntries(list.map((x: any) => [x.subject_id || x.id, true])));

        // Render previews straight from the (persisted) chat store first so
        // cards show cached text without waiting on the network.
        const cached: Record<string, { text: string; sender: string; time: string; timestamp?: number }> = {};
        list.forEach((cls: any) => {
            const classId = cls.subject_id || cls.id;
            const arr = chatStore.messagesByClass[classId];
            const last = arr && arr.length ? arr[arr.length - 1] : undefined;
            if (last) cached[classId] = buildChatPreview(last, currentUserId);
        });
        setLastMessages((prev) => ({ ...prev, ...cached }));

        const fresh: Record<string, { text: string; sender: string; time: string; timestamp?: number }> = {};
        await Promise.allSettled(list.map(async (cls: any) => {
            const classId = cls.subject_id || cls.id;
            try {
                const [ms, unread] = await Promise.all([
                    chatService.getMessages(classId),
                    chatService.getUnreadCount(classId).catch(() => 0),
                ]);
                const last = ms[0];
                if (last) fresh[classId] = buildChatPreview(last, currentUserId);
                useChatStore.setState((s) => ({
                    unreadCounts: { ...s.unreadCounts, [classId]: unread }
                }));
            } catch { }
            finally {
                setFetchingPreviews((prev) => ({ ...prev, [classId]: false }));
            }
        }));
        return fresh;
    }, [classes, currentUserId]);

    useFocusEffect(useCallback(() => {
        if (selectedClassId) return;
        let cancelled = false;
        (async () => {
            setLoading(true);
            try {
                const fresh = await refreshPreviews();
                if (!cancelled) setLastMessages((prev) => ({ ...prev, ...fresh }));
            } catch { } finally { if (!cancelled) setLoading(false); }
        })();
        return () => { cancelled = true; };
    }, [refreshPreviews, selectedClassId]));

    // Keep the preview list and unread badges live while the user sits on it.
    // Replaces the `newMessage` socket event.
    const isFocused = useIsFocused();
    usePolling(
        async () => {
            const fresh = await refreshPreviews();
            setLastMessages((prev) => ({ ...prev, ...fresh }));
        },
        10_000,
        isFocused && !selectedClassId,
    );

    const roleLabel = 'Teacher';
    const displayName = user?.full_name || 'Teacher';
    const headerSurface = isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF';
    const headerBorder = c.outlineVariant;

    if (selectedClassId) {
        return (
            <View style={{ flex: 1, backgroundColor: c.bg }}>
                <View
                    style={[
                        { flex: 1, overflow: 'hidden' },
                        isWebWide && {
                            marginTop: spacing.lg,
                            marginBottom: spacing.lg,
                            marginRight: spacing.lg,
                            borderRadius: 28,
                            borderWidth: 1,
                            borderColor: c.outlineVariant,
                            backgroundColor: c.surface,
                            shadowColor: isDark ? '#000000' : '#0F766E',
                            shadowOpacity: isDark ? 0.5 : 0.18,
                            shadowOffset: { width: 0, height: 18 },
                            shadowRadius: 32,
                            elevation: 10,
                        },
                    ]}
                >
                    <View
                        style={{
                            paddingTop: isWebWide ? spacing.lg : Math.max(insets.top + 10, 44),
                            paddingBottom: spacing.md,
                            paddingHorizontal: isWebWide ? spacing['2xl'] : spacing.xl,
                            borderBottomWidth: 1,
                            borderBottomColor: c.outlineVariant,
                            backgroundColor: isDark ? c.surface : '#FFFFFF',
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                        }}
                    >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 }}>
                            <TouchableOpacity
                                onPress={() => { setSelectedClassId(null); setSelectedClassName(null); setAutoScrollTrigger(null); }}
                                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                                style={{
                                    width: 36,
                                    height: 36,
                                    borderRadius: 18,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9',
                                    borderWidth: 1,
                                    borderColor: c.outlineVariant,
                                }}
                            >
                                <CaretLeft size={18} color={c.onSurface} weight="bold" />
                            </TouchableOpacity>
                            <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: 12.5, fontFamily: 'Outfit-Bold', color: c.primary, textTransform: 'uppercase', letterSpacing: 0.8 }}>Class Chat</Text>
                                <Text style={{ fontSize: 18, fontFamily: 'Outfit-Bold', color: c.onSurface }} numberOfLines={1}>{selectedClassName}</Text>
                            </View>
                        </View>

                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => setShowInnerChatSearch(true)}
                                style={{
                                    width: 36,
                                    height: 36,
                                    borderRadius: 18,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9',
                                    borderWidth: 1,
                                    borderColor: c.outlineVariant,
                                }}
                            >
                                <SearchIcon size={18} color={c.onSurface} />
                            </TouchableOpacity>

                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setShowOptionsMenu(true); }}
                                style={{
                                    width: 36,
                                    height: 36,
                                    borderRadius: 18,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9',
                                    borderWidth: 1,
                                    borderColor: c.outlineVariant,
                                }}
                            >
                                <DotsThreeVertical size={18} color={c.onSurface} weight="bold" />
                            </TouchableOpacity>

                            <Modal visible={showOptionsMenu} transparent animationType="fade" onRequestClose={() => setShowOptionsMenu(false)}>
                                <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setShowOptionsMenu(false)}>
                                    <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
                                    <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)' }]} />
                                </TouchableOpacity>
                                <View style={[neuRaised(isDark, 12), {
                                    position: 'absolute', top: Math.max(insets.top + 10, 44) + 48, right: spacing.xl,
                                    minWidth: 180, backgroundColor: isDark ? c.surface : '#ffffff',
                                    borderRadius: 16, padding: spacing.xs,
                                }]}>
                                    <TouchableOpacity
                                        style={{ flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.outlineVariant }}
                                        onPress={() => { setShowOptionsMenu(false); setShowInnerChatSearch(true); }}
                                    >
                                        <SearchIcon size={18} color={c.onSurface} />
                                        <Text style={{ fontSize: 14, color: c.onSurface, fontFamily: 'Outfit-Medium' }}>Search Messages</Text>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        style={{ flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.outlineVariant }}
                                        onPress={() => { setShowOptionsMenu(false); setShowStarredMessages(true); }}
                                    >
                                        <Star size={18} color={c.onSurface} />
                                        <Text style={{ fontSize: 14, color: c.onSurface, fontFamily: 'Outfit-Medium' }}>Starred Messages</Text>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        style={{ flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.outlineVariant }}
                                        onPress={() => { setShowOptionsMenu(false); navigation.navigate('ClassInfo', { classId: selectedClassId, className: selectedClassName }); }}
                                    >
                                        <Info size={18} color={c.onSurface} />
                                        <Text style={{ fontSize: 14, color: c.onSurface, fontFamily: 'Outfit-Medium' }}>Class Info</Text>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        style={{ flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.sm }}
                                        onPress={() => { setShowOptionsMenu(false); handleClearChat(); }}
                                    >
                                        <Trash size={18} color={c.error} />
                                        <Text style={{ fontSize: 14, color: c.error, fontFamily: 'Outfit-Medium' }}>Clear Chat</Text>
                                    </TouchableOpacity>
                                </View>
                            </Modal>
                        </View>
                    </View>

                    <View style={{ flex: 1 }}>
                        <ChatTab
                            classId={selectedClassId}
                            className={selectedClassName ?? undefined}
                            showSearch={showInnerChatSearch}
                            setShowSearch={setShowInnerChatSearch}
                            showStarred={showStarredMessages}
                            setShowStarred={setShowStarredMessages}
                            autoScrollTrigger={autoScrollTrigger}
                        />
                    </View>
                </View>
            </View>
        );
    }

    return (
        <View style={{ flex: 1, backgroundColor: c.bg }}>
            <View
                style={[
                    { flex: 1, overflow: 'hidden' },
                    isWebWide && {
                        marginTop: spacing.lg,
                        marginBottom: spacing.lg,
                        marginRight: spacing.lg,
                        borderRadius: 28,
                        borderWidth: 1,
                        borderColor: c.outlineVariant,
                        backgroundColor: c.surface,
                        shadowColor: isDark ? '#000000' : '#0F766E',
                        shadowOpacity: isDark ? 0.5 : 0.18,
                        shadowOffset: { width: 0, height: 18 },
                        shadowRadius: 32,
                        elevation: 10,
                    },
                ]}
            >
                {/* ─── DESKTOP HEADER (Image 2 Top Bar) ─── */}
                {isWebWide && (
                    <View
                        style={{
                            borderBottomWidth: 1,
                            borderBottomColor: headerBorder,
                            backgroundColor: isDark ? c.surface : '#FFFFFF',
                            paddingHorizontal: spacing['2xl'],
                            paddingVertical: 14,
                        }}
                    >
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.lg }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant, letterSpacing: 0.3 }}>
                                    Selaura
                                </Text>
                                <CaretRight size={12} color={c.onSurfaceVariant} weight="bold" />
                                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: c.primary }}>
                                    Chats
                                </Text>
                            </View>

                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                                <RealtimeDateBadge variant="pill" showTime showLiveDot />
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={() => navigation.navigate('Notifications')}
                                    style={{
                                        width: 40,
                                        height: 40,
                                        borderRadius: 20,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        borderWidth: 1,
                                        backgroundColor: headerSurface,
                                        borderColor: headerBorder,
                                    }}
                                >
                                    <Bell size={18} color={c.onSurface} weight="duotone" />
                                    {unreadNotificationsCount > 0 && (
                                        <View style={{ position: 'absolute', top: 9, right: 10, width: 8, height: 8, borderRadius: 4, backgroundColor: '#EF4444', borderWidth: 1.5, borderColor: isDark ? c.surface : '#ffffff' }} />
                                    )}
                                </TouchableOpacity>

                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={() => navigation.navigate('Profile')}
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: spacing.sm,
                                        paddingLeft: 4,
                                        paddingRight: spacing.md,
                                        paddingVertical: 4,
                                        borderRadius: 999,
                                        borderWidth: 1,
                                        backgroundColor: headerSurface,
                                        borderColor: headerBorder,
                                    }}
                                >
                                    <SelauraAvatar index={user?.avatar ?? 1} size={32} />
                                    <View style={{ minWidth: 0 }}>
                                        <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: c.onSurface }} numberOfLines={1}>
                                            {displayName}
                                        </Text>
                                        <Text style={{ fontSize: 11, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant }}>
                                            {roleLabel}
                                        </Text>
                                    </View>
                                    <CaretDown size={12} color={c.secondary} weight="bold" />
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                )}

                {/* ─── MOBILE TOPBAR (Clean) ─── */}
                {!isWebWide && (
                    <View style={{ paddingHorizontal: spacing.lg, paddingTop: insets.top + spacing.md, paddingBottom: spacing.sm }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                            <View>
                                <Text style={{ fontSize: 24, fontFamily: 'Outfit-Bold', color: c.onSurface }}>Chats</Text>
                                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: isDark ? c.onSurfaceVariant : '#64748B', marginTop: 2 }}>
                                    {classes.length} {classes.length === 1 ? 'chat' : 'chats'}
                                </Text>
                            </View>
                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => setSearchModalVisible(true)}
                                style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: isDark ? c.surface : '#fff', borderWidth: 1, borderColor: c.outlineVariant }}
                            >
                                <MagnifyingGlass size={20} color={c.primary} weight="bold" />
                            </TouchableOpacity>
                        </View>
                    </View>
                )}

                {/* ─── DESKTOP LIST HEADER (Image 2) ─── */}
                {isWebWide && (
                    <View style={{ paddingHorizontal: spacing['2xl'], paddingTop: 20, paddingBottom: spacing.md }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.lg }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                                <Text style={{ fontSize: 34, fontFamily: 'Outfit-ExtraBold', letterSpacing: -0.8, color: c.onSurface }}>
                                    Chats
                                </Text>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: spacing.md, paddingVertical: 7, borderRadius: 999, borderWidth: 1, backgroundColor: headerSurface, borderColor: headerBorder }}>
                                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: c.onSurfaceVariant }}>
                                        {classes.length} Total Chats
                                    </Text>
                                </View>
                            </View>

                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => setSearchModalVisible(true)}
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: spacing.sm,
                                    height: 44,
                                    paddingHorizontal: spacing.lg,
                                    borderRadius: 14,
                                    borderWidth: 1,
                                    borderColor: c.outlineVariant,
                                    backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : '#F8FAFC',
                                }}
                            >
                                <MagnifyingGlass size={18} color={c.onSurfaceVariant} weight="regular" />
                                <Text style={{ fontSize: 14, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant }}>
                                    Search messages across chats...
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                )}

                {/* ─── CHAT ROWS (Image 2 Row Format) ─── */}
                <View style={{ flex: 1 }}>
                    {loading ? (
                        <ModernLoader type="skeleton-chat" />
                    ) : sortedClasses.length === 0 ? (
                        <View style={{ padding: spacing['3xl'], alignItems: 'center', justifyContent: 'center' }}>
                            <ChatCircle size={40} color={c.onSurfaceVariant} weight="duotone" />
                            <Text style={{ fontSize: 17, fontFamily: 'Outfit-Bold', color: c.onSurface, marginTop: spacing.md }}>No chats available</Text>
                            <Text style={{ color: c.onSurfaceVariant, fontSize: 14, fontFamily: 'Outfit-Medium', marginTop: 4 }}>
                                You will see chat rooms once classrooms are created.
                            </Text>
                        </View>
                    ) : (
                        <ScrollView
                            showsVerticalScrollIndicator={false}
                            contentContainerStyle={{ paddingBottom: bottomSpacing + spacing.xl }}
                            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />}
                        >
                        {sortedClasses.map((cls: any) => {
                            const classId = cls.subject_id || cls.id;
                            const cn = cls.subjects?.class_name || cls.subjects?.name || cls.name || "Untitled Class";
                            const lastMsg = lastMessages[classId];
                            const unreadCount = unreadCounts[classId] || 0;

                            return (
                                <View
                                    key={cls.id}
                                    style={isWebWide ? {
                                        backgroundColor: unreadCount > 0 ? (isDark ? 'rgba(16,185,129,0.08)' : '#F0FDF4') : (isDark ? c.surface : '#FFFFFF'),
                                        borderRadius: 18,
                                        borderWidth: 1,
                                        borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0',
                                        marginHorizontal: spacing['2xl'],
                                        marginBottom: spacing.md,
                                        paddingHorizontal: spacing.xl,
                                        paddingVertical: spacing.lg,
                                        shadowColor: '#000000',
                                        shadowOffset: { width: 0, height: 2 },
                                        shadowOpacity: isDark ? 0.2 : 0.04,
                                        shadowRadius: 8,
                                        elevation: 1,
                                    } : {
                                        borderBottomWidth: StyleSheet.hairlineWidth,
                                        borderBottomColor: c.outlineVariant,
                                        paddingHorizontal: spacing.lg,
                                        paddingVertical: spacing.lg,
                                        backgroundColor: unreadCount > 0 ? (isDark ? 'rgba(16,185,129,0.04)' : '#F0FDF4') : 'transparent',
                                    }}
                                >
                                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.lg }}>
                                        <View style={{ flex: 1, minWidth: 0 }}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                                                <View style={{ paddingHorizontal: 10, paddingVertical: 4.5, borderRadius: 8, backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9' }}>
                                                    <Text style={{ fontSize: 11.5, fontFamily: 'Outfit-Bold', color: c.onSurfaceVariant }}>
                                                        Class Chat
                                                    </Text>
                                                </View>
                                                {unreadCount > 0 && (
                                                    <View style={{ paddingHorizontal: 10, paddingVertical: 4.5, borderRadius: 8, backgroundColor: isDark ? 'rgba(16,185,129,0.2)' : '#D1FAE5' }}>
                                                        <Text style={{ fontSize: 11.5, fontFamily: 'Outfit-Bold', color: '#059669' }}>
                                                            {unreadCount} UNREAD
                                                        </Text>
                                                    </View>
                                                )}
                                            </View>

                                            <Text style={{ fontSize: 19, fontFamily: 'Outfit-Bold', color: c.onSurface, marginBottom: 6, lineHeight: 25 }} numberOfLines={1}>
                                                {cn}
                                            </Text>

                                            {lastMsg ? (
                                                <Text style={{ fontSize: 14.5, fontFamily: unreadCount > 0 ? 'Outfit-Bold' : 'Outfit-Regular', color: unreadCount > 0 ? c.onSurface : c.onSurfaceVariant, lineHeight: 21 }} numberOfLines={1}>
                                                    <Text style={{ fontFamily: 'Outfit-Bold', color: c.onSurface }}>{lastMsg.sender}: </Text>
                                                    {lastMsg.text}
                                                </Text>
                                            ) : fetchingPreviews[classId] ? (
                                                <Text style={{ fontSize: 13.5, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, fontStyle: 'italic' }}>
                                                    Fetching messages…
                                                </Text>
                                            ) : (
                                                <Text style={{ fontSize: 13.5, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, fontStyle: 'italic' }}>
                                                    No messages yet
                                                </Text>
                                            )}

                                            {lastMsg?.time ? (
                                                <Text style={{ fontSize: 12.5, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant, marginTop: 6 }}>
                                                    {lastMsg.time}
                                                </Text>
                                            ) : null}
                                        </View>

                                        <TouchableOpacity
                                            activeOpacity={0.85}
                                            onPress={() => {
                                                chatStore.resetUnread(classId);
                                                chatService.markAllRead(classId).catch(() => { });
                                                setSelectedClassId(classId);
                                                setSelectedClassName(cn);
                                            }}
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                gap: 8,
                                                paddingHorizontal: 18,
                                                paddingVertical: 11,
                                                borderRadius: 12,
                                                borderWidth: 1,
                                                borderColor: c.outlineVariant,
                                                backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#FFFFFF',
                                            }}
                                        >
                                            <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: c.primary }}>
                                                Open Chat
                                            </Text>
                                            <CaretRight size={15} color={c.primary} weight="bold" />
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            );
                        })}
                    </ScrollView>
                )}
            </View>
            <GlobalChatSearchModal
                visible={searchModalVisible}
                onClose={() => setSearchModalVisible(false)}
                classes={classes}
                onResultPress={(classId, className, messageId) => {
                    setSearchModalVisible(false);
                    setTimeout(() => {
                        setSelectedClassId(classId);
                        setSelectedClassName(className);
                        setAutoScrollTrigger({ id: messageId, t: Date.now() });
                    }, 300);
                }}
            />
            </View>
        </View>
    );
};

const TeacherExamModeScreen = ({ navigation }: { navigation: any }) => {
    const { isDark } = useTheme();
    const isWebWide = useIsWebWide();
    const c = useNeuColors(isDark);
    const insets = useSafeAreaInsets();
    const { bottomSpacing } = useBottomSpacing();
    const { width } = useWindowDimensions();
    const user = useAuthStore((s) => s.user);
    const unreadNotificationsCount = useNotificationStore((s) => s.unreadCount);
    const [classes, setClasses] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
    const [showInfoModal, setShowInfoModal] = useState(false);

    const fetchClasses = useCallback(async () => {
        try {
            const data = await classService.listForTeacher();
            setClasses(data || []);
        } catch { } finally { setLoading(false); setRefreshing(false); }
    }, []);

    useEffect(() => { fetchClasses(); }, [fetchClasses]);

    const onRefresh = () => { setRefreshing(true); fetchClasses(); };

    const roleLabel = 'Teacher';
    const displayName = user?.full_name || 'Teacher';
    const headerSurface = isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF';
    const headerBorder = c.outlineVariant;

    if (selectedClassId) {
        const selectedCls = classes.find(c => (c.subject_id || c.id) === selectedClassId);
        const selName = selectedCls?.subjects?.class_name || selectedCls?.name || 'Class Exam Mode';

        return (
            <View style={{ flex: 1, backgroundColor: c.bg }}>
                <View
                    style={[
                        { flex: 1, overflow: 'hidden' },
                        isWebWide && {
                            marginTop: spacing.lg,
                            marginBottom: spacing.lg,
                            marginRight: spacing.lg,
                            borderRadius: 28,
                            borderWidth: 1,
                            borderColor: c.outlineVariant,
                            backgroundColor: c.surface,
                            shadowColor: isDark ? '#000000' : '#0F766E',
                            shadowOpacity: isDark ? 0.5 : 0.18,
                            shadowOffset: { width: 0, height: 18 },
                            shadowRadius: 32,
                            elevation: 10,
                        },
                    ]}
                >
                    <View
                        style={{
                            paddingTop: isWebWide ? spacing.lg : Math.max(insets.top + 10, 44),
                            paddingBottom: spacing.md,
                            paddingHorizontal: isWebWide ? spacing['2xl'] : spacing.xl,
                            borderBottomWidth: 1,
                            borderBottomColor: c.outlineVariant,
                            backgroundColor: isDark ? c.surface : '#FFFFFF',
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                        }}
                    >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 }}>
                            <TouchableOpacity
                                onPress={() => setSelectedClassId(null)}
                                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                                style={{
                                    width: 36,
                                    height: 36,
                                    borderRadius: 18,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9',
                                    borderWidth: 1,
                                    borderColor: c.outlineVariant,
                                }}
                            >
                                <CaretLeft size={18} color={c.onSurface} weight="bold" />
                            </TouchableOpacity>
                            <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: 12.5, fontFamily: 'Outfit-Bold', color: c.primary, textTransform: 'uppercase', letterSpacing: 0.8 }}>Exam AI</Text>
                                <Text style={{ fontSize: 18, fontFamily: 'Outfit-Bold', color: c.onSurface }} numberOfLines={1}>{selName}</Text>
                            </View>
                        </View>
                    </View>
                    <View style={{ flex: 1 }}>
                        <ExamModeTab classId={selectedClassId} />
                    </View>
                </View>
            </View>
        );
    }

    return (
        <View style={{ flex: 1, backgroundColor: c.bg }}>
            <View
                style={[
                    { flex: 1, overflow: 'hidden' },
                    isWebWide && {
                        marginTop: spacing.lg,
                        marginBottom: spacing.lg,
                        marginRight: spacing.lg,
                        borderRadius: 28,
                        borderWidth: 1,
                        borderColor: c.outlineVariant,
                        backgroundColor: c.surface,
                        shadowColor: isDark ? '#000000' : '#0F766E',
                        shadowOpacity: isDark ? 0.5 : 0.18,
                        shadowOffset: { width: 0, height: 18 },
                        shadowRadius: 32,
                        elevation: 10,
                    },
                ]}
            >
                {/* ─── DESKTOP HEADER (Image 2 Top Bar) ─── */}
                {isWebWide && (
                    <View
                        style={{
                            borderBottomWidth: 1,
                            borderBottomColor: headerBorder,
                            backgroundColor: isDark ? c.surface : '#FFFFFF',
                            paddingHorizontal: spacing['2xl'],
                            paddingVertical: 14,
                        }}
                    >
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.lg }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant, letterSpacing: 0.3 }}>
                                    Selaura
                                </Text>
                                <CaretRight size={12} color={c.onSurfaceVariant} weight="bold" />
                                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: c.primary }}>
                                    Exam AI
                                </Text>
                            </View>

                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                                <RealtimeDateBadge variant="pill" showTime showLiveDot />
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={() => navigation.navigate('Notifications')}
                                    style={{
                                        width: 40,
                                        height: 40,
                                        borderRadius: 20,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        borderWidth: 1,
                                        backgroundColor: headerSurface,
                                        borderColor: headerBorder,
                                    }}
                                >
                                    <Bell size={18} color={c.onSurface} weight="duotone" />
                                </TouchableOpacity>

                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={() => navigation.navigate('Profile')}
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: spacing.sm,
                                        paddingLeft: 4,
                                        paddingRight: spacing.md,
                                        paddingVertical: 4,
                                        borderRadius: 999,
                                        borderWidth: 1,
                                        backgroundColor: headerSurface,
                                        borderColor: headerBorder,
                                    }}
                                >
                                    <SelauraAvatar index={user?.avatar ?? 1} size={32} />
                                    <View style={{ minWidth: 0 }}>
                                        <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: c.onSurface }} numberOfLines={1}>
                                            {displayName}
                                        </Text>
                                        <Text style={{ fontSize: 11, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant }}>
                                            {roleLabel}
                                        </Text>
                                    </View>
                                    <CaretDown size={12} color={c.secondary} weight="bold" />
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                )}

                {/* ─── MOBILE TOPBAR (Clean) ─── */}
                {!isWebWide && (
                    <View style={{ paddingHorizontal: spacing.lg, paddingTop: insets.top + spacing.md, paddingBottom: spacing.sm }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                            <View>
                                <Text style={{ fontSize: 24, fontFamily: 'Outfit-Bold', color: c.onSurface }}>Exam Mode</Text>
                                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: isDark ? c.onSurfaceVariant : '#64748B', marginTop: 2 }}>
                                    AI-powered exam preparation
                                </Text>
                            </View>
                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => setShowInfoModal(true)}
                                style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: isDark ? c.surface : '#fff', borderWidth: 1, borderColor: c.outlineVariant }}
                            >
                                <Info size={20} color={c.primary} weight="bold" />
                            </TouchableOpacity>
                        </View>
                    </View>
                )}

                {/* ─── DESKTOP LIST HEADER (Image 2) ─── */}
                {isWebWide && (
                    <View style={{ paddingHorizontal: spacing['2xl'], paddingTop: 20, paddingBottom: spacing.md }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.lg }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                                <Text style={{ fontSize: 34, fontFamily: 'Outfit-ExtraBold', letterSpacing: -0.8, color: c.onSurface }}>
                                    Exam AI
                                </Text>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: spacing.md, paddingVertical: 7, borderRadius: 999, borderWidth: 1, backgroundColor: headerSurface, borderColor: headerBorder }}>
                                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: c.onSurfaceVariant }}>
                                        {classes.length} Classes Available
                                    </Text>
                                    <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: c.outlineVariant }} />
                                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: c.primary }}>
                                        AI Powered
                                    </Text>
                                </View>
                            </View>
                        </View>
                    </View>
                )}

                {/* ─── CONTENT ROWS (Image 2 Row Format) ─── */}
                <View style={{ flex: 1 }}>
                    {loading ? (
                        <ModernLoader type="skeleton-exam" />
                    ) : classes.length === 0 ? (
                        <View style={{ flex: 1, padding: spacing['3xl'], alignItems: 'center', justifyContent: 'center', marginVertical: 'auto' }}>
                            <BrainChemistryIllustration
                                width={isWebWide ? 340 : 260}
                                height={isWebWide ? 340 : 260}
                                style={{ marginBottom: spacing.md }}
                            />
                            <Text style={{ fontSize: 18, fontFamily: 'Outfit-Bold', color: c.onSurface, marginTop: spacing.xs, textAlign: 'center' }}>
                                No classes available
                            </Text>
                            <Text style={{ color: c.onSurfaceVariant, fontSize: 14, fontFamily: 'Outfit-Medium', marginTop: 6, textAlign: 'center', maxWidth: 380 }}>
                                Create a class and upload syllabus to access Exam AI mode.
                            </Text>
                        </View>
                    ) : (
                        <ScrollView
                            showsVerticalScrollIndicator={false}
                            contentContainerStyle={{
                                paddingBottom: bottomSpacing + spacing.xl,
                                paddingHorizontal: isWebWide ? spacing['2xl'] : spacing.lg,
                                paddingTop: spacing.sm,
                            }}
                            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />}
                        >
                            {classes.map((cls: any) => {
                                const className = cls.subjects?.class_name || cls.subjects?.name || cls.name || 'Untitled Class';
                                const classId = cls.subject_id || cls.id;
                                const monogram = getSubjectMonogram(className);
                                const palette = getMonogramPalette(className);

                                return (
                                    <View
                                        key={cls.id}
                                        style={{
                                            backgroundColor: isDark ? c.surface : '#FFFFFF',
                                            borderRadius: 16,
                                            borderWidth: 1,
                                            borderColor: c.outlineVariant,
                                            marginBottom: 12,
                                            overflow: 'hidden',
                                            paddingHorizontal: isWebWide ? spacing.xl : spacing.md,
                                            paddingVertical: 14,
                                        }}
                                    >
                                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.lg }}>
                                            {/* Col 1: Identity */}
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 180 }}>
                                                <View style={{
                                                    width: 44,
                                                    height: 44,
                                                    borderRadius: 12,
                                                    borderWidth: 1,
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    backgroundColor: palette.bg,
                                                    borderColor: palette.border,
                                                }}>
                                                    <Text style={{ fontSize: 15, fontFamily: 'Outfit-Bold', color: palette.text, letterSpacing: 0.5 }}>
                                                        {monogram}
                                                    </Text>
                                                </View>

                                                <View style={{ flex: 1, minWidth: 0, justifyContent: 'center' }}>
                                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                                                        <Text style={{ fontSize: 16.5, fontFamily: 'Outfit-Bold', color: c.onSurface }} numberOfLines={1}>
                                                            {className}
                                                        </Text>
                                                        {cls.section ? (
                                                            <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: isDark ? 'rgba(30,140,129,0.18)' : 'rgba(30,140,129,0.1)' }}>
                                                                <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: c.primary }}>
                                                                    Sec {cls.section}
                                                                </Text>
                                                            </View>
                                                        ) : null}
                                                    </View>
                                                    <Text style={{ fontSize: 12.5, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant }} numberOfLines={1}>
                                                        AI-driven exam space & syllabus
                                                    </Text>
                                                </View>
                                            </View>

                                            {/* Col 2: Focus Topic / Mode (Desktop) */}
                                            {isWebWide && (
                                                <View style={{ flex: 1.3, minWidth: 220, paddingHorizontal: spacing.sm }}>
                                                    <View style={{
                                                        flexDirection: 'row',
                                                        alignItems: 'center',
                                                        gap: 7,
                                                        paddingHorizontal: 12,
                                                        paddingVertical: 7,
                                                        borderRadius: 10,
                                                        borderWidth: 1,
                                                        backgroundColor: isDark ? 'rgba(30,140,129,0.1)' : 'rgba(30,140,129,0.06)',
                                                        borderColor: isDark ? 'rgba(30,140,129,0.22)' : 'rgba(30,140,129,0.15)',
                                                    }}>
                                                        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.primary }} />
                                                        <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: c.primary, letterSpacing: 0.5 }}>
                                                            EXAM AI
                                                        </Text>
                                                        <Text style={{ fontSize: 12, color: c.primary + '80' }}>•</Text>
                                                        <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: c.onSurface, flex: 1 }} numberOfLines={1}>
                                                            Practice tests & syllabus review ready
                                                        </Text>
                                                    </View>
                                                </View>
                                            )}

                                            {/* Col 3: Status Chip (Desktop) */}
                                            {isWebWide && (
                                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4.5, borderRadius: 999, backgroundColor: isDark ? 'rgba(16,185,129,0.12)' : '#ECFDF5', borderWidth: 1, borderColor: isDark ? 'rgba(16,185,129,0.25)' : '#A7F3D0' }}>
                                                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#10B981' }} />
                                                    <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: '#059669' }}>
                                                        AI Powered
                                                    </Text>
                                                </View>
                                            )}

                                            {/* Col 4: Action Button */}
                                            <TouchableOpacity
                                                activeOpacity={0.85}
                                                onPress={() => setSelectedClassId(classId)}
                                                style={{
                                                    flexDirection: 'row',
                                                    alignItems: 'center',
                                                    gap: 8,
                                                    paddingHorizontal: 18,
                                                    paddingVertical: 10,
                                                    borderRadius: 11,
                                                    backgroundColor: c.primary,
                                                }}
                                            >
                                                <Text style={{ fontSize: 13.5, fontFamily: 'Outfit-Bold', color: c.onPrimary }}>
                                                    Launch Exam AI
                                                </Text>
                                                <CaretRight size={14} color={c.onPrimary} weight="bold" />
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                );
                            })}
                        </ScrollView>
                    )}
                </View>
            </View>

            <GlassBottomSheet visible={showInfoModal} onClose={() => setShowInfoModal(false)}>
                <View style={{
                    backgroundColor: isDark ? '#1a2230' : '#ffffff',
                    borderTopLeftRadius: 32,
                    borderTopRightRadius: 32,
                    paddingBottom: Math.max(insets.bottom, 24),
                    height: Math.min(width * 1.5, 620),
                    paddingHorizontal: spacing.xl,
                    paddingTop: spacing.xl,
                }}>
                    <View style={{ width: 40, height: 5, backgroundColor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.1)', borderRadius: 3, alignSelf: 'center', marginBottom: spacing.md }} />

                    <Text style={{ fontSize: 18, fontFamily: 'Outfit-Bold', color: c.onSurface, textAlign: 'center', marginBottom: spacing.xl, marginTop: spacing.xs }}>
                        Exam Mode Guide
                    </Text>

                    <ScrollView showsVerticalScrollIndicator={false}>
                        <View style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: spacing.md,
                            paddingVertical: spacing.md,
                            paddingHorizontal: spacing.md,
                            borderRadius: 16,
                            backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)',
                            marginBottom: spacing.sm,
                        }}>
                            <View style={[neuInset(isDark, 10), { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }]}>
                                <Text style={{ color: c.primary, fontSize: 16, fontFamily: 'Outfit-Bold' }}>1</Text>
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: 15, fontFamily: 'Outfit-Bold', color: c.onSurface }}>Create Spaces</Text>
                                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, marginTop: 2, lineHeight: 18 }}>
                                    Organize your syllabus into custom revision spaces or use the default Important Topics checklist.
                                </Text>
                            </View>
                        </View>

                        <View style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: spacing.md,
                            paddingVertical: spacing.md,
                            paddingHorizontal: spacing.md,
                            borderRadius: 16,
                            backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)',
                            marginBottom: spacing.sm,
                        }}>
                            <View style={[neuInset(isDark, 10), { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }]}>
                                <Text style={{ color: c.primary, fontSize: 16, fontFamily: 'Outfit-Bold' }}>2</Text>
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: 15, fontFamily: 'Outfit-Bold', color: c.onSurface }}>Add Topics</Text>
                                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, marginTop: 2, lineHeight: 18 }}>
                                    Add subjects to your checklists, marking their priority to keep students focused on what matters most.
                                </Text>
                            </View>
                        </View>

                        <View style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: spacing.md,
                            paddingVertical: spacing.md,
                            paddingHorizontal: spacing.md,
                            borderRadius: 16,
                            backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)',
                            marginBottom: spacing.sm,
                        }}>
                            <View style={[neuInset(isDark, 10), { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }]}>
                                <Text style={{ color: c.primary, fontSize: 16, fontFamily: 'Outfit-Bold' }}>3</Text>
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: 15, fontFamily: 'Outfit-Bold', color: c.onSurface }}>Track Progress</Text>
                                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, marginTop: 2, lineHeight: 18 }}>
                                    As you review topics in class, check them off so students know exactly what they're prepared for.
                                </Text>
                            </View>
                        </View>
                    </ScrollView>

                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => setShowInfoModal(false)}
                        style={{
                            backgroundColor: isDark ? `${c.primary}15` : `${c.primary}10`,
                            paddingVertical: 16,
                            borderRadius: 16,
                            alignItems: 'center',
                            marginTop: spacing.md,
                            marginBottom: spacing.md
                        }}
                    >
                        <Text style={{ fontSize: 15, fontFamily: 'Outfit-Bold', color: c.primary }}>Got It, Let's Go!</Text>
                    </TouchableOpacity>
                </View>
            </GlassBottomSheet>
        </View>
    );
};

const TeacherTabBar = () => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const isChatOpen = useSyncExternalStore(subscribeChatConversation, isChatConversationOpen);
    const isPending = useAuthStore((s) => s.user?.status === 'pending');
    const isWebWide = useIsWebWide();
    const teacherSidebarCollapsed = useUIStore((s) => s.teacherSidebarCollapsed);
    const shellBg = isDark ? c.bg : '#EAF4F3';

    // A waiting teacher keeps the tab bar, but every tab except Home re-pops the
    // approval message instead of navigating. The global guard in AppNavigator
    // is the backstop for everything that does not go through a tab press.
    const blockUnlessHome = (routeName: string) => (e: any) => {
        if (isPending && routeName !== HOME_ROUTE) {
            e.preventDefault();
            showApprovalPopup();
        }
    };

    return (
        <View style={{ flex: 1, backgroundColor: shellBg }}>
        <Tab.Navigator
            tabBarPosition="bottom"
            tabBar={props => (
                <TeacherResponsiveTabBar {...props as any} />
            )}
            screenOptions={{
                swipeEnabled: !isChatOpen && !isPending,
                animationEnabled: true,
                sceneStyle: isWebWide
                    ? { paddingLeft: teacherSidebarCollapsed ? WEB_RAIL_WIDTH : TEACHER_WEB_CONTENT_OFFSET, paddingRight: 16, backgroundColor: shellBg }
                    : { backgroundColor: shellBg },
            }}
        >
            <Tab.Screen
                name="Home"
                component={TeacherDashboardScreen}
                options={{ tabBarIcon: ({ color }) => <House size={22} color={color} />, tabBarLabel: 'Home' }}
            />
            <Tab.Screen
                name="MyClasses"
                component={ClassesListScreen}
                listeners={{ tabPress: blockUnlessHome('MyClasses') }}
                options={{ tabBarIcon: ({ color }) => <BookOpen size={22} color={color} />, tabBarLabel: 'Classes' }}
            />
            <Tab.Screen
                name="Chat"
                component={ChatsListScreen}
                listeners={{ tabPress: blockUnlessHome('Chat') }}
                options={{ tabBarLabel: 'Chat' }}
            />
            <Tab.Screen
                name="ExamMode"
                component={TeacherExamModeScreen}
                listeners={{ tabPress: blockUnlessHome('ExamMode') }}
                options={{ tabBarLabel: 'Exam Ai' }}
            />
            <Tab.Screen
                name="Profile"
                component={ProfileScreen}
                listeners={{ tabPress: blockUnlessHome('Profile') }}
                options={{ tabBarIcon: ({ color }) => <User size={22} color={color} />, tabBarLabel: 'Profile' }}
            />
        </Tab.Navigator>
        </View>
    );
};

export const TeacherTabNavigator = () => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    return (
        <Stack.Navigator
      screenLayout={desktopScreenLayout}
      screenOptions={{ animation: 'slide_from_right', headerShown: false, contentStyle: { backgroundColor: c.bg } }}
    >
            <Stack.Screen name="TeacherMain" component={TeacherTabBar} />
            <Stack.Screen name="ClassView" component={ClassViewScreen} />
            <Stack.Screen name="CreateClass" component={CreateClassScreen} />
            <Stack.Screen name="UnlockWithAI" component={UnlockWithAIScreen} options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="AddAssessment" component={AddAssessmentScreen} options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="SyllabusUpload" component={SyllabusUploadScreen} options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="SyllabusReview" component={SyllabusReviewScreen} options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="SyllabusEdit" component={SyllabusEditScreen} options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="SyllabusList" component={SyllabusListScreen} options={{ presentation: 'transparentModal', animation: 'none', contentStyle: { backgroundColor: 'transparent' } }} />
            <Stack.Screen name="TeacherAnalytics" component={TeacherAnalyticsScreen} />
            <Stack.Screen name="TeacherProgression" component={TeacherProgressionScreen} />
            <Stack.Screen name="TeacherAssignmentDetails" component={TeacherAssignmentDetailsScreen} />
            <Stack.Screen name="ViewAssessment" component={ViewAssessmentScreen} />
            <Stack.Screen name="CreateNotice" component={CreateNoticeScreen} options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="CreateAssignment" component={CreateAssignmentScreen} options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="PublishMaterial" component={PublishMaterialScreen} options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="ClassSettings" component={ClassSettingsScreen} options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }} />
            <Stack.Screen name="ClassInfo" component={ClassInfoScreen} options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="StudentProfile" component={ProfileScreen} />
            <Stack.Screen name="Settings" component={SettingsScreen} />
            <Stack.Screen name="EditorSettings" component={EditorSettingsScreen} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
            <Stack.Screen name="HelpCenter" component={HelpCenterScreen} />
            <Stack.Screen name="ExamMode">
                {({ route }) => <ExamModeTab classId={(route.params as any)?.classId} />}
            </Stack.Screen>
            <Stack.Screen name="ExamTaskLearn" component={ExamTaskLearnScreen} />
            <Stack.Screen name="FinalOverallRevision" component={FinalOverallRevisionScreen} />
            <Stack.Screen name="AssessmentFlow" component={AssessmentNavigator} options={{ presentation: 'transparentModal', animation: 'none', contentStyle: { backgroundColor: 'transparent' } }} />
            <Stack.Screen name="StreakCelebration" component={StreakCelebrationScreen} options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
            <Stack.Screen name="TeacherQuiz" component={TeacherQuizScreen} />
            <Stack.Screen name="CreateQuiz" component={CreateQuizScreen} options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="EditQuiz" component={EditQuizScreen} options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="QuizReview" component={QuizReviewScreen} />
            <Stack.Screen name="TeacherContestLobby" component={TeacherContestLobbyScreen} />
            <Stack.Screen name="TeacherLiveQuiz" component={TeacherLiveQuizScreen} options={{ gestureEnabled: false }} />
            <Stack.Screen name="QuizResults" component={QuizResultsScreen} />
        </Stack.Navigator>
    );
};

