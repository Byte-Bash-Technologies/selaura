import React, { useEffect, useState, useCallback, useMemo, useSyncExternalStore } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ImageBackground, Platform, useWindowDimensions, Modal, ActivityIndicator } from 'react-native';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { usePolling } from '../hooks/usePolling';
import { BlurView } from 'expo-blur';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useNavigation, useNavigationState, NavigationProp } from '@react-navigation/native';
import { isChatConversationOpen, subscribeChatConversation } from '../hooks/chatLock';
import { useTheme } from '../theme/ThemeContext';
import { useNeuColors, neuInset, neuSilkyRaised, neuRaised } from '../theme/neuTheme';
import { useAuthStore } from '../stores/authStore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBottomSpacing } from '../components/ui/NeuTabBar';
import { StudentResponsiveTabBar, StudentWebSidebar, STUDENT_WEB_CONTENT_OFFSET, WEB_RAIL_WIDTH } from '../components/nav/StudentWebSidebar';
import { sidebarMotion } from '../components/nav/sidebarMotion';
import { StudentTopBar } from '../components/ui/StudentTopBar';
import { useIsWebWide } from '../hooks/useIsWebWide';
import { desktopScreenLayout } from '../components/layout/DesktopContent';
import { SelauraAvatar, STUDENT_AVATAR_COUNT } from '../components/ui/SelauraAvatar';
import { ClassCard } from '../components/ui/ClassCard';
import { House, BookOpen, Bell, User, CaretLeft, ChatCircle, Fire, Lightning, Trophy, MagnifyingGlass, DotsThreeVertical, Trash, Info, Star, MagnifyingGlass as SearchIcon, CaretRight, CaretDown } from 'phosphor-react-native';
import { SelauraLogo } from '../components/ui/SelauraLogo';
import { QubixLogo } from '../components/ui/QubixLogo';
import { SectionNav } from '../components/nav/SectionNav';
import { CODING_TABS, CodingTab, tabFromParams } from '../coding/constants';
import { openCodingSection } from '../coding/utils';

import { StudentStreakScreen } from '../screens/student/StudentStreakScreen';
import { LeaderboardScreen } from '../screens/student/LeaderboardScreen';

import { StudentDashboard } from '../screens/student/StudentDashboard';
import { StudentMyClassesScreen } from '../screens/student/StudentMyClassesScreen';
import { StudentAssignmentsScreen } from '../screens/student/StudentAssignmentsScreen';
import { StudentAssessmentsScreen } from '../screens/student/StudentAssessmentsScreen';
import { NotificationsScreen } from '../screens/notifications/NotificationsScreen';
import { ProfileScreen } from '../screens/common/ProfileScreen';
import { ChatsListScreen } from '../screens/common/ChatsListScreen';
import { SettingsScreen } from '../screens/common/SettingsScreen';
import { EditorSettingsScreen } from '../screens/common/EditorSettingsScreen';
import { HelpCenterScreen } from '../screens/common/HelpCenterScreen';
import { JoinClassScreen } from '../screens/student/JoinClassScreen';
import { ClassViewScreen } from '../screens/class/ClassViewScreen';
import { StudentClassSettingsScreen } from '../screens/student/StudentClassSettingsScreen';
import { StudentSyllabusScreen } from '../screens/student/StudentSyllabusScreen';
import { StudentAssessmentFlowScreen } from '../screens/student/StudentAssessmentFlowScreen';
import { StudentAssignmentSubmitScreen } from '../screens/student/StudentAssignmentSubmitScreen';
import { ExamModeTab } from '../screens/class/tabs/ExamModeTab';
import { StudentExamModeScreen } from '../screens/student/StudentExamModeScreen';
import { ExamTaskLearnScreen } from '../screens/student/ExamTaskLearnScreen';
import { FinalOverallRevisionScreen } from '../screens/student/FinalOverallRevisionScreen';
import { ChatTab } from '../screens/class/tabs/ChatTab';
import { StreakCelebrationScreen } from '../screens/student/StreakCelebrationScreen';
import { CourseScreen } from '../coding/screens/CourseScreen';
import { LevelScreen } from '../coding/screens/LevelScreen';
import { ProblemScreen } from '../coding/screens/ProblemScreen';
import { CodingContestsScreen } from '../coding/screens/CodingContestsScreen';
import { CodingContestDetailScreen } from '../coding/screens/CodingContestDetailScreen';
import { StudentQuizScreen } from '../screens/student/quiz/StudentQuizScreen';
import { QuizWaitingRoomScreen } from '../screens/student/quiz/QuizWaitingRoomScreen';
import { StudentLiveQuizScreen } from '../screens/student/quiz/StudentLiveQuizScreen';
import { StudentQuizResultScreen } from '../screens/student/quiz/StudentQuizResultScreen';
import { AptitudeHomeScreen } from '../aptitude/screens/AptitudeHomeScreen';
import { AptitudeUnitScreen } from '../aptitude/screens/AptitudeUnitScreen';
import { AptitudeNodeScreen } from '../aptitude/screens/AptitudeNodeScreen';
import { AptitudeLeaderboardScreen } from '../aptitude/screens/AptitudeLeaderboardScreen';
import { AptitudePracticeScreen } from '../aptitude/screens/AptitudePracticeScreen';
import { AptitudeMockTestsScreen } from '../aptitude/screens/AptitudeMockTestsScreen';
import { AptitudeContestsScreen } from '../aptitude/screens/AptitudeContestsScreen';
import { AptitudeSpeedScreen } from '../aptitude/screens/AptitudeSpeedScreen';
import { AptitudeFormulasScreen } from '../aptitude/screens/AptitudeFormulasScreen';
import { AptitudeMistakesScreen } from '../aptitude/screens/AptitudeMistakesScreen';
import { AptitudeAnalyticsScreen } from '../aptitude/screens/AptitudeAnalyticsScreen';
import { ClassListSkeleton } from '../components/ui/StateViews';
import { ModernLoader } from '../components/ui/ModernLoader';
import { spacing } from '../theme/tokens';
import { RealtimeDateBadge } from '../components/ui/RealtimeDateBadge';
import { classService, chatService, buildChatPreview, normalizeMessage } from '../services/dataService';
import { useNotificationStore } from '../stores/notificationStore';
import { useChatStore } from '../stores/chatStore';
import { useUIStore } from '../stores/uiStore';
import { GlobalChatSearchModal } from '../components/chat/GlobalChatSearchModal';
import * as Haptics from 'expo-haptics';

