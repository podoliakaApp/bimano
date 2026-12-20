import { accuracy, streak } from '../../core/stats';
import type { Session } from '../../core/types';
import { useI18n } from '../../i18n';
import { Icon } from '../components/Icon';
import { Button, Card } from '../components/ui';
import { useApp } from '../state';
import { pct, sec } from '../text';

export function ResultScreen({ session, prevBest, saved }: { session: Session; prevBest: number | null; saved: boolean }) {
  const { t, lang } = useI18n();
  const { sessions, replace, setTab } = useApp();
  const newBest = saved && session.correct > 0 && (prevBest === null || session.correct > prevBest);
  const tiles: [string, string][] = [
    [String(session.correct), t('result.correct')],
    [String(session.errors), t('result.errors')],
    [pct(accuracy(session.correct, session.errors)), t('result.accuracy')],
    [sec(session.avgStepSec, lang), t('result.pace')],
  ];
  return (
    <div className="safe-top flex min-h-full flex-col px-5 pb-6">
      <div className="mt-10 flex flex-col items-center text-center">
        <span className="anim-pop grid size-16 place-items-center rounded-full bg-brand-soft text-brand-ink"><Icon name="check" size={32} /></span>
        <h1 className="mt-4 text-[30px] font-extrabold tracking-tight">{t('result.title')}</h1>
        <p className="mt-1 text-[16px] text-ink-2">{t(`ex.${session.exerciseId}.name`)} · {t(`exercise.modes.${session.mode}`)} · {t('exercise.perMin', { n: session.tempo })}</p>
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
      {!saved && <p className="mt-3 text-center text-[14px] text-ink-2">{t('result.tooShort')}</p>}
      <div className="mt-auto flex gap-3 pt-8">
        <Button variant="secondary" onClick={() => replace({ name: 'camera', id: session.exerciseId, mode: session.mode, tempo: session.tempo })} className="flex-1">{t('common.again')}</Button>
        <Button onClick={() => setTab('home')} className="flex-1">{t('common.done')}</Button>
      </div>
    </div>
  );
}
