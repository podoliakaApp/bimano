// Copies the MediaPipe Tasks WASM runtime from node_modules into public/,
// so the app works offline inside the iOS/Android WebView (no CDN).
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'node_modules/@mediapipe/tasks-vision/wasm');
const dst = join(root, 'public/mediapipe/wasm');
if (!existsSync(src)) {
  console.warn('[copy-mediapipe] @mediapipe/tasks-vision is not installed yet, skipping');
  process.exit(0);
}
mkdirSync(dst, { recursive: true });
for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm', 'vision_wasm_module_internal.js', 'vision_wasm_module_internal.wasm']) {
  if (existsSync(join(src, f))) cpSync(join(src, f), join(dst, f));
}
console.log('[copy-mediapipe] WASM runtime copied to public/mediapipe/wasm');
