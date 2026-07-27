# Regulatory notes

## Scope, stated plainly

**This is not legal advice.** Ballast produces a reviewable record of what a codebase does and which
provisions appear on their face to apply to it. It does not determine compliance, it does not certify
anything, and nothing it writes should be relied on without review by someone qualified to give a
legal opinion. Its purpose is to make that conversation start from facts about the code rather than
from someone's recollection of it.

## What the knowledge base contains

As of version `2026.07`:

| | |
| --- | --- |
| EU AI Act provisions | 38 |
| NIST AI RMF entries | 58 |
| Derived obligations | 48 |
| Annex III categories | 8 |

The EU AI Act coverage spans AI literacy (Art. 4), prohibited practices (Art. 5), high-risk
classification (Art. 6 and Annex III), the Chapter III provider requirements (Arts. 9–15), provider and
deployer obligations (Arts. 16 and 26), fundamental rights impact assessment (Art. 27), conformity
assessment and registration (Arts. 43, 47, 49), the Article 50 transparency duties, the GPAI chapter
(Arts. 53 and 55), and penalties (Art. 99).

NIST AI RMF 1.0 is included at the category level across all four functions (GOVERN, MAP, MEASURE,
MANAGE), with the subcategories most relevant to a team shipping a software feature. **NIST AI RMF is
voluntary guidance, not law.** It is mapped alongside the AI Act because many organisations are asked
for it by customers or insurers, not because it carries legal force.

## How provisions were selected

The knowledge base is deliberately a curated subset, not a transcription of the Regulation. A
provision earns its place if a software team could plausibly act on it, or if it changes whether other
obligations apply. Provisions that bind Member States, notified bodies, or the AI Office are out of
scope: they matter, but not to someone deciding what to do about their repository this week.

An obligation is only included when it can be stated as something to *do*, with a hint about what
evidence would show it was done. "Establish, implement, document and maintain a risk management
system" is an obligation. "The Commission shall adopt implementing acts" is not.

## The id scheme

Every provision has a stable, framework-prefixed id:

```
eu-ai-act:art-50-1        A specific article and paragraph
eu-ai-act:art-5-1-a       A sub-point
nist:GOVERN-1.1           A NIST subcategory
```

Obligations derive from a provision and carry their own id:

```
eu-ai-act:oblig:art-50-1-disclose-ai-interaction
```

These ids are the load-bearing part of the design. `citationRefEnum()` builds a closed Zod enum from
every provision id and the classification agent's output schema references it, so the model is
structurally incapable of citing a provision that does not exist in this file. A fabricated article
number fails schema validation rather than reaching a document. Ids are treated as a public contract:
they appear in committed artifacts, so they are added and deprecated, never silently renumbered.

## Dates live in data, never in prose

Every provision carries `applicableFrom` as an ISO date, and `timelineNote` where a date has moved.
Twenty-five provisions currently carry such a note.

This is a deliberate structural choice, and the last eighteen months justify it. The AI Act's calendar
has been amended once already and may be again; when that happens the correction is a data edit that
the whole system picks up, rather than a hunt through prose for every sentence that mentioned a year.
It also means a generated compliance matrix can state *when* each obligation bites, which is the
question teams are actually stuck on.

### The current picture

The Digital Omnibus on AI, in force July 2026, changed the timeline substantially:

| Obligation | Applies from | Changed? |
| --- | --- | --- |
| Prohibited practices (Art. 5), AI literacy (Art. 4) | 2 February 2025 | No |
| GPAI obligations (Ch. V) | 2 August 2025 | No |
| **Transparency duties (Art. 50)** | **2 August 2026** | **No — this did not move** |
| High-risk, standalone Annex III systems | 2 December 2027 | Deferred from 2 August 2026 |
| High-risk, Annex I embedded products | 2 August 2028 | Deferred |

The Omnibus also added prohibitions relating to non-consensual intimate imagery and CSAM, applying
from 2 December 2026.

The practical consequence, and the reason this tool exists: an organisation with no high-risk systems
at all can still carry live obligations today because it runs a customer-facing chatbot, while an
organisation with a genuinely high-risk system has until late 2027. Which of those you are is a
question about your code.

Sources: [Gibson Dunn](https://www.gibsondunn.com/eu-ai-act-omnibus-agreement-postponed-high-risk-deadlines-and-other-key-changes/),
[DLA Piper](https://knowledge.dlapiper.com/dlapiperknowledge/globalemploymentlatestdevelopments/2026/The-Digital-AI-Omnibus-Proposed-deferral-of-high-risk-AI-obligations-under-the-AI-Act),
[Jones Walker](https://www.joneswalker.com/en/insights/blogs/ai-law-blog/yes-august-2-still-matters-the-eu-approved-a-high-risk-ai-delay-but-most-trans.html).

## Known limits

- **Not exhaustive.** A provision absent from the knowledge base is not a provision that does not
  apply to you.
- **National implementing law is not covered.** Member States set their own penalty regimes and
  designate their own authorities.
- **Harmonised standards are not covered.** Conformity with a harmonised standard confers a
  presumption of conformity; Ballast cannot assess that.
- **Sector regulation is out of scope.** Medical devices, financial services, machinery and vehicles
  carry their own regimes that interact with the AI Act.
- **No case law or regulator guidance.** Interpretation will shift as authorities publish guidance and
  as cases are decided. The `asOf` date on the knowledge base is the honest boundary of what it knows.
- **The classification is a proposal.** It is written as `proposed` and a human must confirm it before
  any document is generated. That gate is not a formality.

## Extending it

`src/knowledge/eu-ai-act.ts` and `src/knowledge/nist-ai-rmf.ts` are plain data modules. To add a
provision:

1. Add a `Provision` with a new framework-prefixed id, a neutral 2–4 sentence `summary`, an
   `applicableFrom` date if one applies, and a `sourceUrl`.
2. Add any `Obligation` entries it creates, with `triggers` describing when they attach and an
   `evidenceHint` naming what a repository could show.
3. Run `pnpm test` — the knowledge tests assert that ids are unique and framework-prefixed, that every
   obligation resolves to a real provision, and that every date parses.
4. Bump `KNOWLEDGE_BASE_VERSION`. It is date-stamped (`2026.07`) so that artifacts generated against an
   older revision stay interpretable: the version is written into every compliance matrix.

Summaries should be neutral descriptions of what a provision requires. They are read by both a human
and a model, and a summary that editorialises will produce a classification that editorialises.
