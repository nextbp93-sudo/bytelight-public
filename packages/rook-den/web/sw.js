self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open("corvid-v86")
      .then((c) =>
        c.addAll([
          "/",
          "/static/den.css?v=4",
          "/static/app.js?v=83",
          "/static/icon.svg",
          "/static/rook-portrait.png",
          "/static/rook-loop.mp4",
          "/static/roost-perch.webp",
          "/static/roost-schemes.webp",
          "/static/roost-cabinet.webp",
          "/static/roost-chronicle.webp",
          "/static/rook-caw.mp3",
          "/static/rook-caw.ogg",
        ]),
      )
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("corvid-") && key !== "corvid-v86")
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => clients.claim()),
  );
});
self.addEventListener("fetch", (e) => {
  if (e.request.method === "GET")
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
self.addEventListener("push", (event) => {
  let data = {
    title: "Rook has an update",
    body: "Something has happened in the Den.",
    url: "/",
  };
  try {
    data = { ...data, ...event.data.json() };
  } catch {}
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/static/icon.svg",
      badge: "/static/icon.svg",
      data: { url: data.url },
      tag: "rook-den-event",
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windows) => {
        for (const window of windows) {
          if ("focus" in window) return window.focus();
        }
        return clients.openWindow(event.notification.data?.url || "/");
      }),
  );
});
