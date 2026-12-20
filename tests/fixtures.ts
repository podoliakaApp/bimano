import type { HandObservation, Landmark } from '../src/core/types';

type F = 'I' | 'M' | 'R' | 'P';
export interface HandSpec {
  ext?: Partial<Record<F, boolean>>;
  /** spread angle between fingers, radians */
  spread?: number;
  /** palm width factor: 1 = facing camera, ~0.3 = edge-on */
  width?: number;
  /** turn the whole hand on the image around the wrist, radians */
  rotate?: number;
  thumbOut?: boolean;
  /** thumb tip placed on this fingertip */
  touch?: F;
}

/** Synthetic 21-point hand, palm facing the camera, fingers up. Image coordinates (y grows down). */
export function hand(spec: HandSpec = {}): HandObservation {
  const ext: Record<F, boolean> = { I: true, M: true, R: true, P: true, ...spec.ext };
  const w = spec.width ?? 1;
  const spread = spec.spread ?? 0.04;
  const P: Landmark[] = new Array(21);
  const wrist = { x: 0.5, y: 0.8, z: 0 };
  P[0] = wrist;
  const fingers: [F, number, number][] = [['I', 5, -1.5], ['M', 9, -0.5], ['R', 13, 0.5], ['P', 17, 1.5]];
  for (const [f, base, k] of fingers) {
    const mcp = { x: 0.5 + k * 0.035 * w, y: 0.6, z: 0 };
    P[base] = mcp;
    const ang = k * spread;
    const dir = { x: Math.sin(ang), y: -Math.cos(ang) };
    const seg = 0.045;
    if (ext[f]) {
      for (let j = 1; j <= 3; j++) P[base + j] = { x: mcp.x + dir.x * seg * j, y: mcp.y + dir.y * seg * j, z: 0 };
    } else {
      // curled: up, then towards the camera, then back down near the palm
      P[base + 1] = { x: mcp.x, y: mcp.y - seg, z: 0 };
      P[base + 2] = { x: mcp.x, y: mcp.y - seg, z: -seg };
      P[base + 3] = { x: mcp.x, y: mcp.y - 0.005, z: -seg * 0.9 };
    }
  }
  // thumb
  P[1] = { x: 0.43, y: 0.75, z: 0 };
  if (spec.touch) {
    const t = P[{ I: 8, M: 12, R: 16, P: 20 }[spec.touch]];
    P[2] = { x: 0.42, y: 0.7, z: 0 };
    P[3] = { x: (0.42 + t.x) / 2, y: (0.7 + t.y) / 2, z: 0 };
    P[4] = { x: t.x + 0.005, y: t.y + 0.005, z: 0 };
  } else if (spec.thumbOut) {
    P[2] = { x: 0.39, y: 0.72, z: 0 };
    P[3] = { x: 0.35, y: 0.69, z: 0 };
    P[4] = { x: 0.31, y: 0.66, z: 0 };
  } else {
    // tucked against the palm / curled fingers
    P[2] = { x: 0.44, y: 0.7, z: -0.01 };
    P[3] = { x: 0.47, y: 0.66, z: -0.03 };
    P[4] = { x: 0.5, y: 0.64, z: -0.03 };
  }
  if (spec.rotate) {
    const c = Math.cos(spec.rotate), sn = Math.sin(spec.rotate);
    for (let i = 1; i < 21; i++) {
      const dx = P[i].x - wrist.x, dy = P[i].y - wrist.y;
      P[i] = { x: wrist.x + dx * c - dy * sn, y: wrist.y + dx * sn + dy * c, z: P[i].z };
    }
  }
  return { image: P };
}
