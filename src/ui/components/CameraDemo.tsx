import { useEffect, useState } from 'react';
import { thumb } from '../thumbs';
import { Icon } from './Icon';
import { cx } from './ui';

/** The 21 points MediaPipe finds on each hand of the rock-bunny picture, in % of the picture. */
const HANDS: [number, number][][] = [
  [[73.2, 76.5], [65.8, 70.5], [62.9, 61.6], [69.1, 55.8], [76.4, 53.3], [66.7, 47.2], [64.2, 34.8], [63, 27], [62.4, 20.5], [74, 47.8], [76.1, 33.9], [77.7, 25.3], [79.4, 18.3], [79.8, 51.6], [81.1, 44.8], [77.4, 51.9], [75, 57.7], [84.4, 57.3], [84.3, 52.2], [80.5, 56.9], [78.1, 61.6]],
  [[25.2, 75.3], [35, 70.2], [44, 60.3], [43, 54], [34.1, 54.8], [37.2, 45.6], [41.7, 43.8], [39.8, 53], [37.5, 54.2], [29.5, 44.9], [35.6, 43.8], [35.2, 53.7], [33.1, 53.6], [23, 47.1], [28.9, 47.8], [30.1, 57.2], [27.8, 56.8], [17.5, 50.7], [24.3, 52.8], [25.4, 58.8], [22.4, 58.2]],
];
const BONES = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12], [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [0, 17]];
const GOAL = 20;

/** What the camera check looks like: a phone on its side that sees two hands and counts the steps. */
export function CameraDemo({ className }: { className?: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const h = window.setInterval(() => setN((x) => (x % GOAL) + 1), 1600);
    return () => clearInterval(h);
  }, []);

  return (
    <div className={cx('grid place-items-center overflow-hidden bg-brand-soft p-4', className)} aria-hidden="true">
      <div className="relative aspect-[16/9] max-h-full w-full max-w-[460px] rounded-[26px] bg-[#15181a] p-2 shadow-xl">
        <div className="relative h-full bg-[#05363f] overflow-hidden rounded-[19px]">
          {/* the hands trade places on every step, as in the exercise */}
          <div className={cx('absolute inset-y-0 left-1/2 aspect-square -translate-x-1/2', n % 2 === 1 && '-scale-x-100')}>
            <img src={thumb('rock-bunny')} alt="" draggable={false}
              className="size-full [mask-image:linear-gradient(90deg,transparent,#000_14%,#000_86%,transparent)]" />
            <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" fill="none" stroke="#5fe3a1" strokeWidth="0.9" strokeLinejoin="round" strokeLinecap="round">
              {HANDS.map((P, i) => (
                <g key={i}>
                  {BONES.map((b, j) => <polyline key={j} points={b.map((k) => P[k].join(',')).join(' ')} />)}
                  {P.map(([x, y], k) => <circle key={k} cx={x} cy={y} r="1.15" fill="#fff" stroke="none" />)}
                </g>
              ))}
            </svg>
          </div>
          <span className="absolute left-2 top-2 rounded-full bg-black/45 px-2 py-0.5 text-[clamp(12px,3.6vw,17px)] font-bold tabular-nums text-white">{n} / {GOAL}</span>
          {n > 0 && (
            <span key={n} className="anim anim-pop absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-[#138a57] text-white">
              <Icon name="check" size={21} />
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
