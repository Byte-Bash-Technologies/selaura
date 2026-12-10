import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Platform } from 'react-native';
import { useNavigation, usePreventRemove } from '@react-navigation/native';
import { aptitudeService } from '../services/aptitude';
import type { AptitudeFeatureQuestion } from '../types';
import { errorMessage } from '../utils/format';

export type AptitudeSessionKind = 'practice' | 'mock' | 'contest' | 'speed';

export interface AptitudeSessionStart {
    kind: AptitudeSessionKind;
    /** Practice session id, mock attempt id, contest attempt id or speed run id. */
    id: string;
    questions: AptitudeFeatureQuestion[];
    durationSeconds?: number;
    mockTestId?: string;
    contestId?: string;
}

export interface AptitudeSessionMeta {
    kind: AptitudeSessionKind;
    auto: boolean;
    total: number;
    elapsedSeconds: number;
}

export type AptitudeSessionResult = Record<string, any> & {
    __total: number;
    __auto: boolean;
};

interface InternalSession {
    id: string;
    kind: AptitudeSessionKind;
    questions: AptitudeFeatureQuestion[];
    mockTestId: string | null;
    contestId: string | null;
    durationSeconds: number;
}

interface Options {
    onSubmitted?: (
        result: AptitudeSessionResult,
        meta: AptitudeSessionMeta,
    ) => void;
    onError?: (message: string) => void;
}

export const confirmDiscardSession = (onDiscard: () => void) => {
    if (Platform.OS === 'web') {
        const confirmFn = (globalThis as any).confirm;
        if (
            typeof confirmFn === 'function' &&
            !confirmFn('Discard this session? Your progress will not be saved.')
        ) {
            return;
        }
        onDiscard();
        return;
    }

    Alert.alert(
        'Discard this session?',
        'Your progress in this session will not be saved.',
        [
            { text: 'Keep practising', style: 'cancel' },
            { text: 'Discard', style: 'destructive', onPress: onDiscard },
        ],
    );
};

/**
 * Owns one aptitude practice/mock/contest/speed attempt:
 * answers, per-question timing, countdown, submit and the discard guard.
 *
 * Time is attributed to the question being edited: every answer change adds
 * the time since the previous change to that question's bucket. The final
 * idle period is added to the last touched question on submit, so the sum of
 * `time_taken_ms` matches the session duration.
 */
