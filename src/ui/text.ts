import type { MedalRule } from '../core/medals';
import type { Exercise, PoseId, Side } from '../core/types';
import { isTouchPose } from '../core/types';
import type { T } from '../i18n';

export const stepPart = (t: T, side: Side, p: PoseId | null) => {
  if (!p) return '';
  const name = t(`pose.${p}`);
  const what = isTouchPose(p) ? t('step.touch', { f: name }) : name;
  return `${t(side === 'L' ? 'step.left' : 'step.right')}: ${what}`;
};

/** "Left: thumb + middle · Right: thumb + ring" */
export const stepLabel = (t: T, L: PoseId | null, R: PoseId | null) =>
  [stepPart(t, 'L', L), stepPart(t, 'R', R)].filter(Boolean).join('  ·  ');

export const pct = (x: number | null) => (x === null ? '—' : `${Math.round(x * 100)}%`);
export const sec = (x: number | null, lang: string) =>
  x === null ? '—' : x.toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** What the next medal takes. A routine has no mode to choose, so the mode is left out there. */
export const medalReq = (t: T, r: MedalRule, ex: Exercise) => {
  const req = t('medal.req', { tempo: r.minTempo, acc: Math.round(r.minAccuracy * 100), n: r.minCorrect });
  return ex.routine ? req : `${r.modes.map((m) => t(`exercise.modes.${m}`)).join(' / ')} · ${req}`;
};
