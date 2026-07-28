# Competitive Analysis

*Written 28 July 2026. Every vendor claim and every competing project below was checked against a primary source — company press release, GitHub repository, or package registry — on that date; the sources are listed at the end. Funding figures are as publicly reported and may lag. Star counts are a snapshot and will be wrong by the time you read this.*

## The two axes that matter

Every product in this category can be placed on two questions, and the pair explains more than any feature comparison.

**Who is the buyer?** The compliance, risk, or legal function — or the engineering function.

**Where does it live?** A hosted platform that describes AI systems from the outside — or inside the repository, alongside the code it describes.

```
                         in-repo / CLI / library
                                    │
   Systima Comply ●                 │
   AIR Blackbox   ●                 │
   Regula         ●                 │
   Warden         ●                 │
   mcp-eu-ai-act  ●                 │
   Giskard        ●                 │   Empty, and not by accident:
   Fairlearn      ●                 │   nobody has sold an in-repo
   AIF360         ●                 │   tool to a compliance buyer.
                        BALLAST ●   │
                                    │
 engineering ───────────────────────┼─────────────────────────── compliance
 buyer                              │                                 buyer
                                    │
                                    │  ● Credo AI      ● Holistic AI
                       Vanta ●      │  ● Modulos       ● OneTrust
                       Drata ●      │  ● IBM watsonx.governance
                                    │  ● Mitratech     ● ServiceNow
                                    │  ● Truyo
                                    │
                             platform / SaaS
```

Two things the picture makes obvious. The upper-left is crowded — Ballast sits inside a cluster, not beside an empty space. And the upper-right is bare, which is the buyer gap drawn rather than argued: Ballast's revenue plan requires walking a product from the left of that axis to the right, and the diagram contains no example of anyone having done it.

## We are late to the upper-left quadrant

An earlier draft of this document said the upper-left quadrant was empty. It is not, and the error mattered enough to lead with the correction.

There are at least five open-source, developer-facing EU AI Act code scanners shipping today. I verified each of these directly — repository, licence, package registry — rather than from a summary:

