// Captures the real app, screen by screen, for the launch video.
//
// Runs against the app in local mode (no sign-in, no database):
//   NEXT_PUBLIC_STORAGE=local npx next dev -p 3000     (port 3000: the Maps key allows it)
//   cd video && npm run capture
//
// Everything on screen is a demo trip: the real Thailand route, with made-up
// travellers, fake references and placeholder documents. Nothing personal.
// The clock is frozen per beat so "today" and the opening hours read right.
// Stills land in video/frames/, at phone size × 3.

import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";

const BASE = process.env.APP_URL || "http://localhost:3000";
const OUT = new URL("./frames/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

const TRAVELLERS = ["Shlok", "Rishabh", "Rohan", "Kabir"];

const trip = {
  id: "demo", name: "Thailand", countryCode: "TH", startDate: "2026-09-25", endDate: "2026-10-04",
  timezone: "Asia/Bangkok", originCity: "Bangalore", travellers: TRAVELLERS,
};
const stay = (id, placeName, arriveDate, departDate, hotelName, lat, lng, extra = {}) =>
  ({ id, kind: "stay", placeName, arriveDate, departDate, hotelName, lat, lng, ...extra });
const stays = [
  stay("sur", "Surat Thani", "2026-09-25", "2026-09-26", "Blu Monkey Hub", 9.137, 99.329),
  stay("kpg", "Koh Phangan", "2026-09-26", "2026-09-28", "Villa Archie", 9.676, 100.067,
       { notes: "Taxi stops at the junction. Walk up the steps on the left." }),
  stay("hkt", "Phuket", "2026-09-28", "2026-09-29", "Sea Breeze Hotel", 7.896, 98.296),
  stay("pp", "Koh Phi Phi", "2026-09-29", "2026-09-30", "Bayview Phi Phi", 7.740, 98.774),
  stay("pty", "Pattaya", "2026-09-30", "2026-10-01", "Beach Road Stay", 12.930, 100.880),
  stay("bkk", "Bangkok", "2026-10-01", "2026-10-04", "Riva Surya", 13.7628, 100.4936),
];
const hop = (id, mode, extra) => ({ id, mode, isBooked: true, ...extra });
const legFills = {
  "origin>sur": [hop("out", "Flight", { carrier: "IndiGo", reference: "6E 1049", bookingRef: "DEMO42",
    fromPoint: "Bangalore", toPoint: "Surat Thani", departTime: "06:10", arriveTime: "12:40" })],
  "sur>kpg": [hop("f1", "Ferry", { carrier: "Lomprayah", fromPoint: "Donsak Pier", toPoint: "Thong Sala",
    departTime: "08:00", arriveTime: "10:45", bookingRef: "LP-DEMO" })],
  "kpg>hkt": [hop("f2", "Ferry", { carrier: "Lomprayah", departTime: "09:00", arriveTime: "12:00" }), hop("v1", "Van", {})],
  "hkt>pp": [hop("f3", "Ferry", { carrier: "Phi Phi Cruiser", departTime: "11:00", arriveTime: "13:00" })],
  "pp>pty": [hop("f4", "Ferry", {}), hop("fl2", "Flight", { carrier: "Thai AirAsia", reference: "FD 3026",
    fromPoint: "Phuket", toPoint: "Bangkok", departTime: "15:20", arriveTime: "16:45", bookingRef: "DEMO77" })],
  "pty>bkk": [hop("t1", "Taxi", {})],
  "bkk>origin": [hop("home", "Flight", { carrier: "IndiGo", reference: "6E 1050", bookingRef: "DEMO43",
    fromPoint: "Bangkok", toPoint: "Bangalore", departTime: "21:40", arriveTime: "00:35" })],
};

const daily = (oh, om, ch, cm, days = [0, 1, 2, 3, 4, 5, 6]) => ({ periods: days.map((d) => ({
  open: { day: d, hour: oh, minute: om }, close: { day: ch < oh ? (d + 1) % 7 : d, hour: ch, minute: cm } })) });
const save = (id, area, name, category, note, lat, lng, hours, extra = {}) =>
  ({ id, tripId: "demo", area, name, category, note, placeId: `demo-${id}`, lat, lng, hours,
     createdAt: "2026-09-24T10:00:00Z", ...extra });
const saves = [
  save("gp", "Bangkok", "Grand Palace", "sights", "Go early. Long trousers, no shorts.", 13.7500, 100.4913, daily(8, 30, 15, 30)),
  save("wp", "Bangkok", "Wat Pho", "sights", "The reclining Buddha", 13.7465, 100.4927, daily(8, 0, 19, 30)),
  save("wa", "Bangkok", "Wat Arun", "sights", "Across the river by boat", 13.7437, 100.4888, daily(8, 0, 18, 0)),
  save("jf", "Bangkok", "Jay Fai", "food", "Crab omelette. Queue early.", 13.7527, 100.5048, daily(9, 0, 19, 30, [3, 4, 5, 6])),
  save("cc", "Bangkok", "Chinatown", "food", "Yaowarat at night", 13.7400, 100.5100, daily(17, 0, 23, 0)),
  save("sb", "Bangkok", "Sky Bar", "entertainment", "Sunset drinks", 13.7216, 100.5172, daily(17, 0, 0, 30),
       { visitedAt: "2026-10-01T19:40:00+07:00" }),
  save("fm", "Koh Phangan", "Full Moon Party", "entertainment", "Haad Rin beach, from 8 pm", 9.676, 100.062, undefined),
  save("bb", "Koh Phangan", "Bottle Beach", "outdoors", "Longtail from Chaloklum", 9.795, 100.054, undefined),
];

const spend = (id, amount, what, at, extra = {}) =>
  ({ id, tripId: "demo", amount, currency: "THB", what, paidBy: "Shlok", at, createdAt: at, ...extra });
const cash = [
  spend("c1", 800, "Full Moon entry", "2026-09-26T20:00:00+07:00"),
  spend("c2", 1200, "Buckets", "2026-09-26T22:30:00+07:00"),
  spend("c3", 400, "Songthaew", "2026-09-27T03:10:00+07:00"),
  spend("c4", 240, "Pad thai", "2026-09-27T13:00:00+07:00", { forWhom: ["Shlok", "Rishabh"] }),
  spend("c5", 160, "Water and snacks", "2026-09-28T09:00:00+07:00", { forWhom: ["Shlok"] }),
];

// Desk documents: placeholder pictures drawn in the page, never a real document.
const DOCS = [
  ...TRAVELLERS.map((t, i) => ({ id: `p${i}`, kind: "passport", traveller: t, art: "passport", label: t })),
  ...TRAVELLERS.map((t, i) => ({ id: `a${i}`, kind: "arrival", traveller: t, art: "card", label: t })),
  { id: "e1", kind: "eticket", hopId: "home", art: "ticket", label: "6E 1050" },
  { id: "b1", kind: "booking", stayId: "sur", art: "booking", label: "Blu Monkey Hub" },
];

async function seed(page) {
  await page.goto(BASE);
  await page.evaluate(async ({ trip, stays, legFills, saves, cash, DOCS }) => {
    localStorage.clear();
    localStorage.setItem("tripper.state.v1", JSON.stringify({ trip, stays, legFills }));
    localStorage.setItem("tripper.saves.v1", JSON.stringify(saves));
    localStorage.setItem("tripper.cash.v1", JSON.stringify(cash));
    const draw = (art, label) => {
      const c = document.createElement("canvas"); c.width = 900; c.height = 620;
      const x = c.getContext("2d");
      x.fillStyle = "#FFFFFF"; x.fillRect(0, 0, 900, 620);
      x.fillStyle = art === "passport" ? "#1E3A5F" : "#0F5961"; x.fillRect(0, 0, 900, 110);
      x.fillStyle = "#FFFFFF"; x.font = "bold 40px Helvetica";
      x.fillText({ passport: "PASSPORT · DEMO", card: "ARRIVAL CARD · DEMO", ticket: "E-TICKET · DEMO", booking: "BOOKING · DEMO" }[art], 40, 70);
      x.fillStyle = "#E3E8E9";
      if (art === "passport") { x.fillRect(40, 150, 220, 280); }
      for (let i = 0; i < 6; i++) x.fillRect(art === "passport" ? 300 : 40, 160 + i * 52, i % 2 ? 380 : 520, 22);
      x.fillStyle = "#102529"; x.font = "bold 44px Helvetica"; x.fillText(label, art === "passport" ? 300 : 40, 520);
      if (art === "passport") { x.fillStyle = "#EEF1F1"; x.fillRect(0, 560, 900, 60); }
      return new Promise((r) => c.toBlob(r, "image/png"));
    };
    const db = await new Promise((res, rej) => {
      const q = indexedDB.open("tripper", 1);
      q.onupgradeneeded = () => q.result.createObjectStore("files");
      q.onsuccess = () => res(q.result); q.onerror = rej;
    });
    const rows = [];
    for (const d of DOCS) {
      const blob = await draw(d.art, d.label);
      await new Promise((res) => { const tx = db.transaction("files", "readwrite"); tx.objectStore("files").put(blob, d.id); tx.oncomplete = res; });
      const { art, label, ...row } = d;
      rows.push({ ...row, tripId: "demo", path: `local/${d.id}`, fileName: `${d.id}.png`, mime: "image/png", size: 1000, createdAt: "2026-09-20T00:00:00Z" });
    }
    db.close();
    localStorage.setItem("tripper.docs.v1", JSON.stringify(rows));
  }, { trip, stays, legFills, saves, cash, DOCS });
}

// The local-mode badge says "On this device"; a signed-in phone says "Synced".
// Relabelled with CSS only — touching React's DOM would break it. The dev
// overlay's badge is hidden the same way.
const SYNCED = `
  addEventListener("DOMContentLoaded", () => {
    const s = document.createElement("style");
    s.textContent = ".badge.local{font-size:0!important}.badge.local::after{content:'Synced';font-size:13px}nextjs-portal{display:none!important}";
    document.head.appendChild(s);
  });
`;

const browser = await chromium.launch({ channel: "chrome", headless: true });

async function phone(at) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
    geolocation: { latitude: 13.7590, longitude: 100.4945 }, permissions: ["geolocation"],
    locale: "en-GB", timezoneId: "Asia/Bangkok",
  });
  await ctx.addInitScript(SYNCED);
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(at));
  return { ctx, page };
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (page, name) => { await wait(400); await page.screenshot({ path: `${OUT}${name}.png` }); console.log("·", name); };
const tap = (page, sel) => page.locator(sel).first().click();
const byText = (page, sel, text) => page.locator(sel, { hasText: text }).first();

