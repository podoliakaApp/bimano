import { TOUCH_POSES, isTouchPose, type CheckKind, type HandObservation, type Landmark, type PoseId, type TouchPose } from './types';

/**
 * Pose recognition from the 21 MediaPipe hand landmarks.
 * Indices: 0 wrist; thumb 1-4; index 5-8; middle 9-12; ring 13-16; pinky 17-20.
 * Thresholds are starting values from the MVP 1 spec; calibrate them on real recordings.
 */
export const THRESHOLDS = {
  /** thumb tip to a fingertip, in hand lengths: rings up to 0.27, open hands from 0.43 */
  touch: 0.3,
  release: 0.4,
  /**
   * Fingers bunched together: the thumb is this much (hand lengths) or less further from the wanted fingertip than
   * from the nearest one. Neighbouring tips of separate fingers are 0.24+ apart, so a real miss stays above it.
   */
  bunched: 0.12,
  /** fingertip-to-wrist over middle-joint-to-wrist: straight fingers measure 1.25-1.55, curled ones 0.6-1.0 */
  straight: 1.15,
  bent: 1.08,
  /** thumb tip to the base of the little finger, in palm widths: raised thumb 1.7-2.2, tucked 0.7-1.25 */
  thumbOut: 1.5,
  thumbIn: 1.4,
  /**
   * thumb tip to the middle joint of the index finger on the image, in hand lengths: raised thumb 0.75-1.26, fist up to
   * 0.44. Seen from the back the fist hides the thumb, and the 3D points then put it far out; the image does not.
   */
  thumbUp: 0.62,
  thumbDown: 0.5,
  /** the same reach on the image: curled fingers seen from the back stay under this, straight ones measure 1.3+ */
  curledFlat: 1,
  /** mean distance between neighbouring fingertips, in hand lengths: fan 0.46-0.64, closed 0.24-0.36 */
  spread: 0.42,
  closed: 0.37,
  /** how far the palm is turned away from the camera: edges measure 0.1-0.7, flat palms up to -0.03 */
  edgeTurn: 0.06,
  palmTurn: 0.02,
  /** a hand lying on its edge: angle of the knuckle line on the image, degrees from horizontal */
  edgeAngle: 55,
};

export const TIP: Record<TouchPose, number> = { I: 8, M: 12, R: 16, P: 20 };
const JOINTS = { I: [6, 8], M: [10, 12], R: [14, 16], P: [18, 20] } as const;
type Finger = keyof typeof JOINTS;
const FINGERS = ['I', 'M', 'R', 'P'] as const;

const d3 = (a: Landmark, b: Landmark) => Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));
const d2 = (a: Landmark, b: Landmark) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * How far a finger reaches: fingertip-to-wrist over middle-joint-to-wrist. Above 1 the finger is straight.
 * Unlike the bend along the finger, it holds when a fist faces the camera and the curl points at the lens.
 */
export function reach(P: Landmark[], f: Finger, dist = d3): number {
  const [mid, tip] = JOINTS[f];
  return dist(P[tip], P[0]) / (dist(P[mid], P[0]) || 1);
}

/** Hand scale on the image: wrist to the base of the middle finger. */
export const handScale = (P: Landmark[]) => d2(P[0], P[9]) || 1;

export interface Features {
  reach: Record<Finger, number>;
  ext: Record<Finger, boolean>;
  bent: Record<Finger, boolean>;
  thumb: number;
  /** thumb tip to the middle joint of the index finger, on the image */
  thumbRise: number;
  /** every finger looks curled on the image, whatever the 3D points say */
  curled: boolean;
  gap: number;
  /** knuckle line angle on the image: 0 = horizontal, 90 = vertical */
  knuckleAngle: number;
  /** > 0 = the hand is seen edge-on, < 0 = the palm (or the back) faces the camera */
  turn: number;
}

export function features(h: HandObservation): Features {
  const W = h.world && h.world.length === 21 ? h.world : h.image; // metric 3D points when the tracker gives them
  const P = h.image;
  const S = handScale(P);
  const T = THRESHOLDS;
  const r = {} as Features['reach'], ext = {} as Features['ext'], bent = {} as Features['bent'];
  for (const f of FINGERS) {
    r[f] = reach(W, f);
    ext[f] = r[f] > T.straight;
    bent[f] = r[f] < T.bent;
  }
  const gap = (d2(P[8], P[12]) + d2(P[12], P[16]) + d2(P[16], P[20])) / 3 / S;
  const knuckleAngle = (Math.atan2(Math.abs(P[17].y - P[5].y), Math.abs(P[17].x - P[5].x)) * 180) / Math.PI;
  return {
    reach: r, ext, bent, gap, knuckleAngle,
    thumb: d3(W[4], W[17]) / (d3(W[5], W[17]) || 1),
    thumbRise: d2(P[4], P[6]) / S,
    curled: FINGERS.every((f) => reach(P, f, d2) < T.curledFlat),
    turn: palmSideways(W) - d2(P[5], P[17]) / S,
  };
}

