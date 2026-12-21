import type { Hands, Landmark, Side } from '../core/types';

export interface RawHand { image: Landmark[]; world?: Landmark[] }

/**
 * Which detected hand is the user's left and which is the right.
 * The model's own left/right label is unreliable on front-camera frames, so we go by position:
 * the frame is not mirrored, so the user's right hand appears on the left half of the image.
 * `frameWidth` is the frame's width in landmark units (its aspect ratio once x is scaled).
 * With two hands the one further left on the image is the right hand; one hand goes by its half.
 */
export function assignSides(raw: RawHand[], swap = false, frameWidth = 1): Hands {
  const hands: Hands = {};
  const flip = (s: Side): Side => (swap ? (s === 'L' ? 'R' : 'L') : s);
  const byX = [...raw].sort((a, b) => a.image[0].x - b.image[0].x);
  if (byX.length >= 2) {
    hands[flip('R')] = byX[0];
    hands[flip('L')] = byX[byX.length - 1];
  } else if (byX.length === 1) {
    hands[flip(byX[0].image[0].x < frameWidth / 2 ? 'R' : 'L')] = byX[0];
  }
  return hands;
}
