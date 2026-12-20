import { useEffect, useMemo, useRef, useState } from 'react';
import { cycleLength, getExercise, stepAt, TEMPO } from '../../core/exercises';
import type { ExerciseId, Mode } from '../../core/types';
import { MODES } from '../../core/types';
import { useI18n } from '../../i18n';
import { warmUpTracker } from '../../tracking/WebHandTracker';
import { Icon } from '../components/Icon';
import { BackBar, Button, HandsStage, Pill, Segmented, cx } from '../components/ui';
import { useApp } from '../state';
import { stepLabel } from '../text';
import { usePlayer } from '../usePlayer';

export function ExerciseScreen({ id }: { id: ExerciseId }) {
  const { t } = useI18n();
  const { settings, update, isPro, canUse, openPaywall, pop, push, saveSession } = useApp();
  const ex = getExercise(id);
  const unlocked = canUse(ex);
  const [mode, setMode] = useState<Mode>(() => {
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

  useEffect(() => { warmUpTracker(); }, []);

  // practice without the camera counts for the streak too (30 s or more)
  const watched = useRef({ ms: 0, since: 0, startedAt: Date.now() });
  useEffect(() => {
    const w = watched.current;
    if (playing) w.since = performance.now();
    else if (w.since) { w.ms += performance.now() - w.since; w.since = 0; }
  }, [playing]);
  useEffect(() => () => {
    const w = watched.current;
    const ms = w.ms + (w.since ? performance.now() - w.since : 0);
    if (unlocked && ms >= 30000) {
      void saveSession({ id: crypto.randomUUID(), exerciseId: id, mode, tempo, startedAt: w.startedAt, durationSec: Math.round(ms / 1000),
        withCamera: false, correct: 0, errors: 0, avgStepSec: null });
    }
  }, []);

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
  const spec = useMemo(() => ({ stage: ex.stage, yaw: ex.yaw, idle: ex.idle }), [ex]);

  return (
    <div className="flex min-h-full flex-col">
      <BackBar title={t(`ex.${id}.name`)} onBack={pop}
        right={<button onClick={() => setAbout((a) => !a)} aria-label={t('exercise.about')} className="grid size-10 place-items-center rounded-full border border-line bg-card"><Icon name="info" /></button>} />
      <div className="flex flex-1 flex-col gap-4 px-4 pb-6">
        {about && <p className="anim-fade rounded-2xl border border-line bg-card p-4 text-[15px] leading-snug text-ink-2">{t(`ex.${id}.desc`)} {t(`ex.${id}.how`)}</p>}
        <HandsStage spec={spec} poses={playing ? player.poses : undefined} dimLeft={mode === 'one'}
          className="aspect-[4/3.3] w-full rounded-[26px] shadow-[0_18px_40px_-26px_rgba(15,76,85,.9)]">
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

        <Segmented<Mode> value={mode} onChange={chooseMode}
          options={MODES.map((m) => ({ value: m, label: t(`exercise.modes.${m}`), locked: m === 'cross' && !isPro }))} />

        <div onClick={() => { if (!isPro) setNote(t('exercise.proTempo')); }}>
          <div className="flex items-center justify-between text-[15px] font-semibold">
            <span>{t('exercise.tempo')}</span>
            <span className="text-ink-2">{t('exercise.perMin', { n: tempo })}</span>
          </div>
          <input type="range" min={TEMPO.min} max={TEMPO.max} step={5} value={tempo} disabled={!isPro}
            onChange={(e) => chooseTempo(+e.target.value)} aria-label={t('exercise.tempo')}
            className="mt-2 w-full accent-brand disabled:opacity-60" />
        </div>

        {note && <p className="anim-fade rounded-2xl bg-brand-soft px-4 py-3 text-[14px] text-brand-ink">{note}</p>}

        <div className="mt-auto flex gap-3 pt-2">
          <Button variant="secondary" icon={playing ? 'pause' : 'play'} onClick={() => { setNote(null); setPlaying((p) => !p); }} className="min-w-[112px]">
            {playing ? t('exercise.pause') : t('exercise.play')}
          </Button>
          <Button icon={unlocked ? 'video' : 'lock'} onClick={startCamera} className="flex-1">{t('exercise.check')}</Button>
        </div>
      </div>
    </div>
  );
}
