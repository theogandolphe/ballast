# ADR 0002 — Developer-first, not dashboard-first

- **Status:** Accepted
- **Date:** 2026-07-28

## Context

Every AI governance product sold by a funded company begins with a web application: an inventory of AI systems, a set of questionnaires, dashboards for a compliance officer, and a workflow for chasing engineers for answers. This design assumes the authoritative record of an AI system lives in the platform, and that the code is a downstream detail someone will describe accurately when asked.

That assumption is decaying. AI surface is no longer a handful of models owned by a data science team; it is SDK calls, model identifiers, prompts, and tool definitions spread through ordinary application code, changed weekly by product engineers who have never opened the governance platform. A record maintained by interview drifts from reality at the rate the code changes, and nothing in the platform can detect that drift, because the platform cannot see the code.

**This is no longer a contrarian position, and the ADR should not be read as though it were.** The open-source tools that appeared from March 2026 onward — Systima Comply, Regula, Warden, AIR Blackbox, ArkForge's MCP scanner — all made the same call, and one of them already charges for it. Developer-first is table stakes for the half of the category that is not selling to a Chief Risk Officer. What remains genuinely at stake in this decision is narrower: *where the record of authority lives*, and whether shipping no dashboard at all is the right trade when five comparable projects have also shipped no dashboard and none of them has revenue to show for it.

The counter-argument is strong and we should state it fairly: the person who holds the budget for AI governance wants a dashboard, evaluates vendors by demo, and cannot be shown a CLI in a board pack.

## Decision

Ballast v1 ships no web interface. The CLI is the entire product.

Every output is a file written into the repository, reviewed in pull requests, and versioned in git. The manifest is the record of authority; there is no server-side copy that could disagree with it.

`ballast check` runs with no API key, no network access, and no account — deterministic diff only. It must be installable by a single engineer, in one workflow file, without asking anyone's permission.

A dashboard is built only when the triggers in [go-to-market.md](../business/go-to-market.md) fire, not before.

## Consequences

**Positive, but not distinguishing.** The artifacts live where the truth lives and go stale only when the code does. Adoption requires no budget, no procurement, and no meeting — one engineer can install it on a Tuesday afternoon. The manifest is reviewable in the tool engineers already use for reviewing changes, which means governance changes get the same scrutiny as code changes for the first time. And because `check` needs no credentials or network, it works in air-gapped and locked-down CI environments where a SaaS platform cannot. Every one of those benefits is also available from Systima Comply, Regula, or Warden. This decision buys parity with the open-source cohort and separation from the platforms; it buys no advantage over the projects Ballast is actually racing.

**Negative, and we should not soften these.** The person with budget has nothing to look at, and we are voluntarily giving up the top-down enterprise motion for at least a year — during which incumbents will keep signing the contracts we are not competing for. Demos are genuinely worse: a terminal recording is a poor substitute for a dashboard when the audience is a Chief Risk Officer, and this will cost us in fundraising conversations as well as sales ones.

We also lose observability. With no hosted component and no default telemetry, we cannot directly measure the retention signals that are supposed to trigger the paid tier. The mitigation is indirect and imperfect: npm download counts, GitHub Action marketplace usage, and explicit opt-in reporting. We will know less about our users than a SaaS competitor knows about theirs, and we accept that as the cost of not instrumenting people who never agreed to be instrumented.

An in-repo tool also cannot see AI systems a company *bought* rather than built — which is most of a large enterprise's exposure. This decision narrows the product's honest scope to systems the team writes itself, and any positioning that implies otherwise would be a claim the architecture cannot support.

**Revisit condition.** This ADR was written when developer-first still read as a differentiator. It no longer is, and if the differentiation now rests on what happens *after* the scan, then the argument for shipping no interface at all is weaker than it was: a document review and sign-off flow is exactly the kind of work that reads badly in a terminal, and the human confirmation gate is the one place where the second buyer touches the product. The decision stands for v1, but it should be reopened the moment the go-to-market triggers fire — or earlier, if the confirmation step turns out to be where users drop off.
