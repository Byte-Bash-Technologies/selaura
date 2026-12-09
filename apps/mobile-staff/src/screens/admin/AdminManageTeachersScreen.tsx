import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { useFloatingTabBarSpace } from '../../components/ui/NeuTabBar';
import { useUIStore } from '../../stores/uiStore';
import api from '../../services/api';
import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { LoadingView, EmptyView } from '../../components/ui/StateViews';
import { spacing, borderRadius } from '../../theme/tokens';
import { UserPlus, Mail, Check, X } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';

export const AdminManageTeachersScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
    const { isDesktop } = useResponsiveLayout();
  const tabBarSpace = useFloatingTabBarSpace();
  const { showConfirm } = useUIStore();
  const [teachers, setTeachers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actingOn, setActingOn] = useState<string | null>(null);

  const fetchTeachers = async () => {
    try {
      const { data } = await api.get('/admin/users?role=teacher');
      setTeachers(Array.isArray(data) ? data : []);
    } catch (err) { console.warn(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchTeachers(); }, []);

  const updateApproval = async (teacher: any, action: 'approve' | 'reject') => {
    if (actingOn) return;
    setActingOn(teacher.id);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    try {
      await api.post(`/auth/users/${teacher.id}/${action}`);
      await fetchTeachers();
    } catch (err: any) {
      console.warn(err);
      showConfirm(err.response?.data?.message || `Failed to ${action} request`, undefined, { title: 'Error' });
    } finally {
      setActingOn(null);
    }
  };

  const confirmReject = (teacher: any) => {
    showConfirm(`Decline the join request from ${teacher.full_name}?`, () => updateApproval(teacher, 'reject'), {
      title: 'Decline Request',
      confirmLabel: 'Decline',
      destructive: true,
    });
  };

  if (loading) return <LoadingView message="Loading teachers..." />;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={[styles.header, { paddingTop: insets.top + spacing['3xl'] }, isDesktop && styles.desktopBlock]}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>Manage Teachers</Text>
        <Button title="Invite" size="sm" variant="primary" icon={<UserPlus size={16} color="#fff" />} onPress={() => navigation.navigate('InviteTeacher')} />
      </View>
      <FlatList
        key={isDesktop ? 'desktop' : 'mobile'}
        data={teachers}
        numColumns={isDesktop ? 2 : 1}
        keyExtractor={item => item.id}
        columnWrapperStyle={isDesktop ? styles.column : undefined}
        contentContainerStyle={[styles.list, { paddingBottom: tabBarSpace.bottom }, isDesktop && styles.desktopBlock]}
        renderItem={({ item }) => (
          <View style={[styles.card, isDesktop && styles.cardDesktop, { backgroundColor: colors.cardBg, borderColor: item.status === 'pending' ? colors.warning + '50' : colors.border }]}>
            <Avatar name={item.full_name || 'T'} size={44} />
            <View style={{ flex: 1, marginLeft: spacing.md }}>
              <Text style={[styles.name, { color: colors.textPrimary }]}>{item.full_name}</Text>
              <Text style={[styles.email, { color: colors.textMuted }]} numberOfLines={1}>{item.email}</Text>
              {item.status === 'pending' && (
                <Text style={[styles.pendingHint, { color: colors.warning }]}>Awaiting your approval</Text>
              )}
            </View>
            {item.status === 'pending' ? (
              <View style={styles.actions}>
                <TouchableOpacity
                  disabled={actingOn === item.id}
                  onPress={() => updateApproval(item, 'approve')}
                  style={[styles.approveBtn, { backgroundColor: colors.success }]}
                >
                  {actingOn === item.id ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Check size={16} color="#fff" strokeWidth={3} />
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={actingOn === item.id}
                  onPress={() => confirmReject(item)}
                  style={[styles.rejectBtn, { backgroundColor: colors.error }]}
                >
                  <X size={16} color="#fff" strokeWidth={3} />
                </TouchableOpacity>
              </View>
            ) : item.status === 'rejected' ? (
              <Badge text="Rejected" variant="error" size="sm" />
            ) : (
              <Badge text="Active" variant="success" size="sm" />
            )}
          </View>
        )}
        ListEmptyComponent={<EmptyView title="No teachers" message="Invite teachers to get started" />}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  desktopBlock: { width: '100%', maxWidth: 1120, alignSelf: 'center' },
  container: { flex: 1, overflow: 'hidden' },
  column: { gap: spacing.md },
  cardDesktop: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.xl, paddingTop: spacing['3xl'] },
  title: { fontSize: 24, fontWeight: '700' },
  list: { padding: spacing.xl, paddingTop: 0 },
  card: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, borderRadius: borderRadius.md, borderWidth: 1, marginBottom: spacing.md },
  name: { fontSize: 14, fontWeight: '600' },
  email: { fontSize: 12, marginTop: 2 },
  pendingHint: { fontSize: 12, fontWeight: '700', marginTop: 3 },
  actions: { flexDirection: 'row', gap: spacing.sm },
  approveBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  rejectBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  deleteBtn: { padding: spacing.sm, marginLeft: spacing.sm },
});