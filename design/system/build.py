"""Generate Tripper's component previews, READMEs and bundle.css from one source."""
import pathlib, json, re as _re

ROOT = pathlib.Path(__file__).resolve().parent / "project"
COMP = ROOT / "components"
SCENES = json.loads((ROOT / "scenes.json").read_text())
ROLES = ["sky", "light", "land", "land-near", "water", "ripple", "glow", "ink"]

# ---------------------------------------------------------------- styles
CSS = r"""
/* Tripper components. Every value is a token from tokens.json. */
.tp-root{font-family:var(--font-text);color:var(--ink);}
.tp-root *{box-sizing:border-box;}
.tp-root :focus-visible{outline:2px solid var(--brand);outline-offset:2px;}

/* ---- poster: a terrain drawn in a palette ---- */
.tp-poster{position:relative;height:var(--size-poster);overflow:hidden;overflow:clip;background:var(--p-sky);color:var(--p-ink);}
.tp-poster :focus-visible{outline-color:currentColor;}
@@PALETTES@@
.tp-poster .s{position:absolute;}
.s-light{background:var(--p-light);} .s-land{background:var(--p-land);} .s-land-near{background:var(--p-land-near);}
.s-water{left:0;right:0;bottom:0;background:var(--p-water);}
.s-ripple{background:var(--p-ripple);} .s-glow{background:var(--p-glow);}
.tp-words{position:absolute;left:var(--space-22);right:var(--space-22);top:84px;display:flex;flex-direction:column;gap:var(--space-6);}
.tp-date{font-size:12px;line-height:16px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;}
.tp-place{margin:0;font-family:var(--font-display);font-size:54px;line-height:.95;font-weight:800;letter-spacing:-.02em;}
.tp-via{font-size:14px;line-height:20px;font-weight:600;}

/* ---- day pager ---- */
.tp-pager{position:absolute;left:14px;right:14px;top:14px;display:flex;align-items:center;justify-content:space-between;gap:var(--space-8);}
.tp-pager-btn{width:var(--size-touch);height:var(--size-touch);border-radius:var(--radius-circle);border:0;padding:0;display:flex;align-items:center;justify-content:center;background:var(--p-btn);color:inherit;text-decoration:none;cursor:pointer;}
.tp-pager-btn[disabled]{opacity:.4;cursor:default;}
.tp-pager-mid{display:flex;flex-direction:column;align-items:center;gap:var(--space-6);}
.tp-pager-cap{font-size:13px;line-height:18px;font-weight:700;}
.tp-dots{display:flex;gap:var(--space-4);align-items:center;}
.tp-dot{width:6px;height:6px;border-radius:var(--radius-dot);background:currentColor;opacity:.2;}
.tp-dot.past{opacity:.45;} .tp-dot.today{width:18px;opacity:1;}

/* ---- sheet ---- */
.tp-sheet{position:relative;margin-top:calc(var(--space-24) * -1);background:var(--surface);border-radius:var(--radius-sheet) var(--radius-sheet) 0 0;padding:var(--space-12) var(--space-20) 18px;display:flex;flex-direction:column;gap:var(--space-14);}
.tp-grab{align-self:center;width:40px;height:4px;border-radius:2px;background:var(--line);}
.tp-label{font-size:12px;line-height:16px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--ink-muted);}
.tp-label-row{display:flex;justify-content:space-between;align-items:baseline;}
.tp-count{font-size:12px;line-height:16px;font-weight:600;color:var(--ink-muted);}
.tp-rule{height:1px;background:var(--line);margin:2px 0;}

/* ---- stub, prompt, calm ---- */
.tp-stub,.tp-prompt{display:flex;align-items:center;gap:var(--space-12);width:100%;text-align:left;padding:var(--space-12) var(--space-14);border-radius:var(--radius-md);color:var(--ink);font:inherit;cursor:pointer;}
.tp-stub{background:var(--surface-sunk);border:1px solid var(--line);}
.tp-prompt{background:transparent;border:1.5px dashed var(--line-dashed);}
.tp-well{flex-shrink:0;width:var(--size-well);height:var(--size-well);border-radius:var(--radius-circle);background:var(--surface);color:var(--brand);display:flex;align-items:center;justify-content:center;}
.tp-prompt .tp-well{background:var(--surface-sunk);color:var(--ink-muted);}
/* A name with no spaces — a file, a long hotel — breaks rather than pushing
   out of its card. Inherited, so it covers every line inside. */
.tp-lines{display:flex;flex-direction:column;gap:2px;flex-grow:1;min-width:0;overflow-wrap:anywhere;}
.tp-item{font-size:15px;line-height:20px;font-weight:700;}
.tp-meta{font-size:13px;line-height:18px;color:var(--ink-muted);}
.tp-calm{display:flex;align-items:center;gap:var(--space-12);padding:var(--space-12) var(--space-14);border-radius:var(--radius-md);background:var(--calm);}

/* ---- chip ---- */
.tp-chip{flex-shrink:0;display:inline-block;font-size:12px;line-height:16px;font-weight:700;padding:5px 10px;border-radius:var(--radius-pill);background:var(--chip);color:var(--on-chip);}
.tp-chip.brand{background:var(--brand-soft);color:var(--brand);}

/* ---- ticket: a hop with details ---- */
.tp-ticket{position:relative;background:var(--surface-sunk);border:1px solid var(--line);border-radius:var(--radius-md);display:flex;flex-direction:column;}
.tp-ticket-top{padding:var(--space-12) var(--space-14) var(--space-14);display:flex;flex-direction:column;gap:10px;}
.tp-ticket-head{display:flex;justify-content:space-between;align-items:center;gap:10px;}
.tp-ticket-mode{display:flex;align-items:center;gap:10px;font-size:15px;line-height:20px;font-weight:700;}
.tp-ticket-no{font-size:13px;line-height:18px;font-weight:700;color:var(--brand);}
.tp-ends{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:end;gap:10px;}
.tp-end{display:flex;flex-direction:column;gap:2px;} .tp-end.to{align-items:flex-end;}
.tp-endpoint{font-family:var(--font-display);font-size:18px;line-height:1.2;font-weight:700;}
.tp-dash{width:44px;margin-bottom:20px;border-top:2px dashed var(--line-dashed);}
/* Stacked ends: departure above arrival, each with its time on the right.
   Always on the hero ticket; on a small ticket when the names are too long to share a line. */
.tp-stops{display:flex;flex-direction:column;}
.tp-stop{display:flex;align-items:baseline;justify-content:space-between;gap:var(--space-12);}
.tp-stop .tp-lines{min-width:0;}
.tp-stop .tp-endpoint{overflow-wrap:anywhere;}
.tp-time{flex-shrink:0;font-family:var(--font-display);font-size:18px;line-height:1.2;font-weight:700;}
.tp-stop-link{height:14px;margin:4px 0 4px 10px;border-left:2px dashed var(--line-dashed);}
.tp-perf{position:relative;margin:0 var(--space-14);border-top:2px dashed var(--line-dashed);}
.tp-perf::before,.tp-perf::after{content:"";position:absolute;top:-9px;width:16px;height:16px;border-radius:var(--radius-circle);background:var(--surface);}
.tp-perf::before{left:-23px;} .tp-perf::after{right:-23px;}
.tp-ticket-foot{padding:11px var(--space-14) var(--space-12);display:flex;justify-content:space-between;align-items:center;font-size:13px;line-height:18px;}
.tp-ticket-foot>span{color:var(--ink-muted);} .tp-ticket-foot b{letter-spacing:.06em;}
.tp-ref{display:flex;align-items:center;gap:var(--space-8);}
/* A tappable ticket: one hit area under the whole card, so the copy button
   beside the reference is the only other thing a tap can land on. */
.tp-ticket-hit{position:absolute;inset:0;z-index:0;border:0;padding:0;background:transparent;border-radius:inherit;cursor:pointer;}
.tp-ticket .tp-copy{position:relative;z-index:1;}
.tp-ticket.tap>*{pointer-events:none;}
.tp-ticket.tap .tp-ticket-hit,.tp-ticket.tap .tp-ref,.tp-ticket.tap .tp-copy{pointer-events:auto;}
.tp-copy{flex-shrink:0;border:0;padding:0;background:transparent;color:var(--brand);cursor:pointer;display:flex;align-items:center;justify-content:center;}
.tp-copy.icon{position:relative;width:30px;height:30px;margin:-6px -6px -6px 0;border-radius:var(--radius-circle);}
.tp-copy.icon::after{content:"";position:absolute;inset:-7px;}

/* ---- saved places: what you want to do in a place ---- */
.tp-saves{display:flex;flex-direction:column;gap:var(--space-8);}
.tp-filters{display:flex;gap:var(--space-8);overflow-x:auto;scrollbar-width:none;margin:0 calc(-1 * var(--space-20));padding:0 var(--space-20);}
.tp-filters::-webkit-scrollbar{display:none;}
.tp-filter{flex-shrink:0;display:inline-flex;align-items:center;gap:var(--space-6);min-height:36px;padding:0 var(--space-12);border-radius:var(--radius-pill);border:1px solid var(--line);background:var(--surface);color:var(--ink-muted);font:700 13px/16px var(--font-text);white-space:nowrap;cursor:pointer;}
.tp-filter b{font-weight:600;opacity:.7;}
.tp-filter[aria-pressed="true"]{border-color:var(--brand);background:var(--brand-soft);color:var(--brand);}
.tp-listbar{display:flex;align-items:center;gap:var(--space-8);}
.tp-listbar .tp-filters{flex:1;min-width:0;margin-left:0;padding-left:var(--space-8);border-left:1px solid var(--line);}
.tp-share{flex-shrink:0;display:inline-flex;align-items:center;gap:var(--space-6);min-height:36px;padding:0 var(--space-14) 0 var(--space-12);border:0;border-radius:var(--radius-pill);background:var(--brand-soft);color:var(--brand);font:700 13px/16px var(--font-text);cursor:pointer;}
.tp-save{position:relative;display:flex;flex-direction:column;border-radius:var(--radius-md);background:var(--surface-sunk);border:1px solid var(--line);}
.tp-save-top{display:flex;align-items:center;gap:var(--space-12);padding:var(--space-12) var(--space-14);}
.tp-save-hit{position:absolute;inset:0;z-index:0;border:0;padding:0;background:transparent;border-radius:inherit;cursor:pointer;}
/* A control on the row has to out-stack the hit area as well as take its
   pointer events: an absolutely positioned hit button paints over static
   siblings, and hit-testing finds whatever is on top. */
.tp-save .tp-act{position:relative;z-index:1;}
.tp-save>*{pointer-events:none;}
.tp-save .tp-save-hit,.tp-save .tp-act{pointer-events:auto;}
.tp-save .tp-lines{gap:3px;}
/* Two lines on the row; a longer note waits in the open state. */
.tp-save .tp-meta{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}
/* On the row, Map is icon only, so the note keeps the width. */
.tp-save-top>.tp-act{min-height:0;width:38px;height:38px;flex-shrink:0;padding:0;border-radius:var(--radius-circle);}
.tp-save-acts .tp-act{width:auto;padding:0 var(--space-14);min-height:38px;font-size:13px;}
.tp-save-more{display:flex;flex-direction:column;gap:var(--space-12);padding:0 var(--space-14) var(--space-14);}
.tp-save-note{margin:0;font-size:14px;line-height:1.45;white-space:pre-line;}
.tp-save-acts{display:flex;gap:var(--space-8);}
/* Been there: the same row, stepped back so what's left to do reads first. */
.tp-save.been{background:transparent;}
.tp-save.been .tp-item{color:var(--ink-muted);}
.tp-save.been .tp-well{background:var(--surface-sunk);color:var(--ink-muted);}
/* A strip of the place's own scene, above its list. Scene only, never the name. */
.tp-band{position:relative;height:140px;overflow:hidden;overflow:clip;}
.tp-band .tp-poster{position:absolute;left:0;right:0;top:-150px;}

/* ---- the map of a place's saves ---- */
/* List | Map, in the header. A view of the same screen, not a new one. */
.tp-seg{flex-shrink:0;display:flex;gap:2px;padding:3px;border:1px solid var(--line);border-radius:var(--radius-pill);background:var(--surface);}
.tp-seg button{min-height:0;display:flex;align-items:center;justify-content:center;gap:5px;height:34px;padding:0 var(--space-12);border:0;border-radius:var(--radius-pill);background:transparent;color:var(--ink-muted);font:700 13px/16px var(--font-text);cursor:pointer;}
.tp-seg button[aria-pressed="true"]{background:var(--brand-soft);color:var(--brand);}
.tp-mapview{position:relative;flex:1;min-height:0;overflow:hidden;border-top:1px solid var(--line);background:#F3F4F1;}
.tp-map{position:absolute;inset:0;}
.tp-map-quiet{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:var(--space-12);padding:var(--space-24);text-align:center;}
/* A pin is the save's category, on brand. Been there shrinks to a small tick
   under the rest, so the map empties as the trip goes. */
.tp-pin{position:absolute;transform:translate(-50%,-50%);z-index:1;}
/* min-height:0 undoes the app's 44px floor on buttons, which stretched pins into ovals. */
.tp-pin>button{position:relative;width:34px;height:34px;min-height:0;padding:0;border-radius:var(--radius-circle);border:2.5px solid #FFFFFF;background:var(--brand);color:var(--on-brand);display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 1px 3px rgba(16,37,41,.3);}
.tp-pin.been{z-index:0;}
.tp-pin.been>button{width:20px;height:20px;background:var(--surface);color:var(--ink-muted);border:1.5px solid var(--ink-muted);box-shadow:none;}
.tp-pin.on{z-index:3;}
.tp-pin.on>button{width:44px;height:44px;box-shadow:0 0 0 5px var(--brand-soft),0 1px 3px rgba(16,37,41,.3);}
.tp-pin.hotel{z-index:2;}
.tp-pin.hotel>button{border-radius:9px;background:var(--ink);cursor:default;}
.tp-pin-label{position:absolute;left:calc(100% + 4px);top:50%;transform:translateY(-50%);white-space:nowrap;font:700 11.5px/14px var(--font-text);color:var(--ink);pointer-events:none;text-shadow:0 0 2px #FFF,0 0 2px #FFF,0 0 3px #FFF,0 0 4px #FFF;}
.tp-pin.been .tp-pin-label{color:var(--ink-muted);}
.tp-pin.on .tp-pin-label{font-size:13px;}
.tp-you{position:absolute;transform:translate(-50%,-50%);width:44px;height:44px;border-radius:var(--radius-circle);background:rgba(15,89,97,.16);display:flex;align-items:center;justify-content:center;pointer-events:none;}
.tp-you::after{content:"";width:16px;height:16px;border-radius:var(--radius-circle);background:var(--brand);border:3px solid #FFFFFF;}
/* What's over the map: a calm note on top, the nearby row and locate at the foot. */
.tp-map-note{position:absolute;left:var(--space-14);right:var(--space-14);top:var(--space-12);display:flex;justify-content:flex-start;pointer-events:none;}
.tp-map-note span{max-width:100%;padding:7px var(--space-12);border-radius:var(--radius-pill);background:var(--calm);border:1px solid var(--line);font:600 12px/16px var(--font-text);color:var(--ink);}
.tp-map-foot{position:absolute;left:0;right:0;bottom:30px;display:flex;align-items:flex-end;gap:var(--space-8);padding:0 var(--space-14);pointer-events:none;}
.tp-map-foot>*{pointer-events:auto;}
.tp-nearby{flex:1;min-width:0;display:flex;align-items:center;gap:var(--space-6);overflow-x:auto;scrollbar-width:none;}
.tp-nearby::-webkit-scrollbar{display:none;}
.tp-nearby a{flex-shrink:0;display:inline-flex;align-items:center;gap:5px;min-height:36px;padding:0 var(--space-12);border-radius:var(--radius-pill);border:1px solid var(--line);background:var(--surface);color:var(--ink);font:700 13px/16px var(--font-text);text-decoration:none;white-space:nowrap;box-shadow:0 1px 2px rgba(16,37,41,.12);}
.tp-nearby a svg{color:var(--ink-muted);}
.tp-locate{flex-shrink:0;width:var(--size-touch);height:var(--size-touch);border-radius:var(--radius-circle);border:1px solid var(--line);background:var(--surface);color:var(--brand);display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer;box-shadow:0 1px 2px rgba(16,37,41,.12);}
.tp-locate[aria-pressed="true"]{background:var(--brand);border-color:var(--brand);color:var(--on-brand);}
/* A tapped pin's card: the row's facts, plus how far and which station. */
.tp-mapcard{position:absolute;left:0;right:0;bottom:0;z-index:4;background:var(--surface);border-radius:var(--radius-sheet) var(--radius-sheet) 0 0;border-top:1px solid var(--line);padding:var(--space-8) var(--space-20) var(--space-20);display:flex;flex-direction:column;gap:var(--space-12);box-shadow:0 -2px 12px rgba(16,37,41,.08);}
.tp-mapcard .tp-grab{margin:var(--space-4) 0 0;}
.tp-mapcard-top{display:flex;align-items:center;gap:var(--space-12);}
.tp-mapcard-top .tp-well{background:var(--surface-sunk);color:var(--ink-muted);}
.tp-mapcard-name{font-family:var(--font-display);font-size:19px;line-height:1.2;font-weight:700;}
.tp-station{display:flex;align-items:center;gap:var(--space-8);font-size:13px;line-height:18px;color:var(--ink-muted);}
.tp-station b{display:inline-flex;align-items:center;gap:var(--space-6);padding:5px 10px;border-radius:var(--radius-pill);background:var(--surface-sunk);color:var(--ink);font-weight:700;}
/* Opening hours: today's line, on the place's own clock. Open is brand; closed
   is muted — never a warning colour. */
.tp-hours{display:inline-flex;align-items:center;gap:5px;font:700 12.5px/16px var(--font-text);color:var(--ink-muted);white-space:nowrap;}
.tp-hours.open{color:var(--brand);}
.tp-hours svg{flex-shrink:0;}
.tp-hoursrow{display:flex;align-items:center;justify-content:space-between;gap:var(--space-8);}
.tp-weekbtn{min-height:0;display:inline-flex;align-items:center;gap:2px;border:0;padding:4px 0;background:transparent;color:var(--ink-muted);font:700 12.5px/16px var(--font-text);cursor:pointer;}
.tp-weekbtn[aria-expanded="true"] svg{transform:rotate(180deg);}
.tp-week{display:grid;grid-template-columns:auto 1fr;gap:2px var(--space-14);margin:0;padding:var(--space-8) var(--space-12);border-radius:var(--radius-md);background:var(--surface-sunk);font-size:13px;line-height:18px;color:var(--ink-muted);}
.tp-week dt{font-weight:700;} .tp-week dd{margin:0;}
.tp-week .today{color:var(--ink);font-weight:700;}
/* The closest save still to go. A tap moves to its pin. */
.tp-closest{min-height:0;display:flex;align-items:center;gap:var(--space-6);width:100%;text-align:left;padding:var(--space-8) var(--space-12);border:0;border-radius:var(--radius-md);background:var(--brand-soft);color:var(--brand);font:600 13px/18px var(--font-text);cursor:pointer;}
.tp-closest b{font-weight:800;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.tp-closest span{flex-shrink:0;}
.tp-closest .tp-closest-go{margin-left:auto;display:flex;}
.tp-mapcard .tp-save-note{color:var(--ink);}
.tp-mapcard-acts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-8);}
.tp-mapcard-acts .tp-act{border:0;cursor:pointer;font-size:15px;}

/* ---- forms ---- */
.tp-form{display:flex;flex-direction:column;gap:var(--space-20);}
.tp-field{display:flex;flex-direction:column;gap:var(--space-8);}
.tp-input{width:100%;min-height:var(--size-action);border-radius:var(--radius-md);border:1px solid var(--line);background:var(--surface);color:var(--ink);padding:0 var(--space-14);font:400 16px/22px var(--font-text);}
.tp-input::placeholder{color:var(--ink-muted);}
textarea.tp-input{min-height:92px;padding:var(--space-12) var(--space-14);resize:none;}
.tp-search{position:relative;display:flex;align-items:center;}
.tp-search>svg{position:absolute;left:var(--space-14);color:var(--ink-muted);}
.tp-search .tp-input{padding-left:44px;}
.tp-results{display:flex;flex-direction:column;border:1px solid var(--line);border-radius:var(--radius-md);overflow:hidden;overflow:clip;background:var(--surface);}
.tp-result{display:flex;flex-direction:column;gap:2px;width:100%;text-align:left;padding:var(--space-12) var(--space-14);border:0;border-bottom:1px solid var(--line);background:transparent;color:var(--ink);font:inherit;cursor:pointer;}
.tp-result:last-child{border-bottom:0;}
.tp-found{display:flex;align-items:center;gap:var(--space-12);padding:var(--space-12) var(--space-14);border-radius:var(--radius-md);background:var(--brand-soft);}
.tp-found .tp-well{background:var(--surface);}
.tp-found .tp-act{width:auto;flex-shrink:0;padding:0 13px;min-height:38px;font-size:13px;background:var(--surface);}
/* A category is picked, never typed: eight tiles, icon first. */
.tp-picker{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--space-8);}
.tp-pick{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:var(--space-6);min-height:68px;padding:var(--space-8) 2px;border-radius:var(--radius-md);border:1px solid var(--line);background:var(--surface);color:var(--ink-muted);font:700 11px/14px var(--font-text);cursor:pointer;}
.tp-pick[aria-pressed="true"]{border-color:var(--brand);background:var(--brand-soft);color:var(--brand);}
.tp-primary{min-height:var(--size-action);border-radius:var(--radius-md);border:0;background:var(--brand);color:var(--on-brand);font:700 15px/20px var(--font-text);cursor:pointer;}

/* ---- go sheet: Maps, or the car that gets you there ---- */
.tp-scrim{position:fixed;inset:0;z-index:30;display:flex;align-items:flex-end;background:rgba(16,37,41,.45);border:0;padding:0;}
.tp-go{width:100%;background:var(--surface);border-radius:var(--radius-sheet) var(--radius-sheet) 0 0;padding:var(--space-8) var(--space-20) var(--space-24);display:flex;flex-direction:column;gap:var(--space-14);}
.tp-go .tp-grab{margin:var(--space-4) 0 var(--space-6);}
.tp-go-name{font-family:var(--font-display);font-size:19px;line-height:1.2;font-weight:700;}
/* Two apps side by side; one fills the row rather than sitting half-width. */
.tp-go-apps{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:var(--space-8);}

/* ---- cash: logged in seconds, handed to Splitwise in one go ---- */
.tp-cashrow{position:relative;display:flex;align-items:center;gap:var(--space-12);padding:10px 10px 10px var(--space-14);border-radius:var(--radius-md);background:var(--surface-sunk);border:1px solid var(--line);}
.tp-cashrow-hit{position:absolute;inset:0;z-index:0;min-height:0;border:0;padding:0;background:transparent;border-radius:inherit;cursor:pointer;}
.tp-cashrow>*{pointer-events:none;}
.tp-cashrow .tp-cashrow-hit,.tp-cashrow .tp-head-add{position:relative;pointer-events:auto;}
.tp-cashrow .tp-cashrow-hit{position:absolute;}
.tp-cashrow .tp-head-add{z-index:1;}
.tp-cash-total{font-family:var(--font-display);font-size:18px;line-height:1.2;font-weight:700;}
.tp-cashsheet{max-height:92vh;overflow-y:auto;}
.tp-amount{display:flex;align-items:baseline;gap:var(--space-6);font-family:var(--font-display);font-weight:800;color:var(--ink);border-bottom:2px solid var(--brand);padding-bottom:var(--space-4);}
.tp-amount span{font-size:26px;color:var(--ink-muted);}
.tp-amount input{flex:1;min-width:0;border:0;outline:0;padding:0;background:transparent;font:800 42px/1.1 var(--font-display);color:var(--ink);}
.tp-amount input::placeholder{color:var(--line-dashed);}
.tp-cashfield{display:flex;flex-direction:column;gap:var(--space-8);}
.tp-cashlabel{font:700 12px/16px var(--font-text);color:var(--ink-muted);}
.tp-chips{display:flex;flex-wrap:wrap;gap:var(--space-6);}
.tp-chips .tp-filter{min-height:36px;}
.tp-cashcheck{display:flex;align-items:center;gap:var(--space-8);font:600 14px/20px var(--font-text);color:var(--ink);}
.tp-cashcheck input{width:20px;height:20px;accent-color:var(--brand);}
.tp-cashsheet .tp-primary[disabled]{opacity:.4;cursor:default;}
.tp-cashconfirm{display:flex;flex-direction:column;gap:var(--space-8);}
.tp-batch{display:flex;flex-direction:column;background:var(--surface-sunk);border:1px solid var(--line);border-radius:var(--radius-md);}
.tp-batch-top{display:flex;justify-content:space-between;align-items:flex-start;gap:var(--space-12);padding:var(--space-12) var(--space-14);}
.tp-batch-total{flex-shrink:0;font:800 24px/1.1 var(--font-display);}
.tp-batch-shares{display:flex;flex-direction:column;gap:5px;padding:11px var(--space-14) var(--space-12);}
.tp-batch-acts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-8);padding:0 var(--space-14);}
.tp-batch-acts .tp-act{min-height:44px;border:0;font-size:13px;cursor:pointer;}
.tp-batch-done{margin:var(--space-8) var(--space-14) var(--space-14);display:flex;align-items:center;justify-content:center;gap:var(--space-6);}
.tp-cash-share{align-self:flex-start;}
.tp-cashday{display:flex;flex-direction:column;}
.tp-spend{min-height:0;display:flex;align-items:center;gap:var(--space-12);width:100%;text-align:left;padding:10px 2px;border:0;border-bottom:1px solid var(--line);background:transparent;color:var(--ink);font:inherit;cursor:pointer;}
.tp-spend>b{flex-shrink:0;font-size:15px;font-weight:700;}

/* ---- the food card: large, for a cook to read ---- */
.tp-food{flex:1;overflow:auto;padding:var(--space-24) var(--space-20);display:flex;flex-direction:column;gap:var(--space-20);}
.tp-food-line{display:flex;flex-direction:column;gap:2px;}
.tp-food-line b{font:700 26px/1.35 "Noto Sans Thai","Sarabun",var(--font-text);color:var(--ink);}
.tp-food-line.lead b{font-size:36px;line-height:1.3;}
.tp-food-line span{font:500 13px/18px var(--font-text);color:var(--ink-muted);}

/* ---- documents: by when you'll need them ---- */
.tp-docs{display:flex;flex-direction:column;gap:var(--space-8);}
/* The immigration desk: the one group you'll open with an officer waiting. */
.tp-desk{display:flex;flex-direction:column;gap:var(--space-8);padding:var(--space-14);border-radius:var(--radius-md);background:var(--calm);}
.tp-desk .tp-stub{background:var(--surface);}
.tp-desk .tp-stub .tp-well{background:var(--calm);}
.tp-desk .tp-prompt{background:var(--surface);}
.tp-desk .tp-label-row{align-items:center;}
.tp-desk>.tp-count{margin-top:calc(-1 * var(--space-4));}
/* Show all: the desk's documents one after another, for someone across a counter. */
.tp-showall{min-height:0;display:inline-flex;align-items:center;gap:var(--space-6);height:32px;padding:0 var(--space-12);border:0;border-radius:var(--radius-pill);background:var(--brand);color:var(--on-brand);font:700 13px/16px var(--font-text);cursor:pointer;}
.tp-showfoot{display:flex;flex-direction:column;gap:var(--space-12);padding:var(--space-14) var(--space-20) var(--space-20);border-top:1px solid var(--line);background:var(--surface);}
.tp-showdots{display:flex;justify-content:center;gap:5px;}
.tp-showdots i{width:6px;height:6px;border-radius:var(--radius-dot);background:var(--ink);opacity:.18;}
.tp-showdots i.on{width:18px;opacity:1;background:var(--brand);}
.tp-shownext{min-height:56px;display:flex;align-items:center;justify-content:center;gap:var(--space-6);padding:0 var(--space-14);}
.tp-add-doc{display:flex;flex-direction:column;gap:var(--space-8);}

/* ---- day picker: jumping to a day instead of swiping to it ---- */
.tp-jump{display:inline-flex;align-items:center;gap:3px;border:0;padding:0;background:transparent;color:inherit;font:inherit;cursor:pointer;}
.tp-days{width:100%;max-height:100%;background:var(--surface);border-radius:var(--radius-sheet) var(--radius-sheet) 0 0;display:flex;flex-direction:column;}
.tp-days-head{display:flex;flex-direction:column;gap:var(--space-4);padding:var(--space-4) var(--space-20) var(--space-12);}
.tp-days-list{overflow-y:auto;padding:0 var(--space-12) var(--space-24);display:flex;flex-direction:column;gap:2px;}
.tp-day{display:flex;align-items:center;gap:var(--space-12);width:100%;text-align:left;padding:var(--space-8) var(--space-12);border:0;border-radius:var(--radius-md);background:transparent;color:var(--ink);font:inherit;cursor:pointer;}
/* The day you're on, so the list opens telling you where you already are. */
.tp-day[aria-current="true"]{background:var(--brand-soft);}
.tp-day[aria-current="true"] .tp-day-n{color:var(--brand);}
.tp-day-place{font-size:15px;line-height:20px;font-weight:700;}
.tp-day-n{flex-shrink:0;font-size:13px;line-height:18px;font-weight:700;color:var(--ink-muted);}
/* The place's own scene, shrunk to a tile: consecutive days in one place share
   a colour, so Bangkok reads as a block without counting rows. */
.tp-swatch{position:relative;flex-shrink:0;width:42px;height:42px;border-radius:12px;overflow:hidden;overflow:clip;background:var(--p-sky);}
.tp-swatch b{position:absolute;left:7px;bottom:9px;width:28px;height:15px;border-radius:50% 50% 0 0;background:var(--p-land);}
.tp-swatch i{position:absolute;left:0;right:0;bottom:0;height:11px;background:var(--p-water);}

/* ---- journey ---- */
.tp-journey{display:flex;flex-direction:column;}
.tp-link{padding-left:32px;} .tp-link i{display:block;width:0;height:14px;border-left:2px dotted var(--line-dashed);}

/* ---- stay ---- */
.tp-stay{display:flex;flex-direction:column;gap:var(--space-14);}
.tp-stay-head{display:flex;justify-content:space-between;align-items:flex-start;gap:var(--space-12);}
.tp-stay-name{font-family:var(--font-display);font-size:21px;line-height:1.15;font-weight:700;}
.tp-addr{font-size:14px;line-height:1.45;color:var(--ink-muted);}

/* ---- actions ---- */
.tp-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--space-8);}
.tp-act{min-height:var(--size-action);border-radius:var(--radius-md);background:var(--brand-soft);color:var(--brand);text-decoration:none;display:flex;align-items:center;justify-content:center;gap:var(--space-6);font-size:14px;line-height:18px;font-weight:700;}
.tp-act.primary{background:var(--brand);color:var(--on-brand);}

/* ---- note and fact rows ---- */
.tp-note{display:flex;gap:var(--space-12);padding:var(--space-12) var(--space-14);border-radius:var(--radius-md);background:var(--surface-sunk);}
.tp-note svg{flex-shrink:0;margin-top:2px;color:var(--ink-muted);}
.tp-note-by{font-size:12px;line-height:16px;font-weight:700;letter-spacing:.06em;color:var(--ink-muted);}
.tp-note-text{font-size:14px;line-height:1.45;}
.tp-fact{display:flex;justify-content:space-between;align-items:baseline;font-size:14px;line-height:20px;}
.tp-fact span{color:var(--ink-muted);} .tp-fact b{font-weight:700;}

/* ---- ticket screen ---- */
.tp-head{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:var(--space-12);padding:10px 14px;background:var(--surface);border-bottom:1px solid var(--line);}
.tp-back{flex-shrink:0;width:var(--size-touch);height:var(--size-touch);border-radius:var(--radius-circle);border:0;padding:0;background:var(--surface-sunk);color:var(--ink);display:flex;align-items:center;justify-content:center;cursor:pointer;}
.tp-head-add{flex-shrink:0;min-height:0;width:var(--size-touch);height:var(--size-touch);border-radius:var(--radius-circle);border:0;padding:0;background:var(--brand-soft);color:var(--brand);display:flex;align-items:center;justify-content:center;cursor:pointer;}
.tp-head-title{font-size:15px;line-height:20px;font-weight:700;}
.tp-screen{padding:var(--space-16) var(--space-20) var(--space-24);display:flex;flex-direction:column;gap:var(--space-14);}
.tp-ticket.hero .tp-ticket-top{padding:var(--space-16) var(--space-16) 18px;gap:var(--space-14);}
.tp-ticket.hero .tp-endpoint{font-size:26px;line-height:1.1;}
.tp-ticket.hero .tp-time{font-size:22px;}
.tp-ticket.hero .tp-stop-link{height:18px;margin:6px 0 6px 12px;}
.tp-code{display:flex;align-items:center;justify-content:space-between;gap:var(--space-12);padding:var(--space-12) var(--space-16) var(--space-14);}
.tp-code-value{display:block;font-family:var(--font-display);font-size:22px;line-height:1.2;font-weight:700;letter-spacing:.08em;}
.tp-copy.wide{min-height:var(--size-touch);padding:0 var(--space-16);border-radius:var(--radius-pill);background:var(--brand-soft);font:700 13px/18px var(--font-text);gap:var(--space-6);}
.tp-edit{min-height:var(--size-action);border-radius:var(--radius-md);border:1px solid var(--line);background:var(--surface);color:var(--brand);font:700 14px/18px var(--font-text);cursor:pointer;}
.tp-viewer{position:fixed;inset:0;z-index:20;display:flex;flex-direction:column;background:var(--surface);}
.tp-viewer-body{flex:1;overflow:auto;padding:var(--space-12);display:flex;flex-direction:column;align-items:center;gap:var(--space-12);}
.tp-viewer-body img,.tp-viewer-body canvas{display:block;max-width:100%;height:auto;border:1px solid var(--line);border-radius:var(--radius-dot);background:#FFFFFF;}

/* ---- tab bar ---- */
.tp-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));background:var(--surface);border-top:1px solid var(--line);}
.tp-tab{height:var(--size-tab);background:transparent;border:0;border-top:3px solid transparent;color:var(--ink-muted);font:700 14px/18px var(--font-text);cursor:pointer;}
.tp-tab[aria-current="page"]{border-top-color:var(--brand);color:var(--brand);}
"""

