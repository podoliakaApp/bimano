import { useEffect, useMemo, useRef, useState } from 'react';
import { cycleLength, getExercise, stepAt, TEMPO } from '../../core/exercises';
import type { ExerciseId, Mode } from '../../core/types';
import { MODES } from '../../core/types';
import { medalFor, nextRule, type MedalRule } from '../../core/medals';
import { dayKey } from '../../core/stats';
import { useI18n } from '../../i18n';
import { warmUpTracker } from '../../tracking/WebHandTracker';
import { Icon } from '../components/Icon';
import { MedalIcon } from '../components/MedalIcon';
import { BackBar, Button, HandsStage, Pill, Segmented, cx } from '../components/ui';
import { useApp } from '../state';
import { stepLabel, medalReq } from '../text';
import { usePlayer } from '../usePlayer';
import { success } from '../../services/feedback';
import { useKeepAwake } from '../../services/keepAwake';

/** Practices without the camera after which we suggest checking with it. */
const NUDGE_AFTER = 3;
const mmss = (ms: number) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** Unfinished practice of today, so leaving the screen or opening the camera does not lose the minutes. */
const unfinished = new Map<ExerciseId, { day: string; ms: number }>();
const resumeMs = (id: ExerciseId) => { const u = unfinished.get(id); return u?.day === dayKey(Date.now()) ? u.ms : 0; };

