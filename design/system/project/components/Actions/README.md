# Actions

The three things you do with a stay: open it in Maps, call it, message or call it on WhatsApp.

**Provide:** a Google Maps place link using the place id (`/maps/search/?api=1&query=…&query_place_id=…`), a `tel:` link in international form, and a `https://wa.me/<digits>` link from the same number.

- Map is the one primary action — filled `brand`. Directions are one tap away on the Maps place page, so there is no separate Go button: a bare `/maps/dir/` link hung on Android instead of routing.
- WhatsApp is labelled "WA" beside its icon, to keep the row even; its `aria-label` says "WhatsApp".
- Call and WhatsApp are `brand-soft`. Both need the phone number; with no number, Map fills the row alone.
- WhatsApp needs the country code. A local number starting with 0 gets the trip country's code (66 for Thailand).
- Don't rebuild maps, directions or messaging in the app — these links hand off to Maps, the dialler and WhatsApp.