CSS = CSS.replace("@@PALETTES@@", "\n".join(
    f".tp-poster.{name},.tp-swatch.{name}{{" + "".join(f"--p-{r}:var(--scene-{name}-{r});" for r in ROLES) + f"--p-btn:{p['button']};}}"
    for name, p in SCENES["palettes"].items()))

FONTS = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Unbounded:wght@700;800&amp;family=Figtree:wght@400;500;600;700&amp;display=swap">'

# ---------------------------------------------------------------- icons
PHONE = "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"
ICONS = {  # name: (stroke width, inner markup)
  "ferry":      (1.8, '<path d="M3 18c1.5 1.2 3 1.2 4.5 0s3-1.2 4.5 0 3 1.2 4.5 0 3-1.2 4.5 0"></path><path d="M5 15l-1.2-4.5h16.4L19 15"></path><path d="M12 10.5V4"></path><path d="M9 7h6"></path>'),
  "flight":     (1.8, '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"></path>'),
  "bus":        (1.8, '<rect x="4" y="3" width="16" height="15" rx="2"></rect><path d="M4 11h16"></path><path d="M8 18v3"></path><path d="M16 18v3"></path>'),
  "van":        (1.8, '<path d="M2 15V7h12l5 5h3v3"></path><path d="M2 15h20"></path><circle cx="7" cy="16.5" r="1.8"></circle><circle cx="17" cy="16.5" r="1.8"></circle>'),
  "taxi":       (1.8, '<path d="M5 17h14v-5l-2-5H7l-2 5z"></path><circle cx="8" cy="17" r="1.6"></circle><circle cx="16" cy="17" r="1.6"></circle><path d="M10 4h4"></path>'),
  "train":      (1.8, '<rect x="6" y="3" width="12" height="14" rx="3"></rect><path d="M6 11h12"></path><path d="M9 17l-2 4"></path><path d="M15 17l2 4"></path>'),
  "directions": (2,   '<path d="M3 11l18-8-8 18-2-8-8-2z"></path>'),
  "call":       (2,   f'<path d="{PHONE}"></path>'),
  "map":        (2,   '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"></path><circle cx="12" cy="10" r="2.5"></circle>'),
  "whatsapp":   (2,   '<path d="M20 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.2-4.2A8.5 8.5 0 1 1 20 11.5z"></path><path d="M9 8.5c0 3.5 2.5 6.5 6 6.5l1-1.5-2-1-1 .8c-1-.4-2-1.4-2.4-2.4l.8-1-1-2L9 8.5z"></path>'),
  "file":       (2,   '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"></path><path d="M14 3v5h5"></path><path d="M9 13h6"></path><path d="M9 17h4"></path>'),
  "upload":     (2,   '<path d="M12 16V4"></path><path d="M7 9l5-5 5 5"></path><path d="M5 20h14"></path>'),
  "copy":       (2,   '<rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M5 15V6a2 2 0 0 1 2-2h9"></path>'),
  "share":      (2,   '<circle cx="18" cy="5" r="2.5"></circle><circle cx="6" cy="12" r="2.5"></circle><circle cx="18" cy="19" r="2.5"></circle><path d="M8.2 10.7l7.6-4.4M8.2 13.3l7.6 4.4"></path>'),
  "tick":       (2.2, '<path d="M5 12.5l4.5 4.5L19 7"></path>'),
  "saved":      (2,   '<path d="M6 3.5h12v17l-6-4.2-6 4.2z"></path>'),
  "food":       (2,   '<path d="M5 3v5a2.5 2.5 0 0 0 5 0V3"></path><path d="M7.5 8.5V21"></path><path d="M17 3c-1.6 1.5-2.4 3.4-2.4 5.6 0 1.8.9 2.9 2.4 3.1V21"></path>'),
  "entertainment": (2, '<path d="M3.5 7.5h17v3a1.8 1.8 0 0 0 0 3.6v3h-17v-3a1.8 1.8 0 0 0 0-3.6z"></path><path d="M14.5 8.5v1.5M14.5 11.25v1.5M14.5 14v1.5"></path>'),
  "sights":     (2,   '<path d="M12 2.5l3.2 5.5H8.8z"></path><path d="M6.5 8h11l2 6h-15z"></path><path d="M3.5 21h17"></path><path d="M9.5 21v-4.5h5V21"></path>'),
  "shopping":   (2,   '<path d="M5.5 8h13l-1.2 12.5H6.7z"></path><path d="M9 8V5.8a3 3 0 0 1 6 0V8"></path>'),
  "outdoors":   (2,   '<circle cx="17.5" cy="6" r="2.6"></circle><path d="M2 20l6.5-9.5 4.2 5.6 2.8-3.7 6.5 7.6z"></path>'),
  "activity":   (2,   '<path d="M12 2.5l2.4 6.1 6.1 2.4-6.1 2.4L12 19.5l-2.4-6.1L3.5 11l6.1-2.4z"></path>'),
  "search":     (2,   '<circle cx="11" cy="11" r="6.5"></circle><path d="M16 16l4.5 4.5"></path>'),
  "list":       (2,   '<path d="M8 6.5h12"></path><path d="M8 12h12"></path><path d="M8 17.5h12"></path><path d="M4 6.5h.01M4 12h.01M4 17.5h.01"></path>'),
  "close":      (2.2, '<path d="M6 6l12 12M18 6L6 18"></path>'),
  "cash":       (2,   '<rect x="2.5" y="6" width="19" height="12" rx="2"></rect><circle cx="12" cy="12" r="2.6"></circle><path d="M6 9.5h.01M18 14.5h.01"></path>'),
  "clock":      (2,   '<circle cx="12" cy="12" r="8.5"></circle><path d="M12 7.5V12l3 2"></path>'),
  "locate":     (2,   '<circle cx="12" cy="12" r="4"></circle><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"></path>'),
  "passport":   (2,   '<rect x="5" y="2.5" width="14" height="19" rx="2"></rect><circle cx="12" cy="10" r="3.2"></circle><path d="M8.5 16.5h7"></path>'),
  "arrival":    (2,   '<rect x="3.5" y="4.5" width="17" height="15" rx="2"></rect><path d="M7 8.5h3.5V12H7z"></path><path d="M14 8.5h3"></path><path d="M14 11.5h3"></path><path d="M7 15.5h10"></path>'),
  "insurance":  (2,   '<path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"></path><path d="M9 12l2 2 4-4"></path>'),
  "licence":    (2,   '<rect x="3" y="5" width="18" height="14" rx="2"></rect><circle cx="8.5" cy="10.5" r="2"></circle><path d="M5.8 15.5c.6-1.3 1.6-2 2.7-2s2.1.7 2.7 2"></path><path d="M14 10h4"></path><path d="M14 13.5h3"></path>'),
  "status":     (2,   '<path d="M3 12h4l3-8 4 16 3-8h4"></path>'),
  "link":       (2,   '<path d="M14 4h6v6"></path><path d="M20 4l-9 9"></path><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"></path>'),
  "add":        (2,   '<path d="M12 5v14"></path><path d="M5 12h14"></path>'),
  "bed":        (2,   '<path d="M3 18V8"></path><path d="M3 13h18v5"></path><path d="M21 13v-2a3 3 0 0 0-3-3h-7v5"></path><circle cx="7" cy="11" r="1.6"></circle>'),
  "rest":       (2,   '<circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"></path>'),
  "note":       (2,   '<path d="M12 3v18"></path><path d="M5 6h11l3 3-3 3H5z"></path>'),
  "down":       (2.2, '<path d="M6 9l6 6 6-6"></path>'),
  "prev":       (2.2, '<path d="M15 6l-6 6 6 6"></path>'),
  "next":       (2.2, '<path d="M9 6l6 6-6 6"></path>'),
}
def icon(name, size=19):
    w, inner = ICONS[name]
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
            f'stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{inner}</svg>')

