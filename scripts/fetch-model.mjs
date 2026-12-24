// Downloads Google's official hand landmarker model (Apache-2.0) into public/,
// so the camera check works without internet. Phone builds run it by themselves;
// it does nothing when the model is already there.
import { createWriteStream, existsSync, mkdirSync, renameSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const URL_ = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'public/mediapipe/hand_landmarker.task');
if (existsSync(out) && statSync(out).size > 1_000_000) {
  console.log('[fetch-model] model already present:', out);
  process.exit(0);
}
mkdirSync(dirname(out), { recursive: true });
const res = await fetch(URL_);
if (!res.ok || !res.body) throw new Error(`Download failed: HTTP ${res.status}`);
// an interrupted download must not pass for the model next time
await pipeline(Readable.fromWeb(res.body), createWriteStream(`${out}.part`));
renameSync(`${out}.part`, out);
console.log('[fetch-model] saved', out, statSync(out).size, 'bytes');
