import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';

const ID = 1001;

/** Daily practice reminder at 19:00 local time. Returns false if notifications are not allowed. */
export async function setDailyReminder(on: boolean, title: string, body: string): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return on;
  await LocalNotifications.cancel({ notifications: [{ id: ID }] }).catch(() => {});
  if (!on) return false;
  const perm = await LocalNotifications.requestPermissions();
  if (perm.display !== 'granted') return false;
  await LocalNotifications.schedule({
    notifications: [{ id: ID, title, body, schedule: { on: { hour: 19, minute: 0 }, allowWhileIdle: true } }],
  });
  return true;
}
