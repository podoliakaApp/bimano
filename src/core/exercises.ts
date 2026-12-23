import type { Exercise, ExerciseId, Mode, PoseId, Sequence, Side } from './types';

const one = (R: (PoseId | null)[]): Sequence => ({ L: R.map(() => null), R });
const same = (R: PoseId[]): Sequence => ({ L: [...R], R: [...R] });

/** A routine: both parts are fixed, whatever the mode. */
const duet = (L: PoseId[], R: PoseId[]): Record<Mode, Sequence> => ({ one: { L, R }, sync: { L, R }, cross: { L, R } });

/**
 * MVP 1 exercises. Order = order on the home screen.
 * Exercises are data: a new one built from existing poses needs no code.
 */
export const EXERCISES: Exercise[] = [
  {
    id: 'rings', access: 'free', stage: 'up', yaw: 0.45, x: 0.1, fit: 0.19, release: true, idle: null, check: 'touch', minutes: 2,
    seq: {
      one: one(['I', 'M', 'R', 'P', 'R', 'M']),
      sync: same(['I', 'M', 'R', 'P', 'R', 'M']),
      cross: { L: ['I', 'M', 'R', 'P', 'R', 'M'], R: ['P', 'R', 'M', 'I', 'M', 'R'] },
    },
  },
  {
    id: 'fist-edge-palm', access: 'free', stage: 'up', yaw: 0.15, x: 0.088, fit: 0.195, release: false, idle: 'PALM', check: 'pose', minutes: 3,
    seq: {
      one: one(['FIST', 'EDGE', 'PALM']),
      sync: same(['FIST', 'EDGE', 'PALM']),
      cross: { L: ['PALM', 'FIST', 'EDGE'], R: ['FIST', 'EDGE', 'PALM'] },
    },
  },
  {
    id: 'rock-bunny', access: 'pro', stage: 'up', yaw: 0.22, x: 0.08, fit: 0.175, release: false, idle: null, check: 'pose', minutes: 2,
    seq: {
      one: one(['FIST', 'BUNNY']),
      sync: same(['FIST', 'BUNNY']),
      cross: { L: ['BUNNY', 'FIST'], R: ['FIST', 'BUNNY'] },
    },
  },
  {
    id: 'thumb-switch', access: 'pro', stage: 'tilt', yaw: 0.15, x: 0.098, fit: 0.18, release: false, idle: null, check: 'pose', minutes: 2,
    seq: {
      one: one(['THUMB', 'FIST']),
      sync: same(['THUMB', 'FIST']),
      cross: { L: ['FIST', 'THUMB'], R: ['THUMB', 'FIST'] },
    },
  },
  {
    id: 'finger-fan', access: 'pro', stage: 'up', yaw: 0.22, x: 0.1, fit: 0.225, release: false, idle: null, check: 'pose', minutes: 2,
    seq: {
      one: one(['SPREAD', 'CLOSED']),
      sync: same(['SPREAD', 'CLOSED']),
      cross: { L: ['CLOSED', 'SPREAD'], R: ['SPREAD', 'CLOSED'] },
    },
  },
  {
    id: 'one-two', access: 'pro', stage: 'up', yaw: 0.22, x: 0.08, fit: 0.175, release: false, idle: null, check: 'pose', minutes: 2,
    seq: {
      one: one(['ONE', 'BUNNY']),
      sync: same(['ONE', 'BUNNY']),
      cross: { L: ['BUNNY', 'ONE'], R: ['ONE', 'BUNNY'] },
    },
  },
  // Two-hand routines. Neighbouring steps of one hand must differ, or the counter cannot tell them apart.
  {
    id: 'fist-fan', access: 'free', stage: 'up', yaw: 0.22, x: 0.1, fit: 0.225, release: false, idle: null, check: 'pose', minutes: 2,
    routine: true, seq: duet(['SPREAD', 'FIST'], ['FIST', 'SPREAD']),
  },
  {
    id: 'ring-relay', access: 'pro', stage: 'up', yaw: 0.35, x: 0.1, fit: 0.2, release: false, idle: null, check: 'mixed', minutes: 2,
    routine: true, seq: duet(['I', 'PALM', 'R', 'PALM'], ['PALM', 'M', 'PALM', 'P']),
  },
  {
    id: 'two-rhythms', access: 'pro', stage: 'up', yaw: 0.22, x: 0.1, fit: 0.225, release: false, idle: null, check: 'pose', minutes: 3,
    routine: true, seq: duet(['EDGE', 'CLOSED', 'SPREAD', 'FIST'], ['THUMB', 'ONE', 'FIST', 'BUNNY']),
  },
];

const BY_ID = new Map(EXERCISES.map((e) => [e.id, e]));
export const getExercise = (id: ExerciseId): Exercise => {
  const e = BY_ID.get(id);
  if (!e) throw new Error(`Unknown exercise ${id}`);
  return e;
};

export const cycleLength = (ex: Exercise, mode: Mode) => ex.seq[mode].R.length;

/** Poses the two hands must show at step k (k grows without bound; the cycle repeats). */
export function stepAt(ex: Exercise, mode: Mode, k: number): Record<Side, PoseId | null> {
  const s = ex.seq[mode];
  const i = ((k % s.R.length) + s.R.length) % s.R.length;
  return { L: s.L[i] ?? null, R: s.R[i] ?? null };
}

/** Every pose an exercise can ask for — the camera classifier only chooses between these. */
export function posesOf(ex: Exercise): PoseId[] {
  const set = new Set<PoseId>();
  for (const m of Object.values(ex.seq)) for (const t of [m.L, m.R]) for (const p of t) if (p) set.add(p);
  return [...set];
}

export const TEMPO = { min: 20, max: 90, default: 40 } as const;
/** Milliseconds per step at a tempo in steps per minute. */
export const stepMs = (tempo: number) => 60000 / tempo;
/** In "release" exercises the finger touches for this share of the step, then the hand opens. */
export const RELEASE_AT = 0.65;
