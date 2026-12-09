import { useFocusEffect } from '@react-navigation/native';
import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { useTheme } from '../../theme/ThemeContext';
import { assessmentService } from '../../services/dataService';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { LoadingView, EmptyView } from '../../components/ui/StateViews';
import { spacing, borderRadius } from '../../theme/tokens';
import { Assessment } from '../../types';
import { Sparkles, Play, Clock } from 'lucide-react-native';

export const StudentAssessmentsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsiveLayout();
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      (async () => {
        try {
          const data = await assessmentService.listForStudent();
          if (!isActive) return;
          const sortedData = (data || []).sort((a: any, b: any) => {
            const aCompleted = (!!a.progress?.completed || !!a.completed || a.status === 'closed') ? 1 : 0;
            const bCompleted = (!!b.progress?.completed || !!b.completed || b.status === 'closed') ? 1 : 0;
            if (aCompleted !== bCompleted) return aCompleted - bCompleted;
            return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
          });
          setAssessments(sortedData);
        } catch (err) { console.warn(err); }
        finally { if (isActive) setLoading(false); }
      })();
      return () => { isActive = false; };
    }, [])
  );

  if (loading) return <LoadingView message="Loading assessments..." />;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={[styles.header, { paddingTop: insets.top + spacing['3xl'] }, isDesktop && styles.desktopBlock]}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>Assessments</Text>
      </View>
      <FlatList
        key={isDesktop ? 'desktop' : 'mobile'}
        data={assessments}
        numColumns={isDesktop ? 2 : 1}
        keyExtractor={item => item.id}
        columnWrapperStyle={isDesktop ? styles.column : undefined}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + spacing.xl }, isDesktop && styles.desktopBlock]}
        renderItem={({ item, index }) => {
          const isCompleted = !!item.progress?.completed || !!item.completed || item.status === 'closed';

          let showCompletedHeader = false;
          if (isCompleted && !isDesktop) {
            const previousItem = index > 0 ? assessments[index - 1] : null;
            const wasPreviousCompleted = previousItem ? (!!previousItem.progress?.completed || !!previousItem.completed || previousItem.status === 'closed') : false;
            if (!wasPreviousCompleted) showCompletedHeader = true;
          }

          return (
            <View>
              {showCompletedHeader && (
                <View style={{ alignItems: 'center', marginVertical: 16, paddingBottom: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ height: 1, flex: 1, backgroundColor: colors.bg === '#1a1a1a' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)' }} />
                    <Text style={{ fontFamily: 'Outfit-Bold', fontSize: 13, color: colors.bg === '#1a1a1a' ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.4)', textTransform: 'uppercase', letterSpacing: 1 }}>
                      Completed
                    </Text>
                    <View style={{ height: 1, flex: 1, backgroundColor: colors.bg === '#1a1a1a' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)' }} />
                  </View>
                </View>
              )}
              <TouchableOpacity
                style={[
                  styles.card,
                  isDesktop && styles.cardDesktop,
                  {
                    backgroundColor: isCompleted ? (colors.bg === '#1a1a1a' ? 'rgba(16, 185, 129, 0.05)' : '#F0FDF4') : colors.cardBg,
                    borderColor: isCompleted ? '#10B981' : colors.border
                  }
                ]}
                onPress={() => navigation.navigate('StudentAssessmentFlow', { assessmentId: item.id })}
              >
                <View style={styles.cardLeft}>
                  <Sparkles size={20} color={isCompleted ? '#10B981' : colors.brand} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>{item.title || item.topic_name || item.topic || 'Untitled Assessment'}</Text>
                    <Text style={[styles.cardMeta, { color: colors.textSecondary }]}>{item.question_count || (item.flashcards || []).length || 0} questions</Text>
                  </View>
                </View>
                <Button title={isCompleted ? "Review" : "Start"} size="sm" variant="primary" icon={<Play size={14} color="#fff" />} onPress={() => navigation.navigate('StudentAssessmentFlow', { assessmentId: item.id })} />
              </TouchableOpacity>
            </View>
          );
        }}
        ListEmptyComponent={<EmptyView title="No assessments" message="No published assessments available" />}
      />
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
  list: { padding: spacing.xl, paddingTop: 0 },
  card: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, borderRadius: borderRadius.md, borderWidth: 1, marginBottom: spacing.md, gap: spacing.md },
  cardLeft: { flex: 1, flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  cardTitle: { fontSize: 14, fontWeight: '600' },
  cardMeta: { fontSize: 12, marginTop: 2 },
  metaRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm, alignItems: 'center' },
  metaText: { fontSize: 11 },
});
