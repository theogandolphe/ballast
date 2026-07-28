# A real Surveyor run

This is unedited output from the Surveyor agent running against
[`examples/resume-screener`](../examples/resume-screener) on 28 July 2026: 7 model calls, 13 tool
calls, 58,586 input and 7,610 output tokens, about $0.29 on Sonnet.

The full transcript is committed at
[`test/cassettes/surveyor-live-session.jsonl`](../test/cassettes/surveyor-live-session.jsonl) —
request hashes, token counts, stop reasons and every tool result, exactly as recorded.

**Scope:** this covers the Surveyor stage only. The run stopped at the Pilot when the API account ran
out of credit, so the classification, drafting and Examiner stages have not been recorded live. They
are covered by tests against scripted transports. This page says so rather than implying a complete
run.

## What it chose to do

Nobody told it which files to open. It was given the static scan's findings and the instruction to
establish how the system actually behaves.

```
read_file   src/extraction.ts
read_file   src/ranking.ts
read_file   src/screening.ts
list_files  src
read_file   src/prompts/extraction.prompt.md
read_file   src/prompts/screening.prompt.md
read_file   src/server.ts
read_file   src/store.ts
grep        rankCandidatesForJob|listApplicationsForJob
list_files  .
read_file   README.md
read_file   ballast.config.yaml
read_file   .env.example
```

The `grep` is the interesting one. It read `ranking.ts`, noticed the exported function, and went
looking for a call site before saying anything about it.

## What it found

### The decision path

> A candidate whose screening score is below `AUTO_REJECT_THRESHOLD` (40) is automatically set to
> recommendation `'reject'` and `autoRejected=true`, overriding whatever recommendation the model
> itself returned. This happens in code with no conditional human gate.
>
> — `automated: true`, affects "Individual job applicants applying to a specific job posting",
> at `src/screening.ts:16,120-121`

This is the finding the entire classification turns on. Under Annex III(4) of the AI Act, AI used to
screen job applications is high-risk, and whether a human meaningfully reviews the output is the hinge
for the Article 14 oversight obligations. The agent located it, cited the lines, and noted that the
threshold overrides the model's own judgement rather than merely implementing it.

### Personal data in prompts

It listed the obvious categories — name, email, phone, employment history, education — and then added:

> Full free-text resume content (may contain age, gender, nationality, or other characteristics
> incidentally mentioned in the resume text)

That last clause matters for Article 10 data governance in a way the structured fields do not.

### Safeguards it credited

Six, including two it had to read the prompt files to find:

- Zod validation of both models' tool-call output, with score bounds
- Forced `tool_choice` on both calls
- A thrown error rather than silent fallthrough when the tool call is missing
- **A bias instruction in the system prompt** telling the model not to infer or penalise based on
  name, gender, age, nationality or employment gaps (`src/screening.ts:52-56`)
- The deterministic threshold, credited as a safeguard *and* reported as an automated decision path

A drafting agent asked to write a risk assessment would be tempted to describe the bias instruction as
a mitigation and stop. The Examiner's job is to notice that an instruction in a prompt is not evidence
that the behaviour was tested.

### What it refused to conclude

The `unknowns` field is the one that makes the rest trustworthy:

> `rankCandidatesForJob` (`src/ranking.ts`) is defined but has no call site anywhere in the
> repository; it's unclear whether it is dead code, invoked by an out-of-repo caller, or planned
> functionality — so its actual runtime effect on ranking/decisions could not be established.

> No code path was found that notifies or exposes the screening result to a human recruiter for review
> prior to any downstream effect. The response is simply returned via the HTTP API; what consumes that
> API response is outside this repository and unknown.

> No authentication/authorization middleware was observed on the Express routes — it is unknown
> whether `POST /applications` and `GET /applications/:id` are restricted to authorised recruiters.

It also flagged the absence of prompt/response logging, the absence of retry or fallback logic, and
that storage is an in-memory `Map` with no persistence.

The second of those is the important one. The honest answer to "is there human oversight here" is *not
visible from this repository* — a human may well review results in a system Ballast cannot see. An
agent that guessed either way would produce a document that reads as authoritative and is not. The
downstream Drafter receives these unknowns and is forbidden from writing around them; the Examiner
checks specifically for uncertainty that has quietly become fact.

## Why this page exists

The claim this project makes is that its output can be trusted because it is traceable. That claim is
worth more when you can read a real run and check it against the source yourself, so the transcript is
committed and this page quotes it without editing.
