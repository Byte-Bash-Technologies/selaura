import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
    View, Text, StyleSheet, FlatList, TouchableOpacity, Modal, ScrollView, TextInput, Alert, Platform, Animated, ActivityIndicator, Image, KeyboardAvoidingView, Keyboard, Pressable, LayoutAnimation
} from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme } from '../../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised, neuRaised, neuInset, neuGlassmorphicContainer, neuLiquefiedBead } from '../../../theme/neuTheme';
import { useAuthStore } from '../../../stores/authStore';
import { useUIStore } from '../../../stores/uiStore';
import { assessmentService, classService } from '../../../services/dataService';
import { LoadingView, ErrorView, EmptyView } from '../../../components/ui/StateViews';
import { spacing } from '../../../theme/tokens';
import { useFloatingActionBottom } from '../../../components/ui/NeuTabBar';
import { useResponsiveLayout } from '../../../hooks/useResponsiveLayout';
import { Assessment } from '../../../types';
import { Plus, Play, Sparkle, CaretRight, GearSix, TextAlignLeft, Calendar, Question, X, Trash, DotsThreeVertical, MagnifyingGlass, CheckCircle, Clock, Faders, Target, Trophy } from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SelauraAvatar } from '../../../components/ui/SelauraAvatar';
import { useTypewriter } from '../../../hooks/useTypewriter';

const AssessmentsSkeleton = ({ isDark }: { c?: any; isDark: boolean }) => {
    const { isDesktop } = useResponsiveLayout();
    const opacity = useRef(new Animated.Value(0.45)).current;

    useEffect(() => {
        const anim = Animated.loop(
            Animated.sequence([
                Animated.timing(opacity, { toValue: 0.85, duration: 800, useNativeDriver: Platform.OS !== 'web' }),
                Animated.timing(opacity, { toValue: 0.45, duration: 800, useNativeDriver: Platform.OS !== 'web' }),
            ]),
        );
        anim.start();
        return () => anim.stop();
    }, []);

    const blockColor = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(15, 23, 42, 0.08)';

    const Block = ({ width, height, style, rounded = false }: { width?: number | string; height: number; style?: any; rounded?: boolean }) => (
        <Animated.View
            style={[
                {
                    width,
                    height,
                    borderRadius: rounded ? 999 : 6,
                    backgroundColor: blockColor,
                    opacity,
                },
                style,
            ]}
        />
    );

    const Card = () => (
        <View
            style={[
                styles.assessCardSkeleton,
                {
                    backgroundColor: isDark ? '#141D26' : '#FFFFFF',
                    borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.08)',
                    flex: isDesktop ? 1 : undefined,
                },
            ]}
        >
            {/* Header row */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md }}>
                <Block width={130} height={20} rounded={false} />
                <Block width={75} height={16} rounded={false} />
            </View>

            {/* Title rows */}
            <Block width="80%" height={22} style={{ marginTop: 6, marginBottom: 8 }} />
            <Block width="50%" height={22} style={{ marginBottom: spacing.lg }} />

            {/* Metrics pills */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg }}>
                <Block width={80} height={26} rounded />
                <Block width={70} height={26} rounded />
                <Block width={85} height={26} rounded />
            </View>

            {/* Action button */}
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 4 }}>
                <Block width={110} height={34} style={{ borderRadius: 10 }} />
            </View>
        </View>
    );

    const cards = isDesktop ? [0, 1, 2, 3] : [0, 1, 2];

    return (
        <View style={{ flex: 1 }}>
            <View style={[styles.listContent, isDesktop && styles.listContentDesktop]}>
                {isDesktop ? (
                    <View style={{ gap: spacing.md }}>
                        <View style={{ flexDirection: 'row', gap: spacing.md }}>
                            <Card />
                            <Card />
                        </View>
                        <View style={{ flexDirection: 'row', gap: spacing.md }}>
                            <Card />
                            <Card />
                        </View>
                    </View>
                ) : (
                    cards.map((i) => <Card key={i} />)
                )}
            </View>
        </View>
    );
};

export interface AssessmentsTabProps { classId: string; className?: string; navigation: any; autoGenerate?: boolean; initialWizardData?: { unitId: string; unitName: string; topicName: string } | null; searchQuery?: string; }

export interface AssessmentsTabRef {
    openWizard: () => void;
}

