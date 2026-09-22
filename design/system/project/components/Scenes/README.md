# Scenes

Every place has **one scene** — a terrain drawn in a palette — and keeps it on every day it appears. Koh Phangan is coral dawn over two hills on both of its days; Bangkok is the night skyline on all three of its. Paging from day to day, the colour changes exactly when the place does.

Scenes live in `scenes.json`, which both this system and the app read: shapes for each terrain, the palette each place uses, and the fallback.

| Place | Terrain | Palette |
| --- | --- | --- |
| Surat Thani | river | twilight |
| Koh Phangan | island | dawn |
| Phuket | bay | day |
| Koh Phi Phi | karst | lagoon |
| Pattaya | coast | dusk |
| Bangkok | city | night |
| Bangalore | garden | day |
| Koh Samui | island | day |
| Koh Tao | island | lagoon |
| Koh Lanta | bay | dusk |
| Krabi | karst | dusk |
| Hua Hin | coast | day |
| Chiang Mai | garden | dawn |
| Chiang Rai | garden | twilight |
| Ayutthaya | river | dusk |
| Kanchanaburi | river | day |

A place that isn't listed gets `island` if its name starts with "Koh" or "Ko", otherwise `city`, and a palette chosen from its name — so it's still the same every time.

| Terrain | What it is |
| --- | --- |
| island | A green island rising out of the sea: two overlapping hills. |
| city | A big city on a river: a skyline with one rounded spire and lit windows. |
| coast | A resort seafront: a low sun behind a row of hotel blocks. |
| river | A river town at evening: a low far bank of trees and roofs, lamps reflected in the water. |
| bay | A beach bay held between two headlands, with a strip of sand in front. |
| karst | Limestone pillars standing straight out of a lagoon. |
| garden | A green city: low buildings among big round trees, and a lake. |

- Do keep a new terrain to about a dozen plain shapes, horizon near 288px, top-left clear for the words.
- Do give neighbouring places on a route different palettes, so moving on is visible.
- Don't give a terrain its own colours — it only names roles.
- Don't change a place's scene by time of day.
