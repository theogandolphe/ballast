# Design system

The visual authority is [docs/business/brand-book.md](docs/business/brand-book.md). This file records
what the built surfaces actually use. Where the two disagree, the brand book is the intent and this is
the bug.

## Colour

| Token | Value | Role |
| --- | --- | --- |
| `--ink` | `#0B1B2B` | Ink Navy. Ground on dark, text on light. |
| `--hull` | `#132D45` | Surfaces, rules, borders on the dark ground. |
| `--signal` | `#F25C1F` | Signal Orange. The load line. Attention, never decoration. |
| `--chalk` | `#F4F1EA` | Drafting paper. Light ground and text on dark. |
| `--rope` | `#8A8272` | Secondary text, metadata, dim terminal output. |
| `--alarm` | `#B3261E` | Signal Red. A failed `check`, and nothing else. |

**Strategy: Committed.** The ink ground carries the surface; chalk is the text; signal orange appears
on roughly one element per viewport and is never spent on decoration. The physical scene forces the
dark ground: this is read next to a terminal, by someone who has had a terminal open all day.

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
- Rules are hairlines at `--hull`. Sections separate with space, not with heavy dividers.
- Terminal output is reproduced verbatim from real runs, never mocked up to look tidier than it is.

## Motion

One idea: the load line. The mark's inner segment draws left-to-right on first paint, once, at
420ms. Nothing else animates on entry. Scroll-linked effects are limited to the hull rule that tracks
reading position down the audit trail. All of it respects `prefers-reduced-motion`.
