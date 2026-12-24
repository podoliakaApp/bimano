import type { ExerciseId, Mode } from '../core/types';
import type { Body } from '../hands3d/HandsView';
import type { LangSetting } from '../i18n/resolve';
import type { ThemeSetting } from './theme';
import { readJson, writeJson } from './storage';

export interface Settings {
  language: LangSetting;
  theme: ThemeSetting;
  body: Body;
  tone: number;
  metronome: boolean;
  haptics: boolean;
  /** fingertip dots over the camera picture */
  dots: boolean;
  /** camera check: show the whole camera frame instead of filling the screen */
  cameraWide: boolean;
  reminder: boolean;
  /** local time, HH:MM */
  reminderTime: string;
  /** 1 = Sunday … 7 = Saturday, as in the notifications plugin */
  reminderDays: number[];
  onboardingDone: boolean;
  /** tablets: the side menu is folded away */
  menuHidden: boolean;
  /** local day (see dayKey) when the result screen last offered Pro */
  proOfferDay: string | null;
  lastMode: Partial<Record<ExerciseId, Mode>>;
  lastTempo: Partial<Record<ExerciseId, number>>;
}

export const DEFAULT_SETTINGS: Settings = {
  language: 'system',
  theme: 'system',
  body: 'female',
  tone: 1,
  metronome: true,
  haptics: true,
  dots: true,
  cameraWide: false,
  reminder: false,
  reminderTime: '19:00',
  reminderDays: [1, 2, 3, 4, 5, 6, 7],
  onboardingDone: false,
  menuHidden: false,
  proOfferDay: null,
  lastMode: {},
  lastTempo: {},
};

const KEY = 'settings.v1';
export const loadSettings = async (): Promise<Settings> => ({ ...DEFAULT_SETTINGS, ...(await readJson<Partial<Settings>>(KEY, {})) });
export const saveSettings = (s: Settings) => writeJson(KEY, s);
