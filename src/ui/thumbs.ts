import type { ExerciseId } from '../core/types';

/** Pre-rendered pictures of the 3D hands (scripts/render-thumbs.py), one per exercise. */
export const thumb = (id: ExerciseId) => `./thumbs/${id}.webp`;
