import type { HandObservation, Landmark, PoseId, TouchPose } from './types';

/**
 * Pose recognition from the 21 MediaPipe hand landmarks.
 * Indices: 0 wrist; thumb 1-4; index 5-8; middle 9-12; ring 13-16; pinky 17-20.
 * Thresholds are starting values from the MVP 1 spec; calibrate them on real recordings.
 */
export const THRESHOLDS = {
  touch: 0.25,
  release: 0.35,
  straight: 0.84,
  bent: 0.62,
  thumbStraight: 0.8,
  thumbOut: 0.55,
  spread: 0.35,
  closed: 0.2,
  /** a finger counts as roughly open for flat-hand poses */
  open: 0.75,
  /** angle of the knuckle line (index base → pinky base) on the image, degrees from horizontal */
  edgeAngle: 55,
  palmAngle: 35,
};

export const TIP: Record<TouchPose, number> = { I: 8, M: 12, R: 16, P: 20 };
const CHAIN = { T: [1, 2, 3, 4], I: [5, 6, 7, 8], M: [9, 10, 11, 12], R: [13, 14, 15, 16], P: [17, 18, 19, 20] } as const;
type Finger = keyof typeof CHAIN;

const d3 = (a: Landmark, b: Landmark) => Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));
const d2 = (a: Landmark, b: Landmark) => Math.hypot(a.x - b.x, a.y - b.y);

/** 1 = straight finger, ~0.4 = fully curled. Base-to-tip distance over the sum of segment lengths. */
export function straightness(P: Landmark[], f: Finger): number {
  const [a, b, c, t] = CHAIN[f].map((i) => P[i]);
  const len = d3(a, b) + d3(b, c) + d3(c, t);
  return len > 0 ? d3(a, t) / len : 0;
}

/** Hand scale on the image: wrist to the base of the middle finger. */
export const handScale = (P: Landmark[]) => d2(P[0], P[9]) || 1;

export interface Features {
  st: Record<'I' | 'M' | 'R' | 'P', number>;
  ext: Record<'I' | 'M' | 'R' | 'P', boolean>;
  bent: Record<'I' | 'M' | 'R' | 'P', boolean>;
  /** fingers that are at least roughly straight */
  open: number;
  thumbOut: boolean;
  gap: number;
  /** knuckle line angle on the image: 0 = horizontal (palm flat on the table), 90 = vertical (hand on its edge) */
  knuckleAngle: number;
  /** palm normal from 3D landmarks, |x| share: near 1 = palm faces sideways (edge) */
  sideways: number | null;
}

export function features(h: HandObservation): Features {
  const P3 = h.world && h.world.length === 21 ? h.world : h.image;
  const P = h.image;
  const S = handScale(P);
  const st = { I: straightness(P3, 'I'), M: straightness(P3, 'M'), R: straightness(P3, 'R'), P: straightness(P3, 'P') };
  const T = THRESHOLDS;
  const ext = { I: st.I > T.straight, M: st.M > T.straight, R: st.R > T.straight, P: st.P > T.straight };
  const bent = { I: st.I < T.bent, M: st.M < T.bent, R: st.R < T.bent, P: st.P < T.bent };
  const thumbOut = straightness(P3, 'T') > T.thumbStraight && d2(P[4], P[5]) / S > T.thumbOut;
  const gap = (d2(P[8], P[12]) + d2(P[12], P[16]) + d2(P[16], P[20])) / 3 / S;
  const open = (['I', 'M', 'R', 'P'] as const).filter((k) => st[k] > T.open).length;
  const knuckleAngle = (Math.atan2(Math.abs(P[17].y - P[5].y), Math.abs(P[17].x - P[5].x)) * 180) / Math.PI;
  return { st, ext, bent, open, thumbOut, gap, knuckleAngle, sideways: palmSideways(h.world) };
}

/**
 * Share of the palm normal that points left/right, from world landmarks (metres, camera axes).
 * The normal is the cross product of wrist→index base and wrist→pinky base.
 */
function palmSideways(W: Landmark[] | undefined): number | null {
  if (!W || W.length !== 21) return null;
  const a = [W[5].x - W[0].x, W[5].y - W[0].y, (W[5].z ?? 0) - (W[0].z ?? 0)];
  const b = [W[17].x - W[0].x, W[17].y - W[0].y, (W[17].z ?? 0) - (W[0].z ?? 0)];
  const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = Math.hypot(n[0], n[1], n[2]);
  return len > 0 ? Math.abs(n[0]) / len : null;
}

/**
 * Which of the candidate shapes the hand shows, or null when it is in between.
 * Only poses the current exercise uses are considered, so FIST is not confused with THUMB
 * in an exercise that never asks for THUMB, and so on.
 */
export function classifyShape(h: HandObservation, candidates: readonly PoseId[]): PoseId | null {
  const f = features(h);
  const has = (p: PoseId) => candidates.includes(p);
  const { ext, bent } = f;
  const allBent = bent.I && bent.M && bent.R && bent.P;
  const allExt = ext.I && ext.M && ext.R && ext.P;

  if (allBent) {
    if (has('THUMB') && f.thumbOut) return 'THUMB';
    return has('FIST') ? 'FIST' : null;
  }
  if (has('BUNNY') && ext.I && ext.M && bent.R && bent.P) return 'BUNNY';
  if (has('ONE') && ext.I && bent.M && bent.R && bent.P) return 'ONE';
  if (allExt && (has('SPREAD') || has('CLOSED'))) {
    if (f.gap >= THRESHOLDS.spread) return has('SPREAD') ? 'SPREAD' : null;
    if (f.gap <= THRESHOLDS.closed) return has('CLOSED') ? 'CLOSED' : null;
    return null;
  }
  // Flat hand on the table. Seen by a phone standing in front, the knuckle line lies flat for the palm
  // and stands up for the edge; its length barely changes, so the angle is what tells them apart.
  // Fingers of a hand on its edge hide each other, so "roughly open" is enough here.
  if ((has('PALM') || has('EDGE')) && f.open >= 3) {
    const T = THRESHOLDS;
    if (f.knuckleAngle >= T.edgeAngle) return has('EDGE') ? 'EDGE' : null;
    if (f.knuckleAngle <= T.palmAngle) return has('PALM') ? 'PALM' : null;
    // in between: let the 3D palm normal decide, when the tracker gives one
    if (f.sideways !== null) {
      if (f.sideways > 0.7) return has('EDGE') ? 'EDGE' : null;
      if (f.sideways < 0.4) return has('PALM') ? 'PALM' : null;
    }
    return null;
  }
  return null;
}

/**
 * Thumb-to-fingertip contact with hysteresis: a touch starts below `touch`
 * and holds until the distance grows past `release`.
 */
export function classifyTouch(h: HandObservation, prev: TouchPose | null): TouchPose | null {
  const P = h.image;
  const S = handScale(P);
  const r = (f: TouchPose) => d2(P[4], P[TIP[f]]) / S;
  if (prev && r(prev) < THRESHOLDS.release) return prev;
  let best: TouchPose | null = null;
  let bd = Infinity;
  for (const f of ['I', 'M', 'R', 'P'] as const) {
    const v = r(f);
    if (v < bd) { bd = v; best = f; }
  }
  return bd < THRESHOLDS.touch ? best : null;
}
