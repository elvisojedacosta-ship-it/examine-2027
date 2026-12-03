import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { DailyTextEntry, WakeModeOption } from '../types/dailyText';

export type NotificationPermissionState = 'default' | 'granted' | 'denied' | 'unsupported';

export const FOLLOWUP_REMINDER_TITLE = 'Examine as Escrituras — Lembrete';
export const FOLLOWUP_REMINDER_BODY = 'Você leu o texto diário de hoje?';

const DAILY_NOTIFICATION_ID = 202701;
const FOLLOWUP_NOTIFICATION_IDS = [202702, 202703, 202704, 202705, 202706, 202707, 202708];

export async function getNotificationPermissionAsync(): Promise<NotificationPermissionState> {
  if (Capacitor.isNativePlatform()) {
    try {
      const status = await LocalNotifications.checkPermissions();
      if (status.display === 'granted') return 'granted';
      if (status.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'unsupported';
    }
  }
  return getNotificationPermission();
}

export function getNotificationPermission(): NotificationPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return Capacitor.isNativePlatform() ? 'default' : 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (Capacitor.isNativePlatform()) {
    try {
      const status = await LocalNotifications.requestPermissions();
      if (status.display === 'granted') return 'granted';
      if (status.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'unsupported';
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') return 'granted';
  const result = await Notification.requestPermission();
  return result;
}

export async function syncNativeDailySchedule(
  enabled: boolean,
  timeHHMM: string,
  entry: DailyTextEntry | null,
  wakeModeOption: WakeModeOption,
  isTodayRead = false
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    await LocalNotifications.cancel({
      notifications: [
        { id: DAILY_NOTIFICATION_ID },
        ...FOLLOWUP_NOTIFICATION_IDS.map((id) => ({ id })),
      ],
    });

    if (!enabled || !entry) return;

    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return;

    const [hour, minute] = timeHHMM.split(':').map(Number);
    if (Number.isNaN(hour) || Number.isNaN(minute)) return;

    const wakeMode = wakeModeOption === 'notification_and_fullscreen';
    const nowMs = Date.now();

    const notificationsToSchedule: Array<{
      id: number;
      title: string;
      body: string;
      schedule:
        | { on: { hour: number; minute: number }; repeats: boolean; allowWhileIdle: boolean }
        | { at: Date; allowWhileIdle: boolean };
      extra: { wakeMode: boolean; isFollowup?: boolean };
    }> = [
      {
        id: DAILY_NOTIFICATION_ID,
        title: 'Examine as Escrituras — Leitura Diária',
        body: 'Toque para ler o texto bíblico de hoje.',
        schedule: {
          on: { hour, minute },
          repeats: true,
          allowWhileIdle: true,
        },
        extra: {
          wakeMode,
        },
      },
    ];

    // Schedule 1-hour unread follow-up reminders for the upcoming 7 days
    for (let dayOffset = 0; dayOffset < FOLLOWUP_NOTIFICATION_IDS.length; dayOffset++) {
      if (dayOffset === 0 && isTodayRead) continue;

      const followupDate = new Date();
      followupDate.setDate(followupDate.getDate() + dayOffset);
      followupDate.setHours(hour, minute + 60, 0, 0);

      if (followupDate.getTime() <= nowMs + 5000) continue;

      notificationsToSchedule.push({
        id: FOLLOWUP_NOTIFICATION_IDS[dayOffset],
        title: FOLLOWUP_REMINDER_TITLE,
        body: FOLLOWUP_REMINDER_BODY,
        schedule: {
          at: followupDate,
          allowWhileIdle: true,
        },
        extra: {
          wakeMode,
          isFollowup: true,
        },
      });
    }

    await LocalNotifications.schedule({
      notifications: notificationsToSchedule,
    });
  } catch {
    // Ignore native scheduling failures gracefully
  }
}

async function getReadyServiceWorker(timeoutMs = 1500): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing && (existing.active || existing.waiting || existing.installing)) {
      const readyOrTimeout = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
      ]);
      return readyOrTimeout ?? existing;
    }
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
    ]);
  } catch {
    return null;
  }
}

async function sendNotificationNow(
  title: string,
  body: string,
  date: string | null,
  wakeMode: boolean,
  tagPrefix: string
): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') return false;

      await LocalNotifications.schedule({
        notifications: [
          {
            id: Math.floor(Date.now() % 1000000) + 100,
            title,
            body,
            schedule: { at: new Date(Date.now() + 800) },
            extra: { date, wakeMode },
          },
        ],
      });
      return true;
    } catch {
      return false;
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  const tag = `${tagPrefix}-${Date.now()}`;
  const reg = await getReadyServiceWorker(1500);
  if (reg && typeof reg.showNotification === 'function') {
    try {
      await reg.showNotification(title, {
        body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag,
        requireInteraction: wakeMode,
        data: { date, wakeMode },
      });
      return true;
    } catch {
      // Fall through to window.Notification fallback
    }
  }

  try {
    const notif = new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag,
    });
    notif.onclick = () => {
      window.focus();
      window.dispatchEvent(
        new CustomEvent('examine-open-daily', {
          detail: { wake: wakeMode, date },
        })
      );
      notif.close();
    };
    return true;
  } catch {
    return false;
  }
}

export async function dispatchDailyNotification(
  entry: DailyTextEntry,
  wakeModeOption: WakeModeOption
): Promise<boolean> {
  const wakeMode = wakeModeOption === 'notification_and_fullscreen';
  const title = `Texto Diário · ${entry.titulo_data}`;
  const snippet =
    entry.texto_versiculo.length > 110
      ? `${entry.texto_versiculo.slice(0, 107)}…`
      : entry.texto_versiculo;
  const body = `${snippet} — ${entry.citacao_biblica}`;

  return sendNotificationNow(title, body, entry.data, wakeMode, 'daily-text-reminder');
}

export async function dispatchFollowupReminderNotification(
  entry: DailyTextEntry | null,
  wakeModeOption: WakeModeOption
): Promise<boolean> {
  const wakeMode = wakeModeOption === 'notification_and_fullscreen';
  return sendNotificationNow(
    FOLLOWUP_REMINDER_TITLE,
    FOLLOWUP_REMINDER_BODY,
    entry?.data ?? null,
    wakeMode,
    'daily-text-followup'
  );
}

export function isTimeReachedToday(targetTimeHHMM: string): boolean {
  const [targetH, targetM] = targetTimeHHMM.split(':').map(Number);
  if (Number.isNaN(targetH) || Number.isNaN(targetM)) return false;
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const targetMinutes = targetH * 60 + targetM;
  return currentMinutes >= targetMinutes;
}

export function isFollowupTimeReachedToday(
  targetTimeHHMM: string,
  lastNotifiedAt: number | null
): boolean {
  if (typeof lastNotifiedAt === 'number' && Number.isFinite(lastNotifiedAt)) {
    return Date.now() - lastNotifiedAt >= 60 * 60 * 1000;
  }
  const [targetH, targetM] = targetTimeHHMM.split(':').map(Number);
  if (Number.isNaN(targetH) || Number.isNaN(targetM)) return false;
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const targetMinutes = targetH * 60 + targetM;
  if (targetMinutes + 60 >= 1440) return false;
  return currentMinutes >= targetMinutes + 60;
}
