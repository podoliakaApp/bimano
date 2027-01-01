// Dev-only page: shows any pose on demand, for checking poses visually. `npm run dev` → /dev/lab.html
import { HandsView } from '../src/hands3d/HandsView';
import type { PoseId, Stage } from '../src/core/types';

const v = new HandsView();
v.setBody(new URLSearchParams(location.search).get('body') === 'male' ? 'male' : 'female');
v.mount(document.getElementById('s')!);
(window as any).lab = {
  ready: v.ready.then(() => true),
  body: (b: 'female' | 'male') => v.setBody(b),
  tone: (i: number) => v.setTone(i),
  still: () => v.still(),
  show(stage: Stage, yaw: number, L: PoseId | null, R: PoseId | null) {
    v.setStage({ stage, yaw, idle: null, x: 0.1, fit: 0.21 });
    v.setPose('L', L);
    v.setPose('R', R);
  },
};
