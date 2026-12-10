import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Animated, Modal, Alert, Platform, Linking } from 'react-native';
import { BlurView } from 'expo-blur';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { useFloatingTabBarSpace } from '../../components/ui/NeuTabBar';
import { useTheme } from '../../theme/ThemeContext';
import { PwaSettingsCard } from '../../components/web/PwaSupport';
import { useUIStore } from '../../stores/uiStore';
import { useNeuColors } from '../../theme/neuTheme';
import { useAuthStore } from '../../stores/authStore';
import { spacing } from '../../theme/tokens';
import api from '../../services/api';
import { registerForPushNotifications } from '../../services/notificationService';
import { StandaloneWebSidebar, WEB_CONTENT_OFFSET } from '../../components/nav/WebSidebar';
import { StudentStandaloneWebSidebar, STUDENT_WEB_CONTENT_OFFSET, WEB_RAIL_WIDTH } from '../../components/nav/StudentWebSidebar';
import { sidebarMotion } from '../../components/nav/sidebarMotion';
import { Code, SignOut, Sun, Moon, Question, WarningCircle, Lightbulb, Trash, BellRinging, CaretRight, CaretLeft, Check, X } from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';

const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';

const SW_TRACK_W = 44;
const SW_TRACK_H = 26;
const SW_KNOB = 20;
const SW_PAD = 3;
const SW_TRAVEL = SW_TRACK_W - SW_KNOB - SW_PAD * 2;

const SettingsSwitch = ({
  value,
  onToggle,
  isDark,
  c,
}: {
  value: boolean;
  onToggle: () => void;
  isDark: boolean;
  c: ReturnType<typeof useNeuColors>;
}) => {
  const pos = useRef(new Animated.Value(value ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(pos, {
      toValue: value ? 1 : 0,
      useNativeDriver: true,
      friction: 8,
      tension: 60,
    }).start();
  }, [value, pos]);

  const translateX = pos.interpolate({
    inputRange: [0, 1],
    outputRange: [0, SW_TRAVEL],
  });

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onToggle}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
    >
      <View
        style={[
          styles.switchTrack,
          {
            backgroundColor: value
              ? c.primary
              : isDark
                ? 'rgba(255,255,255,0.16)'
                : 'rgba(15,23,42,0.14)',
          },
        ]}
      >
        <Animated.View style={[styles.switchKnob, { transform: [{ translateX }] }]} />
      </View>
    </TouchableOpacity>
  );
};

const SettingsSection = ({
  c,
  title,
  children,
}: {
  c: ReturnType<typeof useNeuColors>;
  title: string;
  children: React.ReactNode;
}) => (
  <View style={styles.section}>
    <Text style={[styles.sectionTitle, { color: c.onSurfaceVariant }]}>{title}</Text>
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

const SettingsRow = ({
  c,
  isDark,
  icon: Icon,
  label,
  description,
  onPress,
  iconColor,
  textColor,
  isLast = false,
  right,
}: {
  c: ReturnType<typeof useNeuColors>;
  isDark: boolean;
  icon: React.ComponentType<any>;
  label: string;
  description?: string;
  onPress?: () => void;
  iconColor?: string;
  textColor?: string;
  isLast?: boolean;
  right?: React.ReactNode;
}) => (
  <TouchableOpacity
    activeOpacity={onPress ? 0.7 : 1}
    onPress={onPress}
    style={[
      styles.row,
      !isLast && {
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: c.outlineVariant,
      },
    ]}
  >
    <View
      style={[
        styles.rowIcon,
        {
          backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.04)',
        },
      ]}
    >
      <Icon size={17} color={iconColor || c.onSurfaceVariant} weight="regular" />
    </View>
    <View style={styles.rowText}>
      <Text style={[styles.rowLabel, { color: textColor || c.onSurface }]}>{label}</Text>
      {description ? (
        <Text style={[styles.rowDescription, { color: c.onSurfaceVariant }]}>
          {description}
        </Text>
      ) : null}
    </View>
    {right ?? <CaretRight size={16} color={c.onSurfaceVariant} />}
  </TouchableOpacity>
);

