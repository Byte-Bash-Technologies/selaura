import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, TextInput,
    RefreshControl, Platform, ScrollView, useWindowDimensions, Modal, ActivityIndicator, ViewStyle,
} from 'react-native';
import Reanimated, { useSharedValue, useAnimatedStyle, withSpring, withTiming, withSequence, Easing } from 'react-native-reanimated';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { usePolling } from '../../hooks/usePolling';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuInset, neuRaised } from '../../theme/neuTheme';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { useChatStore } from '../../stores/chatStore';
import { useEnrollmentStore } from '../../stores/enrollmentStore';
import { classService, chatService, buildChatPreview } from '../../services/dataService';
import { GlobalChatSearchModal } from '../../components/chat/GlobalChatSearchModal';
import { ChatTab } from '../class/tabs/ChatTab';
import { spacing, borderRadius } from '../../theme/tokens';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBottomSpacing } from '../../components/ui/NeuTabBar';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { useIsWebWide } from '../../hooks/useIsWebWide';
import { usePagerResize } from '../../hooks/usePagerResize';
import { useWebTrackpadSwipe } from '../../hooks/useWebTrackpadSwipe';
import { formatRelativeTime } from '../../utils/dateUtils';
import * as Haptics from 'expo-haptics';
import { GroupChatIllustration } from '../../components/ui/GroupChatIllustration';
import {
    MagnifyingGlass, CaretLeft, ChatCircle,
    DotsThreeVertical, Trash, Star, X, ChatText,
} from 'phosphor-react-native';

const WEB_INPUT_RESET = Platform.OS === 'web'
    ? ({ outlineStyle: 'none', outlineWidth: 0, outlineColor: 'transparent', boxShadow: 'none', backgroundColor: 'transparent' } as any)
    : undefined;

// Chat rows reuse the class list's visual language: a soft gradient tile for
// the subject initials and a bordered card per conversation.
const CHAT_TILE_GRADIENTS: [string, string][] = [
    ['#0F766E', '#2DD4BF'],
    ['#0E7490', '#22D3EE'],
    ['#1D4ED8', '#60A5FA'],
    ['#6D28D9', '#A78BFA'],
    ['#B45309', '#FBBF24'],
    ['#BE123C', '#FB7185'],
    ['#047857', '#34D399'],
    ['#334155', '#94A3B8'],
];

const getChatAccent = (name: string): [string, string] => {
    let hash = 0;
    for (let i = 0; i < name.length; i += 1) {
        hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
    }
    return CHAT_TILE_GRADIENTS[hash % CHAT_TILE_GRADIENTS.length];
};

const getChatInitials = (name: string) => {
    const words = name.trim().split(/\s+/).filter((word) => /[a-z0-9]/i.test(word));
    if (words.length === 0) return 'C';
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
};

/** Replaces the old shimmer skeleton with a quiet, label-sized loader. */
const ChatListLoading = ({ spinnerColor, textColor }: { spinnerColor: string; textColor: string }) => (
    <View style={{ paddingVertical: spacing['2xl'], alignItems: 'center', justifyContent: 'center', gap: spacing.sm }}>
        <ActivityIndicator color={spinnerColor} />
        <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: textColor }}>Loading chats…</Text>
    </View>
);

type ChatFilter = 'all' | 'unread';

const AnimatedChatFilterPills = ({
    filters,
    activeFilter,
    onSelectFilter,
    c,
    isDark,
    style,
}: {
    filters: Array<{ id: ChatFilter; label: string }>;
    activeFilter: ChatFilter;
    onSelectFilter: (id: ChatFilter) => void;
    c: any;
    isDark: boolean;
    style?: ViewStyle;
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
                styles.chatFilterTrack,
                {
                    backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
                    borderColor: c.outlineVariant,
                    position: 'relative',
                },
                style,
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
            {filters.map((f) => {
                const active = activeFilter === f.id;
                return (
                    <TouchableOpacity
                        key={f.id}
                        activeOpacity={0.8}
                        onLayout={(e) => handlePillLayout(f.id, e.nativeEvent.layout)}
                        onPress={() => {
                            if (f.id !== activeFilter) {
                                onSelectFilter(f.id);
                            }
                        }}
                        style={styles.chatFilterBtn}
                    >
                        <Text
                            style={[
                                styles.chatFilterBtnText,
                                {
                                    color: active ? '#FFFFFF' : c.onSurfaceVariant,
                                    fontFamily: active ? 'Outfit-Bold' : 'Outfit-Medium',
                                    fontWeight: active ? '700' : '500',
                                },
                            ]}
                        >
                            {f.label}
                        </Text>
                    </TouchableOpacity>
                );
            })}
        </View>
    );
};

