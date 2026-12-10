import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, Modal, ImageBackground, Platform, Animated, Easing, KeyboardAvoidingView, ActivityIndicator, Keyboard, LayoutAnimation, Dimensions, UIManager
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { neuSilkyRaised, neuGlassmorphicContainer, neuRaised, neuInset } from '../../theme/neuTheme';
import { useTheme } from '../../theme/ThemeContext';
import { useUIStore } from '../../stores/uiStore';
import { assessmentService, progressionService } from '../../services/dataService';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { LoadingView } from '../../components/ui/StateViews';
import { spacing, borderRadius } from '../../theme/tokens';
import { Assessment, Flashcard, TopicOverview, StudyFlashcard, AssessmentProgressPayload } from '../../types';
import { ArrowLeft, BookOpen, MessageSquare, Send, Sparkles, Award, Clock, Layers, BookMarked, Coins, Flame, Medal, CheckCircle2, RefreshCw, Bot, UserRound } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
// import { RFPercentage } from 'react-native-responsive-fontsize';

const REWARD_LABELS: Record<string, string> = {
    module_completed: 'Module Completed',
    assessment_passed: 'Assessment Passed',
    perfect_score_bonus: 'Perfect Score Bonus',
    improvement_bonus: 'Improvement Bonus',
    daily_challenge: 'Daily Challenge',
    study_summary: 'Summary Read',
    study_flashcards: 'Flashcards Practiced',
};

const TUTOR_PROMPTS = [
    'Explain this topic in simple words',
    'What should I revise first?',
    'Ask me one practice question',
];

const AnimatedPath = Animated.createAnimatedComponent(Path);

const SpeedometerScore = ({ percentage, score, total, isDark, colors }: { percentage: number, score: number, total: number, isDark: boolean, colors: any }) => {
    const r = 100;
    const pathLen = Math.PI * r;

    // Instead of raw states and intervals, React Native Animated drives layout at 60fps natively
    const animValue = useRef(new Animated.Value(0)).current;
    const [displayProgress, setDisplayProgress] = useState(0);

    useEffect(() => {
        const listener = animValue.addListener((state) => {
            setDisplayProgress(Math.floor(state.value));
        });

        Animated.timing(animValue, {
            toValue: percentage,
            duration: 4000,
            useNativeDriver: false,
            easing: Easing.out(Easing.cubic)
        }).start();

        return () => {
            animValue.removeListener(listener);
        };
    }, [percentage]);

    const strokeDashoffset = animValue.interpolate({
        inputRange: [0, 100],
        outputRange: [pathLen, 0],
        extrapolate: 'clamp'
    });

    const bgStroke = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    const capColor = percentage > 80 ? colors.success : percentage > 50 ? colors.warning : colors.error;

    return (
        <View style={{ alignItems: 'center', marginVertical: spacing.lg }}>
            <View style={{ height: 140 }}>
                <Svg width="240" height="130" viewBox="0 0 240 130">
                    <Path
                        d="M 20 120 A 100 100 0 0 1 220 120"
                        fill="none"
                        stroke={bgStroke}
                        strokeWidth="24"
                        strokeLinecap="round"
                    />
                    <AnimatedPath
                        d="M 20 120 A 100 100 0 0 1 220 120"
                        fill="none"
                        stroke={capColor}
                        strokeWidth="24"
                        strokeLinecap="round"
                        strokeDasharray={`${pathLen} ${pathLen}`}
                        strokeDashoffset={strokeDashoffset}
                    />
                </Svg>
                <View style={{ position: 'absolute', top: 50, left: 0, right: 0, alignItems: 'center' }}>
                    <Text style={{ fontSize: 42, fontFamily: 'Outfit-Bold', color: colors.textPrimary, letterSpacing: -1 }}>
                        {displayProgress}%
                    </Text>
                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: colors.textSecondary, marginTop: 4 }}>
                        {score} out of {total} correct
                    </Text>
                </View>
            </View>
        </View>
    );
};

const AnimatedXPClaim = ({ targetXP, targetCoins, colors, isDark }: { targetXP: number, targetCoins: number, colors: any, isDark: boolean }) => {
    const animValue = useRef(new Animated.Value(0)).current;
    const [xp, setXp] = useState(0);
    const [coins, setCoins] = useState(0);

    useEffect(() => {
        let lastHapticRef = 0;

        const listener = animValue.addListener((state) => {
            const current = state.value;
            setXp(Math.floor(current * targetXP));
            setCoins(Math.floor(current * targetCoins));

            // Pulse haptic during ticking
            if (current > lastHapticRef + 0.1 && current < 1) {
                lastHapticRef = current;
                Haptics.selectionAsync();
            }
        });

        setTimeout(() => {
            Animated.timing(animValue, {
                toValue: 1,
                duration: 2500, // 2.5 seconds to tick up XP
                easing: Easing.out(Easing.cubic),
                useNativeDriver: false
            }).start(() => {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            });
        }, 300); // slight delay on modal mount before claiming starts

        return () => {
            animValue.removeListener(listener);
        };
    }, [targetXP, targetCoins]);

    return (
        <View style={{ alignItems: 'center', marginBottom: spacing['2xl'], marginTop: spacing.md }}>
            <View style={[
                { width: 140, height: 140, borderRadius: 70, borderWidth: 4, alignItems: 'center', justifyContent: 'center' },
                { borderColor: colors.brand, backgroundColor: isDark ? `${colors.brand}1A` : `${colors.brand}10` },
                neuSilkyRaised(isDark, 20, colors.brand)
            ]}>
                <Text style={{ fontSize: 13, fontWeight: '800', color: colors.brand, textTransform: 'uppercase', letterSpacing: 2, marginBottom: -4 }}>TOTAL XP</Text>
                <Text style={{ fontSize: 44, fontWeight: '900', color: colors.textPrimary }}>+{xp}</Text>
            </View>

            {targetCoins > 0 && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.xl, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 99, backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)' }}>
                    <Coins size={20} color={colors.warning} />
                    <Text style={{ fontSize: 16, fontWeight: '800', color: colors.warning }}>+{coins} Coins</Text>
                </View>
            )}
        </View>
    );
};