export const SettingsScreen = () => {
  const { isDark, toggleTheme } = useTheme();
  const c = useNeuColors(isDark);
  const insets = useSafeAreaInsets();
  const tabBarSpace = useFloatingTabBarSpace();
  const { isDesktop } = useResponsiveLayout();
  const navigation = useNavigation<any>();

  const { logout, user } = useAuthStore();
  const { showConfirm, studentSidebarCollapsed } = useUIStore();
  const [pushToken, setPushToken] = useState<string | null>(null);
  const [pushError, setPushError] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [settingsModalParams, setSettingsModalParams] = useState<{ visible: boolean, title: string, message: string, type: 'settings' | 'success' | 'error' }>({ visible: false, title: '', message: '', type: 'settings' });

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;
    (async () => {
      try {
        const { status: currentStatus } = await Notifications.getPermissionsAsync();
        if (active && currentStatus === 'granted') {
          // Registers the Expo push token with the backend (deviceService).
          const token = await registerForPushNotifications();
          if (active && token) setPushToken(token);
        }
      } catch (err: any) {
        if (active) setPushError(err.message || 'Unknown error');
      }
    })();
    return () => { active = false; };
  }, []);

  const handleEnableNotifications = async () => {
    if (Platform.OS === 'web') return;
    try {
      const token = await registerForPushNotifications();
      if (token) {
        setPushToken(token);
        setSettingsModalParams({
          visible: true,
          title: 'Success',
          message: 'Push notifications enabled!',
          type: 'success'
        });
        return;
      }
      const { status } = await Notifications.getPermissionsAsync();
      if (status !== 'granted') {
        setSettingsModalParams({
          visible: true,
          title: 'Permission Denied',
          message: 'Please enable notifications in your device settings.',
          type: 'settings'
        });
      } else {
        setSettingsModalParams({
          visible: true,
          title: 'Error',
          message: 'Failed to register push token.',
          type: 'error'
        });
      }
    } catch (err: any) {
      setSettingsModalParams({
        visible: true,
        title: 'Error',
        message: err.message || 'Unknown error',
        type: 'error'
      });
    }
  };

  const openMail = (subject: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
    Linking.openURL(`mailto:support@selaura.app?subject=${encodeURIComponent(subject)}`)
      .catch(() => Alert.alert('Error', 'No email app found. Please contact support@selaura.app'));
  };

  const generalRows = [
    { icon: Code, label: 'Editor Settings', description: 'Configure code editor appearance', action: () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { }); navigation.navigate('EditorSettings' as never); } },
    { icon: Question, label: 'Help', description: 'Get support and find answers', action: () => openMail('Help with Selaura') },
    { icon: WarningCircle, label: 'Report Issue', description: 'Let us know if something is broken', action: () => openMail('Reporting an Issue in Selaura') },
    { icon: Lightbulb, label: 'Suggest a Feature', description: 'Share your ideas to improve the app', action: () => openMail('Feature Suggestion for Selaura') },
  ];

  const accountRows = [
    { icon: SignOut, label: 'Log Out', description: 'Sign out of your account on this device', action: () => showConfirm('Are you sure you want to log out?', logout, { title: 'Log Out', confirmLabel: 'Log Out', destructive: true }) },
    { icon: Trash, label: 'Delete Account', description: 'Permanently remove your data', action: () => setShowDeleteConfirm(true), iconColor: '#EF4444', textColor: '#EF4444' },
  ];

  const desktopSidebarOffset = user?.role === 'student'
    ? (studentSidebarCollapsed ? WEB_RAIL_WIDTH : STUDENT_WEB_CONTENT_OFFSET)
    : WEB_CONTENT_OFFSET;

  return (
    <View style={[{ flex: 1, backgroundColor: c.bg }, isDesktop && { paddingLeft: desktopSidebarOffset }, isDesktop && user?.role === 'student' && sidebarMotion(studentSidebarCollapsed, 'padding-left')]}>
      {isDesktop && (user?.role === 'student'
        ? <StudentStandaloneWebSidebar activeRoute="Settings" />
        : <StandaloneWebSidebar activeRoute="Profile" role={user?.role} />)}

      {/* ─── Mobile header (desktop uses the sidebar) ─── */}
      {!isDesktop && (
        <View style={[styles.mobileHeader, { paddingTop: insets.top + spacing.md }]}>
          <TouchableOpacity
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { }); navigation.goBack(); }}
            activeOpacity={0.8}
            style={[styles.iconBtn, { backgroundColor: c.surface, borderColor: c.outlineVariant }]}
          >
            <CaretLeft size={19} color={c.onSurface} weight="bold" />
          </TouchableOpacity>
          <Text style={[styles.mobileTitle, { color: c.onSurface }]}>Settings</Text>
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
          {isDesktop && (
            <View style={styles.pageHeader}>
              <TouchableOpacity
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Back to profile"
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
                  if (navigation.canGoBack()) navigation.goBack();
                  else navigation.navigate('Profile');
                }}
                style={[styles.iconBtn, { backgroundColor: c.surface, borderColor: c.outlineVariant }]}
              >
                <CaretLeft size={19} color={c.onSurface} weight="bold" />
              </TouchableOpacity>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.pageTitle, { color: c.onSurface }]}>Settings</Text>
                <Text style={[styles.pageSubtitle, { color: c.onSurfaceVariant }]}>
                  Manage your preferences and account.
                </Text>
              </View>
            </View>
          )}

          <PwaSettingsCard />

          {/* ─── Preferences ─── */}
          <SettingsSection c={c} title="Preferences">
            <SettingsRow
              c={c}
              isDark={isDark}
              icon={isDark ? Sun : Moon}
              label="Dark mode"
              description="Use the dark visual theme"
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { }); toggleTheme(); }}
              right={
                <SettingsSwitch value={isDark} onToggle={toggleTheme} isDark={isDark} c={c} />
              }
            />
            <SettingsRow
              c={c}
              isDark={isDark}
              icon={BellRinging}
              label="Push notifications"
              description={
                pushToken
                  ? 'Enabled on this device'
                  : pushError
                    ? 'Enable from device settings'
                    : 'Receive important alerts'
              }
              isLast
              right={
                <SettingsSwitch
                  value={!!pushToken}
                  onToggle={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
                    if (!pushToken) {
                      handleEnableNotifications();
                    } else {
                      setSettingsModalParams({
                        visible: true,
                        title: 'Disable Notifications',
                        message: 'To disable notifications, you must turn them off in your device settings.',
                        type: 'settings',
                      });
                    }
                  }}
                  isDark={isDark}
                  c={c}
                />
              }
            />
          </SettingsSection>

          {/* ─── General ─── */}
          <SettingsSection c={c} title="General">
            {generalRows.map((item, idx) => (
              <SettingsRow
                key={item.label}
                c={c}
                isDark={isDark}
                icon={item.icon}
                label={item.label}
                description={item.description}
                onPress={item.action}
                isLast={idx === generalRows.length - 1}
              />
            ))}
          </SettingsSection>

          {/* ─── Account ─── */}
          <SettingsSection c={c} title="Account">
            {accountRows.map((item, idx) => (
              <SettingsRow
                key={item.label}
                c={c}
                isDark={isDark}
                icon={item.icon}
                label={item.label}
                description={item.description}
                onPress={item.action}
                iconColor={item.iconColor}
                textColor={item.textColor}
                isLast={idx === accountRows.length - 1}
              />
            ))}
          </SettingsSection>

          <Text style={[styles.version, { color: c.onSurfaceVariant }]}>
            Version {APP_VERSION}
          </Text>
        </View>
      </ScrollView>

      {/* Delete Account Confirmation Modal */}
      <Modal visible={showDeleteConfirm} transparent animationType="fade" onRequestClose={() => setShowDeleteConfirm(false)}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => !isDeleting && setShowDeleteConfirm(false)}>
            <BlurView intensity={25} tint="dark" style={StyleSheet.absoluteFill} experimentalBlurMethod="dimezisBlurView" />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.6)' }]} />
          </TouchableOpacity>
          <View style={{
            width: '85%', maxWidth: 360,
            backgroundColor: isDark ? c.surface : '#ffffff',
            borderRadius: 24, padding: spacing.xl,
            borderWidth: 1, borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)',
            shadowColor: '#000', shadowOffset: { width: 0, height: 10 },
            shadowOpacity: 0.25, shadowRadius: 15, elevation: 10,
            alignItems: 'center'
          }}>
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(239,68,68,0.1)', alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg }}>
              <Trash size={32} color="#EF4444" weight="fill" />
            </View>
            <Text style={{ fontSize: 20, fontFamily: 'Outfit-Bold', color: c.onSurface, marginBottom: spacing.sm, textAlign: 'center' }}>
              Delete Account?
            </Text>
            <Text style={{ fontSize: 14, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, textAlign: 'center', marginBottom: spacing.xl, lineHeight: 20 }}>
              Are you sure you want to permanently delete your account? This action cannot be undone and all your data will be lost.
            </Text>
            <View style={{ flexDirection: 'row', gap: spacing.md, width: '100%' }}>
              <TouchableOpacity
                disabled={isDeleting}
                onPress={() => setShowDeleteConfirm(false)}
                style={{ flex: 1, paddingVertical: 14, borderRadius: 16, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)', alignItems: 'center' }}
              >
                <Text style={{ fontSize: 15, fontFamily: 'Outfit-Bold', color: c.onSurface }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={isDeleting}
                onPress={async () => {
                  setIsDeleting(true);
                  try {
                    await api.delete('/auth/me');
                    setShowDeleteConfirm(false);
                    logout();
                  } catch (err: any) {
                    setIsDeleting(false);
                    setShowDeleteConfirm(false);
                    Alert.alert('Error', err.response?.data?.message || 'Failed to delete account');
                  }
                }}
                style={{ flex: 1, paddingVertical: 14, borderRadius: 16, backgroundColor: '#EF4444', alignItems: 'center', shadowColor: '#EF4444', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 }}
              >
                {isDeleting ? <ActivityIndicator color="#fff" size="small" /> : <Text style={{ fontSize: 15, fontFamily: 'Outfit-Bold', color: '#ffffff' }}>Delete</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Settings Redirect Modal */}
      <Modal visible={settingsModalParams.visible} transparent animationType="fade" onRequestClose={() => setSettingsModalParams(prev => ({ ...prev, visible: false }))}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setSettingsModalParams(prev => ({ ...prev, visible: false }))}>
            <BlurView intensity={25} tint="dark" style={StyleSheet.absoluteFill} experimentalBlurMethod="dimezisBlurView" />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.6)' }]} />
          </TouchableOpacity>
          <View style={{
            width: '85%', maxWidth: 360,
            backgroundColor: isDark ? c.surface : '#ffffff',
            borderRadius: 24, padding: spacing.xl,
            borderWidth: 1, borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)',
            shadowColor: '#000', shadowOffset: { width: 0, height: 10 },
            shadowOpacity: 0.25, shadowRadius: 15, elevation: 10,
            alignItems: 'center'
          }}>
            <View style={{
              width: 64, height: 64, borderRadius: 32,
              backgroundColor: settingsModalParams.type === 'error' ? 'rgba(239,68,68,0.1)' : (settingsModalParams.type === 'success' ? 'rgba(16,185,129,0.1)' : (isDark ? 'rgba(0,240,209,0.1)' : 'rgba(30,140,129,0.1)')),
              alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg
            }}>
              {settingsModalParams.type === 'error' ? <WarningCircle size={32} color="#EF4444" weight="fill" /> :
               settingsModalParams.type === 'success' ? <Check size={32} color="#10B981" weight="bold" /> :
               <BellRinging size={32} color={c.primary} weight="fill" />}
            </View>
            <Text style={{ fontSize: 20, fontFamily: 'Outfit-Bold', color: c.onSurface, marginBottom: spacing.sm, textAlign: 'center' }}>
              {settingsModalParams.title}
            </Text>
            <Text style={{ fontSize: 14, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, textAlign: 'center', marginBottom: spacing.xl, lineHeight: 20 }}>
              {settingsModalParams.message}
            </Text>
            <View style={{ flexDirection: 'row', gap: spacing.md, width: '100%' }}>
              {settingsModalParams.type === 'settings' ? (
                <>
                  <TouchableOpacity
                    onPress={() => setSettingsModalParams(prev => ({ ...prev, visible: false }))}
                    style={{ flex: 1, paddingVertical: 14, borderRadius: 16, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)', alignItems: 'center' }}
                  >
                    <Text style={{ fontSize: 15, fontFamily: 'Outfit-Bold', color: c.onSurface }}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      setSettingsModalParams(prev => ({ ...prev, visible: false }));
                      Linking.openSettings();
                    }}
                    style={{ flex: 1, paddingVertical: 14, borderRadius: 16, backgroundColor: c.primary, alignItems: 'center', shadowColor: c.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 }}
                  >
                    <Text style={{ fontSize: 15, fontFamily: 'Outfit-Bold', color: '#ffffff' }}>Settings</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <TouchableOpacity
                  onPress={() => setSettingsModalParams(prev => ({ ...prev, visible: false }))}
                  style={{ flex: 1, paddingVertical: 14, borderRadius: 16, backgroundColor: settingsModalParams.type === 'error' ? '#EF4444' : c.primary, alignItems: 'center', shadowColor: settingsModalParams.type === 'error' ? '#EF4444' : c.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 }}
                >
                  <Text style={{ fontSize: 15, fontFamily: 'Outfit-Bold', color: '#ffffff' }}>OK</Text>
                </TouchableOpacity>
              )}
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
    gap: spacing.md,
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
    paddingTop: spacing['2xl'],
  },
  content: {
    width: '100%',
    maxWidth: 860,
    alignSelf: 'center',
  },
  pageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing['2xl'],
  },
  pageTitle: {
    fontSize: 30,
    fontFamily: 'Outfit-ExtraBold',
    letterSpacing: -0.7,
  },
  pageSubtitle: {
    fontSize: 13,
    fontFamily: 'Outfit-Medium',
    marginTop: 4,
  },
  section: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    fontSize: 12,
    fontFamily: 'Outfit-Bold',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    marginBottom: spacing.sm,
    paddingHorizontal: 2,
  },
  sectionCard: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    minHeight: 56,
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
    minWidth: 0,
  },
  rowLabel: {
    fontSize: 13.5,
    fontFamily: 'Outfit-SemiBold',
  },
  rowDescription: {
    fontSize: 12,
    fontFamily: 'Outfit-Regular',
    marginTop: 2,
  },
  switchTrack: {
    width: SW_TRACK_W,
    height: SW_TRACK_H,
    borderRadius: 999,
    padding: SW_PAD,
    justifyContent: 'center',
  },
  switchKnob: {
    width: SW_KNOB,
    height: SW_KNOB,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 2,
    elevation: 2,
  },
  version: {
    fontSize: 11,
    fontFamily: 'Outfit-Medium',
    textAlign: 'center',
    marginTop: spacing.sm,
  },
});
