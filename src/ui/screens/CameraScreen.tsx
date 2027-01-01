import { useEffect, useMemo, useRef, useState } from 'react';
import { classify, features } from '../../core/classify';
import { RepCounter, GOAL_STEPS } from '../../core/counter';
import { getExercise, posesOf } from '../../core/exercises';
import { wideFactor } from '../../core/framing';
import { medalFor } from '../../core/medals';
import { best } from '../../core/stats';
import type { CheckKind, ExerciseId, Hands, Mode, Session, Side } from '../../core/types';
import { useI18n } from '../../i18n';
import { canOpenAppSettings, openAppSettings } from '../../services/appSettings';
import { success } from '../../services/feedback';
import { useKeepAwake } from '../../services/keepAwake';
import { isTablet, lockApp, lockCamera } from '../../services/orientation';
import { TrackerError, type TrackerErrorCode, type TrackerFrame } from '../../tracking/HandTracker';
import { WebHandTracker } from '../../tracking/WebHandTracker';
import { Icon } from '../components/Icon';
import { BrandLoader, Button, HandsStage, cx } from '../components/ui';
import { useApp } from '../state';
import { sec, stepPart } from '../text';

/** Long enough to turn the phone on its side and lean it against something. */
const COUNTDOWN = 5;

type Phase = 'starting' | 'countdown' | 'running' | 'error';

/** Debug panel for calibrating thresholds: only with ?debug in the address. */
const DEBUG = new URLSearchParams(location.search).has('debug');

function debugText(hands: Hands, check: CheckKind, candidates: ReturnType<typeof posesOf>) {
  return (['L', 'R'] as const).map((side) => {
    const h = hands[side];
    if (!h) return `${side}: —`;
    const f = features(h);
    const pose = classify(h, check, candidates, null);
    const reach = (['I', 'M', 'R', 'P'] as const).map((k) => f.reach[k].toFixed(2)).join(' ');
    return `${side}: ${pose ?? '?'} | reach ${reach} | turn ${f.turn.toFixed(2)} | knuckles ${f.knuckleAngle.toFixed(0)}° | gap ${f.gap.toFixed(2)} | thumb ${f.thumb.toFixed(2)}`;
  }).join('\n');
}
const FINGER_TIPS = [4, 8, 12, 16, 20];
type Mark = 'none' | 'ok' | 'miss';
const MARK_COLOR: Record<Mark, string> = { none: '#ffffff', ok: '#5fe0a5', miss: '#ff4d67' };
/** How long a finished step stays green and a mistake stays red. */
const FLASH_MS = 700;

