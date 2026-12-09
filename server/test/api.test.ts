/**
 * End to end through the real HTTP routes, on an in-memory database. The AI checks and Google are
 * stubbed so the test runs offline:  npm test
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { runJobs } from '../src/jobs.js';
import { QUESTIONS } from '../../src/lib/personality';

process.env.PUSH_DISABLED = '1';

const PHOTO = (n: number) => `data:image/jpeg;base64,${Buffer.from(`photo-${n}`).toString('base64')}`;
const img = (uri: string) => ({ mediaType: 'image/jpeg', data: uri.split(',')[1] });

const db = openDb(':memory:');
const server = http.createServer(
  createApp(db, {
    picker: async (_me, candidates) => ({ id: candidates[candidates.length - 1].id, why: 'You both love a slow Sunday.' }),
    analyzePhoto: async () => ({ accepted: true }),
    verifySelfie: async () => ({ status: 'verified' }),
    verifyIdentity: { google: async () => ({ sub: 'g-123', email: 'dana@gmail.com', givenName: 'Dana' }) },
  }),
);
let base = '';
before(() => new Promise<void>((r) => server.listen(0, () => ((base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`), r()))));
after(() => server.close());

async function call(method: string, path: string, body?: unknown, token?: string) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), 'X-Timezone-Offset': '-300' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as any };
}

function profile(over: Record<string, unknown> = {}) {
  return {
    firstName: 'Alice',
    birthdate: '1994-05-01',
    gender: 'woman',
    bio: 'Sunday hikes.',
    photos: [PHOTO(1)],
    location: { city: 'Toronto', latitude: 43.65, longitude: -79.38 },
    interests: ['Hiking', 'Cooking', 'Reading'],
    lifestyle: { drinking: 'socially', smoking: 'never', exercise: 'regularly', kids: 'want', religion: 'Jewish', religionImportance: 'somewhat', diet: 'anything', schedule: 'flexible' },
    looks: { heightCm: 168, bodyType: 'athletic' },
    preferences: { seeking: 'man', minAge: 25, maxAge: 45, maxDistanceKm: 50 },
    seriousCommitment: true,
    ...over,
  };
}

/** Signs up, checks their photos and saves a profile. */
async function member(login: Record<string, string>, over: Record<string, unknown>) {
  const s = await call('POST', '/auth/signup', { ...login, password: 'correct horse' });
  assert.equal(s.status, 200, JSON.stringify(s.body));
  const p = profile(over);
  await call('POST', '/me/face-consent', {}, s.body.token);
  for (const ph of p.photos as string[]) assert.equal((await call('POST', '/photos/analyze', { image: img(ph).data, mediaType: 'image/jpeg' }, s.body.token)).status, 200);
  const saved = await call('PUT', '/me/profile', { profile: p }, s.body.token);
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  return { token: s.body.token as string, id: saved.body.profile.id as string };
}

describe('accounts', () => {
  it('signs up, refuses duplicates and wrong passwords, and needs a token', async () => {
    const a = await call('POST', '/auth/signup', { email: 'Sam@Example.com', password: 'longenough' });
    assert.equal(a.status, 200);
    assert.equal(a.body.account.email, 'sam@example.com');
    assert.equal((await call('POST', '/auth/signup', { email: 'sam@example.com', password: 'longenough' })).status, 409);
    assert.equal((await call('POST', '/auth/login', { email: 'sam@example.com', password: 'wrong-one' })).status, 401);
    assert.equal((await call('POST', '/auth/login', { email: 'sam@example.com', password: 'longenough' })).status, 200);
    assert.equal((await call('POST', '/auth/signup', { phone: '+1 (416) 555-0100', password: 'short' })).status, 400);
    assert.equal((await call('GET', '/me')).status, 401);
    assert.equal((await call('GET', '/me', undefined, 'not-a-token')).status, 401);
  });

  it('signs in with Google, linking an existing account with the same email', async () => {
    await call('POST', '/auth/signup', { email: 'dana@gmail.com', password: 'longenough' });
    const g = await call('POST', '/auth/google', { idToken: 'stub' });
    assert.equal(g.status, 200);
    assert.equal(g.body.account.email, 'dana@gmail.com');
    assert.equal(g.body.givenName, 'Dana');
    const again = await call('POST', '/auth/google', { idToken: 'stub' });
    assert.equal((await call('GET', '/me', undefined, again.body.token)).body.account.email, 'dana@gmail.com');
  });
});

