# Competitive Analysis

*Written 28 July 2026. Vendor positioning verified against public sources listed at the end. Funding figures are as publicly reported and may lag.*

## The two axes that matter

Every product in this category can be placed on two questions, and the pair explains more than any feature comparison.

**Who is the buyer?** The compliance, risk, or legal function — or the engineering function.

**Where does it live?** A hosted platform that describes AI systems from the outside — or inside the repository, alongside the code it describes.

```
                     in-repo / CLI
                           │
                  BALLAST  │
                     ●     │
                           │        (Giskard leans here,
                           │         but tests behaviour,
                           │         not governance artifacts)
                           │              ●
  engineering ─────────────┼───────────────────────── compliance
  buyer                    │                            buyer
                           │
      Fairlearn ●          │   ● Credo AI   ● Holistic AI
      AIF360   ●           │   ● Modulos    ● OneTrust
                           │   ● IBM watsonx.governance
                           │   ● Mitratech  ● ServiceNow
                           │
                      platform / SaaS
```

The upper-left quadrant is empty. That is the opportunity and, honestly, also the warning: empty quadrants are sometimes empty because the money is in the other one. The budget for AI governance today lives almost entirely in the lower-right. Ballast is betting that the *work* is in the upper-left and the budget follows the work eventually — a bet on sequencing, not on the incumbents being wrong about who pays.

## The incumbents

