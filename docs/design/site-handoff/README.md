# Handoff: Ballast Marketing Site — "The Instrument"

## Overview
A single-page marketing site for **Ballast** (github.com/theogandolphe/ballast), an open-source CLI for compliance-as-code for AI systems. The design is an amber-phosphor CRT/TUI instrument: the hero is a *working terminal* that replays the repo's committed agent-run cassettes and accepts visitor input, plus a "stability gauge" that renders live GitHub stars as ballast. Deep-linkable "moments" (from the recorded run) are built for LinkedIn sharing.

## About the Design Files
The file in this bundle (`ballast-site.html`) is a **design reference created in HTML** — a prototype showing intended look and behavior, not production code to copy directly. The task is to **recreate this design in the target codebase's environment**. The Ballast repo already serves a static page from `site/index.html` (Vercel) — the natural target is a plain static HTML/CSS/JS page (no framework needed), replacing `site/index.html`. All interactivity is small enough for vanilla JS.

## Fidelity
**High-fidelity.** Colors, typography, spacing, copy, and interactions are final. Recreate pixel-perfectly. All copy is drawn from the repo's own README, docs/example-run.md and PRODUCT.md — do not soften it (the honesty rules below are intentional brand rules).

## Non-negotiable content rules (from the repo's brand/product docs)
- Never assert compliance; no checkmark next to a legal conclusion.
- No green anywhere — a clean check renders quiet/dim, never "success green".
- Red (`#FF5533`) appears ONLY for governance drift output.
- Dates are ISO 8601. No fear marketing (no €35M penalty leads).
- All terminal output must come from the committed cassettes/docs — nothing invented.

## Design Tokens
Colors:
- Background: `#070503` (page), panel fill `rgba(255,176,0,0.02)`
- Amber primary (text, headings, CTA fill): `#FFB000`
- Amber mid (body copy): `#E8A61C`
- Amber dim (labels, metadata): `#A87A18`
- Amber faint (hashes, hints): `#8A6A12`
- Borders: `#4A3410` (primary), `#2E2208` (row rules/faint)
- Drift red: `#FF5533` (drift output only)
- CTA text on amber: `#070503`

Typography: **JetBrains Mono** only (400/500/700), `font-variant-numeric: tabular-nums` globally.
- H1: clamp(34px→56px)/1.12, weight 700, `text-shadow: 0 0 16px rgba(255,176,0,0.35)` (phosphor glow)
- Section H2: 34px/1.2 weight 700
- Section kickers: 11px, letter-spacing 0.2em, dim amber
- Body: 13.5–15px / 1.7–1.75; ledger rows 12px; metadata 10–11.5px
- Selection: amber background, dark text. Input caret amber.

Effects:
- Scanlines: fixed full-viewport overlay, `repeating-linear-gradient(180deg, transparent 0 2px, rgba(0,0,0,0.2) 2px 3px)`, pointer-events none, above content (z 60)
- Vignette: fixed radial `rgba(255,176,0,0.05)` ellipse at top center
- Glow on key elements: `box-shadow`/`drop-shadow` 0 0 10–16px rgba(255,176,0,0.4–0.6)
- Corners: square everywhere (border-radius 0). Borders 1px solid; install box 1px dashed.

Cursor blink keyframes: `0–49% opacity 1; 50–100% opacity 0`, 1.1s steps(1) infinite.

## Layout
Max content width 1360px, side padding 40px. Sections separated by 1px `#2E2208` top borders, padding 64px vertical.

Sticky top nav (z 40, `rgba(7,5,3,0.94)` bg, bottom border `#4A3410`): left = Plimsoll mark SVG (circle r8 + horizontal line, stroke 2, square linecaps) + "BALLAST v0.9 · EU AI ACT KB 2026.07"; right = section links `[1] THE RUN … [5] LIMITS` + "SOURCE ↗" (amber).

### 00 · Hero
Grid: `minmax(0,1fr) 340px`, gap 56px.
- Left: kicker "COMPLIANCE-AS-CODE FOR AI SYSTEMS"; H1 "SHIP AI WITH YOUR PAPERS IN ORDER."; lede (15px, mid amber) explaining the terminal is not a video.
- **Terminal panel** (border `#4A3410`): header row (cassette names left, "⧉ LINK THIS MOMENT" chip right, nowrap); output area height 330px, overflow-y auto, 13px/1.9, lines are colored segments with `white-space: pre-wrap`; input row (top border `#2E2208`): prompt `visitor@web $`, transparent borderless input, right hint "try: scan · classify · check · drift · why · help" (faint amber, 11px).
- Right: **Stability gauge** (border box): label "STABILITY GAUGE"; 120×300px tank, fill from bottom = star count (height transition 900ms cubic-bezier(0.22,1,0.36,1)), amber top edge; fixed "load line" bar at 28% from top extending 14px past both sides with glow, side label "LOAD LINE"; star count `★ N` centered (24px bold, glow); caption "Every star is ballast — weight that keeps an open-source hull upright."; CTA button `★ ADD BALLAST ON GITHUB` (amber fill, dark text, 700). Under the box: "LIVE FROM THE GITHUB API · NO TRACKING, ONE FETCH".

