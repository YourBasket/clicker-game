/* Dawn Clicker as a browser app: this service worker only exists so browsers offer "Install".
   It never caches anything: every request goes to the network as usual, so updates show up right away. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => { /* (network as usual) */ });
