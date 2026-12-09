import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl,
  Alert, Modal, TextInput, Platform, ViewStyle, useWindowDimensions,
} from 'react-native';
import Reanimated, { useSharedValue, useAnimatedStyle, withSpring, withTiming, withSequence, FadeIn } from 'react-native-reanimated';
import { usePagerResize } from '../../hooks/usePagerResize';
import { useWebTrackpadSwipe } from '../../hooks/useWebTrackpadSwipe';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors } from '../../theme/neuTheme';
import { classService, assessmentService } from '../../services/dataService';
import { ModernLoader } from '../../components/ui/ModernLoader';
import { spacing } from '../../theme/tokens';
import { useNotificationStore } from '../../stores/notificationStore';
import { useAuthStore } from '../../stores/authStore';
import {
  Bell,
  ChartLineUp, GraduationCap, Trophy, GameController,
  Timer, Info, CaretRight, UsersThree, Clock, MagnifyingGlass, ArrowsDownUp, CaretDown, Plus, X,
  WarningCircle, ArrowClockwise
} from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFloatingTabBarSpace } from '../../components/ui/NeuTabBar';
import { useFocusEffect } from '@react-navigation/native';
import { SelauraAvatar } from '../../components/ui/SelauraAvatar';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { CreateClassModal } from './CreateClassScreen';
import { RealtimeDateBadge } from '../../components/ui/RealtimeDateBadge';
import { formatRelativeTime } from '../../utils/dateUtils';
import { NoDataIllustration } from '../../components/ui/NoDataIllustration';

type TeacherFilter = 'all' | 'topics' | 'classes';

type TodayEntry =
  | { kind: 'topic'; unitNumber: number; topic: string; topicObj: any; unit: any }
  | { kind: 'assessment'; assessment: any; liveUntil: number; lockUntil: number; assessmentTitle?: string };

