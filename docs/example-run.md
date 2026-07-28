# A complete run

Unedited output from all four agents against [`examples/resume-screener`](../examples/resume-screener)
on 28 July 2026. Twenty-one model calls, roughly $1.16 on Sonnet.

Both transcripts are committed — [`classify.jsonl`](../assets/demo-cassettes/classify.jsonl) and
[`generate.jsonl`](../assets/demo-cassettes/generate.jsonl) — with request hashes, token counts and
every tool result. The documents the run produced are committed too, in
[`examples/resume-screener/ballast/`](../examples/resume-screener/ballast/). The whole thing replays
without an API key:

```bash
ballast classify examples/resume-screener --offline assets/demo-cassettes/classify.jsonl
ballast generate examples/resume-screener --offline assets/demo-cassettes/generate.jsonl
```

Everything quoted below is in those transcripts.

## The Surveyor: 12 tool calls, chosen by the agent

Given the static findings and told to establish behaviour, it decided what to open. It read nine files.

```
list_files .                  read_file  src/screening.ts
list_files src                read_file  src/prompts/extraction.prompt.md
read_file  src/server.ts      read_file  src/prompts/screening.prompt.md
read_file  src/store.ts       read_file  README.md
read_file  src/extraction.ts  read_file  ballast.config.yaml
read_file  src/ranking.ts
grep       rankCandidatesForJob|listApplicationsForJob
```

The `grep` is the one worth noticing. It read `ranking.ts`, saw an exported function, and went looking
for a call site before saying anything about it — then reported it as dead code of unknown status
rather than describing what it would do.

It found the decision path the whole classification turns on — an automated one, with nothing between
the model and the applicant:

> Candidate screening recommendation ('advance' or 'reject') is produced by the model and returned
> directly in the API response as part of the Application record; the route handler
> (`server.ts:35-61`) contains no review, approval, or hold step between model output and the response
> being sent. — `server.ts:53-57`

And it declined to conclude seven things, including whether any human reviews results at all, whether
the routes are authenticated, and whether `rankCandidatesForJob` is live.

## The Pilot: high-risk, and it refused to guess the rest

It classified the system **high-risk under Annex III employment**, worked through the Article 6(3)
narrow-procedural-task derogation rather than ignoring it, and ruled it out on the grounds that the
system profiles natural persons.

Then it declined to answer a question it could not answer. Asked whether the team is a provider or a
deployer — a distinction that changes which obligations attach — it returned `unclear`:

> The evidence does not establish whether the Talent Platform team operates this system for its own
> hiring (deployer) or supplies it as a product to other employers under its own name (provider). The
> "Owner: Talent Platform team" and generic API design (no tenant/company scoping visible in the
> excerpts) suggest it could be a multi-tenant SaaS product offered to employer customers […]

Guessing here would have been easy and invisible. The compliance matrix is assembled from the tier and
the role, so a confident wrong answer would have produced a clean, specific, wrong obligation list.

It also declined the easy mistake of treating an API caller as a GPAI provider:

> The system integrates third-party foundation models […] via API calls; it does not itself develop or
> place a general-purpose AI model on the market. The GPAI chapter obligations (Arts 51/53/55) attach
> to the model providers (OpenAI, Anthropic), not to this downstream application.

**Every citation resolves to a real provision.** Eighteen distinct references across the AI Act and
NIST AI RMF, zero unresolved. That is the closed-enum design holding under a live model, not luck: the
Pilot's output schema rejects any string that is not a knowledge-base id.

## The Examiner: it checked the citations

Five examinations, one document sent back, two blocking findings — and both were *misused evidence*
rather than obvious invention, which is the harder class to catch.

**A claim about a file whose contents nobody had read.** The Drafter wrote that the system prompt
instructs the model to ignore protected characteristics:

> **Problem:** No finding or observation establishes the content of the extraction system prompt.
> Nothing in the evidence quotes or describes the extraction prompt.

Plausible, probably even true, and unsupported by anything in front of it.

**Citations that do not support the sentence they are attached to.** The Drafter claimed the extracted
profile feeds the screening call, and cited two finding ids:

> **Problem:** The evidence cited for this claim is `a6d395677fdb99c4` (OPENAI_API_KEY env var
> reference) and `34b1bea77ae3f6bb` (claude-sonnet-4-6 model-id) — neither finding actually
> demonstrates the data flow from extraction output into screening input or the auto-reject rule.

The Examiner opened the references rather than assuming a cited claim is a supported one. A document
full of real finding ids attached to the wrong sentences is exactly the artifact that survives review
and should not.

The card was redrafted and approved. The other four documents passed first time, with six advisory
notes printed at the end of the run.

## What came out

| | |
| --- | --- |
| Risk assessment | 6 risks with mitigations, citations and residual ratings |
| Model cards | 3 — one per model actually called |
| Compliance matrix | 33 applicable obligations: 6 partial, 27 could-not-be-determined, **0 met** |

The last row is the honest one. Nothing in a repository can demonstrate that an organisational control
exists, so twenty-seven rows say the repository cannot tell rather than guessing.

## Caveat

One run of one small system. It is evidence that the pipeline works and that its guardrails engage on a
real codebase — not evidence that the classification is correct. A human confirmed this one, which is
why `generate` refuses to run until someone has.
