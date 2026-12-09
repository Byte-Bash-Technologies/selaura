import React, { useState, useCallback, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, KeyboardAvoidingView, Platform, ActivityIndicator, ImageBackground, Keyboard, Modal } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { ArrowLeft, Play, CheckCircle, Warning, Clock, TerminalWindow, Info, Code as CodeIcon, Bug, Gear, ArrowUUpLeft, ArrowUUpRight, Trophy } from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised, neuInset } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import { dsaService, DsaProblem, DsaSubmission, RunCodeResult, SubmitCodeResult } from '../services/dsa';
import { codingContestsService, ContestRunResult, ContestSubmitResult } from '../services/contests';
import * as Haptics from 'expo-haptics';
import { LoadingView } from '../../components/ui/StateViews';
import CodeEditor, { CodeEditorRef } from '../../components/ui/CodeEditor';
import { useEditorStore } from '../../stores/editorStore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsWebWide } from '../../hooks/useIsWebWide';
import { CODING_TABS, CodingTab } from '../constants';
import { SectionNav } from '../../components/nav/SectionNav';
import { openCodingSection } from '../utils';

export const ProblemScreen = ({ navigation, route }: { navigation: any, route: any }) => {
    const { problemId, courseSlug, contestId, contestTitle, contestPoints, contestDeadlineAt } = route.params;
    const isContest = !!contestId;
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const insets = useSafeAreaInsets();
    const isWebWide = useIsWebWide();

    const [problem, setProblem] = useState<DsaProblem | null>(null);
    const [sourceCode, setSourceCode] = useState('');
    const [activeTab, setActiveTab] = useState<'problem' | 'code' | 'output'>('problem');
    const [loading, setLoading] = useState(true);
    const editorRef = useRef<CodeEditorRef>(null);

    const [languageId, setLanguageId] = useState<string | null>(null);
    const editorLanguage = courseSlug === 'python-dsa' 
        ? 'python' 
        : courseSlug === 'javascript-dsa' 
            ? 'javascript' 
            : 'java';

    const [running, setRunning] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [runResult, setRunResult] = useState<RunCodeResult | ContestRunResult | null>(null);
    const [submitResult, setSubmitResult] = useState<SubmitCodeResult | ContestSubmitResult | null>(null);
    const [langPoints, setLangPoints] = useState<number | null>(null);
    const [submissions, setSubmissions] = useState<DsaSubmission[]>([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const contestSolved =
        isContest &&
        !!submitResult &&
        ((submitResult as ContestSubmitResult).status === 'accepted' ||
            !!(submitResult as ContestSubmitResult).already_solved);
    const hasCompleted = isContest
        ? contestSolved
        : submissions.some((s) => s.status === 'accepted');
    const [now, setNow] = useState(Date.now());
    const contestRemaining = contestDeadlineAt
        ? Math.max(0, Math.floor((new Date(contestDeadlineAt).getTime() - now) / 1000))
        : null;
    const contestExpired = isContest && contestRemaining !== null && contestRemaining <= 0;

    const { runButtonSize, setRunButtonSize, editorTheme, setEditorTheme, toolbarSymbols, setToolbarSymbols, toolbarRows, setToolbarRows, fontSize, setFontSize, fontFamily: editorFontFamily, setFontFamily: setEditorFontFamily, wordWrap, setWordWrap } = useEditorStore();
    const [showSettings, setShowSettings] = useState(false);
    const [settingsView, setSettingsView] = useState<'main' | 'quick-actions'>('main');
    const [showProblemOverlay, setShowProblemOverlay] = useState(false);

    const fetchHistory = useCallback(async () => {
        if (isContest) {
            setSubmissions([]);
            return;
        }
        try {
            setHistoryLoading(true);
            const hist = await dsaService.getProblemSubmissions(problemId);
            setSubmissions(Array.isArray(hist) ? hist : []);
        } catch (e) {
            console.error('Failed to fetch submission history', e);
        } finally {
            setHistoryLoading(false);
        }
    }, [problemId, isContest]);

    const fetchData = useCallback(async () => {
        try {
            // Problem + languages are independent — fetch together so the
            // header/description paints without waiting for the waterfall.
            // listLanguages is cached (5min TTL) after the first call.
            const [prob, langs] = await Promise.all([
                dsaService.getProblem(problemId),
                dsaService.listLanguages().catch(() => []),
            ]);
            setProblem(prob);

            const targetSlug = courseSlug === 'python-dsa'
                ? 'python'
                : courseSlug === 'javascript-dsa'
                    ? 'javascript'
                    : 'java';
            const lang = (langs as any[]).find(l => l.slug === targetSlug);
            const resolvedLanguageId = lang?.id ?? null;
            if (resolvedLanguageId) setLanguageId(resolvedLanguageId);

            if (resolvedLanguageId) {
                try {
                    const langContent = await dsaService.getLanguageContent(problemId, resolvedLanguageId);
                    setLangPoints(langContent.points ?? null);
                    let starter = langContent.starter_code || '';
                    try {
                        if (starter.startsWith('"') && starter.endsWith('"')) {
                            const parsed = JSON.parse(starter);
                            if (typeof parsed === 'string') starter = parsed;
                        }

                        if ((starter.includes('\\n') || starter.includes('\\t')) && !starter.includes('\n')) {
                            starter = JSON.parse(`"${starter.replace(/"/g, '\\"')}"`);
                        }
                    } catch (e) {
                        starter = starter.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
                    }

                    setSourceCode(starter);
                } catch (e) { }
            }
        } catch (error) {
            console.error('Error fetching problem details', error);
        } finally {
            setLoading(false);
        }
        // Load history in parallel — determines if problem was completed once
        fetchHistory();
    }, [problemId, courseSlug, isContest, fetchHistory]);

    useEffect(() => { fetchData(); }, [fetchData]);

    useEffect(() => {
        if (!isContest) return;
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, [isContest]);

    // Refresh history whenever the screen regains focus (e.g. after solving elsewhere)
    useFocusEffect(
        useCallback(() => {
            fetchHistory();
        }, [fetchHistory])
    );

    const [keyboardHeight, setKeyboardHeight] = useState(0);
    useEffect(() => {
        const showSub = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) => setKeyboardHeight(e.endCoordinates.height));
        const hideSub = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardHeight(0));
        return () => { showSub.remove(); hideSub.remove(); };
    }, []);

    const handleRun = async () => {
        if (!sourceCode.trim() || !languageId || contestExpired) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setRunning(true);
        setActiveTab('output');
        setRunResult(null);
        setSubmitResult(null);
        try {
            const res = isContest
                ? await codingContestsService.run(contestId, problemId, { language_id: languageId, source_code: sourceCode })
                : await dsaService.runCode(problemId, { language_id: languageId, source_code: sourceCode });
            setRunResult(res as any);
            if (res.passed === res.total) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        } catch (e) {
            console.error(e);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        } finally {
            setRunning(false);
        }
    };

    const handleSubmit = async () => {
        if (!sourceCode.trim() || !languageId || contestExpired) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setSubmitting(true);
        setActiveTab('output');
        setRunResult(null);
        setSubmitResult(null);
        try {
            const res = isContest
                ? await codingContestsService.submit(contestId, problemId, { language_id: languageId, source_code: sourceCode })
                : await dsaService.submitCode(problemId, { language_id: languageId, source_code: sourceCode });
            setSubmitResult(res as any);
            if (res.status === 'accepted') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            // Refresh history so a first-time solve immediately shows the history section
            if (!isContest) fetchHistory();
        } catch (e) {
            console.error(e);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        } finally {
            setSubmitting(false);
        }
    };

    const getSubmissionMeta = (status: string) => {
        switch (status) {
            case 'accepted':
                return { label: 'Accepted', color: c.success };
            case 'wrong_answer':
                return { label: 'Wrong Answer', color: c.error };
            case 'compile_error':
                return { label: 'Compile Error', color: c.error };
            case 'runtime_error':
                return { label: 'Runtime Error', color: c.error };
            case 'time_limit_exceeded':
                return { label: 'Time Limit Exceeded', color: '#F59E0B' };
            default:
                return { label: status.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase()), color: c.secondary };
        }
    };

    const formatSubmissionDate = (iso: string) => {
        try {
            const d = new Date(iso);
            return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        } catch {
            return iso;
        }
    };

    const renderSubmissionHistory = () => {
        if (isContest || !hasCompleted) return null;
        return (
            <View style={{ width: '100%', marginTop: spacing.xl, gap: spacing.md }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Clock size={16} color={c.secondary} weight="bold" />
                    <Text style={{ fontFamily: 'Outfit-Bold', fontSize: 15, color: c.onSurface }}>
                        Submission History ({submissions.length})
                    </Text>
                </View>
                {historyLoading ? (
                    <View style={{ alignItems: 'center', paddingVertical: 16 }}>
                        <ActivityIndicator size="small" color={c.primary} />
                    </View>
                ) : (
                    submissions.map((s) => {
                        const meta = getSubmissionMeta(s.status);
                        return (
                            <View
                                key={s.id}
                                style={[neuInset(isDark, 12), { padding: spacing.md, borderWidth: 1, borderColor: meta.color, width: '100%' }]}
                            >
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                                        {s.status === 'accepted' ? (
                                            <CheckCircle size={16} color={meta.color} weight="fill" />
                                        ) : (
                                            <Warning size={16} color={meta.color} weight="fill" />
                                        )}
                                        <Text style={{ fontFamily: 'Outfit-Bold', fontSize: 13, color: meta.color }}>
                                            {meta.label}
                                        </Text>
                                    </View>
                                    <Text style={{ fontFamily: 'Outfit-Bold', fontSize: 12, color: c.primary }}>
                                        {s.score} pts
                                    </Text>
                                </View>
                                <Text style={{ fontSize: 12, fontFamily: 'Outfit-Regular', color: c.secondary }}>
                                    Passed {s.passed_test_cases}/{s.total_test_cases} · {formatSubmissionDate(s.submitted_at)}
                                </Text>
                            </View>
                        );
                    })
                )}
            </View>
        );
    };

    if (loading || !problem) return <LoadingView message="Loading problem..." />;

    const renderProblemDetails = () => (
        <>
            {isContest ? (
                <View
                    style={[
                        neuInset(isDark, 14),
                        {
                            padding: spacing.md,
                            marginBottom: spacing.xl,
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: spacing.md,
                            borderWidth: 1,
                            borderColor: contestExpired ? c.error : c.primary,
                        },
                    ]}
                >
                    <Trophy size={20} color={contestExpired ? c.error : c.primary} weight="fill" />
                    <View style={{ flex: 1 }}>
                        <Text
                            style={{
                                fontFamily: 'Outfit-Bold',
                                fontSize: 13,
                                color: c.onSurface,
                            }}
                            numberOfLines={1}
                        >
                            {contestTitle ?? 'Contest problem'}
                        </Text>
                        <Text
                            style={{
                                fontFamily: 'Outfit-Regular',
                                fontSize: 12,
                                color: c.onSurfaceVariant,
                            }}
                        >
                            {contestPoints ?? problem.points} contest points
                            {contestRemaining !== null
                                ? ` · ${contestExpired ? 'Time is up' : `${Math.floor(contestRemaining / 60)}m ${String(contestRemaining % 60).padStart(2, '0')}s left`}`
                                : ''}
                        </Text>
                    </View>
                </View>
            ) : null}
            <Text style={{ fontSize: 16, fontFamily: 'Outfit-Bold', color: c.onSurface, marginBottom: spacing.md }}>Problem Statement</Text>
            <Text style={{ fontSize: 15, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, lineHeight: 24, marginBottom: spacing.xl }}>
                {problem.problem_statement}
            </Text>

            {problem.short_description && (
                <View style={{ marginBottom: spacing.xl }}>
                    <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: c.onSurface, marginBottom: spacing.xs }}>Description</Text>
                    <Text style={{ fontSize: 14, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, lineHeight: 22 }}>
                        {problem.short_description}
                    </Text>
                </View>
            )}

            {problem.input_format && (
                <View style={{ marginBottom: spacing.xl }}>
                    <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: c.onSurface, marginBottom: spacing.xs }}>Input Format</Text>
                    <Text style={{ fontSize: 14, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant }}>{problem.input_format}</Text>
                </View>
            )}
            {problem.output_format && (
                <View style={{ marginBottom: spacing.xl }}>
                    <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: c.onSurface, marginBottom: spacing.xs }}>Output Format</Text>
                    <Text style={{ fontSize: 14, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant }}>{problem.output_format}</Text>
                </View>
            )}

            {(problem.dsa_problem_examples || []).map((ex, idx) => (
                <View key={ex.id} style={[neuInset(isDark, 16), { padding: spacing.lg, marginBottom: spacing.md }]}>
                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: c.secondary, marginBottom: 8 }}>Example {idx + 1}</Text>
                    <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: c.onSurface, marginBottom: 2 }}>Input:</Text>
                    <Text style={{ fontSize: 14, fontFamily: 'monospace', color: c.primary, marginBottom: 12 }}>{ex.input || 'None'}</Text>

                    <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: c.onSurface, marginBottom: 2 }}>Expected Output:</Text>
                    <Text style={{ fontSize: 14, fontFamily: 'monospace', color: c.success }}>{ex.expected_output}</Text>
                </View>
            ))}
        </>
    );

    const renderOutputContent = () => (
        <>
            {running || submitting ? (
                <View style={{ alignItems: 'center', paddingVertical: 40, gap: 16 }}>
                    <ActivityIndicator size="large" color={c.primary} />
                    <Text style={{ fontFamily: 'Outfit-Bold', color: c.secondary }}>
                        {running ? 'Running custom tests...' : 'Evaluating against hidden tests...'}
                    </Text>
                </View>
            ) : runResult ? (
                <View style={{ gap: spacing.md }}>
                    <Text style={{ fontFamily: 'Outfit-Bold', fontSize: 18, color: runResult.passed === runResult.total ? c.success : c.error }}>
                        {runResult.passed === runResult.total ? 'Accepted (Sample Tests)' : 'Wrong Answer'}
                    </Text>
                    <Text style={{ fontFamily: 'Outfit-Regular', color: c.secondary }}>
                        Passed {runResult.passed} out of {runResult.total} sample test cases.
                    </Text>
                    {(runResult.results || []).map((r, i) => (
                        <View key={i} style={[neuInset(isDark, 12), { padding: spacing.md, borderColor: r.passed ? c.success : c.error, borderWidth: 1 }]}>
                            <Text style={{ fontFamily: 'Outfit-Bold', color: c.onSurface, marginBottom: 8 }}>Test Case {i + 1} {r.passed ? '(Passed)' : '(Failed)'}</Text>
                            <Text style={{ fontSize: 12, color: c.secondary }}>Expected: {r.expected}</Text>
                            <Text style={{ fontSize: 12, color: c.secondary, marginBottom: r.stderr ? 8 : 0 }}>Actual: {r.actual || '<empty>'}</Text>
                            {r.stderr && <Text style={{ fontSize: 12, color: c.error, fontFamily: 'monospace' }}>Error: {r.stderr}</Text>}
                        </View>
                    ))}
                    {renderSubmissionHistory()}
                </View>
            ) : submitResult ? (
                <View style={{ gap: spacing.md, alignItems: 'center', paddingTop: 20 }}>
                    <View style={[neuInset(isDark, 40), { width: 80, height: 80, alignItems: 'center', justifyContent: 'center' }]}>
                        {submitResult.status === 'accepted' ? (
                            <CheckCircle size={40} color={c.success} weight="fill" />
                        ) : submitResult.status === 'compile_error' ? (
                            <TerminalWindow size={40} color={c.error} weight="fill" />
                        ) : submitResult.status === 'time_limit_exceeded' ? (
                            <Clock size={40} color={'#F59E0B'} weight="fill" />
                        ) : submitResult.status === 'wrong_answer' ? (
                            <Bug size={40} color={c.error} weight="fill" />
                        ) : (
                            <Warning size={40} color={c.error} weight="fill" />
                        )}
                    </View>
                    <Text style={{ fontFamily: 'Outfit-Bold', fontSize: 24, textAlign: 'center', color: submitResult.status === 'accepted' ? c.success : c.error, textTransform: 'capitalize' }}>
                        {submitResult.status.replace(/_/g, ' ')}
                    </Text>
                    <Text style={{ fontFamily: 'Outfit-Regular', textAlign: 'center', color: c.secondary }}>
                        Passed {submitResult.passed_test_cases} / {submitResult.total_test_cases} hidden test cases
                    </Text>
                    {submitResult.failed_test_cases && submitResult.failed_test_cases.length > 0 && (
                        <View style={{ width: '100%', marginTop: 12, gap: spacing.md }}>
                            <Text style={{ fontFamily: 'Outfit-Bold', fontSize: 15, color: c.error, alignSelf: 'flex-start' }}>
                                Failed Test Cases ({submitResult.failed_test_cases.length})
                            </Text>
                            {submitResult.failed_test_cases.map((tc, i) => (
                                <View key={i} style={[neuInset(isDark, 12), { padding: spacing.md, borderColor: c.error, borderWidth: 1, alignItems: 'flex-start', width: '100%' }]}>
                                    <Text style={{ fontFamily: 'Outfit-Bold', color: c.onSurface, marginBottom: 8 }}>
                                        Test Case {i + 1}{tc.is_hidden ? ' (Hidden)' : ''}
                                    </Text>
                                    <Text style={{ fontSize: 12, color: c.secondary }}>
                                        Input: {tc.input || 'None'}
                                    </Text>
                                    <Text style={{ fontSize: 12, color: c.secondary }}>
                                        Expected: {tc.expected || '<empty>'}
                                    </Text>
                                    <Text style={{ fontSize: 12, color: c.secondary, marginBottom: tc.stderr ? 8 : 0 }}>
                                        Actual: {tc.actual === undefined || tc.actual === null ? '<empty>' : tc.actual}
                                    </Text>
                                    {tc.stderr && <Text style={{ fontSize: 12, color: c.error, fontFamily: 'monospace' }}>Error: {tc.stderr}</Text>}
                                </View>
                            ))}
                        </View>
                    )}
                    {isContest && (submitResult as ContestSubmitResult).contest_id ? (
                        (() => {
                            const res = submitResult as ContestSubmitResult;
                            if (res.status !== 'accepted') return null;
                            if (res.already_solved || res.contest_points_awarded <= 0) {
                                return (
                                    <View style={[neuSilkyRaised(isDark, 12), { paddingHorizontal: spacing.md, paddingVertical: spacing.xs, backgroundColor: 'rgba(59, 130, 246, 0.10)' }]}>
                                        <Text style={{ fontFamily: 'Outfit-Bold', color: c.primary, textAlign: 'center' }}>
                                            Already solved — no additional points. Total: {res.contest_total_score} pts ({res.contest_solved_count} solved)
                                        </Text>
                                    </View>
                                );
                            }
                            return (
                                <View style={[neuSilkyRaised(isDark, 12), { paddingHorizontal: spacing.md, paddingVertical: spacing.xs, backgroundColor: 'rgba(52, 211, 153, 0.1)' }]}>
                                    <Text style={{ fontFamily: 'Outfit-Bold', color: c.success, textAlign: 'center' }}>
                                        +{res.contest_points_awarded} contest points! Total: {res.contest_total_score} pts · {res.contest_solved_count} solved
                                    </Text>
                                </View>
                            );
                        })()
                    ) : (submitResult as SubmitCodeResult).is_first_solve ? (
                        <View style={[neuSilkyRaised(isDark, 12), { paddingHorizontal: spacing.md, paddingVertical: spacing.xs, backgroundColor: 'rgba(52, 211, 153, 0.1)' }]}>
                            <Text style={{ fontFamily: 'Outfit-Bold', color: c.success }}>+{(submitResult as SubmitCodeResult).points_earned} Points Earned!</Text>
                        </View>
                    ) : null}
                    {submitResult.error_message && (
                        <View style={[neuInset(isDark, 12), { padding: spacing.md, width: '100%', marginTop: 20 }]}>
                            <Text style={{ fontFamily: 'monospace', color: c.error, fontSize: 12 }}>{submitResult.error_message}</Text>
                        </View>
                    )}
                    {renderSubmissionHistory()}
                </View>
            ) : hasCompleted || historyLoading || submissions.length > 0 ? (
                <View style={{ gap: spacing.md }}>
                    {historyLoading && submissions.length === 0 ? (
                        <View style={{ alignItems: 'center', paddingVertical: 40, gap: 16 }}>
                            <ActivityIndicator size="small" color={c.primary} />
                            <Text style={{ fontFamily: 'Outfit-Regular', color: c.secondary }}>Loading submission history...</Text>
                        </View>
                    ) : (
                        <>
                            {renderSubmissionHistory()}
                            <Text style={{ fontFamily: 'Outfit-Regular', color: c.secondary, textAlign: 'center', marginTop: 8 }}>
                                Run or Submit again to test new changes.
                            </Text>
                        </>
                    )}
                </View>
            ) : (
                <View style={{ alignItems: 'center', paddingVertical: 40, gap: 16 }}>
                    <Info size={40} color={c.secondary} />
                    <Text style={{ fontFamily: 'Outfit-Regular', color: c.secondary }}>Run or Submit your code to see output here.</Text>
                </View>
            )}
        </>
    );

    const goBack = () => {
        if (navigation.canGoBack?.()) {
            navigation.goBack();
        } else {
            openCodingSection(navigation, 'problems');
        }
    };

    if (isWebWide) {
        const languageLabel = editorLanguage === 'python' ? 'Python 3' : editorLanguage === 'javascript' ? 'Node.js' : 'Java 17';

        return (
            <View style={[styles.desktopShell, { backgroundColor: isDark ? c.bg : '#F0F9F8' }]}>
                <StatusBar style={isDark ? 'light' : 'dark'} />
                <View style={styles.desktopBody}>
                    <SectionNav
                        items={CODING_TABS}
                        activeKey="problems"
                        onSelect={(key) => openCodingSection(navigation, key as CodingTab)}
                    />

                    <View style={styles.desktopMain}>
                        <View style={styles.desktopContent}>
                            {/* Page header */}
                            <View style={styles.desktopHeader}>
                                <TouchableOpacity
                                    accessibilityRole="button"
                                    accessibilityLabel="Go back"
                                    activeOpacity={0.7}
                                    onPress={goBack}
                                    style={[styles.desktopBackBtn, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant }]}
                                >
                                    <ArrowLeft size={18} color={c.onSurface} weight="bold" />
                                </TouchableOpacity>

                                <View style={{ flex: 1, minWidth: 0 }}>
                                    <Text style={[styles.desktopBreadcrumb, { color: c.onSurfaceVariant }]}>
                                        {isContest ? `CONTEST / ${problem.difficulty.toUpperCase()}` : `PROBLEMS / ${problem.difficulty.toUpperCase()}`}
                                    </Text>
                                    <View style={styles.desktopTitleRow}>
                                        <Text style={[styles.desktopTitle, { color: c.onSurface }]} numberOfLines={1}>
                                            {problem.title}
                                        </Text>
                                        <View style={[styles.desktopPointsPill, { backgroundColor: isDark ? 'rgba(77,182,172,0.16)' : '#D1FAE5' }]}>
                                            <Text style={[styles.desktopPointsText, { color: c.primary }]}>
                                                {isContest ? (contestPoints ?? problem.points) : (langPoints ?? problem.points)} PT
                                            </Text>
                                        </View>
                                        {hasCompleted && (
                                            <View style={[styles.desktopSolvedPill, { backgroundColor: isDark ? 'rgba(16,185,129,0.16)' : '#D1FAE5' }]}>
                                                <CheckCircle size={13} color={c.success} weight="fill" />
                                                <Text style={[styles.desktopSolvedText, { color: c.success }]}>Solved</Text>
                                            </View>
                                        )}
                                    </View>
                                </View>
                            </View>

                            {/* Split workspace */}
                            <View style={styles.desktopWorkspace}>
                                {/* Statement */}
                                <View style={[styles.desktopCard, styles.desktopStatementCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant }]}>
                                    <View style={[styles.desktopCardHeader, { borderBottomColor: c.outlineVariant }]}>
                                        <Info size={16} color={c.primary} weight="bold" />
                                        <Text style={[styles.desktopCardTitle, { color: c.onSurface }]}>Problem Statement</Text>
                                    </View>
                                    <ScrollView
                                        contentContainerStyle={styles.desktopStatementContent}
                                        showsVerticalScrollIndicator={false}
                                    >
                                        {renderProblemDetails()}
                                    </ScrollView>
                                </View>

                                {/* Editor + output */}
                                <View style={[styles.desktopCard, styles.desktopEditorCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant }]}>
                                    <View style={[styles.desktopCardHeader, { borderBottomColor: c.outlineVariant }]}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
                                            <CodeIcon size={16} color={c.primary} weight="bold" />
                                            <Text style={[styles.desktopCardTitle, { color: c.onSurface }]}>Code</Text>
                                            <View style={[styles.desktopLangPill, { backgroundColor: isDark ? c.surfaceContainer : '#F1F5F9' }]}>
                                                <Text style={[styles.desktopLangText, { color: c.onSurfaceVariant }]}>{languageLabel}</Text>
                                            </View>
                                        </View>
                                        <TouchableOpacity
                                            accessibilityRole="button"
                                            accessibilityLabel="Editor settings"
                                            activeOpacity={0.7}
                                            onPress={() => navigation.navigate('EditorSettings' as never, { language: editorLanguage } as never)}
                                            style={[styles.desktopIconBtn, { borderColor: c.outlineVariant, backgroundColor: isDark ? c.bg : '#F8FAFC' }]}
                                        >
                                            <Gear size={16} color={c.onSurfaceVariant} weight="bold" />
                                        </TouchableOpacity>
                                    </View>

                                    <View style={styles.desktopEditorBody}>
                                        <CodeEditor ref={editorRef}
                                            value={sourceCode}
                                            onChangeText={setSourceCode}
                                            language={editorLanguage}
                                            isDark={isDark}
                                            fontSize={fontSize}
                                            fontFamily={editorFontFamily}
                                            wordWrap={wordWrap}
                                            showMinimap={false}
                                            style={{ flex: 1 }}
                                            markers={
                                                submitResult?.error_message
                                                    ? [{
                                                        startLineNumber: 1,
                                                        startColumn: 1,
                                                        endLineNumber: 1,
                                                        endColumn: 100,
                                                        message: submitResult.error_message,
                                                        severity: 'error',
                                                    }]
                                                    : []
                                            }
                                        />
                                    </View>

                                    <View style={[styles.desktopOutput, { borderTopColor: c.outlineVariant, backgroundColor: isDark ? c.bg : '#F8FAFC' }]}>
                                        <View style={styles.desktopOutputHeader}>
                                            <Text style={[styles.desktopOutputTitle, { color: c.onSurface }]}>Output</Text>
                                            {running || submitting ? (
                                                <ActivityIndicator size="small" color={c.primary} />
                                            ) : runResult ? (
                                                <Text style={[styles.desktopOutputStatus, { color: runResult.passed === runResult.total ? c.success : c.error }]}>
                                                    {runResult.passed === runResult.total ? 'Accepted' : 'Wrong Answer'}
                                                </Text>
                                            ) : submitResult ? (
                                                <Text style={[styles.desktopOutputStatus, { color: submitResult.status === 'accepted' ? c.success : c.error }]}>
                                                    {submitResult.status.replace(/_/g, ' ')}
                                                </Text>
                                            ) : null}
                                        </View>
                                        <ScrollView
                                            style={styles.desktopOutputScroll}
                                            contentContainerStyle={styles.desktopOutputContent}
                                            showsVerticalScrollIndicator={false}
                                        >
                                            {renderOutputContent()}
                                        </ScrollView>
                                    </View>

                                    <View style={[styles.desktopActionBar, { borderTopColor: c.outlineVariant, backgroundColor: isDark ? c.surface : '#FFFFFF' }]}>
                                        <TouchableOpacity
                                            accessibilityRole="button"
                                            accessibilityLabel="Undo"
                                            onPress={() => editorRef.current?.undo()}
                                            style={[styles.desktopIconAction, { borderColor: c.outlineVariant, backgroundColor: isDark ? c.bg : '#F8FAFC' }]}
                                        >
                                            <ArrowUUpLeft size={17} color={c.onSurfaceVariant} weight="bold" />
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            accessibilityRole="button"
                                            accessibilityLabel="Redo"
                                            onPress={() => editorRef.current?.redo()}
                                            style={[styles.desktopIconAction, { borderColor: c.outlineVariant, backgroundColor: isDark ? c.bg : '#F8FAFC' }]}
                                        >
                                            <ArrowUUpRight size={17} color={c.onSurfaceVariant} weight="bold" />
                                        </TouchableOpacity>

                                        <View style={{ flex: 1 }} />

                                        <TouchableOpacity
                                            accessibilityRole="button"
                                            accessibilityLabel="Run code"
                                            activeOpacity={0.8}
                                            onPress={handleRun}
                                            disabled={running || submitting || contestExpired}
                                            style={[styles.desktopRunBtn, { borderColor: c.primary, backgroundColor: isDark ? 'transparent' : '#FFFFFF' }]}
                                        >
                                            {running ? <ActivityIndicator size="small" color={c.primary} /> : <Play size={15} color={c.primary} weight="fill" />}
                                            <Text style={[styles.desktopRunText, { color: c.primary }]}>Run</Text>
                                        </TouchableOpacity>

                                        <TouchableOpacity
                                            accessibilityRole="button"
                                            accessibilityLabel="Submit code"
                                            activeOpacity={0.8}
                                            onPress={handleSubmit}
                                            disabled={running || submitting || contestExpired}
                                            style={[styles.desktopSubmitBtn, { backgroundColor: c.primary }]}
                                        >
                                            {submitting ? <ActivityIndicator size="small" color="#FFFFFF" /> : <CheckCircle size={15} color="#FFFFFF" weight="fill" />}
                                            <Text style={styles.desktopSubmitText}>Submit</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            </View>
                        </View>
                    </View>
                </View>
            </View>
        );
    }

    return (
        <View style={[styles.container, { backgroundColor: c.bg, paddingBottom: Platform.OS === 'ios' ? keyboardHeight : 0 }]}>
            <StatusBar style={isDark ? "light" : "dark"} backgroundColor="transparent" translucent={true} />

            {/* Header — same as course list screen (CourseScreen) */}
            {keyboardHeight === 0 && (
                <ImageBackground
                    source={require('../../../assets/header-bg.png')}
                    style={{
                        height: 135 + insets.top,
                        paddingTop: insets.top + 32,
                        paddingHorizontal: spacing.xl,
                        borderBottomLeftRadius: 24,
                        borderBottomRightRadius: 24,
                        overflow: 'hidden',
                        backgroundColor: isDark ? c.surface : c.primary,
                    }}
                    imageStyle={{
                        borderBottomLeftRadius: 24,
                        borderBottomRightRadius: 24,
                        transform: [{ scale: 1.25 }],
                        opacity: isDark ? 0.15 : 1,
                    }}
                    resizeMode="cover"
                >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                        <TouchableOpacity
                            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); navigation.goBack(); }}
                            style={[neuSilkyRaised(isDark, 22), { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: isDark ? c.surface : '#fff' }]}
                        >
                            <ArrowLeft size={20} color={c.onSurface} weight="bold" />
                        </TouchableOpacity>
                        <View style={{ flex: 1, height: 48, justifyContent: 'center' }}>
                            <Text style={{ fontSize: 24, fontFamily: 'Outfit-Bold', color: isDark ? c.onSurface : '#ffffff', letterSpacing: -0.5 }} numberOfLines={1}>{isContest ? (contestTitle ?? problem.title) : problem.title}</Text>
                            <Text style={{ fontSize: 13, fontFamily: 'Outfit-Regular', color: isDark ? c.secondary : 'rgba(255,255,255,0.9)', marginTop: 2, textTransform: 'uppercase', letterSpacing: 1 }}>{isContest ? `CONTEST · ${contestPoints ?? problem.points} PTS · ${contestExpired ? 'TIME UP' : `${Math.floor((contestRemaining ?? 0) / 60)}M ${String((contestRemaining ?? 0) % 60).padStart(2, '0')}S LEFT`}` : `${problem.difficulty} · ${langPoints ?? problem.points} PT`}</Text>
                        </View>
                    </View>
                </ImageBackground>
            )}

            {/* Tabs */}
            {keyboardHeight === 0 && (
                <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm, backgroundColor: c.bg }}>
                    <View style={[neuInset(isDark, 100), { flexDirection: 'row', padding: 4, borderRadius: 100 }]}>
                        {(['problem', 'code', 'output'] as const).map((t) => {
                            const active = activeTab === t;
                            return (
                                <TouchableOpacity
                                    key={t}
                                    activeOpacity={0.8}
                                    onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setActiveTab(t); }}
                                    style={[
                                        active ? neuSilkyRaised(isDark, 100) : {},
                                        { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 100, backgroundColor: active ? (isDark ? c.surface : '#fff') : 'transparent' }
                                    ]}
                                >
                                    <Text style={{ fontSize: 13, fontFamily: active ? 'Outfit-Bold' : 'Outfit-Medium', color: active ? c.primary : c.secondary, textTransform: 'capitalize' }}>
                                        {t}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </View>
            )}

            {/* Content Area */}
            <View style={{ flex: 1, backgroundColor: c.bg }}>
                {activeTab === 'problem' && (
                    <ScrollView contentContainerStyle={{ padding: spacing.xl, paddingBottom: 40, width: '100%', maxWidth: 1120, alignSelf: 'center' }}>
                        {renderProblemDetails()}
                    </ScrollView>
                )}

                <View style={{ flex: 1, position: 'relative', display: activeTab === 'code' ? 'flex' : 'none' }}>
                    {/* Code Area Top Bar */}
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.lg, paddingVertical: 10, backgroundColor: isDark ? c.surface : '#F8FAFC', borderBottomWidth: 1, borderColor: c.outlineVariant }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <CodeIcon size={16} color={c.primary} weight="bold" />
                                <Text style={{ fontFamily: 'Outfit-Bold', color: c.onSurface, fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                                    {editorLanguage === 'python' ? 'Python 3' : editorLanguage === 'javascript' ? 'Node.js' : 'Java 17'}
                                </Text>
                            </View>
                            
                        </View>

                        <CodeEditor ref={editorRef}
                            value={sourceCode}
                            onChangeText={setSourceCode}
                            language={editorLanguage}
                            isDark={isDark}
                            fontSize={fontSize}
                            fontFamily={editorFontFamily}
                            wordWrap={wordWrap}
                            showMinimap={false}
                            style={{ flex: 1 }}
                            markers={
                                submitResult?.error_message
                                    ? [{
                                        startLineNumber: 1,
                                        startColumn: 1,
                                        endLineNumber: 1,
                                        endColumn: 100,
                                        message: submitResult.error_message,
                                        severity: 'error',
                                    }]
                                    : []
                            }
                        />
                        
      <Modal 
        visible={showSettings} 
        animationType="slide" 
        transparent 
        onRequestClose={() => { setShowSettings(false); setSettingsView('main'); }}
      >
         <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
            <View style={{ backgroundColor: isDark ? c.surface : '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: '85%' }}>
                
                {settingsView === 'main' ? (
                    <>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                            <Text style={{ color: c.onSurface, fontSize: 18, fontFamily: 'Outfit-Bold' }}>Code Editor Settings</Text>
                            <TouchableOpacity onPress={() => { setShowSettings(false); setSettingsView('main'); }} style={{ padding: 4, backgroundColor: isDark ? c.bg : '#F1F5F9', borderRadius: 100, width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}>
                                <Text style={{ color: c.secondary, fontSize: 18, fontWeight: 'bold' }}>×</Text>
                            </TouchableOpacity>
                        </View>
                        
                        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
                            
                            {/* Font Size */}
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                                <Text style={{ color: c.secondary, fontSize: 14, fontFamily: 'Outfit-Bold' }}>Font Size</Text>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: isDark ? c.bg : '#F8FAFC', borderRadius: 8, padding: 4 }}>
                                    <TouchableOpacity onPress={() => setFontSize(Math.max(10, fontSize - 1))} style={{ paddingHorizontal: 12, paddingVertical: 6 }}>
                                        <Text style={{ color: c.primary, fontSize: 18, fontWeight: 'bold' }}>-</Text>
                                    </TouchableOpacity>
                                    <Text style={{ color: c.onSurface, fontSize: 14, minWidth: 20, textAlign: 'center', fontFamily: 'Outfit-Bold' }}>{fontSize}</Text>
                                    <TouchableOpacity onPress={() => setFontSize(Math.min(24, fontSize + 1))} style={{ paddingHorizontal: 12, paddingVertical: 6 }}>
                                        <Text style={{ color: c.primary, fontSize: 18, fontWeight: 'bold' }}>+</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>

                            {/* Font Styles */}
                            <View style={{ marginBottom: 24 }}>
                                <Text style={{ color: c.secondary, fontSize: 14, fontFamily: 'Outfit-Bold', marginBottom: 12 }}>Font Styles</Text>
                                <View style={{ flexDirection: 'row', gap: 8 }}>
                                    {['monospace', 'Courier New', 'JetBrains Mono Bold'].map((font) => (
                                        <TouchableOpacity 
                                            key={font} 
                                            onPress={() => setEditorFontFamily(font)}
                                            style={{ flex: 1, paddingVertical: 10, alignItems: 'center', backgroundColor: editorFontFamily === font ? c.primary : (isDark ? c.bg : '#F8FAFC'), borderRadius: 8 }}
                                        >
                                            <Text style={{ color: editorFontFamily === font ? '#FFF' : c.primary, fontSize: 12, fontFamily: 'Outfit-Bold' }}>{font.split(' ')[0]}</Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </View>

                            {/* Editor Themes */}
                            <View style={{ marginBottom: 24 }}>
                                <Text style={{ color: c.secondary, fontSize: 14, fontFamily: 'Outfit-Bold', marginBottom: 12 }}>Editor Themes (HackerRank)</Text>
                                <View style={{ flexDirection: 'row', gap: 8 }}>
                                    {[
                                        { id: 'vs', label: 'Light' },
                                        { id: 'vs-dark', label: 'Dark' },
                                        { id: 'hc-black', label: 'HC Black' }
                                    ].map((t) => (
                                        <TouchableOpacity 
                                            key={t.id} 
                                            onPress={() => setEditorTheme(t.id as any)}
                                            style={{ flex: 1, paddingVertical: 10, alignItems: 'center', backgroundColor: editorTheme === t.id ? c.primary : (isDark ? c.bg : '#F8FAFC'), borderRadius: 8 }}
                                        >
                                            <Text style={{ color: editorTheme === t.id ? '#FFF' : c.primary, fontSize: 13, fontFamily: 'Outfit-Bold' }}>{t.label}</Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </View>

                            {/* Word Wrap */}
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                                <Text style={{ color: c.secondary, fontSize: 14, fontFamily: 'Outfit-Bold' }}>Word Wrap</Text>
                                <TouchableOpacity onPress={() => setWordWrap(wordWrap === 'on' ? 'off' : 'on')} style={{ backgroundColor: wordWrap === 'on' ? c.primary : (isDark ? c.bg : '#F8FAFC'), paddingVertical: 6, paddingHorizontal: 16, borderRadius: 100 }}>
                                    <Text style={{ color: wordWrap === 'on' ? '#FFF' : c.primary, fontSize: 13, fontFamily: 'Outfit-Bold' }}>{wordWrap === 'on' ? 'ON' : 'OFF'}</Text>
                                </TouchableOpacity>
                            </View>
                            
                            {/* Action Buttons Size */}
                            <View style={{ marginBottom: 24 }}>
                                <Text style={{ color: c.secondary, fontSize: 14, fontFamily: 'Outfit-Bold', marginBottom: 12 }}>Action Buttons Size</Text>
                                <View style={{ flexDirection: 'row', gap: 8 }}>
                                    {['small', 'medium', 'large'].map((size) => (
                                        <TouchableOpacity 
                                            key={size} 
                                            onPress={() => setRunButtonSize(size as any)}
                                            style={{ flex: 1, paddingVertical: 10, alignItems: 'center', backgroundColor: runButtonSize === size ? c.primary : (isDark ? c.bg : '#F8FAFC'), borderRadius: 8 }}
                                        >
                                            <Text style={{ color: runButtonSize === size ? '#FFF' : c.primary, fontSize: 13, fontFamily: 'Outfit-Bold', textTransform: 'capitalize' }}>{size}</Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </View>

                            {/* Button to go to Quick Action Editor */}
                            <TouchableOpacity 
                                onPress={() => setSettingsView('quick-actions')}
                                style={{ backgroundColor: c.primary, paddingVertical: 14, borderRadius: 12, alignItems: 'center', marginTop: 8 }}
                            >
                                <Text style={{ color: '#FFF', fontSize: 15, fontFamily: 'Outfit-Bold' }}>Edit Quick Actions</Text>
                            </TouchableOpacity>

                        </ScrollView>
                    </>
                ) : (
                    <>
                        {/* Quick Actions View */}
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                            <TouchableOpacity onPress={() => setSettingsView('main')} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                <ArrowLeft size={20} color={c.primary} />
                                <Text style={{ color: c.primary, fontSize: 16, fontFamily: 'Outfit-Bold' }}>Back</Text>
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => { setShowSettings(false); setSettingsView('main'); }} style={{ padding: 4, backgroundColor: isDark ? c.bg : '#F1F5F9', borderRadius: 100, width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}>
                                <Text style={{ color: c.secondary, fontSize: 18, fontWeight: 'bold' }}>×</Text>
                            </TouchableOpacity>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
                            <Text style={{ color: c.onSurface, fontSize: 20, fontFamily: 'Outfit-Bold', marginBottom: 20 }}>Quick Actions</Text>
                            
                            {(() => {
                                const allAvailable = ['{','}','[',']','(',')',';','=','"',"'",'<','>','+','-','*','/',':','_','tab','backspace','enter','undo','redo','comment','format'];
                                const activeList = toolbarSymbols[editorLanguage] || toolbarSymbols['java'] || [];
                                const mapSym = (s: string) => {
                                    if (s === 'tab') return { label: 'TAB' };
                                    if (s === 'backspace') return { label: '⌫' };
                                    if (s === 'enter') return { label: '↩' };
                                    if (s === 'undo') return { label: '⟲' };
                                    if (s === 'redo') return { label: '⟳' };
                                    if (s === 'comment') return { label: '//' };
                                    if (s === 'format') return { label: '⇥' };
                                    return { label: s };
                                };

                                return (
                                    <>
                                        {/* Quick buttons count */}
                                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, backgroundColor: isDark ? c.bg : '#F8FAFC', padding: 12, borderRadius: 12 }}>
                                            <Text style={{ color: c.secondary, fontSize: 14, fontFamily: 'Outfit-Bold' }}>Quick Buttons Count</Text>
                                            <Text style={{ color: c.primary, fontSize: 14, fontFamily: 'Outfit-Bold' }}>{activeList.length} / {allAvailable.length}</Text>
                                        </View>

                                        {/* Row count */}
                                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, backgroundColor: isDark ? c.bg : '#F8FAFC', padding: 12, borderRadius: 12 }}>
                                            <Text style={{ color: c.secondary, fontSize: 14, fontFamily: 'Outfit-Bold' }}>Row Count</Text>
                                            <View style={{ flexDirection: 'row', gap: 8 }}>
                                                {[1, 2].map((r) => (
                                                    <TouchableOpacity key={r} onPress={() => setToolbarRows(r as 1|2)} style={{ paddingVertical: 6, paddingHorizontal: 16, borderRadius: 100, backgroundColor: toolbarRows === r ? c.primary : (isDark ? '#2A3644' : '#E2E8F0') }}>
                                                        <Text style={{ color: toolbarRows === r ? '#FFF' : c.primary, fontSize: 13, fontFamily: 'Outfit-Bold' }}>{r} Row{r>1?'s':''}</Text>
                                                    </TouchableOpacity>
                                                ))}
                                            </View>
                                        </View>

                                        {/* Option to edit that */}
                                        <Text style={{ color: c.secondary, fontSize: 14, fontFamily: 'Outfit-Bold', marginBottom: 12 }}>Edit Symbols & Positions</Text>
                                        
                                        <Text style={{ color: c.secondary, fontSize: 12, marginBottom: 8 }}>Active Symbols (Drag / Order)</Text>
                                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 24 }}>
                                            {activeList.map((sym, idx) => (
                                                <View key={sym + idx} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: isDark ? c.bg : '#F1F5F9', borderRadius: 8, overflow: 'hidden', borderWidth: 1, borderColor: isDark ? '#333' : '#E2E8F0' }}>
                                                    <TouchableOpacity 
                                                        onPress={() => {
                                                            if (idx === 0) return;
                                                            const arr = [...activeList];
                                                            [arr[idx-1], arr[idx]] = [arr[idx], arr[idx-1]];
                                                            setToolbarSymbols(editorLanguage, arr);
                                                        }} 
                                                        style={{ padding: 8, backgroundColor: isDark ? '#2A3644' : '#E2E8F0' }}
                                                    >
                                                        <Text style={{ color: c.onSurface, opacity: idx === 0 ? 0.3 : 1 }}>{'<'}</Text>
                                                    </TouchableOpacity>
                                                    <Text style={{ paddingHorizontal: 12, fontWeight: 'bold', color: c.onSurface, fontFamily: 'monospace' }}>{mapSym(sym).label}</Text>
                                                    <TouchableOpacity 
                                                        onPress={() => {
                                                            if (idx === activeList.length - 1) return;
                                                            const arr = [...activeList];
                                                            [arr[idx+1], arr[idx]] = [arr[idx], arr[idx+1]];
                                                            setToolbarSymbols(editorLanguage, arr);
                                                        }} 
                                                        style={{ padding: 8, backgroundColor: isDark ? '#2A3644' : '#E2E8F0' }}
                                                    >
                                                        <Text style={{ color: c.onSurface, opacity: idx === activeList.length - 1 ? 0.3 : 1 }}>{'>'}</Text>
                                                    </TouchableOpacity>
                                                    <TouchableOpacity 
                                                        onPress={() => setToolbarSymbols(editorLanguage, activeList.filter(s => s !== sym))} 
                                                        style={{ padding: 8, backgroundColor: '#EF4444' }}
                                                    >
                                                        <Text style={{ color: '#FFF', fontWeight: 'bold' }}>×</Text>
                                                    </TouchableOpacity>
                                                </View>
                                            ))}
                                        </View>

                                        <Text style={{ color: c.secondary, fontSize: 12, marginBottom: 8 }}>Available Symbols (Tap to Add)</Text>
                                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                                            {allAvailable.filter(s => !activeList.includes(s)).map(sym => (
                                                <TouchableOpacity 
                                                    key={sym} 
                                                    onPress={() => setToolbarSymbols(editorLanguage, [...activeList, sym])} 
                                                    style={{ paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: isDark ? '#333' : '#E2E8F0', borderRadius: 8, backgroundColor: isDark ? c.bg : '#F8FAFC' }}
                                                >
                                                    <Text style={{ color: c.primary, fontWeight: 'bold', fontFamily: 'monospace' }}>{mapSym(sym).label}  +</Text>
                                                </TouchableOpacity>
                                            ))}
                                        </View>
                                    </>
                                );
                            })()}

                        </ScrollView>
                    </>
                )}
            </View>
         </View>
      </Modal>


                        {keyboardHeight > 0 && (
                            <TouchableOpacity
                                onPressIn={() => setShowProblemOverlay(true)}
                                onPressOut={() => setShowProblemOverlay(false)}
                                activeOpacity={0.9}
                                style={{
                                    position: 'absolute',
                                    top: 10,
                                    right: spacing.lg,
                                    backgroundColor: c.primary,
                                    paddingHorizontal: 12,
                                    paddingVertical: 8,
                                    borderRadius: 100,
                                    shadowColor: '#000',
                                    shadowOffset: { width: 0, height: 2 },
                                    shadowOpacity: 0.2,
                                    shadowRadius: 4,
                                    elevation: 4,
                                    zIndex: 100,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 6
                                }}
                            >
                                <Info size={16} color="#FFF" weight="bold" />
                                <Text style={{ color: '#FFF', fontFamily: 'Outfit-Bold', fontSize: 12 }}>Hold for Problem</Text>
                            </TouchableOpacity>
                        )}

                        {showProblemOverlay && (
                            <View style={{
                                position: 'absolute',
                                top: 50,
                                left: spacing.md,
                                right: spacing.md,
                                backgroundColor: isDark ? c.surface : '#FFFFFF',
                                borderRadius: 12,
                                padding: spacing.md,
                                borderWidth: 1,
                                borderColor: c.outlineVariant,
                                shadowColor: '#000',
                                shadowOffset: { width: 0, height: 8 },
                                shadowOpacity: isDark ? 0.3 : 0.1,
                                shadowRadius: 16,
                                elevation: 8,
                                zIndex: 99,
                                maxHeight: '80%',
                            }}>
                                <ScrollView showsVerticalScrollIndicator={false}>
                                    <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: c.onSurface, marginBottom: spacing.xs }}>Problem Statement</Text>
                                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, lineHeight: 20 }}>
                                        {problem.problem_statement}
                                    </Text>
                                </ScrollView>
                            </View>
                        )}
                    </View>

                {activeTab === 'output' && (
                    <ScrollView contentContainerStyle={{ padding: spacing.lg }}>
                        {renderOutputContent()}
                    </ScrollView>
                )}
            </View>

            {/* Bottom Actions */}
            {activeTab !== 'problem' && (
                <View style={{ padding: spacing.md, paddingBottom: Math.max(insets.bottom, spacing.md), backgroundColor: c.bg, flexDirection: 'row', gap: spacing.sm }}>
                    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                        <TouchableOpacity onPress={() => editorRef.current?.undo()} style={[neuSilkyRaised(isDark, 100), { width: runButtonSize === 'small' ? 36 : runButtonSize === 'large' ? 52 : 44, alignItems: 'center', justifyContent: 'center', backgroundColor: isDark ? c.surface : '#fff' }]}>
                            <ArrowUUpLeft size={runButtonSize === 'small' ? 16 : runButtonSize === 'large' ? 22 : 18} color={c.secondary} weight="bold" />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => editorRef.current?.redo()} style={[neuSilkyRaised(isDark, 100), { width: runButtonSize === 'small' ? 36 : runButtonSize === 'large' ? 52 : 44, alignItems: 'center', justifyContent: 'center', backgroundColor: isDark ? c.surface : '#fff' }]}>
                            <ArrowUUpRight size={runButtonSize === 'small' ? 16 : runButtonSize === 'large' ? 22 : 18} color={c.secondary} weight="bold" />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => navigation.navigate('EditorSettings' as never, { language: editorLanguage } as never)} style={[neuSilkyRaised(isDark, 100), { width: runButtonSize === 'small' ? 36 : runButtonSize === 'large' ? 52 : 44, alignItems: 'center', justifyContent: 'center', backgroundColor: isDark ? c.surface : '#fff' }]}>
                            <Gear size={runButtonSize === 'small' ? 16 : runButtonSize === 'large' ? 22 : 18} color={c.secondary} weight="bold" />
                        </TouchableOpacity>
                    </View>
                    <TouchableOpacity
                        style={[neuSilkyRaised(isDark, 100), { flex: 1, paddingVertical: runButtonSize === 'small' ? 6 : runButtonSize === 'large' ? 14 : 10, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 6, backgroundColor: isDark ? c.surface : '#fff' }]}
                        activeOpacity={0.8}
                        onPress={handleRun}
                        disabled={running || submitting || contestExpired}
                    >
                        {running ? <ActivityIndicator size="small" color={c.primary} /> : <Play size={runButtonSize === 'small' ? 14 : runButtonSize === 'large' ? 18 : 16} color={c.primary} weight="fill" />}
                        <Text style={{ fontFamily: 'Outfit-Bold', color: c.primary, fontSize: runButtonSize === 'small' ? 11 : runButtonSize === 'large' ? 15 : 13 }}>Run</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[neuSilkyRaised(isDark, 100), { flex: 1, paddingVertical: runButtonSize === 'small' ? 6 : runButtonSize === 'large' ? 14 : 10, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 6, backgroundColor: c.primary }]}
                        activeOpacity={0.8}
                        onPress={handleSubmit}
                        disabled={running || submitting || contestExpired}
                    >
                        {submitting ? <ActivityIndicator size="small" color="#fff" /> : <CheckCircle size={runButtonSize === 'small' ? 14 : runButtonSize === 'large' ? 18 : 16} color="#fff" weight="fill" />}
                        <Text style={{ fontFamily: 'Outfit-Bold', color: '#fff', fontSize: runButtonSize === 'small' ? 11 : runButtonSize === 'large' ? 15 : 13 }}>Submit</Text>
                    </TouchableOpacity>

                </View>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },

    // ─── Desktop ─────────────────────────────────────────────────────────────
    desktopShell: { flex: 1 },
    desktopBody: { flex: 1, flexDirection: 'row', minHeight: 0 },
    desktopMain: { flex: 1, minWidth: 0 },
    desktopContent: {
        flex: 1,
        width: '100%',
        maxWidth: 1440,
        alignSelf: 'center',
        paddingHorizontal: 24,
        paddingTop: 20,
        paddingBottom: 20,
        minHeight: 0,
    },
    desktopHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 16,
    },
    desktopBackBtn: {
        width: 40,
        height: 40,
        borderRadius: 12,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        cursor: 'pointer',
    },
    desktopBreadcrumb: {
        fontSize: 10.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 1.1,
    },
    desktopTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginTop: 2,
        flexWrap: 'wrap',
    },
    desktopTitle: {
        fontSize: 28,
        lineHeight: 34,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.6,
    },
    desktopPointsPill: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 999,
    },
    desktopPointsText: { fontSize: 11, fontFamily: 'Outfit-Bold' },
    desktopSolvedPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 999,
    },
    desktopSolvedText: { fontSize: 11, fontFamily: 'Outfit-Bold' },
    desktopWorkspace: {
        flex: 1,
        flexDirection: 'row',
        gap: 18,
        minHeight: 0,
    },
    desktopCard: {
        borderRadius: 18,
        borderWidth: 1,
        overflow: 'hidden',
    },
    desktopStatementCard: {
        flex: 0.82,
        minWidth: 0,
    },
    desktopEditorCard: {
        flex: 1.35,
        minWidth: 0,
    },
    desktopCardHeader: {
        height: 54,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 18,
        borderBottomWidth: 1,
        flexShrink: 0,
    },
    desktopCardTitle: {
        fontSize: 13.5,
        fontFamily: 'Outfit-Bold',
    },
    desktopStatementContent: {
        padding: 20,
        paddingBottom: 28,
    },
    desktopLangPill: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 6,
    },
    desktopLangText: { fontSize: 10.5, fontFamily: 'Outfit-Bold' },
    desktopIconBtn: {
        width: 32,
        height: 32,
        borderRadius: 8,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
    },
    desktopEditorBody: { flex: 1, minHeight: 0 },
    desktopOutput: {
        height: 230,
        flexShrink: 0,
        borderTopWidth: 1,
    },
    desktopOutputHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 18,
        paddingTop: 10,
        paddingBottom: 4,
    },
    desktopOutputTitle: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.8,
        textTransform: 'uppercase',
    },
    desktopOutputStatus: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        textTransform: 'capitalize',
    },
    desktopOutputScroll: { flex: 1, minHeight: 0 },
    desktopOutputContent: {
        paddingHorizontal: 18,
        paddingBottom: 16,
    },
    desktopActionBar: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 16,
        paddingVertical: 11,
        borderTopWidth: 1,
        flexShrink: 0,
    },
    desktopIconAction: {
        width: 38,
        height: 38,
        borderRadius: 10,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
    },
    desktopRunBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        minWidth: 104,
        paddingVertical: 11,
        paddingHorizontal: 18,
        borderRadius: 10,
        borderWidth: 1.2,
        cursor: 'pointer',
    },
    desktopRunText: { fontSize: 13.5, fontFamily: 'Outfit-Bold' },
    desktopSubmitBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        minWidth: 112,
        paddingVertical: 11,
        paddingHorizontal: 20,
        borderRadius: 10,
        cursor: 'pointer',
    },
    desktopSubmitText: {
        fontSize: 13.5,
        fontFamily: 'Outfit-Bold',
        color: '#FFFFFF',
    },
});
