import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised, neuInset } from '../../../theme/neuTheme';
import { useQuizContestSync } from '../../../hooks/useQuizContestSync';
import { useAuthStore } from '../../../stores/authStore';
import { spacing } from '../../../theme/tokens';
import { Users, SpinnerGap } from 'phosphor-react-native';

export const QuizWaitingRoomScreen: React.FC<{ route: any; navigation: any }> = ({ route, navigation }) => {
  const { contestId, quizTitle, participantId } = route.params;
  const { isDark } = useTheme();
  const c = useNeuColors(isDark);
  const user = useAuthStore(s => s.user);

  const [participants, setParticipants] = useState(1); // Self

  useQuizContestSync({
    contestId,
    role: 'student',
    userId: user?.id || 'student',
    onEvent: (event, data) => {
      if (event === 'contest:state') {
        setParticipants(data.participantCount || 1);
      } else if (event === 'contest:start') {
        navigation.replace('StudentLiveQuiz', { contestId, participantId });
      }
    }
  });

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <View style={[neuSilkyRaised(isDark, 30), styles.card]}>
        <View style={[neuInset(isDark, 20), styles.iconBox]}>
          <SpinnerGap size={40} color={c.primary} />
        </View>
        <Text style={[styles.title, { color: c.onSurface }]}>{quizTitle || 'Live Quiz'}</Text>
        <Text style={[styles.subtitle, { color: c.secondary }]}>Waiting for teacher to start...</Text>
        
        <View style={[neuInset(isDark, 20), styles.countBox, { backgroundColor: c.surfaceContainer }]}>
          <Users size={20} color={c.primary} weight="fill" />
          <Text style={[styles.countText, { color: c.primary }]}>{participants} joined</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  card: { padding: spacing.xl, alignItems: 'center', width: '100%', maxWidth: 520, paddingVertical: 40 },
  iconBox: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xl },
  title: { fontSize: 24, fontFamily: 'Outfit-Bold', textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 16, fontFamily: 'Outfit-Regular', textAlign: 'center', marginBottom: 32 },
  countBox: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12, gap: 8, borderRadius: 24 },
  countText: { fontSize: 16, fontFamily: 'Outfit-Bold' }
});
