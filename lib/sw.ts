// Switching on the service worker (public/sw.js), which keeps the app's own
// code on the phone so it opens with no signal.

/**
 * Register the worker, ask the browser not to clear what we keep, and hand
 * the worker every file this page loaded. The PDF viewer is loaded only when
 * a PDF is first opened, so it's warmed here: otherwise a passport PDF never
 * opened with signal would fail to open at the immigration desk.
 *
 * Production only. In development the worker would serve stale code over
 * every hot reload.
 */
export function startOffline(warm: () => Promise<unknown>): void {
  if (process.env.NODE_ENV !== "production") return;
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

  // Installed apps are usually granted this; in a tab it may be refused. Either
  // way the app works — this only asks the phone not to clear it under pressure.
  navigator.storage?.persist?.().catch(() => {});

  const later = (fn: () => void) =>
    "requestIdleCallback" in window ? window.requestIdleCallback(fn, { timeout: 5000 }) : setTimeout(fn, 2000);

  navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready).then((reg) => {
    later(async () => {
      await warm().catch(() => { /* offline: next time */ });
      const urls = performance.getEntriesByType("resource").map((e) => e.name)
        .concat(Array.from(document.querySelectorAll<HTMLScriptElement>("script[src]"), (s) => s.src))
        .concat(Array.from(document.querySelectorAll<HTMLLinkElement>("link[href]"), (l) => l.href));
      reg.active?.postMessage({ type: "keep", urls: Array.from(new Set(urls)) });
    });
  }).catch(() => { /* no worker: the app still works online */ });
}
