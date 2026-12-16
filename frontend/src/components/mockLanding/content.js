export const mockSeo = {
  title: 'Free Computer-Based IELTS Mock Test in Nepal | Jawaaf IELTS',
  description: 'Try the free computer-based IELTS demo at Jawaaf IELTS in Nepal. Explore exam-style practice, test tools and preparation options.',
  canonical: 'https://jawaafielts.com/computer-based-ielts-mock-test',
};

import { orderedFaqEntries, faqAnswer } from './faqData.js';

// The prerenderer and structured data use the same content as the accordion.
export const faqs = orderedFaqEntries.map(entry => [entry.question, faqAnswer(entry)]);

export const modules = [
  ['Listening', '40 questions · About 30 minutes', 'Follow continuous audio and practise staying focused.', '/ielts-listening-practice-test'],
  ['Reading', '40 questions · 60 minutes', 'Read passages, highlight evidence and answer in a split-screen layout.', '/ielts-reading-practice-test'],
  ['Writing', '2 tasks · 60 minutes', 'Practise both writing tasks with a shared timer.', '/ielts-writing-practice-evaluation'],
  ['Speaking', '3 parts · 11–14 minutes', 'Explore speaking practice and booking options.', '/ielts-speaking-practice-mock-test'],
];
