import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { ErrorBoundary } from '../../../components/ui/ErrorBoundary';
import {
    View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity, TouchableWithoutFeedback,
    Alert, KeyboardAvoidingView, Platform, Modal, AppState, ActivityIndicator, Image, Animated, Easing, Keyboard,
    ScrollView, RefreshControl, LayoutChangeEvent,
} from 'react-native';
import AnimatedReanimated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withSequence,
    withTiming,
    FadeIn,
} from 'react-native-reanimated';


import { BlurView } from 'expo-blur';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library';
import { downloadAndNotify, downloadToCache, openDownloadedFile } from '../../../services/fileDownloadService';
import { SelauraAvatar } from '../../../components/ui/SelauraAvatar';
import { HappyAnnouncementIllustration } from '../../../components/ui/HappyAnnouncementIllustration';
import { NoDataIllustration } from '../../../components/ui/NoDataIllustration';
import { useTheme } from '../../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised, neuGlassmorphicContainer } from '../../../theme/neuTheme';
import { useAuthStore } from '../../../stores/authStore';
import { useUIStore } from '../../../stores/uiStore';
import { postService, classService } from '../../../services/dataService';
import { usePolling } from '../../../hooks/usePolling';
import { ErrorView, EmptyView } from '../../../components/ui/StateViews';
import { spacing, fabStyle, fabMetrics } from '../../../theme/tokens';
import { useFloatingActionBottom } from '../../../components/ui/NeuTabBar';
import { useResponsiveLayout } from '../../../hooks/useResponsiveLayout';
import { useNotificationStore } from '../../../stores/notificationStore';
import { Post, Reaction } from '../../../types';
import { Heart, Paperclip, X, FileText, Plus, Download } from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PushPinSimple, ChatCircle, PaperPlaneRight, DotsThreeVertical, NotePencil, Trash, Bell, CaretRight, CaretDown, MagnifyingGlass, ArrowsDownUp, LinkSimple } from 'phosphor-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from '../../../components/ui/WebView';
import { useNavigation, useFocusEffect } from '@react-navigation/native';

const StreamSkeleton = ({ c, isDark }: { c: ReturnType<typeof useNeuColors>; isDark: boolean }) => {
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

    const Block = ({ width, height, style, rounded = false }: { width?: number | string; height: number; style?: any; rounded?: boolean }) => (
        <Animated.View style={[{ width, height, borderRadius: rounded ? 999 : 6, backgroundColor: c.skeleton, opacity }, style]} />
    );

    const Bubble = () => (
        <Animated.View style={{ paddingHorizontal: spacing.lg, marginBottom: spacing.md, opacity }}>
            <View style={[neuSilkyRaised(isDark, 18), { padding: spacing.md }]}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm }}>
                    <Block width={36} height={36} rounded />
                    <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.sm }}>
                            <Block width={90} height={13} />
                            <Block width={50} height={13} />
                        </View>
                        <View style={{ gap: 5 }}>
                            <Block width="100%" height={12} />
                            <Block width="85%" height={12} />
                            <Block width="60%" height={12} />
                        </View>
                        <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: spacing.sm }}>
                            <Block width={55} height={20} />
                            <Block width={70} height={20} />
                        </View>
                        <View style={{ height: 1, backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)', marginVertical: spacing.sm }} />
                        <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                            <Block width={40} height={20} />
                            <Block width={40} height={20} />
                        </View>
                    </View>
                </View>
            </View>
        </Animated.View>
    );

    return (
        <View style={{ flex: 1 }}>
            <View style={styles.listContent}>
                {[0, 1, 2].map(i => <Bubble key={i} />)}
            </View>
        </View>
    );
};

const AnimatedCommentSkeleton = ({ c, isDark }: { c: ReturnType<typeof useNeuColors>; isDark: boolean }) => {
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

    const Row = ({ i }: { i: number }) => (
        <Animated.View style={[neuSilkyRaised(isDark, 12), { flexDirection: 'row', gap: spacing.sm, alignItems: 'center', padding: spacing.sm, marginBottom: spacing.sm, opacity }]}>
            <View style={{ width: 28, height: 28, borderRadius: 10, backgroundColor: c.skeleton }} />
            <View style={{ flex: 1, gap: 4 }}>
                <View style={{ width: `${60 + i * 10}%`, height: 10, borderRadius: 4, backgroundColor: c.skeleton }} />
                <View style={{ width: `${40 + i * 10}%`, height: 8, borderRadius: 4, backgroundColor: c.skeleton }} />
            </View>
        </Animated.View>
    );

    return (
        <View style={{ gap: spacing.sm, paddingVertical: spacing.md }}>
            <Row i={0} />
            <Row i={1} />
        </View>
    );
};

const AnimatedDots = () => {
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
        animate(anim1, 0);
        animate(anim2, 150);
        animate(anim3, 300);
    }, []);

    const Dot = ({ anim }: { anim: Animated.Value }) => (
        <Animated.View style={{
            width: 5, height: 5, borderRadius: 2.5, backgroundColor: '#fff', marginHorizontal: 3,
            opacity: anim.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }),
            transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }]
        }} />
    );

    return (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 20 }}>
            <Dot anim={anim1} />
            <Dot anim={anim2} />
            <Dot anim={anim3} />
        </View>
    );
};

const formatTwitterTime = (iso: string): string => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    const now = new Date();
    const diffMin = Math.floor((now.getTime() - date.getTime()) / 60000);
    if (diffMin < 1) return 'now';
    if (diffMin < 60) return `${diffMin}m`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 7) return `${diffDay}d`;
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

const toTime = (iso?: string): number => {
    const t = new Date(iso || '').getTime();
    return Number.isFinite(t) ? t : 0;
};

const formatPostDate = (iso: string): string => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

const sortStreamPosts = (posts: Post[]): Post[] => [...posts].sort((a, b) => {
    if (a.is_pinned && !b.is_pinned) return -1;
    if (!a.is_pinned && b.is_pinned) return 1;
    return toTime(b.created_at) - toTime(a.created_at);
});

/** Must match the page size `loadPosts` uses, so polled ranges line up. */
const POSTS_PER_PAGE = 20;
/** Upper bound on pages reconciled per poll tick. */
const MAX_RECONCILE_PAGES = 5;

export interface StreamTabProps {
    classId?: string;
    className?: string;
    teacherAvatar?: number;
}

type StreamDesktopFilter = 'all' | 'notices' | 'materials' | 'discussions' | 'drafts';

interface StreamDraftItem {
    id: string;
    classId: string;
    content: string;
    files: Array<{ name: string; uri: string; type: string; size?: number }>;
    linkUrl?: string;
    updatedAt: number;
}

export interface StreamTabRef {}

