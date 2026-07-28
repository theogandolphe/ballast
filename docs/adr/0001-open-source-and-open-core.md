# ADR 0001 — Open source under MIT, with an open-core commercial layer

- **Status:** Accepted
- **Date:** 2026-07-28

## Context

Ballast enters a category with two occupied ends and a contested middle. At one end, every established vendor is a closed commercial platform sold to the compliance function; those companies have sales teams, procurement relationships, and a first Gartner Magic Quadrant (16 June 2026) that gives enterprise buyers a formal process for choosing among them. At the other, at least five permissively-licensed AI Act scanners shipped between March and July 2026, none funded and none with traction. We have neither the first group's distribution nor a licence position that separates us from the second. Our binding constraint is distribution, and it is now contested from both directions.

There is also a product-specific argument. Ballast produces artifacts that someone may eventually have to defend in front of a regulator, an auditor, or a customer's security team. A closed tool that emits regulatory conclusions from an opaque process is a weak thing to defend: "the vendor's model said so" is not evidence. A tool whose classification logic, provision mappings, and detector rules are all publicly readable produces artifacts that can be independently reasoned about. Openness here is not only a distribution tactic; it is what makes the output usable for its stated purpose.

We considered three licence positions: permissive (MIT), copyleft (AGPL), and source-available (BSL) with a delayed open date.

## Decision

The entire CLI is MIT licensed, permanently. That includes `check` — the highest-value, stickiest command — and includes the knowledge base mapping regulatory provisions to detectable code patterns.

`classify` runs against the user's own Anthropic API key. We never proxy inference.

The commercial layer sells things a single repository structurally cannot provide: drift aggregated across an organisation's repositories, a hosted audit workspace with history where compliance and engineering share one evidence trail, and hosted knowledge-base updates with provenance. It does not sell features withheld from the open-source CLI.

AGPL and BSL were rejected for the same reason: both trigger legal review before a tool can be added to CI at exactly the mid-size companies we most need, and a licence question inserted between "this looks useful" and "it's in the workflow file" defeats the entire adoption model.

## Consequences

**Positive.** Adoption has no procurement step. The classification logic is auditable, which makes the artifacts defensible. Because users bring their own inference key, our cost of goods on the free tier is effectively zero — the free tier can scale to any number of users without consuming capital, which no incumbent's trial tier can. Contributors can extend the knowledge base and the detector registry, and that knowledge base improves faster with contributors than without them.

None of this separates Ballast from the other five, all of which are permissively licensed with the same properties. Openness buys admission to the fight; it does not win it.

**Negative, and material.** `check` is a diff over a JSON document. Under MIT, any GRC vendor may embed it in a paid product, rebrand it, and contribute nothing back — and given the incumbents' distribution, a well-executed copy could reach more users than the original. We are permanently forgoing revenue on the single most habit-forming part of the product. Publishing the knowledge base means publishing the thing we most want to call a moat, which forces the honest description: it is a head start maintained by update velocity, plus a bet on the manifest becoming a standard. Neither is under our control.

That risk is not theoretical. The five scanners are licensed under MIT, Apache 2.0, and EUPL, several ship GitHub Actions, and one already implements the baseline-and-diff mechanism an earlier draft called our stickiest asset. Permissive licensing is the norm in this niche, not a differentiator, and a restrictive licence would not have kept any of them out. Choosing MIT does not create the copying risk; it declines to spend our one non-technical defence on a fight already lost.

Bringing our own inference to zero also removes usage telemetry: we cannot see how often `classify` runs or on what. We accept the blindness rather than instrument users by default.

If in two years the manifest format has not achieved interchange status and a larger vendor has shipped a competent free scanner, this decision will have given away the product without buying the standard. That is the bet, stated plainly, and after the competitive correction it is a longer-odds bet than it looked when this ADR was drafted.
