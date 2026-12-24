/**
 * The camera frame normally fills the screen, so a part of it is hidden. Showing the whole frame makes
 * everything smaller by this factor (0.6 = "0.6×"). null: the frame fits almost exactly, no choice to offer.
 */
export function wideFactor(screenAspect: number, frameAspect: number): number | null {
  const r = screenAspect / frameAspect;
  if (!Number.isFinite(r) || r <= 0) return null;
  const f = Math.min(r, 1 / r);
  return f > 0.92 ? null : f;
}
