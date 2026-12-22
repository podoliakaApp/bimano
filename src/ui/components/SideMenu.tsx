import { useI18n } from '../../i18n';
import { TABS } from '../tabs';
import { useApp } from '../state';
import { Icon, type IconName } from './Icon';
import { Logo, cx } from './ui';

const iconButton = 'grid size-11 shrink-0 place-items-center rounded-xl text-ink-2 active:bg-chip';

/** Landscape tablets: the design's side menu. It can be folded away; the choice is remembered. */
export function SideMenu() {
  const { t } = useI18n();
  const { tab, setTab, push, stack, dark, update } = useApp();
  const top = stack[stack.length - 1];
  const extra = (icon: IconName, label: string, onClick: () => void) => (
    <button onClick={onClick} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[14px] font-medium text-ink-2 active:bg-chip">
      <Icon name={icon} size={18} />{label}
    </button>
  );
  return (
    <aside className="hidden h-full w-[calc(236px+var(--sal))] shrink-0 flex-col overflow-y-auto border-r border-line bg-card pb-[calc(var(--sab)+16px)] pl-[calc(var(--sal)+16px)] pr-3 pt-[calc(max(var(--sat),12px)+12px)] wide:flex">
      <div className="flex items-center justify-between gap-2 pl-2">
        <Logo />
        <button onClick={() => update({ menuHidden: true })} aria-label={t('menu.hide')} title={t('menu.hide')} className={iconButton}><Icon name="menuHide" size={20} /></button>
      </div>
      <p className="mt-2 px-2 text-[14px] text-ink-2">{t('menu.tagline')}</p>
      <p className="mb-3 mt-9 px-3 text-[12px] font-semibold uppercase tracking-[.15em] text-ink-2">{t('menu.section')}</p>
      <nav className="grid gap-1">
        {TABS.map((x) => (
          <button key={x.id} onClick={() => setTab(x.id)} aria-current={tab === x.id && !top ? 'page' : undefined}
            className={cx('flex min-h-12 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold', tab === x.id ? 'bg-brand-soft text-brand-ink' : 'text-ink-2 active:bg-chip')}>
            <Icon name={x.icon} size={19} />{t(x.label)}
          </button>
        ))}
      </nav>
      <div className="mt-auto pt-6">
        <div className="border-t border-line pt-3">
          {extra('info', t('settings.onboarding'), () => push({ name: 'onboarding' }))}
          {extra(dark ? 'sun' : 'moon', t(dark ? 'settings.light' : 'settings.dark'), () => update({ theme: dark ? 'light' : 'dark' }))}
        </div>
      </div>
    </aside>
  );
}

/** Shown in place of the menu while it is folded away. */
export function MenuBar() {
  const { t } = useI18n();
  const { update } = useApp();
  return (
    <header className="safe-top hidden items-center gap-2 border-b border-line bg-paper pb-2 pl-[calc(var(--sal)+20px)] wide:flex">
      <button onClick={() => update({ menuHidden: false })} aria-label={t('menu.show')} title={t('menu.show')} className={iconButton}><Icon name="menuShow" size={22} /></button>
      <Logo />
    </header>
  );
}
