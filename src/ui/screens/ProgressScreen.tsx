import { getExercise } from '../../core/exercises';
import { isTraining, lastDays, reachedGoal, streak } from '../../core/stats';
import { useI18n } from '../../i18n';
import { Icon } from '../components/Icon';
import { Button, Card, Pill, cx } from '../components/ui';
import { useApp } from '../state';

const WEEK_MS = 7 * 86400000;
const MONTH_MS = 30 * 86400000;

export function ProgressScreen() {
  const { t, lang } = useI18n();
  const { sessions, push, isPro } = useApp();
  const now = Date.now();
  const days30 = lastDays(sessions, 30, now);
  const days7 = lastDays(sessions, 7, now);
  const max7 = Math.max(1, ...days7.map((d) => d.correct));
  const month = sessions.filter((s) => now - s.startedAt < MONTH_MS && isTraining(s));
  const checks = month.filter((s) => s.withCamera);
  const visible = isPro ? sessions : sessions.filter((s) => now - s.startedAt < WEEK_MS);
  const dayFmt = new Intl.DateTimeFormat(lang, { weekday: 'short' });
  const dateFmt = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  return (
    <div className="mx-auto max-w-[970px] px-5 pb-6 pt-5 tab:px-10 tab:pb-10 tab:pt-9">
      <div className="flex items-start justify-between gap-3">
        <h1 className="text-[34px] font-extrabold tracking-tight tab:text-[52px] tab:leading-none">{t('progress.title')}</h1>
        <div className="mt-2"><Pill icon="flame">{t('home.streak', { n: streak(sessions, now) })}</Pill></div>
      </div>
      <p className="mt-1 text-[16px] text-ink-2">{t('progress.subtitle')}</p>

      <div className="mt-5 grid grid-cols-2 gap-3">
        {[
          [month.length, t('progress.practiceCount'), t('progress.last30')],
          [checks.length, t('progress.checkCount'), t('progress.reached', { n: checks.filter(reachedGoal).length })],
        ].map(([v, l, sub]) => (
          <Card key={l} className="p-4">
            <div className="text-[30px] font-extrabold leading-none">{v}</div>
            <div className="mt-1.5 text-[14px] leading-tight">{l}</div>
            <div className="text-[12px] text-ink-2">{sub}</div>
          </Card>
        ))}
      </div>

      <div className="tab:grid tab:grid-cols-2 tab:gap-4">
      <Card className="mt-4 p-5">
        <h2 className="text-[20px] font-bold">{t('progress.days30')}</h2>
        <p className="text-[14px] text-ink-2">{t('progress.days30Sub')}</p>
        <div className="mt-4 grid grid-cols-7 gap-2">
          {days30.map((d, i) => (
            <div key={d.key} className={cx('grid h-9 place-items-center rounded-lg text-[14px] font-semibold',
              d.practiced ? 'bg-brand text-white' : 'bg-chip text-ink-2', i === days30.length - 1 && 'ring-2 ring-brand ring-offset-2 ring-offset-card')}>
              {d.date.getDate()}
            </div>
          ))}
        </div>
      </Card>

      <Card className="mt-4 p-5">
        <h2 className="text-[20px] font-bold">{t('progress.reps')}</h2>
        <p className="text-[14px] text-ink-2">{t('progress.last7')}</p>
        <div className="mt-4 flex h-36 items-end gap-2">
          {days7.map((d) => (
            <div key={d.key} className="flex flex-1 flex-col items-center gap-1.5">
              <span className="text-[12px] font-semibold text-ink-2">{d.correct}</span>
              <div className="w-full rounded-t-md bg-brand" style={{ height: `${Math.max(3, (d.correct / max7) * 96)}px`, opacity: d.correct ? 1 : 0.35 }} />
              <span className="text-[12px] text-ink-2">{dayFmt.format(d.date)}</span>
            </div>
          ))}
        </div>
      </Card>

      </div>

      <Card className="mt-4 p-5">
        <h2 className="text-[20px] font-bold">{t('progress.recent')}</h2>
        {visible.length === 0 ? (
          <div className="mt-3 rounded-2xl bg-chip p-5 text-center">
            <p className="text-[17px] font-bold">{t('progress.empty')}</p>
            <p className="mt-1 text-[14px] text-ink-2">{t('progress.emptySub')}</p>
            <Button variant="secondary" onClick={() => push({ name: 'exercise', id: 'rings' })} className="mt-3 min-h-10">{t('progress.tryFirst')}</Button>
          </div>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {visible.slice(0, 30).map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[16px] font-semibold">{t(`ex.${s.exerciseId}.name`)}</p>
                  <p className="text-[13px] text-ink-2">{dateFmt.format(s.startedAt)} {getExercise(s.exerciseId).routine ? '' : ` · ${t(`exercise.modes.${s.mode}`)}`} · {s.withCamera ? t('progress.withCamera') : `${t('progress.noCamera')} · ${t('common.min', { n: Math.max(1, Math.round(s.durationSec / 60)) })}`}</p>
                </div>
                {s.withCamera
                  ? <span className="shrink-0 text-[18px] font-bold text-ok">{s.correct}</span>
                  : <span className="shrink-0 text-ink-2"><Icon name="check" size={18} /></span>}
              </li>
            ))}
          </ul>
        )}
        {!isPro && sessions.length > visible.length && <p className="mt-3 text-[13px] text-ink-2">{t('progress.proHistory')}</p>}
      </Card>
    </div>
  );
}
