// Service Worker extension for daily reading reminders & fullscreen wake mode
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const data = event.notification.data || {};
  const action = event.action;

  if (action === 'snooze') {
    // Re-trigger a gentle reminder in 15 minutes if possible via clients or timeout
    event.waitUntil(
      new Promise((resolve) => {
        setTimeout(() => {
          self.registration
            .showNotification(event.notification.title || 'Examine 2027 — Lembrete', {
              body: event.notification.body || 'Seu texto bíblico diário aguarda sua leitura.',
              icon: '/pwa-192x192.png',
              badge: '/pwa-192x192.png',
              tag: 'daily-text-reminder',
              requireInteraction: true,
              data: { ...data, wake: true },
              actions: [
                { action: 'read', title: 'Ler Agora' },
                { action: 'snooze', title: 'Adiar 15 min' },
              ],
            })
            .finally(resolve);
        }, 15 * 60 * 1000);
      })
    );
    return;
  }

  const wakeMode = data.wakeMode !== false;
  const targetUrl = wakeMode
    ? `/?wake=1${data.date ? `&date=${encodeURIComponent(data.date)}` : ''}`
    : `/${data.date ? `?date=${encodeURIComponent(data.date)}` : ''}`;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          client.postMessage({
            type: 'OPEN_DAILY_READING',
            wake: wakeMode,
            date: data.date || null,
          });
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});

self.addEventListener('message', (event) => {
  if (!event.data || !event.data.type) return;

  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (event.data.type === 'SHOW_DAILY_NOTIFICATION') {
    const { title, body, date, wakeMode } = event.data;
    event.waitUntil(
      self.registration.showNotification(title || 'Examine as Escrituras — 2027', {
        body: body || 'Seu texto diário de hoje está disponível para leitura.',
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag: 'daily-text-reminder',
        renotify: true,
        requireInteraction: !!wakeMode,
        data: { date, wakeMode },
        actions: [
          { action: 'read', title: 'Ler Agora' },
          { action: 'snooze', title: 'Adiar 15 min' },
        ],
      })
    );
  }
});
