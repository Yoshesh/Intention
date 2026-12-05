import { describe, expect, it } from '@jest/globals';

import { readGoogleUser, reversedClientId } from '../src/lib/googleUser';

describe('Google sign-in helpers', () => {
  it('reverses a client ID into the redirect scheme Google expects', () => {
    expect(reversedClientId('1234-abcd.apps.googleusercontent.com')).toBe('com.googleusercontent.apps.1234-abcd');
  });
  it('reads the email and first name from Google', () => {
    expect(readGoogleUser({ email: 'Dana@Gmail.com', email_verified: true, given_name: 'Dana' })).toEqual({ email: 'dana@gmail.com', givenName: 'Dana' });
    expect(readGoogleUser({ email: 'x@y.co' })).toEqual({ email: 'x@y.co', givenName: undefined });
  });
  it("reads the native SDK's camelCase name too", () => {
    expect(readGoogleUser({ email: 'a@b.co', givenName: 'Ari' })).toEqual({ email: 'a@b.co', givenName: 'Ari' });
  });
  it('refuses accounts without a verified email', () => {
    expect(readGoogleUser({ email: 'x@y.co', email_verified: false })).toBeNull();
    expect(readGoogleUser({ name: 'No Email' })).toBeNull();
  });
});
