import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { PoseId, Side, Stage } from '../core/types';
import { skinMaterial } from './skinMaterial';

/** Hand pose parameters: thumb opposition/flexion, thumb adduction, finger adduction and curl. */
interface HP { o: number; f1: number; f2: number; ta: number; ad: number; c: Record<Fk, number> }
type Fk = 'I' | 'M' | 'R' | 'P';
const FN: Record<Fk, string> = { I: 'index', M: 'middle', R: 'ring', P: 'pinky' };
const FK: Fk[] = ['I', 'M', 'R', 'P'];

export type Body = 'female' | 'male';
export const SKIN_TONES = ['#ecc8b0', '#e0b08e', '#c48f68', '#9c6c4c', '#6f4733', '#4a2f22'] as const;

interface AssetUrls { right: string; left: string; skinA: string; skinB: string }
interface BodyModel {
  assets: AssetUrls;
  scale: [number, number, number];
  /** The scanned thumb bends outwards at its two joints; these turns (radians, towards the fingers) make it straight. */
  thumb: [number, number];
  /** how far the fingers curl (radians at the middle joint): in a fist, and when the thumb holds some of them */
  curl: [number, number];
  /** where the thumb lies on the fingers in a fist: 0 = at their middle joints, 1 = at the last ones */
  hold: number;
  /** closed hand: how much of the way the fingers and the thumb come together, as a share of the usual amount */
  close: { fingers: number; thumb: number };
  /** raised thumb: turns at the base and at the joints (below 0 = straightened back), and how far it leaves the fingers */
  up: [number, number, number];
}
const assetsIn = (body: Body): AssetUrls => {
  const dir = `${import.meta.env.BASE_URL}hands/${body}`;
  return { right: `${dir}/right.glb`, left: `${dir}/left.glb`, skinA: `${dir}/skin_a.png`, skinB: `${dir}/skin_b.png` };
};
/** Each body is its own scan with its own skeleton; poses are solved for each one when it loads. */
const BODIES: Record<Body, BodyModel> = {
  female: { assets: assetsIn('female'), scale: [1, 1, 1], thumb: [0, 0.1], curl: [1.5, 1.45], hold: 0.9, close: { fingers: 0.72, thumb: 1.8 }, up: [-0.3, -0.1, -1.9] },
  male: { assets: assetsIn('male'), scale: [1.05, 1.02, 1.08], thumb: [0.15, 0.45], curl: [1.72, 1.62], hold: 0.5, close: { fingers: 1, thumb: 1 }, up: [-0.2, -0.05, -0.3] },
};

export interface StageSpec {
  stage: Stage; yaw: number; idle: PoseId | null;
  /** half the distance between the hands */
  x: number;
  /** half the width that must stay visible, whatever the shape of the frame */
  fit: number;
  /** appearance preview: raised, one hand palm to the viewer, the other from the back */
  show?: boolean;
}
/** Finger rings outside an exercise (introduction). */
export const DEMO_STAGE: StageSpec = { stage: 'up', yaw: 0.45, idle: null, x: 0.1, fit: 0.19 };
export const SHOW_STAGE: StageSpec = { stage: 'up', yaw: 0.25, idle: null, x: 0.097, fit: 0.215, show: true };

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const OPEN: HP = { o: 0, f1: 0, f2: 0, ta: 0, ad: 0, c: { I: 0, M: 0, R: 0, P: 0 } };
const clone = (p: HP): HP => ({ ...p, c: { ...p.c } });
const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);

interface Chain { b: THREE.Object3D; flex: THREE.Vector3 | null }
interface Hand {
  /** which of the user's hands it stands for */
  side: Side;
  /** which model it is: the hands are shown as a mirror image, so the user's right is played by the left model */
  model: Side;
  arm: THREE.Object3D;
  place: THREE.Group;
  mat: THREE.MeshPhysicalMaterial;
  rest: Map<THREE.Object3D, { p: THREE.Vector3; q: THREE.Quaternion }>;
  chains: Record<'T' | Fk, Chain[]>;
  tips: Record<'T' | Fk, THREE.Object3D>;
  bones: Record<string, THREE.Object3D>;
  palmL: THREE.Vector3;
  upL: THREE.Vector3;
  palm0: THREE.Vector3;
  adAng: Record<Fk, number>;
  taAng: number;
  thumb: [number, number];
  poses: Partial<Record<PoseId, HP>>;
  cur: HP;
  from: HP | null;
  to: HP | null;
  t0: number;
  pose: PoseId | null;
  ring: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>;
  snap: boolean;
}

