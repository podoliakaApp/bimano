export type Side = 'L' | 'R';

/** Hand poses. I/M/R/P = thumb touches index/middle/ring/pinky. */
export type PoseId =
  | 'I' | 'M' | 'R' | 'P'
  | 'OPEN' | 'FIST' | 'EDGE' | 'PALM'
  | 'BUNNY' | 'THUMB' | 'SPREAD' | 'CLOSED' | 'ONE';

export const TOUCH_POSES = ['I', 'M', 'R', 'P'] as const;
export type TouchPose = (typeof TOUCH_POSES)[number];
export const isTouchPose = (p: PoseId | null | undefined): p is TouchPose =>
  p === 'I' || p === 'M' || p === 'R' || p === 'P';

/** one = right hand only, sync = both hands the same, cross = hands do different steps. */
export type Mode = 'one' | 'sync' | 'cross';
export const MODES: Mode[] = ['one', 'sync', 'cross'];

export type ExerciseId = 'rings' | 'fist-edge-palm' | 'rock-bunny' | 'thumb-switch' | 'finger-fan' | 'one-two'
  | 'fist-fan' | 'ring-relay' | 'two-rhythms';

/** Where the 3D hands live: upright, palms to the viewer, or in front of the chest, backs to the viewer (thumbs up). */
export type Stage = 'up' | 'side';

/** touch = thumb-to-fingertip contact, pose = whole-hand shape / orientation, mixed = both in one exercise. */
export type CheckKind = 'touch' | 'pose' | 'mixed';

export type Track = (PoseId | null)[];
export interface Sequence { L: Track; R: Track }

export interface Exercise {
  id: ExerciseId;
  access: 'free' | 'pro';
  stage: Stage;
  /** Inward yaw of upright hands, radians. */
  yaw: number;
  /** Half the distance between the hands, and half the width that must fit in the frame (scene units, both measured on the larger hands). */
  x: number;
  fit: number;
  /** Hands open again after each touch (rings). */
  release: boolean;
  /** Pose shown when a hand has no step. */
  idle: PoseId | null;
  check: CheckKind;
  /** Typical session length shown on the card, minutes. */
  minutes: number;
  seq: Record<Mode, Sequence>;
  /** Two-hand routine: each hand always has its own part, so there is no mode to choose. */
  routine?: true;
}

export interface Landmark { x: number; y: number; z?: number }

export interface HandObservation {
  /** 21 points, normalised image coordinates (0..1), already mirrored to the user's view. */
  image: Landmark[];
  /** 21 points in metres relative to the hand centre, when the tracker provides them. */
  world?: Landmark[];
}

export type Hands = Partial<Record<Side, HandObservation>>;

export interface Session {
  id: string;
  exerciseId: ExerciseId;
  mode: Mode;
  tempo: number;
  startedAt: number;
  durationSec: number;
  withCamera: boolean;
  correct: number;
  errors: number;
  avgStepSec: number | null;
}
