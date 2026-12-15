import test from 'node:test';
import assert from 'node:assert/strict';
import { canAccessTest, isRecentlyAskedTest } from './testAccessService.js';

const student = { role: 'student', has_full_access: false };
const published = { is_published: true, is_demo: false };

test('published recently asked tests are free for students', () => {
  assert.equal(canAccessTest({ ...published, description: '{"is_recently_asked":true}' }, student), true);
});

test('ordinary premium tests remain locked for students without access', () => {
  for (const description of ['', 'plain text', '{"is_recently_asked":false}', '{"is_recently_asked":"true"}']) {
    assert.equal(isRecentlyAskedTest({ description }), false);
    assert.equal(canAccessTest({ ...published, description }, student), false);
  }
});

test('drafts stay locked and existing demo and premium access work', () => {
  const recent = { ...published, description: '{"is_recently_asked":true}' };
  assert.equal(canAccessTest({ ...recent, is_published: false }, student), false);
  assert.equal(canAccessTest({ ...published, is_demo: true }, student), true);
  assert.equal(canAccessTest(published, { ...student, has_full_access: true }), true);
});
