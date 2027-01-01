import { EXERCISES } from '../../core/exercises';
import { medalFor, recommended, type Medal } from '../../core/medals';
import { best, streak } from '../../core/stats';
import type { Exercise } from '../../core/types';
import { useI18n } from '../../i18n';
import { Icon } from '../components/Icon';
import { MedalIcon } from '../components/MedalIcon';
import { Button, Pill, cx } from '../components/ui';
import { useApp } from '../state';
import { thumb } from '../thumbs';

/** The best medal of an exercise: same size and same corner on every card. */
function CardMedal({ medal }: { medal: Medal | null }) {
  const { t } = useI18n();
  return medal && <span className="absolute right-3 top-3 z-10"><MedalIcon medal={medal} size={28} label={t(`medal.${medal}`)} /></span>;
}

function AccessLabel({ ex, unlocked }: { ex: Exercise; unlocked: boolean }) {
  const { t } = useI18n();
  if (ex.access === 'free') return <span className="text-[12px] font-bold uppercase tracking-wider text-brand-ink">{t('common.free')}</span>;
  return (
    <span className="inline-flex items-center gap-1 text-[12px] font-bold uppercase tracking-wider text-brand-ink">
      {!unlocked && <Icon name="lock" size={12} />}{t('common.pro')}
    </span>
  );
}

export function HomeScreen() {
  const { t } = useI18n();
  const { sessions, push, isPro, openPaywall } = useApp();
  const [hero, ...rest] = EXERCISES;
  const basics = rest.filter((e) => !e.routine), routines = rest.filter((e) => e.routine);
  const days = streak(sessions);
  const rec = recommended(EXERCISES.map((e) => ({ id: e.id, open: e.access === 'free' || isPro })), sessions);
  const bestText = (ex: Exercise) => {
    const b = best(sessions, ex.id);
    return b === null ? t('common.bestNone') : t('common.best', { n: b });
  };

  const list = (items: Exercise[]) => (
      <ul className="mt-4 grid gap-3 tab:grid-cols-2 tab:gap-4">
        {items.map((ex) => {
          const unlocked = ex.access === 'free' || isPro;
          return (
            <li key={ex.id}>
              <button onClick={() => push({ name: 'exercise', id: ex.id })}
                className="relative flex h-full w-full items-center overflow-hidden rounded-[22px] border border-line bg-card text-left active:scale-[.99]">
                <CardMedal medal={medalFor(sessions, ex.id)} />
                {/* square like the picture itself, so both hands are always whole */}
                <div className="my-3 ml-3 size-[clamp(84px,28vw,104px)] shrink-0 overflow-hidden rounded-2xl bg-chip tab:size-[136px]">
                  <img src={thumb(ex.id)} alt="" className={cx('size-full object-cover', !unlocked && 'opacity-85')}
                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                </div>
                <div className="flex min-h-[132px] min-w-0 flex-1 items-center gap-2 py-4 pl-3.5 pr-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <AccessLabel ex={ex} unlocked={unlocked} />
                      {rec === ex.id && <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-brand-ink">{t('medal.recommended')}</span>}
                    </div>
                    <h3 className="mt-0.5 text-[19px] font-bold leading-tight">{t(`ex.${ex.id}.name`)}</h3>
                    <p className="mt-0.5 text-[14px] leading-snug text-ink-2">{t(`ex.${ex.id}.short`)}</p>
                    <p className="mt-1.5 text-[13px] text-ink-2">{t('common.min', { n: ex.minutes })} · {bestText(ex)}</p>
                  </div>
                  <Icon name="chevron" size={20} className="shrink-0 text-ink-2" />
                </div>
              </button>
            </li>
          );
        })}
      </ul>
  );

  return (
    <div className="mx-auto max-w-[1152px] px-5 pb-6 pt-5 tab:px-10 tab:pb-10 tab:pt-9">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[.14em] text-brand-ink">
            <span className="size-1.5 rounded-full bg-brand" />{t('home.kicker')}
          </p>
          <h1 className="mt-1 text-[34px] font-extrabold leading-tight tracking-tight tab:text-[52px] tab:leading-none tab:mt-2">{t('home.title')}</h1>
        </div>
        <div className="mt-6 shrink-0 whitespace-nowrap"><Pill icon="flame">{t('home.streak', { n: days })}</Pill></div>
      </div>
      <p className="mt-1 text-[16px] text-ink-2">{t('home.subtitle')}</p>

      <button onClick={() => push({ name: 'exercise', id: hero.id })}
        className="stage-bg relative mt-5 block w-full overflow-hidden rounded-[26px] text-left text-white shadow-[0_18px_40px_-22px_rgba(15,76,85,.9)]">
        <CardMedal medal={medalFor(sessions, hero.id)} />
        <img src={thumb(hero.id)} alt="" className="absolute inset-0 size-full object-cover object-[70%_42%] tab:left-auto tab:w-[81%]"
          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
        <div className="absolute inset-0 bg-gradient-to-r from-teal/90 via-teal/45 to-transparent tab:bg-[linear-gradient(90deg,#103e46_5%,#103e46_21%,#103e46e8_35%,transparent_67%)]" />
        <div className="relative flex min-h-[260px] flex-col justify-end p-5 tab:min-h-[340px] tab:justify-center tab:p-9">
          <div className="flex items-center gap-2 text-[12px] font-bold tracking-wider">
            <span className="rounded-full bg-white px-2.5 py-1 uppercase text-teal">{t('common.free')}</span>
            <span className="uppercase opacity-90">{t('home.foundation')}</span>
            {rec === hero.id && sessions.length > 0 && <span className="rounded-full bg-brand px-2.5 py-1 uppercase">{t('medal.recommended')}</span>}
          </div>
          <h2 className="mt-2 text-[30px] font-extrabold leading-tight tab:text-[46px]">{t(`ex.${hero.id}.name`)}</h2>
          <p className="mt-1 max-w-[62%] text-[15px] tab:max-w-[320px] leading-snug opacity-90">{t(`ex.${hero.id}.desc`)}</p>
          <p className="mt-3 flex items-center gap-2 text-[14px] opacity-90"><Icon name="clock" size={15} />{t('common.min', { n: hero.minutes })} · {bestText(hero)}</p>
          <span className="mt-4 inline-flex w-fit items-center gap-2 rounded-2xl bg-brand px-5 py-3 text-[16px] font-semibold">
            {t('home.startExercise')} <Icon name="arrow" size={18} />
          </span>
        </div>
      </button>

      <div className="mt-8 flex items-end justify-between gap-3">
        <div>
          <h2 className="text-[24px] font-extrabold tracking-tight">{t('home.more')}</h2>
          <p className="text-[15px] text-ink-2">{t('home.moreSub')}</p>
        </div>
        {!isPro && <Button variant="secondary" icon="sparkle" onClick={openPaywall} className="min-h-10 shrink-0 whitespace-nowrap px-4 text-[14px] text-brand-ink">Pro</Button>}
      </div>

      {list(basics)}

      <h2 className="mt-8 text-[24px] font-extrabold tracking-tight">{t('home.routines')}</h2>
      <p className="text-[15px] text-ink-2">{t('home.routinesSub')}</p>
      {list(routines)}
    </div>
  );
}
