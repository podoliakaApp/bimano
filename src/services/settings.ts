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
  reminder: boolean;
  onboardingDone: boolean;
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
  reminder: false,
  onboardingDone: false,
  lastMode: {},
  lastTempo: {},
};

const KEY = 'settings.v1';
export const loadSettings = async (): Promise<Settings> => ({ ...DEFAULT_SETTINGS, ...(await readJson<Partial<Settings>>(KEY, {})) });
export const saveSettings = (s: Settings) => writeJson(KEY, s);
