import type { Landmark } from '../core/types';
import { loadEngine, type Engine } from './engine';
import { TrackerError, type HandTracker, type TrackerFrame } from './HandTracker';
import { assignSides } from './sides';

/** MediaPipe Hand Landmarker inside the WebView, in a worker where possible. */
export class WebHandTracker implements HandTracker {
  readonly video: HTMLVideoElement;
  swap = false;
  private stream: MediaStream | null = null;
  private running = false;
  private raf = 0;
  /** changes on every start and stop, so work left over from an earlier start is dropped */
  private session = 0;

  /** `hands`: how many hands the exercise mode uses. */
  constructor(private readonly hands: 1 | 2 = 2) {
    this.video = document.createElement('video');
    this.video.playsInline = true;
    this.video.muted = true;
    this.video.setAttribute('playsinline', '');
    // without a poster Android's WebView shows its own: a huge play button on black
    this.video.poster = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  }

  async start(onFrame: (f: TrackerFrame) => void, onStatus?: (s: 'camera' | 'model' | 'ready') => void) {
    if (!navigator.mediaDevices?.getUserMedia) throw new TrackerError('unsupported');
    const session = ++this.session;
    onStatus?.('camera');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
        audio: false,
      });
    } catch (e) {
      const name = (e as DOMException).name;
      throw new TrackerError(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'unsupported');
    }
    if (session !== this.session) { stream.getTracks().forEach((t) => t.stop()); return; } // closed while asking for the camera
    this.stream = stream;
    this.video.srcObject = stream;
    await this.video.play().catch(() => {});
    onStatus?.('model');
    let engine: Engine;
    try {
      engine = await loadEngine();
    } catch {
      if (session !== this.session) return;
      this.stop();
      throw new TrackerError('model');
    }
    if (session !== this.session) return; // closed while loading
    engine.setHands(this.hands);
    onStatus?.('ready');
    this.running = true;
    this.loop(engine, onFrame);
  }

  private loop(engine: Engine, onFrame: (f: TrackerFrame) => void) {
    let busy = false, lastT = -1, frames = 0, lastDone = 0, ms = 0, gap = 0;
    const tick = () => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(tick);
      const now = performance.now();
      const v = this.video;
      if (busy || v.readyState < 2 || !v.videoWidth || v.currentTime === lastT) return;
      busy = true;
      lastT = v.currentTime;
      // landmarks come as shares of the frame's width and height: bring x to the same unit as y,
      // so angles and distances are the same in portrait and landscape video
      const k = v.videoWidth / v.videoHeight;
      engine.analyse(v, now, ++frames % 10 === 0).then((r) => {
        if (!this.running) return;
        const done = performance.now();
        ms = ms ? ms * 0.9 + (done - now) * 0.1 : done - now;
        if (lastDone) gap = gap ? gap * 0.9 + (done - lastDone) * 0.1 : done - lastDone;
        lastDone = done;
        const hands = assignSides(
          r.landmarks.map((pts, i) => ({ image: pts.map((p) => ({ x: p.x * k, y: p.y, z: p.z * k })), world: r.world[i] as Landmark[] | undefined })),
          this.swap,
          k,
        );
        onFrame({ hands, raw: r.landmarks, now, brightness: r.brightness, speed: { ms, perSecond: gap ? 1000 / gap : 0, delegate: engine.delegate } });
      }).catch((e) => console.warn('[tracking] frame skipped:', e)).finally(() => { busy = false; });
    };
    tick();
  }

  stop() {
    this.session++;
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video.srcObject = null;
  }
}

/** Preload the model while the user reads the exercise screen. */
export const warmUpTracker = () => { void loadEngine().catch(() => {}); };
