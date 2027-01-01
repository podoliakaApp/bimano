import { useEffect, useState } from 'react';
import { earnsMedals, medalOf, newMedal, type Medal } from '../../core/medals';
import { getExercise } from '../../core/exercises';
import { accuracy, dayKey, offerProAfter, streak } from '../../core/stats';
import type { Session } from '../../core/types';
import { useI18n } from '../../i18n';
import { Icon } from '../components/Icon';
import { MedalIcon } from '../components/MedalIcon';
import { MedalRules } from '../components/MedalRules';
import { Button, Card, cx } from '../components/ui';
import { useApp } from '../state';
import { pct, sec } from '../text';
import { useFit } from '../useFit';

export function ResultScreen({ session, prevBest, prevMedal, saved }: { session: Session; prevBest: number | null; prevMedal: Medal | null; saved: boolean }) {
  const { t, lang } = useI18n();
  const { sessions, replace, setTab, isPro, openPaywall, settings, update } = useApp();
  // decided once, so the card does not vanish when the day is marked as used
  const [offer] = useState(() => offerProAfter({ isPro, saved, sessions: sessions.length, lastShown: settings.proOfferDay, today: dayKey(Date.now()) }));
  useEffect(() => { if (offer) update({ proOfferDay: dayKey(Date.now()) }); }, [offer, update]);
  // everything on one screen: from 0 roomy to 4 for the smallest phones and large system fonts
  const { ref, level } = useFit<HTMLDivElement>(4);
  const at = (...steps: [string, string, string, string, string]) => steps[level];
  const gap = at('mt-3', 'mt-2.5', 'mt-2', 'mt-2', 'mt-1.5');
  const pad = at('p-4', 'p-3', 'px-3 py-2.5', 'px-2.5 py-2', 'px-2.5 py-1.5');
  const earned = saved ? newMedal(prevMedal, session) : null;
  const got = saved ? medalOf(session) : null;
  const newBest = saved && session.correct > 0 && (prevBest === null || session.correct > prevBest);
  const tiles: [string, string][] = [
    [String(session.correct), t('result.correct')],
    [String(session.errors), t('result.errors')],
    [pct(accuracy(session.correct, session.errors)), t('result.accuracy')],
    [sec(session.avgStepSec, lang), t('result.pace')],
  ];
  return (
    <div ref={ref} className={cx('safe-top mx-auto flex min-h-full max-w-[560px] flex-col px-5', level < 3 ? 'safe-page' : 'safe-bottom')}>
      <div className="my-auto">
        <div className={cx(at('mt-10', 'mt-4', 'mt-2', 'mt-2', 'mt-1'), 'flex flex-col items-center text-center')}>
          {earned
            ? <span className="anim-pop"><MedalIcon medal={earned} size={[88, 72, 60, 56, 40][level]} label={t(`medal.${earned}`)} /></span>
            : <span className={cx('anim-pop grid place-items-center rounded-full bg-brand-soft text-brand-ink', at('size-16', 'size-14', 'size-12', 'size-11', 'size-9'))}><Icon name="check" size={level < 2 ? 32 : 22} /></span>}
          <h1 className={cx('font-extrabold tracking-tight', at('mt-4 text-[30px]', 'mt-2 text-[27px] leading-tight', 'mt-1.5 text-[25px] leading-tight', 'mt-1 text-[24px] leading-tight', 'text-[22px] leading-tight'))}>{earned ? t('medal.new', { medal: t(`medal.${earned}`) }) : t('result.title')}</h1>
          <p className={cx('text-ink-2', at('mt-1 text-[16px]', 'mt-1 text-[15px] leading-snug', 'text-[14px] leading-snug', 'text-[14px] leading-snug', 'text-[13px] leading-snug'))}>{t(`ex.${session.exerciseId}.name`)} {getExercise(session.exerciseId).routine ? '' : ` · ${t(`exercise.modes.${session.mode}`)}`} ·{'\u00a0'}{t('exercise.perMin', { n: session.tempo }).replaceAll(' ', '\u00a0')}</p>
        </div>
        <div className={cx('grid grid-cols-2', at('mt-8 gap-3', 'mt-4 gap-2.5', 'mt-3 gap-2', 'mt-3 gap-2', 'mt-2 gap-1.5'))}>
          {tiles.map(([v, l]) => (
            <Card key={l} className={cx(pad, level > 2 && 'flex flex-wrap items-baseline gap-x-1.5')}>
              <div className={cx('font-extrabold leading-none', at('text-[32px]', 'text-[28px]', 'text-[24px]', 'text-[22px]', 'text-[20px]'))}>{v}</div>
              <div className={cx('text-ink-2', level > 2 ? 'text-[13px]' : level > 1 ? 'mt-1 text-[13px]' : 'mt-1.5 text-[14px]')}>{l}</div>
            </Card>
          ))}
        </div>
        <Card className={cx(gap, pad, 'flex items-center justify-between gap-3', level > 1 ? 'text-[14px]' : 'text-[16px]')}>
          <span className="flex items-center gap-2 font-semibold">
            {newBest ? <><Icon name="sparkle" className="text-brand-ink" />{t('result.newBest')}</> : prevBest !== null ? t('result.best', { n: prevBest }) : t('common.bestNone')}
          </span>
          <span className="flex items-center gap-1.5 text-ink-2"><Icon name="flame" size={18} className="text-brand-ink" />{t('result.streak', { n: streak(sessions) })}</span>
        </Card>
        <Card className={cx(gap, pad)}>
          <span className="mb-1 block text-[14px] font-semibold leading-snug">
            {got ? t('medal.session', { medal: t(`medal.${got}`) }) : t(earnsMedals(session.mode) ? 'medal.title' : 'medal.oneHand')}
          </span>
          <MedalRules best={earned ?? prevMedal} now={got} dense={level > 2} />
        </Card>
        {offer && !isPro && (
          <button onClick={openPaywall} className={cx(gap, pad, 'flex w-full items-center gap-3 rounded-[22px] bg-brand-soft text-left text-brand-ink')}>
            <Icon name="sparkle" size={24} className="shrink-0" />
            <span className="min-w-0 flex-1 text-[14px] leading-snug">
              <span className="block font-semibold">{t('pro.title')}</span>
              {level < 3 && <span>{t('pro.subtitle')}</span>}
            </span>
            <Icon name="chevron" size={18} className="shrink-0" />
          </button>
        )}
        {!saved && <p className={cx(gap, 'text-center text-[14px] leading-snug text-ink-2')}>{t(session.correct ? 'result.tooShort' : 'result.noSteps')}</p>}
      </div>
      <div className={cx('flex gap-3', at('pt-8', 'pt-4', 'pt-3', 'pt-3', 'pt-2'))}>
        <Button variant="secondary" onClick={() => replace({ name: 'camera', id: session.exerciseId, mode: session.mode, tempo: session.tempo })} className="flex-1">{t('common.again')}</Button>
        <Button onClick={() => setTab('home')} className="flex-1">{t('common.done')}</Button>
      </div>
    </div>
  );
}