| Project | Licence | Distribution | Detection | Traction |
|---|---|---|---|---|
| [Systima Comply](https://github.com/systima-ai/comply) | Apache 2.0 | npm `@systima/comply`, Action `systima-ai/comply@v1` | AST via TypeScript Compiler API + web-tree-sitter, dependency/config parsing, call-chain tracing; 37 frameworks | v0.3.1, first published 14 March 2026; 0 stars |
| [AIR Blackbox](https://github.com/airblackbox/airblackbox) | Apache 2.0 | Python, drop-in `base_url` proxy | Runtime interception; 51 checks across Arts. 9–15; signed audit chain | 21 stars |
| [Regula](https://github.com/kuzivaai/getregula) | Apache 2.0 / EUPL-1.2, patterns under DRL 1.1 | PyPI `regula-ai` | Pattern matching, 419 patterns, 8 languages, 13 frameworks | 4 stars |
| [Warden](https://github.com/whitefinsec/warden) | MIT | PyPI, GitHub Action, SARIF | 17 governance dimensions across 12 scan layers | 3 stars |
| [mcp-eu-ai-act](https://github.com/ark-forge/mcp-eu-ai-act) | MIT | CLI + MCP server | 16 frameworks, multi-language; €29/mo paid tier | 11 stars |

There is also a [curated `awesome-eu-ai-act` list](https://github.com/morganrcu/awesome-eu-ai-act). When a space has an awesome-list, it is a recognised category, not an unoccupied one.

**Systima Comply is the problem.** It is Apache 2.0, it is an npm package and a GitHub Action, it is native to the JavaScript and TypeScript CI that Ballast targets, and it detects frameworks with a real AST where Ballast currently uses line-based matching. That is not a positioning difference; it is a capability Ballast does not have and should build. It also, and this is the part that cost me a differentiation claim, ships `comply baseline` and `comply diff` — a saved baseline compared against subsequent scans. The "lockfile, not linter" line I wanted to draw does not survive contact with it.

Its weaknesses are real but they are the weaknesses of a young project rather than of a wrong design: zero stars, four published versions, last release June 2026, one company behind it. Ballast is not ahead of it. Ballast is roughly level with it and later to publish.

**What actually survives, stated conservatively:**

- **Documentation is generated, not scaffolded.** Systima's `comply scaffold` writes template files with the right headings, and its companion `@systima/aiact-docs` fills an Annex IV template; Regula produces questionnaires and evidence packs. Ballast drafts a risk assessment, model cards, and a compliance matrix through an agent pipeline with an adversarial critic and a human confirmation gate that blocks generation until a person accepts the classification. That is a materially harder thing to build and a materially easier thing to get wrong. It is also the whole of the remaining differentiation, so it is worth stating what it is not: a barrier. Any of the five could build it, and the inputs they would need — a public regulation and a commodity model — are available to them on the same terms as to us.
- **Closed-enum citations.** The Pilot cannot emit an article number that is not in the bundled knowledge base, because the output schema is an enum built from it. Worth being honest about what this is: a mitigation for a risk Ballast *creates* by putting a model in the loop at all. The deterministic pattern matchers cannot hallucinate law because they never reason about it. The trade is that they also cannot classify a system their patterns do not cover, and Ballast can.
- **Knowledge base provenance.** 38 EU AI Act provisions and 48 derived obligations, each with an `applicableFrom` date and a source URL, versioned in git. None of the five publishes a comparable dated corpus. Two honest caveats on the number: 38 provisions is a curated subset of a regulation with 113 articles and 13 annexes, so this is not depth in any absolute sense, and it is not comparable to Regula's 419 detection patterns, which count a different thing. Building the corpus was weeks of careful reading, not years — a determined competitor reproduces it in a quarter. What is harder to reproduce is keeping it correct through the next three Omnibus-scale amendments, which is a maintenance commitment rather than an asset, and it only compounds if the maintenance actually happens.

That is a narrower claim than "the quadrant is empty," and it is the one that holds up. Anyone evaluating Ballast will find these five projects in a single search; the analysis is stronger for naming them first and for conceding where they are ahead. It is also, taken together, a head start rather than a defence — the business plan's [unit economics](./business-plan.md#unit-economics-sketch) reaches the same conclusion from the revenue side.

The budget for AI governance today still lives almost entirely in the lower-right. Ballast is betting that the *work* is in the upper-left and the budget follows the work eventually — a bet on sequencing, not on the incumbents being wrong about who pays. The upper-left being crowded with unfunded projects is evidence *for* the sequencing thesis and *against* the idea that Ballast has any time to spare.

## The incumbents

The category formalised on 16 June 2026, when Gartner published its first Magic Quadrant for AI Governance Platforms, naming IBM, ServiceNow, and Truyo as Leaders across thirteen evaluated vendors ([IBM](https://www.ibm.com/new/announcements/ibm-recognized-as-a-leader-in-gartner-magic-quadrant-for-ai-governance-platforms), [Truyo](https://truyo.com/truyo-gartner-magic-quadrant/)). Truyo is worth a second look on that list: it is an IntraEdge company with Intel investment, far smaller than the other two Leaders, which suggests Gartner weighted AI inventory and shadow-AI discovery heavily in its criteria. A first Magic Quadrant is a signal that enterprise buyers now have a procurement process for this. It is good news for the category and bad news for anyone hoping to sell top-down without a sales team.

**Credo AI** is the most thoughtful of the pure plays. It raised a $21M Series B announced 30 July 2024, led by CrimsoNox Capital with Mozilla Ventures and FPV Ventures, bringing total funding to $41.3M, and was named a Visionary in the 2026 Gartner MQ ([Credo AI](https://www.credo.ai/blog/accelerating-global-growth-and-innovation-in-ai-governance-with-21-million-in-new-capital), [Crunchbase](https://www.crunchbase.com/organization/credo-ai)). Their policy-pack model — encoding a regulation as a reusable set of requirements — is genuinely the right abstraction, and their public standards work is real.

They are also the incumbent moving fastest in our direction. In January 2026 they shipped a Python and TypeScript SDK so that use cases, models, and vendors can be created and updated from code rather than from a form ([Credo AI](https://www.credo.ai/blog/introducing-the-credo-ai-sdk-build-ai-governance-into-your-existing-workflows)). It is a platform API client, not a repository scanner and not a CI check — the record still lives on their server and is still populated by whatever a human decides to send it. But it is the first half of the distance, and the second half is not a hard build.

**Holistic AI** comes from algorithmic auditing rather than GRC software, which shows in the technical depth of its bias and robustness work. It positions explicitly at the CISO ([Holistic AI](https://www.holisticai.com/)), which puts it closer to engineering than most, though still through a security-org lens and still as a platform. Gartner placed it as a Challenger in the 2026 MQ ([Holistic AI](https://www.holisticai.com/holistic-ai-recognized-gartner-magic-quadrant-2026)).

**Modulos** is the closest competitor in *positioning* despite being the opposite in deployment: Zürich-based, EU-native, AI-Act-first, mapping to the AI Act, NIST AI RMF, and ISO 42001. It raised a CHF 8.7M pre-Series A announced 22 July 2025, bringing total funding to CHF 16.4M, and claims to be the first AI governance platform to obtain ISO 42001 product conformity certification ([Modulos](https://www.modulos.ai/press-releases/modulos-raises-8-7m-ai-governance-platform/)). That is a pre-Series A, not a war chest — which cuts both ways: they cannot outspend us, but they are hungry for a top-of-funnel motion. If anyone in the pure-play cohort ships a repo-native scanner as lead generation, it is most likely them.

**OneTrust** is the one I would actually worry about. Not because the product is better, but because the sale is already made: OneTrust sits inside the privacy and third-party-risk workflow of an enormous installed base, and AI governance is the most natural adjacency imaginable. On 9 March 2026, at the Gartner Data & Analytics Summit, it extended the platform into real-time monitoring, programmatic guardrail enforcement, and agent oversight — explicitly framed as moving from point-in-time compliance workflows to a continuous control plane ([OneTrust](https://www.globenewswire.com/news-release/2026/03/09/3251861/0/en/onetrust-expands-ai-governance-to-meet-the-demands-of-scalable-real-time-ai.html), [SiliconANGLE](https://siliconangle.com/2026/03/09/onetrust-expands-platform-real-time-ai-governance-agent-oversight-capabilities/)). Note the direction of travel: "continuous" is the word Ballast wants to own, and OneTrust is now using it, from runtime rather than from the repository. Distribution beats product in mature enterprise categories more often than founders like to admit.

**IBM watsonx.governance** is a Gartner Leader and wins where the buyer wants one vendor accountable for model, platform, and governance together — regulated enterprises with an existing IBM relationship. It is not competing for the same deal as a €400/month tool, and pretending otherwise would be dishonest.

**Mitratech** approaches from legal operations and GRC rather than from AI. It launched a unified Global GRC Platform on 30 March 2026 and has been acquisitive — Prevalent and Preparis, both announced 2 October 2024 ([Mitratech](https://mitratech.com/resource-hub/pressreleases/global-grc-platform-launch/), [acquisitions](https://mitratech.com/resource-hub/pressreleases/acquisition-of-preparis-and-prevalent/)). Its AI governance story is a module inside a broader risk suite sold to legal and risk leadership. The relevant implication for Ballast is that Mitratech is a plausible acquirer of a developer-native ingest path rather than a head-on competitor.

### The threat that isn't on the Magic Quadrant

**Vanta and Drata** are the omission I'd be challenged on first, and they are a bigger problem for Ballast than any pure-play AI governance vendor.

They are compliance-automation platforms — SOC 2, ISO 27001 — and they already own the exact company Ballast is designed for: the fifty-to-five-hundred-person European SaaS business whose engineers, not whose compliance officers, do the compliance work. They are already connected to that company's cloud accounts, code hosting, and HR system. They already have an engineering-adjacent buyer, a renewal, and a login the engineer has used. Vanta shipped an ISO 42001 framework in March 2024 and now sells a dedicated EU AI Act product ([Vanta](https://www.vanta.com/products/eu-ai-act), [ISO 42001](https://drata.com/frameworks/iso-42001) at Drata).

They do not scan repositories for AI surface, and their EU AI Act coverage is still evidence collection against a control list rather than derivation from code. But the gap Ballast is walking into is one integration on their roadmap, and unlike the pure plays they would not need to acquire the buyer relationship first — they have it. The realistic best case is that Ballast becomes the thing that *feeds* a Vanta control with evidence, which is a fine outcome for a manifest format and a poor one for a standalone company.

The fair summary: these are competent companies solving a real problem for a buyer who has budget. None of them is stupid, and any competitive analysis that concludes otherwise is telling you about the author rather than the market. What they share is an architectural assumption — that an AI system is best described from outside, by asking someone — which was correct when AI systems were a handful of models managed by a data science team, and is decaying now that AI surface is spread across ordinary application code changed by ordinary product engineers every week.

## The competitor with no repository

No competitive analysis of an AI documentation tool written in 2026 is complete without naming the general-purpose coding agent, and leaving it out would be the most convenient omission available to me.

An engineer with a coding agent, the AI Act text in context, and an afternoon can produce a draft risk assessment and a set of model cards. It will read well. For a fifty-person company facing an Article 50 question, it may be sufficient. That is not a hypothetical substitute; it is what most teams will actually do, and it costs nothing and requires no new tool.

What Ballast has against it is not drafting quality — the same class of model does the drafting in both cases. It is four things the ad-hoc route structurally cannot give you: citations constrained to a dated corpus rather than to whatever the model remembers about a regulation amended three days ago; a recorded human acceptance of the classification, with a name and a timestamp, which is the artifact an auditor asks for; an audit log of the generation itself; and a `check` that fails the build when the document stops describing the code. The claim is about **reproducibility and evidence**, not about prose.

It is a defensible claim and a shrinking one. Every model release narrows the drafting gap, and the evidence gap narrows too as agent harnesses acquire memory, logging, and provenance of their own. This competitor cannot be beaten, only outrun, and the plan should not pretend the race has a finish line.

## Adjacent open source

**Fairlearn** (Microsoft-originated) and **AI Fairness 360** (an LF AI incubation project) measure and mitigate model unfairness ([Fairlearn](https://fairlearn.org/), [AIF360](https://ai-fairness-360.org/)). They answer a question about model behaviour that Ballast does not attempt to answer. They are complements: a mature Ballast should be able to cite a Fairlearn result as evidence in a risk assessment.

**Giskard** is the nearest neighbour philosophically — an Apache 2.0 Python library with a commercial Hub tier, CI-oriented, doing automated red-teaming and evaluation of LLM agents for hallucination, prompt injection, bias, and robustness, with roughly 5,400 GitHub stars and enterprise users including AXA and BNP Paribas ([Giskard](https://www.giskard.ai/), [giskard-oss](https://github.com/Giskard-AI/giskard-oss)). It tests what the system *does*; Ballast describes what the system *is* and whether that description is still true. Natural integration, and the most credible source of a competitive product if they move up the stack into artifacts and obligations — they have the community and the commercial tier already, which is exactly the thing Ballast does not have.

**Model card toolkits** and Hugging Face model cards solve generation without classification: they help you write the document, not work out which document you owe.

**CycloneDX ML-BOM and SPDX 3.0's AI Profile** are formats, not products, and both are further along than most people assume. CycloneDX has carried an ML-BOM type since v1.5 in 2023; the specification reached v1.7 in October 2025 and was ratified as ECMA-424 2nd Edition in December 2025 ([CycloneDX](https://cyclonedx.org/capabilities/mlbom/), [v1.7 release](https://cyclonedx.org/news/cyclonedx-v1.7-released/)). SPDX 3.0, released 16 April 2024, introduced the AI and Dataset profiles; its predecessor SPDX 2.2.1 is already ISO/IEC 5962:2021, and 3.0 is progressing through ISO as DIS 5962, which is what gives it weight in procurement ([SPDX AI Working Group](https://spdxai.github.io/publications/), [ISO/IEC DIS 5962](https://www.iso.org/standard/93810.html)). Ballast should emit both and compete with neither. Being the tool that produces a widely-read format is a far better position than being a rival format.

**`pip-audit`, Snyk, and Terraform** are not competitors at all. They are the motion: free tool, developer installs it without asking anyone, becomes load-bearing in CI, commercial layer sells the org-wide view to the person who now depends on it. Ballast is running that play in a new category. The caveat, spelled out in the business plan, is that Snyk's eventual buyer sat inside engineering and Ballast's may not.

## Where Ballast is weaker

This section exists because a competitive analysis without one is marketing.

Ballast has **no dashboard**, which means the person with budget has nothing to look at. It has **no enterprise controls** — no SSO, no RBAC, no audit log, no SOC 2 — which will end procurement conversations at companies above a few hundred people. It offers **no legal review or attestation**: nobody at Ballast signs anything, and for a regulated buyer, a vendor who will stand behind a determination is worth more than a vendor who is technically correct. There is **no vendor or third-party AI inventory**, and this is the substantive gap rather than a cosmetic one — most of a large enterprise's AI exposure is in software it bought, not code it wrote, and Ballast is structurally blind to all of it. That is precisely OneTrust's home ground.

Against the open-source cohort the weaknesses are different and sharper. **Detection is line-based where Systima Comply uses an AST**, which means Ballast will miss aliased imports, re-exports, and dynamic construction that a compiler-backed scanner catches — and will produce false positives a compiler-backed scanner does not. **Ballast has no runtime view at all**, where AIR Blackbox intercepts the actual call and can therefore see prompts assembled at runtime and models resolved from environment variables, which are two of the three blind spots this project admits to elsewhere. **Ballast requires an Anthropic key for classification**, where every one of the five is fully deterministic and free, and a purely deterministic tool is easier to trust and easier to run in a locked-down pipeline.

Add **single-maintainer risk**, **no professional services**, and no track record of any kind, and the honest positioning is narrow: Ballast's claim is not that it scans better than the alternatives — today it does not — but that it turns a scan into the documents a regulator asks for, from a dated and citable corpus, with a human accountable for the classification. It is not an enterprise AI governance platform, should not claim to be one, and would lose every bake-off framed that way. The strategy is to be so obviously correct in the narrow slice that the broad platforms want to read our output rather than replace it.

## Sources

- [IBM — Leader in the Gartner Magic Quadrant for AI Governance Platforms](https://www.ibm.com/new/announcements/ibm-recognized-as-a-leader-in-gartner-magic-quadrant-for-ai-governance-platforms)
- [Truyo — Named a Leader in the 2026 Gartner Magic Quadrant](https://truyo.com/truyo-gartner-magic-quadrant/) and [Truyo, an IntraEdge company, secures investment from Intel](https://www.prnewswire.com/news-releases/truyo-an-intraedge-company-secures-investment-from-intel-301193779.html)
- [Credo AI — $21M in new capital](https://www.credo.ai/blog/accelerating-global-growth-and-innovation-in-ai-governance-with-21-million-in-new-capital), [Crunchbase profile](https://www.crunchbase.com/organization/credo-ai), and [Introducing the Credo AI SDK, January 2026](https://www.credo.ai/blog/introducing-the-credo-ai-sdk-build-ai-governance-into-your-existing-workflows)
- [Holistic AI](https://www.holisticai.com/) and [recognition in the first Gartner MQ](https://www.holisticai.com/holistic-ai-recognized-gartner-magic-quadrant-2026)
- [Modulos — CHF 8.7M pre-Series A, July 2025](https://www.modulos.ai/press-releases/modulos-raises-8-7m-ai-governance-platform/)
- [OneTrust AI Governance](https://www.onetrust.com/solutions/ai-governance/) and [OneTrust expands AI governance, 9 March 2026](https://www.globenewswire.com/news-release/2026/03/09/3251861/0/en/onetrust-expands-ai-governance-to-meet-the-demands-of-scalable-real-time-ai.html)
- [Mitratech — Global GRC Platform launch, March 2026](https://mitratech.com/resource-hub/pressreleases/global-grc-platform-launch/) and [acquisition of Preparis and Prevalent, October 2024](https://mitratech.com/resource-hub/pressreleases/acquisition-of-preparis-and-prevalent/)
- [Vanta — EU AI Act compliance automation](https://www.vanta.com/products/eu-ai-act), [Drata — ISO 42001](https://drata.com/frameworks/iso-42001)
- The open-source scanners in the same quadrant: [systima-ai/comply](https://github.com/systima-ai/comply) and its [launch post, 14 March 2026](https://systima.ai/blog/systima-comply-eu-ai-act-compliance-scanning), [airblackbox/airblackbox](https://github.com/airblackbox/airblackbox), [kuzivaai/getregula](https://github.com/kuzivaai/getregula), [whitefinsec/warden](https://github.com/whitefinsec/warden), [ark-forge/mcp-eu-ai-act](https://github.com/ark-forge/mcp-eu-ai-act)
- [morganrcu/awesome-eu-ai-act](https://github.com/morganrcu/awesome-eu-ai-act) — curated list for the category
- [Fairlearn](https://fairlearn.org/), [AI Fairness 360](https://ai-fairness-360.org/), [Giskard](https://www.giskard.ai/)
- [OWASP CycloneDX ML-BOM](https://cyclonedx.org/capabilities/mlbom/), [CycloneDX v1.7 release](https://cyclonedx.org/news/cyclonedx-v1.7-released/), [SPDX AI Working Group](https://spdxai.github.io/publications/), [ISO/IEC DIS 5962 (SPDX 3.0)](https://www.iso.org/standard/93810.html)