# ---------------------------------------------------------------- terrains
def box(cls, left=None, width=None, top=None, height=None, right=None, extra=""):
    s = []
    if left is not None: s.append(f"left:{left}px")
    if right is not None: s.append(f"right:{right}px")
    if width is not None: s.append(f"width:{width}px")
    if top is not None: s.append(f"top:{top}px")
    if height is not None: s.append(f"height:{height}px")
    if extra: s.append(extra)
    return f'<div class="s {cls}" style="{";".join(s)}"></div>'

ROUND = {"circle": "border-radius:50%", "hill": "border-radius:50% 50% 0 0"}
def shape(sh):
    if sh["role"] == "water":
        return f'<div class="s s-water" style="top:{sh["y"]}px"></div>'
    r = sh.get("round")
    extra = ROUND.get(r, "") if isinstance(r, str) else (f"border-radius:{r}px {r}px 0 0" if r else "")
    return box(f"s-{sh['role']}", left=sh["x"], width=sh["w"], top=sh["y"], height=sh["h"], extra=extra)

def terrain(name):
    return "\n".join(shape(sh) for sh in SCENES["terrains"][name]["shapes"])

def scene_for(place):
    """The one scene a place always has. Mirrors lib/scenes.ts."""
    for name, v in SCENES["places"].items():
        if place.lower() in [name.lower()] + [a.lower() for a in v.get("aliases", [])]:
            return v["terrain"], v["palette"]
    fb = SCENES["fallback"]
    t = fb["island"] if any(place.startswith(x) for x in fb["islandPrefixes"]) else fb["other"]
    h = 0
    for ch in place.lower(): h = (h * 31 + ord(ch)) % 1000003
    return t, fb["palettes"][h % len(fb["palettes"])]

def dots(today, total=10):
    out = []
    for i in range(total):
        cls = "today" if i == today else ("past" if i < today else "")
        out.append(f'<div class="tp-dot {cls}"></div>')
    return f'<div class="tp-dots" aria-hidden="true">{"".join(out)}</div>'

def pager(caption, today, prev=True, nxt=True):
    p = (f'<button type="button" class="tp-pager-btn" aria-label="Previous day">{icon("prev",20)}</button>' if prev
         else f'<button type="button" class="tp-pager-btn" disabled aria-label="Previous day">{icon("prev",20)}</button>')
    n = (f'<button type="button" class="tp-pager-btn" aria-label="Next day">{icon("next",20)}</button>' if nxt
         else f'<button type="button" class="tp-pager-btn" disabled aria-label="Next day">{icon("next",20)}</button>')
    cap = (f'<button type="button" class="tp-pager-cap tp-jump" aria-haspopup="dialog">'
           f'{caption}{icon("down",15)}</button>')
    return (f'<div class="tp-pager">{p}<div class="tp-pager-mid">{cap}'
            f'{dots(today)}</div>{n}</div>')

def poster(place, place_html=None, caption=None, today=1, via=None, prev=True, nxt=True,
           with_pager=True, scene=None, date=None):
    terrain_name, palette = scene or scene_for(place)
    words = f'<span class="tp-date">{date}</span>' if date else ""
    words += f'<h2 class="tp-place">{place_html or place}</h2>'
    if via: words += f'<span class="tp-via">{via}</span>'
    pg = pager(caption, today, prev, nxt) if with_pager else ""
    return f'<div class="tp-poster {palette}">\n{terrain(terrain_name)}\n{pg}\n<div class="tp-words">{words}</div>\n</div>'

