import { Capacitor } from '@capacitor/core';
import { ScreenOrientation } from '@capacitor/screen-orientation';

/** Android's own line between phones and tablets: 600 dp on the short side. */
export const isTablet = () => Math.min(window.screen.width, window.screen.height) >= 600;

function lock(orientation: 'portrait' | 'landscape') {
  if (!Capacitor.isNativePlatform()) return;
  void ScreenOrientation.lock({ orientation }).catch(() => {});
}

/** Phones are portrait, tablets landscape. (Recent Android lets tablet users rotate anyway: the layout copes.) */
export const lockApp = () => lock(isTablet() ? 'landscape' : 'portrait');
/** The camera check is landscape everywhere: two hands fit side by side. */
export const lockCamera = () => lock('landscape');
