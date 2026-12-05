/** Sign-in details: an email address or a phone number. */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(input: string): string | null {
  const e = input.trim().toLowerCase();
  return EMAIL.test(e) ? e : null;
}

/**
 * A phone number as typed ("+1 (416) 555-0123", "416.555.0123") reduced to digits with an optional
 * leading +. Accepts 7 to 15 digits, the range real numbers fall in worldwide. Null if it isn't one.
 */
export function normalizePhone(input: string): string | null {
  const t = input.trim();
  if (!/^\+?[\d\s().-]+$/.test(t)) return null;
  const plus = t.startsWith('+');
  const digits = t.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return null;
  return (plus ? '+' : '') + digits;
}
