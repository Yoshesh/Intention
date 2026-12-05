import { describe, expect, it } from '@jest/globals';
import { normalizeEmail, normalizePhone } from '../src/lib/contact';

describe('normalizePhone', () => {
  it('accepts numbers however they are typed', () => {
    expect(normalizePhone('+1 (416) 555-0123')).toBe('+14165550123');
    expect(normalizePhone('416.555.0123')).toBe('4165550123');
    expect(normalizePhone(' +972 52 123 4567 ')).toBe('+972521234567');
  });
  it('rejects things that are not phone numbers', () => {
    expect(normalizePhone('')).toBeNull();
    expect(normalizePhone('12345')).toBeNull(); // too short
    expect(normalizePhone('+1234567890123456')).toBeNull(); // too long
    expect(normalizePhone('416-555-CALL')).toBeNull();
    expect(normalizePhone('me@example.com')).toBeNull();
  });
});

describe('normalizeEmail', () => {
  it('trims and lowercases', () => expect(normalizeEmail('  Me@Example.COM ')).toBe('me@example.com'));
  it('rejects malformed addresses', () => expect(normalizeEmail('me@example')).toBeNull());
});