const rq = new THREE.Quaternion(), acc = new THREE.Quaternion(), tv = V(), tv2 = V();

function chainRot(ch: Chain[], ops: [number, THREE.Vector3 | null, number][]) {
  acc.identity();
  for (const [i, ax, ang] of ops) {
    if (!ang) continue;
    const axis = (ax || ch[i].flex!).clone().applyQuaternion(acc).normalize();
    rq.setFromAxisAngle(axis, ang);
    const piv = ch[i].b.position;
    for (let j = i; j < ch.length; j++) {
      const b = ch[j].b;
      if (j > i) { tv.copy(b.position).sub(piv).applyQuaternion(rq); b.position.copy(piv).add(tv); }
      b.quaternion.premultiply(rq);
    }
    acc.premultiply(rq);
  }
}

function apply(h: Hand, p: HP, noUpdate = false) {
  for (const [b, r] of h.rest) { b.position.copy(r.p); b.quaternion.copy(r.q); }
  const s = h.model === 'R' ? 1 : -1;
  chainRot(h.chains.T, [
    [0, h.palmL, (p.ta || 0) * h.taAng], [0, h.upL, p.o * s], [0, null, p.f1],
    [1, h.palmL, h.thumb[0] * s], [1, null, p.f2],
    [2, h.palmL, h.thumb[1] * s], [2, null, p.f2 * 0.9],
  ]);
  for (const k of FK) {
    const c = p.c[k] || 0, a = (p.ad || 0) * h.adAng[k];
    if (c || a) chainRot(h.chains[k], [[1, h.palmL, a], [1, null, c * 0.72], [2, null, c], [3, null, c * 0.62]]);
  }
  if (!noUpdate) h.arm.updateMatrixWorld(true);
}

type Lim = Record<string, [number, number]>;
function descend(start: Record<string, number>[], lim: Lim, cost: (p: Record<string, number>) => number) {
  let best: Record<string, number> = start[0], bc = Infinity;
  for (const st of start) {
    const p = { ...st };
    let c = cost(p);
    for (let s = 0.3; s > 0.004; s /= 2) {
      for (let it = 0, imp = true; imp && it < 30; it++) {
        imp = false;
        for (const key in lim) for (const dir of [1, -1]) {
          const v = p[key] + dir * s;
          if (v < lim[key][0] || v > lim[key][1]) continue;
          const o = p[key]; p[key] = v;
          const nc = cost(p);
          if (nc < c) { c = nc; imp = true; } else p[key] = o;
        }
      }
    }
    if (c < bc) { bc = c; best = { ...p }; }
  }
  return best;
}

/** Thumb tip meets a fingertip in a ring, in front of the palm. */
function solveTouch(h: Hand, k: Fk): HP {
  apply(h, OPEN, true);
  const mcp = h.bones[FN[k] + '-finger-phalanx-proximal'].position, pip = h.bones[FN[k] + '-finger-phalanx-intermediate'].position;
  const goal = mcp.clone().lerp(pip, 0.85).add(h.palmL.clone().multiplyScalar(0.035));
  const cost = (p: Record<string, number>) => {
    apply(h, { o: p.o, f1: p.f1, f2: p.f2, ta: p.ta, ad: 0, c: { I: 0, M: 0, R: 0, P: 0, [k]: p.c } }, true);
    const a = h.tips.T.position, b = h.tips[k].position;
    const d = tv.copy(a).sub(b).length();
    const mid = tv.copy(a).add(b).multiplyScalar(0.5);
    const front = tv2.copy(mid).sub(h.palm0).dot(h.palmL);
    return 4 * Math.abs(d - 0.0065) + 0.016 * (p.o * p.o + p.f1 * p.f1) + 0.0025 * (p.f2 * p.f2 + p.c * p.c)
      + 2.4 * Math.max(0, 0.032 - front) + 1.4 * mid.distanceTo(goal);
  };
  const b = descend(
    [{ o: 0.6, f1: 0.2, f2: 0.4, c: 0.7, ta: 0.3 }, { o: -0.6, f1: 0.2, f2: 0.4, c: 0.7, ta: 0.3 }, { o: 1, f1: 0.5, f2: 0.6, c: 1, ta: 0 },
      { o: -1, f1: 0.5, f2: 0.6, c: 1, ta: 0.5 }, { o: 0.3, f1: -0.3, f2: 0.2, c: 0.4, ta: 0.5 }],
    { o: [-1.6, 1.6], f1: [-1.2, 1.2], f2: [-0.6, 1.6], c: [0, 1.6], ta: [0, 0.5] }, cost);
  return { o: b.o, f1: b.f1, f2: b.f2, ta: b.ta, ad: 0, c: { I: 0, M: 0, R: 0, P: 0, [k]: b.c } };
}

