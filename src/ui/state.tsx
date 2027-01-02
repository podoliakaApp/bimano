import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Medal } from '../core/medals';
import type { Exercise, ExerciseId, Mode, Session } from '../core/types';
import { isWorthSaving } from '../core/stats';
import { getHandsView } from '../hands3d/HandsView';
import { addSession, clearSessions, loadSessions } from '../services/sessions';
import { DEFAULT_SETTINGS, loadSettings, saveSettings, type Settings } from '../services/settings';
import { createPurchaseService, FALLBACK_PRICE, type PurchaseService } from '../services/purchases';
import { TEST_PRO } from '../services/testing';
import { applyTheme, onSystemThemeChange, systemDark } from '../services/theme';

export type Tab = 'home' | 'progress' | 'settings';
export type Screen =
  | { name: 'exercise'; id: ExerciseId }
  | { name: 'camera'; id: ExerciseId; mode: Mode; tempo: number }
  | { name: 'result'; session: Session; prevBest: number | null; prevMedal: Medal | null; saved: boolean }
  | { name: 'onboarding' }
  | { name: 'text'; title: string; body: string }
  | { name: 'policy'; page: 'privacy' | 'support' };

interface AppState {
  ready: boolean;
  /** the dark theme is on (chosen in Settings, or following the phone) */
  dark: boolean;
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  sessions: Session[];
  saveSession: (s: Session) => Promise<boolean>;
  deleteHistory: () => Promise<void>;
  isPro: boolean;
  setPro: (v: boolean) => void;
  purchases: PurchaseService;
  price: string;
  canUse: (ex: Exercise) => boolean;
  tab: Tab;
  setTab: (t: Tab) => void;
  stack: Screen[];
  push: (s: Screen) => void;
  pop: () => void;
  replace: (s: Screen) => void;
  paywall: boolean;
  openPaywall: () => void;
  closePaywall: () => void;
}

const Ctx = createContext<AppState | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [owned, setPro] = useState(false);
  const isPro = owned || TEST_PRO;
  const [price, setPrice] = useState(FALLBACK_PRICE);
  const [tab, setTab] = useState<Tab>('home');
  const [stack, setStack] = useState<Screen[]>([]);
  const [paywall, setPaywall] = useState(false);
  const purchases = useRef(createPurchaseService()).current;
  const [sysDark, setSysDark] = useState(systemDark);
  useEffect(() => onSystemThemeChange(setSysDark), []);
  const dark = settings.theme === 'dark' || (settings.theme === 'system' && sysDark);
  useEffect(() => { applyTheme(dark); }, [dark]);

  useEffect(() => {
    (async () => {
      const [s, list] = await Promise.all([loadSettings(), loadSessions()]);
      setSettings(s);
      setSessions(list);
      if (!s.onboardingDone) setStack([{ name: 'onboarding' }]);
      setReady(true);
      try {
        setPro(await purchases.init());
        setPrice(await purchases.price());
      } catch { /* store unavailable: stay on the free tier */ }
    })();
  }, [purchases]);

  // the 3D hands follow the appearance settings everywhere
  useEffect(() => {
    if (!ready) return; // the saved choice is not known yet: don't load the wrong model
    const v = getHandsView();
    v.setTone(settings.tone);
    v.setBody(settings.body);
  }, [ready, settings.body, settings.tone]);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void saveSettings(next);
      return next;
    });
  }, []);

  const saveSession = useCallback(async (s: Session) => {
    if (!isWorthSaving(s)) return false;
    setSessions(await addSession(s));
    return true;
  }, []);

  const deleteHistory = useCallback(async () => {
    await clearSessions();
    setSessions([]);
  }, []);

  const value = useMemo<AppState>(() => ({
    ready, dark, settings, update, sessions, saveSession, deleteHistory, isPro, setPro, purchases, price,
    canUse: (ex) => ex.access === 'free' || isPro,
    tab, setTab: (t) => { setStack([]); setTab(t); },
    stack,
    push: (s) => setStack((st) => [...st, s]),
    pop: () => setStack((st) => st.slice(0, -1)),
    replace: (s) => setStack((st) => [...st.slice(0, -1), s]),
    paywall, openPaywall: () => setPaywall(true), closePaywall: () => setPaywall(false),
  }), [ready, dark, settings, update, sessions, saveSession, deleteHistory, isPro, purchases, price, tab, stack, paywall]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp outside AppStateProvider');
  return v;
}
