self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = {
      title: "Expedient 43",
      body: event.data.text(),
    };
  }

  const title = payload.title || "Expedient Generation 43";
  const body = payload.body || "Ada pembaruan baru di portal alumni.";
  const targetUrl = payload.url || "/beranda";
  const tag = payload.tag || "expedient-general";
  const isCall = payload.type === "call" || String(tag).startsWith("call-");

  const options = {
    body,
    icon: payload.icon || "/icon-192.png",
    badge: "/icon-192.png",
    tag,
    renotify: Boolean(payload.tag),
    requireInteraction: Boolean(payload.requireInteraction || isCall),
    data: {
      url: targetUrl,
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const rawUrl = event.notification?.data?.url || "/beranda";
  let targetUrl = "/beranda";
  try {
    const resolved = new URL(rawUrl, self.location.origin);
    targetUrl =
      resolved.origin === self.location.origin
        ? resolved.pathname + resolved.search + resolved.hash
        : "/beranda";
  } catch {
    targetUrl = "/beranda";
  }

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ("focus" in client) {
            if ("navigate" in client && client.url !== self.location.origin + targetUrl) {
              return client.navigate(targetUrl).then((navigated) => (navigated || client).focus());
            }
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
