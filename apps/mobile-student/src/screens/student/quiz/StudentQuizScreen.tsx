import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, RefreshControl, ActivityIndicator, Platform, KeyboardAvoidingView } from 'react-native';
import { useTheme } from '../../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised, neuRaised, neuInset } from '../../../theme/neuTheme';
import { quizService, StudentQuizHistoryItem } from '../../../services/quizService';
import { spacing } from '../../../theme/tokens';
import { GameController, Trophy, CaretRight, Hash, CaretLeft } from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore } from '../../../stores/authStore';

export const StudentQuizScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { isDark } = useTheme();
  const c = useNeuColors(isDark);
  const institutionId = useAuthStore((s) => s.user?.institution_id);
  
  const insets = useSafeAreaInsets();
  const [history, setHistory] = useState<StudentQuizHistoryItem[]>([]);
  const [code, setCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const fetchHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const data = await quizService.getStudentQuizHistory();
      setHistory(data);
    } catch (err) {
      console.warn(err);
    } finally {
      setRefreshing(false);
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', fetchHistory);
    return unsubscribe;
  }, [navigation, fetchHistory]);

  // Live quizzes are restricted to students who belong to an institution
  if (!institutionId) {
    return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
        <View style={[styles.header, { backgroundColor: c.surface, paddingTop: insets.top + 16 }]}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              navigation.popToTop();
            }}
          >
            <CaretLeft size={24} color={c.onSurface} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: c.onSurface }]}>Quiz</Text>
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md }}>
          <GameController size={48} color={c.secondary} weight="duotone" />
          <Text style={{ fontSize: 17, fontFamily: 'Outfit-Bold', color: c.onSurface, textAlign: 'center' }}>
            Quiz is only available for students at an institution
          </Text>
          <Text style={{ fontSize: 13, fontFamily: 'Outfit-Regular', color: c.secondary, textAlign: 'center' }}>
            Join a class or contact your institution to unlock live quizzes.
          </Text>
        </View>
      </View>
    );
  }

  const handleJoin = async () => {
    if (!code.trim()) return;
    setJoining(true);
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const res = await quizService.joinContest(code.trim());
      navigation.navigate('QuizWaitingRoom', {
        contestId: res.contestId,
        quizTitle: 'Live Quiz',
        participantId: res.participantId,
      });
      setCode('');
    } catch (err) {
      console.warn('Failed to join:', err);
      alert('Invalid code or contest not ready.');
    } finally {
      setJoining(false);
    }
  };

  return (
    <KeyboardAvoidingView style={[styles.root, { backgroundColor: c.bg }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { backgroundColor: c.surface, paddingTop: insets.top + 16 }]}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            navigation.popToTop();
          }}
        >
          <CaretLeft size={24} color={c.onSurface} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: c.onSurface }]}>Quiz</Text>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: spacing.xl, paddingBottom: 100, gap: spacing.xl, width: '100%', maxWidth: 1120, alignSelf: 'center' }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchHistory(); }} tintColor={c.primary} />}
      >
        <View style={[neuSilkyRaised(isDark, 24), styles.joinCard]}>
          <View style={[neuInset(isDark, 16), styles.iconBox]}>
            <GameController size={32} color={c.primary} weight="duotone" />
          </View>
          <Text style={[styles.joinTitle, { color: c.onSurface }]}>Join a Live Quiz</Text>
          <Text style={[styles.joinSub, { color: c.secondary }]}>Enter the code provided by your teacher</Text>
          
          <View style={styles.inputRow}>
            <View style={[neuInset(isDark, 16), styles.inputContainer, { backgroundColor: c.surface }]}>
              <Hash size={20} color={c.secondary} />
              <TextInput
                style={[styles.input, { color: c.onSurface }]}
                placeholder="Enter Code"
                placeholderTextColor={c.onSurfaceVariant}
                value={code}
                onChangeText={setCode}
                autoCapitalize="characters"
              />
            </View>
            <TouchableOpacity
              style={[neuSilkyRaised(isDark, 16), styles.joinBtn, { backgroundColor: code.length > 0 ? c.primary : c.outlineVariant }]}
              onPress={handleJoin}
              disabled={joining || code.length === 0}
            >
              <CaretRight size={24} color="#FFF" weight="bold" />
            </TouchableOpacity>
          </View>
        </View>

        <View>
          <Text style={[styles.sectionLabel, { color: c.secondary }]}>MY HISTORY</Text>
          {loadingHistory ? (
            <View style={{ alignItems: 'center', marginTop: spacing.lg, gap: spacing.sm }}>
              <ActivityIndicator size="small" color={c.primary} />
              <Text style={{ color: c.secondary, fontFamily: 'Outfit-Regular', fontSize: 13 }}>Loading quiz history...</Text>
            </View>
          ) : history.length === 0 ? (
            <Text style={{ color: c.secondary, textAlign: 'center', marginTop: spacing.md, fontFamily: 'Outfit-Regular' }}>No quiz history yet.</Text>
          ) : (
            <View style={{ gap: spacing.md }}>
              {history.map((h, i) => (
                <View key={h.contest_id || i} style={[neuSilkyRaised(isDark, 16), styles.historyRow]}>
                  <View style={[neuInset(isDark, 12), styles.trophyBox]}>
                    <Trophy size={20} color={h.rank === 1 ? '#F59E0B' : c.primary} weight={h.rank === 1 ? 'fill' : 'regular'} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.hTitle, { color: c.onSurface }]} numberOfLines={1}>{h.quiz_title}</Text>
                    <Text style={[styles.hDate, { color: c.secondary }]}>
                      {new Date(h.played_at).toLocaleDateString()} • Rank: #{h.rank || '-'}
                    </Text>
                  </View>
                  <View style={styles.scoreBox}>
                    <Text style={[styles.hScore, { color: c.primary }]}>{h.score}</Text>
                    <Text style={[styles.hScoreLabel, { color: c.secondary }]}>PTS</Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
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
  backBtn: { padding: 4, marginRight: spacing.xs },
  headerTitle: { fontSize: 24, fontFamily: 'Outfit-Bold' },
  joinCard: { padding: spacing.xl, alignItems: 'center' },
  iconBox: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
  joinTitle: { fontSize: 20, fontFamily: 'Outfit-Bold', marginBottom: 4 },
  joinSub: { fontSize: 13, fontFamily: 'Outfit-Regular', marginBottom: spacing.xl, textAlign: 'center' },
  inputRow: { flexDirection: 'row', gap: spacing.md, width: '100%' },
  inputContainer: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: spacing.md, gap: spacing.sm,
  },
  input: { flex: 1, fontSize: 16, fontFamily: 'Outfit-Bold', paddingVertical: 12 },
  joinBtn: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  sectionLabel: { fontSize: 13, fontFamily: 'Outfit-Bold', letterSpacing: 1, marginBottom: spacing.md },
  historyRow: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.md },
  trophyBox: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  hTitle: { fontSize: 16, fontFamily: 'Outfit-Bold', marginBottom: 2 },
  hDate: { fontSize: 12, fontFamily: 'Outfit-Regular' },
  scoreBox: { alignItems: 'flex-end' },
  hScore: { fontSize: 18, fontFamily: 'Outfit-Bold' },
  hScoreLabel: { fontSize: 10, fontFamily: 'Outfit-Bold' }
});
