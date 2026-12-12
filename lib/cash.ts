// Cash on a trip: logged in seconds, handed to the group's bill-splitting app
// later. Pure functions.
//
// Splitwise does the splitting and the settling up, and cards go straight into
// it. What it can't do is remember cash nobody wrote down — on the Thailand
// trip that was most of the Full Moon Party. Its free plan also caps how many
// expenses can be added a day, so a batch here becomes ONE expense per payer,
// split by exact amounts. Splitwise refuses exact amounts that don't add up to
// the total, so the shares are worked out in the currency's smallest unit and
// always do.

import { formatShort, type IsoDate } from "./dates";
import { localToday } from "./now";
import type { CashSpend } from "./types";

/** The currency each country's cash is in. Somewhere unknown gets none, never a guess. */
const CURRENCY: Record<string, string> = {
  TH: "THB", MY: "MYR", SG: "SGD", ID: "IDR", VN: "VND", PH: "PHP", KH: "KHR", LA: "LAK",
  MM: "MMK", IN: "INR", LK: "LKR", NP: "NPR", JP: "JPY", AE: "AED", GB: "GBP", US: "USD",
};

export function currencyFor(countryCode?: string): string {
  return CURRENCY[(countryCode ?? "").trim().toUpperCase()] ?? "";
}

