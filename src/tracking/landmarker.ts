import type { HandLandmarker } from '@mediapipe/tasks-vision';

/** One analysed frame, as plain data that can cross the worker boundary. */
export interface Detection {
  landmarks: { x: number; y: number; z: number }[][];
  world: { x: number; y: number; z: number }[][];
}

/**
 * Creates the MediaPipe hand landmarker: GPU first, CPU as a fallback.
 * `inWorker`: module workers cannot load the classic runtime script, so they use the ES module build.
 */
export async function createLandmarker(wasmBase: string, model: string, inWorker: boolean): Promise<HandLandmarker> {
  const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
  const fs = await FilesetResolver.forVisionTasks(wasmBase, inWorker);
  const opts = (delegate: 'GPU' | 'CPU') => ({
    baseOptions: { modelAssetPath: model, delegate },
    runningMode: 'VIDEO' as const,
    numHands: 2,
    minHandDetectionConfidence: 0.5,
    minHandPresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
    ...(inWorker ? { canvas: new OffscreenCanvas(1, 1) } : {}),
  });
  try {
    return await HandLandmarker.createFromOptions(fs, opts('GPU'));
  } catch {
    return await HandLandmarker.createFromOptions(fs, opts('CPU'));
  }
}

export function detect(lm: HandLandmarker, frame: TexImageSource, now: number): Detection {
  const r = lm.detectForVideo(frame, now);
  const plain = (hands: { x: number; y: number; z: number }[][]) => hands.map((h) => h.map(({ x, y, z }) => ({ x, y, z })));
  return { landmarks: plain(r.landmarks), world: plain(r.worldLandmarks ?? []) };
}
