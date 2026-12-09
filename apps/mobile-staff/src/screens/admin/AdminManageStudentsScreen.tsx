import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import api from '../../services/api';
import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import { LoadingView, EmptyView } from '../../components/ui/StateViews';
import { spacing, borderRadius } from '../../theme/tokens';

export const AdminManageStudentsScreen: React.FC = () => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
    const { isDesktop } = useResponsiveLayout();
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get('/admin/users?role=student');
        setStudents(Array.isArray(data) ? data : []);
      } catch (err) { console.warn(err); }
      finally { setLoading(false); }
    })();
  }, []);

  if (loading) return <LoadingView message="Loading students..." />;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={[styles.header, { paddingTop: insets.top + spacing['3xl'] }, isDesktop && styles.desktopBlock]}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>Manage Students</Text>
      </View>
      <FlatList
        key={isDesktop ? 'desktop' : 'mobile'}
        data={students}
        numColumns={isDesktop ? 2 : 1}
        keyExtractor={item => item.id}
        columnWrapperStyle={isDesktop ? styles.column : undefined}
        contentContainerStyle={[styles.list, isDesktop && styles.desktopBlock]}
        renderItem={({ item }) => (
          <View style={[styles.card, isDesktop && styles.cardDesktop, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
            <Avatar name={item.full_name || 'S'} size={44} />
            <View style={{ flex: 1, marginLeft: spacing.md }}>
              <Text style={[styles.name, { color: colors.textPrimary }]}>{item.full_name}</Text>
              <Text style={[styles.email, { color: colors.textMuted }]}>{item.email}</Text>
            </View>
            <Badge text="Student" variant="info" size="sm" />
          </View>
        )}
        ListEmptyComponent={<EmptyView title="No students" message="No enrolled students found" />}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  desktopBlock: { width: '100%', maxWidth: 1120, alignSelf: 'center' },
  container: { flex: 1, overflow: 'hidden' },
  column: { gap: spacing.md },
  cardDesktop: { flex: 1 },
  header: { padding: spacing.xl, paddingTop: spacing['3xl'], paddingBottom: spacing.md },
  title: { fontSize: 24, fontWeight: '700' },
  list: { padding: spacing.xl, paddingTop: 0 },
  card: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, borderRadius: borderRadius.md, borderWidth: 1, marginBottom: spacing.md },
  name: { fontSize: 14, fontWeight: '600' },
  email: { fontSize: 12, marginTop: 2 },
  deleteBtn: { padding: spacing.sm, marginLeft: spacing.sm },
});