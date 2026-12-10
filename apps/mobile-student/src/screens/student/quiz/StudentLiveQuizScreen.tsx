import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { useTheme } from '../../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised, neuRaised, neuInset } from '../../../theme/neuTheme';
import { useQuizContestSync } from '../../../hooks/useQuizContestSync';
import { quizService } from '../../../services/quizService';
import { useAuthStore } from '../../../stores/authStore';
import { spacing } from '../../../theme/tokens';
import { Clock } from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const StudentLiveQuizScreen: React.FC<{ route: any; navigation: any }> = ({ route, navigation }) => {
  const { contestId, participantId } = route.params;
  const { isDark } = useTheme();
  const c = useNeuColors(isDark);
  const insets = useSafeAreaInsets();
  const user = useAuthStore(s => s.user);

  const [currentQuestion, setCurrentQuestion] = useState<any>(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [result, setResult] = useState<{ isCorrect: boolean; points: number } | null>(null);
  const [questionStartTime, setQuestionStartTime] = useState<number>(0);

  useQuizContestSync({
    contestId,
    role: 'student',
    userId: user?.id || 'student',
    onEvent: (event, data) => {
      if (event === 'contest:question') {
        if (!data?.question) return;
        setCurrentQuestion(data.question);
        setTimeLeft(data.question.timer || 20);
        setSelectedOptionId(null);
        setResult(null);
        setQuestionStartTime(Date.now());
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else if (event === 'contest:end') {
        navigation.replace('StudentQuizResult', { contestId, participantId });
      }
    }
  });

  useEffect(() => {
    let timer: any;
    if (timeLeft > 0 && !result) {
      timer = setInterval(() => setTimeLeft(prev => prev - 1), 1000);
    }
    if (timeLeft === 0 && !selectedOptionId && !result && currentQuestion) {
      // Time's up
      setResult({ isCorrect: false, points: 0 });
    }
    return () => clearInterval(timer);
  }, [timeLeft, result, selectedOptionId, currentQuestion]);

  const handleSelectOption = async (optionId: string) => {
    if (selectedOptionId || result) return;
    
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSelectedOptionId(optionId);
    
    try {
      const responseTimeMs = Date.now() - questionStartTime;
      const res = await quizService.submitAnswer({
        contestId,
        questionId: currentQuestion.id,
        selectedOptionId: optionId,
        responseTimeMs
      });
      setResult({ isCorrect: res.isCorrect, points: res.pointsAwarded });
      if (res.isCorrect) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } catch (err) {
      console.warn('Failed to submit:', err);
    }
  };

  if (!currentQuestion) {
    return (
      <View style={[styles.root, { backgroundColor: c.bg, justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={{ color: c.secondary, fontFamily: 'Outfit-Regular' }}>Waiting for next question...</Text>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <View style={[styles.header, { backgroundColor: c.surface, paddingTop: insets.top + 16 }]}>
        <View style={[neuInset(isDark, 20), styles.timerBox, timeLeft <= 5 && !result && { backgroundColor: c.errorLight }]}>
          <Clock size={20} color={timeLeft <= 5 && !result ? c.error : c.primary} weight="bold" />
          <Text style={[styles.timerText, { color: timeLeft <= 5 && !result ? c.error : c.onSurface }]}>00:{timeLeft.toString().padStart(2, '0')}</Text>
        </View>
        <Text style={[styles.qNum, { color: c.secondary }]}>
          Q {currentQuestion.question_number} / {currentQuestion.total_questions}
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.xl, paddingBottom: 100, width: '100%', maxWidth: 1000, alignSelf: 'center' }}>
        <View style={[neuSilkyRaised(isDark, 20), styles.questionCard]}>
          <Text style={[styles.qText, { color: c.onSurface }]}>{currentQuestion.question_text}</Text>
        </View>

        <View style={styles.optionsContainer}>
          {currentQuestion.options?.map((opt: any, idx: number) => {
            const isSelected = selectedOptionId === opt.id;
            let bgColor = c.surface;
            let labelBg = c.surfaceContainer;
            let labelColor = c.primary;
            let borderColor = c.outlineVariant;

            if (result && isSelected) {
              if (result.isCorrect) {
                bgColor = isDark ? '#064E3B' : '#D1FAE5';
                borderColor = c.success;
                labelBg = c.success;
                labelColor = '#FFF';
              } else {
                bgColor = isDark ? '#7F1D1D' : '#FEE2E2';
                borderColor = c.error;
                labelBg = c.error;
                labelColor = '#FFF';
              }
            } else if (isSelected) {
              borderColor = c.primary;
              labelBg = c.primary;
              labelColor = '#FFF';
            }

            return (
              <TouchableOpacity
                key={opt.id}
                activeOpacity={0.8}
                disabled={!!selectedOptionId || timeLeft === 0}
                onPress={() => handleSelectOption(opt.id)}
                style={[
                  neuRaised(isDark, 16),
                  styles.optionCard,
                  { backgroundColor: bgColor, borderColor, borderWidth: isSelected ? 2 : 0.5 }
                ]}
              >
                <View style={[styles.optLabelBox, { backgroundColor: labelBg }]}>
                  <Text style={[styles.optLabelText, { color: labelColor }]}>{String.fromCharCode(65 + idx)}</Text>
                </View>
                <Text style={[styles.optText, { color: c.onSurface }]}>{opt.option_text}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {result && (
          <View style={[styles.resultBanner, { backgroundColor: result.isCorrect ? c.success : c.error }]}>
            <Text style={styles.resultBannerText}>
              {result.isCorrect ? `Correct! +${result.points}` : 'Incorrect'}
            </Text>
          </View>
        )}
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
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  timerBox: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  timerText: { fontSize: 20, fontFamily: 'Outfit-Bold' },
  qNum: { fontSize: 16, fontFamily: 'Outfit-Bold' },
  questionCard: { padding: spacing.xl, alignItems: 'center', marginBottom: spacing.xl },
  qText: { fontSize: 20, fontFamily: 'Outfit-Bold', textAlign: 'center', lineHeight: 28 },
  optionsContainer: { gap: spacing.md },
  optionCard: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.md },
  optLabelBox: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  optLabelText: { fontSize: 16, fontFamily: 'Outfit-Bold' },
  optText: { flex: 1, fontSize: 16, fontFamily: 'Outfit-Regular' },
  resultBanner: { marginTop: spacing.xl, padding: spacing.md, borderRadius: 16, alignItems: 'center' },
  resultBannerText: { color: '#FFF', fontSize: 18, fontFamily: 'Outfit-Bold' }
});