// ---------- 1. Days, swiped: evening on Koh Phangan ----------
{
  const { ctx, page } = await phone("2026-09-26T19:30:00+07:00");
  await seed(page); await page.reload(); await page.waitForSelector(".tp-poster, .tp-tabs", { timeout: 90000 }); await wait(1500);
  await shot(page, "01-koh-phangan");
  for (const [i, name] of [[0, "02-surat-thani"]]) { void i; await tap(page, '.tp-pager-btn[aria-label*="revious"]'); await wait(700); await shot(page, name); }
  await tap(page, '.tp-pager-btn[aria-label*="ext"]'); await wait(500);
  for (const name of ["03-koh-phangan-2", "04-phuket", "05-phi-phi", "06-pattaya", "07-bangkok"]) {
    await tap(page, '.tp-pager-btn[aria-label*="ext"]'); await wait(700); await shot(page, name);
  }
  await ctx.close();
}

// ---------- 2. Tonight's stay, and a ride ----------
{
  const { ctx, page } = await phone("2026-09-26T19:30:00+07:00");
  await seed(page); await page.reload(); await page.waitForSelector(".tp-poster, .tp-tabs", { timeout: 90000 }); await wait(1500);
  await page.mouse.wheel(0, 330); await wait(600);
  await shot(page, "08-stay");
  await byText(page, ".tp-act", "Map").click(); await wait(800);
  await shot(page, "09-go-sheet");
  await ctx.close();
}

