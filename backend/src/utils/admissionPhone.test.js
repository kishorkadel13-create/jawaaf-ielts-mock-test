import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizedNepalPhone } from './admissionPhone.js';

test('Nepal local and country-code forms resolve to one unique phone', () => {
  assert.equal(normalizedNepalPhone('9812345670'), '9812345670');
  assert.equal(normalizedNepalPhone('+977 981-234-5670'), '9812345670');
  assert.equal(normalizedNepalPhone('9779812345670'), '9812345670');
});

test('invalid and incomplete phone values are rejected', () => {
  assert.equal(normalizedNepalPhone('12345'), null);
  assert.equal(normalizedNepalPhone(''), null);
  assert.equal(normalizedNepalPhone('97798123456701'), null);
});
