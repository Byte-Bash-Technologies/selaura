import React, { useEffect, useState, useCallback } from 'react';
import {
    View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity,
} from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { useFloatingTabBarSpace } from '../../components/ui/NeuTabBar';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { useNotificationStore } from '../../stores/notificationStore';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { LoadingView, ErrorView } from '../../components/ui/StateViews';
import { ApprovalRequestsModal } from '../../components/ApprovalRequestsModal';
import { spacing, borderRadius, shadows } from '../../theme/tokens';
import api from '../../services/api';
import {
    Users, UserPlus, Link as LinkIcon, Sun, Moon, LogOut, BookOpen, Clock3, Bell,
} from 'lucide-react-native';

export const AdminDashboard: React.FC<{ navigation: any }> = ({ navigation }) => {
    const { colors, isDark, toggleTheme } = useTheme();
    const insets = useSafeAreaInsets();
    const { isDesktop } = useResponsiveLayout();
    const tabBarSpace = useFloatingTabBarSpace();
    const { user, logout } = useAuthStore();
    const { showConfirm } = useUIStore();
    const unreadCount = useNotificationStore((s) => s.unreadCount);
    const [teachers, setTeachers] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');
    const [showRequests, setShowRequests] = useState(false);
    const [shownCount, setShownCount] = useState(0);

    const fetchData = useCallback(async () => {
        try {
            setError('');
            const { data } = await api.get('/admin/users?role=teacher');
            const list = Array.isArray(data) ? data : [];
            setTeachers(list);
            const pendingCount = list.filter((t: any) => t.status === 'pending').length;
            if (pendingCount > shownCount && pendingCount > 0) {
                setShownCount(pendingCount);
                setShowRequests(true);
            } else {
                setShownCount(pendingCount);
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to load');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [shownCount]);

    useEffect(() => { fetchData(); }, [fetchData]);

    const onRefresh = () => { setRefreshing(true); fetchData(); };

    const pendingTeachers = teachers.filter((t: any) => t.status === 'pending');

    const confirmLogout = () => {
        showConfirm('Are you sure you want to log out?', logout, { title: 'Log Out', confirmLabel: 'Log Out', destructive: true });
    };

    if (loading) return <LoadingView />;
    if (error) return <ErrorView message={error} onRetry={fetchData} />;

    return (
        <View style={[styles.container, { backgroundColor: colors.bg }]}>
            {/* Header */}
            <View style={[styles.header, { backgroundColor: colors.bg, paddingTop: insets.top + spacing['3xl'] }, isDesktop && styles.desktopBlock]}>
                <View>
                    <Text style={[styles.greeting, { color: colors.textPrimary }]}>
                        Hi, {user?.full_name?.split(' ')[0]} 👋
                    </Text>
                    <Text style={[styles.title, { color: colors.textPrimary }]}>Admin Panel</Text>
                </View>
                <View style={styles.headerActions}>
                    <TouchableOpacity onPress={() => navigation.navigate('Notifications')} style={[styles.iconBtn, { backgroundColor: colors.tertiaryBg }]}>
                        <View>
                            <Bell size={20} color={colors.textPrimary} />
                            {unreadCount > 0 && (
                                <View style={[styles.unreadDot, { backgroundColor: colors.error }]}>
                                    <Text style={styles.unreadDotText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
                                </View>
                            )}
                        </View>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={toggleTheme} style={[styles.iconBtn, { backgroundColor: colors.tertiaryBg }]}>
                        {isDark ? <Sun size={20} color={colors.textPrimary} /> : <Moon size={20} color={colors.textPrimary} />}
                    </TouchableOpacity>
                    <TouchableOpacity onPress={confirmLogout} style={[styles.iconBtn, { backgroundColor: colors.tertiaryBg }]}>
                        <LogOut size={20} color={colors.error} />
                    </TouchableOpacity>
                </View>
            </View>

            <ScrollView
                contentContainerStyle={[styles.scroll, { paddingBottom: tabBarSpace.bottom }, isDesktop && styles.desktopBlock]}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} />}
                showsVerticalScrollIndicator={false}
            >

                {/* Approval requests — always visible so HODs can reach the
                    approval page even when nothing is pending */}
                <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => navigation.navigate('Approvals')}
                    style={[styles.requestBanner, shadows.md, { backgroundColor: colors.warning + '15', borderColor: colors.warning + '40' }]}
                >
                    <View style={[styles.requestIcon, { backgroundColor: colors.warning + '25' }]}>
                        <Clock3 size={22} color={colors.warning} />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.requestTitle, { color: colors.textPrimary }]}>
                            Approval Requests
                        </Text>
                        <Text style={[styles.requestSub, { color: colors.textSecondary }]}>
                            {pendingTeachers.length > 0
                                ? `${pendingTeachers.length} teacher ${pendingTeachers.length === 1 ? 'request is' : 'requests are'} waiting for your approval`
                                : 'No pending teacher requests'}
                        </Text>
                    </View>
                    <View style={[styles.reviewBtn, { backgroundColor: colors.warning }]}>
                        <Text style={styles.reviewBtnText}>Review</Text>
                    </View>
                </TouchableOpacity>

                {/* Stats */}
                <View style={styles.statsRow}>
                    <View style={[styles.statCard, shadows.md, { backgroundColor: colors.brand + '15', borderColor: colors.brand + '30' }]}>
                        <Users size={22} color={colors.brand} />
                        <Text style={[styles.statValue, { color: colors.textPrimary }]}>{teachers.length}</Text>
                        <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Teachers</Text>
                    </View>
                    <View style={[styles.statCard, shadows.md, { backgroundColor: colors.success + '15', borderColor: colors.success + '30' }]}>
                        <BookOpen size={22} color={colors.success} />
                        <Text style={[styles.statValue, { color: colors.textPrimary }]}>—</Text>
                        <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Department Info</Text>
                    </View>
                </View>

                {/* Teacher Invite */}
                <Card title="Invite Teachers" subtitle="Generate invite links for new teachers">
                    <Button
                        title="Generate Teacher Invite"
                        variant="secondary"
                        fullWidth
                        icon={<LinkIcon size={18} color={colors.textPrimary} />}
                        onPress={() => navigation.navigate('InviteTeacher')}
                    />
                    <Text style={[styles.hint, { color: colors.textMuted }]}>
                        Invite links use this department's access code.
                    </Text>
                </Card>

                {/* Teacher List */}
                <View style={styles.sectionHeader}>
                    <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Teachers</Text>
                </View>

                <View style={isDesktop && styles.teacherGrid}>
                {teachers.map((teacher: any) => (
                    <View
                        key={teacher.id}
                        style={[
                            styles.teacherCard,
                            shadows.md,
                            { backgroundColor: colors.cardBg, borderColor: teacher.status === 'pending' ? colors.warning + '50' : colors.border },
                            isDesktop && styles.teacherCardDesktop,
                        ]}
                    >
                        <Avatar name={teacher.full_name || 'T'} size={44} />
                        <View style={{ flex: 1, marginLeft: spacing.md }}>
                            <Text style={[styles.teacherName, { color: colors.textPrimary }]}>{teacher.full_name}</Text>
                            <Text style={[styles.teacherEmail, { color: colors.textMuted }]}>{teacher.email}</Text>
                        </View>
                        {teacher.status === 'pending' ? (
                            <TouchableOpacity
                                onPress={() => navigation.navigate('Approvals')}
                                style={[styles.pendingBadge, { backgroundColor: colors.warning + '20' }]}
                            >
                                <Text style={[styles.pendingBadgeText, { color: colors.warning }]}>Pending approval</Text>
                            </TouchableOpacity>
                        ) : teacher.status === 'rejected' ? (
                            <Badge text="Rejected" variant="error" />
                        ) : (
                            <Badge text="Active" variant="success" />
                        )}
                    </View>
                ))}
                </View>

                <View style={{ height: spacing['5xl'] }} />
            </ScrollView>

            <ApprovalRequestsModal
                visible={showRequests}
                title={`${pendingTeachers.length} approval request${pendingTeachers.length === 1 ? '' : 's'}`}
                subtitle="New teachers are waiting for your approval."
                roleLabel="Teacher"
                requests={pendingTeachers}
                onClose={() => setShowRequests(false)}
                onViewAll={() => { setShowRequests(false); navigation.navigate('Approvals'); }}
                onDecision={fetchData}
            />
        </View>
    );
};

