# Tripper design system

The rules every Tripper screen follows. Published as a browsable reference at
https://claude.ai/artifact/9dPuhrPLP5oHezivzcDGBZ — these files are its source.

- `project/README.md` — the brand book: the five ideas, day-screen anatomy,
  transit states, scenes, type, space, content. **Read this first.**
- `project/tokens.json` — every colour, type style, space, radius and size.
- `project/scenes.json` — every poster scene: terrain shapes, palettes, and which
  place gets which. The app reads this file too.
- `project/components/*/README.md` — what each component is for and what it needs.
- `project/components/bundle.css` — the reference CSS, built from tokens.

## Changing it

Tokens and the brand book are edited by hand. Components are generated:

```bash
python3 design/system/build.py
```

Edit the component markup and CSS in `build.py`, never the generated files, then
republish the `project/` folder to the artifact. Change the system first and the
app second, so the two never disagree.