export function ExerciseScreen({ id }: { id: ExerciseId }) {
  const { t } = useI18n();
  const { settings, update, isPro, canUse, openPaywall, pop, push, saveSession, sessions } = useApp();
  const ex = getExercise(id);
  const unlocked = canUse(ex);
  const [mode, setMode] = useState<Mode>(() => {
    if (ex.routine) return 'cross';
    const m = settings.lastMode[id] ?? 'sync';
    return m === 'cross' && !isPro ? 'sync' : m;
  });
  const [tempo, setTempo] = useState(() => (isPro ? settings.lastTempo[id] ?? TEMPO.default : TEMPO.default));
  const [playing, setPlaying] = useState(true);
  const [note, setNote] = useState<string | null>(null);
  const [about, setAbout] = useState(false);
  const n = cycleLength(ex, mode);

  const player = usePlayer(ex, mode, tempo, playing, {
    metronome: settings.metronome,
    haptics: settings.haptics,
    // locked exercises: the first cycle is a preview, then the paywall
    maxSteps: unlocked ? undefined : n,
    onLimit: () => { setPlaying(false); setNote(t('exercise.previewEnd')); openPaywall(); },
  });

  useKeepAwake(playing); // on pause the phone may sleep as usual

  useEffect(() => { warmUpTracker(); }, []);

  // Practice without the camera: counted automatically once the user has followed the hands
  // for the exercise's full length. No "I did it" button, so a practice cannot be faked by a tap.
  const target = ex.minutes * 60_000;
  const [practiced, setPracticed] = useState(() => resumeMs(id));
  const [done, setDone] = useState(false);
  const startedAt = useRef(Date.now() - practiced);
  useEffect(() => {
    if (!playing || !unlocked || done) return;
    let last = performance.now();
    const h = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(now - last, 1500); // time with the app in the background is not practice
      // computed here: the state updater may run after `last` moves on
      last = now;
      setPracticed((p) => p + dt);
    }, 500);
    return () => clearInterval(h);
  }, [playing, unlocked, done]);
  useEffect(() => {
    if (done) return;
    if (practiced < target) { unfinished.set(id, { day: dayKey(Date.now()), ms: practiced }); return; }
    unfinished.delete(id);
    setDone(true);
    if (settings.haptics) success();
    void saveSession({ id: crypto.randomUUID(), exerciseId: id, mode, tempo, startedAt: startedAt.current,
      durationSec: Math.round(practiced / 1000), withCamera: false, correct: 0, errors: 0, avgStepSec: null });
  }, [practiced]);

  // gentle nudge towards the camera after a few practices of this exercise without it
  const practicesSinceCheck = useMemo(() => {
    let n = 0;
    for (const x of sessions) {
      if (x.exerciseId !== id) continue;
      if (x.withCamera) break;
      n++;
    }
    return n;
  }, [sessions, id]);
  const nudge = unlocked && (done || practicesSinceCheck >= NUDGE_AFTER);

  const medal = medalFor(sessions, id);
  const goal = nextRule(medal);
  const reqText = (r: MedalRule) => medalReq(t, r, ex);
  // free: the default tempo only, and the alternating mode only in routines
  const goalNeedsPro = !!goal && !isPro && (goal.minTempo > TEMPO.default || (!ex.routine && goal.modes.every((m) => m === 'cross')));

  const chooseMode = (m: Mode) => {
    if (m === 'cross' && !isPro) { setNote(t('exercise.proMode')); openPaywall(); return; }
    setMode(m);
    setNote(null);
    update({ lastMode: { ...settings.lastMode, [id]: m } });
  };
  const chooseTempo = (v: number) => {
    setTempo(v);
    update({ lastTempo: { ...settings.lastTempo, [id]: v } });
  };
  const startCamera = () => {
    if (!unlocked) { openPaywall(); return; }
    setPlaying(false);
    push({ name: 'camera', id, mode, tempo });
  };

  const step = stepAt(ex, mode, player.index);
  const spec = useMemo(() => ({ stage: ex.stage, yaw: ex.yaw, idle: ex.idle, x: ex.x, fit: ex.fit }), [ex]);

  return (
    <div className="mx-auto flex min-h-full max-w-[1152px] flex-col tab:px-4 tab:pt-2">
      <BackBar title={t(`ex.${id}.name`)} onBack={pop}
        right={<button onClick={() => setAbout((a) => !a)} aria-label={t('exercise.about')} className="grid size-10 place-items-center rounded-full border border-line bg-card"><Icon name="info" /></button>} />
      <div className="flex flex-1 flex-col gap-4 px-4 tab:mx-auto tab:w-full tab:max-w-[700px] wide:grid wide:max-w-none wide:grid-cols-[minmax(0,1.35fr)_minmax(320px,1fr)] wide:gap-7">
        {about && <p className="anim-fade rounded-2xl border border-line bg-card p-4 text-[15px] leading-snug text-ink-2 wide:col-span-2">{t(`ex.${id}.desc`)} {t(`ex.${id}.how`)}</p>}
        <div className="flex flex-col gap-4 wide:pb-[calc(var(--sab)+16px)]">
        <HandsStage spec={spec} poses={player.poses} dimLeft={mode === 'one'}
          className="aspect-[4/3.3] w-full rounded-[26px] tab:aspect-auto tab:h-[46dvh] wide:h-auto wide:min-h-[340px] wide:flex-1 shadow-[0_18px_40px_-26px_rgba(15,76,85,.9)]">
          <div className="absolute left-3 top-3"><Pill tone="dark">{t('exercise.pose', { k: player.index + 1, n })}</Pill></div>
          {!unlocked && <div className="absolute right-3 top-3"><Pill tone="dark" icon="lock">Pro</Pill></div>}
        </HandsStage>

        <div className="flex min-h-12 items-center justify-between gap-3">
          <p className="text-[16px] font-semibold leading-snug" aria-live="polite">{stepLabel(t, step.L, step.R)}</p>
          <div className="flex shrink-0 gap-1.5" aria-hidden="true">
            {Array.from({ length: n }, (_, i) => (
              <span key={i} className={cx('size-2 rounded-full', i === player.index ? 'bg-brand' : 'bg-line')} />
            ))}
          </div>
        </div>

        </div>

        <div className="flex flex-1 flex-col gap-4 wide:gap-6">
        {!ex.routine && <Segmented<Mode> value={mode} onChange={chooseMode}
          options={MODES.map((m) => ({ value: m, label: t(`exercise.modes.${m}`), locked: m === 'cross' && !isPro }))} />}

        <div onClick={() => { if (!isPro) setNote(t('exercise.proTempo')); }}>
          <div className="flex items-center justify-between text-[15px] font-semibold">
            <span>{t('exercise.tempo')}</span>
            <span className="text-ink-2">{t('exercise.perMin', { n: tempo })}</span>
          </div>
          <input type="range" min={TEMPO.min} max={TEMPO.max} step={5} value={tempo} disabled={!isPro}
            onChange={(e) => chooseTempo(+e.target.value)} aria-label={t('exercise.tempo')}
            className="mt-2 w-full accent-brand disabled:opacity-60" />
        </div>

        {unlocked && (
          <div aria-live="polite">
            <div className="flex items-center justify-between text-[14px] font-semibold">
              {done
                ? <span className="flex items-center gap-1.5 text-ok"><Icon name="check" size={17} />{t('exercise.practiceDone')}</span>
                : <span className="text-ink-2">{t('exercise.practice')}</span>}
              {!done && <span className="shrink-0 whitespace-nowrap pl-2 tabular-nums text-ink-2">{mmss(practiced)} / {mmss(target)}</span>}
            </div>
            {!done && (
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-chip">
                <div className="h-full rounded-full bg-ok transition-[width] duration-500" style={{ width: `${Math.min(100, (practiced / target) * 100)}%` }} />
              </div>
            )}
          </div>
        )}

        {unlocked && (
          <button onClick={goalNeedsPro ? openPaywall : startCamera}
            className={cx('flex items-center gap-3 rounded-2xl border bg-card p-3 text-left', nudge && !goalNeedsPro ? 'border-brand' : 'border-line')}>
            <span className="flex shrink-0 -space-x-1.5">
              {(['bronze', 'silver', 'gold'] as const).map((m) => <MedalIcon key={m} medal={m} size={22} empty={!medal || ['bronze', 'silver', 'gold'].indexOf(m) > ['bronze', 'silver', 'gold'].indexOf(medal)} />)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-semibold">{goal ? t('medal.next', { medal: t(`medal.${goal.medal}`) }) : t('medal.all')}</span>
              <span className="block text-[13px] leading-snug text-ink-2">
                {nudge && !goalNeedsPro
                  ? (done ? t('exercise.nudgeDone') : t('exercise.nudge', { n: practicesSinceCheck }))
                  : goal ? (goalNeedsPro ? t(ex.routine ? 'exercise.proTempo' : 'medal.proHint') : reqText(goal)) : null}
              </span>
            </span>
            <Icon name={goalNeedsPro ? 'lock' : 'chevron'} size={18} className="shrink-0 text-ink-2" />
          </button>
        )}

        {note && <p className="anim-fade rounded-2xl bg-brand-soft px-4 py-3 text-[14px] text-brand-ink">{note}</p>}


        <div className="safe-page sticky bottom-0 z-10 -mx-4 mt-auto flex gap-3 border-t border-line bg-paper px-4 pt-3 wide:mx-0 wide:border-0 wide:px-0">
          <Button variant="secondary" icon={playing ? 'pause' : 'play'} onClick={() => { setNote(null); setPlaying((p) => !p); }} className="min-w-[112px]">
            {playing ? t('exercise.pause') : t('exercise.play')}
          </Button>
          <Button icon={unlocked ? 'video' : 'lock'} onClick={startCamera} className="flex-1">{t('exercise.check')}</Button>
        </div>
        </div>
      </div>
    </div>
  );
}
