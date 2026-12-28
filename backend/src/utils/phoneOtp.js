import { createHmac, randomInt } from 'node:crypto';

const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const digits = '23456789';
const alphabet = letters + digits;

export const createPhoneCode = () => {
  const chars = [letters[randomInt(letters.length)], digits[randomInt(digits.length)]];
  while (chars.length < 6) chars.push(alphabet[randomInt(alphabet.length)]);
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
};

export const approvedPhoneMessage = code =>
  `Your Jawaaf Consulting Academy IELTS verification code is ${code}. Valid for 5 minutes. Do not share this code with anyone.`;

export const hashPhoneCode = (userId, code, secret) => createHmac('sha256', secret)
  .update(`${userId}:${code}`).digest('hex');
