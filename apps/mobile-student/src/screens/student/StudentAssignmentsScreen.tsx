import React, { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Image, Modal, ScrollView, useWindowDimensions, Animated, Platform, ViewStyle } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Reanimated, { useSharedValue, useAnimatedStyle, withSpring, withTiming, withSequence, FadeIn, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { usePagerResize } from '../../hooks/usePagerResize';
import { useWebTrackpadSwipe } from '../../hooks/useWebTrackpadSwipe';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors } from '../../theme/neuTheme';
import { useAuthStore } from '../../stores/authStore';
import { assignmentService } from '../../services/dataService';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyView } from '../../components/ui/StateViews';
import { spacing, borderRadius } from '../../theme/tokens';
import { Assignment } from '../../types';
import { Calendar, GraduationCap, FileText, Paperclip, Clock, AlertCircle, CheckCircle } from 'lucide-react-native';
import { DotsThreeVertical, Trash, PencilSimple, Upload, FileText as PhosphorFileText } from 'phosphor-react-native';
import { format } from 'date-fns';
import { formatDueDate, formatRelativeTime, formatLastUpdated } from '../../utils/dateUtils';
import { useBottomSpacing } from '../../components/ui/NeuTabBar';

const NO_ASSIGNMENTS_ILLUSTRATION = require('../../../assets/illustartions/no-assignment2.png');

type StudentFilter = 'all' | 'pending' | 'submitted' | 'graded';

