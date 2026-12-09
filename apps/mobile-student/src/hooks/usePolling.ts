import { useEffect, useRef, useState, useCallback } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import NetInfo from '@react-native-community/netinfo';

/**
 * Visibility-aware interval poller.
 *
 * Replaces the Socket.IO connection this app used to open via `socketService`.
 * The hard requirements it has to satisfy, all of which sockets gave us for
 * free and polling does not:
 *
 *  - **No overlap.** A slow request must not stack up behind the next tick,
 *    otherwise a flaky connection turns into a self-inflicted request flood.
 *  - **Pause when backgrounded.** Timers keep firing (throttled) in the
 *    background on both platforms, which burns battery and data for updates
 *    nobody can see. Polling resumes — and refetches immediately — on return.
 *  - **Pause when offline,** and refetch as soon as connectivity returns, so
 *    the UI is not left showing stale data with no explanation.
 *  - **Back off on failure.** A dead server would otherwise be hit at the full
 *    interval forever; failures stretch the delay up to `maxIntervalMs`.
 *  - **Never set state after unmount.**
 *
 * @param task        Async work for one tick. Receives an AbortSignal.
 * @param intervalMs  Delay between successful ticks.
 * @param enabled     When false the loop is fully torn down (screen closed).
 * @param immediate   Run once on mount instead of waiting a full interval.
 * @param maxIntervalMs  Backoff ceiling used after failures.
 */
export function usePolling(
    task: (signal: AbortSignal) => Promise<void>,
    intervalMs: number,
    enabled = true,
    immediate = true,
    maxIntervalMs?: number,
) {
    const [isPolling, setIsPolling] = useState(false);
    const [hasError, setHasError] = useState(false);

    // Keep the latest task without restarting the loop on every render —
    // callers almost always pass an inline closure.
    const taskRef = useRef(task);
    taskRef.current = task;

    const inFlight = useRef(false);
    const failureCount = useRef(0);
    const mounted = useRef(true);
    const intervalRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const abortRef = useRef<AbortController | null>(null);
    const delayRef = useRef(intervalMs);

    // Re-read on change so the loop picks up new interval/limit values.
    delayRef.current = intervalMs;

    const clearTimer = useCallback(() => {
        if (intervalRef.current) {
            clearTimeout(intervalRef.current);
            intervalRef.current = null;
        }
    }, []);

    /** Queues the next tick after `delay`, replacing any pending one. */
    const schedule = useCallback(
        (delay: number) => {
            clearTimer();
            intervalRef.current = setTimeout(() => {
                void run();
            }, delay);
        },
        [clearTimer],
    );

    const run = useCallback(async () => {
        if (!enabled || inFlight.current) return;

        inFlight.current = true;
        if (mounted.current) {
            setIsPolling(true);
        }

        const controller = new AbortController();
        abortRef.current = controller;

        try {
            await taskRef.current(controller.signal);
            failureCount.current = 0;
            if (mounted.current) setHasError(false);
            schedule(delayRef.current);
        } catch (err: any) {
            // An abort means we tore the loop down deliberately; not a failure.
            if (err?.name === 'AbortError' || controller.signal.aborted) {
                inFlight.current = false;
                return;
            }
            failureCount.current += 1;
            if (mounted.current) setHasError(true);

            // 1x, 2x, 4x … capped. Keeps a dead backend from being hammered
            // while still recovering quickly from a brief blip.
            const ceiling = maxIntervalMs ?? Math.max(intervalMs * 8, 30_000);
            const backoff = Math.min(intervalMs * 2 ** (failureCount.current - 1), ceiling);
            schedule(backoff);
        } finally {
            inFlight.current = false;
            if (mounted.current) setIsPolling(false);
        }
    }, [enabled, intervalMs, maxIntervalMs, schedule]);

    useEffect(() => {
        mounted.current = true;

        if (!enabled) {
            clearTimer();
            abortRef.current?.abort();
            return () => {
                mounted.current = false;
            };
        }

        let cancelled = false;
        let unsubscribeNet: (() => void) | undefined;
        let appStateSub: { remove: () => void } | undefined;

        const start = () => {
            if (cancelled) return;
            clearTimer();
            void run();
        };

        const stop = () => {
            clearTimer();
            abortRef.current?.abort();
        };

        // Paused while backgrounded or offline; `shouldRun` is the single
        // source of truth both listeners consult.
        let appActive = AppState.currentState === 'active';
        let online = true;

        const shouldRun = () => !cancelled && enabled && appActive && online;

        const sync = () => {
            if (shouldRun()) {
                // Resume (or start): poll straight away rather than waiting out
                // a full interval, so returning to the app feels current.
                start();
            } else {
                stop();
            }
        };

        appStateSub = AppState.addEventListener('change', (next: AppStateStatus) => {
            appActive = next === 'active';
            sync();
        });

        unsubscribeNet = NetInfo.addEventListener((state) => {
            const nextOnline = !!state.isConnected && state.isInternetReachable !== false;
            if (nextOnline === online) return;
            online = nextOnline;
            sync();
        });

        // Kick off the first tick without waiting for either event. When
        // `immediate` is false the loop must still be armed, otherwise nothing
        // would ever schedule it: the AppState/NetInfo listeners only act on a
        // *change*, and a poller that never starts never reports an error.
        if (immediate) {
            void run();
        } else if (shouldRun()) {
            schedule(delayRef.current);
        }

        return () => {
            cancelled = true;
            mounted.current = false;
            clearTimer();
            abortRef.current?.abort();
            if (typeof unsubscribeNet === 'function') unsubscribeNet();
            appStateSub?.remove();
        };
    }, [enabled, immediate, run, clearTimer, schedule]);

    return { isPolling, hasError };
}
