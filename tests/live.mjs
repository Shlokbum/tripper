#!/usr/bin/env node
/**
 * Live checks against real infrastructure. Not part of the unit suite — these
 * hit Supabase, Google and the deployed app, so they need network and keys.
 *
 *   npm run test:live
 */
import { readFileSync } from "node:fs";

const env = {};
try {
  for (const line of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")) {
    const s = line.trim();
    if (!s || s.startsWith("#") || !s.includes("=")) continue;
    const [k, ...v] = s.split("=");
    env[k.trim()] = v.join("=").trim();
  }
} catch { /* fall back to process env */ }

const SUPA_URL = env.NEXT_PUBLIC_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPA_KEY = env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const LOCAL = "http://localhost:3000";
const PROD = process.env.PROD_URL || "https://tripper-sandy.vercel.app";

let pass = 0, fail = 0, skip = 0;
const results = [];

async function check(group, name, fn) {
  try {
    const note = await fn();
    pass++; results.push(["PASS", group, name, note ?? ""]);
  } catch (e) {
    if (e && e.skip) { skip++; results.push(["SKIP", group, name, e.message]); return; }
    fail++; results.push(["FAIL", group, name, e instanceof Error ? e.message : String(e)]);
  }
}
const skipIf = (cond, msg) => { if (cond) { const e = new Error(msg); e.skip = true; throw e; } };
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };

const sbHeaders = { apikey: SUPA_KEY, Authorization: `Bearer ${SUPA_KEY}` };

// ---------- a test user, for the Places routes ----------
// Every Places route answers only a signed-in user. Name a test account in
// .env.local — TRIPPER_TEST_EMAIL and TRIPPER_TEST_PASSWORD, never committed —
// and the Places checks sign in as it. Without one they're skipped, not failed.
const TEST_EMAIL = env.TRIPPER_TEST_EMAIL || process.env.TRIPPER_TEST_EMAIL;
const TEST_PASSWORD = env.TRIPPER_TEST_PASSWORD || process.env.TRIPPER_TEST_PASSWORD;
let TOKEN = null;
let noToken = "no test user: set TRIPPER_TEST_EMAIL and TRIPPER_TEST_PASSWORD in .env.local";
if (SUPA_URL && SUPA_KEY && TEST_EMAIL && TEST_PASSWORD) {
  try {
    const r = await fetch(`${SUPA_URL}/auth/v1/token?grant_type=password`, {
      method: "POST", headers: { apikey: SUPA_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD }),
    });
    const d = await r.json();
    if (r.ok && d.access_token) TOKEN = d.access_token;
    else noToken = `the test user couldn't sign in (HTTP ${r.status})`;
  } catch (e) { noToken = `the test user couldn't sign in: ${e.message}`; }
}

/** POST to a Places route as the test user. */
function places(base, route, body) {
  return fetch(`${base}/api/places/${route}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${TOKEN}` },
    body: JSON.stringify(body),
  });
}