/** How many decimal places the currency has: 2 for baht, 0 for yen. */
function places(currency: string): number {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

/** "฿2,800", "฿33.34". Whole amounts without the zeros, the way a price is written. */
export function formatMoney(amount: number, currency: string): string {
  const digits = Number.isInteger(amount) ? 0 : 2;
  try {
    return new Intl.NumberFormat("en", {
      style: "currency", currency, currencyDisplay: "narrowSymbol",
      minimumFractionDigits: digits, maximumFractionDigits: digits,
    }).format(amount);
  } catch {
    return amount.toLocaleString("en", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  }
}

/** What was typed, as an amount: "800", "1,200", "80.50". Nothing for anything else, or nothing at all. */
export function parseAmount(text: string): number | null {
  const t = text.replace(/[^\d.]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return n > 0 ? n : null;
}

/** Who a spend was for: the names it carries, or everyone. */
export function peopleFor(s: CashSpend, travellers: string[]): string[] {
  if (s.forWhom?.length) return s.forWhom;
  if (travellers.length) return travellers;
  return [s.paidBy];
}

/** "all 4", "Shlok, Rishabh", or nothing on a trip of one. */
export function forLabel(s: CashSpend, travellers: string[]): string {
  const ppl = peopleFor(s, travellers);
  const everyone = travellers.length > 1 && ppl.length === travellers.length
    && travellers.every((t) => ppl.includes(t));
  if (everyone) return `all ${travellers.length}`;
  if (travellers.length <= 1 && ppl.length <= 1) return "";
  return ppl.join(", ");
}

/** The calendar day a spend belongs to, in the trip's timezone. */
export function dayOf(s: CashSpend, timezone: string): IsoDate {
  return localToday(timezone, new Date(s.at));
}

/** One day's cash: the total, how many, and what they were, newest first. */
export function dayCash(spends: CashSpend[], day: IsoDate, timezone: string) {
  const mine = spends.filter((s) => dayOf(s, timezone) === day)
    .sort((a, b) => b.at.localeCompare(a.at));
  const total = sum(mine.map((s) => s.amount), mine[0]?.currency ?? "THB");
  return { total, count: mine.length, whats: mine.map((s) => s.what?.trim()).filter(Boolean) as string[] };
}

/** Amounts added in the smallest unit, so 0.1 + 0.2 is 0.30. */
function sum(amounts: number[], currency: string): number {
  const p = places(currency);
  return amounts.reduce((t, a) => t + Math.round(a * 10 ** p), 0) / 10 ** p;
}

export interface Share {
  name: string;
  amount: number;
}

/**
 * Each person's part of some spends. Every spend is split evenly between the
 * people it was for, in the smallest unit; whatever won't divide goes to the
 * payer (or the first person, if the payer wasn't one of them). So ฿100 three
 * ways is 33.34, 33.33, 33.33, and the shares always add up to the total.
 * Travellers' order first, then anyone else named; nobody owing nothing.
 */
export function shares(spends: CashSpend[], travellers: string[]): Share[] {
  const p = places(spends[0]?.currency ?? "THB");
  const owed = new Map<string, number>();
  const add = (name: string, n: number) => owed.set(name, (owed.get(name) ?? 0) + n);
  for (const s of spends) {
    const ppl = peopleFor(s, travellers);
    const total = Math.round(s.amount * 10 ** p);
    const each = Math.floor(total / ppl.length);
    for (const name of ppl) add(name, each);
    const rest = total - each * ppl.length;
    if (rest) add(ppl.includes(s.paidBy) ? s.paidBy : ppl[0], rest);
  }
  const order = [...travellers, ...[...owed.keys()].filter((n) => !travellers.includes(n))];
  return order.filter((n) => (owed.get(n) ?? 0) > 0)
    .map((name) => ({ name, amount: owed.get(name)! / 10 ** p }));
}

export interface Batch {
  paidBy: string;
  spends: CashSpend[];
  total: number;
  shares: Share[];
  from: IsoDate;
  to: IsoDate;
}

/**
 * What hasn't gone into Splitwise yet, as one expense per payer — the free
 * plan's daily cap counts expenses, so this is the fewest there can be.
 * Payers in the travellers' order; spends oldest first.
 */
export function batches(spends: CashSpend[], travellers: string[], timezone: string): Batch[] {
  const open = spends.filter((s) => !s.enteredAt).sort((a, b) => a.at.localeCompare(b.at));
  const payers = [...new Set(open.map((s) => s.paidBy))]
    .sort((a, b) => rank(travellers, a) - rank(travellers, b));
  return payers.map((paidBy) => {
    const mine = open.filter((s) => s.paidBy === paidBy);
    return {
      paidBy, spends: mine,
      total: sum(mine.map((s) => s.amount), mine[0].currency),
      shares: shares(mine, travellers),
      from: dayOf(mine[0], timezone),
      to: dayOf(mine[mine.length - 1], timezone),
    };
  });
}

const rank = (travellers: string[], name: string) => {
  const i = travellers.indexOf(name);
  return i < 0 ? travellers.length : i;
};

/** "26 Sep" or "26 Sep–28 Sep". */
export function spanLabel(from: IsoDate, to: IsoDate): string {
  return from === to ? formatShort(from) : `${formatShort(from)}–${formatShort(to)}`;
}

/**
 * The batch as text: for Splitwise's notes, and for the group's WhatsApp.
 * WhatsApp shows *this* in bold.
 */
export function batchText(b: Batch, travellers: string[], currency: string): string {
  const head = ["Cash", spanLabel(b.from, b.to), b.paidBy && `paid by ${b.paidBy}`, formatMoney(b.total, currency)]
    .filter(Boolean).join(" · ");
  const split = b.shares.length > 1
    ? b.shares.map((s) => `${s.name} ${formatMoney(s.amount, currency)}`).join(" · ")
    : "";
  const lines = b.spends.map((s) =>
    [s.what?.trim() || "Cash", forLabel(s, travellers), formatMoney(s.amount, currency)].filter(Boolean).join(" · "));
  return [[`*${head}*`, split].filter(Boolean).join("\n"), lines.join("\n")].join("\n\n");
}

/** What the sheet offers to tap: the last few things you named, then the usual ones. */
export const USUAL = ["Food", "Drinks", "Taxi", "Entry"];

export function recentWhats(spends: CashSpend[], max = 4): string[] {
  const out: string[] = [];
  for (const s of [...spends].sort((a, b) => b.at.localeCompare(a.at))) {
    const w = s.what?.trim();
    if (w && !out.some((o) => o.toLowerCase() === w.toLowerCase())) out.push(w);
  }
  for (const u of USUAL) if (!out.some((o) => o.toLowerCase() === u.toLowerCase())) out.push(u);
  return out.slice(0, Math.max(max, USUAL.length));
}

/** A traveller renamed in the trip's details: their spends go with them. */
export function renameInSpends(spends: CashSpend[], from: string, to: string): CashSpend[] {
  const swap = (n: string) => (n === from ? to : n);
  return spends.map((s) => {
    const hit = s.paidBy === from || s.forWhom?.includes(from);
    return hit ? { ...s, paidBy: swap(s.paidBy), ...(s.forWhom ? { forWhom: s.forWhom.map(swap) } : {}) } : s;
  });
}

/**
 * Renames between two versions of the travellers list: the same position,
 * a different name, and the old name gone. Additions and removals aren't
 * renames, and are left alone.
 */
export function travellerRenames(before: string[], after: string[]): [string, string][] {
  if (before.length !== after.length) return [];
  return before.flatMap((b, i) =>
    b !== after[i] && !after.includes(b) && !before.includes(after[i]) ? [[b, after[i]] as [string, string]] : []);
}

/** A stored spend, or nothing. Never trusts the shape: it may come from an older version. */
export function normalizeCash(raw: unknown): CashSpend | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const amount = typeof r.amount === "string" ? Number(r.amount) : r.amount;
  if (typeof r.id !== "string" || typeof r.tripId !== "string" || typeof r.at !== "string"
      || typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) return null;
  const forWhom = Array.isArray(r.forWhom) ? r.forWhom.filter((n): n is string => typeof n === "string") : [];
  return {
    id: r.id, tripId: r.tripId, amount,
    currency: typeof r.currency === "string" ? r.currency : "",
    ...(typeof r.what === "string" && r.what.trim() ? { what: r.what } : {}),
    paidBy: typeof r.paidBy === "string" ? r.paidBy : "",
    ...(forWhom.length ? { forWhom } : {}),
    at: r.at,
    ...(typeof r.enteredAt === "string" ? { enteredAt: r.enteredAt } : {}),
    createdAt: typeof r.createdAt === "string" ? r.createdAt : r.at,
  };
}

/** The currency's sign on its own: "฿". Nothing for a currency we don't know. */
export function currencySymbol(currency: string): string {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency, currencyDisplay: "narrowSymbol" })
      .formatToParts(0).find((p) => p.type === "currency")?.value ?? "";
  } catch {
    return "";
  }
}

