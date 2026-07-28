import type { AnnexIIICategory, Obligation, Provision } from './types.js';

/**
 * EU AI Act — Regulation (EU) 2024/1689, as amended by the Digital Omnibus on
 * AI, Regulation (EU) 2026/1744 (published in the OJ on 24 July 2026, in force
 * 27 July 2026).
 *
 * Coverage is deliberately partial: the provisions a software team can act on
 * from inside a repository. See `docs/regulatory-notes.md` for what is out of
 * scope and why.
 */

/** Consolidated AI Act text (Regulation (EU) 2024/1689). */
export const ACT_URL = 'https://eur-lex.europa.eu/eli/reg/2024/1689/oj';
/** Digital Omnibus on AI (Regulation (EU) 2026/1744). */
export const OMNIBUS_URL = 'https://eur-lex.europa.eu/eli/reg/2026/1744/oj';

/** Chapters I and II — AI literacy and prohibited practices. */
export const D_PROHIBITIONS = '2025-02-02';
/** Chapter V — general-purpose AI models, and the penalty regime. */
export const D_GPAI = '2025-08-02';
/** General application date, including Article 50 transparency. */
export const D_GENERAL = '2026-08-02';
/** Omnibus transitional cut-off for the new Article 5 prohibitions and Art. 50(2) marking. */
export const D_TRANSITION = '2026-12-02';
/** Annex III standalone high-risk systems, as deferred by the Omnibus. */
export const D_HIGH_RISK_ANNEX_III = '2027-12-02';
/** Annex I high-risk systems embedded in regulated products, as deferred by the Omnibus. */
export const D_HIGH_RISK_ANNEX_I = '2028-08-02';

const DEFERRED_ANNEX_III =
  'Deferred from 2 August 2026 to 2 December 2027 by the Digital Omnibus on AI ' +
  '(Regulation (EU) 2026/1744, in force 27 July 2026). Annex I embedded-product ' +
  'high-risk systems move to 2 August 2028.';

const NEW_PROHIBITION_NOTE =
  'Added to Article 5 by the Digital Omnibus on AI (Regulation (EU) 2026/1744). ' +
  'It applies from 2 December 2026, unlike the original Article 5 prohibitions, ' +
  'which have applied since 2 February 2025.';