describe('profiles', () => {
  it('only accepts photos the server checked, and keeps "verified" to itself', async () => {
    const s = await call('POST', '/auth/signup', { email: 'pat@example.com', password: 'longenough' });
    const t = s.body.token;
    assert.equal((await call('PUT', '/me/profile', { profile: profile() }, t)).status, 422); // photo never checked
    // No photo checks until they've agreed to them.
    assert.equal((await call('POST', '/photos/analyze', { image: img(PHOTO(1)).data, mediaType: 'image/jpeg' }, t)).status, 403);
    assert.equal((await call('POST', '/me/face-consent', {}, t)).status, 200);
    await call('POST', '/photos/analyze', { image: img(PHOTO(1)).data, mediaType: 'image/jpeg' }, t);
    const saved = await call('PUT', '/me/profile', { profile: { ...profile(), verified: true } }, t);
    assert.equal(saved.body.profile.verified, false); // the app can't claim it

    const v = await call('POST', '/verify/selfie', { selfie: img(PHOTO(9)), challenge: 'thumbs-up', photos: [img(PHOTO(1))] }, t);
    assert.equal(v.body.status, 'verified', JSON.stringify(v.body));
    assert.equal((await call('GET', '/me', undefined, t)).body.profile.verified, true);

    // New photos: no longer verified until the next selfie check.
    await call('POST', '/photos/analyze', { image: img(PHOTO(2)).data, mediaType: 'image/jpeg' }, t);
    const changed = await call('PUT', '/me/profile', { profile: profile({ photos: [PHOTO(2)] }) }, t);
    assert.equal(changed.body.profile.verified, false);
    await call('DELETE', '/me', undefined, t);
  });

  it('refuses under-18s and missing pledges', async () => {
    const s = await call('POST', '/auth/signup', { email: 'kid@example.com', password: 'longenough' });
    await call('POST', '/me/face-consent', {}, s.body.token);
    await call('POST', '/photos/analyze', { image: img(PHOTO(1)).data, mediaType: 'image/jpeg' }, s.body.token);
    const young = new Date().getFullYear() - 16;
    assert.equal((await call('PUT', '/me/profile', { profile: profile({ birthdate: `${young}-01-01` }) }, s.body.token)).status, 400);
    assert.equal((await call('PUT', '/me/profile', { profile: profile({ seriousCommitment: false }) }, s.body.token)).status, 400);
    await call('DELETE', '/me', undefined, s.body.token);
  });
});

describe('personality', () => {
  it('scores the test itself, and shows a match only words', async () => {
    const answers = Object.fromEntries(QUESTIONS.map((q) => [q.id, q.trait === 'openness' ? (q.reversed ? 1 : 5) : 3]));
    const ann = await member({ email: 'ann@example.com' }, { firstName: 'Ann', location: { city: 'Halifax', latitude: 44.65, longitude: -63.57 }, personalityAnswers: answers, personality: { openness: 0, conscientiousness: 0, extraversion: 0, agreeableness: 0, neuroticism: 0 } });
    const me = await call('GET', '/me', undefined, ann.token);
    assert.equal(me.body.profile.personality.openness, 100); // worked out from the answers, not taken from the app
    assert.equal(me.body.profile.personality.extraversion, 50);

    const ben = await member({ email: 'ben@example.com' }, { firstName: 'Ben', gender: 'man', location: { city: 'Halifax', latitude: 44.65, longitude: -63.57 }, preferences: { seeking: 'woman', minAge: 25, maxAge: 45, maxDistanceKm: 50 } });
    const seen = (await call('GET', '/match/today', undefined, ben.token)).body.match.profile;
    assert.equal(seen.firstName, 'Ann');
    assert.deepEqual(seen.traits, ['Curious']);
    assert.equal(seen.personality, undefined);
    assert.equal(seen.personalityAnswers, undefined);

    const bad = await call('PUT', '/me/profile', { profile: profile({ personalityAnswers: { e1: 9 } }) }, ann.token);
    assert.equal(bad.status, 400);
    await call('DELETE', '/me', undefined, ann.token);
    await call('DELETE', '/me', undefined, ben.token);
  });
});

