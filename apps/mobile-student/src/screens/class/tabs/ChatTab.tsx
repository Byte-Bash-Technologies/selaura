import React, { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import {
    View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity,
    KeyboardAvoidingView, Platform, Image, Modal, InteractionManager,
    Keyboard, Animated, Pressable, ActivityIndicator, ImageBackground, ScrollView,
    Linking, Dimensions, LayoutAnimation, UIManager, PanResponder, StyleProp, TextStyle
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { WebView } from '../../../components/ui/WebView';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsiveLayout } from '../../../hooks/useResponsiveLayout';
import { useTheme } from '../../../theme/ThemeContext';
import { useNeuColors } from '../../../theme/neuTheme';
import { useAuthStore } from '../../../stores/authStore';
import { useUIStore } from '../../../stores/uiStore';
import { chatService, classService } from '../../../services/dataService';
import { downloadInApp } from '../../../services/fileDownloadService';
import { spacing } from '../../../theme/tokens';
import { ChatMessage, ExtendedChatMessage } from '../../../types';
import { PaperPlaneRight, Paperclip, X, Camera, MagnifyingGlass, Star, ArrowBendUpLeft, PencilSimple, Prohibit, PushPin, DownloadSimple, FilePdf, FileText, CaretDoubleDown, ClockClockwise, Check } from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';
import * as MediaLibrary from 'expo-media-library';
import { useChatMessages, useChatTyping, useChatReactions, useChatSearch, useChatPermissions } from '../../../hooks/chat';
import { useChatStore } from '../../../stores/chatStore';
import { MessageContextMenu, TypingIndicator, MessageReactions } from '../../../components/chat';
import { SelauraAvatar } from '../../../components/ui/SelauraAvatar';
import { FilePreviewModal, PickedFile } from '../../../components/chat/FilePreviewModal';
import { uploadService } from '../../../services/uploadService';
import * as Clipboard from 'expo-clipboard';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import { acquirePageSwipeLock } from '../../../hooks/pageSwipeLock';
import { setChatConversationOpen } from '../../../hooks/chatLock';

// ─── Preload the chat doodle textures once at module load, so entering a chat
// shows the background instantly instead of waiting for the image to decode ─────
let chatTexturesPreloaded = false;
function preloadChatTextures() {
    if (chatTexturesPreloaded) return;
    chatTexturesPreloaded = true;
    try {
        [
            require('../../../../assets/whatsapp-bg.png'),
            require('../../../../assets/whatsapp-bg-dark.png'),
            require('../../../../assets/header-bg.png'),
        ].map(Image.resolveAssetSource).forEach((src) => {
            if (src?.uri) Image.prefetch(src.uri).catch(() => { });
        });
    } catch { /* never crash on preload */ }
}
preloadChatTextures();

interface ChatTabProps {
    classId: string;
    className?: string;
    showSearch?: boolean;
    setShowSearch?: (val: boolean | ((prev: boolean) => boolean)) => void;
    showStarred?: boolean;
    setShowStarred?: (val: boolean | ((prev: boolean) => boolean)) => void;
    disableBackground?: boolean;
    autoScrollTrigger?: { id: string, t: number } | null;
    autoScrollToMessageId?: string;
}

// ─── Avatar initials helper ───────────────────────────────────────────────────
const AVATAR_PALETTE: [string, string][] = [
    ['#4DB6AC', '#1E8C81'],
    ['#7C3AED', '#5B21B6'],
    ['#EA580C', '#C2410C'],
    ['#0284C7', '#075985'],
    ['#DB2777', '#9D174D'],
    ['#16A34A', '#15803D'],
];

function avatarColors(name: string): [string, string] {
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
    return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

function getInitials(name: string) {
    const parts = (name || '?').split(' ').filter(Boolean);
    return parts.length >= 2
        ? (parts[0][0] + parts[1][0]).toUpperCase()
        : (parts[0]?.[0] || '?').toUpperCase();
}

// ─── Attachment helpers ───────────────────────────────────────────────────────
interface FileMsgShape { file_name?: string; file_type?: string; file_url?: string; }

function getFileExt(msg: FileMsgShape): string {
    const fromName = (msg.file_name || '').split('.').pop() || '';
    const fromType = (msg.file_type || msg.file_url || '').split('/').pop() || '';
    const ext = (fromName || fromType || 'FILE').toUpperCase();
    return ext.length > 5 ? ext.slice(0, 5) : ext;
}

function isPdfFile(msg: FileMsgShape): boolean {
    return msg.file_type === 'application/pdf' || /\.pdf$/i.test(msg.file_name || '');
}

// ── Class resolution (matches Teacher/Student navigators' Chat screen) ────────
function resolveChatClassId(cls: any): string {
    return cls.subject_id || cls.id;
}

function resolveChatClassName(cls: any): string {
    return cls.subjects?.class_name || cls.subjects?.name || cls.name || cls.subject?.name || 'Class';
}

// ─── Avatar Component ─────────────────────────────────────────────────────────
const Avatar: React.FC<{ name: string; size?: number }> = ({ name, size = 36 }) => {
    const [from, to] = avatarColors(name);
    return (
        <LinearGradient colors={[from, to]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: size * 0.38, fontWeight: '700', color: '#fff', letterSpacing: 0.5 }}>
                {getInitials(name)}
            </Text>
        </LinearGradient>
    );
};

// WhatsApp-style avatar: show the user's chosen profile picture (sprite avatar)
// from their profile; fall back to initials when none is set.
const ChatAvatar: React.FC<{ name: string; avatarNo?: number | null; role?: string; size?: number }> = ({
    name, avatarNo, role, size = 34,
}) => {
    if (avatarNo) {
        return <SelauraAvatar type={role === 'student' ? 'student' : 'teacher'} index={avatarNo} size={size} />;
    }
    return <Avatar name={name} size={size} />;
};

// ─── Date separator ───────────────────────────────────────────────────────────
function formatDateSeparator(date: Date) {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    if (date.toDateString() === today.toDateString()) return 'Today';
    if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return date.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
}

function formatFullDate(iso: string) {
    const date = new Date(iso);
    if (isNaN(date.getTime())) return iso;
    const dateStr = date.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' });
    const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return `${dateStr} · ${timeStr}`;
}

function pinnedPreview(msg: ChatMessage): string {
    if (msg.message_type === 'TEXT') return msg.content || 'Message';
    if (msg.message_type === 'IMAGE') return '📷 Photo';
    if (msg.message_type === 'POLL') return '📊 Poll';
    return isPdfFile(msg) ? '📄 Document' : '📎 Attachment';
}

const PIN_DURATIONS = [
    { label: '24 hours', hours: 24 },
    { label: '7 days', hours: 7 * 24 },
    { label: '30 days', hours: 30 * 24 },
    { label: 'Always', hours: null },
];

function pinDurationLabel(msg: ChatMessage): string {
    if (!msg.pinned_until) return 'Pinned message';
    const remaining = new Date(msg.pinned_until).getTime() - Date.now();
    if (remaining <= 0) return 'Pinned message';
    const mins = Math.round(remaining / 60000);
    if (mins < 60) return `Pinned for ${mins} min`;
    const hours = Math.round(mins / 60);
    if (hours < 24) return `Pinned for ${hours} hr`;
    const days = Math.round(hours / 24);
    return `Pinned for ${days} day${days > 1 ? 's' : ''}`;
}

function isActivePin(msg: ChatMessage): boolean {
    return !!msg.is_pinned && !msg.is_deleted && (!msg.pinned_until || new Date(msg.pinned_until).getTime() > Date.now());
}

// ─── Animated Bubble ─────────────────────────────────────────────────────────
const AnimatedBubble: React.FC<{ children: React.ReactNode; isMine: boolean; isHighlighted?: boolean }> = ({ children, isHighlighted }) => {
    const highlightAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (isHighlighted) {
            // WhatsApp-style single brief blink
            Animated.sequence([
                Animated.timing(highlightAnim, { toValue: 1, duration: 150, useNativeDriver: false }),
                Animated.timing(highlightAnim, { toValue: 0, duration: 1500, useNativeDriver: false }),
            ]).start();
        } else {
            highlightAnim.setValue(0);
        }
    }, [isHighlighted]);

    const bgColor = highlightAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ['rgba(30,140,129,0)', 'rgba(30,140,129,0.28)']
    });

    return (
        <Animated.View style={{ width: '100%', backgroundColor: bgColor as any }}>
            {children}
        </Animated.View>
    );
};

// ─── Swipe right → reply, swipe left → actions (WhatsApp-style) ──────────────
const SwipeToReply: React.FC<{ onReply: () => void; onActions: () => void; children: React.ReactNode }> = ({ onReply, onActions, children }) => {
    const translateX = useRef(new Animated.Value(0)).current;

    const pan = useRef(PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
            Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
        onMoveShouldSetPanResponderCapture: (_, g) =>
            Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
        onPanResponderMove: (_, g) => {
            translateX.setValue(g.dx);
        },
        onPanResponderRelease: (_, g) => {
            if (g.dx > 64) onReply();
            else if (g.dx < -64) onActions();
            Animated.spring(translateX, { toValue: 0, useNativeDriver: true, damping: 16, stiffness: 240 }).start();
        },
        onPanResponderTerminationRequest: () => false,
        onPanResponderTerminate: () => {
            Animated.spring(translateX, { toValue: 0, useNativeDriver: true, damping: 16, stiffness: 240 }).start();
        },
    })).current;

    return (
        <Animated.View style={{ transform: [{ translateX }] }} {...pan.panHandlers}>
            {children}
        </Animated.View>
    );
};

