self.addEventListener('push', event => {
  let data = {};

  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {
      title: 'BOSAYA FAYLAM SPARES',
      body: event.data ? event.data.text() : 'You have a new notification.'
    };
  }

  const title = data.title || 'BOSAYA FAYLAM SPARES';

  const options = {
    body: data.body || 'You have a new notification.',
    icon: '/faylam-logo.png',
    badge: '/faylam-logo.png',
    data: {
      url: data.data?.url || '/#/owner'
    },
    tag: 'faylam-' + Date.now(),
    renotify: false
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();

  const targetUrl = new URL(
    event.notification.data?.url || '/#/owner',
    self.location.origin
  ).href;

  event.waitUntil(
    clients.matchAll({
      type: 'window',
      includeUncontrolled: true
    }).then(windowClients => {
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }

      return clients.openWindow(targetUrl);
    })
  );
});
