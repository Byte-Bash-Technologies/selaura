import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl, Animated, Platform, TextInput, ActivityIndicator, ImageBackground,
} from 'react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuInset } from '../../theme/neuTheme';
import { useNotificationStore } from '../../stores/notificationStore';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { spacing } from '../../theme/tokens';
import {
  FileText, ClipboardText, GraduationCap, Medal, Bell, UserPlus, MagnifyingGlass, X, XCircle, Checks, ArrowLeft,
} from 'phosphor-react-native';
import type { AppNotification } from '../../types';
import { resolveNotificationRoute, NotificationRouteTarget } from '../../services/notificationRouting';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { useIsWebWide } from '../../hooks/useIsWebWide';
import {
  StudentStandaloneWebSidebar,
  STUDENT_WEB_CONTENT_OFFSET,
  WEB_RAIL_WIDTH,
} from '../../components/nav/StudentWebSidebar';
import { sidebarMotion } from '../../components/nav/sidebarMotion';
import { StandaloneWebSidebar, WEB_CONTENT_OFFSET } from '../../components/nav/WebSidebar';

/** Compact relative time used in the trailing column of each row. */
const formatCompactTime = (iso: string) => {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const diffMinutes = Math.max(0, Math.floor((Date.now() - then) / 60000));
  if (diffMinutes < 1) return 'now';
  if (diffMinutes < 60) return `${diffMinutes}m`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d`;
  const diffWeeks = Math.floor(diffDays / 7);
  if (diffWeeks < 5) return `${diffWeeks}w`;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};

const SkeletonRow = ({ c, isDark, isLast }: {
  c: ReturnType<typeof useNeuColors>;
  isDark: boolean;
  isLast: boolean;
}) => {
  const opacity = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 800, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(opacity, { toValue: 0.3, duration: 800, useNativeDriver: Platform.OS !== 'web' }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, []);

  return (
    <Animated.View style={[styles.row, { opacity }]}>
      <View style={{ width: 38, height: 38, backgroundColor: c.skeleton, borderRadius: 19 }} />
      <View style={{ flex: 1, gap: 5 }}>
        <View style={{ width: '55%', height: 11, backgroundColor: c.skeleton, borderRadius: 4 }} />
        <View style={{ width: '90%', height: 9, backgroundColor: c.skeleton, borderRadius: 4 }} />
        <View style={{ width: '30%', height: 7, backgroundColor: c.skeleton, borderRadius: 4 }} />
      </View>
      {!isLast && (
        <View
          style={[
            styles.skeletonSeparator,
            { backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)' },
          ]}
        />
      )}
    </Animated.View>
  );
};

const NotificationSkeleton = ({ c, isDark, horizontalPadding }: {
  c: ReturnType<typeof useNeuColors>;
  isDark: boolean;
  horizontalPadding: number;
}) => (
  <View style={{ flex: 1, paddingTop: spacing.xs, paddingHorizontal: horizontalPadding, backgroundColor: c.surface }}>
    {Array.from({ length: 9 }).map((_, i, arr) => (
      <SkeletonRow key={i} c={c} isDark={isDark} isLast={i === arr.length - 1} />
    ))}
  </View>
);

type Nav = NativeStackNavigationProp<Record<string, { assignmentId?: string; assessmentId?: string; classId?: string } | undefined>>;

export const NotificationsScreen: React.FC<{ navigation: Nav }> = ({ navigation }) => {
  const { isDark } = useTheme();
  const c = useNeuColors(isDark);
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsiveLayout();
  const isWebWide = useIsWebWide();
  const { notifications, loading, fetch, markRead, markAllRead } = useNotificationStore();
  const { user } = useAuthStore();
  const [refreshing, setRefreshing] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const isTeacher = user?.role === 'teacher';
  const isStudent = user?.role === 'student';
  const studentSidebarCollapsed = useUIStore((s) => s.studentSidebarCollapsed);

  const isNavigatingRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      isNavigatingRef.current = false;
      fetch();
    }, [fetch])
  );

  const toggleSearch = () => {
    if (searchOpen) {
      setQuery('');
      setSearchOpen(false);
      return;
    }
    setSearchOpen(true);
  };

  const typeIcons: Record<string, React.ComponentType<any>> = {
    assignment: FileText,
    assessment: ClipboardText,
    exam: GraduationCap,
    grade: Medal,
    submission_pending: FileText,
    student_enrolled: Bell,
    new_question: Bell,
    approval_request: UserPlus,
    general: Bell,
  };

  const handlePress = (item: AppNotification) => {
    if (isNavigatingRef.current) return;
    isNavigatingRef.current = true;

    // Mark as read immediately in the background without blocking the UI.
    if (item.id === 'submission-pending-summary') {
      Promise.all(pendingSubmissions.map(p => markRead(p.id))).catch(() => {});
    } else if (!item.read) {
      markRead(item.id).catch(() => {});
    }

    let target: NotificationRouteTarget = null;
    if (item.id === 'submission-pending-summary') {
      const firstPending = pendingSubmissions[0];
      if (firstPending && firstPending.reference_id) {
        target = { screen: 'TeacherAssignmentDetails', params: { assignmentId: firstPending.reference_id } };
      }
    } else {
      target = resolveNotificationRoute(item, user?.role);
    }

    if (target) {
      (navigation as any).navigate(target.screen, target.params ?? {});
    } else {
      // Nothing to open; keep the page interactive.
      isNavigatingRef.current = false;
    }
  };

  const studentOnlyTypes = new Set(['assignment', 'assessment', 'grade']);
  const teacherOnlyTypes = new Set(['submission_pending', 'student_enrolled', 'new_question']);

  // Only group unread pending submissions.
  const pendingSubmissions = notifications.filter(n => n.type === 'submission_pending' && !n.read);
  const filteredNotifications = (isStudent
    ? notifications.filter(n => !teacherOnlyTypes.has(n.type))
    : notifications.filter(n => !studentOnlyTypes.has(n.type) && (n.type !== 'submission_pending' || n.read))
  );

  const displayData = isTeacher && pendingSubmissions.length > 0
    ? [{
      id: 'submission-pending-summary',
      type: 'submission_pending',
      count: pendingSubmissions.length,
      title: `${pendingSubmissions.length} pending submission${pendingSubmissions.length > 1 ? 's' : ''}`,
      body: 'Tap to review submissions needing grading',
      read: false,
      created_at: pendingSubmissions[0].created_at,
      reference_id: null,
      subject_id: null,
      institution_id: '',
      user_id: null,
      section: null,
    } as AppNotification & { count: number }, ...filteredNotifications]
    : filteredNotifications;

  const normalizedQuery = query.trim().toLowerCase();
  const listData = normalizedQuery
    ? displayData.filter((n) => `${n.title ?? ''} ${n.body ?? ''}`.toLowerCase().includes(normalizedQuery))
    : displayData;

  const visibleUnreadCount = displayData.filter((n) => !n.read).length;

  const handleMarkAllRead = async () => {
    if (markingAll || visibleUnreadCount === 0) return;
    setMarkingAll(true);
    try {
      await markAllRead();
    } finally {
      setMarkingAll(false);
    }
  };

  const handleBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }
    // Deep links can land here without history; fall back to the role's home.
    const home = user?.role === 'teacher'
      ? 'TeacherMain'
      : user?.role === 'admin'
        ? 'AdminMain'
        : user?.role === 'institution'
          ? 'InstitutionMain'
          : 'StudentMain';
    (navigation as any).navigate(home);
  };

  const horizontalPadding = isDesktop ? spacing.xl : spacing.lg;
  const sidebarOffset = isStudent
    ? (studentSidebarCollapsed ? WEB_RAIL_WIDTH : STUDENT_WEB_CONTENT_OFFSET)
    : WEB_CONTENT_OFFSET;

  const renderItem = ({ item }: { item: AppNotification & { count?: number } }) => {
    const Icon = typeIcons[item.type] || Bell;
    const isUnread = !item.read;

    return (
      <TouchableOpacity
        style={[
          styles.row,
          {
            paddingHorizontal: horizontalPadding,
            backgroundColor: isUnread
              ? (isDark ? '#0E2F2C' : '#E7F4F2')
              : c.surface,
            borderBottomColor: isUnread
              ? (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(30,140,129,0.16)')
              : (isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)'),
          },
        ]}
        onPress={() => handlePress(item)}
        activeOpacity={0.6}
        accessibilityRole="button"
        accessibilityLabel={`${item.title}${isUnread ? ', unread' : ''}`}
      >
        <View
          style={[
            styles.iconTile,
            {
              backgroundColor: isUnread
                ? (isDark ? 'rgba(30,140,129,0.20)' : 'rgba(30,140,129,0.10)')
                : (isDark ? 'rgba(255,255,255,0.05)' : '#F1F5F9'),
            },
          ]}
        >
          <Icon
            size={17}
            color={isUnread ? c.primary : c.onSurfaceVariant}
            weight={isUnread ? 'fill' : 'regular'}
          />
          {item.count && item.count > 1 && (
            <View
              style={[
                styles.countBadge,
                {
                  backgroundColor: c.primary,
                  borderColor: isDark ? c.bg : '#FFFFFF',
                },
              ]}
            >
              <Text style={[styles.countBadgeText, { color: c.onPrimary }]}>
                {item.count > 99 ? '99+' : item.count}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.content}>
          <View style={styles.titleRow}>
            <Text
              style={[
                styles.title,
                {
                  color: c.onSurface,
                  fontFamily: isUnread ? 'Outfit-Bold' : 'Outfit-Medium',
                },
              ]}
              numberOfLines={1}
            >
              {item.title}
            </Text>
            <Text style={[styles.time, { color: c.onSurfaceVariant }]}>
              {formatCompactTime(item.created_at)}
            </Text>
          </View>
          {item.body ? (
            <Text
              style={[styles.body, { color: isUnread ? c.secondary : c.onSurfaceVariant }]}
              numberOfLines={2}
            >
              {item.body}
            </Text>
          ) : null}
        </View>

        {isUnread && <View style={[styles.unreadDot, { backgroundColor: c.primary }]} />}
      </TouchableOpacity>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {isWebWide && (isStudent
        ? <StudentStandaloneWebSidebar activeRoute="Notifications" />
        : <StandaloneWebSidebar activeRoute="Notifications" role={(user?.role as any) || 'teacher'} />)}
      <View style={[{ flex: 1 }, isWebWide && { paddingLeft: sidebarOffset }, isWebWide && sidebarMotion(studentSidebarCollapsed, 'padding-left')]}>
        {/* Page header */}
        {!isDesktop ? (
          /* ─── MOBILE HEADER (matches the student My Classes picture top bar) ─── */
          <ImageBackground
            source={require('../../../assets/header-bg.png')}
            resizeMode="cover"
            style={[styles.mobileHeader, { paddingTop: insets.top + spacing.md }]}
            imageStyle={styles.mobileHeaderImage}
          >
            {searchOpen ? (
              <View style={styles.mobileTopRow}>
                <View style={styles.mobileSearchBox}>
                  <MagnifyingGlass size={15} color="#64748B" weight="bold" />
                  <TextInput
                    value={query}
                    onChangeText={setQuery}
                    placeholder="Search notifications"
                    placeholderTextColor="#64748B"
                    autoFocus
                    returnKeyType="search"
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={[
                      styles.searchInput,
                      { color: '#0F172A' },
                      Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null,
                    ]}
                  />
                  {query.length > 0 && (
                    <TouchableOpacity
                      onPress={() => setQuery('')}
                      accessibilityRole="button"
                      accessibilityLabel="Clear search"
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <XCircle size={16} color="#64748B" weight="fill" />
                    </TouchableOpacity>
                  )}
                </View>
                <TouchableOpacity
                  onPress={toggleSearch}
                  accessibilityRole="button"
                  accessibilityLabel="Close search"
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={styles.mobileHeaderBtn}
                >
                  <X size={17} color="#FFFFFF" weight="bold" />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.mobileTopRow}>
                <TouchableOpacity
                  onPress={handleBack}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel="Go back"
                  style={styles.mobileBackBtn}
                >
                  <ArrowLeft size={20} color="#000000" weight="bold" />
                </TouchableOpacity>
                <View style={styles.mobileTitleGroup}>
                  <Text style={styles.mobileTitle}>Notifications</Text>
                  <Text style={styles.mobileSubtitle}>
                    {visibleUnreadCount > 0
                      ? `${visibleUnreadCount} unread`
                      : "You're all caught up"}
                  </Text>
                </View>
                {visibleUnreadCount > 0 && (
                  <TouchableOpacity
                    onPress={handleMarkAllRead}
                    disabled={markingAll}
                    accessibilityRole="button"
                    accessibilityLabel="Mark all notifications as read"
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={[styles.mobileHeaderBtn, { opacity: markingAll ? 0.6 : 1 }]}
                  >
                    {markingAll ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Checks size={18} color="#FFFFFF" weight="bold" />
                    )}
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={toggleSearch}
                  accessibilityRole="button"
                  accessibilityLabel="Search notifications"
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={styles.mobileHeaderBtn}
                >
                  <MagnifyingGlass size={18} color="#FFFFFF" weight="bold" />
                </TouchableOpacity>
              </View>
            )}
          </ImageBackground>
        ) : (
          /* ─── DESKTOP HEADER (unchanged) ─── */
          <View
            style={{
              paddingTop: Math.max(insets.top, 10) + spacing.lg,
              paddingBottom: spacing.md,
              paddingHorizontal: horizontalPadding,
              backgroundColor: c.surface,
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: c.outlineVariant,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              {searchOpen ? (
                <>
                  <View
                    style={{
                      flex: 1,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                      paddingHorizontal: 12,
                      height: 38,
                      borderRadius: 11,
                      borderWidth: 1,
                      borderColor: c.outlineVariant,
                      backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#F8FAFC',
                    }}
                  >
                    <MagnifyingGlass size={15} color={c.onSurfaceVariant} weight="bold" />
                    <TextInput
                      value={query}
                      onChangeText={setQuery}
                      placeholder="Search notifications"
                      placeholderTextColor={c.onSurfaceVariant}
                      autoFocus
                      returnKeyType="search"
                      autoCapitalize="none"
                      autoCorrect={false}
                      style={[
                        styles.searchInput,
                        { color: c.onSurface },
                        Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null,
                      ]}
                    />
                    {query.length > 0 && (
                      <TouchableOpacity
                        onPress={() => setQuery('')}
                        accessibilityRole="button"
                        accessibilityLabel="Clear search"
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <XCircle size={16} color={c.onSurfaceVariant} weight="fill" />
                      </TouchableOpacity>
                    )}
                  </View>
                  <TouchableOpacity
                    onPress={toggleSearch}
                    accessibilityRole="button"
                    accessibilityLabel="Close search"
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 11,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#F1F5F9',
                      borderWidth: 1,
                      borderColor: c.outlineVariant,
                    }}
                  >
                    <X size={17} color={c.onSurfaceVariant} weight="bold" />
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <Text
                    style={{
                      flex: 1,
                      fontSize: 26,
                      fontFamily: 'Outfit-Bold',
                      letterSpacing: -0.5,
                      color: c.onSurface,
                    }}
                  >
                    Notifications
                  </Text>
                  {visibleUnreadCount > 0 && (
                    <TouchableOpacity
                      onPress={handleMarkAllRead}
                      disabled={markingAll}
                      accessibilityRole="button"
                      accessibilityLabel="Mark all notifications as read"
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      style={{
                        height: 38,
                        paddingHorizontal: 12,
                        borderRadius: 11,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        backgroundColor: isDark ? 'rgba(30,140,129,0.18)' : 'rgba(30,140,129,0.09)',
                        borderWidth: 1,
                        borderColor: isDark ? 'rgba(45,212,191,0.20)' : 'rgba(30,140,129,0.14)',
                        opacity: markingAll ? 0.6 : 1,
                      }}
                    >
                      {markingAll ? (
                        <ActivityIndicator size="small" color={c.primary} />
                      ) : (
                        <Checks size={16} color={c.primary} weight="bold" />
                      )}
                      <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: c.primary }}>
                        Mark all read
                      </Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    onPress={toggleSearch}
                    accessibilityRole="button"
                    accessibilityLabel="Search notifications"
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 11,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#F1F5F9',
                      borderWidth: 1,
                      borderColor: c.outlineVariant,
                    }}
                  >
                    <MagnifyingGlass size={17} color={c.onSurfaceVariant} weight="bold" />
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        )}

        {loading && displayData.length === 0 ? (
          <NotificationSkeleton c={c} isDark={isDark} horizontalPadding={horizontalPadding} />
        ) : (
          <FlatList
            data={listData}
            keyExtractor={item => item.id}
            contentContainerStyle={[
              {
                paddingBottom: Math.max(insets.bottom, spacing['2xl']),
              },
            ]}
            initialNumToRender={10}
            windowSize={5}
            style={{ flex: 1, backgroundColor: c.surface }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={async () => {
                  setRefreshing(true);
                  await fetch();
                  setRefreshing(false);
                }}
                tintColor={c.primary}
              />
            }
            renderItem={renderItem}
            ListEmptyComponent={
              <View style={[styles.empty, { paddingHorizontal: horizontalPadding }]}>
                <View
                  style={[
                    neuInset(isDark, 12),
                    { width: 76, height: 76, alignItems: 'center', justifyContent: 'center', borderRadius: 38 },
                  ]}
                >
                  {normalizedQuery ? (
                    <MagnifyingGlass size={32} color={c.secondary} />
                  ) : (
                    <Bell size={32} color={c.secondary} />
                  )}
                </View>
                <Text style={[styles.emptyTitle, { color: c.onSurface }]}>
                  {normalizedQuery ? 'No results' : 'No notifications'}
                </Text>
                <Text style={[styles.emptySub, { color: c.secondary }]}>
                  {normalizedQuery
                    ? `Nothing matches "${query.trim()}"`
                    : "You're all caught up!"}
                </Text>
              </View>
            }
          />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconTile: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  countBadgeText: {
    fontSize: 8.5,
    fontFamily: 'Outfit-Bold',
    lineHeight: 10,
  },
  content: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 14,
    letterSpacing: -0.15,
  },
  time: {
    fontSize: 10.5,
    fontFamily: 'Outfit-Medium',
  },
  body: {
    fontSize: 12,
    fontFamily: 'Outfit-Regular',
    lineHeight: 16,
  },
  unreadDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginLeft: 2,
  },
  skeletonSeparator: {
    position: 'absolute',
    left: 50,
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'Outfit-Medium',
    paddingVertical: 0,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: 70,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 19,
    fontFamily: 'Outfit-Bold',
  },
  emptySub: {
    fontSize: 13.5,
    fontFamily: 'Outfit-Regular',
    textAlign: 'center',
  },
  mobileHeader: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    overflow: 'hidden',
  },
  mobileHeaderImage: {
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    transform: [{ scale: 1.18 }],
  },
  mobileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mobileBackBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  mobileTitleGroup: {
    flex: 1,
    minWidth: 0,
  },
  mobileTitle: {
    fontSize: 24,
    fontFamily: 'Outfit-Bold',
    letterSpacing: -0.4,
    color: '#FFFFFF',
  },
  mobileSubtitle: {
    fontSize: 13,
    fontFamily: 'Outfit-Medium',
    marginTop: 2,
    color: 'rgba(255,255,255,0.78)',
  },
  mobileHeaderBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  mobileSearchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
  },
});
