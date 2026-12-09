import { useEffect, useRef, useCallback } from 'react';
import { quizService } from '../services/quizService';
import { usePolling } from './usePolling';

export type ContestEvent =
  | 'contest:start'
  | 'contest:question'
  | 'contest:answer_result'
  | 'contest:end'
  | 'contest:participant_joined'
  | 'contest:participant_left'
  | 'contest:participants'
  | 'contest:state';

/**
 * Contest live updates over REST polling.
 *
 * Replaces the `contest:*` socket broadcasts. Rather than rewrite the four
 * contest screens' event handlers, this hook keeps emitting the same event
 * names — synthesised from the REST endpoints — so the screens are unchanged
 * and the poll logic lives in one place.
 *
 * Two polling rates:
 *  - A fast tick drives the things a student must see the instant they happen:
 *    contest start/end and the current question.
 *  - The teacher additionally pulls the incremental answer feed and
 *    leaderboard, which only the teacher screen renders.
 *
 * Participant joins/leaves are derived by diffing the participants list,
 * because the join is a REST call with no server-side event to subscribe to.
 */
const FAST_POLL_MS = 1_500;

interface UseQuizContestSyncOptions {
  contestId: string;
  role: 'teacher' | 'student';
  userId: string;
  onEvent: (event: ContestEvent, data: any) => void;
  /** Teachers need the answer feed and leaderboard; students do not. */
  includeResults?: boolean;
}