describe('matching, chat and safety', () => {
  it('matches two people with each other, and chat goes both ways', async () => {
    const alice = await member({ email: 'alice@example.com' }, {});
    const bob = await member({ phone: '+14165550101' }, { firstName: 'Bob', gender: 'man', birthdate: '1990-02-02', photos: [PHOTO(3)], preferences: { seeking: 'woman', minAge: 25, maxAge: 40, maxDistanceKm: 50 } });

    const a = await call('GET', '/match/today', undefined, alice.token);
    assert.equal(a.body.match.profile.firstName, 'Bob');
    assert.equal(a.body.match.why, undefined); // only one person fits, so the AI isn't asked
    assert.notEqual(a.body.match.profile.birthdate, '1990-02-02'); // no exact birthday
    assert.equal(a.body.match.profile.preferences.minAge, 18); // their preferences stay private
    const b = await call('GET', '/match/today', undefined, bob.token);
    assert.equal(b.body.match.profile.firstName, 'Alice'); // the same match, from the other side

    await call('POST', '/messages', { text: 'Hi Bob!' }, alice.token);
    const inbox = await call('GET', '/messages', undefined, bob.token);
    assert.deepEqual(inbox.body.messages.map((m: any) => [m.text, m.fromMe]), [['Hi Bob!', false]]);
    const after = await call('GET', `/messages?after=${inbox.body.messages[0].id}`, undefined, bob.token);
    assert.equal(after.body.messages.length, 0);

    // Bob ends it: he rests until tomorrow; Alice can be matched again but never with Bob.
    const ended = await call('POST', '/match/unmatch', undefined, bob.token);
    assert.equal(ended.body.resting, true);
    assert.equal((await call('POST', '/messages', { text: 'Still there?' }, alice.token)).status, 409);
    const again = await call('GET', '/match/today', undefined, alice.token);
    assert.equal(again.body.match, null);
    assert.ok(again.body.waiting);
    // Bob ended it, so he shows in Alice's earlier matches (and Alice doesn't show in his).
    assert.deepEqual((await call('GET', '/match/past', undefined, alice.token)).body.people.map((p: any) => p.firstName), ['Bob']);
    assert.deepEqual((await call('GET', '/match/past', undefined, bob.token)).body.people, []);

    // Someone new; Alice reports him: the match ends, they never meet again, and she isn't made to wait.
    const carl = await member({ email: 'carl@example.com' }, { firstName: 'Carl', gender: 'man', birthdate: '1988-03-03', photos: [PHOTO(4)], preferences: { seeking: 'both', minAge: 25, maxAge: 45, maxDistanceKm: 50 } });
    const withCarl = await call('GET', '/match/today', undefined, alice.token);
    assert.equal(withCarl.body.match.profile.firstName, 'Carl');
    assert.equal((await call('POST', '/reports', { userId: carl.id, reason: 'harassment', details: 'Rude.' }, alice.token)).status, 200);
    const afterReport = await call('GET', '/match/today', undefined, alice.token);
    assert.equal(afterReport.body.resting, false);
    assert.equal(afterReport.body.match, null);
    assert.equal((db.prepare('SELECT COUNT(*) AS n FROM reports WHERE reported = ?').get(carl.id) as any).n, 1);
  });

  it('nudges a quiet match once, and deletes an account with everything in it', async () => {
    const dee = await member({ email: 'dee@example.com' }, { firstName: 'Dee', location: { city: 'Halifax', latitude: 44.65, longitude: -63.57 }, photos: [PHOTO(5)] });
    const eli = await member({ email: 'eli@example.com' }, { firstName: 'Eli', gender: 'man', birthdate: '1991-01-01', location: { city: 'Halifax', latitude: 44.65, longitude: -63.57 }, photos: [PHOTO(6)], preferences: { seeking: 'woman', minAge: 25, maxAge: 45, maxDistanceKm: 50 } });
    const m = await call('GET', '/match/today', undefined, dee.token);
    assert.equal(m.body.match.profile.firstName, 'Eli');
    db.prepare("UPDATE matches SET created_at = '2000-01-01T00:00:00.000Z' WHERE id = ?").run(m.body.match.id);
    await runJobs(db, async () => null);
    assert.equal((db.prepare('SELECT nudged FROM matches WHERE id = ?').get(m.body.match.id) as any).nudged, 1);

    assert.equal((await call('DELETE', '/me', undefined, eli.token)).status, 200);
    assert.equal((await call('GET', '/me', undefined, eli.token)).status, 401);
    assert.equal((await call('POST', '/auth/login', { email: 'eli@example.com', password: 'correct horse' })).status, 401);
    assert.equal((db.prepare('SELECT COUNT(*) AS n FROM matches WHERE a = ? OR b = ?').get(eli.id, eli.id) as any).n, 0);
    assert.notEqual((await call('GET', '/match/today', undefined, dee.token)).body.match?.profile.firstName, 'Eli');
  });
});
