import type { Medal } from '../../core/medals';

const COLORS: Record<Medal, [string, string]> = {
  bronze: ['#d08a4f', '#9c5a26'],
  silver: ['#c9d0d6', '#8a939b'],
  gold: ['#f2c94c', '#c9971a'],
};

/** Round medal on a ribbon. `empty` draws the outline of a medal not earned yet. */
export function MedalIcon({ medal, size = 20, empty = false, label }: { medal: Medal; size?: number; empty?: boolean; label?: string }) {
  const [face, edge] = COLORS[medal];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <path d="M7 2h4l2 6H9z" fill={empty ? 'none' : '#e0115f'} stroke={empty ? 'currentColor' : 'none'} strokeWidth="1.4" opacity={empty ? 0.4 : 1} />
      <path d="M17 2h-4l-2 6h4z" fill={empty ? 'none' : '#b80d4e'} stroke={empty ? 'currentColor' : 'none'} strokeWidth="1.4" opacity={empty ? 0.4 : 1} />
      <circle cx="12" cy="15" r="6.5" fill={empty ? 'none' : face} stroke={empty ? 'currentColor' : edge} strokeWidth="1.6" opacity={empty ? 0.4 : 1} />
      {!empty && <path d="m12 11.6 1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3z" fill={edge} />}
    </svg>
  );
}
