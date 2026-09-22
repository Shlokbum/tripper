# Actions

The three things you do with a place: go there, call it, see it on a map.

**Provide:** a Google Maps directions link (`/maps/dir/?api=1&destination=…`, coordinates first), a `tel:` link in international form, and a Google Maps place link using the place id.

- Go is the one primary action — filled `brand`. Call and Map are `brand-soft`.
- Leave out Call when there's no number; the other two stay the same width.
- Don't rebuild maps or directions in the app — these links hand off to Maps and the dialler.
