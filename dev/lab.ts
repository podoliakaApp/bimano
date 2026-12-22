// Dev-only page: shows any pose on demand, for checking poses visually. `npm run dev` → /dev/lab.html
import { HandsView } from '../src/hands3d/HandsView';
import type { PoseId, Stage } from '../src/core/types';

const v = new HandsView({ right: '/hands/right.glb', left: '/hands/left.glb', skinA: '/hands/skin_a.png', skinB: '/hands/skin_b.png' });
v.mount(document.getElementById('s')!);
(window as any).lab = {
  ready: v.ready.then(() => true),
  show(stage: Stage, yaw: number, L: PoseId | null, R: PoseId | null) {
    v.setStage({ stage, yaw, idle: null, x: stage === 'side' ? 0.06 : 0.088, fit: 0.21 });
    v.setPose('L', L);
    v.setPose('R', R);
  },
};
