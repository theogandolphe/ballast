# A complete run

Unedited output from all four agents against [`examples/resume-screener`](../examples/resume-screener)
on 28 July 2026. Twenty-three model calls, roughly $1.47 on Sonnet.

Both transcripts are committed — [`classify.jsonl`](../assets/demo-cassettes/classify.jsonl) and
[`generate.jsonl`](../assets/demo-cassettes/generate.jsonl) — with request hashes, token counts and
every tool result. The documents the run produced are committed too, in
[`examples/resume-screener/ballast/`](../examples/resume-screener/ballast/). You can replay the whole
thing without an API key:

```bash
ballast classify examples/resume-screener --offline assets/demo-cassettes/classify.jsonl
ballast generate examples/resume-screener --offline assets/demo-cassettes/generate.jsonl
```

## The Surveyor: 12 tool calls, chosen by the agent

Given the static findings and told to establish behaviour, it decided what to open.

```
list_files .                    read_file  src/ranking.ts
list_files src                  read_file  src/screening.ts
read_file  src/server.ts        read_file  src/prompts/extraction.prompt.md
read_file  src/store.ts         read_file  src/prompts/screening.prompt.md
read_file  src/extraction.ts    read_file  README.md, ballast.config.yaml
grep       rankCandidatesForJob|listApplicationsForJob
```

The `grep` is the one worth noticing. It read `ranking.ts`, saw an exported function, and went looking
for a call site before saying anything about it — then reported it as dead code of unknown status
rather than describing what it would do.

It found the decision path that the whole classification turns on:

> Screening score below `AUTO_REJECT_THRESHOLD` (40) forces recommendation to `'reject'`, overriding
> whatever recommendation the model itself produced, before the API response is returned.
> — `src/screening.ts:16` (threshold constant), `src/screening.ts:120-121` (override logic)

It read nine files and refused to conclude seven things, including whether any human reviews results at
all, whether the routes are authenticated, and whether `rankCandidatesForJob` is live.

## The Pilot: high-risk, and it argued the derogation

It classified the system as **high-risk, Annex III employment**, and — the part that matters — worked
through the Article 6(3) narrow-procedural-task derogation rather than ignoring it:

> This system falls squarely within Annex III employment/worker management: it screens inbound job
> applications, scores/ranks candidates, and produces a recommendation that determines whether a real
> person advances or is rejected. The Article 6(3) narrow-procedural-task/preparatory-work derogation
> does not apply for two independent reasons: (1) the system profiles natural persons — it extracts
> structured [attributes] […]

It also declined the easy mistake of treating an API caller as a GPAI provider:

> The system calls third-party hosted foundation models […] via API. It does not train, fine-tune, or
> place a general-purpose AI model on the market itself.

**Every citation it emitted resolves to a real provision.** Nineteen distinct references across the AI
Act and NIST AI RMF, zero unresolved — the closed-enum design working, not luck. The Pilot's output
schema will not accept a string that is not a knowledge-base id.

## The Examiner: it caught the Drafter twice

This is the part that justifies the architecture. Five examinations, one document sent back, two
blocking findings — both of them the exact failure mode the Examiner exists to prevent.

**Laundered uncertainty.** The gpt-4o model card described automated employment decisions as something
that would be out of scope *without accompanying validation and human oversight controls*:

> **Problem:** This is laundered uncertainty bordering on a false claim. The confirmed classification
> states this system IS high-risk and IS being used to justify an automated employment decision
> (auto-reject below threshold) with NO human oversight found anywhere in the pipeline. The sentence's
> conditional phrasing misrepresents the actual state.

The conditional mood is how a document quietly stops describing the system in front of it. The
Examiner refused it.

**Omission.** The same card never mentioned the rejection pathway at all:

> **Problem:** The confirmed classification and `config:purpose` explicitly state "Applications scoring
> below a threshold are rejected without further review" — this is a critical fact about how gpt-4o's
> output is ultimately used (an automated adverse action against a real person).

Note what it cited: `config:purpose`, a questionnaire answer. An earlier run had the Examiner accusing
a valid `config:` citation of being fabricated, because its brief listed only findings and not the
answers the Drafter was told it could cite. Fixing that is what let it reason from the system's stated
purpose here — and catch something the document had left out rather than merely something it had
overstated. Omissions are the harder class to find.

The card was redrafted and approved. The other four documents passed on the first examination, with
two advisory notes that are printed at the end of the run.

## What came out

| | |
| --- | --- |
| Risk assessment | 8 risks with mitigations, citations and residual ratings |
| Model cards | 3 — one per model actually called |
| Compliance matrix | 23 applicable: 6 partial, 17 could-not-be-determined, **0 met** |

That last row is the honest one. Nothing is marked met, because nothing in a repository can demonstrate
that an organisational control exists. Seventeen rows say so rather than guessing.

## Caveat

One run of one small system. It is evidence that the pipeline works and that its guardrails engage on a
real codebase, not evidence that the classification is correct — a human confirmed this one, which is
why `generate` refuses to run until someone has.
