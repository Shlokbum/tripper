# ScenePoster

The top of a day: a flat scene of tonight's place with the place name set large over it.

**Provide:** tonight's place (which picks the scene and is the only thing set large), an optional *via* line for travel days, and a DayPager.

Nothing labels the place name. It was once headed "TONIGHT", which read as wrong on every day but today; which night of a stay it is belongs in the sheet, where the stay is.

The palette class sets eight role variables (`--p-sky` … `--p-ink`) from the `scene-*` tokens. Terrain markup only names roles (`s-light`, `s-land`, `s-water`, `s-ripple`), so every terrain works in every palette.

- Do break a two-word place name at its space ("Koh / Phangan", "Surat / Thani"); "Koh Phi Phi" breaks after "Phi". Never break inside a word.
- Do add the via line on a travel day: "from Koh Phi Phi, via Phuket and Bangkok".
- Don't put a shape behind the words in the top-left.
- Don't use gradients, shadows, photographs or pictures of things.
