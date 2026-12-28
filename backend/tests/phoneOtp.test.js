import test from 'node:test';
import assert from 'node:assert/strict';
import { approvedPhoneMessage, createPhoneCode, hashPhoneCode } from '../src/utils/phoneOtp.js';

test('generated phone codes contain exactly six letters and numbers', () => {
  for (let i = 0; i < 100; i += 1) {
    const code = createPhoneCode();
    assert.match(code, /^[A-Z0-9]{6}$/);
    assert.match(code, /[A-Z]/);
    assert.match(code, /[0-9]/);
  }
});

test('SMS text matches the approved template exactly', () => {
  assert.equal(approvedPhoneMessage('A7K9P2'),
    'Your Jawaaf Consulting Academy IELTS verification code is A7K9P2. Valid for 5 minutes. Do not share this code with anyone.');
});

test('hash binds code to user and secret', () => {
  const first = hashPhoneCode('user-a', 'A7K9P2', 'secret');
  assert.notEqual(first, hashPhoneCode('user-b', 'A7K9P2', 'secret'));
  assert.notEqual(first, hashPhoneCode('user-a', 'B7K9P2', 'secret'));
  assert.notEqual(first, hashPhoneCode('user-a', 'A7K9P2', 'different'));
});
