import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Modal, Alert, Platform, KeyboardAvoidingView } from 'react-native';
import { BlurView } from 'expo-blur';
import Constants from 'expo-constants';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFloatingTabBarSpace } from '../../components/ui/NeuTabBar';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuRaised, neuInset } from '../../theme/neuTheme';
import { useAuthStore } from '../../stores/authStore';
import { spacing } from '../../theme/tokens';
import { SelauraAvatar, TEACHER_AVATAR_COUNT, STUDENT_AVATAR_COUNT } from '../../components/ui/SelauraAvatar';
import { ModernLoader } from '../../components/ui/ModernLoader';
import api from '../../services/api';
import { authService } from '../../services/authService';
import { FIELD_VALIDATORS, parseBirthday, normalizeSex } from '../../utils/profileValidation';
import { Input } from '../../components/ui/Input';
import { progressionService } from '../../services/dataService';
import { User, Envelope, Buildings, ShieldCheck, PencilSimple, CaretRight, Check, X, Fire, Trophy, ChartBar, GraduationCap, Calendar, Phone, GenderIntersex, Building, CaretLeft, MapPin, TextAlignLeft, Hash, ListNumbers, Student, GearSix } from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';
import { MyProgression, User as StoredUser } from '../../types';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';

const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';

// Mirrors backend LEVEL_THRESHOLDS so the embedded /auth/me progression
// snapshot can render the XP progress bar with 0 extra requests.
const LEVEL_THRESHOLDS = [0, 500, 1200, 2200, 3400, 4800, 6400, 8200, 10200, 12400];
const LEVEL_INCREMENT_AFTER_10 = 1600;
const xpForLevel = (level: number): number => {
  if (level <= 1) return 0;
  if (level <= LEVEL_THRESHOLDS.length) return LEVEL_THRESHOLDS[level - 1];
  return LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1] + (level - LEVEL_THRESHOLDS.length) * LEVEL_INCREMENT_AFTER_10;
};
/** Build a renderable MyProgression from the lightweight /auth/me snapshot. */
const progressionFromUser = (p: NonNullable<StoredUser['progression']>): MyProgression => {
  // Accept both casings (the API camelizes keys: total_xp -> totalXp) and
  // default every field — a partial snapshot must never leak `undefined`
  // into the render (total_xp.toLocaleString() crashed with a TypeError).
  const raw: any = p ?? {};
  const totalXp: number = raw.total_xp ?? raw.totalXp ?? 0;
  const currentLevel: number = raw.current_level ?? raw.currentLevel ?? 1;
  const next = xpForLevel(currentLevel + 1);
  const current = xpForLevel(currentLevel);
  const span = Math.max(1, next - current);
  const progressPct = Math.max(0, Math.min(100, Math.round(((totalXp - current) / span) * 100)));
  return {
    stats: {
      total_xp: totalXp,
      total_coins: raw.total_coins ?? raw.totalCoins ?? 0,
      current_level: currentLevel,
      current_streak: raw.current_streak ?? raw.currentStreak ?? 0,
      longest_streak: raw.longest_streak ?? raw.longestStreak ?? 0,
      last_activity_date: '',
      modules_completed: raw.modules_completed ?? raw.modulesCompleted ?? 0,
    },
    level: { level: currentLevel, xp: Math.max(0, totalXp - current), xpForNext: next, progressPct },
    achievements_unlocked: [],
    daily_challenge: null,
  };
};

