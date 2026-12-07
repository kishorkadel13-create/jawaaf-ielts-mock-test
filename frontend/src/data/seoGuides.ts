import { seoGuidesData } from './seoGuidesData.js';

export interface SeoGuideFaq {
  q: string;
  a: string;
}

export interface SeoGuideHighlight {
  title: string;
  desc: string;
}

export interface SeoGuideConfig {
  slug: string;
  eyebrow: string;
  h1Prefix: string;
  h1Highlight: string;
  h1Suffix: string;
  metaTitle: string;
  metaDescription: string;
  metaKeywords: string;
  intro: string;
  whyHeading: string;
  whySubheading: string;
  highlights: SeoGuideHighlight[];
  checklistHeading: string;
  checklist: string[];
  faqs: SeoGuideFaq[];
}

export const seoGuides: Record<string, SeoGuideConfig> = seoGuidesData;