export function useQuizContestSync({
  contestId,
  role,
  userId,
  onEvent,
  includeResults,
}: UseQuizContestSyncOptions) {
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  const isTeacher = role === 'teacher' || includeResults === true;
  const enabled = !!contestId;

  // Last known state, so the poll can report transitions instead of re-sending
  // an event every tick (which would re-render and re-animate on every poll).
  const lastStatusRef = useRef<string | null>(null);
  const lastQuestionIdRef = useRef<string | null>(null);
  const seenParticipantsRef = useRef<Set<string>>(new Set());
  const answersCursorRef = useRef<string | null>(null);
  const contestEndedRef = useRef(false);
  /** Id of the question the answer feed should be reporting on. */
  const currentQuestionIdRef = useRef<string | null>(null);

  const emit = useCallback((event: ContestEvent, data?: any) => {
    onEventRef.current(event, data);
  }, []);

  // Primary tick: contest lifecycle, current question, participant roster.
  usePolling(
    async (signal) => {
      if (!contestId) return;

      // Contest state. Only a 404 means the contest is genuinely gone; any other
      // failure (timeout, 500, offline blip) must NOT end the contest, or a
      // momentary network hiccup would eject every student from a live quiz.
      let status: string | undefined;
      try {
        const contest = await quizService.getContest(contestId);
        status = contest?.status;
      } catch (err: any) {
        const statusCode = err?.response?.status;
        if (statusCode === 404) {
          if (!contestEndedRef.current) {
            contestEndedRef.current = true;
            emit('contest:end', { contestId });
          }
        }
        // Anything else: rethrow so usePolling applies its backoff. Returning
        // here would resolve the task successfully, so the loop would treat the
        // failure as a pass and keep hammering the endpoint at the base interval.
        throw err;
      }

      if (status && status !== lastStatusRef.current) {
        lastStatusRef.current = status;
        if (status === 'active') {
          emit('contest:start', { contestId });
        } else if (status === 'completed' || status === 'ended') {
          contestEndedRef.current = true;
          emit('contest:end', { contestId });
        }
      }

      // Current question. The endpoint 400s when the contest is not active or
      // has no question yet, which is expected during the lobby.
      if (status === 'active') {
        try {
          const question = await quizService.getCurrentQuestion(contestId);
          const qid = (question as any)?.id ?? null;
          if (qid && qid !== lastQuestionIdRef.current) {
            lastQuestionIdRef.current = qid;
            // Re-read the answer feed from the start for the new question: the
            // teacher's "Answers X / Y" counter and the live list are per
            // question, and the screen clears them when a question arrives.
            currentQuestionIdRef.current = qid;
            answersCursorRef.current = null;
            emit('contest:question', { question });
          }
        } catch {
          // No question yet; next tick retries.
        }
      }

      // Participant roster, diffed into join/leave events.
      try {
        const participants = await quizService.getContestParticipants(contestId);
        const seen = new Set<string>();
        participants.forEach((p: any) => seen.add(p?.id ?? p?.user_id ?? String(p)));

        if (seenParticipantsRef.current.size > 0) {
          participants.forEach((p: any) => {
            const pid = p?.id ?? p?.user_id ?? String(p);
            if (!seenParticipantsRef.current.has(pid)) {
              emit('contest:participant_joined', { participant: p, contestId });
            }
          });
          seenParticipantsRef.current.forEach((pid) => {
            if (!seen.has(pid)) {
              emit('contest:participant_left', { participantId: pid, contestId });
            }
          });
        }
        seenParticipantsRef.current = seen;

        emit('contest:participants', { participants });
        emit('contest:state', { participantCount: participants.length });
      } catch {
        // Roster is best-effort; the contest itself is what matters.
      }
    },
    FAST_POLL_MS,
    enabled,
    true,
  );

  // Teacher-only: incremental answer feed for the current question.
  usePolling(
    async () => {
      if (!contestId || !isTeacher) return;
      const questionId = currentQuestionIdRef.current;
      // Nothing to report until a question is on screen.
      if (!questionId) return;

      // Scoped to the current question on the server, so the page is bounded by
      // this question's answers rather than every answer in the contest. Drain
      // any truncated pages in a loop — bailing out on `hasMore` without
      // advancing the cursor would re-request the same first page forever and
      // the live answer list would silently stop updating.
      //
      // The client-side filter is kept as a safety net: an older backend that
      // ignores `questionId` returns every answer in the contest, and without
      // this the teacher would see answers from previous questions replayed
      // under the current one. It is a no-op once the server honours the param.
      let cursor = answersCursorRef.current;
      for (let page = 0; page < 5; page++) {
        const { answers, cursor: nextCursor, hasMore } = await quizService.getAnswersSince(
          contestId,
          cursor,
          100,
          questionId,
        );
        answers
          .filter((a: any) => a.question_id === questionId)
          .forEach((a: any) => {
            emit('contest:answer_result', {
              contestId,
              questionId: a.question_id,
              participant: a.quiz_contest_participants ?? null,
              is_correct: a.is_correct,
              points_awarded: a.points_awarded,
              response_time_ms: a.response_time_ms ?? 0,
            });
          });
        cursor = nextCursor;
        if (!hasMore) break;
      }
      answersCursorRef.current = cursor;
    },
    FAST_POLL_MS,
    enabled && isTeacher,
  );

  // NOTE: there is deliberately no leaderboard poll here. The old gateway
  // broadcast `contest:leaderboard` for free alongside an existing connection,
  // but no live screen consumes it — the results screens fetch the leaderboard
  // on demand. Polling it would add a request every few seconds per live
  // contest for data nobody reads. If a live leaderboard is ever added, poll
  // `GET /quiz/contest/:contestId/leaderboard` from that screen.

  // Teacher actions are plain REST calls; the poll picks up the resulting
  // state change on its next tick. Kept as named exports so the contest
  // screens read the same as before.
  const startContest = useCallback(async () => {
    await quizService.startContest(contestId);
  }, [contestId]);

  const nextQuestion = useCallback(async () => {
    await quizService.nextQuestion(contestId);
  }, [contestId]);

  const endContest = useCallback(async () => {
    await quizService.endContest(contestId);
    contestEndedRef.current = true;
    emit('contest:end', { contestId });
  }, [contestId, contestId, emit]);

  // Force an immediate re-read of the current question (e.g. after the teacher
  // advances, instead of waiting out the poll interval).
  const refreshCurrentQuestion = useCallback(async () => {
    if (!contestId) return;
    try {
      const question = await quizService.getCurrentQuestion(contestId);
      lastQuestionIdRef.current = (question as any)?.id ?? null;
      emit('contest:question', { question });
    } catch {
      // ignore
    }
  }, [contestId, emit]);

  useEffect(() => {
    // A new contestId means a new room: reset all derived state so the first
    // tick re-baselines instead of diffing against the previous contest.
    lastStatusRef.current = null;
    lastQuestionIdRef.current = null;
    currentQuestionIdRef.current = null;
    seenParticipantsRef.current = new Set();
    answersCursorRef.current = null;
    contestEndedRef.current = false;
  }, [contestId]);

  return { userId, startContest, nextQuestion, endContest, refreshCurrentQuestion };
}