# ---------------------------------------------------------------- pieces
def stub(mode_icon, item, meta, chip="On the day"):
    c = f'<span class="tp-chip">{chip}</span>' if chip else ""
    return (f'<button type="button" class="tp-stub"><span class="tp-well">{icon(mode_icon)}</span>'
            f'<span class="tp-lines"><span class="tp-item">{item}</span><span class="tp-meta">{meta}</span></span>'
            f'{c}</button>')

def prompt(ic, item, meta):
    return (f'<button type="button" class="tp-prompt"><span class="tp-well">{icon(ic)}</span>'
            f'<span class="tp-lines"><span class="tp-item">{item}</span><span class="tp-meta">{meta}</span></span></button>')

# Two names share a line only while they fit: past 14 characters together they stack.
STACK_AT = 14

def stops(frm, dep, to, arr, frm_meta="", to_meta=""):
    def stop(name, meta, time):
        m = f'<span class="tp-meta">{meta}</span>' if meta else ""
        return (f'<div class="tp-stop"><span class="tp-lines"><span class="tp-endpoint">{name}</span>{m}</span>'
                f'<span class="tp-time">{time}</span></div>')
    return (f'<div class="tp-stops">{stop(frm, frm_meta, dep)}'
            f'<div class="tp-stop-link" aria-hidden="true"></div>{stop(to, to_meta, arr)}</div>')

def copy_icon(what="booking reference"):
    return (f'<button type="button" class="tp-copy icon" aria-label="Copy {what}">{icon("copy",17)}</button>')

def ticket(ic, mode, number, frm, dep, to, arr, ref_label, ref):
    ends = (stops(frm, dep, to, arr) if len(frm) + len(to) > STACK_AT else
            f'<div class="tp-ends"><span class="tp-end"><span class="tp-endpoint">{frm}</span><span class="tp-meta">{dep}</span></span>'
            f'<span class="tp-dash" aria-hidden="true"></span>'
            f'<span class="tp-end to"><span class="tp-endpoint">{to}</span><span class="tp-meta">{arr}</span></span></div>')
    return (f'<div class="tp-ticket tap">'
            f'<button type="button" class="tp-ticket-hit" aria-label="{mode} {frm} to {to}"></button>'
            f'<div class="tp-ticket-top">'
            f'<div class="tp-ticket-head"><span class="tp-ticket-mode"><span class="tp-well">{icon(ic)}</span>{mode}</span>'
            f'<span class="tp-ticket-no">{number}</span></div>'
            f'{ends}</div>'
            f'<div class="tp-perf" aria-hidden="true"></div>'
            f'<div class="tp-ticket-foot"><span>{ref_label}</span>'
            f'<div class="tp-ref"><b>{ref}</b>{copy_icon(ref_label.lower())}</div></div></div>')

LINK = '<div class="tp-link" aria-hidden="true"><i></i></div>'

# ---------------------------------------------------------------- saved places
CATEGORIES = [("food", "Food & drink"), ("sights", "Sights"), ("entertainment", "Entertainment"),
              ("activity", "Activities"), ("outdoors", "Outdoors"), ("shopping", "Shopping")]
CAT_LABEL = dict(CATEGORIES)

def hours_line(text):
    """Today's opening hours, as the row and the map card show them."""
    if not text: return ""
    cls = "tp-hours open" if text.startswith("Open ·") or text == "Open 24 hours" else "tp-hours"
    return f'<span class="{cls}">{icon("clock",13)}{text}</span>'

def save_row(name, cat, note="", mapped=True, been=False, open_=False, hours=""):
    """One saved place. The well carries its category — that is what the icon is
    for; with no category it falls back to a bookmark. Today's hours sit under
    the name when Google has them. The row shows the first line of the note;
    the open state shows all of it."""
    ico = icon("tick") if been else (icon(cat) if cat else icon("saved"))
    meta = "" if open_ else (note or CAT_LABEL.get(cat, ""))
    act = (f'<a class="tp-act" href="#" aria-label="Open in Maps">{icon("map",18)}</a>'
           if mapped else "")
    top = (f'<div class="tp-save-top"><span class="tp-well">{ico}</span>'
           f'<span class="tp-lines"><span class="tp-item">{name}</span>'
           + ("" if been else hours_line(hours))
           + (f'<span class="tp-meta">{meta}</span>' if meta else "")
           + f'</span>{act}</div>')
    more = ""
    if open_:
        more = (f'<div class="tp-save-more"><p class="tp-save-note">{note}</p>'
                f'<div class="tp-save-acts">'
                f'<button type="button" class="tp-act">{icon("tick",17)}'
                f'{"Not yet" if been else "Been there"}</button>'
                f'<button type="button" class="tp-act">{icon("share",17)}Share</button>'
                f'<button type="button" class="tp-act">Edit</button></div></div>')
    cls = "tp-save" + (" been" if been else "") + (" open" if open_ else "")
    return (f'<div class="{cls}">'
            f'<button type="button" class="tp-save-hit" aria-label="{name}"></button>{top}{more}</div>')

def saves(*rows):
    return f'<div class="tp-saves">{"".join(rows)}</div>'

BKK_SAVES = [
  dict(name="Jay Fai", cat="food", note="Crab omelette, not the tom yum. Cash only — Ankit",
       hours="Opens tomorrow 09:00"),
  dict(name="Wat Arun", cat="sights", note="Go at sunset, look from the river side",
       hours="Open · closes 18:00"),
  dict(name="Bangkok Kart Arena", cat="activity",
       note="Take the 15-lap plan, not the 10.\nAbout 800 baht each. Closed Mondays.",
       hours="Closed · opens 16:00"),
  dict(name="Chatuchak Market", cat="shopping", note="Weekends only", hours="Opens Sat 09:00"),
  dict(name="Jim Thompson House", cat="sights", note=""),
  dict(name="A proper Thai massage", cat="", note="Anywhere — ask the hotel", mapped=False),
]
BKK_BEEN = [dict(name="Wat Pho", cat="sights", note="The reclining Buddha", been=True),
            dict(name="Iconsiam", cat="shopping", note="Food hall on the ground floor", been=True)]

def band(place):
    """The place's own scene, name stripped: a strip of where you are."""
    html = poster(place, "", with_pager=False)
    html = _re.sub(r'<div class="tp-words">.*?</div>\s*</div>\s*$', "</div>", html, flags=_re.S)
    return f'<div class="tp-band">{html}</div>'

def picker(chosen="food"):
    tiles = "".join(
        f'<button type="button" class="tp-pick" aria-pressed="{"true" if k == chosen else "false"}">'
        f'{icon(k,20)}{label}</button>' for k, label in CATEGORIES)
    return f'<div class="tp-picker">{tiles}</div>'

def filters(chips, chosen=None):
    """The chips over a place's list: All, then each category it has, with counts."""
    total = sum(n for _, _, n in chips)
    def chip(key, label, n):
        name = "saved" if key == "other" else key   # a save with no category shows a bookmark
        ico = icon(name, 16) if name in ICONS else ""
        pressed = "true" if key == chosen else "false"
        return (f'<button type="button" class="tp-filter" aria-pressed="{pressed}">'
                f'{ico}{label} <b>{n}</b></button>')
    return (f'<div class="tp-filters" role="group" aria-label="Show only">'
            + chip("all", "All", total).replace('aria-pressed="false"', f'aria-pressed="{"true" if chosen is None else "false"}"', 1)
            + "".join(chip(k, l, n) for k, l, n in chips) + '</div>')

def listbar(chips, chosen=None):
    """Share, then the chips. Share sends what the chips leave on screen."""
    share = f'<button type="button" class="tp-share" aria-label="Share this list">{icon("share",16)}Share</button>'
    return f'<div class="tp-listbar">{share}{filters(chips, chosen) if chips else ""}</div>'

BKK_CHIPS = [("food", "Food & drink", 1), ("sights", "Sights", 4), ("activity", "Activities", 1),
             ("shopping", "Shopping", 1), ("other", "Other", 1)]

def field(label, control):
    return f'<div class="tp-field"><span class="tp-label">{label}</span>{control}</div>'

def saved_section(place="Bangkok", left=5, names="Jay Fai and 4 more"):
    """The one section a day screen gains: the place's list, one row deep."""
    return (f'<span class="tp-label">Saved in {place}</span>'
            + stub("saved", f"{left} still to go", names, chip=None))

def saved_empty(place="Bangkok"):
    return (f'<span class="tp-label">Saved in {place}</span>'
            + prompt("add", f"Somewhere you want to go in {place}?",
                     "Add a place and it shows on every day you’re here"))

# ---------------------------------------------------------------- documents
def doc_row(ic, item, meta, filled=True):
    """A document. Filled opens it; empty picks a file. The icon is the kind
    either way, so a column of empty slots still says what each one is."""
    if filled:
        return (f'<button type="button" class="tp-stub"><span class="tp-well">{icon(ic)}</span>'
                f'<span class="tp-lines"><span class="tp-item">{item}</span><span class="tp-meta">{meta}</span></span>'
                f'<span class="tp-chip brand">View</span></button>')
    return (f'<button type="button" class="tp-prompt"><span class="tp-well">{icon(ic)}</span>'
            f'<span class="tp-lines"><span class="tp-item">{item}</span><span class="tp-meta">{meta}</span></span></button>')

def group(label, count, body):
    return (f'<div class="tp-label-row"><span class="tp-label">{label}</span>'
            + (f'<span class="tp-count">{count}</span>' if count else "")
            + f'</div><div class="tp-docs">{body}</div>')

# ---------------------------------------------------------------- the day picker
def swatch(place):
    """The place's scene as a tile — sky, land, water, no detail."""
    _, palette = scene_for(place)
    return f'<span class="tp-swatch {palette}" aria-hidden="true"><b></b><i></i></span>'

def day_row(i, d, current=False, today=False):
    """One day: where you'll be, what date that is, and which day of the trip."""
    when = LONG[d[0]]
    return (f'<button type="button" class="tp-day" aria-current="{"true" if current else "false"}">'
            f'{swatch(d[1])}'
            f'<span class="tp-lines"><span class="tp-day-place">{d[1]}</span>'
            f'<span class="tp-meta">{"Today · " if today else ""}{when}</span></span>'
            f'<span class="tp-day-n">Day {i+1}</span></button>')

def day_picker(current=4, today=0, days=None):
    rows = "".join(day_row(i, d, current=(i == current), today=(i == today))
                   for i, d in enumerate(days or TRIP))
    return (f'<div class="tp-scrim"><div class="tp-days">'
            f'<div class="tp-grab" aria-hidden="true"></div>'
            f'<div class="tp-days-head"><span class="tp-go-name">Go to a day</span>'
            f'<span class="tp-meta">Thailand &middot; 25 September &ndash; 4 October</span></div>'
            f'<div class="tp-days-list">{rows}</div></div></div>')

# ---------------------------------------------------------------- getting there
def go_sheet(name, addr, apps=("Grab", "Bolt")):
    """What the one Map button opens. Maps is first and always there; the ride
    apps are the country's, and only when we know the coordinates."""
    rides = "".join(f'<a class="tp-act" href="#">{icon("taxi",17)}{a}</a>' for a in apps)
    return (f'<div class="tp-scrim"><div class="tp-go">'
            f'<div class="tp-grab" aria-hidden="true"></div>'
            f'<div class="tp-lines"><span class="tp-go-name">{name}</span>'
            f'<span class="tp-meta">{addr}</span></div>'
            f'<a class="tp-act primary" href="#">{icon("map",17)}Google Maps</a>'
            + (f'<div class="tp-go-apps">{rides}</div>' if rides else "")
            + f'</div></div>')

def doc_empty(item, meta):
    return (f'<button type="button" class="tp-prompt"><span class="tp-well">{icon("upload")}</span>'
            f'<span class="tp-lines"><span class="tp-item">{item}</span><span class="tp-meta">{meta}</span></span></button>')

def doc_filled(item, meta):
    return (f'<button type="button" class="tp-stub"><span class="tp-well">{icon("file")}</span>'
            f'<span class="tp-lines"><span class="tp-item">{item}</span><span class="tp-meta">{meta}</span></span>'
            f'<span class="tp-chip brand">View</span></button>')

def hero_ticket():
    return (f'<div class="tp-ticket hero"><div class="tp-ticket-top">'
            f'<div class="tp-ticket-head"><span class="tp-ticket-mode"><span class="tp-well">{icon("flight")}</span>Flight</span>'
            f'<span class="tp-ticket-no">[AIRLINE] [FLIGHT NO.]</span></div>'
            f'{stops("Bangkok", "[DEPARTS]", "Bangalore", "[ARRIVES]", "Suvarnabhumi", "Terminal 1")}</div>'
            f'<div class="tp-perf" aria-hidden="true"></div>'
            f'<div class="tp-code"><span class="tp-lines"><span class="tp-label">PNR</span><span class="tp-code-value">[PNR]</span></span>'
            f'<button type="button" class="tp-copy wide">{icon("copy",16)}Copy</button></div></div>')


VILLA_DIR = "https://www.google.com/maps/dir/?api=1&amp;destination=Villa%20Archie%2C%20Koh%20Phangan"
VILLA_MAP = "https://www.google.com/maps/search/?api=1&amp;query=Villa%20Archie&amp;query_place_id=ChIJ2-AxYT__VDARhn5CC0KKcRg"
def actions(tel="+66840715171", m=VILLA_MAP):
    wa = "https://wa.me/" + tel.lstrip("+")
    return (f'<div class="tp-actions">'
            f'<a class="tp-act primary" href="{m}">{icon("map",17)}Map</a>'
            f'<a class="tp-act" href="tel:{tel}">{icon("call",17)}Call</a>'
            f'<a class="tp-act" href="{wa}" aria-label="WhatsApp">{icon("whatsapp",17)}WA</a></div>')

NOTE = (f'<div class="tp-note">{icon("note",20)}<div class="tp-lines">'
        f'<span class="tp-note-by">From your host</span>'
        f'<span class="tp-note-text">Not the usual Maps route — take a cab to the drop-off, then walk up the steps.</span></div></div>')

def stay(nights="2 nights"):
    return (f'<div class="tp-stay"><div class="tp-stay-head"><div class="tp-lines">'
            f'<span class="tp-stay-name">Villa Archie</span>'
            f'<span class="tp-addr">PXFH+WG2, Ko Pha-ngan, Surat Thani 84280</span></div>'
            f'<span class="tp-chip brand">{nights}</span></div>'
            f'{actions()}{NOTE}'
            f'<div class="tp-fact"><span>Booking</span><b>[BOOKING REF]</b></div></div>')

TABS = ('<nav class="tp-tabs" aria-label="Sections">'
        '<button type="button" class="tp-tab" aria-current="page">Now</button>'
        '<button type="button" class="tp-tab">Trip</button>'
        '<button type="button" class="tp-tab">Tickets &amp; docs</button></nav>')

# ---------------------------------------------------------------- writer
def page(title, marker, body, pad=True):
    wrap = f'<div class="tp-root" style="padding:{"20px" if pad else "0"};background:var(--surface);">{body}</div>'
    return (f"{marker}\n<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n"
            f"<title>{title} — preview</title>\n{FONTS}\n<style>\nbody{{margin:0;background:var(--surface);}}\n{CSS}\n</style>\n"
            f"</head>\n<body>\n{wrap}\n</body>\n</html>\n")

def write(comp, marker, body, readme, pad=True):
    d = COMP / comp; d.mkdir(parents=True, exist_ok=True)
    (d / "preview.html").write_text(page(comp, marker, body, pad))
    (d / "README.md").write_text(readme.strip() + "\n")

