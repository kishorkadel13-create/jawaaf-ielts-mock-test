export interface InstructorLesson {
  id: string;
  order: number;
  published: boolean;
  module: string;
  title: string;
  before: string;
  after: string;
  weakPhrases: readonly string[];
  improvedPhrases: readonly string[];
  correction: { markDelayMs: number; revealDelayMs: number };
  videoSrc: string;
  thumbnailSrc: string | null;
  captionsSrc: string | null;
  durationSeconds?: number;
  ctaLabel: string;
  ctaHref: string;
}

export type CorrectionSegment = { text: string; mark?: 'error' | 'improvement' };

export const writingBefore: readonly CorrectionSegment[] = [
  { text: 'The number of patients ' },
  { text: 'was', mark: 'error' },
  { text: ' ' },
  { text: '20000', mark: 'error' },
  { text: ' in 2018. ' },
  { text: 'It increased', mark: 'error' },
  { text: ' to ' },
  { text: '23000', mark: 'error' },
  { text: ' in 2019. ' },
  { text: 'Then', mark: 'error' },
  { text: ', it ' },
  { text: 'decreased', mark: 'error' },
  { text: ' to ' },
  { text: '10000', mark: 'error' },
  { text: ' in 2020. ' },
  { text: 'After that', mark: 'error' },
  { text: ', it ' },
  { text: 'rose slightly', mark: 'error' },
  { text: ' to around ' },
  { text: '15000', mark: 'error' },
  { text: ' in 2021.' },
];

export const writingAfter: readonly CorrectionSegment[] = [
  { text: 'The number of patients ' },
  { text: 'stood at 20,000', mark: 'improvement' },
  { text: ' in 2018, ' },
  { text: 'increasing', mark: 'improvement' },
  { text: ' gradually to 23,000 ' },
  { text: 'in the following year', mark: 'improvement' },
  { text: '. Although it ' },
  { text: 'slumped', mark: 'improvement' },
  { text: ' to 10,000 in 2020, the figure subsequently ' },
  { text: 'witnessed a slight increase', mark: 'improvement' },
  { text: ', reaching around 15,000 ' },
  { text: 'by the end of the period', mark: 'improvement' },
  { text: '.' },
];

export const instructorLessons: readonly InstructorLesson[] = [
  {
    id: 'lesson-01', order: 1, published: true,
    module: 'IELTS Writing Task 1', title: 'Describing Trends',
    before: writingBefore.map(part => part.text).join(''),
    after: writingAfter.map(part => part.text).join(''),
    weakPhrases: writingBefore.filter(part => part.mark === 'error').map(part => part.text),
    improvedPhrases: writingAfter.filter(part => part.mark === 'improvement').map(part => part.text),
    correction: { markDelayMs: 400, revealDelayMs: 950 },
    videoSrc: '',
    thumbnailSrc: '/images/see-the-difference/ielts-writing-poster-a54fa7c194cf.png',
    captionsSrc: null,
    ctaLabel: 'Improve My Writing', ctaHref: '/ielts-writing-practice-evaluation',
  },
];

export function publishedLessons(lessons: readonly InstructorLesson[]) {
  return lessons.filter(lesson => lesson.published).sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

export function phraseParts(text: string, phrases: readonly string[]) {
  const escaped = [...phrases].filter(Boolean).sort((a, b) => b.length - a.length)
    .map(phrase => phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!escaped.length) return [{ text, highlighted: false }];
  const pattern = new RegExp('(' + escaped.join('|') + ')', 'g');
  return text.split(pattern).filter(Boolean).map(part => ({ text: part, highlighted: phrases.includes(part) }));
}

export function formatDuration(seconds?: number) {
  if (!seconds || !Number.isFinite(seconds) || seconds < 0) return null;
  const total = Math.floor(seconds);
  return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
}

import type { DemoIntent } from '../utils/demoIntent';

export const instructorModules = [
  {
    id: 'writing', title: 'IELTS Writing Task 1', label: 'Writing', type: 'before-after',
    lesson: instructorLessons[0], demoIntent: 'writing-task-1-demo' as DemoIntent,
  },
  {
    id: 'reading', title: 'IELTS Reading', label: 'Reading', type: 'true-false-not-given',
    passage: 'Scientists once predicted that the planet’s temperature would rise by 1 degree over fifty years. However, recent data shows the actual increase was 2 degrees in just thirty years.',
    statement: 'Scientists are worried about the new data regarding temperature rise.',
    options: ['TRUE', 'FALSE', 'NOT GIVEN'] as const,
    correctAnswer: 'NOT GIVEN',
    videoSrc: '',
    thumbnailSrc: null,
    captionsSrc: null,
    demoIntent: 'reading-demo' as DemoIntent,
  },
] as const;
