import type { HandLandmarker } from '@mediapipe/tasks-vision';
import type { Landmark } from '../core/types';
import { TrackerError, type HandTracker, type TrackerFrame } from './HandTracker';
import { assignSides } from './sides';

const WASM = './mediapipe/wasm';
const MODEL_LOCAL = './mediapipe/hand_landmarker.task';
/** Used only when the model was not bundled (development builds without `npm run fetch-model`). */
const MODEL_REMOTE = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

let landmarkerP: Promise<HandLandmarker> | null = null;

async function modelUrl(): Promise<string> {
  try {
    const r = await fetch(MODEL_LOCAL, { method: 'HEAD' });
    // dev servers answer unknown paths with index.html, so check the type too
    if (r.ok && !(r.headers.get('content-type') ?? '').includes('text/html')) return MODEL_LOCAL;
  } catch { /* fall through */ }
  return MODEL_REMOTE;
}

function loadLandmarker(): Promise<HandLandmarker> {
  landmarkerP ??= (async () => {
    const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
    const fs = await FilesetResolver.forVisionTasks(WASM);
    const modelAssetPath = await modelUrl();
    const opts = (delegate: 'GPU' | 'CPU') => ({
      baseOptions: { modelAssetPath, delegate },
      runningMode: 'VIDEO' as const,
      numHands: 2,
      minHandDetectionConfidence: 0.5,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
    try {
      return await HandLandmarker.createFromOptions(fs, opts('GPU'));
    } catch {
      return await HandLandmarker.createFromOptions(fs, opts('CPU'));
    }
  })();
  landmarkerP.catch(() => { landmarkerP = null; });
  return landmarkerP;
}

/** MediaPipe Hand Landmarker running in the WebView, ~15–20 analyses per second. */
export class WebHandTracker implements HandTracker {
  readonly video: HTMLVideoElement;
  swap = false;
  private stream: MediaStream | null = null;
  private running = false;
  private raf = 0;
  private lastT = -1;
  private lastRun = 0;
  private frames = 0;
  private probe = document.createElement('canvas');

  constructor() {
    this.video = document.createElement('video');
    this.video.playsInline = true;
    this.video.muted = true;
    this.video.setAttribute('playsinline', '');
    this.probe.width = 32;
    this.probe.height = 24;
  }

  async start(onFrame: (f: TrackerFrame) => void, onStatus?: (s: 'camera' | 'model' | 'ready') => void) {
    if (!navigator.mediaDevices?.getUserMedia) throw new TrackerError('unsupported');
    onStatus?.('camera');
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
    } catch (e) {
      const name = (e as DOMException).name;
      throw new TrackerError(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'unsupported');
    }
    this.video.srcObject = this.stream;
    await this.video.play().catch(() => {});
    onStatus?.('model');
    let lm: HandLandmarker;
    try {
      lm = await loadLandmarker();
    } catch {
      this.stop();
      throw new TrackerError('model');
    }
    if (!this.stream) return; // stopped while loading
    onStatus?.('ready');
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      const now = performance.now();
      // ~20 analyses per second keep the phone cool and are enough for 150 ms holds
      if (now - this.lastRun < 48 || this.video.readyState < 2 || this.video.currentTime === this.lastT) return;
      this.lastRun = now;
      this.lastT = this.video.currentTime;
      const r = lm.detectForVideo(this.video, now);
      // landmarks come as shares of the frame's width and height: bring x to the same unit as y,
      // so angles and distances are the same in portrait and landscape video
      const k = this.video.videoWidth / this.video.videoHeight || 1;
      const hands = assignSides(
        r.landmarks.map((pts, i) => ({ image: pts.map((p) => ({ x: p.x * k, y: p.y, z: p.z * k })), world: r.worldLandmarks?.[i] as Landmark[] | undefined })),
        this.swap,
        k,
      );
      onFrame({ hands, raw: r.landmarks as Landmark[][], now, brightness: ++this.frames % 10 === 0 ? this.brightness() : undefined });
    };
    loop();
  }

  private brightness(): number | undefined {
    const g = this.probe.getContext('2d', { willReadFrequently: true });
    if (!g) return undefined;
    g.drawImage(this.video, 0, 0, this.probe.width, this.probe.height);
    const d = g.getImageData(0, 0, this.probe.width, this.probe.height).data;
    let s = 0;
    for (let i = 0; i < d.length; i += 4) s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    return s / (d.length / 4) / 255;
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video.srcObject = null;
  }
}

/** Preload the model while the user reads the exercise screen. */
export const warmUpTracker = () => { void loadLandmarker().catch(() => {}); };
