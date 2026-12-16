import test from 'node:test';
import assert from 'node:assert/strict';
import { validDraftMetadata, isThumbnailPath } from '../src/services/goodAnswersRules.js';
import { adminMiddleware } from '../src/middleware/adminMiddleware.js';

const valid = { module: 'writing', filename: 'lesson.mp4', size: 123, duration: 80, width: 1080, height: 1920 };
test('accepts valid metadata and rejects unsupported modules, types and sizes', () => {
  assert.equal(validDraftMetadata(valid, 123), true);
  for (const change of [{ module: 'course' }, { filename: 'lesson.mov' }, { size: 124 }, { size: -1 },
    { duration: Infinity }, { width: 0 }, { height: 1.5 }])
    assert.equal(validDraftMetadata({ ...valid, ...change }, 123), false);
});
test('thumbnail paths cannot escape the owning module and asset', () => {
  const id = '570e3553-add9-4ddc-8c68-e1e726570d79';
  const path = 'writing/' + id + '/thumbnail-' + id + '.webp';
  assert.equal(isThumbnailPath(path, 'writing', id), true);
  assert.equal(isThumbnailPath(path, 'reading', id), false);
  assert.equal(isThumbnailPath(path.replace('.webp', '/../../video.mp4'), 'writing', id), false);
});
test('admin middleware rejects students, teachers and missing users', () => {
  for (const role of [undefined, 'student', 'teacher', 'admin', 'super_admin']) {
    let next = false, status = 0;
    const res = { status(n) { status = n; return this; }, json() {} };
    adminMiddleware({ user: role && { role }, path: '/good-answers-videos' }, res, () => { next = true; });
    assert.equal(next, role === 'admin' || role === 'super_admin');
    if (!next) assert.equal(status, 403);
  }
});
