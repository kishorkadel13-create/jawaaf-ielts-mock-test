import test from 'node:test';
import assert from 'node:assert/strict';
import { findReadingBlankMarkers, mapReadingBlankMarkers, normalizeReadingBlankText } from './readingBlankMarkers.js';

const questions = [9, 10, 11, 12, 13].map((question_number) => ({
  id: `question-id-${question_number}`,
  question_number,
  question_type: 'NOTE_COMPLETION',
}));

test('maps unnumbered dotted legacy blanks to scored questions in order', () => {
  const text = [
    '9. Imagination as ........ as Lauren does.',
    '10. Hyperphantasia is ........ to aphantasia.',
    '11. A separate ________ marker.',
    '12. A unicode ……… marker.',
    '13. A structured {{blank:13}} marker.',
  ].join('\n');

  const result = mapReadingBlankMarkers(text, questions);
  assert.deepEqual(result.markers.map((marker) => marker.question?.question_number), [9, 10, 11, 12, 13]);
  assert.equal(result.unmappedQuestions.length, 0);
  assert.equal(result.unmappedMarkers.length, 0);
});

test('recognizes question-prefixed and numbered structured markers', () => {
  const result = mapReadingBlankMarkers('9. ________\n{{gap-10}}', questions.slice(0, 2));
  assert.deepEqual(result.markers.map((marker) => marker.question?.id), ['question-id-9', 'question-id-10']);
  assert.deepEqual(result.markers.map((marker) => marker.mapping), ['explicit', 'explicit']);
});

test('keeps ordinary ellipses, dates, decimals and punctuation intact', () => {
  const text = 'Wait... then use 3.14 on 2026-12-13.';
  assert.deepEqual(findReadingBlankMarkers(text, [9]), []);
  assert.equal(normalizeReadingBlankText(text), text);
});

test('preserves rich text, paragraph breaks, table separators and flow connectors around blanks', () => {
  const source = '**Heading**\n- Label: **________**\n| Step | Result ........ |\nStart → [blank] → Finish';
  const markers = findReadingBlankMarkers(source, [9, 10, 11]);
  assert.equal(markers.length, 3);
  assert.equal(source.slice(0, markers[0].start), '**Heading**\n- Label: **');
  assert.equal(source.slice(markers[0].end).includes('| Step | Result'), true);
  assert.equal(source.slice(markers[2].end), ' → Finish');
});

test('assigns multiple paragraph blanks to separate original question IDs', () => {
  const result = mapReadingBlankMarkers('A ........ sentence.\nA second ........ paragraph.', questions.slice(0, 2));
  assert.deepEqual(result.markers.map((marker) => marker.question.id), ['question-id-9', 'question-id-10']);
  assert.equal(new Set(result.markers.map((marker) => marker.question.id)).size, 2);
});

test('does not guess a duplicate explicit mapping and reports remaining question fallback', () => {
  const result = mapReadingBlankMarkers('9. ........\n9. ________', questions.slice(0, 2));
  assert.equal(result.markers[0].question.id, 'question-id-9');
  assert.equal(result.markers[1].question, undefined);
  assert.deepEqual(result.unmappedQuestions.map((question) => question.id), ['question-id-10']);
  assert.equal(result.unmappedMarkers.length, 1);
});
