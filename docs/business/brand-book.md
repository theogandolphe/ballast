# Brand Book

## The story we are actually telling

In the 1870s, British shipowners routinely sent overloaded, rotting vessels to sea. The practice had a name — coffin ships — and an economic logic: a ship insured for more than it was worth is worth more at the bottom of the ocean than in port. Sailors who refused to board were imprisoned for desertion.

Samuel Plimsoll, a coal merchant turned MP, published *Our Seamen* in 1872, documenting reckless overloading, rotten hulls, undermanning, and deliberate sinkings. The [Merchant Shipping Act 1876](https://victorianweb.org/history/plimsoll.html) followed, requiring a load line painted on the hull of every foreign-going British vessel, marking the depth to which it could safely be immersed. Between 1876 and 1914 the fall in fatalities is estimated to have prevented around ten thousand deaths among British seamen ([Royal Museums Greenwich](https://www.rmg.co.uk/stories/maritime-history/samuel-plimsoll-ship-safety)).

The part that matters most to us is the part that went wrong. The 1876 Act let shipowners decide *where* to paint the line. Some painted it high. One defiant master painted it on the funnel. The mark was legally required and meant nothing — until Lloyd's Register surveyors supplied the structural data behind the Board of Trade Load Line Tables of 1886, and the position was fixed by law in 1890 ([Historic UK](https://www.historic-uk.com/HistoryUK/HistoryofBritain/Samuel-Plimsoll-Line/), [Lloyd's Register Foundation Heritage](https://heritage.lrfoundation.org.uk/what-is-the-plimsoll-line)).

Fourteen years of self-declared compliance, worth nothing, because the regulated party chose where the mark went.

That is the whole product argument in an anecdote. A compliance artifact whose author positions it freely is decoration. It becomes real when its position is derived from the thing it describes, by a method anyone can check. `ballast check` is the load line table: the mark can only sit where the code puts it.

## The name

**Ballast** is weight carried deliberately low in a hull. It earns no revenue, but without it a ship cannot carry sail — put a ship to sea light and it broaches in the first serious wind. Governance reads as a brake to most engineers. Ballast argues it is what lets you carry more sail: shipping AI into a regulated market without documentation is not fast, it is unstable.

It is also a good CLI name. Two syllables, types cleanly, unclaimed in developer tooling, and it contains none of "AI", "GRC", "guard", or "trust" — all of which read as hype or enterprise sales.

## Positioning statement

For engineering teams shipping AI features in regulated markets, Ballast is an open-source CLI that keeps AI governance artifacts in the repository and verifies them in CI. Unlike enterprise AI governance platforms, which sell dashboards to the compliance function and describe systems from the outside, Ballast derives its documents from the code itself and fails the build when the two drift apart.

Tagline: **Ship AI with your papers in order.**

## Voice

Calm, precise, a little literary. Never breathless. The reader is a competent engineer under time pressure, handed a problem from outside their discipline; treat them as capable and short of patience.

**Never assert compliance.** Ballast reports what it found and which provisions appear to apply. It does not certify. That is a legal position, an ethical one, and the most credible-sounding voice available.

**Cite, don't warn.** A provision number and a date persuade better than an exclamation mark.

**Say what you cannot see.** A scanner's honest account of its own blind spots is the fastest way to earn trust from people who have been sold to badly before.

| Don't | Do |
|---|---|
| `✓ Your project is EU AI Act compliant!` | `no drift. 4 systems in manifest, 4 found. this is not a compliance determination.` |
| `⚠️ CRITICAL: fines of up to €35M or 7% of global turnover!` | `2 systems interact directly with users. Article 50(1) applies from 2026-08-02.` |
| "Ballast leverages a multi-agent pipeline to deliver comprehensive AI governance." | "Four agents read your code and the regulation. They disagree on purpose. You read the citations." |
| `Scanning... 🚢 ⚓ Ahoy!` | `scanning 1,284 files · 3 detectors` |
| "Trusted by teams worldwide." | "Pre-1.0. The scanner misses models called through an internal gateway. See LIMITATIONS.md." |

## The nautical system, and when to drop it

Named things get maritime names only where the metaphor carries real meaning. The classification agents are **Surveyor**, **Pilot**, **Drafter**, and **Examiner** — a marine surveyor is exactly the profession that inspects a vessel and certifies it fit for sea. The output artifact is the **Manifest**, because a ship's manifest is already a declaration of what is aboard. A passing `check` means **seaworthy**; a failing one reports **drift**, which is both nautical and the precise technical word for what happened. The visual identity is the **load line**.

The discipline is in what stays literal. Commands are plain verbs: `scan`, `classify`, `generate`, `check`. A repository is a repository, not a vessel. CI is CI, not a voyage. An error is an error, not running aground.

**The rule: if a reader must hold two mappings in their head to understand a message, the metaphor has failed.** Error output, exit codes, and anything read while something is broken are always literal. Docs prose can be literary. Knowing where that line sits is the entire skill — a brand that says "ahoy" in a stack trace has stopped respecting its user.

## Colour

The palette is two colours plus paper. Restraint is the point.

| Token | Hex | Use |
|---|---|---|
| Ink Navy | `#0B1B2B` | Primary. Text on light, background on dark. Hull colour. |
| Hull | `#132D45` | Surfaces, borders, table rules on dark backgrounds. |
| Signal Orange | `#F25C1F` | Accent. Attention. The load line itself. |
| Chalk | `#F4F1EA` | Background. Drafting paper, not white. |
| Rope | `#8A8272` | Secondary text, dim terminal output, metadata. |
| Signal Red | `#B3261E` | Reserved exclusively for a failed `check`. |

Two rules make it work.

**Orange means look here.** If more than one element on a screen is orange, none of them are. It marks the load line in the logo, the drift count in terminal output, and one link per page. Nothing else.

**There is no green.** Green means "you're fine", and Ballast is never in a position to say that. A clean check renders in Rope — quiet, unremarkable, the visual equivalent of nothing to report. This is a brand rule *because* it is an honesty rule.

## Typography

**IBM Plex Mono** for the wordmark, code, terminal output, and all manifest and schema rendering. **IBM Plex Sans** for UI, tables, and short body copy. **IBM Plex Serif** for long-form prose — the obligation map and the docs meant to be read rather than scanned. The family is open-licensed, coherent with an MIT project: nothing in this brand requires a licence anyone has to buy.

Numerals tabular everywhere. Dates always ISO 8601 — `2026-08-02`, never "August 2nd" — in a product about deadlines read across jurisdictions.

## Logo

Drawn on a 24-unit grid, 2-unit stroke, no gradients, no shadows, no rounded joins.

A **circle** of 16 units diameter, centred. A **horizontal line** through its centre, extending 4 units beyond the circle on each side, so the mark reads as 24 units wide. Where the horizontal line crosses inside the circle, that segment is **Signal Orange**; the circle and the two outboard extensions are **Ink Navy**. The circle's stroke is unbroken; the line sits over it.

That is the Plimsoll mark, reduced to its irreducible form: a boundary, and a line that says how far you may go.

The full lockup adds the load line ladder — a short vertical stem to the right with three horizontal ticks of decreasing length, echoing the TF/F/T/S/W marks on a real hull — used only at 64px and above. Below that, drop it.

Wordmark: `ballast`, lowercase, IBM Plex Mono Medium, +2% tracking, set at cap height to the right of the mark with 8 units of clearance. Lowercase because it is a command you type.

The mark should look plotted rather than drawn — as though it came off a pen plotter or an engineering drawing. Hairline construction lines are permitted in large-format applications and never in the primary lockup.

## How the terminal should feel

Like a good build tool that respects your time: dense, aligned, quiet.

Columns align. Sections are separated by one blank line, never by ASCII rules. There is no startup banner and no ASCII ship. Progress is a single updating line stating what is actually happening — `scanning 1,284 files · 3 detectors` — not a spinner that hides the work. `--json` is on every command, and colour is never the sole carrier of meaning, because half this output is read in CI logs with colour stripped.

Exit codes mean something and are documented. Timings are printed: a tool that tells you it took 340ms has nothing to hide.

And a checkmark never appears next to a legal conclusion. Not once.

## Sources

- [Victorian Web — Samuel Plimsoll's Merchant Shipping Act (1876)](https://victorianweb.org/history/plimsoll.html)
- [Royal Museums Greenwich — Samuel Plimsoll and ship safety](https://www.rmg.co.uk/stories/maritime-history/samuel-plimsoll-ship-safety)
- [Historic UK — Samuel Plimsoll and the Plimsoll Line](https://www.historic-uk.com/HistoryUK/HistoryofBritain/Samuel-Plimsoll-Line/)
- [Lloyd's Register Foundation Heritage — What is the Plimsoll line?](https://heritage.lrfoundation.org.uk/what-is-the-plimsoll-line)
