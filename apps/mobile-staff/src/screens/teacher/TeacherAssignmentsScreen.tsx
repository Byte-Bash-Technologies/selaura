import React, { useCallback, useEffect, useState, useMemo, useRef } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Modal, ScrollView, TextInput, KeyboardAvoidingView, Platform, useWindowDimensions, Animated } from 'react-native';
import Reanimated, { LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { usePagerResize } from '../../hooks/usePagerResize';
import { useWebTrackpadSwipe } from '../../hooks/useWebTrackpadSwipe';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors } from '../../theme/neuTheme';
import { assignmentService, classService } from '../../services/dataService';
import { useUIStore } from '../../stores/uiStore';
import { Button } from '../../components/ui/Button';
import { EmptyView } from '../../components/ui/StateViews';
import { GlassBottomSheet } from '../../components/ui/GlassBottomSheet';
import { spacing, borderRadius, fabStyle } from '../../theme/tokens';
import { Assignment, Class } from '../../types';
import { FileText, Calendar, Users, Plus, PencilSimple, ClipboardText, DotsThreeVertical, Bell, Clock } from 'phosphor-react-native';
import { format, addDays } from 'date-fns';
import { formatDueDate, formatRelativeTime, formatLastUpdated } from '../../utils/dateUtils';
import { RealtimeDateBadge } from '../../components/ui/RealtimeDateBadge';
import { useBottomSpacing } from '../../components/ui/NeuTabBar';

const DEFAULT_DUE_DATE = format(addDays(new Date(), 7), 'yyyy-MM-dd');

