import type { IconName } from './components/Icon';
import type { Tab } from './state';

export const TABS: { id: Tab; icon: IconName; label: string }[] = [
  { id: 'home', icon: 'grid', label: 'tabs.exercises' },
  { id: 'progress', icon: 'chart', label: 'tabs.progress' },
  { id: 'settings', icon: 'sliders', label: 'tabs.settings' },
];
