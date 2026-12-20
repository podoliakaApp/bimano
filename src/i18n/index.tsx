import { createContext, useContext, useMemo, type ReactNode } from 'react';
import de from './locales/de';
import en, { type Dict } from './locales/en';
import es from './locales/es';
import fr from './locales/fr';
import ru from './locales/ru';
import uk from './locales/uk';
import { resolveLanguage, type Lang, type LangSetting } from './resolve';

export { LANGS, NATIVE_NAMES, type Lang, type LangSetting } from './resolve';

const DICTS: Record<Lang, Dict> = { en, fr, de, es, uk, ru };

type Vars = Record<string, string | number>;
export type T = (key: string, vars?: Vars) => string;

function lookup(d: unknown, key: string): unknown {
  return key.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), d);
}

export function makeT(lang: Lang): T {
  return (key, vars) => {
    let s = lookup(DICTS[lang], key);
    if (typeof s !== 'string') s = lookup(en, key);
    if (typeof s !== 'string') return key;
    return vars ? s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`)) : s;
  };
}

/** Arrays and other non-string entries, e.g. settings.tones. */
export function dictValue<K extends keyof Dict>(lang: Lang, key: K): Dict[K] {
  return DICTS[lang][key];
}

interface I18n { lang: Lang; system: Lang; t: T }
const Ctx = createContext<I18n>({ lang: 'en', system: 'en', t: makeT('en') });

export function I18nProvider({ setting, preferred, children }: { setting: LangSetting; preferred: string[]; children: ReactNode }) {
  const value = useMemo(() => {
    const lang = resolveLanguage(setting, preferred);
    return { lang, system: resolveLanguage('system', preferred), t: makeT(lang) };
  }, [setting, preferred]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);