// ─── Skeleton matching current Teacher Assignments layout ───
// Desktop: breadcrumb + date badge + bell header, big title, 2-column card grid
// Mobile: title + subtitle + bell, Ongoing/Completed/Drafts tabs, stacked cards + FAB
const TeacherAssignmentsSkeleton: React.FC<{ isDark: boolean; colors: any }> = ({ isDark, colors }) => {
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

  const Card = ({ index }: { index: number }) => (
    <View style={[styles.card, { backgroundColor: colors.cardBg, borderColor: colors.border, marginBottom: 0 }]}>
      <View style={{ flex: 1, padding: spacing.lg }}>
        <Block width={index % 2 === 0 ? '64%' : '52%'} height={16} />
        <Block width="90%" height={13} style={{ marginTop: 8 }} />
        <Block width="66%" height={13} style={{ marginTop: 4 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.md, gap: spacing.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1, flexWrap: 'wrap' }}>
            <Block width={92} height={12} />
            <Block width={72} height={12} />
            <Block width={64} height={20} rounded />
          </View>
          <Block width={32} height={32} radius={8} />
        </View>
      </View>
    </View>
  );

  if (isDesktop) {
    return (
      <View style={[styles.container, { backgroundColor: colors.bg }]}>
        <View style={{ flex: 1, overflow: 'hidden', marginTop: spacing.lg, marginBottom: spacing.lg, marginRight: spacing.lg, borderRadius: 28, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardBg }}>
          {/* Breadcrumb header */}
          <View style={{ borderBottomWidth: 1, borderBottomColor: colors.border, paddingHorizontal: spacing['2xl'], paddingTop: spacing.xl, paddingBottom: spacing.lg }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.lg }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Block width={56} height={13} />
                <Block width={10} height={13} />
                <Block width={52} height={13} />
                <Block width={10} height={13} />
                <Block width={84} height={13} />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <Block width={128} height={32} rounded />
                <Block width={40} height={40} rounded />
              </View>
            </View>
          </View>
          {/* Big title */}
          <View style={{ paddingHorizontal: spacing['2xl'], paddingTop: spacing.xl, paddingBottom: spacing.md }}>
            <Block width={220} height={30} radius={8} />
          </View>
          {/* 2-column grid */}
          <View style={{ flex: 1, paddingHorizontal: spacing.xl, paddingBottom: spacing.xl }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
              {[0, 1, 2, 3].map(i => (
                <View key={i} style={{ flex: 1, minWidth: 300 }}>
                  <Card index={i} />
                </View>
              ))}
            </View>
          </View>
        </View>
        {/* FAB placeholder */}
        <View style={{ position: 'absolute', right: 20, bottom: 110, width: 52, height: 52, borderRadius: 26, backgroundColor: c.skeleton, opacity: 0.5 }} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Mobile header: title + subtitle + bell + tabs */}
      <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm }}>
          <View style={{ gap: 6 }}>
            <Block width={172} height={24} radius={8} />
            <Block width={148} height={13} />
          </View>
          <Block width={38} height={38} rounded />
        </View>
        <View style={[styles.mobileTabsRow, { borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
          {[108, 132, 96].map((w, i) => (
            <View key={i} style={{ paddingVertical: 10, alignItems: 'center', position: 'relative' }}>
              <Block width={w} height={14} />
              {i === 0 && <View style={{ position: 'absolute', bottom: -1, left: 0, right: 0, height: 2.5, borderRadius: 2, backgroundColor: c.skeleton }} />}
            </View>
          ))}
        </View>
      </View>
      <View style={{ paddingTop: spacing.md, paddingHorizontal: 0 }}>
        {[0, 1, 2].map(i => (
          <View key={i} style={{ paddingHorizontal: spacing.xl, marginBottom: spacing.md }}>
            <Card index={i} />
          </View>
        ))}
      </View>
      {/* FAB placeholder */}
      <View style={{ position: 'absolute', right: 20, bottom: 110, width: 52, height: 52, borderRadius: 26, backgroundColor: c.skeleton, opacity: 0.5 }} />
    </View>
  );
};

export const TeacherAssignmentsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsiveLayout();
  const { showAlert } = useUIStore();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [dueDate, setDueDate] = useState(DEFAULT_DUE_DATE);
  const [maxScore, setMaxScore] = useState('100');
  const [createLoading, setCreateLoading] = useState(false);
  const [menuItem, setMenuItem] = useState<Assignment | null>(null);

  const bottomSpacing = useBottomSpacing();
  const TEACHER_TABS = useMemo(() => ['ongoing', 'completed', 'drafts'] as const, []);
  type TeacherTab = (typeof TEACHER_TABS)[number];
  const [activeTab, setActiveTab] = useState<TeacherTab>('ongoing');
  const [lastSyncedAt, setLastSyncedAt] = useState<Date>(() => new Date());

  const scrollViewRef = useRef<ScrollView>(null);
  const isProgrammaticScroll = useRef(false);
  const { width: windowWidth } = useWindowDimensions();
  const [pageWidth, setPageWidth] = useState(windowWidth);
  const pagerResizing = usePagerResize(scrollViewRef, pageWidth, TEACHER_TABS.indexOf(activeTab), !isDesktop);

  useWebTrackpadSwipe(
    TEACHER_TABS as unknown as string[],
    activeTab,
    (newTab) => {
      const idx = TEACHER_TABS.indexOf(newTab as TeacherTab);
      setActiveTab(newTab as TeacherTab);
      isProgrammaticScroll.current = true;
      scrollViewRef.current?.scrollTo({ x: idx * pageWidth, animated: true });
      setTimeout(() => { isProgrammaticScroll.current = false; }, 500);
    },
    !isDesktop
  );

  const selectTab = (tabKey: TeacherTab) => {
    setActiveTab(tabKey);
    const idx = TEACHER_TABS.indexOf(tabKey);
    if (idx !== -1 && scrollViewRef.current) {
      isProgrammaticScroll.current = true;
      scrollViewRef.current.scrollTo({ x: idx * pageWidth, animated: true });
      setTimeout(() => { isProgrammaticScroll.current = false; }, 400);
    }
  };

  const isAssignmentPastDue = useCallback((a: Assignment) => {
    return a.due_date ? new Date(a.due_date).getTime() < Date.now() : false;
  }, []);

  const ongoingAssignments = useMemo(
    () => assignments.filter(a => a.status !== 'draft' && !isAssignmentPastDue(a)),
    [assignments, isAssignmentPastDue]
  );
  const completedAssignments = useMemo(
    () => assignments.filter(a => a.status === 'closed' || isAssignmentPastDue(a)),
    [assignments, isAssignmentPastDue]
  );
  const draftAssignments = useMemo(
    () => assignments.filter(a => a.status === 'draft'),
    [assignments]
  );

  const loadAssignments = useCallback(async () => {
    try {
      setLoadError('');
      const data = await assignmentService.listForTeacher();
      setAssignments(data || []);
      setLastSyncedAt(new Date());
    } catch (err: any) {
      setLoadError(err?.response?.data?.message || err?.message || 'Failed to load assignments');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { loadAssignments(); }, [loadAssignments]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadAssignments();
    setRefreshing(false);
  }, [loadAssignments]);

  const handleRetry = useCallback(() => {
    setLoading(true);
    loadAssignments();
  }, [loadAssignments]);

  const loadClasses = async () => {
    setLoadingClasses(true);
    try {
      const data = await classService.listForTeacher();
      setClasses(data || []);
      if (!selectedClassId && data?.length) setSelectedClassId(data[0].subject_id || data[0].id);
    } catch (err) { console.warn(err); } finally {
      setLoadingClasses(false);
    }
  };

  const resetForm = () => {
    setTitle(''); setDesc(''); setDueDate(DEFAULT_DUE_DATE); setMaxScore('100');
  };

  const handleCreate = async () => {
    if (!selectedClassId || !title.trim() || !desc.trim()) return;
    setCreateLoading(true);
    try {
      await assignmentService.create(selectedClassId, {
        title: title.trim(),
        description: desc.trim(),
        due_date: new Date(dueDate).toISOString(),
        max_score: parseInt(maxScore) || 100,
      });
      showAlert('Assignment created successfully!', 'success');
      setShowCreate(false);
      resetForm();
      await loadAssignments();
    } catch (err: any) {
      showAlert(err?.response?.data?.message || 'Failed to create assignment', 'error');
    } finally {
      setCreateLoading(false);
    }
  };

  const { isDark: _isDark } = useTheme();

  if (loading) return <TeacherAssignmentsSkeleton isDark={_isDark} colors={colors} />;

  const isDark = _isDark;
  const headerSurface = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.02)';

  const renderEmptyState = (tabKey: TeacherTab = activeTab) => {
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
    if (tabKey === 'drafts') {
      return <EmptyView title="No drafts" message="Saved assignment drafts will appear here" />;
    }
    if (tabKey === 'completed') {
      return <EmptyView title="No completed assignments" message="Closed and evaluated assignments appear here" />;
    }
    return <EmptyView title="No active assignments" message="Create assignments from your classes" />;
  };

  const renderAssignmentCard = ({ item }: { item: Assignment }) => {
    const isPastDue = isAssignmentPastDue(item);
    const barColor = isPastDue ? '#EF4444' : '#10B981';
    const statusLabel = isPastDue ? 'Closed' : item.status === 'draft' ? 'Draft' : 'Open';
    const statusBg = isPastDue ? 'rgba(239,68,68,0.1)' : item.status === 'draft' ? 'rgba(245,158,11,0.1)' : 'rgba(16,185,129,0.1)';

    return (
      <View style={[styles.card, isDesktop && styles.cardDesktop, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
        <View style={{ flex: 1, padding: spacing.lg }}>
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]} numberOfLines={2}>{item.title}</Text>
          {item.description ? (
            <Text style={[styles.cardMeta, { color: colors.textSecondary }]} numberOfLines={2}>{item.description}</Text>
          ) : null}

          <View style={styles.bottomRow}>
            <View style={styles.rowMeta}>
              <View style={styles.metaTextWrapper}>
                <Calendar size={14} color={isPastDue ? '#EF4444' : colors.textMuted} weight="regular" />
                <Text style={[styles.metaText, { color: isPastDue ? '#EF4444' : colors.textMuted }]}>
                  {formatDueDate(item.due_date)}
                </Text>
              </View>
              <View style={styles.metaTextWrapper}>
                <Users size={14} color={colors.textMuted} weight="regular" />
                <Text style={[styles.metaText, { color: colors.textMuted }]}>
                  {item._count?.submissions || 0} subs
                </Text>
              </View>
              {item.updated_at ? (
                <View style={styles.metaTextWrapper}>
                  <Clock size={13} color={colors.textMuted} weight="regular" />
                  <Text style={[styles.metaText, { color: colors.textMuted }]}>
                    {formatRelativeTime(item.updated_at)}
                  </Text>
                </View>
              ) : null}
              <View style={[styles.statusBadge, { backgroundColor: statusBg }]}>
                <Text style={[styles.statusText, { color: barColor }]}>{statusLabel}</Text>
              </View>
            </View>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => { setMenuItem(item); }}
              style={styles.kebabBtn}
            >
              <DotsThreeVertical size={20} color={colors.textSecondary} weight="bold" />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <View
        style={[
          { flex: 1, overflow: 'hidden' },
          isDesktop && {
            marginTop: spacing.lg,
            marginBottom: spacing.lg,
            marginRight: spacing.lg,
            borderRadius: 28,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.cardBg,
            shadowColor: isDark ? '#000000' : '#0F766E',
            shadowOpacity: isDark ? 0.25 : 0.12,
            shadowOffset: { width: 0, height: 12 },
            shadowRadius: 28,
            elevation: 8,
          },
        ]}
      >
        {isDesktop && (
          <View style={{ borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: isDark ? colors.cardBg : '#FFFFFF', paddingHorizontal: spacing['2xl'], paddingTop: spacing.xl, paddingBottom: spacing.lg }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.lg }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: colors.textMuted, letterSpacing: 0.3 }}>Selaura</Text>
                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: colors.textMuted }}> / </Text>
                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: colors.textMuted }}>Classes</Text>
                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: colors.textMuted }}> / </Text>
                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: colors.brand }}>Assignments</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <RealtimeDateBadge variant="pill" showTime showLiveDot />
                <TouchableOpacity activeOpacity={0.8} onPress={() => navigation.navigate('Notifications' as never)} style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1, backgroundColor: headerSurface, borderColor: colors.border }}>
                  <Bell size={18} color={colors.textPrimary} weight="duotone" />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
        {!isDesktop && (
          <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm }}>
              <View>
                <Text style={[styles.title, { color: colors.textPrimary }]}>All Assignments</Text>
                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: colors.textSecondary, marginTop: 2 }}>
                  {ongoingAssignments.length} active · Updated {formatRelativeTime(lastSyncedAt)}
                </Text>
              </View>
              <TouchableOpacity activeOpacity={0.8} onPress={() => navigation.navigate('Notifications' as never)} style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, backgroundColor: isDark ? colors.cardBg : '#FFFFFF' }}>
                <Bell size={18} color={colors.textPrimary} weight="duotone" />
              </TouchableOpacity>
            </View>
            <View style={[styles.mobileTabsRow, { borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
              {TEACHER_TABS.map((tabKey) => {
                const label = tabKey === 'ongoing'
                  ? `Ongoing (${ongoingAssignments.length})`
                  : tabKey === 'completed'
                    ? `Completed (${completedAssignments.length})`
                    : `Drafts (${draftAssignments.length})`;
                const isActive = activeTab === tabKey;
                return (
                  <TouchableOpacity
                    key={tabKey}
                    activeOpacity={0.8}
                    onPress={() => selectTab(tabKey)}
                    style={styles.mobileTabButton}
                  >
                    <Text
                      style={[
                        styles.mobileTabText,
                        {
                          color: isActive ? colors.brand : colors.textSecondary,
                          fontFamily: isActive ? 'Outfit-Bold' : 'Outfit-SemiBold',
                          fontWeight: isActive ? '700' : '600',
                        },
                      ]}
                    >
                      {label}
                    </Text>
                    {isActive && (
                      <Reanimated.View
                        layout={LinearTransition.springify().damping(15).stiffness(150)}
                        style={[styles.mobileTabIndicator, { backgroundColor: colors.brand }]}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}
        {isDesktop && (
          <View style={{ paddingHorizontal: spacing['2xl'], paddingTop: spacing.xl, paddingBottom: spacing.md }}>
            <Text style={{ fontSize: 30, fontFamily: 'Outfit-ExtraBold', color: colors.textPrimary, letterSpacing: -0.6 }}>All Assignments</Text>
          </View>
        )}
        {isDesktop ? (
          <View style={[styles.listContainer, { backgroundColor: colors.cardBg, borderColor: colors.border, borderWidth: 0 }]}>
            <FlatList
              data={assignments}
              numColumns={2}
              keyExtractor={item => item.id}
              columnWrapperStyle={styles.column}
              contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + spacing.xl }]}
              refreshing={refreshing}
              onRefresh={handleRefresh}
              renderItem={renderAssignmentCard}
              ListEmptyComponent={renderEmptyState()}
            />
          </View>
        ) : (
          <View
            style={{ flex: 1 }}
            onLayout={(e) => {
              const w = e.nativeEvent.layout.width;
              if (w > 0 && Math.abs(w - pageWidth) > 1) setPageWidth(w);
            }}
          >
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
                const newTab = TEACHER_TABS[index];
                if (newTab && activeTab !== newTab) {
                  setActiveTab(newTab);
                }
              }}
            >
              {TEACHER_TABS.map((tabKey) => {
                const tabData = tabKey === 'ongoing'
                  ? ongoingAssignments
                  : tabKey === 'completed'
                    ? completedAssignments
                    : draftAssignments;
                return (
                  <View key={tabKey} style={{ width: pageWidth, flex: 1 }}>
                    <FlatList
                      data={tabData}
                      keyExtractor={item => item.id}
                      contentContainerStyle={[
                        styles.list,
                        { paddingBottom: bottomSpacing.bottomSpacing + spacing.xl },
                        tabData.length === 0 && { flexGrow: 1, justifyContent: 'center' },
                      ]}
                      refreshing={refreshing}
                      onRefresh={handleRefresh}
                      renderItem={renderAssignmentCard}
                      ListEmptyComponent={renderEmptyState(tabKey)}
                    />
                  </View>
                );
              })}
            </ScrollView>
          </View>
        )}
      </View>

      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => { loadClasses(); setShowCreate(true); }}
        style={[styles.fab, { backgroundColor: colors.brand }]}
      >
        <Plus size={24} color="#fff" weight="bold" />
      </TouchableOpacity>

      <Modal visible={!!menuItem} transparent animationType="fade" onRequestClose={() => setMenuItem(null)}>
        <View style={[StyleSheet.absoluteFill, styles.menuBackdrop]}>
          <TouchableOpacity activeOpacity={1} onPress={() => setMenuItem(null)} style={StyleSheet.absoluteFill} />
          <View style={[styles.menuCard, { backgroundColor: colors.cardBg }]}>
            <View style={[styles.menuHeader, { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }]}>
              <Text style={[styles.menuHeaderText, { color: colors.textMuted }]} numberOfLines={1}>{menuItem?.title}</Text>
            </View>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => { const id = menuItem?.id; setMenuItem(null); setTimeout(() => id && navigation.navigate('TeacherAssignmentDetails', { assignmentId: id }), 0); }}
              style={[styles.menuRow, { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }]}
            >
              <ClipboardText size={18} color={colors.brand} weight="duotone" />
              <Text style={[styles.menuRowText, { color: colors.textPrimary }]}>Submission details</Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => { const it = menuItem; setMenuItem(null); setTimeout(() => it && navigation.navigate('CreateAssignment', { classId: it.subject_id || it.class_id, className: (it as any).subjects?.name || (it as any).subjects?.class_name, assignment: it }), 0); }}
              style={styles.menuRow}
            >
              <PencilSimple size={18} color={colors.textPrimary} weight="duotone" />
              <Text style={[styles.menuRowText, { color: colors.textPrimary }]}>Edit assignment</Text>
            </TouchableOpacity>
            <TouchableOpacity activeOpacity={0.7} onPress={() => setMenuItem(null)} style={[styles.menuRow, styles.menuCancel, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
              <Text style={[styles.menuRowText, { color: colors.textSecondary }]}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <GlassBottomSheet visible={showCreate} onClose={() => { setShowCreate(false); resetForm(); }} desktopWidth={680}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1, justifyContent: 'flex-end' }}
          pointerEvents="box-none"
        >
          <View style={[styles.createSheet, { backgroundColor: colors.cardBg, borderTopLeftRadius: 24, borderTopRightRadius: 24 }]} pointerEvents="auto">
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Create Assignment</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={[styles.fieldLabel, { color: colors.textPrimary }]}>Class</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }}>
                {classes.map((cls) => {
                  const cid = cls.subject_id || cls.id;
                  const name = cls.subjects?.class_name || cls.subjects?.name || cls.name || 'Untitled Class';
                  const active = selectedClassId === cid;
                  return (
                    <TouchableOpacity
                      key={cls.id}
                      activeOpacity={0.8}
                      onPress={() => setSelectedClassId(cid)}
                      style={[
                        styles.classChip,
                        {
                          backgroundColor: active ? colors.brand : colors.bg,
                          borderColor: active ? colors.brand : colors.border,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: active ? '#fff' : colors.textSecondary }} numberOfLines={1}>{name}</Text>
                    </TouchableOpacity>
                  );
                })}
                {loadingClasses ? (
                  <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Loading classes...</Text>
                ) : classes.length === 0 && (
                  <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>No classes available</Text>
                )}
              </ScrollView>

              <Text style={[styles.fieldLabel, { color: colors.textPrimary }]}>Assignment Title</Text>
              <View style={[styles.sheetInput, { backgroundColor: colors.bg, borderColor: colors.border }]}>
                <TextInput style={{ color: colors.textPrimary, fontSize: 14, paddingVertical: 10, fontFamily: 'Outfit-Medium' }} placeholder="e.g. Essay: AI Ethics" placeholderTextColor={colors.textMuted} value={title} onChangeText={setTitle} />
              </View>

              <Text style={[styles.fieldLabel, { color: colors.textPrimary }]}>Description</Text>
              <View style={[styles.sheetInput, { backgroundColor: colors.bg, borderColor: colors.border }]}>
                <TextInput style={{ color: colors.textPrimary, fontSize: 14, paddingVertical: 10, fontFamily: 'Outfit-Regular', textAlignVertical: 'top', minHeight: 80 }} placeholder="Details about task requirements..." placeholderTextColor={colors.textMuted} value={desc} onChangeText={setDesc} multiline numberOfLines={4} />
              </View>

              <Text style={[styles.fieldLabel, { color: colors.textPrimary }]}>Due Date (YYYY-MM-DD)</Text>
              <View style={[styles.sheetInput, { backgroundColor: colors.bg, borderColor: colors.border }]}>
                <TextInput style={{ color: colors.textPrimary, fontSize: 14, paddingVertical: 10, fontFamily: 'Outfit-Medium' }} placeholder="2026-07-10" placeholderTextColor={colors.textMuted} value={dueDate} onChangeText={setDueDate} />
              </View>

              <Text style={[styles.fieldLabel, { color: colors.textPrimary }]}>Maximum Score</Text>
              <View style={[styles.sheetInput, { backgroundColor: colors.bg, borderColor: colors.border, marginBottom: spacing.lg }]}>
                <TextInput style={{ color: colors.textPrimary, fontSize: 14, paddingVertical: 10, fontFamily: 'Outfit-Medium' }} placeholder="100" keyboardType="numeric" placeholderTextColor={colors.textMuted} value={maxScore} onChangeText={setMaxScore} />
              </View>

              <TouchableOpacity
                accessibilityLabel="Create Assignment"
                activeOpacity={0.8}
                disabled={!selectedClassId || !title.trim() || !desc.trim()}
                onPress={handleCreate}
                style={[
                  styles.submitBtn,
                  { backgroundColor: (!selectedClassId || !title.trim() || !desc.trim()) ? colors.textMuted : colors.brand, opacity: (!selectedClassId || !title.trim() || !desc.trim()) ? 0.6 : 1 },
                ]}
              >
                <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: '#fff' }}>
                  {createLoading ? 'Publishing...' : 'Publish Assignment'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </GlassBottomSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, overflow: 'hidden' },
  desktopBlock: { width: '100%', maxWidth: 1120, alignSelf: 'center' },
  column: { gap: spacing.md },
  cardDesktop: { flex: 1 },
  header: { padding: spacing.xl, paddingBottom: spacing.md, paddingTop: spacing['3xl'] },
  title: { fontSize: 24, fontWeight: '700' },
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
    alignItems: 'center',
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
  listContainer: {
    flex: 1,
    marginHorizontal: spacing.xl,
    marginBottom: spacing.xl,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  list: { padding: spacing.xl, paddingTop: spacing.lg },
  card: { flexDirection: 'row', borderRadius: borderRadius.xl, borderWidth: 1, marginBottom: spacing.md, overflow: 'hidden' },
  cardTitle: { fontSize: 16, fontFamily: 'Outfit-Bold', lineHeight: 22 },
  cardMeta: { fontSize: 13, marginTop: 4, fontFamily: 'Outfit-Medium', lineHeight: 18 },
  bottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.md },
  rowMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md, flex: 1 },
  metaTextWrapper: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 13, fontFamily: 'Outfit-Medium' },
  statusBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  statusText: { fontSize: 12, fontFamily: 'Outfit-Bold' },
  kebabBtn: {
    width: 32,
    height: 32,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  menuBackdrop: { backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  menuCard: { width: '100%', maxWidth: 320, borderRadius: 18, overflow: 'hidden' },
  menuHeader: { paddingHorizontal: 18, paddingVertical: 13 },
  menuHeaderText: { fontSize: 12, fontFamily: 'Outfit-Medium' },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 15 },
  menuRowText: { fontSize: 15, fontFamily: 'Outfit-Medium' },
  menuCancel: { justifyContent: 'center' },

  fab: {
    ...fabStyle,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },

  createSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: spacing.xl,
    paddingBottom: 36,
    maxHeight: '90%',
  },
  modalTitle: { fontSize: 18, fontFamily: 'Outfit-Bold', textAlign: 'center', marginBottom: spacing.lg },
  fieldLabel: { fontSize: 13, fontFamily: 'Outfit-Bold', marginBottom: spacing.xs },
  sheetInput: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  classChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    marginRight: spacing.sm,
  },
  submitBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 16,
  },
});
