import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import api from '../../services/api';
import { LoadingView, EmptyView } from '../../components/ui/StateViews';
import { spacing, borderRadius } from '../../theme/tokens';
import { Clock, Activity } from 'lucide-react-native';

export const AdminActivityLogsScreen: React.FC = () => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
    const { isDesktop } = useResponsiveLayout();
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get('/admin/logs').catch(() => ({ data: [] }));
        setLogs(Array.isArray(data) ? data : []);
      } catch (err) { console.warn(err); }
      finally { setLoading(false); }
    })();
  }, []);

  if (loading) return <LoadingView message="Loading activity logs..." />;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={[styles.header, { paddingTop: insets.top + spacing['3xl'] }, isDesktop && styles.desktopBlock]}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>Activity Logs</Text>
      </View>
      <FlatList
        data={logs}
        keyExtractor={(_, idx) => idx.toString()}
        contentContainerStyle={[styles.list, isDesktop && styles.desktopBlock]}
        renderItem={({ item }) => (
          <View style={[styles.card, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
            <Activity size={18} color={colors.brand} />
            <View style={{ flex: 1, marginLeft: spacing.md }}>
              <Text style={[styles.logText, { color: colors.textPrimary }]}>{item.action || item.message || 'Activity record'}</Text>
              <Text style={[styles.logTime, { color: colors.textMuted }]}>{item.created_at ? new Date(item.created_at).toLocaleString() : 'Recent'}</Text>
            </View>
          </View>
        )}
        ListEmptyComponent={<EmptyView title="No activity logs" message="System activity will appear here" />}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  desktopBlock: { width: '100%', maxWidth: 1120, alignSelf: 'center' },
  container: { flex: 1, overflow: 'hidden' },
  header: { padding: spacing.xl, paddingTop: spacing['3xl'], paddingBottom: spacing.md },
  title: { fontSize: 24, fontWeight: '700' },
  list: { padding: spacing.xl, paddingTop: 0 },
  card: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, borderRadius: borderRadius.md, borderWidth: 1, marginBottom: spacing.md },
  logText: { fontSize: 13 },
  logTime: { fontSize: 11, marginTop: 2 },
});