# ================================================================ components
TRIP = [  # the Thailand trip, day by day: date, tonight, via, kind
  ("Fri 25 Sep", "Surat Thani", "from Bangalore, via Phuket", "travel"),
  ("Sat 26 Sep", "Koh Phangan", "from Surat Thani", "travel"),
  ("Sun 27 Sep", "Koh Phangan", None, "rest"),
  ("Mon 28 Sep", "Phuket", "from Koh Phangan", "travel"),
  ("Tue 29 Sep", "Koh Phi Phi", "from Phuket", "travel"),
  ("Wed 30 Sep", "Pattaya", "from Koh Phi Phi, via Phuket and Bangkok", "travel"),
  ("Thu 1 Oct", "Bangkok", "from Pattaya", "travel"),
  ("Fri 2 Oct", "Bangkok", None, "rest"),
  ("Sat 3 Oct", "Bangkok", None, "rest"),
  ("Sun 4 Oct", "Bangalore", "from Bangkok", "travel"),
]
def name_html(place):
    return place.replace(" ", "<br>", 1) if place.startswith("Koh ") else place.replace(" ", "<br>")
LONG = {"Fri 25 Sep": "Friday 25 September", "Sat 26 Sep": "Saturday 26 September",
        "Sun 27 Sep": "Sunday 27 September", "Mon 28 Sep": "Monday 28 September",
        "Tue 29 Sep": "Tuesday 29 September", "Wed 30 Sep": "Wednesday 30 September",
        "Thu 1 Oct": "Thursday 1 October", "Fri 2 Oct": "Friday 2 October",
        "Sat 3 Oct": "Saturday 3 October", "Sun 4 Oct": "Sunday 4 October"}

def trip_poster(i, pager_on=True):
    date, place, via, _ = TRIP[i]
    return poster(place, name_html(place), f"Day {i+1} of 10", today=i, via=via,
                  prev=i > 0, nxt=i < 9, with_pager=pager_on, date=LONG[date])

write("DayScreen", '<!-- @dsCard group="Screens" height=1000 width=390 subtitle="A travel day, assembled" -->',
  '<div style="width:390px;display:flex;flex-direction:column;">'
  + trip_poster(1)
  + '<div class="tp-sheet"><div class="tp-grab" aria-hidden="true"></div>'
  + '<span class="tp-label">Today’s journey</span>'
  + stub("ferry", "Ferry", "Surat Thani → Koh Phangan")
  + '<div class="tp-rule" aria-hidden="true"></div>' + stay() + '</div>' + TABS + '</div>',
  """# DayScreen

One whole day of the trip: a poster naming where you sleep tonight, a sheet of the facts you need, and the tab bar.

**Provide:** the day's date and its index in the trip; tonight's place and stay (or home, on the last day); today's legs; and whether the day is a travel day. The poster's scene comes from tonight's place (see Scenes).

**Order in the sheet:** a travel day shows TODAY'S JOURNEY first and the stay second. A rest day shows a calm block, then the stay, then TOMORROW if tomorrow moves. The last day shows only the journey home.

- Do open Now on today's DayScreen, in the trip's timezone.
- Do page to the neighbouring days with the DayPager.
- Don't put the stay above the journey on a travel day.
- Don't add sections beyond these — saved places and documents will get their own components.
""", pad=False)

write("ManyStopsDay", '<!-- @dsCard group="Screens" height=1080 width=390 subtitle="Four places in one day — 30 Sep" -->',
  '<div style="width:390px;display:flex;flex-direction:column;">'
  + trip_poster(5)
  + '<div class="tp-sheet"><div class="tp-grab" aria-hidden="true"></div>'
  + '<div class="tp-label-row"><span class="tp-label">Today’s journey</span><span class="tp-count">3 legs</span></div>'
  + '<div class="tp-journey">'
  + stub("ferry", "Ferry", "Koh Phi Phi → Phuket") + LINK
  + ticket("flight", "Flight", "[AIRLINE] [FLIGHT NO.]", "Phuket", "[DEPARTS]", "Bangkok", "[ARRIVES]", "PNR", "[PNR]") + LINK
  + prompt("add", "Bangkok → Pattaya", "Your flight lands in Bangkok. How are you getting to Pattaya?")
  + '</div><div class="tp-rule" aria-hidden="true"></div>'
  + prompt("bed", "Where are you staying?", "No hotel added for Pattaya yet")
  + '</div>' + TABS + '</div>',
  """# ManyStopsDay

A day that passes through several places. 30 Sep starts on Koh Phi Phi, changes at Phuket and Bangkok, and ends in Pattaya — four places, one screen.

**The rule: the day belongs to where you sleep.** The poster is always tonight's place, drawn in that place's scene. Everything you pass through appears twice, in two different jobs:

1. **On the poster**, one line under the place name: "from Koh Phi Phi, via Phuket and Bangkok". It orients you — where the day starts and where it changes.
2. **In the sheet**, TODAY'S JOURNEY lists every leg in order, each with both ends named. That's what you act on.

Places you only pass through never get their own screen or poster. A place you pass through *and* sleep in on another day keeps its own scene on that day.

- Do write the via line as "from {first}, via {middle} and {middle}". Leave out "via" when there's one leg.
- Do show a leg the app can see is missing (a flight lands in Bangkok, you sleep in Pattaya) as an AddPrompt in its place in the order.
- Don't split the poster between places or animate between them. One day, one place, one scene.
""", pad=False)

write("ScenePoster", '<!-- @dsCard group="Scene" height=372 width=390 subtitle="Koh Phangan" -->',
  '<div style="width:390px">' + trip_poster(1) + '</div>',
  """# ScenePoster

The top of a day: a flat scene of tonight's place with the place name set large over it.

**Provide:** tonight's place (which picks the scene and is the only thing set large), an optional *via* line for travel days, and a DayPager.

Nothing labels the place name. It was once headed "TONIGHT", which read as wrong on every day but today; which night of a stay it is belongs in the sheet, where the stay is.

The palette class sets eight role variables (`--p-sky` … `--p-ink`) from the `scene-*` tokens. Terrain markup only names roles (`s-light`, `s-land`, `s-water`, `s-ripple`), so every terrain works in every palette.

- Do break a two-word place name at its space ("Koh / Phangan", "Surat / Thani"); "Koh Phi Phi" breaks after "Phi". Never break inside a word.
- Do add the via line on a travel day: "from Koh Phi Phi, via Phuket and Bangkok".
- Don't put a shape behind the words in the top-left.
- Don't use gradients, shadows, photographs or pictures of things.
""", pad=False)

places = [("Surat Thani", "river · twilight"), ("Koh Phangan", "island · dawn"), ("Phuket", "bay · day"),
          ("Koh Phi Phi", "karst · lagoon"), ("Pattaya", "coast · dusk"), ("Bangkok", "city · night"),
          ("Bangalore", "garden · day")]
cells = []
for place, cap in places:
    cells.append(f'<figure style="margin:0;display:flex;flex-direction:column;gap:6px;">'
                 f'<div style="zoom:.42;width:390px;border-radius:32px;overflow:hidden;">'
                 f'{poster(place, name_html(place), with_pager=False)}</div>'
                 f'<figcaption class="tp-meta"><b style="color:var(--ink)">{place}</b><br>{cap}</figcaption></figure>')
place_rows = "\n".join(f"| {p} | {v['terrain']} | {v['palette']} |" for p, v in SCENES["places"].items())
terrain_rows = "\n".join(f"| {k} | {v['for']} |" for k, v in SCENES["terrains"].items())
write("Scenes", '<!-- @dsCard group="Scene" height=720 width=390 subtitle="One scene per place" -->',
  '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px 10px;">' + "".join(cells) + '</div>',
  f"""# Scenes

Every place has **one scene** — a terrain drawn in a palette — and keeps it on every day it appears. Koh Phangan is coral dawn over two hills on both of its days; Bangkok is the night skyline on all three of its. Paging from day to day, the colour changes exactly when the place does.

Scenes live in `scenes.json`, which both this system and the app read: shapes for each terrain, the palette each place uses, and the fallback.

| Place | Terrain | Palette |
| --- | --- | --- |
{place_rows}

A place that isn't listed gets `island` if its name starts with "Koh" or "Ko", otherwise `city`, and a palette chosen from its name — so it's still the same every time.

| Terrain | What it is |
| --- | --- |
{terrain_rows}

- Do keep a new terrain to about a dozen plain shapes, horizon near 288px, top-left clear for the words.
- Do give neighbouring places on a route different palettes, so moving on is visible.
- Don't give a terrain its own colours — it only names roles.
- Don't change a place's scene by time of day.
""")

write("TripDays", '<!-- @dsCard group="Screens" height=820 width=390 subtitle="All ten days of the Thailand trip" -->',
  '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 10px;">'
  + "".join(f'<figure style="margin:0;display:flex;flex-direction:column;gap:6px;">'
            f'<div style="zoom:.44;width:390px;border-radius:32px;overflow:hidden;">{trip_poster(i)}</div>'
            f'<figcaption class="tp-meta"><b style="color:var(--ink)">Day {i+1} · {d[0]}</b><br>{"Travel" if d[3]=="travel" else "No travel"}</figcaption></figure>'
            for i, d in enumerate(TRIP))
  + '</div>',
  """# TripDays

What paging through Now looks like for the Thailand trip: the poster of each of the ten days, in order.

Two things to see here. The colour changes only when the place changes — 26 and 27 Sep are both Koh Phangan, 1–3 Oct are all Bangkok. And every travel day names where it came from, so 30 Sep reads "Pattaya — from Koh Phi Phi, via Phuket and Bangkok".

This card is a check on the scene assignments, not a component. If two neighbouring days look alike, change a palette in `scenes.json`.
""")

write("DayPager", '<!-- @dsCard group="Scene" height=240 width=390 subtitle="Middle and last day" -->',
  '<div style="display:flex;flex-direction:column;gap:10px;">'
  + f'<div class="tp-poster dawn" style="height:72px">{pager("Day 2 of 10 · Sat 26 Sep", 1)}</div>'
  + f'<div class="tp-poster night" style="height:72px">{pager("Day 9 of 10 · Sat 3 Oct", 8)}</div>'
  + f'<div class="tp-poster day" style="height:72px">{pager("Day 10 of 10 · Sun 4 Oct", 9, nxt=False)}</div></div>',
  """# DayPager

Steps between the days of the trip and shows where today sits among them.

**Provide:** the day number, the trip length, the date as `Sat 26 Sep`, and whether there is a previous and next day. It sits at the top of a ScenePoster and takes that palette's ink.

- The elongated dot is the day on screen; half-strength dots come before it, faint dots after.
- Away from today, the sheet opens with a "Back to today" link. Before the trip, it says how many days until it starts.
- Hide the dots on a trip longer than 16 days; the caption still says where you are.
- On the first or last day, disable that arrow and leave it in place at 40% so nothing shifts.
- Swiping the poster left or right does the same as the arrows.
- Don't write "Day 2" alone — always "Day 2 of 10" with the weekday and date.
""")

write("StayCard", '<!-- @dsCard group="Stay" height=380 width=390 subtitle="Tonight\'s stay" -->',
  stay(),
  """# StayCard

Where you sleep: the name, the address, one tap to get there or call, the host's own directions and the booking reference.

**Provide:** the stay's name and Latin address; its place id or coordinates for the Map link; its phone number in international form; the host's note if there is one; the booking reference if there is one; and a nights pill ("2 nights", or "night 2 of 2" on the second night).

- Do show the note straight under the actions — it matters most when the map is wrong.
- Do hide the booking row when there's no reference, rather than showing an empty value.
- Don't show the Thai-script address here; it's stored but not displayed.
- No hotel added yet? Use an AddPrompt ("Where are you staying?") instead of a StayCard.
""")

write("Actions", '<!-- @dsCard group="Stay" height=90 width=390 subtitle="Map · Call · WA" -->',
  actions(),
  """# Actions

The three things you do with a stay: open it in Maps, call it, message or call it on WhatsApp.

**Provide:** a Google Maps place link using the place id (`/maps/search/?api=1&query=…&query_place_id=…`), a `tel:` link in international form, and a `https://wa.me/<digits>` link from the same number.

- Map is the one primary action — filled `brand`. Directions are one tap away on the Maps place page, so there is no separate Go button: a bare `/maps/dir/` link hung on Android instead of routing.
- WhatsApp is labelled "WA" beside its icon, to keep the row even; its `aria-label` says "WhatsApp".
- Call and WhatsApp are `brand-soft`. Both need the phone number; with no number, Map fills the row alone.
- WhatsApp needs the country code. A local number starting with 0 gets the trip country's code (66 for Thailand).
- Don't rebuild maps, directions or messaging in the app — these links hand off to Maps, the dialler and WhatsApp.
""")

write("Note", '<!-- @dsCard group="Stay" height=110 width=390 subtitle="From your host" -->',
  NOTE,
  """# Note

Free text someone gave you that no map knows — host directions, a door code, where the taxi really stops.

**Provide:** the text, and who it's from ("From your host"). Keep the writer's words; don't rewrite them.

- Do place it right below a StayCard's actions.
- Don't use it for things the app should structure — times, references and addresses have their own fields.
""")

write("Journey", '<!-- @dsCard group="Transit" height=360 width=390 subtitle="Four cities, three legs, one day" -->',
  '<div class="tp-label-row"><span class="tp-label">Today’s journey</span><span class="tp-count">3 legs</span></div>'
  + '<div class="tp-journey" style="margin-top:14px">'
  + stub("ferry", "Ferry", "Koh Phi Phi → Phuket") + LINK
  + ticket("flight", "Flight", "[AIRLINE] [FLIGHT NO.]", "Phuket", "[DEPARTS]", "Bangkok", "[ARRIVES]", "PNR", "[PNR]") + LINK
  + prompt("add", "Bangkok → Pattaya", "Your flight lands in Bangkok. How are you getting to Pattaya?")
  + '</div>',
  """# Journey

Every leg of today's movement, in order, joined by a dotted line.

**Provide:** the day's legs in order. Each renders as a Ticket (details added), a TransitStub (mode only) or an AddPrompt (nothing, or a gap the app has found).

- Do count the legs in the label row: "3 legs".
- Do add an AddPrompt when a leg ends somewhere other than tonight's place — a flight into Bangkok when you're sleeping in Pattaya.
- Don't mark any leg as a warning. Missing is not wrong.
""")

write("Ticket", '<!-- @dsCard group="Transit" height=390 width=390 subtitle="Short names share a line; long ones stack" -->',
  '<div style="display:flex;flex-direction:column;gap:12px;">'
  + ticket("flight", "Flight", "[AIRLINE] [FLIGHT NO.]", "Phuket", "[DEPARTS]", "Bangkok", "[ARRIVES]", "PNR", "[PNR]")
  + ticket("flight", "Flight", "[AIRLINE] [FLIGHT NO.]", "Bangkok", "[DEPARTS]", "Bangalore", "[ARRIVES]", "PNR", "[PNR]")
  + '</div>',
  """# Ticket

A leg you've added details for, drawn as a ticket stub: the operator and number, both ends with their times, and the reference below the perforation.

**Provide:** the mode and its icon; carrier and number (a flight number, a train number); both ends as place names; departure and arrival as `09:00`; and the reference with its label — "PNR" for a flight, "Booking ref" for anything else.

- Do use place names for the ends, not airport codes, unless the airport itself matters.
- Show only fields that were entered. With no times, drop the time lines; with no reference, drop the perforation and footer.
- Two ends share a line only while they fit. When the names together run past 14 characters — Bangkok and Bangalore — stack them: departure above arrival, each time on the right. Never shrink or clip a place name to make it fit.
- On the TicketScreen the ends are always stacked, at the larger size.
- A reference is always copyable: an icon-only copy button beside it here, a labelled one on the TicketScreen. The icon turns to a tick for a moment after the tap.
- Tapping the ticket opens the hop. The whole card is one hit area laid underneath, so the copy button is the only other thing a tap can land on.
""")

