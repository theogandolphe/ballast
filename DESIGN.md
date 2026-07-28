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
| `--alarm` | `#B3261E` | Signal Red. A failed `check` on a light ground. |
| `--alarm-dark` | `#E2695F` | The same role on the near-black terminal ground, where `#B3261E` manages only 2.82:1 and is unreadable. Signal Red lightened until it passes at 5.63:1. |
| `--edge` | `#4D6A84` | Boundaries a user must be able to see: control borders, terminal frames. Hull is 1.23:1 against Ink, which is right for a decorative hairline and wrong for the edge of a button. |

**Strategy: Committed.** The ink ground carries the surface; chalk is the text. The physical scene
forces the dark ground: this is read next to a terminal, by someone who has had a terminal open all
day.

Signal Orange is rationed. The brand book's rule is that if more than one element on a screen is
orange then none of them are, so the landing page's first viewport spends it exactly three times: the
mark's load line, the load-line rule under the fold, and the primary action. It first shipped with
seven, including the tagline and an emphasised phrase in the lede, which is how the ration gets lost —
one reasonable-looking use at a time. Emphasis is carried by weight; colour only reinforces it.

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