The category formalised in June 2026, when Gartner published its first Magic Quadrant for AI Governance Platforms, naming IBM, ServiceNow, and Truyo as Leaders across thirteen vendors ([IBM](https://www.ibm.com/new/announcements/ibm-recognized-as-a-leader-in-gartner-magic-quadrant-for-ai-governance-platforms), [Truyo](https://truyo.com/truyo-gartner-magic-quadrant/)). A first Magic Quadrant is a signal that enterprise buyers now have a procurement process for this. It is good news for the category and bad news for anyone hoping to sell top-down without a sales team.

**Credo AI** is the most thoughtful of the pure plays. It raised a $21M Series B in July 2024 led by CrimsoNox Capital, Mozilla Ventures, and FPV Ventures, bringing total funding to $41.3M, and was named a Visionary in the 2026 Gartner MQ ([Credo AI](https://www.credo.ai/blog/accelerating-global-growth-and-innovation-in-ai-governance-with-21-million-in-new-capital), [Crunchbase](https://www.crunchbase.com/organization/credo-ai)). Their policy-pack model — encoding a regulation as a reusable set of requirements — is genuinely the right abstraction, and their public standards work is real. The limitation is not intelligence; it is that the packs are evaluated against answers a human supplied.

**Holistic AI** comes from algorithmic auditing rather than GRC software, which shows in the technical depth of its bias and robustness work. It positions explicitly at the CISO ([Holistic AI](https://www.holisticai.com/)), which puts it closer to engineering than most, though still through a security-org lens and still as a platform.

**Modulos** is the closest competitor in *positioning* despite being the opposite in deployment: EU-native, AI-Act-first, mapping to the AI Act, NIST AI RMF, and internal policy. It has raised $17.2M in total, most recently $10.9M in July 2025 ([Crunchbase](https://www.crunchbase.com/organization/modulos-b3da)). If anyone in the pure-play cohort ships a repo-native scanner as a top-of-funnel motion, it is most likely them.

**OneTrust** is the one I would actually worry about. Not because the product is better, but because the sale is already made: OneTrust sits inside the privacy and third-party-risk workflow of an enormous installed base, and AI governance is the most natural adjacency imaginable. In March 2026 it extended the platform into real-time monitoring, guardrail enforcement, and agent oversight, with an inventory mapped to the EU AI Act, NIST AI RMF, ISO 42001, and OECD principles ([Help Net Security](https://www.helpnetsecurity.com/2026/03/10/onetrust-expands-ai-governance/), [OneTrust](https://www.onetrust.com/solutions/ai-governance/)). Distribution beats product in mature enterprise categories more often than founders like to admit.

**IBM watsonx.governance** is a Gartner Leader and wins where the buyer wants one vendor accountable for model, platform, and governance together — regulated enterprises with an existing IBM relationship. It is not competing for the same deal as a €400/month tool, and pretending otherwise would be dishonest.

**Mitratech** approaches from legal operations and GRC rather than from AI. It launched a unified Global GRC Platform on 30 March 2026 and has been acquisitive — Prevalent and Preparis in October 2024 ([Mitratech](https://mitratech.com/resource-hub/pressreleases/global-grc-platform-launch/)). Its AI governance story is a module inside a broader risk suite sold to legal and risk leadership. The relevant implication for Ballast is that Mitratech is a plausible acquirer of a developer-native ingest path rather than a head-on competitor.

The fair summary: these are competent companies solving a real problem for a buyer who has budget. None of them is stupid, and any competitive analysis that concludes otherwise is telling you about the author rather than the market. What they share is an architectural assumption — that an AI system is best described from outside, by asking someone — which was correct when AI systems were a handful of models managed by a data science team, and is decaying now that AI surface is spread across ordinary application code changed by ordinary product engineers every week.

## Adjacent open source

**Fairlearn** (Microsoft-originated) and **AI Fairness 360** (an LF AI incubation project) measure and mitigate model unfairness ([Fairlearn](https://fairlearn.org/), [AIF360](https://ai-fairness-360.org/)). They answer a question about model behaviour that Ballast does not attempt to answer. They are complements: a mature Ballast should be able to cite a Fairlearn result as evidence in a risk assessment.

**Giskard** is the nearest neighbour philosophically — open source with a commercial tier, CI-oriented, automated red-teaming and evaluation of models and LLM agents for hallucination, prompt injection, bias, and robustness ([Giskard](https://verifywise.ai/ai-governance-library/open-source-projects/giskard-ml-testing)). It tests what the system *does*; Ballast describes what the system *is* and whether that description is still true. Natural integration, and the most credible source of a competitive product if they move up the stack into artifacts and obligations.

**Model card toolkits** and Hugging Face model cards solve generation without classification: they help you write the document, not work out which document you owe.

**CycloneDX ML-BOM and SPDX 3.0's AI Profile** are formats, not products. CycloneDX ML-BOM reached v1.7 in October 2025 under ECMA-424 2nd Edition; SPDX 3.0's AI Profile carries ISO/IEC 5962 lineage that gives it weight in procurement ([CycloneDX](https://cyclonedx.org/capabilities/mlbom/), [SPDX AI Working Group](https://spdxai.github.io/publications/)). Ballast should emit both and compete with neither. Being the tool that produces a widely-read format is a far better position than being a rival format.

**`pip-audit`, Snyk, and Terraform** are not competitors at all. They are the motion: free tool, developer installs it without asking anyone, becomes load-bearing in CI, commercial layer sells the org-wide view to the person who now depends on it. Ballast is running that play in a new category. The caveat, spelled out in the business plan, is that Snyk's eventual buyer sat inside engineering and Ballast's may not.

## Where Ballast is weaker

This section exists because a competitive analysis without one is marketing.

Ballast has **no dashboard**, which means the person with budget has nothing to look at. It has **no enterprise controls** — no SSO, no RBAC, no audit log, no SOC 2 — which will end procurement conversations at companies above a few hundred people. It offers **no legal review or attestation**: nobody at Ballast signs anything, and for a regulated buyer, a vendor who will stand behind a determination is worth more than a vendor who is technically correct. There is **no vendor or third-party AI inventory**, and this is the substantive gap rather than a cosmetic one — most of a large enterprise's AI exposure is in software it bought, not code it wrote, and Ballast is structurally blind to all of it. That is precisely OneTrust's home ground.

Add **single-maintainer risk**, **no professional services**, and no track record of any kind, and the honest positioning is narrow: Ballast is the best tool for keeping documentation accurate about *AI systems you build yourself*. It is not an enterprise AI governance platform, should not claim to be one, and would lose every bake-off framed that way. The strategy is to be so obviously correct in the narrow slice that the broad platforms want to read our output rather than replace it.

## Sources

- [IBM — Leader in the Gartner Magic Quadrant for AI Governance Platforms](https://www.ibm.com/new/announcements/ibm-recognized-as-a-leader-in-gartner-magic-quadrant-for-ai-governance-platforms)
- [Truyo — Named a Leader in the 2026 Gartner Magic Quadrant](https://truyo.com/truyo-gartner-magic-quadrant/)
- [Credo AI — $21M in new capital](https://www.credo.ai/blog/accelerating-global-growth-and-innovation-in-ai-governance-with-21-million-in-new-capital) and [Crunchbase profile](https://www.crunchbase.com/organization/credo-ai)
- [Holistic AI](https://www.holisticai.com/)
- [Modulos — Crunchbase profile](https://www.crunchbase.com/organization/modulos-b3da)
- [OneTrust AI Governance](https://www.onetrust.com/solutions/ai-governance/) and [Help Net Security — OneTrust expands AI governance, March 2026](https://www.helpnetsecurity.com/2026/03/10/onetrust-expands-ai-governance/)
- [Mitratech — Global GRC Platform launch, March 2026](https://mitratech.com/resource-hub/pressreleases/global-grc-platform-launch/)
- [Fairlearn](https://fairlearn.org/), [AI Fairness 360](https://ai-fairness-360.org/), [Giskard](https://verifywise.ai/ai-governance-library/open-source-projects/giskard-ml-testing)
- [OWASP CycloneDX ML-BOM](https://cyclonedx.org/capabilities/mlbom/), [SPDX AI Working Group](https://spdxai.github.io/publications/)
