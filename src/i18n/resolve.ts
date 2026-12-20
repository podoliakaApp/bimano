export const LANGS = ['en', 'fr', 'de', 'es', 'uk', 'ru'] as const;
export type Lang = (typeof LANGS)[number];
/** 'system' = follow the device; otherwise the language the user picked in Settings. */
export type LangSetting = 'system' | Lang;

/** Each language named in itself, for the picker. */
export const NATIVE_NAMES: Record<Lang, string> = {
  en: 'English',
  fr: 'Français',
  de: 'Deutsch',
  es: 'Español',
  uk: 'Українська',
  ru: 'Русский',
};

const isLang = (x: string): x is Lang => (LANGS as readonly string[]).includes(x);

/**
 * First supported language in the device's preference list, compared by base code
 * (es-MX → es, de-AT → de, fr-CA → fr, ru_RU → ru). English when nothing matches.
 */
export function systemLanguage(preferred: readonly string[] | undefined | null): Lang {
  for (const tag of preferred ?? []) {
    if (!tag) continue;
    const base = tag.toLowerCase().split(/[-_]/)[0];
    if (isLang(base)) return base;
  }
  return 'en';
}

export function resolveLanguage(setting: LangSetting, preferred: readonly string[] | undefined | null): Lang {
  return setting !== 'system' && isLang(setting) ? setting : systemLanguage(preferred);
}
