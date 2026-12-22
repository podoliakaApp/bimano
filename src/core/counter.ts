import { classifyShape, classifyTouch } from './classify';
import { posesOf, stepAt } from './exercises';
import type { Exercise, Hands, Mode, PoseId, Side, TouchPose } from './types';
import { isTouchPose } from './types';

/** The wanted pose counts once it has been held this long: short, so the app answers at once. */
export const HOLD_MS = 60;
/** A wrong pose must be held this long: fingers pass through other shapes on the way. */
export const WRONG_HOLD_MS = 400;
/** Frames this far apart (slow phones) are proof enough on their own: no second frame is needed. */
const SPARSE_MS = 90;
/** Camera-check goal: correct steps per session. */
export const GOAL_STEPS = 20;

export interface CounterState {
  step: number;
  correct: number;
  errors: number;
  /** Timestamps of completed steps, for the pace (seconds per step). */
  times: number[];
}

export type CounterEvent =
  | { type: 'step'; step: number; correct: number }
  | { type: 'error'; side: Side; shown: PoseId; wanted: PoseId }
  | { type: 'goal' };

/**
 * Counts camera-check steps. Feed it every tracker frame; it reports completed steps and errors.
 * A steady pose counts once. The wanted pose completes that hand's part of the step; another steady
 * pose is one error. A step is done when every hand that has a part in it is done.
 */
export class RepCounter {
  readonly state: CounterState = { step: 0, correct: 0, errors: 0, times: [] };
  private seen: Record<Side, PoseId | null> = { L: null, R: null };
  private since: Record<Side, number> = { L: 0, R: 0 };
  private lastFrame: number | null = null;
  private counted: Record<Side, boolean> = { L: false, R: false };
  private done: Partial<Record<Side, true>> = {};
  /** wrong poses already counted in the current step, so a flickering hand is not fined twice */
  private fined: Partial<Record<Side, PoseId>> = {};
  /** the pose each hand was last credited for: still holding it is not a mistake */
  private last: Partial<Record<Side, PoseId>> = {};
  private readonly candidates: PoseId[];

  constructor(private readonly ex: Exercise, private readonly mode: Mode, private readonly goal = GOAL_STEPS) {
    this.candidates = posesOf(ex);
  }

  wanted() {
    return stepAt(this.ex, this.mode, this.state.step);
  }

  /** This hand has already shown its pose of the current step. */
  isDone(side: Side) {
    return !!this.done[side];
  }

  /** Seconds per step over the completed steps, or null with fewer than two. */
  pace(): number | null {
    const t = this.state.times;
    return t.length > 1 ? (t[t.length - 1] - t[0]) / (t.length - 1) / 1000 : null;
  }

  accuracy(): number | null {
    const { correct, errors } = this.state;
    return correct + errors ? correct / (correct + errors) : null;
  }

  update(input: Hands, now: number): CounterEvent[] {
    const events: CounterEvent[] = [];
    const sparse = this.lastFrame !== null && now - this.lastFrame >= SPARSE_MS;
    this.lastFrame = now;
    // "one hand" mode: a single hand in the frame is the working hand, wherever it is
    const only = input.L && !input.R ? input.L : input.R && !input.L ? input.R : null;
    const hands: Hands = this.mode === 'one' && only ? { R: only } : input;
    const want = this.wanted();
    for (const side of ['L', 'R'] as const) {
      const h = hands[side];
      let cur: PoseId | null = null;
      if (h) {
        if (this.ex.check === 'touch') {
          const prev = isTouchPose(this.seen[side]) ? (this.seen[side] as TouchPose) : null;
          cur = classifyTouch(h, prev);
        } else {
          cur = classifyShape(h, this.candidates);
        }
      }
      if (cur !== this.seen[side]) {
        this.seen[side] = cur;
        this.since[side] = now;
        this.counted[side] = false;
      }
      const w = want[side];
      // a hand that is done may already move on to its next pose: leave that for the next step
      if (!cur || !w || this.counted[side] || this.done[side]) continue;
      const held = now - this.since[side];
      if (cur === w) {
        if (held < HOLD_MS && !sparse) continue;
        this.counted[side] = true;
        this.done[side] = true;
        this.last[side] = cur;
      } else if (cur !== this.last[side] && held >= WRONG_HOLD_MS) {
        this.counted[side] = true;
        if (this.fined[side] !== cur) {
          this.fined[side] = cur;
          this.state.errors++;
          events.push({ type: 'error', side, shown: cur, wanted: w });
        }
      }
    }
    const needed = (['L', 'R'] as const).filter((s) => want[s]);
    if (needed.length && needed.every((s) => this.done[s])) {
      this.state.correct++;
      this.state.step++;
      this.state.times.push(now);
      this.done = {};
      this.fined = {};
      events.push({ type: 'step', step: this.state.step, correct: this.state.correct });
      if (this.state.correct === this.goal) events.push({ type: 'goal' });
    }
    return events;
  }
}