const StreamTabInner = React.forwardRef((props: StreamTabProps, ref: React.ForwardedRef<StreamTabRef>) => {
    const { teacherAvatar } = props;
    const classId = typeof props.classId === 'string' ? props.classId.trim() : '';
    const className = props.className || 'Class';
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const { isDesktop, width: layoutWidth } = useResponsiveLayout();
    const { user } = useAuthStore();
    const { showAlert, showToast } = useUIStore();
    const unreadCount = useNotificationStore((state) => state.unreadCount);
    const insets = useSafeAreaInsets();
    const navigation = useNavigation();
    // FAB + list clearance follows the floating pill: bottomSpacing already
    // includes navbarHeight + navbarBottomOffset + gap, so this stays above
    // the app nav on both gesture and 3-button system navigation.
    const fabBottom = useFloatingActionBottom();
    const listBottom = fabBottom + fabMetrics.size + spacing.lg;
    const [posts, setPosts] = useState<Post[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');
    const [activeCommentsPostId, setActiveCommentsPostId] = useState<string | null>(null);
    const [commentTexts, setCommentTexts] = useState<Record<string, string>>({});
    const [loadingComments, setLoadingComments] = useState(false);
    const [likedPostIds, setLikedPostIds] = useState<Set<string>>(new Set());
    const likedPostIdsRef = useRef(likedPostIds);
    const [editPostId, setEditPostId] = useState<string | null>(null);
    const [editContent, setEditContent] = useState('');
    const [editToRemove, setEditToRemove] = useState<Set<string>>(new Set());
    const [editNewFiles, setEditNewFiles] = useState<{ uri: string; name: string; type: string }[]>([]);
    const [submittingEdit, setSubmittingEdit] = useState(false);
    const [actionSheetPost, setActionSheetPost] = useState<Post | null>(null);
    const [expandedPosts, setExpandedPosts] = useState<Set<string>>(new Set());
    const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
    const [deleteCommentTarget, setDeleteCommentTarget] = useState<{ postId: string; commentId: string } | null>(null);
    const [isDeletingComment, setIsDeletingComment] = useState(false);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [loadMoreFailed, setLoadMoreFailed] = useState(false);
    const [commentsError, setCommentsError] = useState<string | null>(null);
    const [commentsLoadTick, setCommentsLoadTick] = useState(0);
    const refreshingRef = useRef(false);
    const commentsCache = useRef<Record<string, { comments: any[]; timestamp: number }>>({});
    const [previewFile, setPreviewFile] = useState<{ url: string; name: string; type: string | null } | null>(null);
    const [docPreview, setDocPreview] = useState<{ url: string; name: string } | null>(null);
    const [classTeacherAvatar, setClassTeacherAvatar] = useState(4);
    const [classMeta, setClassMeta] = useState<{ name: string; code: string }>({ name: '', code: '' });
    const [brokenImages, setBrokenImages] = useState<Set<string>>(new Set());
    const [desktopFilter, setDesktopFilter] = useState<StreamDesktopFilter>('all');
    const [desktopSearch, setDesktopSearch] = useState('');
    const [desktopSort, setDesktopSort] = useState<'newest' | 'oldest'>('newest');
    const [desktopDraft, setDesktopDraft] = useState('');
    const [desktopFiles, setDesktopFiles] = useState<{ uri: string; name: string; type: string; size?: number }[]>([]);
    const [drafts, setDrafts] = useState<StreamDraftItem[]>([]);
    const [showDesktopLinkBar, setShowDesktopLinkBar] = useState(false);
    const [desktopLinkUrl, setDesktopLinkUrl] = useState('');
    const [postingAnnouncement, setPostingAnnouncement] = useState(false);
    const commentsListRef = useRef<FlatList>(null);

    const isTeacher = user?.role === 'teacher' || user?.role === 'admin' || user?.role === 'institution';

    const activeStreamFilters: { id: StreamDesktopFilter; label: string }[] = useMemo(() => {
        const list: { id: StreamDesktopFilter; label: string }[] = [
            { id: 'all', label: 'All' },
            { id: 'notices', label: 'Notices' },
            { id: 'materials', label: 'Materials' },
            { id: 'discussions', label: 'Discussions' },
        ];
        if (isTeacher) {
            list.push({ id: 'drafts', label: 'Drafts' });
        }
        return list;
    }, [isTeacher]);

    // iOS Liquid Bubble & Side-to-Side Pager Transitions for Stream Menubar
    const [pillWidths, setPillWidths] = useState<Record<string, number>>({});
    const bubbleOffset = useSharedValue(0);
    const bubbleWidth = useSharedValue(0);
    const isFirstBubbleMount = useRef(true);

    const onPillLayout = useCallback((id: string, e: LayoutChangeEvent) => {
        const w = Math.round(e.nativeEvent.layout.width);
        if (w > 0) {
            setPillWidths((prev) => {
                if (prev[id] === w) return prev;
                return { ...prev, [id]: w };
            });
        }
    }, []);

    const getPillLayout = useCallback((id: StreamDesktopFilter) => {
        const pad = 3;
        const gap = 2;
        let x = pad;
        for (const filter of activeStreamFilters) {
            const w = pillWidths[filter.id] || 0;
            if (filter.id === id) {
                return { x, width: w };
            }
            if (w > 0) {
                x += w + gap;
            }
        }
        return { x: pad, width: pillWidths[id] || 0 };
    }, [activeStreamFilters, pillWidths]);

    useEffect(() => {
        const layout = getPillLayout(desktopFilter);
        if (layout.width > 0) {
            if (isFirstBubbleMount.current) {
                bubbleOffset.value = layout.x;
                bubbleWidth.value = layout.width;
                isFirstBubbleMount.current = false;
            } else {
                bubbleOffset.value = withSpring(layout.x, {
                    damping: 18,
                    stiffness: 180,
                    mass: 0.7,
                });
                bubbleWidth.value = withSpring(layout.width, {
                    damping: 18,
                    stiffness: 180,
                    mass: 0.7,
                });
            }
        }
    }, [desktopFilter, pillWidths, getPillLayout]);

    const bubbleAnimatedStyle = useAnimatedStyle(() => {
        return {
            transform: [
                { translateX: bubbleOffset.value },
            ],
            width: bubbleWidth.value,
        };
    });

    const desktopScrollRef = useRef<ScrollView>(null);
    useEffect(() => {
        desktopScrollRef.current?.scrollTo({ y: 0, animated: false });
    }, [desktopFilter]);

    // WhatsApp-style: smoothly follow the keyboard so the sheet grows / slides up
    // `paddingBottom` on the sheet fill is JS-driven so the white sheet background
    // extends down to the keyboard without an extra overlay view (avoids touch bugs).
    // iOS doesn't use this: both sheets handle keyboard avoidance via KeyboardAvoidingView.
    const kbPad = React.useRef(new Animated.Value(0)).current;
    useEffect(() => {
        if (Platform.OS === 'ios') return;
        const animate = (toValue: number, e?: any) => {
            Animated.timing(kbPad, {
                toValue,
                duration: (e as any)?.duration || 250,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: false,
            }).start();
        };
        const showSub = Keyboard.addListener('keyboardDidShow', (e) => animate(e.endCoordinates.height, e));
        const hideSub = Keyboard.addListener('keyboardDidHide', (e) => animate(0, e));
        return () => { showSub.remove(); hideSub.remove(); };
    }, [kbPad]);

    const storageKey = classId ? `liked_posts_${classId}_${user?.id || 'anon'}` : '';
    const storageReady = useRef(false);

    useEffect(() => {
        if (!storageKey) return;
        AsyncStorage.getItem(storageKey).then(val => {
            if (val) {
                const ids = new Set<string>(JSON.parse(val));
                likedPostIdsRef.current = ids;
                setLikedPostIds(ids);
            }
            storageReady.current = true;
        }).catch((err) => { console.warn('[StreamTab] Failed to read liked posts:', err); storageReady.current = true; });
    }, [storageKey]);

    useEffect(() => {
        if (!storageKey || !storageReady.current) return;
        AsyncStorage.setItem(storageKey, JSON.stringify([...likedPostIds])).catch((err) => console.warn('[StreamTab] Failed to persist liked posts:', err));
    }, [likedPostIds, storageKey]);

    const loadPosts = useCallback(async (loadPage = 1, append = false) => {
        if (!classId) { setError('Invalid class'); setLoading(false); setRefreshing(false); return; }
        if (!append && refreshingRef.current) return;
        if (!append) refreshingRef.current = true;
        try {
            setError('');
            if (append) setLoadingMore(true);
            const result = await postService.list(classId, loadPage);
            const sorted = sortStreamPosts(result.posts);
            setPosts(prev => append ? [...prev, ...sorted] : sorted);
            setPage(loadPage);
            setHasMore(result.has_more);
            setLoadMoreFailed(false);
            const liked = new Set<string>();
            const uid = user?.id;
            if (uid) {
                sorted.forEach(post => {
                    if (post.has_reacted) liked.add(post.id);
                });
            }
            likedPostIdsRef.current = liked;
            setLikedPostIds(prev => append ? new Set([...prev, ...liked]) : liked);
        } catch (err: any) {
            if (append) setLoadMoreFailed(true);
            setError(err?.response?.data?.message || err?.message || 'Failed to load posts');
        } finally { setLoading(false); setRefreshing(false); setLoadingMore(false); refreshingRef.current = false; }
    }, [classId, user?.id]);

    useFocusEffect(
        React.useCallback(() => {
            // Single source of truth for initial + refocus loads:
            // runs on first focus and whenever returning to this screen.
            loadPosts(1);
        }, [loadPosts])
    );

    // Live updates by polling the pages the user has actually loaded.
    //
    // Replaces the `newPost` / `postUpdated` / `postDeleted` socket listeners,
    // which never fired — the backend emitted no such events. The previous
    // polling fallback only *prepended* new posts, so deletions and edits were
    // never reflected.
    //
    // `class_posts` has no soft-delete column, so a deleted row leaves no
    // tombstone and a cursor-based sync could never observe the removal. The
    // only reliable signal is "it's no longer in the range the server returns",
    // so this reconciles every page the user has loaded — a post deleted on page
    // 3 now disappears, where before it would linger until a manual reload.
    //
    // Capped at MAX_RECONCILE_PAGES: past that, deeper pages are left untouched
    // rather than growing the request count without bound.
    usePolling(
        async () => {
            if (!classId) return;
            const pagesToPoll = Math.min(Math.max(page, 1), MAX_RECONCILE_PAGES);
            const results = await Promise.all(
                Array.from({ length: pagesToPoll }, (_, i) =>
                    postService.list(classId, i + 1, POSTS_PER_PAGE).catch(() => null),
                ),
            );
            const pages = results.filter((r): r is NonNullable<typeof r> => !!r);
            if (pages.length === 0) return;

            const sorted = sortStreamPosts(pages.flatMap(r => r.posts));
            if (sorted.length === 0 && pages.length < pagesToPoll) return;

            // When we polled the full loaded range the response is authoritative
            // and anything missing was deleted. When we hit the cap, we cannot
            // tell a deep-page deletion from a post we simply didn't fetch, so
            // those are preserved.
            const polledEverythingLoaded = page <= MAX_RECONCILE_PAGES;

            setPosts(prev => {
                const incomingIds = new Set(sorted.map(p => p.id));
                if (polledEverythingLoaded) return sorted;
                const keep = prev.filter(p => !incomingIds.has(p.id));
                return [...sorted, ...keep];
            });

            const uid = user?.id;
            if (uid) {
                const liked = new Set<string>();
                sorted.forEach(post => { if (post.has_reacted) liked.add(post.id); });
                setLikedPostIds(prev => {
                    const n = new Set([...prev, ...liked]);
                    likedPostIdsRef.current = n;
                    return n;
                });
            }
        },
        15_000,
        !!classId,
    );

    useEffect(() => {
        if (!classId) return;
        // The screen that opened the class already passes its name, so this
        // metadata call is only needed for deep links / notification entries
        // that arrive without one. Skipping it keeps opening a class to a
        // single stream request.
        if (className) return;
        const role = isTeacher ? 'teacher' : 'student';
        classService.get(classId, role).then((cls: any) => {
            const avatar = cls?.subjects?.teachers?.[0]?.users?.avatar
                || cls?.subjects?.teacher?.avatar
                || cls?.teacher?.avatar
                || (user?.avatar ?? 4);
            setClassTeacherAvatar(avatar);
            const name = cls?.subjects?.class_name || cls?.subjects?.name || cls?.class_name || cls?.name || className;
            const code = cls?.invite_code || cls?.subjects?.invite_code || cls?.code || '';
            setClassMeta({ name, code: String(code).toUpperCase() });
        }).catch(() => { });
    }, [classId, isTeacher, user?.avatar, className]);

    useEffect(() => {
        if (!classId) return;
        const key = `stream_drafts_v2_${classId}`;
        AsyncStorage.getItem(key)
            .then(async (val) => {
                if (val) {
                    try {
                        const parsed = JSON.parse(val);
                        if (Array.isArray(parsed)) {
                            setDrafts(parsed);
                            return;
                        }
                    } catch { }
                }
                const legacyVal = await AsyncStorage.getItem(`stream_draft_${classId}`).catch(() => null);
                if (legacyVal && legacyVal.trim()) {
                    const legacyDraft: StreamDraftItem = {
                        id: `draft_legacy_${Date.now()}`,
                        classId,
                        content: legacyVal.trim(),
                        files: [],
                        updatedAt: Date.now(),
                    };
                    setDrafts([legacyDraft]);
                    await AsyncStorage.setItem(key, JSON.stringify([legacyDraft])).catch(() => { });
                }
            })
            .catch(() => { });
    }, [classId]);

    const COMMENTS_CACHE_TTL = 30_000;

    useEffect(() => {
        if (!activeCommentsPostId) return;
        setCommentsError(null);
        const cached = commentsCache.current[activeCommentsPostId];
        if (cached && Date.now() - cached.timestamp < COMMENTS_CACHE_TTL) {
            setPosts(prev => prev.map(p => p.id === activeCommentsPostId ? { ...p, comments: cached.comments } : p));
            return;
        }
        (async () => {
            setLoadingComments(true);
            try {
                const comments = await postService.listComments(activeCommentsPostId);
                commentsCache.current[activeCommentsPostId] = { comments, timestamp: Date.now() };
                setPosts(prev => prev.map(p => p.id === activeCommentsPostId ? { ...p, comments } : p));
            } catch (err: any) {
                setCommentsError(err?.response?.data?.message || err?.message || 'Failed to load comments');
                console.warn('[StreamTab] Failed to load comments:', err);
            } finally { setLoadingComments(false); }
        })();
    }, [activeCommentsPostId, commentsLoadTick]);

    const MAX_FILE_SIZE = 50 * 1024 * 1024;

    const handleReact = useCallback(async (postId: string, emoji: string) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        const wasLiked = likedPostIdsRef.current.has(postId);
        const nextSet = new Set(likedPostIdsRef.current);
        wasLiked ? nextSet.delete(postId) : nextSet.add(postId);
        likedPostIdsRef.current = nextSet;
        setLikedPostIds(nextSet);
        setPosts(prev => prev.map(p => {
            if (p.id !== postId) return p;
            const count = p._count?.reactions ?? 0;
            return { ...p, _count: { comments: p._count?.comments ?? 0, reactions: wasLiked ? Math.max(0, count - 1) : count + 1 } };
        }));
        try {
            const { removed } = await postService.react(postId, emoji);
            if (wasLiked !== removed) {
                const corrected = new Set(likedPostIdsRef.current);
                removed ? corrected.delete(postId) : corrected.add(postId);
                likedPostIdsRef.current = corrected;
                setLikedPostIds(corrected);
                setPosts(prev => prev.map(p => {
                    if (p.id !== postId) return p;
                    const count = p._count?.reactions ?? 0;
                    return { ...p, _count: { comments: p._count?.comments ?? 0, reactions: removed ? Math.max(0, count - 1) : count + 1 } };
                }));
            }
        } catch {
            showToast('Failed to update reaction');
            const rolledBack = new Set(likedPostIdsRef.current);
            wasLiked ? rolledBack.add(postId) : rolledBack.delete(postId);
            likedPostIdsRef.current = rolledBack;
            setLikedPostIds(rolledBack);
            setPosts(prev => prev.map(p => {
                if (p.id !== postId) return p;
                const count = p._count?.reactions ?? 0;
                return { ...p, _count: { comments: p._count?.comments ?? 0, reactions: wasLiked ? count + 1 : Math.max(0, count - 1) } };
            }));
        }
    }, []);

    const handleTogglePin = useCallback(async (postId: string, currentPinned: boolean) => {
        const nextPinned = !currentPinned;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        // Optimistic: toggle locally + re-sort immediately so the pinned notice
        // rises to the top instantly, without waiting for a full server refetch.
        setPosts(prev => {
            const updated = prev.map(p => p.id === postId ? { ...p, is_pinned: nextPinned } : p);
            return updated.sort((a, b) => {
                if (a.is_pinned && !b.is_pinned) return -1;
                if (!a.is_pinned && b.is_pinned) return 1;
                return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
            });
        });
        try {
            await postService.pin(postId, nextPinned);
        } catch {
            setPosts(prev => prev.map(p => p.id === postId ? { ...p, is_pinned: currentPinned } : p));
            showToast('Failed to update pin');
        }
    }, []);

    const pickEditFiles = useCallback(async () => {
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
            setEditNewFiles(prev => [...prev, ...validFiles.map(f => ({ uri: f.uri, name: f.name, type: f.mimeType || 'application/octet-stream' }))]);
        } catch (err) { console.warn('[StreamTab] pickEditFiles failed:', err); }
    }, []);

    const handleEditSubmit = useCallback(async () => {
        if (!editPostId || !editContent.trim()) return;
        setSubmittingEdit(true);
        try {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            await postService.update(editPostId, { content: editContent.trim() });
            if (editToRemove.size > 0) {
                await Promise.all([...editToRemove].map(id => postService.removeAttachment(id)));
            }
            if (editNewFiles.length > 0) {
                for (const file of editNewFiles) {
                    const uploaded = await postService.uploadAttachment(file);
                    await postService.addAttachment(editPostId, { file_url: uploaded.file_url, file_name: uploaded.file_name, file_type: uploaded.file_type, file_size: uploaded.file_size });
                }
            }
            setEditPostId(null); setEditContent(''); setEditToRemove(new Set()); setEditNewFiles([]);
            loadPosts(1);
        } catch { showAlert('Failed to update post', 'error'); } finally { setSubmittingEdit(false); }
    }, [editPostId, editContent, editToRemove, editNewFiles, loadPosts]);

    const handleDelete = useCallback(async (postId: string) => {
        setDeleteTarget(postId);
    }, []);

    const handleComment = useCallback(async (postId: string) => {
        const text = commentTexts[postId]?.trim();
        if (!text) return;
        try {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setCommentTexts(prev => ({ ...prev, [postId]: '' }));
            const newComment = await postService.comment(postId, text);
            delete commentsCache.current[postId];
            setPosts(prev => prev.map(p =>
                p.id === postId ? { ...p, comments: [...(p.comments || []), { ...newComment, author_id: user?.id || '', author: user ? { full_name: user.full_name, email: user.email, role: user.role, avatar: user.avatar } : undefined }], _count: { comments: (p._count?.comments ?? 0) + 1, reactions: p._count?.reactions ?? 0 } } : p
            ));
            setTimeout(() => commentsListRef.current?.scrollToOffset({ offset: 0, animated: true }), 100);
        } catch { showAlert('Failed to add comment', 'error'); }
    }, [commentTexts, user]);
    const handleDeleteCommentTarget = useCallback(async (postId: string, commentId: string) => {
        setIsDeletingComment(true);
        try {
            await postService.deleteComment(postId, commentId);

            if (commentsCache.current[postId]) {
                commentsCache.current[postId].comments = commentsCache.current[postId].comments.filter((c: any) => c.id !== commentId);
            }

            setPosts(prev => prev.map(p => {
                if (p.id === postId) {
                    const newComments = (p.comments || []).filter(c => c.id !== commentId);
                    return { ...p, comments: newComments, _count: { ...p._count, comments: Math.max(0, (p._count?.comments || 0) - 1), reactions: p._count?.reactions ?? 0 } };
                }
                return p;
            }));
            showAlert('Comment deleted', 'success');
            setDeleteCommentTarget(null);
        } catch (err: any) {
            const msg = err.response?.data?.message || err.response?.data?.error || err.message || 'Unknown error';
            console.warn('[StreamTab] Failed to delete comment:', JSON.stringify(err.response?.data || err.message));
            showAlert(`Failed: ${msg}`, 'error');
        } finally {
            setIsDeletingComment(false);
        }
    }, []);

    const handleDeleteComment = useCallback((postId: string, commentId: string) => {
        setDeleteCommentTarget({ postId, commentId });
    }, []);

    const retryLoadComments = useCallback(() => {
        if (!activeCommentsPostId) return;
        delete commentsCache.current[activeCommentsPostId];
        setCommentsLoadTick(t => t + 1);
    }, [activeCommentsPostId]);

    const handleDownloadFile = useCallback(async (url: string, name: string) => {
        try {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            showToast('Downloading...');

            const safeName = (name || 'file').replace(/[^a-zA-Z0-9.-]/g, '_');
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
    }, [showToast]);

    const handleOpenDocumentFile = useCallback(async (url: string, name: string) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

        if (Platform.OS === 'web') {
            setDocPreview({ url, name });
            return;
        }

        try {
            showToast('Opening document...');
            const { uri, mimeType } = await downloadToCache(url, name);
            await openDownloadedFile(uri, mimeType);
        } catch (err) {
            console.warn('Document preview error:', err);
            showToast('Trying web preview...');
            setDocPreview({ url, name });
        }
    }, [showToast]);



    const formatCommentDate = (iso: string): string => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString();
};