write("TicketScreen", '<!-- @dsCard group="Screens" height=1240 width=390 subtitle="One flight, everything you need for it" -->',
  '<div style="width:390px;display:flex;flex-direction:column;">'
  + f'<div class="tp-head"><button type="button" class="tp-back" aria-label="Back">{icon("prev",20)}</button>'
  + '<span class="tp-lines"><span class="tp-head-title">Flight · Sun 4 Oct</span><span class="tp-meta">Bangkok → Bangalore</span></span></div>'
  + '<div class="tp-screen">' + hero_ticket()
  + '<div class="tp-actions">'
  + f'<a class="tp-act primary" href="#">{icon("map",17)}Airport</a>'
  + f'<a class="tp-act" href="#">{icon("status",17)}Status</a>'
  + f'<a class="tp-act" href="#">{icon("link",17)}Check in</a></div>'
  + '<div class="tp-rule" aria-hidden="true"></div>'
  + '<span class="tp-label">E-ticket</span>'
  + doc_filled("E-ticket", "PDF · 3 pages")
  + '<div class="tp-label-row"><span class="tp-label">Boarding passes</span><span class="tp-count">1 of 4</span></div>'
  + doc_filled("Shlok", "Boarding pass · image")
  + doc_empty("Rishabh", "Add a boarding pass — PDF or screenshot")
  + doc_empty("Rohan", "Add a boarding pass — PDF or screenshot")
  + doc_empty("Meera", "Add a boarding pass — PDF or screenshot")
  + '<div class="tp-rule" aria-hidden="true"></div>'
  + '<div class="tp-fact"><span>Gate</span><b>[GATE]</b></div>'
  + '<div class="tp-fact"><span>Seats</span><b>[SEATS]</b></div>'
  + '<div class="tp-fact"><span>Baggage</span><b>20 kg checked, 7 kg cabin</b></div>'
  + '<div class="tp-rule" aria-hidden="true"></div>'
  + '<span class="tp-label">Next</span>'
  + prompt("add", "Bangkok → Pattaya", "Your flight lands in Bangkok. How are you getting to Pattaya?")
  + '<button type="button" class="tp-edit">Edit this flight</button>'
  + '</div></div>',
  """# TicketScreen

One hop of a journey — a flight, a ferry, a bus — on a screen of its own. Tapping a Ticket or TransitStub on a day, or a ticket on the Tickets tab, opens this for that hop only.

It's ordered by the moments you open it:

1. **Before you leave** — the hero ticket: operator and number, both ends with terminal and time. Then the actions: **Airport** (or Pier, or Pick-up) opens the departure point in Maps; **Status** opens Google's live flight status for the flight number; **Check in** opens the airline's page if one was saved.
2. **At the counter** — the PNR, large, with Copy, under the perforation. The E-TICKET below it.
3. **At the gate** — BOARDING PASSES, one slot per traveller, then gate and seats. A filled slot opens the pass full screen and keeps the phone awake.
4. **On arrival** — NEXT: the next hop, the gap the app can see, or tonight's stay. It opens that, so the day is one tap away.

**Provide:** the hop, the trip's travellers, the hop's documents, and the next step.

- The header's back button and the phone's back gesture do the same thing.
- A ferry, bus or van has the same screen: Pier or Pick-up, then Call and WA to the operator; no Status. Its files go under TICKET, with no per-person slots.
- Show only details that were entered. No gate yet means no gate row, not "Gate: —".
- Edit opens the form for this hop alone.
""", pad=False)

write("DocumentSlot", '<!-- @dsCard group="Transit" height=170 width=390 subtitle="Filled, and waiting for a file" -->',
  '<div style="display:flex;flex-direction:column;gap:10px;">'
  + doc_filled("Shlok", "Boarding pass · image")
  + doc_empty("Rishabh", "Add a boarding pass — PDF or screenshot") + '</div>',
  """# DocumentSlot

A place for one file: an e-ticket, a boarding pass, a ferry ticket photo.

**Filled** looks like a TransitStub with a brand "View" chip; tapping opens the file full screen. **Empty** is an AddPrompt with the upload icon; tapping opens the phone's file picker, which offers the camera, photos and files.

**Provide:** the slot's name (the traveller's name for a boarding pass, "E-ticket", "Ticket") and one line: what it is and its type when filled; "Add … — PDF or screenshot" when empty. While uploading, the meta line reads "Uploading…".

- PDFs and images only, up to 10 MB.
- Files are private to you, and kept on the phone after the first time they're seen, so they open with no signal.
- Remove lives in the full-screen view, behind a confirmation — never a one-tap × on the slot.
""")

write("TransitStub", '<!-- @dsCard group="Transit" height=90 width=390 subtitle="Mode chosen, no details" -->',
  stub("ferry", "Ferry", "Surat Thani → Koh Phangan"),
  """# TransitStub

A leg where you know how you're going but haven't added — and may never add — the details: "Ferry, on the day".

**Provide:** the mode and its icon ("Ferry", or "Ferry, then taxi" for two modes), and `From → To`. The chip always reads "On the day".

- This is the normal state for ferries and taxis. It is neutral grey on purpose.
- Tapping it opens the leg so details can be added; once they are, it becomes a Ticket.
- Never write "Not booked". Never use a warning colour.
""")

write("AddPrompt", '<!-- @dsCard group="Transit" height=190 width=390 subtitle="Nothing added yet" -->',
  '<div style="display:flex;flex-direction:column;gap:12px;">'
  + prompt("add", "Bangkok → Pattaya", "Your flight lands in Bangkok. How are you getting to Pattaya?")
  + prompt("bed", "Where are you staying?", "No hotel added for Pattaya yet") + '</div>',
  """# AddPrompt

An empty slot phrased as a question, for something that hasn't been added: a leg with no transport, a night with no hotel, or a gap the app has spotted.

**Provide:** a question ("How are you getting there?", "Where are you staying?") and one line of context. Use the plus icon for transport and the bed icon for a stay.

- Do ask, don't accuse: "How are you getting to Pattaya?", never "Missing transport".
- The dashed edge is decorative; the question carries the meaning.
- Don't count prompts as warnings anywhere else in the app.
""")

write("SavedPlace", '<!-- @dsCard group="Saved" height=470 width=390 subtitle="Category in the icon, the note one tap away" -->',
  '<div class="tp-root" style="padding:16px;">'
  + saves(save_row(**BKK_SAVES[0]),
          save_row(**BKK_SAVES[2], open_=True),
          save_row(**BKK_SAVES[4]),
          save_row(**BKK_SAVES[5]),
          save_row(**BKK_BEEN[0]))
  + '</div>',
  """# SavedPlace

One thing you want to do in a place: a restaurant from a friend, a temple from a reel, a go-karting track. It belongs to the **place**, never to a date.

**Provide:** the name; a category, which is the icon; the note you wrote; and the map location, when there is one.

- **The icon is the category.** Food & drink, Sights, Entertainment, Activities, Outdoors, Shopping — one icon each, so a list reads at a glance without a word of label. No category falls back to a bookmark.
- The category is never spelled out beside the name. The second line is **your note** — the dish, the plan to book, who told you. Only when there is no note does the category name take that line, so no row is ever bare.
- The note is **one line on the row**. Tapping opens the row in place: the whole note, then *Been there*, *Share* and *Edit*. No screen to go to and come back from.
- *Share* sends that one place — name, category, the place it's in, your note and a Maps link — for when a friend asks about one thing, not the list.
- **Today's hours** sit under the name when Google has them, on the place's own clock: *Open · closes 18:00* in `brand`, *Closed · opens 16:00* or *Opens Sat 09:00* muted. The same line as the MapCard. No hours, no line; never on a place you've been.
- **Map** when we know where it is, nothing when we don't — an idea with nowhere attached is the same row, and that is how an experience fits.
- Been there: the same row, stepped back — muted name, a tick for its icon, no fill. Never struck through, never hidden.
- Don't put an address on the row. Maps has the address; the row has the reason.
- Don't keep the link it came from. You saved the place, not the reel.
""")


CASH_FOUR = ["Shlok", "Rishabh", "Rohan", "Kabir"]

def chips_row(names, pressed=(), tick=False):
    return '<div class="tp-chips">' + "".join(
        f'<button type="button" class="tp-filter" aria-pressed="{"true" if n in pressed else "false"}">'
        f'{icon("tick",13) if tick and n in pressed else ""}{n}</button>' for n in names) + '</div>'

def cash_row(total="฿2,000", meta="Buckets, Full Moon entry", count="2 spends"):
    return ('<div class="tp-label-row"><span class="tp-label">Cash</span>'
            f'<span class="tp-count">{count}</span></div>'
            '<div class="tp-cashrow"><button type="button" class="tp-cashrow-hit" aria-label="All cash on the trip"></button>'
            f'<span class="tp-well">{icon("cash")}</span>'
            f'<span class="tp-lines"><span class="tp-cash-total">{total}</span><span class="tp-meta">{meta}</span></span>'
            f'<button type="button" class="tp-head-add" aria-label="Log cash">{icon("add",20)}</button></div>')

write("CashRow", '<!-- @dsCard group="Cash" height=250 width=390 subtitle="The foot of every day: today\'s cash, and a +" -->',
  '<div class="tp-root tp-sheet" style="margin:0;">' + cash_row()
  + '<div class="tp-rule" aria-hidden="true"></div><span class="tp-label">Cash</span>'
  + prompt("cash", "Spent cash?", "Note how much, and Splitwise gets it later in one go") + '</div>',
  """# CashRow

What a day screen gains, last in the sheet: the cash spent that day, and a **+** to log the next.

**Provide:** the day's spends, the trip's currency and timezone.

- The total is the point, in the display face. Under it, what the money went on, newest first: two names, then "and 3 more".
- **The + logs a spend** on that day, straight to the keypad. Tapping anywhere else on the row opens the trip's cash (see **CashScreen**).
- A spend belongs to the day it happened **in the trip's timezone** — the songthaew at 03:10 is the next day's, as the calendar says.
- No cash yet is a quiet prompt, *Spent cash?*, never a warning. Most days have none.
- It sits last: the stay and the saves are the day; cash is a note you make as you go.
""", pad=False)

write("CashSheet", '<!-- @dsCard group="Cash" height=640 width=390 subtitle="Two taps and an amount" -->',
  '<div class="tp-root" style="position:relative;width:390px;height:640px;background:rgba(16,37,41,.45);display:flex;align-items:flex-end;">'
  + '<form class="tp-go tp-cashsheet"><div class="tp-grab" aria-hidden="true"></div>'
  + '<span class="tp-label">Cash &middot; Sat 26 Sep</span>'
  + '<label class="tp-amount"><span>฿</span><input type="text" value="800" aria-label="How much"></label>'
  + '<div class="tp-cashfield"><span class="tp-cashlabel">What</span>'
  + chips_row(["Buckets", "Songthaew", "Food", "Entry"], pressed=("Entry",))[:-6]
  + f'<button type="button" class="tp-filter" aria-pressed="false">{icon("add",14)}Other</button></div></div>'
  + '<div class="tp-cashfield"><span class="tp-cashlabel">Paid by</span>' + chips_row(CASH_FOUR, pressed=("Shlok",)) + '</div>'
  + '<div class="tp-cashfield"><span class="tp-cashlabel">For &middot; everyone, ฿200 each</span>' + chips_row(CASH_FOUR, pressed=CASH_FOUR, tick=True) + '</div>'
  + '<button type="submit" class="tp-primary">Log it</button></form></div>',
  """# CashSheet

Logging cash: two taps and an amount, with no signal needed. A sheet over the day, like the GoSheet — back closes it.

**Provide:** the day, the trip's travellers and currency, and the recent spends for their names.

- **The amount comes first, with the keypad already up**, in the trip country's currency. Nothing else is required: an amount alone is a spend.
- **What** is one tap from the last few things you named, then *Food*, *Drinks*, *Taxi*, *Entry*. *Other* types a new one.
- **Paid by** is you unless you change it; **For** is everyone unless you tap someone off — for "sometimes I paid for just two". The label says how it splits: *everyone, ฿200 each*.
- One traveller, or none named: no Paid by, no For. It's just your cash.
- Editing the same sheet adds *Already in Splitwise* and, apart from the save, *Delete this spend* — which asks first and names what goes.
- A spend logged today takes the moment it's logged. One added from an earlier day's screen is that day's, at midday.
""", pad=False)

write("CashScreen", '<!-- @dsCard group="Cash" height=1080 width=390 subtitle="Into Splitwise as one entry per payer" -->',
  '<div style="width:390px;display:flex;flex-direction:column;">'
  + '<div class="tp-root"><div class="tp-head">'
  + f'<button type="button" class="tp-back" aria-label="Back">{icon("prev",20)}</button>'
  + '<span class="tp-lines"><span class="tp-head-title">Cash</span>'
  + '<span class="tp-meta">฿2,800 on the trip &middot; 5 spends</span></span>'
  + f'<button type="button" class="tp-head-add" aria-label="Log cash">{icon("add",20)}</button></div></div>'
  + '<div class="tp-root tp-screen">'
  + '<div class="tp-label-row"><span class="tp-label">Not in Splitwise yet</span><span class="tp-count">5 spends</span></div>'
  + '<div class="tp-batch"><div class="tp-batch-top"><span class="tp-lines"><span class="tp-item">Cash &middot; 26 Sep&ndash;28 Sep</span>'
  + '<span class="tp-meta">Paid by Shlok &middot; 5 spends</span></span><span class="tp-batch-total">฿2,800</span></div>'
  + '<div class="tp-perf" aria-hidden="true"></div><div class="tp-batch-shares">'
  + '<span class="tp-meta">In Splitwise: split by exact amounts</span>'
  + "".join(f'<div class="tp-fact"><span>{n}</span><b>{a}</b></div>' for n, a in
            [("Shlok", "฿880"), ("Rishabh", "฿720"), ("Rohan", "฿600"), ("Kabir", "฿600")])
  + '</div><div class="tp-batch-acts">'
  + f'<button type="button" class="tp-act">{icon("copy",16)}Copy details</button>'
  + f'<a class="tp-act" href="#">{icon("link",16)}Open Splitwise</a></div>'
  + f'<button type="button" class="tp-primary tp-batch-done">{icon("tick",18)}Done, it&rsquo;s in Splitwise</button></div>'
  + f'<button type="button" class="tp-share tp-cash-share">{icon("share",16)}Share</button>'
  + '<div class="tp-cashday"><div class="tp-label-row"><span class="tp-label">Sat 26 Sep</span><span class="tp-count">฿2,000</span></div>'
  + "".join(f'<button type="button" class="tp-spend"><span class="tp-lines"><span class="tp-item">{w}</span>'
            f'<span class="tp-meta">paid by Shlok &middot; for {f}</span></span><b>{a}</b></button>'
            for w, f, a in [("Buckets", "all 4", "฿1,200"), ("Full Moon entry", "all 4", "฿800")])
  + '</div></div></div>',
  """# CashScreen

The trip's cash, and the hand-off to Splitwise. Reached from any day's cash row.

**Provide:** every spend, the travellers, the currency and timezone.

- **Not in Splitwise yet** comes first: everything not yet entered, as **one expense per payer** — Splitwise's free plan caps expenses a day, so this is the fewest there can be.
- Each batch shows its days, its total, and **each person's exact share**, worked out to the satang with any leftover on the payer, so the shares always add up — Splitwise refuses an exact split that doesn't.
- **Copy details** puts the itemised list on the clipboard for Splitwise's notes. **Open Splitwise** opens the app, or its store page. **Done** marks the batch as entered; it stays in the list with an *In Splitwise* chip, and editing a spend can undo it.
- **Share** sends the same summary to the group's WhatsApp.
- Then every spend, by day, newest first; tapping one edits it.
- Not here, on purpose: card spends, budgets, charts, conversion, settling up. Splitwise does those.
""", pad=False)