/** Fingertip dots, coloured per hand. Landmark x is in units of the frame height, hence `aspect`. */
function drawTips(c: HTMLCanvasElement, hands: Hands, mark: (side: Side) => Mark) {
  const g = c.getContext('2d');
  if (!g) return;
  g.clearRect(0, 0, c.width, c.height);
  const r = Math.min(c.width, c.height) / 64;
  const aspect = c.width / c.height;
  g.lineWidth = r / 3;
  g.strokeStyle = 'rgba(0,0,0,.45)';
  for (const side of ['L', 'R'] as const) {
    const h = hands[side];
    if (!h) continue;
    g.fillStyle = MARK_COLOR[mark(side)];
    for (const i of FINGER_TIPS) {
      g.beginPath();
      g.arc((h.image[i].x / aspect) * c.width, h.image[i].y * c.height, r, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
  }
}

export function CameraScreen({ id, mode, tempo }: { id: ExerciseId; mode: Mode; tempo: number }) {
  const { t, lang } = useI18n();
  const { settings, update, sessions, saveSession, replace, pop } = useApp();
  const ex = getExercise(id);
  const tracker = useMemo(() => new WebHandTracker(mode === 'one' ? 1 : 2), []);
  const counter = useMemo(() => new RepCounter(ex, mode), [ex, mode]);
  const videoBox = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  /** a tiny copy of the frame, stretched into a soft background where the whole frame leaves bars */
  const backdrop = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<Phase>('starting');
  const [status, setStatus] = useState(t('camera.requesting'));
  const [error, setError] = useState<TrackerErrorCode | null>(null);
  const [count, setCount] = useState(COUNTDOWN);
  /** grows when the camera is started again after a visit to the system settings */
  const [attempt, setAttempt] = useState(0);
  const inSettings = useRef(false);
  const [, redraw] = useState(0);
  const [hint, setHint] = useState<string | null>(null);
  const [flash, setFlash] = useState(0);
  const [miss, setMiss] = useState(0);
  const [swap, setSwap] = useState(false);
  /** how much smaller the picture gets when the whole camera frame is shown; null = nothing is hidden */
  const [factor, setFactor] = useState<number | null>(null);
  const wide = settings.cameraWide && factor !== null;
  /** tapping the pace tile shows how fast recognition runs on this phone */
  const [showSpeed, setShowSpeed] = useState(false);
  const speedText = useRef<HTMLParagraphElement>(null);
  const [dbg, setDbg] = useState('');
  const started = useRef(0);
  const finished = useRef(false);
  const shown = useRef('');
  const okUntil = useRef(0);
  const missUntil = useRef<Record<Side, number>>({ L: 0, R: 0 });

  useKeepAwake(phase !== 'error');

  useEffect(() => {
    lockCamera();
    return lockApp;
  }, []);

  function countFrame(f: TrackerFrame) {
    for (const e of counter.update(f.hands, f.now)) {
      if (e.type === 'step') { okUntil.current = f.now + FLASH_MS; setFlash((x) => x + 1); if (settings.haptics) success(); }
      if (e.type === 'error') { missUntil.current[e.side] = f.now + FLASH_MS; setMiss((x) => x + 1); }
      if (e.type === 'goal') window.setTimeout(finish, 700);
    }
    const st = counter.state;
    const key = `${st.step}/${st.errors}/${counter.isDone('L')}/${counter.isDone('R')}`;
    if (key !== shown.current) { shown.current = key; redraw((x) => x + 1); } // not on every frame
  }

  /** Green: this hand is in the wanted pose. Red: it has just shown a wrong one. */
  function markOf(side: Side, hands: Hands): Mark {
    // "one hand" mode: the counter takes a single visible hand as the working one
    const s = mode === 'one' && !(hands.L && hands.R) ? 'R' : side;
    if (!counter.wanted()[s]) return 'none';
    const now = performance.now();
    if (now < missUntil.current[s]) return 'miss';
    return counter.isDone(s) || now < okUntil.current ? 'ok' : 'none';
  }

  useEffect(() => {
    const v = tracker.video;
    videoBox.current?.insertBefore(v, overlay.current);
    let lost = 0, dark = 0, live = true;
    tracker.start((f) => {
      const c = overlay.current;
      if (c && (c.width !== v.videoWidth || c.height !== v.videoHeight)) { c.width = v.videoWidth || 640; c.height = v.videoHeight || 480; }
      if (f.brightness !== undefined) dark = f.brightness < 0.16 ? dark + 1 : 0;
      lost = f.raw.length ? 0 : lost + 1;
      setHint(lost > 60 ? t('camera.noHands') : dark >= 3 ? t('camera.lowLight') : null);
      if (speedText.current) speedText.current.textContent = `${f.speed.delegate} · ${Math.round(f.speed.ms)} ms · ${f.speed.perSecond.toFixed(0)}/s`;
      if (DEBUG) setDbg(debugText(f.hands, ex.check, posesOf(ex)));
      if (phaseRef.current === 'running') countFrame(f);
      const b = backdrop.current;
      if (b && wideRef.current) b.getContext('2d', { alpha: false })?.drawImage(v, 0, 0, b.width, b.height);
      if (c && settings.dots) drawTips(c, f.hands, (side) => markOf(side, f.hands));
    }, (s) => {
      if (!live) return;
      setStatus(s === 'camera' ? t('camera.requesting') : s === 'model' ? t('camera.loading') : '');
      if (s === 'ready') setPhase('countdown');
    }).catch((e) => {
      if (!live) return;
      setError(e instanceof TrackerError ? e.code : 'unsupported');
      setPhase('error');
    });
    return () => { live = false; tracker.stop(); v.remove(); };
  }, [attempt]);

  // Back from the settings: try the camera again. Only after our button: the system's permission dialog
  // may hide the page too, and trying again then would ask in a circle.
  useEffect(() => {
    const back = () => {
      if (document.visibilityState !== 'visible' || !inSettings.current) return;
      inSettings.current = false;
      setError(null);
      setPhase('starting');
      setAttempt((n) => n + 1);
    };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, []);

  const wideRef = useRef(wide);
  wideRef.current = wide;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  useEffect(() => {
    if (phase !== 'countdown') return;
    if (count === 0) { started.current = Date.now(); setPhase('running'); return; }
    const h = window.setTimeout(() => setCount((c) => c - 1), 800);
    return () => clearTimeout(h);
  }, [phase, count]);

  useEffect(() => { tracker.swap = swap; }, [tracker, swap]);

  useEffect(() => {
    tracker.video.className = cx('absolute inset-0 size-full -scale-x-100', wide ? 'object-contain' : 'object-cover');
  }, [tracker, wide]);

  // the frame's shape is known once the camera runs, and both shapes change when the device is turned
  useEffect(() => {
    const v = tracker.video, box = videoBox.current;
    if (!box) return;
    const measure = () => setFactor(v.videoWidth ? wideFactor(box.clientWidth / box.clientHeight, v.videoWidth / v.videoHeight) : null);
    const seen = new ResizeObserver(measure);
    seen.observe(box);
    v.addEventListener('resize', measure);
    v.addEventListener('loadedmetadata', measure);
    return () => { seen.disconnect(); v.removeEventListener('resize', measure); v.removeEventListener('loadedmetadata', measure); };
  }, [tracker]);

  function finish() {
    if (finished.current) return;
    finished.current = true;
    tracker.stop();
    if (!started.current) { pop(); return; }
    const s = counter.state;
    const session: Session = {
      id: crypto.randomUUID(), exerciseId: id, mode, tempo, startedAt: started.current,
      durationSec: Math.round((Date.now() - started.current) / 1000), withCamera: true,
      correct: s.correct, errors: s.errors, avgStepSec: counter.pace(),
    };
    const prevBest = best(sessions, id, mode);
    const prevMedal = medalFor(sessions, id);
    void saveSession(session).then((saved) => replace({ name: 'result', session, prevBest, prevMedal, saved }));
  }

  const want = counter.wanted();
  const s = counter.state;
  const spec = useMemo(() => ({ stage: ex.stage, yaw: ex.yaw, idle: ex.idle, x: ex.x, fit: ex.fit }), [ex]);

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-black text-white">
      <div ref={videoBox} className="absolute inset-0">
        <canvas ref={backdrop} width={16} height={12} className={cx('absolute inset-0 size-full object-cover opacity-55 -scale-x-100', !wide && 'hidden')} />
        <canvas ref={overlay} className={cx('pointer-events-none absolute inset-0 size-full -scale-x-100', wide ? 'object-contain' : 'object-cover')} />
      </div>
      <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/70" />

      <div className="safe-top safe-x relative flex items-start justify-between gap-3">
        <button onClick={finish} aria-label={t('camera.finish')} className="grid size-11 place-items-center rounded-full bg-black/40">
          <Icon name="x" size={22} />
        </button>
        <div className="grid flex-1 grid-cols-3 gap-2 landscape:max-w-sm">
          {[[s.correct, t('camera.correct')], [s.errors, t('camera.errors')], [sec(counter.pace(), lang), t('camera.secPerStep')]].map(([v, l], i) => (
            <div key={i === 0 ? `c${flash}` : i === 1 ? `e${miss}` : i} onClick={i === 2 ? () => setShowSpeed((x) => !x) : undefined}
              className={cx('rounded-2xl bg-black/40 px-2 py-2 text-center', i === 0 && flash > 0 && 'anim-pop', i === 1 && miss > 0 && 'anim-miss')}>
              <div className={cx('text-[26px] font-extrabold leading-none', i === 0 && 'text-[#5fe0a5]', i === 1 && s.errors > 0 && 'text-[#ff9aa8]')}>{v}</div>
              <div className="mt-1 text-[12px] opacity-80">{l}</div>
            </div>
          ))}
        </div>
        <HandsStage light spec={spec} poses={want} dimLeft={mode === 'one'}
          className="h-32 w-44 shrink-0 rounded-2xl tab:h-60 tab:w-80 wide:h-[clamp(200px,36dvh,340px)] wide:w-[clamp(270px,48dvh,450px)] border border-white/20 portrait:!absolute portrait:right-4 portrait:top-full portrait:mt-3" />
      </div>

      {showSpeed && <p ref={speedText} className="absolute left-1/2 top-24 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-[13px] tabular-nums" />}

      {DEBUG && dbg && (
        <pre className="relative mx-4 mt-2 whitespace-pre-wrap rounded-xl bg-black/60 p-2 font-mono text-[11px] leading-snug">{dbg}</pre>
      )}

      <div className="safe-x safe-bottom relative mt-auto gap-4 landscape:flex landscape:items-end landscape:justify-between">
        <div className="landscape:w-[min(46%,26rem)]">
        {phase === 'countdown' && (
          <div className="pointer-events-none fixed inset-0 grid place-items-center">
            <div className="text-center">
              <p className="text-[18px] font-semibold opacity-90">{t('camera.getReady')}</p>
              {!isTablet() && <p className="mx-auto max-w-xs text-[15px] opacity-85">{t('camera.turn')}</p>}
              <p key={count} className="anim-pop text-[96px] font-extrabold leading-none">{count || ''}</p>
            </div>
          </div>
        )}
        {phase === 'error' && (
          <div className="mb-4 rounded-2xl bg-black/60 p-4 text-[16px]">
            <p className="font-semibold">{error === 'denied' ? t('camera.denied') : error === 'model' ? t('camera.modelMissing') : t('camera.unsupported')}</p>
            {error === 'denied' && <p className="mt-1 text-[14px] opacity-85">{t('camera.deniedHint')}</p>}
            {error === 'denied' && canOpenAppSettings() && (
              <Button onClick={() => { inSettings.current = true; openAppSettings(); }} className="mt-3 w-full">{t('camera.openSettings')}</Button>
            )}
          </div>
        )}
        {(phase === 'running' || phase === 'countdown') && (
          <>
            {hint && <p className="mb-3 rounded-2xl bg-[#fff3b0] px-4 py-2.5 text-[15px] font-semibold text-[#24201c]">{hint}</p>}
            {ex.id === 'fist-edge-palm' && !hint && s.correct === 0 && <p className="mb-3 rounded-2xl bg-black/50 px-4 py-2.5 text-[14px]">{t(`ex.${id}.how`)}</p>}
            <div role="group" aria-label={t('camera.now')} className="rounded-2xl bg-black/45 px-3 py-2 portrait:mb-3 landscape:w-fit landscape:min-w-44">
              <div className="text-[16px] font-bold leading-snug tab:text-[22px]" aria-live="polite">
                {(['L', 'R'] as const).filter((x) => want[x]).map((x) => (
                  <p key={x} className={cx('flex items-center gap-1.5', counter.isDone(x) && 'text-[#5fe0a5]')}>
                    {stepPart(t, x, want[x])}{counter.isDone(x) && <Icon name="check" size={16} />}
                  </p>
                ))}
              </div>
              <div className="mt-1.5 flex items-center gap-2" aria-label={t('camera.goal', { n: GOAL_STEPS })}>
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/20">
                  <div className="h-full rounded-full bg-[#5fe0a5] transition-all" style={{ width: `${Math.min(100, (s.correct / GOAL_STEPS) * 100)}%` }} />
                </div>
                <span className="text-[12px] tabular-nums opacity-80">{s.correct} / {GOAL_STEPS}</span>
              </div>
            </div>
          </>
        )}
        </div>
        <div className="flex shrink-0 flex-col items-center gap-3">
        {factor !== null && phase !== 'error' && (
          <div role="radiogroup" aria-label={t('camera.zoom')} className="flex rounded-full bg-black/45 p-1">
            {[true, false].map((w) => (
              <button key={String(w)} role="radio" aria-checked={wide === w} onClick={() => update({ cameraWide: w })}
                className={cx('min-h-11 min-w-14 rounded-full px-3 text-[15px] font-bold tabular-nums', wide === w ? 'bg-white text-black' : 'text-white')}>
                {(w ? factor : 1).toLocaleString(lang, { maximumFractionDigits: 1 })}×
              </button>
            ))}
          </div>
        )}
        <div className="flex w-full gap-3">
          <Button variant="secondary" icon="swap" onClick={() => setSwap((x) => !x)} className="border-white/20 bg-white/15 text-white">{t('camera.swap')}</Button>
          <Button onClick={finish} className="portrait:flex-1">{t('camera.finish')}</Button>
        </div>
        </div>
      </div>

      {phase === 'starting' && (
        <div className="absolute inset-0 z-10">
          <BrandLoader text={status} />
          <div className="safe-top safe-x relative">
            <button onClick={finish} aria-label={t('common.close')} className="grid size-11 place-items-center rounded-full border border-line bg-card text-ink">
              <Icon name="x" size={22} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

