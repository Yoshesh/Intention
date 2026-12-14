/**
 * Matching while the app is closed: the background job (server/src/jobs.ts), on its own database.
 *   npm test
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { runJobs } from '../src/jobs.js';
import * as store from '../src/store.js';

process.env.PUSH_DISABLED = '1';

const PHOTO = (n: number) => `data:image/jpeg;base64,${Buffer.from(`photo-${n}`).toString('base64')}`;
const db = openDb(':memory:');
const server = http.createServer(createApp(db, { picker: async () => null, analyzePhoto: async () => ({ accepted: true }), verifySelfie: async () => ({ status: 'verified' }), judgeEnding: async () => null }));
let base = '';
before(() => new Promise<void>((r) => server.listen(0, () => ((base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`), r()))));
after(() => server.close());

async function call(method: string, path: string, body?: unknown, token?: string) {
  const res = await fetch(base + path, {
    method,
    // Toronto in winter: UTC-5.
    headers: { 'Content-Type': 'application/json', 'X-Timezone-Offset': '-300', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as any };
}

/** Signs up and saves a profile, without ever asking for a match (as if the app were then closed). */
async function member(email: string, firstName: string, gender: 'man' | 'woman', n: number) {
  const s = await call('POST', '/auth/signup', { email, password: 'correct horse' });
  await call('POST', '/me/face-consent', {}, s.body.token);
  await call('POST', '/photos/analyze', { image: PHOTO(n).split(',')[1], mediaType: 'image/jpeg' }, s.body.token);
  const saved = await call(
    'PUT',
    '/me/profile',
    {
      profile: {
        firstName,
        birthdate: '1993-03-03',
        gender,
        bio: '',
        photos: [PHOTO(n)],
        location: { city: 'Toronto', latitude: 43.65, longitude: -79.38 },
        interests: ['Hiking', 'Cooking', 'Reading'],
        lifestyle: { drinking: 'socially', smoking: 'never', exercise: 'regularly', kids: 'want', religion: 'Jewish', religionImportance: 'somewhat', diet: 'anything', schedule: 'flexible' },
        looks: { heightCm: 175, bodyType: 'athletic' },
        preferences: { seeking: gender === 'man' ? 'woman' : 'man', minAge: 25, maxAge: 45, maxDistanceKm: 50 },
        seriousCommitment: true,
      },
    },
    s.body.token,
  );
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  return { token: s.body.token as string, id: saved.body.profile.id as string };
}

const toldMatch = (id: string) => (db.prepare('SELECT told_match FROM users WHERE id = ?').get(id) as { told_match: string | null }).told_match;
// 3am and noon in Toronto.
const NIGHT = new Date('2026-12-10T08:00:00Z');
const NOON = new Date('2026-12-10T17:00:00Z');

describe('matching while the app is closed', () => {
  it('matches people in the background, and tells them in the morning, not at night', async () => {
    const ana = await member('ana@example.com', 'Ana', 'woman', 1);
    const ben = await member('ben@example.com', 'Ben', 'man', 2);
    assert.equal(store.activeMatch(db, ana.id), undefined);

    await runJobs(db, async () => null, NIGHT);
    const m = store.activeMatch(db, ana.id);
    assert.ok(m, 'matched overnight with nobody opening the app');
    assert.equal(store.otherOf(m, ana.id), ben.id);
    assert.equal(toldMatch(ana.id), null, 'no notification at 3am');

    await runJobs(db, async () => null, NOON);
    assert.equal(toldMatch(ana.id), m.id);
    assert.equal(toldMatch(ben.id), m.id);
  });

  it('gives the person who was turned down someone new without them opening the app', async () => {
    const cam = await member('cam@example.com', 'Cam', 'man', 3);
    const ana = (await call('POST', '/auth/login', { email: 'ana@example.com', password: 'correct horse' })).body.token;
    const ben = (await call('POST', '/auth/login', { email: 'ben@example.com', password: 'correct horse' })).body.token;
    const anaId = (await call('GET', '/me', undefined, ana)).body.profile.id;

    // Ben says "Not for me". He waits until tomorrow; Ana doesn't.
    await call('POST', '/match/unmatch', undefined, ben);
    await runJobs(db, async () => null, NOON);
    const m = store.activeMatch(db, anaId);
    assert.ok(m);
    assert.equal(store.otherOf(m, anaId), cam.id);
    assert.equal((await call('GET', '/match/today', undefined, ben)).body.resting, true);

    // Ana is told Ben moved on (once), even though she already has someone new. Ben isn't.
    const t = (await call('GET', '/match/today', undefined, ana)).body;
    assert.equal(t.match.profile.firstName, 'Cam');
    assert.equal(t.movedOn.firstName, 'Ben');
    assert.equal((await call('GET', '/match/today', undefined, ben)).body.movedOn, undefined);
    assert.equal((await call('POST', '/match/moved-on/seen', { matchId: t.movedOn.matchId }, ana)).status, 200);
    assert.equal((await call('GET', '/match/today', undefined, ana)).body.movedOn, undefined);
  });
});
