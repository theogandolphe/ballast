# Ballast — Business Plan

*Written 28 July 2026. Pre-launch: no users, no revenue, no team beyond the founder. Everything below is a plan, and the numbers are derivations from stated assumptions, not results.*

## The thesis in one paragraph

Compliance documentation for AI systems is written by hand, in a document, by someone who is not the person changing the code — and it is wrong within a week. Ballast makes the documentation a build artifact: derived from the repository, versioned with it, and verified on every pull request. The entry point is a free, deterministic, LLM-free CI check that fails the build when the AI surface of a codebase drifts from its committed manifest: nothing to run for us, nothing to pay for the user, and once it is in a workflow file nobody deletes it.

That check is the retention mechanism. It is not the differentiator, and an earlier version of this plan confused the two. At least one other open-source project already ships the same baseline-and-diff mechanic, and a diff over a JSON file is a weekend of work for anyone who wants it. What Ballast does that the alternatives do not is turn the scan into the documents the regulation actually asks for — drafted from a dated corpus of provisions, attacked by an adversarial critic, and released only after a human accepts the classification. That is a real product difference. Whether it is a *company* is the question this document exists to answer, and the answer it reaches is qualified.

## The problem

The EU AI Act, NIST AI RMF, and ISO/IEC 42001 all ask an organisation to describe its AI systems: what models, what data, what purpose, what risks, what mitigations. Every tool anyone is currently *paying* for answers this by asking a human. A compliance officer opens a questionnaire, chases an engineer on Slack, and records an answer. That answer describes the system as of the day it was given.

Meanwhile the system changes weekly. A model id moves from `claude-3-5-sonnet` to something newer. A tool definition is added that lets the agent write to a database. A prompt acquires a new instruction that changes what the system actually does. None of these edits are visible to the governance platform, because the governance platform lives in a different building. This is not a diligence failure; it is a structural one. **Documentation that is not derived from the artifact it documents decays at the rate the artifact changes.**

Software solved this problem once already, for licences and vulnerabilities, by moving the description into the repository and checking it in CI. `pip-audit`, `npm audit`, Snyk, and the SBOM ecosystem did not win by being smarter than manual review. They won by being *in the loop where change happens*.

**No funded company occupies that position for AI governance, but the position is not vacant.** Since February 2026 at least five open-source repository scanners have shipped against the AI Act — Systima Comply, AIR Blackbox, Regula, Warden, and ArkForge's MCP scanner, the last of which already charges €29/month. None has funding or visible traction. One of them, Systima Comply, is an npm package with a GitHub Action, an AST-based detection engine, and a `baseline`/`diff` pair, which is most of what an earlier draft of this plan called its wedge, built better than Ballast builds it. The [competitive analysis](./competitive-analysis.md) names all five and concedes where each is ahead.

So the honest version of the opening claim is not "nobody is here." It is: **several people reached the same conclusion in the same quarter, nobody has won it, and what decides it is not whether you have a scanner but whether the thing on the other side of the scan is worth keeping.** That is a narrower and more contested claim than the one this plan started with, and everything downstream has to be read against it.

## Why now

The regulatory calendar moved, and moved in a way most people are reading backwards.