export const EU_AI_ACT_PROVISIONS: Provision[] = [
  {
    id: 'eu-ai-act:art-4',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 4',
    title: 'AI literacy',
    summary:
      'Providers and deployers must see to it that the people who operate and use their AI systems on their behalf have a sufficient level of AI literacy, taking account of those people’s technical knowledge, training and the context of use. The duty covers staff and contractors, not the general public. The Digital Omnibus softened the wording from a hard "shall ensure" to a duty to promote and support literacy through proportionate measures.',
    applicableFrom: D_PROHIBITIONS,
    timelineNote:
      'Applicable since 2 February 2025, but the current wording dates from 27 July 2026: the Digital Omnibus on AI (Regulation (EU) 2026/1744) reframed it from a duty to ensure AI literacy into a duty to support it through proportionate measures. Article 4 has never carried a standalone penalty under Article 99.',
    sourceUrl: 'https://artificialintelligenceact.eu/article/4/',
  },
  {
    id: 'eu-ai-act:art-5',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 5',
    title: 'Prohibited AI practices',
    summary:
      'Article 5 bans a closed list of AI practices outright: manipulative or subliminal techniques, exploitation of vulnerabilities, social scoring, predictive policing based solely on profiling, untargeted facial-image scraping, emotion inference at work or in education, biometric categorisation revealing sensitive attributes, and real-time remote biometric identification in public spaces for law enforcement outside narrow exceptions. The Digital Omnibus added prohibitions on AI systems that generate non-consensual intimate imagery and child sexual abuse material. Breach carries the Act’s highest penalty tier.',
    applicableFrom: D_PROHIBITIONS,
    timelineNote:
      'The original prohibitions have applied since 2 February 2025. The two prohibitions added by the Digital Omnibus on AI apply from 2 December 2026.',
    sourceUrl: 'https://artificialintelligenceact.eu/article/5/',
  },
  {
    id: 'eu-ai-act:art-5-1-a',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 5(1)(a)',
    title: 'Subliminal, manipulative or deceptive techniques',
    summary:
      'Prohibits AI systems that deploy subliminal techniques beyond a person’s awareness, or purposefully manipulative or deceptive techniques, with the effect of materially distorting behaviour by appreciably impairing the ability to make an informed decision. The system must cause or be reasonably likely to cause significant harm to that person or another person. Ordinary persuasion and lawful advertising practice fall outside the prohibition.',
    applicableFrom: D_PROHIBITIONS,
    sourceUrl: 'https://artificialintelligenceact.eu/article/5/',
  },
  {
    id: 'eu-ai-act:art-5-1-b',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 5(1)(b)',
    title: 'Exploitation of vulnerabilities',
    summary:
      'Prohibits AI systems that exploit vulnerabilities arising from a person’s age, disability, or specific social or economic situation, with the effect of materially distorting their behaviour. As with point (a), the practice must cause or be reasonably likely to cause significant harm.',
    applicableFrom: D_PROHIBITIONS,
    sourceUrl: 'https://artificialintelligenceact.eu/article/5/',
  },
  {
    id: 'eu-ai-act:art-5-1-c',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 5(1)(c)',
    title: 'Social scoring',
    summary:
      'Prohibits evaluating or classifying people over time based on their social behaviour or inferred personal characteristics where the resulting score leads to detrimental treatment. The prohibition bites where the treatment occurs in a social context unrelated to the context in which the data was collected, or where it is unjustified or disproportionate to the behaviour. It applies to public and private actors alike.',
    applicableFrom: D_PROHIBITIONS,
    sourceUrl: 'https://artificialintelligenceact.eu/article/5/',
  },
  {
    id: 'eu-ai-act:art-5-1-d',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 5(1)(d)',
    title: 'Predictive policing based solely on profiling',
    summary:
      'Prohibits AI systems that assess or predict the risk of a natural person committing a criminal offence based solely on profiling or on assessing personality traits and characteristics. Systems that support a human assessment already grounded in objective, verifiable facts directly linked to a criminal activity are outside the prohibition.',
    applicableFrom: D_PROHIBITIONS,
    sourceUrl: 'https://artificialintelligenceact.eu/article/5/',
  },
  {
    id: 'eu-ai-act:art-5-1-e',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 5(1)(e)',
    title: 'Untargeted scraping of facial images',
    summary:
      'Prohibits creating or expanding facial recognition databases through the untargeted scraping of facial images from the internet or CCTV footage. The prohibition targets the database-building practice itself, regardless of the downstream purpose.',
    applicableFrom: D_PROHIBITIONS,
    sourceUrl: 'https://artificialintelligenceact.eu/article/5/',
  },
  {
    id: 'eu-ai-act:art-5-1-f',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 5(1)(f)',
    title: 'Emotion inference in the workplace and in education',
    summary:
      'Prohibits AI systems that infer the emotions of a natural person in the workplace or in education and training institutions. Narrow exceptions exist where the system is put in place for medical or safety reasons, such as monitoring fatigue in a safety-critical role. This is the prohibition most often hit by well-intentioned HR and proctoring tooling.',
    applicableFrom: D_PROHIBITIONS,
    sourceUrl: 'https://artificialintelligenceact.eu/article/5/',
  },
  {
    id: 'eu-ai-act:art-5-1-g',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 5(1)(g)',
    title: 'Biometric categorisation revealing sensitive attributes',
    summary:
      'Prohibits biometric categorisation systems that categorise individuals in order to deduce or infer race, political opinions, trade union membership, religious or philosophical beliefs, sex life or sexual orientation. Lawful labelling or filtering of lawfully acquired biometric datasets, and categorisation in the law enforcement context, are carved out.',
    applicableFrom: D_PROHIBITIONS,
    sourceUrl: 'https://artificialintelligenceact.eu/article/5/',
  },
  {
    id: 'eu-ai-act:art-5-1-h',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 5(1)(h)',
    title: 'Real-time remote biometric identification for law enforcement',
    summary:
      'Prohibits the use of real-time remote biometric identification systems in publicly accessible spaces for law enforcement purposes, subject to exhaustively listed exceptions such as searching for specific victims, preventing an imminent terrorist threat, or locating a suspect of a listed serious offence. Where an exception applies, prior judicial or independent administrative authorisation and a fundamental rights impact assessment are required, and Member States must legislate to permit the use.',
    applicableFrom: D_PROHIBITIONS,
    sourceUrl: 'https://artificialintelligenceact.eu/article/5/',
  },
  {
    id: 'eu-ai-act:art-5-intimate-imagery-csam',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 5 (intimate imagery and CSAM)',
    title: 'AI-generated non-consensual intimate imagery and child sexual abuse material',
    summary:
      'The Digital Omnibus added prohibitions covering AI systems that generate or manipulate realistic depictions of an identifiable person’s intimate parts or of an identifiable person in sexually explicit conduct without that person’s explicit consent, and AI systems used to produce child sexual abuse material. The prohibition operates at two levels: placing such a system on the market or putting it into service is banned where that is the intended purpose, or where it is a reasonably foreseeable and reproducible outcome and adequate safeguards are absent; and using any system to generate the prohibited content is banned regardless of the system’s design intent. Providers of general-purpose generative systems therefore need demonstrable output safeguards, not only an acceptable-use policy.',
    applicableFrom: D_TRANSITION,
    timelineNote: NEW_PROHIBITION_NOTE,
    sourceUrl: OMNIBUS_URL,
  },
  {
    id: 'eu-ai-act:art-6',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 6',
    title: 'Classification rules for high-risk AI systems',
    summary:
      'An AI system is high-risk on either of two paths. Article 6(1) covers systems used as a safety component of, or that are themselves, a product covered by the Union harmonisation legislation listed in Annex I and subject to third-party conformity assessment. Article 6(2) covers standalone systems whose intended purpose falls within one of the Annex III use-case areas. Article 6(3) provides a derogation from the second path.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
    timelineNote: DEFERRED_ANNEX_III,
    sourceUrl: 'https://artificialintelligenceact.eu/article/6/',
  },
  {
    id: 'eu-ai-act:art-6-3',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 6(3)',
    title: 'Derogation from Annex III high-risk classification',
    summary:
      'A system whose intended purpose falls in Annex III is not high-risk if it does not pose a significant risk of harm to health, safety or fundamental rights, including by not materially influencing the outcome of decision-making. That holds where the system performs a narrow procedural task, improves the result of a previously completed human activity, detects decision patterns or deviations without replacing or influencing the prior human assessment absent proper review, or performs a preparatory task to an Annex III assessment. A system that performs profiling of natural persons is always high-risk. The provider must document the assessment before placing the system on the market.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
    timelineNote: DEFERRED_ANNEX_III,
    sourceUrl: 'https://artificialintelligenceact.eu/article/6/',
  },
  {
    id: 'eu-ai-act:annex-iii',
    framework: 'eu-ai-act',
    label: 'AI Act Annex III',
    title: 'High-risk AI systems referred to in Article 6(2)',
    summary:
      'Annex III lists eight use-case areas in which a standalone AI system is presumptively high-risk: biometrics; critical infrastructure; education and vocational training; employment and worker management; access to essential private and public services; law enforcement; migration, asylum and border control; and administration of justice and democratic processes. The Commission may amend the list by delegated act. Classification turns on the system’s intended purpose, not on the sector the operator happens to be in.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
    timelineNote: DEFERRED_ANNEX_III,
    sourceUrl: 'https://artificialintelligenceact.eu/annex/3/',
  },
  {
    id: 'eu-ai-act:art-9',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 9',
    title: 'Risk management system',
    summary:
      'Providers of high-risk systems must establish, implement, document and maintain a risk management system as a continuous iterative process across the whole lifecycle, subject to regular review and updating. It must identify and analyse known and reasonably foreseeable risks to health, safety and fundamental rights, estimate risks from intended use and reasonably foreseeable misuse, and adopt targeted mitigation measures. Residual risk must be judged acceptable, and testing against prior-defined metrics and probabilistic thresholds is required.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
    timelineNote: DEFERRED_ANNEX_III,
    sourceUrl: 'https://artificialintelligenceact.eu/article/9/',
  },
  {
    id: 'eu-ai-act:art-10',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 10',
    title: 'Data and data governance',
    summary:
      'High-risk systems trained on data must use training, validation and testing datasets that meet quality criteria. The provider must apply data governance practices covering design choices, collection processes and data origin, preparation operations such as labelling and cleaning, assumptions built into the data, availability and suitability assessment, and examination for possible biases likely to affect health, safety or fundamental rights. Datasets must be relevant, sufficiently representative, and to the extent possible free of errors and complete for the intended purpose.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
    timelineNote: DEFERRED_ANNEX_III,
    sourceUrl: 'https://artificialintelligenceact.eu/article/10/',
  },
  {
    id: 'eu-ai-act:art-11',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 11',
    title: 'Technical documentation',
    summary:
      'Technical documentation for a high-risk system must be drawn up before it is placed on the market and kept up to date. It must contain at least the elements set out in Annex IV, and must demonstrate compliance with the Chapter III Section 2 requirements in a form that lets authorities assess it. SMEs, including start-ups, may supply the Annex IV elements in a simplified form provided by the Commission.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
    timelineNote: DEFERRED_ANNEX_III,
    sourceUrl: 'https://artificialintelligenceact.eu/article/11/',
  },
  {
    id: 'eu-ai-act:annex-iv',
    framework: 'eu-ai-act',
    label: 'AI Act Annex IV',
    title: 'Technical documentation contents',
    summary:
      'Annex IV enumerates what the Article 11 technical documentation must contain: a general description of the system and its intended purpose; a detailed description of its elements and development process, including design choices, architecture, training methodologies and datasets; the human oversight measures; validation and testing procedures with metrics and results; a description of the risk management system; post-market monitoring arrangements; and a list of applied harmonised standards. It is the closest thing the Act has to a specification for a model card.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
    timelineNote: DEFERRED_ANNEX_III,
    sourceUrl: 'https://artificialintelligenceact.eu/annex/4/',
  },
  {
    id: 'eu-ai-act:art-12',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 12',
    title: 'Record-keeping',
    summary:
      'High-risk systems must technically allow for the automatic recording of events (logs) over their lifetime. Logging capabilities must enable the identification of situations that may cause the system to present a risk or undergo a substantial modification, support post-market monitoring, and support deployer monitoring under Article 26(5). For the biometric identification systems in Annex III point 1, the Act specifies a minimum log content including the period of use, the reference database, the input data searched, and the identity of the people verifying the results.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
    timelineNote: DEFERRED_ANNEX_III,
    sourceUrl: 'https://artificialintelligenceact.eu/article/12/',
  },
  {
    id: 'eu-ai-act:art-13',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 13',
    title: 'Transparency and provision of information to deployers',
    summary:
      'High-risk systems must be designed so that their operation is sufficiently transparent for deployers to interpret the output and use it appropriately. They must be accompanied by instructions for use in an appropriate digital or other format, containing the provider’s identity, the system’s characteristics, capabilities and limitations of performance, known or foreseeable circumstances that may lead to risks, accuracy and robustness metrics, the human oversight measures, and the expected lifetime and maintenance arrangements. This is a business-to-business transparency duty, distinct from the public-facing duties in Article 50.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
    timelineNote: DEFERRED_ANNEX_III,
    sourceUrl: 'https://artificialintelligenceact.eu/article/13/',
  },
  {
    id: 'eu-ai-act:art-14',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 14',
    title: 'Human oversight',
    summary:
      'High-risk systems must be designed so they can be effectively overseen by natural persons during use, with the aim of preventing or minimising risks to health, safety or fundamental rights. Oversight measures must be built into the system by the provider, or identified by the provider as measures for the deployer to implement. Oversight must enable the person to understand the system’s capacities and limits, remain aware of automation bias, correctly interpret output, decide not to use the system or disregard its output, and intervene or halt operation. Annex III point 1 biometric identification additionally requires verification by at least two competent persons before action is taken.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
    timelineNote: DEFERRED_ANNEX_III,
    sourceUrl: 'https://artificialintelligenceact.eu/article/14/',
  },
  {
    id: 'eu-ai-act:art-15',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 15',
    title: 'Accuracy, robustness and cybersecurity',
    summary:
      'High-risk systems must achieve an appropriate level of accuracy, robustness and cybersecurity and perform consistently in those respects throughout their lifecycle. Accuracy levels and the relevant accuracy metrics must be declared in the instructions for use. Robustness measures must address errors, faults and inconsistencies, including feedback loops in systems that continue to learn after deployment, with technical redundancy such as fail-safe or backup plans. Cybersecurity measures must be resilient to attempts to alter use, outputs or performance, addressing data poisoning, model poisoning, adversarial examples, model evasion and confidentiality attacks.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
    timelineNote: DEFERRED_ANNEX_III,
    sourceUrl: 'https://artificialintelligenceact.eu/article/15/',
  },
  {
    id: 'eu-ai-act:art-16',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 16',
    title: 'Obligations of providers of high-risk AI systems',
    summary:
      'Article 16 is the provider’s checklist. Providers must ensure their high-risk systems meet the Chapter III Section 2 requirements; indicate their name and contact details on the system or its packaging; operate a quality management system under Article 17; keep the documentation listed in Article 18 and the logs under Article 19; run the applicable conformity assessment before placing on the market; draw up the EU declaration of conformity and affix CE marking; comply with registration under Article 49; take corrective action and inform authorities where a system is non-conforming; and ensure accessibility requirements are met.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
    timelineNote: DEFERRED_ANNEX_III,
    sourceUrl: 'https://artificialintelligenceact.eu/article/16/',
  },
  {
    id: 'eu-ai-act:art-17',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 17',
    title: 'Quality management system',
    summary:
      'Providers of high-risk systems must put a quality management system in place, documented through written policies, procedures and instructions. It must cover the regulatory compliance strategy, design and development controls, verification and validation procedures, data management, the Article 9 risk management system, post-market monitoring, incident reporting under Article 73, communication with authorities, record-keeping, and accountability. The Digital Omnibus extended the simplified quality management pathway from microenterprises to SMEs, start-ups and small mid-cap companies.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
    timelineNote: DEFERRED_ANNEX_III,
    sourceUrl: 'https://artificialintelligenceact.eu/article/17/',
  },
  {
    id: 'eu-ai-act:art-26',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 26',
    title: 'Obligations of deployers of high-risk AI systems',
    summary:
      'Deployers must take appropriate technical and organisational measures to use a high-risk system in accordance with its instructions for use, and assign human oversight to natural persons with the necessary competence, training, authority and support. Where the deployer controls the input data, that data must be relevant and sufficiently representative for the intended purpose. Deployers must monitor operation, inform the provider and authorities of risks or serious incidents, and keep the automatically generated logs for at least six months. Employers must inform workers and their representatives before putting a high-risk system into use in the workplace, and affected people must be told when a high-risk system is used in decisions concerning them.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
    timelineNote: DEFERRED_ANNEX_III,
    sourceUrl: 'https://artificialintelligenceact.eu/article/26/',
  },
  {
    id: 'eu-ai-act:art-27',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 27',
    title: 'Fundamental rights impact assessment',
    summary:
      'Before deploying most Annex III high-risk systems, bodies governed by public law, private entities providing public services, and deployers of credit-scoring or life and health insurance risk-assessment systems must carry out a fundamental rights impact assessment. It must describe the deployment processes, the period and frequency of use, the categories of people affected, the specific risks of harm to them, the human oversight arrangements, and the governance and complaint mechanisms if risks materialise. The assessment must be notified to the market surveillance authority. The Digital Omnibus did not remove this obligation despite its overlap with the GDPR data protection impact assessment.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
    timelineNote: DEFERRED_ANNEX_III,
    sourceUrl: 'https://artificialintelligenceact.eu/article/27/',
  },
  {
    id: 'eu-ai-act:art-43',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 43',
    title: 'Conformity assessment',
    summary:
      'Before a high-risk system is placed on the market, the provider must complete a conformity assessment. For most Annex III systems this is an internal control procedure based on Annex VI, which the provider runs itself. Annex III point 1 biometric systems require notified body involvement under Annex VII where harmonised standards have not been applied. A substantial modification to a system already on the market triggers a fresh assessment. The Digital Omnibus adjusted the interaction with sectoral product legislation and introduced a route to pre-market assessment involving the Commission or notified bodies for systems supervised by the AI Office.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
    timelineNote: DEFERRED_ANNEX_III,
    sourceUrl: 'https://artificialintelligenceact.eu/article/43/',
  },
  {
    id: 'eu-ai-act:art-47',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 47',
    title: 'EU declaration of conformity',
    summary:
      'The provider must draw up a written, machine-readable, physical or electronic EU declaration of conformity for each high-risk system and keep it at the disposal of national authorities for ten years after the system is placed on the market or put into service. It must state that the Chapter III Section 2 requirements are met and contain the information in Annex V, including the system’s identity, the provider’s details, the standards applied and, where relevant, the notified body. By drawing it up, the provider assumes responsibility for compliance.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
    timelineNote: DEFERRED_ANNEX_III,
    sourceUrl: 'https://artificialintelligenceact.eu/article/47/',
  },
  {
    id: 'eu-ai-act:art-49',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 49',
    title: 'Registration in the EU database',
    summary:
      'Providers of Annex III high-risk systems must register themselves and their system in the EU database before placing it on the market or putting it into service. Deployers that are public authorities, Union bodies, or entities acting on their behalf must also register their use. Providers who conclude under Article 6(3) that their Annex III system is not high-risk must still register that system, on a lighter administrative basis following the Digital Omnibus, and hold the documented assessment. Registrations for law enforcement, migration and border control systems go into a restricted section of the database.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
    timelineNote: DEFERRED_ANNEX_III,
    sourceUrl: 'https://artificialintelligenceact.eu/article/49/',
  },
  {
    id: 'eu-ai-act:art-50',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 50',
    title: 'Transparency obligations for certain AI systems',
    summary:
      'Article 50 imposes disclosure duties that apply irrespective of risk tier: telling people they are interacting with an AI system, marking synthetic content in machine-readable form, notifying people exposed to emotion recognition or biometric categorisation, and disclosing deepfakes and AI-generated text published on matters of public interest. Information must be given clearly and distinguishably at the latest at the time of the first interaction or exposure. These duties are the ones most software teams encounter first, and the Digital Omnibus did not defer them.',
    applicableFrom: D_GENERAL,
    timelineNote:
      'Not deferred by the Digital Omnibus on AI. Article 50 applies from 2 August 2026 as originally legislated; only the Article 50(2) marking duty has a transitional period for systems already on the market.',
    sourceUrl: 'https://artificialintelligenceact.eu/article/50/',
  },
  {
    id: 'eu-ai-act:art-50-1',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 50(1)',
    title: 'Disclosure of interaction with an AI system',
    summary:
      'Providers must design AI systems intended to interact directly with natural persons so that those persons are informed they are interacting with an AI system, unless this is obvious from the point of view of a reasonably well-informed, observant and circumspect person given the circumstances and context. The duty sits on the provider at design time, which means a chatbot must ship with the disclosure rather than leave it to whoever integrates it. A narrow exemption exists for systems authorised by law to detect, prevent, investigate or prosecute criminal offences.',
    applicableFrom: D_GENERAL,
    sourceUrl: 'https://artificialintelligenceact.eu/article/50/',
  },
  {
    id: 'eu-ai-act:art-50-2',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 50(2)',
    title: 'Machine-readable marking of synthetic content',
    summary:
      'Providers of AI systems, including general-purpose AI systems, that generate synthetic audio, image, video or text must ensure the outputs are marked in a machine-readable format and detectable as artificially generated or manipulated. Technical solutions must be effective, interoperable, robust and reliable as far as technically feasible, taking account of the specificities and limitations of different content types and the state of the art. The duty does not apply where the system performs an assistive function for standard editing or does not substantially alter the input data.',
    applicableFrom: D_GENERAL,
    timelineNote:
      'Applies from 2 August 2026. Systems already placed on the market before that date have until 2 December 2026 to implement marking — a three-month grace period the Digital Omnibus created. The original AI Act gave Article 50 no transition at all: the Article 111 grandfathering provisions cover high-risk and GPAI systems, not the transparency duties.',
    sourceUrl: 'https://artificialintelligenceact.eu/article/50/',
  },
  {
    id: 'eu-ai-act:art-50-3',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 50(3)',
    title: 'Notice for emotion recognition and biometric categorisation',
    summary:
      'Deployers of an emotion recognition system or a biometric categorisation system must inform the natural persons exposed to it of its operation, and must process any personal data in accordance with the GDPR and the Law Enforcement Directive. The duty sits on the deployer, not the provider. Note that emotion inference in the workplace and in education is prohibited outright under Article 5(1)(f), so this notice duty covers only the contexts that remain lawful.',
    applicableFrom: D_GENERAL,
    sourceUrl: 'https://artificialintelligenceact.eu/article/50/',
  },
  {
    id: 'eu-ai-act:art-50-4',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 50(4)',
    title: 'Deepfake and public-interest text disclosure',
    summary:
      'Deployers of an AI system that generates or manipulates image, audio or video content constituting a deep fake must disclose that the content has been artificially generated or manipulated. Where the content forms part of an evidently artistic, creative, satirical or fictional work, the disclosure may be limited to a manner that does not hamper the display or enjoyment of the work. Deployers who publish AI-generated or AI-manipulated text to inform the public on matters of public interest must likewise disclose it, unless the content underwent human review and a natural or legal person holds editorial responsibility.',
    applicableFrom: D_GENERAL,
    sourceUrl: 'https://artificialintelligenceact.eu/article/50/',
  },
  {
    id: 'eu-ai-act:art-51',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 51',
    title: 'Classification of general-purpose AI models with systemic risk',
    summary:
      'A general-purpose AI model is classified as having systemic risk where it has high impact capabilities assessed against appropriate technical tools and methodologies, or where the Commission so decides on the basis of the Annex XIII criteria. A model is presumed to have high impact capabilities where the cumulative compute used for its training exceeds 10^25 floating point operations. Providers whose model meets the threshold must notify the Commission without delay and in any event within two weeks.',
    applicableFrom: D_GPAI,
    sourceUrl: 'https://artificialintelligenceact.eu/article/51/',
  },
  {
    id: 'eu-ai-act:art-53',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 53',
    title: 'Obligations for providers of general-purpose AI models',
    summary:
      'Providers of general-purpose AI models must draw up and keep up to date technical documentation of the model per Annex XI, including its training and testing process and evaluation results; make information available to downstream providers integrating the model, per Annex XII; put in place a policy to comply with Union copyright law, including reservations of rights expressed under the text and data mining exception; and publish a sufficiently detailed summary of the training content using the AI Office template. Models released under a free and open-source licence with publicly available parameters and architecture are exempt from the first two duties, but not from the copyright policy or the training-content summary, and not if the model has systemic risk.',
    applicableFrom: D_GPAI,
    timelineNote:
      'Applicable since 2 August 2025. Models placed on the market before that date have until 2 August 2027 to come into compliance. Commission enforcement powers over GPAI providers under Article 101 start on 2 August 2026.',
    sourceUrl: 'https://artificialintelligenceact.eu/article/53/',
  },
  {
    id: 'eu-ai-act:art-55',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 55',
    title: 'Obligations for providers of GPAI models with systemic risk',
    summary:
      'On top of Article 53, providers of general-purpose AI models with systemic risk must perform model evaluation using standardised protocols and tools, including conducting and documenting adversarial testing to identify and mitigate systemic risk. They must assess and mitigate possible systemic risks at Union level, including their sources, arising from the development, placing on the market or use of the model. They must track, document and report serious incidents and possible corrective measures to the AI Office and, as appropriate, national competent authorities without undue delay. They must also ensure an adequate level of cybersecurity protection for the model and its physical infrastructure.',
    applicableFrom: D_GPAI,
    sourceUrl: 'https://artificialintelligenceact.eu/article/55/',
  },
  {
    id: 'eu-ai-act:art-99',
    framework: 'eu-ai-act',
    label: 'AI Act Art. 99',
    title: 'Penalties',
    summary:
      'Member States lay down penalties that are effective, proportionate and dissuasive, within ceilings the Act fixes. Non-compliance with the Article 5 prohibitions attracts administrative fines of up to EUR 35 000 000 or 7 % of total worldwide annual turnover for the preceding financial year, whichever is higher. Non-compliance with most other operator obligations, including the provider and deployer duties, the notified body duties and the Article 50 transparency duties, attracts up to EUR 15 000 000 or 3 %. Supplying incorrect, incomplete or misleading information to notified bodies or authorities attracts up to EUR 7 500 000 or 1 %. For SMEs and start-ups each ceiling is the lower of the percentage and the fixed amount. Fines on providers of general-purpose AI models are imposed by the Commission under Article 101, up to EUR 15 000 000 or 3 %.',
    applicableFrom: D_GPAI,
    timelineNote:
      'The penalty regime has applied since 2 August 2025, except Article 101 fines on GPAI providers, which apply from 2 August 2026. The Digital Omnibus did not change the fine ceilings.',
    sourceUrl: 'https://artificialintelligenceact.eu/article/99/',
  },
];

