import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, Platform, ActivityIndicator
} from 'react-native';
import {
    CaretLeft, Star, CheckCircle, BookOpen, Lightning, Sparkle,
    ArrowRight, Check, Question, Lightbulb, Notepad, Fire, ArrowCounterClockwise
} from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuRaised } from '../../theme/neuTheme';
import { spacing, borderRadius } from '../../theme/tokens';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { examPrepService } from '../../services/dataService';
import type { ExamPrepTask, LearningPathType } from '../../types';
import { useUIStore } from '../../stores/uiStore';
import { useAuthStore } from '../../stores/authStore';

export const ExamTaskLearnScreen: React.FC = () => {
    const navigation = useNavigation<any>();
    const route = useRoute<any>();
    const insets = useSafeAreaInsets();
    const { isDark, colors } = useTheme();
    const c = useNeuColors(isDark);
    const { showAlert } = useUIStore();
    const { isDesktop } = useResponsiveLayout();
    const user = useAuthStore((s) => s.user);
    const isTeacher = user?.role === 'teacher' || user?.role === 'admin' || user?.role === 'institution';

    const task: ExamPrepTask = route.params?.task;
    const timetableId: string = route.params?.timetableId;
    const initialPath: LearningPathType = route.params?.initialPath || task?.student_progress?.active_learning_path || 'detailed';

    // Current step in 4-step workflow: 1 = Learn, 2 = Complete, 3 = Quick Revision, 4 = Continue
    const [step, setStep] = useState<1 | 2 | 3 | 4>(
        task?.student_progress?.status === 'completed' ? 3 :
        task?.student_progress?.status === 'revision_completed' ? 3 : 1
    );

    // Active learning path for this reading session
    const [activePath, setActivePath] = useState<LearningPathType>(initialPath);

    // Step 2 Complete state
    const [understood, setUnderstood] = useState(true);
    const [personalNote, setPersonalNote] = useState(task?.student_progress?.notes || '');
    const [completing, setCompleting] = useState(false);

    // Step 3 Quick Revision state
    const [revealedCards, setRevealedCards] = useState<Record<number, boolean>>({});
    const [revisionCompleting, setRevisionCompleting] = useState(false);
    const [xpAwardResult, setXpAwardResult] = useState<{ earned: number; alreadyAwarded: boolean }>({ earned: 35, alreadyAwarded: false });

    // Bookmark state
    const [isBookmarked, setIsBookmarked] = useState(task?.is_bookmarked || false);

    const handleToggleBookmark = async () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setIsBookmarked(!isBookmarked);
        try {
            await examPrepService.toggleBookmark(timetableId, task.topic_id || task.id);
        } catch { }
    };

    const handleSwitchPath = (newPath: LearningPathType) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setActivePath(newPath);
    };

    const handleMarkComplete = async () => {
        if (isTeacher) {
            showAlert('Educator Preview Mode: Progress tracking is reserved for students.', 'info');
            navigation.goBack();
            return;
        }
        if (completing) return;
        setCompleting(true);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        try {
            await examPrepService.completeTask(task.id, personalNote.trim() || undefined);
            showAlert('Task marked as completed! Let’s do a quick 60-second revision.', 'success');
            setStep(3);
        } catch (e: any) {
            showAlert('Failed to update task progress', 'error');
        } finally {
            setCompleting(false);
        }
    };

    const handleMarkRevisionComplete = async () => {
        if (isTeacher) {
            showAlert('Educator Preview Mode: Progress tracking is reserved for students.', 'info');
            navigation.goBack();
            return;
        }
        if (revisionCompleting) return;
        setRevisionCompleting(true);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        try {
            const res = await examPrepService.completeTaskRevision(task.id);
            setXpAwardResult({ earned: res.xp_earned, alreadyAwarded: res.already_awarded });
            setStep(4);
        } catch (e: any) {
            showAlert('Failed to complete revision', 'error');
        } finally {
            setRevisionCompleting(false);
        }
    };

    const content = task?.learning_content;
    const revision = task?.quick_revision_data;

    return (
        <View style={[styles.container, { backgroundColor: isDark ? c.bg : '#F8FAFC', paddingTop: insets.top }]}>
            <View style={[styles.screenContent, isDesktop && styles.desktopScreenContent]}>
                {/* Top Bar */}
                <View style={[styles.topBar, isDesktop && styles.desktopTopBar]}>
                    <TouchableOpacity
                        onPress={() => navigation.goBack()}
                        style={[styles.backBtn, { backgroundColor: isDark ? '#141D26' : '#FFFFFF', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}
                    >
                        <CaretLeft size={22} color={isDark ? '#F0F6FC' : colors.textPrimary} />
                    </TouchableOpacity>

                    <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={[styles.unitBadge, { color: c.primary }]} numberOfLines={1}>
                            {task?.chapter_name || 'CHAPTER PREPARATION'}
                        </Text>
                        <Text style={[styles.taskTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]} numberOfLines={1}>
                            {task?.title}
                        </Text>
                    </View>

                    <TouchableOpacity onPress={handleToggleBookmark} style={styles.bookmarkBtn}>
                        <Star size={22} color={isBookmarked ? '#F59E0B' : colors.textSecondary} weight={isBookmarked ? 'fill' : 'regular'} />
                    </TouchableOpacity>
                </View>

                {/* 4-Step Stepper Header */}
                <View style={[styles.stepperContainer, isDesktop && styles.desktopStepperContainer, { backgroundColor: isDark ? '#141D26' : '#FFFFFF', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                    <View style={styles.stepperRow}>
                        <View style={[styles.stepItem, step >= 1 && styles.stepItemActive]}>
                            <View style={[styles.stepCircle, step >= 1 && { backgroundColor: c.primary }]}>
                                {step > 1 ? <Check size={14} color="#FFFFFF" weight="bold" /> : <Text style={styles.stepNum}>1</Text>}
                            </View>
                            <Text style={[styles.stepLabel, { color: step >= 1 ? (isDark ? '#F0F6FC' : colors.textPrimary) : colors.textMuted }]}>Learn</Text>
                        </View>

                        <View style={[styles.stepConnector, step >= 2 && { backgroundColor: c.primary }]} />

                        <View style={[styles.stepItem, step >= 2 && styles.stepItemActive]}>
                            <View style={[styles.stepCircle, step >= 2 && { backgroundColor: c.primary }]}>
                                {step > 2 ? <Check size={14} color="#FFFFFF" weight="bold" /> : <Text style={styles.stepNum}>2</Text>}
                            </View>
                            <Text style={[styles.stepLabel, { color: step >= 2 ? (isDark ? '#F0F6FC' : colors.textPrimary) : colors.textMuted }]}>Complete</Text>
                        </View>

                        <View style={[styles.stepConnector, step >= 3 && { backgroundColor: c.primary }]} />

                        <View style={[styles.stepItem, step >= 3 && styles.stepItemActive]}>
                            <View style={[styles.stepCircle, step >= 3 && { backgroundColor: c.primary }]}>
                                {step > 3 ? <Check size={14} color="#FFFFFF" weight="bold" /> : <Text style={styles.stepNum}>3</Text>}
                            </View>
                            <Text style={[styles.stepLabel, { color: step >= 3 ? (isDark ? '#F0F6FC' : colors.textPrimary) : colors.textMuted }]}>Revision</Text>
                        </View>

                        <View style={[styles.stepConnector, step >= 4 && { backgroundColor: c.primary }]} />

                        <View style={[styles.stepItem, step >= 4 && styles.stepItemActive]}>
                            <View style={[styles.stepCircle, step >= 4 && { backgroundColor: c.primary }]}>
                                <Text style={styles.stepNum}>4</Text>
                            </View>
                            <Text style={[styles.stepLabel, { color: step >= 4 ? (isDark ? '#F0F6FC' : colors.textPrimary) : colors.textMuted }]}>Continue</Text>
                        </View>
                    </View>
                </View>

                {/* ── STEP 1: LEARN ── */}
                {step === 1 && (
                    <View style={{ flex: 1 }}>
                        {/* Seamless Learning Path Switcher Pills */}
                        <View style={[styles.pathSwitchBar, isDesktop && styles.desktopPathSwitchBar]}>
                            <TouchableOpacity
                                onPress={() => handleSwitchPath('detailed')}
                                style={[
                                    styles.pathPill,
                                    activePath === 'detailed' && [styles.activePathPill, { borderColor: c.primary, backgroundColor: isDark ? 'rgba(20,184,166,0.15)' : '#F0FDF4' }]
                                ]}
                            >
                                <BookOpen size={16} color={activePath === 'detailed' ? c.primary : colors.textSecondary} weight={activePath === 'detailed' ? 'bold' : 'regular'} />
                                <Text style={[styles.pathPillText, { color: activePath === 'detailed' ? (isDark ? '#5EEAD4' : c.primary) : colors.textSecondary }]}>
                                    Detailed
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => handleSwitchPath('quick')}
                                style={[
                                    styles.pathPill,
                                    activePath === 'quick' && [styles.activePathPill, { borderColor: c.primary, backgroundColor: isDark ? 'rgba(20,184,166,0.15)' : '#F0FDF4' }]
                                ]}
                            >
                                <Lightning size={16} color={activePath === 'quick' ? c.primary : colors.textSecondary} weight={activePath === 'quick' ? 'bold' : 'regular'} />
                                <Text style={[styles.pathPillText, { color: activePath === 'quick' ? (isDark ? '#5EEAD4' : c.primary) : colors.textSecondary }]}>
                                    Quick
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => handleSwitchPath('intensive')}
                                style={[
                                    styles.pathPill,
                                    activePath === 'intensive' && [styles.activePathPill, { borderColor: c.primary, backgroundColor: isDark ? 'rgba(20,184,166,0.15)' : '#F0FDF4' }]
                                ]}
                            >
                                <Fire size={16} color={activePath === 'intensive' ? c.primary : colors.textSecondary} weight={activePath === 'intensive' ? 'bold' : 'regular'} />
                                <Text style={[styles.pathPillText, { color: activePath === 'intensive' ? (isDark ? '#5EEAD4' : c.primary) : colors.textSecondary }]}>
                                    Intensive
                                </Text>
                            </TouchableOpacity>
                        </View>

                        {/* Path Adaptive Learning Content Scroll */}
                        <ScrollView style={[styles.contentScroll, isDesktop && styles.desktopContentScroll]} contentContainerStyle={{ paddingBottom: 110, width: '100%' }} showsVerticalScrollIndicator={false}>
                            {/* Bundled Syllabus Topics Covered in this Quest */}
                            {task?.sub_topics && task.sub_topics.length > 0 && (
                                <View style={[styles.card, { backgroundColor: isDark ? '#141D26' : '#FFFFFF', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0', marginBottom: spacing.md }]}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs }}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                            <Sparkle size={18} color={c.primary} weight="bold" />
                                            <Text style={[styles.sectionHeading, { color: isDark ? '#F0F6FC' : colors.textPrimary, marginBottom: 0 }]}>
                                                Covered In This Quest ({task.sub_topics.length} Topics)
                                            </Text>
                                        </View>
                                        <View style={{ backgroundColor: '#FEF3C7', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8 }}>
                                            <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: '#D97706' }}>
                                                {task.importance === 'VERY_HIGH' ? '16 Marks High-Yield' : '10 Marks Core'}
                                            </Text>
                                        </View>
                                    </View>
                                    <View style={{ gap: 8, marginTop: 8 }}>
                                        {task.sub_topics.map((st, i) => (
                                            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 3 }}>
                                                <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: isDark ? 'rgba(20,184,166,0.18)' : '#F0FDF4', alignItems: 'center', justifyContent: 'center' }}>
                                                    <Check size={13} color={c.primary} weight="bold" />
                                                </View>
                                                <Text style={{ fontSize: 15, color: isDark ? '#E2E8F0' : colors.textPrimary, fontFamily: 'Outfit-Medium' }}>
                                                    {st}
                                                </Text>
                                            </View>
                                        ))}
                                    </View>
                                </View>
                            )}

                        {activePath === 'detailed' && (
                            <View style={{ gap: spacing.md }}>
                                <View style={[styles.summaryCard, { backgroundColor: isDark ? '#141D26' : '#FFFFFF', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                                    <Text style={[styles.sectionHeading, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                        Topic Overview
                                    </Text>
                                    <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : colors.textSecondary }]}>
                                        {content?.detailed?.summary}
                                    </Text>
                                </View>

                                <View style={[styles.card, { backgroundColor: isDark ? '#141D26' : '#FFFFFF', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                                    <Text style={[styles.sectionHeading, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                        In-Depth Theoretical Concepts
                                    </Text>
                                    <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : colors.textSecondary }]}>
                                        {content?.detailed?.fullExplanation}
                                    </Text>

                                    <View style={{ marginTop: spacing.md, gap: 8 }}>
                                        {content?.detailed?.keyConcepts?.map((kc, i) => (
                                            <View key={i} style={styles.conceptRow}>
                                                <View style={[styles.conceptDot, { backgroundColor: c.primary }]} />
                                                <Text style={[styles.conceptText, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>{kc}</Text>
                                            </View>
                                        ))}
                                    </View>
                                </View>

                                {content?.detailed?.examples && content.detailed.examples.length > 0 && (
                                    <View style={[styles.card, { backgroundColor: isDark ? '#141D26' : '#FFFFFF', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                                        <Text style={[styles.sectionHeading, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                            Applied Illustrations & Scenarios
                                        </Text>
                                        {content.detailed.examples.map((ex, i) => (
                                            <View key={i} style={[styles.exampleBox, { backgroundColor: isDark ? '#0D1117' : '#F8FAFC' }]}>
                                                <Text style={[styles.exampleTitle, { color: c.primary }]}>{ex.title}</Text>
                                                <Text style={[styles.exampleBody, { color: isDark ? '#CBD5E1' : colors.textSecondary }]}>{ex.explanation}</Text>
                                            </View>
                                        ))}
                                    </View>
                                )}
                            </View>
                        )}

                        {activePath === 'quick' && (
                            <View style={{ gap: spacing.md }}>
                                <View style={[styles.card, { backgroundColor: isDark ? '#141D26' : '#FFFFFF', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                                    <Text style={[styles.sectionHeading, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                        High-Yield Summary
                                    </Text>
                                    <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : colors.textSecondary }]}>
                                        {content?.quick?.overview}
                                    </Text>

                                    <View style={{ marginTop: spacing.md, gap: 8 }}>
                                        {content?.quick?.bulletPoints?.map((bp, i) => (
                                            <View key={i} style={styles.bulletRow}>
                                                <Lightning size={14} color={c.primary} weight="fill" />
                                                <Text style={[styles.bulletText, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>{bp}</Text>
                                            </View>
                                        ))}
                                    </View>
                                </View>

                                {content?.quick?.keyDefinitions && (
                                    <View style={[styles.card, { backgroundColor: isDark ? '#141D26' : '#FFFFFF', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                                        <Text style={[styles.sectionHeading, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                            Core Definitions
                                        </Text>
                                        {content.quick.keyDefinitions.map((d, i) => (
                                            <View key={i} style={styles.defCard}>
                                                <Text style={[styles.defTerm, { color: c.primary }]}>{d.term}</Text>
                                                <Text style={[styles.defDesc, { color: isDark ? '#CBD5E1' : colors.textSecondary }]}>{d.definition}</Text>
                                            </View>
                                        ))}
                                    </View>
                                )}
                            </View>
                        )}

                        {activePath === 'intensive' && (
                            <View style={{ gap: spacing.md }}>
                                <View style={[styles.card, { backgroundColor: isDark ? '#141D26' : '#FFFFFF', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                                    <Text style={[styles.sectionHeading, { color: '#F59E0B' }]}>
                                        Examination Strategy & Tips
                                    </Text>
                                    <View style={{ gap: 8, marginTop: 6 }}>
                                        {content?.intensive?.examTips?.map((tip, i) => (
                                            <View key={i} style={[styles.tipBox, { backgroundColor: isDark ? 'rgba(245,158,11,0.08)' : '#FFFBEB', borderColor: isDark ? 'rgba(245,158,11,0.2)' : '#FDE68A' }]}>
                                                <Lightbulb size={16} color="#F59E0B" weight="fill" />
                                                <Text style={[styles.tipText, { color: isDark ? '#FCD34D' : '#B45309' }]}>{tip}</Text>
                                            </View>
                                        ))}
                                    </View>
                                </View>

                                {content?.intensive?.frequentlyAskedQuestions && (
                                    <View style={[styles.card, { backgroundColor: isDark ? '#141D26' : '#FFFFFF', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                                        <Text style={[styles.sectionHeading, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                            Top Examination Questions & Model Answers
                                        </Text>
                                        {content.intensive.frequentlyAskedQuestions.map((faq, i) => (
                                            <View key={i} style={[styles.faqBox, { backgroundColor: isDark ? '#0D1117' : '#F8FAFC' }]}>
                                                <Text style={[styles.faqQ, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                                    Q: {faq.question}
                                                </Text>
                                                <Text style={[styles.faqA, { color: isDark ? '#CBD5E1' : colors.textSecondary }]}>
                                                    Model Answer: {faq.answer}
                                                </Text>
                                            </View>
                                        ))}
                                    </View>
                                )}
                            </View>
                        )}
                    </ScrollView>

                    {/* Step 1 Footer Action */}
                    <View style={[styles.floatingFooter, isDesktop && styles.desktopFloatingFooter, { backgroundColor: isDark ? '#141D26' : '#FFFFFF', borderTopColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                        <View style={[styles.footerInner, isDesktop && styles.desktopFooterInner]}>
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={() => setStep(2)}
                                style={[styles.primaryActionBtn, { backgroundColor: c.primary }]}
                            >
                                <Text style={styles.primaryActionBtnText}>I've Studied This Concept</Text>
                                <ArrowRight size={20} color="#FFFFFF" weight="bold" />
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            )}

            {/* ── STEP 2: COMPLETE SELF-CHECK ── */}
            {step === 2 && (
                <ScrollView style={[styles.contentScroll, isDesktop && styles.desktopContentScroll]} contentContainerStyle={{ paddingBottom: 120, width: '100%' }} showsVerticalScrollIndicator={false}>
                    <View style={[styles.card, { backgroundColor: isDark ? '#141D26' : '#FFFFFF', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                        <View style={{ alignItems: 'center', paddingVertical: spacing.lg }}>
                            <View style={[styles.bigIconCircle, { backgroundColor: isDark ? 'rgba(20,184,166,0.18)' : '#F0FDF4' }]}>
                                <CheckCircle size={44} color={c.primary} weight="duotone" />
                            </View>
                            <Text style={[styles.confirmTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                Confirm Concept Mastery
                            </Text>
                            <Text style={[styles.confirmSubtitle, { color: isDark ? '#8B949E' : colors.textSecondary }]}>
                                Marking this complete records your learning milestone and unlocks Quick Revision.
                            </Text>
                        </View>

                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={() => setUnderstood(!understood)}
                            style={[
                                styles.selfCheckRow,
                                {
                                    backgroundColor: understood ? (isDark ? 'rgba(20,184,166,0.12)' : '#F0FDF4') : (isDark ? '#0D1117' : '#F8FAFC'),
                                    borderColor: understood ? c.primary : (isDark ? 'rgba(255,255,255,0.1)' : '#E2E8F0')
                                }
                            ]}
                        >
                            <View style={[styles.checkbox, understood && { backgroundColor: c.primary, borderColor: c.primary }]}>
                                {understood && <Check size={16} color="#FFFFFF" weight="bold" />}
                            </View>
                            <Text style={[styles.selfCheckText, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                I understand the fundamental concepts, steps, and key definitions of this topic.
                            </Text>
                        </TouchableOpacity>

                        <View style={{ marginTop: spacing.xl }}>
                            <Text style={[styles.label, { color: isDark ? '#E2E8F0' : colors.textPrimary }]}>
                                Personal Formula / Exam Memory Note (Optional)
                            </Text>
                            <TextInput
                                style={[styles.noteInput, { color: isDark ? '#F0F6FC' : colors.textPrimary, borderColor: isDark ? 'rgba(255,255,255,0.1)' : '#E2E8F0', backgroundColor: isDark ? '#0D1117' : '#F8FAFC' }]}
                                placeholder="Write down any personal mnemonics, formulas, or tricky edge cases to remember..."
                                placeholderTextColor={colors.textMuted}
                                multiline
                                numberOfLines={3}
                                value={personalNote}
                                onChangeText={setPersonalNote}
                            />
                        </View>

                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={handleMarkComplete}
                            disabled={completing}
                            style={[styles.primaryActionBtn, { backgroundColor: c.primary, marginTop: spacing.xl, opacity: completing ? 0.7 : 1 }]}
                        >
                            {completing ? (
                                <ActivityIndicator size="small" color="#FFFFFF" />
                            ) : (
                                <>
                                    <Text style={styles.primaryActionBtnText}>Mark Complete & Start Revision</Text>
                                    <ArrowRight size={20} color="#FFFFFF" weight="bold" />
                                </>
                            )}
                        </TouchableOpacity>
                    </View>
                </ScrollView>
            )}

            {/* ── STEP 3: QUICK REVISION IN 60 SECONDS ── */}
            {step === 3 && (
                <View style={{ flex: 1 }}>
                    <ScrollView style={[styles.contentScroll, isDesktop && styles.desktopContentScroll]} contentContainerStyle={{ paddingBottom: 120, width: '100%' }} showsVerticalScrollIndicator={false}>
                        <View style={[styles.revisionHero, { backgroundColor: isDark ? '#141D26' : '#FFFFFF', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                                <View style={[styles.revBadge, { backgroundColor: 'rgba(245,158,11,0.15)' }]}>
                                    <Sparkle size={22} color="#F59E0B" weight="fill" />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.revTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                        60-Second Quick Revision
                                    </Text>
                                    <Text style={{ fontSize: 13, color: isDark ? '#8B949E' : colors.textSecondary, marginTop: 2 }}>
                                        Test your recall and seal key terms in memory before continuing.
                                    </Text>
                                </View>
                            </View>

                            <View style={[styles.recapBox, { backgroundColor: isDark ? '#0D1117' : '#F8FAFC' }]}>
                                <Text style={[styles.recapText, { color: isDark ? '#CBD5E1' : colors.textSecondary }]}>
                                    {revision?.summary}
                                </Text>
                            </View>
                        </View>

                        <Text style={[styles.recallHeader, { color: isDark ? '#E2E8F0' : colors.textPrimary }]}>
                            Interactive Recall Flashcards (Tap to Reveal)
                        </Text>

                        {revision?.flashcardQuestions.map((fc, i) => {
                            const isRevealed = !!revealedCards[i];
                            return (
                                <TouchableOpacity
                                    key={i}
                                    activeOpacity={0.85}
                                    onPress={() => {
                                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                        setRevealedCards({ ...revealedCards, [i]: !isRevealed });
                                    }}
                                    style={[
                                        styles.flashcard,
                                        {
                                             backgroundColor: isDark ? '#141D26' : '#FFFFFF',
                                             borderColor: isRevealed ? c.primary : (isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0')
                                        }
                                    ]}
                                >
                                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                                        <Text style={[styles.fcQBadge, { color: c.primary }]}>RECALL QUESTION {i + 1}</Text>
                                        <Text style={{ fontSize: 12, color: isDark ? '#8B949E' : colors.textMuted }}>
                                            {isRevealed ? 'Tap to hide' : 'Tap to reveal answer'}
                                        </Text>
                                    </View>
                                    <Text style={[styles.fcQuestion, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                        {fc.q}
                                    </Text>
                                    {isRevealed && (
                                        <View style={[styles.fcAnswerBox, { backgroundColor: isDark ? '#0D1117' : '#F0FDF4' }]}>
                                            <Text style={[styles.fcAnswerText, { color: isDark ? '#5EEAD4' : '#15803D' }]}>
                                                {fc.a}
                                            </Text>
                                        </View>
                                    )}
                                </TouchableOpacity>
                            );
                        })}
                    </ScrollView>

                    <View style={[styles.floatingFooter, isDesktop && styles.desktopFloatingFooter, { backgroundColor: isDark ? '#141D26' : '#FFFFFF', borderTopColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                        <View style={[styles.footerInner, isDesktop && styles.desktopFooterInner]}>
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={handleMarkRevisionComplete}
                                disabled={revisionCompleting}
                                style={[styles.primaryActionBtn, { backgroundColor: c.primary, opacity: revisionCompleting ? 0.7 : 1 }]}
                            >
                                {revisionCompleting ? (
                                    <ActivityIndicator size="small" color="#FFFFFF" />
                                ) : (
                                    <>
                                        <CheckCircle size={20} color="#FFFFFF" weight="bold" />
                                        <Text style={styles.primaryActionBtnText}>Revision Completed!</Text>
                                    </>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            )}

            {/* ── STEP 4: CONTINUE & CELEBRATE ── */}
            {step === 4 && (
                <View style={styles.celebrationContainer}>
                    <View style={[styles.bigCelebrateCircle, { backgroundColor: isDark ? 'rgba(20,184,166,0.18)' : '#F0FDF4' }]}>
                        <Sparkle size={56} color={c.primary} weight="fill" />
                    </View>

                    <Text style={[styles.celebrateTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                        Topic Fully Mastered!
                    </Text>
                    <Text style={[styles.celebrateDesc, { color: isDark ? '#8B949E' : colors.textSecondary }]}>
                        You have completed both the learning and quick revision for "{task?.title}".
                    </Text>

                    <View style={[styles.xpPill, { backgroundColor: isDark ? 'rgba(245,158,11,0.15)' : '#FFFBEB' }]}>
                        <Fire size={22} color="#F59E0B" weight="fill" />
                        <Text style={[styles.xpText, { color: isDark ? '#FCD34D' : '#B45309' }]}>
                            {xpAwardResult.alreadyAwarded
                                ? 'Revision Completed • XP previously collected'
                                : `+${xpAwardResult.earned} XP Earned • Streak Preserved!`}
                        </Text>
                    </View>

                    <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => navigation.goBack()}
                        style={[styles.primaryActionBtn, { backgroundColor: c.primary, width: '100%', maxWidth: 480, marginTop: spacing.xl }]}
                    >
                        <Text style={styles.primaryActionBtnText}>Back to Preparation Roadmap</Text>
                        <ArrowRight size={20} color="#FFFFFF" weight="bold" />
                    </TouchableOpacity>
                </View>
            )}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    screenContent: {
        flex: 1,
        width: '100%',
    },
    desktopScreenContent: {
        width: '100%',
        flex: 1,
    },
    topBar: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        paddingHorizontal: spacing.xl,
        paddingVertical: spacing.md,
    },
    desktopTopBar: {
        paddingHorizontal: spacing['2xl'],
    },
    backBtn: {
        width: 44,
        height: 44,
        borderRadius: 14,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    unitBadge: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.6,
    },
    taskTitle: {
        fontSize: 22,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.2,
    },
    bookmarkBtn: {
        width: 44,
        height: 44,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    stepperContainer: {
        marginHorizontal: spacing.xl,
        borderRadius: 16,
        borderWidth: 1,
        paddingVertical: 14,
        paddingHorizontal: spacing.xl,
        marginBottom: spacing.md,
    },
    desktopStepperContainer: {
        marginHorizontal: spacing['2xl'],
    },
    stepperRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    stepItem: {
        alignItems: 'center',
        gap: 6,
    },
    stepItemActive: {},
    stepCircle: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#94A3B8',
        alignItems: 'center',
        justifyContent: 'center',
    },
    stepNum: {
        color: '#FFFFFF',
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    stepLabel: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    stepConnector: {
        flex: 1,
        height: 3,
        backgroundColor: '#CBD5E1',
        marginHorizontal: 8,
    },
    pathSwitchBar: {
        flexDirection: 'row',
        paddingHorizontal: spacing.xl,
        gap: 12,
        marginVertical: spacing.sm,
    },
    desktopPathSwitchBar: {
        paddingHorizontal: spacing['2xl'],
    },
    pathPill: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        height: 44,
        borderRadius: 12,
        backgroundColor: 'rgba(0,0,0,0.03)',
        borderWidth: 1,
        borderColor: 'transparent',
    },
    activePathPill: {
        borderWidth: 1,
    },
    pathPillText: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    contentScroll: {
        flex: 1,
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.xs,
        width: '100%',
    },
    desktopContentScroll: {
        paddingHorizontal: spacing['2xl'],
    },
    summaryCard: {
        padding: spacing.xl,
        borderRadius: 18,
        borderWidth: 1,
        width: '100%',
    },
    card: {
        padding: spacing.xl,
        borderRadius: 18,
        borderWidth: 1,
        width: '100%',
    },
    sectionHeading: {
        fontSize: 18,
        fontFamily: 'Outfit-Bold',
        marginBottom: 10,
    },
    bodyText: {
        fontSize: 15,
        fontFamily: 'Outfit-Regular',
        lineHeight: 25,
    },
    conceptRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginVertical: 2,
    },
    conceptDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    conceptText: {
        fontSize: 15,
        fontFamily: 'Outfit-Medium',
        lineHeight: 23,
    },
    exampleBox: {
        padding: spacing.lg,
        borderRadius: 14,
        marginTop: 12,
    },
    exampleTitle: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
        marginBottom: 6,
    },
    exampleBody: {
        fontSize: 14,
        fontFamily: 'Outfit-Regular',
        lineHeight: 23,
    },
    bulletRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
        marginVertical: 3,
    },
    bulletText: {
        flex: 1,
        fontSize: 15,
        fontFamily: 'Outfit-Medium',
        lineHeight: 23,
    },
    defCard: {
        marginTop: 8,
    },
    defTerm: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
    },
    defDesc: {
        fontSize: 14,
        fontFamily: 'Outfit-Regular',
        lineHeight: 22,
        marginTop: 3,
    },
    tipBox: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
        padding: spacing.md,
        borderRadius: 12,
        borderWidth: 1,
    },
    tipText: {
        flex: 1,
        fontSize: 14,
        fontFamily: 'Outfit-Medium',
        lineHeight: 22,
    },
    faqBox: {
        padding: spacing.lg,
        borderRadius: 14,
        marginTop: 12,
    },
    faqQ: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
        lineHeight: 23,
    },
    faqA: {
        fontSize: 14,
        fontFamily: 'Outfit-Regular',
        lineHeight: 23,
        marginTop: 6,
    },
    floatingFooter: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        paddingHorizontal: spacing.xl,
        paddingVertical: spacing.md,
        borderTopWidth: 1,
    },
    desktopFloatingFooter: {
        paddingHorizontal: spacing['2xl'],
    },
    footerInner: {
        width: '100%',
    },
    desktopFooterInner: {
        width: '100%',
    },
    primaryActionBtn: {
        height: 54,
        borderRadius: 16,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
    },
    primaryActionBtnText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontFamily: 'Outfit-Bold',
    },
    bigIconCircle: {
        width: 80,
        height: 80,
        borderRadius: 40,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
    },
    confirmTitle: {
        fontSize: 22,
        fontFamily: 'Outfit-Bold',
    },
    confirmSubtitle: {
        fontSize: 14,
        fontFamily: 'Outfit-Regular',
        textAlign: 'center',
        marginTop: 6,
        maxWidth: 380,
        lineHeight: 21,
    },
    selfCheckRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        padding: spacing.lg,
        borderRadius: 16,
        borderWidth: 1,
        marginTop: spacing.lg,
    },
    checkbox: {
        width: 26,
        height: 26,
        borderRadius: 8,
        borderWidth: 2,
        borderColor: '#94A3B8',
        alignItems: 'center',
        justifyContent: 'center',
    },
    selfCheckText: {
        flex: 1,
        fontSize: 15,
        fontFamily: 'Outfit-Medium',
        lineHeight: 22,
    },
    label: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
        marginBottom: 8,
    },
    noteInput: {
        minHeight: 90,
        borderRadius: 14,
        borderWidth: 1,
        padding: spacing.md,
        fontSize: 14,
        fontFamily: 'Outfit-Regular',
        lineHeight: 22,
        textAlignVertical: 'top',
    },
    revisionHero: {
        padding: spacing.xl,
        borderRadius: 18,
        borderWidth: 1,
        marginBottom: spacing.lg,
    },
    revBadge: {
        width: 44,
        height: 44,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    revTitle: {
        fontSize: 18,
        fontFamily: 'Outfit-Bold',
    },
    recapBox: {
        padding: spacing.lg,
        borderRadius: 14,
        marginTop: spacing.md,
    },
    recapText: {
        fontSize: 15,
        fontFamily: 'Outfit-Regular',
        lineHeight: 23,
    },
    recallHeader: {
        fontSize: 17,
        fontFamily: 'Outfit-Bold',
        marginTop: spacing.lg,
        marginBottom: spacing.md,
    },
    flashcard: {
        padding: spacing.lg,
        borderRadius: 16,
        borderWidth: 1,
        marginBottom: spacing.md,
    },
    fcQBadge: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.5,
    },
    fcQuestion: {
        fontSize: 16,
        fontFamily: 'Outfit-Bold',
        marginTop: 6,
        lineHeight: 24,
    },
    fcAnswerBox: {
        marginTop: 12,
        padding: spacing.lg,
        borderRadius: 14,
    },
    fcAnswerText: {
        fontSize: 15,
        fontFamily: 'Outfit-Medium',
        lineHeight: 23,
    },
    celebrationContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: spacing['2xl'],
    },
    bigCelebrateCircle: {
        width: 108,
        height: 108,
        borderRadius: 54,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.lg,
    },
    celebrateTitle: {
        fontSize: 26,
        fontFamily: 'Outfit-Bold',
    },
    celebrateDesc: {
        fontSize: 15,
        fontFamily: 'Outfit-Regular',
        textAlign: 'center',
        marginTop: 8,
        lineHeight: 22,
        maxWidth: 440,
    },
    xpPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: spacing.xl,
        paddingVertical: 12,
        borderRadius: 24,
        marginTop: spacing.xl,
    },
    xpText: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
    },
});