/** Thumb holds curled fingers: fit the thumb so its pad lands on a point over them. */
function solveHold(h: Hand, c: Record<Fk, number>, ad: number, on: Fk[], depth: number): HP {
  const base: HP = { o: 0, f1: 0, f2: 0, ta: 0, ad, c };
  const tgt = () => {
    const t = V();
    for (const k of on) {
      const b = h.bones[FN[k] + '-finger-phalanx-intermediate'].position, e = h.bones[FN[k] + '-finger-phalanx-distal'].position;
      t.add(b.clone().lerp(e, depth));
    }
    return t.multiplyScalar(1 / on.length).add(h.palmL.clone().multiplyScalar(0.012));
  };
  const cost = (p: Record<string, number>) => {
    apply(h, { ...base, o: p.o, f1: p.f1, f2: p.f2 }, true);
    return 4 * h.tips.T.position.distanceTo(tgt()) + 0.012 * (p.o * p.o + p.f1 * p.f1) + 0.002 * p.f2 * p.f2;
  };
  const b = descend([{ o: 0.8, f1: 0.3, f2: 0.5 }, { o: 1.3, f1: 0.6, f2: 0.8 }, { o: 0.4, f1: 0.1, f2: 0.3 }],
    { o: [-1.6, 1.8], f1: [-1.2, 1.4], f2: [-0.6, 1.5] }, cost);
  return { ...base, o: b.o, f1: b.f1, f2: b.f2 };
}

const lerpPose = (a: HP, b: HP, t: number): HP => {
  const r: HP = { o: 0, f1: 0, f2: 0, ta: 0, ad: 0, c: { I: 0, M: 0, R: 0, P: 0 } };
  for (const x of ['o', 'f1', 'f2', 'ta', 'ad'] as const) r[x] = (a[x] || 0) + ((b[x] || 0) - (a[x] || 0)) * t;
  for (const k of FK) r.c[k] = a.c[k] + (b.c[k] - a.c[k]) * t;
  return r;
};

const tq = new THREE.Quaternion(), te = new THREE.Euler(), tp = V();

type Pair = Record<Side, Hand>;

/**
 * Two realistic rigged hands rendered with three.js. One instance lives for the whole app;
 * screens mount its canvas into their own container.
 */
