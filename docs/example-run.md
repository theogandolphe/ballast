# A complete run

Unedited output from all four agents against [`examples/resume-screener`](../examples/resume-screener)
on 28 July 2026. Nineteen model calls, roughly $1.03 on Sonnet.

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

## The Surveyor: 13 tool calls, chosen by the agent

Given the static findings and told to establish behaviour rather than draw conclusions, it decided
what to open and read eleven files. It read `ranking.ts`, saw an exported function, and grepped for a
call site before saying anything about it — then reported it as dead code of unknown status rather
than describing what it would do.

## The Pilot: it decided, and showed its working

It classified the system **high-risk under Annex III employment**:

> The system's intended purpose, per the owners' own description, is to score inbound job
> applications, rank candidates, and automatically reject applications scoring below a threshold —
> this is squarely an employment-domain, automated-decision system affecting job applicants, one of
> the Annex III high-risk categories.

Then it had to answer a question the code cannot settle: is this team a **provider** or a
**deployer**? The distinction changes which obligations attach, and the compliance matrix is
assembled from it. It committed to `provider` — and recorded exactly what that commitment rested on:

> The system is assumed to be placed on the market as the team's own product/service (making them a
> provider of the composed high-risk system), though the precise commercial/organisational
> relationship between the Talent Platform team and any end-using employer was not specified.
>
> — `assumptions[]`

and put the same uncertainty in front of the reader as a question to answer:

> What is the actual corporate relationship between the Talent Platform team and the employers whose
> vacancies are screened — is this an internal tool, a multi-tenant SaaS product, or a service run on
> behalf of specific clients — which determines whether the team is provider, deployer, or both under
> the Act?
>
> — `openQuestions[]`

That is the behaviour worth having. A refusal is useless to someone who needs a starting position; an
unlabelled guess is worse than useless. This makes the call, names the assumption it rests on, and
tells you which fact would change the answer.

**An earlier recording of this same pipeline returned `unclear` for that field instead** — same code,
same prompt, different run. That variance is not a bug to be tuned away; it is the reason `generate`
refuses to run until a person has confirmed the classification. The earlier transcript is in this
repository's git history.

It also declined the easy mistake of treating an API caller as a GPAI provider:

> The system integrates third-party general-purpose models (OpenAI gpt-4o, text-embedding-3-small,
> and Anthropic claude-sonnet-4-6) via API calls with forced tool-call structured outputs; it does
> not train, fine-tune, or place a general-purpose AI model on the market.

**Every citation resolves to a real provision.** Seventeen distinct references across the AI Act and
NIST AI RMF, zero unresolved. That is the closed-enum design holding under a live model rather than
luck: the Pilot's output schema rejects any string that is not a knowledge-base id, so a fabricated
article number fails validation instead of reaching a document.

## The Examiner and the schema: two different guards

The Examiner approved all four documents this time, with advisory notes and no blocking findings.
Worth stating plainly rather than dressing up: on this run the adversarial pass found nothing it would
block on.

The schema layer did stop things. **Three validation retries**, every one a model card the Drafter
returned in a shape the schema rejected. Nothing downstream saw them — the call was re-sent with the
validation errors attached and the corrected reply is what reached the document. A prompt asking
nicely for well-formed output would have produced three malformed cards and no record that it had.

The two guards catch different failures, which is why both exist. The schema catches malformed
output deterministically and for free. The Examiner catches *well-formed and unsupported*, which no
schema can express — and on a run where the Drafter behaves, it correctly finds nothing.

## What came out

| | |
| --- | --- |
| Risk assessment | risks with mitigations, citations and residual ratings |
| Model cards | 3 — one per model actually called |
| Compliance matrix | 23 applicable obligations, **0 recorded as met** |

The last figure is the honest one. Nothing in a repository can demonstrate that an organisational
control exists, so the matrix says the repository cannot tell rather than guessing.

## Caveat

One run of one small system, and the section above shows runs differ. This is evidence that the
pipeline works and that its guardrails engage on a real codebase — not evidence that the
classification is correct. A human confirmed this one, which is why `generate` refuses to run until
someone has.
