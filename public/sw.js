// Knotfy home-screen app. Deliberately simple: everything comes from the network as normal (no caching,
// so sellers always see fresh numbers). It exists so phones offer "Install app" / "Add to home screen".
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