write("SavedSection", '<!-- @dsCard group="Saved" height=240 width=390 subtitle="On a day, and before anything is saved" -->',
  '<div class="tp-root tp-sheet" style="margin:0;">' + saved_section()
  + '<div class="tp-rule" aria-hidden="true"></div>' + saved_empty("Phuket") + '</div>',
  """# SavedSection

What a day screen gains: one row, under tonight's stay, for the place's whole list.

**Provide:** the place, how many are still to go, and the first few names.

- The names are the point. "5 still to go" alone tells you nothing; "Jay Fai and 4 more" reminds you what's in there without opening it. **One name**, then the count: place names run long, and three of them made the row taller than the stay above it.
- It shows on **every day of that place** — the same list, seen from whichever day you're on. Nothing is saved to a date and nothing is duplicated.
- Empty is an AddPrompt, never a warning: "Somewhere you want to go in Phuket?"
- It sits after the stay. The stay is tonight's certainty; this is optional.
""")

write("SavedScreen", '<!-- @dsCard group="Screens" height=1040 width=390 subtitle="Everything saved for Bangkok" -->',
  '<div style="width:390px;display:flex;flex-direction:column;">'
  + '<div class="tp-root"><div class="tp-head">'
  + f'<button type="button" class="tp-back" aria-label="Back">{icon("prev",20)}</button>'
  + '<span class="tp-lines"><span class="tp-head-title">Bangkok</span>'
  + '<span class="tp-meta">1&ndash;4 Oct &middot; 3 nights &middot; Riva Surya</span></span>'
  + f'<button type="button" class="tp-head-add" aria-label="Add a place">{icon("add",20)}</button></div>'
  + band("Bangkok") + '</div>'
  + '<div class="tp-root tp-screen">'
  + listbar(BKK_CHIPS)
  + '<div class="tp-label-row"><span class="tp-label">To go</span><span class="tp-count">6</span></div>'
  + saves(*[save_row(**x) for x in BKK_SAVES])
  + '<div class="tp-rule" aria-hidden="true"></div>'
  + '<div class="tp-label-row"><span class="tp-label">Been there</span><span class="tp-count">2</span></div>'
  + saves(*[save_row(**x) for x in BKK_BEEN])
  + '</div></div>',
  """# SavedScreen

Everything saved for one place, on a screen of its own — reached from the day you're there, or from that stay on the Trip tab. A full screen like the TicketScreen: a back button, and the phone's back gesture closes it.

**Provide:** the place, the dates you're there and tonight's hotel; the list, split into **To go** and **Been there**.

- A strip of the place's own scene sits under the header — the same scene as that place's poster, drawn **without the name**, since the header already said where you are. It is a window onto the poster, so it must be positioned to miss the words and catch the light.
- **Filter chips** sit above the list once it holds more than one kind of thing: **All**, then each category the place actually has, in the fixed order, each with its count — then **Other** for saves with no category, so nothing is out of reach. Words and an icon, never an icon alone. One chosen at a time; tapping it again, or All, shows everything. The chip filters To go and Been there alike, and counts both.
- **Share** leads the chip row and never scrolls away. It sends **what the screen shows** as one message through the phone's share sheet: this place only, only the chosen chip, been-there places included — each as its name, your note and a Maps link. No headings and no categories in the message; it's the list, not the filing. Other places never come along — you share Bangkok from Bangkok.
- To go first, in the order they were saved. Been there last, stepped back, with a count.
- **Adding is the + in the header**, last in the row, so it's one tap from anywhere in a long list. An empty list has no list to scroll, so it gets the AddPrompt instead: "Somewhere you want to go in Bangkok?"
- Don't rank, score or recommend. Tripper holds what you saved and why; it doesn't have opinions.
""", pad=False)

def map_pin(left, top, ico, label="", cls=""):
    lab = f'<span class="tp-pin-label">{label}</span>' if label else ""
    size = 22 if "on" in cls.split() else 11 if "been" in cls.split() else 17
    return (f'<div class="tp-pin {cls}" style="left:{left}px;top:{top}px">'
            f'<button type="button" aria-label="{label or "Been there"}">{icon(ico, size)}{lab}</button></div>')

TODAY = ' class="today"'
GRAND_PALACE_WEEK = [("Mon", "08:30–15:30"), ("Tue", "08:30–15:30"), ("Wed", "08:30–15:30"),
                     ("Thu", "08:30–15:30"), ("Fri", "08:30–15:30"), ("Sat", "08:30–15:30"),
                     ("Sun", "08:30–15:30")]

write("MapCard", '<!-- @dsCard group="Saved" height=760 width=390 subtitle="A tapped pin: when, how far, and what is next to it" -->',
  '<div class="tp-root" style="position:relative;width:390px;height:760px;overflow:hidden;background:#F3F4F1;">'
  + map_pin(60, 40, "bed", "Riva Surya", "hotel")
  + map_pin(250, 34, "food", "Jay Fai")
  + map_pin(300, 110, "tick", "", "been")
  + map_pin(210, 150, "tick", "", "been")
  + map_pin(70, 160, "sights", "Wat Arun")
  + map_pin(175, 172, "sights", "Wat Pho")
  + map_pin(160, 96, "sights", "Grand Palace", "on")
  + '<div class="tp-you" style="left:110px;top:70px"></div>'
  + '<div class="tp-mapcard"><div class="tp-grab" aria-hidden="true"></div>'
  + f'<div class="tp-mapcard-top"><span class="tp-well">{icon("sights")}</span>'
  + '<span class="tp-lines"><span class="tp-mapcard-name">Grand Palace</span>'
  + '<span class="tp-meta">Sights &middot; 1.2 km from you &middot; about 20 min walk</span></span></div>'
  + f'<div class="tp-hoursrow">{hours_line("Open · closes 15:30")}'
  + f'<button type="button" class="tp-weekbtn" aria-expanded="true">The week{icon("down",14)}</button></div>'
  + '<dl class="tp-week">' + "".join(
      f'<dt{TODAY if d == "Thu" else ""}>{d}</dt><dd{TODAY if d == "Thu" else ""}>{h}</dd>'
      for d, h in GRAND_PALACE_WEEK) + '</dl>'
  + f'<button type="button" class="tp-closest">{icon("saved",15)}<span>Closest save</span><b>Wat Pho</b>'
  + f'<span>&middot; 600 m</span><span class="tp-closest-go">{icon("next",15)}</span></button>'
  + f'<div class="tp-station"><b>{icon("train",15)}Sanam Chai</b>nearest station &middot; 650 m</div>'
  + '<p class="tp-save-note">Go early. Long trousers, no shorts.</p>'
  + f'<div class="tp-mapcard-acts"><a class="tp-act primary" href="#">{icon("map",18)}Map</a>'
  + f'<button type="button" class="tp-act">{icon("tick",18)}Been there</button></div></div>'
  + '</div>',
  """# MapCard

What a tapped pin opens on a place's map: everything that decides whether you go now, and how you get there. The list is the record; this card is for choosing.

**Provide:** the save; where you are, once you've asked; tonight's hotel; the place's other saves; the nearest station; the trip's timezone.

- **How far, from where it matters.** From you once you've tapped locate (remembered until the app closes), otherwise from the hotel. Up to **2 km** — the owner's own walking limit — it adds *about N min walk*: the straight line plus a third for streets, at 80 m a minute, rounded to 5. Beyond 2 km, the distance alone: that's a ride, and **Map** has the ride apps.
- **Today's hours, on the place's own clock** — the trip's timezone, never the phone's. *Open · closes 15:30*, *Closed · opens 18:00*, *Opens tomorrow 09:00*, *Opens Sat 09:00*, *Open 24 hours*. Open is `brand`; closed is muted. Never a warning colour, never "closing soon": closed isn't an error. No hours from Google, no line.
- **The week** opens all seven days, Monday first, today in `ink`.
- **The closest save still to go**, and how far. A tap moves the card and the map to it, so a cluster can be walked one save at a time. Places you've been are never next.
- The **nearest station** within 2 km, as before. None, no line.
- Your note, then **Map** and **Been there**.
- Last entry and last slots aren't in Google's hours. They belong in the note.

**Pins.** A save is its category icon on `brand`; the tapped one grows and names itself. A place you've been shrinks to a small tick with no label, beneath the rest, so the map empties as the trip goes — it still opens its card. Your hotel is the one square pin. You appear only when you ask.
""", pad=False)

write("AddSaved", '<!-- @dsCard group="Saved" height=1120 width=390 subtitle="Searching, then chosen" -->',
  '<div style="width:390px;display:flex;flex-direction:column;">'
  + '<div class="tp-root"><div class="tp-head">'
  + f'<button type="button" class="tp-back" aria-label="Back">{icon("prev",20)}</button>'
  + '<span class="tp-lines"><span class="tp-head-title">Add to Bangkok</span></span></div></div>'
  + '<div class="tp-root tp-screen"><div class="tp-form">'
  + field("What is it?",
          f'<div class="tp-search">{icon("search",19)}'
          '<input class="tp-input" type="text" value="jay fai" aria-label="Search for a place">'
          '</div>'
          '<div class="tp-results">'
          '<button type="button" class="tp-result"><span class="tp-item">Jay Fai</span>'
          '<span class="tp-meta">327 Maha Chai Rd, Samran Rat, Bangkok</span></button>'
          '<button type="button" class="tp-result"><span class="tp-item">Jay Fai Thai Cuisine</span>'
          '<span class="tp-meta">Phra Nakhon, Bangkok</span></button>'
          '<button type="button" class="tp-result">'
          '<span class="tp-item">Save &ldquo;jay fai&rdquo; as a name</span>'
          '<span class="tp-meta">No location &mdash; it shows without a Map button</span></button></div>')
  + '</div><div class="tp-rule" style="margin:var(--space-24) 0" aria-hidden="true"></div>'
  + '<div class="tp-form">'
  + field("What is it?",
          f'<div class="tp-found"><span class="tp-well">{icon("map")}</span>'
          '<span class="tp-lines"><span class="tp-item">Bangkok Kart Arena</span>'
          '<span class="tp-meta">99 Rama IX Rd, Huai Khwang</span></span>'
          '<button type="button" class="tp-act">Change</button></div>')
  + field("Category", picker("activity"))
  + field("Note", '<textarea class="tp-input" aria-label="Note">Take the 15-lap plan, not the 10.\n'
                  'About 800 baht each. Closed Mondays.</textarea>')
  + '<button type="button" class="tp-primary">Save to Bangkok</button>'
  + '</div></div></div>',
  """# AddSaved

Adding a place. Capture is the step every personal travel tool dies on: if this takes more than a few seconds you stop saving, and an empty list is worthless.

**Provide:** the place you're adding to. Everything but the name is optional.

- **One field to start.** Type, and Maps suggests places near that place. Pick one and it becomes a card with the address — name and location in two taps.
- The last suggestion is always **"Save ... as a name"**. A massage, a friend's recommendation with no address, anything Maps doesn't know: it saves without a location and shows without a Map button. Nothing is ever blocked on a lookup.
- **Category is picked, never typed** — eight tiles, icon above the word, one tap. It becomes the row's icon, so it earns its tap. Leaving it unset is allowed.
- **Note** is the field that matters six weeks later: which dish, which plan, who told you. Several lines are fine; the row shows the first and opens for the rest.
- One button, and it names where it's going: "Save to Bangkok". You are never asked which day.
- Editing a saved place is this same form, with Remove at the bottom.
""", pad=False)

write("Documents", '<!-- @dsCard group="Screens" height=1640 width=390 subtitle="Tickets & docs: tickets first, then every document" -->',
  '<div style="width:390px;display:flex;flex-direction:column;">'
  + '<div class="tp-root tp-screen">'
  + '<h1 style="margin:0;font:800 24px/1.15 var(--font-display)">Tickets &amp; docs</h1>'
  + '<span class="tp-label">Fri 25 Sep &middot; Bangalore &rarr; Surat Thani</span>'
  + ticket("flight", "IndiGo", "6E 1049", "BLR", "23:55", "HKT", "05:10", "PNR", "[PNR]")
  + '<span class="tp-label">Sun 4 Oct &middot; Bangkok &rarr; Bangalore</span>'
  + ticket("flight", "IndiGo", "6E 1050", "BKK", "21:40", "BLR", "00:35", "PNR", "[PNR]")
  + '<div class="tp-desk">'
  + '<div class="tp-label-row"><span class="tp-label">At the desk</span>'
    f'<button type="button" class="tp-showall">{icon("passport",15)}Show all</button></div>'
  + '<span class="tp-count">Check-in and immigration &middot; Phuket &middot; Fri 25 Sep</span>'
  + doc_row("passport", "Passport &middot; Shlok", "passport-photo-page.jpg")
  + doc_row("passport", "Passport &middot; Rishabh", "The photo page, as a photo or a PDF", filled=False)
  + doc_row("arrival", "Arrival card (TDAC) &middot; Shlok", "tdac-confirmation.pdf")
  + doc_row("arrival", "Arrival card (TDAC) &middot; Rishabh",
            "Filed online within 3 days of landing, at tdac.immigration.go.th", filled=False)
  + doc_row("flight", "Onward ticket", "IndiGo &middot; Bangkok &rarr; Bangalore")
  + doc_row("bed", "First night", "Blu Monkey Hub")
  + '</div>'
  + group("For the road", "",
      doc_row("licence", "Driving licence &middot; Shlok",
              "Your licence and International Driving Permit, if you&rsquo;ll drive or ride", filled=False)
      + doc_row("insurance", "Travel insurance", "policy-2026.pdf")
      + doc_row("file", "Scooter rental agreement", "IMG_2031.jpg")
      + prompt("add", "Something else", "Name it, then choose the file"))
  + group("Stays", "6",
      doc_row("bed", "Surat Thani", "Blu Monkey Hub")
      + doc_row("bed", "Koh Phangan", "The booking confirmation for Villa Archie", filled=False)
      + doc_row("bed", "Phuket", "The booking confirmation", filled=False))
  + '</div>'
  + '<div class="tp-root" style="padding:20px;border-top:1px solid var(--line);">'
  + '<span class="tp-label" style="display:block;margin-bottom:8px">The door on day one</span>'
  + stub("passport", "At the desk", "Passport, arrival card, onward ticket and first night", chip=None)
  + '</div>' + TABS.replace(' aria-current="page">Now', '>Now').replace('class="tp-tab">Tickets', 'class="tp-tab" aria-current="page">Tickets') + '</div>',
  """# Documents

The third tab, **Tickets & docs**: everything you show someone, in the tab you reach for. Documents are organised by **when you'll need them**, not by what kind of file they are.

**Provide:** the trip, its stays and legs, its travellers, and every uploaded document.

- **Tickets come first, exactly as they've always been**: every hop with details, by leg, times and reference at a glance. Tapping one opens its ticket screen, where its e-ticket and boarding passes are added. Nothing here ever moves behind an extra tap.
- **At the desk** follows, in a calm panel: a passport and an arrival card for each traveller, the onward ticket, the first night's booking — the order an officer asks in. Check-in counters ask for the same set, so it's named for both.
- That group **stores nothing**. The onward ticket is the flight home's e-ticket; the first night is the first stay's booking. They live where they belong and show here as well, so nothing is uploaded twice.
- **Show all** opens the filled desk documents one after another (see **ShowMode**), so the agent can page through without handing the phone back.
- **Empty is a prompt that says where to get it**, never a warning. The icon is the kind even when empty.
- A passport, an arrival card and a licence are **each traveller's**. A solo trip reads "Passport", never "Passport · you".
- A **visa** appears once uploaded. An empty visa slot would suggest you need one, and for most trips you don't.
- **Something else** takes a name first, so it reads "Scooter rental agreement", not IMG_2031.
- **Two doors**: the tab, always there; and on the first day, an *At the desk* row under the journey that opens it.
- Every document is copied to the phone whenever the trip loads with signal, so the desk opens with none.
""", pad=False)


