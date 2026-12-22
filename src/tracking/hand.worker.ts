/// <reference lib="webworker" />
import type { HandLandmarker } from '@mediapipe/tasks-vision';
import { createLandmarker, detect, type Delegate } from './landmarker';

// Hand recognition off the UI thread: analysing a frame takes tens of milliseconds on a phone,
// and on the main thread that time is taken from the camera preview, the 3D hands and the buttons.
let lm: HandLandmarker | null = null;
/** MediaPipe wants ever-growing timestamps, also across the speed test and the camera. */
let clock = 0;
const run = (l: HandLandmarker, frame: TexImageSource) => detect(l, frame, (clock = Math.max(clock + 1, performance.now())));

/** Median time of one analysis of a picture with two hands, after a warm-up that compiles the GPU programs. */
function speed(l: HandLandmarker, sample: TexImageSource): number {
  run(l, sample);
  run(l, sample);
  const ms = [0, 1, 2].map(() => {
    const t = performance.now();
    run(l, sample);
    return performance.now() - t;
  });
  return ms.sort((a, b) => a - b)[1];
}

/** Which of GPU and CPU is faster differs a lot between phones, so measure both and keep the winner. */
async function fastest(wasm: string, model: string, sampleUrl: string): Promise<{ lm: HandLandmarker; delegate: Delegate }> {
  const sample = await createImageBitmap(await (await fetch(sampleUrl)).blob());
  let best: { lm: HandLandmarker; delegate: Delegate; ms: number } | null = null;
  for (const delegate of ['GPU', 'CPU'] as const) {
    let l: HandLandmarker | null = null;
    try {
      l = await createLandmarker(wasm, model, true, delegate);
      const ms = speed(l, sample);
      if (best && best.ms <= ms) { l.close(); continue; }
      best?.lm.close();
      best = { lm: l, delegate, ms };
      if (ms < 25) break; // faster than the camera: nothing to gain
    } catch (e) { console.warn(`[tracking] ${delegate} is not available:`, e); l?.close(); }
  }
  sample.close();
  if (!best) throw new Error('neither GPU nor CPU works');
  return best;
}

self.onmessage = async (e: MessageEvent) => {
  const m = e.data;
  if (m.type === 'init') {
    try {
      const r = await fastest(m.wasm, m.model, m.sample);
      lm = r.lm;
      self.postMessage({ type: 'ready', delegate: r.delegate });
    } catch (err) {
      self.postMessage({ type: 'failed', message: String(err) });
    }
    return;
  }
  if (m.type === 'hands') {
    // looking for a second hand that never comes means a full search in every frame
    await lm?.setOptions({ numHands: m.count });
    return;
  }
  const frame = m.frame as ImageBitmap;
  try {
    const result = run(lm!, frame);
    self.postMessage({ type: 'result', result, brightness: m.probe ? brightness(frame) : undefined });
  } catch (err) {
    self.postMessage({ type: 'result', error: String(err) });
  } finally {
    frame.close();
  }
};

let probe: OffscreenCanvasRenderingContext2D | null = null;
function brightness(frame: ImageBitmap): number | undefined {
  probe ??= new OffscreenCanvas(32, 24).getContext('2d', { willReadFrequently: true });
  if (!probe) return undefined;
  probe.drawImage(frame, 0, 0, 32, 24);
  const d = probe.getImageData(0, 0, 32, 24).data;
  let s = 0;
  for (let i = 0; i < d.length; i += 4) s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  return s / (d.length / 4) / 255;
}
