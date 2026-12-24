import { GOAL_STEPS } from './counter';
import type { ExerciseId, Mode, Session } from './types';

/** Shorter sessions are saved only if the camera goal was reached: a fast 20 of 20 takes under 30 s. */
export const MIN_SESSION_SEC = 30;

type Outcome = Pick<Session, 'withCamera' | 'correct' | 'durationSec'>;
/** A camera check that was completed: all the goal's correct steps. */
export const reachedGoal = (s: Outcome) => s.withCamera && s.correct >= GOAL_STEPS;
/** Opening the camera without a single correct step is not a training. */
export const isTraining = (s: Outcome) => !s.withCamera || s.correct > 0;
export const isWorthSaving = (s: Outcome) => reachedGoal(s) || (isTraining(s) && s.durationSec >= MIN_SESSION_SEC);

/** The Pro offer on the result screen: from the third saved session on, at most once a day. */
export const offerProAfter = (o: { isPro: boolean; saved: boolean; sessions: number; lastShown: string | null; today: string }) =>
  !o.isPro && o.saved && o.sessions >= 3 && o.lastShown !== o.today;

/** Local calendar day key, e.g. "2026-12-20". */
export function dayKey(t: number | Date): string {
  const d = new Date(t);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

/**
 * Days in a row with at least one session, ending today or yesterday
 * (the streak is not broken until a whole calendar day is missed).
 */
export function streak(sessions: Session[], now = Date.now()): number {
  const days = new Set(sessions.map((s) => dayKey(s.startedAt)));
  let d = new Date(now);
  if (!days.has(dayKey(d))) d = addDays(d, -1);
  let n = 0;
  while (days.has(dayKey(d))) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

/** Best result = most correct steps in one camera session of this exercise and mode. */
export function best(sessions: Session[], exerciseId: ExerciseId, mode?: Mode): number | null {
  let b: number | null = null;
  for (const s of sessions) {
    if (!s.withCamera || s.exerciseId !== exerciseId || (mode && s.mode !== mode)) continue;
    if (b === null || s.correct > b) b = s.correct;
  }
  return b;
}

export const accuracy = (correct: number, errors: number): number | null =>
  correct + errors ? correct / (correct + errors) : null;

/** The last `n` local days, oldest first, with practice flag and correct steps. */
export function lastDays(sessions: Session[], n: number, now = Date.now()) {
  const byDay = new Map<string, { sessions: number; correct: number }>();
  for (const s of sessions) {
    const k = dayKey(s.startedAt);
    const v = byDay.get(k) ?? { sessions: 0, correct: 0 };
    v.sessions++;
    v.correct += s.correct;
    byDay.set(k, v);
  }
  const out: { key: string; date: Date; practiced: boolean; correct: number }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const date = addDays(new Date(now), -i);
    const v = byDay.get(dayKey(date));
    out.push({ key: dayKey(date), date, practiced: !!v, correct: v?.correct ?? 0 });
  }
  return out;
}
