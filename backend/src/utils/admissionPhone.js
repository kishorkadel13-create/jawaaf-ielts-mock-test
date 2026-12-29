export const normalizedNepalPhone = value => {
  const input = String(value || '').trim();
  if (!/^\+?[\d\s()-]+$/.test(input)) return null;
  const digits = input.replace(/[^\d]/g, '');
  const local = digits.startsWith('977') ? digits.slice(3) : digits;
  return /^9\d{9}$/.test(local) ? local : null;
};
