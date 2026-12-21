import { useMemo, useState } from 'react';
import { useI18n } from '../../i18n';
import { requestReminderPermission, syncReminder } from '../../services/reminder';
import type { Settings } from '../../services/settings';
import { useApp } from '../state';
import { Toggle, cx } from './ui';

/** Monday first; numbers as in the notifications plugin (1 = Sunday). */
const WEEK = [2, 3, 4, 5, 6, 7, 1];

export function ReminderSettings() {
  const { t, lang } = useI18n();
  const { settings, update } = useApp();
  const [denied, setDenied] = useState(false);
  const { reminder: on, reminderTime: time, reminderDays: days } = settings;

  const names = useMemo(() => {
    // 1 Jan 2023 was a Sunday
    const name = (d: number, weekday: 'short' | 'long') => new Intl.DateTimeFormat(lang, { weekday, timeZone: 'UTC' }).format(Date.UTC(2023, 0, d));
    return { short: (d: number) => name(d, 'short'), long: (d: number) => name(d, 'long') };
  }, [lang]);
  const clock = useMemo(() => {
    const [h, m] = time.split(':').map(Number);
    return new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit' }).format(new Date(2023, 0, 1, h, m));
  }, [lang, time]);

  const save = (patch: Partial<Pick<Settings, 'reminder' | 'reminderTime' | 'reminderDays'>>) => {
    update(patch);
    void syncReminder({ ...settings, ...patch }, t('settings.reminderText'));
  };
  const toggle = async (v: boolean) => {
    if (v && !(await requestReminderPermission())) { setDenied(true); return; }
    setDenied(false);
    save({ reminder: v });
  };
  const toggleDay = (d: number) => {
    const next = days.includes(d) ? days.filter((x) => x !== d) : [...days, d];
    if (next.length) save({ reminderDays: next }); // at least one day; to stop, use the switch
  };

  const when = days.length === 7 ? t('settings.everyDay') : WEEK.filter((d) => days.includes(d)).map(names.short).join(', ');

  return (
    <div className="px-5 py-3">
      <div className="flex min-h-8 items-center justify-between gap-3">
        <span className="min-w-0">
          <span className="block text-[17px]">{t('settings.reminder')}</span>
          <span className="block text-[14px] text-ink-2">{on ? `${when} · ${clock}` : t('settings.reminderOff')}</span>
        </span>
        <Toggle label={t('settings.reminder')} checked={on} onChange={(v) => void toggle(v)} />
      </div>
      {denied && <p role="alert" className="anim-fade mt-3 rounded-2xl bg-brand-soft px-4 py-3 text-[14px] text-brand-ink">{t('settings.reminderDenied')}</p>}
      {on && (
        <div className="anim-fade mt-3 space-y-3 pb-1">
          <label className="flex items-center justify-between gap-3 text-[15px] font-semibold">
            {t('settings.reminderTime')}
            <input type="time" value={time} required onChange={(e) => { if (e.target.value) save({ reminderTime: e.target.value }); }}
              className="min-h-11 rounded-xl border border-line bg-chip px-3 text-[17px] font-semibold tabular-nums" />
          </label>
          <div className="flex justify-between gap-1" role="group" aria-label={t('settings.reminderDays')}>
            {WEEK.map((d) => (
              <button key={d} aria-pressed={days.includes(d)} aria-label={names.long(d)} onClick={() => toggleDay(d)}
                className={cx('h-11 min-w-0 flex-1 rounded-xl text-[13px] font-semibold capitalize', days.includes(d) ? 'bg-brand text-white' : 'bg-chip text-ink-2')}>
                {names.short(d).replace('.', '')}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
