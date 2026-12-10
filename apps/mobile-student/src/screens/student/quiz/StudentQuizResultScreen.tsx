import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useTheme } from '../../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised, neuInset } from '../../../theme/neuTheme';
import { quizService, LeaderboardEntry } from '../../../services/quizService';
import { spacing } from '../../../theme/tokens';
import { CaretLeft, Trophy, CheckCircle, XCircle } from 'phosphor-react-native';
import { ModernLoader } from '../../../components/ui/ModernLoader';
import { useAuthStore } from '../../../stores/authStore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const StudentQuizResultScreen: React.FC<{ route: any; navigation: any }> = ({ route, navigation }) => {
  const { contestId, participantId } = route.params;
  const { isDark } = useTheme();
  const c = useNeuColors(isDark);
  const insets = useSafeAreaInsets();
  const user = useAuthStore(s => s.user);
  
  const [loading, setLoading] = useState(true);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [myStats, setMyStats] = useState<{ correct: number; wrong: number } | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const lb = await quizService.getLeaderboard(contestId);
        setLeaderboard(lb);
        if (participantId) {
          const hist = await quizService.getStudentQuizHistory();
          const myHist = hist.find((h) => h.contest_id === contestId);
          if (myHist) {
            setMyStats({ correct: myHist.correct_answers, wrong: myHist.wrong_answers });
          }
        }
      } catch (err) {
        console.warn(err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [contestId, participantId]);

  if (loading) return <ModernLoader type="page" message="Loading results..." />;

  const myEntry = leaderboard.find(e => e?.student_id === user?.id || e?.participant_id === participantId || e?.student_id === participantId);

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <View style={[styles.header, { backgroundColor: c.surface, paddingTop: insets.top + 16 }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.navigate('StudentQuiz')}>
          <CaretLeft size={24} color={c.onSurface} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: c.onSurface }]}>Results</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.xl, paddingBottom: 100, width: '100%', maxWidth: 1120, alignSelf: 'center' }}>
        {myEntry && (
          <View style={[neuSilkyRaised(isDark, 24), styles.myCard, { backgroundColor: c.primary }]}>
            <Trophy size={48} color="#FFF" weight="duotone" style={{ marginBottom: spacing.sm }} />
            <Text style={styles.myRankText}>Rank #{myEntry.rank}</Text>
            <Text style={styles.myScoreText}>{myEntry.score} Points</Text>
            
            <View style={styles.myStatsRow}>
              <View style={[neuInset(isDark, 12), styles.statBox, { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
                <CheckCircle size={16} color="#FFF" weight="bold" />
                <Text style={styles.statBoxText}>{myStats?.correct ?? myEntry.correct_answers} Correct</Text>
              </View>
              <View style={[neuInset(isDark, 12), styles.statBox, { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
                <XCircle size={16} color="#FFF" weight="bold" />
                <Text style={styles.statBoxText}>{myStats?.wrong ?? myEntry.wrong_answers} Wrong</Text>
              </View>
            </View>
          </View>
        )}

        <Text style={[styles.sectionLabel, { color: c.secondary, marginTop: spacing.xl }]}>LEADERBOARD</Text>
        <View style={{ gap: spacing.sm }}>
          {leaderboard.map((entry, idx) => {
            const isMe = entry?.student_id === user?.id;
            return (
              <View key={entry?.student_id || idx} style={[neuSilkyRaised(isDark, 16), styles.lbRow, isMe && { borderColor: c.primary, borderWidth: 1 }]}>
                <View style={[styles.rankBadge, { backgroundColor: idx < 3 ? c.primaryLight : c.surfaceContainer }]}>
                  <Text style={[styles.rankText, { color: idx < 3 ? '#FFF' : c.primary }]}>#{idx + 1}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sName, { color: c.onSurface }]}>{entry?.student_name} {isMe ? '(You)' : ''}</Text>
                </View>
                <Text style={[styles.scoreText, { color: c.primary }]}>{entry?.score} pts</Text>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    paddingBottom: 20,
    paddingHorizontal: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 20, fontFamily: 'Outfit-Bold' },
  myCard: { padding: spacing.xl, alignItems: 'center' },
  myRankText: { color: 'rgba(255,255,255,0.9)', fontSize: 16, fontFamily: 'Outfit-Bold', textTransform: 'uppercase' },
  myScoreText: { color: '#FFF', fontSize: 32, fontFamily: 'Outfit-Bold', marginTop: 4, marginBottom: spacing.lg },
  myStatsRow: { flexDirection: 'row', gap: spacing.md },
  statBox: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, gap: 6 },
  statBoxText: { color: '#FFF', fontSize: 13, fontFamily: 'Outfit-Bold' },
  sectionLabel: { fontSize: 13, fontFamily: 'Outfit-Bold', letterSpacing: 1, marginBottom: spacing.md },
  lbRow: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.md },
  rankBadge: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  rankText: { fontSize: 16, fontFamily: 'Outfit-Bold' },
  sName: { fontSize: 16, fontFamily: 'Outfit-Bold', marginBottom: 4 },
  scoreText: { fontSize: 18, fontFamily: 'Outfit-Bold' }
});
