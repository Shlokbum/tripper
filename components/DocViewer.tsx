"use client";

// A file, full screen: a boarding pass at the gate, an e-ticket at the counter.
//
// Images show as they are. PDFs are drawn page by page with pdf.js, because
// Chrome on Android won't show a PDF inside a page — it offers a download.
// While a file is open the screen is kept awake, so a boarding pass doesn't
// dim in the queue.
//
// Show mode pages through a set — every desk document — for someone across a
// counter: a big Next that names what's next, a swipe either way, and no
// Remove anywhere a stranger's thumb might land.

import { useEffect, useRef, useState } from "react";
import type { Store } from "@/lib/store";
import type { TripDoc } from "@/lib/types";
import { Icon } from "./Icons";

export interface ShowMode {
  /** What the set is: "At the desk". */
  label: string;
  index: number;
  titles: string[];
  onStep: (index: number) => void;
}

export default function DocViewer({ doc, store, title, show, onClose, onRemove }: {
  doc: TripDoc;
  store: Store;
  title: string;
  /** Paging through a set, for someone else to look at. */
  show?: ShowMode;
  onClose: () => void;
  onRemove: () => Promise<void>;
}) {
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const pages = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    let alive = true;
    let url: string | null = null;
    setState("loading"); setImageUrl(null);
    pages.current?.replaceChildren();
    (async () => {
      try {
        const blob = await store.docBlob(doc);
        if (!alive) return;
        if (doc.mime === "application/pdf") {
          const width = pages.current?.clientWidth || window.innerWidth - 24;
          const canvases = await renderPdf(blob, width);
          if (!alive) return;
          pages.current?.replaceChildren(...canvases);
        } else {
          url = URL.createObjectURL(blob);
          setImageUrl(url);
        }
        if (alive) setState("ready");
      } catch (e) {
        if (!alive) return;
        setError(e instanceof Error ? e.message : "Couldn't open the file");
        setState("error");
      }
    })();
    return () => { alive = false; if (url) URL.revokeObjectURL(url); };
  }, [doc, store]);

  // Keep the screen on while a pass is showing. Not every browser has this.
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request("screen").then((l) => { lock = l; }).catch(() => {});
    return () => { lock?.release().catch(() => {}); };
  }, []);

  const step = (by: number) => {
    if (!show) return;
    const to = show.index + by;
    if (to >= 0 && to < show.titles.length) show.onStep(to);
  };
  const last = show ? show.index === show.titles.length - 1 : false;

  return (
    <div className="tp-viewer tp-root" role="dialog" aria-label={title}>
      <div className="tp-head">
        <button type="button" className="tp-back" aria-label={show ? "Close" : "Back"} onClick={onClose}>
          <Icon name={show ? "close" : "prev"} size={20} />
        </button>
        <span className="tp-lines">
          <span className="tp-head-title">{title}</span>
          {show && <span className="tp-meta">{show.label} · {show.index + 1} of {show.titles.length}</span>}
        </span>
      </div>

      <div className="tp-viewer-body"
           onTouchStart={show ? (e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; } : undefined}
           onTouchEnd={show ? (e) => {
             const from = touch.current; touch.current = null;
             if (!from) return;
             const dx = e.changedTouches[0].clientX - from.x;
             const dy = e.changedTouches[0].clientY - from.y;
             if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
           } : undefined}>
        {state === "loading" && <p className="tp-meta">Opening…</p>}
        {state === "error" && <p className="tp-meta">{error}</p>}
        {imageUrl && <img src={imageUrl} alt={title} />}
        <div ref={pages} className="viewer-pages" />
      </div>

      {show ? (
        <div className="tp-showfoot">
          <div className="tp-showdots" aria-hidden="true">
            {show.titles.map((_, i) => <i key={i} className={i === show.index ? "on" : undefined} />)}
          </div>
          {last ? (
            <button type="button" className="tp-primary tp-shownext" onClick={onClose}>Done</button>
          ) : (
            <button type="button" className="tp-primary tp-shownext" onClick={() => step(1)}>
              Next: {show.titles[show.index + 1]}<Icon name="next" size={18} />
            </button>
          )}
        </div>
      ) : (
      <div className="viewer-foot">
        {confirming ? (
          <>
            <span className="tp-meta">Remove this file from the trip?</span>
            <div className="viewer-foot-row">
              <button type="button" className="tp-edit" onClick={() => setConfirming(false)}>Keep it</button>
              <button type="button" className="tp-edit danger" onClick={() => { onRemove().catch(() => {}); }}>Remove</button>
            </div>
          </>
        ) : (
          <button type="button" className="linkish" onClick={() => setConfirming(true)}>Remove file</button>
        )}
      </div>
      )}
    </div>
  );
}

/**
 * Draw every page of a PDF into canvases, sharp on a high-density screen.
 * Drawn off-screen and handed back, so a viewer closed mid-render shows nothing
 * half-done and two renders never interleave in one container.
 */
async function loadPdfjs() {
  const pdfjs = await import("pdfjs-dist");
  // Loading the worker module on the main thread registers it as pdf.js's
  // "fake worker": no separate worker file to fetch, so it works offline.
  // @ts-expect-error — the worker bundle ships without type declarations
  await import("pdfjs-dist/build/pdf.worker.min.mjs");
  return pdfjs;
}

/**
 * Fetch the PDF viewer while there's signal. It's loaded only when a PDF is
 * first opened, and the service worker can only keep what's been fetched — so
 * without this, a PDF first opened offline wouldn't open.
 */
export const warmViewer = () => loadPdfjs();

async function renderPdf(blob: Blob, width: number): Promise<HTMLCanvasElement[]> {
  const pdfjs = await loadPdfjs();

  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
  const out: HTMLCanvasElement[] = [];
  const density = Math.min(window.devicePixelRatio || 1, 3);

  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: (width / base.width) * density });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    canvas.style.width = `${width}px`;
    canvas.setAttribute("aria-label", `Page ${n} of ${pdf.numPages}`);
    const ctx = canvas.getContext("2d");
    if (ctx) await page.render({ canvasContext: ctx, viewport }).promise;
    out.push(canvas);
  }
  return out;
}
