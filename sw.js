/* JazdaPRO PWA 2.0.0-dev.10. Podnieś VERSION po każdej aktualizacji pakietu. */
"use strict";

const VERSION = "2.0.0-dev.10";
const SCOPE = self.registration.scope;
const CACHE_PREFIX = "jazdapro-shell-" + encodeURIComponent(SCOPE) + "-";
const CACHE = CACHE_PREFIX + VERSION;
const ROOT = new URL("./", SCOPE).href;
const INDEX = new URL("index.html", SCOPE).href;
const ASSETS = [
  new URL("manifest.json", SCOPE).href,
  new URL("firebase-config.js", SCOPE).href,
  new URL("firebase-client.mjs", SCOPE).href,
  new URL("icons/icon-192.png", SCOPE).href,
  new URL("icons/icon-512.png", SCOPE).href
];
const SHELL = [ROOT, INDEX, ...ASSETS];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL.map(url => new Request(url, { cache: "reload" })));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function navigate(request, canonical) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok && response.type !== "opaque") {
      try { await cache.put(canonical, response.clone()); }
      catch (_) { /* Błąd cache nie blokuje odpowiedzi z sieci. */ }
      return response;
    }
  } catch (_) { /* Brak połączenia. */ }
  return (await cache.match(canonical)) ||
         (await cache.match(INDEX)) ||
         (await cache.match(ROOT)) ||
         new Response("JazdaPRO: połącz się z internetem, aby przygotować aplikację do pracy offline.", {
           status: 503,
           headers: { "Content-Type": "text/plain; charset=utf-8" }
         });
}

async function staticAsset(request, canonical) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(canonical);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && response.type !== "opaque") {
    try { await cache.put(canonical, response.clone()); }
    catch (_) { /* Nie blokuj poprawnej odpowiedzi. */ }
  }
  return response;
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Nie przechwytuj linków zewnętrznych ani innych projektów na tej domenie.
  if (url.origin !== new URL(SCOPE).origin) return;
  url.search = "";
  url.hash = "";
  const canonical = url.href;

  if (request.mode === "navigate" &&
      (canonical === ROOT || canonical === INDEX)) {
    event.respondWith(navigate(request, canonical));
  } else if (ASSETS.includes(canonical)) {
    event.respondWith(staticAsset(request, canonical));
  }
});
