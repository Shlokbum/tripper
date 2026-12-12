// The Tripper launch video: 36 seconds, one trip, eight beats.
//
// Every screen is the real app (public/frames, from capture.mjs). This file
// only frames them: a phone, a caption, a tap, a move between screens. Two
// shapes from one timeline — Desktop 16:9 with the caption beside the phone,
// Mobile 4:5 with the caption above and the phone panned to what matters.

import React from "react";
import {
  AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig,
} from "remotion";
import { loadFont as loadUnbounded } from "@remotion/google-fonts/Unbounded";
import { loadFont as loadFigtree } from "@remotion/google-fonts/Figtree";

const { fontFamily: DISPLAY } = loadUnbounded("normal", { weights: ["700", "800"] });
const { fontFamily: TEXT } = loadFigtree("normal", { weights: ["500", "600", "700"] });

export const FPS = 30;
const s = (sec: number) => Math.round(sec * FPS);

const C = {
  ink: "#102529", muted: "#4B5F63", brand: "#0F5961", brandSoft: "#E3F0EF",
  ground1: "#EAF3F1", ground2: "#F8F4EC", night: "#1D2346", nightInk: "#F5EFE0", sun: "#F2C14E",
};

/* ---------- the timeline ---------- */

type Enter = "fade" | "left" | "up" | "cut";
interface Screen {
  src: string;
  /** Seconds into the beat. */
  at: number;
  enter?: Enter;
  /** Mobile only: which part of the phone to show, 0 the top, 1 the bottom. */
  focus?: number;
  /** A tap on this screen, in phone points (390 × 844), this many seconds in. */
  tap?: { x: number; y: number; at: number };
}
interface Beat {
  caption: string;
  from: number;
  to: number;
  screens: Screen[];
  offline?: boolean;
}

const BEATS: Beat[] = [
  { caption: "Trip apps help you plan. This one’s for when you’re there.", from: 0, to: 3,
    screens: [{ src: "01-koh-phangan", at: 0, enter: "cut", focus: 0 }] },
  { caption: "One screen per day. It opens on today.", from: 3, to: 8,
    screens: ["02-surat-thani", "01-koh-phangan", "04-phuket", "05-phi-phi", "06-pattaya", "07-bangkok"]
      .map((src, i) => ({ src, at: i * 0.8, enter: (i ? "left" : "fade") as Enter, focus: 0 })) },
  { caption: "Tonight’s hotel, one tap from a ride.", from: 8, to: 12,
    screens: [
      { src: "08-stay", at: 0, enter: "up", focus: 0.25, tap: { x: 195, y: 373, at: 1.6 } },
      { src: "09-go-sheet", at: 2.0, enter: "fade", focus: 1 },
    ] },
  { caption: "Your saves on a map: what’s open, what’s walkable.", from: 12, to: 18,
    screens: [
      { src: "13-bangkok-list", at: 0, enter: "fade", focus: 0.15, tap: { x: 282, y: 31, at: 1.3 } },
      { src: "14-bangkok-map", at: 1.7, enter: "fade", focus: 0.35, tap: { x: 135, y: 442, at: 3.0 } },
      { src: "15-map-card", at: 3.4, enter: "fade", focus: 1 },
    ] },
  { caption: "At the desk, everything in one swipe.", from: 18, to: 23,
    screens: [
      { src: "16-tickets", at: 0, enter: "fade", focus: 0.1 },
      { src: "17-desk", at: 1.2, enter: "up", focus: 0.1, tap: { x: 308, y: 49, at: 2.2 } },
      { src: "18-show-1", at: 2.6, enter: "fade", focus: 0.55, tap: { x: 195, y: 795, at: 3.7 } },
      { src: "19-show-2", at: 4.0, enter: "left", focus: 0.55 },
    ] },
  { caption: "Cash in two taps. One Splitwise entry.", from: 23, to: 29,
    screens: [
      { src: "10-cash-row", at: 0, enter: "fade", focus: 0.75, tap: { x: 335, y: 732, at: 1.1 } },
      { src: "11-cash-sheet", at: 1.5, enter: "up", focus: 1, tap: { x: 195, y: 794, at: 3.0 } },
      { src: "12-cash-screen", at: 3.4, enter: "fade", focus: 0.1 },
    ] },
  { caption: "Works with no signal.", from: 29, to: 32, offline: true,
    screens: [{ src: "07-bangkok", at: 0, enter: "fade", focus: 0 }] },
];
const END_FROM = 32;
export const DURATION = s(36);

/* ---------- pieces ---------- */

const ease = Easing.bezier(0.22, 1, 0.36, 1);

