import { useEffect, useRef, useState } from 'react';
import { cycleLength, RELEASE_AT, stepAt, stepMs } from '../core/exercises';
import type { Exercise, Mode, PoseId, Side } from '../core/types';
import { click, tick } from '../services/feedback';

export interface PlayerState {
  /** Index within the cycle. */
  index: number;
  /** Steps played since start. */
  played: number;
  poses: Record<Side, PoseId | null>;
}

/**
 * Plays an exercise in tempo: sets the hand poses for each step, opens the hands between touches
 * in "release" exercises, holds the current pose while paused, clicks the metronome and taps the haptics.
 */
export function usePlayer(ex: Exercise, mode: Mode, tempo: number, playing: boolean, opts: { metronome: boolean; haptics: boolean; maxSteps?: number; onLimit?: () => void }) {
  const [state, setState] = useState<PlayerState>(() => ({ index: 0, played: 0, poses: stepAt(ex, mode, 0) }));
  const o = useRef(opts);
  o.current = opts;

  /** the step being shown; pausing or changing the tempo keeps it, another mode starts over */
  const at = useRef({ ex, mode, k: 0 });

  useEffect(() => {
    if (at.current.ex !== ex || at.current.mode !== mode) at.current = { ex, mode, k: 0 };
    let k = at.current.k;
    if (!playing) {
      setState({ index: k % cycleLength(ex, mode), played: k, poses: stepAt(ex, mode, k) });
      return;
    }
    let timer = 0;
    let rel = 0;
    const ms = stepMs(tempo);
    const run = () => {
      const { maxSteps, onLimit, metronome, haptics } = o.current;
      if (maxSteps !== undefined && k >= maxSteps) { at.current.k = 0; onLimit?.(); return; }
      const n = cycleLength(ex, mode);
      const poses = stepAt(ex, mode, k);
      at.current.k = k;
      setState({ index: k % n, played: k + 1, poses });
      if (metronome) click(k % n === 0);
      if (haptics) tick();
      if (ex.release) rel = window.setTimeout(() => setState((s) => ({ ...s, poses: { L: null, R: null } })), ms * RELEASE_AT);
      k++;
      timer = window.setTimeout(run, ms);
    };
    run();
    return () => { clearTimeout(timer); clearTimeout(rel); };
  }, [ex, mode, tempo, playing]);

  return state;
}
