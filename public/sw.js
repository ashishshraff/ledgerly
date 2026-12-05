// Minimal hand-written service worker for Phase 0.
// Covers: (1) enough caching to be installable, (2) Web Push display for
// Phase 2's alerts engine (bill due dates, offer expiries).
// Replace with a managed PWA toolchain later if preferred; nothing else in
// the app should depend on this file's internals.

const SHELL_CACHE = "ledgerly-shell-v1";
const SHELL_ASSETS = ["/", "/manifest.json", "/icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// Push payload shape, produced by the Phase 2 alerts engine:
// { title: string, body: string, url?: string }
self.addEventListener("push", (event) => {
  if (!event.data) return;
  let payload;
  try {
    payload = event.data.json();
  } catch {
    payload = { title: "Ledgerly", body: event.data.text() };
  }
  event.waitUntil(
    self.registration.showNotification(payload.title || "Ledgerly", {
      body: payload.body,
      icon: "/icon.svg",
      data: { url: payload.url || "/" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/";
  event.waitUntil(self.clients.openWindow(url));
});