export const ANNEX_III_CATEGORIES: AnnexIIICategory[] = [
  {
    id: 'annex-iii-1',
    number: '1',
    label: 'Biometrics',
    description:
      'Biometric systems, insofar as their use is permitted under Union or national law: remote biometric identification, biometric categorisation according to sensitive or protected attributes, and emotion recognition. Real-time remote biometric identification for law enforcement in public spaces and biometric categorisation deducing protected characteristics are separately prohibited under Article 5.',
    examples: [
      'Post-remote biometric identification of individuals from recorded video footage',
      'Biometric categorisation of faces by inferred attributes where not caught by the Article 5 ban',
      'Emotion recognition in contexts outside the workplace and education',
    ],
  },
  {
    id: 'annex-iii-2',
    number: '2',
    label: 'Critical infrastructure',
    description:
      'AI systems intended to be used as safety components in the management and operation of critical digital infrastructure, road traffic, or the supply of water, gas, heating and electricity. The trigger is the safety-component role, not merely operating in the sector.',
    examples: [
      'Load-balancing control for an electricity transmission grid',
      'Traffic signal control acting as a safety component of a road network',
      'Anomaly detection that automatically trips a water treatment process',
    ],
  },
  {
    id: 'annex-iii-3',
    number: '3',
    label: 'Education and vocational training',
    description:
      'AI systems used to determine access, admission or assignment to educational and vocational training institutions; to evaluate learning outcomes, including where those outcomes steer the learning process; to assess the appropriate level of education a person will receive or can access; and to monitor and detect prohibited behaviour during tests.',
    examples: [
      'Automated scoring of admissions applications',
      'Automated essay or exam grading that contributes to a formal result',
      'Remote proctoring that flags suspected cheating during an examination',
    ],
  },
  {
    id: 'annex-iii-4',
    number: '4',
    label: 'Employment, workers management and access to self-employment',
    description:
      'AI systems used for the recruitment or selection of natural persons — in particular to place targeted job advertisements, to analyse and filter applications, and to evaluate candidates — and AI systems used to make or materially influence decisions on the terms of work-related relationships, promotion and termination, task allocation based on individual behaviour or personal traits, and the monitoring and evaluation of performance and behaviour. This is the category most general-purpose software products fall into without intending to.',
    examples: [
      'CV screening or ranking that shortlists applicants for a role',
      'Automated matching of candidates to open requisitions in an applicant tracking system',
      'Interview scoring from recorded video or transcript analysis',
      'Targeted distribution of job advertisements to selected audiences',
      'Performance scoring that feeds promotion, bonus or termination decisions',
      'Algorithmic shift or task allocation based on inferred worker traits or behaviour',
      'Productivity monitoring that evaluates individual workers',
    ],
  },
  {
    id: 'annex-iii-5',
    number: '5',
    label: 'Access to essential private services and essential public services and benefits',
    description:
      'AI systems used by or on behalf of public authorities to evaluate eligibility for essential public assistance benefits and services, including healthcare, and to grant, reduce, revoke or reclaim them; systems used to evaluate creditworthiness or establish a credit score, other than those used to detect financial fraud; systems used for risk assessment and pricing in life and health insurance; and systems used to evaluate and classify emergency calls or to dispatch and triage emergency services.',
    examples: [
      'Credit scoring for consumer lending decisions',
      'Eligibility assessment for social security or housing benefits',
      'Risk-based pricing for life or health insurance policies',
      'Triage of emergency calls or dispatch prioritisation',
    ],
  },
  {
    id: 'annex-iii-6',
    number: '6',
    label: 'Law enforcement',
    description:
      'AI systems used by or on behalf of law enforcement authorities, insofar as permitted under Union or national law: assessing the risk of a person becoming a victim of crime, polygraphs and similar tools, evaluating the reliability of evidence in investigations or prosecutions, assessing the risk of offending or re-offending other than where prohibited under Article 5, and profiling in the course of detection, investigation or prosecution.',
    examples: [
      'Evidence reliability scoring in a criminal investigation',
      'Victim vulnerability risk assessment',
      'Profiling tools used during the investigation of offences',
    ],
  },
  {
    id: 'annex-iii-7',
    number: '7',
    label: 'Migration, asylum and border control management',
    description:
      'AI systems used by or on behalf of competent authorities for polygraphs and similar tools; for assessing security, irregular migration or health risks posed by a person entering or having entered a Member State; for assisting in the examination of applications for asylum, visa or residence permits and associated complaints, including assessment of evidence reliability; and for detecting, recognising or identifying people in migration and border control contexts, other than verification of travel documents.',
    examples: [
      'Automated pre-assessment of asylum applications',
      'Risk scoring of visa applicants',
      'Identification of individuals at a border crossing beyond document verification',
    ],
  },
  {
    id: 'annex-iii-8',
    number: '8',
    label: 'Administration of justice and democratic processes',
    description:
      'AI systems intended to be used by or on behalf of a judicial authority, or on their behalf in alternative dispute resolution, to assist in researching and interpreting facts and the law and in applying the law to a concrete set of facts; and AI systems intended to influence the outcome of an election or referendum or the voting behaviour of natural persons, excluding systems whose output people are not directly exposed to, such as tools used to organise or optimise campaign logistics.',
    examples: [
      'Judicial decision support that applies legal rules to case facts',
      'AI-assisted alternative dispute resolution recommendations',
      'Systems designed to shape voter behaviour through targeted persuasion',
    ],
  },
];

