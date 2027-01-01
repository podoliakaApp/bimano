import { GOAL_STEPS } from '../../core/counter';
import { MEDALS, errorRange, rank, type Medal } from '../../core/medals';
import { useI18n } from '../../i18n';
import { MedalIcon } from './MedalIcon';
import { cx } from './ui';

/** All three medals with what each one takes. `best` is the medal already earned, `now` the one this session gave. */
export function MedalRules({ best, now = null }: { best: Medal | null; now?: Medal | null }) {
  const { t } = useI18n();
  return (
    <span className="block">
      <span className="block text-[13px] leading-snug text-ink-2">{t('medal.rule', { n: GOAL_STEPS })}</span>
      <span className="mt-2.5 grid grid-cols-3 gap-2">
        {MEDALS.map((m) => {
          const { from, to } = errorRange(m);
          return (
            <span key={m} className={cx('flex flex-col items-center rounded-xl border px-1 py-2 text-center', now === m ? 'border-brand bg-brand-soft' : 'border-line')}>
              <MedalIcon medal={m} size={28} empty={rank(m) > rank(best)} />
              <span className="mt-1 text-[13px] font-semibold">{t(`medal.${m}`)}</span>
              <span className="text-[12px] leading-tight text-ink-2">{to === 0 ? t('medal.clean') : t('medal.errors', { from, to })}</span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