export class HandsView {
  readonly canvas: HTMLCanvasElement;
  /** resolves once the first pair of hands is on the stage */
  readonly ready: Promise<void>;
  private markReady!: (p?: PromiseLike<void>) => void;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(30, 16 / 10, 0.01, 10);
  /** the pair on the stage; empty until the first model has loaded */
  private H: Partial<Pair> = {};
  private loaded: Partial<Record<Body, Promise<Pair>>> = {};
  private wanted: Record<Side, PoseId | null> = { L: null, R: null };
  private spec: StageSpec = DEMO_STAGE;
  private host: HTMLElement | null = null;
  private ro: ResizeObserver | null = null;
  private raf = 0;
  private last = 0;
  private body: Body | null = null;
  private shown: Body | null = null;
  private tone = 1;
  private dimLeft = false;
  private until = 0;
  private light = false;
  private sun = new THREE.DirectionalLight(0xfff3e8, 3.1);
  private visible = true;
  private io: IntersectionObserver | null = null;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
    try {
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true });
    } catch {
      this.renderer = null;
    }
    document.addEventListener('visibilitychange', () => this.wake());
    this.setupScene();
    this.ready = new Promise((resolve) => { this.markReady = resolve; });
    if (!this.renderer) this.markReady(Promise.reject(new Error('webgl')));
    this.ready.catch(() => {});
  }

  get supported() { return !!this.renderer; }

  private setupScene() {
    const { scene, cam, renderer } = this;
    cam.position.set(0, 0.02, 0.5);
    cam.lookAt(0, 0.02, 0);
    scene.add(new THREE.HemisphereLight(0xfff1e6, 0x2f4f55, 0.35));
    const key = this.sun;
    key.position.set(0.4, 0.45, 1);
    scene.add(key);
    if (renderer) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.98;
      const pm = new THREE.PMREMGenerator(renderer);
      scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environmentIntensity = 0.42;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.VSMShadowMap;
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      const sc = key.shadow.camera;
      sc.left = sc.bottom = -0.42; sc.right = sc.top = 0.42; sc.near = 0.4; sc.far = 2.2;
      key.shadow.normalBias = 0.004; key.shadow.bias = -0.0004; key.shadow.radius = 14; key.shadow.blurSamples = 20; key.shadow.intensity = 0.55;
    }
    const rim = new THREE.DirectionalLight(0xffe0cc, 1.6); rim.position.set(-0.6, 0.35, -0.7); scene.add(rim);
    const rim2 = new THREE.DirectionalLight(0xcfe8ff, 0.9); rim2.position.set(0.7, 0.1, -0.6); scene.add(rim2);
    const fill = new THREE.DirectionalLight(0xffe2cc, 0.45); fill.position.set(-0.5, -0.3, 0.6); scene.add(fill);
  }

  private async load(body: Body): Promise<Pair> {
    const { assets: a, thumb, curl: [CU, CB], hold, close, up } = BODIES[body];
    const loader = new GLTFLoader();
    const texLoader = new THREE.TextureLoader();
    const tex = (url: string) => texLoader.loadAsync(url).then((t) => {
      t.flipY = false;
      t.colorSpace = THREE.NoColorSpace;
      t.anisotropy = Math.min(8, this.renderer!.capabilities.getMaxAnisotropy());
      t.needsUpdate = true;
      return t;
    });
    const [r, l, ta, tb] = await Promise.all([loader.loadAsync(a.right), loader.loadAsync(a.left), tex(a.skinA), tex(a.skinB)]);
    const pair: Partial<Pair> = {};
    for (const [g, s] of [[l, 'R'], [r, 'L']] as const) {
      const h = this.buildHand(g.scene, s, s === 'R' ? 'L' : 'R', ta, tb, thumb);
      h.place.visible = h.ring.visible = false;
      pair[s] = h;
      for (const k of FK) h.poses[k] = solveTouch(h, k);
      h.poses.OPEN = clone(OPEN);
      h.poses.FIST = solveHold(h, { I: CU, M: CU, R: CU, P: CU }, 0.6, ['I', 'M'], hold);
      h.poses.EDGE = { o: 0, f1: 0, f2: 0.05, ta: 0.7 * close.thumb, ad: close.fingers, c: { I: 0.04, M: 0.04, R: 0.05, P: 0.06 } };
      h.poses.PALM = { o: -0.1, f1: -0.05, f2: 0.05, ta: 0.25, ad: 0.8, c: { I: 0.04, M: 0.04, R: 0.05, P: 0.06 } };
      h.poses.BUNNY = solveHold(h, { I: 0, M: 0, R: CB, P: CB }, -0.1, ['R', 'P'], 0.9);
      h.poses.ONE = solveHold(h, { I: 0, M: CB, R: CB, P: CB }, 0.1, ['M', 'R'], 0.9);
      h.poses.THUMB = { o: 0, f1: up[0], f2: up[1], ta: up[2], ad: 0.6, c: { I: CU, M: CU, R: CU, P: CU } };
      h.poses.SPREAD = { o: -0.35, f1: -0.25, f2: 0, ta: 0, ad: -0.9, c: { I: 0, M: 0, R: 0, P: 0 } };
      h.poses.CLOSED = { o: -0.1, f1: -0.05, f2: 0.05, ta: 0.6 * close.thumb, ad: 1.25 * close.fingers, c: { I: 0.03, M: 0.03, R: 0.04, P: 0.05 } };
      apply(h, OPEN);
      h.snap = true;
    }
    return pair as Pair;
  }

  /** Puts the chosen pair on the stage; the previous one stays visible until the new one has loaded. */
  private async show(body: Body) {
    this.loaded[body] ??= this.load(body);
    let pair: Pair;
    try { pair = await this.loaded[body]!; } catch (e) { delete this.loaded[body]; throw e; }
    if (this.body !== body || this.shown === body) return; // switched again while loading
    for (const h of Object.values(this.H)) h!.place.visible = h!.ring.visible = false;
    this.H = pair;
    this.shown = body;
    for (const s of ['L', 'R'] as const) {
      const h = pair[s];
      h.place.visible = h.ring.visible = h.snap = true;
      this.setPose(s, this.wanted[s]);
      h.cur = clone(h.to!);
      h.from = clone(h.to!);
    }
    this.applyScale();
    this.paintTone();
    this.applyDim();
  }

  private buildHand(model: THREE.Object3D, side: Side, modelSide: Side, ta: THREE.Texture, tb: THREE.Texture, thumb: [number, number]): Hand {
    const bones: Record<string, THREE.Object3D> = {};
    let mesh: THREE.SkinnedMesh | null = null;
    model.traverse((o) => {
      if (o.name) bones[o.name] = o;
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) mesh = o as THREE.SkinnedMesh;
    });
    if (!mesh) throw new Error('hand model has no skinned mesh');
    const sk = mesh as THREE.SkinnedMesh;
    const mat = skinMaterial(ta, tb);
    sk.material = mat;
    sk.frustumCulled = false;
    sk.castShadow = sk.receiveShadow = true;
    const orient = new THREE.Group(), place = new THREE.Group();
    orient.add(model); place.add(orient); this.scene.add(place);
    model.updateMatrixWorld(true);
    const wp = (n: string) => bones[n].getWorldPosition(V());
    const W = wp('wrist'), M = wp('middle-finger-phalanx-proximal'), I = wp('index-finger-phalanx-proximal'), P = wp('pinky-finger-phalanx-proximal');
    const u = M.clone().sub(W).normalize(), t0 = I.clone().sub(P), t = t0.sub(u.clone().multiplyScalar(t0.dot(u))).normalize();
    const ts = V(modelSide === 'R' ? 1 : -1, 0, 0), up = V(0, 1, 0);
    const mb = new THREE.Matrix4().makeBasis(t, u, t.clone().cross(u)), wb = new THREE.Matrix4().makeBasis(ts, up, ts.clone().cross(up));
    orient.quaternion.setFromRotationMatrix(wb.multiply(mb.clone().transpose()));
    orient.updateMatrixWorld(true);
    const C = W.clone().lerp(M, 0.85).applyQuaternion(orient.quaternion);
    orient.position.copy(C).negate();
    place.position.set(side === 'R' ? 0.1 : -0.1, -0.052, 0);
    place.updateMatrixWorld(true);
    const arm = bones['Armature'];
    arm.updateMatrixWorld(true);
    const all = Object.values(bones).filter((b) => (b as THREE.Bone).isBone);
    const rest = new Map(all.map((b) => [b, { p: b.position.clone(), q: b.quaternion.clone() }]));
    const aq = arm.getWorldQuaternion(new THREE.Quaternion()).invert();
    const palmL = V(0, 0, 1).applyQuaternion(aq), upL = V(0, 1, 0).applyQuaternion(aq);
    const mkChain = (names: string[]): Chain[] => names.map((n, i) => {
      const b = bones[n], c = bones[names[i + 1]];
      return { b, flex: c ? c.position.clone().sub(b.position).normalize().cross(palmL).normalize() : null };
    });
    const chains = { T: mkChain(['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip']) } as Hand['chains'];
    for (const k of FK) {
      const f = FN[k] + '-finger-';
      chains[k] = mkChain([f + 'metacarpal', f + 'phalanx-proximal', f + 'phalanx-intermediate', f + 'phalanx-distal', f + 'tip']);
    }
    const tips = { T: bones['thumb-tip'] } as Hand['tips'];
    for (const k of FK) tips[k] = bones[FN[k] + '-finger-tip'];
    const palm0 = bones['middle-finger-phalanx-proximal'].position.clone();
    const pdir = (a: string, b: string) => {
      const d = bones[b].position.clone().sub(bones[a].position);
      return d.sub(palmL.clone().multiplyScalar(d.dot(palmL))).normalize();
    };
    const sang = (from: THREE.Vector3, to: THREE.Vector3) => Math.atan2(from.clone().cross(to).dot(palmL), from.dot(to));
    const fd = (k: Fk) => pdir(FN[k] + '-finger-phalanx-proximal', FN[k] + '-finger-phalanx-intermediate');
    const adAng = { I: sang(fd('I'), fd('M')) * 0.9, M: 0, R: sang(fd('R'), fd('M')) * 0.9, P: (sang(fd('P'), fd('R')) + sang(fd('R'), fd('M'))) * 0.9 };
    const taAng = sang(pdir('thumb-phalanx-proximal', 'thumb-phalanx-distal'), fd('I'));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0105, 0.0012, 10, 48),
      new THREE.MeshBasicMaterial({ color: 0xe0115f, transparent: true, opacity: 0, depthTest: false }));
    ring.renderOrder = 5;
    this.scene.add(ring);
    return {
      side, model: modelSide, arm, place, mat, rest, chains, tips, bones, palmL, upL, palm0, adAng, taAng, thumb,
      poses: {}, cur: clone(OPEN), from: null, to: null, t0: 0, pose: null, ring, snap: false,
    };
  }

  /** Hands stand upright, palms to the viewer and thumbs to each other: what the user sees in a mirror (and in the camera). */
  private targetPlace(h: Hand, pose: PoseId | null, outQ: THREE.Quaternion, outP: THREE.Vector3) {
    const E = this.spec, s = h.side === 'R' ? 1 : -1;
    let yaw = E.yaw, roll = 0, pitch = 0.1;
    if (pose === 'EDGE') yaw = 1.4; // the little-finger side comes to the front, the palm turns inwards
    // Fists in front of the chest, as people give a thumbs up: the back of the hand to the viewer, knuckles to
    // each other, forearms coming in from the sides. Shown from the palm side the arms would have to cross.
    if (E.stage === 'side' || pose === 'THUMB') { yaw = Math.PI - 0.3; roll = -1.25; pitch = 0.1; }
    if (E.show && s > 0) { yaw += Math.PI; pitch = -pitch; }
    outQ.setFromEuler(te.set(pitch, -s * yaw, -s * roll, 'ZXY'));
    outP.set(s * E.x, E.show ? 0.018 : -0.04, 0);
  }

  /* ---------- public API ---------- */

  /**
   * Draw for the next `ms`, then stop. The scene is expensive (skin shader, soft shadows), so a still
   * picture must not be redrawn 60 times a second: on mid-range phones that made Settings lag.
   */
  private wake(ms = 900) {
    this.until = Math.max(this.until, performance.now() + ms);
    if (this.raf || !this.host || !this.visible || document.hidden) return;
    this.last = 0;
    this.raf = requestAnimationFrame(this.loop);
  }

  setStage(spec: StageSpec) {
    this.spec = spec;
    this.applyScale();
    this.frame();
    for (const s of ['L', 'R'] as const) this.setPose(s, null);
  }

  /** Show a pose (null = the exercise's idle pose, or an open hand). Transitions take 240 ms. */
  setPose(side: Side, pose: PoseId | null) {
    this.wanted[side] = pose;
    const h = this.H[side];
    if (!h) return;
    const p = pose || this.spec.idle || null;
    h.pose = p;
    h.from = clone(h.cur);
    h.to = p ? h.poses[p] ?? OPEN : OPEN;
    h.t0 = performance.now();
    this.wake();
  }

  /** Finishes every transition at once and draws a single frame (pose lab, tests). */
  still() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    const now = performance.now() + 1000;
    for (const h of Object.values(this.H)) h!.snap = true;
    this.until = now + 5000;
    this.last = 0;
    for (const h of Object.values(this.H)) h!.ring.material.opacity = 0;
    this.loop(now);
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.until = 0;
  }

  /** Light mode: lower resolution and no soft shadows, for the small stage over the camera. */
  setLight(on: boolean) {
    if (!this.renderer || this.light === on) return;
    this.light = on;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, on ? 1.25 : 2));
    this.sun.castShadow = !on;
  }

  /** Chooses the hands; each model is loaded only when it is first needed. */
  setBody(b: Body) {
    if (this.body === b || !this.renderer) return;
    this.body = b;
    const done = this.show(b);
    this.markReady(done);
    done.catch(() => { if (this.body === b) this.body = this.shown; });
  }
  setTone(i: number) { this.tone = Math.max(0, Math.min(SKIN_TONES.length - 1, i)); this.paintTone(); }
  /** In "one hand" mode the left hand is shown faded. */
  setDimLeft(on: boolean) { this.dimLeft = on; this.applyDim(); }

  private applyScale() {
    if (!this.shown) return;
    for (const h of Object.values(this.H)) {
      h!.place.scale.set(...BODIES[this.shown].scale);
    }
    this.wake();
  }
  private applyDim() { if (this.H.L) this.H.L.mat.opacity = this.dimLeft ? 0.35 : 1; this.wake(); }
  private paintTone() {
    for (const h of Object.values(this.H)) {
      const c = new THREE.Color(SKIN_TONES[this.tone]);
      h!.mat.color.copy(c);
      h!.mat.sheenColor.copy(c).lerp(new THREE.Color(0xff9f80), 0.3).multiplyScalar(0.85);
    }
    this.wake();
  }

  mount(el: HTMLElement) {
    if (this.host === el) return;
    this.unmount();
    this.host = el;
    el.appendChild(this.canvas);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(el);
    this.resize();
    for (const h of Object.values(this.H)) { h!.snap = true; h!.ring.material.opacity = 0; } // nothing left over from the last page
    this.visible = true;
    this.io = new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting;
      if (this.visible) this.wake();
    });
    this.io.observe(el);
    this.wake();
  }

  unmount() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.io?.disconnect();
    this.io = null;
    this.ro?.disconnect();
    this.ro = null;
    if (this.canvas.parentElement) this.canvas.parentElement.removeChild(this.canvas);
    this.host = null;
  }

  private resize() {
    if (!this.renderer || !this.host) return;
    const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.frame();
  }

  /** Aims the camera so that both hands, thumbs included, fit in a frame of any shape. */
  private frame() {
    const D = 0.5, { cam, spec } = this;
    // half the visible height; fists from the sides are low, and closer up the cut ends of the forearms stay out
    const half = Math.max(spec.stage === 'side' ? 0.095 : D * Math.tan(Math.PI / 12), spec.fit / cam.aspect);
    cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(half / D));
    // in tall frames look higher, so that the cut ends of the forearms stay below the edge
    const floor = spec.show ? -0.14 : -0.18;
    cam.position.y = spec.stage === 'side' ? -0.03 : Math.max(spec.show ? 0.02 : -0.03, floor + half);
    cam.lookAt(0, cam.position.y, 0);
    cam.updateProjectionMatrix();
    this.wake();
  }

  private loop = (now: number) => {
    if (now > this.until || !this.visible || document.hidden) { this.raf = 0; return; }
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.1, (now - (this.last || now)) / 1000);
    this.last = now;
    const kq = 1 - Math.exp(-dt / 0.085);
    for (const s of ['L', 'R'] as const) {
      const h = this.H[s];
      if (!h) continue;
      this.targetPlace(h, h.pose, tq, tp);
      if (h.snap) { h.place.quaternion.copy(tq); h.place.position.copy(tp); h.snap = false; }
      else { h.place.quaternion.slerp(tq, kq); h.place.position.lerp(tp, kq); }
    }
    for (const s of ['L', 'R'] as const) {
      const h = this.H[s];
      if (!h || !h.to || !h.from) continue;
      const p = ease(Math.min(1, (now - h.t0) / 240));
      h.cur = lerpPose(h.from, h.to, p);
      apply(h, h.cur);
      if (h.pose === 'I' || h.pose === 'M' || h.pose === 'R' || h.pose === 'P') {
        const a = h.tips.T.getWorldPosition(V()), b = h.tips[h.pose].getWorldPosition(V());
        h.ring.position.copy(a.lerp(b, 0.5));
        h.ring.material.opacity = p * 0.85;
      } else h.ring.material.opacity = Math.max(0, h.ring.material.opacity - dt * 5);
    }
    this.renderer?.render(this.scene, this.cam);
  };
}

let shared: HandsView | null = null;
/** The app-wide hands renderer, created on first use. */
export function getHandsView(): HandsView {
  if (!shared) shared = new HandsView();
  return shared;
}
