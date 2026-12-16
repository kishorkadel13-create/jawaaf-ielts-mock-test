import test from 'node:test';
import assert from 'node:assert/strict';
import { instructorLessons, publishedLessons, phraseParts, formatDuration } from '../src/data/instructorLessons.ts';

test('only published lessons appear, sorted without mutating input', () => {
  const base = instructorLessons[0];
  for (const count of [0, 1, 2, 5, 40]) {
    const entries = Array.from({ length: count }, (_, i) => ({ ...base, id: String(i), order: count - i }));
    const original = [...entries];
    const result = publishedLessons([...entries, { ...base, published: false }]);
    assert.equal(result.length, count);
    assert.deepEqual(entries, original);
    assert.deepEqual(result.map(x => x.order), Array.from({ length: count }, (_, i) => i + 1));
  }
});

test('correction phrases are literal, repeated and preserve text', () => {
  const text = 'a.b [x] a.b';
  const parts = phraseParts(text, ['a.b', '[x]']);
  assert.equal(parts.map(x => x.text).join(''), text);
  assert.deepEqual(parts.filter(x => x.highlighted).map(x => x.text), ['a.b', '[x]', 'a.b']);
  assert.deepEqual(phraseParts('plain', []), [{ text: 'plain', highlighted: false }]);
});

test('duration is shown only for valid metadata', () => {
  assert.equal(formatDuration(164), '02:44');
  for (const value of [undefined, 0, -1, NaN, Infinity]) assert.equal(formatDuration(value), null);
});
