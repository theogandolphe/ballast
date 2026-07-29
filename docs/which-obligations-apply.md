# Which EU AI Act obligations apply to your system, and when

*Generated from the Ballast knowledge base, version 2026.07, as of 2026-07-28.
Not legal advice — see [regulatory-notes.md](regulatory-notes.md) for scope and limits.*

Most teams asking "are we compliant?" are really asking two narrower questions: which obligations
attach to the thing we built, and how long have we got. The answer turns on a handful of facts about
the system — whether people interact with it, whether it decides something about a person, and whether
you built the model or are calling someone else's.

This page is generated from the same data [Ballast](https://github.com/theogandolphe/ballast) uses to
classify a codebase. If it is wrong, the tool is wrong in the same way, and one edit fixes both.

## The dates

- **2025-02-02** — AI Act Art. 4, AI Act Art. 5, AI Act Art. 5(1)(a), AI Act Art. 5(1)(b), AI Act Art. 5(1)(c), AI Act Art. 5(1)(d), AI Act Art. 5(1)(e), AI Act Art. 5(1)(f), AI Act Art. 5(1)(g), AI Act Art. 5(1)(h)
- **2025-08-02** — AI Act Art. 51, AI Act Art. 53, AI Act Art. 55, AI Act Art. 99
- **2026-08-02** — AI Act Art. 50, AI Act Art. 50(1), AI Act Art. 50(2), AI Act Art. 50(3), AI Act Art. 50(4)
- **2026-12-02** — AI Act Art. 5 (intimate imagery and CSAM)
- **2027-12-02** — AI Act Art. 6, AI Act Art. 6(3), AI Act Annex III, AI Act Art. 9, AI Act Art. 10, AI Act Art. 11, AI Act Annex IV, AI Act Art. 12, AI Act Art. 13, AI Act Art. 14, AI Act Art. 15, AI Act Art. 16, AI Act Art. 17, AI Act Art. 26, AI Act Art. 27, AI Act Art. 43, AI Act Art. 47, AI Act Art. 49

### What those dates do not tell you

Several of these moved, and one of them kept its date while its wording changed. Most summaries
currently online were written before 27 July 2026 and will tell you otherwise.

- **AI Act Art. 4** — Applicable since 2 February 2025, but the current wording dates from 27 July 2026: the Digital Omnibus on AI (Regulation (EU) 2026/1744) reframed it from a duty to ensure AI literacy into a duty to support it through proportionate measures. Article 4 has never carried a standalone penalty under Article 99.
- **AI Act Art. 5** — The original prohibitions have applied since 2 February 2025. The two prohibitions added by the Digital Omnibus on AI apply from 2 December 2026.
- **AI Act Art. 5 (intimate imagery and CSAM)** — Added to Article 5 by the Digital Omnibus on AI (Regulation (EU) 2026/1744). It applies from 2 December 2026, unlike the original Article 5 prohibitions, which have applied since 2 February 2025.
- Deferred from 2 August 2026 to 2 December 2027 by the Digital Omnibus on AI (Regulation (EU) 2026/1744, in force 27 July 2026). Annex I embedded-product high-risk systems move to 2 August 2028.

  Affects 18 provisions: AI Act Art. 6, AI Act Art. 6(3), AI Act Annex III, AI Act Art. 9, AI Act Art. 10, AI Act Art. 11, AI Act Annex IV, AI Act Art. 12, AI Act Art. 13, AI Act Art. 14, AI Act Art. 15, AI Act Art. 16, AI Act Art. 17, AI Act Art. 26, AI Act Art. 27, AI Act Art. 43, AI Act Art. 47, AI Act Art. 49.
- **AI Act Art. 50** — Not deferred by the Digital Omnibus on AI. Article 50 applies from 2 August 2026 as originally legislated; only the Article 50(2) marking duty has a transitional period for systems already on the market.
- **AI Act Art. 50(2)** — Applies from 2 August 2026. Systems already placed on the market before that date have until 2 December 2026 to implement marking — a three-month grace period the Digital Omnibus created. The original AI Act gave Article 50 no transition at all: the Article 111 grandfathering provisions cover high-risk and GPAI systems, not the transparency duties.
- **AI Act Art. 53** — Applicable since 2 August 2025. Models placed on the market before that date have until 2 August 2027 to come into compliance. Commission enforcement powers over GPAI providers under Article 101 start on 2 August 2026.
- **AI Act Art. 99** — The penalty regime has applied since 2 August 2025, except Article 101 fines on GPAI providers, which apply from 2 August 2026. The Digital Omnibus did not change the fine ceilings.

## Find your system

### A customer-facing chatbot or assistant

People interact with it directly and know they are talking to software. It answers questions, drafts text, or helps someone complete a task. It does not decide anything about them.

**7 obligations attach.**

| What you must do | Provision | Applies from |
| --- | --- | --- |
| Take proportionate measures so that staff and contractors who build, operate or use the system on your behalf understand what it does, where it fails, and what its outputs may and may not be used for. | AI Act Art. 4 | 2025-02-02 |
| Record the intended purpose of each AI capability in the codebase, in terms a non-engineer can read, so that literacy measures and any later classification have something concrete to attach to. | AI Act Art. 4 | 2025-02-02 |
| Check each AI feature against the Article 5 list before release, paying particular attention to emotion inference in workplace or education settings and to biometric categorisation, which are the two most commonly tripped over. | AI Act Art. 5 | 2025-02-02 |
| If you integrate a third-party conversational system, confirm that the AI-interaction disclosure actually reaches your end users in your interface, and do not suppress or restyle it into invisibility. | AI Act Art. 50(1) | 2026-08-02 |
| Inform the people exposed to an emotion recognition or biometric categorisation system that it is operating, and handle their personal data under the GDPR. First confirm the use is not one of the Article 5 prohibitions. | AI Act Art. 50(3) | 2026-08-02 |
| Disclose that image, audio or video content constituting a deep fake has been artificially generated or manipulated. For evidently artistic, creative, satirical or fictional works, keep the disclosure appropriate but non-intrusive. | AI Act Art. 50(4) | 2026-08-02 |
| Disclose AI-generated or AI-manipulated text published to inform the public on matters of public interest, unless it went through human review and a named person or organisation holds editorial responsibility for it. | AI Act Art. 50(4) | 2026-08-02 |

### An internal tool that summarises or drafts

Used by employees to speed up their own work. No member of the public sees its output, and nothing it produces decides anything about a person.

**2 obligations attach.**

| What you must do | Provision | Applies from |
| --- | --- | --- |
| Take proportionate measures so that staff and contractors who build, operate or use the system on your behalf understand what it does, where it fails, and what its outputs may and may not be used for. | AI Act Art. 4 | 2025-02-02 |
| Record the intended purpose of each AI capability in the codebase, in terms a non-engineer can read, so that literacy measures and any later classification have something concrete to attach to. | AI Act Art. 4 | 2025-02-02 |

### A system that screens, scores or ranks people

Recruitment, credit, education, essential services, or anything else in Annex III. This is the category most teams underestimate, because the code looks the same as the internal tool above.

**11 obligations attach.**

| What you must do | Provision | Applies from |
| --- | --- | --- |
| Take proportionate measures so that staff and contractors who build, operate or use the system on your behalf understand what it does, where it fails, and what its outputs may and may not be used for. | AI Act Art. 4 | 2025-02-02 |
| Record the intended purpose of each AI capability in the codebase, in terms a non-engineer can read, so that literacy measures and any later classification have something concrete to attach to. | AI Act Art. 4 | 2025-02-02 |
| Check each AI feature against the Article 5 list before release, paying particular attention to emotion inference in workplace or education settings and to biometric categorisation, which are the two most commonly tripped over. | AI Act Art. 5 | 2025-02-02 |
| Use the system in accordance with the provider’s instructions for use, and put technical and organisational measures in place to keep it inside that envelope. Using it outside its intended purpose can make you the provider of a new high-risk system. | AI Act Art. 26 | 2027-12-02 |
| Assign human oversight to named natural persons who have the necessary competence, training and authority, and give them the support they need to actually exercise it. | AI Act Art. 26 | 2027-12-02 |
| Where you control the input data, ensure it is relevant and sufficiently representative in view of the system’s intended purpose. | AI Act Art. 26 | 2027-12-02 |
| Monitor operation against the instructions for use, suspend use and inform the provider where the system presents a risk, and report serious incidents to the provider and the relevant authorities without undue delay. | AI Act Art. 26 | 2027-12-02 |
| Keep the logs automatically generated by the system, to the extent they are under your control, for at least six months unless other law requires longer. | AI Act Art. 26 | 2027-12-02 |
| Before putting a high-risk system into use in the workplace, inform the workers’ representatives and the affected workers that they will be subject to it. | AI Act Art. 26 | 2027-12-02 |
| Inform natural persons that they are subject to the use of a high-risk AI system when it is used to make or assist in making decisions concerning them, and be ready to explain the role the system played. | AI Act Art. 26 | 2027-12-02 |
| If you are a public body, a private entity providing public services, or a deployer of credit scoring or life and health insurance risk assessment, carry out a fundamental rights impact assessment before first use and notify the market surveillance authority of the result. | AI Act Art. 27 | 2027-12-02 |

### You build and distribute the model or system itself

You place it on the market under your own name, rather than calling somebody else's API. Provider obligations are substantially heavier than deployer obligations.

**23 obligations attach.**

| What you must do | Provision | Applies from |
| --- | --- | --- |
| Take proportionate measures so that staff and contractors who build, operate or use the system on your behalf understand what it does, where it fails, and what its outputs may and may not be used for. | AI Act Art. 4 | 2025-02-02 |
| Record the intended purpose of each AI capability in the codebase, in terms a non-engineer can read, so that literacy measures and any later classification have something concrete to attach to. | AI Act Art. 4 | 2025-02-02 |
| Check each AI feature against the Article 5 list before release, paying particular attention to emotion inference in workplace or education settings and to biometric categorisation, which are the two most commonly tripped over. | AI Act Art. 5 | 2025-02-02 |
| For any system capable of generating or manipulating images, video or audio of people, implement and evidence safeguards that prevent the production of non-consensual intimate imagery and child sexual abuse material. Terms of service alone are not a safeguard. | AI Act Art. 5 (intimate imagery and CSAM) | 2026-12-02 |
| If you conclude that an Annex III system is not high-risk, document that assessment before placing the system on the market, naming which Article 6(3) limb applies and why the system does not materially influence the decision outcome. Do not rely on the derogation if the system profiles natural persons. | AI Act Art. 6(3) | 2027-12-02 |
| Establish, document and maintain a lifecycle risk management system that identifies foreseeable risks to health, safety and fundamental rights, records mitigations, and states why the residual risk is acceptable. Review it whenever the system changes materially. | AI Act Art. 9 | 2027-12-02 |
| Test the system against prior-defined metrics and probabilistic thresholds appropriate to its intended purpose, and keep the results. Testing must cover reasonably foreseeable misuse, not only the happy path. | AI Act Art. 9 | 2027-12-02 |
| Document the provenance, collection process, preparation steps and assumptions behind training, validation and test datasets, and record why each is relevant and sufficiently representative for the intended purpose. | AI Act Art. 10 | 2027-12-02 |
| Examine datasets for biases likely to affect health, safety or fundamental rights or to lead to prohibited discrimination, and record the measures taken to detect, prevent and mitigate them. | AI Act Art. 10 | 2027-12-02 |
| Draw up Annex IV technical documentation before placing the system on the market and keep it current: system description and intended purpose, architecture and design choices, training methodology and datasets, human oversight measures, validation results, risk management, and post-market monitoring. | AI Act Art. 11 | 2027-12-02 |
| Build automatic event logging into the system so that its operation can be reconstructed over its lifetime, situations presenting a risk can be identified, and deployers can meet their own monitoring duties. | AI Act Art. 12 | 2027-12-02 |
| Supply deployers with instructions for use covering your identity, the system’s capabilities and performance limits, the circumstances that may create risk, the accuracy and robustness metrics, the human oversight measures, and expected lifetime and maintenance. | AI Act Art. 13 | 2027-12-02 |
| Design the system so a competent person can understand its limits, resist automation bias, interpret its output correctly, disregard or override it, and stop it. Where oversight depends on the deployer, specify precisely which measures they must implement. | AI Act Art. 14 | 2027-12-02 |
| Establish and declare the system’s accuracy metrics and levels, and make it resilient to errors, faults and inconsistencies, including through fail-safe or backup behaviour and control of feedback loops in systems that keep learning after deployment. | AI Act Art. 15 | 2027-12-02 |
| Protect the system against attempts to alter its use, outputs or performance, addressing data and model poisoning, adversarial examples, model evasion and confidentiality attacks proportionate to the risk. | AI Act Art. 15 | 2027-12-02 |
| Operate a documented quality management system covering the compliance strategy, design and development controls, verification and validation, data management, risk management, post-market monitoring and incident reporting. SMEs, start-ups and small mid-caps may use the simplified form. | AI Act Art. 17 | 2027-12-02 |
| Keep the technical documentation, quality management system records, conformity assessment records and EU declaration of conformity at the disposal of national authorities for ten years after the system is placed on the market. | AI Act Art. 16 | 2027-12-02 |
| Retain the automatically generated logs that are under your control for a period appropriate to the intended purpose and at least six months, unless other Union or national law requires longer. | AI Act Art. 16 | 2027-12-02 |
| Where you have reason to consider a system you placed on the market is not in conformity, take the necessary corrective action immediately — withdraw, disable, or recall as appropriate — and inform distributors, deployers, the authorised representative and importers. | AI Act Art. 16 | 2027-12-02 |
| Complete the applicable conformity assessment before placing the system on the market, and repeat it after any substantial modification. For most Annex III systems this is the Annex VI internal control procedure; Annex III point 1 biometric systems may require a notified body. | AI Act Art. 43 | 2027-12-02 |
| Draw up a machine-readable EU declaration of conformity containing the Annex V information, keep it for ten years, and update it when the system changes. | AI Act Art. 47 | 2027-12-02 |
| Register yourself and the system in the EU database before placing it on the market or putting it into service, and keep the registration information current. | AI Act Art. 49 | 2027-12-02 |
| Where you rely on the Article 6(3) derogation for an Annex III system, register the system on the lighter basis the Digital Omnibus provides and retain the documented assessment for the authorities. | AI Act Art. 49 | 2027-12-02 |

## The question that changes everything

Whether a human meaningfully reviews the output before it affects someone.

Two systems can call the same model with the same prompt and land in different tiers. A tool that
drafts a rejection email for a recruiter to read, edit and send is assisting a human decision. The same
tool wired to send automatically below a score threshold is making one. The second is the harder
position, and it is usually reached by a one-line change that no compliance review ever saw.

That is the entire argument for keeping this classification next to the code rather than in a document
somebody updates quarterly.

## Working it out for your own repository

```bash
git clone https://github.com/theogandolphe/ballast && cd ballast && pnpm install && pnpm build

node dist/cli/index.mjs init      # nine questions a scanner cannot answer for you
node dist/cli/index.mjs scan      # what the code actually calls
node dist/cli/index.mjs classify  # the proposal, with citations, for you to confirm
```

Not on npm yet, so there is no `npx` shortcut to offer.
