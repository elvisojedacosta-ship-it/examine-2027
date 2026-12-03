import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { DailyTextEntry, WakeModeOption } from '../types/dailyText';

export type NotificationPermissionState = 'default' | 'granted' | 'denied' | 'unsupported';

const DAILY_NOTIFICATION_ID = 202701;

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
  wakeModeOption: WakeModeOption
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    await LocalNotifications.cancel({
      notifications: [{ id: DAILY_NOTIFICATION_ID }],
    });

    if (!enabled || !entry) return;

    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return;

    const [hour, minute] = timeHHMM.split(':').map(Number);
    if (Number.isNaN(hour) || Number.isNaN(minute)) return;

    const wakeMode = wakeModeOption === 'notification_and_fullscreen';

    await LocalNotifications.schedule({
      notifications: [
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
      ],
    });
  } catch {
    // Ignore native scheduling failures gracefully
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
            extra: { date: entry.data, wakeMode },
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

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && reg.active) {
        reg.active.postMessage({
          type: 'SHOW_DAILY_NOTIFICATION',
          title,
          body,
          date: entry.data,
          wakeMode,
        });
        return true;
      }
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: 'daily-text-reminder',
          requireInteraction: wakeMode,
          data: { date: entry.data, wakeMode },
        });
        return true;
      }
    }

    const notif = new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag: 'daily-text-reminder',
    });
    notif.onclick = () => {
      window.focus();
      window.dispatchEvent(
        new CustomEvent('examine-open-daily', {
          detail: { wake: wakeMode, date: entry.data },
        })
      );
      notif.close();
    };
    return true;
  } catch {
    return false;
  }
}

export function isTimeReachedToday(targetTimeHHMM: string): boolean {
  const [targetH, targetM] = targetTimeHHMM.split(':').map(Number);
  if (Number.isNaN(targetH) || Number.isNaN(targetM)) return false;
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const targetMinutes = targetH * 60 + targetM;
  return currentMinutes >= targetMinutes;
}
