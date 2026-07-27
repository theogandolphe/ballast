# Security policy

## Reporting

Please do not open a public issue for a vulnerability. Use GitHub's private vulnerability reporting
(the **Security** tab, *Report a vulnerability*), which reaches the maintainer directly.

Ballast is a small project with one maintainer. Expect an acknowledgement within a few days rather
than within hours, and please say so in your report if you have a disclosure deadline.

## What matters most here

Ballast reads other people's source code and, for two of its commands, holds an API key. That shapes
which bugs are security bugs rather than ordinary defects:

**Escaping the repository sandbox.** The Surveyor agent has read-only file tools — `read_file`,
`list_files`, `grep` — restricted to the repository under scan by `isInsideRoot` in
[`src/util/paths.ts`](src/util/paths.ts). Any path that reads outside that root is a vulnerability.
This includes symlinks pointing out of the tree, `..` sequences surviving resolution, and absolute
paths. The agent is reasoning about code it did not write, so treat "the model was persuaded to read
it" as in scope: text inside a scanned repository is untrusted input, not instructions.

**Secrets reaching disk.** `ballast/audit-log.jsonl` records request hashes, token counts and model
versions, deliberately never prompt or response content, because these files get committed and prompts
embed customer source. Anything that puts prompt text, file contents or credentials into the audit log
is a vulnerability. So is anything that causes `.env` to be read: the scanner refuses to open it and
`.env.local` and their variants by name, and only ever reads `.env.example`-style files.

**Command execution.** Ballast never executes, imports or evaluates the code it scans. Detection is
text analysis over file contents, with no `eval`, no dynamic `import` of scanned files, and no build
step.

There is one subprocess, and it is worth stating rather than glossing: `scanRepo` runs `git rev-parse`
in the scanned directory to record the commit, via `execFile` with a fixed binary, an argument array,
no shell and a timeout. Its failure is swallowed, so a non-git directory scans normally. Note the
implication for genuinely untrusted input: running any `git` command inside a directory means git
reads that directory's `.git/config`, and a hostile config can cause git itself to execute commands.
Ballast is designed to be pointed at your own repository. **If you scan a repository you do not trust,
sandbox the process** — the same caution that applies to running `git status` in a stranger's clone.
A concrete escalation beyond that baseline is a report worth making.

**Denial of service.** Input that makes a scan hang or exhaust memory — catastrophic regex
backtracking, a symlink cycle, a pathological file — matters more than it usually would, because
`ballast check` runs on every pull request and is expected never to flake. The known bounds are the
512KB default file cap, the capped windows in the model-id detector, and the 2KB line limit on the
Surveyor's `grep`. JavaScript cannot time out a regular expression, so subject length is the only
lever available; a case that defeats these bounds is a valid report.

## Not vulnerabilities

- A false positive or a missed detection. Those are ordinary issues; please open one.
- A classification you disagree with. Ballast proposes, a human confirms, and its output is explicitly
  not a compliance determination.
- Costs incurred by `classify` or `generate`. They call the Anthropic API with your key and print an
  estimate afterwards; `scan`, `check` and `demo` never call a model at all.

## Supported versions

Pre-1.0. Fixes land on `main` and in the next release; there are no backports.