const TweetAction = ({
        icon,
        count,
        color,
        onPress,
    }: {
        icon: React.ReactNode;
        count?: number;
        color: string;
        onPress: () => void;
    }) => (
        <TouchableOpacity accessibilityRole="button" activeOpacity={0.7} onPress={onPress} style={styles.tweetAction}>
            <View style={styles.tweetActionIcon}>{icon}</View>
            {count !== undefined && <Text style={[styles.tweetActionCount, { color }]}>{count}</Text>}
        </TouchableOpacity>
    );

    const LikeButton = ({
        hasReacted,
        reactionCount,
        onPress,
        c,
    }: {
        hasReacted: boolean;
        reactionCount: number;
        onPress: () => void;
        c: any;
    }) => {
        const scale = useRef(new Animated.Value(1)).current;

        const handlePress = () => {
            scale.setValue(0.7);
            Animated.spring(scale, {
                toValue: 1,
                friction: 3,
                tension: 45,
                useNativeDriver: Platform.OS !== 'web',
            }).start();
            onPress();
        };

        return (
            <TouchableOpacity
                accessibilityLabel={hasReacted ? 'Unlike' : 'Like'}
                activeOpacity={0.7}
                style={styles.tweetAction}
                onPress={handlePress}
            >
                <View style={styles.tweetActionIcon}>
                    <Animated.View style={{ transform: [{ scale }] }}>
                        <Heart
                            size={18}
                            color={hasReacted ? c.heart : c.secondary}
                            weight={hasReacted ? 'fill' : 'regular'}
                        />
                    </Animated.View>
                </View>
                <Text style={[styles.tweetActionCount, { color: hasReacted ? c.heart : c.secondary }]}>
                    {reactionCount}
                </Text>
            </TouchableOpacity>
        );
    };

    const renderPost = useCallback(({ item }: { item: Post }) => {
        const isAuthor = item.author_id === user?.id;
        const hasReacted = likedPostIds.has(item.id) || item.reactions?.some(r => r.user_id === user?.id) || false;
        const commentCount = item._count?.comments ?? item.comments?.length ?? 0;
        const reactionCount = item._count?.reactions ?? item.reactions?.length ?? 0;
        const isExpanded = expandedPosts.has(item.id);
        const isAnnouncement = item.type === 'ANNOUNCEMENT';


        return (
            <View style={[
                styles.postCard,
                {
                    borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
                    borderLeftWidth: item.is_pinned ? 3 : 0,
                    borderLeftColor: c.primary,
                },
            ]}>
                <View style={styles.tweetRow}>
                    <View style={styles.avatarWrap}>
                        <SelauraAvatar
                            index={teacherAvatar ?? classTeacherAvatar}
                            size={40}
                            type="teacher"
                        />
                    </View>

                    <View style={styles.tweetMain}>
                        <View style={styles.tweetHeader}>
                            <View style={styles.tweetHeaderMain}>
                                <Text style={[styles.displayName, { color: c.onSurface }]} numberOfLines={1}>
                                    {item.author?.full_name || 'Instructor'}
                                </Text>

                                <Text style={[styles.tweetDot, { color: c.secondary }]}>·</Text>
                                <Text style={[styles.tweetTime, { color: c.secondary }]} numberOfLines={1}>
                                    {formatTwitterTime(item.created_at)}
                                </Text>
                                {item.is_pinned && (
                                    <>
                                        <Text style={[styles.tweetDot, { color: c.secondary }]}>·</Text>
                                        <PushPinSimple size={11} color={c.primary} weight="fill" style={{ marginTop: 1 }} />
                                    </>
                                )}
                            </View>
                            {isAnnouncement ? (
                                <View style={[styles.typeBadge, { backgroundColor: isDark ? 'rgba(45,212,191,0.12)' : 'rgba(13,148,136,0.08)' }]}>
                                    <Text style={[styles.typeBadgeText, { color: c.primary }]}>Notice</Text>
                                </View>
                            ) : (
                                <View style={[styles.typeBadge, { backgroundColor: isDark ? 'rgba(29,155,240,0.12)' : 'rgba(29,155,240,0.08)' }]}>
                                    <Text style={[styles.typeBadgeText, { color: c.info }]}>Material</Text>
                                </View>
                            )}
                            {(isTeacher || isAuthor) && (
                                <TouchableOpacity accessibilityLabel="Post options" onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setActionSheetPost(item); }} style={styles.optionsDot}>
                                    <DotsThreeVertical size={18} color={c.secondary} />
                                </TouchableOpacity>
                            )}
                        </View>

                        <Text style={[styles.postBodyText, { color: c.onSurface }]} numberOfLines={isExpanded ? undefined : 8}>
                            {item.content}
                        </Text>
                        {item.content.length > 280 && (
                            <TouchableOpacity
                                onPress={() => setExpandedPosts(prev => { const n = new Set(prev); isExpanded ? n.delete(item.id) : n.add(item.id); return n; })}
                                style={[styles.showMoreBtn, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)' }]}
                            >
                                <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: c.info }}>{isExpanded ? 'Show less' : 'Show more'}</Text>
                            </TouchableOpacity>
                        )}

                        {(item.post_attachments?.length ?? 0) > 0 && (
                            <View style={styles.mediaGrid}>
                                {item.post_attachments!.map(att => {
                                    const imgFailed = brokenImages.has(att.file_url);
                                    const isImg = !imgFailed && (att.file_type?.startsWith('image/'));
                                    return (
                                        <View
                                            key={att.id}
                                            style={[styles.mediaItem, { borderColor: c.outlineVariant }]}
                                        >
                                            <TouchableOpacity
                                                accessibilityLabel={`Open file ${att.file_name}`}
                                                onPress={() => {
                                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                                    const fileExtension = att.file_name.split('.').pop()?.toLowerCase() || '';
                                                    const img = ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(fileExtension) || att.file_type?.startsWith('image/');
                                                    if (img) {
                                                        setPreviewFile({ url: att.file_url, name: att.file_name, type: 'image' });
                                                    } else {
                                                        handleOpenDocumentFile(att.file_url, att.file_name);
                                                    }
                                                }}
                                                style={styles.mediaTouch}
                                            >
                                                {isImg ? (
                                                    <Image
                                                        source={{ uri: att.file_url }}
                                                        style={styles.mediaImage}
                                                        onError={() => setBrokenImages(prev => { if (prev.has(att.file_url)) return prev; const n = new Set(prev); n.add(att.file_url); return n; })}
                                                    />
                                                ) : (
                                                    <View style={styles.mediaDoc}>
                                                        <FileText size={22} color={c.primary} weight="duotone" />
                                                        <Text style={[styles.mediaDocName, { color: c.onSurface }]} numberOfLines={2}>{att.file_name}</Text>
                                                    </View>
                                                )}
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                                accessibilityLabel={`Download file ${att.file_name}`}
                                                onPress={() => handleDownloadFile(att.file_url, att.file_name)}
                                                style={[styles.mediaDownload, { backgroundColor: isDark ? 'rgba(20,20,22,0.85)' : 'rgba(255,255,255,0.95)', borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)' }]}
                                                activeOpacity={0.8}
                                            >
                                                <Download size={18} color={c.primary} weight="bold" />
                                            </TouchableOpacity>
                                        </View>
                                    );
                                })}
                            </View>
                        )}

                        <View style={styles.actionBar}>
                            {item.allow_comments !== false && (
                                <TweetAction
                                    icon={<ChatCircle size={18} color={c.secondary} />}
                                    count={commentCount}
                                    color={c.secondary}
                                    onPress={() => { setActiveCommentsPostId(item.id); setCommentTexts(prev => { const n = { ...prev }; delete n[item.id]; return n; }); }}
                                />
                            )}
                            <LikeButton
                                hasReacted={hasReacted}
                                reactionCount={reactionCount}
                                onPress={() => handleReact(item.id, '❤️')}
                                c={c}
                            />
                        </View>
                    </View>
                </View>
            </View>
        );
    }, [user, likedPostIds, expandedPosts, c, isDark, teacherAvatar, classTeacherAvatar, brokenImages, handleReact, handleComment, handleDownloadFile, handleOpenDocumentFile]);

    const displayClassName = classMeta.name || className || 'Class';
    const isDesktopWide = layoutWidth >= 1200;

    const desktopNotices = posts.filter((post) => post.type === 'ANNOUNCEMENT');
    const desktopMaterials = posts.filter(
        (post) => post.type !== 'ANNOUNCEMENT' || (post.post_attachments?.length ?? 0) > 0,
    );
    const desktopFilterCounts = {
        all: posts.length,
        notices: desktopNotices.length,
        materials: desktopMaterials.length,
        discussions: posts.filter((post) => (post._count?.comments ?? post.comments?.length ?? 0) > 0).length,
        drafts: drafts.length,
    };

    const getFilteredDesktopPosts = useCallback((filter: StreamDesktopFilter) => {
        const query = desktopSearch.trim().toLowerCase();
        let items = posts.filter((post) => {
            if (filter === 'notices') return post.type === 'ANNOUNCEMENT';
            if (filter === 'materials') {
                return post.type !== 'ANNOUNCEMENT' || (post.post_attachments?.length ?? 0) > 0;
            }
            if (filter === 'discussions') {
                return (post._count?.comments ?? post.comments?.length ?? 0) > 0;
            }
            return true;
        });
        if (query) {
            items = items.filter((post) =>
                post.content.toLowerCase().includes(query) ||
                (post.author?.full_name || '').toLowerCase().includes(query),
            );
        }
        return [...items].sort((a, b) =>
            desktopSort === 'newest'
                ? toTime(b.created_at) - toTime(a.created_at)
                : toTime(a.created_at) - toTime(b.created_at),
        );
    }, [posts, desktopSearch, desktopSort]);

    const desktopVisiblePosts = React.useMemo(() => {
        return getFilteredDesktopPosts(desktopFilter);
    }, [getFilteredDesktopPosts, desktopFilter]);

    const pickDesktopFiles = useCallback(async () => {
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
            if (validFiles.length) {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setDesktopFiles(prev => [
                    ...prev,
                    ...validFiles.map(f => ({
                        uri: f.uri,
                        name: f.name,
                        type: f.mimeType || 'application/octet-stream',
                        size: f.size,
                    })),
                ]);
            }
        } catch (err) {
            console.warn('[StreamTab] pickDesktopFiles failed:', err);
        }
    }, []);

    const handleAddDesktopLink = useCallback(() => {
        let url = desktopLinkUrl.trim();
        if (!url) return;
        if (!/^https?:\/\//i.test(url)) {
            url = 'https://' + url;
        }
        setDesktopDraft(prev => {
            if (!prev.trim()) return url;
            return `${prev.trim()}\n${url}`;
        });
        setDesktopLinkUrl('');
        setShowDesktopLinkBar(false);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }, [desktopLinkUrl]);



    const handleDesktopPost = useCallback(async () => {
        const content = desktopDraft.trim();
        if ((!content && desktopFiles.length === 0) || postingAnnouncement) return;
        setPostingAnnouncement(true);
        try {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            const post = await postService.create(classId, content || 'Announcement');
            if (desktopFiles.length > 0) {
                for (const file of desktopFiles) {
                    const uploaded = await postService.uploadAttachment(file);
                    await postService.addAttachment(post.id, {
                        file_url: uploaded.file_url,
                        file_name: uploaded.file_name,
                        file_type: uploaded.file_type,
                        file_size: uploaded.file_size,
                    });
                }
            }
            setDesktopDraft('');
            setDesktopFiles([]);
            setShowDesktopLinkBar(false);
            setDesktopLinkUrl('');
            await AsyncStorage.removeItem(`stream_draft_${classId}`);
            await loadPosts(1);
            showToast('Announcement posted');
        } catch {
            showAlert('Failed to post announcement', 'error');
        } finally {
            setPostingAnnouncement(false);
        }
    }, [classId, desktopDraft, desktopFiles, postingAnnouncement, loadPosts, showAlert, showToast]);

    const handleSaveDraft = useCallback(async () => {
        const content = desktopDraft.trim();
        const hasFiles = desktopFiles.length > 0;
        const hasLink = !!desktopLinkUrl.trim();

        if (!content && !hasFiles && !hasLink) {
            showToast('Enter text or attach files to save draft');
            return;
        }

        try {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            const newDraft: StreamDraftItem = {
                id: `draft_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
                classId,
                content,
                files: [...desktopFiles],
                linkUrl: desktopLinkUrl.trim() || undefined,
                updatedAt: Date.now(),
            };

            const nextDrafts = [newDraft, ...drafts];
            setDrafts(nextDrafts);
            await AsyncStorage.setItem(`stream_drafts_v2_${classId}`, JSON.stringify(nextDrafts));
            await AsyncStorage.removeItem(`stream_draft_${classId}`).catch(() => { });

            setDesktopDraft('');
            setDesktopFiles([]);
            setShowDesktopLinkBar(false);
            setDesktopLinkUrl('');

            showToast('Draft saved. View in Menubar > Drafts');
        } catch {
            showToast('Could not save draft');
        }
    }, [classId, desktopDraft, desktopFiles, desktopLinkUrl, drafts, showToast]);

    const handleResumeDraft = useCallback(async (draft: StreamDraftItem) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setDesktopDraft(draft.content || '');
        setDesktopFiles(draft.files || []);
        if (draft.linkUrl) {
            setShowDesktopLinkBar(true);
            setDesktopLinkUrl(draft.linkUrl);
        } else {
            setShowDesktopLinkBar(false);
            setDesktopLinkUrl('');
        }

        const nextDrafts = drafts.filter((d) => d.id !== draft.id);
        setDrafts(nextDrafts);
        await AsyncStorage.setItem(`stream_drafts_v2_${classId}`, JSON.stringify(nextDrafts)).catch(() => { });

        showToast('Draft loaded into composer');
    }, [classId, drafts, showToast]);

    const handlePostDraft = useCallback(async (draft: StreamDraftItem) => {
        try {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            setPostingAnnouncement(true);
            const post = await postService.create(classId, draft.content || 'Announcement');
            if (draft.files && draft.files.length > 0) {
                for (const file of draft.files) {
                    const uploaded = await postService.uploadAttachment(file);
                    await postService.addAttachment(post.id, {
                        file_url: uploaded.file_url,
                        file_name: uploaded.file_name,
                        file_type: uploaded.file_type,
                        file_size: uploaded.file_size,
                    });
                }
            }

            const nextDrafts = drafts.filter((d) => d.id !== draft.id);
            setDrafts(nextDrafts);
            await AsyncStorage.setItem(`stream_drafts_v2_${classId}`, JSON.stringify(nextDrafts)).catch(() => { });

            await loadPosts(1);
            setDesktopFilter('all');
            showToast('Announcement posted');
        } catch {
            showAlert('Failed to post announcement', 'error');
        } finally {
            setPostingAnnouncement(false);
        }
    }, [classId, drafts, loadPosts, showAlert, showToast]);

    const handleDeleteDraft = useCallback(async (draftId: string) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        const nextDrafts = drafts.filter((d) => d.id !== draftId);
        setDrafts(nextDrafts);
        await AsyncStorage.setItem(`stream_drafts_v2_${classId}`, JSON.stringify(nextDrafts)).catch(() => { });
        showToast('Draft discarded');
    }, [classId, drafts, showToast]);

    const renderDesktopPost = ({ item, isLast }: { item: Post; isLast?: boolean }) => {
        const isAuthor = item.author_id === user?.id;
        const hasReacted =
            likedPostIds.has(item.id) ||
            item.reactions?.some((r) => r.user_id === user?.id) ||
            false;
        const commentCount = item._count?.comments ?? item.comments?.length ?? 0;
        const reactionCount = item._count?.reactions ?? item.reactions?.length ?? 0;
        const isExpanded = expandedPosts.has(item.id);
        const isNotice = item.type === 'ANNOUNCEMENT';
        const authorRole =
            item.author_id === user?.id && !isTeacher ? 'Student' : 'Instructor';

        return (
            <View
                key={item.id}
                style={[
                    styles.streamXPost,
                    {
                        borderBottomColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)',
                        borderBottomWidth: isLast ? 0 : 1,
                    },
                ]}
            >
                {item.is_pinned && (
                    <View style={styles.streamXPinnedHeader}>
                        <PushPinSimple size={12} color={c.primary} weight="fill" />
                        <Text style={[styles.streamXPinnedText, { color: c.secondary }]}>
                            Pinned Announcement
                        </Text>
                    </View>
                )}

                <View style={styles.streamXPostRow}>
                    <SelauraAvatar
                        index={teacherAvatar ?? classTeacherAvatar}
                        size={40}
                        type={isNotice ? 'teacher' : 'student'}
                    />
                    <View style={{ flex: 1, minWidth: 0 }}>
                        <View style={styles.streamXPostHeader}>
                            <View style={styles.streamXPostMeta}>
                                <Text
                                    style={[styles.streamXAuthor, { color: c.onSurface }]}
                                    numberOfLines={1}
                                >
                                    {item.author?.full_name || 'Instructor'}
                                </Text>
                                <Text style={[styles.streamXRole, { color: c.secondary }]}>
                                    @{authorRole.toLowerCase().replace(/\s+/g, '')}
                                </Text>
                                <Text style={[styles.streamXDot, { color: c.secondary }]}>·</Text>
                                <Text style={[styles.streamXDate, { color: c.secondary }]}>
                                    {formatPostDate(item.created_at)}
                                </Text>
                            </View>

                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <View
                                    style={[
                                        styles.streamXTypePill,
                                        {
                                            backgroundColor: isNotice
                                                ? (isDark ? 'rgba(45,212,191,0.12)' : 'rgba(13,148,136,0.08)')
                                                : (isDark ? 'rgba(29,155,240,0.12)' : 'rgba(29,155,240,0.08)'),
                                            borderColor: isNotice ? c.primary + '33' : c.info + '33',
                                        },
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.streamXTypeText,
                                            { color: isNotice ? c.primary : c.info },
                                        ]}
                                    >
                                        {isNotice ? 'NOTICE' : 'MATERIAL'}
                                    </Text>
                                </View>
                                {(isTeacher || isAuthor) && (
                                    <TouchableOpacity
                                        accessibilityLabel="Post options"
                                        onPress={() => {
                                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                            setActionSheetPost(item);
                                        }}
                                        style={styles.streamXOptions}
                                    >
                                        <DotsThreeVertical size={18} color={c.secondary} />
                                    </TouchableOpacity>
                                )}
                            </View>
                        </View>

                        <Text
                            style={[styles.streamXBody, { color: c.onSurface }]}
                            numberOfLines={isExpanded ? undefined : 8}
                        >
                            {item.content}
                        </Text>
                        {item.content.length > 280 && (
                            <TouchableOpacity
                                onPress={() =>
                                    setExpandedPosts((prev) => {
                                        const next = new Set(prev);
                                        isExpanded ? next.delete(item.id) : next.add(item.id);
                                        return next;
                                    })
                                }
                                style={styles.streamXShowMore}
                            >
                                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: c.primary }}>
                                    {isExpanded ? 'Show less' : 'Show more'}
                                </Text>
                            </TouchableOpacity>
                        )}

                        {(item.post_attachments?.length ?? 0) > 0 && (
                            <View style={styles.streamXResourcesList}>
                                {item.post_attachments!.map((att) => (
                                    <TouchableOpacity
                                        key={att.id}
                                        activeOpacity={0.7}
                                        onPress={() => {
                                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                            const ext = att.file_name.split('.').pop()?.toLowerCase() || '';
                                            const isImage =
                                                ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext) ||
                                                att.file_type?.startsWith('image/');
                                            if (isImage) {
                                                setPreviewFile({
                                                    url: att.file_url,
                                                    name: att.file_name,
                                                    type: 'image',
                                                });
                                            } else {
                                                handleDownloadFile(att.file_url, att.file_name);
                                            }
                                        }}
                                        style={[
                                            styles.streamXResourcePill,
                                            {
                                                backgroundColor: isDark
                                                    ? 'rgba(77,182,172,0.12)'
                                                    : 'rgba(15,118,110,0.08)',
                                            },
                                        ]}
                                        accessibilityLabel={`Download ${att.file_name}`}
                                    >
                                        <Download size={15} color={c.primary} weight="bold" />
                                        <Text
                                            style={[styles.streamXResourceName, { color: c.onSurface }]}
                                            numberOfLines={1}
                                        >
                                            {att.file_name}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        )}

                        {/* X-style Action Bar */}
                        <View style={styles.streamXFooter}>
                            {item.allow_comments !== false && (
                                <TouchableOpacity
                                    activeOpacity={0.7}
                                    onPress={() => {
                                        setActiveCommentsPostId(item.id);
                                        setCommentTexts((prev) => {
                                            const next = { ...prev };
                                            delete next[item.id];
                                            return next;
                                        });
                                    }}
                                    style={styles.streamXFooterAction}
                                >
                                    <ChatCircle size={17} color={c.secondary} />
                                    <Text style={[styles.streamXFooterText, { color: c.secondary }]}>
                                        {commentCount > 0 ? commentCount : ''}
                                    </Text>
                                </TouchableOpacity>
                            )}
                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => handleReact(item.id, '❤️')}
                                style={styles.streamXFooterAction}
                            >
                                <Heart
                                    size={17}
                                    color={hasReacted ? c.heart : c.secondary}
                                    weight={hasReacted ? 'fill' : 'regular'}
                                />
                                <Text
                                    style={[
                                        styles.streamXFooterText,
                                        { color: hasReacted ? c.heart : c.secondary },
                                    ]}
                                >
                                    {reactionCount > 0 ? reactionCount : ''}
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => {
                                    if ((item.post_attachments?.length ?? 0) > 0) {
                                        const att = item.post_attachments![0];
                                        handleDownloadFile(att.file_url, att.file_name);
                                    } else {
                                        showToast('Announcement link copied');
                                    }
                                }}
                                style={styles.streamXFooterAction}
                            >
                                <Download size={17} color={c.secondary} />
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </View>
        );
    };

    const renderDraftsPage = () => {
        const query = desktopSearch.trim().toLowerCase();
        const filteredDrafts = drafts.filter((d) =>
            !query ||
            d.content.toLowerCase().includes(query) ||
            (d.files || []).some((f) => f.name.toLowerCase().includes(query))
        );

        if (filteredDrafts.length === 0) {
            return (
                <View
                    style={[
                        styles.streamDesktopEmpty,
                        { backgroundColor: c.surface, borderColor: c.outlineVariant },
                    ]}
                >
                    <NoDataIllustration width={340} height={227} style={{ marginBottom: spacing.sm }} />
                    <Text style={[styles.streamDesktopEmptyTitle, { color: c.onSurface, marginTop: spacing.sm }]}>
                        {drafts.length ? 'No drafts match search' : 'No saved drafts yet'}
                    </Text>
                    <Text style={[styles.streamDesktopEmptyText, { color: c.secondary, maxWidth: 360 }]}>
                        {drafts.length
                            ? 'Try a different search keyword.'
                            : 'Save an announcement as a draft from the composer above to finish or post it later.'}
                    </Text>
                </View>
            );
        }

        return (
            <View
                style={[
                    styles.streamXFeedContainer,
                    {
                        backgroundColor: isDark ? c.surface : '#FFFFFF',
                        borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)',
                    },
                ]}
            >
                {filteredDrafts.map((draft, idx) => {
                    const isLast = idx === filteredDrafts.length - 1;
                    return (
                        <View
                            key={draft.id}
                            style={[
                                styles.streamXPost,
                                {
                                    borderBottomColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)',
                                    borderBottomWidth: isLast ? 0 : 1,
                                },
                            ]}
                        >
                            <View style={styles.streamXPostRow}>
                                <SelauraAvatar
                                    index={teacherAvatar ?? classTeacherAvatar}
                                    size={40}
                                    type="teacher"
                                />
                                <View style={{ flex: 1, minWidth: 0 }}>
                                    <View style={styles.streamXPostHeader}>
                                        <View style={styles.streamXPostMeta}>
                                            <Text
                                                style={[styles.streamXAuthor, { color: c.onSurface }]}
                                                numberOfLines={1}
                                            >
                                                {user?.full_name || 'Class Instructor'}
                                            </Text>
                                            <Text style={[styles.streamXRole, { color: c.secondary }]}>
                                                @draft
                                            </Text>
                                            <Text style={[styles.streamXDot, { color: c.secondary }]}>·</Text>
                                            <Text style={[styles.streamXDate, { color: c.secondary }]}>
                                                Saved {formatPostDate(new Date(draft.updatedAt).toISOString())}
                                            </Text>
                                        </View>

                                        <View
                                            style={[
                                                styles.streamXTypePill,
                                                {
                                                    backgroundColor: isDark ? 'rgba(245,158,11,0.15)' : 'rgba(245,158,11,0.10)',
                                                    borderColor: 'rgba(245,158,11,0.35)',
                                                },
                                            ]}
                                        >
                                            <Text
                                                style={[
                                                    styles.streamXTypeText,
                                                    { color: '#F59E0B' },
                                                ]}
                                            >
                                                DRAFT
                                            </Text>
                                        </View>
                                    </View>

                                    <Text style={[styles.streamXBody, { color: c.onSurface }]}>
                                        {draft.content || '(No text content)'}
                                    </Text>

                                    {draft.files && draft.files.length > 0 && (
                                        <View style={styles.streamXResourcesList}>
                                            {draft.files.map((att, fIdx) => (
                                                <View
                                                    key={fIdx}
                                                    style={[
                                                        styles.streamXResourcePill,
                                                        {
                                                            backgroundColor: isDark
                                                                ? 'rgba(77,182,172,0.12)'
                                                                : 'rgba(15,118,110,0.08)',
                                                        },
                                                    ]}
                                                >
                                                    <Paperclip size={14} color={c.primary} />
                                                    <Text
                                                        style={[styles.streamXResourceName, { color: c.onSurface }]}
                                                        numberOfLines={1}
                                                    >
                                                        {att.name}
                                                    </Text>
                                                </View>
                                            ))}
                                        </View>
                                    )}

                                    {draft.linkUrl ? (
                                        <View style={{ marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                            <LinkSimple size={14} color={c.primary} />
                                            <Text style={{ fontSize: 12, color: c.primary, fontFamily: 'Outfit-Medium' }} numberOfLines={1}>
                                                {draft.linkUrl}
                                            </Text>
                                        </View>
                                    ) : null}

                                    {/* Action Buttons */}
                                    <View style={[styles.streamXFooter, { marginTop: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)' }]}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' }}>
                                            <TouchableOpacity
                                                activeOpacity={0.7}
                                                onPress={() => handleResumeDraft(draft)}
                                                style={[styles.draftActionBtn, { backgroundColor: isDark ? 'rgba(94,234,212,0.15)' : 'rgba(15,118,110,0.10)' }]}
                                            >
                                                <NotePencil size={14} color={c.primary} weight="bold" />
                                                <Text style={[styles.draftActionText, { color: c.primary }]}>Edit in Composer</Text>
                                            </TouchableOpacity>

                                            <TouchableOpacity
                                                activeOpacity={0.7}
                                                disabled={postingAnnouncement}
                                                onPress={() => handlePostDraft(draft)}
                                                style={[styles.draftActionBtn, { backgroundColor: c.primary, opacity: postingAnnouncement ? 0.6 : 1 }]}
                                            >
                                                <PaperPlaneRight size={14} color="#FFFFFF" weight="bold" />
                                                <Text style={[styles.draftActionText, { color: '#FFFFFF' }]}>
                                                    {postingAnnouncement ? 'Posting...' : 'Post'}
                                                </Text>
                                            </TouchableOpacity>

                                            <TouchableOpacity
                                                activeOpacity={0.7}
                                                onPress={() => handleDeleteDraft(draft.id)}
                                                style={[styles.draftActionBtn, { backgroundColor: isDark ? 'rgba(239,68,68,0.12)' : 'rgba(239,68,68,0.08)' }]}
                                            >
                                                <Trash size={14} color={c.error} />
                                                <Text style={[styles.draftActionText, { color: c.error }]}>Discard</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                </View>
                            </View>
                        </View>
                    );
                })}
            </View>
        );
    };

    const renderFeedPage = (filter: StreamDesktopFilter) => {
        if (filter === 'drafts') {
            return renderDraftsPage();
        }
        const items = getFilteredDesktopPosts(filter);
        if (items.length === 0) {
            return (
                <View
                    style={[
                        styles.streamDesktopEmpty,
                        { backgroundColor: c.surface, borderColor: c.outlineVariant },
                    ]}
                >
                    <NoDataIllustration width={340} height={227} style={{ marginBottom: spacing.sm }} />
                    <Text style={[styles.streamDesktopEmptyTitle, { color: c.onSurface }]}>
                        {posts.length ? 'No updates match' : 'No updates yet'}
                    </Text>
                    <Text style={[styles.streamDesktopEmptyText, { color: c.secondary }]}>
                        {posts.length
                            ? 'Try another filter or search term.'
                            : isTeacher
                                ? 'Be the first to share an update with your class.'
                                : 'Check back later for updates and announcements.'}
                    </Text>
                </View>
            );
        }
        return (
            <View
                style={[
                    styles.streamXFeedContainer,
                    {
                        backgroundColor: isDark ? c.surface : '#FFFFFF',
                        borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)',
                    },
                ]}
            >
                {items.map((post, idx) =>
                    renderDesktopPost({ item: post, isLast: idx === items.length - 1 })
                )}
            </View>
        );
    };

    const desktopListHeader = (
        <View>
            {isTeacher && (
                <View
                    style={[
                        styles.streamComposer,
                        {
                            backgroundColor: isDark ? c.surface : '#FFFFFF',
                            borderColor: isDark ? 'rgba(77, 182, 172, 0.22)' : 'rgba(15, 118, 110, 0.16)',
                            shadowColor: isDark ? '#000000' : '#0F766E',
                            shadowOpacity: isDark ? 0.3 : 0.08,
                            shadowRadius: 14,
                        },
                    ]}
                >
                    <View style={styles.streamComposerInner}>
                        {/* Left / Composer Form Area */}
                        <View style={styles.streamComposerForm}>
                            <View style={styles.streamComposerTop}>
                                <SelauraAvatar index={teacherAvatar ?? classTeacherAvatar} size={38} type="teacher" />
                                <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                    <Text style={[styles.streamComposerAuthorName, { color: c.onSurface }]}>
                                        {user?.full_name || 'Class Instructor'}
                                    </Text>
                                    <Text style={{ color: c.secondary, fontSize: 13, marginHorizontal: 1 }}>·</Text>
                                    <Text style={[styles.streamComposerSub, { color: c.primary }]}>
                                        Announce something to your class
                                    </Text>
                                </View>
                            </View>

                            <View style={styles.streamComposerBody}>
                                <TextInput
                                    value={desktopDraft}
                                    onChangeText={setDesktopDraft}
                                    placeholder="What's happening in your class? Share updates, assignments, or notes..."
                                    placeholderTextColor={c.secondary}
                                    style={[
                                        styles.streamComposerInput,
                                        { color: c.onSurface },
                                        Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
                                    ]}
                                    multiline
                                    maxLength={2000}
                                    keyboardAppearance={isDark ? 'dark' : 'light'}
                                />
                            </View>

                            {desktopFiles.length > 0 && (
                                <View style={styles.streamComposerFiles}>
                                    {desktopFiles.map((file, idx) => (
                                        <View
                                            key={idx}
                                            style={[
                                                styles.streamComposerFileChip,
                                                {
                                                    backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
                                                    borderColor: c.outlineVariant,
                                                },
                                            ]}
                                        >
                                            <FileText size={14} color={c.primary} weight="fill" />
                                            <Text
                                                style={[styles.streamComposerFileName, { color: c.onSurface }]}
                                                numberOfLines={1}
                                            >
                                                {file.name}
                                            </Text>
                                            <TouchableOpacity
                                                onPress={() => setDesktopFiles((prev) => prev.filter((_, i) => i !== idx))}
                                                hitSlop={6}
                                                style={{ padding: 2 }}
                                                accessibilityLabel={`Remove ${file.name}`}
                                            >
                                                <X size={13} color={c.secondary} />
                                            </TouchableOpacity>
                                        </View>
                                    ))}
                                </View>
                            )}

                            {showDesktopLinkBar && (
                                <View
                                    style={[
                                        styles.streamLinkBar,
                                        {
                                            backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                                            borderColor: c.outlineVariant,
                                        },
                                    ]}
                                >
                                    <LinkSimple size={15} color={c.primary} />
                                    <TextInput
                                        value={desktopLinkUrl}
                                        onChangeText={setDesktopLinkUrl}
                                        placeholder="Paste or enter URL..."
                                        placeholderTextColor={c.secondary}
                                        style={[
                                            styles.streamLinkInput,
                                            { color: c.onSurface },
                                            Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
                                        ]}
                                        autoCapitalize="none"
                                        autoCorrect={false}
                                        keyboardType="url"
                                        onSubmitEditing={handleAddDesktopLink}
                                    />
                                    <TouchableOpacity
                                        onPress={handleAddDesktopLink}
                                        disabled={!desktopLinkUrl.trim()}
                                        style={[
                                            styles.streamLinkAddBtn,
                                            { backgroundColor: c.primary, opacity: desktopLinkUrl.trim() ? 1 : 0.5 },
                                        ]}
                                    >
                                        <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: '#FFFFFF' }}>Add</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        onPress={() => {
                                            setShowDesktopLinkBar(false);
                                            setDesktopLinkUrl('');
                                        }}
                                        style={{ padding: 4 }}
                                    >
                                        <X size={14} color={c.secondary} />
                                    </TouchableOpacity>
                                </View>
                            )}

                            <View style={[styles.streamComposerDivider, { backgroundColor: c.outlineVariant }]} />

                            <View style={styles.streamComposerBottom}>
                                <View style={styles.streamComposerTools}>
                                    <TouchableOpacity
                                        activeOpacity={0.7}
                                        onPress={pickDesktopFiles}
                                        style={[
                                            styles.streamComposerToolBtn,
                                            { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9' },
                                            desktopFiles.length > 0 && {
                                                backgroundColor: isDark ? 'rgba(94,234,212,0.18)' : 'rgba(15,118,110,0.12)',
                                            },
                                        ]}
                                        accessibilityLabel="Attach files"
                                    >
                                        <Paperclip size={15} color={desktopFiles.length > 0 ? c.primary : c.onSurfaceVariant} />
                                        <Text style={[styles.streamComposerToolBtnText, { color: desktopFiles.length > 0 ? c.primary : c.onSurface }]}>File</Text>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        activeOpacity={0.7}
                                        onPress={() => {
                                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                            setShowDesktopLinkBar((prev) => !prev);
                                        }}
                                        style={[
                                            styles.streamComposerToolBtn,
                                            { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9' },
                                            showDesktopLinkBar && {
                                                backgroundColor: isDark ? 'rgba(94,234,212,0.18)' : 'rgba(15,118,110,0.12)',
                                            },
                                        ]}
                                        accessibilityLabel="Add link"
                                    >
                                        <LinkSimple size={15} color={showDesktopLinkBar ? c.primary : c.onSurfaceVariant} />
                                        <Text style={[styles.streamComposerToolBtnText, { color: showDesktopLinkBar ? c.primary : c.onSurface }]}>Link</Text>
                                    </TouchableOpacity>
                                </View>

                                <View style={styles.streamComposerActions}>
                                    {(desktopDraft.length > 0 || desktopFiles.length > 0) && (
                                        <TouchableOpacity
                                            activeOpacity={0.7}
                                            onPress={() => {
                                                setShowDesktopLinkBar(false);
                                                setDesktopDraft('');
                                                setDesktopFiles([]);
                                            }}
                                            style={styles.streamCancelBtn}
                                        >
                                            <Text style={[styles.streamCancelText, { color: c.onSurfaceVariant }]}>
                                                Cancel
                                            </Text>
                                        </TouchableOpacity>
                                    )}

                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        onPress={handleSaveDraft}
                                        style={styles.streamDraftBtn}
                                    >
                                        <Text style={[styles.streamDraftText, { color: c.onSurfaceVariant }]}>
                                            Draft
                                        </Text>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        activeOpacity={0.9}
                                        disabled={(!desktopDraft.trim() && desktopFiles.length === 0) || postingAnnouncement}
                                        onPress={handleDesktopPost}
                                        style={[
                                            styles.streamPostBtn,
                                            {
                                                backgroundColor: c.primary,
                                                opacity: (!desktopDraft.trim() && desktopFiles.length === 0) || postingAnnouncement ? 0.55 : 1,
                                            },
                                        ]}
                                    >
                                        <Text style={[styles.streamPostText, { color: c.onPrimary }]}>
                                            {postingAnnouncement ? 'Posting...' : 'Post'}
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        </View>

                        {/* Right / Freely Seated Illustration */}
                        <View style={styles.streamComposerIllustrationFree} pointerEvents="none">
                            <HappyAnnouncementIllustration width={205} height={200} />
                        </View>
                    </View>
                </View>
            )}

            <View style={styles.streamDesktopToolbar}>
                <View
                    style={[
                        styles.streamDesktopFilterPills,
                        {
                            backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF',
                            borderColor: c.outlineVariant,
                        },
                    ]}
                >
                    {/* Animated Sliding iOS Liquid Bubble */}
                    {getPillLayout(desktopFilter).width > 0 && (
                        <AnimatedReanimated.View
                            pointerEvents="none"
                            style={[
                                styles.streamDesktopFilterBubble,
                                {
                                    backgroundColor: isDark ? '#FFFFFF' : '#0F172A',
                                },
                                bubbleAnimatedStyle,
                            ]}
                        />
                    )}

                    {activeStreamFilters.map((filter) => {
                        const active = desktopFilter === filter.id;
                        return (
                            <TouchableOpacity
                                key={filter.id}
                                activeOpacity={0.8}
                                onLayout={(e) => onPillLayout(filter.id, e)}
                                onPress={() => {
                                    Haptics.selectionAsync();
                                    setDesktopFilter(filter.id);
                                }}
                                style={styles.streamDesktopFilterPill}
                            >
                                <Text
                                    style={[
                                        styles.streamDesktopFilterText,
                                        { color: active ? (isDark ? '#0F172A' : '#FFFFFF') : c.onSurfaceVariant },
                                    ]}
                                >
                                    {filter.label}
                                    {filter.id === 'all' ? ` (${desktopFilterCounts.all})` : ''}
                                    {filter.id === 'notices' ? ` (${desktopFilterCounts.notices})` : ''}
                                    {filter.id === 'materials' ? ` (${desktopFilterCounts.materials})` : ''}
                                    {filter.id === 'drafts' ? ` (${desktopFilterCounts.drafts})` : ''}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>

                <View style={styles.streamDesktopToolbarRight}>
                    <View
                        style={[
                            styles.streamDesktopSearch,
                            {
                                backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF',
                                borderColor: c.outlineVariant,
                            },
                        ]}
                    >
                        <MagnifyingGlass size={16} color={c.secondary} />
                        <TextInput
                            value={desktopSearch}
                            onChangeText={setDesktopSearch}
                            placeholder="Search announcements..."
                            placeholderTextColor={c.secondary}
                            style={[
                                styles.streamDesktopSearchInput,
                                { color: c.onSurface },
                                Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
                            ]}
                            keyboardAppearance={isDark ? 'dark' : 'light'}
                        />
                    </View>
                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => {
                            Haptics.selectionAsync();
                            setDesktopSort((current) => (current === 'newest' ? 'oldest' : 'newest'));
                        }}
                        style={[
                            styles.streamDesktopSort,
                            {
                                backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF',
                                borderColor: c.outlineVariant,
                            },
                        ]}
                    >
                        <ArrowsDownUp size={15} color={c.secondary} />
                        <Text style={[styles.streamDesktopSortText, { color: c.onSurface }]}>
                            Sort: {desktopSort === 'newest' ? 'Newest' : 'Oldest'}
                        </Text>
                        <CaretDown size={11} color={c.secondary} weight="bold" />
                    </TouchableOpacity>
                </View>
            </View>
        </View>
    );

    const listExtraData = React.useMemo(
        () => ({ likedPostIds, activeCommentsPostId, expandedPosts }),
        [likedPostIds, activeCommentsPostId, expandedPosts]
    );

    const handleRefresh = useCallback(() => { setRefreshing(true); loadPosts(1); }, [loadPosts]);
    const handleLoadMore = useCallback(() => { if (hasMore && !loadingMore) loadPosts(page + 1, true); }, [hasMore, loadingMore, page, loadPosts]);

    if (!classId) return <ErrorView message="Invalid class" onRetry={loadPosts} />;
    if (loading) return <StreamSkeleton c={c} isDark={isDark} />;
    if (error && posts.length === 0) return <ErrorView message={error} onRetry={loadPosts} />;

    return (
        <View style={{ flex: 1 }}>
            {isDesktop && (
                <View
                    style={[
                        styles.streamDesktopHeader,
                        Platform.OS === 'web'
                            ? ({
                                  backgroundColor: isDark ? '#141D26' : '#FFFFFF',
                                  backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='${isDark ? '%234DB6AC' : '%230F766E'}' fill-opacity='${isDark ? '0.12' : '0.14'}'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
                                  backgroundRepeat: 'repeat',
                                  borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,118,110,0.14)',
                              } as any)
                            : {
                                  backgroundColor: isDark ? '#141D26' : '#FFFFFF',
                                  borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,118,110,0.14)',
                              },
                    ]}
                >
                    <View style={styles.streamDesktopHeaderInner}>
                        <View style={{ flex: 1, minWidth: 0 }}>
                            <View style={styles.streamDesktopBreadcrumbRow}>
                                {!!classMeta.code && (
                                    <>
                                        <Text style={[styles.streamDesktopBreadcrumb, { color: c.primary, fontFamily: 'Outfit-Bold' }]}>
                                            {classMeta.code}
                                        </Text>
                                        <CaretRight size={10} color={c.onSurfaceVariant} weight="bold" />
                                    </>
                                )}
                                <Text style={[styles.streamDesktopBreadcrumb, { color: c.onSurfaceVariant }]}>
                                    {displayClassName.toUpperCase()}
                                </Text>
                                <CaretRight size={10} color={c.onSurfaceVariant} weight="bold" />
                                <Text style={[styles.streamDesktopBreadcrumb, { color: c.primary }]}>
                                    STREAM
                                </Text>
                            </View>

                            <View style={styles.streamDesktopTitleRow}>
                                <Text style={[styles.streamDesktopTitle, { color: c.onSurface }]}>Stream</Text>
                                <View
                                    style={[
                                        styles.streamDesktopMetaPill,
                                        {
                                            backgroundColor: isDark
                                                ? 'rgba(255,255,255,0.06)'
                                                : '#F0F9F8',
                                            borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(30,140,129,0.18)',
                                        },
                                    ]}
                                >
                                    <Text style={[styles.streamDesktopMetaText, { color: c.onSurfaceVariant }]}>
                                        {posts.length} Posts
                                    </Text>
                                    <View style={[styles.streamDesktopMetaDot, { backgroundColor: c.outlineVariant }]} />
                                    <Text style={[styles.streamDesktopMetaText, { color: c.onSurfaceVariant }]}>
                                        {desktopMaterials.length} Material{desktopMaterials.length === 1 ? '' : 's'}
                                    </Text>
                                </View>
                            </View>
                        </View>

                        <View style={styles.streamDesktopHeaderActions}>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => navigation.navigate('Notifications' as never)}
                                style={[
                                    styles.streamDesktopIconBtn,
                                    {
                                        backgroundColor: isDark
                                            ? 'rgba(255,255,255,0.06)'
                                            : '#F0F9F8',
                                        borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(30,140,129,0.18)',
                                    },
                                ]}
                            >
                                <Bell size={18} color={c.onSurface} weight="duotone" />
                                {unreadCount > 0 && (
                                    <View
                                        style={[
                                            styles.streamDesktopBellDot,
                                            { borderColor: isDark ? c.surface : '#FFFFFF' },
                                        ]}
                                    />
                                )}
                            </TouchableOpacity>

                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => navigation.navigate('Profile' as never)}
                                style={[
                                    styles.streamDesktopProfileChip,
                                    {
                                        backgroundColor: isDark
                                            ? 'rgba(255,255,255,0.06)'
                                            : '#F0F9F8',
                                        borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(30,140,129,0.18)',
                                    },
                                ]}
                            >
                                <SelauraAvatar index={user?.avatar ?? 4} size={32} />
                                <Text
                                    style={[styles.streamDesktopProfileName, { color: c.onSurface }]}
                                    numberOfLines={1}
                                >
                                    {user?.full_name || 'Teacher'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            )}

            {isDesktop ? (
                <ScrollView
                    ref={desktopScrollRef}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={[
                        styles.streamDesktopListContent,
                        (desktopFilter === 'drafts' ? drafts.length === 0 : desktopVisiblePosts.length === 0) && {
                            flexGrow: 1,
                        },
                    ]}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
                    onScroll={({ nativeEvent }) => {
                        const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
                        if (layoutMeasurement.height + contentOffset.y >= contentSize.height - 200) {
                            handleLoadMore();
                        }
                    }}
                    scrollEventThrottle={400}
                >
                    {desktopListHeader}

                    <AnimatedReanimated.View
                        key={desktopFilter}
                        entering={FadeIn.duration(180)}
                        style={styles.feedPage}
                    >
                        {renderFeedPage(desktopFilter)}
                    </AnimatedReanimated.View>

                    {loadingMore && (
                        <View style={{ paddingVertical: spacing.md, alignItems: 'center' }}>
                            <ActivityIndicator size="small" color={c.primary} />
                        </View>
                    )}
                    {loadMoreFailed && (
                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={handleLoadMore}
                            style={{
                                paddingVertical: spacing.md,
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: spacing.sm,
                            }}
                        >
                            <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: c.error }}>
                                Failed to load more
                            </Text>
                            <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: c.primary }}>
                                Tap to retry
                            </Text>
                        </TouchableOpacity>
                    )}
                </ScrollView>
            ) : (
                <FlatList
                    key="stream-mobile"
                    data={posts}
                    keyExtractor={item => item.id}
                    renderItem={renderPost}
                    extraData={listExtraData}
                    refreshing={refreshing}
                    onRefresh={handleRefresh}
                    onEndReached={handleLoadMore}
                    onEndReachedThreshold={0.5}
                    ListFooterComponent={
                        loadingMore
                            ? <View style={{ paddingVertical: spacing.md, alignItems: 'center' }}><ActivityIndicator size="small" color={c.primary} /></View>
                            : loadMoreFailed
                                ? <TouchableOpacity activeOpacity={0.8} onPress={handleLoadMore} style={{ paddingVertical: spacing.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm }}>
                                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: c.error }}>Failed to load more</Text>
                                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: c.primary }}>Tap to retry</Text>
                                </TouchableOpacity>
                                : null
                    }
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={[styles.listContent, { paddingBottom: listBottom + spacing.xl }]}
                    ListEmptyComponent={
                        <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.lg }}>
                            <EmptyView
                                title={isTeacher ? 'No notices yet' : 'No posts yet'}
                                message={isTeacher ? 'Be the first to share an update with your class.' : 'Check back later for updates and announcements'}
                            />
                        </View>
                    }
                />
            )}

            {isTeacher && !isDesktop && (
                <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        (navigation as any).navigate('CreateNotice', { classId, className: className || classMeta.name });
                    }}
                    style={[fabStyle, { backgroundColor: c.primary }, { bottom: fabBottom }]}
                >
                    <Plus size={24} color="#ffffff" weight="bold" />
                </TouchableOpacity>
            )}

            <Modal visible={!!deleteTarget} transparent animationType="fade">
                <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' }}>
                    <View style={{ backgroundColor: c.surface, borderRadius: 20, padding: spacing.xl, width: '85%', maxWidth: 400, alignItems: 'center' }}>
                        <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c.errorLight, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md }}>
                            <Trash size={24} color={c.error} weight="fill" />
                        </View>
                        <Text style={{ fontSize: 18, fontFamily: 'Outfit-ExtraBold', color: c.onSurface, marginBottom: spacing.sm, textAlign: 'center' }}>
                            Remove Notice?
                        </Text>
                        <Text style={{ fontSize: 14, fontFamily: 'Outfit-Regular', color: c.secondary, textAlign: 'center', marginBottom: spacing.xl, lineHeight: 20 }}>
                            Are you sure you want to remove this notice? It will disappear from student streams immediately.
                        </Text>
                        <View style={{ flexDirection: 'row', gap: spacing.md, width: '100%' }}>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => setDeleteTarget(null)}
                                style={{ flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)', alignItems: 'center' }}
                            >
                                <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: c.onSurface }}>Keep It</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={async () => {
                                    const id = deleteTarget; setDeleteTarget(null);
                                    try {
                                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                                        await postService.delete(id!);
                                        setPosts(prev => prev.filter(p => p.id !== id));
                                        showToast('Notice deleted');
                                    } catch { showAlert('Failed to delete post', 'error'); }
                                }}
                                style={{ flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: c.error, alignItems: 'center' }}
                            >
                                <Text style={{ fontSize: 14, fontFamily: 'Outfit-ExtraBold', color: '#fff' }}>Delete</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            <Modal visible={!!activeCommentsPostId} transparent animationType="slide" onRequestClose={() => setActiveCommentsPostId(null)}>
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    style={{ flex: 1 }}
                >
                    <View style={{ flex: 1, justifyContent: 'flex-end', position: 'relative' }}>
                        {/* Background Overlay Backdrop */}
                        <TouchableWithoutFeedback onPress={() => setActiveCommentsPostId(null)}>
                            <View style={[StyleSheet.absoluteFill, { backgroundColor: c.overlay }]} />
                        </TouchableWithoutFeedback>

                        {/* Bottom Sheet Card - grows down into the keyboard area like WhatsApp */}
                        <Animated.View
                            style={[
                                styles.commentSheet,
                                neuGlassmorphicContainer(isDark, 24),
                                {
                                    backgroundColor: c.surface,
                                    borderBottomLeftRadius: 0,
                                    borderBottomRightRadius: 0,
                                    paddingBottom: Platform.OS === 'ios'
                                        ? Math.max(insets.bottom, spacing.md)
                                        : Animated.add(Math.max(insets.bottom, spacing.md), kbPad),
                                },
                            ]}
                        >
                            <View style={styles.sheetHandle} />

                            <View style={{ paddingHorizontal: spacing.xl, paddingVertical: spacing.sm, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Text style={[styles.modalTitle, { color: c.onSurface, fontFamily: 'Outfit-ExtraBold', fontSize: 17, letterSpacing: -0.3 }]}>Comments</Text>
                                <TouchableOpacity accessibilityLabel="Close comments" onPress={() => setActiveCommentsPostId(null)} style={{ padding: 4, backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)', borderRadius: 12 }}>
                                    <X size={16} color={c.secondary} />
                                </TouchableOpacity>
                            </View>

                            {/* Anchor context preview */}
                            {posts.find(p => p.id === activeCommentsPostId) && (() => {
                                const activePost = posts.find(p => p.id === activeCommentsPostId)!;
                                return (
                                    <View style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: spacing.sm,
                                        backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.015)',
                                        padding: spacing.md,
                                        marginHorizontal: spacing.xl,
                                        marginVertical: spacing.xs,
                                        borderRadius: 14,
                                        borderWidth: 1,
                                        borderColor: c.outlineVariant,
                                    }}>
                                        <SelauraAvatar
                                            index={teacherAvatar ?? classTeacherAvatar}
                                            size={32}
                                            type="teacher"
                                        />
                                        <View style={{ flex: 1 }}>
                                            <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: c.onSurface }} numberOfLines={1}>
                                                {activePost.author?.full_name || 'Instructor'}
                                            </Text>
                                            <Text style={{ fontSize: 11, fontFamily: 'Outfit-Regular', color: c.secondary, marginTop: 1 }} numberOfLines={1}>
                                                {activePost.content}
                                            </Text>
                                        </View>
                                    </View>
                                );
                            })()}

                            <View style={{ flexShrink: 1, maxHeight: 350, paddingHorizontal: spacing.xl, marginTop: spacing.xs }}>
                                {loadingComments ? (
                                    <AnimatedCommentSkeleton c={c} isDark={isDark} />
                                ) : commentsError ? (
                                    <View style={{ alignItems: 'center', paddingVertical: spacing.lg, gap: spacing.xs, paddingHorizontal: spacing.xl }}>
                                        <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: c.error, textAlign: 'center', marginBottom: spacing.sm }}>{commentsError}</Text>
                                        <TouchableOpacity accessibilityLabel="Retry loading comments" activeOpacity={0.8} onPress={retryLoadComments} style={{ paddingVertical: 8, paddingHorizontal: 18, borderRadius: 999, backgroundColor: c.primary + '22' }}>
                                            <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: c.primary }}>Retry</Text>
                                        </TouchableOpacity>
                                    </View>
                                ) : (
                                    <FlatList
                                        ref={commentsListRef}
                                        data={[...(posts.find(p => p.id === activeCommentsPostId)?.comments || [])].reverse()}
                                        keyExtractor={(cItem: any) => cItem.id}
                                        showsVerticalScrollIndicator={false}
                                        keyboardShouldPersistTaps="handled"
                                        ListEmptyComponent={
                                            <View style={styles.commentEmptyBox}>
                                                <Text style={{ fontSize: 13, color: c.secondary, fontFamily: 'Outfit-Medium', marginVertical: spacing.lg }}>No comments yet posted.</Text>
                                            </View>
                                        }
                                        renderItem={({ item: cItem }: { item: any }) => {
                                            const isCommentTeacher = cItem.author?.role === 'teacher' || cItem.author?.role === 'admin' || cItem.author?.role === 'institution';
                                            return (
                                                <View style={[
                                                    styles.commentPill,
                                                    {
                                                        backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                                                        borderRadius: 16,
                                                        borderLeftWidth: isCommentTeacher ? 3 : 0,
                                                        borderLeftColor: isCommentTeacher ? c.primary : undefined,
                                                        padding: spacing.md,
                                                        marginBottom: spacing.xs
                                                    }
                                                ]}>
                                                    <SelauraAvatar
                                                        index={cItem.author?.avatar ?? (((cItem.author?.full_name || 'U').charCodeAt(0) || 0) % 15) + 1}
                                                        size={28}
                                                        type={isCommentTeacher ? "teacher" : "student"}
                                                    />
                                                    <View style={{ flex: 1 }}>
                                                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }}>
                                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                                                <Text style={{ fontSize: 12.5, fontFamily: 'Outfit-Bold', color: c.onSurface }}>{cItem.author?.full_name}</Text>
                                                                {isCommentTeacher && (
                                                                    <View style={{ paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4, backgroundColor: c.primary + '20' }}>
                                                                        <Text style={{ fontSize: 8, fontFamily: 'Outfit-ExtraBold', color: c.primary, textTransform: 'uppercase' }}>Teacher</Text>
                                                                    </View>
                                                                )}
                                                            </View>
                                                            <Text style={{ fontSize: 8, color: c.secondary, fontFamily: 'Outfit-Medium' }}>
                                                                {formatCommentDate(cItem.created_at)}
                                                            </Text>
                                                        </View>
                                                        <Text style={{ fontSize: 12.5, lineHeight: 17, color: c.secondary, fontFamily: 'Outfit-Regular' }}>{cItem.content}</Text>
                                                    </View>
                                                    {cItem.author_id === user?.id && (
                                                        <TouchableOpacity onPress={() => handleDeleteComment(activeCommentsPostId!, cItem.id)} style={{ padding: 4, justifyContent: 'center' }}>
                                                            <Trash size={14} color={c.error} />
                                                        </TouchableOpacity>
                                                    )}
                                                </View>
                                            );
                                        }}
                                    />
                                )}
                            </View>

                            <View style={styles.commentInputRow}>
                                <View style={[styles.commentFieldContainer, { backgroundColor: isDark ? 'rgba(0,0,0,0.2)' : '#fff', borderColor: c.outlineVariant, borderRadius: 14, height: 42 }]}>
                                    <TextInput
                                        keyboardAppearance={isDark ? "dark" : "light"}
                                        style={[
                                            { color: c.onSurface, fontSize: 13, fontFamily: 'Outfit-Medium', paddingVertical: 0, flex: 1 },
                                            Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
                                        ]}
                                        placeholder="Write class comment..."
                                        placeholderTextColor={c.secondary}
                                        value={activeCommentsPostId ? (commentTexts[activeCommentsPostId] || '') : ''}
                                        onChangeText={(v) => { if (activeCommentsPostId) setCommentTexts(prev => ({ ...prev, [activeCommentsPostId]: v })); }}
                                    />
                                </View>
                                <TouchableOpacity
                                    accessibilityLabel="Send comment"
                                    onPressIn={() => activeCommentsPostId && handleComment(activeCommentsPostId)}
                                    style={[styles.commentSendBtn, { backgroundColor: c.primary, borderRadius: 14, width: 42, height: 42 }]}
                                >
                                    <PaperPlaneRight size={15} color="#fff" weight="bold" />
                                </TouchableOpacity>
                            </View>
                        </Animated.View>
                        {/* OVERLAY FOR DELETING COMMENT */}
                        {deleteCommentTarget && (
                            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }]}>
                                <View style={{ backgroundColor: c.surface, borderRadius: 20, padding: spacing.xl, width: '85%', maxWidth: 400, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.3, shadowRadius: 20, elevation: 10 }}>
                                    <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c.errorLight, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md }}>
                                        <Trash size={24} color={c.error} weight="fill" />
                                    </View>
                                    <Text style={{ fontSize: 18, fontFamily: 'Outfit-ExtraBold', color: c.onSurface, marginBottom: spacing.sm, textAlign: 'center' }}>
                                        Delete Comment?
                                    </Text>
                                    <Text style={{ fontSize: 14, fontFamily: 'Outfit-Regular', color: c.secondary, textAlign: 'center', marginBottom: spacing.xl, lineHeight: 20 }}>
                                        Are you sure you want to remove this comment? This action cannot be undone.
                                    </Text>
                                    <View style={{ flexDirection: 'row', gap: spacing.md, width: '100%' }}>
                                        <TouchableOpacity
                                            activeOpacity={0.8}
                                            disabled={isDeletingComment}
                                            onPress={() => setDeleteCommentTarget(null)}
                                            style={{ flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)', alignItems: 'center', opacity: isDeletingComment ? 0.6 : 1 }}
                                        >
                                            <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: c.onSurface }}>Keep It</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            activeOpacity={0.8}
                                            disabled={isDeletingComment}
                                            onPress={async () => {
                                                const target = deleteCommentTarget; // don't set null here, wait for completion
                                                if (target) {
                                                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                                                    await handleDeleteCommentTarget(target.postId, target.commentId);
                                                }
                                            }}
                                            style={{ flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: c.error, alignItems: 'center', opacity: isDeletingComment ? 0.8 : 1 }}
                                        >
                                            {isDeletingComment ? <AnimatedDots /> : <Text style={{ fontSize: 14, fontFamily: 'Outfit-ExtraBold', color: '#fff' }}>Delete</Text>}
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            </View>
                        )}
                    </View>
                </KeyboardAvoidingView>
            </Modal>

            <Modal visible={!!actionSheetPost} transparent animationType="slide" onRequestClose={() => setActionSheetPost(null)}>
                <BlurView intensity={isDark ? 50 : 20} tint={isDark ? "dark" : "light"} style={StyleSheet.absoluteFill}>
                    <TouchableOpacity style={[StyleSheet.absoluteFill, { backgroundColor: isDark ? 'rgba(0,0,0,0.7)' : 'rgba(0,0,0,0.4)' }]} activeOpacity={1} onPress={() => setActionSheetPost(null)}>
                        <View style={[
                            styles.createSheet,
                            {
                                backgroundColor: c.surface,
                                borderTopLeftRadius: 32,
                                borderTopRightRadius: 32,
                                borderWidth: 1,
                                borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.06)',
                                position: 'absolute', bottom: 0, width: '100%', padding: spacing.xl, paddingBottom: Math.max(insets.bottom, spacing.xl),
                            },
                        ]}>
                            <View style={{ width: 44, height: 6, borderRadius: 3, backgroundColor: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.15)', alignSelf: 'center', marginBottom: spacing.xl }} />
                            <Text style={{ fontSize: 20, fontFamily: 'Outfit-ExtraBold', color: c.onSurface, marginBottom: spacing.xl, paddingLeft: 4, letterSpacing: 0.5 }}>Manage Notice</Text>

                            {actionSheetPost && (
                                <View style={{ flexDirection: 'row', gap: spacing.md, justifyContent: 'space-between', marginBottom: spacing.lg }}>
                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        accessibilityLabel={actionSheetPost?.is_pinned ? 'Unpin post' : 'Pin post'}
                                        style={[neuSilkyRaised(isDark, 20), { flex: 1, aspectRatio: 1, backgroundColor: c.surface, justifyContent: 'center', alignItems: 'center', padding: spacing.md }]}
                                        onPress={() => { const p = actionSheetPost; setActionSheetPost(null); handleTogglePin(p.id, !!p.is_pinned); }}
                                    >
                                        <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)', justifyContent: 'center', alignItems: 'center', marginBottom: spacing.sm }}>
                                            <PushPinSimple size={24} color={c.primary} weight={actionSheetPost.is_pinned ? "fill" : "bold"} />
                                        </View>
                                        <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: c.onSurface, textAlign: 'center' }}>{actionSheetPost.is_pinned ? 'Unpin' : 'Pin'}</Text>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        accessibilityLabel="Edit post"
                                        style={[neuSilkyRaised(isDark, 20), { flex: 1, aspectRatio: 1, backgroundColor: c.surface, justifyContent: 'center', alignItems: 'center', padding: spacing.md }]}
                                        onPress={() => { const p = actionSheetPost; setActionSheetPost(null); setEditPostId(p.id); setEditContent(p.content); setEditToRemove(new Set()); setEditNewFiles([]); }}
                                    >
                                        <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)', justifyContent: 'center', alignItems: 'center', marginBottom: spacing.sm }}>
                                            <NotePencil size={24} color={c.primary} weight="bold" />
                                        </View>
                                        <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: c.onSurface, textAlign: 'center' }}>Edit</Text>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        accessibilityLabel="Delete post"
                                        style={[neuSilkyRaised(isDark, 20), { flex: 1, aspectRatio: 1, backgroundColor: c.surface, justifyContent: 'center', alignItems: 'center', padding: spacing.md }]}
                                        onPress={() => { const p = actionSheetPost; setActionSheetPost(null); handleDelete(p.id); }}
                                    >
                                        <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c.errorLight, justifyContent: 'center', alignItems: 'center', marginBottom: spacing.sm }}>
                                            <Trash size={24} color={c.error} weight="fill" />
                                        </View>
                                        <Text style={{ fontSize: 12, fontFamily: 'Outfit-ExtraBold', color: c.error, textAlign: 'center' }}>Trash</Text>
                                    </TouchableOpacity>
                                </View>
                            )}

                            <TouchableOpacity activeOpacity={0.8} onPress={() => setActionSheetPost(null)} style={{ paddingVertical: 16, backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)', borderRadius: 16, alignItems: 'center' }}>
                                <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: c.onSurfaceVariant }}>Close</Text>
                            </TouchableOpacity>
                        </View>
                    </TouchableOpacity>
                </BlurView>
            </Modal>

<Modal visible={!!editPostId} transparent animationType="slide" onRequestClose={() => { setEditPostId(null); setEditContent(''); setEditToRemove(new Set()); setEditNewFiles([]); }}>
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }} keyboardVerticalOffset={0}>
                    <View style={{ flex: 1 }}>
                        <TouchableWithoutFeedback onPress={() => { Keyboard.dismiss(); setEditPostId(null); setEditContent(''); setEditToRemove(new Set()); setEditNewFiles([]); }}>
                            <View style={{ flex: 1, backgroundColor: c.overlay }} />
                        </TouchableWithoutFeedback>
                        <Animated.View style={[styles.createSheet, {
                            backgroundColor: c.surface,
                            borderTopLeftRadius: 28,
                            borderTopRightRadius: 28,
                            borderWidth: 1,
                            borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.06)',
                            padding: spacing.xl,
                            paddingBottom: Platform.OS === 'ios'
                                ? Math.max(insets.bottom, spacing.xl)
                                : Animated.add(Math.max(insets.bottom, spacing.xl), kbPad),
                        }]}>
                        <View style={{ width: 44, height: 6, borderRadius: 3, backgroundColor: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.15)', alignSelf: 'center', marginBottom: spacing.lg }} />

                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.lg }}>
                            <View>
                                <Text style={{ fontSize: 18, fontFamily: 'Outfit-ExtraBold', color: c.onSurface, letterSpacing: -0.3 }}>Modify Announcement</Text>
                                <Text style={{ fontSize: 12, fontFamily: 'Outfit-Regular', color: c.secondary, marginTop: 3 }}>Edit the notice content below</Text>
                            </View>
                            <TouchableOpacity accessibilityLabel="Close" hitSlop={8} onPress={() => { setEditPostId(null); setEditContent(''); setEditToRemove(new Set()); setEditNewFiles([]); }} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)', alignItems: 'center', justifyContent: 'center' }}>
                                <X size={16} color={c.secondary} weight="bold" />
                            </TouchableOpacity>
                        </View>

                        <View style={[{ borderWidth: 1, borderColor: c.outlineVariant, borderRadius: 16, backgroundColor: isDark ? 'rgba(0,0,0,0.25)' : '#F7FBFB', overflow: 'hidden' }]}>
                            <TextInput
                                keyboardAppearance={isDark ? "dark" : "light"}
                                style={[
                                    { color: c.onSurface, padding: spacing.md, fontSize: 14, lineHeight: 20, textAlignVertical: 'top', minHeight: 110, fontFamily: 'Outfit-Regular' },
                                    Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
                                ]}
                                value={editContent}
                                onChangeText={setEditContent}
                                multiline
                                numberOfLines={5}
                                placeholder="Write your announcement..."
                                placeholderTextColor={c.secondary}
                            />
                        </View>

                        {(() => {
                            const currentPost = editPostId ? posts.find(p => p.id === editPostId) : null;
                            const existing = (currentPost?.post_attachments || []).filter(a => !editToRemove.has(a.id));
                            const hasFiles = existing.length > 0 || editNewFiles.length > 0;
                            return (
                                <View style={{ marginTop: spacing.lg }}>
                                    <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: c.secondary, marginBottom: spacing.sm, textTransform: 'uppercase', letterSpacing: 0.6 }}>Attachments {hasFiles ? `(${existing.length + editNewFiles.length})` : ''}</Text>

                                    <View style={{ gap: spacing.xs }}>
                                        {existing.map(att => (
                                            <View key={att.id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderRadius: 12, borderWidth: 1, borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)', backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)' }}>
                                                <FileText size={16} color={c.primary} weight="fill" />
                                                <Text style={{ flex: 1, fontSize: 12.5, fontFamily: 'Outfit-Medium', color: c.onSurface }} numberOfLines={1}>{att.file_name}</Text>
                                                <TouchableOpacity hitSlop={8} accessibilityLabel={`Remove ${att.file_name}`} onPress={() => setEditToRemove(prev => { const n = new Set(prev); n.add(att.id); return n; })} style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: c.errorLight, alignItems: 'center', justifyContent: 'center' }}>
                                                    <Trash size={13} color={c.error} weight="bold" />
                                                </TouchableOpacity>
                                            </View>
                                        ))}

                                        {editNewFiles.map((f, i) => (
                                            <View key={`new-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderRadius: 12, borderWidth: 1, borderColor: c.primary + '55', borderStyle: 'dashed', backgroundColor: isDark ? 'rgba(30,140,129,0.08)' : 'rgba(30,140,129,0.05)' }}>
                                                <FileText size={16} color={c.primary} weight="fill" />
                                                <Text style={{ flex: 1, fontSize: 12.5, fontFamily: 'Outfit-Medium', color: c.onSurface }} numberOfLines={1}>{f.name}</Text>
                                                <TouchableOpacity hitSlop={8} accessibilityLabel={`Remove ${f.name}`} onPress={() => setEditNewFiles(prev => prev.filter((_, idx) => idx !== i))} style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: c.errorLight, alignItems: 'center', justifyContent: 'center' }}>
                                                    <X size={13} color={c.error} weight="bold" />
                                                </TouchableOpacity>
                                            </View>
                                        ))}
                                    </View>

                                    <TouchableOpacity
                                        activeOpacity={0.85}
                                        onPress={pickEditFiles}
                                        style={{ marginTop: spacing.sm, paddingVertical: 12, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.primary + '66' }}
                                    >
                                        <Paperclip size={16} color={c.primary} weight="bold" />
                                        <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: c.primary }}>Add files</Text>
                                    </TouchableOpacity>
                                </View>
                            );
                        })()}

                        <View style={{ flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg }}>
                            <TouchableOpacity
                                accessibilityLabel="Cancel"
                                activeOpacity={0.8}
                                onPress={() => { setEditPostId(null); setEditContent(''); setEditToRemove(new Set()); setEditNewFiles([]); }}
                                style={{ flex: 1, paddingVertical: 14, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.04)', borderWidth: 1, borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.06)' }}
                            >
                                <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: c.onSurface }}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                accessibilityLabel="Save changes"
                                activeOpacity={0.85}
                                disabled={!editContent.trim()}
                                onPress={handleEditSubmit}
                                style={{ flex: 1, paddingVertical: 14, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: c.primary, opacity: !editContent.trim() ? 0.5 : 1 }}
                            >
                                {submittingEdit ? <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: '#fff' }}>Saving...</Text> : <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: '#fff' }}>Save Changes</Text>}
                            </TouchableOpacity>
                        </View>
                    </Animated.View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>

            <Modal visible={!!previewFile} transparent animationType="fade" onRequestClose={() => setPreviewFile(null)}>
                <TouchableOpacity
                    activeOpacity={1}
                    onPress={() => setPreviewFile(null)}
                    style={styles.imageOverlayContainer}
                >
                    {previewFile && (
                        <View style={{ width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center', position: 'relative' }}>
                            <Image
                                source={{ uri: previewFile.url }}
                                style={{ width: '90%', height: '80%' }}
                                resizeMode="contain"
                            />

                            {/* Download button overlay */}
                            <TouchableOpacity
                                accessibilityLabel="Download file"
                                onPress={() => handleDownloadFile(previewFile.url, previewFile.name)}
                                style={{
                                    position: 'absolute',
                                    top: Math.max(insets.top, 24),
                                    right: 76,
                                    width: 38,
                                    height: 38,
                                    borderRadius: 19,
                                    backgroundColor: 'rgba(0,0,0,0.5)',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    zIndex: 10,
                                }}
                            >
                                <Download size={20} color="#fff" />
                            </TouchableOpacity>
                            {/* Close button overlay */}
                            <TouchableOpacity
                                accessibilityLabel="Close preview"
                                onPress={() => setPreviewFile(null)}
                                style={{
                                    position: 'absolute',
                                    top: Math.max(insets.top, 24),
                                    right: 24,
                                    width: 38,
                                    height: 38,
                                    borderRadius: 19,
                                    backgroundColor: 'rgba(0,0,0,0.5)',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    zIndex: 10,
                                }}
                            >
                                <X size={20} color="#fff" weight="bold" />
                            </TouchableOpacity>
                        </View>
                    )}
                </TouchableOpacity>
            </Modal>

            <Modal visible={!!docPreview} transparent={false} animationType="fade" onRequestClose={() => setDocPreview(null)}>
                <View style={{ flex: 1, backgroundColor: '#000000' }}>
                    <View style={{ paddingTop: insets.top + 8, paddingBottom: 10, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                        <TouchableOpacity accessibilityLabel="Close document" onPress={() => setDocPreview(null)} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}>
                            <X size={20} color="#ffffff" weight="bold" />
                        </TouchableOpacity>
                        <Text style={{ flex: 1, fontSize: 14, fontFamily: 'Outfit-Bold', color: '#ffffff' }} numberOfLines={1}>
                            {docPreview?.name}
                        </Text>
                        <TouchableOpacity accessibilityLabel="Download document" onPress={() => docPreview && handleDownloadFile(docPreview.url, docPreview.name)} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(13,148,136,0.35)', alignItems: 'center', justifyContent: 'center' }}>
                            <Download size={19} color="#00F0D1" weight="bold" />
                        </TouchableOpacity>
                    </View>
                    {docPreview && (
                        <WebView
                            source={{ uri: `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(docPreview.url)}` }}
                            style={{ flex: 1, backgroundColor: '#ffffff' }}
                            startInLoadingState
                            renderLoading={() => (
                                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#000000' }}>
                                    <ActivityIndicator size="large" color="#00F0D1" />
                                </View>
                            )}
                            originWhitelist={['http://*', 'https://*']}
                            javaScriptEnabled
                            domStorageEnabled
                            setSupportMultipleWindows={false}
                        />
                    )}
                </View>
            </Modal>
        </View>
    );
});