export const StudentAssessmentFlowScreen: React.FC<{ route: any; navigation: any }> = ({ route, navigation }) => {
    const { assessmentId } = route.params;
    const { colors, isDark } = useTheme();
    const { showAlert } = useUIStore();
    const insets = useSafeAreaInsets();
    const safeHeaderPaddingTop = Math.max(insets.top, Platform.OS === 'ios' ? 47 : 24) + spacing.sm;
    const safeBottomInset = Platform.OS === 'android' ? Math.max(insets.bottom, 28) : insets.bottom;
    const safeBottomPadding = Math.max(safeBottomInset + spacing.lg, spacing.xl);

    // Phase structure:
    // 1: initial_loading
    // 2: topic_overview
    // 3: doubt_chat
    // 4: running_assessment
    // 5: results_display
    // 6: study_flashcards
    const [phase, setPhase] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);

    const [assessment, setAssessment] = useState<Assessment | null>(null);
    const [questions, setQuestions] = useState<Flashcard[]>([]);
    const [overview, setOverview] = useState<TopicOverview | null>(null);
    const [overviewLoading, setOverviewLoading] = useState(false);

    // Doubt Chat States
    const [doubtText, setDoubtText] = useState('');
    const [tutorMessages, setTutorMessages] = useState<{ sender: 'student' | 'ai'; text: string }[]>([]);
    const [tutorLoading, setTutorLoading] = useState(false);

    // Assessment Quiz States
    const [answers, setAnswers] = useState<Record<string, string>>({}); // flashcard_id -> selected_option
    const [currentIdx, setCurrentIdx] = useState(0);
    const [timeLeft, setTimeLeft] = useState(30 * 60); // 30 minutes in seconds
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const chatScrollRef = useRef<ScrollView | null>(null);
    const [submittingTest, setSubmittingTest] = useState(false);

    // Results State
    const [results, setResults] = useState<{ score: number; total: number; percentage: number } | null>(null);

    // Progression State
    const [progressionPayload, setProgressionPayload] = useState<AssessmentProgressPayload | null>(null);
    const [showRewardModal, setShowRewardModal] = useState(false);
    const [summaryXpGained, setSummaryXpGained] = useState(false);
    const [oldStreak, setOldStreak] = useState(0);

    // Study Flashcards Phase State
    const [studyCards, setStudyCards] = useState<StudyFlashcard[]>([]);
    const [studyIdx, setStudyIdx] = useState(0);
    const [studyFlipped, setStudyFlipped] = useState(false);
    const [markingCards, setMarkingCards] = useState(false);
    const [cardsXpGained, setCardsXpGained] = useState(false);

    const isRevision = !!assessment?.progress?.completed;
    const tutorCanSend = doubtText.trim().length > 0 && !tutorLoading;

    // WhatsApp-style: smoothly follow the keyboard on Android using LayoutAnimation
    const windowHRef = useRef(Dimensions.get('window').height);
    const [kbHeight, setKbHeight] = useState(0);
    const lastKbPadRef = useRef(-1);

    useEffect(() => {
        if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental && !(global as any).nativeFabricUIManager) {
            UIManager.setLayoutAnimationEnabledExperimental(true);
        }
    }, []);

    useEffect(() => {
        if (Platform.OS === 'ios') return;

        const animateLayout = (duration: number) => {
            LayoutAnimation.configureNext({
                duration,
                create: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
                update: { type: LayoutAnimation.Types.easeInEaseOut },
                delete: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
            });
        };

        const computePad = (endCoordinates: any): number => {
            const kbH = endCoordinates?.height || 0;
            if (kbH === 0) return 0;
            const winH = Dimensions.get('window').height;
            const alreadyResized = Math.abs(winH - (windowHRef.current - kbH)) < 40;
            return alreadyResized ? 0 : kbH;
        };

        const onShow = (e: any) => {
            const pad = computePad(e?.endCoordinates);
            if (pad === lastKbPadRef.current) return;
            lastKbPadRef.current = pad;
            animateLayout(typeof e?.duration === 'number' ? e.duration : 220);
            setKbHeight(pad);
        };

        const onHide = (e: any) => {
            if (lastKbPadRef.current === 0) return;
            lastKbPadRef.current = 0;
            animateLayout(typeof e?.duration === 'number' ? e.duration : 220);
            setKbHeight(0);
        };

        const willShowSub = Keyboard.addListener('keyboardWillShow', onShow);
        const didShowSub = Keyboard.addListener('keyboardDidShow', onShow);
        const willHideSub = Keyboard.addListener('keyboardWillHide', onHide);
        const didHideSub = Keyboard.addListener('keyboardDidHide', onHide);

        return () => {
            willShowSub.remove();
            didShowSub.remove();
            willHideSub.remove();
            didHideSub.remove();
        };
    }, []);

    // Load Initial detail
    const loadInitialData = async () => {
        try {
            setPhase(1);
            const detail = await assessmentService.getStudentDetail(assessmentId);
            setAssessment(detail);
            setQuestions(detail.flashcards || []);
            const mins = detail.duration || detail.duration_minutes || 30;
            setTimeLeft(mins * 60);

            const resp = detail.response ?? detail.results;
            if (resp) {
                const studentAnswers: Record<string, string> = {};
                for (const ans of resp.answers || []) {
                    studentAnswers[ans.flashcard_id] = ans.student_answer;
                }
                setAnswers(studentAnswers);
                const total = resp.total ?? ((questions.length || (detail.flashcards || []).length) || 0);
                setResults({
                    score: resp.score ?? 0,
                    total,
                    percentage: (total > 0 ? ((resp.score ?? 0) / total) * 100 : 0),
                });
                setOverviewLoading(false);
                setPhase(5);
                return;
            }

            setPhase(2);
            // The teacher-approved summary comes with the assessment —
            // no AI generation happens during the student flow.
            setOverview(detail.summary || null);
            setOverviewLoading(false);

            setStudyCards(detail.study_flashcards || []);
            setSummaryXpGained(false);

            // Award XP the first time the student reads the summary.
            // Server guards against double-awarding.
            if (detail.summary && !detail.progress?.summary_read) {
                progressionService.markSummaryRead(assessmentId)
                    .then(res => {
                        if (!res.already_awarded) {
                            setSummaryXpGained(true);
                            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                        }
                    })
                    .catch(err => console.warn('markSummaryRead failed', err));
            }
        } catch (err) {
            // Setup demo/simulation values if backend returns mockup errors
            setAssessment({
                id: assessmentId,
                title: 'Quiz 2: Memory & References',
                topic: 'Variables and Heap References',
                question_count: 5,
                duration_minutes: 30,
                class_id: 'class-1',
                teacher_id: 'teacher-1',
                status: 'published',
                created_at: new Date().toISOString(),
            });
            setQuestions([
                { id: 'q1', assessment_id: assessmentId, question: 'Where is local variables allocated in call stacks execution memory?', options: ['Heap', 'Stack', 'Registry', 'Hard Disk'], correct_answer: 'Stack', explanation: 'Local variables and stack frames belong dynamically to the call stack.' },
                { id: 'q2', assessment_id: assessmentId, question: 'Which command triggers Garbage Collector in JS engines?', options: ['gc()', 'delete', 'None (Engine Auto)', 'free()'], correct_answer: 'None (Engine Auto)', explanation: 'JS uses automated memory tracking without user-facing control hooks.' },
                { id: 'q3', assessment_id: assessmentId, question: 'What memory issue occurs when references to unneeded objects remain?', options: ['Leak', 'Stack Overflow', 'Segmentation Fault', 'Buffer Underflow'], correct_answer: 'Leak', explanation: 'Memory leaks occur when objects are retained in memory despite not being needed.' },
                { id: 'q4', assessment_id: assessmentId, question: 'What references stack memory directly in reference models?', options: ['Pointers', 'Indices', 'Tokens', 'Heads'], correct_answer: 'Pointers', explanation: 'Pointers store reference locations that point directly to heap structures.' },
                { id: 'q5', assessment_id: assessmentId, question: 'Which structure works on LIFO mechanisms?', options: ['Queue', 'Stack', 'Tree', 'Graph'], correct_answer: 'Stack', explanation: 'A stack utilizes LIFO (Last In First Out) operations.' },
            ]);
            setOverview({
                overview: 'Memory management is a core concept in programming languages. Understanding how variables are stored, referenced, and garbage collected is essential for writing efficient, leak-free code.',
                keyConcepts: ['Call stack vs Object Heap', 'Execution Context scopes', 'Garbage collection cycles'],
                importantPoints: ['Stack stores static execution sizes', 'Heaps contain object arrays', 'Leaks result from weak binding omission'],
                quickSummary: 'Reviewing scope memory layouts and stack models guarantees optimal code execution.',
            });
            setOverviewLoading(false);
            setPhase(2);
        }
    };

    useEffect(() => {
        loadInitialData();
        return () => { if (timerRef.current) clearInterval(timerRef.current); };
    }, [assessmentId]);

    useEffect(() => {
        if (phase !== 3) return;
        const scrollTimer = setTimeout(() => {
            chatScrollRef.current?.scrollToEnd({ animated: true });
        }, 80);

        return () => clearTimeout(scrollTimer);
    }, [phase, tutorMessages.length, tutorLoading]);

    // Start Assessment Timer
    const handleStartQuiz = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setPhase(4);
        timerRef.current = setInterval(() => {
            setTimeLeft(prev => {
                if (prev <= 1) {
                    clearInterval(timerRef.current!);
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                    handleAutoSubmit();
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
    };

    // Chat queries with AI Tutor
    const handleAskAITutor = async () => {
        if (!doubtText.trim()) return;
        const query = doubtText.trim();
        setDoubtText('');
        setTutorMessages(prev => [...prev, { sender: 'student', text: query }]);
        setTutorLoading(true);

        try {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            const res = await assessmentService.askDoubt(assessmentId, query);
            setTutorMessages(prev => [...prev, { sender: 'ai', text: res.answer }]);
        } catch (err) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            setTutorMessages(prev => [
                ...prev,
                { sender: 'ai', text: "I couldn't reach the tutor service right now. Please try again in a moment, or start the quiz if you're ready." },
            ]);
        } finally {
            setTutorLoading(false);
        }
    };

    const handleTutorPrompt = (prompt: string) => {
        Haptics.selectionAsync();
        setDoubtText(prompt);
    };

    // Submit assessment answers
    const handleSubmitAssessment = async () => {
        if (timerRef.current) clearInterval(timerRef.current);
        setSubmittingTest(true);

        const payload = Object.entries(answers).map(([qid, ans]) => ({
            flashcard_id: qid,
            student_answer: ans,
        }));

        try {
            // Capture old streak before submission so we can animate the transition
            try {
                const currentStats = await progressionService.getMyStats();
                setOldStreak(currentStats?.stats?.current_streak ?? 0);
            } catch { /* non-critical */ }

            const resp = await assessmentService.submit(assessmentId, payload);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            const total = resp.total ?? questions.length;
            setResults({
                score: resp.score ?? 0,
                total,
                percentage: ((resp.score ?? 0) / total) * 100,
            });
            setProgressionPayload(resp.progression ?? null);
            if (resp.progression && resp.progression.rewards && resp.progression.rewards.length > 0) {
                setShowRewardModal(true);
            }
            setPhase(5);
        } catch (err) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            const message = err instanceof Error ? err.message : 'Submission failed. Please try again.';
            showAlert(message, 'error');
        } finally {
            setSubmittingTest(false);
        }
    };

    const handleAutoSubmit = () => {
        showAlert('Timer expired! Submitting answers automatically.', 'warning');
        handleSubmitAssessment();
    };

    const handleMarkFlashcardsDone = async () => {
        if (markingCards) return;
        setMarkingCards(true);
        try {
            const res = await progressionService.markFlashcardsCompleted(assessmentId);
            if (!res.already_awarded) {
                setCardsXpGained(true);
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
        } catch (err) {
            console.warn('markFlashcardsCompleted failed', err);
        } finally {
            setMarkingCards(false);
            setPhase(2);
        }
    };

    const handleSelectOption = (qid: string, opt: string) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setAnswers(prev => ({
            ...prev,
            [qid]: opt,
        }));
    };

    const formatTimer = (sec: number) => {
        const mins = Math.floor(sec / 60);
        const secs = sec % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    // Phase Views
    if (phase === 1) return <LoadingView message="Retrieving AI syllabus models..." />;

    return (
        <KeyboardAvoidingView 
            style={[styles.container, { backgroundColor: colors.bg }]}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            keyboardVerticalOffset={0}
        >
            <View style={{ flex: 1 }}>
                {/* Premium Gradient Header */}
                <ImageBackground
                    source={require('../../../assets/header-bg.png')}
                    style={{ height: 120 + insets.top, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, overflow: 'hidden', marginBottom: spacing.md }}
                imageStyle={{ borderBottomLeftRadius: 24, borderBottomRightRadius: 24, transform: [{ scale: 1.25 }], opacity: isDark ? 0.15 : 1 }}
                resizeMode="cover"
            >
                <View style={{ paddingHorizontal: spacing.xl, paddingTop: insets.top + spacing.md + 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                        <TouchableOpacity
                            onPress={() => {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                if (phase === 4) {
                                    Alert.alert('Quit Assessment?', 'Your current progress will not be saved.', [
                                        { text: 'Keep testing', style: 'cancel' },
                                        { text: 'Quit', style: 'destructive', onPress: () => navigation.goBack() },
                                    ]);
                                } else {
                                    navigation.goBack();
                                }
                            }}
                            activeOpacity={0.8}
                            style={{
                                width: 40,
                                height: 40,
                                borderRadius: 20,
                                alignItems: 'center',
                                justifyContent: 'center',
                                backgroundColor: isDark ? 'rgba(0,0,0,0.5)' : '#ffffff',
                                shadowColor: isDark ? 'transparent' : '#000',
                                shadowOffset: { width: 0, height: 2 },
                                shadowOpacity: isDark ? 0 : 0.1,
                                shadowRadius: isDark ? 0 : 4,
                                elevation: isDark ? 0 : 3,
                            }}
                        >
                            <ArrowLeft size={20} color={isDark ? '#ffffff' : '#000000'} strokeWidth={2.5} />
                        </TouchableOpacity>
                        
                        <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 22, fontFamily: 'Outfit-Bold', color: isDark ? '#ffffff' : '#000000', letterSpacing: -0.4 }} numberOfLines={1}>
                                {assessment?.title || 'Current Module'}
                            </Text>
                            <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: isDark ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.6)', marginTop: 2 }}>
                                {phase === 2 ? 'Module Preview' : phase === 3 ? 'AI Tutor' : phase === 4 ? 'Assessment In Progress' : phase === 5 ? 'Results Summary' : 'Assessment'}
                            </Text>
                        </View>
                    </View>
                </View>
            </ImageBackground>

            {/* PHASE 2: Topic AI Overview */}
            {phase === 2 && (
                <ScrollView style={styles.scroll} contentContainerStyle={[styles.scrollPad, { paddingBottom: safeBottomPadding }]}>
                    {/* Revision banner for previously completed modules */}
                    {isRevision && (
                        <View style={[styles.revisionBanner, { backgroundColor: colors.brand + '15', borderColor: colors.brand }]}>
                            <RefreshCw size={16} color={colors.brand} />
                            <Text style={[styles.revisionText, { color: colors.textPrimary }]}>
                                Revision mode — you've completed this module. Retakes earn improvement bonuses instead of full rewards.
                            </Text>
                        </View>
                    )}

                    {/* Summary XP snack */}
                    {summaryXpGained && (
                        <View style={[styles.xpSnack, { backgroundColor: colors.success + '15', borderColor: colors.success }]}>
                            <Coins size={16} color={colors.success} />
                            <Text style={[styles.xpSnackText, { color: colors.success }]}>
                                +20 XP for reading the summary!
                            </Text>
                        </View>
                    )}

                    {/* Loading */}
                    {overviewLoading ? (
                        <Card style={styles.cardLoading}>
                            <LoadingView message="AI is preparing your topic overview..." />
                        </Card>
                    ) : overview ? (
                        <View style={{ gap: spacing.md, marginBottom: spacing.xl }}>
                            {/* Topic Overview */}
                            <View style={[neuRaised(isDark, 18), { padding: spacing.lg, borderRadius: 24 }]}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md }}>
                                    <BookOpen size={16} color={colors.brand} />
                                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: colors.brand, letterSpacing: 0.8, textTransform: 'uppercase' }}>
                                        Topic Overview
                                    </Text>
                                </View>
                                <Text style={{ fontSize: 15, fontFamily: 'Outfit-Regular', color: colors.textPrimary, lineHeight: 22 }}>
                                    {overview.overview}
                                </Text>
                            </View>

                            {/* Key Concepts */}
                            <View style={[neuRaised(isDark, 18), { padding: spacing.lg, borderRadius: 24 }]}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md }}>
                                    <Layers size={16} color={colors.brand} />
                                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: colors.brand, letterSpacing: 0.8, textTransform: 'uppercase' }}>
                                        Key Concepts
                                    </Text>
                                </View>
                                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                                    {overview.keyConcepts?.map((concept, idx) => (
                                        <View key={idx} style={[neuRaised(isDark, 12), { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#ffffff' }]}>
                                            <Text style={{ fontSize: 14, fontFamily: 'Outfit-Medium', color: colors.brand }}>{concept}</Text>
                                        </View>
                                    ))}
                                </View>
                            </View>

                            {/* Important Points */}
                            <View style={[neuRaised(isDark, 18), { padding: spacing.lg, borderRadius: 24 }]}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md }}>
                                    <Sparkles size={16} color={colors.warning} />
                                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: colors.warning, letterSpacing: 0.8, textTransform: 'uppercase' }}>
                                        Important Points
                                    </Text>
                                </View>
                                <View style={{ gap: 12 }}>
                                    {overview.importantPoints?.map((pt, idx) => (
                                        <View key={idx} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
                                            <View style={{ width: 6, height: 6, borderRadius: 3, marginTop: 8, backgroundColor: colors.warning }} />
                                            <Text style={{ fontSize: 15, fontFamily: 'Outfit-Regular', color: colors.textPrimary, lineHeight: 22, flex: 1 }}>{pt}</Text>
                                        </View>
                                    ))}
                                </View>
                            </View>

                            {/* Quick Revision Summary */}
                            <View style={[neuRaised(isDark, 18), { padding: spacing.lg, borderRadius: 24 }]}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md }}>
                                    <BookMarked size={16} color={colors.brand} />
                                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: colors.brand, letterSpacing: 0.8, textTransform: 'uppercase' }}>
                                        Quick Revision
                                    </Text>
                                </View>
                                <Text style={{ fontSize: 15, fontFamily: 'Outfit-Regular', color: colors.textPrimary, lineHeight: 22 }}>
                                    {overview.quickSummary}
                                </Text>
                            </View>
                        </View>
                    ) : (
                        <Card style={styles.cardLoading}>
                            <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                                Topic overview unavailable — you can still take the assessment.
                            </Text>
                        </Card>
                    )}

                    {studyCards.length > 0 && (
                        <Button
                            title="Study Flashcards"
                            variant="secondary"
                            icon={<Layers size={16} color={colors.textPrimary} />}
                            fullWidth
                            style={{ marginBottom: spacing.md }}
                            onPress={() => {
                                setStudyIdx(0);
                                setStudyFlipped(false);
                                setPhase(6);
                            }}
                        />
                    )}

                    <View style={styles.buttonRow}>
                        <Button
                            title="Doubt Chat (AI Tutor)"
                            variant="outline"
                            icon={<MessageSquare size={16} color={colors.brand} />}
                            style={{ flex: 1 }}
                            onPress={() => setPhase(3)}
                        />
                        <Button
                            title="Begin Quiz"
                            style={{ flex: 1 }}
                            icon={<Clock size={16} color="#fff" />}
                            onPress={handleStartQuiz}
                        />
                    </View>
                </ScrollView>
            )}

            {/* PHASE 3: Doubt Chat AI Tutor */}
            {phase === 3 && (
                <View
                    style={{ flex: 1 }}
                >
                    <View style={[neuRaised(isDark, 18), { marginHorizontal: spacing.lg, marginBottom: spacing.md, padding: spacing.lg, borderRadius: 24, flexDirection: 'row', alignItems: 'center', gap: spacing.md }]}>
                        <View style={[neuInset(isDark, 12), { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }]}>
                            <Bot size={22} color={colors.brand} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 16, fontFamily: 'Outfit-Bold', color: colors.textPrimary }}>Assessment Tutor</Text>
                            <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: colors.textSecondary }} numberOfLines={2}>
                                Clear doubts before the timer starts
                            </Text>
                        </View>
                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={handleStartQuiz}
                            style={[neuRaised(isDark, 16), { backgroundColor: colors.brand, height: 38, borderRadius: 19, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.xs }]}
                        >
                            <Clock size={14} color="#fff" />
                            <Text style={{ color: '#fff', fontSize: 13, fontFamily: 'Outfit-Bold' }}>Start Quiz</Text>
                        </TouchableOpacity>
                    </View>

                    <ScrollView
                        style={{ flex: 1 }}
                        contentContainerStyle={[
                            { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xl, gap: spacing.md, width: '100%', maxWidth: 1000, alignSelf: 'center' },
                            tutorMessages.length === 0 && { flexGrow: 1, justifyContent: 'center' },
                        ]}
                        ref={chatScrollRef}
                        keyboardShouldPersistTaps="handled"
                    >
                        {tutorMessages.length === 0 && (
                            <View style={[neuRaised(isDark, 16), { padding: spacing.xl, borderRadius: 24, alignItems: 'center', gap: spacing.md, marginBottom: spacing.xl }]}>
                                <View style={[neuInset(isDark, 12), { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs }]}>
                                    <Sparkles size={24} color={colors.brand} />
                                </View>
                                <Text style={{ fontSize: 18, fontFamily: 'Outfit-Bold', color: colors.textPrimary, textAlign: 'center' }}>Clear one doubt before you begin.</Text>
                                <Text style={{ fontSize: 14, fontFamily: 'Outfit-Regular', color: colors.textSecondary, textAlign: 'center', marginBottom: spacing.md }}>
                                    Keep it focused: ask about a concept, a confusing term, or what to revise first.
                                </Text>
                                <View style={{ gap: spacing.sm, width: '100%' }}>
                                    {TUTOR_PROMPTS.map((prompt) => (
                                        <TouchableOpacity
                                            key={prompt}
                                            activeOpacity={0.85}
                                            onPress={() => handleTutorPrompt(prompt)}
                                            style={[neuInset(isDark, 12), { padding: spacing.md, borderRadius: 16, backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)' }]}
                                        >
                                            <Text style={{ fontSize: 14, fontFamily: 'Outfit-Medium', color: colors.textPrimary, textAlign: 'center' }}>{prompt}</Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </View>
                        )}

                        {tutorMessages.map((msg, index) => {
                            const isStudent = msg.sender === 'student';

                            return (
                                <View
                                    key={index}
                                    style={[
                                        { width: '100%', marginVertical: 4 },
                                        isStudent ? { alignItems: 'flex-end' } : { alignItems: 'flex-start' },
                                    ]}
                                >
                                    <View style={[{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }, isStudent && { flexDirection: 'row-reverse' }]}>
                                        <View style={[
                                            neuInset(isDark, 8),
                                            { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: isStudent ? colors.brand : colors.cardBg },
                                        ]}>
                                            {isStudent ? <UserRound size={12} color="#fff" /> : <Bot size={12} color={colors.brand} />}
                                        </View>
                                        <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: colors.textMuted, marginLeft: isStudent ? 0 : 6, marginRight: isStudent ? 6 : 0 }}>
                                            {isStudent ? 'You' : 'Selaura Tutor'}
                                        </Text>
                                    </View>
                                    <View
                                        style={[
                                            isStudent ? neuSilkyRaised(isDark, 12, colors.brand) : neuRaised(isDark, 12),
                                            { padding: spacing.md, borderRadius: 20, maxWidth: '86%' },
                                            isStudent
                                                ? { backgroundColor: colors.brand, borderTopRightRadius: 6 }
                                                : { backgroundColor: colors.cardBg, borderTopLeftRadius: 6 },
                                        ]}
                                    >
                                        <Text style={[{ fontSize: 15, fontFamily: 'Outfit-Regular', lineHeight: 22 }, isStudent ? { color: '#fff' } : { color: colors.textPrimary }]}>
                                            {msg.text}
                                        </Text>
                                    </View>
                                </View>
                            );
                        })}

                        {tutorLoading && (
                            <View style={[{ width: '100%', marginVertical: 4, alignItems: 'flex-start' }]}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                                    <View style={[neuInset(isDark, 8), { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cardBg }]}>
                                        <Bot size={12} color={colors.brand} />
                                    </View>
                                    <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: colors.textMuted, marginLeft: 6 }}>Selaura Tutor</Text>
                                </View>
                                <View style={[neuRaised(isDark, 12), { paddingHorizontal: spacing.md, paddingVertical: 12, borderRadius: 20, borderTopLeftRadius: 6, backgroundColor: colors.cardBg, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }]}>
                                    <ActivityIndicator size="small" color={colors.brand} />
                                    <Text style={{ fontSize: 14, fontFamily: 'Outfit-Medium', color: colors.textSecondary }}>Thinking...</Text>
                                </View>
                            </View>
                        )}
                    </ScrollView>

                    <View style={{ flexDirection: 'row', padding: spacing.md, gap: spacing.sm, alignItems: 'flex-end', backgroundColor: colors.bg, paddingBottom: Math.max(spacing.md, safeBottomPadding) }}>
                        <View style={[neuInset(isDark, 16), { flex: 1, minHeight: 52, maxHeight: 112, borderRadius: 26, backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)', justifyContent: 'center' }]}>
                            <TextInput
                                style={{ minHeight: 52, maxHeight: 104, paddingHorizontal: spacing.lg, paddingVertical: Platform.OS === 'ios' ? 15 : 12, fontSize: 15, fontFamily: 'Outfit-Regular', color: colors.textPrimary }}
                                placeholder="Ask a doubt..."
                                placeholderTextColor={colors.textMuted}
                                value={doubtText}
                                onChangeText={setDoubtText}
                                multiline
                                maxLength={500}
                                returnKeyType="send"
                                onSubmitEditing={handleAskAITutor}
                                blurOnSubmit={false}
                            />
                        </View>
                        <TouchableOpacity
                            activeOpacity={0.85}
                            style={[
                                neuRaised(isDark, 16),
                                { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: tutorCanSend ? colors.brand : colors.textMuted, opacity: tutorCanSend ? 1 : 0.55 },
                            ]}
                            onPress={handleAskAITutor}
                            disabled={!tutorCanSend}
                        >
                            <Send size={20} color="#fff" />
                        </TouchableOpacity>
                    </View>
                </View>
            )}

            {/* PHASE 4: Running Assessment Quiz */}
            {phase === 4 && (
                <View style={{ flex: 1 }}>
                    {/* Floating Sticky Timer Fill */}
                    <View style={[{
                        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
                        marginHorizontal: spacing.lg, marginBottom: spacing.sm, padding: spacing.md,
                        borderColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)', borderWidth: 1
                    }, neuSilkyRaised(isDark, 16)]}>
                        <View style={styles.topCountdown}>
                            <Clock size={16} color={colors.error} />
                            <Text style={[styles.countdownText, { color: colors.error }]}>
                                Time Left: {formatTimer(timeLeft)}
                            </Text>
                        </View>
                        <Button
                            title="Submit Quiz"
                            size="sm"
                            loading={submittingTest}
                            onPress={handleSubmitAssessment}
                        />
                    </View>

                    <ScrollView style={styles.quizScroll} contentContainerStyle={[styles.quizPad, { paddingBottom: safeBottomPadding }]}>
                        {/* Chunked Linked Node Navigator (Max 5 balls per line) */}
                        <View style={{ marginBottom: spacing.lg, alignItems: 'center', paddingVertical: spacing.md }}>
                            {Array.from({ length: Math.ceil(questions.length / 5) }).map((_, chunkIdx) => {
                                const chunk = questions.slice(chunkIdx * 5, chunkIdx * 5 + 5);
                                return (
                                    <View key={chunkIdx} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: chunkIdx < Math.ceil(questions.length / 5) - 1 ? spacing.lg : 0 }}>
                                        {chunk.map((q, idxInChunk) => {
                                            const idx = chunkIdx * 5 + idxInChunk;
                                            const isSelected = idx === currentIdx;
                                            const isAnswered = answers[q.id] !== undefined;

                                            return (
                                                <View key={q.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
                                                    {/* Connector Line (except for the first item in the row) */}
                                                    {idxInChunk > 0 && (
                                                        <View style={{
                                                            width: 24, // perfectly spaced for 5 per screen
                                                            height: 3,
                                                            backgroundColor: isAnswered || idx <= currentIdx ? colors.brand : isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)'
                                                        }} />
                                                    )}

                                                    {/* Ball Node */}
                                                    <TouchableOpacity
                                                        activeOpacity={0.8}
                                                        style={[
                                                            {
                                                                width: isSelected ? 34 : 26,
                                                                height: isSelected ? 34 : 26,
                                                                borderRadius: isSelected ? 17 : 13,
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                                borderWidth: 2,
                                                            },
                                                            isSelected
                                                                ? { ...neuSilkyRaised(isDark, 17, colors.brand), borderColor: colors.brand, backgroundColor: colors.brand }
                                                                : isAnswered
                                                                    ? { borderColor: colors.brand, backgroundColor: colors.brand + '20' }
                                                                    : { borderColor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.1)', backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.02)' }
                                                        ]}
                                                        onPress={() => {
                                                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                                            setCurrentIdx(idx);
                                                        }}
                                                    >
                                                        <Text style={{
                                                            fontSize: isSelected ? 12 : 10,
                                                            fontWeight: isSelected ? '800' : '700',
                                                            color: isSelected ? '#ffffff' : isAnswered ? colors.brand : colors.textMuted
                                                        }}>
                                                            {idx + 1}
                                                        </Text>
                                                    </TouchableOpacity>
                                                </View>
                                            );
                                        })}
                                    </View>
                                );
                            })}
                        </View>

                        {/* Question Card */}
                        <View style={[styles.questionCardMain, neuSilkyRaised(isDark, 20), { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
                            <Text style={[styles.questionTextTitle, { color: colors.textSecondary }]}>
                                Question {currentIdx + 1} of {questions.length}
                            </Text>
                            <Text style={[styles.questionBody, { color: colors.textPrimary }]}>
                                {questions[currentIdx]?.question}
                            </Text>

                            {/* Options List */}
                            <View style={styles.optionsContainer}>
                                {questions[currentIdx]?.options.map((opt, i) => {
                                    const isSelected = answers[questions[currentIdx].id] === opt;
                                    return (
                                        <TouchableOpacity
                                            key={i}
                                            activeOpacity={0.8}
                                            style={[
                                                {
                                                    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
                                                    padding: spacing.lg, borderRadius: borderRadius.lg, borderWidth: 1.5
                                                },
                                                isSelected ? {
                                                    borderColor: colors.brand,
                                                    backgroundColor: isDark ? `${colors.brand}15` : `${colors.brand}10`,
                                                } : {
                                                    borderColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)',
                                                    backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                                                }
                                            ]}
                                            onPress={() => {
                                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                                handleSelectOption(questions[currentIdx].id, opt);
                                            }}
                                        >
                                            <View style={[
                                                { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
                                                isSelected ? { borderColor: colors.brand, backgroundColor: colors.bg } : { borderColor: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.15)' }
                                            ]}>
                                                {isSelected && (
                                                    <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.brand }} />
                                                )}
                                            </View>
                                            <Text
                                                style={[
                                                    { fontSize: 14, flex: 1, lineHeight: 20 },
                                                    { color: colors.textPrimary },
                                                    isSelected && { color: colors.brand, fontWeight: '700' },
                                                ]}
                                            >
                                                {opt}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        </View>

                        {/* Nav Row */}
                        <View style={{ flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl }}>
                            <Button
                                title="Previous"
                                variant="outline"
                                disabled={currentIdx === 0}
                                style={{ flex: 1 }}
                                onPress={() => setCurrentIdx(prev => prev - 1)}
                            />
                            <Button
                                title={currentIdx === questions.length - 1 ? 'Finish & Check' : 'Next'}
                                style={{ flex: 1 }}
                                onPress={() => {
                                    if (currentIdx === questions.length - 1) {
                                        handleSubmitAssessment();
                                    } else {
                                        setCurrentIdx(prev => prev + 1);
                                    }
                                }}
                            />
                        </View>
                    </ScrollView>
                </View>
            )}

            {/* PHASE 5: Results Scorecard view */}
            {phase === 5 && (
                <ScrollView style={styles.scroll} contentContainerStyle={[styles.scrollPad, { paddingBottom: safeBottomPadding }]}>
                    {results && (
                        <Card style={{ ...styles.resultColCard, ...neuSilkyRaised(isDark, 24, colors.brand) }}>
                            <SpeedometerScore
                                percentage={results.percentage}
                                score={results.score}
                                total={results.total}
                                isDark={isDark}
                                colors={colors}
                            />
                        </Card>
                    )}

                    {/*
                    <Text style={[styles.sectionTitleResultReview, { color: colors.textPrimary }]}>Answer Explanations</Text>
                    {questions.map((q, idx) => {
                        const studentAns = answers[q.id];
                        const isCorrect = studentAns === q.correct_answer;

                        return (
                            <View key={q.id} style={[styles.explanationCard, neuSilkyRaised(isDark, 16), { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
                                <Text style={[styles.resultQText, { color: colors.textPrimary }]}>{idx + 1}. {q.question}</Text>
                                <Text style={[styles.ansText, { color: isCorrect ? colors.success : colors.error }]}>
                                    Your Answer: {studentAns || '(Unanswered)'}
                                </Text>
                                {!isCorrect && (
                                    <Text style={[styles.ansTextCorrect, { color: colors.success }]}>
                                        Correct Answer: {q.correct_answer}
                                    </Text>
                                )}
                                {q.explanation && (
                                    <View style={[styles.expBoxBg, { backgroundColor: colors.tertiaryBg }]}>
                                        <Text style={[styles.expHeader, { color: colors.brand }]}>Explanation:</Text>
                                        <Text style={[styles.expBodyText, { color: colors.textSecondary }]}>{q.explanation}</Text>
                                    </View>
                                )}
                            </View>
                        );
                    })}
                    */}

                    <Button
                        title="Return to Class"
                        fullWidth
                        onPress={() => navigation.goBack()}
                        style={{ marginTop: spacing.xl, marginBottom: spacing['3xl'] }}
                    />
                </ScrollView>
            )}

            {/* PHASE 6: Study Flashcards */}
            {phase === 6 && (
                <View style={{ flex: 1 }}>
                    <ScrollView style={styles.scroll} contentContainerStyle={[styles.scrollPad, { paddingBottom: safeBottomPadding }]}>
                        {cardsXpGained && (
                            <View style={[styles.xpSnack, { backgroundColor: colors.success + '15', borderColor: colors.success }]}>
                                <Coins size={16} color={colors.success} />
                                <Text style={[styles.xpSnackText, { color: colors.success }]}>
                                    +40 XP for practicing flashcards!
                                </Text>
                            </View>
                        )}

                        <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: colors.textMuted, textAlign: 'center', marginBottom: spacing.lg, letterSpacing: 0.5, textTransform: 'uppercase' }}>
                            Card {studyIdx + 1} of {studyCards.length}
                        </Text>

                        {studyCards.length > 0 && (
                            <TouchableOpacity
                                activeOpacity={0.95}
                                onPress={() => {
                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                    setStudyFlipped(prev => !prev);
                                }}
                            >
                                <View style={[
                                    neuRaised(isDark, 24),
                                    {
                                        padding: spacing['2xl'],
                                        alignItems: 'center',
                                        minHeight: 260,
                                        justifyContent: 'center',
                                        borderRadius: 32,
                                        borderWidth: 2,
                                        borderColor: studyFlipped ? colors.brand : (isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.02)'),
                                        backgroundColor: isDark ? colors.cardBg : '#ffffff',
                                    }
                                ]}>
                                    {studyFlipped ? (
                                        <>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.lg }}>
                                                <Sparkles size={18} color={colors.brand} />
                                                <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: colors.brand, letterSpacing: 1, textTransform: 'uppercase' }}>Answer</Text>
                                            </View>
                                            <Text style={{ fontSize: 22, fontFamily: 'Outfit-Bold', color: colors.textPrimary, textAlign: 'center', lineHeight: 32 }}>
                                                {studyCards[studyIdx].answer}
                                            </Text>
                                        </>
                                    ) : (
                                        <>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.lg }}>
                                                <Layers size={18} color={colors.brand} />
                                                <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: colors.brand, letterSpacing: 1, textTransform: 'uppercase' }}>Question</Text>
                                            </View>
                                            <Text style={{ fontSize: 20, fontFamily: 'Outfit-Medium', color: colors.textPrimary, textAlign: 'center', lineHeight: 30 }}>
                                                {studyCards[studyIdx].question}
                                            </Text>
                                        </>
                                    )}
                                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Regular', color: colors.textMuted, marginTop: spacing['2xl'] }}>
                                        Tap card to flip
                                    </Text>
                                </View>
                            </TouchableOpacity>
                        )}

                        <View style={{ flexDirection: 'row', gap: spacing.lg, marginTop: spacing.xl }}>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                disabled={studyIdx === 0}
                                onPress={() => { setStudyIdx(prev => prev - 1); setStudyFlipped(false); }}
                                style={[
                                    neuInset(isDark, 16),
                                    { flex: 1, paddingVertical: 16, alignItems: 'center', borderRadius: 20, opacity: studyIdx === 0 ? 0.5 : 1 }
                                ]}
                            >
                                <Text style={{ fontSize: 16, fontFamily: 'Outfit-Bold', color: colors.textPrimary }}>Previous</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => {
                                    if (studyIdx === studyCards.length - 1) {
                                        handleMarkFlashcardsDone();
                                    } else {
                                        setStudyIdx(prev => prev + 1);
                                        setStudyFlipped(false);
                                    }
                                }}
                                style={[
                                    neuRaised(isDark, 16),
                                    { flex: 1, paddingVertical: 16, alignItems: 'center', borderRadius: 20, backgroundColor: colors.brand }
                                ]}
                            >
                                <Text style={{ fontSize: 16, fontFamily: 'Outfit-Bold', color: '#ffffff' }}>
                                    {studyIdx === studyCards.length - 1 ? 'Done' : 'Next'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </ScrollView>

                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => setPhase(2)}
                        style={{ margin: spacing.xl, marginBottom: safeBottomPadding, alignItems: 'center' }}
                    >
                        <Text style={{ fontSize: 15, fontFamily: 'Outfit-Bold', color: colors.textMuted }}>Back to Overview</Text>
                    </TouchableOpacity>
                </View>
            )}

            {/* Rewards Modal */}
            <Modal visible={showRewardModal} transparent animationType="fade">
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalCard, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
                        <View style={[styles.rewardBadge, { backgroundColor: colors.brand + '15' }]}>
                            <Award size={40} color={colors.brand} />
                        </View>
                        <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Rewards Earned!</Text>
                        <Text style={[styles.modalSub, { color: colors.textSecondary }]}>
                            {progressionPayload?.is_first_completion
                                ? 'First time completing this module — bonus unlocked!'
                                : progressionPayload?.improved
                                    ? 'You improved your best score!'
                                    : 'Great effort — keep the momentum going!'}
                        </Text>

                        <View style={styles.rewardList}>
                            {(progressionPayload?.rewards ?? []).map((r, i) => (
                                <View key={i} style={[
                                    styles.rewardRow, neuSilkyRaised(isDark, 16), { backgroundColor: colors.tertiaryBg }]}>
                                    <View style={styles.rewardRowLeft}>
                                        <Flame size={16} color={colors.brand} />
                                        <Text style={[styles.rewardRowLabel, { color: colors.textPrimary }]}>
                                            {REWARD_LABELS[r.action] || r.action}
                                        </Text>
                                    </View>
                                    <View style={styles.rewardRowRight}>
                                        {r.xp > 0 && <Text style={[styles.rewardXp, { color: colors.brand }]}>+{r.xp} XP</Text>}
                                        {r.coins > 0 && <Text style={[styles.rewardCoins, { color: colors.warning }]}>+{r.coins} coins</Text>}
                                    </View>
                                </View>
                            ))}
                        </View>

                        <AnimatedXPClaim
                            targetXP={progressionPayload?.total_xp_earned ?? 0}
                            targetCoins={progressionPayload?.total_coins_earned ?? 0}
                            colors={colors}
                            isDark={isDark}
                        />

                        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: spacing['3xl'], marginBottom: spacing.xl }}>
                            <View style={{ alignItems: 'center' }}>
                                <Text style={{ fontSize: 24, fontWeight: '900', color: '#F97316' }}>{progressionPayload?.stats.current_streak ?? 0}</Text>
                                <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 1 }}>Day Streak</Text>
                            </View>
                            <View style={{ alignItems: 'center' }}>
                                <Text style={{ fontSize: 24, fontWeight: '900', color: colors.textPrimary }}>{progressionPayload?.stats.current_level ?? 0}</Text>
                                <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 1 }}>Level</Text>
                            </View>
                        </View>

                        {(progressionPayload?.achievements_unlocked?.length ?? 0) > 0 && (
                            <View style={styles.achUnlockedList}>
                                {(progressionPayload!.achievements_unlocked ?? []).map((a, i) => (
                                    <View key={i} style={styles.achUnlockedRow}>
                                        <Medal size={16} color={colors.warning} />
                                        <Text style={[styles.achUnlockedText, { color: colors.textPrimary }]}>
                                            Achievement unlocked: {a.name}
                                        </Text>
                                    </View>
                                ))}
                            </View>
                        )}

                        {progressionPayload?.daily_challenge_claimed && (
                            <View style={styles.dailyClaimedRow}>
                                <CheckCircle2 size={16} color={colors.success} />
                                <Text style={[styles.dailyClaimedText, { color: colors.success }]}>
                                    Daily challenge claimed (+80 XP)!
                                </Text>
                            </View>
                        )}

                        <Button
                            title="Awesome!"
                            fullWidth
                            onPress={() => {
                                setShowRewardModal(false);
                                // Navigate to streak celebration if streak increased
                                const newStreak = progressionPayload?.stats?.current_streak ?? 0;
                                if (newStreak > 0 && newStreak > oldStreak) {
                                    navigation.navigate('StreakCelebration', {
                                        oldStreak,
                                        newStreak,
                                        totalXp: progressionPayload?.stats?.total_xp ?? 0,
                                        level: progressionPayload?.stats?.current_level ?? 1,
                                    });
                                }
                            }}
                            style={{ marginTop: spacing.lg }}
                        />
                    </View>
                </View>
            </Modal>
            </View>
        </KeyboardAvoidingView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, overflow: 'hidden' },
    header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, borderBottomWidth: 1 },
    backBtn: { backgroundColor: '#ffffff', width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
    headerTitle: { fontSize: 18, fontWeight: '700', flex: 1 },
    scroll: { flex: 1 },
    scrollPad: { padding: spacing.xl, width: '100%', maxWidth: 1000, alignSelf: 'center' },
    cardLoading: { padding: spacing.xl, alignItems: 'center' },
    emptyText: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
    overviewCards: { gap: spacing.lg, marginBottom: spacing.xl },
    overviewCard: { padding: spacing.xl, borderRadius: 24 },
    overviewCardHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md },
    overviewCardTitle: { fontSize: 18, fontFamily: 'Outfit-Bold', letterSpacing: -0.3 },
    overviewBody: { fontSize: 15, fontFamily: 'Outfit-Regular', lineHeight: 22 },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16 },
    chipText: { fontSize: 14, fontFamily: 'Outfit-Medium' },
    bulletList: { gap: 12 },
    bulletRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
    bullet: { width: 8, height: 8, borderRadius: 4, marginTop: 7 },
    bulletText: { fontSize: 15, fontFamily: 'Outfit-Regular', lineHeight: 22, flex: 1 },
    buttonRow: { flexDirection: 'row', gap: spacing.md },
    chatRoot: { flex: 1 },
    tutorTopPanel: {
        flexDirection: 'row',
        alignItems: 'center',
        marginHorizontal: spacing.lg,
        marginBottom: spacing.md,
        padding: spacing.md,
        borderRadius: borderRadius.lg,
        borderWidth: 1,
        gap: spacing.md,
    },
    tutorAvatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    tutorTopCopy: { flex: 1, minWidth: 0 },
    tutorTitle: { fontSize: 16, fontWeight: '800', marginBottom: 2 },
    tutorSubtitle: { fontSize: 12, lineHeight: 16 },
    tutorStartPill: {
        minWidth: 76,
        height: 38,
        borderRadius: 19,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: spacing.xs,
        paddingHorizontal: spacing.md,
    },
    tutorStartPillText: { color: '#fff', fontSize: 13, fontWeight: '800' },
    chatScroll: { flex: 1 },
    chatScrollPad: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xl, gap: spacing.md, width: '100%', maxWidth: 1000, alignSelf: 'center' },
    chatEmptyPad: { flexGrow: 1, justifyContent: 'center' },
    aiWelcome: { padding: spacing.xl, borderRadius: borderRadius.lg, borderWidth: 1, gap: spacing.md },
    aiWelcomeIcon: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
    welcomeTitle: { fontSize: 19, fontWeight: '800', textAlign: 'center', lineHeight: 25 },
    welcomeText: { fontSize: 13, lineHeight: 19, textAlign: 'center' },
    promptList: { gap: spacing.sm, marginTop: spacing.xs },
    promptChip: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: borderRadius.md, borderWidth: 1 },
    promptText: { fontSize: 13, lineHeight: 18, fontWeight: '600', textAlign: 'center' },
    msgWrapper: { width: '100%', marginVertical: 2 },
    studentMsgAlign: { alignItems: 'flex-end' },
    aiMsgAlign: { alignItems: 'flex-start' },
    messageMetaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.xs, maxWidth: '86%' },
    messageMetaRowStudent: { flexDirection: 'row-reverse' },
    messageAvatar: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
    messageLabel: { fontSize: 11, fontWeight: '700' },
    msgBubble: { paddingHorizontal: spacing.md, paddingVertical: spacing.md, borderRadius: borderRadius.lg, maxWidth: '86%', borderWidth: 1 },
    bubbleText: { fontSize: 14, lineHeight: 21 },
    typingBubble: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        borderRadius: borderRadius.lg,
        borderTopLeftRadius: 6,
        borderWidth: 1,
    },
    typingText: { fontSize: 13, fontWeight: '600' },
    inputBar: { flexDirection: 'row', padding: spacing.md, borderTopWidth: 1, gap: spacing.sm, alignItems: 'center', },
    chatComposer: { flexDirection: 'row', paddingTop: spacing.md, paddingBottom: spacing.sm, paddingHorizontal: spacing.md, borderTopWidth: 1, gap: spacing.sm, alignItems: 'flex-end' },
    inputShell: { flex: 1, minHeight: 44, maxHeight: 112, borderRadius: 22, borderWidth: 1, justifyContent: 'center' },
    tutorInput: { minHeight: 44, maxHeight: 104, paddingHorizontal: spacing.lg, paddingVertical: Platform.OS === 'ios' ? 11 : 8, fontSize: 14, lineHeight: 20 },
    tutorSendBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    chatFooter: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.lg, gap: spacing.md },
    chatFooterText: { flex: 1, fontSize: 11, lineHeight: 15 },
    footerStartButton: { minWidth: 124 },
    floatingStartBtn: { margin: spacing.lg },
    stickyTimerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md, borderBottomWidth: 1 },
    topCountdown: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    countdownText: { fontSize: 14, fontWeight: '700' },
    quizScroll: { flex: 1 },
    quizPad: { padding: spacing.lg, gap: spacing.md, width: '100%', maxWidth: 1000, alignSelf: 'center' },
    gridNavigator: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, padding: spacing.md, borderRadius: borderRadius.md, borderWidth: 1, },
    navIndicatorCell: { width: 34, height: 34, borderRadius: 6, borderWidth: 1, alignItems: 'center', justifyContent: 'center' }, indicatorText: { fontSize: 12, fontWeight: '700' },
    questionCardMain: { padding: spacing.xl, borderRadius: borderRadius.lg, borderWidth: 1, },
    questionTextTitle: { fontSize: 11, fontWeight: '700', marginBottom: spacing.xs },
    questionBody: { fontSize: 15, fontWeight: '600', marginBottom: spacing.xl, lineHeight: 22 },
    optionsContainer: { gap: spacing.md },
    optBtnCol: { padding: spacing.md, borderRadius: borderRadius.md, borderWidth: 1 },
    optBtnText: { fontSize: 13 },
    navBottomRowButtons: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md, },
    resultColCard: { padding: spacing.xl, alignItems: 'center', },
    resultsScoreHero: { fontSize: 32, fontWeight: '800' },
    percentageLabel: { fontSize: 15, marginTop: 4 },
    sectionTitleResultReview: { fontSize: 18, fontWeight: '700', marginVertical: spacing.md },
    explanationCard: { padding: spacing.md, borderRadius: borderRadius.md, borderWidth: 1, marginBottom: spacing.md, gap: spacing.xs, },
    resultQText: { fontSize: 14, fontWeight: '600' },
    ansText: { fontSize: 13, fontWeight: '500' },
    ansTextCorrect: { fontSize: 13, fontWeight: '500' },
    expBoxBg: { padding: spacing.md, borderRadius: borderRadius.sm, marginTop: spacing.sm },
    expHeader: { fontSize: 11, fontWeight: '700', marginBottom: 2 },
    expBodyText: { fontSize: 12 },
    revisionBanner: {
        flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
        padding: spacing.md, borderRadius: borderRadius.md, borderWidth: 1,
        marginBottom: spacing.md,
    },
    revisionText: { fontSize: 13, lineHeight: 18, flex: 1 },
    xpSnack: {
        flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
        padding: spacing.md, borderRadius: borderRadius.md, borderWidth: 1,
        marginBottom: spacing.md,
    },
    xpSnackText: { fontSize: 13, fontWeight: '600', flex: 1 },
    studyProgress: { fontSize: 12, fontWeight: '700', textAlign: 'center', marginBottom: spacing.md },
    flashcardCard: { padding: spacing.xl, alignItems: 'center', minHeight: 220, justifyContent: 'center', borderWidth: 1.5, },
    flashcardHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md, },
    flashcardLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8 },
    flashcardText: { fontSize: 18, fontWeight: '600', textAlign: 'center', lineHeight: 26 },
    flipHint: { fontSize: 11, marginTop: spacing.lg },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
    modalCard: { width: '100%', maxWidth: 420, borderRadius: 24, padding: spacing.xl, borderWidth: 1, },
    rewardBadge: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: spacing.md },
    modalTitle: { fontSize: 20, fontWeight: '800', textAlign: 'center' },
    modalSub: { fontSize: 13, textAlign: 'center', marginTop: 4, marginBottom: spacing.lg, lineHeight: 18 },
    rewardList: { gap: spacing.sm, marginBottom: spacing.lg },
    rewardRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.md, borderRadius: borderRadius.md },
    rewardRowLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    rewardRowLabel: { fontSize: 13, fontWeight: '600' },
    rewardRowRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    rewardXp: { fontSize: 13, fontWeight: '700' },
    rewardCoins: { fontSize: 13, fontWeight: '700' },
    rewardTotalsRow: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: spacing.md, marginBottom: spacing.md },
    rewardTotal: { alignItems: 'center', gap: 2 },
    rewardTotalValue: { fontSize: 18, fontWeight: '800' },
    rewardTotalLabel: { fontSize: 11, fontWeight: '600' },
    achUnlockedList: { gap: spacing.sm, marginBottom: spacing.md },
    achUnlockedRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    achUnlockedText: { fontSize: 13, fontWeight: '600', flex: 1 },
    dailyClaimedRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
    dailyClaimedText: { fontSize: 13, fontWeight: '600', flex: 1 },

    /* Header styles */
    headerBg: {
        marginBottom: spacing.xl,
    },
    headerBackBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'transparent',
        elevation: 2,
    },
    headerTitleText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8 },
    headerAssessmentTitle: { fontSize: 20, fontWeight: '800', letterSpacing: 0.1 },
});
