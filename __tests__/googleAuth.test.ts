import { describe, expect, it, jest } from '@jest/globals';

jest.mock('expo-auth-session', () => ({}));
jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));

import { readGoogleUser, reversedClientId } from '../src/lib/googleAuth';

describe('Google sign-in helpers', () => {
  it('reverses a client ID into the redirect scheme Google expects', () => {
    expect(reversedClientId('1234-abcd.apps.googleusercontent.com')).toBe('com.googleusercontent.apps.1234-abcd');
  });
  it('reads the email and first name from Google', () => {
    expect(readGoogleUser({ email: 'Dana@Gmail.com', email_verified: true, given_name: 'Dana' })).toEqual({ email: 'dana@gmail.com', givenName: 'Dana' });
    expect(readGoogleUser({ email: 'x@y.co' })).toEqual({ email: 'x@y.co', givenName: undefined });
  });
  it('refuses accounts without a verified email', () => {
    expect(readGoogleUser({ email: 'x@y.co', email_verified: false })).toBeNull();
    expect(readGoogleUser({ name: 'No Email' })).toBeNull();
  });
});
