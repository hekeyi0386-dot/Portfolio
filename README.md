# Keyi He — Portfolio (prototype)

Dependency-free static site (HTML / CSS / ES modules). No build step.

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```
Works on GitHub Pages as-is (hash routing: `#/`, `#/project/<slug>`, `#/about` …).

## Editing content
| What | Where |
|---|---|
| Name, positioning, intro, contact links, résumé PDF | `js/data/site.js` |
| Add / remove / reorder projects | `js/data/projects.js` (array order = home order, index, related, prev/next) |
| Project fields | `null` renders a yellow-highlighted placeholder, e.g. `[Project description — to be provided]` |
| Images / video | Set a media slot to `{ type: "image", src, alt }` or `{ type: "video", src, poster }` |
| Case-study sections | `js/views/project.js` → `SECTIONS` (10 sections; content comes from `project.caseStudy`) |
| Colours, type, spacing, motion | `css/tokens.css` |

## Sound
`js/components/sound.js` — original Web Audio synthesis (no audio files, no background music).
- **On by default.** On each load (while sound is on) the header toggle's yellow highlight pulses gently for ~3 s with one delicate "ding" in sync (once per load, never on in-app navigation; if the browser blocks audio it plays after the first click/tap/key and the highlight replays). A plain-text hint — "Sound on · click to turn off" — shows below it for a few seconds. Turning sound off is remembered in `localStorage` (`kh-sound`) and the hint is no longer shown. Browsers forbid audio before a user gesture, so sound starts at the first click/tap/key press. Code: `js/components/soundHint.js`. To make it off by default, change `!== "off"` to `=== "on"` in `sound.js` (`init`).
- Page links (Research, Playground, About, Résumé, Contact) each play a short motif of at most 3 notes, all different (`MOTIFS` in `sound.js`) instead of the generic click + page-change sound.
- Sounds: hover, click, nav click, menu open/close, page out/in, return to Work, sound on/off, and section change. Section sounds fire only when the active sidebar item changes (debounced ~170 ms, 380 ms minimum gap), never per scroll event.
- **Section sounds:** every active-section change (projects on Work, sections on other pages) steps up one scale: do · re · mi · sol · la (C-major pentatonic); scrolling back steps lower. Silent when returning to the hero. Optional per-project override: add `sound: "name"` to a project and a matching entry in `lib` in `sound.js`.
- Everything works without sound; sound never carries information on its own.

## Typography
Combination **A**: Clash Display (display) · Satoshi (body, navigation) · IBM Plex Mono (numbers, coordinates, dates, metadata). Clash Display and Satoshi load from Fontshare (ITF Free Font License), IBM Plex Mono from Google Fonts (OFL) — see the `<link>`s in `index.html`. Roles, weights and tracking live in `css/tokens.css` (`--font-display/-sans/-mono`) and the display rules in `css/views.css`. `typography.html` is the original comparison page. To self-host instead, download the files from the sources and replace the `<link>`s with `@font-face`.

## System notes
- Yellow `#FFD60A` is a signal colour (active nav, hover, progress, markers, "content needed"). It is never used as text on light backgrounds (1.3:1 contrast).
- Motion: char reveals, scroll reveals, preview parallax, yellow page wipe, cursor — all disabled/simplified under `prefers-reduced-motion`. Cursor is only enabled for fine pointers.
- Status: Home, global nav, persistent index, mobile menu and the case-study template are designed. Research / Playground / About / Résumé / Contact are routed stubs awaiting their templates.
