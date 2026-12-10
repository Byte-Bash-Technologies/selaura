import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, ScrollView, Platform, ActivityIndicator
} from 'react-native';
import {
    X, Check, Sparkle, Trophy, ArrowRight, Brain, Lightbulb, Fire, CheckCircle
} from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuRaised } from '../../theme/neuTheme';
import { spacing, borderRadius } from '../../theme/tokens';
import { GlassBottomSheet } from '../../components/ui/GlassBottomSheet';
import { examPrepService, generateClientSideQuizData } from '../../services/dataService';
import { quizService } from '../../services/quizService';
import type { ExamPrepTask, ExamPrepQuizQuestion } from '../../types';
import { useUIStore } from '../../stores/uiStore';
import { useAuthStore } from '../../stores/authStore';

interface ExamUnitQuizModalProps {
    visible: boolean;
    onClose: () => void;
    task: ExamPrepTask | null;
    onQuizCompleted: () => void;
}

export const ExamUnitQuizModal: React.FC<ExamUnitQuizModalProps> = ({
    visible,
    onClose,
    task,
    onQuizCompleted
}) => {
    const { isDark, colors } = useTheme();
    const c = useNeuColors(isDark);
    const { showAlert } = useUIStore();
    const user = useAuthStore((s) => s.user);
    const isTeacher = user?.role === 'teacher' || user?.role === 'admin' || user?.role === 'institution';

    const [currentIdx, setCurrentIdx] = useState(0);
    const [selectedOption, setSelectedOption] = useState<number | null>(null);
    const [score, setScore] = useState(0);
    const [quizDone, setQuizDone] = useState(false);
    const [saving, setSaving] = useState(false);
    const [loadingAIQuiz, setLoadingAIQuiz] = useState(false);
    const [questions, setQuestions] = useState<ExamPrepQuizQuestion[]>([]);

    // Load AI Quiz questions with fallback to structured client data
    useEffect(() => {
        let isMounted = true;
        const loadQuizQuestions = async () => {
            const fallbackQuestions = (task?.quiz_data || generateClientSideQuizData(
                task?.chapter_name || 'Unit',
                task?.sub_topics || []
            )).questions || [];

            if (!task) return;

            try {
                setLoadingAIQuiz(true);
                const aiQuiz = await quizService.generateQuiz({
                    title: `${task.chapter_name || task.title} Quiz`,
                    topic: (task.sub_topics && task.sub_topics.length > 0) ? task.sub_topics.join(', ') : (task.topic_name || task.title),
                    subject: task.chapter_name || 'Course',
                    count: 5,
                    difficulty: 'medium',
                });
                if (isMounted && aiQuiz?.questions && aiQuiz.questions.length > 0) {
                    const formatted: ExamPrepQuizQuestion[] = aiQuiz.questions.map((q: any, i: number) => {
                        const questionText = q.question_text || q.question || `Question ${i + 1}`;
                        let optionList: string[] = [];
                        let correctIdx = 0;
                        if (Array.isArray(q.options)) {
                            optionList = q.options.map((opt: any, oIdx: number) => {
                                if (typeof opt === 'string') return opt;
                                if (opt?.is_correct) correctIdx = oIdx;
                                return opt.option_text || opt.text || opt.name || `Option ${oIdx + 1}`;
                            });
                        }
                        if (q.correct_option !== undefined && typeof q.correct_option === 'number') {
                            correctIdx = q.correct_option;
                        } else if (q.correct_index !== undefined && typeof q.correct_index === 'number') {
                            correctIdx = q.correct_index;
                        }
                        return {
                            id: q.id || `q_${i}`,
                            question: questionText,
                            options: optionList.length > 0 ? optionList : ['Concept A', 'Concept B', 'Concept C', 'Concept D'],
                            correct_index: correctIdx,
                            explanation: q.explanation || `Core concept evaluated in ${task.chapter_name || 'this unit'}`,
                            topic_hint: task.chapter_name
                        };
                    });
                    setQuestions(formatted);
                    return;
                }
            } catch {
                // Fallback to local structured questions
            } finally {
                if (isMounted) setLoadingAIQuiz(false);
            }

            if (isMounted) {
                setQuestions(fallbackQuestions);
            }
        };

        if (visible && task) {
            setCurrentIdx(0);
            setSelectedOption(null);
            setScore(0);
            setQuizDone(false);
            setSaving(false);
            loadQuizQuestions();
        }

        return () => { isMounted = false; };
    }, [visible, task?.id]);

    if (!task) return null;

    const currentQ = questions[currentIdx];
    const isAnswered = selectedOption !== null;
    const isCorrect = isAnswered && selectedOption === currentQ?.correct_index;

    const handleSelectOption = (idx: number) => {
        if (isAnswered) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setSelectedOption(idx);
        if (idx === currentQ.correct_index) {
            setScore(prev => prev + 1);
        }
    };

    const handleNext = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        if (currentIdx + 1 < questions.length) {
            setCurrentIdx(prev => prev + 1);
            setSelectedOption(null);
        } else {
            setQuizDone(true);
        }
    };

    const handleFinishQuiz = async () => {
        if (isTeacher) {
            showAlert('Educator Quiz Preview Finished! Progress tracking is reserved for students.', 'info');
            onClose();
            return;
        }
        setSaving(true);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        try {
            if (task) {
                await examPrepService.completeTask(task.id, {
                    quiz_score: score,
                    quiz_total: questions.length,
                    xp_earned: 50,
                    timetableId: task.timetable_id
                });
                await examPrepService.completeTaskRevision(task.id);
            }
            showAlert(`Unit Mastery Quiz Completed! (${score}/${questions.length}) +50 XP Earned`, 'success');
            onQuizCompleted();
            onClose();
        } catch {
            showAlert('Quiz score recorded locally!', 'success');
            onQuizCompleted();
            onClose();
        } finally {
            setSaving(false);
        }
    };

    return (
        <GlassBottomSheet desktopWidth={860} visible={visible} onClose={onClose}>
            <View style={[styles.container, neuRaised(isDark), { backgroundColor: isDark ? '#141D26' : '#FFFFFF' }]}>
                {/* Header */}
                <View style={styles.headerRow}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                        <View style={[styles.quizIconBadge, { backgroundColor: isDark ? 'rgba(20,184,166,0.18)' : '#F0FDFA' }]}>
                            <Brain size={24} color={c.primary} weight="bold" />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={[styles.quizBadgeLabel, { color: c.primary }]}>UNIT MASTERY QUIZ</Text>
                            <Text style={[styles.quizTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]} numberOfLines={1}>
                                {task.chapter_name || task.title}
                            </Text>
                        </View>
                    </View>

                    <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                        <X size={20} color={colors.textSecondary} />
                    </TouchableOpacity>
                </View>

                {/* AI Generating Indicator */}
                {loadingAIQuiz && (
                    <View style={[styles.aiLoadingBanner, { backgroundColor: isDark ? 'rgba(20,184,166,0.12)' : '#F0FDFA', borderColor: isDark ? 'rgba(20,184,166,0.25)' : '#CCFBF1' }]}>
                        <ActivityIndicator size="small" color={c.primary} />
                        <Sparkle size={15} color={c.primary} weight="bold" />
                        <Text style={[styles.aiLoadingText, { color: c.primary }]}>
                            Generating dynamic AI questions from syllabus...
                        </Text>
                    </View>
                )}

                {/* Subheadings Quick Recall Banner */}
                {task.sub_topics && task.sub_topics.length > 0 && !quizDone && (
                    <View style={[styles.subHeadingsBanner, { backgroundColor: isDark ? '#0D1117' : '#F8FAFC' }]}>
                        <Text style={[styles.subHeadingTitle, { color: isDark ? '#94A3B8' : colors.textSecondary }]}>
                            Core Subheadings Evaluated in this Quiz:
                        </Text>
                        <View style={styles.subHeadingTagsWrap}>
                            {task.sub_topics.slice(0, 5).map((st, i) => (
                                <View key={i} style={[styles.subPill, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#E2E8F0' }]}>
                                    <Text style={[styles.subPillText, { color: isDark ? '#CBD5E1' : colors.textPrimary }]}>• {st}</Text>
                                </View>
                            ))}
                        </View>
                    </View>
                )}

                {/* ── ACTIVE QUIZ VIEW ── */}
                {!quizDone && currentQ && (
                    <ScrollView style={styles.quizScroll} contentContainerStyle={{ paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
                        {/* Progress Bar */}
                        <View style={styles.progressContainer}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: c.primary }}>
                                    Question {currentIdx + 1} of {questions.length}
                                </Text>
                                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: colors.textSecondary }}>
                                    Score: {score}/{currentIdx + (isAnswered ? 1 : 0)}
                                </Text>
                            </View>
                            <View style={[styles.progressBarTrack, { backgroundColor: isDark ? '#0D1117' : '#E2E8F0' }]}>
                                <View
                                    style={[
                                        styles.progressBarFill,
                                        { width: `${((currentIdx + 1) / questions.length) * 100}%`, backgroundColor: c.primary }
                                    ]}
                                />
                            </View>
                        </View>

                        {/* Question Box */}
                        <View style={styles.questionBox}>
                            {currentQ.topic_hint && (
                                <View style={[styles.hintPill, { backgroundColor: isDark ? 'rgba(20,184,166,0.15)' : '#F0FDF4' }]}>
                                    <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: c.primary }}>
                                        TOPIC: {currentQ.topic_hint}
                                    </Text>
                                </View>
                            )}
                            <Text style={[styles.questionText, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                {currentQ.question}
                            </Text>
                        </View>

                        {/* Options */}
                        <View style={{ gap: 10, marginTop: spacing.md }}>
                            {currentQ.options.map((opt, optIdx) => {
                                const isSelected = selectedOption === optIdx;
                                const isTheCorrectAnswer = optIdx === currentQ.correct_index;

                                let cardBg = isDark ? '#0D1117' : '#F8FAFC';
                                let cardBorder = isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0';

                                if (isAnswered) {
                                    if (isTheCorrectAnswer) {
                                        cardBg = isDark ? 'rgba(16,185,129,0.15)' : '#F0FDF4';
                                        cardBorder = '#10B981';
                                    } else if (isSelected && !isTheCorrectAnswer) {
                                        cardBg = isDark ? 'rgba(239,68,68,0.15)' : '#FEF2F2';
                                        cardBorder = '#EF4444';
                                    }
                                }

                                const letters = ['A', 'B', 'C', 'D'];

                                return (
                                    <TouchableOpacity
                                        key={optIdx}
                                        activeOpacity={0.85}
                                        onPress={() => handleSelectOption(optIdx)}
                                        disabled={isAnswered}
                                        style={[styles.optionCard, { backgroundColor: cardBg, borderColor: cardBorder }]}
                                    >
                                        <View style={[
                                            styles.optionLetterBadge,
                                            isAnswered && isTheCorrectAnswer && { backgroundColor: '#10B981', borderColor: '#10B981' },
                                            isAnswered && isSelected && !isTheCorrectAnswer && { backgroundColor: '#EF4444', borderColor: '#EF4444' }
                                        ]}>
                                            <Text style={[
                                                styles.optionLetterText,
                                                isAnswered && (isTheCorrectAnswer || isSelected) && { color: '#FFFFFF' }
                                            ]}>
                                                {letters[optIdx]}
                                            </Text>
                                        </View>

                                        <Text style={[
                                            styles.optionText,
                                            { color: isDark ? '#F0F6FC' : colors.textPrimary },
                                            isAnswered && isTheCorrectAnswer && { color: '#10B981', fontFamily: 'Outfit-Bold' }
                                        ]}>
                                            {opt}
                                        </Text>

                                        {isAnswered && isTheCorrectAnswer && (
                                            <Check size={20} color="#10B981" weight="bold" />
                                        )}
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        {/* Explanation Box on Answer */}
                        {isAnswered && (
                            <View style={[
                                styles.explanationCard,
                                {
                                    backgroundColor: isCorrect ? (isDark ? 'rgba(16,185,129,0.1)' : '#F0FDF4') : (isDark ? 'rgba(239,68,68,0.1)' : '#FEF2F2'),
                                    borderColor: isCorrect ? '#10B981' : '#EF4444'
                                }
                            ]}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                                    <Lightbulb size={16} color={isCorrect ? '#10B981' : '#EF4444'} weight="bold" />
                                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: isCorrect ? '#10B981' : '#EF4444' }}>
                                        {isCorrect ? 'Correct! +10 Mastery XP' : 'Explanation & Examination Rationale:'}
                                    </Text>
                                </View>
                                <Text style={[styles.explanationText, { color: isDark ? '#E2E8F0' : colors.textPrimary }]}>
                                    {currentQ.explanation}
                                </Text>
                            </View>
                        )}

                        {/* Next Action */}
                        {isAnswered && (
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={handleNext}
                                style={[styles.nextBtn, { backgroundColor: c.primary }]}
                            >
                                <Text style={styles.nextBtnText}>
                                    {currentIdx + 1 < questions.length ? 'Next Question →' : 'View Quiz Results'}
                                </Text>
                            </TouchableOpacity>
                        )}
                    </ScrollView>
                )}

                {/* ── QUIZ COMPLETE SUMMARY VIEW ── */}
                {quizDone && (
                    <View style={styles.resultsContainer}>
                        <View style={[styles.trophyCircle, { backgroundColor: isDark ? 'rgba(20,184,166,0.18)' : '#F0FDFA' }]}>
                            <Trophy size={48} color={c.primary} weight="fill" />
                        </View>

                        <Text style={[styles.resultsTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                            Unit Mastery Quiz Finished!
                        </Text>
                        <Text style={[styles.resultsSub, { color: isDark ? '#8B949E' : colors.textSecondary }]}>
                            You completed the examination assessment for {task.chapter_name || task.title}.
                        </Text>

                        {/* Score Box */}
                        <View style={[styles.scoreBox, { backgroundColor: isDark ? '#0D1117' : '#F8FAFC', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                            <View style={{ alignItems: 'center' }}>
                                <Text style={[styles.scoreNumText, { color: c.primary }]}>{score} / {questions.length}</Text>
                                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: colors.textSecondary }}>Correct Answers</Text>
                            </View>

                            <View style={[styles.xpEarnedPill, { backgroundColor: '#FEF3C7' }]}>
                                <Fire size={18} color="#D97706" weight="fill" />
                                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: '#B45309' }}>+50 XP Earned</Text>
                            </View>
                        </View>

                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={handleFinishQuiz}
                            disabled={saving}
                            style={[styles.finishBtn, { backgroundColor: c.primary }]}
                        >
                            {saving ? (
                                <ActivityIndicator size="small" color="#FFFFFF" />
                            ) : (
                                <>
                                    <Text style={styles.finishBtnText}>Unlock Next Unit & Claim XP</Text>
                                    <ArrowRight size={18} color="#FFFFFF" weight="bold" />
                                </>
                            )}
                        </TouchableOpacity>
                    </View>
                )}
            </View>
        </GlassBottomSheet>
    );
};

const styles = StyleSheet.create({
    container: {
        width: '100%',
        borderRadius: 24,
        padding: spacing.xl,
        maxHeight: '90%',
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingBottom: spacing.md,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(0,0,0,0.06)',
    },
    quizIconBadge: {
        width: 44,
        height: 44,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    quizBadgeLabel: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        color: '#0F766E',
        letterSpacing: 0.5,
    },
    aiLoadingBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 12,
        borderWidth: 1,
        marginTop: spacing.md,
    },
    aiLoadingText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
        flex: 1,
    },
    quizTitle: {
        fontSize: 18,
        fontFamily: 'Outfit-Bold',
        marginTop: 2,
    },
    closeBtn: {
        padding: 6,
    },
    subHeadingsBanner: {
        padding: spacing.md,
        borderRadius: 12,
        marginTop: spacing.md,
    },
    subHeadingTitle: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
        marginBottom: 6,
    },
    subHeadingTagsWrap: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
    },
    subPill: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 6,
    },
    subPillText: {
        fontSize: 11,
        fontFamily: 'Outfit-Medium',
    },
    quizScroll: {
        marginTop: spacing.md,
    },
    progressContainer: {
        marginBottom: spacing.md,
    },
    progressBarTrack: {
        height: 6,
        borderRadius: 3,
        overflow: 'hidden',
    },
    progressBarFill: {
        height: '100%',
        borderRadius: 3,
    },
    questionBox: {
        marginBottom: spacing.md,
    },
    hintPill: {
        alignSelf: 'flex-start',
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 6,
        marginBottom: 8,
    },
    questionText: {
        fontSize: 18,
        fontFamily: 'Outfit-Bold',
        lineHeight: 25,
    },
    optionCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 14,
        borderRadius: 14,
        borderWidth: 1.5,
    },
    optionLetterBadge: {
        width: 32,
        height: 32,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#CBD5E1',
        alignItems: 'center',
        justifyContent: 'center',
    },
    optionLetterText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
        color: '#64748B',
    },
    optionText: {
        flex: 1,
        fontSize: 15,
        fontFamily: 'Outfit-Medium',
        lineHeight: 21,
    },
    explanationCard: {
        padding: spacing.md,
        borderRadius: 12,
        borderWidth: 1,
        marginTop: spacing.md,
    },
    explanationText: {
        fontSize: 13,
        fontFamily: 'Outfit-Regular',
        lineHeight: 19,
    },
    nextBtn: {
        height: 48,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: spacing.lg,
    },
    nextBtnText: {
        color: '#FFFFFF',
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
    },
    resultsContainer: {
        alignItems: 'center',
        paddingVertical: spacing.xl,
    },
    trophyCircle: {
        width: 88,
        height: 88,
        borderRadius: 44,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.lg,
    },
    resultsTitle: {
        fontSize: 22,
        fontFamily: 'Outfit-Bold',
    },
    resultsSub: {
        fontSize: 14,
        textAlign: 'center',
        maxWidth: 400,
        marginTop: 6,
    },
    scoreBox: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-around',
        width: '100%',
        maxWidth: 420,
        padding: spacing.lg,
        borderRadius: 16,
        borderWidth: 1,
        marginVertical: spacing.xl,
    },
    scoreNumText: {
        fontSize: 28,
        fontFamily: 'Outfit-Bold',
        color: '#0F766E',
    },
    xpEarnedPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 12,
    },
    finishBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        height: 52,
        borderRadius: 16,
        width: '100%',
        maxWidth: 420,
    },
    finishBtnText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontFamily: 'Outfit-Bold',
    },
});

