import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
    View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput,
    RefreshControl, Platform, ScrollView, useWindowDimensions, Pressable, Animated, LayoutAnimation, UIManager, ViewStyle
} from 'react-native';
import Reanimated, { useSharedValue, useAnimatedStyle, withSpring, withTiming, withSequence } from 'react-native-reanimated';
import { useTheme } from '../../theme/ThemeContext';
import { useFocusEffect } from '@react-navigation/native';
import { useNeuColors } from '../../theme/neuTheme';
import { useUIStore } from '../../stores/uiStore';
import { useAuthStore } from '../../stores/authStore';
import { useNotificationStore } from '../../stores/notificationStore';
import { classService } from '../../services/dataService';
import { EmptyView, EmptyCTAButton } from '../../components/ui/StateViews';
import { ModernLoader } from '../../components/ui/ModernLoader';
import { ClassCard } from '../../components/ui/ClassCard';
import { SelauraAvatar } from '../../components/ui/SelauraAvatar';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { NoDataIllustration } from '../../components/ui/NoDataIllustration';

import { spacing } from '../../theme/tokens';
import { Class } from '../../types';
import {
    Plus, MagnifyingGlass, Faders, Info, X, Trash, CaretRight, CaretDown,
    UsersThree, Copy, Bell, ArrowsDownUp
} from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';
import * as Clipboard from 'expo-clipboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFloatingTabBarSpace } from '../../components/ui/NeuTabBar';
import { useTypewriter } from '../../hooks/useTypewriter';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { usePagerResize } from '../../hooks/usePagerResize';
import { useWebTrackpadSwipe } from '../../hooks/useWebTrackpadSwipe';
import { RealtimeDateBadge } from '../../components/ui/RealtimeDateBadge';
import { formatRelativeTime, formatLastUpdated } from '../../utils/dateUtils';
import { getSubjectMonogram, getMonogramPalette } from './TeacherDashboardScreen';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental && !(global as any).nativeFabricUIManager) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
}

const WEB_INPUT_RESET = Platform.OS === 'web'
    ? ({
        outlineStyle: 'none',
        outlineWidth: 0,
        outlineColor: 'transparent',
        boxShadow: 'none',
        backgroundColor: 'transparent',
    } as any)
    : undefined;

