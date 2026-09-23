"use client";

// Getting to a place — design/system GoSheet.
//
// The Map button used to be a link straight to Maps. It still can be, in one
// more tap, but at a pier the real question is whether you're walking or
// getting a car, and that answer lives here.
//
// Nothing closes the sheet on its way out to an app: closing goes through
// history, and racing history against a navigation is how you lose both.

import { useEffect } from "react";
import { canRide, mapsHref, ridesFor, type Destination } from "@/lib/rides";
import { CopyLine } from "./Copy";
import { Icon } from "./Icons";

export default function GoSheet({ dest, countryCode, onClose }: {
  dest: Destination;
  countryCode?: string;
  onClose: () => void;
}) {
  // A ride needs coordinates; a place saved as a name gets Maps alone.
  const apps = canRide(dest) ? ridesFor(countryCode) : [];
  const address = dest.address?.trim();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="tp-scrim" role="dialog" aria-modal="true"
         aria-label={`Getting to ${dest.name}`} onClick={onClose}>
      <div className="tp-go" onClick={(e) => e.stopPropagation()}>
        <div className="tp-grab" aria-hidden="true" />

        <div className="tp-lines">
          <span className="tp-go-name">{dest.name}</span>
          {address && <span className="tp-meta">{address}</span>}
        </div>

        <a className="tp-act primary" href={mapsHref(dest)} target="_blank" rel="noreferrer">
          <Icon name="map" size={17} />Google Maps
        </a>

        {apps.length > 0 && (
          <div className="tp-go-apps">
            {apps.map((a) => (
              <a key={a.key} className="tp-act" href={a.url(dest)}>
                <Icon name="taxi" size={17} />{a.label}
              </a>
            ))}
          </div>
        )}

        {/* The floor: whatever the apps do, the address can always be handed over. */}
        {address && <CopyLine value={address} what="address" />}
      </div>
    </div>
  );
}