// ─── Main component ───────────────────────────────────────────────────────────
export const ChatTab: React.FC<ChatTabProps> = ({
    classId,
    showSearch = false, setShowSearch = () => { },
    showStarred = false, setShowStarred = () => { },
    disableBackground = false,
    autoScrollTrigger = null
}) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const { user } = useAuthStore();
    const { showAlert } = useUIStore();
    const store = useChatStore();
    const insets = useSafeAreaInsets();
    const { isDesktop } = useResponsiveLayout();
    const navigation = useNavigation<any>();
    const chatFocused = useIsFocused();

    useEffect(() => {
        if (!chatFocused || !classId) {
            setChatConversationOpen(false);
            return;
        }
        setChatConversationOpen(true);
        const release = acquirePageSwipeLock();
        return () => {
            setChatConversationOpen(false);
            release();
        };
    }, [chatFocused, classId]);

    // State
    const [newMessage, setNewMessage] = useState('');
    const [selectedImage, setSelectedImage] = useState<string | null>(null);
    const [imagePreview, setImagePreview] = useState(false);
    const [previewFile, setPreviewFile] = useState<PickedFile | null>(null);
    const [selectedFile, setSelectedFile] = useState<any>(null);
    const [uploading, setUploading] = useState(false);
    const [contextMsg, setContextMsg] = useState<ChatMessage | null>(null);
    const [showContextMenu, setShowContextMenu] = useState(false);
    const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
    const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
    const [editText, setEditText] = useState('');
    const [forwardModalVisible, setForwardModalVisible] = useState(false);
    const [enrolledClasses, setEnrolledClasses] = useState<any[]>([]);
    const [forwardingMsgId, setForwardingMsgId] = useState<string | null>(null);
    const [forwardingLoading, setForwardingLoading] = useState(false);
    const [forwardClassesLoading, setForwardClassesLoading] = useState(false);
    const [forwardingError, setForwardingError] = useState<string | null>(null);
    const [infoMsg, setInfoMsg] = useState<ChatMessage | null>(null);
    const [infoModalVisible, setInfoModalVisible] = useState(false);
    const [infoReaders, setInfoReaders] = useState<{ user_id: string; full_name: string; role: string; read_at: string }[]>([]);
    const [infoLoading, setInfoLoading] = useState(false);
    const searchInputRef = useRef<TextInput>(null);
    useEffect(() => {
        if (showSearch) {
            setTimeout(() => {
                searchInputRef.current?.focus();
            }, 100);
        }
    }, [showSearch]);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
    const [pinnedModalVisible, setPinnedModalVisible] = useState(false);
    const [pinTargetMsg, setPinTargetMsg] = useState<ChatMessage | null>(null);
    const [pinDurationModalVisible, setPinDurationModalVisible] = useState(false);
    const [showInitialSpinner, setShowInitialSpinner] = useState(false);
    const [kbHeight, setKbHeight] = useState(0);
    const [revealed, setRevealed] = useState(false);
    const [docViewerUrl, setDocViewerUrl] = useState<string | null>(null);
    const [showNewMsgPill, setShowNewMsgPill] = useState(false);
    const [downloadingMsgs, setDownloadingMsgs] = useState<Record<string, number | null>>({});
    const [downloadedUris, setDownloadedUris] = useState<Record<string, string>>({});

    const isLoadingMoreRef = useRef(false);
    const flatListRef = useRef<FlatList<any>>(null);
    const inputRef = useRef<TextInput>(null);
    const isAtBottom = useRef(true);        // stays true until user manually scrolls up
    const isJumpingToMessage = useRef(false);
    const lastHandledTrigger = useRef(0);
    const lastSnapIdRef = useRef<string | null>(null);   // newest msg id at last snap
    const revealedRef = useRef(false);
    const newMsgPillRef = useRef(false);
    const latestMsgIdRef = useRef<string | null>(null);
    const pillSeenLatestIdRef = useRef<string | null>(null);
    const listRevealOpacity = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (!revealed) {
            listRevealOpacity.setValue(0);
            return;
        }
        Animated.timing(listRevealOpacity, {
            toValue: 1,
            duration: 160,
            useNativeDriver: Platform.OS !== 'web',
        }).start();
    }, [revealed, listRevealOpacity]);

    // Reset chat-list state whenever switching classes
    useEffect(() => {
        isAtBottom.current = true;
        lastHandledTrigger.current = 0;
        isJumpingToMessage.current = false;
        lastSnapIdRef.current = null;
        revealedRef.current = false;
        setRevealed(false);
    }, [classId]);

    // Hooks
    const { messages, loading, hasMore, loadInitial, loadMore, sendMessage, editMessage, deleteMessage, pinMessage, reactToMessage, forwardMessage } = useChatMessages(classId);
    const { typingUsers, startTyping, stopTyping } = useChatTyping(classId);
    useChatReactions(classId);
    const search = useChatSearch(classId);
    const perms = useChatPermissions();
    const uploads = store.uploads;

    const typingNames = useMemo(() => typingUsers.map(u => u.userName), [typingUsers]);
    const chatMessages = useMemo(() => messages.filter(m => m.message_type !== 'POLL'), [messages]);
    const pinnedMessages = useMemo(() => chatMessages.filter(isActivePin), [chatMessages]);
    const latestPinned = pinnedMessages.length > 0 ? pinnedMessages[pinnedMessages.length - 1] : null;

    // Show the load spinner only when a fresh page is genuinely slow
    // (instant cache render first, like WhatsApp).
    useEffect(() => {
        if (!(loading && chatMessages.length === 0)) {
            setShowInitialSpinner(false);
            return;
        }
        const t = setTimeout(() => setShowInitialSpinner(true), 400);
        return () => clearTimeout(t);
    }, [loading, chatMessages.length]);

    // Group messages with date separators
    const listData = useMemo(() => {
        const result: Array<{ type: 'message'; data: ChatMessage } | { type: 'date'; label: string; id: string }> = [];
        let lastDate = '';
        for (const msg of chatMessages) {
            const d = new Date(msg.created_at);
            const dateStr = d.toDateString();
            if (dateStr !== lastDate) {
                result.push({ type: 'date', label: formatDateSeparator(d), id: `sep-${dateStr}` });
                lastDate = dateStr;
            }
            result.push({ type: 'message', data: msg });
        }
        return result;
    }, [chatMessages]);

    useEffect(() => {
        if (autoScrollTrigger && autoScrollTrigger.t !== lastHandledTrigger.current && listData.length > 0) {
            isJumpingToMessage.current = true;
            setTimeout(() => {
                const index = listData.findIndex(d => d.type === 'message' && d.data.id === autoScrollTrigger.id);
                if (index !== -1) {
                    lastHandledTrigger.current = autoScrollTrigger.t;
                    flatListRef.current?.scrollToIndex({ index, animated: false, viewPosition: 0.5 });
                    setHighlightedMsgId(autoScrollTrigger.id);
                    setTimeout(() => {
                        setHighlightedMsgId(null);
                        isJumpingToMessage.current = false;
                    }, 2200);
                } else {
                    isJumpingToMessage.current = false;
                }
            }, 50);
        }
    }, [autoScrollTrigger, listData.length]);

    // Scroll to a pinned message and pulse-highlight it.
    const scrollToPinned = useCallback((id: string) => {
        isJumpingToMessage.current = true;
        setTimeout(() => {
            const index = listData.findIndex(d => d.type === 'message' && d.data.id === id);
            if (index !== -1) {
                flatListRef.current?.scrollToIndex({ index, animated: false, viewPosition: 0.5 });
                setHighlightedMsgId(id);
                setTimeout(() => {
                    setHighlightedMsgId(null);
                    isJumpingToMessage.current = false;
                }, 2200);
            } else {
                isJumpingToMessage.current = false;
            }
        }, 50);
    }, [listData]);

    // Open the chat already showing the latest messages: the list is positioned
    // at the bottom while hidden (never a visible scroll), then revealed. After
    // that, re-snap happens ONLY when a brand-new message actually arrives at the
    // bottom — never for image loads / older pages, so mobile stays still.
    const latestMsg = listData.length > 0 && listData[listData.length - 1].type === 'message'
        ? (listData[listData.length - 1] as any).data
        : null;
    const latestMsgId = latestMsg?.id || null;
    const latestFromMe = !!latestMsg && latestMsg.sender_id === user?.id;

    // Keep a ref so onScroll / effect callbacks always see the fresh id.
    useEffect(() => {
        latestMsgIdRef.current = latestMsgId;
    }, [latestMsgId]);

    // New-message policy:
    //  - Own message  → snap straight to the bottom (even if scrolled up).
    //  - Incoming message → auto-scroll if already at the bottom (handled by
    //    onContentSizeChange); otherwise reveal the "New messages" jump pill.
    useEffect(() => {
        if (!latestMsgId || !revealedRef.current) return;
        if (latestFromMe) {
            if (latestMsgId !== lastSnapIdRef.current) {
                lastSnapIdRef.current = latestMsgId;
                flatListRef.current?.scrollToEnd({ animated: false });
            }
            if (newMsgPillRef.current) {
                newMsgPillRef.current = false;
                setShowNewMsgPill(false);
            }
            pillSeenLatestIdRef.current = latestMsgId;
            return;
        }
        if (!isAtBottom.current && latestMsgId !== pillSeenLatestIdRef.current) {
            pillSeenLatestIdRef.current = latestMsgId;
            if (!newMsgPillRef.current) {
                newMsgPillRef.current = true;
                setShowNewMsgPill(true);
            }
        }
    }, [latestMsgId, latestFromMe]);

    const onContentSizeChange = useCallback((_w: number, h: number) => {
        if (!revealedRef.current) {
            // Fully render the loaded messages, snap to the latest, then reveal.
            // scrollToEnd is exact (never misses), unlike scrollToIndex on
            // variable-height rows.
            if (listData.length > 0) {
                requestAnimationFrame(() => {
                    if (!revealedRef.current) {
                        flatListRef.current?.scrollToEnd({ animated: false });
                        revealedRef.current = true;
                        lastSnapIdRef.current = latestMsgId;
                        setRevealed(true);
                    }
                });
            } else {
                revealedRef.current = true;
                setRevealed(true);
            }
            return;
        }
        // After reveal: snap only when a genuinely new message arrives at the bottom.
        if (isAtBottom.current && !isJumpingToMessage.current && latestMsgId && latestMsgId !== lastSnapIdRef.current) {
            lastSnapIdRef.current = latestMsgId;
            flatListRef.current?.scrollToEnd({ animated: false });
        }
    }, [listData.length, latestMsgId]);

    // Safety net in case content never reports a size (hidden forever otherwise).
    useEffect(() => {
        if (revealed) return;
        const t = setTimeout(() => {
            if (!revealedRef.current) {
                if (listData.length > 0) {
                    flatListRef.current?.scrollToEnd({ animated: false });
                }
                revealedRef.current = true;
                lastSnapIdRef.current = latestMsgId;
                setRevealed(true);
            }
        }, 900);
        return () => clearTimeout(t);
    }, [revealed, listData.length, latestMsgId]);

    // Track scroll position to know if user is at the bottom
    const onScroll = useCallback((e: any) => {
        const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
        const distanceFromBottom = contentSize.height - layoutMeasurement.height - contentOffset.y;
        const atBottom = distanceFromBottom < 80;
        isAtBottom.current = atBottom;
        if (atBottom) {
            if (newMsgPillRef.current) {
                newMsgPillRef.current = false;
                setShowNewMsgPill(false);
            }
            pillSeenLatestIdRef.current = latestMsgIdRef.current;
        }
    }, []);

    // Keyboard: lift the input bar by the keyboard height, matched to the OS
