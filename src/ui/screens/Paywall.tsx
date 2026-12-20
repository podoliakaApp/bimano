import { useState } from 'react';
import { useI18n } from '../../i18n';
import { Icon } from '../components/Icon';
import { Button, Sheet } from '../components/ui';
import { useApp } from '../state';

export function Paywall() {
  const { t } = useI18n();
  const { closePaywall, purchases, price, setPro, isPro } = useApp();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const buy = async () => {
    setBusy(true);
    const r = await purchases.purchase();
    setBusy(false);
    if (r === 'purchased') { setPro(true); setMsg(t('pro.owned')); window.setTimeout(closePaywall, 900); }
    else if (r === 'pending') setMsg(t('pro.pending'));
    else if (r === 'failed') setMsg(t('pro.failed'));
  };
  const restore = async () => {
    setBusy(true);
    const r = await purchases.restore();
    setBusy(false);
    if (r === 'restored') { setPro(true); setMsg(t('pro.restored')); window.setTimeout(closePaywall, 900); }
    else setMsg(r === 'nothing' ? t('pro.nothing') : t('pro.failed'));
  };

  return (
    <Sheet onClose={closePaywall}>
      <div className="flex items-start justify-between">
        <span className="grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand-ink"><Icon name="sparkle" size={24} /></span>
        <button onClick={closePaywall} aria-label={t('common.close')} className="grid size-10 place-items-center rounded-full bg-chip"><Icon name="x" /></button>
      </div>
      <h2 className="mt-4 text-[30px] font-extrabold tracking-tight">{t('pro.title')}</h2>
      <p className="mt-1 text-[16px] text-ink-2">{t('pro.subtitle')}</p>
      <ul className="mt-5 space-y-3">
        {(['f1', 'f2', 'f3', 'f4'] as const).map((k) => (
          <li key={k} className="flex items-start gap-3 text-[16px]"><Icon name="check" className="mt-0.5 shrink-0 text-brand-ink" />{t(`pro.${k}`)}</li>
        ))}
      </ul>
      {isPro ? (
        <p className="mt-6 rounded-2xl bg-brand-soft p-4 text-center font-semibold text-brand-ink">{t('pro.owned')}</p>
      ) : (
        <Button onClick={buy} disabled={busy} className="mt-6 w-full">{t('pro.buy', { price })}</Button>
      )}
      {purchases.preview && <p className="mt-2 text-center text-[13px] text-ink-2">{t('pro.preview')}</p>}
      {msg && <p className="anim-fade mt-2 text-center text-[14px] font-semibold">{msg}</p>}
      <div className="mt-3 grid grid-cols-2 gap-3 pb-4">
        <Button variant="secondary" onClick={restore} disabled={busy}>{t('pro.restore')}</Button>
        <Button variant="secondary" onClick={closePaywall}>{t('pro.notNow')}</Button>
      </div>
    </Sheet>
  );
}