/**
 * Midday on a day, in the trip's timezone, as an instant: when a spend added
 * from an earlier day's screen is said to have happened. Today's spends take
 * the moment they're logged instead.
 */
export function middayIn(day: IsoDate, timezone: string): string {
  let offset = "+00:00";
  try {
    const name = new Intl.DateTimeFormat("en-US", { timeZone: timezone, timeZoneName: "longOffset" })
      .formatToParts(new Date(`${day}T12:00:00Z`)).find((p) => p.type === "timeZoneName")?.value ?? "";
    const m = /GMT([+-]\d{2}):?(\d{2})?/.exec(name);
    if (m) offset = `${m[1]}:${m[2] ?? "00"}`;
  } catch { /* an unknown timezone: UTC, still the right day for most of the world */ }
  return `${day}T12:00:00${offset}`;
}

const SPLITWISE_PKG = "com.Splitwise.SplitwiseMobile";

/**
 * Splitwise, through an Android intent: the app if Chrome will hand over to
 * it, otherwise its Play Store page, which has an Open button when it's
 * installed. Untried on a real phone — like the ride links, a wrong guess
 * lands on the store, never on a blank page.
 */
export const SPLITWISE_URL = `intent:#Intent;package=${SPLITWISE_PKG};S.browser_fallback_url=${
  encodeURIComponent(`https://play.google.com/store/apps/details?id=${SPLITWISE_PKG}`)};end`;