const panel2 = (n: number) => String(n).padStart(2, '0');
export const formatHMS = (ms: number) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${panel2(h)}:${panel2(m)}:${panel2(s)}`;
};

export const MONOGRAM_PALETTES = [
  { bg: 'rgba(16, 185, 129, 0.12)', text: '#059669', border: 'rgba(16, 185, 129, 0.22)' },
  { bg: 'rgba(59, 130, 246, 0.12)', text: '#2563EB', border: 'rgba(59, 130, 246, 0.22)' },
  { bg: 'rgba(139, 92, 246, 0.12)', text: '#7C3AED', border: 'rgba(139, 92, 246, 0.22)' },
  { bg: 'rgba(245, 158, 11, 0.12)', text: '#D97706', border: 'rgba(245, 158, 11, 0.22)' },
  { bg: 'rgba(236, 72, 153, 0.12)', text: '#DB2777', border: 'rgba(236, 72, 153, 0.22)' },
  { bg: 'rgba(20, 184, 166, 0.12)', text: '#0D9488', border: 'rgba(20, 184, 166, 0.22)' },
  { bg: 'rgba(99, 102, 241, 0.12)', text: '#4F46E5', border: 'rgba(99, 102, 241, 0.22)' },
];

export const getSubjectMonogram = (name: string) => {
  if (!name) return 'CL';
  const clean = name.replace(/[^a-zA-Z0-9\s]/g, '').trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase() || 'CL';
};

export const getMonogramPalette = (name: string) => {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) % MONOGRAM_PALETTES.length;
  }
  return MONOGRAM_PALETTES[Math.abs(hash)];
};

const WEB_INPUT_RESET = Platform.OS === 'web'
  ? ({
      outlineStyle: 'none',
      outlineWidth: 0,
      outlineColor: 'transparent',
      boxShadow: 'none',
      backgroundColor: 'transparent',
    } as any)
  : undefined;

const CountdownText: React.FC<{ target: number; onExpire?: () => void; textStyle?: any }> = ({ target, onExpire, textStyle }) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [target]);
  const remaining = target - now;
  const fired = React.useRef(false);
  useEffect(() => {
    if (remaining <= 0 && onExpire && !fired.current) {
      fired.current = true;
      onExpire();
    }
  }, [remaining, onExpire]);
  return <Text style={[{ fontVariant: ['tabular-nums'], fontFamily: 'Outfit-Bold' }, textStyle]}>{formatHMS(remaining)}</Text>;
};

const DesktopAnimatedFilterPills = ({
  filters,
  activeFilter,
  onSelectFilter,
  filterCounts,
  c,
  isDark,
  style,
}: {
  filters: Array<{ id: TeacherFilter; label: string }>;
  activeFilter: TeacherFilter;
  onSelectFilter: (id: TeacherFilter) => void;
  filterCounts: Record<TeacherFilter, number>;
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
          withTiming(0.93, { duration: 75 }),
          withSpring(1, { damping: 14, stiffness: 220, mass: 0.6 })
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
    transform: [
      { translateX: indicatorX.value },
      { scale: indicatorScale.value },
    ],
    width: indicatorW.value,
    opacity: isReady.value,
  }));

  return (
    <View
      style={[
        styles.desktopFilterPills,
        {
          backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.7)',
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
      {filters.map((filter) => {
        const active = activeFilter === filter.id;
        const count = filterCounts[filter.id] ?? 0;
        return (
          <TouchableOpacity
            key={filter.id}
            activeOpacity={0.8}
            onLayout={(e) => handlePillLayout(filter.id, e.nativeEvent.layout)}
            onPress={() => {
              if (activeFilter !== filter.id) {
                onSelectFilter(filter.id);
              }
            }}
            style={[
              styles.desktopFilterPill,
              {
                backgroundColor: 'transparent',
                borderColor: 'transparent',
                zIndex: 1,
              },
            ]}
          >
            {filter.id === 'topics' && count > 0 && !active && (
              <View style={[styles.desktopFilterDot, { backgroundColor: '#F59E0B' }]} />
            )}
            <Text
              style={[
                styles.desktopFilterText,
                {
                  color: active ? c.onPrimary : c.onSurfaceVariant,
                  fontWeight: active ? '700' : '600',
                },
              ]}
            >
              {filter.label} ({count})
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

export const TeacherDashboardScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { isDark } = useTheme();
  const c = useNeuColors(isDark);
  const insets = useSafeAreaInsets();
  const tabBarSpace = useFloatingTabBarSpace();
  const { isDesktop } = useResponsiveLayout();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string>('');
  const [classes, setClasses] = useState<any[]>([]);
  const [topicData, setTopicData] = useState<Record<string, TodayEntry>>({});
  const [showTodayInfo, setShowTodayInfo] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [activeFilter, setActiveFilter] = useState<TeacherFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortAsc, setSortAsc] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date>(() => new Date());

  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const user = useAuthStore((s) => s.user);

  const fetchData = useCallback(async () => {
    try {
      setError('');
      setLastSyncedAt(new Date());
      const classData = await classService.listForTeacher();
      const clsList = classData || [];
      setClasses(clsList);

      let assessmentsList: any[] = [];
      try {
        assessmentsList = await assessmentService.listForTeacher();
      } catch (err) {
        console.warn('Failed to fetch assessments in dashboard:', err);
      }

      const topicPromises = clsList.map(async (cls: any) => {
        const subjectId = cls.subject_id || cls.subjects?.id || cls.id;
        try {
          const syllabus = await classService.getSyllabusTopics(subjectId);
          const units: any[] = syllabus?.units || [];
          const classAssessments = assessmentsList.filter(a => a.subject_id === subjectId || a.class_id === subjectId);

          const nowMs = Date.now();
          const lockWindowMs = 24 * 60 * 60 * 1000;
          const todayStr = new Date().toDateString();
          const todayAssessments = classAssessments.filter(a => {
            const created = a.created_at ? new Date(a.created_at).toDateString() : null;
            const scheduled = a.scheduled_at ? new Date(a.scheduled_at).toDateString() : null;
            const createdMs = a.created_at ? new Date(a.created_at).getTime() : 0;
            const inToday = created === todayStr || scheduled === todayStr;
            const inLock = createdMs > 0 && nowMs < createdMs + lockWindowMs;
            return inToday && inLock;
          });
          const activeToday = todayAssessments.find(a => a.status === 'published') || todayAssessments[0];

          if (activeToday) {
            const createdMs = activeToday.created_at ? new Date(activeToday.created_at).getTime() : nowMs;
            const scheduledMs = activeToday.scheduled_at ? new Date(activeToday.scheduled_at).getTime() : nowMs;
            const durMs = (activeToday.duration_minutes || activeToday.duration || 30) * 60 * 1000;
            const liveUntilMs = scheduledMs + durMs;
            const lockUntilMs = createdMs + lockWindowMs;
            return {
              classId: cls.id,
              kind: 'assessment' as const,
              assessment: activeToday,
              liveUntil: liveUntilMs,
              lockUntil: lockUntilMs,
              assessmentTitle: activeToday.title || activeToday.topic_name || activeToday.topic || 'Assessment created',
            };
          }

          let topLockedTopic: any = null;
          let topLockedUnit: any = null;

          for (const unit of units) {
            const topics = unit.topics || [];
            for (const topic of topics) {
              const matchedAssessments = classAssessments.filter(a => {
                const tName = (a.topic_name || a.topic || a.title || '').toLowerCase();
                const matchName = topic.name.toLowerCase();
                return tName.includes(matchName) || matchName.includes(tName);
              });
              const isUnlocked = matchedAssessments.some(a => a.status === 'published');
              const isUnlockedDraft = matchedAssessments.some(a => a.status === 'draft');
              const isLocked = !isUnlocked && !isUnlockedDraft;

              if (isLocked) {
                topLockedTopic = topic;
                topLockedUnit = unit;
                break;
              }
            }
            if (topLockedTopic) break;
          }

          if (topLockedTopic && topLockedUnit) {
            return {
              classId: cls.id,
              kind: 'topic' as const,
              unitNumber: topLockedUnit.sort_order ?? 1,
              topic: topLockedTopic.name,
              topicObj: topLockedTopic,
              unit: topLockedUnit,
            };
          }
          return null;
        } catch { return null; }
      });
      const results = await Promise.all(topicPromises);
      const map: Record<string, TodayEntry> = {};
      results.forEach((r) => { if (r) map[r.classId] = r; });
      setTopicData(map);
    } catch (err: any) {
      console.warn('Dashboard fetch failed:', err);
      setError(err?.response?.data?.message || err?.message || 'Failed to connect to server. The backend may be waking up.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [fetchData])
  );
  const onRefresh = () => { setRefreshing(true); fetchData(); };

  const quickActions = [
    { label: 'Classes', subtitle: 'Manage sections & syllabus', icon: UsersThree, route: 'MyClasses' },
    { label: 'Quiz', subtitle: 'Host or review quizzes', icon: GameController, route: 'TeacherQuiz' },
    { label: 'Analytics', subtitle: 'Class performance metrics', icon: ChartLineUp, route: 'TeacherAnalytics' },
    { label: 'Progression', subtitle: 'Track unit milestones', icon: Trophy, route: 'TeacherProgression' },
  ];

  const activeTopicEntries = useMemo(() => classes.filter(cls => topicData[cls.id]), [classes, topicData]);

  const filterCounts: Record<TeacherFilter, number> = useMemo(() => ({
    all: classes.length,
    topics: activeTopicEntries.length,
    classes: classes.length,
  }), [classes, activeTopicEntries]);

  const TEACHER_FILTERS: Array<{ id: TeacherFilter; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'topics', label: "Today's Topics" },
    { id: 'classes', label: 'Classes' },
  ];

  const getFilteredClasses = useCallback((filter: TeacherFilter) => {
    let list = [...classes];
    if (filter === 'topics') {
      list = list.filter(cls => !!topicData[cls.id]);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(cls => {
        const name = (cls.subjects?.class_name || cls.subjects?.name || cls.name || '').toLowerCase();
        const topic = (topicData[cls.id]?.kind === 'topic' ? (topicData[cls.id] as any).topic : (topicData[cls.id] as any)?.assessmentTitle || '').toLowerCase();
        return name.includes(q) || topic.includes(q);
      });
    }
    if (sortAsc) {
      list.sort((a, b) => {
        const na = a.subjects?.class_name || a.subjects?.name || a.name || '';
        const nb = b.subjects?.class_name || b.subjects?.name || b.name || '';
        return na.localeCompare(nb);
      });
    }
    return list;
  }, [classes, topicData, searchQuery, sortAsc]);

  const { width: windowWidth } = useWindowDimensions();
  const [pageWidth, setPageWidth] = useState(windowWidth);
  const scrollViewRef = useRef<ScrollView>(null);
  const isProgrammaticScroll = useRef(false);

  const activeIndex = useMemo(() => {
    return Math.max(0, TEACHER_FILTERS.findIndex((f) => f.id === activeFilter));
  }, [activeFilter]);

  const pagerResizing = usePagerResize(scrollViewRef, pageWidth, activeIndex, true);

  const handleSelectFilter = useCallback((id: TeacherFilter) => {
    if (activeFilter === id) return;
    Haptics.selectionAsync();
    setActiveFilter(id);
    const index = TEACHER_FILTERS.findIndex((f) => f.id === id);
    if (index >= 0 && scrollViewRef.current && pageWidth > 0) {
      isProgrammaticScroll.current = true;
      scrollViewRef.current.scrollTo({ x: index * pageWidth, animated: true });
      setTimeout(() => {
        isProgrammaticScroll.current = false;
      }, 380);
    }
  }, [activeFilter, pageWidth]);

  useWebTrackpadSwipe(
    TEACHER_FILTERS.map((f) => f.id),
    activeFilter,
    (newTab) => {
      handleSelectFilter(newTab as TeacherFilter);
    },
    true
  );

  const displayName = user?.full_name || 'Teacher';
  const roleLabel = 'Teacher';
  const headerSurface = isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF';
  const headerBorder = c.outlineVariant;

  const renderClassCard = useCallback((cls: any, index = 0, total = 1) => {
    const name = cls.subjects?.class_name || cls.subjects?.name || cls.name || 'Untitled Class';
    const td = topicData[cls.id];
    const subjectId = cls.subject_id || cls.subjects?.id || cls.id;
    const studentCount = cls._count?.students || cls.students_count || cls.enrollment_count || 0;
    const neutralTagBg = isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9';

    const isLive = td?.kind === 'assessment' && Date.now() < td.liveUntil;
    const isLocked = td?.kind === 'assessment' && !isLive;

    const monogram = getSubjectMonogram(name);
    const palette = getMonogramPalette(name);

    return (
      <View
        key={cls.id}
        style={[
          styles.softIslandRow,
          !isDesktop && styles.softIslandRowMobile,
          {
            backgroundColor: isDark ? c.surface : '#FFFFFF',
            borderColor: isLive ? '#10B981' : c.outlineVariant,
          },
          isLive && {
            borderLeftWidth: 4,
            backgroundColor: isDark ? 'rgba(16,185,129,0.04)' : '#F0FDF4',
          },
        ]}
      >
        <View style={[styles.islandInner, !isDesktop && styles.islandInnerMobile]}>
          {/* Column 1: Identity (Monogram + Title + Section) */}
          <View style={styles.islandIdentityCol}>
            <View style={[styles.monogramBadge, { backgroundColor: palette.bg, borderColor: palette.border }]}>
              <Text style={[styles.monogramText, { color: palette.text }]}>{monogram}</Text>
            </View>

            <View style={styles.islandDetailsCol}>
              <View style={styles.islandTitleWrap}>
                <Text style={[styles.islandTitle, { color: c.onSurface }]} numberOfLines={1}>
                  {name}
                </Text>

                {cls.section ? (
                  <View style={[styles.inlineBadge, { backgroundColor: neutralTagBg }]}>
                    <Text style={[styles.inlineBadgeText, { color: c.onSurfaceVariant }]}>
                      Sec {cls.section}
                    </Text>
                  </View>
                ) : null}

                {cls.invite_code && !isDesktop ? (
                  <View style={[styles.inlineBadge, { backgroundColor: neutralTagBg }]}>
                    <Text style={[styles.inlineBadgeText, { color: c.onSurfaceVariant }]}>
                      {cls.invite_code}
                    </Text>
                  </View>
                ) : null}
              </View>

              {!isDesktop && (
                <Text style={[styles.islandMobileDesc, { color: c.onSurfaceVariant }]} numberOfLines={1}>
                  {td?.kind === 'topic'
                    ? `Unit ${td.unitNumber}: ${td.topic}`
                    : td?.kind === 'assessment'
                    ? (isLive ? `${td.assessmentTitle} (Live)` : 'Assessment Created')
                    : 'Class curriculum active'}
                </Text>
              )}
            </View>
          </View>

          {/* Column 2: Focus Topic / Status Pill (Desktop) */}
          {isDesktop && (
            <View style={styles.islandFocusCol}>
              {td?.kind === 'topic' ? (
                <View style={[styles.topicFocusChip, { backgroundColor: isDark ? 'rgba(30,140,129,0.12)' : 'rgba(30,140,129,0.08)', borderColor: isDark ? 'rgba(30,140,129,0.25)' : 'rgba(30,140,129,0.2)' }]}>
                  <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.primary }} />
                  <Text style={[styles.topicFocusUnit, { color: c.primary }]}>UNIT {td.unitNumber}</Text>
                  <Text style={[styles.topicFocusDivider, { color: c.primary + '80' }]}>•</Text>
                  <Text style={[styles.topicFocusTopic, { color: c.onSurface }]} numberOfLines={1}>
                    {td.topic}
                  </Text>
                </View>
              ) : td?.kind === 'assessment' ? (
                <View style={[styles.topicFocusChip, {
                  backgroundColor: isLive ? (isDark ? 'rgba(16,185,129,0.12)' : '#ECFDF5') : (isDark ? 'rgba(245,158,11,0.12)' : '#FEF3C7'),
                  borderColor: isLive ? '#10B981' : '#F59E0B'
                }]}>
                  <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: isLive ? '#10B981' : '#F59E0B' }} />
                  <Text style={[styles.topicFocusUnit, { color: isLive ? '#059669' : '#D97706' }]}>
                    {isLive ? 'LIVE TEST' : 'ASSESSMENT'}
                  </Text>
                  <Text style={[styles.topicFocusDivider, { color: isLive ? '#05966980' : '#D9770680' }]}>•</Text>
                  <Text style={[styles.topicFocusTopic, { color: c.onSurface }]} numberOfLines={1}>
                    {td.assessmentTitle || 'Dynamic Test'}
                  </Text>
                </View>
              ) : (
                <View style={[styles.topicFocusChip, { backgroundColor: neutralTagBg, borderColor: c.outlineVariant }]}>
                  <Text style={[styles.topicFocusTopic, { color: c.onSurfaceVariant }]} numberOfLines={1}>
                    Ready for AI assessment generation
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* Column 3: Metrics & Meta */}
          <View style={[styles.islandMetaCol, !isDesktop && { marginTop: 6 }]}>
            <View style={styles.islandMetaItem}>
              <UsersThree size={15} color={c.onSurfaceVariant} weight="regular" />
              <Text style={[styles.islandMetaText, { color: c.onSurfaceVariant }]}>
                {studentCount} {studentCount === 1 ? 'student' : 'students'}
              </Text>
            </View>

            {td?.kind === 'assessment' && isLocked && (
              <View style={[styles.statusChip, { backgroundColor: isDark ? 'rgba(245,158,11,0.12)' : '#FEF3C7', borderColor: isDark ? 'rgba(245,158,11,0.25)' : '#FDE68A' }]}>
                <Timer size={13} color="#D97706" weight="regular" />
                <CountdownText target={td.lockUntil} onExpire={() => fetchData()} textStyle={{ color: '#D97706', fontSize: 12, fontFamily: 'Outfit-Bold' }} />
              </View>
            )}

            {td?.kind === 'topic' && (
              <View style={[styles.statusChip, { backgroundColor: isDark ? 'rgba(16,185,129,0.12)' : '#ECFDF5', borderColor: isDark ? 'rgba(16,185,129,0.25)' : '#A7F3D0' }]}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#10B981' }} />
                <Text style={[styles.statusChipText, { color: '#059669' }]}>
                  Ready to unlock
                </Text>
              </View>
            )}
          </View>

          {/* Column 4: Action Button */}
          <View style={styles.islandActionCol}>
            {td?.kind === 'assessment' ? (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  if (isLive) {
                    navigation.navigate('ViewAssessment', {
                      assessmentId: td.assessment.id,
                      assessment: td.assessment,
                    });
                  } else {
                    Alert.alert(
                      'Assessment Already Created',
                      `You've already created an assessment for today. You can create another in ${formatHMS(Math.max(0, td.lockUntil - Date.now()))}.`
                    );
                  }
                }}
                style={[
                  styles.islandActionBtn,
                  {
                    backgroundColor: isLive ? c.primary : isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF',
                    borderColor: isLive ? c.primary : c.outlineVariant,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.islandActionText,
                    { color: isLive ? c.onPrimary : c.primary },
                  ]}
                >
                  View Submissions
                </Text>
                <CaretRight size={13} color={isLive ? c.onPrimary : c.primary} weight="bold" />
              </TouchableOpacity>
            ) : td?.kind === 'topic' ? (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  navigation.navigate('UnlockWithAI', {
                    classId: subjectId,
                    className: name,
                    unit: td.unit,
                    topic: td.topicObj,
                  });
                }}
                style={[
                  styles.islandActionBtn,
                  {
                    backgroundColor: c.primary,
                    borderColor: c.primary,
                  },
                ]}
              >
                <Text style={[styles.islandActionText, { color: c.onPrimary }]}>
                  Unlock with AI
                </Text>
                <CaretRight size={13} color={c.onPrimary} weight="bold" />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  navigation.navigate('ClassView', {
                    classId: subjectId,
                    className: name,
                  });
                }}
                style={[
                  styles.islandActionBtn,
                  {
                    backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF',
                    borderColor: c.outlineVariant,
                  },
                ]}
              >
                <Text style={[styles.islandActionText, { color: c.primary }]}>
                  Open Class
                </Text>
                <CaretRight size={13} color={c.primary} weight="bold" />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    );
  }, [c, isDark, topicData, navigation, fetchData, isDesktop]);

  return (
    <View style={[styles.container, { backgroundColor: c.bg }]}>
      <View style={{ flex: 1, overflow: 'hidden' }}>
        {/* ─── DESKTOP TOPBAR (Exact Match to Image 2) ─── */}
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
                    Dashboard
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

        {/* ─── MOBILE HEADER (Exact Match to Mobile Assignment Header) ─── */}
        {!isDesktop && (
          <View style={[styles.mobileHeaderWrap, { paddingTop: insets.top + spacing.md }]}>
            <View style={styles.mobileTopRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.mobileDashboardTitle, { color: c.onSurface }]}>Dashboard</Text>
                <Text style={[styles.mobilePendingSubtitle, { color: isDark ? c.onSurfaceVariant : '#64748B' }]}>
                  {classes.length} classes · Updated {formatRelativeTime(lastSyncedAt)}
                </Text>
                <RealtimeDateBadge variant="compact" showTime showLiveDot style={{ marginTop: 6, alignSelf: 'flex-start' }} />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <TouchableOpacity
                  onPress={() => navigation.navigate('Notifications')}
                  style={[styles.mobileBellBtn, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant }]}
                >
                  <Bell size={18} color={c.onSurface} weight="duotone" />
                  {unreadCount > 0 && <View style={styles.mobileBellDot} />}
                </TouchableOpacity>
                <TouchableOpacity onPress={() => navigation.navigate('Profile')}>
                  <SelauraAvatar index={user?.avatar ?? 1} size={34} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, paddingTop: 4 }}>
              <DesktopAnimatedFilterPills
                filters={TEACHER_FILTERS}
                activeFilter={activeFilter}
                onSelectFilter={handleSelectFilter}
                filterCounts={filterCounts}
                c={c}
                isDark={isDark}
                style={{ alignSelf: 'flex-start' }}
              />
            </View>
          </View>
        )}

        {/* ─── DESKTOP LIST HEADER & TOOLBAR (Exact Match to Image 2) ─── */}
        {isDesktop && (
          <View style={styles.desktopListHeaderWrap}>
            <View style={styles.desktopPageHeaderRow}>
              <View style={styles.desktopTitleRow}>
                <Text style={[styles.desktopTitle, { color: c.onSurface }]}>Dashboard</Text>
                <View
                  style={[
                    styles.desktopMetaPill,
                    { backgroundColor: headerSurface, borderColor: headerBorder },
                  ]}
                >
                  <Text style={[styles.desktopMetaPillText, { color: c.onSurfaceVariant }]}>
                    {classes.length} Total
                  </Text>
                  <View
                    style={[
                      styles.desktopMetaDot,
                      { backgroundColor: activeTopicEntries.length > 0 ? '#F59E0B' : c.outlineVariant },
                    ]}
                  />
                  <Text
                    style={[
                      styles.desktopMetaPillText,
                      { color: activeTopicEntries.length > 0 ? '#B45309' : c.onSurfaceVariant },
                    ]}
                  >
                    {activeTopicEntries.length} Today's Topics
                  </Text>
                  <View style={[styles.desktopMetaDot, { backgroundColor: c.outlineVariant }]} />
                  <Text style={[styles.desktopMetaPillText, { color: '#10B981', fontFamily: 'Outfit-Bold' }]}>
                    Synced {formatRelativeTime(lastSyncedAt)}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.desktopToolbar}>
              <DesktopAnimatedFilterPills
                filters={TEACHER_FILTERS}
                activeFilter={activeFilter}
                onSelectFilter={handleSelectFilter}
                filterCounts={filterCounts}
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
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    placeholder="Search classes..."
                    placeholderTextColor={c.onSurfaceVariant}
                    style={[styles.desktopSearchInput, WEB_INPUT_RESET, { color: c.onSurface }]}
                  />
                  {searchQuery.length > 0 && (
                    <TouchableOpacity activeOpacity={0.7} onPress={() => setSearchQuery('')}>
                      <X size={14} color={c.onSurfaceVariant} weight="bold" />
                    </TouchableOpacity>
                  )}
                </View>

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setSortAsc(!sortAsc)}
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
                    Sort: {sortAsc ? 'A-Z' : 'Default'}
                  </Text>
                  <CaretDown size={11} color={c.onSurfaceVariant} weight="bold" />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* ─── CONTENT ROWS (Slider Pager Pages) ─── */}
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
                const newFilter = TEACHER_FILTERS[index]?.id;
                if (newFilter && activeFilter !== newFilter) {
                  setActiveFilter(newFilter);
                }
              }}
            >
              {TEACHER_FILTERS.map((tab) => {
                const tabClasses = getFilteredClasses(tab.id);
                return (
                  <View key={tab.id} style={{ width: pageWidth || windowWidth, flex: 1 }}>
                    <ScrollView
                      contentContainerStyle={[
                        isDesktop ? styles.desktopListContent : styles.mobileListContent,
                        { paddingBottom: tabBarSpace.bottom + spacing.xl },
                        tabClasses.length === 0 && {
                          flexGrow: 1,
                          justifyContent: 'center',
                          alignItems: 'center',
                          minHeight: '80%',
                        },
                      ]}
                      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />}
                      showsVerticalScrollIndicator={false}
                    >
                      {/* Quick Actions Bar on Desktop (only on 'all' tab) */}
                      {isDesktop && tab.id === 'all' && (
                        <View style={styles.quickActionsBarDesktop}>
                          {quickActions.map((act) => {
                            const Icon = act.icon;
                            return (
                              <TouchableOpacity
                                key={act.label}
                                activeOpacity={0.75}
                                onPress={() => {
                                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                  navigation.navigate(act.route);
                                }}
                                style={[
                                  styles.quickActionTile,
                                  {
                                    backgroundColor: isDark ? c.surface : '#FFFFFF',
                                    borderColor: c.outlineVariant,
                                  },
                                ]}
                              >
                                <View
                                  style={[
                                    styles.quickActionIconWrap,
                                    {
                                      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : c.primary + '12',
                                      borderColor: isDark ? 'rgba(255,255,255,0.08)' : c.primary + '22',
                                    },
                                  ]}
                                >
                                  <Icon size={22} color={c.primary} weight="duotone" />
                                </View>
                                <View style={{ flex: 1, minWidth: 0 }}>
                                  <Text style={[styles.quickActionTileTitle, { color: c.onSurface }]} numberOfLines={1}>
                                    {act.label}
                                  </Text>
                                  <Text style={[styles.quickActionTileSub, { color: c.onSurfaceVariant }]} numberOfLines={1}>
                                    {act.subtitle}
                                  </Text>
                                </View>
                                <View
                                  style={[
                                    styles.quickActionChevronWrap,
                                    { backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#F1F5F9' },
                                  ]}
                                >
                                  <CaretRight size={13} color={c.onSurfaceVariant} weight="bold" />
                                </View>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      )}

                      {/* List of Classes / Topics */}
                      {error && classes.length === 0 ? (
                        <View style={[styles.emptyCard, { borderColor: c.outlineVariant }]}>
                          <WarningCircle size={40} color={c.error} weight="duotone" />
                          <Text style={[styles.emptyCardTitle, { color: c.onSurface }]}>Unable to load classes</Text>
                          <Text style={[styles.emptyCardMessage, { color: c.onSurfaceVariant, maxWidth: 380 }]}>
                            {error}
                          </Text>
                          <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={() => {
                              setLoading(true);
                              fetchData();
                            }}
                            style={[styles.emptyCreateBtn, { backgroundColor: c.primary, flexDirection: 'row', alignItems: 'center', gap: 6 }]}
                          >
                            <ArrowClockwise size={16} color={c.onPrimary} weight="bold" />
                            <Text style={[styles.emptyCreateBtnText, { color: c.onPrimary }]}>Retry</Text>
                          </TouchableOpacity>
                        </View>
                      ) : tabClasses.length === 0 ? (
                        <View style={[styles.emptyCard, { borderColor: c.outlineVariant }]}>
                          <NoDataIllustration width={340} height={227} style={{ marginBottom: spacing.xs }} />
                          <Text style={[styles.emptyCardTitle, { color: c.onSurface }]}>
                            {tab.id === 'topics' ? 'No topics scheduled for today' : 'No classes found'}
                          </Text>
                          <Text style={[styles.emptyCardMessage, { color: c.onSurfaceVariant }]}>
                            {searchQuery
                              ? 'No classes match your search query.'
                              : tab.id === 'topics'
                              ? 'Schedule or unlock topics to access dynamic assessments.'
                              : 'Create a class to get started.'}
                          </Text>
                          <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={() => setShowCreateModal(true)}
                            style={[styles.emptyCreateBtn, { backgroundColor: c.primary }]}
                          >
                            <Plus size={16} color={c.onPrimary} weight="bold" />
                            <Text style={[styles.emptyCreateBtnText, { color: c.onPrimary }]}>Create Class</Text>
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <View style={[styles.islandListContainer, !isDesktop && styles.islandListContainerMobile]}>
                          {tabClasses.map((cls, idx) => renderClassCard(cls, idx, tabClasses.length))}
                        </View>
                      )}
                    </ScrollView>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        )}
      </View>

      {/* Create Class Modal */}
      <CreateClassModal
        visible={showCreateModal}
        onClose={() => {
          setShowCreateModal(false);
          fetchData();
        }}
      />

      {/* Info Modal */}
      <Modal visible={showTodayInfo} transparent animationType="fade" onRequestClose={() => setShowTodayInfo(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant }]}>
            <Text style={[styles.modalTitle, { color: c.onSurface }]}>Today's Topics</Text>
            <Text style={[styles.modalSub, { color: c.onSurfaceVariant }]}>
              Shows syllabus topics that are scheduled or unlocked for assessments today. If you haven't created a class or uploaded a syllabus yet, no topics will appear here.
            </Text>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setShowTodayInfo(false)}
              style={[styles.modalBtn, { backgroundColor: c.primary }]}
            >
              <Text style={styles.modalBtnText}>Got it</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  desktopMetaPillText: {
    fontSize: 11.5,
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
    gap: 8,
    height: 40,
    paddingHorizontal: 20,
    borderRadius: 999,
  },
  desktopCreateText: {
    fontSize: 13.5,
    fontFamily: 'Outfit-Bold',
  },
  desktopToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  desktopFilterPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    padding: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  desktopFilterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
  },
  desktopFilterDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  desktopFilterText: {
    fontSize: 12.5,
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
  quickActionsBarDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: spacing['2xl'],
    paddingTop: 2,
    paddingBottom: 20,
  },
  quickActionTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  quickActionIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickActionTileTitle: {
    fontSize: 14.5,
    fontFamily: 'Outfit-Bold',
    letterSpacing: -0.2,
  },
  quickActionTileSub: {
    fontSize: 12,
    fontFamily: 'Outfit-Regular',
    marginTop: 2,
  },
  quickActionChevronWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  desktopListContent: {
    width: '100%',
  },
  islandListContainer: {
    paddingHorizontal: spacing['2xl'],
    paddingTop: spacing.sm,
    width: '100%',
  },
  islandListContainerMobile: {
    paddingHorizontal: spacing.lg,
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
  islandMobileDesc: {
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
    fontSize: 11,
    fontFamily: 'Outfit-Bold',
    letterSpacing: 0.5,
  },
  topicFocusDivider: {
    fontSize: 12,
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
  islandActionCol: {
    alignItems: 'flex-end',
    justifyContent: 'center',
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
    paddingHorizontal: spacing.xl,
    paddingVertical: 14,
  },
  desktopCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.lg,
  },
  rowIdentityCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    flex: 1,
    minWidth: 0,
  },
  rowDetailsCol: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  rowTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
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
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 7,
  },
  desktopTagText: {
    fontSize: 11,
    fontFamily: 'Outfit-Bold',
    letterSpacing: 0.2,
  },
  desktopCardTitle: {
    fontSize: 16.5,
    fontFamily: 'Outfit-Bold',
    lineHeight: 22,
  },
  desktopCardDesc: {
    fontSize: 13.5,
    fontFamily: 'Outfit-Regular',
    lineHeight: 19,
  },
  desktopCenterMetaCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 12,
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
  desktopActionsCol: {
    alignItems: 'flex-end',
    justifyContent: 'center',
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
  mobileHeaderWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  mobileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  mobileDashboardTitle: {
    fontSize: 24,
    fontFamily: 'Outfit-Bold',
  },
  mobilePendingSubtitle: {
    fontSize: 13,
    fontFamily: 'Outfit-Medium',
    marginTop: 2,
  },
  mobileBellBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  mobileBellDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
  mobileTabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xl,
    borderBottomWidth: 1,
    marginTop: spacing.sm,
  },
  mobileTabButton: {
    paddingVertical: 10,
    position: 'relative',
  },
  mobileTabText: {
    fontSize: 14,
  },
  mobileTabIndicator: {
    position: 'absolute',
    bottom: -1,
    left: 0,
    right: 0,
    height: 2.5,
    borderRadius: 2,
  },
  mobileListContent: {
    paddingTop: spacing.md,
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  modalCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: spacing.xl,
    width: '100%',
    maxWidth: 380,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: 'Outfit-Bold',
    marginBottom: spacing.sm,
  },
  modalSub: {
    fontSize: 14,
    fontFamily: 'Outfit-Regular',
    lineHeight: 22,
    marginBottom: spacing.xl,
  },
  modalBtn: {
    alignSelf: 'flex-end',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    borderRadius: 999,
  },
  modalBtnText: {
    fontSize: 14,
    fontFamily: 'Outfit-Bold',
    color: '#fff',
  },
});
