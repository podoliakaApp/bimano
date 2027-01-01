import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';

/** 'system' follows the phone until the user flips the switch in Settings. */
export type ThemeSetting = 'system' | 'light' | 'dark';

const query = () => window.matchMedia?.('(prefers-color-scheme: dark)');
export const systemDark = () => !!query()?.matches;

export function onSystemThemeChange(cb: (dark: boolean) => void): () => void {
  const q = query();
  if (!q) return () => {};
  const h = (e: MediaQueryListEvent) => cb(e.matches);
  q.addEventListener('change', h);
  return () => q.removeEventListener('change', h);
}

export function applyTheme(dark: boolean) {
  const root = document.documentElement;
  root.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#191b1a' : '#f4f3ef');
  if (Capacitor.isNativePlatform()) {
    // Style.Dark = light status bar text for a dark background
    void StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => {});
    // Capacitor applies its own style again after every rotation (the camera check is landscape); left unset,
    // it follows the phone's theme, not the app's, and the icons can disappear on the background
    void SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
  }
}