The Digital Omnibus on AI — [Regulation (EU) 2026/1744](https://eur-lex.europa.eu/eli/reg/2026/1744/oj/eng), published in the Official Journal on 24 July — entered into force on **27 July 2026**, yesterday as of writing. It defers high-risk obligations for standalone Annex III systems from 2 August 2026 to **2 December 2027**, and for AI embedded in regulated products under Annex I from 2 August 2027 to **2 August 2028** ([European Commission](https://digital-strategy.ec.europa.eu/en/news/ai-omnibus-enters-force), [Gibson Dunn](https://www.gibsondunn.com/eu-ai-act-omnibus-agreement-postponed-high-risk-deadlines-and-other-key-changes/)).

What the Omnibus did *not* move: **Article 50 transparency obligations apply from 2 August 2026** — five days from now — to any system that interacts directly with people, generates synthetic content, or produces deepfakes ([European Commission](https://digital-strategy.ec.europa.eu/en/faqs/transparency-obligations-under-article-50-ai-act), [artificialintelligenceact.eu](https://artificialintelligenceact.eu/transparency-rules-article-50/)). GPAI obligations have applied since 2 August 2025. Generative systems already on the market get a three-month transition, to 2 December 2026, for the machine-readable marking requirement under Article 50(2) ([Freshfields](https://www.freshfields.com/en/our-thinking/blogs/technology-quotient/eu-ai-act-unpacked-34-the-final-digital-omnibus-on-ai-key-amendments-to-the-a-102nber)).

Article 4 kept its date and lost its teeth: the AI literacy duty was rewritten from *ensuring* a sufficient level of literacy to *taking measures that support* it, effective immediately on 27 July ([Lewis Silkin](https://www.lewissilkin.com/insights/2026/07/27/the-digital-omnibus-on-ai-enters-into-force-today-102nedo)). Two prohibitions were added to Article 5 — non-consensual intimate imagery and CSAM generation — with existing systems given until 2 December 2026 to comply.

So the state of the world is: a company with zero high-risk systems can still carry live obligations this week because it runs a support chatbot. A company with a high-risk system has sixteen more months. A company that isn't sure which it is — the majority — has no cheap way to find out. **The pain has shifted from "comply by the deadline" to "work out which obligation applies to which of my systems, and when."** That is a classification problem over a codebase, which is exactly the shape of problem a CLI is good at.

The strategic read on the deferral: **the delay favours a bottom-up tool.** A panic market is won by consultants and enterprise sales teams, who can be hired in a week and mobilised against a deadline. A habit market is won by whatever is already installed. Sixteen months is enough runway to become the default before the budget arrives, and after it arrives, being already-installed beats being better. The reading has an obvious inverse — no deadline, no urgency, nobody installs anything — which is set out under *How this could fail* and which I cannot rule out.

## The product

`ballast scan` walks a repository and produces a machine-readable description of its AI surface: SDK imports, model identifiers, system prompts, tool and function definitions, credential references, and where each one lives. `ballast classify` runs a multi-agent pipeline against the Anthropic API — the user's own key — that maps that surface onto EU AI Act risk tiers and NIST AI RMF functions, citing specific provisions and recording its reasoning. `ballast generate` writes the paperwork the regulation actually asks for: an AI Manifest, model cards, a risk assessment, a compliance matrix. `ballast check` re-runs the scan and diffs it against the committed manifest — deterministic, no API key, no network, no cost — and exits non-zero on governance drift.

The three expensive commands are the reason to try Ballast. The cheap one is the reason it stays.

## Who buys and who champions

The champion is a senior engineer or eng lead whose manager forwarded an email from legal. The email asks whether the product is compliant. The engineer has no idea, cannot find out from the code, and does not want to spend a week reading a regulation. They want an artifact they can send back that ends the thread.

The buyer, eventually, is the person who owns that thread — a head of engineering, a CTO, or in a larger company a compliance or risk lead. Note the difference from every incumbent: they sell *assurance* to the risk function. We sell *the end of the interruption* to the engineering function. Engineering leaders do not have a compliance budget, but they absolutely have a budget for buying back their team's attention.

That gap — engineers install, someone else pays — is the riskiest joint in the revenue model, and I'll return to it. It is not the largest risk overall; that one is competitive, and it is dealt with first under *How this could fail*.

## Business model

Open-core, MIT licensed. The CLI is free forever, including `check`, including the knowledge base that maps provisions to detections. `classify` uses the user's own Anthropic key, which means our cost of goods on the free tier is effectively zero: we pay for npm and a docs site. A free tier with no marginal cost can grow to any size without burning capital, which is a structural advantage over any incumbent whose free tier is a sales-qualified trial — and no advantage at all over the five open-source scanners, which have the same property and, being fully deterministic, do not need a key from the user in the first place.

Revenue comes later and comes from the things a single repository cannot do:

- **Org-wide drift.** A GitHub App that runs `check` across every repository an organisation owns and reports the aggregate. Individual repos can do this themselves; the org view cannot be a local file.
- **The audit workspace.** One evidence trail that engineering writes to and compliance reads from, with history, comments, and export. This is where per-seat pricing for the compliance side lives.
- **Hosted knowledge base updates** with provenance, for teams that need to show *when* they knew a rule changed.

We are not selling features withheld from the open-source version. We are selling multi-tenancy, history, and the presence of a second kind of user. That distinction matters for community trust, and it is the subject of [ADR 0001](../adr/0001-open-source-and-open-core.md).

## Unit economics sketch

These are assumptions, and I have marked which one I would try to kill first.

Start with an honest ceiling. Gartner puts total spending on AI governance platforms at **about $492 million in 2026, passing $1 billion by 2030** ([Gartner, 17 February 2026](https://www.gartner.com/en/newsroom/press-releases/2026-02-17-gartner-global-ai-regulations-fuel-billion-dollar-market-for-ai-governance-platforms)). That is a small market, and most of it is enterprise budget already routed to incumbents. Ballast's bet is not on capturing a share of that number; it is that the number undercounts, because it measures software licences and not the engineering hours currently spent answering compliance questions by hand.

The population that has the *problem* is much larger than the population that buys the software. Eurostat puts EU enterprise AI use at **20.0% of enterprises with ten or more employees in 2025, up from 13.5% in 2024** ([Eurostat, 11 December 2025](https://ec.europa.eu/eurostat/web/products-eurostat-news/w/ddn-20251211-2)). A rise of nearly half in a single year, against a $492M software market, is the gap this product is aimed at. It is also, honestly, the gap that most of these companies will close with a spreadsheet.

Bottom-up, over 18 months from launch. There are four inputs. Three are estimates with no measurement behind them and are labelled as such; one has a published benchmark. An earlier version of this table had five rows, a 5% conversion rate, and an ACV that did not match its own stated pricing. Fewer numbers, correctly multiplied, are worth more.

| Input | Value | Where it comes from |
|---|---|---|
| Repos with `ballast check` in a workflow file, month 18 | 1,500 – 15,000 | **Estimate.** The only input worth ranging. The low end is a decent Show HN plus a Marketplace listing; the high end assumes the obligation map earns links from law firms or a large newsletter. Nothing pre-launch tells me which. |
| Repos per adopting organisation | 3 | **Estimate.** Gives 500 – 5,000 organisations. The previous version of this table skipped this step and counted every repository as an organisation, which inflated the funnel roughly threefold. |
| Free-to-paid conversion, organisations | 2% | Open-source SaaS free-to-paid is commonly put at **0.5–3%**, with Elastic cited around 1% ([Monetizely, Nov 2025](https://www.getmonetizely.com/articles/whats-the-optimal-conversion-rate-from-free-to-paid-in-open-source-saas)). 2% is the upper half of that band and is generous. → **10 – 100 paying organisations** |
| Price per paying organisation per year | €8,352 | €399/month platform + three compliance seats at €99/month, × 12. The arithmetic is exact; **the prices are invented.** No comparable is published, because none of the five open-source competitors sells this tier and none of the incumbents publishes list pricing. |
| **ARR at month 18** | **€84,000 – €835,000** | Geometric middle ≈ **€265,000** |

Against that, a two-person team in Europe at roughly €25k/month fully loaded burns €450k over the same period, with near-zero paid acquisition because the motion is content and community.

Read the range rather than the midpoint. The middle case does not cover the burn. The top of the range does — and reaching it requires the most favourable assumption to land at all four steps at once, which is not a forecast, it is a hope with a spreadsheet attached. The input I would kill first is the 2% conversion, because it is the one where a published benchmark exists and my number sits above the median of it.

### Which of the two things is this

An eighteen-month line that plausibly lands near €265k against €450k of spend is not a venture outcome, and the corrected competitive picture makes the alternative case weaker rather than stronger. The differentiation that survived the correction — generated documents rather than scaffolded templates, from a dated corpus, behind a human gate — is a genuine product advantage and a copyable one. It is a head start, not a moat. The single asset that could become a moat is the manifest format reaching interchange status, and that is the one outcome this company cannot deliver on its own.

So, plainly: **on today's evidence this is a strong open-source project with a credible small-business outcome attached, not a venture case.** The realistic good ending is a widely-installed free tool with a few hundred thousand in ARR, or an acquisition into a GRC vendor that wants a developer-native ingest path — excellent for a founder, thin for a fund. The venture case exists but is conditional on one low-probability event, and a plan that leads with the conditional branch is selling rather than reasoning. Anyone writing a cheque should be told which of the two they are buying before they ask.

## What has to be true

1. Engineers will accept a CI check that can block a merge for a non-functional reason. Security checks earned this right; governance checks have not yet.
2. `scan` is accurate enough that its output is trusted. A scanner that misses a model behind an internal gateway, or hallucinates a system that isn't there, is worse than nothing.
3. The manifest is portable enough that an auditor or a second tool will read it. This is why alignment with CycloneDX ML-BOM ([OWASP CycloneDX](https://cyclonedx.org/capabilities/mlbom/)) and the [SPDX 3.0 AI Profile](https://spdxai.github.io/publications/) is a product requirement, not a nice-to-have.
4. A generated risk assessment is materially better than what a competent engineer gets from a general-purpose coding agent with the AI Act in its context window. This is the assumption the whole differentiation now rests on, it was not tested before the correction, and the only way to test it is to put both outputs in front of an auditor.

## How this could fail

**A better-engineered competitor with the same distribution motion already exists.** This is the strongest threat in the list and it is not a forecast — it shipped in March 2026. Systima Comply is Apache 2.0, on npm, with a GitHub Action, an AST-based detector where Ballast matches lines, and `baseline`/`diff` commands that reproduce the retention mechanic this plan depends on. It is aimed at the same TypeScript CI, at the same engineer, through the same channel. It has no traction today, which is the only reason the position is still open, and no traction is not a defensible asset — it is a timing accident that resolves the moment they do one good launch. Everything Ballast has that they do not is on the generation side, and generation is the part a capable team copies in a quarter, because the hard input is a public regulation and the hard machinery is a commodity model. If they ship document generation from a cited corpus before Ballast has distribution, there is no remaining argument for Ballast's existence and the correct move is to contribute to their knowledge base instead.

The second version of this threat has no name and no repository: **a general-purpose coding agent.** An engineer with Claude Code, the AI Act in context, and forty minutes can produce a draft risk assessment today. Ballast's answer — a closed citation enum, a dated corpus, an adversarial critic, a recorded human sign-off, and a diff that catches the document going stale — is a real answer about *reproducibility and evidence*, not about drafting quality. It is also an answer that gets harder to defend every time models improve. That is an uncomfortable place to build a durable business and the plan should say so rather than route around it.

**The buyer gap doesn't close.** The Snyk analogy is load-bearing in this plan and it is weaker than it looks. Snyk's buyer — application security — sat *inside* engineering, reported through the CTO, and had its own budget line. The compliance function does not sit inside engineering, does not report through the CTO, and evaluates vendors on SOC 2, insurance, and references rather than on GitHub stars. The hop from "10,000 engineers use it" to "a risk officer signs a contract" is not the same hop Snyk made, and I have seen developer-tool companies with excellent adoption die in exactly this gap. If it doesn't close, Ballast is a widely-used free utility with no revenue.

**Someone with distribution does it as a feature.** The unfunded cohort above is the near threat; this is the terminal one. GitHub could ship drift detection as a native Advanced Security rule. Semgrep or Snyk could add it in a quarter to an installed base measured in millions. Vanta could attach it to an EU AI Act framework it already sells to our exact buyer, with the cloud and code-hosting integrations already authorised. None of them needs the product to be good, only present. Against that the only asset that would matter is the manifest format's status as a standard, and standards status is conferred by other people on a timeline nobody here controls — which means the honest answer to this threat is that there isn't one, only a race.

**Static analysis is structurally leaky.** Models called through an internal gateway, prompts assembled at runtime, model ids in environment variables, AI features bought as SaaS rather than built — Ballast sees none of these well, and the last one is most of a large enterprise's actual AI surface. This is the failure mode that would kill the product on its merits rather than on its go-to-market: a tool that reports "no drift" while the system it describes has materially changed manufactures false confidence, which is worse than the stale Word document it replaced.

**LLM classification of legal text is the wrong place to be 90% right.** If `classify` tells a team they are limited-risk when they are high-risk, the MIT licence's disclaimer will protect us legally and not at all reputationally. The mitigation is to make the tool constitutionally incapable of asserting compliance — it cites provisions and flags what applies, it never returns a verdict — but that mitigation also caps how much the tool can be worth, and I'd rather carry that cap than the liability.

**The deferral cuts both ways.** I argued above that sixteen months of low urgency is a gift for habit formation. The opposite reading is also available: without a deadline, nobody installs anything, the market stays asleep until late 2027, and by then a funded incumbent has shipped the developer-native product with a sales team attached.

**Bus factor one.** There is a single maintainer. For a tool whose entire value proposition is that it is trustworthy enough to gate a merge, that is a legitimate objection from any serious adopter, and it is the objection I have the least good answer to today.

## Sources

- [EUR-Lex — Regulation (EU) 2026/1744 (Digital Omnibus on AI)](https://eur-lex.europa.eu/eli/reg/2026/1744/oj/eng)
- [European Commission — AI Omnibus enters into force](https://digital-strategy.ec.europa.eu/en/news/ai-omnibus-enters-force)
- [Gibson Dunn — EU AI Act Omnibus Agreement: Postponed High-Risk Deadlines](https://www.gibsondunn.com/eu-ai-act-omnibus-agreement-postponed-high-risk-deadlines-and-other-key-changes/)
- [Freshfields — The final Digital Omnibus on AI: key amendments](https://www.freshfields.com/en/our-thinking/blogs/technology-quotient/eu-ai-act-unpacked-34-the-final-digital-omnibus-on-ai-key-amendments-to-the-a-102nber)
- [Lewis Silkin — The Digital Omnibus on AI enters into force today](https://www.lewissilkin.com/insights/2026/07/27/the-digital-omnibus-on-ai-enters-into-force-today-102nedo)
- [European Commission — Transparency obligations under Article 50 of the AI Act](https://digital-strategy.ec.europa.eu/en/faqs/transparency-obligations-under-article-50-ai-act)
- [EU Artificial Intelligence Act — Transparency Rules, Article 50](https://artificialintelligenceact.eu/transparency-rules-article-50/)
- [Gartner — Global AI Regulations Fuel Billion-Dollar Market for AI Governance Platforms (Feb 2026)](https://www.gartner.com/en/newsroom/press-releases/2026-02-17-gartner-global-ai-regulations-fuel-billion-dollar-market-for-ai-governance-platforms)
- [OWASP CycloneDX — Machine Learning Bill of Materials](https://cyclonedx.org/capabilities/mlbom/)
- [Eurostat — Use of artificial intelligence in enterprises (20.0% of EU enterprises, 2025)](https://ec.europa.eu/eurostat/web/products-eurostat-news/w/ddn-20251211-2)
- [Monetizely — Free-to-paid conversion in open-source SaaS (0.5–3%, Elastic ≈1%)](https://www.getmonetizely.com/articles/whats-the-optimal-conversion-rate-from-free-to-paid-in-open-source-saas) — secondary source, cited for an order of magnitude rather than a precise figure