// keyboard slide via LayoutAnimation (no JS Animated nodes — avoids Fabric
// "Cannot add new property '_tracking'" errors). If the OS already resized the
// window for us (adjustResize effective), pad 0 so we never double-inset.
// Both will/did listeners are attached because some Android versions only emit
// one of them; the guard skips the duplicate.
const windowHRef = useRef(Dimensions.get('window').height);
    const lastKbPadRef = useRef(-1);
    useEffect(() => {
        if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental && !(global as any).nativeFabricUIManager) {
            UIManager.setLayoutAnimationEnabledExperimental(true);
        }
    }, []);

    useEffect(() => {
        const animateLayout = (duration: number) => {
            LayoutAnimation.configureNext({
                duration,
                create: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
                update: { type: LayoutAnimation.Types.easeInEaseOut },
                delete: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
            });
        };
        const computePad = (endCoordinates: any): number => {
            const kbH = endCoordinates?.height || 0;
            if (Platform.OS !== 'android' || kbH === 0) return 0;
            const winH = Dimensions.get('window').height;
            const alreadyResized = Math.abs(winH - (windowHRef.current - kbH)) < 40;
            return alreadyResized ? 0 : kbH;
        };
        const onShow = (e: any) => {
            const pad = computePad(e?.endCoordinates);
            if (pad === lastKbPadRef.current) return;
            lastKbPadRef.current = pad;
            animateLayout(typeof e?.duration === 'number' ? e.duration : 220);
            setKbHeight(pad);
        };
        const onHide = (e: any) => {
            if (lastKbPadRef.current === 0) return;
            lastKbPadRef.current = 0;
            animateLayout(typeof e?.duration === 'number' ? e.duration : 220);
            setKbHeight(0);
        };

        const willShowSub = Keyboard.addListener('keyboardWillShow', onShow);
        const didShowSub = Keyboard.addListener('keyboardDidShow', onShow);
        const willHideSub = Keyboard.addListener('keyboardWillHide', onHide);
        const didHideSub = Keyboard.addListener('keyboardDidHide', onHide);
        return () => {
            willShowSub?.remove(); didShowSub?.remove();
            willHideSub?.remove(); didHideSub?.remove();
        };
    }, []);

    // ─── Send / Edit ─────────────────────────────────────────────────────────
    const handleSend = async () => {
        if (editingMsg) {
            const text = editText.trim();
            if (!text) return;
            try { await editMessage(editingMsg.id, text); setEditingMsg(null); setEditText(''); }
            catch { showAlert('Failed to save changes', 'error'); }
            return;
        }
        if (!newMessage.trim() && !selectedFile) return;
        stopTyping();
        const text = newMessage.trim();
        setNewMessage('');
        try {
            if (selectedFile) {
                setUploading(true);
                const formData = new FormData();
                formData.append('file', { uri: selectedFile.uri, name: selectedFile.name, type: selectedFile.type } as any);
                if (text) formData.append('content', text);
                if (replyTo?.id) formData.append('reply_to_id', replyTo.id);
                await chatService.sendFile(classId, formData);
                setSelectedFile(null); setReplyTo(null); setUploading(false);
            } else if (text) {
                await sendMessage(text, replyTo ?? undefined);
                setReplyTo(null);
            }
        } catch { showAlert('Failed to send message', 'error'); setUploading(false); }
    };

    const pickFile = async () => {
        try {
            const files = await uploadService.pickFile();
            if (files && files.length > 0) setPreviewFile(files[0]);
        } catch { }
    };

    const handleCamera = async () => {
        try {
            const photo = await uploadService.takePhoto();
            if (photo) setPreviewFile(photo);
        } catch (err: any) {
            if (err?.message?.includes('permission')) {
                showAlert('Camera permission is required to take photos.', 'error');
            }
        }
    };

    const handleRetry = useCallback(async (msg: ExtendedChatMessage) => {
        store.updateMessage(classId, msg.id, { status: 'sending' });
        try {
            const sent = await chatService.sendMessage(classId, msg.content, 'TEXT', msg.reply_to_id);
            store.replaceMessage(classId, msg.id, { ...sent as ExtendedChatMessage, status: 'sent' });
        } catch { store.updateMessage(classId, msg.id, { status: 'failed' }); }
    }, [classId]);

    const handleLongPress = (msg: ChatMessage) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setContextMsg(msg); setShowContextMenu(true);
    };

    const doReply = (msg: ChatMessage) => {
        setReplyTo(msg);
        setEditingMsg(null);
        setEditText('');
        requestAnimationFrame(() => inputRef.current?.focus());
    };

    const handleDownload = async (msg: ChatMessage) => {
        if (!msg.file_url) return;
        // Already downloaded → just open the local copy immediately.
        const local = downloadedUris[msg.id];
        if (local) {
            openInApp(msg, local);
            return;
        }
        // Ignore taps while this message's download is already in flight.
        if (downloadingMsgs[msg.id] !== undefined) return;

        try {
            setDownloadingMsgs((prev) => ({ ...prev, [msg.id]: 0 }));
            const { uri } = await downloadInApp(msg.file_url, msg.file_name || 'file', (fraction) => {
                setDownloadingMsgs((prev) => (prev[msg.id] !== undefined ? { ...prev, [msg.id]: fraction } : prev));
            });
            setDownloadedUris((prev) => ({ ...prev, [msg.id]: uri }));

            // Images → save to the device gallery (WhatsApp-style), then preview.
            if (msg.message_type === 'IMAGE') {
                try {
                    const { status } = await MediaLibrary.requestPermissionsAsync();
                    if (status === 'granted') {
                        await MediaLibrary.saveToLibraryAsync(uri);
                    } else {
                        showAlert('Photo permission needed to save to gallery', 'info');
                    }
                } catch (e) {
                    console.warn('Gallery save failed:', e);
                }
            }
            openInApp(msg, uri);
        } catch {
            showAlert('Download failed', 'error');
        } finally {
            setDownloadingMsgs((prev) => {
                const next = { ...prev };
                delete next[msg.id];
                return next;
            });
        }
    };

    const openInApp = (msg: ChatMessage, uri: string) => {
        if (msg.message_type === 'IMAGE') {
            setSelectedImage(uri);
            setImagePreview(true);
            return;
        }
        setDocViewerUrl(uri);
    };

    const handleContextAction = {
        reply: () => { if (contextMsg) doReply(contextMsg); },
        edit: () => { if (contextMsg) { setEditingMsg(contextMsg); setEditText(contextMsg.content); setReplyTo(null); requestAnimationFrame(() => inputRef.current?.focus()); } },
        delete: async (forEveryone: boolean) => {
            if (!contextMsg) return;
            if (forEveryone) await deleteMessage(contextMsg.id);
            else store.removeMessage(classId, contextMsg.id);
        },
        pin: async () => {
            if (!contextMsg) return;
            // Already pinned (incl. expired) → unpin directly, no toast.
            if (contextMsg.is_pinned) {
                try { await pinMessage(contextMsg.id, false); }
                catch { /* revert handled by hook */ }
                return;
            }
            setPinTargetMsg(contextMsg);
            setPinDurationModalVisible(true);
        },
        star: () => { if (contextMsg) store.toggleStarMessage(classId, contextMsg.id); },
        info: () => {
            if (!contextMsg) return;
            // Read the freshest copy from the store (in case the context message
            // raced an edit) so the info never shows a stale snapshot.
            const fresh = store.messagesByClass[classId]?.find(m => m.id === contextMsg.id) || contextMsg;
            setInfoMsg(fresh);
            setInfoReaders([]);
            setInfoLoading(true);
            setInfoModalVisible(true);
            chatService.getMessageReaders(classId, contextMsg.id)
                .then((res) => setInfoReaders(res.readers))
                .catch(() => setInfoReaders([]))
                .finally(() => setInfoLoading(false));
        },
        forward: async () => {
            if (contextMsg) {
                setForwardingMsgId(contextMsg.id);
                setForwardingError(null);
                setForwardClassesLoading(true);
                setForwardModalVisible(true);
                try {
                    const classes = await (user?.role === 'teacher' ? classService.listForTeacher() : classService.listForStudent());
                    setEnrolledClasses(classes.filter(c => resolveChatClassId(c) !== classId));
                } catch {
                    setEnrolledClasses([]);
                } finally {
                    setForwardClassesLoading(false);
                }
            }
        },
        react: async (emoji: string) => { if (contextMsg) { await reactToMessage(contextMsg.id, emoji); } },
        copy: async () => {
            if (contextMsg?.content) {
                try {
                    await Clipboard.setStringAsync(contextMsg.content);
                    showAlert('Copied to clipboard', 'info');
                } catch {
                    showAlert('Failed to copy', 'error');
                }
            }
        },
    };

    // ─── Colors (teal palette only) ──────────────────────────────────────────
    const BG = isDark ? '#0A1816' : '#EBF5F4';
    const MINE_GRAD: [string, string] = isDark ? ['#26A69A', '#1E8C81'] : ['#1E8C81', '#00897B'];
    const THEIRS_BG = isDark ? '#112E2A' : '#E8F5F3';
    const THEIRS_BORDER = isDark ? 'rgba(77,182,172,0.12)' : 'rgba(30,140,129,0.10)';
    const MINE_TIME = 'rgba(255,255,255,0.60)';
    const THEIRS_TIME = isDark ? '#5AADA4' : '#4A8C85';
    const INPUT_BG = isDark ? 'rgba(255,255,255,0.06)' : '#FFFFFF';
    const BAR_BG = isDark ? '#0F1E1C' : '#FFFFFF';
    const BUBBLE_BG = isDark ? '#112E2A' : '#ebf4f4';

    // ─── Render message ───────────────────────────────────────────────────────
    const renderMessage = useCallback(({ item }: { item: { type: string; data?: ChatMessage; label?: string; id?: string } }) => {
        if (item.type === 'date') {
            return (
                <View style={styles.dateSepRow}>
                    <View style={[styles.dateSepLine, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)' }]} />
                    <View style={[styles.dateSepBadge, { backgroundColor: isDark ? '#1A2E3B' : '#DCF0EE' }]}>
                        <Text style={[styles.dateSepText, { color: isDark ? '#7A9DB8' : '#4A7A76' }]}>{item.label}</Text>
                    </View>
                    <View style={[styles.dateSepLine, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)' }]} />
                </View>
            );
        }

        const msg = item.data!;
        const isMine = msg.sender_id === user?.id;
        const senderName = msg.sender?.full_name || 'Unknown';
        const timeStr = new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const isFailed = (msg as any).status === 'failed';
        const isSending = (msg as any).status === 'sending';

        return (
            <AnimatedBubble isMine={isMine} isHighlighted={item.data?.id === highlightedMsgId}>
                <SwipeToReply onReply={() => doReply(msg)} onActions={() => handleLongPress(msg)}>
                    <Pressable
                        onLongPress={() => handleLongPress(msg)}
                        delayLongPress={380}
                        style={[styles.msgRow, { justifyContent: isMine ? 'flex-end' : 'flex-start' }]}
                    >
                        {/* Left avatar for received */}
                        {!isMine && (
                            <View style={styles.avatarWrap}>
                                <ChatAvatar
                                    name={senderName}
                                    avatarNo={msg.sender?.avatar_no}
                                    role={msg.sender?.role}
                                    size={34}
                                />
                            </View>
                        )}

                        <View style={{ maxWidth: '74%' }}>
                            {/* Sender name above bubble (others only) */}
                            {!isMine && (
                                <Text style={[styles.senderName, { color: avatarColors(senderName)[0] }]}>{senderName}</Text>
                            )}

                            {/* Bubble */}
                            {isMine ? (
                                <View style={[styles.bubble, styles.bubbleMine, {
                                    backgroundColor: BUBBLE_BG,
                                    borderColor: isActivePin(msg) ? c.primary : THEIRS_BORDER,
                                }]}>
                                    <BubbleContent
                                        msg={msg} isMine={isMine} isDark={isDark}
                                        timeStr={timeStr} isSending={isSending} isFailed={isFailed}
                                        MINE_TIME={THEIRS_TIME} THEIRS_TIME={THEIRS_TIME}
                                        c={c}
                                        isStarred={(store.starredMessages[classId] || []).includes(msg.id)}
                                        onRetry={() => handleRetry(msg as ExtendedChatMessage)}
                                        onCancelUpload={(uploadId) => uploadService.cancelUpload(uploadId)}
                                        onImagePress={(url) => { setSelectedImage(url); setImagePreview(true); }}
                                        onReact={(emoji) => reactToMessage(msg.id, emoji)}
                                        onDownload={() => handleDownload(msg)}
                                        downloading={downloadingMsgs[msg.id] !== undefined}
                                        downloadProgress={downloadingMsgs[msg.id] ?? null}
                                        downloaded={!!downloadedUris[msg.id]}
                                        onOpenFile={() => {
                                            if (isPdfFile(msg) || msg.message_type === 'IMAGE') {
                                                handleDownload(msg);
                                            } else if ((msg as any).uploadId) { /* uploading */ }
                                            else if (msg.file_url) handleDownload(msg);
                                        }}
                                    />
                                </View>
                            ) : (
                                <View style={[styles.bubble, styles.bubbleTheirs, {
                                    backgroundColor: BUBBLE_BG,
                                    borderColor: isActivePin(msg) ? c.primary : THEIRS_BORDER,
                                    shadowColor: isDark ? '#000' : '#1E8C81',
                                }]}>
                                    <BubbleContent
                                        msg={msg} isMine={isMine} isDark={isDark}
                                        timeStr={timeStr} isSending={isSending} isFailed={isFailed}
                                        MINE_TIME={THEIRS_TIME} THEIRS_TIME={THEIRS_TIME}
                                        c={c}
                                        isStarred={(store.starredMessages[classId] || []).includes(msg.id)}
                                        onRetry={() => handleRetry(msg as ExtendedChatMessage)}
                                        onCancelUpload={(uploadId) => uploadService.cancelUpload(uploadId)}
                                        onImagePress={(url) => { setSelectedImage(url); setImagePreview(true); }}
                                        onReact={(emoji) => reactToMessage(msg.id, emoji)}
                                        onDownload={() => handleDownload(msg)}
                                        downloading={downloadingMsgs[msg.id] !== undefined}
                                        downloadProgress={downloadingMsgs[msg.id] ?? null}
                                        downloaded={!!downloadedUris[msg.id]}
                                        onOpenFile={() => {
                                            if (isPdfFile(msg) || msg.message_type === 'IMAGE') {
                                                handleDownload(msg);
                                            } else if ((msg as any).uploadId) { /* uploading */ }
                                            else if (msg.file_url) handleDownload(msg);
                                        }}
                                    />
                                </View>
                            )}

                            {/* Reactions below bubble */}
                            {msg.reactions && msg.reactions.length > 0 && (
                                <View style={{ marginTop: 2, alignSelf: isMine ? 'flex-end' : 'flex-start' }}>
                                    <MessageReactions
                                        reactions={msg.reactions}
                                        currentUserId={user?.id}
                                        onReact={(emoji) => reactToMessage(msg.id, emoji)}
                                    />
                                </View>
                            )}
                        </View>

                        {/* Right avatar space for alignment (own avatar hidden for the sender) */}
                        {isMine && <View style={{ width: 6 }} />}
                    </Pressable>
                </SwipeToReply>
            </AnimatedBubble>
        );
    }, [isDark, c, user, reactToMessage, handleRetry, handleDownload, doReply, MINE_GRAD, THEIRS_BG, THEIRS_BORDER]);

    const keyExtractor = useCallback((item: any) => item.id ?? item.data?.id, []);

    const handleStartReached = useCallback(() => {
        if (hasMore && !loading && !isLoadingMoreRef.current) {
            isLoadingMoreRef.current = true;
            loadMore().finally(() => { isLoadingMoreRef.current = false; });
        }
    }, [hasMore, loading, loadMore]);

    const activeInputValue = editingMsg ? editText : newMessage;
    const sendDisabled = !activeInputValue.trim() && !selectedFile;
    const starredMessageIds = store.starredMessages[classId] || [];
    const starredMessagesList = chatMessages
        .filter(m => starredMessageIds.includes(m.id))
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    const renderHighlightedText = (text: string, highlight: string, baseStyle: any) => {
        if (!highlight.trim() || !text) return <Text style={baseStyle} numberOfLines={1}>{text}</Text>;
        const regex = new RegExp(`(${highlight})`, 'gi');
        const parts = text.split(regex);
        return (
            <Text style={baseStyle} numberOfLines={1}>
                {parts.map((part, index) =>
                    regex.test(part) ? (
                        <Text key={index} style={{ fontWeight: '800', color: '#F59E0B' }}>{part}</Text>
                    ) : (
                        <Text key={index}>{part}</Text>
                    )
                )}
            </Text>
        );
    };

    // ─── Render ───────────────────────────────────────────────────────────────
    return (
        <View style={[styles.root, { backgroundColor: BG }]}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
                style={{ flex: 1 }}
            >
                {/* Search Bar */}
                {showSearch && (
                    <BlurView intensity={isDark ? 40 : 70} tint={isDark ? 'dark' : 'light'}
                        style={[styles.searchBar, { borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)' }]}>
                        <MagnifyingGlass size={16} color={c.secondary} weight="bold" />
                        <TextInput
                            ref={searchInputRef}
                            style={[styles.searchInput, { color: c.onSurface }]}
                            placeholder="Search messages…" placeholderTextColor={c.secondary}
                            value={searchQuery}
                            onChangeText={(q) => { setSearchQuery(q); search.debouncedSearch(q); }}
                            autoFocus
                        />
                        <TouchableOpacity onPress={() => { setShowSearch(false); setSearchQuery(''); search.clear(); }}
                            style={styles.searchClose}>
                            <X size={14} color={c.secondary} weight="bold" />
                        </TouchableOpacity>
                    </BlurView>
                )}

                {/* Search Results */}
                {(search.results.length > 0 || searchQuery.length > 0) && (
                    <View style={[
                        styles.searchResults,
                        {
                            position: 'absolute',
                            top: 70,
                            left: 16,
                            right: 16,
                            zIndex: 99,
                            backgroundColor: isDark ? 'rgba(15,32,48,0.95)' : 'rgba(255,255,255,0.95)',
                            borderColor: THEIRS_BORDER,
                            borderWidth: 1,
                            borderRadius: 20,
                            elevation: 8,
                            shadowColor: '#000',
                            shadowOffset: { width: 0, height: 8 },
                            shadowOpacity: 0.15,
                            shadowRadius: 24
                        }
                    ]}>
                        <Text style={[styles.searchCount, { color: c.secondary, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 }]}>{search.total} results</Text>
                        <FlatList data={search.results} keyExtractor={i => i.id}
                            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 8 }}
                            ListEmptyComponent={<Text style={{ color: c.secondary, textAlign: 'center', marginVertical: spacing.xl }}>No results found for "{searchQuery}"</Text>}
                            renderItem={({ item }) => (
                                <TouchableOpacity style={styles.searchResultRow} onPress={() => {
                                    setShowSearch(false);
                                    search.clear();
                                    setTimeout(() => {
                                        const index = listData.findIndex(d => d.type === 'message' && d.data.id === item.id);
                                        if (index !== -1) {
                                            flatListRef.current?.scrollToIndex({ index, animated: false, viewPosition: 0.5 });
                                            setHighlightedMsgId(item.id);
                                            setTimeout(() => { setHighlightedMsgId(null); isJumpingToMessage.current = false; }, 2000);
                                        } else {
                                            isJumpingToMessage.current = false;
                                        }
                                    }, 100);
                                }}>
                                    {renderHighlightedText(item.content || '', searchQuery, [styles.searchResultText, { color: c.onSurface }])}
                                </TouchableOpacity>
                            )} nestedScrollEnabled />
                    </View>
                )}

                {/* Starred Messages */}
                {showStarred && (
                    <View style={[
                        styles.searchResults,
                        {
                            position: 'absolute',
                            top: 24,
                            left: 16,
                            right: 16,
                            zIndex: 99,
                            backgroundColor: isDark ? 'rgba(15,32,48,0.95)' : 'rgba(255,255,255,0.95)',
                            borderColor: THEIRS_BORDER,
                            borderWidth: 1,
                            borderRadius: 20,
                            elevation: 8,
                            shadowColor: '#000',
                            shadowOffset: { width: 0, height: 8 },
                            shadowOpacity: 0.15,
                            shadowRadius: 24
                        }
                    ]}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: THEIRS_BORDER }}>
                            <Text style={[styles.searchCount, { color: c.onSurface, marginBottom: 0, fontSize: 14, fontWeight: '700' }]}>{starredMessagesList.length} Starred Messages</Text>
                            <TouchableOpacity onPress={() => setShowStarred(false)} style={{ padding: 4, backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)', borderRadius: 12 }}>
                                <X size={16} color={c.secondary} weight="bold" />
                            </TouchableOpacity>
                        </View>
                        {loading && chatMessages.length === 0 ? (
                            <View style={{ paddingVertical: 32, alignItems: 'center', gap: 8 }}>
                                <ActivityIndicator size="small" color={c.primary} />
                                <Text style={{ color: c.secondary, fontSize: 13, fontWeight: '500' }}>Loading starred messages...</Text>
                            </View>
                        ) : starredMessagesList.length === 0 ? (
                            <View style={{ paddingVertical: 32, alignItems: 'center' }}>
                                <Text style={{ color: c.secondary, fontSize: 13, fontWeight: '500' }}>No starred messages yet.</Text>
                            </View>
                        ) : (
                            <FlatList data={starredMessagesList} keyExtractor={i => i.id}
                                contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12, paddingTop: 8 }}
                                renderItem={({ item }) => (
                                    <TouchableOpacity style={styles.searchResultRow} onPress={() => {
                                        setShowStarred(false);
                                        isJumpingToMessage.current = true;
                                        setTimeout(() => {
                                            const index = listData.findIndex(d => d.type === 'message' && d.data.id === item.id);
                                            if (index !== -1) {
                                                flatListRef.current?.scrollToIndex({ index, animated: false, viewPosition: 0.5 });
                                                setHighlightedMsgId(item.id);
                                                setTimeout(() => { setHighlightedMsgId(null); isJumpingToMessage.current = false; }, 2000);
                                            } else {
                                                isJumpingToMessage.current = false;
                                            }
                                        }, 100);
                                    }}>
                                        <Text style={[styles.searchResultText, { color: c.onSurface }]} numberOfLines={1}>{item.content || (item.file_url ? '📄 Attachment' : 'Starred Message')}</Text>
                                    </TouchableOpacity>
                                )} nestedScrollEnabled />
                        )}
                    </View>
                )}

                {/* ── Rounded chat container ── */}
                <View
                    style={[
                        styles.chatContainer,
                        {
                            backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.85)',
                            borderColor: isDark ? 'rgba(77,182,172,0.10)' : 'rgba(30,140,129,0.10)',
                            marginBottom: Math.max(insets.bottom, 12),
                        },
                    ]}
                >
                    <Image
                        source={isDark ? require('../../../../assets/whatsapp-bg-dark.png') : require('../../../../assets/whatsapp-bg.png')}
                        resizeMode="repeat"
                        style={{
                            position: 'absolute',
                            width: '100%',
                            height: '100%',
                            opacity: isDark ? 0.15 : 0.40,
                        }}
                    />
                    {/* Message List */}
                    <Animated.View style={{ flex: 1, opacity: listRevealOpacity }}>
                    <FlatList
                        ref={flatListRef}
                        data={listData}
                        keyExtractor={keyExtractor}
                        renderItem={renderMessage}
                        contentContainerStyle={[styles.listContent, listData.length === 0 && { flexGrow: 1, justifyContent: 'center' }]}
                        refreshing={isRefreshing}
                        onRefresh={async () => { setIsRefreshing(true); await loadInitial(); setIsRefreshing(false); }}
                        onStartReached={handleStartReached}
                        onStartReachedThreshold={0.3}
                        keyboardShouldPersistTaps="handled"
                        onScroll={onScroll}
                        scrollEventThrottle={100}
                        onContentSizeChange={onContentSizeChange}
                        initialNumToRender={listData.length || 1}
                        maxToRenderPerBatch={listData.length || 10}
                        onScrollToIndexFailed={(info) => {
                            setTimeout(() => {
                                flatListRef.current?.scrollToIndex({ index: info.index, animated: false, viewPosition: 0.5 });
                            }, 200);
                        }}
                        ListHeaderComponent={showInitialSpinner ? (
                            <ActivityIndicator size="small" color={c.primary} style={{ marginTop: 40 }} />
                        ) : null}
                        ListEmptyComponent={!loading ? (
                            <View style={styles.emptyWrap}>
                                <View style={[styles.emptyBubble, { backgroundColor: isDark ? 'rgba(15, 23, 42, 0.78)' : 'rgba(255, 255, 255, 0.92)', borderColor: c.outlineVariant }]}>
                                    <Text style={{ fontSize: 32, marginBottom: 8, textAlign: 'center' }}>💬</Text>
                                    <Text style={[styles.emptyTitle, { color: c.onSurface }]}>No messages yet</Text>
                                    <Text style={[styles.emptySubtitle, { color: c.secondary }]}>Be the first to say something!</Text>
                                </View>
                            </View>
                        ) : null}
                        showsVerticalScrollIndicator={false}
                    />
                    </Animated.View>

                    {/* New messages jump pill */}
                    {showNewMsgPill && (
                        <TouchableOpacity
                            onPress={() => {
                                flatListRef.current?.scrollToEnd({ animated: true });
                                newMsgPillRef.current = false;
                                setShowNewMsgPill(false);
                                pillSeenLatestIdRef.current = latestMsgIdRef.current;
                            }}
                            style={[styles.newMsgPill, { backgroundColor: c.primary }]}
                            activeOpacity={0.85}
                        >
                            <CaretDoubleDown size={13} color="#fff" weight="bold" />
                            <Text style={styles.newMsgPillText}>New messages</Text>
                        </TouchableOpacity>
                    )}

                    {/* Floating pinned-message card (WhatsApp style) */}
                    {!showSearch && latestPinned && (
                        <TouchableOpacity
                            activeOpacity={0.9}
                            onPress={() => (pinnedMessages.length > 1 ? setPinnedModalVisible(true) : scrollToPinned(latestPinned.id))}
                            style={[styles.pinnedCard, {
                                backgroundColor: isDark ? 'rgba(18,24,30,0.94)' : 'rgba(255,255,255,0.97)',
                                borderColor: isDark ? 'rgba(77,182,172,0.35)' : 'rgba(30,140,129,0.35)',
                                shadowColor: '#000',
                            }]}
                        >
                            <PushPin size={14} color={c.primary} weight="fill" />
                            <View style={{ flex: 1, marginHorizontal: 8 }}>
                                <Text style={[styles.pinnedCardLabel, { color: c.primary }]} numberOfLines={1}>
                                    {pinnedMessages.length > 1 ? `${pinnedMessages.length} pinned messages` : pinDurationLabel(latestPinned)}
                                </Text>
                                <Text style={[styles.pinnedCardText, { color: c.secondary }]} numberOfLines={1}>
                                    {pinnedPreview(latestPinned)}
                                </Text>
                            </View>
                        </TouchableOpacity>
                    )}
                {/* ─── Floating Input bar wrapper inside chatContainer — reply/edit/file cards & typing indicator float OVER the composer pill ─── */}
                <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 15 }}>
                    <TypingIndicator userNames={typingNames} />
                    {(replyTo || editingMsg || selectedFile) && (
                        <View style={styles.bannerOverlay}>

                {/* Reply Preview — styled cleanly to match the WhatsApp Web composer pill */}
                {replyTo && (
                    <View style={[styles.replyField, {
                        backgroundColor: isDark ? '#202C33' : '#FFFFFF',
                        borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(11,20,26,0.08)',
                    }]}>
                        <ArrowBendUpLeft size={14} color={c.primary} weight="bold" />
                        <View style={{ flex: 1 }}>
                            <Text style={[styles.replyFieldName, { color: c.primary }]} numberOfLines={1}>
                                {replyTo.sender?.full_name || 'Unknown'}
                            </Text>
                            <Text style={[styles.replyFieldPreview, { color: c.secondary }]} numberOfLines={1}>
                                {replyTo.is_deleted
                                    ? '🚫 Message unavailable'
                                    : replyTo.file_url && replyTo.message_type === 'IMAGE'
                                        ? '🖼️ Photo'
                                        : replyTo.file_url
                                            ? '📎 Attachment'
                                            : replyTo.content || ''}
                            </Text>
                        </View>
                        {replyTo.file_url && replyTo.message_type === 'IMAGE' && (
                            <Image source={{ uri: replyTo.file_url }} style={styles.replyFieldThumb} />
                        )}
                        <TouchableOpacity onPress={() => setReplyTo(null)} style={[styles.replyFieldClose, { backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(11,20,26,0.06)' }]}>
                            <X size={13} color={c.secondary} weight="bold" />
                        </TouchableOpacity>
                    </View>
                )}

                {/* Edit Banner */}
                {editingMsg && (
                    <View style={[styles.replyField, {
                        backgroundColor: isDark ? '#202C33' : '#FFFFFF',
                        borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(11,20,26,0.08)',
                    }]}>
                        <View style={[styles.editBadge, { backgroundColor: isDark ? 'rgba(77,182,172,0.16)' : 'rgba(30,140,129,0.12)' }]}>
                            <PencilSimple size={14} color={c.primary} weight="bold" />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={[styles.replyFieldName, { color: c.primary }]} numberOfLines={1}>Editing message</Text>
                            <Text style={[styles.replyFieldPreview, { color: c.secondary }]} numberOfLines={1}>{editingMsg.content}</Text>
                        </View>
                        <TouchableOpacity
                            onPress={() => { setEditingMsg(null); setEditText(''); }}
                            style={[styles.replyFieldClose, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(11,20,26,0.06)' }]}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                            <X size={14} color={c.secondary} weight="bold" />
                        </TouchableOpacity>
                    </View>
                )}

                {/* File Preview Banner */}
                {selectedFile && (
                    <View style={[styles.banner, { backgroundColor: isDark ? '#202C33' : '#FFFFFF', borderLeftColor: c.primary, borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(11,20,26,0.08)', borderWidth: 1 }]}>
                        <Text style={{ fontSize: 18, marginRight: 8 }}>📎</Text>
                        <Text style={[styles.bannerBody, { color: c.onSurface, flex: 1 }]} numberOfLines={1}>{selectedFile.name}</Text>
                        <TouchableOpacity onPress={() => { setSelectedFile(null); setSelectedImage(null); }} style={styles.bannerClose}>
                            <X size={15} color={c.secondary} />
                        </TouchableOpacity>
                    </View>
                )}

                        </View>
                    )}

                    {/* ─── WhatsApp Web-style Extended Tube Floating Pill Input Bar ─── */}
                    <View
                        style={[styles.inputBar, {
                            backgroundColor: isDark ? '#202C33' : '#FFFFFF',
                            borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(11,20,26,0.08)',
                            marginBottom: isDesktop ? 14 : 10,
                            marginHorizontal: isDesktop ? 16 : 10,
                        }]}
                    >
                        <View style={styles.inputRow}>
                            {/* Attach */}
                            <TouchableOpacity
                                onPress={pickFile}
                                activeOpacity={0.7}
                                style={styles.iconBtn}
                                accessibilityLabel="Attach file"
                            >
                                <Paperclip size={22} color={isDark ? '#AEBAC1' : '#54656F'} weight="regular" />
                            </TouchableOpacity>

                            {/* Camera */}
                            <TouchableOpacity
                                onPress={handleCamera}
                                activeOpacity={0.7}
                                style={styles.iconBtn}
                                accessibilityLabel="Take photo"
                            >
                                <Camera size={22} color={isDark ? '#AEBAC1' : '#54656F'} weight="regular" />
                            </TouchableOpacity>

                            {/* Borderless seamless text field */}
                            <View style={styles.inputWrap}>
                                <TextInput
                                    ref={inputRef}
                                    style={[styles.input, { color: c.onSurface }, Platform.OS === 'web' && { outlineStyle: 'none' } as any]}
                                    placeholder={editingMsg ? 'Edit message…' : replyTo ? 'Type a reply' : 'Type a message'}
                                    placeholderTextColor={isDark ? '#8696A0' : '#667781'}
                                    value={activeInputValue}
                                    onChangeText={(t) => { if (editingMsg) setEditText(t); else { setNewMessage(t); startTyping(); } }}
                                    onKeyPress={(e: any) => {
                                        if (Platform.OS === 'web' && e.nativeEvent.key === 'Enter' && !e.nativeEvent.shiftKey) {
                                            e.preventDefault();
                                            if (!sendDisabled) handleSend();
                                        }
                                    }}
                                    onBlur={stopTyping}
                                    multiline
                                    numberOfLines={1}
                                />
                            </View>

                            {/* Circular Send Button */}
                            <TouchableOpacity
                                disabled={sendDisabled}
                                onPress={handleSend}
                                activeOpacity={0.8}
                                style={[
                                    styles.sendBtn,
                                    {
                                        backgroundColor: sendDisabled
                                            ? 'transparent'
                                            : c.primary,
                                    },
                                ]}
                                accessibilityLabel="Send message"
                            >
                                {uploading
                                    ? <ActivityIndicator size="small" color="#FFFFFF" />
                                    : <PaperPlaneRight size={20} color={sendDisabled ? '#8696A0' : '#FFFFFF'} weight="fill" />
                                }
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
                </View>
            </KeyboardAvoidingView>

            {/* Image Preview Modal */}
            <Modal transparent visible={imagePreview} onRequestClose={() => setImagePreview(false)} animationType="fade">
                <Pressable style={styles.imgModal} onPress={() => setImagePreview(false)}>
                    {selectedImage && (
                        <Image source={{ uri: selectedImage }} style={styles.imgModalImg} resizeMode="contain" />
                    )}
                </Pressable>
            </Modal>

            {/* In-app file viewer */}
            <Modal visible={!!docViewerUrl} onRequestClose={() => setDocViewerUrl(null)} animationType="slide">
                <View style={{ flex: 1, backgroundColor: '#0B141A' }}>
                    <View style={styles.docViewerHeader}>
                        <Text style={styles.docViewerTitle}>Document</Text>
                        <TouchableOpacity onPress={() => setDocViewerUrl(null)} style={styles.docViewerClose}>
                            <X size={20} color="#fff" weight="bold" />
                        </TouchableOpacity>
                    </View>
                    {docViewerUrl ? (
                        <WebView
                            source={{ uri: docViewerUrl }}
                            originWhitelist={['*']}
                            javaScriptEnabled
                            allowFileAccess
                            allowFileAccessFromFileURLs
                            allowUniversalAccessFromFileURLs
                            startInLoadingState
                            renderLoading={() => (
                                <ActivityIndicator size="large" color="#26A69A" style={{ marginTop: 40 }} />
                            )}
                            style={{ flex: 1, backgroundColor: 'transparent' }}
                        />
                    ) : null}
                </View>
            </Modal>

            {/* Context Menu */}
            <MessageContextMenu visible={showContextMenu} onClose={() => setShowContextMenu(false)}
                isOwn={contextMsg?.sender_id === user?.id}
                isPinned={contextMsg?.is_pinned}
                messageType={contextMsg?.message_type || 'TEXT'}
                onReply={handleContextAction.reply}
                onEdit={handleContextAction.edit}
                onDelete={handleContextAction.delete}
                onPin={perms.canPin ? handleContextAction.pin : undefined}
                onForward={handleContextAction.forward}
                onReact={handleContextAction.react}
                onCopy={handleContextAction.copy}
                onStar={handleContextAction.star}
                onInfo={handleContextAction.info}
                isStarred={(store.starredMessages[classId] || []).includes(contextMsg?.id || '')}
                canDeleteAny={perms.canDeleteAny}
            />

            {/* Forward Modal */}
            <Modal visible={forwardModalVisible} transparent animationType="slide" onRequestClose={() => setForwardModalVisible(false)}>
                <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setForwardModalVisible(false)}>
                    <View style={[styles.forwardModal, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant }]}>
                        <Text style={[styles.forwardTitle, { color: c.onSurface, borderBottomColor: c.outlineVariant }]}>Forward to...</Text>
                        <ScrollView style={{ maxHeight: 300 }}>
                            {forwardClassesLoading ? (
                                <View style={{ padding: 24, alignItems: 'center', gap: 8 }}>
                                    <ActivityIndicator size="small" color={c.primary} />
                                    <Text style={{ color: c.secondary, fontSize: 14 }}>Looking for available classes…</Text>
                                </View>
                            ) : enrolledClasses.length === 0 ? (
                                <Text style={{ padding: 20, textAlign: 'center', color: c.secondary }}>No classes found.</Text>
                            ) : enrolledClasses.map(cls => (
                                <TouchableOpacity
                                    key={cls.id}
                                    style={[styles.forwardClassRow, { borderBottomColor: c.outlineVariant }]}
                                    disabled={forwardingLoading || !forwardingMsgId}
                                    onPress={async () => {
                                        if (forwardingMsgId && !forwardingLoading) {
                                            const target = resolveChatClassId(cls);
                                            setForwardingLoading(true);
                                            setForwardingError(null);
                                            try {
                                                const forwarded = await chatService.forwardMessage(target, forwardingMsgId);
                                                store.addMessage(target, { ...forwarded, status: 'sent' } as ExtendedChatMessage);
                                                showAlert(`Forwarded to ${resolveChatClassName(cls)}`, 'success');
                                                setForwardModalVisible(false);
                                            } catch {
                                                setForwardingError('Forwarding failed. Please try again.');
                                                showAlert('Failed to forward', 'error');
                                            } finally {
                                                setForwardingLoading(false);
                                            }
                                        }
                                    }}
                                >
                                    <Text style={{ fontSize: 16, color: c.onSurface, flex: 1 }}>{resolveChatClassName(cls)}</Text>
                                    {forwardingLoading && <ActivityIndicator size="small" color={c.primary} />}
                                </TouchableOpacity>
                            ))}
                            {forwardingError && (
                                <Text style={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: 10, color: '#EF4444', fontSize: 12 }}>{forwardingError}</Text>
                            )}
                        </ScrollView>
                        <TouchableOpacity onPress={() => setForwardModalVisible(false)} style={[styles.forwardCancelBtn, { borderTopColor: c.outlineVariant }]}>
                            <Text style={{ color: c.primary, fontWeight: '600', fontSize: 16 }}>Cancel</Text>
                        </TouchableOpacity>
                    </View>
                </TouchableOpacity>
            </Modal>
            {/* Message Info Modal */}
            <Modal visible={infoModalVisible} transparent animationType="slide" onRequestClose={() => setInfoModalVisible(false)}>
                <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setInfoModalVisible(false)}>
                    <View style={[styles.forwardModal, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant }]}>
                        <Text style={[styles.forwardTitle, { color: c.onSurface, borderBottomColor: c.outlineVariant }]}>Message info</Text>
                        {infoMsg && (
                            <View style={{ paddingHorizontal: 18, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.outlineVariant }}>
                                <Text style={{ color: c.onSurface, fontSize: 15, lineHeight: 21 }}>
                                    {infoMsg.message_type === 'TEXT'
                                        ? (infoMsg.content || '(No content)')
                                        : infoMsg.message_type === 'IMAGE' ? '🖼️ Photo'
                                        : isPdfFile(infoMsg) ? '📄 Document' : '📎 Attachment'}
                                </Text>
                                {infoMsg.file_name && infoMsg.message_type !== 'TEXT' && (
                                    <Text numberOfLines={1} style={{ color: c.secondary, fontSize: 12, marginTop: 2 }}>{infoMsg.file_name}</Text>
                                )}
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
                                    <ClockClockwise size={12} color={c.secondary} />
                                    <Text style={{ color: c.secondary, fontSize: 12 }}>
                                        {formatFullDate(infoMsg.created_at)}
                                    </Text>
                                    {infoMsg.edited_at && <Text style={{ color: c.secondary, fontSize: 12 }}>· edited</Text>}
                                </View>
                            </View>
                        )}
                        <ScrollView style={{ maxHeight: 260 }}>
                            {infoLoading ? (
                                <View style={{ padding: 24, alignItems: 'center', gap: 8 }}>
                                    <ActivityIndicator size="small" color={c.primary} />
                                    <Text style={{ color: c.secondary, fontSize: 14 }}>Checking who read it…</Text>
                                </View>
                            ) : infoReaders.length === 0 ? (
                                <View style={{ padding: 20, alignItems: 'center', gap: 4 }}>
                                    <Check size={14} color={c.secondary} />
                                    <Text style={{ color: c.secondary, fontSize: 13, textAlign: 'center' }}>No one has read this message yet.</Text>
                                </View>
                            ) : (
                                <>
                                    <Text style={{ fontSize: 12, fontWeight: '700', color: c.secondary, textTransform: 'uppercase', letterSpacing: 0.4, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 4 }}>
                                        Read by {infoReaders.length}
                                    </Text>
                                    {infoReaders.map((r) => (
                                        <View key={r.user_id} style={[styles.forwardClassRow, { borderBottomColor: c.outlineVariant }]}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                                                <View style={[styles.readerAvatar, { backgroundColor: c.primary }]}>
                                                    <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>
                                                        {(r.full_name || '?').trim().charAt(0).toUpperCase()}
                                                    </Text>
                                                </View>
                                                <View style={{ flex: 1 }}>
                                                    <Text style={{ fontSize: 14, color: c.onSurface }} numberOfLines={1}>{r.full_name}</Text>
                                                    <Text style={{ fontSize: 11, color: c.secondary }}>{formatFullDate(r.read_at)}</Text>
                                                </View>
                                                <Text style={{ fontSize: 11, color: c.secondary, textTransform: 'capitalize' }}>{r.role}</Text>
                                            </View>
                                        </View>
                                    ))}
                                </>
                            )}
                        </ScrollView>
                        <TouchableOpacity onPress={() => setInfoModalVisible(false)} style={[styles.forwardCancelBtn, { borderTopColor: c.outlineVariant }]}>
                            <Text style={{ color: c.primary, fontWeight: '600', fontSize: 16 }}>Close</Text>
                        </TouchableOpacity>
                    </View>
                </TouchableOpacity>
            </Modal>
            {/* Pinned Messages Modal (multi-pin) */}
            <Modal visible={pinnedModalVisible} transparent animationType="slide" onRequestClose={() => setPinnedModalVisible(false)}>
                <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setPinnedModalVisible(false)}>
                    <View style={[styles.forwardModal, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant }]}>
                        <Text style={[styles.forwardTitle, { color: c.onSurface, borderBottomColor: c.outlineVariant }]}>Pinned messages</Text>
                        <ScrollView style={{ maxHeight: 320 }}>
                            {pinnedMessages.map(msg => (
                                <TouchableOpacity
                                    key={msg.id}
                                    style={[styles.forwardClassRow, { borderBottomColor: c.outlineVariant }]}
                                    onPress={() => { setPinnedModalVisible(false); scrollToPinned(msg.id); }}
                                >
                                    <PushPin size={15} color={c.primary} weight="fill" />
                                    <View style={{ flex: 1, marginLeft: 12 }}>
                                        <Text style={{ fontSize: 14, color: c.onSurface }} numberOfLines={1}>{pinnedPreview(msg)}</Text>
                                        <Text style={{ fontSize: 11, color: c.secondary }}>
                                            {msg.sender?.full_name || 'Unknown'} · {formatFullDate(msg.created_at)}
                                        </Text>
                                    </View>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                        <TouchableOpacity onPress={() => setPinnedModalVisible(false)} style={[styles.forwardCancelBtn, { borderTopColor: c.outlineVariant }]}>
                            <Text style={{ color: c.primary, fontWeight: '600', fontSize: 16 }}>Close</Text>
                        </TouchableOpacity>
                    </View>
                </TouchableOpacity>
            </Modal>
            {/* Pin Duration Modal (WhatsApp style) */}
            <Modal visible={pinDurationModalVisible} transparent animationType="slide" onRequestClose={() => setPinDurationModalVisible(false)}>
                <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setPinDurationModalVisible(false)}>
                    <View style={[styles.forwardModal, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant }]}>
                        <Text style={[styles.forwardTitle, { color: c.onSurface, borderBottomColor: c.outlineVariant }]}>Pin message for…</Text>
                        {pinTargetMsg && (
                            <Text style={{ paddingHorizontal: 18, paddingVertical: 8, color: c.secondary, fontSize: 13 }} numberOfLines={1}>
                                "{pinnedPreview(pinTargetMsg)}"
                            </Text>
                        )}
                        {PIN_DURATIONS.map(d => (
                            <TouchableOpacity
                                key={d.label}
                                style={[styles.forwardClassRow, { borderBottomColor: c.outlineVariant }]}
                                onPress={async () => {
                                    const target = pinTargetMsg;
                                    setPinDurationModalVisible(false);
                                    if (!target) return;
                                    const until = d.hours === null ? null : new Date(Date.now() + d.hours * 3600 * 1000).toISOString();
                                    try { await pinMessage(target.id, true, until); showAlert(`Pinned for ${d.label}`, 'success'); }
                                    catch { showAlert('Failed to pin', 'error'); }
                                }}
                            >
                                <Text style={{ fontSize: 15, color: c.onSurface }}>{d.label}</Text>
                                <PushPin size={15} color={c.primary} weight="fill" />
                            </TouchableOpacity>
                        ))}
                        <TouchableOpacity onPress={() => setPinDurationModalVisible(false)} style={[styles.forwardCancelBtn, { borderTopColor: c.outlineVariant }]}>
                            <Text style={{ color: c.primary, fontWeight: '600', fontSize: 16 }}>Cancel</Text>
                        </TouchableOpacity>
                    </View>
                </TouchableOpacity>
            </Modal>
            <FilePreviewModal
                visible={!!previewFile}
                file={previewFile}
                onClose={() => setPreviewFile(null)}
                onSend={(file, caption) => {
                    uploadService.uploadFile(classId, file, caption);
                    setPreviewFile(null);
                }}
            />
        </View>
    );
};

