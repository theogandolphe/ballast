# Brand Book

## The story we are actually telling

In the 1870s, British shipowners routinely sent overloaded, rotting vessels to sea. The practice had a name — coffin ships — and an economic logic: a ship insured for more than it was worth is worth more at the bottom of the ocean than in port. Around a thousand British seamen were dying each year, and sailors who refused to board could be jailed: the Merchant Shipping Act 1870 permitted the imprisonment of seafarers who declined to sail on a ship they judged unseaworthy, and many served twelve weeks for it ([Historic UK](https://www.historic-uk.com/HistoryUK/HistoryofBritain/Samuel-Plimsoll-Line/), [Nautilus International](https://www.nautilusint.org/en/news-insight/telegraph/plimsoll-draws-the-line/)).

Samuel Plimsoll, a coal merchant turned MP, published *Our Seamen: An Appeal* in 1872, documenting reckless overloading, rotten hulls, undermanning, and over-insurance. The [Merchant Shipping Act 1876](https://victorianweb.org/history/plimsoll.html) followed, requiring deck lines and load lines to be marked on every foreign-going British vessel, on coasting vessels over 80 tons, and on foreign ships sailing from British ports.

The part that matters most to us is the part that went wrong. The 1876 Act gave the assigning authority no formula and no guidance: **the shipowner decided where the load line went.** Some painted it high. Some painted it on the funnel. The mark was legally required and meant nothing — until Lloyd's Register's chief surveyor Benjamin Martell built freeboard tables from immersion data gathered by surveyors across British ports, tables the Board of Trade adopted and issued in 1886, and load lines finally became compulsory under the Merchant Shipping Act 1890, with Lloyd's Register among the societies authorised to assign them ([Lloyd's Register Foundation Heritage](https://heritage.lrfoundation.org.uk/blogs/the-plimsoll-line)).

Fourteen years of self-declared compliance, worth nothing, because the regulated party chose where the mark went.

A compliance artifact whose author positions it freely is decoration. It becomes real when its position is derived from the thing it describes, by a method anyone can check.

Note carefully which half of the story is ours. The *mark* — a governance record derived from code and verified in CI — is a category argument, and several other open-source projects are making it at the same time; nobody owns Plimsoll. What Ballast is claiming is the second half: Martell's freeboard tables. Not that a line should be painted, but that there is a published, dated, citable method for deciding where it goes, and a named person who signs the assignment. That is the corpus, the closed citation enum, and the human confirmation gate. It is a narrower claim than "we invented the load line," and it is the one the evidence supports.

## The name

**Ballast** is weight carried deliberately low in a hull. It earns no revenue, but without it a ship cannot carry sail — put a ship to sea light and it broaches in the first serious wind. Governance reads as a brake to most engineers. Ballast argues it is what lets you carry more sail: shipping AI into a regulated market without documentation is not fast, it is unstable.

It is also a good CLI name. Two syllables, types cleanly, unclaimed in developer tooling, and it contains none of "AI", "GRC", "guard", or "trust" — all of which read as hype or enterprise sales.

## Positioning statement

For engineering teams shipping AI features in regulated markets, Ballast is an open-source CLI that keeps AI governance artifacts in the repository and verifies them in CI.

Unlike enterprise AI governance platforms, which sell dashboards to the compliance function and describe systems from the outside, Ballast derives its documents from the code itself and fails the build when the two drift apart. Unlike the other open-source AI Act scanners, which report findings and scaffold templates, Ballast drafts the documents themselves — from a dated corpus of provisions, through an adversarial critic, and only after a named person accepts the classification.

The second sentence is the one that has to be earned, and it is the one to lead with anywhere the audience is technical. The first sentence differentiates against companies most of this audience has never heard of.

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
- [Lloyd's Register Foundation Heritage — The Plimsoll line](https://heritage.lrfoundation.org.uk/blogs/the-plimsoll-line) — the primary source for the 1876 Act's assignment gap, Martell's freeboard tables, the 1886 Board of Trade tables, and the 1890 Act
- [Historic UK — Samuel Plimsoll and the Plimsoll Line](https://www.historic-uk.com/HistoryUK/HistoryofBritain/Samuel-Plimsoll-Line/)
- [Nautilus International — Plimsoll draws the line](https://www.nautilusint.org/en/news-insight/telegraph/plimsoll-draws-the-line/)
- [Royal Museums Greenwich — Samuel Plimsoll and ship safety](https://www.rmg.co.uk/stories/maritime-history/samuel-plimsoll-ship-safety) — note that RMG dates the fixing of the line's position to 1894 rather than 1890; the 1890 Act made assignment compulsory and 1894 consolidated it. This document uses 1890 and cites Lloyd's Register for it.
- [Samuel Plimsoll, *Our Seamen: An Appeal* (1872), full text](https://archive.org/details/ourseamenanappe00plimgoog)