const styles = StyleSheet.create({
    desktopBlock: { width: '100%', maxWidth: 1180, alignSelf: 'center' },
  container: { flex: 1, overflow: 'hidden' },
    hint: { fontSize: 12, lineHeight: 17, marginTop: spacing.sm, marginBottom: spacing.md },
    scroll: { padding: spacing.xl, paddingTop: 0 },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingTop: spacing['3xl'],
        paddingBottom: spacing.lg,
    },
    greeting: { fontSize: 14 },
    title: { fontSize: 26, fontWeight: '700', letterSpacing: -0.5 },
    headerActions: { flexDirection: 'row', gap: spacing.sm },
    iconBtn: {
        width: 40, height: 40, borderRadius: 12,
        alignItems: 'center', justifyContent: 'center',
    },
    unreadDot: {
        position: 'absolute', top: -4, right: -6,
        minWidth: 16, height: 16, borderRadius: 8,
        alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3,
    },
    unreadDotText: { color: '#ffffff', fontSize: 10, fontWeight: '700' },
    statsRow: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing['2xl'] },
    statCard: {
        flex: 1, padding: spacing.lg, borderRadius: borderRadius.lg,
        borderWidth: 1, alignItems: 'center',
    },
    statValue: { fontSize: 24, fontWeight: '700', marginTop: spacing.sm },
    statLabel: { fontSize: 11, marginTop: 2 },
    sectionHeader: { marginTop: spacing.xl, marginBottom: spacing.lg },
    sectionTitle: { fontSize: 18, fontWeight: '600' },
    teacherGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
    teacherCardDesktop: { flexGrow: 1, flexBasis: '48%', maxWidth: '49%' },
    teacherCard: {
        flexDirection: 'row', alignItems: 'center',
        padding: spacing.lg, borderRadius: borderRadius.lg,
        borderWidth: 1, marginBottom: spacing.md,
    },
    teacherName: { fontSize: 15, fontWeight: '600' },
    teacherEmail: { fontSize: 13, marginTop: 2 },
    requestBanner: {
        flexDirection: 'row', alignItems: 'center', gap: spacing.md,
        padding: spacing.lg, borderRadius: borderRadius.lg,
        borderWidth: 1, marginBottom: spacing['2xl'],
    },
    requestIcon: {
        width: 44, height: 44, borderRadius: 12,
        alignItems: 'center', justifyContent: 'center',
    },
    requestTitle: { fontSize: 15, fontWeight: '700' },
    requestSub: { fontSize: 12, marginTop: 2 },
    reviewBtn: {
        paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
        borderRadius: borderRadius.md,
    },
    reviewBtnText: { color: '#ffffff', fontSize: 13, fontWeight: '700' },
    pendingBadge: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: borderRadius.sm },
    pendingBadgeText: { fontSize: 12, fontWeight: '700' },
});