const AnimatedPeriodPills = ({
    periods,
    activePeriod,
    onSelectPeriod,
    c,
    isDark,
    style,
}: {
    periods: string[];
    activePeriod: string;
    onSelectPeriod: (p: string) => void;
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
        updateIndicator(activePeriod, true);
    }, [activePeriod, updateIndicator]);

    const handlePillLayout = (id: string, layout: { x: number; width: number }) => {
        pillLayouts.current[id] = layout;
        if (id === activePeriod) {
            updateIndicator(id, false);
        }
    };

    const animatedIndicatorStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: indicatorX.value }, { scale: indicatorScale.value }],
        width: indicatorW.value,
        opacity: isReady.value,
    }));

    return (
        <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ alignItems: 'center' }}
            style={[{ flexGrow: 0 }, style]}
        >
            <View
                style={[
                    styles.desktopFilterPills,
                    {
                        backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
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
                {periods.map((p) => {
                    const active = activePeriod === p;
                    return (
                        <TouchableOpacity
                            key={p}
                            activeOpacity={0.8}
                            onLayout={(e) => handlePillLayout(p, e.nativeEvent.layout)}
                            onPress={() => {
                                if (p !== activePeriod) {
                                    onSelectPeriod(p);
                                }
                            }}
                            style={[
                                styles.desktopFilterBtn,
                                {
                                    backgroundColor: 'transparent',
                                    borderColor: 'transparent',
                                    zIndex: 1,
                                },
                            ]}
                        >
                            <Text
                                style={[
                                    styles.desktopFilterBtnText,
                                    {
                                        color: active ? '#FFFFFF' : c.onSurfaceVariant,
                                        fontFamily: active ? 'Outfit-Bold' : 'Outfit-Medium',
                                        fontWeight: active ? '700' : '500',
                                    },
                                ]}
                            >
                                {p}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>
        </ScrollView>
    );
};

export const ClassesListScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const insets = useSafeAreaInsets();
    const tabBarSpace = useFloatingTabBarSpace();
    const { isDesktop } = useResponsiveLayout();
    const { showAlert } = useUIStore();
    const user = useAuthStore((s) => s.user);
    const unreadCount = useNotificationStore((s) => s.unreadCount);

    const [classes, setClasses] = useState<Class[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [showFilter, setShowFilter] = useState(false);
    const searchInputRef = useRef<TextInput>(null);
    const [activePeriod, setActivePeriod] = useState<string>('All');
    
    const [deleteTarget, setDeleteTarget] = useState<Class | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [sortMode, setSortMode] = useState<'recent' | 'name'>('recent');
    const fadeAnim = useRef(new Animated.Value(0)).current;

    const { width: windowWidth } = useWindowDimensions();
    const [pageWidth, setPageWidth] = useState(0);
    const scrollViewRef = useRef<ScrollView>(null);
    const isProgrammaticScroll = useRef(false);

    const searchPlaceholder = useTypewriter([
        'Search classes...',
        'Find subjects...',
        'Filter by year...',
        'Find subject or class...'
    ], 50, 30, 2000);

    useEffect(() => {
        if (showFilter) {
            setTimeout(() => {
                searchInputRef.current?.focus();
            }, 100);
        }
    }, [showFilter]);

    useEffect(() => {
        Animated.timing(fadeAnim, {
            toValue: showFilter ? 1 : 0,
            duration: 250,
            useNativeDriver: Platform.OS !== 'web',
        }).start();
    }, [showFilter]);

    const periods = useMemo(() => {
        const set = new Set<string>();
        classes.forEach(cls => {
            const rawYear = String((cls.subjects as any)?.year || '');
            const rawSem = (cls.subjects as any)?.semester;

            let period = '';
            if (rawYear && rawSem) period = `${rawYear} • Sem ${rawSem}`;
            else if (rawYear) period = `${rawYear}`;
            else if (rawSem) period = `Semester ${rawSem}`;

            if (period) set.add(period);
        });

        const sorted = Array.from(set).sort();
        return ['All', ...sorted];
    }, [classes]);

    const activeIndex = Math.max(0, periods.indexOf(activePeriod));
    const pagerResizing = usePagerResize(scrollViewRef, pageWidth, activeIndex);

    useEffect(() => {
        if (periods.length > 0 && !periods.includes(activePeriod)) {
            setActivePeriod('All');
        }
    }, [periods, activePeriod]);

    const handleSelectPeriod = useCallback((p: string) => {
        setActivePeriod(p);
        const idx = periods.indexOf(p);
        if (idx !== -1 && scrollViewRef.current && pageWidth > 0) {
            isProgrammaticScroll.current = true;
            scrollViewRef.current.scrollTo({ x: idx * pageWidth, animated: true });
            setTimeout(() => {
                isProgrammaticScroll.current = false;
            }, 350);
        }
    }, [periods, pageWidth]);

    useWebTrackpadSwipe(
        periods,
        activePeriod,
        handleSelectPeriod,
        true
    );

    const getFilteredForPeriod = useCallback((p: string) => {
        let result = classes;
        if (search.trim()) {
            const q = search.toLowerCase();
            result = result.filter(cls => {
                const name = cls.subjects?.class_name || cls.subjects?.name || cls.name || '';
                return name.toLowerCase().includes(q);
            });
        }
        if (p !== 'All') {
            result = result.filter(cls => {
                const rawYear = String((cls.subjects as any)?.year || '');
                const rawSem = (cls.subjects as any)?.semester;
                let period = '';
                if (rawYear && rawSem) period = `${rawYear} • Sem ${rawSem}`;
                else if (rawYear) period = `${rawYear}`;
                else if (rawSem) period = `Semester ${rawSem}`;
                return period === p;
            });
        }
        if (sortMode === 'recent') {
            result = [...result].sort((a, b) => {
                const ta = new Date(a.subjects?.updated_at || a.updated_at || 0).getTime();
                const tb = new Date(b.subjects?.updated_at || b.updated_at || 0).getTime();
                return tb - ta;
            });
        } else {
            result = [...result].sort((a, b) => {
                const na = a.subjects?.class_name || a.subjects?.name || a.name || '';
                const nb = b.subjects?.class_name || b.subjects?.name || b.name || '';
                return na.localeCompare(nb);
            });
        }
        return result;
    }, [classes, search, sortMode]);

    const fetchClasses = useCallback(async () => {
        try {
            setError('');
            const data = await classService.listForTeacher();
            setClasses(data || []);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to load classes');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    // useFocusEffect also fires on mount, so no separate mount effect is needed
    // (that combination made the list fetch itself twice on every open).
    useFocusEffect(useCallback(() => { fetchClasses(); }, [fetchClasses]));

    const onRefresh = () => { setRefreshing(true); fetchClasses(); };

    const handleDeleteClass = (cls: Class) => {
        setDeleteTarget(cls);
    };

    const doDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); } catch { }
            await classService.delete(deleteTarget.subject_id || deleteTarget.subjects?.id || deleteTarget.id);
            setClasses(prev => prev.filter(c => c.id !== deleteTarget.id));
            setDeleteTarget(null);
            showAlert('Class deleted successfully', 'success');
        } catch (e: any) {
            const msg = e?.response?.data?.message || 'Failed to delete class';
            showAlert(msg, 'error');
        } finally {
            setDeleting(false);
        }
    };

    const handleCopyCode = async (inviteCode: string) => {
        if (!inviteCode) return;
        try {
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            await Clipboard.setStringAsync(inviteCode);
            showAlert(`Invite code "${inviteCode}" copied to clipboard!`, 'success');
        } catch {
            showAlert('Failed to copy invite code', 'error');
        }
    };

    const renderClassCard = useCallback((item: Class) => {
        const className = item.subjects?.class_name || item.subjects?.name || item.name || 'Untitled Class';
        const studentCount = item._count?.students || (item as any).students_count || (item as any).enrollment_count || 0;
        const neutralTagBg = isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9';
        const rawYear = String((item.subjects as any)?.year || '');
        const rawSem = (item.subjects as any)?.semester;
        const period = rawYear && rawSem ? `${rawYear} • Semester ${rawSem}` : rawYear || (rawSem ? `Semester ${rawSem}` : '');

        const monogram = getSubjectMonogram(className);
        const palette = getMonogramPalette(className);

        const handleOpenClass = () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            navigation.navigate('ClassView', {
                classId: item.subject_id || item.subjects?.id || item.id,
                className,
            });
        };

        return (
            <TouchableOpacity
                key={item.id}
                activeOpacity={0.78}
                onPress={handleOpenClass}
                accessibilityRole="button"
                accessibilityLabel={`Open class ${className}`}
                style={[
                    styles.softIslandRow,
                    !isDesktop && styles.softIslandRowMobile,
                    {
                        backgroundColor: isDark ? c.surface : '#FFFFFF',
                        borderColor: c.outlineVariant,
                    },
                ]}
            >
                <View style={[styles.islandInner, !isDesktop && styles.islandInnerMobile]}>
                    {/* Col 1: Identity */}
                    <View style={styles.islandIdentityCol}>
                        <View style={[styles.monogramBadge, { backgroundColor: palette.bg, borderColor: palette.border }]}>
                            <Text style={[styles.monogramText, { color: palette.text }]}>{monogram}</Text>
                        </View>

                        <View style={styles.islandDetailsCol}>
                            <View style={styles.islandTitleWrap}>
                                <Text style={[styles.islandTitle, { color: c.onSurface }]} numberOfLines={1}>
                                    {className}
                                </Text>
                                {item.section ? (
                                    <View style={[styles.inlineBadge, { backgroundColor: isDark ? 'rgba(30,140,129,0.18)' : 'rgba(30,140,129,0.1)' }]}>
                                        <Text style={[styles.inlineBadgeText, { color: c.primary, fontWeight: '700' }]}>
                                            Sec {item.section}
                                        </Text>
                                    </View>
                                ) : null}
                            </View>

                            <Text style={[styles.islandSubtext, { color: c.onSurfaceVariant }]} numberOfLines={1}>
                                {(item.subjects as any)?.description || 'Class curriculum, subject syllabus & assessments'}
                            </Text>
                        </View>
                    </View>

                    {/* Col 2: Focus / Period Chip (Desktop) */}
                    {isDesktop && (
                        <View style={styles.islandFocusCol}>
                            {period ? (
                                <View style={[styles.topicFocusChip, { backgroundColor: isDark ? 'rgba(30,140,129,0.12)' : 'rgba(30,140,129,0.08)', borderColor: isDark ? 'rgba(30,140,129,0.25)' : 'rgba(30,140,129,0.2)' }]}>
                                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.primary }} />
                                    <Text style={[styles.topicFocusUnit, { color: c.primary }]}>{period}</Text>
                                </View>
                            ) : (
                                <View style={[styles.topicFocusChip, { backgroundColor: neutralTagBg, borderColor: c.outlineVariant }]}>
                                    <Text style={[styles.topicFocusTopic, { color: c.onSurfaceVariant }]} numberOfLines={1}>
                                        Full Semester Active
                                    </Text>
                                </View>
                            )}
                        </View>
                    )}

                    {/* Col 3: Metrics & Meta */}
                    <View style={[styles.islandMetaCol, !isDesktop && { marginTop: 6 }]}>
                        <View style={styles.islandMetaItem}>
                            <UsersThree size={15} color={c.onSurfaceVariant} weight="regular" />
                            <Text style={[styles.islandMetaText, { color: c.onSurfaceVariant }]}>
                                {studentCount} {studentCount === 1 ? 'student' : 'students'}
                            </Text>
                        </View>

                        {item.invite_code ? (
                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={(e) => {
                                    (e as any)?.stopPropagation?.();
                                    handleCopyCode(item.invite_code || '');
                                }}
                                style={[styles.statusChip, { backgroundColor: neutralTagBg, borderColor: c.outlineVariant }]}
                            >
                                <Copy size={13} color={c.primary} />
                                <Text style={[styles.statusChipText, { color: c.primary }]}>
                                    Code: {item.invite_code}
                                </Text>
                            </TouchableOpacity>
                        ) : null}
                    </View>

                    {/* Col 4: Trailing Caret */}
                    <View style={styles.islandChevronCol}>
                        <CaretRight size={18} color={c.onSurfaceVariant} weight="bold" />
                    </View>
                </View>
            </TouchableOpacity>
        );
    }, [c, isDark, navigation, handleCopyCode, isDesktop]);

    const activeColor = isDark ? '#4DB6AC' : '#1E8C81';
    const displayName = user?.full_name || 'Teacher';
    const roleLabel = 'Teacher';
    const headerSurface = isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF';
    const headerBorder = c.outlineVariant;

    return (
        <View style={[styles.container, { backgroundColor: c.bg }]}>
            <View style={{ flex: 1, overflow: 'hidden' }}>
                {/* ─── DESKTOP HEADER (Image 2 Top Bar) ─── */}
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
                                        Selaura
                                    </Text>
                                    <CaretRight size={10} color={c.onSurfaceVariant} weight="bold" />
                                    <Text style={[styles.desktopBreadcrumbText, { color: c.primary, fontFamily: 'Outfit-Bold' }]}>
                                        Classes
                                    </Text>
                                </View>

                                <View style={styles.desktopHeaderActions}>
                                    <RealtimeDateBadge variant="pill" showTime showLiveDot />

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
                                        <SelauraAvatar index={user?.avatar ?? 1} size={32} />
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

                {/* ─── MOBILE HEADER (Clean, No Image Banner) ─── */}
                {!isDesktop && (
                    <View style={[styles.mobileHeaderWrap, { paddingTop: insets.top + spacing.md }]}>
                        <View style={styles.mobileTopRow}>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.mobileTitle, { color: c.onSurface }]}>Classes</Text>
                                <Text style={[styles.mobileSubtitle, { color: isDark ? c.onSurfaceVariant : '#64748B' }]}>
                                    {classes.length} {classes.length === 1 ? 'classroom' : 'classrooms'} managed
                                </Text>
                            </View>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => navigation.navigate('CreateClass')}
                                style={[styles.mobileAddBtn, { backgroundColor: c.primary }]}
                            >
                                <Plus size={20} color="#FFFFFF" weight="bold" />
                            </TouchableOpacity>
                        </View>
                        {periods.length > 1 && (
                            <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, paddingTop: 6 }}>
                                <AnimatedPeriodPills
                                    periods={periods}
                                    activePeriod={activePeriod}
                                    onSelectPeriod={handleSelectPeriod}
                                    c={c}
                                    isDark={isDark}
                                    style={{ alignSelf: 'flex-start' }}
                                />
                            </View>
                        )}
                    </View>
                )}

                {/* ─── DESKTOP TOOLBAR (Image 2) ─── */}
                {isDesktop && (
                    <View style={styles.desktopListHeaderWrap}>
                        <View style={styles.desktopPageHeaderRow}>
                            <View style={styles.desktopTitleRow}>
                                <Text style={[styles.desktopTitle, { color: c.onSurface }]}>Classes</Text>
                                <View
                                    style={[
                                        styles.desktopMetaPill,
                                        { backgroundColor: headerSurface, borderColor: headerBorder },
                                    ]}
                                >
                                    <Text style={[styles.desktopMetaPillText, { color: c.onSurfaceVariant }]}>
                                        {classes.length} Total
                                    </Text>
                                    <View style={[styles.desktopMetaDot, { backgroundColor: c.outlineVariant }]} />
                                    <Text style={[styles.desktopMetaPillText, { color: c.primary }]}>
                                        Active Classrooms
                                    </Text>
                                </View>
                            </View>

                            <TouchableOpacity
                                accessibilityLabel="Create Class"
                                activeOpacity={0.9}
                                onPress={() => navigation.navigate('CreateClass')}
                                style={[styles.desktopCreateBtn, { backgroundColor: c.primary }]}
                            >
                                <Plus size={16} color={c.onPrimary} weight="bold" />
                                <Text style={[styles.desktopCreateText, { color: c.onPrimary }]}>
                                    Create Class
                                </Text>
                            </TouchableOpacity>
                        </View>

                        <View style={styles.desktopToolbar}>
                            <AnimatedPeriodPills
                                periods={periods}
                                activePeriod={activePeriod}
                                onSelectPeriod={handleSelectPeriod}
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
                                        value={search}
                                        onChangeText={setSearch}
                                        placeholder="Search classes..."
                                        placeholderTextColor={c.onSurfaceVariant}
                                        style={[styles.desktopSearchInput, WEB_INPUT_RESET, { color: c.onSurface }]}
                                    />
                                    {search.length > 0 && (
                                        <TouchableOpacity activeOpacity={0.7} onPress={() => setSearch('')}>
                                            <X size={14} color={c.onSurfaceVariant} weight="bold" />
                                        </TouchableOpacity>
                                    )}
                                </View>

                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={() => setSortMode(sortMode === 'recent' ? 'name' : 'recent')}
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
                                        Sort: {sortMode === 'recent' ? 'Recent' : 'A-Z'}
                                    </Text>
                                    <CaretDown size={11} color={c.onSurfaceVariant} weight="bold" />
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                )}

                {/* ─── CONTENT (Slider Pager Pages) ─── */}
                {loading ? (
                    <ModernLoader type="skeleton-list" />
                ) : (
                    <View
                        style={{ flex: 1, overflow: 'hidden' }}
                        onLayout={(e) => {
                            const w = e.nativeEvent.layout.width;
                            if (w > 0 && Math.abs(w - pageWidth) > 1) {
                                setPageWidth(w);
                            }
                        }}
                    >
                        <ScrollView
                            ref={scrollViewRef}
                            horizontal
                            pagingEnabled
                            showsHorizontalScrollIndicator={false}
                            style={{ flex: 1 }}
                            scrollEventThrottle={16}
                            decelerationRate="fast"
                            onScroll={(e) => {
                                if (isProgrammaticScroll.current || pagerResizing.current || pageWidth <= 0) return;
                                const index = Math.round(e.nativeEvent.contentOffset.x / pageWidth);
                                const newPeriod = periods[index];
                                if (newPeriod && activePeriod !== newPeriod) {
                                    setActivePeriod(newPeriod);
                                }
                            }}
                        >
                            {periods.map((p) => {
                                const periodClasses = getFilteredForPeriod(p);
                                return (
                                    <View key={p} style={{ width: pageWidth || windowWidth, flex: 1 }}>
                                        {isDesktop ? (
                                            <ScrollView
                                                contentContainerStyle={[
                                                    {
                                                        paddingBottom: tabBarSpace.bottom + spacing.xl,
                                                        paddingHorizontal: spacing['2xl'],
                                                        paddingTop: spacing.sm,
                                                    },
                                                    periodClasses.length === 0 && {
                                                        flexGrow: 1,
                                                        justifyContent: 'center',
                                                        alignItems: 'center',
                                                        minHeight: '80%',
                                                    },
                                                ]}
                                                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />}
                                                showsVerticalScrollIndicator={false}
                                            >
                                                {periodClasses.length === 0 ? (
                                                    <View style={[styles.emptyCard, { borderColor: c.outlineVariant }]}>
                                                        <NoDataIllustration width={340} height={227} style={{ marginBottom: spacing.xs }} />
                                                        <Text style={[styles.emptyCardTitle, { color: c.onSurface }]}>No classes found</Text>
                                                        <Text style={[styles.emptyCardMessage, { color: c.onSurfaceVariant }]}>
                                                            {search ? 'Try adjusting your search query or filters.' : 'Create your first class to get started.'}
                                                        </Text>
                                                        <TouchableOpacity
                                                            activeOpacity={0.85}
                                                            onPress={() => navigation.navigate('CreateClass')}
                                                            style={[styles.emptyCreateBtn, { backgroundColor: c.primary }]}
                                                        >
                                                            <Plus size={16} color={c.onPrimary} weight="bold" />
                                                            <Text style={[styles.emptyCreateBtnText, { color: c.onPrimary }]}>Create Class</Text>
                                                        </TouchableOpacity>
                                                    </View>
                                                ) : (
                                                    periodClasses.map(renderClassCard)
                                                )}
                                            </ScrollView>
                                        ) : (
                                            <FlatList
                                                data={periodClasses}
                                                keyExtractor={(item) => item.id}
                                                renderItem={({ item }) => {
                                                    const className = item.subjects?.class_name || item.subjects?.name || item.name || 'Untitled Class';
                                                    return (
                                                        <View style={{ paddingHorizontal: spacing.lg }}>
                                                            <ClassCard
                                                                item={item}
                                                                onPress={() => {
                                                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                                                    navigation.navigate('ClassView', {
                                                                        classId: item.subject_id || item.subjects?.id || item.id,
                                                                        className,
                                                                    });
                                                                }}
                                                                onLongPress={() => handleDeleteClass(item)}
                                                                showMeta
                                                            />
                                                        </View>
                                                    );
                                                }}
                                                contentContainerStyle={[
                                                    { paddingBottom: tabBarSpace.bottom + spacing.xl, paddingTop: spacing.md },
                                                    periodClasses.length === 0 && { flexGrow: 1, justifyContent: 'center' },
                                                ]}
                                                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={activeColor} />}
                                                showsVerticalScrollIndicator={false}
                                                ListEmptyComponent={
                                                    <EmptyView
                                                        title="No classes found"
                                                        message={search ? 'No classes match your search query.' : 'Create your first class to get started.'}
                                                        action={
                                                            <EmptyCTAButton
                                                                title="Create Class"
                                                                icon={<Plus size={20} color="#fff" weight="bold" />}
                                                                onPress={() => navigation.navigate('CreateClass')}
                                                            />
                                                        }
                                                    />
                                                }
                                            />
                                        )}
                                    </View>
                                );
                            })}
                        </ScrollView>
                    </View>
                )}
            </View>

            {/* Delete Confirmation Modal */}
            <ConfirmModal
                visible={!!deleteTarget}
                title="Delete Class"
                description={`Are you sure you want to delete "${deleteTarget?.subjects?.class_name || deleteTarget?.name || 'this class'}"? This cannot be undone.`}
                confirmLabel={deleting ? 'Deleting...' : 'Delete'}
                destructive={true}
                onConfirm={doDelete}
                onCancel={() => setDeleteTarget(null)}
            />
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
    desktopBreadcrumbRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 8,
    },
    desktopBreadcrumbText: {
        fontSize: 13.5,
        fontFamily: 'Outfit-Medium',
        letterSpacing: 0.2,
    },
    desktopHeaderActions: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 10,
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
    desktopListHeaderWrap: {
        paddingHorizontal: spacing['2xl'],
        paddingTop: 20,
    },
    desktopPageHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: spacing.lg,
        marginBottom: 18,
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
        padding: 4,
        borderRadius: 999,
        borderWidth: 1,
    },
    desktopFilterBtn: {
        paddingHorizontal: 16,
        paddingVertical: 7,
        borderRadius: 999,
        alignItems: 'center',
        justifyContent: 'center',
    },
    desktopFilterBtnText: {
        fontSize: 12,
    },
    periodPill: {
        paddingHorizontal: 13,
        paddingVertical: 7,
        borderRadius: 999,
        borderWidth: 1,
    },
    periodPillText: {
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
    softIslandRow: {
        borderRadius: 16,
        borderWidth: 1,
        marginBottom: 12,
        overflow: 'hidden',
    },
    softIslandRowMobile: {
        borderRadius: 14,
        marginBottom: 10,
    },
    islandInner: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.xl,
        paddingVertical: 14,
        gap: spacing.lg,
    },
    islandInnerMobile: {
        flexDirection: 'column',
        alignItems: 'stretch',
        paddingHorizontal: spacing.md,
        paddingVertical: 12,
        gap: 10,
    },
    islandIdentityCol: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        flex: 1,
        minWidth: 180,
    },
    monogramBadge: {
        width: 44,
        height: 44,
        borderRadius: 12,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    monogramText: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.5,
    },
    islandDetailsCol: {
        flex: 1,
        minWidth: 0,
        justifyContent: 'center',
    },
    islandTitleWrap: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    islandTitle: {
        fontSize: 16.5,
        fontFamily: 'Outfit-Bold',
        lineHeight: 22,
    },
    islandSubtext: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Regular',
        marginTop: 2,
    },
    islandFocusCol: {
        flex: 1.3,
        minWidth: 220,
        justifyContent: 'center',
        paddingHorizontal: spacing.sm,
    },
    topicFocusChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 10,
        borderWidth: 1,
    },
    topicFocusUnit: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.3,
    },
    topicFocusTopic: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
        flex: 1,
    },
    islandMetaCol: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
    },
    islandMetaItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    islandMetaText: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
    },
    statusChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 4.5,
        borderRadius: 999,
        borderWidth: 1,
    },
    statusChipText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    islandActionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 18,
        paddingVertical: 10,
        borderRadius: 11,
        borderWidth: 1,
    },
    islandActionText: {
        fontSize: 13.5,
        fontFamily: 'Outfit-Bold',
    },
    inlineBadge: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 6,
    },
    inlineBadgeText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
    },
    desktopCard: {
        overflow: 'hidden',
    },
    desktopCardInner: {
        paddingHorizontal: spacing['2xl'],
        paddingVertical: spacing.lg,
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
    desktopCardTitle: {
        fontSize: 19,
        fontFamily: 'Outfit-Bold',
        lineHeight: 25,
        marginBottom: 6,
    },
    desktopCardDesc: {
        fontSize: 14.5,
        fontFamily: 'Outfit-Regular',
        lineHeight: 21,
        marginBottom: spacing.md,
    },
    desktopMetaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: spacing.lg,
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
    islandChevronCol: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingLeft: spacing.sm,
    },
    desktopActionsCol: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        alignSelf: 'center',
    },
    desktopActionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 18,
        paddingVertical: 10.5,
        borderRadius: 12,
        borderWidth: 1,
    },
    desktopActionText: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    desktopDeleteBtn: {
        width: 36,
        height: 36,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },
    mobileHeaderWrap: {
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.md,
        paddingBottom: spacing.sm,
    },
    mobileTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    mobileTitle: {
        fontSize: 24,
        fontFamily: 'Outfit-Bold',
    },
    mobileSubtitle: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
        marginTop: 2,
    },
    mobileAddBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
    },
    emptyCard: {
        padding: spacing['3xl'],
        alignItems: 'center',
        justifyContent: 'center',
        marginHorizontal: spacing.xl,
        marginVertical: 'auto',
        borderRadius: 24,
        borderWidth: 1,
        borderStyle: 'dashed',
        gap: spacing.md,
        width: '100%',
        maxWidth: 680,
        alignSelf: 'center',
    },
    emptyCardTitle: {
        fontSize: 18,
        fontFamily: 'Outfit-Bold',
    },
    emptyCardMessage: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
        textAlign: 'center',
    },
    emptyCreateBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 999,
        marginTop: spacing.md,
    },
    emptyCreateBtnText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
});