function ScreenStack({ beat, local }: { beat: Beat; local: number }) {
  const shown = beat.screens.filter((sc) => local >= s(sc.at));
  return (
    <>
      {beat.screens.map((sc, i) => {
        const t = local - s(sc.at);
        if (t < 0) return null;
        const next = beat.screens[i + 1];
        const tNext = next ? local - s(next.at) : -1;
        // Pushed out when the next screen swipes in from the right.
        const pushed = next?.enter === "left" && tNext >= 0
          ? interpolate(tNext, [0, 14], [0, -100], { extrapolateRight: "clamp", easing: ease }) : 0;
        if (next && tNext > 16 && shown.length > i + 1) return null;
        const p = sc.enter === "cut" ? 1 : interpolate(t, [0, 14], [0, 1], { extrapolateRight: "clamp", easing: ease });
        const style: React.CSSProperties = { position: "absolute", inset: 0 };
        if (sc.enter === "fade") style.opacity = p;
        if (sc.enter === "left") style.transform = `translateX(${(1 - p) * 100}%)`;
        if (sc.enter === "up") { style.transform = `translateY(${(1 - p) * 18}%)`; style.opacity = p; }
        if (pushed) style.transform = `translateX(${pushed}%)`;
        return (
          <div key={sc.src + i} style={style}>
            <Img src={staticFile(`frames/${sc.src}.png`)} style={{ width: "100%", height: "100%", display: "block" }} />
            {sc.tap && <Tap {...sc.tap} t={local - s(sc.tap.at)} />}
          </div>
        );
      })}
      {beat.offline && <NoSignal t={local} />}
    </>
  );
}

/** A finger's press: a ring that grows and fades, where the button is. */
function Tap({ x, y, t }: { x: number; y: number; t: number }) {
  if (t < 0 || t > 16) return null;
  const r = interpolate(t, [0, 16], [10, 34]);
  const o = interpolate(t, [0, 3, 16], [0, 0.9, 0]);
  return (
    <div style={{
      position: "absolute", left: `${(x / 390) * 100}%`, top: `${(y / 844) * 100}%`,
      width: `calc(var(--u) * ${r * 2}px)`, height: `calc(var(--u) * ${r * 2}px)`, transform: "translate(-50%, -50%)",
      borderRadius: "50%", border: `calc(var(--u) * 3px) solid ${C.brand}`, background: "rgba(15,89,97,.22)", opacity: o,
    }} />
  );
}

function NoSignal({ t }: { t: number }) {
  const y = interpolate(t, [8, 22], [-120, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  return (
    <div style={{
      position: "absolute", left: "50%", top: "3.2%", transform: `translate(-50%, ${y}%)`,
      display: "flex", alignItems: "center", gap: "calc(var(--u) * 6px)",
      padding: "calc(var(--u) * 7px) calc(var(--u) * 14px)", borderRadius: 999,
      background: C.ink, color: "#fff", font: `700 calc(var(--u) * 14px) ${TEXT}`, whiteSpace: "nowrap",
      boxShadow: "0 10px 30px rgba(16,37,41,.35)", opacity: t < 8 ? 0 : 1,
    }}>
      <svg style={{ width: "calc(var(--u) * 15px)", height: "calc(var(--u) * 15px)" }} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
      </svg>
      No signal · still works
    </div>
  );
}

/** The phone: a bezel around the 1170 × 2532 screen. `width` in px. */
function Phone({ width, children }: { width: number; children: React.ReactNode }) {
  const h = width * (844 / 390);
  const pad = width * 0.028;
  return (
    <div style={{
      width: width + pad * 2, height: h + pad * 2, padding: pad, borderRadius: width * 0.16,
      background: "#0E1B1E", boxShadow: "0 40px 90px -30px rgba(16,37,41,.55), 0 0 0 2px #24363A inset",
    }}>
      <div style={{ position: "relative", width, height: h, borderRadius: width * 0.13, overflow: "hidden", background: "#fff",
                    ["--u" as string]: `${width / 390}` } as React.CSSProperties}>
        {children}
      </div>
    </div>
  );
}

function Caption({ text, t, size, width, align = "left" }: {
  text: string; t: number; size: number; width: number; align?: "left" | "center";
}) {
  const p = interpolate(t, [0, 16], [0, 1], { extrapolateRight: "clamp", easing: ease });
  return (
    <div style={{
      width, font: `800 ${size}px/1.1 ${DISPLAY}`, letterSpacing: "-0.015em", color: C.ink,
      opacity: p, transform: `translateY(${(1 - p) * 30}px)`, textAlign: align, textWrap: "balance",
    }}>{text}</div>
  );
}

function Ground({ night }: { night: number }) {
  return (
    <AbsoluteFill style={{ background: `linear-gradient(150deg, ${C.ground1}, ${C.ground2})` }}>
      <AbsoluteFill style={{ background: C.night, opacity: night }} />
    </AbsoluteFill>
  );
}

function EndCard({ t, wide }: { t: number; wide: boolean }) {
  const { fps } = useVideoConfig();
  const rise = spring({ frame: t, fps, config: { damping: 18 } });
  const word = interpolate(t, [10, 30], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: wide ? 28 : 34 }}>
      <div style={{
        width: wide ? 120 : 150, height: wide ? 120 : 150, borderRadius: "50%", background: C.sun,
        transform: `translateY(${(1 - rise) * 160}px)`, opacity: rise, boxShadow: `0 0 120px ${C.sun}66`,
      }} />
      <div style={{ font: `800 ${wide ? 150 : 170}px/1 ${DISPLAY}`, color: C.nightInk, letterSpacing: "-0.03em",
                    opacity: word, transform: `translateY(${(1 - word) * 24}px)` }}>Tripper</div>
      <div style={{ font: `500 ${wide ? 40 : 44}px/1.35 ${TEXT}`, color: C.nightInk, opacity: word * 0.85,
                    textAlign: "center", maxWidth: wide ? 1400 : 900 }}>
        A phone-first trip app<br />Next.js · Supabase · Claude Code
      </div>
    </AbsoluteFill>
  );
}

