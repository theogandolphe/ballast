# resume-screener

A small Express service that screens job applicants. It extracts structured
candidate fields from resume text via an OpenAI function call, scores each
candidate against a job spec via an Anthropic tool call, and ranks
candidates for a role using OpenAI embeddings.

`POST /applications` runs the full pipeline and returns a `recommendation`
of `advance` or `reject`; scores below a fixed threshold are auto-rejected
before a human reviews the application.

This directory ships with Ballast as a scan target for `ballast demo`. It
is not part of the pnpm workspace and its dependencies are never installed
— it exists to be read, not run. It's deliberately shaped like an EU AI
Act Annex III(4) high-risk system (AI used in recruitment screening), so
scanning it produces a real, non-staged high-risk classification.
