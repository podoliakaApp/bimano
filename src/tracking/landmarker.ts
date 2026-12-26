import type { HandLandmarker } from '@mediapipe/tasks-vision';

/** One analysed frame, as plain data that can cross the worker boundary. */
export interface Detection {
  landmarks: { x: number; y: number; z: number }[][];
  world: { x: number; y: number; z: number }[][];
}

/**
 * MediaPipe sends usage metrics to Google (see its README, "Privacy Notice"). Dactimo promises that nothing
 * leaves the device, so these requests fail inside the app; MediaPipe then stops trying.
 */
const METRICS = 'odml.pa.googleapis.com';
let blocked = false;
function blockMetrics() {
  if (blocked) return;
  blocked = true;
  const realFetch = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    return url.includes(METRICS) ? Promise.reject(new TypeError('metrics are off')) : realFetch.call(globalThis, input, init);
  };
  const realOpen = XMLHttpRequest.prototype.open as (...a: unknown[]) => void;
  XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, method: string, url: string | URL, ...rest: unknown[]) {
    if (String(url).includes(METRICS)) throw new TypeError('metrics are off');
    realOpen.call(this, method, url, ...rest);
  } as typeof XMLHttpRequest.prototype.open;
}

export type Delegate = 'GPU' | 'CPU';

/**
 * Creates the MediaPipe hand landmarker.
 * `inWorker`: module workers cannot load the classic runtime script, so they use the ES module build.
 */
export async function createLandmarker(wasmBase: string, model: string, inWorker: boolean, delegate: Delegate): Promise<HandLandmarker> {
  blockMetrics();
  const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
  const fs = await FilesetResolver.forVisionTasks(wasmBase, inWorker);
  // MediaPipe takes the runtime's factory from the module when it is first evaluated and then drops it;
  // a different URL per delegate makes the worker evaluate the module again
  if (inWorker) fs.wasmLoaderPath = `${fs.wasmLoaderPath}?${delegate}`;
  return HandLandmarker.createFromOptions(fs, {
    baseOptions: { modelAssetPath: model, delegate },
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: 0.35,
    minHandPresenceConfidence: 0.35,
    minTrackingConfidence: 0.4,
    ...(inWorker ? { canvas: new OffscreenCanvas(1, 1) } : {}),
  });
}

export function detect(lm: HandLandmarker, frame: TexImageSource, now: number): Detection {
  const r = lm.detectForVideo(frame, now);
  const plain = (hands: { x: number; y: number; z: number }[][]) => hands.map((h) => h.map(({ x, y, z }) => ({ x, y, z })));
  return { landmarks: plain(r.landmarks), world: plain(r.worldLandmarks ?? []) };
}
