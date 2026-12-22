import { ContextText, publicRoutes as routes, type ContextLink } from './PublicContextLinks';

type GuideLink = ContextLink & { field: 'intro' | 'highlight' | 'checklist'; index?: number };
const links: Record<string, GuideLink[]> = {
  'ielts-classes-in-kathmandu': [
    { field: 'highlight', index: 1, text: 'full-length CD-IELTS exams', to: routes.mock },
    { field: 'checklist', index: 3, text: 'online mock tests', to: routes.mock },
  ],
  'ielts-classes-in-putalisadak': [
    { field: 'highlight', index: 1, text: 'unlimited computer-based mock tests', to: routes.mock },
  ],
  'best-online-ielts-classes-nepal': [
    { field: 'intro', text: 'full-length CD-IELTS mock tests', to: routes.mock },
  ],
  'ielts-reading-practice-test': [
    { field: 'checklist', index: 0, text: 'IELTS reading mock tests', to: routes.mock },
  ],
  'ielts-listening-practice-test': [
    { field: 'checklist', index: 0, text: 'IELTS listening mock tests', to: routes.mock },
  ],
  'ielts-writing-practice-evaluation': [],
  'ielts-speaking-practice-mock-test': [],
  'how-to-prepare-for-ielts-in-nepal': [
    { field: 'highlight', index: 1, text: 'free online IELTS mock test', to: routes.mock },
    { field: 'highlight', index: 2, text: 'section-wise Reading/Listening drills', to: routes.practice },
    { field: 'intro', text: 'classes in Kathmandu', to: routes.kathmandu },
    { field: 'intro', text: 'prepare at home', to: routes.online },
  ],
  'unlimited-ielts-mock-test-and-practice': [
    { field: 'highlight', index: 0, text: 'full-length computer-based IELTS mock exams', to: routes.mock },
  ],
  'ielts-recorded-video-courses': [
    { field: 'highlight', index: 3, text: 'mock exams', to: routes.mock },
  ],
  'recently-asked-ielts-exam-questions': [
    { field: 'highlight', index: 3, text: 'real CD-IELTS screen interface', to: routes.mock },
  ],
  'physical-online-ielts-classes-nepal': [
    { field: 'highlight', index: 1, text: 'computer-based mock tests', to: routes.mock },
  ],
  'ielts-band-7-plus-nepal': [
    { field: 'highlight', index: 0, text: 'computer-based IELTS mock tests', to: routes.mock },
  ],
  'computer-based-ielts-vs-paper-based-ielts': [
    { field: 'checklist', index: 0, text: 'full-length mock exams', to: routes.mock },
  ],
};

export function GuideContextText({ slug, field, index, children }: {
  slug: string; field: GuideLink['field']; index?: number; children: string;
}) {
  const selected = (links[slug] || []).filter(link => link.field === field && link.index === index);
  return <ContextText links={selected}>{children}</ContextText>;
}
