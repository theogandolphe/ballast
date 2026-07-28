# Go To Market

*Written 28 July 2026. Nothing here has been executed yet.*

## The first user, specifically

She is a senior engineer at a fifty-person European SaaS company. Six months ago she shipped a support assistant built on a hosted model. On Monday her CTO forwarded an email from an external law firm asking whether the company falls under Article 50 of the AI Act, which applies from **2 August 2026** ([European Commission](https://digital-strategy.ec.europa.eu/en/faqs/transparency-obligations-under-article-50-ai-act)). The CTO added three words: "can you check?"

She cannot check. There is no artifact in the repository that describes the AI systems the company runs. She will spend forty minutes reading law-firm blog posts written for general counsel, find no answer to her actual question, and eventually write a paragraph in a Google Doc that will be wrong within a month.

Everything below is designed for the ninety minutes after that email arrives — and the plan has to assume she searches first. If she does, she finds Systima Comply on npm, and possibly Regula and Warden, before she finds Ballast. Each of them will scan her repository and tell her what it found. None of them will hand her the document she can send back to her CTO, which is the only artifact that ends the thread. That is the ninety minutes Ballast is competing for, and it is a narrower window than "she has no tool."

## Why the sequence starts with writing, not with the tool

The obligation map ships first, before any launch announcement.

It is a single page in plain English that answers one question: *which AI Act obligation applies to which kind of system, and from what date.* Rows are system shapes an engineer recognises — a chatbot users talk to, a model that scores job applicants, a feature that generates images, a general-purpose model you fine-tuned, a vendor's AI feature you embedded. Columns are the obligation, the article, the date it applies, and what evidence looks like in practice.

It has to carry the parts most summaries get wrong: that the Digital Omnibus on AI — [Regulation (EU) 2026/1744](https://eur-lex.europa.eu/eli/reg/2026/1744/oj/eng), in force since 27 July 2026 — deferred Annex III high-risk obligations to 2 December 2027 and Annex I embedded systems to 2 August 2028, while leaving Article 50 transparency exactly where it was; that Article 50(2)'s machine-readable marking gets a three-month transition to 2 December 2026 for systems already on the market, and nothing else does; and that Article 4 kept its 2025 date but had its substance rewritten from a duty to *ensure* AI literacy into a duty to *support* it ([Gibson Dunn](https://www.gibsondunn.com/eu-ai-act-omnibus-agreement-postponed-high-risk-deadlines-and-other-key-changes/), [Lewis Silkin](https://www.lewissilkin.com/insights/2026/07/27/the-digital-omnibus-on-ai-enters-into-force-today-102nedo)). Most companies now believe they have until 2027. Many of them have until Sunday.

Rules for the page: no signup, no email capture, no product pitch above the fold, one link to the repository at the bottom. It lives in the repo as Markdown so it has a git history — a compliance reference that shows exactly when and why it changed is a small, real demonstration of the entire thesis.

The reason this comes first is that a link is a durable asset and a launch is an event. If a law firm, a trade body, or a well-read newsletter links to the map, that link keeps working for years. The tool announcement borrows credibility from the map; the map cannot borrow any from the tool.

## Launch surfaces, in order

**1. The map, standalone.** Posted where the people who need it already are: r/devops, the AI engineering Discords, European startup Slack groups, LinkedIn — where, unusually, the compliance audience actually lives. No pitch attached.

**2. Show HN and Lobsters, two to three weeks later.** Framed honestly: "I mapped which AI Act obligation applies to which kind of system, then built a CLI that drafts the documents for the ones that apply to you, and fails CI when they stop being true."

The hook has to be the second half of that sentence, not the first. "Deterministic zero-cost CI check for governance drift" was the line an earlier draft of this plan wanted to lead with, and it is the one line guaranteed to draw a reply linking `comply baseline` and `comply diff` inside ten minutes. Lead instead with the part that is actually unlike the alternatives — a dated corpus of provisions, an adversarial critic, and a human sign-off recorded in git — and let `check` be the reason the thing stays installed rather than the reason it is interesting.

Someone will link Systima Comply, Regula, or Warden within the first hour regardless. The post must name all five itself, above the fold, and say plainly what each does better — Systima's AST-based detection in particular. Being the person who already knew about the alternatives and said so is a credibility position. Being the person who claimed an empty field and got corrected in public is not, and it is not recoverable in the same thread.

The comments will also attack the accuracy of static analysis, and they will be right. The correct response is to agree specifically and point at the documented limitations rather than defend.

**3. GitHub Marketplace Action, same week.** The distance between "interesting" and "installed" has to be one file. A copy-pasteable workflow snippet is the single highest-leverage artifact in this plan.

**4. Conference CFPs, submitted at launch for talks six months out.** FOSDEM, EuroPython, and the European platform-engineering circuit. The talk is "Compliance as a build artifact", and it is a talk about CI design that happens to be about regulation.

**5. Standards bodies, from month three.** The OWASP CycloneDX ML-BOM group and the SPDX AI Working Group. This is not a marketing channel and should not be treated as one — it is a two-year investment in the manifest being readable by tools that are not ours, which is the only thing in this plan that compounds.

## Community

Open source is not a distribution trick, and treating it as one is visible from a distance. Three commitments make the difference between a repository and a project:

**The knowledge base is where contribution lives.** The mapping from regulatory provisions to detectable code patterns is the asset, and it is exactly the kind of asset a distributed group of people improves faster than one person can. Someone in Dublin who has read Article 6 more carefully than I have should be able to open a PR that improves the classification, with a test case attached. That path needs to be documented on day one.

**Detectors are pluggable.** Ballast will never cover every SDK, every framework, or every language. A contributor should be able to add a detector for their stack in an afternoon, and the detector registry should be the most welcoming part of the codebase.

**Limitations are documented as prominently as features.** A `LIMITATIONS.md` that plainly states what the scanner cannot see — models behind internal gateways, prompts assembled at runtime, AI features bought as SaaS — costs some conversions and buys the only currency that matters here. This audience has been oversold before and reads defensively.

## Why compliance FUD would poison the well

The obvious marketing move is fines. "Up to €35 million or 7% of global turnover" is a real number — it is the top tier of Article 99, and it applies only to the Article 5 prohibited practices, not to the transparency duties most readers of this page will actually be caught by. It converts anyway.

It is the wrong move here, for four reasons that compound.

Developers have an unusually well-calibrated detector for it, trained by a decade of security vendors, and it triggers on the *first* impression. There is no recovery from being categorised as a fear vendor by the exact audience whose voluntary adoption is the entire distribution strategy.

It also invites overclaiming. Fear marketing demands certainty — "you are non-compliant" — and a static scanner cannot honestly produce that sentence. The first time Ballast publicly asserts a compliance conclusion that turns out to be wrong, the project is finished, because the product's only real claim is that its output is trustworthy.

It antagonises the eventual buyer. Legal and compliance functions dislike vendors making legal claims on their behalf. A tool that tells engineers "you are illegal" is a tool legal will ask engineering to stop using, and the expansion path in this business runs directly through that person.

And it is unnecessary, because the honest version is more persuasive. "Article 50 applies from 2026-08-02 and here are the three systems in your repo it touches" is more alarming than any exclamation mark, precisely because it is specific and verifiable.

The posture throughout: **Ballast reports, it does not judge.** It says what it found, cites what appears to apply, names what it cannot see, and leaves the determination to a human. That is the legally correct position and, conveniently, the most credible tone available to a pre-1.0 tool from an unknown maintainer.

## Triggers for building the paid tier

The dashboard is the most tempting premature build in this business, because it is the thing investors ask to see. It should not exist until the demand for it is embarrassing. Concrete triggers, at least three of which should be true first:

- **100+ repositories running `ballast check` in CI for 30 consecutive days.** Retention, not installs. Installs measure a launch; thirty days of green checks measures a habit.
- **10+ unsolicited requests** asking for a view across an organisation's repositories. Unsolicited is load-bearing; asking a user whether they'd like a dashboard produces a yes every time and means nothing.
- **Three or more non-engineers filing issues.** When someone whose job title contains "compliance" or "risk" opens a GitHub issue, the second buyer has arrived on their own, which is the exact hop the business plan identifies as the riskiest joint in the revenue model.
- **Someone forks it to add a dashboard.** The clearest possible signal of unmet demand, and a deadline.
- **An auditor, law firm, or regulator references a Ballast manifest** in a client deliverable. This is the standards signal, and it is worth more than any of the others.

Until three of those are true, the correct use of every engineering hour is scanner accuracy and knowledge-base coverage. A dashboard over a tool nobody keeps installed is a very expensive way to learn nothing.

## Sources

- [European Commission — Transparency obligations under Article 50 of the AI Act](https://digital-strategy.ec.europa.eu/en/faqs/transparency-obligations-under-article-50-ai-act)
- [EUR-Lex — Regulation (EU) 2026/1744 (Digital Omnibus on AI)](https://eur-lex.europa.eu/eli/reg/2026/1744/oj/eng)
- [Gibson Dunn — EU AI Act Omnibus Agreement: Postponed High-Risk Deadlines](https://www.gibsondunn.com/eu-ai-act-omnibus-agreement-postponed-high-risk-deadlines-and-other-key-changes/)
- [Lewis Silkin — The Digital Omnibus on AI enters into force today](https://www.lewissilkin.com/insights/2026/07/27/the-digital-omnibus-on-ai-enters-into-force-today-102nedo)
- [EU Artificial Intelligence Act — Transparency Rules, Article 50](https://artificialintelligenceact.eu/transparency-rules-article-50/)
- [EU Artificial Intelligence Act — Article 99, Penalties](https://artificialintelligenceact.eu/article/99/)
- [OWASP CycloneDX — Machine Learning Bill of Materials](https://cyclonedx.org/capabilities/mlbom/)
- [SPDX AI Working Group](https://spdxai.github.io/publications/)
