# Architecture

Ballast is one npm package with clear internal boundaries, not a monorepo. There is a single
publishable artifact and one maintainer; workspace tooling would be ceremony. The module boundaries
below are drawn so that splitting `core` from `cli` later is mechanical if it ever becomes worth doing.

## The shape of a run

```
ballast scan          scanner/  ──────────────►  AISurface  ──►  artifacts/  ──►  ballast/manifest.yaml
                                                     │                              ballast/surface.json
                                                     ▼
ballast classify      agents/roles/surveyor  ──►  SurveyorReport
                      agents/roles/pilot     ──►  RiskClassification (status: proposed)
                                                     │
                                             human confirmation
                                                     ▼
ballast generate      agents/roles/drafter   ──►  draft ──► examiner ──► revise (2 examinations, 1 redraft)
                      knowledge/             ──►  ComplianceMatrix (deterministic lookup)
                                                     ▼
                                             risk-assessment.md, model-cards/, compliance-matrix.md

ballast check         scanner/ + diff/       ──►  DriftReport  ──►  exit 0 | 1 | 2
```

## Modules

| Module | Responsibility |
| --- | --- |
| `schema/` | Every artifact type, declared once as a Zod schema. Source of truth. |
| `scanner/` | Deterministic static analysis. Never executes the code it reads. |
| `knowledge/` | EU AI Act and NIST AI RMF provisions and obligations, as versioned data. |
| `agents/runtime/` | The transport seam, structured output enforcement, audit logging, and the token ceiling. |
| `agents/roles/` | Surveyor, Pilot, Drafter, Examiner. One file each. |
| `agents/orchestrator.ts` | Pipeline sequencing, the critic loop, the compliance-matrix lookup. |
| `artifacts/` | Serialization and markdown rendering. No business logic. |
| `diff/` | Surface comparison and drift severity. |
| `cli/` | Argument parsing, presentation, and the file-level orchestration of a command. |

## Four decisions worth explaining

### Zod schemas are the single source of truth

Each type is declared once and used three ways: a TypeScript type at compile time, a runtime validator
when reading files a user may have hand-edited, and the JSON Schema handed to the model when an agent
is asked to produce that artifact. One definition, three jobs, and no possibility of the three
drifting apart.

This is what makes `citationRefEnum()` work. The Pilot's citation field is a Zod enum built from the
knowledge base at call time, converted to JSON Schema, and enforced through a forced tool call. A
model that invents an article number fails validation rather than producing a document. Structural
guarantees beat prompt instructions.

### Everything goes through one transport interface

```ts
interface ModelTransport {
  complete(req: NormalizedRequest): Promise<NormalizedResponse>;
}
```

`LiveTransport` calls the API. `RecordingTransport` wraps it and writes a cassette. `ReplayTransport`
serves from one. Three consequences fall out of this single seam:

- **Audit logging** happens in one place rather than at every call site, so it cannot be forgotten.
- **Offline demo mode** is a transport swap, not a parallel code path.
- **Agent tests cost nothing.** Every test runs against recorded or hand-written responses, and the
  validation-retry logic is tested with deliberately malformed payloads that no live call would produce.

Request hashes are computed over the canonicalized request with absolute paths scrubbed to
repo-relative, so a cassette recorded on one machine replays on another.

The same seam is where `agents.maxTokenBudget` is enforced. `BudgetedTransport` wraps whichever
transport was resolved and refuses a call whose projected cost would cross the ceiling, before the
request is dispatched. Putting it here rather than threading a budget through the orchestrator and
each role means the next role added to the pipeline cannot quietly escape the limit.

### The determinism contract

`ballast check` is only trustworthy if an unchanged tree always produces an identical hash. Four rules
enforce it, and every scanner change must preserve them:

1. Findings are sorted by `(file, line, detector, id)`.
2. Paths are repo-relative with POSIX separators, always.
3. No timestamps, versions, or machine-specific data live inside a finding.
4. `surfaceHash` covers the findings array and nothing else — not the Ballast version, not stats, not
   the scan time. Upgrading Ballast must not manufacture drift.

Finding ids are content hashes rather than counters, which is what lets the diff match findings across
commits and machines. The id covers the detector, the file and the evidence only, so `diffSurfaces`
compares the remaining fields — confidence, SDK, model, note — on findings whose ids match, and reports
a `changed` entry when one of them moves. Without that, a finding could be re-classified, the hash
recorded in `surface.json` could go stale, and `check` would still exit clean with nothing to show.

### Deterministic work is never delegated to a model

Which obligations attach to a confirmed risk tier and actor role is a lookup against the knowledge
base, and `buildComplianceMatrix` performs it in plain code. The model establishes the classification;
the rules follow from it mechanically. Handing a lookup to something capable of being creative would
be a category error.

The same instinct explains why `check` involves no model at all.

## Testing

Scanner behaviour is tested against synthetic fixture repositories in `test/fixtures/repos/`, including
an adversarial one (an import that exists only inside a comment, a dependency named `aioli` that must
not match the Vercel `ai` package, a `.env` file that must never be read) and a repository with no AI
in it at all, which must produce exactly zero findings — the constraint every new heuristic is
measured against.

Agent code is tested entirely through `ReplayTransport`. Generated documents are covered by snapshot
tests with timestamps and session ids scrubbed by a shared serializer.

CI additionally smoke-tests the built binary, runs the offline demo, and asserts that Ballast scanning
its own repository still finds the Anthropic SDK it depends on.
