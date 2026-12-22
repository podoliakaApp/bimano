import { Capacitor } from '@capacitor/core';
import { ScreenOrientation } from '@capacitor/screen-orientation';

/** Android's own line between phones and tablets: 600 dp on the short side. */
export const isTablet = () => Math.min(window.screen.width, window.screen.height) >= 600;

function native(action: () => Promise<void>) {
  if (Capacitor.isNativePlatform()) void action().catch(() => {});
}

/** Phones are portrait; tablets follow the way they are held, both layouts are supported. */
export const lockApp = () => native(() => (isTablet() ? ScreenOrientation.unlock() : ScreenOrientation.lock({ orientation: 'portrait' })));
/** On a phone the camera check is landscape: two hands fit side by side. A tablet is large enough either way. */
export const lockCamera = () => { if (!isTablet()) native(() => ScreenOrientation.lock({ orientation: 'landscape' })); };
