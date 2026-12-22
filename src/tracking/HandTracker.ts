import type { Hands, Landmark } from '../core/types';

export interface TrackerFrame {
  /** Hands by the user's side (left/right as the user sees them in a mirror). */
  hands: Hands;
  /** Raw image landmarks of every detected hand, for drawing the overlay. */
  raw: Landmark[][];
  now: number;
  /** Speed of recognition, for diagnostics. */
  speed: { ms: number; perSecond: number; delegate: string };
  /** Mean frame brightness 0..1, measured about twice a second. */
  brightness?: number;
}

export type TrackerErrorCode = 'denied' | 'unsupported' | 'model';
export class TrackerError extends Error {
  constructor(readonly code: TrackerErrorCode, message?: string) {
    super(message ?? code);
  }
}

/**
 * Source of hand landmarks. The web implementation runs MediaPipe in the WebView;
 * a native plugin (Swift / Kotlin + MediaPipe Tasks) can implement the same interface later
 * without touching the exercise core or the screens.
 */
export interface HandTracker {
  /** Opens the front camera and starts delivering frames. Rejects with TrackerError. */
  start(onFrame: (f: TrackerFrame) => void, onStatus?: (s: 'camera' | 'model' | 'ready') => void): Promise<void>;
  stop(): void;
  /** Camera preview to show on screen (web implementation), or null if the preview is drawn natively. */
  readonly video: HTMLVideoElement | null;
  /** The model may confuse left and right; the user can swap them. */
  swap: boolean;
}