/** POST to a Places route as nobody. */
function anonymous(base, route, body) {
  return fetch(`${base}/api/places/${route}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
}

// ---------- Supabase ----------
const COLUMNS = {
  trips: ["id","user_id","name","country_code","start_date","end_date","timezone","created_at",
          "origin_city","travellers"],
  segments: ["id","trip_id","kind","sort_order","place_name","hotel_name","hotel_place_id",
             "lat","lng","address_latin","address_local","confirmation_code","notes",
             "arrive_date","depart_date","from_place","to_place","travel_date","mode","is_booked",
             "leg_key","hop_order","carrier","reference","from_point","to_point",
             "depart_time","arrive_time","phone","booking_ref",
             "from_terminal","to_terminal","gate","seat","baggage","manage_url","operator_phone"],
  documents: ["id","user_id","trip_id","hop_id","kind","traveller","path","file_name","mime","size","created_at",
              "stay_id","label"],
  saved_places: ["id","user_id","trip_id","area","name","category","note","place_id",
                 "address_latin","lat","lng","visited_at","created_at","hours"],
  cash: ["id","user_id","trip_id","amount","currency","what","paid_by","for_whom","at","entered_at","created_at"],
};

for (const [table, cols] of Object.entries(COLUMNS)) {
  await check("supabase", `table "${table}" exists`, async () => {
    skipIf(!SUPA_URL, "no Supabase config");
    const r = await fetch(`${SUPA_URL}/rest/v1/${table}?select=id&limit=1`, { headers: sbHeaders });
    assert(r.ok, `HTTP ${r.status}`);
  });
  await check("supabase", `"${table}" has every expected column`, async () => {
    skipIf(!SUPA_URL, "no Supabase config");
    const missing = [];
    for (const c of cols) {
      const r = await fetch(`${SUPA_URL}/rest/v1/${table}?select=${c}&limit=1`, { headers: sbHeaders });
      if (!r.ok) missing.push(c);
    }
    assert(missing.length === 0, `missing: ${missing.join(", ")}`);
    return `${cols.length} columns`;
  });
}

await check("supabase", "RLS hides other users' trips from an anonymous key", async () => {
  skipIf(!SUPA_URL, "no Supabase config");
  const r = await fetch(`${SUPA_URL}/rest/v1/trips?select=*`, { headers: sbHeaders });
  assert(r.ok, `HTTP ${r.status}`);
  const rows = await r.json();
  assert(Array.isArray(rows) && rows.length === 0, `anonymous read returned ${rows.length} row(s) — RLS is not protecting data`);
  return "returns empty, not an error";
});

await check("supabase", "RLS rejects an anonymous insert", async () => {
  skipIf(!SUPA_URL, "no Supabase config");
  const r = await fetch(`${SUPA_URL}/rest/v1/trips`, {
    method: "POST",
    headers: { ...sbHeaders, "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify({ name: "rls-probe", country_code: "TH",
      start_date: "2026-01-01", end_date: "2026-01-02",
      user_id: "00000000-0000-0000-0000-000000000000" }),
  });
  assert(!r.ok, `insert succeeded (HTTP ${r.status}) — anyone could write to your tables`);
  return `rejected with HTTP ${r.status}`;
});

await check("supabase", "RLS hides every document from an anonymous key", async () => {
  skipIf(!SUPA_URL, "no Supabase config");
  const r = await fetch(`${SUPA_URL}/rest/v1/documents?select=*`, { headers: sbHeaders });
  assert(r.ok, `HTTP ${r.status} — has migration 0007 been run?`);
  const rows = await r.json();
  assert(rows.length === 0, `anonymous read returned ${rows.length} document(s)`);
  return "returns empty";
});

await check("supabase", "RLS hides every saved place from an anonymous key", async () => {
  skipIf(!SUPA_URL, "no Supabase config");
  const r = await fetch(`${SUPA_URL}/rest/v1/saved_places?select=*`, { headers: sbHeaders });
  assert(r.ok, `HTTP ${r.status} — has migration 0008 been run?`);
  const rows = await r.json();
  assert(rows.length === 0, `anonymous read returned ${rows.length} saved place(s)`);
  return "returns empty";
});

await check("supabase", "the documents bucket exists and rejects anonymous uploads", async () => {
  skipIf(!SUPA_URL, "no Supabase config");
  const r = await fetch(`${SUPA_URL}/storage/v1/object/documents/rls-probe/probe.txt`, {
    method: "POST", headers: { ...sbHeaders, "Content-Type": "text/plain" }, body: "probe",
  });
  const text = await r.text();
  assert(!/bucket not found/i.test(text), "no documents bucket — run migration 0007");
  assert(!r.ok, `anonymous upload succeeded (HTTP ${r.status}) — anyone could store files`);
  return `rejected with HTTP ${r.status}`;
});

await check("supabase", "the documents bucket is not public", async () => {
  skipIf(!SUPA_URL, "no Supabase config");
  const r = await fetch(`${SUPA_URL}/storage/v1/object/public/documents/anything`);
  assert(!r.ok, "public URLs work on the documents bucket — e-tickets would be readable by anyone with a link");
  return `public URL refused (HTTP ${r.status})`;
});

// The history (migration 0010) is the backup. The app's key must not be able
// to read it, add to it, or run a restore — a broken app mustn't reach it.
const hidden = (r, body) =>
  r.status === 401 || r.status === 403 || /permission denied/i.test(body);

await check("supabase", "the history is sealed from the app's key", async () => {
  skipIf(!SUPA_URL, "no Supabase config");
  const r = await fetch(`${SUPA_URL}/rest/v1/history?select=*&limit=1`, { headers: sbHeaders });
  const body = await r.text();
  assert(!r.ok, `anonymous read of history succeeded (HTTP ${r.status})`);
  assert(r.status !== 404, "no history table — run migration 0010");
  assert(hidden(r, body), `unexpected HTTP ${r.status}: ${body.slice(0, 120)}`);
  const w = await fetch(`${SUPA_URL}/rest/v1/history`, {
    method: "POST", headers: { ...sbHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({ table_name: "trips", op: "delete", row_id: "probe" }),
  });
  assert(!w.ok, `anonymous write to history succeeded (HTTP ${w.status})`);
  return `read ${r.status}, write ${w.status}`;
});

await check("supabase", "the app's key can't run a restore", async () => {
  skipIf(!SUPA_URL, "no Supabase config");
  const r = await fetch(`${SUPA_URL}/rest/v1/rpc/restore_row`, {
    method: "POST", headers: { ...sbHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({ history_id: 1 }),
  });
  assert(!r.ok, `anonymous restore ran (HTTP ${r.status})`);
  return `refused with HTTP ${r.status}`;
});

// ---------- Places, on both environments ----------
async function up(base) {
  try { const r = await fetch(base, { signal: AbortSignal.timeout(5000) }); return r.ok; }
  catch { return false; }
}
const localUp = await up(LOCAL);
const prodUp = await up(PROD);

for (const [label, base, isUp] of [["local", LOCAL, localUp], ["deployed", PROD, prodUp]]) {
  await check(label, "app responds", async () => {
    skipIf(!isUp, `${base} not reachable`);
    const r = await fetch(base);
    assert(r.ok, `HTTP ${r.status}`);
  });

  // Nobody signed in: every Places route turns them away, so a URL found in
  // the wild can't spend the allowance.
  for (const [route, body] of [
    ["autocomplete", { query: "Lub d Bangkok" }],
    ["details", { placeId: "ChIJ2-AxYT__VDARhn5CC0KKcRg" }],
    ["station", { lat: 13.7527, lng: 100.5048 }],
  ]) {
    await check(label, `${route} refuses anyone not signed in`, async () => {
      skipIf(!isUp, "app not reachable");
      const r = await anonymous(base, route, body);
      const d = await r.json();
      skipIf(d.configured === false, "no Places key on this environment");
      assert(r.status === 401, `expected 401, got ${r.status}`);
    });
  }

  const ready = () => { skipIf(!isUp, "app not reachable"); skipIf(!TOKEN, noToken); };

  await check(label, "Places key is configured", async () => {
    ready();
    const d = await (await places(base, "autocomplete", { query: "Lub d Bangkok", sessionToken: `live-${Date.now()}` })).json();
    assert(d.configured === true, "configured:false — GOOGLE_PLACES_API_KEY missing");
  });

  await check(label, "hotel search returns real results", async () => {
    ready();
    const d = await (await places(base, "autocomplete", { query: "Lub d Bangkok", bias: "Bangkok", sessionToken: `live-${Date.now()}` })).json();
    skipIf(!d.configured, "no Places key on this environment");
    assert(Array.isArray(d.suggestions) && d.suggestions.length > 0, "no suggestions returned");
    assert(d.suggestions.every((s) => s.placeId && s.name), "a suggestion is missing placeId or name");
    return `${d.suggestions.length} results`;
  });

  await check(label, "finds a property Google does not classify as lodging", async () => {
    ready();
    // Regression: the search was restricted to includedPrimaryTypes ["lodging"],
    // which silently hid guesthouses and villas — including one the owner was
    // actually booked into — and returned loose name matches instead.
    const d = await (await places(base, "autocomplete", { query: "Villa Archie", biasLat: 9.75, biasLng: 100.0136, sessionToken: `live-${Date.now()}` })).json();
    skipIf(!d.configured, "no Places key on this environment");
    const hit = d.suggestions.find((s) => /villa archie/i.test(s.name));
    assert(hit, `exact match missing; got: ${d.suggestions.map((s) => s.name).join(", ") || "nothing"}`);
    return hit.name;
  });

  await check(label, "coordinate bias keeps results near the destination", async () => {
    ready();
    const d = await (await places(base, "autocomplete", { query: "Sunset Hill", biasLat: 9.75, biasLng: 100.0136, sessionToken: `live-${Date.now()}` })).json();
    skipIf(!d.configured, "no Places key on this environment");
    assert(/phangan/i.test(d.suggestions[0]?.secondary ?? ""), `top hit is not on Koh Phangan: ${d.suggestions[0]?.secondary}`);
    return d.suggestions[0].name;
  });

  await check(label, "a too-short query returns nothing rather than erroring", async () => {
    ready();
    const r = await places(base, "autocomplete", { query: "a" });
    assert(r.ok, `HTTP ${r.status}`);
    const d = await r.json();
    assert(d.suggestions.length === 0, "returned results for a 1-character query");
  });

  await check(label, "details returns coordinates and both scripts", async () => {
    ready();
    const a = await (await places(base, "autocomplete", { query: "Lub d Bangkok Siam", sessionToken: `live-${Date.now()}` })).json();
    skipIf(!a.configured, "no Places key on this environment");
    skipIf(!a.suggestions?.length, "no suggestion to look up");
    const d = await (await places(base, "details", { placeId: a.suggestions[0].placeId, localLanguage: "th" })).json();
    assert(d.place, "no place returned");
    assert(typeof d.place.lat === "number" && typeof d.place.lng === "number", "coordinates missing");
    assert(d.place.addressLatin, "Latin address missing");
    assert(/[\u0E00-\u0E7F]/.test(d.place.addressLocal ?? ""), "local address contains no Thai characters");
    return `${d.place.lat.toFixed(3)}, ${d.place.lng.toFixed(3)}`;
  });

  await check(label, "details returns a phone number", async () => {
    ready();
    const d = await (await places(base, "details", { placeId: "ChIJ2-AxYT__VDARhn5CC0KKcRg", localLanguage: "th" })).json();
    skipIf(!d.configured, "no Places key on this environment");
    assert(d.place, "no place returned");
    // International form — a local-format number will not dial from a roaming handset.
    assert(/^\+\d/.test(d.place.phone ?? ""), `phone missing or not international: ${d.place.phone}`);
    return d.place.phone;
  });

  await check(label, "a saved place comes back with its opening hours", async () => {
    ready();
    const a = await (await places(base, "autocomplete", { query: "Grand Palace Bangkok", sessionToken: `live-${Date.now()}` })).json();
    skipIf(!a.configured, "no Places key on this environment");
    skipIf(!a.suggestions?.length, "no suggestion to look up");
    const d = await (await places(base, "details", { placeId: a.suggestions[0].placeId, for: "save" })).json();
    assert(d.place, "no place returned");
    assert(Array.isArray(d.place.hours?.periods) && d.place.hours.periods.length > 0, "no opening hours");
    assert(d.place.addressLocal === undefined && d.place.phone === undefined, "a save fetched hotel fields it doesn't use");
    return `${d.place.hours.periods.length} periods`;
  });

  await check(label, "a bad place id fails without crashing", async () => {
    ready();
    const r = await places(base, "details", { placeId: "definitely-not-a-place-id" });
    assert(r.status === 200, `expected a handled 200, got ${r.status}`);
    const d = await r.json();
    assert(!d.place, "returned a place for a bogus id");
  });

  await check(label, "details rejects a missing place id", async () => {
    ready();
    const r = await places(base, "details", {});
    assert(r.status === 400, `expected 400, got ${r.status}`);
  });
}

// ---------- Keeping Supabase awake ----------
await check("deployed", "the daily keep-alive reaches the database", async () => {
  skipIf(!prodUp, "deployed app not reachable");
  const r = await fetch(`${PROD}/api/keepalive`);
  skipIf(r.status === 401, "CRON_SECRET is set, so only Vercel's scheduler can call it");
  const d = await r.json();
  assert(r.ok && d.ok === true, `keep-alive failed: HTTP ${r.status} ${JSON.stringify(d)}`);
});

// ---------- PWA ----------
await check("deployed", "manifest is served and installable", async () => {
  skipIf(!prodUp, "deployed app not reachable");
  const r = await fetch(`${PROD}/manifest.json`);
  assert(r.ok, `HTTP ${r.status}`);
  const m = await r.json();
  assert(m.name && m.start_url && m.display === "standalone", "manifest missing install fields");
  assert(Array.isArray(m.icons) && m.icons.length > 0, "no icons declared");
  return m.name;
});

await check("deployed", "serves over HTTPS", async () => {
  skipIf(!prodUp, "deployed app not reachable");
  assert(PROD.startsWith("https://"), "not HTTPS — service workers and install need it");
});

await check("security", "the Places key is not exposed to the browser", async () => {
  skipIf(!prodUp, "deployed app not reachable");
  // The Maps key is public by design (ADR 0005) and is allowed through. Any
  // other Google key in the bundle fails, whether or not we hold the Places
  // key locally to compare. Keys are never printed.
  const mapsKey = env.NEXT_PUBLIC_GOOGLE_MAPS_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY;
  const placesKey = env.GOOGLE_PLACES_API_KEY || process.env.GOOGLE_PLACES_API_KEY;
  const html = await (await fetch(PROD)).text();
  const chunks = [...new Set(html.match(/\/_next\/static\/chunks\/[^"]*\.js/g) ?? [])].slice(0, 25);
  let maps = false;
  for (const c of [null, ...chunks]) {
    const body = c ? await (await fetch(PROD + c)).text() : html;
    const where = c ?? "the page HTML";
    assert(!placesKey || !body.includes(placesKey), `the Places key appears in ${where}`);
    for (const k of body.match(/AIza[0-9A-Za-z_\-]{30,}/g) ?? []) {
      assert(mapsKey && k === mapsKey, `a Google key other than the Maps key appears in ${where}`);
      maps = true;
    }
  }
  return `scanned ${chunks.length + 1} files${maps ? "; only the Maps key, which is public" : ""}`;
});

// ---------- report ----------
const width = Math.max(...results.map(r => r[2].length)) + 2;
let group = "";
for (const [status, g, name, note] of results) {
  if (g !== group) { group = g; console.log(`\n  ${g.toUpperCase()}`); }
  const mark = status === "PASS" ? "  ok  " : status === "SKIP" ? " skip " : " FAIL ";
  console.log(`${mark} ${name.padEnd(width)} ${note}`);
}
console.log(`\n  ${pass} passed, ${fail} failed, ${skip} skipped\n`);
process.exit(fail > 0 ? 1 : 0);
