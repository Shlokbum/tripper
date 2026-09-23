// Tripper's service worker: keeps the app itself on the phone.
//
// The trip is kept by the app (lib/offline.ts) and the files by
// lib/docCache.ts. This keeps the code that shows them, so the app opens with
// no signal at all instead of the browser's "No internet" page.
//
// - The page: network first, so with signal you always get the latest deploy.
//   The kept copy when the network fails, or hangs for 4 seconds — airport
//   Wi-Fi hangs rather than fails.
// - /_next/static: kept the first time it's fetched. Every name carries a
//   content hash, so a kept file is never stale; a new deploy has new names.
// - Fonts: kept the first time.
// - /api, Supabase, Google: never touched. Their failures are the app's to
//   handle, and it does.
//
// Bump VERSION only when this file's logic changes; old caches go on activate.

const VERSION = "v1";
const PAGES = `tripper-pages-${VERSION}`;
const STATIC = `tripper-static-${VERSION}`;
const PAGE_WAIT_MS = 4000;

const isAsset = (url) =>
  (url.origin === self.location.origin && url.pathname.startsWith("/_next/static/"))
  || url.hostname === "fonts.googleapis.com"
  || url.hostname === "fonts.gstatic.com";

async function keepAssets(urls) {
  const cache = await caches.open(STATIC);
  await Promise.all(urls.map(async (u) => {
    try {
      if (!isAsset(new URL(u, self.location.origin))) return;
      if (await cache.match(u)) return;
      const r = await fetch(u);
      if (r.ok) await cache.put(u, r);
    } catch { /* the next open tries again */ }
  }));
}

/** The page and everything it names, so the very first install works offline. */
async function keepPage() {
  const r = await fetch("/", { cache: "no-store" });
  if (!r.ok || r.redirected) return;
  const html = await r.clone().text();
  await (await caches.open(PAGES)).put("/", r);
  const named = html.match(/\/_next\/static\/[^"'\s\\)]+/g) ?? [];
  await keepAssets([...new Set(named)]);
}

self.addEventListener("install", (event) => {
  event.waitUntil(keepPage().catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith("tripper-") && name !== PAGES && name !== STATIC) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

// The page sends what it loaded, including chunks fetched before this worker
// was in charge and the PDF viewer it warms up — see lib/sw.ts.
self.addEventListener("message", (event) => {
  const data = event.data;
  if (data && data.type === "keep" && Array.isArray(data.urls)) event.waitUntil(keepAssets(data.urls));
});

function page(event) {
  const network = fetch(event.request).then(async (r) => {
    // Only a real answer from our own server replaces the kept page.
    if (r.ok && r.type === "basic" && !r.redirected) {
      await (await caches.open(PAGES)).put("/", r.clone());
    }
    return r;
  });
  event.waitUntil(network.catch(() => {}));

  return new Promise((resolve, reject) => {
    let done = false;
    const fallback = async () => {
      if (done) return;
      const kept = await caches.match("/", { cacheName: PAGES });
      if (kept && !done) { done = true; resolve(kept); }
      return Boolean(kept);
    };
    const timer = setTimeout(fallback, PAGE_WAIT_MS);
    network.then(
      (r) => { clearTimeout(timer); if (!done) { done = true; resolve(r); } },
      async (e) => {
        clearTimeout(timer);
        if (!(await fallback()) && !done) { done = true; reject(e); }
      },
    );
  });
}

async function asset(request) {
  const cache = await caches.open(STATIC);
  const hit = await cache.match(request);
  if (hit) return hit;
  const r = await fetch(request);
  if (r.ok) cache.put(request, r.clone()).catch(() => {});
  return r;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (request.mode === "navigate" && url.origin === self.location.origin && !url.pathname.startsWith("/api/")) {
    event.respondWith(page(event));
    return;
  }
  if (isAsset(url)) event.respondWith(asset(request));
});
