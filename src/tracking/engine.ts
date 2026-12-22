import { createLandmarker, detect, type Delegate, type Detection } from './landmarker';

const at = (path: string) => new URL(path, document.baseURI).href;
const WASM = () => at('mediapipe/wasm');
const MODEL_LOCAL = () => at('mediapipe/hand_landmarker.task');
/** Used only when the model was not bundled (development builds without `npm run fetch-model`). */
const MODEL_REMOTE = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export interface Analysis extends Detection { brightness?: number }
export interface Engine {
  readonly delegate: Delegate;
  /** How many hands to look for. */
  setHands(count: 1 | 2): void;
  /** Analyses the current video frame. Call again only after the previous call has settled. */
  analyse(video: HTMLVideoElement, now: number, probe: boolean): Promise<Analysis>;
}

async function modelUrl(): Promise<string> {
  try {
    const r = await fetch(MODEL_LOCAL(), { method: 'HEAD' });
    // dev servers answer unknown paths with index.html, so check the type too
    if (r.ok && !(r.headers.get('content-type') ?? '').includes('text/html')) return MODEL_LOCAL();
  } catch { /* fall through */ }
  return MODEL_REMOTE;
}

function workerEngine(model: string): Promise<Engine> {
  return new Promise((resolve, reject) => {
    if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') { reject(new Error('no worker support')); return; }
    const w = new Worker(new URL('./hand.worker.ts', import.meta.url), { type: 'module' });
    let settle: { ok: (a: Analysis) => void; fail: (e: Error) => void } | null = null;
    const fail = (message: string) => {
      const e = new Error(message);
      clearTimeout(timer);
      w.terminate();
      settle?.fail(e);
      reject(e);
    };
    const timer = window.setTimeout(() => fail('worker start timed out'), 30_000);
    w.onerror = (e) => fail(e.message || 'worker error');
    w.onmessage = ({ data }) => {
      if (data.type === 'failed') fail(data.message);
      else if (data.type === 'ready') {
        clearTimeout(timer);
        resolve({
          delegate: data.delegate,
          setHands: (count) => w.postMessage({ type: 'hands', count }),
          analyse: async (video, _now, probe) => {
            const frame = await createImageBitmap(video);
            return new Promise((ok, no) => {
              settle = { ok, fail: no };
              w.postMessage({ type: 'frame', frame, probe }, [frame]);
            });
          },
        });
      } else if (data.error) settle?.fail(new Error(data.error));
      else settle?.ok({ ...data.result, brightness: data.brightness });
    };
    w.postMessage({ type: 'init', wasm: WASM(), model, sample: at('art/finger-fan.webp') });
  });
}

/** For WebViews that cannot run the model in a worker. */
async function mainThreadEngine(model: string): Promise<Engine> {
  let delegate: Delegate = 'GPU';
  const lm = await createLandmarker(WASM(), model, false, 'GPU').catch(() => {
    delegate = 'CPU';
    return createLandmarker(WASM(), model, false, 'CPU');
  });
  return { delegate, setHands: (numHands) => void lm.setOptions({ numHands }), analyse: async (video, now) => detect(lm, video, now) };
}

let engineP: Promise<Engine> | null = null;
export function loadEngine(): Promise<Engine> {
  engineP ??= (async () => {
    const model = await modelUrl();
    try {
      return await workerEngine(model);
    } catch (e) {
      console.warn('[tracking] worker unavailable, using the main thread:', e);
      return mainThreadEngine(model);
    }
  })();
  engineP.catch(() => { engineP = null; });
  return engineP;
}
