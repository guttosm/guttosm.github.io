import type { StepId, TransformId } from '../data/delivery';
import type { MapCityId } from '../data/identityMap';
import type { FocusAreaId, JobId, SkillGroupId } from '../data/profile';
import type { SectionId } from '../data/sections';

/** A sentence with one emphasized phrase, so each language can place it where its word order needs. */
export interface Highlighted {
  before: string;
  highlight: string;
  after?: string;
}

/** Part of a sentence: plain text, or a key phrase to mark. The phrases sit where each language puts them. */
export type Phrase<Id extends string> = string | { readonly id: Id; readonly text: string };

export interface TitledText {
  title: string;
  text: string;
}

export interface JobCopy {
  role: string;
  place: string;
  /** Description, one string per paragraph */
  text: readonly string[];
  summary?: string;
}

export type ArchitectureLabels = Record<'cloud' | 'cluster' | 'controlPlane' | 'nodes' | 'brokers' | 'topics', string>;

/** What a delivery step produced, shown row by row. */
export interface DeliveryResult {
  title: string;
  rows: readonly [TitledText, TitledText, TitledText, TitledText];
}

/**
 * Every translatable text on the site. Each language file implements this interface
 * in full, so a missing translation fails the type check instead of showing up blank.
 */
export interface Messages {
  meta: { title: string; description: string };
  a11y: {
    skipToContent: string;
    mainNav: string;
    openMenu: string;
    closeMenu: string;
    switchToLight: string;
    switchToDark: string;
    language: string;
  };
  nav: Record<SectionId, string>;
  /** The terminal intro before the site */
  intro: { skip: string };
  hero: {
    eyebrow: string;
    intro: string;
    viewExperience: string;
    downloadCv: string;
    location: string;
  };
  dashboard: {
    architecture: string;
    delivery: {
      telemetry: string;
      signals: readonly [string, string, string];
    };
    /** The map of sign-ins under the architecture. Its heading is the identity focus area's title. */
    identity: {
      lead: string;
      /** What the map shows, for screen readers */
      mapLabel: string;
      /** Legend entry for the red signals */
      rejected: string;
      cities: Record<MapCityId, string>;
    };
  };
  about: {
    title: string;
    /** Names each focus area once; the page marks the one whose card is in front */
    lead: readonly Phrase<FocusAreaId>[];
    body: readonly string[];
    /** The release animation: pipeline steps, and what each step's file turns into */
    delivery: {
      title: string;
      lead: string;
      steps: Record<StepId, TitledText>;
      /** The pieces of the picture Terraform builds */
      architecture: ArchitectureLabels;
      results: Record<Exclude<TransformId, 'terraform'>, DeliveryResult>;
    };
    focus: Record<FocusAreaId, TitledText>;
  };
  experience: {
    companies: string;
    title: string;
    /** End of a current role's period, as in "Mar 2025 – Present". */
    present: string;
    /** Introduces the employer of a client placement, as in "via Ewave". */
    via: string;
    showMore: string;
    showLess: string;
    jobs: Record<JobId, JobCopy>;
  };
  skills: {
    title: string;
    groups: Record<SkillGroupId, string>;
    facts: readonly (TitledText & { label: string })[];
  };
  contact: {
    title: Highlighted;
    lead: string;
    emailMe: string;
    linkedIn: string;
    fields: { email: string; phone: string; linkedin: string; github: string; location: string };
    location: string;
    /** Accessible name of a copy button, e.g. "Copy email". */
    copyField: (field: string) => string;
    copied: string;
  };
  notFound: {
    title: string;
    text: string;
    home: string;
    /** Accessible name of the list of pages in the terminal */
    pages: string;
  };
}
