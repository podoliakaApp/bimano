import { useEffect, useState } from 'react';
import { newMedal, nextRule, type Medal } from '../../core/medals';
import { getExercise } from '../../core/exercises';
import { accuracy, dayKey, offerProAfter, streak } from '../../core/stats';
import type { Session } from '../../core/types';
import { useI18n } from '../../i18n';
import { Icon } from '../components/Icon';
import { MedalIcon } from '../components/MedalIcon';
import { Button, Card } from '../components/ui';
import { useApp } from '../state';
import { pct, sec, medalReq } from '../text';

export function ResultScreen({ session, prevBest, prevMedal, saved }: { session: Session; prevBest: number | null; prevMedal: Medal | null; saved: boolean }) {
  const { t, lang } = useI18n();
  const { sessions, replace, setTab, isPro, openPaywall, settings, update } = useApp();
  // decided once, so the card does not vanish when the day is marked as used
  const [offer] = useState(() => offerProAfter({ isPro, saved, sessions: sessions.length, lastShown: settings.proOfferDay, today: dayKey(Date.now()) }));
  useEffect(() => { if (offer) update({ proOfferDay: dayKey(Date.now()) }); }, [offer, update]);
  const earned = saved ? newMedal(prevMedal, session) : null;
  const goal = nextRule(earned ?? prevMedal);
  const newBest = saved && session.correct > 0 && (prevBest === null || session.correct > prevBest);
  const tiles: [string, string][] = [
    [String(session.correct), t('result.correct')],
    [String(session.errors), t('result.errors')],
    [pct(accuracy(session.correct, session.errors)), t('result.accuracy')],
    [sec(session.avgStepSec, lang), t('result.pace')],
  ];
  return (
    <div className="safe-top safe-page mx-auto flex min-h-full max-w-[560px] flex-col px-5">
      <div className="mt-10 flex flex-col items-center text-center">
        {earned
          ? <span className="anim-pop"><MedalIcon medal={earned} size={88} label={t(`medal.${earned}`)} /></span>
          : <span className="anim-pop grid size-16 place-items-center rounded-full bg-brand-soft text-brand-ink"><Icon name="check" size={32} /></span>}
        <h1 className="mt-4 text-[30px] font-extrabold tracking-tight">{earned ? t('medal.new', { medal: t(`medal.${earned}`) }) : t('result.title')}</h1>
        <p className="mt-1 text-[16px] text-ink-2">{t(`ex.${session.exerciseId}.name`)} {getExercise(session.exerciseId).routine ? '' : ` · ${t(`exercise.modes.${session.mode}`)}`} · {t('exercise.perMin', { n: session.tempo })}</p>
      </div>
      <div className="mt-8 grid grid-cols-2 gap-3">
        {tiles.map(([v, l]) => (
          <Card key={l} className="p-4">
            <div className="text-[32px] font-extrabold leading-none">{v}</div>
            <div className="mt-1.5 text-[14px] text-ink-2">{l}</div>
          </Card>
        ))}
      </div>
      <Card className="mt-3 flex items-center justify-between gap-3 p-4 text-[16px]">
        <span className="flex items-center gap-2 font-semibold">
          {newBest ? <><Icon name="sparkle" className="text-brand-ink" />{t('result.newBest')}</> : prevBest !== null ? t('result.best', { n: prevBest }) : t('common.bestNone')}
        </span>
        <span className="flex items-center gap-1.5 text-ink-2"><Icon name="flame" size={18} className="text-brand-ink" />{t('result.streak', { n: streak(sessions) })}</span>
      </Card>
      {goal && (
        <Card className="mt-3 flex items-center gap-3 p-4">
          <MedalIcon medal={goal.medal} size={26} empty />
          <span className="text-[14px] leading-snug">
            <span className="block font-semibold">{t('medal.next', { medal: t(`medal.${goal.medal}`) })}</span>
            <span className="text-ink-2">{medalReq(t, goal, getExercise(session.exerciseId))}</span>
          </span>
        </Card>
      )}
      {offer && !isPro && (
        <button onClick={openPaywall} className="mt-3 flex items-center gap-3 rounded-[22px] bg-brand-soft p-4 text-left text-brand-ink">
          <Icon name="sparkle" size={24} className="shrink-0" />
          <span className="min-w-0 flex-1 text-[14px] leading-snug">
            <span className="block font-semibold">{t('pro.title')}</span>
            <span>{t('pro.subtitle')}</span>
          </span>
          <Icon name="chevron" size={18} className="shrink-0" />
        </button>
      )}
      {!saved && <p className="mt-3 text-center text-[14px] text-ink-2">{t(session.correct ? 'result.tooShort' : 'result.noSteps')}</p>}
      <div className="mt-auto flex gap-3 pt-8">
        <Button variant="secondary" onClick={() => replace({ name: 'camera', id: session.exerciseId, mode: session.mode, tempo: session.tempo })} className="flex-1">{t('common.again')}</Button>
        <Button onClick={() => setTab('home')} className="flex-1">{t('common.done')}</Button>
      </div>
    </div>
  );
}
