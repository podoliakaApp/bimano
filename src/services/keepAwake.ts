import { useEffect } from 'react';
import { KeepAwake } from '@capacitor-community/keep-awake';

let holders = 0;
/** Calls go one after another, so the screen always ends up in the latest wanted state. */
let queue: Promise<unknown> = Promise.resolve();

function sync() {
  queue = queue
    .then(() => (holders > 0 ? KeepAwake.keepAwake() : KeepAwake.allowSleep()))
    .catch(() => { /* a browser without the Wake Lock API, or a hidden page */ });
}

/** Keeps the screen from dimming while `active`: during an exercise nobody touches the phone. */
export function useKeepAwake(active: boolean) {
  useEffect(() => {
    if (!active) return;
    holders++;
    sync();
    return () => { holders--; sync(); };
  }, [active]);
}