FOOD_TH = [("ไม่กินเนื้อสัตว์", "I don't eat meat"), ("ไม่ใส่หมู ไก่ เนื้อ", "No pork, chicken or beef"),
           ("ไม่ใส่ปลา กุ้ง ปลาหมึก อาหารทะเล", "No fish, prawns, squid or seafood"),
           ("ไม่ใส่น้ำปลา ซอสหอยนางรม กะปิ", "No fish sauce, oyster sauce or shrimp paste"),
           ("ไข่และนมกินได้", "Eggs and milk are fine"), ("ขอบคุณ", "Thank you")]

write("FoodCard", '<!-- @dsCard group="Screens" height=640 width=390 subtitle="Turned round for the cook" -->',
  '<div class="tp-root" style="width:390px;height:640px;display:flex;flex-direction:column;background:var(--surface);">'
  + '<div class="tp-head">'
  + f'<button type="button" class="tp-back" aria-label="Back">{icon("prev",20)}</button>'
  + '<span class="tp-lines"><span class="tp-head-title">Food: no meat</span>'
  + '<span class="tp-meta">Turn the phone round for the cook</span></span></div>'
  + '<div class="tp-food">' + "".join(
      f'<div class="tp-food-line{" lead" if i == 0 else ""}"><b lang="th">{th}</b><span>{en}</span></div>'
      for i, (th, en) in enumerate(FOOD_TH)) + '</div></div>',
  """# FoodCard

A card to turn round and show at every place to eat: what you don't eat, in the country's language, large. Shown like a document — full screen, the screen kept on.

**Provide:** the trip's country. A country without a card gets no row.

- **The country's language, large, for the cook; English underneath, small, for you.** The first line says it all; the rest are the specifics a kitchen needs.
- It names what hides: fish sauce, oyster sauce and shrimp paste are in dishes that look vegetarian. And it says what's fine — eggs and milk — so a dish isn't stripped further than it needs.
- No pronoun or polite particle, so it reads the same whoever holds it.
- It lives in **For the road** on the Tickets & docs tab, with the other things you show people.
- Reading labels stays with Google Translate's camera, which already does it.
- Have the wording checked by a native speaker before relying on it. A wrong card is worse than none.
""", pad=False)

write("ShowMode", '<!-- @dsCard group="Screens" height=700 width=390 subtitle="The desk, one document after another" -->',
  '<div class="tp-root" style="position:relative;width:390px;height:700px;display:flex;flex-direction:column;">'
  + '<div class="tp-head">'
  + f'<button type="button" class="tp-back" aria-label="Close">{icon("close",20)}</button>'
  + '<span class="tp-lines"><span class="tp-head-title">Passport &middot; Shlok</span>'
  + '<span class="tp-meta">At the desk &middot; 1 of 6</span></span></div>'
  + '<div class="tp-viewer-body" style="flex:1;justify-content:center;background:var(--surface-sunk);">'
  + '<div style="width:100%;aspect-ratio:1.42;border:1px solid var(--line);border-radius:var(--radius-dot);background:#FFFFFF;'
    'display:flex;align-items:center;justify-content:center;color:var(--ink-muted);font-size:13px">The photo page you uploaded</div></div>'
  + '<div class="tp-showfoot"><div class="tp-showdots" aria-hidden="true"><i class="on"></i><i></i><i></i><i></i><i></i><i></i></div>'
  + f'<button type="button" class="tp-primary tp-shownext">Next: Passport &middot; Rishabh{icon("next",18)}</button></div>'
  + '</div>',
  """# ShowMode

The document viewer, paging through a set — the desk's passports, arrival cards, onward ticket and first night — for someone across a counter.

**Provide:** the set, in order, and where you are in it.

- The header names the document and where it sits: *At the desk · 1 of 6*. The back button is a close: one tap ends it, as does the phone's back gesture.
- **Next names what's next**, big enough for a stranger to press: *Next: Passport · Rishabh*. On the last one it reads *Done*. A swipe either way pages too.
- **No Remove in show mode.** Someone else is holding the phone; nothing they can tap deletes anything.
- Empty slots are skipped. The screen stays on, as it does for any file.
""", pad=False)

write("DayPicker",'<!-- @dsCard group="Screens" height=780 width=390 subtitle="Ten days, and where each one puts you" -->',
  '<div style="position:relative;height:740px;overflow:hidden;border-radius:14px;border:1px solid var(--line);">'
  + day_picker(current=4, today=0).replace('class="tp-scrim"', 'class="tp-scrim" style="position:absolute;"')
  + '</div>',
  """# DayPicker

Ten days is nine swipes to the far end of a trip. The pager caption is the door out of that: tap **Day 5 of 10** and go straight to the day you meant.

**Provide:** every day of the trip, the day you're on, and which one is today.

- A row answers the only question you have while looking: **where will I be, and when is that?** The place is the line you read; the date is under it; the day number sits at the end, because you know *Bangkok*, not *day seven*.
- The **scene tile** is the place's own poster, shrunk. Consecutive days in one place share a colour, so Bangkok reads as a block of three without counting rows — the same cue you've been swiping past.
- The day you're on is filled, so the list opens by telling you where you already are. **Today** is named in the date line, not given a badge of its own.
- Every day is listed, including travel days. A travel day belongs to where you sleep, exactly as the day screen has it — the list must not invent a second answer.
- This is **by day**. The Trip tab is by place. Neither replaces the other: one is "when am I in Bangkok", the other is "what is my Bangkok booking".
- Don't group, collapse or summarise the rows. Ten days fit; a longer trip scrolls.
""")

write("GoSheet",'<!-- @dsCard group="Saved" height=680 width=390 subtitle="With a country\'s ride apps, and without" -->',
  '<div style="display:flex;flex-direction:column;gap:20px;">'
  + '<div style="position:relative;height:300px;overflow:hidden;border-radius:14px;'
    'border:1px solid var(--line);">'
  + go_sheet("Bangkok Kart Arena", "99 Rama IX Rd, Huai Khwang, Bangkok")
    .replace('class="tp-scrim"', 'class="tp-scrim" style="position:absolute;"')
  + '</div>'
  + '<div style="position:relative;height:250px;overflow:hidden;border-radius:14px;'
    'border:1px solid var(--line);">'
  + go_sheet("A proper Thai massage", "Saved without a location", apps=())
    .replace('class="tp-scrim"', 'class="tp-scrim" style="position:absolute;"')
  + '</div></div>',
  """# GoSheet

What the Map button opens. One button, two taps, and the second tap is the choice you actually have: walk it, or get a car.

**Provide:** the place's name and address, and the trip's country.

- **Google Maps is first and always there.** It is the one link we can be certain of, and it is what the button meant before this sheet existed.
- The ride apps are **the country's**, not a fixed list. Grab and Bolt in Thailand; Uber left South-East Asia in 2018 and Rapido is India only, so neither is offered there. Somewhere we don't know, the sheet is Maps alone — an app that isn't in the country is worse than no app.
- Ride apps need **coordinates**. A place saved as a name shows Maps alone: a car can't drive to a search term.
- The address sits under the name, to read out to a driver. No copy button: Maps and the ride apps carry the place themselves, and the sheet stays short.
- The sheet closes on the back gesture like any screen, and on a tap outside.
- Don't add a second button to a row for rides. The row has one Map button; the choice lives behind it.
""")

write("Sheet", '<!-- @dsCard group="Structure" height=210 width=390 subtitle="Label, rule and a calm block" -->',
  '<div style="display:flex;flex-direction:column;gap:14px;">'
  '<div class="tp-grab" aria-hidden="true"></div>'
  f'<div class="tp-calm"><span class="tp-well">{icon("rest")}</span><span class="tp-lines">'
  '<span class="tp-item">No travel today</span><span class="tp-meta">Your second night on the island.</span></span></div>'
  '<div class="tp-rule" aria-hidden="true"></div>'
  '<span class="tp-label">Tomorrow · Mon 28 Sep</span>'
  + stub("ferry", "Ferry, then taxi", "Koh Phangan → Phuket") + '</div>',
  """# Sheet

The white surface that rises over the poster and holds the day's facts, with its grabber, section labels, dividers and the calm block.

**Provide:** the sections for the day, in the order DayScreen sets. Use a `label` above each section and a `rule` between the journey and the stay.

- The calm block is for plain good news that needs no action: "No travel today".
- Section labels are uppercase `label` text: TODAY'S JOURNEY, TOMORROW · MON 28 SEP.
- Don't nest a card inside a card; each block has a fill or a border, never both plus a shadow.
""")

write("TabBar", '<!-- @dsCard group="Structure" height=64 width=390 subtitle="Now · Trip · Tickets & docs" -->',
  TABS,
  """# TabBar

The three places in the app: **Now** (one screen per day), **Trip** (the whole route as a line) and **Tickets & docs** (every leg with details, then every document — what you show someone).

- The app always opens on Now, never on the tab you left.
- The current tab takes a `brand` top rule and `brand` text; the others are `ink-muted`.
""", pad=False)

write("Chip", '<!-- @dsCard group="Structure" height=56 width=390 subtitle="Neutral and brand" -->',
  '<div style="display:flex;gap:8px;"><span class="tp-chip">On the day</span><span class="tp-chip brand">2 nights</span><span class="tp-chip brand">night 2 of 2</span></div>',
  """# Chip

A few words of status in a pill.

- Neutral (`chip` / `on-chip`) for states that need nothing from you: "On the day".
- Brand (`brand-soft` / `brand`) for facts about a stay: "2 nights", "night 2 of 2".
- Never a warning colour. A chip is never the only place a state is said.
""")

cells = "".join(
  f'<figure style="margin:0;display:flex;flex-direction:column;align-items:center;gap:6px;color:var(--ink);">'
  f'<span class="tp-well" style="background:var(--surface-sunk)">{icon(n, 22)}</span>'
  f'<figcaption class="tp-meta">{n}</figcaption></figure>' for n in ICONS)
icon_rows = "\n".join(f"| `{n}` | {w} | `{inner}` |" for n, (w, inner) in ICONS.items())
write("Icons", '<!-- @dsCard group="Foundations" height=260 width=390 subtitle="The whole set" -->',
  f'<div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:14px 6px;">{cells}</div>',
  f"""# Icons

Every icon Tripper uses: inline stroke SVG on a 24×24 grid, recoloured with CSS `color`.

Wrap each in `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="…" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">`. Transport uses stroke 1.8, actions 2, pager arrows 2.2. Set `aria-hidden` and label the button instead.

| Name | Stroke | Inner markup |
| --- | --- | --- |
{icon_rows}

- Never use emoji in place of an icon.
- A new mode needs a new icon drawn the same way before it ships.
""")

(COMP / "bundle.css").write_text(CSS.strip() + "\n")

# ---------------------------------------------------------------- the app's copy
# The app imports app/design.css: every token as a CSS variable, then the same
# component CSS the previews use. Generated, so the app can't drift from here.
TOKENS = json.loads((ROOT / "tokens.json").read_text())
_vals = {t["name"]: t["value"] for t in TOKENS["color"]["tokens"]}
def _res(v):
    while isinstance(v, str) and v.startswith("{"): v = _vals[v[1:-1]]
    return v
_vars = [f"--{k}:{_res(v)};" for k, v in _vals.items()]
_vars += [f"--font-{k}:{v};" for k, v in TOKENS["type"]["families"].items()]
for group in ("spacing", "radius", "size"):
    _vars += [f"--{t['name']}:{t['value']};" for t in TOKENS[group]["tokens"]]
# A var() naming a token that doesn't exist voids its whole declaration, silently.
_defined = {v.split(":")[0][2:] for v in _vars} | {f"p-{r}" for r in ROLES} | {"p-btn"}
_used = set(_re.findall(r"var\(--([a-z0-9-]+)", CSS))
_missing = sorted(_used - _defined)
if _missing:
    raise SystemExit(f"CSS uses tokens that don't exist: {', '.join(_missing)}")

APP_CSS = ROOT.parent.parent.parent / "app" / "design.css"
APP_CSS.write_text("/* Generated by design/system/build.py from tokens.json and scenes.json. Don't edit. */\n"
                   ":root{" + "".join(_vars) + "}\n" + CSS.strip() + "\n")
print("components:", sorted(p.name for p in COMP.iterdir() if p.is_dir()))

# The app's icon component, from the same ICONS table.
def _jsx(inner):
    return (inner.replace("stroke-width", "strokeWidth").replace("></path>", "/>")
                 .replace("></rect>", "/>").replace("></circle>", "/>"))
_icon_rows = "\n".join(f"  {k}: [{w}, <>{_jsx(inner)}</>]," for k, (w, inner) in ICONS.items())
(ROOT.parent.parent.parent / "components" / "Icons.tsx").write_text(f'''// Generated by design/system/build.py from its ICONS table. Don't edit.
// Inline stroke SVG on a 24x24 grid, coloured by CSS.

import type {{ ReactNode }} from "react";
import type {{ TransitMode }} from "@/lib/types";

const ICONS = {{
{_icon_rows}
}} satisfies Record<string, [number, ReactNode]>;

export type IconName = keyof typeof ICONS;

export function Icon({{ name, size = 19 }}: {{ name: IconName; size?: number }}) {{
  const [w, inner] = ICONS[name];
  return (
    <svg width={{size}} height={{size}} viewBox="0 0 24 24" fill="none" stroke="currentColor"
         strokeWidth={{w}} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {{inner}}
    </svg>
  );
}}

export const MODE_ICON: Record<TransitMode, IconName> = {{
  Flight: "flight", Ferry: "ferry", Van: "van", Train: "train", Bus: "bus", Taxi: "taxi",
}};
''')
