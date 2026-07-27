import type { SystemContext } from '../schema/manifest.js';

/**
 * The questions a scanner cannot answer.
 *
 * Ballast can see that a repository calls `gpt-4o`. It cannot see who the
 * output is about, or whether a human reads it before someone is rejected for a
 * job — and under the AI Act those are precisely the facts that separate a
 * minimal-risk system from an Annex III high-risk one. So we ask, once, and
 * record the answers as evidence with stable ids the compliance matrix can cite.
 */
export interface Question {
  /** Stable id, referenced by `NamedEvidence` as `config:<id>`. */
  id: keyof SystemContext;
  prompt: string;
  /** Shown under the prompt to explain why the answer matters. */
  hint: string;
  kind: 'text' | 'select' | 'confirm' | 'multi';
  options?: { value: string; label: string; hint?: string }[];
  placeholder?: string;
}

export const QUESTIONNAIRE: readonly Question[] = [
  {
    id: 'name',
    prompt: 'What is this system called?',
    hint: 'Used as the title on every generated document.',
    kind: 'text',
    placeholder: 'Resume Screener',
  },
  {
    id: 'purpose',
    prompt: 'What does it do, in one or two sentences?',
    hint: 'Write it for someone outside your team. This drives the risk classification more than any other answer.',
    kind: 'text',
    placeholder: 'Scores inbound job applications against a role description and ranks candidates.',
  },
  {
    id: 'owner',
    prompt: 'Who owns it?',
    hint: 'A team or a named person. Regulators ask who is accountable; so does your incident process.',
    kind: 'text',
    placeholder: 'Talent Platform team',
  },
  {
    id: 'domain',
    prompt: 'What domain does it operate in?',
    hint: 'Some domains — employment, credit, education, essential services, law enforcement — carry obligations on their own.',
    kind: 'select',
    options: [
      { value: 'employment', label: 'Employment or recruitment', hint: 'Annex III category 4' },
      { value: 'credit', label: 'Credit or financial services', hint: 'Annex III category 5' },
      {
        value: 'education',
        label: 'Education or vocational training',
        hint: 'Annex III category 3',
      },
      { value: 'healthcare', label: 'Healthcare or medical' },
      {
        value: 'essential-services',
        label: 'Essential public or private services',
        hint: 'Annex III category 5',
      },
      {
        value: 'biometrics',
        label: 'Biometrics or emotion recognition',
        hint: 'Annex III category 1',
      },
      {
        value: 'law-enforcement',
        label: 'Law enforcement, migration or justice',
        hint: 'Annex III categories 6-8',
      },
      {
        value: 'critical-infrastructure',
        label: 'Critical infrastructure',
        hint: 'Annex III category 2',
      },
      { value: 'developer-tooling', label: 'Developer or internal tooling' },
      { value: 'content', label: 'Content generation or media' },
      { value: 'other', label: 'Something else' },
    ],
  },
  {
    id: 'affectedPersons',
    prompt: 'Who is on the receiving end of its outputs?',
    hint: 'The people affected by the system, not the people operating it.',
    kind: 'text',
    placeholder: 'Job applicants',
  },
  {
    id: 'decisionImpact',
    prompt: 'How much does its output decide?',
    hint: 'The hinge for high-risk classification, and for the human-oversight obligations in Article 14.',
    kind: 'select',
    options: [
      {
        value: 'none',
        label: 'Nothing about a person',
        hint: 'Output does not feed a decision about an individual',
      },
      {
        value: 'assists-human',
        label: 'Informs a human decision',
        hint: 'A person reviews the output and decides',
      },
      {
        value: 'automated-decision',
        label: 'Decides automatically',
        hint: 'Output acts without a human in the loop',
      },
    ],
  },
  {
    id: 'userFacing',
    prompt: 'Do people interact with it directly?',
    hint: 'If someone can tell they are talking to an AI system, Article 50 disclosure duties apply from 2 August 2026.',
    kind: 'confirm',
  },
  {
    id: 'jurisdictions',
    prompt: 'Where is it used or placed on the market?',
    hint: 'The AI Act reaches any system whose output is used in the EU, wherever it was built.',
    kind: 'multi',
    options: [
      { value: 'EU', label: 'European Union' },
      { value: 'UK', label: 'United Kingdom' },
      { value: 'US', label: 'United States' },
      { value: 'CH', label: 'Switzerland' },
      { value: 'other', label: 'Elsewhere' },
    ],
  },
  {
    id: 'deploymentStage',
    prompt: 'How far along is it?',
    hint: 'Obligations attach when a system is placed on the market or put into service, not while you are still experimenting.',
    kind: 'select',
    options: [
      { value: 'prototype', label: 'Prototype or research' },
      { value: 'internal', label: 'Internal use' },
      { value: 'production', label: 'In production' },
    ],
  },
];

/** Evidence ids for questionnaire answers, so the matrix can cite them. */
export function configEvidenceRef(id: keyof SystemContext): string {
  return `config:${id}`;
}
