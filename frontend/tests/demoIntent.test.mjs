import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDemoIntent, demoCinemaPath, demoDestinations, matchesDemoLesson, authDemoPath } from '../src/utils/demoIntent.ts';

test('only named demo intents are accepted', () => {
  assert.equal(parseDemoIntent('reading-demo'), 'reading-demo');
  for (const value of ['https://example.com', '__proto__', 'constructor', '', null]) assert.equal(parseDemoIntent(value), null);
});
test('destinations use the verified section and designated lesson', () => {
  for (const intent of Object.keys(demoDestinations)) {
    const destination = demoDestinations[intent];
    const url = new URL(demoCinemaPath(intent), 'https://example.test');
    assert.equal(url.pathname, '/courses');
    assert.equal(url.searchParams.get('section'), destination.section);
    assert.equal(url.searchParams.get('lesson'), destination.lesson);
    assert.equal(url.searchParams.get('demo'), intent);
  }
});
test('unpublished, locked, missing and non-demo lessons cannot be selected', () => {
  const intent = 'reading-demo', destination = demoDestinations[intent];
  const lesson = { id: destination.lesson, is_published: true, is_demo: true, is_locked: false, has_video: true };
  assert.equal(matchesDemoLesson(intent, destination.section, lesson), true);
  for (const candidate of [undefined, { ...lesson, is_demo: false }, { ...lesson, is_published: false }, { ...lesson, is_locked: true }, { ...lesson, has_video: false }, { ...lesson, id: 'other' }]) {
    assert.equal(matchesDemoLesson(intent, destination.section, candidate), false);
  }
  assert.equal(matchesDemoLesson(intent, 'writing', lesson), false);
});
test('auth links preserve the allowlisted intent and existing verification flag', () => {
  assert.equal(authDemoPath('/login?verified=1', 'reading-demo'), '/login?verified=1&intent=reading-demo');
  assert.equal(authDemoPath('/login', null), '/login');
});
