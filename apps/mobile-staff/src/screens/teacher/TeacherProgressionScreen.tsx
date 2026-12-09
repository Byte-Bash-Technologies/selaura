import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Platform,
  Modal,
} from 'react-native';
import Reanimated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withSequence,
} from 'react-native-reanimated';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors } from '../../theme/neuTheme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing } from '../../theme/tokens';
import {
  Fire,
  WarningCircle,
  Medal,
  Users,
  TrendUp,
  ArrowLeft,
  CaretRight,
  CaretLeft,
  CaretDown,
  CheckCircle,
  Bell,
  GraduationCap,
  X,
  Sparkle,
  ChartBar,
} from 'phosphor-react-native';
import { progressionService, classService } from '../../services/dataService';
import { TeacherClassOverview } from '../../types';
import { SelauraAvatar, STUDENT_AVATAR_COUNT } from '../../components/ui/SelauraAvatar';
import * as Haptics from 'expo-haptics';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { StandaloneWebSidebar, WEB_CONTENT_OFFSET } from '../../components/nav/WebSidebar';
import { useAuthStore } from '../../stores/authStore';
import { useNotificationStore } from '../../stores/notificationStore';
import { RealtimeDateBadge } from '../../components/ui/RealtimeDateBadge';
import { ModernLoader } from '../../components/ui/ModernLoader';

type ProgressionTabKey = 'xp' | 'leaderboard' | 'attention';

interface TabItem {
  key: ProgressionTabKey;
  label: string;
  icon: any;
}

const PROGRESSION_TABS: TabItem[] = [
  { key: 'xp', label: 'XP & Streaks', icon: Fire },
  { key: 'leaderboard', label: 'Leaderboard', icon: Medal },
  { key: 'attention', label: 'Needs Attention', icon: WarningCircle },
];

// ─── Clean Underline Menubar (Matching Desktop Modules Style) ────────────────
interface ProgressionMenubarProps {
  activeTab: ProgressionTabKey;
  onSelectTab: (tab: ProgressionTabKey) => void;
  isDark: boolean;
  c: any;
  needsAttentionCount?: number;
}

