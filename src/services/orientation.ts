import { Capacitor } from '@capacitor/core';
import { ScreenOrientation } from '@capacitor/screen-orientation';

/** The app is portrait; only the camera check is landscape (two hands fit side by side). */
export function lockOrientation(o: 'portrait' | 'landscape') {
  if (!Capacitor.isNativePlatform()) return;
  void ScreenOrientation.lock({ orientation: o }).catch(() => {});
}
