import { useEffect, useRef, type ReactNode } from 'react';
import type { PoseId, Side } from '../../core/types';
import { getHandsView, type StageSpec } from '../../hands3d/HandsView';
import { useI18n } from '../../i18n';
import { Icon, type IconName } from './Icon';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-10 place-items-center rounded-[13px] bg-brand text-white"><Icon name="hand" size={23} strokeWidth={1.65} /></span>
      <span className="text-[22px] font-extrabold tracking-tight">Dactimo<span aria-hidden="true" className="ml-px inline-block size-1 rounded-full bg-brand" /></span>
    </div>
  );
}

/** Full-screen wait in the brand's colours: the app icon with rings spreading from it. */
export function BrandLoader({ text }: { text: string }) {
  return (
    <div className="absolute inset-0 grid place-items-center bg-paper text-ink">
      <div className="flex flex-col items-center px-8 text-center" role="status">
        <span className="relative grid size-24 place-items-center">
          <span className="anim anim-ripple absolute inset-0 rounded-[30px] bg-brand" />
          <span className="anim anim-ripple absolute inset-0 rounded-[30px] bg-brand [animation-delay:.9s]" />
          <span className="anim anim-breathe relative grid size-24 place-items-center rounded-[30px] bg-brand text-white"><Icon name="hand" size={54} strokeWidth={1.65} /></span>
        </span>
        <p className="mt-16 text-[17px] font-semibold">{text}</p>
      </div>
    </div>
  );
}

export function TopBar({ onInfo }: { onInfo?: () => void }) {
  return (
    <header className="safe-top sticky top-0 z-20 flex items-center justify-between border-b border-line/70 bg-paper px-5 pb-3">
      <Logo />
      {onInfo && (
        <button onClick={onInfo} aria-label="Info" className="grid size-10 place-items-center rounded-full border border-line bg-card text-ink">
          <Icon name="info" size={20} />
        </button>
      )}
    </header>
  );
}

export function BackBar({ title, onBack, right }: { title: string; onBack: () => void; right?: ReactNode }) {
  const { t } = useI18n();
  return (
    <header className="safe-top sticky top-0 z-20 flex items-center gap-3 bg-paper px-4 pb-3">
      <button onClick={onBack} aria-label={t('common.back')} className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-card">
        <Icon name="back" size={22} />
      </button>
      {/* a long title without anything beside it gets smaller and may take two lines instead of being cut */}
      <h1 className={cx('min-w-0 flex-1 font-extrabold tracking-tight', !right && title.length > 18 ? 'text-[21px] leading-tight' : 'truncate text-[26px]')}>{title}</h1>
      {right}
    </header>
  );
}

export function Pill({ children, tone = 'light', icon }: { children: ReactNode; tone?: 'light' | 'dark' | 'brand'; icon?: IconName }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold',
      tone === 'light' && 'border border-line bg-card text-ink',
      tone === 'dark' && 'bg-black/35 text-white',
      tone === 'brand' && 'bg-brand-soft text-brand-ink')}>
      {icon && <Icon name={icon} size={15} className={tone === 'light' ? 'text-brand-ink' : undefined} />}
      {children}
    </span>
  );
}

export function Button({ children, onClick, variant = 'primary', icon, disabled, className }: {
  children: ReactNode; onClick?: () => void; variant?: 'primary' | 'secondary' | 'ghost'; icon?: IconName; disabled?: boolean; className?: string;
}) {
  return (
    <button onClick={onClick} disabled={disabled} className={cx(
      'inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 text-[16px] font-semibold transition active:scale-[.98] disabled:opacity-50',
      variant === 'primary' && 'bg-brand text-white shadow-[0_6px_18px_-8px_rgba(224,17,95,.7)] active:bg-brand-dark',
      variant === 'secondary' && 'border border-line bg-card text-ink',
      variant === 'ghost' && 'text-ink-2',
      className)}>
      {icon && <Icon name={icon} size={19} />}
      {children}
    </button>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: {
  value: T; options: { value: T; label: string; locked?: boolean }[]; onChange: (v: T) => void;
}) {
  return (
    <div role="radiogroup" className="flex rounded-2xl bg-chip p-1">
      {options.map((o) => (
        <button key={o.value} role="radio" aria-checked={o.value === value} onClick={() => onChange(o.value)}
          className={cx('flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 text-[15px] font-semibold transition',
            o.value === value ? 'bg-card text-ink shadow-sm' : 'text-ink-2')}>
          {o.locked && <Icon name="lock" size={14} />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={cx('relative h-8 w-[52px] shrink-0 rounded-full transition', checked ? 'bg-brand' : 'bg-switch-off')}>
      <span className={cx('absolute top-1 size-6 rounded-full bg-white shadow transition-all', checked ? 'left-[24px]' : 'left-1')} />
    </button>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx('rounded-[var(--radius-card)] border border-line bg-card', className)}>{children}</section>;
}

/** Hosts the shared 3D hands canvas while mounted. */
export function HandsStage({ spec, poses, dimLeft, light, className, children }: {
  spec: StageSpec; poses?: Partial<Record<Side, PoseId | null>>; dimLeft?: boolean; className?: string; children?: ReactNode;
  /** cheaper drawing for the small picture over the camera */
  light?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const view = getHandsView();
  useEffect(() => {
    view.setLight(!!light);
    view.mount(ref.current!);
    return () => view.unmount();
  }, [view, light]);
  useEffect(() => { view.setStage(spec); }, [view, spec]);
  useEffect(() => { view.setDimLeft(!!dimLeft); }, [view, dimLeft]);
  useEffect(() => {
    if (!poses) return;
    view.setPose('L', poses.L ?? null);
    view.setPose('R', poses.R ?? null);
  }, [view, poses?.L, poses?.R]);
  return (
    <div className={cx('stage-bg relative overflow-hidden', className)}>
      <div ref={ref} className="absolute inset-0" />
      {children}
    </div>
  );
}

export function Sheet({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  return (
    <div className="anim-fade fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}
        className="anim-sheet safe-bottom w-full max-w-md rounded-t-[28px] bg-card px-6 pt-6 sm:rounded-[28px] sm:pb-6">
        {children}
      </div>
    </div>
  );
}