const StudentAnimatedFilterPills = <T extends string>({
  filters,
  activeFilter,
  onSelectFilter,
  colors,
  isDark,
  style,
}: {
  filters: Array<{ id: T; label: string; count?: number; alert?: boolean }>;
  activeFilter: T;
  onSelectFilter: (id: T) => void;
  colors: any;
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
        styles.filterRow,
        {
          backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
          borderColor: colors.border,
          borderWidth: 1,
          padding: 4,
          borderRadius: 999,
          position: 'relative',
          alignSelf: 'flex-start',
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
            backgroundColor: colors.brand,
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
              if (activeFilter !== f.id) {
                onSelectFilter(f.id);
              }
            }}
            style={[
              styles.filterPill,
              {
                backgroundColor: 'transparent',
                borderColor: 'transparent',
                zIndex: 1,
              },
            ]}
          >
            {f.alert && !active && <View style={styles.filterAlertDot} />}
            <Text
              style={[
                styles.filterPillText,
                {
                  color: active ? '#ffffff' : colors.textSecondary,
                  fontWeight: active ? '700' : '500',
                },
              ]}
            >
              {f.label}
              {f.count !== undefined ? ` (${f.count})` : ''}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

// ─── Skeleton matching current Student Assignments layout ───
// Desktop: title + pending badge + filter pills + 2-column card grid
// Mobile: subtitle + Ongoing/Completed/Drafts tabs + stacked cards
const StudentAssignmentsSkeleton: React.FC<{ isDark: boolean; colors: any }> = ({ isDark, colors }) => {
  const { isDesktop } = useResponsiveLayout();
  const insets = useSafeAreaInsets();
  const c = useNeuColors(isDark);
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

  const Block = ({ width, height, style, rounded = false, radius }: { width?: number | string; height: number; style?: any; rounded?: boolean; radius?: number }) => (
    <Animated.View style={[{ width, height, borderRadius: radius ?? (rounded ? 999 : 6), backgroundColor: c.skeleton, opacity }, style]} />
  );

  const DesktopCard = ({ index }: { index: number }) => (
    <View style={{ flex: 1, minWidth: 260, marginBottom: spacing.md }}>
      <View style={[styles.card, { backgroundColor: colors.cardBg, borderColor: colors.border, marginBottom: 0 }]}>
        <View style={{ flex: 1, padding: spacing.lg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
            <Block width={index % 2 === 0 ? '62%' : '52%'} height={16} />
            <Block width={64} height={20} radius={8} />
          </View>
          <Block width="92%" height={13} style={{ marginTop: 8 }} />
          <Block width="68%" height={13} style={{ marginTop: 4 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.md, gap: spacing.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1, flexWrap: 'wrap' }}>
              <Block width={96} height={12} />
              <Block width={72} height={20} rounded />
            </View>
            <Block width={64} height={30} rounded />
          </View>
        </View>
      </View>
    </View>
  );

  const MobileCard = ({ index }: { index: number }) => (
    <View
      style={[
        styles.mobileCard,
        { backgroundColor: colors.cardBg, borderColor: colors.border },
      ]}
    >
      <View style={styles.mobileCardContent}>
        <View style={styles.mobileCardTopRow}>
          <Block width={index % 2 === 0 ? 72 : 84} height={18} rounded />
          <Block width={index % 2 === 0 ? 88 : 76} height={12} />
        </View>
        <Block width={index % 2 === 0 ? '78%' : '64%'} height={16} style={{ marginTop: 2 }} />
        <Block width={index % 2 === 0 ? '52%' : '44%'} height={12} style={{ marginTop: 8 }} />
      </View>
      <Block width={38} height={38} rounded />
    </View>
  );

  if (isDesktop) {
    return (
      <View style={[styles.container, { backgroundColor: colors.bg }]}>
        {/* Header: title + pending badge + filter pills */}
        <View style={[styles.header, { paddingTop: insets.top + spacing['3xl'] }, styles.desktopBlock]}>
          <View style={styles.titleRow}>
            <Block width={184} height={24} radius={8} />
            <Block width={132} height={24} rounded />
          </View>
          <View style={[styles.filterRow, { backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)', borderColor: colors.border, borderWidth: 1, padding: 4, borderRadius: 999, alignSelf: 'flex-start' }]}>
            {[72, 86, 108, 88].map((w, i) => (
              <Block key={i} width={w} height={28} rounded />
            ))}
          </View>
        </View>
        {/* 2-column grid */}
        <View style={[styles.listContainer, { backgroundColor: colors.cardBg, borderColor: colors.border }, styles.desktopBlock]}>
          <View style={[styles.list, { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }]}>
            {[0, 1, 2, 3].map(i => <DesktopCard key={i} index={i} />)}
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Mobile header: subtitle + tabs */}
      <View style={[styles.mobileHeaderWrap, { paddingTop: insets.top + spacing.md }]}>
        <View style={{ paddingHorizontal: spacing.xl, marginBottom: spacing.md }}>
          <Block width={168} height={14} />
        </View>
        <View style={[styles.mobileTabsRow, { borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
          {[108, 132, 96].map((w, i) => (
            <View key={i} style={{ paddingVertical: 10, alignItems: 'center', position: 'relative' }}>
              <Block width={w} height={15} />
              {i === 0 && <View style={{ position: 'absolute', bottom: -1, left: 0, right: 0, height: 2.5, borderRadius: 2, backgroundColor: c.skeleton }} />}
            </View>
          ))}
        </View>
      </View>
      <View style={{ paddingTop: spacing.md }}>
        {[0, 1, 2].map(i => <MobileCard key={i} index={i} />)}
      </View>
    </View>
  );
};

export const StudentAssignmentsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsiveLayout();
  const bottomSpacing = useBottomSpacing();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [activeFilter, setActiveFilter] = useState<StudentFilter>('all');
  const MOBILE_TABS = useMemo(() => ['ongoing', 'completed', 'drafts'] as const, []);
  type MobileTab = (typeof MOBILE_TABS)[number];
  const [mobileTab, setMobileTab] = useState<MobileTab>('ongoing');
  const [savedDrafts, setSavedDrafts] = useState<Record<string, any>>({});
  const [menuItem, setMenuItem] = useState<Assignment | null>(null);

  const scrollViewRef = useRef<ScrollView>(null);
  const isProgrammaticScroll = useRef(false);
  const { width: windowWidth } = useWindowDimensions();
  const [pageWidth, setPageWidth] = useState(windowWidth);
  const pagerResizing = usePagerResize(scrollViewRef, pageWidth, MOBILE_TABS.indexOf(mobileTab), !isDesktop);

  useWebTrackpadSwipe(
    MOBILE_TABS as unknown as string[],
    mobileTab,
    (newTab) => {
      const idx = MOBILE_TABS.indexOf(newTab as MobileTab);
      setMobileTab(newTab as MobileTab);
      isProgrammaticScroll.current = true;
      scrollViewRef.current?.scrollTo({ x: idx * pageWidth, animated: true });
      setTimeout(() => { isProgrammaticScroll.current = false; }, 500);
    },
    !isDesktop
  );

  const selectTab = (tabKey: MobileTab) => {
    setMobileTab(tabKey);
    const idx = MOBILE_TABS.indexOf(tabKey);
    if (idx !== -1 && scrollViewRef.current) {
      isProgrammaticScroll.current = true;
      scrollViewRef.current.scrollTo({ x: idx * pageWidth, animated: true });
      setTimeout(() => { isProgrammaticScroll.current = false; }, 400);
    }
  };

  const loadAssignments = useCallback(async () => {
    try {
      setLoadError('');
      const data = await assignmentService.listForStudent();
      const sorted = (data || []).sort((a: any, b: any) => {
        const aSub = !!a.submission;
        const bSub = !!b.submission;
        if (!aSub && bSub) return -1;
        if (aSub && !bSub) return 1;

        if (!aSub && !bSub) {
          if (a.due_date && b.due_date) {
            const diff = new Date(a.due_date).getTime() - new Date(b.due_date).getTime();
            if (diff !== 0) return diff;
          } else if (a.due_date) {
            return -1;
          } else if (b.due_date) {
            return 1;
          }
        }

        const ta = new Date(a.created_at || 0).getTime();
        const tb = new Date(b.created_at || 0).getTime();
        return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0);
      });
      setAssignments(sorted);
    } catch (err: any) {
      setLoadError(err?.response?.data?.message || err?.message || 'Failed to load assignments');
    } finally { setLoading(false); }
  }, []);

  const loadLocalDrafts = useCallback(async () => {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const draftKeys = keys.filter(k => k.startsWith('assignment_draft_'));
      if (draftKeys.length > 0) {
        const pairs = await AsyncStorage.multiGet(draftKeys);
        const map: Record<string, any> = {};
        pairs.forEach(([k, v]) => {
          if (v) {
            try {
              const parsed = JSON.parse(v);
              const id = k.replace('assignment_draft_', '');
              map[id] = parsed;
            } catch {}
          }
        });
        setSavedDrafts(map);
      } else {
        setSavedDrafts({});
      }
    } catch {}
  }, []);

  useEffect(() => {
    loadAssignments();
    loadLocalDrafts();
  }, [loadAssignments, loadLocalDrafts]);

  useFocusEffect(
    useCallback(() => {
      loadAssignments();
      loadLocalDrafts();
    }, [loadAssignments, loadLocalDrafts])
  );

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadAssignments(), loadLocalDrafts()]);
    setRefreshing(false);
  }, [loadAssignments, loadLocalDrafts]);

  const handleRetry = useCallback(() => {
    setLoading(true);
    loadAssignments();
    loadLocalDrafts();
  }, [loadAssignments, loadLocalDrafts]);

  const handleDiscardDraft = async (assignmentId: string) => {
    try {
      await AsyncStorage.removeItem(`assignment_draft_${assignmentId}`);
      setSavedDrafts(prev => {
        const next = { ...prev };
        delete next[assignmentId];
        return next;
      });
    } catch {}
  };

  const unsubmittedCount = useMemo(() => assignments.filter(a => !a.submission).length, [assignments]);
  const submittedCount = useMemo(() => assignments.filter(a => a.submission && a.submission.status !== 'graded').length, [assignments]);
  const gradedCount = useMemo(() => assignments.filter(a => a.submission?.status === 'graded').length, [assignments]);

  const filteredAssignments = useMemo(() => {
    switch (activeFilter) {
      case 'pending':
        return assignments.filter(a => !a.submission);
      case 'submitted':
        return assignments.filter(a => a.submission && a.submission.status !== 'graded');
      case 'graded':
        return assignments.filter(a => a.submission?.status === 'graded');
      default:
        return assignments;
    }
  }, [assignments, activeFilter]);

  const ongoingAssignments = useMemo(() => assignments.filter(a => !a.submission), [assignments]);
  const completedAssignments = useMemo(() => assignments.filter(a => !!a.submission), [assignments]);
  const draftsAssignments = useMemo(() => {
    const matched = assignments.filter(a => !!savedDrafts[a.id] || a.status === 'draft');
    const matchedIds = new Set(matched.map(m => m.id));
    const extraDrafts: Assignment[] = Object.entries(savedDrafts)
      .filter(([id]) => !matchedIds.has(id))
      .map(([id, d]: [string, any]) => ({
        id,
        title: d.title || 'Untitled Draft',
        description: d.notes || '',
        due_date: d.savedAt ? new Date(d.savedAt).toISOString() : '',
        max_score: 100,
        status: 'draft',
        teacher_id: '',
        updated_at: d.savedAt ? new Date(d.savedAt).toISOString() : '',
        created_at: d.savedAt ? new Date(d.savedAt).toISOString() : '',
      } as unknown as Assignment));
    return [...matched, ...extraDrafts];
  }, [assignments, savedDrafts]);

  if (loading) return <StudentAssignmentsSkeleton isDark={isDark} colors={colors} />;

  const FILTERS: Array<{ id: StudentFilter; label: string; count: number; alert?: boolean }> = [
    { id: 'all', label: 'All', count: assignments.length },
    { id: 'pending', label: 'To-Do', count: unsubmittedCount, alert: unsubmittedCount > 0 },
    { id: 'submitted', label: 'Submitted', count: submittedCount },
    { id: 'graded', label: 'Graded', count: gradedCount },
  ];

  const renderDesktopItem = ({ item }: { item: Assignment }) => {
    const isUnsubmitted = !item.submission;
    const dueTime = item.due_date ? new Date(item.due_date).getTime() : null;
    const isPastDue = dueTime !== null && dueTime < Date.now();
    const isUrgent = dueTime !== null && dueTime >= Date.now() && dueTime - Date.now() <= 24 * 60 * 60 * 1000;
    const attachments = item.assignment_attachments || [];

    let barColor = '#F59E0B';
    let statusLabel = 'Not Submitted';
    let statusBg = isDark ? 'rgba(245, 158, 11, 0.16)' : 'rgba(245, 158, 11, 0.12)';
    let cardBg = isDark ? 'rgba(245, 158, 11, 0.04)' : '#FFFCF5';

    if (item.submission) {
      if (item.submission.status === 'graded') {
        barColor = '#10B981';
        statusLabel = `Graded: ${item.submission.score ?? '—'}/${item.max_score || 100}`;
        statusBg = isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.1)';
        cardBg = colors.cardBg;
      } else {
        barColor = '#3B82F6';
        statusLabel = 'Submitted';
        statusBg = isDark ? 'rgba(59, 130, 246, 0.16)' : 'rgba(59, 130, 246, 0.1)';
        cardBg = colors.cardBg;
      }
    } else if (isPastDue) {
      barColor = '#EF4444';
      statusLabel = 'Overdue · Unsubmitted';
      statusBg = isDark ? 'rgba(239, 68, 68, 0.2)' : 'rgba(239, 68, 68, 0.12)';
      cardBg = isDark ? 'rgba(239, 68, 68, 0.06)' : '#FFF8F8';
    } else if (isUrgent) {
      barColor = '#F59E0B';
      statusLabel = 'Due Soon · Action Needed';
      statusBg = isDark ? 'rgba(245, 158, 11, 0.22)' : '#FEF3C7';
      cardBg = isDark ? 'rgba(245, 158, 11, 0.08)' : '#FFFDF2';
    }

    return (
      <Reanimated.View entering={FadeIn.duration(200)} style={styles.cardDesktop}>
        <TouchableOpacity
          activeOpacity={0.85}
          style={[
            styles.card,
            {
              backgroundColor: cardBg,
              borderColor: isUnsubmitted
                ? (isPastDue ? '#EF4444' : isUrgent ? '#F59E0B' : colors.brand)
                : colors.border,
              borderWidth: isUnsubmitted ? 1.5 : 1,
            },
          ]}
          onPress={() => navigation.navigate('StudentAssignmentSubmit', { assignmentId: item.id, title: item.title })}
        >
          <View style={{ flex: 1, padding: spacing.lg }}>
            <View style={styles.cardHeaderRow}>
              <Text style={[styles.cardTitle, { color: colors.textPrimary, flex: 1 }]} numberOfLines={2}>
                {item.title}
              </Text>
              {isUnsubmitted && (
                <View
                  style={[
                    styles.actionRequiredBadge,
                    {
                      backgroundColor: isPastDue
                        ? (isDark ? 'rgba(239,68,68,0.18)' : '#FEE2E2')
                        : (isDark ? 'rgba(245,158,11,0.18)' : '#FEF3C7'),
                      borderColor: isPastDue
                        ? (isDark ? 'rgba(239,68,68,0.35)' : '#FCA5A5')
                        : (isDark ? 'rgba(245,158,11,0.35)' : '#FCD34D'),
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.actionRequiredText,
                      { color: isPastDue ? '#EF4444' : '#D97706' },
                    ]}
                  >
                    {isPastDue ? 'OVERDUE' : isUrgent ? 'DUE SOON' : 'TO-DO'}
                  </Text>
                </View>
              )}
            </View>

            {item.description ? (
              <Text style={[styles.cardDesc, { color: colors.textSecondary }]} numberOfLines={2}>
                {item.description}
              </Text>
            ) : null}

            <View style={styles.bottomRow}>
              <View style={styles.rowMeta}>
                <View style={styles.metaTextWrapper}>
                  <Calendar size={14} color={isPastDue ? '#EF4444' : colors.textMuted} />
                  <Text style={[styles.metaText, { color: isPastDue ? '#EF4444' : colors.textMuted }]}>
                    {formatDueDate(item.due_date)}
                  </Text>
                </View>
                
                {attachments.length > 0 && (
                  <View style={styles.metaTextWrapper}>
                    <Paperclip size={14} color={colors.textMuted} />
                    <Text style={[styles.metaText, { color: colors.textMuted }]}>
                      {attachments.length} file{attachments.length > 1 ? 's' : ''}
                    </Text>
                  </View>
                )}

                <View style={[styles.statusBadge, { backgroundColor: statusBg }]}>
                  <Text style={[styles.statusText, { color: barColor }]}>{statusLabel}</Text>
                </View>
              </View>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => navigation.navigate('StudentAssignmentSubmit', { assignmentId: item.id, title: item.title })}
                style={[
                  styles.submitPill,
                  {
                    backgroundColor: isUnsubmitted
                      ? (isPastDue ? '#EF4444' : colors.brand)
                      : isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.submitPillText,
                    {
                      color: isUnsubmitted ? '#ffffff' : colors.textPrimary,
                      fontWeight: isUnsubmitted ? '700' : '600',
                    },
                  ]}
                >
                  {isUnsubmitted ? 'Submit' : 'View'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Reanimated.View>
    );
  };

  const renderMobileCard = ({ item }: { item: Assignment }) => {
    const hasDraft = mobileTab === 'drafts' || item.status === 'draft' || !!savedDrafts[item.id];
    const dueTime = item.due_date ? new Date(item.due_date).getTime() : null;
    const isPastDue = dueTime !== null && dueTime < Date.now();
    const isUrgent = dueTime !== null && dueTime >= Date.now() && dueTime - Date.now() <= 24 * 60 * 60 * 1000;
    const hasSubmitted = !!item.submission;
    const isGraded = item.submission?.status === 'graded';

    let badgeLabel = 'Draft Saved';
    let badgeBg = isDark ? 'rgba(255,255,255,0.08)' : '#F1F5F9';
    let badgeFg = isDark ? '#E2E8F0' : '#334155';

    if (mobileTab === 'drafts' || hasDraft) {
      badgeLabel = 'Draft Saved';
      badgeBg = isDark ? 'rgba(255,255,255,0.08)' : '#F1F5F9';
      badgeFg = isDark ? '#E2E8F0' : '#334155';
    } else if (mobileTab === 'completed' || hasSubmitted) {
      if (isGraded) {
        badgeLabel = 'Graded';
        badgeBg = isDark ? 'rgba(16,185,129,0.18)' : '#D1FAE5';
        badgeFg = '#059669';
      } else {
        badgeLabel = 'Submitted';
        badgeBg = isDark ? 'rgba(59,130,246,0.18)' : '#DBEAFE';
        badgeFg = '#2563EB';
      }
    } else {
      if (isPastDue) {
        badgeLabel = 'Overdue';
        badgeBg = isDark ? 'rgba(239,68,68,0.18)' : '#FEE2E2';
        badgeFg = '#EF4444';
      } else if (isUrgent) {
        badgeLabel = 'Due Soon';
        badgeBg = isDark ? 'rgba(245,158,11,0.18)' : '#FEF3C7';
        badgeFg = '#D97706';
      } else {
        badgeLabel = 'To-Do';
        badgeBg = isDark ? 'rgba(13,148,136,0.15)' : 'rgba(13,148,136,0.1)';
        badgeFg = colors.brand;
      }
    }

    let subtitleText = '';
    if (mobileTab === 'drafts' || hasDraft) {
      const draftTime = savedDrafts[item.id]?.savedAt || (item as any).updated_at || item.created_at;
      subtitleText = `Last edited ${formatRelativeTime(draftTime)}`;
    } else if (mobileTab === 'completed' || hasSubmitted) {
      const subDate = item.submission?.submitted_at || item.due_date;
      if (isGraded) {
        subtitleText = `Score: ${item.submission?.score}/${item.max_score || 100} · Submitted ${formatDueDate(subDate)}`;
      } else {
        subtitleText = `Submitted ${formatDueDate(subDate)}`;
      }
    } else {
      subtitleText = item.due_date ? `Due: ${formatDueDate(item.due_date)}` : 'No due date';
    }

    const subjectLabel = item.class?.name || (item as any).subject_name || (item as any).class_name || 'Physics 101';

    return (
      <Reanimated.View entering={FadeIn.duration(200)}>
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => navigation.navigate('StudentAssignmentSubmit', { assignmentId: item.id, title: item.title })}
          style={[
            styles.mobileCard,
            {
              backgroundColor: !hasSubmitted
                ? (isPastDue ? (isDark ? 'rgba(239,68,68,0.06)' : '#FFF8F8') : isUrgent ? (isDark ? 'rgba(245,158,11,0.06)' : '#FFFDF2') : (isDark ? 'rgba(45,212,191,0.06)' : '#F5FBFA'))
                : (isDark ? colors.cardBg : '#FFFFFF'),
              borderColor: !hasSubmitted
                ? (isPastDue ? 'rgba(239,68,68,0.45)' : isUrgent ? 'rgba(245,158,11,0.45)' : colors.brand)
                : (isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0'),
              borderWidth: !hasSubmitted ? 1.5 : 1,
            },
          ]}
        >
          <View style={styles.mobileCardContent}>
            <View style={styles.mobileCardTopRow}>
              <View style={[styles.mobileBadgePill, { backgroundColor: badgeBg }]}>
                <Text style={[styles.mobileBadgeText, { color: badgeFg }]}>{badgeLabel}</Text>
              </View>
              <Text style={[styles.mobileSubjectText, { color: colors.textSecondary }]} numberOfLines={1}>
                {subjectLabel}
              </Text>
            </View>

            <Text style={[styles.mobileCardTitle, { color: colors.textPrimary }]} numberOfLines={2}>
              {item.title}
            </Text>

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs, marginTop: 2 }}>
              <Text style={[styles.mobileCardSubtitle, { color: colors.textSecondary, flex: 1 }]} numberOfLines={1}>
                {subtitleText}
              </Text>
              {(item.updated_at && !hasDraft) ? (
                <Text style={{ fontSize: 12.5, fontFamily: 'Outfit-Regular', color: colors.textMuted }}>
                  {formatRelativeTime(item.updated_at)}
                </Text>
              ) : null}
            </View>
          </View>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={(e) => {
              e.stopPropagation();
              setMenuItem(item);
            }}
            style={[styles.mobileKebabCircle, { backgroundColor: colors.brand }]}
          >
            <DotsThreeVertical size={18} color="#FFFFFF" weight="bold" />
          </TouchableOpacity>
        </TouchableOpacity>
      </Reanimated.View>
    );
  };

  const renderMobileEmptyState = (tabKey: MobileTab = mobileTab) => {
    if (loadError) {
      return (
        <View style={styles.mobileEmptyWrap}>
          <Text style={[styles.mobileEmptyTitle, { color: colors.textPrimary }]}>Failed to load assignments</Text>
          <Text style={[styles.mobileEmptyMsg, { color: colors.textSecondary }]}>{loadError}</Text>
          <TouchableOpacity activeOpacity={0.8} onPress={handleRetry} style={[styles.mobileRetryBtn, { backgroundColor: colors.brand }]}>
            <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: '#fff' }}>Retry</Text>
          </TouchableOpacity>
        </View>
      );
    }
    if (tabKey === 'drafts') {
      return (
        <View style={styles.mobileEmptyWrap}>
          <Image source={NO_ASSIGNMENTS_ILLUSTRATION} style={styles.mobileEmptyImage} resizeMode="contain" />
          <Text style={[styles.mobileEmptyTitle, { color: colors.textPrimary }]}>No drafts saved</Text>
          <Text style={[styles.mobileEmptyMsg, { color: colors.textSecondary }]}>
            Any submissions you save as draft will appear here.
          </Text>
        </View>
      );
    }
    if (tabKey === 'completed') {
      return (
        <View style={styles.mobileEmptyWrap}>
          <Image source={NO_ASSIGNMENTS_ILLUSTRATION} style={styles.mobileEmptyImage} resizeMode="contain" />
          <Text style={[styles.mobileEmptyTitle, { color: colors.textPrimary }]}>No completed assignments</Text>
          <Text style={[styles.mobileEmptyMsg, { color: colors.textSecondary }]}>
            Submitted assignments will appear here once turned in.
          </Text>
        </View>
      );
    }
    return (
      <View style={styles.mobileEmptyWrap}>
        <Image source={NO_ASSIGNMENTS_ILLUSTRATION} style={styles.mobileEmptyImage} resizeMode="contain" />
        <Text style={[styles.mobileEmptyTitle, { color: colors.textPrimary }]}>All caught up!</Text>
        <Text style={[styles.mobileEmptyMsg, { color: colors.textSecondary }]}>
          You have no pending assignments to submit right now.
        </Text>
      </View>
    );
  };

  const renderDesktopEmpty = () => {
    if (loadError) {
      return (
        <EmptyView
          title="Failed to load assignments"
          message={loadError}
          action={
            <TouchableOpacity activeOpacity={0.8} onPress={handleRetry} style={{ paddingVertical: 10, paddingHorizontal: 22, borderRadius: 999, backgroundColor: colors.brand }}>
              <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: '#fff' }}>Retry</Text>
            </TouchableOpacity>
          }
        />
      );
    }
    return (
      <View style={styles.emptyContainer}>
        <Image
          source={NO_ASSIGNMENTS_ILLUSTRATION}
          style={styles.emptyIllustration}
          resizeMode="contain"
        />
        <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
          {activeFilter === 'pending' ? 'All caught up!' : 'No assignments found'}
        </Text>
        <Text style={[styles.emptyMessage, { color: colors.textSecondary }]}>
          {activeFilter === 'pending'
            ? 'You have no pending tasks to do right now.'
            : 'No assignments match your selected filter.'}
        </Text>
        {activeFilter !== 'all' && (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setActiveFilter('all')}
            style={[styles.clearFilterBtn, { borderColor: colors.border }]}
          >
            <Text style={[styles.clearFilterBtnText, { color: colors.brand }]}>
              View all assignments
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {isDesktop ? (
        <View style={[styles.header, { paddingTop: insets.top + spacing['3xl'] }, styles.desktopBlock]}>
          <View style={styles.titleRow}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>My Assignments</Text>
            {unsubmittedCount > 0 && (
              <View style={[styles.pendingSummaryBadge, { backgroundColor: isDark ? 'rgba(245,158,11,0.2)' : '#FEF3C7' }]}>
                <Clock size={12} color="#D97706" />
                <Text style={styles.pendingSummaryText}>
                  {unsubmittedCount} {unsubmittedCount === 1 ? 'task' : 'tasks'} to do
                </Text>
              </View>
            )}
          </View>

          <StudentAnimatedFilterPills<StudentFilter>
            filters={FILTERS}
            activeFilter={activeFilter}
            onSelectFilter={setActiveFilter}
            colors={colors}
            isDark={isDark}
          />
        </View>
      ) : (
        <View style={[styles.mobileHeaderWrap, { paddingTop: insets.top + spacing.md }]}>
          <Text style={[styles.mobilePendingSubtitle, { color: isDark ? colors.textSecondary : '#64748B' }]}>
            {unsubmittedCount} total assignment{unsubmittedCount === 1 ? '' : 's'} pending
          </Text>

          <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, paddingTop: 6 }}>
            <StudentAnimatedFilterPills
              filters={[
                { id: 'ongoing' as MobileTab, label: 'Ongoing', count: ongoingAssignments.length },
                { id: 'completed' as MobileTab, label: 'Completed', count: completedAssignments.length },
                { id: 'drafts' as MobileTab, label: 'Drafts', count: draftsAssignments.length },
              ]}
              activeFilter={mobileTab}
              onSelectFilter={selectTab}
              colors={colors}
              isDark={isDark}
              style={{ alignSelf: 'flex-start' }}
            />
          </View>
        </View>
      )}

      <View
        style={[styles.listContainer, isDesktop ? { backgroundColor: colors.cardBg, borderColor: colors.border } : styles.listContainerMobile, isDesktop && styles.desktopBlock]}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0 && Math.abs(w - pageWidth) > 1) setPageWidth(w);
        }}
      >
        {isDesktop ? (
          <FlatList
            key="desktop"
            data={filteredAssignments}
            numColumns={2}
            keyExtractor={item => item.id}
            columnWrapperStyle={styles.column}
            contentContainerStyle={[
              styles.list,
              { paddingBottom: insets.bottom + spacing.xl },
              filteredAssignments.length === 0 && { flexGrow: 1, justifyContent: 'center' },
            ]}
            refreshing={refreshing}
            onRefresh={handleRefresh}
            renderItem={renderDesktopItem}
            ListEmptyComponent={renderDesktopEmpty()}
          />
        ) : (
          <ScrollView
            ref={scrollViewRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            style={{ flex: 1 }}
            scrollEventThrottle={16}
            onScroll={(e) => {
              if (isProgrammaticScroll.current || pagerResizing.current) return;
              const index = Math.round(e.nativeEvent.contentOffset.x / pageWidth);
              const newTab = MOBILE_TABS[index];
              if (newTab && mobileTab !== newTab) {
                setMobileTab(newTab);
              }
            }}
          >
            {MOBILE_TABS.map((tabKey) => {
              const tabData = tabKey === 'ongoing'
                ? ongoingAssignments
                : tabKey === 'completed'
                  ? completedAssignments
                  : draftsAssignments;

              return (
                <View key={tabKey} style={{ width: pageWidth, flex: 1 }}>
                  <FlatList
                    key={`mobile-${tabKey}`}
                    data={tabData}
                    keyExtractor={item => item.id}
                    contentContainerStyle={[
                      styles.list,
                      { paddingBottom: bottomSpacing.bottomSpacing + spacing.xl },
                      tabData.length === 0 && { flexGrow: 1, justifyContent: 'center' },
                    ]}
                    refreshing={refreshing}
                    onRefresh={handleRefresh}
                    renderItem={renderMobileCard}
                    ListEmptyComponent={renderMobileEmptyState(tabKey)}
                  />
                </View>
              );
            })}
          </ScrollView>
        )}
      </View>

      <Modal visible={!!menuItem} transparent animationType="fade" onRequestClose={() => setMenuItem(null)}>
        <View style={[StyleSheet.absoluteFill, styles.menuBackdrop]}>
          <TouchableOpacity activeOpacity={1} onPress={() => setMenuItem(null)} style={StyleSheet.absoluteFill} />
          <View style={[styles.menuCard, { backgroundColor: isDark ? colors.cardBg : '#ffffff' }]}>
            <View style={[styles.menuHeader, { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }]}>
              <Text style={[styles.menuHeaderText, { color: colors.textSecondary }]} numberOfLines={1}>{menuItem?.title}</Text>
            </View>
            {menuItem && (
              <>
                {(savedDrafts[menuItem.id] || menuItem.status === 'draft') ? (
                  <>
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => {
                        const target = menuItem;
                        setMenuItem(null);
                        navigation.navigate('StudentAssignmentSubmit', { assignmentId: target.id, title: target.title });
                      }}
                      style={styles.menuRow}
                    >
                      <PencilSimple size={18} color={colors.brand} weight="duotone" />
                      <Text style={[styles.menuRowText, { color: colors.brand }]}>Continue Draft</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => {
                        const targetId = menuItem.id;
                        setMenuItem(null);
                        handleDiscardDraft(targetId);
                      }}
                      style={[styles.menuRow, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}
                    >
                      <Trash size={18} color="#EF4444" weight="duotone" />
                      <Text style={[styles.menuRowText, { color: '#EF4444' }]}>Discard Draft</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => {
                      const target = menuItem;
                      setMenuItem(null);
                      navigation.navigate('StudentAssignmentSubmit', { assignmentId: target.id, title: target.title });
                    }}
                    style={styles.menuRow}
                  >
                    {menuItem.submission ? (
                      <>
                        <PhosphorFileText size={18} color={colors.brand} weight="duotone" />
                        <Text style={[styles.menuRowText, { color: colors.brand }]}>View Submission</Text>
                      </>
                    ) : (
                      <>
                        <Upload size={18} color={colors.brand} weight="duotone" />
                        <Text style={[styles.menuRowText, { color: colors.brand }]}>Submit Assignment</Text>
                      </>
                    )}
                  </TouchableOpacity>
                )}
                <TouchableOpacity activeOpacity={0.7} onPress={() => setMenuItem(null)} style={[styles.menuRow, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
                  <Text style={[styles.menuRowText, { color: colors.textSecondary }]}>Cancel</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, overflow: 'hidden' },
  desktopBlock: { width: '100%', maxWidth: 1120, alignSelf: 'center' },
  column: { gap: spacing.md },
  cardDesktop: { flex: 1 },
  header: { padding: spacing.xl, paddingBottom: spacing.sm, paddingTop: spacing['3xl'] },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  title: { fontSize: 24, fontWeight: '700' },
  pendingSummaryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  pendingSummaryText: { fontSize: 12, fontFamily: 'Outfit-Bold', color: '#D97706' },
  filterRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.xs },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterPillText: { fontSize: 13, fontFamily: 'Outfit-Medium' },
  filterAlertDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#F59E0B' },
  listContainer: {
    flex: 1,
    marginHorizontal: spacing.xl,
    marginBottom: spacing.xl,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  list: { padding: spacing.xl, paddingTop: spacing.lg },
  emptyContainer: {
    paddingVertical: spacing['4xl'],
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 380,
  },
  emptyIllustration: {
    width: 190,
    height: 170,
    marginBottom: spacing.md,
  },
  emptyTitle: {
    fontSize: 20,
    fontFamily: 'Outfit-Bold',
    textAlign: 'center',
  },
  emptyMessage: {
    fontSize: 13,
    fontFamily: 'Outfit-Medium',
    lineHeight: 19,
    textAlign: 'center',
    maxWidth: 380,
    marginTop: 6,
  },
  clearFilterBtn: {
    marginTop: spacing.xl,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  clearFilterBtnText: {
    fontSize: 13,
    fontFamily: 'Outfit-Bold',
  },
  card: { flexDirection: 'row', borderRadius: borderRadius.md, borderWidth: 1, marginBottom: spacing.md, overflow: 'hidden' },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  cardTitle: { fontSize: 16, fontFamily: 'Outfit-Bold', lineHeight: 22 },
  actionRequiredBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  actionRequiredText: { fontSize: 11.5, fontFamily: 'Outfit-Bold', letterSpacing: 0.3 },
  cardDesc: { fontSize: 14.5, marginTop: 4, fontFamily: 'Outfit-Regular', lineHeight: 21 },
  bottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.md, gap: spacing.sm },
  rowMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, flex: 1 },
  metaTextWrapper: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 13, fontFamily: 'Outfit-Medium' },
  statusBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 4.5, borderRadius: 999 },
  statusText: { fontSize: 12, fontFamily: 'Outfit-Bold' },
  submitPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitPillText: { fontSize: 13, fontFamily: 'Outfit-Bold' },
  listContainerMobile: {
    marginHorizontal: 0,
    borderRadius: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
  },
  mobileHeaderWrap: {
    paddingTop: spacing.md,
    backgroundColor: 'transparent',
  },
  mobilePendingSubtitle: {
    fontSize: 14,
    fontFamily: 'Outfit-Medium',
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.md,
  },
  mobileTabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing['2xl'],
    borderBottomWidth: 1,
  },
  mobileTabButton: {
    paddingVertical: 10,
    position: 'relative',
    alignItems: 'center',
  },
  mobileTabText: {
    fontSize: 15,
  },
  mobileTabIndicator: {
    position: 'absolute',
    bottom: -1,
    left: 0,
    right: 0,
    height: 2.5,
    borderRadius: 2,
  },
  mobileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.lg,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: spacing.md,
    marginHorizontal: spacing.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  mobileCardContent: {
    flex: 1,
    paddingRight: spacing.md,
  },
  mobileCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  mobileBadgePill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  mobileBadgeText: {
    fontSize: 11,
    fontFamily: 'Outfit-Bold',
    letterSpacing: 0.2,
  },
  mobileSubjectText: {
    fontSize: 12,
    fontFamily: 'Outfit-Medium',
    flexShrink: 1,
  },
  mobileCardTitle: {
    fontSize: 16,
    fontFamily: 'Outfit-Bold',
    lineHeight: 22,
    marginTop: 2,
  },
  mobileCardSubtitle: {
    fontSize: 12,
    fontFamily: 'Outfit-Medium',
    marginTop: 6,
  },
  mobileKebabCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  mobileEmptyWrap: {
    paddingVertical: 48,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileEmptyImage: {
    width: 160,
    height: 140,
    marginBottom: spacing.md,
  },
  mobileEmptyTitle: {
    fontSize: 18,
    fontFamily: 'Outfit-Bold',
    textAlign: 'center',
  },
  mobileEmptyMsg: {
    fontSize: 13,
    fontFamily: 'Outfit-Medium',
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 4,
    maxWidth: 280,
  },
  mobileRetryBtn: {
    marginTop: spacing.lg,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 999,
  },
  menuBackdrop: { backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  menuCard: { width: '100%', maxWidth: 320, borderRadius: 18, overflow: 'hidden' },
  menuHeader: { paddingHorizontal: 18, paddingVertical: 13 },
  menuHeaderText: { fontSize: 12, fontFamily: 'Outfit-Medium' },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 15,
  },
  menuRowText: { fontSize: 15, fontFamily: 'Outfit-Medium' },
});
