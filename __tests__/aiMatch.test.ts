import { describe, expect, it } from '@jest/globals';

import { matchPrompt, personCard, readPick } from '../src/lib/aiMatch';
import { emptyMatchState, needsNewMatch, resolveDailyMatch, unmatch } from '../src/lib/dailyMatch';
import { findCandidates } from '../src/lib/matching';
import type { Profile } from '../src/lib/types';

const TODAY = new Date(2026, 11, 4, 9, 0);
const base: Profile = {
  id: 'me', firstName: 'Dana', birthdate: '1994-03-02', gender: 'woman', bio: 'Sunday hikes, too much soup.', seriousCommitment: true,
  location: { city: 'Toronto', latitude: 43.65, longitude: -79.38 }, interests: ['Hiking', 'Cooking', 'Reading'],
  lifestyle: { drinking: 'socially', smoking: 'never', exercise: 'regularly', kids: 'want', religion: 'Jewish', religionImportance: 'somewhat', diet: 'anything', schedule: 'early-bird' },
  looks: { heightCm: 168, bodyType: 'athletic' },
  preferences: { seeking: 'man', minAge: 27, maxAge: 40, maxDistanceKm: 50 },
};
const man = (id: string, extra: Partial<Profile> = {}): Profile => ({
  ...base, id, firstName: id.toUpperCase(), gender: 'man', birthdate: '1992-05-05', interests: ['Travel'],
  preferences: { seeking: 'woman', minAge: 25, maxAge: 40, maxDistanceKm: 50 }, ...extra,
});
const pool = [man('a', { interests: ['Hiking', 'Cooking'] }), man('b'), man('c', { interests: ['Reading'] })];

describe('the AI matchmaker', () => {
  it('describes people in words only: no photos, looks or ratings', () => {
    const card = personCard({ ...base, photos: ['data:image/jpeg;base64,xyz'] }, undefined, TODAY);
    expect(card).toMatchObject({ id: 'me', firstName: 'Dana', age: 32, city: 'Toronto' });
    expect(JSON.stringify(card)).not.toMatch(/xyz|168|athletic|elo/i);
    const prompt = matchPrompt(card, pool.map((p) => personCard(p, base, TODAY)));
    for (const p of pool) expect(prompt).toContain(`id ${p.id}`);
    expect(prompt).toMatch(/Do not judge or mention looks/);
  });

  it('only accepts a pick that is on the shortlist', () => {
    const cards = pool.map((p) => personCard(p, base, TODAY));
    expect(readPick({ id: 'b', why: '  You both   love travel. ' }, cards)).toEqual({ id: 'b', why: 'You both love travel.' });
    expect(readPick({ id: 'zzz', why: 'x' }, cards)).toBeNull();
    expect(readPick('nonsense', cards)).toBeNull();
  });

  it('matches whoever the AI picked, and keeps its reason', () => {
    const s = resolveDailyMatch(emptyMatchState(), base, pool, TODAY, undefined, { id: 'b', why: 'You both like a slow Sunday.' });
    expect(s.matchId).toBe('b');
    expect(s.why).toEqual({ b: 'You both like a slow Sunday.' });
  });

  it('falls back to the app’s own top pick when the AI picks someone not on the shortlist, or nobody', () => {
    expect(resolveDailyMatch(emptyMatchState(), base, pool, TODAY, undefined, { id: 'stranger' }).matchId).toBe('a');
    expect(resolveDailyMatch(emptyMatchState(), base, pool, TODAY, undefined, null).matchId).toBe('a');
  });

  it('only asks for a new match when one is due', () => {
    expect(needsNewMatch(emptyMatchState(), base, pool, TODAY)).toBe(true);
    const s = resolveDailyMatch(emptyMatchState(), base, pool, TODAY);
    expect(needsNewMatch(s, base, pool, TODAY)).toBe(false);
    expect(needsNewMatch(unmatch(s, TODAY), base, pool, TODAY)).toBe(false); // resting until tomorrow
    expect(needsNewMatch(unmatch(s, TODAY), base, pool, new Date(2026, 11, 5, 9, 0))).toBe(true);
  });

  it('shortlists only on who, age and distance', () => {
    const smoker = man('smoker', { lifestyle: { ...base.lifestyle, smoking: 'often', kids: 'dont-want' }, looks: { heightCm: 150, bodyType: 'slim' } });
    const far = man('far', { location: { city: 'Vancouver', latitude: 49.28, longitude: -123.12 } });
    const older = man('older', { birthdate: '1970-01-01' });
    const ids = findCandidates(base, [...pool, smoker, far, older], [], TODAY).candidates.map((c) => c.profile.id);
    expect(ids).toContain('smoker');
    expect(ids).not.toContain('far');
    expect(ids).not.toContain('older');
  });
});
