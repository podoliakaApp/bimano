// Dev-only page: shows any pose on demand, for checking poses visually. `npm run dev` → /dev/lab.html
import { HandsView, SHOW_STAGE } from '../src/hands3d/HandsView';
import { getExercise, stepAt } from '../src/core/exercises';
import type { ExerciseId, Mode, PoseId, Stage } from '../src/core/types';

const v = new HandsView();
v.setBody(new URLSearchParams(location.search).get('body') === 'male' ? 'male' : 'female');
v.mount(document.getElementById('s')!);
(window as any).lab = {
  ready: v.ready.then(() => true),
  body: (b: 'female' | 'male') => v.setBody(b),
  tone: (i: number) => v.setTone(i),
  still: () => v.still(),
  /** exactly what the exercise screen shows at step k */
  step(id: ExerciseId, mode: Mode, k: number) {
    const ex = getExercise(id), p = stepAt(ex, mode, k);
    v.setStage({ stage: ex.stage, yaw: ex.yaw, idle: ex.idle, x: ex.x, fit: ex.fit });
    v.setPose('L', p.L);
    v.setPose('R', p.R);
  },
  /** the appearance preview in Settings */
  preview() {
    v.setStage(SHOW_STAGE);
    for (const s of ['L', 'R'] as const) v.setPose(s, 'OPEN');
  },
  show(stage: Stage, yaw: number, L: PoseId | null, R: PoseId | null) {
    v.setStage({ stage, yaw, idle: null, x: 0.1, fit: 0.21 });
    v.setPose('L', L);
    v.setPose('R', R);
  },
};