const ProgressionMenubar: React.FC<ProgressionMenubarProps> = ({
  activeTab,
  onSelectTab,
  isDark,
  c,
  needsAttentionCount = 0,
}) => {
  const [trackWidth, setTrackWidth] = useState(620);
  const tabWidth = trackWidth > 0 ? trackWidth / PROGRESSION_TABS.length : 206;

  const isFirstMount = useRef(true);
  const indicatorOffset = useSharedValue(0);
  const stretchAnim = useSharedValue(1);

  const activeIndex = Math.max(
    0,
    PROGRESSION_TABS.findIndex((t) => t.key === activeTab),
  );

  useEffect(() => {
    if (tabWidth > 0) {
      const targetX = activeIndex * tabWidth;
      if (isFirstMount.current) {
        indicatorOffset.value = targetX;
        isFirstMount.current = false;
      } else {
        indicatorOffset.value = withSpring(targetX, {
          damping: 14,
          stiffness: 140,
          mass: 0.7,
        });
        stretchAnim.value = withSequence(
          withTiming(1.28, { duration: 110 }),
          withSpring(1, { damping: 9, stiffness: 160, mass: 0.6 }),
        );
      }
    }
  }, [activeIndex, tabWidth]);

  const indicatorStyle = useAnimatedStyle(() => {
    const scaleX = stretchAnim.value;
    const scaleY = 1 / Math.sqrt(Math.max(scaleX, 0.4));
    return {
      transform: [
        { translateX: indicatorOffset.value },
        { scaleX },
        { scaleY },
      ],
    };
  });

  return (
    <View
      accessibilityRole="tablist"
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        if (w > 0) setTrackWidth(w);
      }}
      style={styles.menubarTrack}
    >
      <View style={styles.menubarTabsRow}>
        {PROGRESSION_TABS.map((item) => {
          const active = activeTab === item.key;
          const Icon = item.icon;
          return (
            <TouchableOpacity
              key={item.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              activeOpacity={0.75}
              onPress={() => {
                if (!active) {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  onSelectTab(item.key);
                }
              }}
              style={[styles.menubarTabBtn, { width: tabWidth || 206 }]}
            >
              <Icon
                size={19}
                color={active ? c.primary : c.onSurfaceVariant}
                weight={active ? 'bold' : 'regular'}
              />
              <Text
                numberOfLines={1}
                style={[
                  styles.menubarTabText,
                  { color: active ? c.onSurface : c.onSurfaceVariant },
                  active && styles.menubarTabTextActive,
                  (Platform.OS === 'web' ? ({ whiteSpace: 'nowrap' } as any) : {}),
                ]}
              >
                {item.label}
              </Text>
              {item.key === 'attention' && needsAttentionCount > 0 && (
                <View
                  style={[
                    styles.attentionCountBadge,
                    {
                      backgroundColor: isDark
                        ? 'rgba(239,68,68,0.2)'
                        : '#FEE2E2',
                      borderColor: isDark
                        ? 'rgba(239,68,68,0.35)'
                        : '#FECACA',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.attentionCountText,
                      { color: isDark ? '#F87171' : '#DC2626' },
                    ]}
                  >
                    {needsAttentionCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Animated Sliding Spring Tube Indicator (Matches Desktop Modules) */}
      {tabWidth > 0 && (
        <Reanimated.View
          style={[
            styles.menubarIndicatorContainer,
            indicatorStyle,
            { width: tabWidth },
          ]}
        >
          <View
            style={[
              styles.menubarIndicatorBar,
              { backgroundColor: isDark ? c.primary : '#007D75' },
            ]}
          />
        </Reanimated.View>
      )}
    </View>
  );
};

// ─── Main Screen Component ──────────────────────────────────────────────────
export const TeacherProgressionScreen: React.FC<{
  route?: any;
  navigation?: any;
}> = ({ route, navigation }) => {
  const { isDark } = useTheme();
  const c = useNeuColors(isDark);
  const insets = useSafeAreaInsets();
  const { isDesktop, width: windowWidth } = useResponsiveLayout();
  const user = useAuthStore((s) => s.user);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const displayName = user?.full_name || 'Teacher';
  const roleLabel = 'Teacher';

  const initialClassId = route?.params?.classId as string | undefined;

  const [activeTab, setActiveTab] = useState<ProgressionTabKey>('xp');
  const [showClassModal, setShowClassModal] = useState(false);

  const [classes, setClasses] = useState<any[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [overview, setOverview] = useState<TeacherClassOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [classesLoading, setClassesLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // ── Horizontal Slider Pager Architecture ──────────────────────────────────
  const mainScrollRef = useRef<ScrollView>(null);
  const [pageWidth, setPageWidth] = useState(0);
  const isFirstPageMount = useRef(true);
  const pageTranslateX = useSharedValue(0);

  const [page0Height, setPage0Height] = useState<number | undefined>(undefined);
  const [page1Height, setPage1Height] = useState<number | undefined>(undefined);
  const [page2Height, setPage2Height] = useState<number | undefined>(undefined);

  const contentGutter = isDesktop ? spacing['2xl'] * 2 : spacing.xl * 2;
  const desktopOffset = isDesktop ? WEB_CONTENT_OFFSET + 16 + 2 : 0;
  const fallbackPageWidth = Math.max(
    300,
    (windowWidth || 360) - desktopOffset - contentGutter,
  );
  const effectivePageWidth = pageWidth > 0 ? pageWidth : fallbackPageWidth;

  const activeIndex = Math.max(
    0,
    PROGRESSION_TABS.findIndex((t) => t.key === activeTab),
  );

  const currentViewportHeight =
    activeTab === 'leaderboard'
      ? page1Height
      : activeTab === 'attention'
        ? page2Height
        : page0Height;

  useEffect(() => {
    mainScrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [activeTab]);

  useEffect(() => {
    if (effectivePageWidth > 0) {
      const targetX = -activeIndex * effectivePageWidth;
      if (isFirstPageMount.current) {
        pageTranslateX.value = targetX;
        isFirstPageMount.current = false;
      } else {
        pageTranslateX.value = withSpring(targetX, {
          damping: 22,
          stiffness: 180,
          mass: 0.8,
        });
      }
    }
  }, [activeIndex, effectivePageWidth]);

  const pageAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pageTranslateX.value }],
  }));

  // ── Load Classes & Progression Data ───────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const list = await classService.listForTeacher().catch(() => []);
        setClasses(list || []);
        if (list && list.length > 0) {
          const preselected = initialClassId
            ? list.find(
                (cls: any) => (cls.subject_id || cls.id) === initialClassId,
              )
            : null;
          setSelectedClassId(
            preselected ? initialClassId! : list[0].subject_id || list[0].id,
          );
        }
      } catch {
        setLoading(false);
      } finally {
        setClassesLoading(false);
      }
    })();
  }, [initialClassId]);

  const fetchOverview = useCallback(async (classId: string) => {
    if (!classId) return;
    setLoading(true);
    try {
      const data = await progressionService.getClassOverview(classId);
      setOverview(data);
    } catch (err) {
      console.warn('Failed to load class progression', err);
      setOverview(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (selectedClassId) fetchOverview(selectedClassId);
  }, [selectedClassId, fetchOverview]);

  const selectedClass = classes.find(
    (cls: any) => (cls.subject_id || cls.id) === selectedClassId,
  );
  const selectedClassName =
    selectedClass?.subjects?.name ||
    selectedClass?.subjects?.class_name ||
    selectedClass?.name ||
    'Select Class';

  const headerSurface = isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF';
  const headerBorder = c.outlineVariant;
  const needsAttentionCount = overview?.at_risk?.length || 0;

  if (loading && !overview) {
    return <ModernLoader type="page" message="Loading student progression…" />;
  }

  return (
    <View
      style={[
        { flex: 1, backgroundColor: c.bg },
        isDesktop && { paddingLeft: WEB_CONTENT_OFFSET, paddingRight: 16 },
      ]}
    >
      {isDesktop && <StandaloneWebSidebar activeRoute="Classes" role="teacher" />}
      <View
        style={[
          { flex: 1, overflow: 'hidden' },
          isDesktop && {
            marginTop: spacing.lg,
            marginBottom: spacing.lg,
            borderRadius: 28,
            borderWidth: 1,
            borderColor: c.outlineVariant,
            backgroundColor: c.surface,
            shadowColor: isDark ? '#000000' : '#0F766E',
            shadowOpacity: isDark ? 0.25 : 0.12,
            shadowOffset: { width: 0, height: 12 },
            shadowRadius: 28,
            elevation: 8,
          },
        ]}
      >
        {/* Desktop Top Bar */}
        {isDesktop && (
          <View
            style={{
              borderBottomWidth: 1,
              borderBottomColor: headerBorder,
              backgroundColor: isDark ? c.surface : '#FFFFFF',
              paddingHorizontal: spacing['2xl'],
              paddingVertical: 14,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: spacing.lg,
                minHeight: 40,
              }}
            >
              <View style={styles.desktopBreadcrumbRow}>
                <Text
                  style={[
                    styles.desktopBreadcrumbText,
                    { color: c.onSurfaceVariant },
                  ]}
                >
                  Selaura
                </Text>
                <CaretRight
                  size={11}
                  color={c.onSurfaceVariant}
                  weight="bold"
                />
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() =>
                    navigation.navigate('TeacherMain', { screen: 'Classes' })
                  }
                >
                  <Text
                    style={[
                      styles.desktopBreadcrumbText,
                      { color: c.onSurfaceVariant },
                    ]}
                  >
                    Classes
                  </Text>
                </TouchableOpacity>
                <CaretRight
                  size={11}
                  color={c.onSurfaceVariant}
                  weight="bold"
                />
                <Text
                  style={[
                    styles.desktopBreadcrumbText,
                    { color: c.primary, fontFamily: 'Outfit-Bold' },
                  ]}
                >
                  Student Tracking
                </Text>
              </View>

              <View
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
              >
                <RealtimeDateBadge variant="pill" showTime showLiveDot />
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => navigation.navigate('Notifications' as never)}
                  style={[
                    styles.desktopIconBtn,
                    {
                      backgroundColor: headerSurface,
                      borderColor: headerBorder,
                    },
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
                    {
                      backgroundColor: headerSurface,
                      borderColor: headerBorder,
                    },
                  ]}
                >
                  <SelauraAvatar index={user?.avatar ?? 1} size={32} />
                  <View style={{ minWidth: 0 }}>
                    <Text
                      style={[
                        styles.desktopProfileName,
                        { color: c.onSurface },
                      ]}
                      numberOfLines={1}
                    >
                      {displayName}
                    </Text>
                    <Text
                      style={[
                        styles.desktopProfileRole,
                        { color: c.onSurfaceVariant },
                      ]}
                    >
                      {roleLabel}
                    </Text>
                  </View>
                  <CaretDown size={12} color={c.secondary} weight="bold" />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* Desktop Page Title Row */}
        {isDesktop && (
          <View
            style={{
              paddingHorizontal: spacing['2xl'],
              paddingTop: 20,
              paddingBottom: 12,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 14,
                }}
              >
                <TouchableOpacity
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    navigation.goBack();
                  }}
                  activeOpacity={0.7}
                  accessibilityLabel="Back"
                  style={[
                    styles.desktopTitleBackBtn,
                    {
                      backgroundColor: isDark ? c.surface : '#FFFFFF',
                      borderColor: c.outlineVariant,
                    },
                  ]}
                >
                  <ArrowLeft size={18} color={c.onSurface} weight="bold" />
                </TouchableOpacity>
                <View>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 24,
                        fontFamily: 'Outfit-ExtraBold',
                        color: c.onSurface,
                        letterSpacing: -0.5,
                      }}
                    >
                      Student Tracking
                    </Text>

                    {/* Class Selector Dropdown Pill */}
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => setShowClassModal(true)}
                      style={[
                        styles.classSelectorPill,
                        {
                          backgroundColor: isDark
                            ? 'rgba(30,140,129,0.14)'
                            : 'rgba(30,140,129,0.08)',
                          borderColor: isDark
                            ? 'rgba(30,140,129,0.25)'
                            : 'rgba(30,140,129,0.18)',
                        },
                      ]}
                    >
                      <GraduationCap
                        size={15}
                        color={c.primary}
                        weight="duotone"
                      />
                      <Text
                        style={[
                          styles.classSelectorPillText,
                          { color: c.primary },
                        ]}
                        numberOfLines={1}
                      >
                        {selectedClassName}
                      </Text>
                      <CaretDown size={12} color={c.primary} weight="bold" />
                    </TouchableOpacity>
                  </View>
                  <Text
                    style={{
                      fontSize: 13,
                      fontFamily: 'Outfit-Regular',
                      color: c.onSurfaceVariant,
                      marginTop: 2,
                    }}
                  >
                    Monitor class XP milestones, streak engagement, and student
                    leaderboard.
                  </Text>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* Mobile Header */}
        {!isDesktop && (
          <View
            style={{
              paddingHorizontal: spacing.xl,
              paddingTop: insets.top + spacing.md + 4,
              paddingBottom: spacing.md,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.md,
                flex: 1,
              }}
            >
              <TouchableOpacity
                onPress={() => navigation.goBack()}
                activeOpacity={0.8}
                style={[
                  styles.desktopTitleBackBtn,
                  {
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    backgroundColor: isDark ? c.surface : '#fff',
                    borderColor: c.outlineVariant,
                  },
                ]}
              >
                <CaretLeft size={22} color={c.primary} weight="bold" />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: 22,
                    fontFamily: 'Outfit-Bold',
                    color: c.onSurface,
                    letterSpacing: -0.4,
                  }}
                >
                  Student Tracking
                </Text>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setShowClassModal(true)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    marginTop: 2,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontFamily: 'Outfit-Medium',
                      color: c.primary,
                    }}
                  >
                    {selectedClassName}
                  </Text>
                  <CaretDown size={11} color={c.primary} weight="bold" />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        <ScrollView
          ref={mainScrollRef}
          style={{ flex: 1, width: '100%' }}
          contentContainerStyle={{
            paddingHorizontal: isDesktop ? spacing['2xl'] : spacing.xl,
            paddingTop: spacing.xs,
            paddingBottom: 60,
            width: '100%',
            maxWidth: '100%',
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                if (selectedClassId) {
                  setRefreshing(true);
                  fetchOverview(selectedClassId);
                }
              }}
              tintColor={c.primary}
            />
          }
        >
          {/* Zero-height ruler to accurately measure real available content width */}
          <View
            style={{ width: '100%', height: 0, opacity: 0 }}
            onLayout={(e) => {
              const w = Math.round(e.nativeEvent.layout.width);
              if (w > 0 && Math.abs(w - pageWidth) > 1) {
                setPageWidth(w);
              }
            }}
          />

          {/* Menubar Mode Switcher (Image 2 Style) */}
          <ProgressionMenubar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            isDark={isDark}
            c={c}
            needsAttentionCount={needsAttentionCount}
          />

          {!overview ? (
            <View
              style={[
                styles.emptyStateCard,
                {
                  backgroundColor: isDark ? c.surface : '#FFFFFF',
                  borderColor: c.outlineVariant,
                },
              ]}
            >
              <ChartBar size={40} color={c.onSurfaceVariant} weight="thin" />
              <Text style={[styles.emptyStateTitle, { color: c.onSurface }]}>
                No progression data yet
              </Text>
              <Text
                style={[
                  styles.emptyStateDesc,
                  { color: c.onSurfaceVariant },
                ]}
              >
                No student activity recorded for {selectedClassName} yet.
              </Text>
            </View>
          ) : (
            /* iOS Slider Pager Transition Viewport */
            <View
              style={[
                styles.pagerViewport,
                { width: effectivePageWidth },
                currentViewportHeight
                  ? { height: currentViewportHeight }
                  : undefined,
              ]}
            >
              <Reanimated.View
                style={[
                  styles.pagerTrack,
                  { width: effectivePageWidth * PROGRESSION_TABS.length },
                  pageAnimatedStyle,
                ]}
              >
                {/* ── Page 0: XP & Streaks ── */}
                <View
                  style={[
                    styles.pageContainer,
                    { width: effectivePageWidth },
                  ]}
                  onLayout={(e) => {
                    const h = e.nativeEvent.layout.height;
                    if (h > 0) setPage0Height(h);
                  }}
                >
                  {/* Summary Stats Row */}
                  <View style={styles.statsRow}>
                    <View
                      style={[
                        styles.statCard,
                        {
                          backgroundColor: isDark ? c.surface : '#FFFFFF',
                          borderColor: c.outlineVariant,
                        },
                      ]}
                    >
                      <View style={styles.statHeaderRow}>
                        <View
                          style={[
                            styles.statSquircle,
                            {
                              backgroundColor: isDark
                                ? 'rgba(30,140,129,0.14)'
                                : 'rgba(30,140,129,0.08)',
                              borderColor: isDark
                                ? 'rgba(30,140,129,0.22)'
                                : 'rgba(30,140,129,0.15)',
                            },
                          ]}
                        >
                          <Users size={18} color={c.primary} weight="duotone" />
                        </View>
                        <Text
                          style={[
                            styles.statLabel,
                            { color: c.onSurfaceVariant },
                          ]}
                        >
                          Total Students
                        </Text>
                      </View>
                      <Text
                        style={[styles.statValue, { color: c.onSurface }]}
                      >
                        {overview.total_students}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.statCard,
                        {
                          backgroundColor: isDark ? c.surface : '#FFFFFF',
                          borderColor: c.outlineVariant,
                        },
                      ]}
                    >
                      <View style={styles.statHeaderRow}>
                        <View
                          style={[
                            styles.statSquircle,
                            {
                              backgroundColor: isDark
                                ? 'rgba(249,115,22,0.15)'
                                : '#FFF7ED',
                              borderColor: isDark
                                ? 'rgba(249,115,22,0.25)'
                                : '#FFEDD5',
                            },
                          ]}
                        >
                          <Fire size={18} color="#F97316" weight="duotone" />
                        </View>
                        <Text
                          style={[
                            styles.statLabel,
                            { color: c.onSurfaceVariant },
                          ]}
                        >
                          Highest Streak
                        </Text>
                      </View>
                      <Text
                        style={[styles.statValue, { color: c.onSurface }]}
                      >
                        {Math.max(
                          0,
                          ...overview.class_leaderboard.map(
                            (s: any) => s.current_streak,
                          ),
                        )}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.statCard,
                        {
                          backgroundColor: isDark ? c.surface : '#FFFFFF',
                          borderColor: c.outlineVariant,
                        },
                      ]}
                    >
                      <View style={styles.statHeaderRow}>
                        <View
                          style={[
                            styles.statSquircle,
                            {
                              backgroundColor: isDark
                                ? 'rgba(30,140,129,0.14)'
                                : 'rgba(30,140,129,0.08)',
                              borderColor: isDark
                                ? 'rgba(30,140,129,0.22)'
                                : 'rgba(30,140,129,0.15)',
                            },
                          ]}
                        >
                          <TrendUp size={18} color={c.primary} weight="duotone" />
                        </View>
                        <Text
                          style={[
                            styles.statLabel,
                            { color: c.onSurfaceVariant },
                          ]}
                        >
                          Total Class XP
                        </Text>
                      </View>
                      <Text
                        style={[styles.statValue, { color: c.onSurface }]}
                      >
                        {overview.class_leaderboard
                          .reduce((acc: number, s: any) => acc + s.total_xp, 0)
                          .toLocaleString()}
                      </Text>
                    </View>
                  </View>

                  {/* Top Student Card */}
                  {overview.top_student && (
                    <View
                      style={[
                        styles.topStudentCard,
                        {
                          backgroundColor: isDark ? c.surface : '#FFFFFF',
                          borderColor: c.outlineVariant,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.topMedalSquircle,
                          {
                            backgroundColor: isDark
                              ? 'rgba(245,158,11,0.15)'
                              : '#FEF3C7',
                            borderColor: isDark
                              ? 'rgba(245,158,11,0.3)'
                              : '#FDE68A',
                          },
                        ]}
                      >
                        <Medal size={22} color="#F59E0B" weight="fill" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={styles.topStudentBadgeRow}>
                          <Text
                            style={[
                              styles.topStudentBadgeText,
                              { color: '#D97706' },
                            ]}
                          >
                            TOP STUDENT
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.topStudentName,
                            { color: c.onSurface },
                          ]}
                          numberOfLines={1}
                        >
                          {overview.top_student.full_name}
                        </Text>
                        <Text
                          style={[
                            styles.topStudentMeta,
                            { color: c.onSurfaceVariant },
                          ]}
                        >
                          Level {overview.top_student.current_level} ·{' '}
                          {overview.top_student.total_xp.toLocaleString()} XP ·{' '}
                          {overview.top_student.current_streak}-day streak
                        </Text>
                      </View>
                      <SelauraAvatar
                        type="student"
                        index={
                          overview.top_student.avatar ||
                          ((overview.top_student.full_name?.charCodeAt(0) || 0) %
                            STUDENT_AVATAR_COUNT) +
                            1
                        }
                        size={44}
                      />
                    </View>
                  )}

                  {/* All Students List */}
                  {overview.class_leaderboard.length > 0 && (
                    <View style={{ marginTop: 8 }}>
                      <Text
                        style={[
                          styles.sectionHeading,
                          { color: c.onSurfaceVariant },
                        ]}
                      >
                        ALL STUDENTS ({overview.class_leaderboard.length})
                      </Text>
                      {overview.class_leaderboard.map((student: any) => (
                        <TouchableOpacity
                          key={student.student_id}
                          activeOpacity={0.75}
                          onPress={() =>
                            navigation.navigate('StudentProfile', {
                              user: student,
                            })
                          }
                          style={[
                            styles.studentIslandRow,
                            {
                              backgroundColor: isDark ? c.surface : '#FFFFFF',
                              borderColor: c.outlineVariant,
                            },
                          ]}
                        >
                          <SelauraAvatar
                            type="student"
                            index={
                              student.avatar ||
                              ((student.full_name?.charCodeAt(0) || 0) %
                                STUDENT_AVATAR_COUNT) +
                                1
                            }
                            size={42}
                          />
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text
                              style={[
                                styles.studentRowName,
                                { color: c.onSurface },
                              ]}
                              numberOfLines={1}
                            >
                              {student.full_name}
                            </Text>
                            <View
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 6,
                                marginTop: 3,
                              }}
                            >
                              <View
                                style={[
                                  styles.streakChip,
                                  {
                                    backgroundColor: isDark
                                      ? 'rgba(249,115,22,0.12)'
                                      : '#FFF7ED',
                                    borderColor: isDark
                                      ? 'rgba(249,115,22,0.22)'
                                      : '#FFEDD5',
                                  },
                                ]}
                              >
                                <Fire
                                  size={11}
                                  color="#F97316"
                                  weight="fill"
                                />
                                <Text
                                  style={[
                                    styles.streakChipText,
                                    { color: '#EA580C' },
                                  ]}
                                >
                                  {student.current_streak}-day streak
                                </Text>
                              </View>
                              {student.current_level ? (
                                <Text
                                  style={[
                                    styles.studentMetaText,
                                    { color: c.onSurfaceVariant },
                                  ]}
                                >
                                  Level {student.current_level}
                                </Text>
                              ) : null}
                            </View>
                          </View>
                          <View
                            style={[
                              styles.xpBadge,
                              {
                                backgroundColor: isDark
                                  ? 'rgba(30,140,129,0.12)'
                                  : 'rgba(30,140,129,0.06)',
                                borderColor: isDark
                                  ? 'rgba(30,140,129,0.22)'
                                  : 'rgba(30,140,129,0.14)',
                              },
                            ]}
                          >
                            <Text
                              style={[styles.xpBadgeText, { color: c.primary }]}
                            >
                              {student.total_xp.toLocaleString()} XP
                            </Text>
                          </View>
                          <CaretRight
                            size={16}
                            color={c.onSurfaceVariant}
                            weight="bold"
                          />
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>

                {/* ── Page 1: Leaderboard ── */}
                <View
                  style={[
                    styles.pageContainer,
                    { width: effectivePageWidth },
                  ]}
                  onLayout={(e) => {
                    const h = e.nativeEvent.layout.height;
                    if (h > 0) setPage1Height(h);
                  }}
                >
                  <Text
                    style={[
                      styles.sectionHeading,
                      { color: c.onSurfaceVariant },
                    ]}
                  >
                    CLASS RANKINGS ({overview.class_leaderboard.length})
                  </Text>
                  {overview.class_leaderboard.length > 0 ? (
                    overview.class_leaderboard.map(
                      (entry: any, idx: number) => {
                        const isTop3 = idx < 3;
                        const rankColor =
                          idx === 0
                            ? '#F59E0B'
                            : idx === 1
                              ? '#94A3B8'
                              : idx === 2
                                ? '#B45309'
                                : c.onSurfaceVariant;
                        return (
                          <TouchableOpacity
                            key={entry.student_id}
                            activeOpacity={0.75}
                            onPress={() =>
                              navigation.navigate('StudentProfile', {
                                user: entry,
                              })
                            }
                            style={[
                              styles.studentIslandRow,
                              {
                                backgroundColor: isDark ? c.surface : '#FFFFFF',
                                borderColor: c.outlineVariant,
                              },
                            ]}
                          >
                            <View
                              style={[
                                styles.rankBadgeSquircle,
                                {
                                  backgroundColor: isTop3
                                    ? rankColor + '18'
                                    : isDark
                                      ? 'rgba(255,255,255,0.04)'
                                      : '#F1F5F9',
                                  borderColor: isTop3
                                    ? rankColor + '35'
                                    : c.outlineVariant,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.rankBadgeNumber,
                                  { color: rankColor },
                                ]}
                              >
                                #{idx + 1}
                              </Text>
                            </View>

                            <SelauraAvatar
                              type="student"
                              index={
                                entry.avatar ||
                                ((entry.full_name?.charCodeAt(0) || 0) %
                                  STUDENT_AVATAR_COUNT) +
                                  1
                              }
                              size={42}
                            />

                            <View style={{ flex: 1, minWidth: 0 }}>
                              <Text
                                style={[
                                  styles.studentRowName,
                                  { color: c.onSurface },
                                ]}
                                numberOfLines={1}
                              >
                                {entry.full_name}
                              </Text>
                              <Text
                                style={[
                                  styles.studentMetaText,
                                  { color: c.onSurfaceVariant, marginTop: 2 },
                                ]}
                              >
                                {entry.current_streak}-day streak ·{' '}
                                {entry.modules_completed || 0} modules completed
                              </Text>
                            </View>

                            <View
                              style={[
                                styles.xpBadge,
                                {
                                  backgroundColor: isDark
                                    ? 'rgba(30,140,129,0.12)'
                                    : 'rgba(30,140,129,0.06)',
                                  borderColor: isDark
                                    ? 'rgba(30,140,129,0.22)'
                                    : 'rgba(30,140,129,0.14)',
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.xpBadgeText,
                                  { color: c.primary },
                                ]}
                              >
                                {entry.total_xp.toLocaleString()} XP
                              </Text>
                            </View>
                            <CaretRight
                              size={16}
                              color={c.onSurfaceVariant}
                              weight="bold"
                            />
                          </TouchableOpacity>
                        );
                      },
                    )
                  ) : (
                    <Text
                      style={{
                        color: c.onSurfaceVariant,
                        textAlign: 'center',
                        marginTop: 20,
                      }}
                    >
                      No leaderboard data yet.
                    </Text>
                  )}
                </View>

                {/* ── Page 2: Needs Attention ── */}
                <View
                  style={[
                    styles.pageContainer,
                    { width: effectivePageWidth },
                  ]}
                  onLayout={(e) => {
                    const h = e.nativeEvent.layout.height;
                    if (h > 0) setPage2Height(h);
                  }}
                >
                  <Text
                    style={[
                      styles.sectionHeading,
                      { color: isDark ? '#F87171' : '#DC2626' },
                    ]}
                  >
                    STUDENTS REQUIRING ATTENTION ({overview.at_risk.length})
                  </Text>
                  {overview.at_risk.length > 0 ? (
                    overview.at_risk.map((s: any) => (
                      <TouchableOpacity
                        key={s.student_id}
                        activeOpacity={0.75}
                        onPress={() =>
                          navigation.navigate('StudentProfile', { user: s })
                        }
                        style={[
                          styles.studentIslandRow,
                          {
                            backgroundColor: isDark ? c.surface : '#FFFFFF',
                            borderColor: isDark
                              ? 'rgba(239,68,68,0.25)'
                              : '#FECACA',
                          },
                        ]}
                      >
                        <SelauraAvatar
                          type="student"
                          index={
                            ((s.full_name?.charCodeAt(0) || 0) %
                              STUDENT_AVATAR_COUNT) +
                            1
                          }
                          size={42}
                        />
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text
                            style={[
                              styles.studentRowName,
                              { color: c.onSurface },
                            ]}
                            numberOfLines={1}
                          >
                            {s.full_name}
                          </Text>
                          <Text
                            style={[
                              styles.studentMetaText,
                              { color: c.onSurfaceVariant, marginTop: 2 },
                            ]}
                          >
                            Last active{' '}
                            {s.last_activity_date
                              ? new Date(
                                  s.last_activity_date,
                                ).toLocaleDateString()
                              : 'never'}{' '}
                            · {s.total_xp} XP
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.xpBadge,
                            {
                              backgroundColor: isDark
                                ? 'rgba(239,68,68,0.12)'
                                : '#FEF2F2',
                              borderColor: isDark
                                ? 'rgba(239,68,68,0.25)'
                                : '#FECACA',
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.xpBadgeText,
                              { color: isDark ? '#F87171' : '#DC2626' },
                            ]}
                          >
                            {s.current_streak}-day streak
                          </Text>
                        </View>
                        <CaretRight
                          size={16}
                          color={c.onSurfaceVariant}
                          weight="bold"
                        />
                      </TouchableOpacity>
                    ))
                  ) : (
                    <View
                      style={[
                        styles.emptyStateCard,
                        {
                          backgroundColor: isDark ? c.surface : '#FFFFFF',
                          borderColor: c.outlineVariant,
                        },
                      ]}
                    >
                      <CheckCircle
                        size={40}
                        color={c.primary}
                        weight="duotone"
                      />
                      <Text
                        style={[styles.emptyStateTitle, { color: c.onSurface }]}
                      >
                        All Good!
                      </Text>
                      <Text
                        style={[
                          styles.emptyStateDesc,
                          { color: c.onSurfaceVariant },
                        ]}
                      >
                        No students currently need attention in{' '}
                        {selectedClassName}.
                      </Text>
                    </View>
                  )}
                </View>
              </Reanimated.View>
            </View>
          )}
        </ScrollView>
      </View>

      {/* Class Selection Popup Modal (Shadowed Layer, NO Backdrop Blur) */}
      <Modal
        visible={showClassModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowClassModal(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setShowClassModal(false)}
          />

          <View
            style={[
              styles.classModalCard,
              {
                backgroundColor: isDark ? c.surface : '#FFFFFF',
                borderColor: c.outlineVariant,
              },
            ]}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 16,
              }}
            >
              <View
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
              >
                <View
                  style={[
                    styles.modalIconSquircle,
                    {
                      backgroundColor: isDark
                        ? 'rgba(30,140,129,0.14)'
                        : 'rgba(30,140,129,0.08)',
                      borderColor: isDark
                        ? 'rgba(30,140,129,0.22)'
                        : 'rgba(30,140,129,0.15)',
                    },
                  ]}
                >
                  <GraduationCap size={18} color={c.primary} weight="duotone" />
                </View>
                <Text
                  style={{
                    fontSize: 18,
                    fontFamily: 'Outfit-Bold',
                    color: c.onSurface,
                  }}
                >
                  Select Class
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setShowClassModal(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={[
                  styles.closeModalBtn,
                  {
                    backgroundColor: isDark
                      ? 'rgba(255,255,255,0.06)'
                      : '#F1F5F9',
                    borderColor: c.outlineVariant,
                  },
                ]}
              >
                <X size={16} color={c.onSurface} weight="bold" />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={{ maxHeight: 380 }}
              showsVerticalScrollIndicator={false}
            >
              {classesLoading ? (
                <Text
                  style={{
                    fontFamily: 'Outfit-Medium',
                    color: c.onSurfaceVariant,
                    textAlign: 'center',
                    marginVertical: 24,
                  }}
                >
                  Loading classes…
                </Text>
              ) : classes.length === 0 ? (
                <Text
                  style={{
                    fontFamily: 'Outfit-Medium',
                    color: c.onSurfaceVariant,
                    textAlign: 'center',
                    marginVertical: 24,
                  }}
                >
                  No classes available
                </Text>
              ) : (
                classes.map((cls: any) => {
                  const classId = cls.subject_id || cls.id;
                  const isSelected = classId === selectedClassId;
                  const name =
                    cls.subjects?.class_name ||
                    cls.subjects?.name ||
                    cls.name ||
                    'Class';
                  return (
                    <TouchableOpacity
                      key={cls.id}
                      activeOpacity={0.75}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setSelectedClassId(classId);
                        setShowClassModal(false);
                      }}
                      style={[
                        styles.classModalRow,
                        {
                          backgroundColor: isSelected
                            ? isDark
                              ? 'rgba(30,140,129,0.14)'
                              : 'rgba(30,140,129,0.08)'
                            : isDark
                              ? 'rgba(255,255,255,0.02)'
                              : '#F8FAFC',
                          borderColor: isSelected
                            ? c.primary
                            : c.outlineVariant,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.classModalAvatar,
                          {
                            backgroundColor: isSelected
                              ? c.primary
                              : isDark
                                ? 'rgba(255,255,255,0.06)'
                                : '#E2E8F0',
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 14,
                            fontFamily: 'Outfit-Bold',
                            color: isSelected ? '#ffffff' : c.onSurface,
                          }}
                        >
                          {name.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text
                          style={{
                            fontSize: 15,
                            fontFamily: 'Outfit-Bold',
                            color: c.onSurface,
                          }}
                        >
                          {name}
                        </Text>
                        <Text
                          style={{
                            fontSize: 12,
                            fontFamily: 'Outfit-Medium',
                            color: c.onSurfaceVariant,
                            marginTop: 2,
                          }}
                        >
                          {cls.students_count || 0} Students
                        </Text>
                      </View>
                      {isSelected && (
                        <CheckCircle
                          size={20}
                          color={c.primary}
                          weight="fill"
                        />
                      )}
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  desktopBreadcrumbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  desktopBreadcrumbText: {
    fontSize: 12.5,
    fontFamily: 'Outfit-Medium',
  },
  desktopIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    position: 'relative',
  },
  desktopBellDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
    borderWidth: 1.5,
  },
  desktopProfileChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  desktopProfileName: {
    fontSize: 12.5,
    fontFamily: 'Outfit-Bold',
    lineHeight: 15,
  },
  desktopProfileRole: {
    fontSize: 10.5,
    fontFamily: 'Outfit-Medium',
    lineHeight: 12,
  },
  desktopTitleBackBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  classSelectorPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  classSelectorPillText: {
    fontSize: 12.5,
    fontFamily: 'Outfit-Bold',
  },
  menubarTrack: {
    position: 'relative',
    marginBottom: 20,
    alignSelf: 'flex-start',
    width: 620,
    maxWidth: '100%',
  },
  menubarTabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'nowrap',
  },
  menubarTabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingTop: 8,
    paddingBottom: 14,
    paddingHorizontal: 8,
  },
  menubarTabText: {
    fontSize: 15,
    fontFamily: 'Outfit-Medium',
  },
  menubarTabTextActive: {
    fontFamily: 'Outfit-Bold',
  },
  attentionCountBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    marginLeft: 4,
  },
  attentionCountText: {
    fontSize: 12,
    fontFamily: 'Outfit-Bold',
  },
  menubarIndicatorContainer: {
    position: 'absolute',
    bottom: 0,
    height: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menubarIndicatorBar: {
    width: '68%',
    height: 4,
    borderRadius: 999,
  },
  pagerViewport: {
    width: '100%',
    overflow: 'hidden',
  },
  pagerTrack: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  pageContainer: {
    flexShrink: 0,
    minWidth: 0,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    padding: 20,
    borderRadius: 18,
    borderWidth: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  statHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  statSquircle: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  statValue: {
    fontSize: 32,
    fontFamily: 'Outfit-ExtraBold',
    letterSpacing: -0.8,
  },
  statLabel: {
    fontSize: 14.5,
    fontFamily: 'Outfit-Bold',
  },
  topStudentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 16,
    gap: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  topMedalSquircle: {
    width: 46,
    height: 46,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  topStudentBadgeRow: {
    marginBottom: 3,
  },
  topStudentBadgeText: {
    fontSize: 11.5,
    fontFamily: 'Outfit-Bold',
    letterSpacing: 0.8,
  },
  topStudentName: {
    fontSize: 18,
    fontFamily: 'Outfit-Bold',
  },
  topStudentMeta: {
    fontSize: 13.5,
    fontFamily: 'Outfit-Medium',
    marginTop: 2,
  },
  sectionHeading: {
    fontSize: 13,
    fontFamily: 'Outfit-Bold',
    letterSpacing: 0.8,
    marginBottom: 12,
    marginTop: 8,
    textTransform: 'uppercase',
  },
  studentIslandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 10,
    gap: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 1,
  },
  studentRowName: {
    fontSize: 16.5,
    fontFamily: 'Outfit-Bold',
  },
  streakChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  streakChipText: {
    fontSize: 12,
    fontFamily: 'Outfit-Bold',
  },
  studentMetaText: {
    fontSize: 13,
    fontFamily: 'Outfit-Medium',
  },
  xpBadge: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  xpBadgeText: {
    fontSize: 13.5,
    fontFamily: 'Outfit-Bold',
  },
  rankBadgeSquircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  rankBadgeNumber: {
    fontSize: 14.5,
    fontFamily: 'Outfit-Bold',
  },
  emptyStateCard: {
    padding: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
  },
  emptyStateTitle: {
    fontSize: 16,
    fontFamily: 'Outfit-Bold',
    marginTop: 4,
  },
  emptyStateDesc: {
    fontSize: 13,
    fontFamily: 'Outfit-Regular',
    textAlign: 'center',
    maxWidth: 360,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  classModalCard: {
    width: '100%',
    maxWidth: 480,
    borderRadius: 22,
    borderWidth: 1,
    padding: 22,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.35,
    shadowRadius: 28,
    elevation: 16,
  },
  modalIconSquircle: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  closeModalBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  classModalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
  },
  classModalAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
