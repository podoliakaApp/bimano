import { useEffect, useMemo, useState } from 'react';
import { SKIN_TONES } from '../../hands3d/HandsView';
import type { PoseId } from '../../core/types';
import { dictValue, useI18n } from '../../i18n';
import { Button, HandsStage, Segmented, cx } from '../components/ui';
import { useApp } from '../state';

const DEMO: PoseId[] = ['I', 'M', 'R', 'P'];

export function Onboarding() {
  const { t, lang } = useI18n();
  const { settings, update, pop } = useApp();
  const [page, setPage] = useState(0);
  const [k, setK] = useState(0);
  const tones = dictValue(lang, 'settings').tones;
  const spec = useMemo(() => ({ stage: 'up' as const, yaw: 0.6, idle: null }), []);

  useEffect(() => {
    const h = window.setInterval(() => setK((x) => x + 1), 1100);
    return () => clearInterval(h);
  }, []);

  const done = () => { update({ onboardingDone: true }); pop(); };
  const last = page === 2;
  const pose = DEMO[k % DEMO.length];

  return (
    <div className="safe-top mx-auto flex min-h-full max-w-[560px] flex-col safe-page bg-paper px-5">
      <div className="flex justify-end">
        {!last && <button onClick={done} className="px-2 py-2 text-[15px] font-semibold text-ink-2">{t('onboarding.skip')}</button>}
      </div>
      <HandsStage spec={spec} poses={{ L: page === 2 ? 'OPEN' : pose, R: page === 2 ? 'OPEN' : pose }}
        className="mt-2 aspect-[4/3.4] w-full tab:aspect-auto tab:h-[min(40dvh,400px)] rounded-[28px]" />
      <h1 className="mt-6 text-[30px] font-extrabold leading-tight tracking-tight">{t(`onboarding.t${page + 1}`)}</h1>
      <p className="mt-2 text-[17px] leading-snug text-ink-2">{t(`onboarding.b${page + 1}`)}</p>
      {last && (
        <div className="mt-5 space-y-4">
          <Segmented value={settings.body} onChange={(b) => update({ body: b })}
            options={[{ value: 'female', label: t('settings.female') }, { value: 'male', label: t('settings.male') }]} />
          <div className="flex justify-between" role="radiogroup" aria-label={t('settings.skin')}>
            {SKIN_TONES.map((c, i) => (
              <button key={c} role="radio" aria-checked={settings.tone === i} aria-label={tones[i]} onClick={() => update({ tone: i })}
                className={cx('grid size-11 place-items-center rounded-full', settings.tone === i && 'ring-2 ring-brand ring-offset-2 ring-offset-paper')}>
                <span className="size-9 rounded-full" style={{ background: c }} />
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="mt-auto pt-6">
        <div className="mb-4 flex justify-center gap-2" aria-hidden="true">
          {[0, 1, 2].map((i) => <span key={i} className={cx('h-2 rounded-full transition-all', i === page ? 'w-6 bg-brand' : 'w-2 bg-line')} />)}
        </div>
        <Button onClick={() => (last ? done() : setPage(page + 1))} className="w-full">{last ? t('onboarding.start') : t('onboarding.next')}</Button>
      </div>
    </div>
  );
}
