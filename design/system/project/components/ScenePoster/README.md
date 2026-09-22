# ScenePoster

The top of a day: a flat scene of tonight's place with the place name set large over it.

**Provide:** a terrain (`island`, `coast` or `city`), a palette class (`dawn`, `day`, `dusk`, `night`), the kicker ("Tonight", "Tonight · 3 nights"), the place name, an optional *via* line for multi-city days, and a DayPager.

The palette class sets eight role variables (`--p-sky` … `--p-ink`) from the `scene-*` tokens and moves the sun or moon to where it sits at that hour. Terrain markup only ever names roles (`s-land`, `s-water`, `s-ripple`), so every terrain works in every palette.

- Do break a two-word place name at its space ("Koh / Phangan"); never inside a word.
- Do add the via line on a multi-city day: "from Koh Phi Phi, via Phuket and Bangkok".
- Don't put a shape behind the words in the top-left.
- Don't use gradients, shadows, photographs or pictures of things.
