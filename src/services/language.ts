import { Device } from '@capacitor/device';

/** The device's preferred languages, most preferred first (includes a per-app language set in system settings). */
export async function preferredLanguages(): Promise<string[]> {
  const list = [...(navigator.languages ?? [navigator.language])].filter(Boolean);
  try {
    const { value } = await Device.getLanguageTag();
    if (value && !list.includes(value)) list.unshift(value);
  } catch {
    /* web without the plugin: navigator.languages is enough */
  }
  return list;
}