export const useAptitudeSession = (options: Options = {}) => {
    const navigation = useNavigation<any>();
    const optionsRef = useRef(options);
    optionsRef.current = options;

    const [session, setSession] = useState<InternalSession | null>(null);
    const [answers, setAnswers] = useState<Record<string, string>>({});
    const [deadline, setDeadline] = useState<number | null>(null);
    const [timeLeft, setTimeLeft] = useState<number | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [result, setResult] = useState<AptitudeSessionResult | null>(null);
    const [pendingAction, setPendingAction] = useState<any>(null);

    const sessionRef = useRef<InternalSession | null>(null);
    const answersRef = useRef<Record<string, string>>({});
    const startedAtRef = useRef(0);
    const lastActivityRef = useRef(0);
    const lastTouchedRef = useRef<string | null>(null);
    const questionTimesRef = useRef<Record<string, number>>({});
    const submittingRef = useRef(false);
    const submitRef = useRef<(auto?: boolean) => Promise<void>>(async () => {});

    const applySession = useCallback((next: InternalSession | null) => {
        sessionRef.current = next;
        setSession(next);
    }, []);

    const start = useCallback(
        (next: AptitudeSessionStart) => {
            const startedAt = Date.now();
            startedAtRef.current = startedAt;
            lastActivityRef.current = startedAt;
            lastTouchedRef.current = null;
            questionTimesRef.current = {};
            answersRef.current = {};
            submittingRef.current = false;

            setAnswers({});
            setSubmitting(false);
            setResult(null);
            applySession({
                id: next.id,
                kind: next.kind,
                questions: next.questions,
                mockTestId: next.mockTestId ?? null,
                contestId: next.contestId ?? null,
                durationSeconds: next.durationSeconds ?? 0,
            });

            const duration = next.durationSeconds ?? 0;
            if (duration > 0) {
                setDeadline(startedAt + duration * 1000);
                setTimeLeft(duration);
            } else {
                setDeadline(null);
                setTimeLeft(null);
            }
        },
        [applySession],
    );

    const setAnswer = useCallback((questionId: string, value: string) => {
        const now = Date.now();
        const last = lastActivityRef.current || startedAtRef.current || now;
        const delta = Math.max(0, now - last);

        questionTimesRef.current[questionId] =
            (questionTimesRef.current[questionId] ?? 0) + delta;
        lastActivityRef.current = now;
        lastTouchedRef.current = questionId;

        const next = { ...answersRef.current, [questionId]: value };
        answersRef.current = next;
        setAnswers(next);
    }, []);

    const submit = useCallback(
        async (auto = false) => {
            const current = sessionRef.current;
            if (!current || submittingRef.current) return;

            submittingRef.current = true;
            setSubmitting(true);

            const now = Date.now();
            const lastTouched = lastTouchedRef.current;
            if (lastTouched) {
                const delta = Math.max(
                    0,
                    now - (lastActivityRef.current || startedAtRef.current || now),
                );
                questionTimesRef.current[lastTouched] =
                    (questionTimesRef.current[lastTouched] ?? 0) + delta;
            }

            const payload = current.questions.map((question) => ({
                question_id: question.id,
                answer: (answersRef.current[question.id] ?? '').trim(),
                time_taken_ms: Math.max(
                    0,
                    Math.round(questionTimesRef.current[question.id] ?? 0),
                ),
            }));
            const elapsedSeconds = startedAtRef.current
                ? Math.max(
                      0,
                      Math.round((now - startedAtRef.current) / 1000),
                  )
                : 0;

            try {
                let response: any = null;
                if (current.kind === 'practice') {
                    response = await aptitudeService.submitPractice(
                        current.id,
                        payload,
                    );
                } else if (current.kind === 'mock' && current.mockTestId) {
                    response = await aptitudeService.submitMockTest(
                        current.mockTestId,
                        payload,
                        elapsedSeconds,
                    );
                } else if (current.kind === 'contest' && current.contestId) {
                    response = await aptitudeService.submitContest(
                        current.contestId,
                        payload,
                    );
                } else if (current.kind === 'speed') {
                    response = await aptitudeService.submitSpeed(
                        current.id,
                        payload,
                    );
                }

                if (!response) return;

                const nextResult: AptitudeSessionResult = {
                    ...response,
                    __total: current.questions.length,
                    __auto: auto,
                };
                setResult(nextResult);
                applySession(null);
                answersRef.current = {};
                setAnswers({});
                setDeadline(null);
                setTimeLeft(null);
                aptitudeService.invalidateAll();

                optionsRef.current.onSubmitted?.(nextResult, {
                    kind: current.kind,
                    auto,
                    total: current.questions.length,
                    elapsedSeconds,
                });
            } catch (err: any) {
                optionsRef.current.onError?.(
                    errorMessage(
                        err,
                        auto
                            ? 'Time is up, but your answers could not be submitted. Please submit manually.'
                            : 'Could not submit your session. Please try again.',
                    ),
                );
                if (auto) setDeadline(null);
            } finally {
                submittingRef.current = false;
                setSubmitting(false);
            }
        },
        [applySession],
    );
    submitRef.current = submit;

    useEffect(() => {
        if (!deadline) {
            setTimeLeft(null);
            return;
        }

        const tick = () => {
            const remaining = Math.max(
                0,
                Math.ceil((deadline - Date.now()) / 1000),
            );
            setTimeLeft(remaining);
            if (remaining <= 0) {
                setDeadline(null);
                void submitRef.current(true);
            }
        };

        tick();
        const timer = setInterval(tick, 500);
        return () => clearInterval(timer);
    }, [deadline]);

    usePreventRemove(!!session && pendingAction === null, ({ data }) => {
        confirmDiscardSession(() => setPendingAction(data.action));
    });

    // The discard confirmation is asynchronous. Flip the guard off first, then
    // replay the original navigation action in an effect so `usePreventRemove`
    // has already released the screen.
    useEffect(() => {
        if (!pendingAction) return;
        const action = pendingAction;
        applySession(null);
        answersRef.current = {};
        setAnswers({});
        setDeadline(null);
        setTimeLeft(null);
        setPendingAction(null);
        navigation.dispatch(action);
    }, [pendingAction, applySession, navigation]);

    const guardStart = useCallback((run: () => void) => {
        if (sessionRef.current) {
            confirmDiscardSession(run);
            return;
        }
        run();
    }, []);

    const clearResult = useCallback(() => setResult(null), []);

    return {
        session,
        hasActiveSession: !!session,
        questions: session?.questions ?? [],
        kind: session?.kind ?? null,
        answers,
        timeLeft,
        submitting,
        result,
        start,
        setAnswer,
        submit,
        guardStart,
        clearResult,
    };
};
