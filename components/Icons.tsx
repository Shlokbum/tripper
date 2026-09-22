// Tripper's icon set. Copied from design/system/build.py (the Icons component);
// change it there first. Inline stroke SVG on a 24x24 grid, coloured by CSS.

import type { ReactNode } from "react";
import type { TransitMode } from "@/lib/types";

const ICONS = {
  ferry: [1.8, <><path d="M3 18c1.5 1.2 3 1.2 4.5 0s3-1.2 4.5 0 3 1.2 4.5 0 3-1.2 4.5 0"/><path d="M5 15l-1.2-4.5h16.4L19 15"/><path d="M12 10.5V4"/><path d="M9 7h6"/></>],
  flight: [1.8, <><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></>],
  bus: [1.8, <><rect x="4" y="3" width="16" height="15" rx="2"/><path d="M4 11h16"/><path d="M8 18v3"/><path d="M16 18v3"/></>],
  van: [1.8, <><path d="M2 15V7h12l5 5h3v3"/><path d="M2 15h20"/><circle cx="7" cy="16.5" r="1.8"/><circle cx="17" cy="16.5" r="1.8"/></>],
  taxi: [1.8, <><path d="M5 17h14v-5l-2-5H7l-2 5z"/><circle cx="8" cy="17" r="1.6"/><circle cx="16" cy="17" r="1.6"/><path d="M10 4h4"/></>],
  train: [1.8, <><rect x="6" y="3" width="12" height="14" rx="3"/><path d="M6 11h12"/><path d="M9 17l-2 4"/><path d="M15 17l2 4"/></>],
  directions: [2, <><path d="M3 11l18-8-8 18-2-8-8-2z"/></>],
  call: [2, <><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></>],
  map: [2, <><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></>],
  add: [2, <><path d="M12 5v14"/><path d="M5 12h14"/></>],
  bed: [2, <><path d="M3 18V8"/><path d="M3 13h18v5"/><path d="M21 13v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="1.6"/></>],
  rest: [2, <><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></>],
  note: [2, <><path d="M12 3v18"/><path d="M5 6h11l3 3-3 3H5z"/></>],
  prev: [2.2, <><path d="M15 6l-6 6 6 6"/></>],
  next: [2.2, <><path d="M9 6l6 6-6 6"/></>],
} satisfies Record<string, [number, ReactNode]>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 19 }: { name: IconName; size?: number }) {
  const [w, inner] = ICONS[name];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
         strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {inner}
    </svg>
  );
}

export const MODE_ICON: Record<TransitMode, IconName> = {
  Flight: "flight", Ferry: "ferry", Van: "van", Train: "train", Bus: "bus", Taxi: "taxi",
};
