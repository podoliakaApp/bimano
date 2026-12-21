/// <reference lib="webworker" />
import type { HandLandmarker } from '@mediapipe/tasks-vision';
import { createLandmarker, detect } from './landmarker';

// Hand recognition off the UI thread: analysing a frame takes tens of milliseconds on a phone,
// and on the main thread that time is taken from the camera preview, the 3D hands and the buttons.
let lm: HandLandmarker | null = null;

self.onmessage = async (e: MessageEvent) => {
  const m = e.data;
  if (m.type === 'init') {
    try {
      lm = await createLandmarker(m.wasm, m.model, true);
      // the first run compiles the GPU programs: do it now, not when the camera opens
      const c = new OffscreenCanvas(64, 48);
      c.getContext('2d')!.fillRect(0, 0, 64, 48);
      detect(lm, c as unknown as TexImageSource, m.now);
      self.postMessage({ type: 'ready' });
    } catch (err) {
      self.postMessage({ type: 'failed', message: String(err) });
    }
    return;
  }
  const frame = m.frame as ImageBitmap;
  try {
    const result = detect(lm!, frame, m.now);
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
