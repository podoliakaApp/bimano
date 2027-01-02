import { App as CapApp } from '@capacitor/app';
import { useEffect, useRef, useState } from 'react';
import { I18nProvider, useI18n } from '../i18n';
import { preferredLanguages } from '../services/language';
import { lockApp } from '../services/orientation';
import { syncReminder } from '../services/reminder';
import { Icon } from './components/Icon';
import { MenuBar, SideMenu } from './components/SideMenu';
import { TopBar, cx } from './components/ui';
import { CameraScreen } from './screens/CameraScreen';
import { ExerciseScreen } from './screens/ExerciseScreen';
import { HomeScreen } from './screens/HomeScreen';
import { Onboarding } from './screens/Onboarding';
import { Paywall } from './screens/Paywall';
import { PolicyScreen } from './screens/PolicyScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import { ResultScreen } from './screens/ResultScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { TextScreen } from './screens/TextScreen';
import { AppStateProvider, useApp, type Screen } from './state';
import { TABS } from './tabs';

function StackScreen({ s }: { s: Screen }) {
  switch (s.name) {
    case 'exercise': return <ExerciseScreen key={s.id} id={s.id} />;
    case 'camera': return <CameraScreen key={`${s.id}-${s.mode}-${s.tempo}`} id={s.id} mode={s.mode} tempo={s.tempo} />;
    case 'result': return <ResultScreen session={s.session} prevBest={s.prevBest} prevMedal={s.prevMedal} saved={s.saved} />;
    case 'onboarding': return <Onboarding />;
    case 'policy': return <PolicyScreen key={s.page} page={s.page} />;
    case 'text': return <TextScreen title={s.title} body={s.body} />;
  }
}

function Shell() {
  const { t, lang } = useI18n();
  const app = useApp();
  const { ready, tab, setTab, stack, paywall, push } = app;
  const top = stack[stack.length - 1];
  const scroller = useRef<HTMLElement>(null);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { lockApp(); }, []);
  // keeps the scheduled notification in the app's current language
  const { settings } = app;
  useEffect(() => { if (ready && settings.reminder) void syncReminder(settings, t('settings.reminderText')); }, [ready, lang]);
  useEffect(() => { scroller.current?.scrollTo(0, 0); }, [tab]);

  // Android back button: close the sheet, then go back, then to the first tab, then leave
  const state = useRef(app);
  state.current = app;
  useEffect(() => {
    const h = CapApp.addListener('backButton', () => {
      const a = state.current;
      if (a.paywall) a.closePaywall();
      else if (a.stack.length) a.pop();
      else if (a.tab !== 'home') a.setTab('home');
      else void CapApp.exitApp();
    });
    return () => { void h.then((x) => x.remove()); };
  }, []);

  // the camera and the introduction take the whole screen
  const fullScreen = top?.name === 'camera' || top?.name === 'onboarding';

  if (!ready) return <div className="h-full bg-paper" />;

  return (
    <div className="flex h-full bg-paper">
      {!fullScreen && !settings.menuHidden && <SideMenu />}
      <div className="mx-auto flex h-full min-w-0 max-w-[560px] flex-1 flex-col tab:max-w-none">
        {top ? (
          <main className="flex-1 overflow-y-auto overscroll-none">
            <StackScreen s={top} />
          </main>
        ) : (
          <>
            <div className="wide:hidden"><TopBar onInfo={() => push({ name: 'onboarding' })} /></div>
            {settings.menuHidden && <MenuBar />}
            <main ref={scroller} className="flex-1 overflow-y-auto wide:pb-[var(--sab)] wide:pr-[var(--sar)]">
              {tab === 'home' && <HomeScreen />}
              {tab === 'progress' && <ProgressScreen />}
              {tab === 'settings' && <SettingsScreen />}
            </main>
            <nav className="safe-bottom border-t border-line bg-paper px-3 pt-2 wide:hidden">
              <div className="mx-auto flex max-w-[560px] gap-2">
                {TABS.map((x) => (
                  <button key={x.id} onClick={() => setTab(x.id)} aria-current={tab === x.id ? 'page' : undefined}
                    className={cx('flex flex-1 flex-col items-center gap-1 rounded-2xl py-2 text-[13px] font-semibold',
                      tab === x.id ? 'bg-brand-soft text-brand-ink' : 'text-ink-2')}>
                    <Icon name={x.icon} size={20} />{t(x.label)}
                  </button>
                ))}
              </div>
            </nav>
          </>
        )}
      </div>
      {paywall && <Paywall />}
    </div>
  );
}

function WithLanguage() {
  const { settings } = useApp();
  const [preferred, setPreferred] = useState<string[]>(() => [...(navigator.languages ?? [])]);
  useEffect(() => { void preferredLanguages().then(setPreferred); }, []);
  return (
    <I18nProvider setting={settings.language} preferred={preferred}>
      <Shell />
    </I18nProvider>
  );
}

export function App() {
  return (
    <AppStateProvider>
      <WithLanguage />
    </AppStateProvider>
  );
}
