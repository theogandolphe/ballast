# Design system

The brand book at [docs/business/brand-book.md](docs/business/brand-book.md) owns the mark, the
metaphor and the honesty rules. The landing page's visual world comes from an external design
handoff (`design_handoff_ballast_site`) and is recorded here. Where the two disagree on colour, the
handoff governs the site and the brand book governs everything the CLI prints.

## Colour — the instrument

| Token | Value | Role |
| --- | --- | --- |
| `--bg` | `#070503` | The tube. Near-black, warm. |
| `--amber` | `#FFB000` | Headings, CTA fill, the load line. 11.1:1 on the ground. |
| `--amber-mid` | `#E8A61C` | Body copy. 9.6:1. |
| `--amber-dim` | `#A87A18` | Labels and metadata. 5.3:1. |
| `--amber-faint` | `#94721A` | Request hashes and hints. 4.5:1. Raised from the handoff's `#8A6A12`, which is 4.02:1 and fails AA at the 12px it carries. |
| `--border` | `#4A3410` | Panel and control edges. |
| `--rule` | `#2E2208` | Row rules and section separators. |
| `--drift` | `#FF5533` | Governance drift output. Nowhere else. 6.4:1. |

**Strategy: one hue, four steps.** An amber phosphor CRT, not a dark-mode website. The distinction
matters: the category default is near-black with a neon accent and a gradient mesh, and this is the
opposite discipline — a single hue carrying the whole surface, its steps doing the work colour
variety usually does.

**No green exists in this system.** A clean `check` renders quiet — dim amber, never a success
colour — because the moment a green tick appears next to a legal conclusion the page is claiming
something the tool refuses to claim. Red is reserved for drift and appears in exactly one script.

The phosphor glow (`text-shadow: 0 0 16px rgba(255,176,0,0.35)`) is the world's own device, not
decoration borrowed from a dark-mode template. It is what a CRT does.

## Type

**JetBrains Mono only**, 400/500/700, `font-variant-numeric: tabular-nums` throughout. One family
across headline, body, ledger and terminal, because the page is an instrument and an instrument has
one face. Tabular figures are load-bearing: the ledger's token counts must align down the column.

## The mark

24-unit grid, 2-unit stroke, square linecaps, no fills. A 16-unit circle, a horizontal line through
its centre extending 4 units past each side. Drawn as though plotted.

## Rules that bind the surface

- **A checkmark never appears next to a legal conclusion.** Not once.
- **Colour is never the sole carrier of meaning.** Drift output carries `!`, the word "drift", and an
  exit code alongside the red.
- **Every figure on the page is derived, not typed.** The ledger and its totals are generated from
  `assets/demo-cassettes/*.jsonl` and the committed audit log by `scripts/emit-run-ledger.ts`. The
  page shipped once with a line number hand-copied from a file two lines shorter than the reference;
  generation is the fix, and hand-editing between the LEDGER or TOTALS markers is a defect.
- **Terminal scripts are what the binary prints.** The handoff's `check` script read "no drift. 4
  systems in manifest, 4 found." The binary prints "· Seaworthy. The manifest matches the code." The
  binary won.
- No ASCII ships, no nautical kitsch. The metaphor lives in the mark, the load line on the gauge, and
  the word "seaworthy" in one place.

## Motion

Three things move, all small and all mechanical: terminal lines print one per 120ms, the gauge fill
transitions over 900ms when the star count lands, and the caret blinks. `prefers-reduced-motion`
disables the blink and smooth scrolling. Nothing parallaxes and nothing animates on scroll.

## Behaviour the design depends on

- The terminal accepts input and runs eight commands plus `clear`. A known command rewrites the
  fragment, so every moment is a deep link; the fragment is read when the run fires and again on
  `hashchange`, because some hosts apply it after the document executes.
- The gauge makes one unauthenticated request to the GitHub API. On failure it leaves the tank at its
  resting level rather than inventing a number.
- `T` focuses the terminal, `1`–`5` jump to sections, both ignored while typing or with a modifier.
