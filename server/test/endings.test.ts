/**
 * The provocation check (server/src/endings.ts): pushing someone into "Not for me" so you get a new
 * person straight away counts as ending it yourself. On its own database, with the AI stubbed.
 *   npm test
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import type { Line } from '../src/judgeEnding.js';
import * as store from '../src/store.js';

process.env.PUSH_DISABLED = '1';

const PHOTO = (n: number) => `data:image/jpeg;base64,${Buffer.from(`photo-${n}`).toString('base64')}`;
const db = openDb(':memory:');
// The stand-in AI: anyone who asks to be let go provoked it. `gate` lets a test hold the answer back.
let gate: Promise<void> = Promise.resolve();
const judged: Line[][] = [];
const server = http.createServer(
  createApp(db, {
    picker: async () => null,
    analyzePhoto: async () => ({ accepted: true }),
    verifySelfie: async () => ({ status: 'verified' }),
    judgeEnding: async (lines) => {
      judged.push(lines);
      await gate;
      const pushed = lines.some((l) => l.from === 'let-go' && /not for me|unmatch me/i.test(l.text));
      return { provoked: pushed, confidence: pushed ? 'high' : 'low', reason: pushed ? 'Asked to be let go.' : 'An ordinary conversation.' };
    },
  }),
);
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
async function member(email: string, firstName: string, gender: 'man' | 'woman', n: number, city = { city: 'Toronto', latitude: 43.65, longitude: -79.38 }) {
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
        location: city,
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


const today = async (token: string) => (await call('GET', '/match/today', undefined, token)).body;
/** Waits for the background check to finish. */
async function settled(token: string) {
  for (let i = 0; i < 50 && (await today(token)).reviewing; i++) await new Promise((r) => setTimeout(r, 20));
  return today(token);
}

describe('pushing someone into "Not for me"', () => {
  it('counts as ending it yourself: nobody new until tomorrow', async () => {
    const dan = await member('dan@example.com', 'Dan', 'man', 1);
    const eve = await member('eve@example.com', 'Eve', 'woman', 2);
    assert.equal((await today(dan.token)).match.profile.firstName, 'Eve');
    await call('POST', '/messages', { text: 'Honestly just hit Not for me so I can get someone new.' }, dan.token);
    await member('fay@example.com', 'Fay', 'woman', 3); // someone Dan could otherwise meet at once

    let release = () => {};
    gate = new Promise((r) => (release = r));
    await call('POST', '/match/unmatch', undefined, eve.token);
    // While the check runs, Dan is held back (and Fay isn't given to him).
    assert.equal((await today(dan.token)).reviewing, true);
    release();

    const t = await settled(dan.token);
    assert.equal(t.match, null);
    assert.equal(t.resting, true);
    assert.equal(t.restReason, 'provoked');
    assert.equal(t.movedOn.firstName, 'Eve');
    const row = db.prepare('SELECT provoked, penalised FROM ending_reviews WHERE user_id = ?').get(dan.id) as { provoked: number; penalised: number };
    assert.deepEqual({ ...row }, { provoked: 1, penalised: 1 });
    assert.equal(judged.at(-1)![0].from, 'let-go');
  });

  it("doesn't touch someone who was simply let go", async () => {
    const gil = await member('gil@example.com', 'Gil', 'man', 4, { city: 'Halifax', latitude: 44.65, longitude: -63.57 });
    const hal = await member('hal@example.com', 'Hana', 'woman', 5, { city: 'Halifax', latitude: 44.65, longitude: -63.57 });
    assert.equal((await today(gil.token)).match.profile.firstName, 'Hana');
    await call('POST', '/messages', { text: 'What does a perfect Sunday look like for you?' }, gil.token);
    await call('POST', '/match/unmatch', undefined, hal.token);
    const t = await settled(gil.token);
    assert.equal(t.resting, false);
    assert.notEqual(t.restReason, 'provoked');
  });

  it("skips the check when the person let go hadn't written anything", async () => {
    const before = judged.length;
    const ian = await member('ian@example.com', 'Ian', 'man', 6, { city: 'Regina', latitude: 50.45, longitude: -104.6 });
    const jo = await member('jo@example.com', 'Jo', 'woman', 7, { city: 'Regina', latitude: 50.45, longitude: -104.6 });
    assert.equal((await today(ian.token)).match.profile.firstName, 'Jo');
    await call('POST', '/match/unmatch', undefined, jo.token);
    assert.equal((await today(ian.token)).reviewing, undefined);
    assert.equal(judged.length, before);
  });
});
