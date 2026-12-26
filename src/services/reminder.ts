import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';
import type { Settings } from './settings';

type Reminder = Pick<Settings, 'reminder' | 'reminderTime' | 'reminderDays'>;

const DAILY_ID = 1001;
/** 1001 = every day; 1011…1017 = one weekday each */
const ALL_IDS = [DAILY_ID, ...[1, 2, 3, 4, 5, 6, 7].map((d) => 1010 + d)];

/** The repeating notifications for these settings. */
export function reminderPlan(r: Reminder): { id: number; on: { weekday?: number; hour: number; minute: number } }[] {
  if (!r.reminder || !r.reminderDays.length) return [];
  const [hour, minute] = r.reminderTime.split(':').map(Number);
  if (r.reminderDays.length === 7) return [{ id: DAILY_ID, on: { hour, minute } }];
  return r.reminderDays.map((weekday) => ({ id: 1010 + weekday, on: { weekday, hour, minute } }));
}

export async function requestReminderPermission(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return true;
  return (await LocalNotifications.requestPermissions()).display === 'granted';
}

let queue: Promise<void> = Promise.resolve();
/** Replaces everything scheduled before. Calls run one after another, so the last settings win. */
export function syncReminder(r: Reminder, body: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) return Promise.resolve();
  queue = queue.then(async () => {
    await LocalNotifications.cancel({ notifications: ALL_IDS.map((id) => ({ id })) }).catch(() => {});
    const plan = reminderPlan(r);
    if (!plan.length || (await LocalNotifications.checkPermissions()).display !== 'granted') return;
    await LocalNotifications.schedule({
      notifications: plan.map((p) => ({ id: p.id, title: 'Duomani', body, schedule: { on: p.on, allowWhileIdle: true } })),
    });
  }).catch(() => {});
  return queue;
}