const ProfileRow = ({
  c,
  icon: Icon,
  label,
  value,
  action,
  isLast = false,
}: {
  c: ReturnType<typeof useNeuColors>;
  icon: React.ComponentType<any>;
  label: string;
  value: string;
  action?: React.ReactNode;
  isLast?: boolean;
}) => {
  const isPlaceholder = value === 'Not provided' || value === '—';

  return (
    <View
      style={[
        styles.row,
        !isLast && {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: c.outlineVariant,
        },
      ]}
    >
      <View style={styles.rowLeft}>
        <Icon size={17} color={c.onSurfaceVariant} weight="regular" />
        <Text style={[styles.rowLabel, { color: c.onSurfaceVariant }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <View style={styles.rowRight}>
        <Text
          style={[
            styles.rowValue,
            { color: isPlaceholder ? c.onSurfaceVariant : c.onSurface },
          ]}
          numberOfLines={2}
        >
          {value}
        </Text>
        {action}
      </View>
    </View>
  );
};

const ProfileSection = ({
  c,
  title,
  action,
  children,
}: {
  c: ReturnType<typeof useNeuColors>;
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <View style={styles.section}>
    <View style={styles.sectionHead}>
      <Text style={[styles.sectionTitle, { color: c.onSurfaceVariant }]}>{title}</Text>
      {action}
    </View>
    <View
      style={[
        styles.sectionCard,
        { backgroundColor: c.surface, borderColor: c.outlineVariant },
      ]}
    >
      {children}
    </View>
  </View>
);

export const ProfileScreen = ({ route }: { route?: any }) => {
  const { isDark } = useTheme();
  const c = useNeuColors(isDark);
  const insets = useSafeAreaInsets();
  const tabBarSpace = useFloatingTabBarSpace();
  const { isDesktop } = useResponsiveLayout();
  const navigation = useNavigation<any>();

  // If navigated with a specific user parameter (e.g. from TeacherProgressionScreen), use that instead of logged-in user
  const routeUser = route?.params?.user;
  const authUser = useAuthStore((s) => s.user);
  const user = routeUser || authUser;
  const isViewingOther = !!routeUser;

  const { isLoading, setUser } = useAuthStore();
  const [instName, setInstName] = useState<string | null>(null);
  const [deptName, setDeptName] = useState<string | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(true);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [pendingAvatar, setPendingAvatar] = useState<number | null>(null);
  const [progression, setProgression] = useState<MyProgression | null>(null);

  const [showEditDetails, setShowEditDetails] = useState(false);
  const [editingFields, setEditingFields] = useState<Record<string, string>>({});
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});
  const [showEditErrors, setShowEditErrors] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [showDeptPicker, setShowDeptPicker] = useState(false);
  const [deptOptions, setDeptOptions] = useState<{ id: string; name: string }[]>([]);
  const [loadingDepts, setLoadingDepts] = useState(false);
  const [savingDept, setSavingDept] = useState(false);

  useEffect(() => {
    if (isViewingOther || Platform.OS === 'web') return;
    // 0-request fast path: /auth/me now embeds institution_name,
    // department_name AND progression, and AppNavigator already syncs once
    // per boot. Only re-sync here when the persisted cache predates the
    // enriched payload (legacy login without those fields).
    const needsSync =
      !!authUser &&
      (authUser.institution_name === undefined ||
        authUser.department_name === undefined ||
        (authUser.role === 'student' && authUser.progression === undefined));
    if (!needsSync) return;
    let active = true;
    authService
      .getMe()
      .then(({ user: fresh }) => {
        if (active && fresh && fresh.id === authUser?.id) setUser(fresh);
      })
      .catch(() => { });
    return () => {
      active = false;
    };
  }, [isViewingOther, authUser?.id]);

  useEffect(() => {
    (async () => {
      if (user?.institution_name) setInstName(user.institution_name);
      else if (user?.institution_id) {
        try {
          const { data } = await api.get(`/public/institutions/${user.institution_id}`);
          setInstName(data?.name || data?.institution_name || data?.institution?.name || user.institution_id);
        } catch {
          setInstName(user.institution_id);
        }
      }

      if (user?.department_name) setDeptName(user.department_name);
      else if (user?.department_id && user?.institution_id) {
        try {
          const { data } = await api.get(`/public/institutions/${user.institution_id}/departments`);
          const list = Array.isArray(data) ? data : [];
          const match = list.find((d: any) => d.id === user.department_id);
          if (match) setDeptName(match.name);
        } catch { }
      }

      setLoadingDetails(false);
    })();
  }, [user]);

  const openEditDetails = () => {
    const u: any = user || {};
    setEditingFields({
      semester: u.semester != null ? String(u.semester) : '',
      register_number: u.register_number || '',
      roll_number: u.roll_number || '',
      year_section: u.year_section || (u.year != null ? String(u.year) : ''),
      birthday: u.birthday || '',
      phone_number: u.phone_number || '',
      sex: u.sex || '',
      address: u.address || '',
      bio: u.bio || '',
    });
    setShowEditDetails(true);
    setEditErrors({});
    setShowEditErrors(false);
  };

  const setEditField = (key: string, value: string) => {
    setEditingFields((f) => ({ ...f, [key]: value }));
    const msg = FIELD_VALIDATORS[key]?.(value) || '';
    setEditErrors((prev) => ({ ...prev, [key]: msg }));
    if (msg) setShowEditErrors(true);
  };

  const editFieldError = (key: string) =>
    editErrors[key] && (showEditErrors || (editingFields[key] || '').trim() !== '')
      ? editErrors[key]
      : undefined;

  const saveEditDetails = async () => {
    // Block saving while any entered value has an invalid format — this is
    // what previously surfaced a raw Postgres "invalid input syntax" error.
    const errs: Record<string, string> = {};
    let valid = true;
    for (const [key, value] of Object.entries(editingFields)) {
      const msg = FIELD_VALIDATORS[key]?.((value as string) || '') || '';
      if (msg && (value as string || '').trim() !== '') {
        errs[key] = msg;
        valid = false;
      }
    }
    setEditErrors(errs);
    if (!valid) {
      setShowEditErrors(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => { });
      return;
    }

    const payload: Record<string, any> = {};
    const put = (key: string, raw: string, asNum?: boolean) => {
      const v = (raw || '').trim();
      if (!v) return;
      if (asNum) {
        const n = parseInt(v, 10);
        if (Number.isFinite(n)) payload[key] = n;
      } else {
        payload[key] = v;
      }
    };
    put('semester', editingFields.semester, true);
    put('register_number', editingFields.register_number);
    put('roll_number', editingFields.roll_number);
    put('year_section', editingFields.year_section);
    const yearSection = (editingFields.year_section || '').trim();
    const yearMatch = yearSection.match(/^\d+/);
    if (yearMatch) {
      const parsedYear = parseInt(yearMatch[0], 10);
      if (Number.isFinite(parsedYear)) payload.year = parsedYear;
    }
    const birthdayIso = parseBirthday(editingFields.birthday || '');
    if (birthdayIso) payload.birthday = birthdayIso;
    put('phone_number', editingFields.phone_number);
    const sex = normalizeSex(editingFields.sex || '');
    if (sex) payload.sex = sex;
    put('address', editingFields.address);
    put('bio', editingFields.bio);

    if (Object.keys(payload).length === 0) {
      Alert.alert('Nothing to update', 'Please fill at least one field.');
      return;
    }

    setSavingEdit(true);
    try {
      await authService.updateProfile(payload);
      const { user: fresh } = await authService.getMe();
      setUser(fresh);
      setShowEditDetails(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => { });
    } catch (e: any) {
      const msg = e?.response?.data?.message || 'Failed to update profile';
      Alert.alert('Update failed', msg);
    } finally {
      setSavingEdit(false);
    }
  };

  const openDeptPicker = async () => {
    setShowDeptPicker(true);
    setDeptOptions([]);
    setLoadingDepts(true);
    try {
      // Sync with the DB first — the store can be stale (e.g. joined a
      // class earlier) and that decides the empty-state message below.
      const { user: fresh } = await authService.getMe();
      if (fresh && fresh.id === user?.id) setUser(fresh);
    } catch { }
    try {
      const list = await authService.getDepartments();
      setDeptOptions(list);
    } catch {
      setDeptOptions([]);
    } finally {
      setLoadingDepts(false);
    }
  };

  const saveDepartment = async (deptId: string) => {
    setSavingDept(true);
    try {
      await authService.setDepartment(deptId);
      const { user: fresh } = await authService.getMe();
      setUser(fresh);
      setShowDeptPicker(false);
      setDeptName(fresh.department_name || null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => { });
    } catch (e: any) {
      const msg = e?.response?.data?.message || 'Failed to change department';
      Alert.alert('Change failed', msg);
    } finally {
      setSavingDept(false);
    }
  };

  useEffect(() => {
    if (user?.role !== 'student' && !isViewingOther) return;
    let active = true;

    // If viewing another student, fetch their real progression data
    if (isViewingOther) {
      const targetId = user?.id || user?.student_id;
      if (targetId) {
        progressionService.getUserStats(targetId)
          .then(p => { if (active) setProgression(p); })
          .catch(() => {
            // Fallback to leaderboard-derived data if fetch fails
            if (!active) return;
            setProgression({
              stats: {
                total_xp: user.total_xp || 0,
                total_coins: 0,
                current_level: user.current_level || 1,
                current_streak: user.current_streak || 0,
                longest_streak: 0,
                modules_completed: user.modules_completed || 0,
                last_activity_date: '',
              },
              level: {
                level: user.current_level || 1,
                xp: 0,
                xpForNext: 500,
                progressPct: 0,
              },
              achievements_unlocked: [],
              daily_challenge: null,
            });
          });
      }
      return () => { active = false; };
    }

    // 0-request fast path: render level/XP/streak straight from the
    // /auth/me `progression` snapshot. Only hit /progression/me when the
    // snapshot is missing (legacy cache) or when full details
    // (achievements/daily challenge) are needed — keep that call if you
    // show badges here, delete it if the header stats are enough.
    const embedded = (user as StoredUser | undefined)?.progression;
    if (embedded) {
      if (active) setProgression(progressionFromUser(embedded));
      return () => { active = false; };
    }

    progressionService.getMyStats()
      .then(p => { if (active) setProgression(p); })
      .catch(err => console.warn('Failed to load progression', err));
    return () => { active = false; };
  }, [user?.role, isViewingOther, user]);

  const role = user?.role || 'student';
  const isTeacher = role === 'teacher' || role === 'admin' || role === 'institution';

  useEffect(() => {
    if (showAvatarModal && user) {
      setPendingAvatar(user.avatar || ((user.full_name?.charCodeAt(0) || 0) % (isTeacher ? TEACHER_AVATAR_COUNT : STUDENT_AVATAR_COUNT)) + 1);
    }
  }, [showAvatarModal, user, isTeacher]);

  if (isLoading && !isViewingOther) {
    return <ModernLoader type="page" message="Loading profile..." />;
  }

  const handleSelectAvatar = (idx: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
    setPendingAvatar(idx);
  };

  const handleConfirmAvatar = async () => {
    if (!user || pendingAvatar === null) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => { });

    // Update local persisted storage
    const updatedUser = { ...user, avatar: pendingAvatar };
    setUser(updatedUser);

    // Close picker modal
    setShowAvatarModal(false);

    // Defensively push profile update API call in background so it updates backend database when supported!
    try {
      await api.patch('/auth/me', { avatar_no: pendingAvatar });
    } catch (err) {
      console.log('Background server sync skipped or not supported:', err);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {/* ─── Mobile header (desktop uses the sidebar) ─── */}
      {!isDesktop && (
        <View style={[styles.mobileHeader, { paddingTop: insets.top + spacing.md }]}>
          <Text style={[styles.mobileTitle, { color: c.onSurface }]}>Profile</Text>
          {isViewingOther ? (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => navigation.goBack()}
              style={[styles.iconBtn, { backgroundColor: c.surface, borderColor: c.outlineVariant }]}
            >
              <CaretLeft size={19} color={c.onSurface} weight="bold" />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => navigation.navigate('Settings' as never)}
              style={[styles.iconBtn, { backgroundColor: c.surface, borderColor: c.outlineVariant }]}
            >
              <GearSix size={19} color={c.onSurface} weight="bold" />
            </TouchableOpacity>
          )}
        </View>
      )}

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          isDesktop && styles.scrollContentDesktop,
          { paddingBottom: tabBarSpace.bottom + spacing.xl },
        ]}
      >
        <View style={styles.content}>
          {/* ─── Identity ─── */}
          <View style={styles.hero}>
            <View style={{ position: 'relative' }}>
              <SelauraAvatar
                type={isTeacher ? 'teacher' : 'student'}
                index={user?.avatar || ((user?.full_name?.charCodeAt(0) || 0) % (isTeacher ? TEACHER_AVATAR_COUNT : STUDENT_AVATAR_COUNT)) + 1}
                size={isDesktop ? 84 : 64}
              />
              {!isViewingOther && (
                <TouchableOpacity
                  activeOpacity={0.9}
                  onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { }); setShowAvatarModal(true); }}
                  style={[
                    styles.avatarEdit,
                    {
                      backgroundColor: c.primary,
                      borderColor: isDark ? c.bg : '#FFFFFF',
                      width: isDesktop ? 26 : 22,
                      height: isDesktop ? 26 : 22,
                      borderRadius: isDesktop ? 13 : 11,
                    },
                  ]}
                >
                  <PencilSimple size={isDesktop ? 11 : 10} color="#FFFFFF" weight="bold" />
                </TouchableOpacity>
              )}
            </View>

            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                style={[styles.heroName, isDesktop && styles.heroNameDesktop, { color: c.onSurface }]}
                numberOfLines={1}
              >
                {user?.full_name || 'My Profile'}
              </Text>
              <View style={styles.heroMeta}>
                <View style={[styles.rolePill, { backgroundColor: isDark ? 'rgba(30,140,129,0.16)' : 'rgba(30,140,129,0.1)' }]}>
                  <Text style={[styles.rolePillText, { color: c.primary }]}>{role.toUpperCase()}</Text>
                </View>
                <Text style={[styles.heroEmail, { color: c.onSurfaceVariant }]} numberOfLines={1}>
                  {user?.email || ''}
                </Text>
              </View>
            </View>
          </View>

          {/* ─── Personal information ─── */}
          <ProfileSection c={c} title="Personal information">
            <ProfileRow c={c} icon={Envelope} label="Email address" value={user?.email || '—'} />
            <ProfileRow c={c} icon={ShieldCheck} label="Access level" value={role.charAt(0).toUpperCase() + role.slice(1)} />
            <ProfileRow c={c} icon={Buildings} label="Institution" value={loadingDetails ? '...' : instName || user?.institution_id || '—'} />
            {isTeacher && (
              <ProfileRow c={c} icon={Building} label="Department" value={loadingDetails ? '...' : deptName || user?.department_id || '—'} />
            )}
            <ProfileRow c={c} icon={MapPin} label="Address" value={user?.address || 'Not provided'} />
            <ProfileRow c={c} icon={TextAlignLeft} label="Bio" value={user?.bio || 'Not provided'} isLast />
          </ProfileSection>

          {/* ─── Student details ─── */}
          {role === 'student' && (
            <ProfileSection
              c={c}
              title="Student details"
              action={!isViewingOther ? (
                <TouchableOpacity
                  onPress={openEditDetails}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={styles.sectionAction}
                  activeOpacity={0.7}
                >
                  <PencilSimple size={13} color={c.primary} weight="bold" />
                  <Text style={[styles.sectionActionText, { color: c.primary }]}>Edit details</Text>
                </TouchableOpacity>
              ) : undefined}
            >
              <ProfileRow
                c={c}
                icon={Building}
                label="Department"
                value={loadingDetails ? '...' : deptName || user?.department_id || '—'}
                action={!isViewingOther ? (
                  <TouchableOpacity
                    onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { }); openDeptPicker(); }}
                    style={styles.inlineAction}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.inlineActionText, { color: c.primary }]}>Change</Text>
                  </TouchableOpacity>
                ) : undefined}
              />
              <ProfileRow c={c} icon={GraduationCap} label="Semester" value={user?.semester ? `Semester ${user.semester}` : '—'} />
              <ProfileRow c={c} icon={Hash} label="Register number" value={user?.register_number || 'Not provided'} />
              <ProfileRow c={c} icon={ListNumbers} label="Roll number" value={user?.roll_number || 'Not provided'} />
              <ProfileRow c={c} icon={Student} label="Year & section" value={user?.year_section || (user?.year ? `Year ${user.year}` : 'Not provided')} />
              <ProfileRow c={c} icon={Calendar} label="Birthday" value={user?.birthday || '—'} />
              <ProfileRow c={c} icon={Phone} label="Phone number" value={user?.phone_number || '—'} />
              <ProfileRow c={c} icon={GenderIntersex} label="Sex" value={user?.sex || '—'} isLast />
            </ProfileSection>
          )}

          {/* ─── Progress ─── */}
          {!isTeacher && progression && (
            <View style={styles.section}>
              <View style={styles.sectionHead}>
                <Text style={[styles.sectionTitle, { color: c.onSurfaceVariant }]}>Progress</Text>
              </View>
              <View style={[styles.sectionCard, { backgroundColor: c.surface, borderColor: c.outlineVariant }]}>
                <View style={styles.progressBody}>
                  <View style={styles.progressHead}>
                    <View style={styles.progressIdentity}>
                      <View style={[styles.progressIcon, { backgroundColor: isDark ? 'rgba(30,140,129,0.14)' : 'rgba(30,140,129,0.08)' }]}>
                        <Trophy size={19} color={c.primary} weight="duotone" />
                      </View>
                      <View>
                        <Text style={[styles.progressTitle, { color: c.onSurface }]}>
                          Level {progression.stats.current_level}
                        </Text>
                        <Text style={[styles.progressMeta, { color: c.onSurfaceVariant }]}>
                          {(progression.stats.total_xp ?? 0).toLocaleString()} XP total
                        </Text>
                      </View>
                    </View>

                    <View style={styles.streakBlock}>
                      <Text style={styles.streakCount}>{progression.stats.current_streak}</Text>
                      <Text style={[styles.streakLabel, { color: c.onSurfaceVariant }]}>day streak</Text>
                    </View>
                  </View>

                  <View style={[styles.progressTrack, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#EDF2F7' }]}>
                    <View
                      style={[
                        styles.progressFill,
                        { backgroundColor: c.primary, width: `${Math.max(4, Math.min(100, progression.level.progressPct))}%` },
                      ]}
                    />
                  </View>
                  <Text style={[styles.progressCaption, { color: c.onSurfaceVariant }]}>
                    {progression.stats.total_xp} / {progression.level.xpForNext} XP to Level {progression.level.level + 1}
                  </Text>

                  {!isViewingOther && (
                    <View style={styles.progressActions}>
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => navigation.navigate('MyStreaks')}
                        style={[styles.progressActionBtn, { borderColor: c.outlineVariant }]}
                      >
                        <Fire size={15} color="#F97316" weight="fill" />
                        <Text style={[styles.progressActionText, { color: c.onSurface }]}>Streaks</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => navigation.navigate('Activity')}
                        style={[styles.progressActionBtn, { borderColor: c.outlineVariant }]}
                      >
                        <ChartBar size={15} color={c.primary} weight="bold" />
                        <Text style={[styles.progressActionText, { color: c.onSurface }]}>Leaderboard</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              </View>
            </View>
          )}

          {/* ─── Desktop preferences (Settings lives inside Profile) ─── */}
          {isDesktop && !isViewingOther && (
            <ProfileSection c={c} title="Preferences">
              <TouchableOpacity
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Open settings"
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
                  navigation.navigate('Settings');
                }}
                style={styles.row}
              >
                <View style={styles.rowLeft}>
                  <View
                    style={[
                      styles.settingsIcon,
                      { backgroundColor: isDark ? 'rgba(30,140,129,0.16)' : 'rgba(30,140,129,0.08)' },
                    ]}
                  >
                    <GearSix size={17} color={c.primary} weight="bold" />
                  </View>
                  <View style={{ flexShrink: 1, minWidth: 0 }}>
                    <Text style={[styles.rowLabel, { color: c.onSurface }]}>Settings</Text>
                    <Text
                      style={[styles.settingsHint, { color: c.onSurfaceVariant }]}
                      numberOfLines={1}
                    >
                      Appearance, notifications and account
                    </Text>
                  </View>
                </View>
                <CaretRight size={16} color={c.onSurfaceVariant} weight="bold" />
              </TouchableOpacity>
            </ProfileSection>
          )}

          <Text style={[styles.version, { color: c.onSurfaceVariant }]}>
            Version {APP_VERSION}
          </Text>
        </View>
      </ScrollView>

      {/* Edit Student Details Modal */}
      <Modal visible={showEditDetails} transparent animationType="fade" onRequestClose={() => setShowEditDetails(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setShowEditDetails(false)}>
              <BlurView intensity={25} tint="dark" style={StyleSheet.absoluteFill} experimentalBlurMethod="dimezisBlurView" />
              <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.45)' }]} />
            </TouchableOpacity>
            <View style={{
              width: '100%',
              maxWidth: 620,
              maxHeight: '85%',
              ...neuRaised(isDark, 18),
              padding: spacing.lg,
            }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md }}>
                <Text style={{ fontSize: 18, fontFamily: 'Outfit-Bold', color: c.onSurface }}>Edit Details</Text>
                <TouchableOpacity onPress={() => setShowEditDetails(false)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <X size={22} color={c.onSurfaceVariant} />
                </TouchableOpacity>
              </View>
              <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={{ flexGrow: 0 }}>
                <Input
                  label="Semester"
                  value={editingFields.semester}
                  onChangeText={(v) => setEditField('semester', v)}
                  error={editFieldError('semester')}
                  keyboardType="number-pad"
                  placeholder="e.g. 4"
                />
                <Input
                  label="Register Number"
                  value={editingFields.register_number}
                  onChangeText={(v) => setEditField('register_number', v)}
                  error={editFieldError('register_number')}
                  autoCapitalize="characters"
                  placeholder="e.g. 2023CS4012"
                />
                <Input
                  label="Roll Number"
                  value={editingFields.roll_number}
                  onChangeText={(v) => setEditField('roll_number', v)}
                  error={editFieldError('roll_number')}
                  placeholder="e.g. 12"
                />
                <Input
                  label="Year & Section"
                  value={editingFields.year_section}
                  onChangeText={(v) => setEditField('year_section', v)}
                  error={editFieldError('year_section')}
                  autoCapitalize="characters"
                  placeholder="e.g. 2A"
                />
                <Input
                  label="Birthday"
                  value={editingFields.birthday}
                  onChangeText={(v) => setEditField('birthday', v)}
                  error={editFieldError('birthday')}
                  placeholder="YYYY-MM-DD"
                />
                <Input
                  label="Phone Number"
                  value={editingFields.phone_number}
                  onChangeText={(v) => setEditField('phone_number', v)}
                  error={editFieldError('phone_number')}
                  keyboardType="phone-pad"
                  placeholder="e.g. +91 9876543210"
                />
                <Input
                  label="Sex"
                  value={editingFields.sex}
                  onChangeText={(v) => setEditField('sex', v)}
                  error={editFieldError('sex')}
                  placeholder="e.g. Male"
                />
                <Input
                  label="Address"
                  value={editingFields.address}
                  onChangeText={(v) => setEditField('address', v)}
                  error={editFieldError('address')}
                  placeholder="Your address"
                />
                <Input
                  label="Bio"
                  value={editingFields.bio}
                  onChangeText={(v) => setEditField('bio', v)}
                  error={editFieldError('bio')}
                  placeholder="A short bio"
                  multiline
                  numberOfLines={3}
                />
                <View style={{ height: spacing.md }} />
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={saveEditDetails}
                  disabled={savingEdit}
                  style={{
                    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
                    paddingVertical: 16, borderRadius: 16, backgroundColor: c.primary,
                    shadowColor: c.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3,
                    shadowRadius: 8, elevation: 4,
                  }}
                >
                  {savingEdit ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <>
                      <Check size={18} color="#ffffff" weight="bold" />
                      <Text style={{ fontSize: 16, fontFamily: 'Outfit-Bold', color: '#ffffff' }}>Save Changes</Text>
                    </>
                  )}
                </TouchableOpacity>
              </ScrollView>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Change Department Modal */}
      <Modal visible={showDeptPicker} transparent animationType="fade" onRequestClose={() => setShowDeptPicker(false)}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setShowDeptPicker(false)}>
            <BlurView intensity={25} tint="dark" style={StyleSheet.absoluteFill} experimentalBlurMethod="dimezisBlurView" />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.45)' }]} />
          </TouchableOpacity>
          <View style={{
            width: '100%',
            maxWidth: 620,
            maxHeight: '75%',
            ...neuRaised(isDark, 18),
            padding: spacing.lg,
          }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md }}>
              <Text style={{ fontSize: 18, fontFamily: 'Outfit-Bold', color: c.onSurface }}>Change Department</Text>
              <TouchableOpacity onPress={() => setShowDeptPicker(false)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <X size={22} color={c.onSurfaceVariant} />
              </TouchableOpacity>
            </View>
            {loadingDepts ? (
              <View style={{ paddingVertical: spacing.xl, alignItems: 'center' }}>
                <ActivityIndicator size="large" color={c.primary} />
              </View>
            ) : deptOptions.length === 0 ? (
              <View style={{ paddingVertical: spacing.xl, alignItems: 'center' }}>
                <Text style={{ fontSize: 14, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, textAlign: 'center' }}>
                  {user?.institution_id
                    ? 'No departments available in your institution yet.'
                    : 'Join a class first to connect your institution, then pick your department here.'}
                </Text>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} style={{ flexGrow: 0 }}>
                {deptOptions.map((dept, index) => (
                  <TouchableOpacity
                    key={dept.id}
                    activeOpacity={0.8}
                    disabled={savingDept}
                    onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { }); saveDepartment(dept.id); }}
                    style={{
                      flexDirection: 'row', alignItems: 'center',
                      padding: spacing.md,
                      marginBottom: spacing.sm,
                      ...neuInset(isDark, 14),
                    }}
                  >
                    <Building size={16} color={c.primary} />
                    <Text style={{ flex: 1, fontSize: 15, fontFamily: 'Outfit-Bold', color: c.onSurface, marginLeft: spacing.md }}>
                      {dept.name}
                    </Text>
                    {savingDept ? (
                      <ActivityIndicator size="small" color={c.primary} />
                    ) : (
                      <CaretRight size={16} color={c.onSurfaceVariant} />
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Centered Avatar Selection Modal Dialog */}
      <Modal visible={showAvatarModal} transparent animationType="fade" onRequestClose={() => setShowAvatarModal(false)}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setShowAvatarModal(false)}
          >
            <BlurView intensity={25} tint="dark" style={StyleSheet.absoluteFill} experimentalBlurMethod="dimezisBlurView" />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.45)' }]} />
          </TouchableOpacity>

          <View style={{
            width: '100%',
            maxWidth: 520,
            backgroundColor: isDark ? '#1a2230' : '#ffffff',
            borderRadius: 28,
            padding: spacing.xl,
            borderWidth: 1,
            borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)',
            shadowColor: isDark ? 'transparent' : '#000',
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: isDark ? 0 : 0.25,
            shadowRadius: isDark ? 0 : 15,
            elevation: isDark ? 0 : 10,
            maxHeight: '75%',
          }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm }}>
              <Text style={{ fontSize: 20, fontFamily: 'Outfit-Bold', color: c.onSurface, flex: 1 }}>
                Choose Profile Avatar
              </Text>
              <TouchableOpacity
                onPress={() => setShowAvatarModal(false)}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={16} color={c.onSurface} weight="bold" />
              </TouchableOpacity>
            </View>

            <Text style={{ fontSize: 13, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, marginBottom: spacing.lg }}>
              Select one of the {isTeacher ? TEACHER_AVATAR_COUNT : STUDENT_AVATAR_COUNT} custom character avatars.
            </Text>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, justifyContent: 'center', paddingBottom: spacing.lg }}>
                {Array.from({ length: isTeacher ? TEACHER_AVATAR_COUNT : STUDENT_AVATAR_COUNT }, (_, i) => i + 1).map(idx => {
                  const isSelected = pendingAvatar === idx;
                  return (
                    <TouchableOpacity
                      key={idx}
                      activeOpacity={0.8}
                      onPress={() => handleSelectAvatar(idx)}
                      style={{
                        borderWidth: 3,
                        borderColor: isSelected ? c.primary : 'transparent',
                        borderRadius: 999,
                        padding: 3,
                        backgroundColor: isSelected ? `${c.primary}12` : 'transparent',
                        position: 'relative',
                        margin: 2,
                      }}
                    >
                      <SelauraAvatar type={isTeacher ? 'teacher' : 'student'} index={idx} size={64} style={{ borderRadius: 32 }} />
                      {isSelected && (
                        <View style={{
                          position: 'absolute',
                          bottom: 0,
                          right: 0,
                          backgroundColor: c.primary,
                          width: 18,
                          height: 18,
                          borderRadius: 9,
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderWidth: 1.5,
                          borderColor: isDark ? '#1a2230' : '#ffffff',
                        }}>
                          <Check size={10} color="#ffffff" weight="bold" />
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <View style={{ flexDirection: 'row', gap: spacing.md, marginTop: spacing.md }}>
              <TouchableOpacity
                onPress={() => setShowAvatarModal(false)}
                style={{
                  flex: 1,
                  backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
                  paddingVertical: spacing.md,
                  borderRadius: 16,
                  alignItems: 'center',
                }}
              >
                <Text style={{ fontSize: 15, fontFamily: 'Outfit-Bold', color: c.onSurface }}>Cancel</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                onPress={handleConfirmAvatar}
                style={{
                  flex: 1,
                  backgroundColor: c.primary,
                  paddingVertical: spacing.md,
                  borderRadius: 16,
                  alignItems: 'center',
                  shadowColor: c.primary,
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.2,
                  shadowRadius: 8,
                }}
              >
                <Text style={{ fontSize: 15, fontFamily: 'Outfit-Bold', color: '#ffffff' }}>Save Avatar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  mobileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  mobileTitle: {
    fontSize: 24,
    fontFamily: 'Outfit-Bold',
    letterSpacing: -0.4,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    width: '100%',
  },
  scrollContentDesktop: {
    paddingHorizontal: spacing['2xl'],
    paddingTop: spacing.xl,
  },
  content: {
    width: '100%',
    maxWidth: 860,
    alignSelf: 'center',
  },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    marginBottom: spacing['2xl'],
  },
  avatarEdit: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  heroName: {
    fontSize: 22,
    fontFamily: 'Outfit-Bold',
    letterSpacing: -0.4,
  },
  heroNameDesktop: {
    fontSize: 30,
    fontFamily: 'Outfit-ExtraBold',
    letterSpacing: -0.7,
  },
  heroMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: 6,
  },
  rolePill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  rolePillText: {
    fontSize: 10.5,
    fontFamily: 'Outfit-Bold',
    letterSpacing: 0.6,
  },
  heroEmail: {
    fontSize: 13,
    fontFamily: 'Outfit-Medium',
  },
  section: {
    marginBottom: spacing.xl,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontSize: 12,
    fontFamily: 'Outfit-Bold',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  sectionAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 2,
    paddingHorizontal: 4,
  },
  sectionActionText: {
    fontSize: 12.5,
    fontFamily: 'Outfit-Bold',
  },
  sectionCard: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    minHeight: 52,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexShrink: 1,
    minWidth: 0,
  },
  rowLabel: {
    fontSize: 13.5,
    fontFamily: 'Outfit-Medium',
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    flexShrink: 1,
    minWidth: 0,
  },
  rowValue: {
    fontSize: 13.5,
    fontFamily: 'Outfit-SemiBold',
    textAlign: 'right',
    flexShrink: 1,
  },
  inlineAction: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  inlineActionText: {
    fontSize: 12,
    fontFamily: 'Outfit-Bold',
  },
  progressBody: {
    padding: spacing.lg,
  },
  progressHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  progressIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flexShrink: 1,
    minWidth: 0,
  },
  progressIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTitle: {
    fontSize: 17,
    fontFamily: 'Outfit-Bold',
  },
  progressMeta: {
    fontSize: 12,
    fontFamily: 'Outfit-Regular',
    marginTop: 1,
  },
  streakBlock: {
    alignItems: 'flex-end',
  },
  streakCount: {
    fontSize: 22,
    fontFamily: 'Outfit-Bold',
    color: '#F97316',
    lineHeight: 26,
  },
  streakLabel: {
    fontSize: 11,
    fontFamily: 'Outfit-Medium',
  },
  progressTrack: {
    height: 7,
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: spacing.lg,
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  progressCaption: {
    fontSize: 11.5,
    fontFamily: 'Outfit-Medium',
    marginTop: 8,
  },
  progressActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  progressActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  progressActionText: {
    fontSize: 12.5,
    fontFamily: 'Outfit-Bold',
  },
  settingsIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsHint: {
    marginTop: 2,
    fontSize: 12,
    fontFamily: 'Outfit-Regular',
  },
  version: {
    fontSize: 11,
    fontFamily: 'Outfit-Medium',
    textAlign: 'center',
    marginTop: spacing.md,
  },
});