const Tab = createMaterialTopTabNavigator();
const Stack = createNativeStackNavigator();

const BellWithBadge = ({ color, size }: { color: string; size: number }) => {
    const unreadCount = useNotificationStore((s) => s.unreadCount);
    return (
        <View>
            <Bell size={22} color={color} />
            {unreadCount > 0 && (
                <View style={[styles.iconBadge, { backgroundColor: '#ef4444' }]}>
                    <Text style={styles.iconBadgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
                </View>
            )}
        </View>
    );
};

const StudentChatScreen = ({ navigation, route }: { navigation: any; route: any }) => {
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

    const roleLabel = 'Student';
    const displayName = user?.full_name || 'Student';
    const headerSurface = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.02)';
    const headerBorder = c.outlineVariant;

    const handleClearChat = () => {
        if (!selectedClassId) return;
        chatStore.setMessages(selectedClassId, []);
        alert('Chat cleared locally.');
    };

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
        const data = classes.length ? classes : await classService.listForStudent();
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
                // Always reflect the server count (including 0) so a chat
                // read elsewhere clears the badge on the list too.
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
    // Replaces the `newMessage` socket event; the server is now polled for the
    // newest message per class, so previews and badges stay current.
    const isFocused = useIsFocused();
    usePolling(
        async () => {
            const fresh = await refreshPreviews();
            setLastMessages((prev) => ({ ...prev, ...fresh }));
        },
        10_000,
        isFocused && !selectedClassId,
    );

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
                {/* Desktop Topbar */}
                {isWebWide && (
                    <View
                        style={{
                            borderBottomWidth: 1,
                            borderBottomColor: headerBorder,
                            backgroundColor: isDark ? c.surface : '#FFFFFF',
                            paddingHorizontal: spacing['2xl'],
                            paddingTop: spacing.xl,
                            paddingBottom: spacing.lg,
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
                                    <SelauraAvatar
                                        type="student"
                                        index={user?.avatar || ((user?.full_name?.charCodeAt(0) || 0) % STUDENT_AVATAR_COUNT) + 1}
                                        size={32}
                                    />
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

                {/* Mobile Topbar */}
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

                {/* Desktop List Header */}
                {isWebWide && (
                    <View style={{ paddingHorizontal: spacing['2xl'], paddingTop: spacing.lg, paddingBottom: spacing.md }}>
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

                {/* Chat Rows */}
                <View style={{ flex: 1 }}>
                    {loading ? (
                        <ModernLoader type="skeleton-chat" />
                    ) : sortedClasses.length === 0 ? (
                        <View style={{ padding: spacing['3xl'], alignItems: 'center', justifyContent: 'center' }}>
                            <ChatCircle size={40} color={c.onSurfaceVariant} weight="duotone" />
                            <Text style={{ fontSize: 17, fontFamily: 'Outfit-Bold', color: c.onSurface, marginTop: spacing.md }}>No chats available</Text>
                            <Text style={{ color: c.onSurfaceVariant, fontSize: 14, fontFamily: 'Outfit-Medium', marginTop: 4 }}>
                                You will see chat rooms once you are enrolled in classes.
                            </Text>
                        </View>
                    ) : (
                        <ScrollView
                            showsVerticalScrollIndicator={false}
                            contentContainerStyle={{ paddingBottom: bottomSpacing + spacing.xl }}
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
    );
};

const StudentTabBar = () => {
    const { colors, isDark } = useTheme();
    const c = useNeuColors(isDark);
    const { user } = useAuthStore();
    const navigation = useNavigation<any>();
    const isChatOpen = useSyncExternalStore(subscribeChatConversation, isChatConversationOpen);
    const isWebWide = useIsWebWide();
    const studentSidebarCollapsed = useUIStore((s) => s.studentSidebarCollapsed);
    const insets = useSafeAreaInsets();

    // The Home dashboard is a self-contained, Selaura-branded landing page with
    // its own bottom nav. Hide the shared top bar and tab bar there so it keeps
    // a single navigation surface.
    const focusedTab = useNavigationState((state: any) => {
        const routes: any[] = state?.routes ?? [];
        let mainRoute: any;
        for (let i = routes.length - 1; i >= 0; i--) {
            if (routes[i]?.name === 'StudentMain') {
                mainRoute = routes[i];
                break;
            }
        }
        const tabState = mainRoute?.state;
        return tabState?.routes?.[tabState?.index ?? 0]?.name
            ?? mainRoute?.params?.screen
            ?? 'Home';
    });
    const isHomeTab = focusedTab === 'Home';

    // The tab navigator's own state. On wide web the sidebar is rendered next
    // to the navigator (not inside its tabBar slot), so it needs the routes
    // and focused index from here.
    const tabState = useNavigationState((state: any) => {
        const routes: any[] = state?.routes ?? [];
        for (let i = routes.length - 1; i >= 0; i--) {
            if (routes[i]?.name === 'StudentMain') return routes[i]?.state;
        }
        return undefined;
    });

    const fallbackTabRoutes = useMemo(
        () => [
            { key: 'Home', name: 'Home' },
            { key: 'MyClasses', name: 'MyClasses' },
            { key: 'Chat', name: 'Chat' },
            { key: 'Activity', name: 'Activity' },
            { key: 'Profile', name: 'Profile' },
            { key: 'DSA', name: 'DSA' },
        ],
        [],
    );
    const sidebarRoutes = tabState?.routes ?? fallbackTabRoutes;
    const sidebarIndex = tabState?.index
        ?? Math.max(0, sidebarRoutes.findIndex((route: any) => route.name === focusedTab));
    const sidebarState = { routes: sidebarRoutes, index: sidebarIndex };
    const codingRoute = sidebarRoutes.find((route: any) => route.name === 'DSA');
    const activeCodingTab = tabFromParams(codingRoute?.params?.section) ?? 'overview';
    const sidebarWidth = studentSidebarCollapsed
        ? WEB_RAIL_WIDTH
        : STUDENT_WEB_CONTENT_OFFSET;

    // The sidebar lives outside the tab navigator on desktop, so tab presses
    // are routed back through the parent stack.
    const sidebarNavigation = useMemo(() => ({
        emit: () => ({ defaultPrevented: false }),
        getParent: () => undefined,
        navigate: (name: string) => {
            if (name === 'Aptitude' || name === 'Notifications' || name === 'Profile') {
                navigation.navigate(name);
                return;
            }
            navigation.navigate('StudentMain', { screen: name });
        },
    }), [navigation]);

    const showDesktopSidebar = isWebWide && !isHomeTab && focusedTab !== 'DSA';
    const showCodingSidebar = isWebWide && focusedTab === 'DSA';

    const SeluraBar = () => {
        const insets = useSafeAreaInsets();
        return (
            <ImageBackground
                source={require('../../assets/header-bg.png')}
                style={{ paddingTop: Math.max(insets.top, Platform.OS === 'ios' ? 48 : 36) + spacing.xs, paddingBottom: spacing.lg, paddingHorizontal: spacing.xl, marginBottom: spacing.md, overflow: 'hidden' }}
                imageStyle={{ borderBottomLeftRadius: 24, borderBottomRightRadius: 24, transform: [{ scale: 1.25 }] }}
                resizeMode="cover"
            >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                        <SelauraLogo size={36} />
                        <Text style={{ fontSize: 20, fontFamily: 'Outfit-Bold', color: '#ffffff', letterSpacing: -0.3 }}>Selaura</Text>
                    </View>
                    <TouchableOpacity onPress={() => navigation?.navigate('Notifications')} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.2)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' }}>
                        <BellWithBadge color="#ffffff" size={18} />
                    </TouchableOpacity>
                </View>
            </ImageBackground>
        );
    };

    const tabNavigator = (
        <Tab.Navigator id="StudentTabs"
            tabBarPosition="bottom"
            tabBar={isWebWide
                ? () => null
                : props => {
                    const focusedRoute = props.state.routes[props.state.index];
                    const routes = props.state.routes.filter((route) =>
                        ['MyClasses', 'Chat', 'Activity'].includes(route.name),
                    );
                    const index = routes.findIndex((route) => route.key === focusedRoute.key);
                    if (index < 0) return null;

                    return (
                        <StudentResponsiveTabBar
                            {...props as any}
                            state={{ ...props.state, routes, index }}
                            icons={{ Activity: Trophy }}
                        />
                    );
                }}
            screenOptions={{
                swipeEnabled: !isChatOpen,
                animationEnabled: !isWebWide,
                sceneStyle: { backgroundColor: isDark ? c.bg : '#EAF4F3' },
            }}
        >
            <Tab.Screen
                name="Home"
                component={StudentDashboard}
                options={{ tabBarIcon: ({ color }: { color: string }) => <House size={22} color={color} />, tabBarLabel: 'Home', tabBarStyle: { display: 'none' } } as any}
            />
            <Tab.Screen
                name="MyClasses"
                component={StudentMyClassesScreen}
                options={{ tabBarIcon: ({ color }) => <BookOpen size={22} color={color} />, tabBarLabel: 'Classes' }}
            />
            <Tab.Screen
                name="Chat"
                component={ChatsListScreen}
                options={{ tabBarIcon: ({ color }) => <ChatCircle size={22} color={color} />, tabBarLabel: 'Chat' }}
            />
            <Tab.Screen
                name="Activity"
                component={LeaderboardScreen}
                options={{ tabBarIcon: ({ color }) => <Trophy size={22} color={color} />, tabBarLabel: 'Activity' }}
            />
            <Tab.Screen
                name="Profile"
                component={ProfileScreen}
                options={{ tabBarIcon: ({ color }) => <User size={22} color={color} />, tabBarLabel: 'Profile' }}
            />
            <Tab.Screen
                name="DSA"
                component={CourseScreen}
                options={{ tabBarIcon: ({ color }) => <QubixLogo size={22} color={color} />, tabBarLabel: 'Codes' }}
            />
        </Tab.Navigator>
    );

    if (isWebWide) {
        // Desktop shell: a full-height rail beside the content column, with the
        // top bar starting to its right. Coders swaps in its section routes;
        // Home stays full width as a self-contained dashboard.
        return (
            <View style={{ flex: 1, flexDirection: 'row', backgroundColor: isDark ? c.bg : '#EAF4F3' }}>
                {showCodingSidebar ? (
                    <SectionNav
                        items={CODING_TABS}
                        activeKey={activeCodingTab}
                        onSelect={(key) => openCodingSection(navigation, key as CodingTab)}
                        onBrandPress={() => navigation.navigate('StudentMain', { screen: 'Home' })}
                    />
                ) : showDesktopSidebar && (
                    <View
                        style={[
                            { width: sidebarWidth, zIndex: 30, backgroundColor: '#0A3A35' },
                            sidebarMotion(studentSidebarCollapsed, 'width'),
                        ]}
                    >
                        <StudentWebSidebar
                            state={sidebarState}
                            descriptors={{}}
                            navigation={sidebarNavigation}
                            icons={{ Activity: Trophy, DSA: QubixLogo }}
                        />
                    </View>
                )}
                <View style={{ flex: 1, minWidth: 0 }}>
                    {!isHomeTab && <StudentTopBar showBrand={false} />}
                    <View style={{ flex: 1 }}>{tabNavigator}</View>
                </View>
            </View>
        );
    }

    return (
        <View style={{ flex: 1, backgroundColor: isDark ? c.bg : '#EAF4F3' }}>
            {!isHomeTab && <StudentTopBar />}
            {/* Pull the tabs under the top bar's safe-area portion: every tab
                screen already pads its header by `insets.top`, so the bar and
                those headers meet without a double gap. The Home dashboard has
                no shared top bar and pads its own header, so it starts at 0. */}
            <View style={{ flex: 1, marginTop: isHomeTab ? 0 : -insets.top }}>
                {tabNavigator}
            </View>
        </View>
    );
};

export const StudentTabNavigator = () => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    return (
        <Stack.Navigator id="StudentStack"
      screenLayout={desktopScreenLayout}
      screenOptions={{ animation: 'slide_from_right', headerShown: false, contentStyle: { backgroundColor: c.bg } }}
    >
            <Stack.Screen name="StudentMain" component={StudentTabBar} />
            <Stack.Screen name="ClassView" component={ClassViewScreen} />
            <Stack.Screen name="ClassSettings" component={StudentClassSettingsScreen} options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }} />
            <Stack.Screen name="SyllabusList" component={StudentSyllabusScreen} />
            <Stack.Screen name="Profile" component={ProfileScreen} />
            <Stack.Screen name="MyStreaks" component={StudentStreakScreen} />
            <Stack.Screen name="Settings" component={SettingsScreen} />
            <Stack.Screen name="EditorSettings" component={EditorSettingsScreen} />
            <Stack.Screen name="StudentAssessmentFlow" component={StudentAssessmentFlowScreen} />
            <Stack.Screen name="StudentAssignmentSubmit" component={StudentAssignmentSubmitScreen} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
            <Stack.Screen name="HelpCenter" component={HelpCenterScreen} />
            <Stack.Screen name="JoinClass" component={JoinClassScreen} />
            <Stack.Screen name="ExamMode" component={StudentExamModeScreen} />
            <Stack.Screen name="ExamModeHub" component={StudentExamModeScreen} />
            <Stack.Screen name="ExamTaskLearn" component={ExamTaskLearnScreen} />
            <Stack.Screen name="FinalOverallRevision" component={FinalOverallRevisionScreen} />
            <Stack.Screen name="ExamClassTeacherMode">
                {({ route }) => <ExamModeTab classId={(route.params as any)?.classId} />}
            </Stack.Screen>
            <Stack.Screen name="StreakCelebration" component={StreakCelebrationScreen} options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
            <Stack.Screen name="DSALevel" component={LevelScreen} />
            <Stack.Screen name="DSAProblem" component={ProblemScreen} />
            <Stack.Screen name="CodingContests" component={CodingContestsScreen} />
            <Stack.Screen name="CodingContest" component={CodingContestDetailScreen} />
            <Stack.Screen name="StudentQuiz" component={StudentQuizScreen} />
            <Stack.Screen name="QuizWaitingRoom" component={QuizWaitingRoomScreen} options={{ gestureEnabled: false }} />
            <Stack.Screen name="StudentLiveQuiz" component={StudentLiveQuizScreen} options={{ gestureEnabled: false, presentation: 'fullScreenModal' }} />
            <Stack.Screen name="StudentQuizResult" component={StudentQuizResultScreen} />
            <Stack.Screen name="Aptitude" component={AptitudeHomeScreen} />
            <Stack.Screen name="AptitudeUnit" component={AptitudeUnitScreen} />
            <Stack.Screen name="AptitudeNode" component={AptitudeNodeScreen} />
            <Stack.Screen name="AptitudeLeaderboard" component={AptitudeLeaderboardScreen} />
            <Stack.Screen name="AptitudePractice" component={AptitudePracticeScreen} />
            <Stack.Screen name="AptitudeMockTests" component={AptitudeMockTestsScreen} />
            <Stack.Screen name="AptitudeContests" component={AptitudeContestsScreen} />
            <Stack.Screen name="AptitudeSpeed" component={AptitudeSpeedScreen} />
            <Stack.Screen name="AptitudeFormulas" component={AptitudeFormulasScreen} />
            <Stack.Screen name="AptitudeMistakes" component={AptitudeMistakesScreen} />
            <Stack.Screen name="AptitudeAnalytics" component={AptitudeAnalyticsScreen} />
        </Stack.Navigator>
    );
};

const styles = StyleSheet.create({
    iconBadge: {
        position: 'absolute',
        top: -4,
        right: -8,
        minWidth: 16,
        height: 16,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 3,
    },
    iconBadgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
});