export const AssessmentsTab = React.forwardRef<AssessmentsTabRef, AssessmentsTabProps>(({ classId, className, navigation, autoGenerate, initialWizardData, searchQuery: propSearchQuery }, ref) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const { isDesktop } = useResponsiveLayout();
    const { user } = useAuthStore();
    const { showAlert } = useUIStore();
    const insets = useSafeAreaInsets();
    // List clearance follows the floating pill so the last items stay above
    // the app nav on both gesture and 3-button system navigation.
    const listBottom = useFloatingActionBottom() + spacing.lg;

    const [assessments, setAssessments] = useState<Assessment[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [classTeacherAvatar, setClassTeacherAvatar] = useState<number | null>(null);
    const [showWizard, setShowWizard] = useState(false);
    const [step, setStep] = useState(1);
    const [syllabusTopics, setSyllabusTopics] = useState<{ id: string; name: string; topics: { id: string; name: string }[] }[]>([]);
    const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
    const [selectedUnitName, setSelectedUnitName] = useState<string | null>(null);
    const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
    const [customTopic, setCustomTopic] = useState('');
    const [duration, setDuration] = useState('30');
    const [questionCount, setQuestionCount] = useState('10');
    const [difficulty, setDifficulty] = useState('medium');
    const [aiGenerating, setAiGenerating] = useState(false);

    // Keyboard tracking fix for transparent modals
    const [keyboardPadding, setKeyboardPadding] = useState(0);
    useEffect(() => {
        const showSub = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) => setKeyboardPadding(e.endCoordinates.height));
        const hideSub = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardPadding(0));
        return () => { showSub.remove(); hideSub.remove(); };
    }, []);

    const [generatedAssessment, setGeneratedAssessment] = useState<any>(null);
    const [showEditModal, setShowEditModal] = useState(false);
    const [editingIndex, setEditingIndex] = useState(-1);
    const [editQuestion, setEditQuestion] = useState('');
    const [editOptions, setEditOptions] = useState('');
    const [editAnswer, setEditAnswer] = useState('');
    const [localSearchQuery, setLocalSearchQuery] = useState('');
    const searchQuery = propSearchQuery !== undefined ? propSearchQuery : localSearchQuery;
    const [filterStatus, setFilterStatus] = useState<string>('all');
    const [actionTarget, setActionTarget] = useState<Assessment | null>(null);
    const [showFilter, setShowFilter] = useState(false);
    const [isFocused, setIsFocused] = useState(false);
    const searchInputRef = useRef<TextInput>(null);

    const fadeAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.timing(fadeAnim, {
            toValue: showFilter ? 1 : 0,
            duration: 250,
            useNativeDriver: true,
        }).start();
    }, [showFilter]);

    const toggleFilterAnim = useCallback(() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        LayoutAnimation.configureNext({
            duration: 400,
            create: { type: LayoutAnimation.Types.spring, property: LayoutAnimation.Properties.scaleXY, springDamping: 0.8 },
            update: { type: LayoutAnimation.Types.spring, springDamping: 0.8 },
            delete: { type: LayoutAnimation.Types.spring, property: LayoutAnimation.Properties.opacity, springDamping: 0.8 }
        });
        setShowFilter(prev => !prev);
    }, []);

    const searchPlaceholder = useTypewriter([
        'Search assessments...',
        'Find assignments...',
        'Find quizzes...',
        'Search by title...'
    ], 50, 30, 2000);

    useEffect(() => {
        if (showFilter) {
            setTimeout(() => {
                searchInputRef.current?.focus();
            }, 100);
        }
    }, [showFilter]);

    const openEditModal = (idx: number) => {
        const q = generatedAssessment?.flashcards?.[idx];
        if (!q) return;
        setEditingIndex(idx); setEditQuestion(q.question || q.question_text || '');
        setEditOptions((q.options || []).join('\n')); setEditAnswer(q.answer || q.correct_answer || '');
        setShowEditModal(true);
    };

    const saveEdit = () => {
        if (editingIndex < 0 || !generatedAssessment?.flashcards) return;
        const updated = { ...generatedAssessment };
        const flashcards = [...(updated.flashcards || [])];
        const opts = editOptions.split('\n').map((s: string) => s.trim()).filter(Boolean);
        flashcards[editingIndex] = { ...flashcards[editingIndex], question: editQuestion, options: opts, answer: editAnswer, correct_answer: editAnswer };
        updated.flashcards = flashcards;
        setGeneratedAssessment(updated); setShowEditModal(false); setEditingIndex(-1);
    };

    const isTeacher = user?.role === 'teacher' || user?.role === 'admin' || user?.role === 'institution';

    const loadAssessments = async () => {
        if (!classId) { showAlert('Invalid class', 'error'); setLoading(false); setRefreshing(false); return; }
        try {
            const data = await (isTeacher ? assessmentService.listForTeacher() : assessmentService.listForStudent());
            if (!Array.isArray(data)) return;
            setAssessments(data.filter((a: any) => a.subject_id === classId || a.class_id === classId));
        } catch (err: any) { showAlert(err?.response?.data?.message || 'Failed to load assessments', 'error'); }
        finally { setLoading(false); setRefreshing(false); }
    };

    useFocusEffect(
        useCallback(() => {
            let isActive = true;
            if (isActive) loadAssessments();
            return () => { isActive = false; };
        }, [classId, isTeacher])
    );

    useEffect(() => {
        const role = user?.role === 'teacher' ? 'teacher' : 'student';
        classService.get(classId, role).then((cls: any) => {
            const avatar = cls?.subjects?.teachers?.[0]?.users?.avatar
                || cls?.subjects?.teacher?.avatar
                || cls?.teacher?.avatar
                || (user?.avatar ?? 4);
            setClassTeacherAvatar(avatar);
        }).catch(() => { });
    }, [classId]);

    const openWizard = async () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        navigation.navigate('AssessmentFlow', {
            screen: 'AssessmentSetup',
            params: {
                moduleName: initialWizardData?.topicName || 'Custom Assessment',
                moduleNumber: 'Module Selection'
            }
        });
    };

    React.useImperativeHandle(ref, () => ({
        openWizard
    }));

    useEffect(() => { if (autoGenerate) openWizard(); }, [autoGenerate]);

    const handleNextStep = () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setTimeout(() => setStep(prev => prev + 1), 50); };
    const handlePrevStep = () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setStep(prev => Math.max(1, prev - 1)); };

    const selectTopic = (unitId: string, unitName: string, topicName: string) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setSelectedUnitId(unitId); setSelectedUnitName(unitName); setSelectedTopic(topicName); setCustomTopic('');
    };

    const addCustomTopic = () => {
        const trimmed = customTopic.trim();
        if (!trimmed) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setSelectedUnitId('custom'); setSelectedUnitName('Custom'); setSelectedTopic(trimmed); setCustomTopic('');
    };

    const handleGenerateAIQuestions = async () => {
        if (!selectedTopic) return;
        setAiGenerating(true);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        try {
            const result = await assessmentService.createTopicAssessment({
                subjectId: classId, subjectName: className || classId, unitId: selectedUnitId || 'custom',
                unitName: selectedUnitName || 'Custom', topicName: selectedTopic,
                count: Math.min(Math.max(parseInt(questionCount) || 5, 5), 20), difficulty,
                assessmentName: selectedTopic + ' Assessment',
                durationMinutes: Math.min(Math.max(parseInt(duration) || 30, 5), 180),
            });
            const normalized = {
                id: result?.id || result?.assessment_id || (result as any)?.assessment?.id,
                topic: result?.topic || selectedTopic,
                flashcards: result?.flashcards || result?.questions || (result as any)?.assessment?.flashcards || [],
                question_count: result?.question_count || result?.questions?.length || (result as any)?.assessment?.question_count || 0,
                duration_minutes: result?.duration_minutes || parseInt(duration),
                assessment_name: result?.assessment_name || result?.title || (selectedTopic + ' Assessment'),
            };
            setGeneratedAssessment(normalized); setStep(3);
        } catch (err: any) {
            console.log('Generate assessment error:', err?.response?.data || err);
            const msg = err?.response?.data?.message || err?.response?.data?.error || err?.message || 'Generation failed';

            // Fallback for QA testing if API rate limit or credit issue
            if (err?.response?.status === 429 || String(msg).toLowerCase().includes('limit') || String(msg).toLowerCase().includes('credit') || String(msg).toLowerCase().includes('quota')) {
                showAlert('API limit reached. Using mock data to unblock testing.', 'info');
                setGeneratedAssessment({
                    id: 'mock-assessment-' + Date.now(),
                    topic: selectedTopic,
                    flashcards: [
                        { id: 'mq1', question: `What is a key concept of ${selectedTopic}?`, options: ['Concept A', 'Concept B', 'Concept C', 'Concept D'], answer: 'Concept A', correct_answer: 'Concept A' },
                        { id: 'mq2', question: `Explain the fundamental principle of ${selectedTopic}.`, options: ['True', 'False'], answer: 'True', correct_answer: 'True' }
                    ],
                    question_count: 2,
                    duration_minutes: parseInt(duration) || 30,
                    assessment_name: selectedTopic + ' Assessment (Mock)',
                });
                setStep(3);
            } else {
                showAlert(typeof msg === 'string' ? msg : JSON.stringify(msg), 'error');
            }
        }
        finally { setAiGenerating(false); }
    };
    const flatListRef = useRef<FlatList>(null);

    const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 40 }).current;
    const onViewableItemsChanged = useRef(({ viewableItems }: any) => {
        if (!isTeacher && viewableItems.length > 0) {
            const topItem = viewableItems[0].item;
            const isCompleted = !!topItem.progress?.completed || !!topItem.completed || topItem.status === 'closed';

            setFilterStatus((prev: string) => {
                if (isCompleted && prev !== 'completed') return 'completed';
                if (!isCompleted && prev === 'completed') return 'pending';
                return prev;
            });
        }
    }).current;

    const handleFinishWizard = async () => {
        if (!generatedAssessment?.id) return;
        try {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            await assessmentService.approveAll(generatedAssessment.id);
            await assessmentService.schedule(generatedAssessment.id, 'all');
            showAlert('Assessment created, published, and notifications sent!', 'success');
            setShowWizard(false); setStep(1); setSelectedTopic(null); setGeneratedAssessment(null); loadAssessments();
        } catch (err: any) { showAlert(err?.response?.data?.message || 'Publish failed', 'error'); }
    };

    const filtered = assessments.filter(a => {
        const matchesSearch = !searchQuery || (a.title || a.topic_name || '').toLowerCase().includes(searchQuery.toLowerCase()) || a.topic?.toLowerCase().includes(searchQuery.toLowerCase());
        let matchesFilter = true;
        if (isTeacher) {
            matchesFilter = filterStatus === 'all' || a.status === filterStatus;
        }
        return matchesSearch && matchesFilter;
    }).sort((a, b) => {
        const aCompleted = isTeacher ? (a.status === 'closed' ? 1 : 0) : ((a.progress?.completed || a.completed || a.status === 'closed') ? 1 : 0);
        const bCompleted = isTeacher ? (b.status === 'closed' ? 1 : 0) : ((b.progress?.completed || b.completed || b.status === 'closed') ? 1 : 0);
        if (aCompleted !== bCompleted) return aCompleted - bCompleted; // Sent to bottom
        return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime(); // Newest first
    });

    const statusColors: Record<string, string> = { draft: '#94A3B8', published: '#10B981', closed: '#EF4444' };
    const statusBacking: Record<string, string> = { draft: 'rgba(148,163,184,0.12)', published: 'rgba(16,185,129,0.12)', closed: 'rgba(239,68,68,0.12)' };

    const handleDeleteAssessment = (item: Assessment) => {
        setActionTarget(null);
        const name = item.title || item.topic_name || item.topic || 'Assessment';
        Alert.alert('Delete Assessment', 'Delete "' + name + '"? This cannot be undone.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: async () => { try { await assessmentService.delete(item.id); showAlert('Assessment deleted', 'success'); loadAssessments(); } catch { showAlert('Failed to delete', 'error'); } } },
        ]);
    };

    const handleToggleStatus = async (item: Assessment) => {
        setActionTarget(null);
        const newStatus = item.status === 'published' ? 'closed' : 'published';
        try { await assessmentService.toggleStatus(item.id, newStatus); showAlert('Assessment ' + newStatus, 'success'); loadAssessments(); } catch { showAlert('Failed to update status', 'error'); }
    };

    const handleDuplicate = async (item: Assessment) => {
        setActionTarget(null);
        try { await assessmentService.duplicate(item.id); showAlert('Assessment duplicated', 'success'); loadAssessments(); } catch { showAlert('Failed to duplicate', 'error'); }
    };

    const getCardTheme = (themeC: ReturnType<typeof useNeuColors>, isDark: boolean) => ({
        bg: isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF',
        border: isDark ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.07)',
        accent: themeC.primary,
        text: isDark ? 'rgba(255,255,255,0.75)' : '#475569',
        pillBg: isDark ? 'rgba(0,0,0,0.25)' : '#F1F5F9',
        checkBg: themeC.primary,
    });

    const renderHighlightedText = (text: string, highlight: string, baseStyle: any) => {
        if (!highlight.trim() || !text) return <Text style={baseStyle} numberOfLines={2}>{text}</Text>;
        const regex = new RegExp(`(${highlight})`, 'gi');
        const parts = text.split(regex);
        return (
            <Text style={baseStyle} numberOfLines={2}>
                {parts.map((part, index) =>
                    regex.test(part) ? (
                        <Text key={index} style={{ fontWeight: '800', color: '#F59E0B' }}>{part}</Text>
                    ) : (
                        <Text key={index}>{part}</Text>
                    )
                )}
            </Text>
        );
    };

    const renderAssessmentCard = ({ item, index }: { item: Assessment, index: number }) => {
        const studentCount = item._count?.responses ?? 0;
        const isCompleted = isTeacher ? item.status === 'closed' : (!!item.progress?.completed || !!item.completed || item.status === 'closed');

        let showCompletedHeader = false;
        if (!isTeacher && isCompleted && !isDesktop) {
            const previousItem = index > 0 ? filtered[index - 1] : null;
            const wasPreviousCompleted = previousItem ? (!!previousItem.progress?.completed || !!previousItem.completed || previousItem.status === 'closed') : false;
            if (!wasPreviousCompleted) showCompletedHeader = true;
        }

        const cTheme = getCardTheme(c, isDark);

        const durationText = `${item.duration_minutes || 30} Mins`;

        return (
            <View style={isDesktop ? styles.cardCell : undefined}>
                {showCompletedHeader && (
                    <View style={{ alignItems: 'center', marginVertical: spacing.lg, paddingBottom: spacing.sm }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                            <View style={{ height: 1, flex: 1, backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)' }} />
                            <Text style={{ fontFamily: 'Outfit-Bold', fontSize: 13, color: isDark ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.4)', textTransform: 'uppercase', letterSpacing: 1 }}>
                                Completed
                            </Text>
                            <View style={{ height: 1, flex: 1, backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)' }} />
                        </View>
                    </View>
                )}
                <TouchableOpacity
                    activeOpacity={0.9}
                    style={[
                        neuSilkyRaised(isDark, 24),
                        {
                            padding: spacing.xl,
                            marginBottom: spacing.lg,
                            backgroundColor: !isTeacher && isCompleted ? (isDark ? 'rgba(16, 185, 129, 0.05)' : '#F0FDF4') : c.cardBg,
                            borderWidth: 1,
                            borderColor: !isTeacher && isCompleted ? '#10B981' : (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)')
                        }
                    ]}
                    onPress={() => {
                        if (isTeacher) {
                            navigation.navigate('TeacherAnalytics', { assessmentId: item.id });
                        } else {
                            navigation.navigate('StudentAssessmentFlow', { assessmentId: item.id });
                        }
                    }}
                >
                    {/* Header Row */}
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: isDark ? 'rgba(139, 92, 246, 0.12)' : 'rgba(139, 92, 246, 0.08)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, gap: 4 }}>
                            <Target size={12} color="#8B5CF6" weight="bold" />
                            <Text style={{ fontSize: 10, fontFamily: 'Outfit-Bold', textTransform: 'uppercase', color: '#8B5CF6' }}>Module Assessment</Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                            <Text style={{ fontSize: 11, fontFamily: 'Outfit-Medium', color: c.secondary }}>
                                {item.created_at ? new Date(item.created_at).toLocaleDateString() : 'Just now'}
                            </Text>
                            {isTeacher && (
                                <TouchableOpacity
                                    accessibilityLabel="Options"
                                    onPress={(e) => { e.stopPropagation(); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setActionTarget(item); }}
                                    hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                                >
                                    <DotsThreeVertical size={20} color={c.secondary} weight="bold" />
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>

                    {/* Title */}
                    {renderHighlightedText(item.title || item.topic_name || item.topic || 'Untitled Assessment', searchQuery, [styles.assessTitle, { color: c.onSurface, fontSize: 18, lineHeight: 24, marginBottom: spacing.lg }])}

                    {/* Metrics Row */}
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, gap: 4, backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.03)' }}>
                            <Clock size={12} color={isDark ? 'rgba(255,255,255,0.6)' : cTheme.text} weight="fill" />
                            <Text style={{ fontSize: 11, fontWeight: '700', color: isDark ? 'rgba(255,255,255,0.8)' : '#475569' }}>
                                {durationText}
                            </Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, gap: 4, backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.03)' }}>
                            <Sparkle size={12} color={isDark ? 'rgba(255,255,255,0.6)' : cTheme.text} weight="fill" />
                            <Text style={{ fontSize: 11, fontWeight: '700', color: isDark ? 'rgba(255,255,255,0.8)' : '#475569' }}>
                                {item.question_count || (item.flashcards || []).length || 0} Questions
                            </Text>
                        </View>
                        {item.scheduled_at && (
                            <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, gap: 4, backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.03)' }}>
                                <Calendar size={12} color={isDark ? 'rgba(255,255,255,0.6)' : '#64748B'} />
                                <Text style={{ fontSize: 11, fontWeight: '700', color: isDark ? 'rgba(255,255,255,0.8)' : '#475569' }}>
                                    {new Date(item.scheduled_at).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })}
                                </Text>
                            </View>
                        )}
                    </View>

                    {/* Bottom Action Row */}
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        {isTeacher ? (
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: item.status === 'published' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(148, 163, 184, 0.1)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 }}>
                                <Text style={{ fontSize: 10, fontWeight: '800', color: item.status === 'published' ? '#10B981' : c.secondary, textTransform: 'uppercase' }}>
                                    {item.status || 'draft'}
                                </Text>
                            </View>
                        ) : isCompleted ? (
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <Trophy size={16} color="#F59E0B" weight="fill" />
                                <Text style={{ fontSize: 13, fontWeight: '700', color: '#F59E0B' }}>Completed</Text>
                            </View>
                        ) : (
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <Sparkle size={16} color={c.primary} weight="fill" />
                                <Text style={{ fontSize: 13, fontWeight: '700', color: c.primary }}>AI Ready</Text>
                            </View>
                        )}

                        {isTeacher ? (
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={(e) => { e.stopPropagation(); navigation.navigate('TeacherAnalytics', { assessmentId: item.id }); }}
                                style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, gap: 6 }}
                            >
                                <GearSix size={14} color={c.onSurface} weight="bold" />
                                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: c.onSurface }}>Analytics</Text>
                            </TouchableOpacity>
                        ) : (
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={(e) => { e.stopPropagation(); navigation.navigate('StudentAssessmentFlow', { assessmentId: item.id }); }}
                                style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: cTheme.checkBg, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, gap: 6 }}
                            >
                                <Play size={14} color="#fff" weight="fill" />
                                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: '#fff' }}>
                                    {isCompleted ? 'Review' : studentCount > 0 ? 'Resume' : 'Start Quiz'}
                                </Text>
                            </TouchableOpacity>
                        )}
                    </View>
                </TouchableOpacity>
            </View>
        );
    };

    const hasActiveFilters = filterStatus !== 'all';

    const activeColor = isDark ? '#4DB6AC' : '#1E8C81';

    return (
        <View style={styles.container}>

            {loading && filtered.length === 0 ? (
                <AssessmentsSkeleton c={c} isDark={isDark} />
            ) : (
                <FlatList ref={flatListRef} data={filtered} key={isDesktop ? 'desktop' : 'mobile'} numColumns={isDesktop ? 2 : 1} columnWrapperStyle={isDesktop ? styles.column : undefined} keyExtractor={item => item.id} renderItem={renderAssessmentCard}
                    scrollEnabled={!isDesktop}
                    refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadAssessments(); }}
                    contentContainerStyle={[styles.listContent, isDesktop ? styles.listContentDesktop : { paddingBottom: listBottom }]}
                    onViewableItemsChanged={onViewableItemsChanged}
                    viewabilityConfig={viewabilityConfig}
                    onScrollToIndexFailed={info => {
                        const wait = new Promise(resolve => setTimeout(resolve, 500));
                        wait.then(() => {
                            flatListRef.current?.scrollToIndex({ index: info.index, animated: true });
                        });
                    }}
                    ListEmptyComponent={<EmptyView title={searchQuery || filterStatus !== 'all' ? "No Matches" : "Empty Assessments"} message={isTeacher ? "Create AI-powered assessments from your syllabus topics" : "Check back later for assessments"} />}
                />
            )}



            <Modal visible={!!actionTarget} transparent animationType="fade">
                <TouchableOpacity style={[StyleSheet.absoluteFill]} activeOpacity={1} onPress={() => setActionTarget(null)}>
                    <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
                    <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)' }]} />
                </TouchableOpacity>
                <View style={styles.modalOverlay} pointerEvents="box-none">
                    <View style={[styles.actionSheet, neuRaised(isDark, 24), { backgroundColor: c.surface, paddingBottom: Math.max(insets.bottom, spacing.xl) }]}>
                        {actionTarget && (
                            <View style={{ gap: spacing.md }}>
                                <TouchableOpacity style={[styles.sheetOptionBtn, neuInset(isDark, 12), { backgroundColor: c.surface }]} onPress={() => handleToggleStatus(actionTarget)}>
                                    <Text style={[styles.sheetOptionText, { color: c.onSurface }]}>
                                        {actionTarget.status === 'published' ? 'Close Assessment' : 'Publish Assessment'}
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity style={[styles.sheetOptionBtn, neuInset(isDark, 12), { backgroundColor: c.surface }]} onPress={() => handleDuplicate(actionTarget)}>
                                    <Text style={[styles.sheetOptionText, { color: c.onSurface }]}>Duplicate</Text>
                                </TouchableOpacity>

                                <TouchableOpacity style={[styles.sheetOptionBtn, neuSilkyRaised(isDark, 12), { backgroundColor: 'rgba(239, 68, 68, 0.08)' }]} onPress={() => handleDeleteAssessment(actionTarget)}>
                                    <Text style={[styles.sheetOptionText, { color: '#EF4444' }]}>Delete Assessment</Text>
                                </TouchableOpacity>

                                <TouchableOpacity onPress={() => setActionTarget(null)} style={[styles.actionSheetCancelContainer, neuSilkyRaised(isDark, 12), { backgroundColor: c.surface }]}>
                                    <Text style={[styles.actionSheetCancelText, { color: c.onSurface }]}>Cancel</Text>
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>
                </View>
            </Modal>



            <Modal visible={aiGenerating} transparent animationType="fade">
                <View style={[StyleSheet.absoluteFill]}>
                    <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
                    <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)' }]} />
                </View>
                <View style={[styles.modalOverlay, { justifyContent: 'center' }]} pointerEvents="box-none">
                    <View style={[styles.loadingSheet, neuRaised(isDark, 20), { backgroundColor: c.surface }]}>
                        <ActivityIndicator size="large" color={c.primary} />
                        <Text style={{ fontSize: 16, fontWeight: '700', color: c.onSurface, marginTop: spacing.lg }}>AI is Generating...</Text>
                        <Text style={{ fontSize: 13, color: c.secondary, marginTop: spacing.sm, textAlign: 'center' }}>Creating assessment questions{'\n'}from your topic selection</Text>
                    </View>
                </View>
            </Modal>

            <Modal visible={showEditModal} transparent animationType="fade">
                <TouchableOpacity style={[StyleSheet.absoluteFill]} activeOpacity={1} onPress={() => setShowEditModal(false)}>
                    <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
                    <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)' }]} />
                </TouchableOpacity>
                <View style={styles.modalOverlay} pointerEvents="box-none">
                    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ width: '100%', flex: 1, justifyContent: 'flex-end' }}>
                        <TouchableOpacity activeOpacity={1} onPress={() => { }} style={[styles.wizardSheet, neuRaised(isDark, 24), { borderBottomLeftRadius: 0, borderBottomRightRadius: 0, paddingBottom: Math.max(insets.bottom, spacing.xl) + (Platform.OS === 'android' ? keyboardPadding : 0), backgroundColor: c.surface }]}>
                            <View style={styles.wizardHeader}><Text style={[styles.modalTitle, { color: c.onSurface }]}>Edit Question Details</Text><TouchableOpacity onPress={() => setShowEditModal(false)}><X size={20} color={c.secondary} /></TouchableOpacity></View>
                            <ScrollView style={{ marginBottom: spacing.md }} showsVerticalScrollIndicator={false}>
                                <Text style={[styles.fieldLabel, { color: c.onSurface }]}>Question Text</Text>
                                <View style={[styles.searchBox, neuInset(isDark, 14), { backgroundColor: c.surface, marginBottom: spacing.md, borderWidth: 0 }]}>
                                    <TextInput style={{ color: c.onSurface, fontSize: 13, paddingVertical: spacing.xs }} value={editQuestion} onChangeText={setEditQuestion} />
                                </View>

                                <Text style={[styles.fieldLabel, { color: c.onSurface }]}>Options (one choice per line)</Text>
                                <View style={[styles.searchBox, neuInset(isDark, 14), { backgroundColor: c.surface, marginBottom: spacing.md, minHeight: 80, alignItems: 'flex-start', borderWidth: 0 }]}>
                                    <TextInput style={{ color: c.onSurface, fontSize: 13, paddingVertical: spacing.sm, minHeight: 80, textAlignVertical: 'top', width: '100%' }} value={editOptions} onChangeText={setEditOptions} multiline numberOfLines={4} />
                                </View>

                                <Text style={[styles.fieldLabel, { color: c.onSurface }]}>Exact Correct Option Answer</Text>
                                <View style={[styles.searchBox, neuInset(isDark, 14), { backgroundColor: c.surface, marginBottom: spacing.md, borderWidth: 0 }]}>
                                    <TextInput style={{ color: c.onSurface, fontSize: 13, paddingVertical: 0 }} value={editAnswer} onChangeText={setEditAnswer} />
                                </View>

                                <TouchableOpacity activeOpacity={0.8} onPress={saveEdit} style={[styles.actionBtn, neuSilkyRaised(isDark, 12), { backgroundColor: c.primary, marginTop: spacing.md }]}>
                                    <Text style={{ fontSize: 13, fontWeight: '800', color: '#fff' }}>Save Snippet</Text>
                                </TouchableOpacity>
                            </ScrollView>
                        </TouchableOpacity>
                    </KeyboardAvoidingView>
                </View>
            </Modal>
        </View >
    );
});

