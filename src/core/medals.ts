import { GOAL_STEPS } from './counter';
import type { ExerciseId, Mode, Session } from './types';

export type Medal = 'bronze' | 'silver' | 'gold';
export const MEDALS: Medal[] = ['bronze', 'silver', 'gold'];

export interface MedalRule {
  medal: Medal;
  /** most mistakes allowed in one camera check */
  maxErrors: number;
}

/**
 * One rule for every exercise: finish a camera check with both hands (all GOAL_STEPS correct steps);
 * the number of mistakes decides the medal. Mode and tempo do not matter, so a clean check is always gold.
 * Only camera checks earn medals: they are the only sessions where correctness is measured.
 */
export const MEDAL_RULES: MedalRule[] = [
  { medal: 'bronze', maxErrors: 5 },
  { medal: 'silver', maxErrors: 2 },
  { medal: 'gold', maxErrors: 0 },
];

/** Mistakes that lead to exactly this medal, e.g. silver: 1 to 2. */
export function errorRange(medal: Medal): { from: number; to: number } {
  const i = MEDALS.indexOf(medal);
  return { from: (MEDAL_RULES[i + 1]?.maxErrors ?? -1) + 1, to: MEDAL_RULES[i].maxErrors };
}

/** One hand is a warm-up: it earns no medal. */
export const earnsMedals = (mode: Mode) => mode !== 'one';

export const rank = (m: Medal | null) => (m ? MEDALS.indexOf(m) : -1);

/** The highest medal one session earns, or null. */
export function medalOf(s: Session): Medal | null {
  if (!s.withCamera || !earnsMedals(s.mode) || s.correct < GOAL_STEPS) return null;
  let best: Medal | null = null;
  for (const r of MEDAL_RULES) if (s.errors <= r.maxErrors) best = r.medal;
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
