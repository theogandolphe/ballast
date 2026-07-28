# Design system

The visual authority is [docs/business/brand-book.md](docs/business/brand-book.md). This file records
what the built surfaces actually use. Where the two disagree, the brand book is the intent and this is
the bug.

## Colour

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#F4F1EA` | Chalk. The ground. Drafting paper, not white. |
| `--ink` | `#0B1B2B` | Ink Navy. Text, rules, the mark. 15.4:1 on paper. |
| `--panel` | `#EAE6DC` | Toned stock. Transcripts and tables sit on it. |
| `--rule` | `#C9C2B2` | Printed hairline between register rows. |
| `--rule-firm` | `#A79D88` | Boundaries a user must see: control borders, panel edges. 3.0:1. |
| `--signal` | `#F25C1F` | Signal Orange. Structural only. |
| `--dim` | `#6B6355` | Metadata and secondary text. 4.9:1 on paper. |
| `--alarm` | `#B3261E` | Signal Red. A failed `check`. 5.8:1 on paper. |

**Strategy: ink on paper.** The brand book says Chalk is the background and Ink Navy is "text on
light". The landing page first shipped inverted — dark ground, mono, glowing accent — which is the
single most common look for an AI developer tool and reads as generated whatever the palette. The
inversion was the defect, not the colours.

The world this brand belongs to is the document: a load line certificate, a Lloyd's Register survey
book, an admiralty chart. Ink on paper, ruled tables, tabular figures, nothing glowing.

Signal Orange is **structural only** and this is enforced by contrast rather than discipline: at
2.94:1 on paper it cannot legally carry text, so the only places it can appear are the mark's inner
segment and the load-line rule. Emphasis in running text is weight. A previous revision spent orange
seven times in one viewport, which is how a ration is lost — one reasonable-looking use at a time.

Signal Red is reserved. If it appears anywhere that is not a failing check, that is a defect.

## Type

IBM Plex Mono for the wordmark, every command, all output, and every identifier. IBM Plex Sans for
body and UI. IBM Plex Serif for long prose only.

Pinned by the brand book and kept deliberately: the family is open-licensed, which matters for a
project whose whole argument is that governance should not require buying anything. Numerals tabular
everywhere. Dates ISO 8601, always.

## The mark

24-unit grid, 2-unit stroke, no gradients, no shadows, no rounded joins. A 16-unit circle, a
horizontal line through its centre extending 4 units past the circle each side. The segment *inside*
the circle is Signal Orange; the circle and the outboard extensions are Ink Navy — inverted to Chalk
on a dark ground. The circle's stroke is unbroken and the line sits over it.

Drawn as though it came off a pen plotter. Never filled, never softened.

## Rules that bind every surface

- **A checkmark never appears next to a legal conclusion.** Not once. This is the one prohibition that
  is about the product's integrity rather than its looks.
- **Colour is never the sole carrier of meaning.** Half this project's output is read in CI logs with
  colour stripped, and the same discipline applies on screen: a state that is only orange is a state
  that is invisible to someone who cannot see orange.
- **No ASCII ships, no nautical kitsch.** The metaphor is load-bearing in the argument and silent in
  the ornament. Rope borders, anchors, portholes and wheel motifs are all banned. The maritime
  inheritance shows up as the mark, as plotted line work, and as the word "seaworthy" in one place.
- Rules are printed hairlines at `--rule`. A register's head and foot take a 2px ink rule; rows take a hairline. Sections separate with space.
- **Terminal output comes from real runs and is never invented.** It may be re-wrapped to fit a
  column and it may be cut, but a cut is marked in the output itself and the surrounding copy says
  what was removed. Nothing may be added: not a line number, not an exit code, not a section that
  did not print. The landing page shipped once with a line number from a file that was two lines
  shorter than the reference, which is exactly the failure this rule exists to prevent, and it is
  the kind a reader cannot catch.

## Motion

One idea: the load line. The mark's inner segment draws left to right on first paint, once, at 420ms,
and the rule beneath the fold extends behind it at 620ms. Nothing else animates, there is no
scroll-linked motion, and the page ships no JavaScript at all. Both animations are gated on
`prefers-reduced-motion: no-preference`, so the reduced-motion default is the finished state rather
than a degraded one.