### 01 · The Run
Kicker "01 · THE RUN — RECORDED, COMMITTED, REPLAYABLE WITHOUT A KEY"; H2 "19 model calls. $1.03. Nothing edited out."
- **Ledger**: bordered table, header row (10.5px, 0.12em tracking); 19 rows, grid `110px 90px 130px 130px 1fr`, gap 20px, 12px text, hover `rgba(255,176,0,0.05)`. Columns: SEQ (dim) / AGENT (colored: surveyor `#A87A18`, pilot & examiner `#FFB000`, drafter `#E8A61C`, weight 600) / REQ HASH (faint) / TOK IN → OUT (dim, right-aligned) / WHAT IT DID (mid, ellipsis). Row data: see the ledger array in `ballast-site.html` — it is the real run data from the repo's `site/index.html` and `docs/example-run.md`; regenerate it from `assets/demo-cassettes/*.jsonl` at build time if possible.
- Totals line: "19 CALLS · 168,175 → 34,781 TOKENS · ~$1.03 · 4 EXAMINATIONS · 3 SCHEMA RETRIES (IN THE AUDIT LOG, NOT ABOVE)"
- **Moments** (3 cards, grid 1fr×3, gap 20px, bordered, flex column): title 16px/700 amber; quote/desc 13.5px mid (first card italic verbatim Pilot quote); meta 10.5px dim; footer buttons "▶ REPLAY" (amber) + "⧉ COPY LINK" (dim→amber hover; becomes "✓ COPIED" for 1.6s).

### 02 · The Agents
H2 "Four narrow jobs. They disagree on purpose." Four bordered cards (numbered 01–04): SURVEYOR / PILOT / DRAFTER / EXAMINER with one-sentence duties (copy in file). Closing paragraph: bold amber "a named person accepts the classification" sentence.

### 03 · In CI
H2 "One job in your pipeline. Exit codes that mean something." Two columns (`1fr 380px`): left = bordered pre with the workflow YAML (uses `theogandolphe/ballast@main` highlighted amber bold; `overflow-x:auto`); right = exit-code table (0 clean "rendered quiet, never green" / 1 red bold "material drift — the build is held" / 2 "no committed baseline"), plus the no-key/no-network rationale paragraph.

### 04 · Install
H2 "Two commands, no account." Two columns: left = dashed-border pre (clone/install/demo commands, `overflow-x:auto`) + Node 22+/pnpm note; right = "**Not on npm yet.**" honesty paragraph + key-cost note.

### 05 · Limits
H2 "What it is not." Four items, each `border-left: 2px solid #4A3410; padding-left: 20px`, lead phrase amber bold: Not legal advice / Not all-seeing / Not first / Pre-1.0.

### Footer
Top border `#4A3410`; 11.5px dim amber row: "MIT © THEO GANDOLPHE" · GITHUB ↗ · LINKEDIN ↗ · EMAIL · (spacer) · "KNOWLEDGE BASE 2026.07" · "NO ANALYTICS · ONE FETCH TO THE GITHUB API, FOR THE GAUGE". **LinkedIn URL and email are placeholders — get real destinations from the owner.**

## Interactions & Behavior
**Terminal** (the centerpiece):
- On load (500ms delay): if `location.hash` names a command (`scan|classify|generate|check|drift|agents|why|help`), run it; else auto-run `scan` (autoplay).
- Commands print an echo line (`visitor@web $ cmd`) then script lines, one every ~120ms, auto-scrolling to bottom. A trailing blank line separates runs.
- Line = array of segments `{text, color, bold}`. Full scripts (scan/classify/generate/check/drift/agents/why/help/clear/unknown) are in the logic class of `ballast-site.html` — copy verbatim; the content is real run data.
- Running a known command sets `history.replaceState(null,'','#cmd')` → every moment is a deep link.
- `drift` is the only script using red.
- Enter in the input runs the trimmed lowercased value; unknown → "unknown command — try help".
- **Production upgrade**: replay from the actual `assets/demo-cassettes/*.jsonl` files instead of hardcoded scripts.

**Deep-link copy**: "⧉ LINK THIS MOMENT" copies current URL; moment cards copy `url#classify` / `#generate` / `#drift` via `navigator.clipboard`; label flips to "✓ COPIED" for 1.6s. Moment "▶ REPLAY" runs the command, smooth-scrolls to top, focuses the input.
- **Production upgrade (per-moment share cards)**: pre-render one OG image per moment at build time and serve per-hash OG meta tags (static files + a tiny edge rewrite on Vercel), so shared links unfurl with the moment's headline.

**Stars gauge**: one fetch to `https://api.github.com/repos/theogandolphe/ballast`, use `stargazers_count`; fill height = `min(stars/800, 1) * 62% + 8%`; while loading show `★ —` and 12% fill. Fail silently.

**Keyboard**: `T` scrolls to top + focuses terminal input; `1`–`5` jump to sections (ignore when typing in an input; ignore with modifiers). Do NOT use scrollIntoView; use `window.scrollTo({top: el.offsetTop - 52, behavior:'smooth'})`.

**Hovers**: nav links dim→amber; ledger rows faint amber wash; CTA button amber→mid-amber.

Accessibility: scanline/vignette overlays `aria-hidden` + `pointer-events:none`; terminal input has `aria-label`; respect `prefers-reduced-motion` by disabling the blink animation and smooth scrolling.

## State Management
- `lines: Segment[][]` — terminal output buffer (append-only; `clear` empties it)
- `queue + 120ms interval` — typing effect
- `stars: number|null` — GitHub star count
- `copied: string|null` — which copy-button shows "✓ COPIED" (auto-clears 1.6s)
No routing, no store, no build-time data except the ledger (ideally generated from cassettes).

## Assets
- Plimsoll mark: inline SVG (24×24 viewBox: circle cx12 cy12 r8; line 0,12→4,12; line 20,12→24,12; horizontal line 4,12→20,12; stroke 2, square linecaps). Repo has `site/mark.svg` / `docs/assets/ballast-mark.svg`.
- Font: JetBrains Mono via Google Fonts (400/500/700).
- No images, no icon libraries. Arrows/symbols are text glyphs (↗ ▶ ⧉ ★ ✓ ·).

## Files
- `ballast-site.html` — the full design reference (markup, styles inline, logic class with terminal scripts and ledger data).
