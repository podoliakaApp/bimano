import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.duomani',
  appName: 'Duomani',
  webDir: 'dist',
  backgroundColor: '#f4f3ef',
  ios: { contentInset: 'never' },
  android: { allowMixedContent: false },
};

export default config;
