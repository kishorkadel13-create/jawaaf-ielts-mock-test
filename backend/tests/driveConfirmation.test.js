import test from 'node:test';
import assert from 'node:assert/strict';
import { getDriveConfirmationUrl } from '../src/utils/driveConfirmation.js';

const form = (action = 'https://drive.usercontent.google.com/download', id = 'lesson123', method = 'get') =>
  `<form id="download-form" action="${action}" method="${method}">
    <input type="hidden" name="id" value="${id}">
    <input type="hidden" name="export" value="download">
    <input type="hidden" name="confirm" value="t">
    <input type="hidden" name="uuid" value="abc&amp;123">
  </form>`;

test('recognizes Drive large-file confirmation and encodes form fields', () => {
  const url = new URL(getDriveConfirmationUrl(form(), 'lesson123'));
  assert.equal(url.hostname, 'drive.usercontent.google.com');
  assert.equal(url.searchParams.get('confirm'), 't');
  assert.equal(url.searchParams.get('uuid'), 'abc&123');
});

test('rejects untrusted destinations, mismatched files and non-GET forms', () => {
  assert.equal(getDriveConfirmationUrl(form('https://example.com/download'), 'lesson123'), '');
  assert.equal(getDriveConfirmationUrl(form(undefined, 'other'), 'lesson123'), '');
  assert.equal(getDriveConfirmationUrl(form(undefined, undefined, 'post'), 'lesson123'), '');
  assert.equal(getDriveConfirmationUrl('<html>Permission denied</html>', 'lesson123'), '');
});
