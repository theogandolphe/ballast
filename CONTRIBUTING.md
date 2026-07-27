# Contributing to Ballast

Ballast is young and the most useful contributions are small and concrete. Two in particular are worth
more than they look.

## Add an SDK the scanner does not know

`src/scanner/registry/known-sdks.ts` is plain data. If Ballast missed the client your team uses, the
fix is an entry, a fixture, and a test.

1. Add a `KnownSdk` with exact distribution names. **Exact — never substrings.** `ai` is Vercel's
   package and `aioli` is somebody else's; every lookup is an equality test, and there is a test
   asserting it stays that way.
2. Add a small repository under `test/fixtures/repos/` that uses it. Fixtures are inert: their
   dependencies are never installed.
3. Add a case to `src/scanner/detectors/detectors.test.ts`.

Set `confidence` honestly. A package name read from `package.json` is `high`. A long string literal
that looks like a prompt is `low`. The tool's credibility rests on that field meaning something, and
an SDK entry that overstates its certainty costs more than a missing one.

## Extend the regulatory knowledge base

`src/knowledge/eu-ai-act.ts` and `nist-ai-rmf.ts` are also plain data.
[docs/regulatory-notes.md](docs/regulatory-notes.md) documents the id scheme and the selection
criteria. The short version:

- Provision ids are stable and framework-prefixed (`eu-ai-act:art-50-1`). They are a public contract —
  they appear in committed artifacts, so ids are added and deprecated, never renumbered.
- Dates go in `applicableFrom` as data, never into prose. Add a `timelineNote` when a date has moved.
- Summaries are neutral descriptions of what a provision requires. They are read by a model as well as
  a person, and a summary that editorialises produces a classification that editorialises.
- Bump `KNOWLEDGE_BASE_VERSION` when you change the content.

## Running the project

```bash
pnpm install
pnpm verify          # lint, typecheck, test, build — the same gates CI runs
pnpm test:watch
```

Recording new agent transcripts needs a key and costs a few cents:

```bash
ANTHROPIC_API_KEY=... pnpm cassettes:record
```

## Things that will get a pull request sent back

**Breaking the determinism contract.** `ballast check` is only trustworthy because an unchanged tree
always produces the same `surfaceHash`. That means findings stay sorted, paths stay repo-relative and
POSIX, no timestamp or version ever enters a finding, and the hash covers the findings array and
nothing else. [docs/architecture.md](docs/architecture.md) states this in full. If your change makes
scanning order-dependent or machine-dependent, CI will catch it, but please catch it first.

**Widening what a model is allowed to assert.** Citations are constrained to a closed enum built from
the knowledge base, so the classification agent cannot cite a provision that does not exist. Any change
that relaxes that — accepting free-text citations, loosening a role schema, removing the human
confirmation gate before `generate` — needs a very good argument.

**Claiming more than the code can show.** No output should say a system is compliant, and no generated
document should assert a control the evidence does not demonstrate. If you are adding a message, ask
what would have to be true for it to be wrong, and whether Ballast would know.

**Adding a dependency.** Not forbidden, but argue for it. The CLI is deliberately small.

## Style

Biome handles formatting; run `pnpm lint:fix`. Beyond that: comments explain *why*, never *what*. If a
comment restates the line below it, delete it. The best comment in this codebase explains a decision a
future reader would otherwise be tempted to reverse.

Tests are documentation. Name them for the behaviour that matters — "never reports an obligation as met
on no evidence" tells a reader something; "test buildComplianceMatrix" does not.

## Reporting a false positive

Open an issue with the smallest repository that reproduces it. False positives matter more than missing
detections here: a scanner that cries wolf gets uninstalled, and an uninstalled scanner protects nobody.
If you need to silence one now, add a suppression with a reason to `ballast.config.yaml` — suppressions
are config rather than magic source comments precisely so that silencing a finding is a reviewable edit.

## Security

Do not open a public issue for a vulnerability. Ballast reads source code and holds an API key, so the
two things worth reporting privately are a path-sandbox escape in the Surveyor's file tools and anything
that causes secrets or prompt content to be written to the audit log.