/** Share of the palm normal that points left/right: near 1 = the palm faces sideways. */
function palmSideways(W: Landmark[]): number {
  const v = (i: number) => [W[i].x - W[0].x, W[i].y - W[0].y, (W[i].z ?? 0) - (W[0].z ?? 0)];
  const a = v(5), b = v(17);
  const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  return Math.abs(n[0]) / (Math.hypot(n[0], n[1], n[2]) || 1);
}

/**
 * Which of the candidate shapes the hand shows, or null when it is in between.
 * Only poses the current exercise uses are considered, so FIST is not confused with THUMB
 * in an exercise that never asks for THUMB, and so on.
 */
export function classifyShape(h: HandObservation, candidates: readonly PoseId[]): PoseId | null {
  const T = THRESHOLDS;
  const { ext, bent, gap, thumb, thumbRise, curled, turn, knuckleAngle } = features(h);
  const pick = (p: PoseId) => (candidates.includes(p) ? p : null);
  const nExt = FINGERS.filter((f) => ext[f]).length;
  const nBent = FINGERS.filter((f) => bent[f]).length;

  if ((nExt === 0 && nBent >= 3) || (pick('THUMB') && curled)) {
    if (!pick('THUMB')) return pick('FIST');
    if (thumb <= T.thumbIn || thumbRise <= T.thumbDown) return pick('FIST');
    return thumb >= T.thumbOut && thumbRise >= T.thumbUp ? 'THUMB' : null;
  }
  // the ring and little fingers hide behind the thumb here: one of them clearly bent is enough
  const outerDown = !ext.R && !ext.P && (bent.R || bent.P);
  if (ext.I && ext.M && outerDown) return pick('BUNNY');
  if (ext.I && bent.M && outerDown) return pick('ONE');

  // Fingers of a hand on its edge hide each other, so three straight ones are enough for a flat hand.
  if (nExt >= 3 && (pick('PALM') || pick('EDGE'))) {
    if (!pick('EDGE')) return 'PALM'; // nothing to confuse it with, however the hand is turned
    if (knuckleAngle >= T.edgeAngle || turn >= T.edgeTurn) return pick('EDGE');
    if (pick('PALM')) return turn <= T.palmTurn ? 'PALM' : null;
  }
  if (nExt === 4) return gap >= T.spread ? pick('SPREAD') : gap <= T.closed ? pick('CLOSED') : null;
  return null;
}

/**
 * Thumb tip to each fingertip, in hand lengths. The image alone misses rings turned to the camera, the 3D points
 * alone are noisy: a touch is a touch when either of them says so.
 */
export function touchDistances(h: HandObservation): Record<TouchPose, number> {
  const P = h.image, W = h.world && h.world.length === 21 ? h.world : null;
  const S = handScale(P), SW = W ? d3(W[0], W[9]) || 1 : 1;
  const r = {} as Record<TouchPose, number>;
  for (const f of TOUCH_POSES) {
    const flat = d2(P[4], P[TIP[f]]) / S;
    r[f] = W ? Math.min(flat, d3(W[4], W[TIP[f]]) / SW) : flat;
  }
  return r;
}

/**
 * Thumb-to-fingertip contact with hysteresis: a touch starts below `touch` and holds until the distance
 * grows past `release` or the thumb reaches another finger.
 */
export function classifyTouch(h: HandObservation, prev: TouchPose | null): TouchPose | null {
  const r = touchDistances(h);
  const best = TOUCH_POSES.reduce((a, b) => (r[b] < r[a] ? b : a));
  if (r[best] < THRESHOLDS.touch) return best;
  return prev && r[prev] < THRESHOLDS.release ? prev : null;
}

/**
 * How clearly the thumb touches `wanted`: 'clear' = it is the nearest fingertip and the others keep away,
 * 'bunched' = others are about as near, 'no' = another fingertip is plainly nearer, or nothing is touched.
 * Some hands cannot keep the other fingers away from the ring; which tip is nearest is then down to chance.
 */
export function touchClarity(r: Record<TouchPose, number>, wanted: TouchPose): 'clear' | 'bunched' | 'no' {
  const T = THRESHOLDS;
  const other = Math.min(...TOUCH_POSES.filter((f) => f !== wanted).map((f) => r[f]));
  if (r[wanted] >= T.touch || r[wanted] - other > T.bunched) return 'no';
  return other - r[wanted] > T.bunched ? 'clear' : 'bunched';
}

/** What the hand shows, for the exercise's kind of check. */
export function classify(h: HandObservation, check: CheckKind, candidates: readonly PoseId[], prev: PoseId | null): PoseId | null {
  if (check === 'pose') return classifyShape(h, candidates);
  const touch = classifyTouch(h, isTouchPose(prev) ? prev : null);
  if (touch || check === 'touch') return touch;
  // a ring that is only half open is not an open palm yet
  return Math.min(...Object.values(touchDistances(h))) < THRESHOLDS.release ? null : classifyShape(h, candidates);
}
