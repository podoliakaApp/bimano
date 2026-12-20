import { Preferences } from '@capacitor/preferences';

/** Small JSON key–value store: UserDefaults on iOS, SharedPreferences on Android, localStorage on the web. */
export async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const { value } = await Preferences.get({ key });
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function writeJson(key: string, value: unknown): Promise<void> {
  await Preferences.set({ key, value: JSON.stringify(value) });
}