export const ChatsListScreen: React.FC<{ navigation: any; route: any }> = ({ navigation, route }) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const insets = useSafeAreaInsets();
    const { bottomSpacing } = useBottomSpacing();
    const { isDesktop, width: winWidth } = useResponsiveLayout();
    const isWebWide = useIsWebWide();
    const { width } = useWindowDimensions();
    const user = useAuthStore((s) => s.user);
    const currentUserId = user?.id;
    const isTeacher = user?.role === 'teacher';

    // Students read the shared enrollment cache (same list as Home/My Classes);
    // teachers keep their own subject list.
    const enrollments = useEnrollmentStore((s) => s.enrollments);
    const loadEnrollmentFirstPage = useEnrollmentStore((s) => s.loadFirstPage);
    const enrollmentsLoading = useEnrollmentStore((s) => s.loading);
    const enrollmentsLoadingMore = useEnrollmentStore((s) => s.loadingMore);
    const enrollmentsUpdatedAt = useEnrollmentStore((s) => s.updatedAt);
    const [teacherClasses, setTeacherClasses] = useState<any[]>([]);
    const classes = (isTeacher ? teacherClasses : enrollments) as any[];
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
    const [selectedClassName, setSelectedClassName] = useState<string | null>(null);
    const [lastMessages, setLastMessages] = useState<Record<string, { text: string; sender: string; time: string; timestamp?: number }>>({});
    const [fetchingPreviews, setFetchingPreviews] = useState<Record<string, boolean>>({});
    const [searchModalVisible, setSearchModalVisible] = useState(false);
    const [showInnerChatSearch, setShowInnerChatSearch] = useState(false);
    const [showStarredMessages, setShowStarredMessages] = useState(false);
    const [autoScrollTrigger, setAutoScrollTrigger] = useState<{ id: string; t: number } | null>(null);
    const [showOptionsMenu, setShowOptionsMenu] = useState(false);
    const [filter, setFilter] = useState<ChatFilter>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [searchFocused, setSearchFocused] = useState(false);

    const chatStore = useChatStore();
    const unreadCounts = chatStore.unreadCounts;

    const headerSurface = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.02)';
    const headerBorder = c.outlineVariant;

    const convOpacity = useSharedValue(1);
    const convTranslateX = useSharedValue(0);

    const pillY = useSharedValue(0);
    const pillHeight = useSharedValue(66);
    const pillOpacity = useSharedValue(0);
    const rowLayoutsRef = useRef<Record<string, { y: number; height: number }>>({});

    const animatePillTo = useCallback((y: number, height: number) => {
        const iosEase = Easing.bezier(0.32, 0.72, 0, 1);
        if (pillOpacity.value < 0.1) {
            pillY.value = y;
            pillHeight.value = height;
            pillOpacity.value = withTiming(1, { duration: 180, easing: iosEase });
        } else {
            pillY.value = withTiming(y, { duration: 280, easing: iosEase });
            pillHeight.value = withTiming(height, { duration: 280, easing: iosEase });
            pillOpacity.value = withTiming(1, { duration: 180, easing: iosEase });
        }
    }, [pillY, pillHeight, pillOpacity]);

    useEffect(() => {
        if (!selectedClassId) {
            pillOpacity.value = withTiming(0, { duration: 160 });
            return;
        }
        const layout = rowLayoutsRef.current[`${filter}:${selectedClassId}`];
        if (layout) {
            animatePillTo(layout.y, layout.height);
        } else {
            pillOpacity.value = withTiming(0, { duration: 150 });
        }
    }, [selectedClassId, filter, animatePillTo, pillOpacity]);

    const convAnimStyle = useAnimatedStyle(() => ({
        opacity: convOpacity.value,
        transform: [{ translateX: convTranslateX.value }],
    }));

    const pillAnimStyle = useAnimatedStyle(() => ({
        opacity: pillOpacity.value,
        height: pillHeight.value,
        transform: [{ translateY: pillY.value }],
    }));

    const handleClearChat = () => {
        if (!selectedClassId) return;
        chatStore.setMessages(selectedClassId, []);
        (global as any).alert?.('Chat cleared locally.');
    };

    const openChat = useCallback((classId: string, cn: string) => {
        if (classId === selectedClassId) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
        chatStore.resetUnread(classId);
        chatService.markAllRead(classId).catch(() => { });
        convOpacity.value = 1;
        convTranslateX.value = 18;
        convTranslateX.value = withTiming(0, { duration: 240, easing: Easing.bezier(0.32, 0.72, 0, 1) });
        setSelectedClassId(classId);
        setSelectedClassName(cn);
        setAutoScrollTrigger(null);
    }, [chatStore, selectedClassId, convOpacity, convTranslateX]);

    const closeChat = useCallback(() => {
        setSelectedClassId(null);
        setSelectedClassName(null);
        setAutoScrollTrigger(null);
    }, []);

    const totalUnread = useMemo(() => Object.values(unreadCounts).reduce((a: number, b: any) => a + (b || 0), 0), [unreadCounts]);

    const chatFilters = useMemo<Array<{ id: ChatFilter; label: string }>>(() => [
        { id: 'all', label: 'All' },
        { id: 'unread', label: totalUnread > 0 ? `Unread (${totalUnread})` : 'Unread' },
    ], [totalUnread]);

    const getSortedClassesForFilter = useCallback((f: ChatFilter) => {
        let list = [...classes].sort((a, b) => {
            const classIdA = a.subject_id || a.id;
            const classIdB = b.subject_id || b.id;
            const timeA = lastMessages[classIdA]?.timestamp || 0;
            const timeB = lastMessages[classIdB]?.timestamp || 0;
            if (timeA !== timeB) return timeB - timeA;
            const nameA = a.subjects?.class_name || a.subjects?.name || a.name || '';
            const nameB = b.subjects?.class_name || b.subjects?.name || b.name || '';
            return nameA.localeCompare(nameB);
        });
        if (f === 'unread') {
            list = list.filter((cls: any) => (unreadCounts[cls.subject_id || cls.id] || 0) > 0);
        }
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            list = list.filter((cls: any) => {
                const cn = (cls.subjects?.class_name || cls.subjects?.name || cls.name || '').toLowerCase();
                const last = lastMessages[cls.subject_id || cls.id];
                return cn.includes(q) || (last?.text || '').toLowerCase().includes(q);
            });
        }
        return list;
    }, [classes, lastMessages, searchQuery, unreadCounts]);

    const mainPagerRef = useRef<ScrollView>(null);
    const [mainPageWidth, setMainPageWidth] = useState(0);
    const isProgrammaticScrollMain = useRef(false);
    const activeIndex = filter === 'all' ? 0 : 1;
    const pagerResizingMain = usePagerResize(mainPagerRef, mainPageWidth, activeIndex);

    const sidebarPagerRef = useRef<ScrollView>(null);
    const [sidebarPageWidth, setSidebarPageWidth] = useState(0);
    const isProgrammaticScrollSidebar = useRef(false);
    const pagerResizingSidebar = usePagerResize(sidebarPagerRef, sidebarPageWidth, activeIndex);

    const handleSelectFilter = useCallback((f: ChatFilter) => {
        setFilter(f);
        const idx = f === 'all' ? 0 : 1;
        if (mainPagerRef.current && mainPageWidth > 0) {
            isProgrammaticScrollMain.current = true;
            mainPagerRef.current.scrollTo({ x: idx * mainPageWidth, animated: true });
            setTimeout(() => { isProgrammaticScrollMain.current = false; }, 350);
        }
        if (sidebarPagerRef.current && sidebarPageWidth > 0) {
            isProgrammaticScrollSidebar.current = true;
            sidebarPagerRef.current.scrollTo({ x: idx * sidebarPageWidth, animated: true });
            setTimeout(() => { isProgrammaticScrollSidebar.current = false; }, 350);
        }
    }, [mainPageWidth, sidebarPageWidth]);

    useWebTrackpadSwipe(
        ['all', 'unread'],
        filter,
        (newTab) => handleSelectFilter(newTab as ChatFilter),
        true
    );

    useEffect(() => {
        navigation.setOptions({
            tabBarStyle: selectedClassId && !isWebWide && !isDesktop ? { display: 'none' } : undefined,
        });
    }, [selectedClassId, isWebWide, isDesktop]);

    useEffect(() => {
        if (route.params?.openSearch) { setShowInnerChatSearch(true); navigation.setParams({ openSearch: undefined }); }
        if (route.params?.openStarred) { setShowStarredMessages(true); navigation.setParams({ openStarred: undefined }); }
        if (route.params?.classId) {
            const cn = route.params?.className;
            setSelectedClassId(route.params.classId);
            if (cn) setSelectedClassName(cn);
            navigation.setParams({ classId: undefined, className: undefined });
        }
        if (route.params?.autoScrollToMessageId) {
            const msgId = route.params.autoScrollToMessageId;
            navigation.setParams({ autoScrollToMessageId: undefined });
            setAutoScrollTrigger({ id: msgId, t: Date.now() });
        }
    }, [route.params]);

    const refreshPreviews = useCallback(async (): Promise<Record<string, { text: string; sender: string; time: string; timestamp?: number }>> => {
        let list: any[] = [];
        if (isTeacher) {
            list = teacherClasses.length ? teacherClasses : await classService.listForTeacher();
            if (!teacherClasses.length) setTeacherClasses(list || []);
        } else {
            if (!useEnrollmentStore.getState().enrollments.length) {
                await loadEnrollmentFirstPage();
            }
            list = useEnrollmentStore.getState().enrollments;
        }
        list = list || [];
        setFetchingPreviews(Object.fromEntries(list.map((x: any) => [x.subject_id || x.id, true])));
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
                useChatStore.setState((s: any) => ({ unreadCounts: { ...s.unreadCounts, [classId]: unread } }));
            } catch { }
            finally { setFetchingPreviews((prev) => ({ ...prev, [classId]: false })); }
        }));
        return fresh;
    }, [teacherClasses, currentUserId, isTeacher, loadEnrollmentFirstPage]);

    useFocusEffect(useCallback(() => {
        if (selectedClassId && isDesktop) return; // keep polling? still refresh previews in background
        let cancelled = false;
        (async () => {
            setLoading(true);
            try {
                const fresh = await refreshPreviews();
                if (!cancelled) setLastMessages((prev) => ({ ...prev, ...fresh }));
            } catch { } finally { if (!cancelled) setLoading(false); }
        })();
        return () => { cancelled = true; };
    }, [refreshPreviews, selectedClassId, isDesktop]));

    // Students page through the shared enrollment cache 21 at a time; load the
    // next page (and its previews) when a list is scrolled near the bottom.
    const loadMoreChats = useCallback(async () => {
        if (isTeacher) return;
        const store = useEnrollmentStore.getState();
        if (!store.hasMore || store.loadingMore || store.loading) return;
        await store.loadMore();
        const fresh = await refreshPreviews();
        setLastMessages((prev) => ({ ...prev, ...fresh }));
    }, [isTeacher, refreshPreviews]);

    const handleChatListScroll = useCallback((event: any) => {
        const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
        if (contentOffset.y + layoutMeasurement.height >= contentSize.height - 240) {
            void loadMoreChats();
        }
    }, [loadMoreChats]);

    const showLoading = isTeacher ? loading : enrollmentsLoading && enrollmentsUpdatedAt === 0;

    const isFocused = useIsFocused();
    usePolling(async () => {
        const fresh = await refreshPreviews();
        setLastMessages((prev) => ({ ...prev, ...fresh }));
    }, 10_000, isFocused);

    // ---------- Chat row ----------
    const renderChatRow = (cls: any, compact = false, listFilterKey?: ChatFilter) => {
        const classId = cls.subject_id || cls.id;
        const cn = cls.subjects?.class_name || cls.subjects?.name || cls.name || 'Untitled Class';
        const lastMsg = lastMessages[classId];
        const unreadCount = unreadCounts[classId] || 0;
        const isSelected = selectedClassId === classId;
        const timeDisplay = lastMsg?.timestamp
            ? formatRelativeTime(lastMsg.timestamp)
            : (lastMsg?.time || '');

        const cardBg = !compact && isSelected
            ? (isDark ? 'rgba(255,255,255,0.10)' : '#FFFFFF')
            : 'transparent';

        return (
            <TouchableOpacity
                key={cls.id}
                activeOpacity={0.75}
                onLayout={
                    compact && listFilterKey
                        ? (e) => {
                            const { y, height } = e.nativeEvent.layout;
                            rowLayoutsRef.current[`${listFilterKey}:${classId}`] = { y, height };
                            if (isSelected && listFilterKey === filter) {
                                animatePillTo(y, height);
                            }
                        }
                        : undefined
                }
                onPress={() => openChat(classId, cn)}
                style={[
                    styles.chatCard,
                    compact && styles.chatCardCompact,
                    { backgroundColor: cardBg },
                    !compact && isSelected && {
                        shadowColor: '#0B3B36',
                        shadowOpacity: isDark ? 0.22 : 0.06,
                        shadowRadius: 8,
                        shadowOffset: { width: 0, height: 2 },
                        elevation: 1,
                    },
                ]}
            >
                <LinearGradient
                    colors={getChatAccent(cn)}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[styles.chatTile, compact && styles.chatTileCompact]}
                >
                    <View style={styles.chatTileRing} />
                    <Text style={styles.chatTileText}>{getChatInitials(cn)}</Text>
                </LinearGradient>
                <View style={styles.rowBody}>
                    <View style={styles.rowTop}>
                        <Text
                            style={[
                                styles.rowName,
                                { color: c.onSurface },
                                (unreadCount > 0 || isSelected) && styles.rowNameUnread,
                            ]}
                            numberOfLines={1}
                        >
                            {cn}
                        </Text>
                        {timeDisplay ? (
                            <Text
                                style={[
                                    styles.rowTime,
                                    { color: unreadCount > 0 ? c.primary : c.onSurfaceVariant },
                                ]}
                            >
                                {timeDisplay}
                            </Text>
                        ) : null}
                    </View>
                    <View style={styles.rowBottom}>
                        {lastMsg ? (
                            <Text
                                style={[
                                    styles.rowPreview,
                                    { color: unreadCount > 0 ? c.onSurface : c.onSurfaceVariant },
                                    unreadCount > 0 && styles.rowPreviewUnread,
                                ]}
                                numberOfLines={1}
                            >
                                <Text style={{ fontFamily: 'Outfit-Bold' }}>{lastMsg.sender}: </Text>
                                {lastMsg.text}
                            </Text>
                        ) : fetchingPreviews[classId] ? (
                            <Text style={[styles.rowPreview, { color: c.onSurfaceVariant, fontStyle: 'italic' }]}>Fetching messages…</Text>
                        ) : (
                            <Text style={[styles.rowPreview, { color: c.onSurfaceVariant, fontStyle: 'italic' }]}>No messages yet</Text>
                        )}
                        {unreadCount > 0 && (
                            <View style={[styles.unreadBadge, { backgroundColor: c.primary }]}>
                                <Text style={styles.unreadBadgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
                            </View>
                        )}
                    </View>
                </View>
            </TouchableOpacity>
        );
    };

    // ---------- Desktop two-pane ----------
    if (isDesktop) {
        return (
            <View style={[styles.container, { backgroundColor: c.bg }]}>
                <View style={{ flex: 1, overflow: 'hidden', backgroundColor: c.surface }}>
                    {/* Master-detail row. The old breadcrumb / date / bell /
                        profile header now lives in the sidebar navigation. */}
                    <View style={{ flex: 1, flexDirection: 'row' }}>
                    {/* Left list pane */}
                    <View style={[styles.listPane, { borderRightColor: c.outlineVariant, backgroundColor: isDark ? c.surface : '#EAF4F3' }]}>
                        {/* pane header */}
                        <View style={[styles.paneHeader, { borderBottomColor: c.outlineVariant }]}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                                <Text style={[styles.paneTitle, { color: c.onSurface }]}>Chats</Text>
                            </View>
                            {/* search */}
                            <View style={[styles.searchBox, neuInset(isDark, 10), { marginTop: spacing.sm }]}>
                                <MagnifyingGlass size={14} color={c.onSurfaceVariant} />
                                <TextInput
                                    value={searchQuery}
                                    onChangeText={setSearchQuery}
                                    placeholder="Search chats..."
                                    placeholderTextColor={c.onSurfaceVariant}
                                    style={[styles.searchInput, WEB_INPUT_RESET, { color: c.onSurface }]}
                                />
                                {searchQuery.length > 0 && (
                                    <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                        <X size={13} color={c.onSurfaceVariant} weight="bold" />
                                    </TouchableOpacity>
                                )}
                            </View>
                            {/* filters */}
                            <AnimatedChatFilterPills
                                filters={chatFilters}
                                activeFilter={filter}
                                onSelectFilter={handleSelectFilter}
                                c={c}
                                isDark={isDark}
                                style={{ marginTop: spacing.sm }}
                            />
                        </View>
                        {/* list (Slider Pager) */}
                        <View
                            style={{ flex: 1, overflow: 'hidden' }}
                            onLayout={(e) => {
                                const w = e.nativeEvent.layout.width;
                                if (w > 0 && Math.abs(w - sidebarPageWidth) > 1) {
                                    setSidebarPageWidth(w);
                                }
                            }}
                        >
                            <ScrollView
                                ref={sidebarPagerRef}
                                horizontal
                                pagingEnabled
                                showsHorizontalScrollIndicator={false}
                                style={{ flex: 1 }}
                                scrollEventThrottle={16}
                                decelerationRate="fast"
                                onScroll={(e) => {
                                    if (isProgrammaticScrollSidebar.current || pagerResizingSidebar.current || sidebarPageWidth <= 0) return;
                                    const index = Math.round(e.nativeEvent.contentOffset.x / sidebarPageWidth);
                                    const newFilter: ChatFilter = index === 1 ? 'unread' : 'all';
                                    if (filter !== newFilter) {
                                        setFilter(newFilter);
                                    }
                                }}
                            >
                                {(['all', 'unread'] as ChatFilter[]).map((f) => {
                                    const list = getSortedClassesForFilter(f);
                                    return (
                                        <View key={f} style={{ width: sidebarPageWidth || 360, flex: 1 }}>
                                            <ScrollView
                                                showsVerticalScrollIndicator={false}
                                                onScroll={handleChatListScroll}
                                                scrollEventThrottle={250}
                                                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); refreshPreviews().then((p) => { setLastMessages((prev) => ({ ...prev, ...p })); setRefreshing(false); }); }} tintColor={c.primary} />}
                                                contentContainerStyle={{ paddingTop: spacing.md, paddingBottom: spacing.xl }}
                                            >
                                                {showLoading && classes.length === 0 ? (
                                                    <ChatListLoading spinnerColor={c.primary} textColor={c.onSurfaceVariant} />
                                                ) : list.length === 0 ? (
                                                    <View style={{ padding: spacing.xl, alignItems: 'center' }}>
                                                        <ChatCircle size={36} color={c.onSurfaceVariant} weight="duotone" />
                                                        <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: c.onSurface, marginTop: spacing.sm, textAlign: 'center' }}>
                                                            {searchQuery ? 'No chats match' : f === 'unread' ? 'No unread chats' : 'No chats yet'}
                                                        </Text>
                                                        <Text style={{ fontSize: 11, color: c.onSurfaceVariant, marginTop: 4, textAlign: 'center' }}>
                                                            {searchQuery ? 'Try a different search.' : f === 'unread' ? 'You are all caught up!' : 'Chat rooms appear once you join a class.'}
                                                        </Text>
                                                    </View>
                                                ) : (
                                                    <View style={{ position: 'relative' }}>
                                                        {f === filter && (
                                                            <Reanimated.View
                                                                pointerEvents="none"
                                                                style={[
                                                                    styles.slidingPill,
                                                                    { backgroundColor: isDark ? 'rgba(255,255,255,0.10)' : '#FFFFFF' },
                                                                    isDark
                                                                        ? { shadowColor: '#000', shadowOpacity: 0.22, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } }
                                                                        : { shadowColor: '#0B3B36', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
                                                                    pillAnimStyle,
                                                                ]}
                                                            />
                                                        )}
                                                        {list.map((cls: any) => renderChatRow(cls, true, f))}
                                                    </View>
                                                )}
                                            </ScrollView>
                                        </View>
                                    );
                                })}
                            </ScrollView>
                        </View>
                    </View>

                    {/* Right conversation pane */}
                    <View style={styles.convPane}>
                        {selectedClassId ? (
                            <Reanimated.View style={[{ flex: 1 }, convAnimStyle]}>
                                {/* conv header */}
                                <View style={[styles.convHeader, { borderBottomColor: c.outlineVariant, backgroundColor: isDark ? c.surface : '#EAF4F3' }]}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 }}>
                                        <View style={[styles.convAvatar, { backgroundColor: isDark ? 'rgba(30,140,129,0.25)' : 'rgba(30,140,129,0.12)' }]}>
                                            <Text style={[styles.convAvatarText, { color: c.primary }]}>{(selectedClassName || 'C').trim().charAt(0).toUpperCase()}</Text>
                                        </View>
                                        <View style={{ flex: 1, minWidth: 0 }}>
                                            <Text style={[styles.convTitle, { color: c.onSurface }]} numberOfLines={1}>{selectedClassName}</Text>
                                            <Text style={[styles.convSubtitle, { color: c.onSurfaceVariant }]}>
                                                {selectedClassId && lastMessages[selectedClassId]?.timestamp
                                                    ? `Updated ${formatRelativeTime(lastMessages[selectedClassId].timestamp)}`
                                                    : (selectedClassId && lastMessages[selectedClassId]?.time ? `Updated ${lastMessages[selectedClassId].time}` : 'Class chat')}
                                            </Text>
                                        </View>
                                    </View>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                                        <TouchableOpacity activeOpacity={0.7} onPress={() => setShowInnerChatSearch(true)} style={[styles.convIconBtn, { backgroundColor: headerSurface, borderColor: headerBorder }]}>
                                            <MagnifyingGlass size={16} color={c.onSurface} />
                                        </TouchableOpacity>
                                        <TouchableOpacity activeOpacity={0.7} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setShowOptionsMenu(true); }} style={[styles.convIconBtn, { backgroundColor: headerSurface, borderColor: headerBorder }]}>
                                            <DotsThreeVertical size={16} color={c.onSurface} weight="bold" />
                                        </TouchableOpacity>
                                    </View>
                                </View>
                                <View style={{ flex: 1 }}>
                                    <ChatTab classId={selectedClassId} className={selectedClassName ?? undefined} showSearch={showInnerChatSearch} setShowSearch={setShowInnerChatSearch} showStarred={showStarredMessages} setShowStarred={setShowStarredMessages} autoScrollTrigger={autoScrollTrigger} />
                                </View>
                                <Modal visible={showOptionsMenu} transparent animationType="fade" onRequestClose={() => setShowOptionsMenu(false)}>
                                    <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setShowOptionsMenu(false)}>
                                        <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
                                        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)' }]} />
                                    </TouchableOpacity>
                                    <View style={[neuRaised(isDark, 12), { position: 'absolute', top: insets.top + 60, right: spacing.xl, minWidth: 180, backgroundColor: isDark ? c.surface : '#ffffff', borderRadius: 16, padding: spacing.xs }]}>
                                        <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.outlineVariant }} onPress={() => { setShowOptionsMenu(false); setShowInnerChatSearch(true); }}>
                                            <MagnifyingGlass size={18} color={c.onSurface} />
                                            <Text style={{ fontSize: 14, color: c.onSurface, fontFamily: 'Outfit-Medium' }}>Search Messages</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.outlineVariant }} onPress={() => { setShowOptionsMenu(false); setShowStarredMessages(true); }}>
                                            <Star size={18} color={c.onSurface} />
                                            <Text style={{ fontSize: 14, color: c.onSurface, fontFamily: 'Outfit-Medium' }}>Starred Messages</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.sm }} onPress={() => { setShowOptionsMenu(false); handleClearChat(); }}>
                                            <Trash size={18} color={c.error} />
                                            <Text style={{ fontSize: 14, color: c.error, fontFamily: 'Outfit-Medium' }}>Clear Chat</Text>
                                        </TouchableOpacity>
                                    </View>
                                </Modal>
                            </Reanimated.View>
                        ) : (
                            <View style={styles.emptyConv}>
                                <GroupChatIllustration width={340} height={227} style={{ marginBottom: spacing.sm }} />
                                <Text style={[styles.emptyConvTitle, { color: c.onSurface }]}>Select a conversation</Text>
                                <Text style={[styles.emptyConvSub, { color: c.onSurfaceVariant }]}>Choose a chat from the list to start messaging.</Text>
                            </View>
                        )}
                    </View>
                </View>
            </View>
        </View>
        );
    }

    // ---------- Mobile ----------
    // Conversation view (full-screen replace)
    if (selectedClassId) {
        return (
            <View style={{ flex: 1, backgroundColor: c.bg }}>
                <Reanimated.View style={[{ flex: 1, overflow: 'hidden' }, convAnimStyle]}>
                    <View style={{ paddingTop: isWebWide ? spacing.lg : Math.max(insets.top + 10, 44), paddingBottom: spacing.md, paddingHorizontal: isWebWide ? spacing['2xl'] : spacing.xl, borderBottomWidth: 1, borderBottomColor: c.outlineVariant, backgroundColor: isDark ? c.surface : '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 }}>
                            <TouchableOpacity onPress={closeChat} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }} style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9', borderWidth: 1, borderColor: c.outlineVariant }}>
                                <CaretLeft size={18} color={c.onSurface} weight="bold" />
                            </TouchableOpacity>
                            <View style={{ flex: 1 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#10B981' }} />
                                    <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: c.primary, textTransform: 'uppercase', letterSpacing: 0.8 }}>
                                        {selectedClassId && lastMessages[selectedClassId]?.timestamp
                                            ? `Updated ${formatRelativeTime(lastMessages[selectedClassId].timestamp)}`
                                            : (selectedClassId && lastMessages[selectedClassId]?.time ? `Updated ${lastMessages[selectedClassId].time}` : 'Class Chat')}
                                    </Text>
                                </View>
                                <Text style={{ fontSize: 18, fontFamily: 'Outfit-Bold', color: c.onSurface }} numberOfLines={1}>{selectedClassName}</Text>
                            </View>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                            <TouchableOpacity activeOpacity={0.7} onPress={() => setShowInnerChatSearch(true)} style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9', borderWidth: 1, borderColor: c.outlineVariant }}>
                                <MagnifyingGlass size={18} color={c.onSurface} />
                            </TouchableOpacity>
                            <TouchableOpacity activeOpacity={0.7} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setShowOptionsMenu(true); }} style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9', borderWidth: 1, borderColor: c.outlineVariant }}>
                                <DotsThreeVertical size={18} color={c.onSurface} weight="bold" />
                            </TouchableOpacity>
                        </View>
                    </View>
                    <View style={{ flex: 1 }}>
                        <ChatTab classId={selectedClassId} className={selectedClassName ?? undefined} showSearch={showInnerChatSearch} setShowSearch={setShowInnerChatSearch} showStarred={showStarredMessages} setShowStarred={setShowStarredMessages} autoScrollTrigger={autoScrollTrigger} />
                    </View>
                </Reanimated.View>
                <Modal visible={showOptionsMenu} transparent animationType="fade" onRequestClose={() => setShowOptionsMenu(false)}>
                    <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setShowOptionsMenu(false)}>
                        <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
                        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)' }]} />
                    </TouchableOpacity>
                    <View style={[neuRaised(isDark, 12), { position: 'absolute', top: Math.max(insets.top + 10, 44) + 48, right: spacing.xl, minWidth: 180, backgroundColor: isDark ? c.surface : '#ffffff', borderRadius: 16, padding: spacing.xs }]}>
                        <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.outlineVariant }} onPress={() => { setShowOptionsMenu(false); setShowInnerChatSearch(true); }}>
                            <MagnifyingGlass size={18} color={c.onSurface} />
                            <Text style={{ fontSize: 14, color: c.onSurface, fontFamily: 'Outfit-Medium' }}>Search Messages</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.outlineVariant }} onPress={() => { setShowOptionsMenu(false); setShowStarredMessages(true); }}>
                            <Star size={18} color={c.onSurface} />
                            <Text style={{ fontSize: 14, color: c.onSurface, fontFamily: 'Outfit-Medium' }}>Starred Messages</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.sm }} onPress={() => { setShowOptionsMenu(false); handleClearChat(); }}>
                            <Trash size={18} color={c.error} />
                            <Text style={{ fontSize: 14, color: c.error, fontFamily: 'Outfit-Medium' }}>Clear Chat</Text>
                        </TouchableOpacity>
                    </View>
                </Modal>
            </View>
        );
    }

    // List view
    return (
        <View style={{ flex: 1, backgroundColor: c.bg }}>
            <View style={{ flex: 1, overflow: 'hidden' }}>
                {/* Mobile header. On wide web the page title lives in the list
                    header below and notifications live in the sidebar nav. */}
                {!isWebWide && (
                    <View style={{ paddingHorizontal: spacing.lg, paddingTop: insets.top + spacing.md, paddingBottom: spacing.sm }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                            <View>
                                <Text style={{ fontSize: 24, fontFamily: 'Outfit-Bold', color: c.onSurface }}>Chats</Text>
                                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: isDark ? c.onSurfaceVariant : '#64748B', marginTop: 2 }}>
                                    {classes.length} {classes.length === 1 ? 'chat' : 'chats'}{totalUnread > 0 ? ` · ${totalUnread} unread` : ''}
                                </Text>
                            </View>
                            <TouchableOpacity activeOpacity={0.7} onPress={() => setSearchModalVisible(true)} style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: isDark ? c.surface : '#fff', borderWidth: 1, borderColor: c.outlineVariant }}>
                                <MagnifyingGlass size={20} color={c.primary} weight="bold" />
                            </TouchableOpacity>
                        </View>
                    </View>
                )}

                {/* Desktop list header (title + search) */}
                {isWebWide && (
                    <View style={{ paddingHorizontal: spacing['2xl'], paddingTop: spacing.lg, paddingBottom: spacing.md }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.lg, flexWrap: 'wrap', gap: spacing.lg }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                                <Text style={{ fontSize: 34, fontFamily: 'Outfit-ExtraBold', letterSpacing: -0.8, color: c.onSurface }}>Chats</Text>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: spacing.md, paddingVertical: 7, borderRadius: 999, borderWidth: 1, backgroundColor: headerSurface, borderColor: headerBorder }}>
                                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: c.onSurfaceVariant }}>{classes.length} Total</Text>
                                    {totalUnread > 0 && (
                                        <>
                                            <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: c.outlineVariant }} />
                                            <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: c.primary }}>{totalUnread} Unread</Text>
                                        </>
                                    )}
                                </View>
                            </View>
                            <View style={[styles.searchBox, neuInset(isDark, 12), { maxWidth: 320, minWidth: 220 }]}>
                                <MagnifyingGlass size={16} color={c.onSurfaceVariant} />
                                <TextInput value={searchQuery} onChangeText={setSearchQuery} placeholder="Search chats..." placeholderTextColor={c.onSurfaceVariant} style={[styles.searchInput, WEB_INPUT_RESET, { color: c.onSurface }]} />
                                {searchQuery.length > 0 && <TouchableOpacity onPress={() => setSearchQuery('')}><X size={14} color={c.onSurfaceVariant} weight="bold" /></TouchableOpacity>}
                            </View>
                        </View>
                        {/* filters */}
                        <AnimatedChatFilterPills
                            filters={chatFilters}
                            activeFilter={filter}
                            onSelectFilter={handleSelectFilter}
                            c={c}
                            isDark={isDark}
                            style={{ marginBottom: spacing.sm }}
                        />
                    </View>
                )}

                {/* Mobile search/filter bar */}
                {!isWebWide && (
                    <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.sm }}>
                        <View style={[styles.searchBox, neuInset(isDark, 12)]}>
                            <MagnifyingGlass size={16} color={c.onSurfaceVariant} />
                            <TextInput value={searchQuery} onChangeText={setSearchQuery} placeholder="Search chats..." placeholderTextColor={c.onSurfaceVariant} style={[styles.searchInput, WEB_INPUT_RESET, { color: c.onSurface }]} />
                            {searchQuery.length > 0 && <TouchableOpacity onPress={() => setSearchQuery('')}><X size={14} color={c.onSurfaceVariant} weight="bold" /></TouchableOpacity>}
                        </View>
                        <View style={{ marginTop: spacing.sm }}>
                            <AnimatedChatFilterPills
                                filters={chatFilters}
                                activeFilter={filter}
                                onSelectFilter={handleSelectFilter}
                                c={c}
                                isDark={isDark}
                            />
                        </View>
                    </View>
                )}

                <View
                    style={{ flex: 1, overflow: 'hidden' }}
                    onLayout={(e) => {
                        const w = e.nativeEvent.layout.width;
                        if (w > 0 && Math.abs(w - mainPageWidth) > 1) {
                            setMainPageWidth(w);
                        }
                    }}
                >
                    <ScrollView
                        ref={mainPagerRef}
                        horizontal
                        pagingEnabled
                        showsHorizontalScrollIndicator={false}
                        style={{ flex: 1 }}
                        scrollEventThrottle={16}
                        decelerationRate="fast"
                        onScroll={(e) => {
                            if (isProgrammaticScrollMain.current || pagerResizingMain.current || mainPageWidth <= 0) return;
                            const index = Math.round(e.nativeEvent.contentOffset.x / mainPageWidth);
                            const newFilter: ChatFilter = index === 1 ? 'unread' : 'all';
                            if (filter !== newFilter) {
                                setFilter(newFilter);
                            }
                        }}
                    >
                        {(['all', 'unread'] as ChatFilter[]).map((f) => {
                            const list = getSortedClassesForFilter(f);
                            return (
                                <View key={f} style={{ width: mainPageWidth || width, flex: 1 }}>
                                    {showLoading && classes.length === 0 ? (
                                        <ChatListLoading spinnerColor={c.primary} textColor={c.onSurfaceVariant} />
                                    ) : list.length === 0 ? (
                                        <View style={{ padding: spacing['3xl'], alignItems: 'center', justifyContent: 'center', flex: 1 }}>
                                            <ChatCircle size={44} color={c.onSurfaceVariant} weight="duotone" />
                                            <Text style={{ fontSize: 17, fontFamily: 'Outfit-Bold', color: c.onSurface, marginTop: spacing.md }}>
                                                {searchQuery ? 'No chats match' : f === 'unread' ? 'No unread chats' : 'No chats available'}
                                            </Text>
                                            <Text style={{ color: c.onSurfaceVariant, fontSize: 13, fontFamily: 'Outfit-Medium', marginTop: 4, textAlign: 'center' }}>
                                                {searchQuery ? 'Try a different search.' : f === 'unread' ? 'You are all caught up!' : 'Chat rooms appear once you join a class.'}
                                            </Text>
                                        </View>
                                    ) : (
                                        <ScrollView
                                            showsVerticalScrollIndicator={false}
                                            onScroll={handleChatListScroll}
                                            scrollEventThrottle={250}
                                            contentContainerStyle={{ paddingBottom: bottomSpacing + spacing.xl }}
                                            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); refreshPreviews().then((p) => { setLastMessages((prev) => ({ ...prev, ...p })); setRefreshing(false); }); }} tintColor={c.primary} />}
                                        >
                                            {list.map((cls: any) => renderChatRow(cls, false))}
                                            {!isTeacher && enrollmentsLoadingMore && (
                                                <View style={{ paddingVertical: spacing.lg, alignItems: 'center' }}>
                                                    <ActivityIndicator size="small" color={c.primary} />
                                                </View>
                                            )}
                                        </ScrollView>
                                    )}
                                </View>
                            );
                        })}
                    </ScrollView>
                </View>
            </View>
            <GlobalChatSearchModal visible={searchModalVisible} onClose={() => setSearchModalVisible(false)} classes={classes} onResultPress={(classId, className, messageId) => { setSearchModalVisible(false); setTimeout(() => { openChat(classId, className); setAutoScrollTrigger({ id: messageId, t: Date.now() }); }, 300); }} />
        </View>
    );
};