// ---------- 3. Cash, the same evening ----------
{
  const { ctx, page } = await phone("2026-09-26T23:00:00+07:00");
  await seed(page); await page.reload(); await page.waitForSelector(".tp-poster, .tp-tabs", { timeout: 90000 }); await wait(1500);
  await page.locator(".tp-cashrow").scrollIntoViewIfNeeded(); await page.mouse.wheel(0, 200); await wait(500);
  await shot(page, "10-cash-row");
  await tap(page, ".tp-cashrow .tp-head-add"); await wait(600);
  await page.fill("#cash-amount", "400");
  await byText(page, ".tp-cashsheet .tp-filter", "Songthaew").click(); await wait(300);
  await page.locator("#cash-amount").blur();
  await shot(page, "11-cash-sheet");
  await page.keyboard.press("Escape"); await wait(500);
  await tap(page, ".tp-cashrow-hit"); await wait(800);
  await shot(page, "12-cash-screen");
  await ctx.close();
}

// ---------- 4. Bangkok saves, on a list and a map ----------
{
  const { ctx, page } = await phone("2026-10-02T10:00:00+07:00");
  await seed(page); await page.reload(); await page.waitForSelector(".tp-poster, .tp-tabs", { timeout: 90000 }); await wait(1500);
  await byText(page, ".tp-stub", "still to go").click(); await wait(1200);
  await shot(page, "13-bangkok-list");
  await byText(page, ".tp-seg button", "Map").click(); await wait(6000);
  await shot(page, "14-bangkok-map");
  // The Maps key allows only port 3000: elsewhere Google refuses the map.
  if (BASE.includes(":3000")) {
    await tap(page, ".tp-locate"); await wait(1500);
    await tap(page, '.tp-pin button[aria-label="Grand Palace"]'); await wait(3500);
    await shot(page, "15-map-card");
  } else console.log("· map card skipped: the Maps key needs port 3000");
  await ctx.close();
}

// ---------- 5. Tickets & docs, and the desk ----------
{
  const { ctx, page } = await phone("2026-09-25T04:30:00+07:00");
  await seed(page); await page.reload(); await page.waitForSelector(".tp-poster, .tp-tabs", { timeout: 90000 }); await wait(1500);
  await byText(page, ".tp-tab", "Tickets").click(); await wait(1000);
  await shot(page, "16-tickets");
  await page.locator(".tp-desk").scrollIntoViewIfNeeded(); await wait(500);
  await shot(page, "17-desk");
  await tap(page, ".tp-showall"); await wait(1500);
  await shot(page, "18-show-1");
  await tap(page, ".tp-shownext"); await wait(1200);
  await shot(page, "19-show-2");
  await ctx.close();
}

await browser.close();
console.log("done →", OUT);