const styles = StyleSheet.create({
    container: { flex: 1, overflow: 'hidden' },
    listContent: {
        padding: spacing.md,
        paddingBottom: 120,
        width: '100%',
    },
    listContentDesktop: {
        paddingHorizontal: 0,
        paddingTop: spacing.xs,
        paddingBottom: spacing.lg,
        maxWidth: '100%',
        alignSelf: 'stretch',
    },
    column: { gap: spacing.md },
    cardCell: { flex: 1, minWidth: 0 },
    assessCardSkeleton: {
        padding: spacing.xl,
        borderRadius: 20,
        borderWidth: 1,
        marginBottom: spacing.lg,
    },
    assessCard: {
        padding: spacing.md,
        borderRadius: 20,
        marginBottom: spacing.md,
    },
    tweetCard: {
        paddingHorizontal: spacing.xl,
        paddingVertical: spacing.lg,
        borderBottomWidth: 1,
    },
    tweetRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
    },
    avatarWrap: {
        marginRight: spacing.md,
    },
    tweetMain: {
        flex: 1,
    },
    tweetHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 2,
    },
    tweetHeaderMain: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
        marginRight: 8,
    },
    displayName: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
        flexShrink: 1,
    },
    tweetHandle: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
        marginLeft: 4,
        flexShrink: 1,
    },
    tweetDot: {
        fontSize: 13,
        marginHorizontal: 4,
    },
    tweetTime: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
        flexShrink: 0,
    },
    typeBadge: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 6,
        marginRight: 6,
    },
    typeBadgeText: {
        fontSize: 10,
        fontFamily: 'Outfit-Bold',
        textTransform: 'uppercase',
    },
    optionsDot: {
        width: 24,
        height: 24,
        alignItems: 'flex-end',
        justifyContent: 'center',
    },
    tweetActionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 10,
        gap: 4,
    },
    tweetStartBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 10,
        gap: 4,
    },
    statusBadgeIndicator: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
        marginLeft: 'auto',
    },
    optionsBtn: {
        height: 28,
        width: 28,
        alignItems: 'flex-end',
        justifyContent: 'center',
    },
    assessTitle: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    assessPill: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 99,
        gap: 5,
    },
    assessCheckCircle: {
        width: 14,
        height: 14,
        borderRadius: 7,
        alignItems: 'center',
        justifyContent: 'center',
    },
    subPill: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
        gap: 4,
    },
    cardActionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 10,
        gap: 4,
    },
    cardActionBtnCircle: {
        width: 28,
        height: 28,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    metaRow: {
        flexDirection: 'row',
        gap: spacing.md,
        marginTop: spacing.sm,
        alignItems: 'center',
    },
    metaItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    metaText: {
        fontSize: 11,
        fontFamily: 'Outfit-Medium',
    },
    dateMeta: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginTop: 6,
    },
    cardActionsRow: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        marginTop: spacing.md,
    },
    analyticsBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 10,
        gap: 4,
    },
    btnText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
    },
    startBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 12,
        gap: 4,
    },
    startBtnText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        color: '#fff',
    },
    headerFilters: {
        paddingHorizontal: spacing.md,
        paddingTop: spacing.md,
        paddingBottom: spacing.sm,
    },
    searchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.md,
        height: 40,
        borderRadius: 14,
        borderWidth: 1,
    },
    filterChip: {
        paddingHorizontal: 14,
        paddingVertical: 6,
        borderRadius: 10,
    },
    modalOverlay: {
        flex: 1,
        justifyContent: 'flex-end',
    },
    actionSheet: {
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: spacing.xl,
        paddingBottom: Platform.OS === 'ios' ? 36 : spacing.xl,
    },
    sheetOptionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: spacing.lg,
        paddingHorizontal: spacing.md,
        borderRadius: 12,
    },
    sheetOptionText: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    actionSheetCancelContainer: {
        alignItems: 'center',
        paddingVertical: spacing.lg,
        borderRadius: 12,
        backgroundColor: 'rgba(255,255,255,0.04)',
    },
    actionSheetCancelText: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    wizardSheet: {
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: spacing.xl,
        paddingBottom: Platform.OS === 'ios' ? 36 : spacing.xl,
        maxHeight: '95%',
        flexShrink: 1,
    },
    modalTitle: {
        fontSize: 16,
        fontFamily: 'Outfit-Bold',
        flex: 1,
    },
    wizardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.lg,
    },
    stepDesc: {
        fontSize: 12,
        lineHeight: 18,
        marginBottom: spacing.md,
        fontFamily: 'Outfit-Medium',
    },
    unitLabel: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
        marginBottom: spacing.xs,
    },
    topicCloud: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.xs,
    },
    topicChip: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 10,
    },
    topicChipText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
    },
    customTopicRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        marginTop: spacing.md,
    },
    confirmTextPill: {
        borderWidth: 1,
        borderRadius: 14,
        padding: spacing.md,
        marginTop: spacing.md,
        gap: 3,
    },
    selectedLabel: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
    },
    actionBtn: {
        marginTop: spacing.xl,
        paddingVertical: 12,
        borderRadius: 12,
        alignItems: 'center',
    },
    fieldLabel: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
        marginBottom: spacing.xs,
        marginTop: 4,
    },
    wizardNavRow: {
        flexDirection: 'row',
        gap: spacing.md,
        marginTop: spacing.xl,
    },
    cancelBtn: {
        flex: 1,
        alignItems: 'center',
        paddingVertical: 12,
        borderRadius: 12,
    },
    submitBtn: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 12,
        borderRadius: 12,
        flexDirection: 'row',
    },
    qPreviewCard: {
        borderWidth: 1,
        borderRadius: 14,
        padding: spacing.md,
        marginBottom: spacing.sm,
    },
    qCardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
    },
    loadingSheet: {
        marginHorizontal: spacing.xl,
        padding: spacing['2xl'],
        borderRadius: 20,
        alignItems: 'center',
    },
});
