import { GOAL_STEPS } from './counter';
import type { ExerciseId, Mode, Session } from './types';

export type Medal = 'bronze' | 'silver' | 'gold';
export const MEDALS: Medal[] = ['bronze', 'silver', 'gold'];

export interface MedalRule {
  medal: Medal;
  /** modes that qualify */
  modes: Mode[];
  minTempo: number;
  minAccuracy: number;
  /** correct steps in one camera check */
  minCorrect: number;
}

/**
 * Levels inside one exercise. Difficulty grows through the mode and the tempo, not through new exercises.
 * Only camera checks earn medals: they are the only sessions where correctness is measured.
 */
export const MEDAL_RULES: MedalRule[] = [
  { medal: 'bronze', modes: ['sync', 'cross'], minTempo: 40, minAccuracy: 0.8, minCorrect: GOAL_STEPS },
  { medal: 'silver', modes: ['cross'], minTempo: 40, minAccuracy: 0.85, minCorrect: GOAL_STEPS },
  { medal: 'gold', modes: ['cross'], minTempo: 60, minAccuracy: 0.9, minCorrect: GOAL_STEPS },
];

const rank = (m: Medal | null) => (m ? MEDALS.indexOf(m) : -1);

/** The highest medal one session earns, or null. */
export function medalOf(s: Session): Medal | null {
  if (!s.withCamera) return null;
  const total = s.correct + s.errors;
  const acc = total ? s.correct / total : 0;
  let best: Medal | null = null;
  for (const r of MEDAL_RULES) {
    if (r.modes.includes(s.mode) && s.tempo >= r.minTempo && acc >= r.minAccuracy && s.correct >= r.minCorrect) best = r.medal;
  }
  return best;
}

/** Best medal earned in an exercise so far. */
export function medalFor(sessions: Session[], id: ExerciseId): Medal | null {
  let best: Medal | null = null;
  for (const s of sessions) {
    if (s.exerciseId !== id) continue;
    const m = medalOf(s);
    if (rank(m) > rank(best)) best = m;
  }
  return best;
}

/** The rule for the next medal to earn, or null when gold is already there. */
export function nextRule(current: Medal | null): MedalRule | null {
  return MEDAL_RULES[rank(current) + 1] ?? null;
}

/** Medal reached in this session that is better than everything before it. */
export function newMedal(before: Medal | null, session: Session): Medal | null {
  const m = medalOf(session);
  return rank(m) > rank(before) ? m : null;
}

/**
 * Soft order instead of locks: the first exercise the user can open that has no silver yet.
 * null when every open exercise has silver or better.
 */
export function recommended(order: { id: ExerciseId; open: boolean }[], sessions: Session[]): ExerciseId | null {
  for (const e of order) if (e.open && rank(medalFor(sessions, e.id)) < rank('silver')) return e.id;
  return null;
}
