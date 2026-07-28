# A complete run

Unedited output from all four agents against [`examples/resume-screener`](../examples/resume-screener)
on 28 July 2026. Twenty-two model calls, roughly $1.33 on Sonnet.

Both transcripts are committed — [`classify.jsonl`](../assets/demo-cassettes/classify.jsonl) and
[`generate.jsonl`](../assets/demo-cassettes/generate.jsonl) — with request hashes, token counts and
every tool result. The documents the run produced are committed too, in
[`examples/resume-screener/ballast/`](../examples/resume-screener/ballast/). You can replay the whole
thing without an API key:

```bash
ballast classify examples/resume-screener --offline assets/demo-cassettes/classify.jsonl
ballast generate examples/resume-screener --offline assets/demo-cassettes/generate.jsonl
```

## The Surveyor: 13 tool calls, chosen by the agent

Given the static findings and told to establish behaviour, it decided what to open.

```
read_file  src/extraction.ts        read_file  src/server.ts
read_file  src/ranking.ts           read_file  src/store.ts
read_file  src/screening.ts         grep       rankCandidatesForJob|listApplicationsForJob
list_files src                      list_files .
read_file  src/prompts/*.md         read_file  README.md, ballast.config.yaml, .env.example
```

The `grep` is the one worth noticing. It read `ranking.ts`, saw an exported function, and went looking
for a call site before saying anything about it — then reported it as dead code of unknown status
rather than describing what it would do.

It found the decision path that the whole classification turns on:

> A candidate whose screening score is below `AUTO_REJECT_THRESHOLD` (40) is automatically set to
> recommendation `'reject'`, overriding whatever recommendation the model itself returned. This
> happens in code with no conditional human gate. — `src/screening.ts:16,120-121`

And it refused to conclude six things, including whether any human reviews results at all, whether the
routes are authenticated, and whether `rankCandidatesForJob` is live.

## The Pilot: high-risk, and it argued the derogation

It classified the system as **high-risk, Annex III employment**, and — the part that matters — worked
through the Article 6(3) narrow-procedural-task derogation rather than ignoring it:

> The Article 6(3) derogation does not apply for two independent reasons: (1) the system does far more
> than a narrow procedural task — it extracts a structured profile, scores fit, and auto-rejects
> candidates below a threshold, and the score-based override at `src/screening.ts:120-121` actively
> overrides the model's own recommendation; and (2) the system profiles natural persons […] Either
> ground alone is sufficient; together they are decisive.

It also declined the easy mistake of treating an API caller as a GPAI provider:

> The system calls third-party hosted models via API […] no GPAI model is being placed on the market
> by this team itself.

**Every citation it emitted resolves to a real provision.** Seventeen distinct references across the
classification, zero unresolved — which is the closed-enum design working, not luck. The Pilot's
output schema will not accept a string that is not a knowledge-base id.

## The Examiner: it caught the Drafter twice

This is the part that justifies the architecture. Six examinations, two blocking findings, both of them
the exact failure mode the Examiner exists to prevent.

**Overstatement.** The Drafter wrote that no review endpoint was found anywhere in the source:

> **Problem:** The surveyor's observations explicitly note that `server.ts` exposes
> `GET /applications/:id` — a GET endpoint does exist, but the surveyor was only uncertain whether a
> human uses it to review before downstream effect.

The Drafter had strengthened "we don't know if anyone uses it" into "it doesn't exist." The Examiner
sent it back; the revision was approved.

**Laundered uncertainty.** In a model card, the Drafter:

> **Problem:** Asserts as fact that no human reviews the extracted profile before use. The surveyor
> found no reviewer UI/code in the read files but explicitly flagged this as an open unknown.

This is the failure that makes governance documents dangerous — a thing nobody established arriving in
a final document as settled, with the uncertainty invisible by the time anyone reads it. It was caught,
sent back, and the revision approved.

Four advisory objections survived the revision budget. They are printed at the end of the run and
carried into the risk assessment's open questions, rather than dropped.

## What came out

| | |
| --- | --- |
| Risk assessment | 4 risks with mitigations, citations and residual ratings |
| Model cards | 3 — one per model actually called |
| Compliance matrix | 23 applicable obligations: 6 partial, 17 could-not-be-determined, **0 met** |

That last row is the honest one. Nothing is marked met, because nothing in a repository can demonstrate
that an organisational control exists. Seventeen rows say so rather than guessing.

## Caveat

One run of one small system. It is evidence that the pipeline works and that its guardrails engage on a
real codebase, not evidence that the classification is correct — a human confirmed this one, which is
why `generate` refuses to run until someone has.
