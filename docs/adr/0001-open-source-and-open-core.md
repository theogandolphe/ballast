# ADR 0001 — Open source under MIT, with an open-core commercial layer

- **Status:** Accepted
- **Date:** 2026-07-28

## Context

Ballast enters a category where every established vendor is a closed commercial platform sold to the compliance function. Those companies have sales teams, procurement relationships, and a first Gartner Magic Quadrant (16 June 2026) that gives enterprise buyers a formal process for choosing among them. We have none of that and will not have it soon. Our binding constraint is distribution, not capability.

There is also a product-specific argument. Ballast produces artifacts that someone may eventually have to defend in front of a regulator, an auditor, or a customer's security team. A closed tool that emits regulatory conclusions from an opaque process is a weak thing to defend: "the vendor's model said so" is not evidence. A tool whose classification logic, provision mappings, and detector rules are all publicly readable produces artifacts that can be independently reasoned about. Openness here is not only a distribution tactic; it is what makes the output usable for its stated purpose.

We considered three licence positions: permissive (MIT), copyleft (AGPL), and source-available (BSL) with a delayed open date.

## Decision

The entire CLI is MIT licensed, permanently. That includes `check` — the highest-value, stickiest command — and includes the knowledge base mapping regulatory provisions to detectable code patterns.

`classify` runs against the user's own Anthropic API key. We never proxy inference.

The commercial layer sells things a single repository structurally cannot provide: drift aggregated across an organisation's repositories, a hosted audit workspace with history where compliance and engineering share one evidence trail, and hosted knowledge-base updates with provenance. It does not sell features withheld from the open-source CLI.

AGPL and BSL were rejected for the same reason: both trigger legal review before a tool can be added to CI at exactly the mid-size companies we most need, and a licence question inserted between "this looks useful" and "it's in the workflow file" defeats the entire adoption model.

## Consequences

**Positive.** Adoption has no procurement step. The classification logic is auditable, which makes the artifacts defensible. Because users bring their own inference key, our cost of goods on the free tier is effectively zero — the free tier can scale to any number of users without consuming capital, which no incumbent's trial tier can. Contributors can extend the knowledge base and the detector registry, and that knowledge base improves faster with contributors than without them.

**Negative, and material.** `check` is a diff over a JSON document. Under MIT, any GRC vendor may embed it in a paid product, rebrand it, and contribute nothing back — and given the incumbents' distribution, a well-executed copy could reach more users than the original. We are permanently forgoing revenue on the single most habit-forming part of the product. Publishing the knowledge base means publishing the asset we claim is our moat, so the moat has to come from update velocity and from the manifest's status as a standard, neither of which we fully control.

Bringing our own inference to zero also removes usage telemetry: we cannot see how often `classify` runs or on what. We accept the blindness rather than instrument users by default.

That risk is not theoretical. As of July 2026 at least five open-source AI Act scanners already exist — under MIT, Apache 2.0, and EUPL — several with GitHub Actions attached, and one of them already implements the baseline-and-diff mechanism we describe as our stickiest asset. Permissive licensing is the norm in this niche, not a differentiator, and a restrictive licence would not have kept any of them out. Choosing MIT does not create the copying risk; it declines to spend our one non-technical defence on a fight already lost.

If in two years the manifest format has not achieved interchange status and a larger vendor has shipped a competent free scanner, this decision will have given away the product without buying the standard. That is the bet, stated plainly.
