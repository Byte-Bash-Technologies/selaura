import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { useFloatingTabBarSpace } from '../../components/ui/NeuTabBar';
import api from '../../services/api';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { LoadingView } from '../../components/ui/StateViews';
import { spacing, borderRadius } from '../../theme/tokens';
import { BarChart3, Award, Users, TrendingUp } from 'lucide-react-native';

export const AdminReportsScreen: React.FC = () => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
    const { isDesktop } = useResponsiveLayout();
  const tabBarSpace = useFloatingTabBarSpace();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ teachers: 0, students: 0, assignments: 0, assessments: 0 });

  useEffect(() => {
    (async () => {
      try {
        const [teachersRes, studentsRes] = await Promise.all([
          api.get('/admin/users?role=teacher').catch(() => ({ data: [] })),
          api.get('/admin/users?role=student').catch(() => ({ data: [] })),
        ]);
        setStats({
          teachers: Array.isArray(teachersRes.data) ? teachersRes.data.length : 0,
          students: Array.isArray(studentsRes.data) ? studentsRes.data.length : 0,
          assignments: 0,
          assessments: 0,
        });
      } catch (err) { console.warn(err); }
      finally { setLoading(false); }
    })();
  }, []);

  if (loading) return <LoadingView message="Loading reports..." />;

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.bg }]} contentContainerStyle={[styles.scroll, { paddingTop: insets.top + spacing['3xl'], paddingBottom: tabBarSpace.bottom }, isDesktop && styles.desktopBlock]}>
      <Text style={[styles.title, { color: colors.textPrimary }]}>Reports</Text>
      <View style={styles.grid}>
        {[
          { label: 'Total Teachers', value: stats.teachers, icon: Users, color: colors.brand },
          { label: 'Total Students', value: stats.students, icon: Users, color: colors.success },
          { label: 'Assignments', value: stats.assignments, icon: Award, color: colors.warning },
          { label: 'Assessments', value: stats.assessments, icon: BarChart3, color: colors.info },
        ].map((item, idx) => {
          const Icon = item.icon;
          return (
            <View key={idx} style={[styles.statCard, isDesktop && styles.statCardDesktop, { backgroundColor: item.color + '15', borderColor: item.color + '30' }]}>
              <Icon size={24} color={item.color} />
              <Text style={[styles.statValue, { color: colors.textPrimary }]}>{item.value}</Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{item.label}</Text>
            </View>
          );
        })}
      </View>
      <Card title="Overview" subtitle="Institution performance metrics">
        <TrendingUp size={32} color={colors.brand} />
        <Text style={[styles.overviewText, { color: colors.textSecondary }]}>Assignment and assessment score reports will appear here once data is available.</Text>
      </Card>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  desktopBlock: { width: '100%', maxWidth: 1120, alignSelf: 'center' },
  container: { flex: 1, overflow: 'hidden' },
  scroll: { padding: spacing.xl, paddingTop: spacing['3xl'] },
  title: { fontSize: 24, fontWeight: '700', marginBottom: spacing.xl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginBottom: spacing.xl },
  statCard: { width: '47%', padding: spacing.lg, borderRadius: borderRadius.lg, borderWidth: 1, alignItems: 'center', gap: spacing.xs },
  statCardDesktop: { flexGrow: 1, flexBasis: '23%', maxWidth: '24%' },
  statValue: { fontSize: 24, fontWeight: '700' },
  statLabel: { fontSize: 11 },
  overviewText: { fontSize: 13, marginTop: spacing.md, lineHeight: 20 },
});
