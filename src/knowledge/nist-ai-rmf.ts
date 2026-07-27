import type { NistEntry, Provision } from './types.js';

/**
 * NIST AI Risk Management Framework 1.0 (NIST AI 100-1, January 2023).
 *
 * The AI RMF is **voluntary guidance**, not law. Nothing here creates a legal
 * obligation anywhere; it is included because it gives engineering teams a
 * vocabulary for risk work that maps cleanly onto the AI Act's requirements,
 * and because US-facing users are often asked to evidence it contractually.
 * Consequently this module contributes citable provisions but no `Obligation`
 * entries — see `docs/regulatory-notes.md`.
 *
 * Coverage is the full function and category level, plus the subcategories
 * that a software team shipping an AI feature can act on from a repository.
 * The remaining subcategories of AI RMF 1.0 are omitted, not superseded.
 */

const RMF_URL = 'https://www.nist.gov/itl/ai-risk-management-framework';

interface NistSeed {
  ref: string;
  level: 'function' | 'category' | 'subcategory';
  function: 'govern' | 'map' | 'measure' | 'manage';
  title: string;
  summary: string;
}

const SEEDS: NistSeed[] = [
  // ------------------------------------------------------------------ GOVERN
  {
    ref: 'GOVERN',
    level: 'function',
    function: 'govern',
    title: 'Govern',
    summary:
      'Cultivate a culture of risk management: put policies, processes, accountability structures and training in place so that the mapping, measuring and managing of AI risk actually happens and is resourced. GOVERN is cross-cutting and informs the other three functions throughout the lifecycle.',
  },
  {
    ref: 'GOVERN-1',
    level: 'category',
    function: 'govern',
    title: 'Policies, processes, procedures and practices',
    summary:
      'Organisational policies for AI risk management are in place, transparent, and implemented effectively across the AI lifecycle.',
  },
  {
    ref: 'GOVERN-1.1',
    level: 'subcategory',
    function: 'govern',
    title: 'Legal and regulatory requirements are understood and documented',
    summary:
      'Legal and regulatory requirements involving AI are understood, managed and documented. For a team shipping in the EU this is where the AI Act classification and the resulting obligation set belong.',
  },
  {
    ref: 'GOVERN-1.2',
    level: 'subcategory',
    function: 'govern',
    title: 'Trustworthy AI characteristics are integrated into policy',
    summary:
      'The characteristics of trustworthy AI — validity and reliability, safety, security and resilience, accountability and transparency, explainability and interpretability, privacy enhancement, and fairness with harmful bias managed — are reflected in organisational policies and engineering practice.',
  },
  {
    ref: 'GOVERN-1.5',
    level: 'subcategory',
    function: 'govern',
    title: 'Ongoing monitoring and periodic review of risk management',
    summary:
      'Monitoring and periodic review of the risk management process and its outcomes are planned, with roles and responsibilities and review frequency defined.',
  },
  {
    ref: 'GOVERN-1.6',
    level: 'subcategory',
    function: 'govern',
    title: 'AI system inventory',
    summary:
      'Mechanisms are in place to inventory AI systems, resourced according to organisational risk priorities. In a repository this is the AI bill of materials: which models, which providers, which versions, invoked from where.',
  },
  {
    ref: 'GOVERN-1.7',
    level: 'subcategory',
    function: 'govern',
    title: 'Decommissioning and phase-out',
    summary:
      'Processes exist for retiring AI systems safely, without increasing risk or eroding trust — including what happens to data, dependent workflows and downstream users.',
  },
  {
    ref: 'GOVERN-2',
    level: 'category',
    function: 'govern',
    title: 'Accountability structures',
    summary:
      'Teams and individuals are empowered, responsible and trained for mapping, measuring and managing AI risks.',
  },
  {
    ref: 'GOVERN-2.1',
    level: 'subcategory',
    function: 'govern',
    title: 'Roles, responsibilities and lines of communication',
    summary:
      'Roles and responsibilities for AI risk work are documented and clear to the teams involved. Named ownership, not diffuse responsibility.',
  },
  {
    ref: 'GOVERN-3',
    level: 'category',
    function: 'govern',
    title: 'Workforce diversity and human-AI configurations',
    summary:
      'Diversity, equity, inclusion and accessibility are prioritised in AI risk work, and human-AI oversight configurations are defined.',
  },
  {
    ref: 'GOVERN-3.2',
    level: 'subcategory',
    function: 'govern',
    title: 'Human-AI configuration roles are defined',
    summary:
      'Policies and procedures define and differentiate the roles and responsibilities for human oversight of AI systems, including who reviews, who can override and who is accountable for the outcome.',
  },
  {
    ref: 'GOVERN-4',
    level: 'category',
    function: 'govern',
    title: 'Risk-aware organisational culture',
    summary: 'Teams are committed to a culture that considers, documents and communicates AI risk.',
  },
  {
    ref: 'GOVERN-4.2',
    level: 'subcategory',
    function: 'govern',
    title: 'Risks and impacts are documented and communicated',
    summary:
      'Teams document the risks and potential impacts of the AI technology they build and deploy, and communicate those impacts beyond the immediate team.',
  },
  {
    ref: 'GOVERN-4.3',
    level: 'subcategory',
    function: 'govern',
    title: 'Testing, incident identification and information sharing',
    summary:
      'Organisational practices enable AI testing, identification of incidents, and sharing of information about them. This is the natural home for a model-evaluation suite and an AI incident log.',
  },
  {
    ref: 'GOVERN-5',
    level: 'category',
    function: 'govern',
    title: 'Engagement with AI actors',
    summary:
      'Processes are in place for robust engagement with relevant AI actors, including feedback from people outside the building team.',
  },
  {
    ref: 'GOVERN-6',
    level: 'category',
    function: 'govern',
    title: 'Third-party and supply chain risk',
    summary:
      'Policies and procedures address AI risks and benefits arising from third-party software, data and models.',
  },
  {
    ref: 'GOVERN-6.1',
    level: 'subcategory',
    function: 'govern',
    title: 'Third-party risk policies',
    summary:
      'Policies address risks associated with third-party entities, including infringement of a third party’s intellectual property or other rights. For most teams the third party is the foundation model provider.',
  },
  {
    ref: 'GOVERN-6.2',
    level: 'subcategory',
    function: 'govern',
    title: 'Contingency for third-party failures',
    summary:
      'Contingency processes handle failures or incidents in third-party data or AI systems deemed high-risk — provider outages, deprecated model versions, silent behavioural changes.',
  },

  // --------------------------------------------------------------------- MAP
  {
    ref: 'MAP',
    level: 'function',
    function: 'map',
    title: 'Map',
    summary:
      'Establish the context in which the AI system operates and frame the risks it creates. MAP produces the understanding that MEASURE and MANAGE depend on; skipping it produces measurement of the wrong things.',
  },
  {
    ref: 'MAP-1',
    level: 'category',
    function: 'map',
    title: 'Context is established and understood',
    summary:
      'The intended purpose, deployment setting, applicable laws and norms, business value and organisational risk tolerance are understood and documented.',
  },
  {
    ref: 'MAP-1.1',
    level: 'subcategory',
    function: 'map',
    title: 'Intended purpose and deployment context are documented',
    summary:
      'Intended purposes, beneficial uses, context-specific laws and norms, and the prospective settings of deployment are understood and documented. This is the same fact the AI Act builds high-risk classification on.',
  },
  {
    ref: 'MAP-1.5',
    level: 'subcategory',
    function: 'map',
    title: 'Risk tolerances are determined',
    summary:
      'Organisational risk tolerances for the system are determined and documented, so that "acceptable" is decided before results arrive rather than after.',
  },
  {
    ref: 'MAP-2',
    level: 'category',
    function: 'map',
    title: 'Categorisation of the AI system',
    summary:
      'The tasks the system performs, the methods used, its knowledge limits, and the scientific integrity and TEVV considerations are identified and documented.',
  },
  {
    ref: 'MAP-2.1',
    level: 'subcategory',
    function: 'map',
    title: 'Tasks and methods are defined',
    summary:
      'The specific tasks the system supports and the methods used to implement them — classification, generation, retrieval, recommendation — are defined and documented.',
  },
  {
    ref: 'MAP-2.2',
    level: 'subcategory',
    function: 'map',
    title: 'Knowledge limits and human oversight of output',
    summary:
      'Information about the system’s knowledge limits and how its output may be used and overseen by humans is documented. Closely mirrors AI Act Articles 13 and 14.',
  },
  {
    ref: 'MAP-2.3',
    level: 'subcategory',
    function: 'map',
    title: 'Scientific integrity and TEVV considerations',
    summary:
      'Test, evaluation, verification and validation considerations are identified and documented, including experimental design, data collection and selection, and the construct validity of the metrics chosen.',
  },
  {
    ref: 'MAP-3',
    level: 'category',
    function: 'map',
    title: 'Capabilities, benefits and costs',
    summary:
      'AI capabilities, targeted usage, goals and expected benefits and costs are understood relative to appropriate benchmarks.',
  },
  {
    ref: 'MAP-3.5',
    level: 'subcategory',
    function: 'map',
    title: 'Human oversight processes are defined',
    summary:
      'Processes for human oversight are defined, assessed and documented in line with organisational policy, including who oversees, with what training, and with what authority to intervene.',
  },
  {
    ref: 'MAP-4',
    level: 'category',
    function: 'map',
    title: 'Risks and benefits of all components, including third-party',
    summary:
      'Risks and benefits are mapped for every component of the AI system, including third-party software, data and pre-trained models.',
  },
  {
    ref: 'MAP-4.1',
    level: 'subcategory',
    function: 'map',
    title: 'Third-party technology and legal risk mapping',
    summary:
      'Approaches for mapping AI technology and legal risks of components — including third-party data or software and risks of infringing a third party’s rights — are in place, followed and documented.',
  },
  {
    ref: 'MAP-5',
    level: 'category',
    function: 'map',
    title: 'Impacts are characterised',
    summary:
      'Impacts to individuals, groups, communities, organisations and society are characterised, with engagement mechanisms to keep that characterisation honest.',
  },
  {
    ref: 'MAP-5.1',
    level: 'subcategory',
    function: 'map',
    title: 'Likelihood and magnitude of impacts',
    summary:
      'The likelihood and magnitude of each identified impact, beneficial and harmful, is identified and documented based on expected use, prior uses in similar contexts, and public incident reports.',
  },

  // ----------------------------------------------------------------- MEASURE
  {
    ref: 'MEASURE',
    level: 'function',
    function: 'measure',
    title: 'Measure',
    summary:
      'Employ quantitative, qualitative and mixed-method tools to analyse, assess, benchmark and monitor AI risk and related impacts. MEASURE turns the risks named in MAP into things that can be tracked over time.',
  },
  {
    ref: 'MEASURE-1',
    level: 'category',
    function: 'measure',
    title: 'Appropriate methods and metrics are identified and applied',
    summary:
      'Metrics for the risks enumerated in MAP are selected, applied, regularly reassessed, and subjected to review by people who did not build the system.',
  },
  {
    ref: 'MEASURE-1.1',
    level: 'subcategory',
    function: 'measure',
    title: 'Metrics are selected for the most significant risks',
    summary:
      'Approaches and metrics for measuring AI risks are selected and implemented, starting with the most significant risks, and gaps where measurement is not currently feasible are documented rather than ignored.',
  },
  {
    ref: 'MEASURE-2',
    level: 'category',
    function: 'measure',
    title: 'Systems are evaluated for trustworthy characteristics',
    summary:
      'The system is evaluated for validity and reliability, safety, security and resilience, privacy, explainability, transparency and fairness, with the results documented.',
  },
  {
    ref: 'MEASURE-2.1',
    level: 'subcategory',
    function: 'measure',
    title: 'Test sets, metrics and tooling are documented',
    summary:
      'Test sets, metrics and details of the tools used during test, evaluation, verification and validation are documented so results can be reproduced and challenged.',
  },
  {
    ref: 'MEASURE-2.3',
    level: 'subcategory',
    function: 'measure',
    title: 'Performance is demonstrated under deployment-like conditions',
    summary:
      'Performance or assurance criteria are measured and demonstrated under conditions similar to the deployment setting, and the measures are documented.',
  },
  {
    ref: 'MEASURE-2.4',
    level: 'subcategory',
    function: 'measure',
    title: 'Production behaviour is monitored',
    summary:
      'The functionality and behaviour of the system and its components are monitored in production, so drift and degradation are detected rather than reported by users.',
  },
  {
    ref: 'MEASURE-2.7',
    level: 'subcategory',
    function: 'measure',
    title: 'Security and resilience are evaluated',
    summary:
      'Security and resilience are evaluated and documented, covering adversarial inputs, prompt injection, data and model poisoning, and the blast radius of a compromised component.',
  },
  {
    ref: 'MEASURE-2.9',
    level: 'subcategory',
    function: 'measure',
    title: 'Model explanation and validation',
    summary:
      'The model is explained, validated and documented, and output is interpreted within its context and by people with the standing to act on it.',
  },
  {
    ref: 'MEASURE-2.10',
    level: 'subcategory',
    function: 'measure',
    title: 'Privacy risk is examined',
    summary:
      'Privacy risk of the system is examined and documented, including memorisation and leakage of training data and the handling of personal data in prompts and logs.',
  },
  {
    ref: 'MEASURE-2.11',
    level: 'subcategory',
    function: 'measure',
    title: 'Fairness and bias are evaluated',
    summary:
      'Fairness and bias identified during MAP are evaluated and the results documented, including subgroup performance rather than aggregate accuracy alone.',
  },
  {
    ref: 'MEASURE-3',
    level: 'category',
    function: 'measure',
    title: 'Risks are tracked over time',
    summary:
      'Mechanisms track identified, unanticipated and emergent AI risks over time, including risks that current techniques cannot measure well.',
  },
  {
    ref: 'MEASURE-3.3',
    level: 'subcategory',
    function: 'measure',
    title: 'User feedback and appeal channels',
    summary:
      'Feedback processes let end users and impacted communities report problems and appeal outcomes, and that feedback is integrated into the system’s evaluation metrics.',
  },
  {
    ref: 'MEASURE-4',
    level: 'category',
    function: 'measure',
    title: 'Measurement efficacy is assessed',
    summary:
      'Feedback about the efficacy of measurement is gathered and assessed, with input from domain experts and affected users.',
  },

  // ------------------------------------------------------------------ MANAGE
  {
    ref: 'MANAGE',
    level: 'function',
    function: 'manage',
    title: 'Manage',
    summary:
      'Allocate risk resources to the mapped and measured risks: prioritise, respond, recover and communicate. MANAGE is where a documented risk becomes a treated risk.',
  },
  {
    ref: 'MANAGE-1',
    level: 'category',
    function: 'manage',
    title: 'Risks are prioritised and responded to',
    summary:
      'Risks from MAP and MEASURE are prioritised by impact, likelihood and available resources, and responses are planned and documented, including residual risk.',
  },
  {
    ref: 'MANAGE-1.3',
    level: 'subcategory',
    function: 'manage',
    title: 'Responses to high-priority risks are planned',
    summary:
      'Responses to high-priority risks are developed, planned and documented. Options include mitigating, transferring, avoiding or accepting the risk — and which was chosen should be legible.',
  },
  {
    ref: 'MANAGE-2',
    level: 'category',
    function: 'manage',
    title: 'Benefits are maximised and negative impacts minimised',
    summary:
      'Strategies to sustain value and limit harm are planned, prepared, implemented and documented, informed by input from relevant AI actors.',
  },
  {
    ref: 'MANAGE-2.3',
    level: 'subcategory',
    function: 'manage',
    title: 'Response to previously unknown risks',
    summary:
      'Procedures are followed to respond to and recover from a previously unknown risk once it is identified — the AI equivalent of an incident response process.',
  },
  {
    ref: 'MANAGE-2.4',
    level: 'subcategory',
    function: 'manage',
    title: 'Ability to disengage or deactivate',
    summary:
      'Mechanisms are in place, and responsibilities assigned, to supersede, disengage or deactivate systems whose performance or outcomes are inconsistent with intended use. In practice: a kill switch with a named owner.',
  },
  {
    ref: 'MANAGE-3',
    level: 'category',
    function: 'manage',
    title: 'Third-party risks are managed',
    summary:
      'Risks and benefits from third-party resources, including pre-trained models, are monitored and controlled on an ongoing basis.',
  },
  {
    ref: 'MANAGE-3.1',
    level: 'subcategory',
    function: 'manage',
    title: 'Third-party resources are monitored',
    summary:
      'Risks and benefits from third-party resources are regularly monitored and risk controls applied and documented, including version pinning and change notification from providers.',
  },
  {
    ref: 'MANAGE-3.2',
    level: 'subcategory',
    function: 'manage',
    title: 'Pre-trained models are monitored',
    summary:
      'Pre-trained models used in development are monitored as part of regular system monitoring and maintenance, because a provider-side model update is a change to your system.',
  },
  {
    ref: 'MANAGE-4',
    level: 'category',
    function: 'manage',
    title: 'Treatments are documented and monitored',
    summary:
      'Risk treatments, response and recovery, and communication plans are documented and monitored regularly, with post-deployment monitoring closing the loop.',
  },
  {
    ref: 'MANAGE-4.1',
    level: 'subcategory',
    function: 'manage',
    title: 'Post-deployment monitoring plans are implemented',
    summary:
      'Post-deployment monitoring plans are implemented, covering user feedback capture, appeal and override, decommissioning, incident response, recovery and change management.',
  },
  {
    ref: 'MANAGE-4.3',
    level: 'subcategory',
    function: 'manage',
    title: 'Incidents and errors are communicated',
    summary:
      'Incidents and errors are communicated to relevant AI actors, including affected communities, and the processes for tracking, responding to and recovering from them are followed and documented.',
  },
];

export const NIST_ENTRIES: NistEntry[] = SEEDS.map((seed) => ({
  id: `nist-ai-rmf:${seed.ref}`,
  ref: seed.ref,
  level: seed.level,
  function: seed.function,
  title: seed.title,
  summary: seed.summary,
}));

export const NIST_PROVISIONS: Provision[] = NIST_ENTRIES.map((entry) => ({
  id: entry.id,
  framework: 'nist-ai-rmf',
  label: `NIST AI RMF ${entry.ref}`,
  title: entry.title,
  summary: `${entry.summary} NIST AI RMF 1.0 is voluntary guidance; it creates no legal obligation.`,
  sourceUrl: RMF_URL,
}));
