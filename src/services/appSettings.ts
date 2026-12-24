import { Capacitor, registerPlugin } from '@capacitor/core';

/** Android: AppSettingsPlugin.java in the app. */
const AppSettings = registerPlugin<{ open(): Promise<void> }>('AppSettings');

/** A browser has no page of its own in the system settings. */
export const canOpenAppSettings = () => Capacitor.isNativePlatform();

export function openAppSettings(): void {
  // iOS: this is UIApplication.openSettingsURLString; Capacitor hands addresses outside the app to the system
  if (Capacitor.getPlatform() === 'ios') window.open('app-settings:');
  else AppSettings.open().catch((e) => console.warn('[settings] cannot open:', e));
}