export const StreamTab = React.memo(React.forwardRef<StreamTabRef, StreamTabProps>((props, ref) => (
    <ErrorBoundary>
        <StreamTabInner {...props} ref={ref} />
    </ErrorBoundary>
)));

const styles = StyleSheet.create({
    listContent: { paddingTop: 0, paddingBottom: 110, width: '100%', maxWidth: 1120, alignSelf: 'center' },

    postCard: {
        paddingVertical: spacing.lg,
        paddingHorizontal: spacing.lg,
        borderBottomWidth: 1,
    },
    pinnedBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        alignSelf: 'flex-start',
        marginLeft: 48,
        marginBottom: 8,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 999,
        borderWidth: 1,
    },
    pinnedText: {
        fontSize: 12.5,
        fontFamily: 'Outfit-ExtraBold',
    },
    tweetRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
    },
    avatarWrap: {
        width: 40,
    },
    avatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
    },
    avatarInitial: {
        fontSize: 15,
        fontFamily: 'Outfit-ExtraBold',
        color: '#fff',
    },
    tweetMain: {
        flex: 1,
        minWidth: 0,
    },
    tweetHeader: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    tweetHeaderMain: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        minWidth: 0,
        marginRight: spacing.xs,
    },
    displayName: {
        fontSize: 15,
        fontFamily: 'Outfit-ExtraBold',
        flexShrink: 1,
    },
    tweetHandle: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
        marginLeft: 4,
        flexShrink: 1,
    },
    tweetDot: {
        fontSize: 13,
        fontFamily: 'Outfit-Regular',
        marginLeft: 4,
    },
    tweetTime: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
        marginLeft: 4,
    },
    typeBadge: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
    },
    typeBadgeText: {
        fontSize: 9,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.2,
        textTransform: 'uppercase',
    },
    authorName: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
    },
    postTimeString: {
        fontSize: 11,
        marginTop: 1,
        fontFamily: 'Outfit-Medium',
    },
    optionsDot: {
        height: 28,
        width: 28,
        alignItems: 'flex-end',
        justifyContent: 'center',
        flexShrink: 0,
        marginLeft: spacing.xs,
    },
    postBodyText: {
        fontSize: 15,
        lineHeight: 22,
        fontFamily: 'Outfit-Regular',
        marginTop: spacing.xs,
    },
    showMoreBtn: {
        alignSelf: 'flex-start',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
        marginTop: spacing.xs,
    },
    mediaGrid: {
        marginTop: spacing.sm,
        gap: spacing.sm,
    },
    mediaItem: {
        position: 'relative',
        borderWidth: 1,
        borderRadius: 16,
        overflow: 'hidden',
    },
    mediaTouch: {
        width: '100%',
    },
    mediaImage: {
        width: '100%',
        height: 180,
        resizeMode: 'cover',
    },
    mediaDoc: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 14,
        paddingHorizontal: 14,
        backgroundColor: 'transparent',
    },
    mediaDocName: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
        flexShrink: 1,
    },
    mediaDownload: {
        position: 'absolute',
        top: 8,
        right: 8,
        width: 34,
        height: 34,
        borderRadius: 17,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.25,
        shadowRadius: 3,
        elevation: 3,
    },
    actionBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-start',
        gap: spacing.lg,
        marginTop: spacing.md,
        paddingLeft: 4,
    },
    tweetAction: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    tweetActionIcon: {
        width: 34,
        height: 34,
        borderRadius: 17,
        alignItems: 'center',
        justifyContent: 'center',
    },
    tweetActionCount: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Bold',
    },
    sheetOverlay: {
        flex: 1,
        justifyContent: 'flex-end',
    },
    createSheet: {
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: spacing.xl,
        paddingBottom: Platform.OS === 'ios' ? 36 : spacing.xl,
    },
    sheetHandle: {
        width: 32,
        height: 4,
        borderRadius: 2,
        backgroundColor: 'rgba(255,255,255,0.15)',
        alignSelf: 'center',
        marginBottom: spacing.md,
    },
    modalTitle: {
        fontSize: 16,
        fontWeight: '800',
    },
    commentSheet: {
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        paddingBottom: Platform.OS === 'ios' ? 36 : spacing.xl,
        maxHeight: '75%',
    },
    commentEmptyBox: {
        paddingVertical: 32,
        alignItems: 'center',
    },
    commentPill: {
        flexDirection: 'row',
        gap: spacing.sm,
        padding: spacing.sm,
        borderRadius: 12,
        marginBottom: spacing.sm,
    },
    commentInputRow: {
        flexDirection: 'row',
        gap: spacing.sm,
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.md,
    },
    commentFieldContainer: {
        flex: 1,
        borderWidth: 1,
        borderRadius: 12,
        height: 38,
        paddingHorizontal: spacing.md,
        justifyContent: 'center',
    },
    commentSendBtn: {
        width: 38,
        height: 38,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    imageOverlayContainer: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.92)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    previewModalContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    previewModalContent: {
        width: '94%',
        height: '86%',
        borderRadius: 24,
        overflow: 'hidden',
        padding: spacing.md,
    },
    previewHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingBottom: spacing.md,
        borderBottomWidth: 1,
        marginBottom: spacing.sm,
    },
    previewTitleText: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
    },
    closeIconBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },

    streamDesktopHeader: {
        borderBottomWidth: 1,
    },
    streamDesktopHeaderInner: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: spacing.lg,
        paddingHorizontal: spacing['2xl'],
        paddingTop: spacing['2xl'],
        paddingBottom: spacing.xl,
    },
    streamDesktopBreadcrumbRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 6,
        marginBottom: spacing.sm,
    },
    streamDesktopBreadcrumb: {
        fontSize: 11,
        fontFamily: 'Outfit-Medium',
        letterSpacing: 0.4,
    },
    streamDesktopTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: spacing.md,
    },
    streamDesktopTitle: {
        fontSize: 34,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.8,
        lineHeight: 40,
    },
    streamDesktopMetaPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingHorizontal: spacing.md,
        paddingVertical: 6,
        borderRadius: 999,
        borderWidth: 1,
    },
    streamDesktopMetaText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
    },
    streamDesktopMetaDot: {
        width: 4,
        height: 4,
        borderRadius: 2,
    },
    streamDesktopHeaderActions: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: spacing.sm,
    },
    streamDesktopIconBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },
    streamDesktopBellDot: {
        position: 'absolute',
        top: 9,
        right: 10,
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: '#EF4444',
        borderWidth: 1.5,
    },
    streamDesktopProfileChip: {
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
    streamDesktopProfileName: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    streamDesktopListContent: {
        width: '100%',
        paddingHorizontal: spacing['2xl'],
        paddingTop: spacing.xl,
        paddingBottom: 140,
    },
    // Reshaped Announcement Composer Card
    streamComposer: {
        borderWidth: 1,
        borderRadius: 18,
        overflow: 'hidden',
        paddingLeft: spacing.lg,
        paddingTop: spacing.md,
        paddingBottom: spacing.md,
        paddingRight: spacing.xs,
        marginBottom: spacing.xl,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowRadius: 12,
        shadowOpacity: 0.06,
        elevation: 2,
    },
    streamComposerInner: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.sm,
    },
    streamComposerForm: {
        flex: 1,
        minWidth: 0,
    },
    streamComposerIllustrationFree: {
        width: 205,
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
        marginRight: -2,
        ...(Platform.OS === 'web' ? { userSelect: 'none' } : {}),
    },
    streamComposerTop: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        marginBottom: spacing.xs,
    },
    streamComposerAuthorName: {
        fontSize: 14.5,
        fontFamily: 'Outfit-Bold',
    },
    streamComposerSub: {
        fontSize: 13.5,
        fontFamily: 'Outfit-Medium',
    },
    streamComposerBody: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        position: 'relative',
        minHeight: 22,
        marginTop: 22,
    },
    streamComposerInput: {
        flex: 1,
        minHeight: 22,
        maxHeight: 180,
        fontSize: 14.5,
        lineHeight: 21,
        fontFamily: 'Outfit-Regular',
        paddingTop: 0,
        paddingBottom: 0,
        textAlignVertical: 'top',
        borderWidth: 0,
        ...(Platform.OS === 'web' ? { outlineStyle: 'none', outlineWidth: 0 } : {}),
    },
    streamComposerFiles: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.xs,
        paddingHorizontal: spacing.sm,
        paddingTop: spacing.xs,
        paddingBottom: spacing.xs,
    },
    streamComposerFileChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingVertical: 4,
        paddingHorizontal: 8,
        borderRadius: 8,
        borderWidth: 1,
        maxWidth: 220,
    },
    streamComposerFileName: {
        fontSize: 11.5,
        fontFamily: 'Outfit-Medium',
        maxWidth: 160,
    },
    streamLinkBar: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        marginHorizontal: spacing.sm,
        marginTop: spacing.xs,
        paddingHorizontal: spacing.sm,
        paddingVertical: 3,
        borderRadius: 8,
        borderWidth: 1,
    },
    streamLinkInput: {
        flex: 1,
        fontSize: 12,
        fontFamily: 'Outfit-Regular',
        paddingVertical: 3,
        borderWidth: 0,
        ...(Platform.OS === 'web' ? { outlineStyle: 'none', outlineWidth: 0 } : {}),
    },
    streamLinkAddBtn: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 6,
    },
    streamComposerDivider: {
        height: StyleSheet.hairlineWidth,
        marginTop: 3,
        marginBottom: spacing.md,
    },
    streamComposerBottom: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: spacing.sm,
    },
    streamComposerTools: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
    },
    streamComposerTool: {
        width: 30,
        height: 30,
        borderRadius: 9,
        alignItems: 'center',
        justifyContent: 'center',
    },
    streamComposerToolBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 10,
    },
    streamComposerToolBtnText: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
    },
    streamComposerActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        flexWrap: 'wrap',
    },
    streamCancelBtn: {
        paddingHorizontal: spacing.md,
        paddingVertical: 9,
    },
    streamCancelText: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
    },
    streamDraftBtn: {
        paddingHorizontal: spacing.md,
        paddingVertical: 9,
    },
    streamDraftText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    streamPostBtn: {
        paddingHorizontal: spacing.xl,
        paddingVertical: 10,
        borderRadius: 10,
        minWidth: 70,
        alignItems: 'center',
    },
    streamPostText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    streamDesktopToolbar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: spacing.md,
        marginBottom: spacing.lg,
    },
    streamDesktopFilterPills: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 2,
        padding: 3,
        borderRadius: 999,
        borderWidth: 1,
        position: 'relative',
        flexShrink: 0,
    },
    streamDesktopFilterBubble: {
        position: 'absolute',
        left: 0,
        top: 3,
        bottom: 3,
        borderRadius: 999,
        zIndex: 1,
    },
    streamDesktopFilterPill: {
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: 999,
        zIndex: 2,
    },
    streamDesktopFilterText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    feedPagerViewport: {
        width: '100%',
        overflow: 'hidden',
    },
    feedPagerTrack: {
        flexDirection: 'row',
        alignItems: 'flex-start',
    },
    feedPage: {
        width: '100%',
        flexGrow: 1,
    },
    streamDesktopToolbarRight: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: spacing.sm,
        flexGrow: 1,
        justifyContent: 'flex-end',
    },
    streamDesktopSearch: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        height: 40,
        paddingHorizontal: spacing.md,
        borderRadius: 12,
        borderWidth: 1,
        minWidth: 240,
        flexGrow: 1,
        maxWidth: 320,
    },
    streamDesktopSearchInput: {
        flex: 1,
        fontSize: 13,
        fontFamily: 'Outfit-Regular',
        paddingVertical: 0,
        borderWidth: 0,
        ...(Platform.OS === 'web' ? { outlineStyle: 'none', outlineWidth: 0 } : {}),
    },
    streamDesktopSort: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        height: 40,
        paddingHorizontal: spacing.md,
        borderRadius: 12,
        borderWidth: 1,
    },
    streamDesktopSortText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    // Platform "X" (Twitter) style Feed
    streamXFeedContainer: {
        width: '100%',
        borderRadius: 18,
        borderWidth: 1,
        overflow: 'hidden',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowRadius: 10,
        shadowOpacity: 0.04,
        elevation: 1,
    },
    streamXPost: {
        paddingHorizontal: spacing.xl,
        paddingVertical: spacing.lg,
        ...(Platform.OS === 'web' ? {
            transition: 'background-color 0.15s ease',
        } as any : {}),
    },
    streamXPinnedHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 8,
        paddingLeft: 54,
    },
    streamXPinnedText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
    },
    streamXPostRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing.md,
    },
    streamXPostHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.sm,
    },
    streamXPostMeta: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        flexWrap: 'wrap',
        flex: 1,
        minWidth: 0,
    },
    streamXAuthor: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
    },
    streamXRole: {
        fontSize: 13,
        fontFamily: 'Outfit-Regular',
    },
    streamXDot: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    streamXDate: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
    },
    streamXTypePill: {
        paddingHorizontal: 9,
        paddingVertical: 3,
        borderRadius: 7,
        borderWidth: 1,
    },
    streamXTypeText: {
        fontSize: 9,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: 0.6,
    },
    streamXOptions: {
        padding: 3,
    },
    streamXBody: {
        fontSize: 14.5,
        lineHeight: 22,
        fontFamily: 'Outfit-Regular',
        marginTop: 6,
    },
    streamXShowMore: {
        marginTop: 6,
        alignSelf: 'flex-start',
    },
    streamXResourcesList: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginTop: spacing.md,
    },
    streamXResourcePill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingVertical: 6,
        paddingHorizontal: 12,
        borderRadius: 8,
        maxWidth: 260,
        ...(Platform.OS === 'web' ? {
            cursor: 'pointer',
            transition: 'opacity 0.15s ease',
        } as any : {}),
    },
    streamXResourceName: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Medium',
        flexShrink: 1,
    },
    streamXFooter: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        maxWidth: 340,
        marginTop: spacing.md,
    },
    streamXFooterAction: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingVertical: 4,
        paddingHorizontal: 6,
        borderRadius: 8,
    },
    streamXFooterText: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
    },
    streamDesktopEmpty: {
        borderWidth: 1,
        borderRadius: 24,
        padding: spacing['3xl'],
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        maxWidth: 720,
        alignSelf: 'center',
        marginVertical: 'auto',
        minHeight: 440,
    },
    streamDesktopEmptyTitle: {
        fontSize: 16,
        fontFamily: 'Outfit-Bold',
        marginBottom: 4,
    },
    streamDesktopEmptyText: {
        fontSize: 13,
        fontFamily: 'Outfit-Regular',
        textAlign: 'center',
    },
    draftActionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 8,
    },
    draftActionText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
});
