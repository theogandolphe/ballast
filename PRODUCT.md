# Ballast — product truth

*Derived from the repository, not from an interview: the business plan, brand book and README were
written before this file and are the source. Where this file states something they do not, it is
marked as an assumption.*

## What it is

An open-source CLI that treats AI governance artifacts as build artifacts. It scans a repository for
its AI surface, classifies that system against the EU AI Act and NIST AI RMF through a four-agent
pipeline, generates the governance documents the regulation asks for, and fails CI when the code and
the documents disagree.

MIT licensed. Published as `ballast-cli`; the command is `ballast`. Source at
https://github.com/theogandolphe/ballast.

## The unique mechanism, in one sentence

Every other tool in this space reports findings about the code as it stands today; Ballast writes a
baseline you commit and drafts the actual documents from a dated corpus of provisions, through an
adversarial critic, and only after a named person accepts the classification.

## Audience and scene

A senior engineer or engineering lead whose manager forwarded an email from legal asking whether the
product is compliant. They have no idea, cannot find out from the code, and do not want to spend a
week reading a regulation. They read this at a desk, in a terminal-adjacent frame of mind, under time
pressure, on a subject outside their discipline. They are not the budget holder.

## What this surface must prove

That the tool does something specific and checkable, not something plausible. The proof that exists
and cannot be copy-pasted by a competitor: a complete recorded agent run, committed to the repository,
in which the classifier refused to guess a fact it could not establish and the critic opened two of
the drafter's citations and found they did not support the sentence attached to them.

## Commitments that bind any surface

- **Never assert compliance.** Ballast reports what it found and which provisions appear to apply. It
  does not certify. A checkmark never appears next to a legal conclusion.
- **Dates are ISO 8601**, always — `2026-08-02`, never "August 2nd".
- **No fear marketing.** The €35M penalty figure is real and is the wrong lead; the go-to-market
  document argues at length why it would poison this audience. Specificity persuades: "Article 50
  applies from 2026-08-02 and here are the three systems in your repo it touches."
- **Say what it cannot see.** Production behaviour, training data, evaluation results and operational
  process are all outside its reach, and it says so rather than writing around the gap.
- Typography is the IBM Plex family and the palette is fixed; both are pinned in
  [docs/business/brand-book.md](docs/business/brand-book.md), which is the visual authority.

## Honest position

A strong open-source project and a portfolio piece, not yet a venture. Five comparable open-source
scanners already ship, one of them better engineered on detection. There are no users, no revenue and
no traction, and no surface may imply otherwise.

## Assumptions made without the user

- That the landing page's primary action is reading the repository, not a signup, because there is no
  product to sign up to and no list to join.
- That a secondary action pointing at the recorded run matters more than a feature list, because it is
  the only thing here a competitor cannot restate.
