import { useMemo, useState, type ReactNode } from 'react';
import pkg from '../../../package.json';
import { SKIN_TONES } from '../../hands3d/HandsView';
import { dictValue, LANGS, NATIVE_NAMES, useI18n, type LangSetting } from '../../i18n';
import { setDailyReminder } from '../../services/reminder';
import { Icon } from '../components/Icon';
import { Card, HandsStage, Segmented, Toggle, cx } from '../components/ui';
import { useApp } from '../state';

function Row({ children, onClick, right }: { children: ReactNode; onClick?: () => void; right?: ReactNode }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag onClick={onClick} className="flex min-h-14 w-full items-center justify-between gap-3 px-5 text-left text-[17px]">
      <span>{children}</span>
      {right ?? (onClick && <Icon name="chevron" className="text-ink-2" />)}
    </Tag>
  );
}

export function SettingsScreen() {
  const { t, lang, system } = useI18n();
  const { settings, update, dark, isPro, setPro, openPaywall, purchases, push, deleteHistory } = useApp();
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const tones = dictValue(lang, 'settings').tones;
  const spec = useMemo(() => ({ stage: 'up' as const, yaw: 0.6, idle: null }), []);

  const restore = async () => {
    const r = await purchases.restore();
    if (r === 'restored') setPro(true);
    setMsg(r === 'restored' ? t('pro.restored') : r === 'nothing' ? t('pro.nothing') : t('pro.failed'));
  };
  const reminder = async (on: boolean) => {
    const ok = await setDailyReminder(on, 'Bimano', t('settings.reminderText'));
    update({ reminder: on && ok });
  };

  return (
    <div className="px-5 pb-6 pt-5">
      <h1 className="text-[34px] font-extrabold tracking-tight">{t('settings.title')}</h1>
      <p className="mt-1 text-[16px] text-ink-2">{t('settings.subtitle')}</p>

      <Card className="mt-5">
        <label className="flex min-h-14 items-center justify-between gap-3 px-5 text-[17px]">
          <span>{t('settings.language')}</span>
          <select value={settings.language} onChange={(e) => update({ language: e.target.value as LangSetting })}
            className="max-w-[60%] rounded-xl border border-line bg-chip px-3 py-2 text-[15px] font-semibold">
            <option value="system">{t('settings.system', { lang: NATIVE_NAMES[system] })}</option>
            {LANGS.map((l) => <option key={l} value={l} lang={l}>{NATIVE_NAMES[l]}</option>)}
          </select>
        </label>
      </Card>

      <Card className="mt-4 p-5">
        <h2 className="text-[20px] font-bold">{t('settings.hands')}</h2>
        <HandsStage spec={spec} poses={{ L: 'OPEN', R: 'OPEN' }} className="mt-3 h-44 rounded-2xl" />
        <p className="mt-4 text-[15px] font-semibold">{t('settings.demoHands')}</p>
        <div className="mt-2">
          <Segmented value={settings.body} onChange={(b) => update({ body: b })}
            options={[{ value: 'female', label: t('settings.female') }, { value: 'male', label: t('settings.male') }]} />
        </div>
        <p className="mt-4 text-[15px] font-semibold">{t('settings.skin')} <span className="font-normal text-ink-2">· {tones[settings.tone]}</span></p>
        <div className="mt-2 flex gap-3" role="radiogroup" aria-label={t('settings.skin')}>
          {SKIN_TONES.map((c, i) => (
            <button key={c} role="radio" aria-checked={settings.tone === i} aria-label={tones[i]} onClick={() => update({ tone: i })}
              className={cx('grid size-11 place-items-center rounded-full', settings.tone === i && 'ring-2 ring-brand ring-offset-2 ring-offset-card')}>
              <span className="size-9 rounded-full" style={{ background: c }} />
            </button>
          ))}
        </div>
      </Card>

      <Card className="mt-4 divide-y divide-line">
        <Row right={<Toggle label={t('settings.metronome')} checked={settings.metronome} onChange={(v) => update({ metronome: v })} />}>{t('settings.metronome')}</Row>
        <Row right={<Toggle label={t('settings.haptics')} checked={settings.haptics} onChange={(v) => update({ haptics: v })} />}>{t('settings.haptics')}</Row>
        <Row right={<Toggle label={t('settings.dark')} checked={dark} onChange={(v) => update({ theme: v ? 'dark' : 'light' })} />}>{t('settings.dark')}</Row>
        <Row right={<Toggle label={t('settings.reminder')} checked={settings.reminder} onChange={reminder} />}>{t('settings.reminder')}</Row>
      </Card>

      <Card className="mt-4 divide-y divide-line">
        <Row onClick={isPro ? undefined : openPaywall} right={isPro ? <span className="text-[15px] font-semibold text-ok">{t('settings.proActive')}</span> : undefined}>{t('settings.pro')}</Row>
        <Row onClick={restore}>{t('settings.restore')}</Row>
        <Row onClick={() => push({ name: 'text', title: t('settings.privacy'), body: t('privacy.body') })}>{t('settings.privacy')}</Row>
        <Row onClick={() => push({ name: 'text', title: t('settings.credits'), body: t('credits.body') })}>{t('settings.credits')}</Row>
        <Row onClick={() => push({ name: 'onboarding' })}>{t('settings.onboarding')}</Row>
        <Row onClick={() => setConfirmDelete(true)}><span className="text-brand-ink">{t('settings.deleteHistory')}</span></Row>
      </Card>
      {confirmDelete && (
        <Card className="anim-fade mt-3 p-4">
          <p className="text-[15px]">{t('settings.deleteConfirm')}</p>
          <div className="mt-3 flex justify-end gap-2">
            <button className="rounded-xl px-4 py-2 font-semibold text-ink-2" onClick={() => setConfirmDelete(false)}>{t('common.cancel')}</button>
            <button className="rounded-xl bg-brand px-4 py-2 font-semibold text-white" onClick={() => { void deleteHistory(); setConfirmDelete(false); }}>{t('common.delete')}</button>
          </div>
        </Card>
      )}
      {msg && <p className="anim-fade mt-3 text-center text-[14px] text-ink-2">{msg}</p>}
      <p className="mt-6 text-center text-[13px] text-ink-2">{t('settings.version', { v: pkg.version })}</p>
    </div>
  );
}