export const EU_AI_ACT_OBLIGATIONS: Obligation[] = [
  // ---------------------------------------------------------------- literacy
  {
    id: 'eu-ai-act:oblig:art-4-ai-literacy',
    provisionId: 'eu-ai-act:art-4',
    appliesToRole: ['provider', 'deployer'],
    triggers: { tiers: ['prohibited', 'high-risk', 'limited', 'minimal'] },
    requirement:
      'Take proportionate measures so that staff and contractors who build, operate or use the system on your behalf understand what it does, where it fails, and what its outputs may and may not be used for.',
    evidenceHint:
      'An onboarding or training record referenced from the repo, a CONTRIBUTING or docs page describing the system’s limits, or a documented internal AI usage policy.',
    applicableFrom: D_PROHIBITIONS,
  },
  {
    id: 'eu-ai-act:oblig:art-4-document-system-purpose',
    provisionId: 'eu-ai-act:art-4',
    appliesToRole: ['provider', 'deployer'],
    triggers: { tiers: ['prohibited', 'high-risk', 'limited', 'minimal'] },
    requirement:
      'Record the intended purpose of each AI capability in the codebase, in terms a non-engineer can read, so that literacy measures and any later classification have something concrete to attach to.',
    evidenceHint:
      'A README or docs section naming each AI feature, its intended purpose, and the model behind it; or a maintained AI inventory file.',
    applicableFrom: D_PROHIBITIONS,
  },

  // ------------------------------------------------------------ prohibitions
  {
    id: 'eu-ai-act:oblig:art-5-do-not-place-or-use',
    provisionId: 'eu-ai-act:art-5',
    appliesToRole: ['provider', 'deployer', 'importer', 'distributor'],
    triggers: { tiers: ['prohibited'] },
    requirement:
      'Do not place on the market, put into service, or use the system. No documentation, oversight or consent mechanism cures an Article 5 practice; the design must change or the feature must be withdrawn.',
    evidenceHint:
      'A removal or feature-flag commit disabling the practice in all environments, plus a written record of the decision and the affected code paths.',
    applicableFrom: D_PROHIBITIONS,
  },
  {
    id: 'eu-ai-act:oblig:art-5-screen-for-prohibited-practices',
    provisionId: 'eu-ai-act:art-5',
    appliesToRole: ['provider', 'deployer'],
    triggers: { tiers: ['prohibited', 'high-risk', 'limited'] },
    requirement:
      'Check each AI feature against the Article 5 list before release, paying particular attention to emotion inference in workplace or education settings and to biometric categorisation, which are the two most commonly tripped over.',
    evidenceHint:
      'A release checklist, ADR, or design review note recording the Article 5 screening and its outcome for the feature.',
    applicableFrom: D_PROHIBITIONS,
  },
  {
    id: 'eu-ai-act:oblig:art-5-intimate-imagery-safeguards',
    provisionId: 'eu-ai-act:art-5-intimate-imagery-csam',
    appliesToRole: ['provider'],
    triggers: { tiers: ['prohibited', 'high-risk', 'limited', 'minimal'] },
    requirement:
      'For any system capable of generating or manipulating images, video or audio of people, implement and evidence safeguards that prevent the production of non-consensual intimate imagery and child sexual abuse material. Terms of service alone are not a safeguard.',
    evidenceHint:
      'Input and output classifier configuration, prompt and image filters, red-team results targeting this failure mode, and the code path that blocks or refuses.',
    applicableFrom: D_TRANSITION,
  },

  // ---------------------------------------------------------- classification
  {
    id: 'eu-ai-act:oblig:art-6-3-document-derogation',
    provisionId: 'eu-ai-act:art-6-3',
    appliesToRole: ['provider'],
    triggers: { annexIii: true },
    requirement:
      'If you conclude that an Annex III system is not high-risk, document that assessment before placing the system on the market, naming which Article 6(3) limb applies and why the system does not materially influence the decision outcome. Do not rely on the derogation if the system profiles natural persons.',
    evidenceHint:
      'A written derogation assessment stored in the repo (for example a governance ADR) referencing the Annex III category and the specific Article 6(3) limb.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },

  // ------------------------------------------------- high-risk provider duties
  {
    id: 'eu-ai-act:oblig:art-9-risk-management-system',
    provisionId: 'eu-ai-act:art-9',
    appliesToRole: ['provider'],
    triggers: { tiers: ['high-risk'] },
    requirement:
      'Establish, document and maintain a lifecycle risk management system that identifies foreseeable risks to health, safety and fundamental rights, records mitigations, and states why the residual risk is acceptable. Review it whenever the system changes materially.',
    evidenceHint:
      'A versioned risk register in the repository, linked from CI so it is reviewed on change; ADRs recording mitigation decisions.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },
  {
    id: 'eu-ai-act:oblig:art-9-test-against-metrics',
    provisionId: 'eu-ai-act:art-9',
    appliesToRole: ['provider'],
    triggers: { tiers: ['high-risk'] },
    requirement:
      'Test the system against prior-defined metrics and probabilistic thresholds appropriate to its intended purpose, and keep the results. Testing must cover reasonably foreseeable misuse, not only the happy path.',
    evidenceHint:
      'An evaluation suite in the repo with committed thresholds and stored result artifacts; CI job that fails when a threshold regresses.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },
  {
    id: 'eu-ai-act:oblig:art-10-data-governance',
    provisionId: 'eu-ai-act:art-10',
    appliesToRole: ['provider'],
    triggers: { tiers: ['high-risk'] },
    requirement:
      'Document the provenance, collection process, preparation steps and assumptions behind training, validation and test datasets, and record why each is relevant and sufficiently representative for the intended purpose.',
    evidenceHint:
      'A dataset card or data lineage document per dataset; data preparation scripts committed alongside the documented assumptions.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },
  {
    id: 'eu-ai-act:oblig:art-10-bias-examination',
    provisionId: 'eu-ai-act:art-10',
    appliesToRole: ['provider'],
    triggers: { tiers: ['high-risk'] },
    requirement:
      'Examine datasets for biases likely to affect health, safety or fundamental rights or to lead to prohibited discrimination, and record the measures taken to detect, prevent and mitigate them.',
    evidenceHint:
      'A committed bias evaluation report with subgroup metrics, plus the analysis code that produced it.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },
  {
    id: 'eu-ai-act:oblig:art-11-technical-documentation',
    provisionId: 'eu-ai-act:art-11',
    appliesToRole: ['provider'],
    triggers: { tiers: ['high-risk'] },
    requirement:
      'Draw up Annex IV technical documentation before placing the system on the market and keep it current: system description and intended purpose, architecture and design choices, training methodology and datasets, human oversight measures, validation results, risk management, and post-market monitoring.',
    evidenceHint:
      'A generated technical documentation artifact checked into the repo and regenerated in CI, so it cannot silently drift from the code.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },
  {
    id: 'eu-ai-act:oblig:art-12-logging-capability',
    provisionId: 'eu-ai-act:art-12',
    appliesToRole: ['provider'],
    triggers: { tiers: ['high-risk'] },
    requirement:
      'Build automatic event logging into the system so that its operation can be reconstructed over its lifetime, situations presenting a risk can be identified, and deployers can meet their own monitoring duties.',
    evidenceHint:
      'Structured logging code covering inference requests, model version, inputs classification and outputs; a documented log schema and retention configuration.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },
  {
    id: 'eu-ai-act:oblig:art-13-instructions-for-use',
    provisionId: 'eu-ai-act:art-13',
    appliesToRole: ['provider'],
    triggers: { tiers: ['high-risk'] },
    requirement:
      'Supply deployers with instructions for use covering your identity, the system’s capabilities and performance limits, the circumstances that may create risk, the accuracy and robustness metrics, the human oversight measures, and expected lifetime and maintenance.',
    evidenceHint:
      'A published instructions-for-use or integration guide in the repo, versioned with the system and referenced from the release notes.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },
  {
    id: 'eu-ai-act:oblig:art-14-human-oversight-design',
    provisionId: 'eu-ai-act:art-14',
    appliesToRole: ['provider'],
    triggers: { tiers: ['high-risk'] },
    requirement:
      'Design the system so a competent person can understand its limits, resist automation bias, interpret its output correctly, disregard or override it, and stop it. Where oversight depends on the deployer, specify precisely which measures they must implement.',
    evidenceHint:
      'Override, review-queue or stop controls visible in the code; UI copy surfacing confidence and limitations; the oversight section of the instructions for use.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },
  {
    id: 'eu-ai-act:oblig:art-15-accuracy-and-robustness',
    provisionId: 'eu-ai-act:art-15',
    appliesToRole: ['provider'],
    triggers: { tiers: ['high-risk'] },
    requirement:
      'Establish and declare the system’s accuracy metrics and levels, and make it resilient to errors, faults and inconsistencies, including through fail-safe or backup behaviour and control of feedback loops in systems that keep learning after deployment.',
    evidenceHint:
      'Committed benchmark results with the declared metric definitions; fallback and circuit-breaker code paths; tests covering degraded model responses.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },
  {
    id: 'eu-ai-act:oblig:art-15-cybersecurity',
    provisionId: 'eu-ai-act:art-15',
    appliesToRole: ['provider'],
    triggers: { tiers: ['high-risk'] },
    requirement:
      'Protect the system against attempts to alter its use, outputs or performance, addressing data and model poisoning, adversarial examples, model evasion and confidentiality attacks proportionate to the risk.',
    evidenceHint:
      'Prompt-injection and adversarial test cases in CI, input validation and output filtering code, dependency and model supply-chain scanning, secrets handling policy.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },
  {
    id: 'eu-ai-act:oblig:art-16-quality-management-system',
    provisionId: 'eu-ai-act:art-17',
    appliesToRole: ['provider'],
    triggers: { tiers: ['high-risk'] },
    requirement:
      'Operate a documented quality management system covering the compliance strategy, design and development controls, verification and validation, data management, risk management, post-market monitoring and incident reporting. SMEs, start-ups and small mid-caps may use the simplified form.',
    evidenceHint:
      'Written engineering process docs, a code review and release policy, and CI configuration that enforces them.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },
  {
    id: 'eu-ai-act:oblig:art-16-retain-documentation',
    provisionId: 'eu-ai-act:art-16',
    appliesToRole: ['provider'],
    triggers: { tiers: ['high-risk'] },
    requirement:
      'Keep the technical documentation, quality management system records, conformity assessment records and EU declaration of conformity at the disposal of national authorities for ten years after the system is placed on the market.',
    evidenceHint:
      'Compliance artifacts committed to version control with tagged releases, giving a durable and timestamped record.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },
  {
    id: 'eu-ai-act:oblig:art-16-retain-logs',
    provisionId: 'eu-ai-act:art-16',
    appliesToRole: ['provider'],
    triggers: { tiers: ['high-risk'] },
    requirement:
      'Retain the automatically generated logs that are under your control for a period appropriate to the intended purpose and at least six months, unless other Union or national law requires longer.',
    evidenceHint:
      'Log retention configuration in infrastructure-as-code, with the retention period documented next to it.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },
  {
    id: 'eu-ai-act:oblig:art-16-corrective-action',
    provisionId: 'eu-ai-act:art-16',
    appliesToRole: ['provider'],
    triggers: { tiers: ['high-risk'] },
    requirement:
      'Where you have reason to consider a system you placed on the market is not in conformity, take the necessary corrective action immediately — withdraw, disable, or recall as appropriate — and inform distributors, deployers, the authorised representative and importers.',
    evidenceHint:
      'A documented incident response and rollback runbook covering model regressions, with an owner and a notification step.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },
  {
    id: 'eu-ai-act:oblig:art-43-conformity-assessment',
    provisionId: 'eu-ai-act:art-43',
    appliesToRole: ['provider'],
    triggers: { tiers: ['high-risk'] },
    requirement:
      'Complete the applicable conformity assessment before placing the system on the market, and repeat it after any substantial modification. For most Annex III systems this is the Annex VI internal control procedure; Annex III point 1 biometric systems may require a notified body.',
    evidenceHint:
      'A conformity assessment record naming the procedure used, the standards applied, and the release it covers.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },
  {
    id: 'eu-ai-act:oblig:art-47-declaration-of-conformity',
    provisionId: 'eu-ai-act:art-47',
    appliesToRole: ['provider'],
    triggers: { tiers: ['high-risk'] },
    requirement:
      'Draw up a machine-readable EU declaration of conformity containing the Annex V information, keep it for ten years, and update it when the system changes.',
    evidenceHint:
      'A generated declaration-of-conformity artifact committed to the repo and regenerated on release.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },
  {
    id: 'eu-ai-act:oblig:art-47-importer-verification',
    provisionId: 'eu-ai-act:art-47',
    appliesToRole: ['importer'],
    triggers: { tiers: ['high-risk'] },
    requirement:
      'Before placing a third-country provider’s high-risk system on the Union market, verify that the conformity assessment was carried out, that the technical documentation and instructions for use exist, that CE marking and the declaration of conformity are in place, and that an authorised representative has been appointed.',
    evidenceHint:
      'A supplier due-diligence record per third-party system, stored with the vendor contract and referenced from the dependency inventory.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },
  {
    id: 'eu-ai-act:oblig:art-47-distributor-verification',
    provisionId: 'eu-ai-act:art-47',
    appliesToRole: ['distributor'],
    triggers: { tiers: ['high-risk'] },
    requirement:
      'Before making a high-risk system available on the market, verify that it bears CE marking, is accompanied by the declaration of conformity and instructions for use, and that the provider and importer have met their obligations. Do not make it available if you have reason to consider it non-conforming.',
    evidenceHint:
      'A distribution checklist per redistributed system, retained with the commercial record.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },
  {
    id: 'eu-ai-act:oblig:art-49-provider-registration',
    provisionId: 'eu-ai-act:art-49',
    appliesToRole: ['provider'],
    triggers: { tiers: ['high-risk'], annexIii: true },
    requirement:
      'Register yourself and the system in the EU database before placing it on the market or putting it into service, and keep the registration information current.',
    evidenceHint:
      'The EU database registration identifier recorded in the project’s compliance configuration.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },
  {
    id: 'eu-ai-act:oblig:art-49-register-non-high-risk-assessment',
    provisionId: 'eu-ai-act:art-49',
    appliesToRole: ['provider'],
    triggers: { annexIii: true },
    requirement:
      'Where you rely on the Article 6(3) derogation for an Annex III system, register the system on the lighter basis the Digital Omnibus provides and retain the documented assessment for the authorities.',
    evidenceHint:
      'The derogation assessment document plus the registration reference, both under version control.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },

  // ------------------------------------------------- high-risk deployer duties
  {
    id: 'eu-ai-act:oblig:art-26-use-per-instructions',
    provisionId: 'eu-ai-act:art-26',
    appliesToRole: ['deployer'],
    triggers: { tiers: ['high-risk'] },
    requirement:
      'Use the system in accordance with the provider’s instructions for use, and put technical and organisational measures in place to keep it inside that envelope. Using it outside its intended purpose can make you the provider of a new high-risk system.',
    evidenceHint:
      'Configuration pinned in the repo that matches the documented supported settings, plus a note recording the intended purpose you are relying on.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },
  {
    id: 'eu-ai-act:oblig:art-26-assign-human-oversight',
    provisionId: 'eu-ai-act:art-26',
    appliesToRole: ['deployer'],
    triggers: { tiers: ['high-risk'] },
    requirement:
      'Assign human oversight to named natural persons who have the necessary competence, training and authority, and give them the support they need to actually exercise it.',
    evidenceHint:
      'A named owner in CODEOWNERS or a governance file, plus documentation of the review workflow and the authority to override.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },
  {
    id: 'eu-ai-act:oblig:art-26-input-data-relevance',
    provisionId: 'eu-ai-act:art-26',
    appliesToRole: ['deployer'],
    triggers: { tiers: ['high-risk'] },
    requirement:
      'Where you control the input data, ensure it is relevant and sufficiently representative in view of the system’s intended purpose.',
    evidenceHint:
      'Input validation and schema enforcement in code, plus a documented description of the data you feed the system and where it comes from.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },
  {
    id: 'eu-ai-act:oblig:art-26-monitor-and-report',
    provisionId: 'eu-ai-act:art-26',
    appliesToRole: ['deployer'],
    triggers: { tiers: ['high-risk'] },
    requirement:
      'Monitor operation against the instructions for use, suspend use and inform the provider where the system presents a risk, and report serious incidents to the provider and the relevant authorities without undue delay.',
    evidenceHint:
      'Production monitoring and alerting configuration for the AI feature, plus an incident runbook naming who reports and to whom.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },
  {
    id: 'eu-ai-act:oblig:art-26-keep-logs',
    provisionId: 'eu-ai-act:art-26',
    appliesToRole: ['deployer'],
    triggers: { tiers: ['high-risk'] },
    requirement:
      'Keep the logs automatically generated by the system, to the extent they are under your control, for at least six months unless other law requires longer.',
    evidenceHint:
      'Log retention settings committed as infrastructure-as-code with the six-month floor made explicit.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },
  {
    id: 'eu-ai-act:oblig:art-26-inform-workers',
    provisionId: 'eu-ai-act:art-26',
    appliesToRole: ['deployer'],
    triggers: { tiers: ['high-risk'], annexIii: true },
    requirement:
      'Before putting a high-risk system into use in the workplace, inform the workers’ representatives and the affected workers that they will be subject to it.',
    evidenceHint:
      'A dated internal communication or works council notification retained alongside the deployment record.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },
  {
    id: 'eu-ai-act:oblig:art-26-inform-affected-persons',
    provisionId: 'eu-ai-act:art-26',
    appliesToRole: ['deployer'],
    triggers: { tiers: ['high-risk'], annexIii: true },
    requirement:
      'Inform natural persons that they are subject to the use of a high-risk AI system when it is used to make or assist in making decisions concerning them, and be ready to explain the role the system played.',
    evidenceHint:
      'User-facing notice copy in the product, plus the code path that renders it at the point of decision.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },
  {
    id: 'eu-ai-act:oblig:art-27-fria',
    provisionId: 'eu-ai-act:art-27',
    appliesToRole: ['deployer'],
    triggers: { tiers: ['high-risk'], annexIii: true },
    requirement:
      'If you are a public body, a private entity providing public services, or a deployer of credit scoring or life and health insurance risk assessment, carry out a fundamental rights impact assessment before first use and notify the market surveillance authority of the result.',
    evidenceHint:
      'A completed FRIA document under version control, covering affected groups, specific risks, oversight arrangements and complaint routes.',
    applicableFrom: D_HIGH_RISK_ANNEX_III,
  },

  // ------------------------------------------------------------ transparency
  {
    id: 'eu-ai-act:oblig:art-50-1-disclose-ai-interaction',
    provisionId: 'eu-ai-act:art-50-1',
    appliesToRole: ['provider'],
    triggers: {
      tiers: ['high-risk', 'limited', 'minimal'],
      userFacing: true,
    },
    requirement:
      'Design the system so that people are told they are interacting with an AI system, clearly and distinguishably, at the latest at the moment of first interaction. Only omit it where AI involvement is obvious to a reasonably observant person in the circumstances.',
    evidenceHint:
      'The disclosure string and the component that renders it, committed in the repo; a UI test asserting the notice appears before the first exchange.',
    applicableFrom: D_GENERAL,
  },
  {
    id: 'eu-ai-act:oblig:art-50-1-deployer-surface-disclosure',
    provisionId: 'eu-ai-act:art-50-1',
    appliesToRole: ['deployer'],
    triggers: {
      tiers: ['high-risk', 'limited', 'minimal'],
      userFacing: true,
    },
    requirement:
      'If you integrate a third-party conversational system, confirm that the AI-interaction disclosure actually reaches your end users in your interface, and do not suppress or restyle it into invisibility.',
    evidenceHint:
      'A screenshot or UI test of the disclosure in your own surface, plus the contract or vendor documentation confirming who delivers it.',
    applicableFrom: D_GENERAL,
  },
  {
    id: 'eu-ai-act:oblig:art-50-2-mark-synthetic-output',
    provisionId: 'eu-ai-act:art-50-2',
    appliesToRole: ['provider'],
    triggers: {
      tiers: ['high-risk', 'limited', 'minimal'],
      userFacing: true,
    },
    requirement:
      'Mark synthetic audio, image, video and text output in a machine-readable format so it is detectable as artificially generated or manipulated, using solutions that are effective, interoperable, robust and reliable as far as technically feasible.',
    evidenceHint:
      'Watermarking or C2PA/content-credentials code in the generation path, provenance metadata attached to stored outputs, and tests asserting the marker survives the pipeline.',
    applicableFrom: D_GENERAL,
  },
  {
    id: 'eu-ai-act:oblig:art-50-3-notify-emotion-or-biometric',
    provisionId: 'eu-ai-act:art-50-3',
    appliesToRole: ['deployer'],
    triggers: {
      tiers: ['high-risk', 'limited', 'minimal'],
      userFacing: true,
    },
    requirement:
      'Inform the people exposed to an emotion recognition or biometric categorisation system that it is operating, and handle their personal data under the GDPR. First confirm the use is not one of the Article 5 prohibitions.',
    evidenceHint:
      'Notice copy and the code that renders it before processing begins, plus the lawful-basis record for the biometric processing.',
    applicableFrom: D_GENERAL,
  },
  {
    id: 'eu-ai-act:oblig:art-50-4-disclose-deepfake',
    provisionId: 'eu-ai-act:art-50-4',
    appliesToRole: ['deployer'],
    triggers: {
      tiers: ['high-risk', 'limited', 'minimal'],
      userFacing: true,
    },
    requirement:
      'Disclose that image, audio or video content constituting a deep fake has been artificially generated or manipulated. For evidently artistic, creative, satirical or fictional works, keep the disclosure appropriate but non-intrusive.',
    evidenceHint:
      'Visible labelling in the publishing path plus the metadata field carrying the disclosure through to downstream consumers.',
    applicableFrom: D_GENERAL,
  },
  {
    id: 'eu-ai-act:oblig:art-50-4-disclose-public-interest-text',
    provisionId: 'eu-ai-act:art-50-4',
    appliesToRole: ['deployer'],
    triggers: {
      tiers: ['high-risk', 'limited', 'minimal'],
      userFacing: true,
    },
    requirement:
      'Disclose AI-generated or AI-manipulated text published to inform the public on matters of public interest, unless it went through human review and a named person or organisation holds editorial responsibility for it.',
    evidenceHint:
      'A disclosure field in the content model and its rendering in the published template, or a documented editorial review step that records the responsible person.',
    applicableFrom: D_GENERAL,
  },

  // -------------------------------------------------------------------- GPAI
  {
    id: 'eu-ai-act:oblig:art-53-model-documentation',
    provisionId: 'eu-ai-act:art-53',
    appliesToRole: ['provider'],
    triggers: { gpai: true },
    requirement:
      'Draw up and keep current technical documentation of the model covering its training and testing process and evaluation results, per Annex XI, and make it available to the AI Office and national authorities on request.',
    evidenceHint:
      'A model card or model documentation artifact in the repo, regenerated on each training run and covering training compute, data sources and evaluations.',
    applicableFrom: D_GPAI,
  },
  {
    id: 'eu-ai-act:oblig:art-53-downstream-information',
    provisionId: 'eu-ai-act:art-53',
    appliesToRole: ['provider'],
    triggers: { gpai: true },
    requirement:
      'Make available to downstream providers who integrate the model the information listed in Annex XII, so they can understand its capabilities and limitations and meet their own obligations.',
    evidenceHint:
      'A published integration guide or downstream information pack, versioned with each model release.',
    applicableFrom: D_GPAI,
  },
  {
    id: 'eu-ai-act:oblig:art-53-copyright-policy',
    provisionId: 'eu-ai-act:art-53',
    appliesToRole: ['provider'],
    triggers: { gpai: true },
    requirement:
      'Put in place a policy to comply with Union copyright law, including identifying and respecting reservations of rights expressed under the text and data mining exception. This duty applies even to free and open-source model releases.',
    evidenceHint:
      'A written copyright and data-sourcing policy in the repo, plus crawler configuration honouring robots.txt and TDM opt-out signals.',
    applicableFrom: D_GPAI,
  },
  {
    id: 'eu-ai-act:oblig:art-53-training-content-summary',
    provisionId: 'eu-ai-act:art-53',
    appliesToRole: ['provider'],
    triggers: { gpai: true },
    requirement:
      'Publish a sufficiently detailed summary of the content used to train the model, following the template provided by the AI Office. This duty also applies to free and open-source releases.',
    evidenceHint:
      'The published training-content summary committed in the repo and linked from the model release page.',
    applicableFrom: D_GPAI,
  },
  {
    id: 'eu-ai-act:oblig:art-55-model-evaluation',
    provisionId: 'eu-ai-act:art-55',
    appliesToRole: ['provider'],
    triggers: { gpaiSystemic: true },
    requirement:
      'Perform model evaluation using standardised protocols and tools reflecting the state of the art, including conducting and documenting adversarial testing to identify and mitigate systemic risk.',
    evidenceHint:
      'Red-team and capability evaluation reports committed with the model version, plus the harness that produced them.',
    applicableFrom: D_GPAI,
  },
  {
    id: 'eu-ai-act:oblig:art-55-systemic-risk-mitigation',
    provisionId: 'eu-ai-act:art-55',
    appliesToRole: ['provider'],
    triggers: { gpaiSystemic: true },
    requirement:
      'Assess and mitigate possible systemic risks at Union level, including their sources, arising from the development, placing on the market or use of the model.',
    evidenceHint:
      'A systemic risk assessment document naming risk sources, mitigations and residual risk, reviewed at each major model release.',
    applicableFrom: D_GPAI,
  },
  {
    id: 'eu-ai-act:oblig:art-55-serious-incident-reporting',
    provisionId: 'eu-ai-act:art-55',
    appliesToRole: ['provider'],
    triggers: { gpaiSystemic: true },
    requirement:
      'Track, document and report serious incidents and possible corrective measures to the AI Office and, as appropriate, national competent authorities, without undue delay.',
    evidenceHint:
      'An incident register and a runbook naming the reporting path, timeline and responsible owner.',
    applicableFrom: D_GPAI,
  },
  {
    id: 'eu-ai-act:oblig:art-55-model-cybersecurity',
    provisionId: 'eu-ai-act:art-55',
    appliesToRole: ['provider'],
    triggers: { gpaiSystemic: true },
    requirement:
      'Ensure an adequate level of cybersecurity protection for the model and for the physical infrastructure it runs on, proportionate to the systemic risk it presents.',
    evidenceHint:
      'Access controls on model weights, artifact signing, infrastructure hardening documentation, and evidence of periodic security review.',
    applicableFrom: D_GPAI,
  },
];