/* ---------- the two shapes ---------- */

function useBeat() {
  const f = useCurrentFrame();
  const beat = BEATS.find((b) => f >= s(b.from) && f < s(b.to));
  return { f, beat, local: beat ? f - s(beat.from) : 0 };
}

/** Mobile pans the phone to each screen's focus, easing between them. */
function focusAt(beat: Beat, local: number): number {
  let y = beat.screens[0].focus ?? 0;
  for (const sc of beat.screens) {
    const t = local - s(sc.at);
    if (t < 0) break;
    const target = sc.focus ?? y;
    y = interpolate(t, [0, 18], [y, target], { extrapolateRight: "clamp", easing: ease });
  }
  return y;
}

export const Desktop: React.FC = () => {
  const { f, beat, local } = useBeat();
  const endT = f - s(END_FROM);
  const night = interpolate(endT, [0, 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const enter = interpolate(f, [0, 24], [0, 1], { extrapolateRight: "clamp", easing: ease });
  const leave = interpolate(endT, [0, 12], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ fontFamily: TEXT }}>
      <Ground night={night} />
      {beat && (
        <>
          <div style={{ position: "absolute", left: 140, top: 96, font: `800 40px ${DISPLAY}`, color: C.brand }}>Tripper</div>
          <div style={{ position: "absolute", left: 140, top: "50%", transform: "translateY(-50%)" }}>
            <Caption key={beat.caption} text={beat.caption} t={local} size={84} width={900} />
          </div>
          <div style={{ position: "absolute", right: 250, top: 70, opacity: enter * leave,
                        transform: `translateY(${(1 - enter) * 120}px)` }}>
            <Phone width={432}><ScreenStack beat={beat} local={local} /></Phone>
          </div>
        </>
      )}
      {endT >= 0 && <EndCard t={endT} wide />}
    </AbsoluteFill>
  );
};

export const Mobile: React.FC = () => {
  const { f, beat, local } = useBeat();
  const endT = f - s(END_FROM);
  const night = interpolate(endT, [0, 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const enter = interpolate(f, [0, 24], [0, 1], { extrapolateRight: "clamp", easing: ease });
  const W = 760;                          // phone width: big enough to read on a phone
  const H = W * (844 / 390) + W * 0.056;  // with its bezel
  const windowTop = 420;
  const windowH = 1350 - windowTop;
  const y = beat ? focusAt(beat, local) : 0;
  const shift = -y * (H - windowH + 60);
  return (
    <AbsoluteFill style={{ fontFamily: TEXT }}>
      <Ground night={night} />
      {beat && (
        <>
          <div style={{ position: "absolute", left: 70, right: 70, top: 80 }}>
            <Caption key={beat.caption} text={beat.caption} t={local} size={70} width={940} />
          </div>
          <div style={{ position: "absolute", left: 0, right: 0, top: windowTop, bottom: 0, overflow: "hidden",
                        WebkitMaskImage: "linear-gradient(to bottom, transparent 0, #000 40px, #000 calc(100% - 50px), transparent 100%)" }}>
            <div style={{ position: "absolute", left: (1080 - W - W * 0.056) / 2, top: 40 + shift,
                          transform: `translateY(${(1 - enter) * 200}px)`, opacity: enter }}>
              <Phone width={W}><ScreenStack beat={beat} local={local} /></Phone>
            </div>
          </div>
        </>
      )}
      {endT >= 0 && <EndCard t={endT} wide={false} />}
    </AbsoluteFill>
  );
};