export default ChatsListScreen;

const styles = StyleSheet.create({
    container: { flex: 1, overflow: 'hidden' },
    desktopShell: { flex: 1, flexDirection: 'row', overflow: 'hidden' },
    listPane: { width: 360, borderRightWidth: 1, overflow: 'hidden' },
    paneHeader: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.md, borderBottomWidth: 1 },
    paneTitle: { fontSize: 22, fontFamily: 'Outfit-ExtraBold', letterSpacing: -0.5 },
    paneIconBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
    searchBox: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, height: 38, paddingHorizontal: spacing.md, borderRadius: 12 },
    searchInput: { flex: 1, fontSize: 14.5, fontFamily: 'Outfit-Medium', paddingVertical: 0 },
    filterRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
    filterPill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
    filterPillText: { fontSize: 13, fontFamily: 'Outfit-Bold' },
    chatFilterTrack: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 4,
        borderRadius: 999,
        borderWidth: 1,
        alignSelf: 'flex-start',
    },
    chatFilterBtn: {
        paddingHorizontal: 16,
        paddingVertical: 7,
        borderRadius: 999,
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1,
    },
    chatFilterBtnText: {
        fontSize: 12.5,
    },
    chatCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginHorizontal: spacing.md, marginBottom: 4, paddingHorizontal: spacing.md, paddingVertical: 11, borderRadius: 16 },
    chatCardCompact: { marginHorizontal: spacing.sm, marginBottom: 2, paddingHorizontal: spacing.sm + 2, paddingVertical: 10, borderRadius: 14 },
    slidingPill: { position: 'absolute', top: 0, left: spacing.sm, right: spacing.sm, borderRadius: 14, elevation: 1 },
    chatTile: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    chatTileCompact: { width: 40, height: 40, borderRadius: 20 },
    chatTileRing: { position: 'absolute', right: -12, bottom: -14, width: 42, height: 42, borderRadius: 21, borderWidth: 6, borderColor: 'rgba(255,255,255,0.16)' },
    chatTileText: { color: '#FFFFFF', fontSize: 15, fontFamily: 'Outfit-ExtraBold', letterSpacing: 0.3 },
    rowBody: { flex: 1, minWidth: 0 },
    rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginBottom: 2 },
    rowName: { flex: 1, fontSize: 15.5, fontFamily: 'Outfit-Bold' },
    rowNameUnread: { fontFamily: 'Outfit-ExtraBold' },
    rowTime: { fontSize: 12.5, fontFamily: 'Outfit-Medium' },
    rowBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
    rowPreview: { flex: 1, fontSize: 14, fontFamily: 'Outfit-Regular' },
    rowPreviewUnread: { fontFamily: 'Outfit-Medium' },
    unreadBadge: { minWidth: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
    unreadBadgeText: { color: '#fff', fontSize: 11, fontFamily: 'Outfit-Bold' },
    convPane: { flex: 1, overflow: 'hidden' },
    convHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: 1, gap: spacing.md },
    convAvatar: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
    convAvatarText: { fontSize: 15, fontFamily: 'Outfit-Bold' },
    convTitle: { fontSize: 18, fontFamily: 'Outfit-Bold' },
    convSubtitle: { fontSize: 13, fontFamily: 'Outfit-Medium', marginTop: 1 },
    convIconBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
    emptyConv: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing['3xl'], gap: spacing.sm },
    emptyConvIcon: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
    emptyConvTitle: { fontSize: 18, fontFamily: 'Outfit-Bold' },
    emptyConvSub: { fontSize: 13, fontFamily: 'Outfit-Medium', textAlign: 'center' },
});
