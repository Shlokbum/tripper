"use client";

// A Share button: the phone's share sheet, or a copy where there's no sheet.
// The text is built on tap, so it's whatever the screen shows at that moment.
// Only a copy needs saying — the sheet is its own feedback.

import { useEffect, useRef, useState } from "react";
import { shareText } from "@/lib/share";
import { Icon } from "./Icons";

export function ShareButton({ text, className, label, size = 16 }: {
  text: () => string;
  className: string;
  /** What a screen reader hears: "Share this list", "Share Jay Fai". */
  label: string;
  size?: number;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);

  const onClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const body = text();
    if (!body) return;
    if (await shareText(body) === "copied") {
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <button type="button" className={className} onClick={onClick} aria-live="polite"
            aria-label={copied ? "Copied" : label}>
      <Icon name={copied ? "tick" : "share"} size={size} />{copied ? "Copied" : "Share"}
    </button>
  );
}