// ─── Bubble content (shared for mine/theirs) ──────────────────────────────────
interface BubbleContentProps {
    msg: ExtendedChatMessage;
    isMine: boolean;
    isDark: boolean;
    timeStr: string;
    isSending: boolean;
    isFailed: boolean;
    MINE_TIME: string;
    THEIRS_TIME: string;
    c: any;
    isStarred?: boolean;
    onRetry: () => void;
    onCancelUpload: (uploadId: string) => void;
    onImagePress: (url: string) => void;
    onReact: (emoji: string) => void;
    onDownload: () => void;
    onOpenFile: () => void;
    downloading?: boolean;
    downloadProgress?: number | null;
    downloaded?: boolean;
}

const URL_REGEX = /(https?:\/\/[^\s<>"']+)/g;

const openLink = (url: string) => {
    Linking.openURL(url).catch(() => {});
};

const MessageText: React.FC<{ text: string; style?: StyleProp<TextStyle>; linkColor: string }> = ({ text, style, linkColor }) => {
    const parts = text.split(URL_REGEX);
    if (parts.length === 1) return <Text style={style}>{text}</Text>;
    return (
        <Text style={style}>
            {parts.map((part, i) =>
                i % 2 === 1 ? (
                    <Text
                        key={i}
                        onPress={() => openLink(part)}
                        style={{ color: linkColor, textDecorationLine: 'underline' }}
                    >
                        {part}
                    </Text>
                ) : (
                    part
                )
            )}
        </Text>
    );
};

const BubbleContent: React.FC<BubbleContentProps> = ({
    msg, isMine, isDark, timeStr, isSending, isFailed, MINE_TIME, THEIRS_TIME, c, isStarred, onRetry, onImagePress, onCancelUpload, onReact, onDownload, onOpenFile, downloading, downloadProgress, downloaded
}) => {
    const timeTextColor = isMine
        ? (isDark ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.38)')
        : THEIRS_TIME;

    // Backend stores the original file name in `content` when no caption is given;
    // that duplicates the file name inside the bubble — treat it as "no caption".
    const showCaption = !!msg.content && msg.content !== msg.file_name;
    const hasAttachment = !!msg.file_url;

    const renderTimeContent = () => (
        <View style={styles.timeRow}>
            {isStarred && <Star size={12} color="#F59E0B" weight="fill" style={{ marginRight: 2 }} />}
            {msg.edited_at && <Text style={[styles.editedTag, { color: timeTextColor }]}>edited</Text>}
            {isActivePin(msg) && <PushPin size={9} color={c.primary} weight="fill" style={{ marginRight: 2 }} />}
            <Text style={[styles.timeText, { color: timeTextColor }]}>{timeStr}</Text>
            {isMine && isSending && <ClockClockwise size={12} color={MINE_TIME} style={{ marginLeft: 3 }} />}
            {isMine && isFailed && (
                <TouchableOpacity onPress={onRetry}>
                    <Text style={[styles.statusText, { color: '#FF8A80', fontWeight: '700' }]}> · Failed · Retry</Text>
                </TouchableOpacity>
            )}
        </View>
    );

    return (
        <>
            {/* Pinned badge + highlight */}
            {isActivePin(msg) && (
                <View style={[styles.pinnedChip, { backgroundColor: isDark ? 'rgba(77,182,172,0.16)' : 'rgba(30,140,129,0.14)' }]}>
                    <PushPin size={10} color={c.primary} weight="fill" />
                    <Text style={[styles.pinnedChipText, { color: isDark ? 'rgba(77,182,172,0.95)' : 'rgba(30,140,129,0.95)' }]}>PINNED</Text>
                </View>
            )}

            {/* Reply preview */}
            {msg.reply_to_id && msg.reply_to && (
                <View style={[styles.replyPreview, {
                    backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
                    borderLeftColor: c.primary,
                }]}>
                    <Text style={[styles.replyName, { color: c.primary }]}>
                        {msg.reply_to.sender?.full_name || 'Reply'}
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        {msg.reply_to.file_url ? (
                            <>
                                <Text style={{ fontSize: 11, marginRight: 4 }}>{msg.reply_to.message_type === 'IMAGE' ? '🖼️' : isPdfFile(msg.reply_to) ? '📄' : '📎'}</Text>
                                <Text style={[styles.replyBody, { color: c.secondary }]} numberOfLines={1}>
                                    {msg.reply_to.message_type === 'IMAGE' ? 'Photo' : isPdfFile(msg.reply_to) ? 'Document' : 'Attachment'}
                                </Text>
                            </>
                        ) : (
                            <Text style={[styles.replyBody, { color: c.secondary }]} numberOfLines={1}>
                                {msg.reply_to.content || 'Message unavailable'}
                            </Text>
                        )}
                    </View>
                </View>
            )}

            {/* File attachment (hidden once the message is deleted) */}
            {hasAttachment && !msg.is_deleted && (
                <View style={{ position: 'relative', marginBottom: showCaption ? 6 : 0, borderRadius: 12, overflow: 'hidden' }}>
                    <TouchableOpacity
                        onPress={() => {
                            if (isFailed || isSending) return;
                            if (msg.message_type === 'IMAGE') onImagePress(msg.file_url!);
                            else onOpenFile();
                        }}
                        activeOpacity={0.85}
                    >
                        {msg.message_type === 'IMAGE' ? (
                            <Image
                                source={{ uri: msg.file_url }}
                                style={[styles.imgAttachment, { opacity: isSending || isFailed ? 0.6 : 1 }]}
                                resizeMode="cover"
                            />
                        ) : (
                            <View style={[styles.fileAttachment, {
                                backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.04)',
                                opacity: isSending || isFailed ? 0.6 : 1
                            }]}>
                                {isPdfFile(msg) ? (
                                    <FilePdf size={18} color="#E0533D" weight="fill" />
                                ) : (
                                    <FileText size={18} color={c.primary} weight="fill" />
                                )}
                                <View style={styles.fileBadgeWrap}>
                                    <Text style={[styles.fileBadge, { color: c.onSurface }]}>{getFileExt(msg)}</Text>
                                </View>
                                {!isSending && !isFailed && (
                                    <TouchableOpacity onPress={onDownload} disabled={!!downloading} hitSlop={8} style={styles.downloadBtn}>
                                        {downloading ? (
                                            <ActivityIndicator size={13} color={c.primary} />
                                        ) : downloaded ? (
                                            <Check size={17} color={c.primary} weight="bold" />
                                        ) : (
                                            <DownloadSimple size={17} color={isDark ? '#fff' : '#000'} weight="bold" />
                                        )}
                                    </TouchableOpacity>
                                )}
                            </View>
                        )}
                    </TouchableOpacity>

                    {/* Download overlay for images */}
                    {msg.message_type === 'IMAGE' && !isSending && !isFailed && (
                        <TouchableOpacity
                            onPress={onDownload}
                            disabled={!!downloading}
                            hitSlop={8}
                            style={[styles.imgDownloadBtn, { backgroundColor: 'rgba(0,0,0,0.45)' }]}
                        >
                            {downloading ? (
                                <ActivityIndicator size={13} color="#fff" />
                            ) : downloaded ? (
                                <Check size={16} color="#fff" weight="bold" />
                            ) : (
                                <DownloadSimple size={16} color="#fff" weight="bold" />
                            )}
                        </TouchableOpacity>
                    )}

                    {(isSending || isFailed) && (
                        <TouchableOpacity
                            style={styles.uploadOverlay}
                            onPress={() => {
                                if (isSending && msg.uploadId) {
                                    onCancelUpload(msg.uploadId);
                                } else if (isFailed) {
                                    onRetry();
                                }
                            }}
                        >
                            <View style={styles.uploadCircle}>
                                {isSending ? (
                                    <>
                                        <ActivityIndicator size="large" color="#fff" style={StyleSheet.absoluteFill} />
                                        <X size={20} color="#fff" weight="bold" />
                                    </>
                                ) : (
                                    <ArrowBendUpLeft size={24} color="#fff" weight="bold" />
                                )}
                            </View>
                        </TouchableOpacity>
                    )}
                </View>
            )}

            {/* Text content (caption without an auto file-name fallback) */}
            {msg.is_deleted ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'flex-start', paddingVertical: 4 }}>
                    <Prohibit size={16} color={isMine ? (isDark ? 'rgba(255,255,255,0.9)' : 'rgba(0,0,0,0.85)') : c.onSurface} style={{ marginRight: 4, alignSelf: 'center' }} />
                    <Text style={[styles.msgText, { color: isMine ? (isDark ? 'rgba(255,255,255,0.9)' : 'rgba(0,0,0,0.85)') : c.onSurface, fontStyle: 'italic', flexShrink: 1 }]}>
                        This message was deleted
                    </Text>
                    <View style={{ marginTop: 2, marginLeft: 'auto', paddingLeft: 12 }}>
                        {renderTimeContent()}
                    </View>
                </View>
            ) : showCaption ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'flex-start' }}>
                    <MessageText
                        text={msg.content}
                        style={[styles.msgText, { color: isMine ? (isDark ? 'rgba(255,255,255,0.9)' : 'rgba(0,0,0,0.85)') : c.onSurface, flexShrink: 1, minWidth: 20 }]}
                        linkColor={isMine ? (isDark ? 'rgba(125,211,252,0.95)' : '#0e7490') : c.primary}
                    />
                    {!hasAttachment && <View style={{ marginTop: 2, marginLeft: 'auto', paddingLeft: 12 }}>{renderTimeContent()}</View>}
                </View>
            ) : null}

            {/* Time + status row for attachment-only / caption-attachment messages */}
            {hasAttachment && !msg.is_deleted && renderTimeContent()}
        </>
    );
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
    root: { flex: 1 },

    // Rounded chat container
    chatContainer: {
        flex: 1,
        marginHorizontal: 12,
        marginTop: 10,
        marginBottom: 0,
        borderRadius: 24,
        overflow: 'hidden',
        borderWidth: 1,
    },

    // Message list
    listContent: { paddingHorizontal: 18, paddingTop: 16, paddingBottom: 88, width: '100%' },
    listHidden: { opacity: 0 },
    msgRow: { flexDirection: 'row', marginBottom: 16, alignItems: 'flex-end' },
    avatarWrap: { marginRight: 6, marginBottom: 2 },

    senderName: { fontSize: 11.5, fontWeight: '700', marginBottom: 3, marginLeft: 4, letterSpacing: 0.2 },

    // Bubbles
    bubble: { paddingHorizontal: 13, paddingVertical: 9, maxWidth: '100%' },
    bubbleMine: {
        borderRadius: 20,
        borderBottomRightRadius: 5,
        borderWidth: 1,
        overflow: 'hidden',
        shadowColor: '#1E8C81',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.20,
        shadowRadius: 8,
        elevation: 4,
    },
    bubbleTheirs: {
        borderRadius: 20,
        borderBottomLeftRadius: 5,
        borderWidth: 1,
        shadowColor: '#1E8C81',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 6,
        elevation: 2,
    },

    // Reply preview inside bubble
    replyPreview: {
        borderLeftWidth: 3,
        borderRadius: 8,
        paddingHorizontal: 8,
        paddingVertical: 5,
        marginBottom: 6,
    },
    replyName: { fontSize: 10.5, fontWeight: '700', marginBottom: 1 },
    replyBody: { fontSize: 11.5 },

    // Text
    msgText: { fontSize: 15, lineHeight: 21, letterSpacing: 0.1 },

    // Attachments
    imgAttachment: { width: 200, height: 140, borderRadius: 12 },
    fileAttachRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    fileAttachment: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10 },
    fileName: { fontSize: 12, flex: 1 },
    fileBadgeWrap: {
        backgroundColor: 'rgba(0,0,0,0.06)',
        borderRadius: 6,
        paddingHorizontal: 6,
        paddingVertical: 2,
    },
    fileBadge: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.5 },
    downloadBtn: { padding: 4, marginLeft: 2 },
    imgDownloadBtn: {
        position: 'absolute',
        top: 6,
        right: 6,
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    pinnedChip: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 100,
        marginBottom: 6,
        gap: 4,
    },
    pinnedChipText: { fontSize: 9.5, fontWeight: '800', letterSpacing: 0.8 },
    uploadOverlay: {
        ...StyleSheet.absoluteFill,
        backgroundColor: 'rgba(0,0,0,0.3)',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 12,
    },
    uploadCircle: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: 'rgba(0,0,0,0.5)',
        alignItems: 'center',
        justifyContent: 'center',
    },

    // Time
    timeRow: { flexDirection: 'row', alignItems: 'center', marginTop: 5, alignSelf: 'flex-end', gap: 2, flexWrap: 'nowrap' },
    timeText: { fontSize: 10.5, fontWeight: '500' },
    editedTag: { fontSize: 9.5, marginRight: 3, fontStyle: 'italic' },
    statusText: { fontSize: 10.5 },

    // Date separator
    dateSepRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 14, paddingHorizontal: 4 },
    dateSepLine: { flex: 1, height: 1 },
    dateSepBadge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 100, marginHorizontal: 10 },
    dateSepText: { fontSize: 11.5, fontWeight: '600', letterSpacing: 0.3 },

    // Empty state
    emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.xl },
    emptyBubble: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: spacing.xl,
        paddingVertical: spacing.lg,
        borderRadius: 20,
        borderWidth: 1,
        maxWidth: 320,
    },
    emptyTitle: { fontSize: 17, fontWeight: '700', marginBottom: 4 },
    emptySubtitle: { fontSize: 13 },

    // Banners (reply / edit / file)
    banner: {
        flexDirection: 'row', alignItems: 'center',
        marginHorizontal: 12, marginBottom: 6,
        paddingHorizontal: 14, paddingVertical: 10,
        borderRadius: 14, borderLeftWidth: 3,
    },
    bannerTitle: { fontSize: 12, fontWeight: '700', marginBottom: 2 },
    bannerBody: { fontSize: 12 },
    bannerClose: { padding: 6, marginLeft: 8 },
    bannerAccentBar: { width: 3, alignSelf: 'stretch', borderRadius: 2, backgroundColor: 'transparent' },

    // Reply preview — clean floating pill matching the WhatsApp Web composer
    replyField: {
        flexDirection: 'row', alignItems: 'center', gap: 10,
        marginHorizontal: 12,
        paddingHorizontal: 14, paddingVertical: 9,
        borderRadius: 18, borderWidth: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 2,
    },
    replyFieldName: { fontSize: 12.5, fontWeight: '700', marginBottom: 1 },
    replyFieldPreview: { fontSize: 12.5 },
    replyFieldThumb: { width: 30, height: 30, borderRadius: 8 },
    replyFieldClose: {
        width: 24, height: 24, borderRadius: 12,
        alignItems: 'center', justifyContent: 'center',
    },
    editBadge: {
        width: 28, height: 28, borderRadius: 10,
        alignItems: 'center', justifyContent: 'center',
    },
    bannerOverlay: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: '100%',
        paddingBottom: 8,
    },

    // Search
    searchBar: {
        flexDirection: 'row', alignItems: 'center', gap: 8,
        margin: 10, paddingHorizontal: 14, paddingVertical: 8,
        borderRadius: 16, overflow: 'hidden',
        borderWidth: 1,
    },
    searchInput: {
        flex: 1, fontSize: 14, paddingVertical: 2,
    },
    searchClose: { padding: 4 },
    searchResults: {
        marginHorizontal: 10, marginBottom: 4, maxHeight: 190,
        borderRadius: 14, borderWidth: 1, overflow: 'hidden', paddingHorizontal: 14, paddingTop: 8,
    },
    searchCount: { fontSize: 11, fontWeight: '600', marginBottom: 6 },
    searchResultRow: { paddingVertical: 7, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(0,0,0,0.05)' },
    searchResultText: { fontSize: 13 },

    // Input bar — WhatsApp Web sleek tube-shaped floating pill composer
    inputBar: {
        marginHorizontal: 12,
        borderRadius: 28,
        borderWidth: 1,
        marginTop: 10,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
        elevation: 3,
    },
    inputRow: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        paddingHorizontal: 12, paddingVertical: 7,
        minHeight: 54,
    },
    iconBtn: {
        width: 40, height: 40,
        borderRadius: 20,
        alignItems: 'center', justifyContent: 'center',
    },
    inputWrap: {
        flex: 1, flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: 10, paddingVertical: 4,
        minHeight: 38,
    },
    input: {
        flex: 1, fontSize: 15.5,
        minHeight: 24,
        maxHeight: 130, paddingTop: 0, paddingBottom: 0,
        ...Platform.select({
            android: { textAlignVertical: 'center' },
            ios: { lineHeight: 22 },
            web: { display: 'flex', alignItems: 'center', lineHeight: '22px' } as any,
        }),
    },
    sendBtn: {
        width: 40, height: 40, borderRadius: 20,
        alignItems: 'center', justifyContent: 'center',
        marginLeft: 4,
    },

    // Image modal
    imgModal: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center', alignItems: 'center' },
    imgModalImg: { width: '92%', height: '72%', borderRadius: 16 },

    // In-app PDF viewer
    docViewerHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: 50,
        paddingBottom: 12,
        paddingHorizontal: 16,
    },
    docViewerTitle: { color: '#fff', fontSize: 17, fontWeight: '700' },
    docViewerClose: {
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: 'rgba(255,255,255,0.1)',
        alignItems: 'center',
        justifyContent: 'center',
    },

    // New messages jump pill
    newMsgPill: {
        position: 'absolute',
        bottom: 86,
        alignSelf: 'center',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 100,
        elevation: 6,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
    },
    newMsgPillText: { color: '#fff', fontSize: 12.5, fontWeight: '700' },

    // Floating pinned-message card (WhatsApp style)
    pinnedCard: {
        position: 'absolute',
        top: 10,
        left: 12,
        right: 12,
        zIndex: 20,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 9,
        borderRadius: 13,
        borderWidth: 1,
        elevation: 6,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 10,
    },
    pinnedCardLabel: {
        fontSize: 11,
        fontWeight: '700',
        textTransform: 'uppercase',
        letterSpacing: 0.4,
    },
    pinnedCardText: { fontSize: 13, marginTop: 1 },

    // Forward modal
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.4)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    forwardModal: {
        alignSelf: 'stretch',
        borderRadius: 20,
        overflow: 'hidden',
        borderWidth: 1,
    },
    forwardTitle: {
        fontSize: 16,
        fontWeight: '700',
        paddingTop: 18,
        paddingBottom: 14,
        paddingHorizontal: 18,
        borderBottomWidth: 1,
    },
    forwardClassRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 18,
        paddingVertical: 14,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    readerAvatar: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    forwardCancelBtn: {
        alignItems: 'center',
        paddingVertical: 14,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
});