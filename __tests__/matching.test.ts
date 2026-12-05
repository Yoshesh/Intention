import { describe, expect, it } from '@jest/globals';
import { emptyMatchState, resolveDailyMatch, unmatch } from '../src/lib/dailyMatch';
import { ageOn, compatibility, distanceKm, findDailyMatch, isMutualFit, rankCandidates } from '../src/lib/matching';
import type { Profile } from '../src/lib/types';

const TODAY = new Date(2026, 11, 4, 10, 0); // Dec 4 2026, 10:00 local

function person(id: string, over: Partial<Profile> = {}): Profile {
  return {
    id,
    firstName: id,
    birthdate: '1995-06-15', // 31
    gender: 'woman',
    bio: '',
    location: { city: 'Toronto', latitude: 43.65, longitude: -79.38 },
    interests: ['Hiking', 'Cooking', 'Reading'],
    lifestyle: {
      drinking: 'socially', smoking: 'never', exercise: 'regularly', kids: 'want',
      religion: 'Jewish', religionImportance: 'somewhat', diet: 'anything', schedule: 'flexible',
    },
    looks: { heightCm: 168, bodyType: 'athletic' },
    preferences: {
      seeking: 'man', minAge: 27, maxAge: 38, maxDistanceKm: 50, minHeightCm: 150, maxHeightCm: 210, bodyTypes: [],
      dealBreakers: { smoking: false, kidsMismatch: false, religionMismatch: false },
    },
    seriousCommitment: true,
    ...over,
  };
}
const man = (id: string, over: Partial<Profile> = {}) =>
  person(id, { gender: 'man', looks: { heightCm: 182, bodyType: 'athletic' }, ...over, preferences: { ...person('x').preferences, seeking: 'woman', ...(over.preferences ?? {}) } });

const me = person('me');

describe('basics', () => {
  it('computes age around birthdays', () => {
    expect(ageOn('1995-12-04', TODAY)).toBe(31);
    expect(ageOn('1995-12-05', TODAY)).toBe(30);
  });
  it('computes distance', () => {
    const toronto = { latitude: 43.6532, longitude: -79.3832 };
    const montreal = { latitude: 45.5019, longitude: -73.5674 };
    expect(distanceKm(toronto, montreal)).toBeGreaterThan(490);
    expect(distanceKm(toronto, montreal)).toBeLessThan(520);
  });
});

describe('isMutualFit', () => {
  it('matches a man and a woman who want each other', () => {
    expect(isMutualFit(me, man('a'), TODAY)).toBe(true);
  });
  it('requires both sides to be seeking each other', () => {
    expect(isMutualFit(me, person('b'), TODAY)).toBe(false);
  });
  it('requires a serious commitment from both', () => {
    expect(isMutualFit(me, man('c', { seriousCommitment: false }), TODAY)).toBe(false);
  });
  it('respects age range both ways', () => {
    expect(isMutualFit(me, man('d', { birthdate: '1980-01-01' }), TODAY)).toBe(false);
    expect(isMutualFit(me, man('e', { preferences: { minAge: 20, maxAge: 25 } as Profile['preferences'] }), TODAY)).toBe(false);
  });
  it('respects distance', () => {
    expect(isMutualFit(me, man('f', { location: { city: 'Montreal', latitude: 45.5, longitude: -73.57 } }), TODAY)).toBe(false);
  });
  it('respects looks preferences', () => {
    const picky = person('p', { preferences: { ...me.preferences, minHeightCm: 185, bodyTypes: ['muscular'] } });
    expect(isMutualFit(picky, man('g'), TODAY)).toBe(false);
    expect(isMutualFit(picky, man('h', { looks: { heightCm: 190, bodyType: 'muscular' } }), TODAY)).toBe(true);
  });
  it('enforces deal-breakers', () => {
    const strict = person('s', { preferences: { ...me.preferences, dealBreakers: { smoking: true, kidsMismatch: true, religionMismatch: true } } });
    const base = man('i').lifestyle;
    expect(isMutualFit(strict, man('i', { lifestyle: { ...base, smoking: 'often' } }), TODAY)).toBe(false);
    expect(isMutualFit(strict, man('j', { lifestyle: { ...base, kids: 'dont-want' } }), TODAY)).toBe(false);
    expect(isMutualFit(strict, man('k', { lifestyle: { ...base, religion: 'Catholic' } }), TODAY)).toBe(false);
    expect(isMutualFit(strict, man('l'), TODAY)).toBe(true);
  });
});

describe('ranking', () => {
  it('prefers shared interests and lifestyle', () => {
    const close = man('close');
    const far = man('far', { interests: ['Golf', 'Video games', 'Tech'], lifestyle: { ...me.lifestyle, drinking: 'often', exercise: 'never' } });
    expect(compatibility(me, close, TODAY)).toBeGreaterThan(compatibility(me, far, TODAY));
    expect(rankCandidates(me, [far, close], [], TODAY).map((r) => r.profile.id)).toEqual(['close', 'far']);
  });
  it('scores within 0..100', () => {
    const s = compatibility(me, man('a'), TODAY);
    expect(s).toBeGreaterThanOrEqual(0);
    expect(s).toBeLessThanOrEqual(100);
  });
});

describe('one match a day', () => {
  const pool = [man('a'), man('b', { interests: ['Golf'] }), man('c', { interests: ['Tech'] })];

  it('gives exactly one match per day and keeps it on re-check', () => {
    const s1 = resolveDailyMatch(emptyMatchState(), me, pool, TODAY);
    expect(s1.matchId).toBe('a');
    const again = resolveDailyMatch(s1, me, pool, new Date(2026, 11, 4, 22, 0));
    expect(again).toBe(s1);
  });

  it('unmatch ends matches for the rest of the day', () => {
    const s1 = resolveDailyMatch(emptyMatchState(), me, pool, TODAY);
    const s2 = unmatch(s1, TODAY);
    expect(s2.matchId).toBeNull();
    expect(s2.unmatchedToday).toBe(true);
    const later = resolveDailyMatch(s2, me, pool, new Date(2026, 11, 4, 23, 59));
    expect(later.matchId).toBeNull();
  });

  it('delivers a new, never-seen match the next day', () => {
    const s2 = unmatch(resolveDailyMatch(emptyMatchState(), me, pool, TODAY), TODAY);
    const tomorrow = resolveDailyMatch(s2, me, pool, new Date(2026, 11, 5, 8, 0));
    expect(tomorrow.matchId).toBe('b');
    expect(tomorrow.history).toEqual(['a', 'b']);
  });

  it('remembers who was turned down so they stay hidden and never come back', () => {
    const s2 = unmatch(resolveDailyMatch(emptyMatchState(), me, pool, TODAY), TODAY);
    expect(s2.passed).toEqual(['a']);
    let s = s2;
    for (let day = 5; day < 12; day++) {
      s = resolveDailyMatch(s, me, pool, new Date(2026, 11, day, 9, 0));
      expect(s.matchId).not.toBe('a');
      if (s.matchId) s = unmatch(s, new Date(2026, 11, day, 10, 0));
    }
    expect(s.passed).toEqual(['a', 'b', 'c']);
  });

  it('replaces a saved match that is far outside the age range, without counting it as an unmatch', () => {
    const tooOld = man('old', { birthdate: '1968-01-01' }); // 58
    const saved = { ...emptyMatchState(), day: '2026-12-04', matchId: 'old', history: ['old'] };
    const fixed = resolveDailyMatch(saved, me, [tooOld, ...pool], new Date(2026, 11, 4, 12, 0));
    expect(fixed.matchId).toBe('a');
    expect(fixed.unmatchedToday).toBe(false);
    expect(fixed.passed).toContain('old');
  });

  it('keeps an ongoing match across days', () => {
    const s1 = resolveDailyMatch(emptyMatchState(), me, pool, TODAY);
    const next = resolveDailyMatch(s1, me, pool, new Date(2026, 11, 6, 9, 0));
    expect(next.matchId).toBe('a');
  });

  it('deletes the conversation on unmatch', () => {
    const s1 = resolveDailyMatch(emptyMatchState(), me, pool, TODAY);
    const withChat = { ...s1, conversations: { a: [{ id: '1', fromMe: true, text: 'hi', sentAt: '' }] } };
    expect(unmatch(withChat, TODAY).conversations).toEqual({});
  });

  it('keeps looking the same day when nobody was available earlier', () => {
    const s1 = resolveDailyMatch(emptyMatchState(), me, [], TODAY);
    expect(s1.matchId).toBeNull();
    const s2 = resolveDailyMatch(s1, me, pool, new Date(2026, 11, 4, 18, 0));
    expect(s2.matchId).toBe('a');
  });
});

describe('always a match when anyone compatible exists', () => {
  it('prefers a full two-way fit', () => {
    const pick = findDailyMatch(me, [man('far', { location: { city: 'Montreal', latitude: 45.5, longitude: -73.57 } }), man('fit')], [], TODAY);
    expect(pick?.profile.id).toBe('fit');
    expect(pick?.relaxed).toBe(false);
  });
  it('falls back to the closest person outside soft preferences', () => {
    const far = man('far', { location: { city: 'Montreal', latitude: 45.5, longitude: -73.57 }, looks: { heightCm: 160, bodyType: 'average' } });
    const pick = findDailyMatch(me, [far], [], TODAY);
    expect(pick?.profile.id).toBe('far');
    expect(pick?.relaxed).toBe(true);
  });
  it('picks the nearest when falling back', () => {
    const montreal = man('mtl', { location: { city: 'Montreal', latitude: 45.5, longitude: -73.57 } });
    const vancouver = man('van', { location: { city: 'Vancouver', latitude: 49.28, longitude: -123.12 } });
    expect(findDailyMatch(me, [vancouver, montreal], [], TODAY)?.profile.id).toBe('mtl');
  });
  it('stretches the age range by at most 3 years, and only when nobody fits it', () => {
    const older = man('older', { birthdate: '1980-01-01' }); // 46, well outside 27–38
    const younger = man('younger', { birthdate: '2004-01-01' }); // 22
    expect(findDailyMatch(me, [older, younger], [], TODAY)).toBeNull();
    const fortyOne = man('41', { birthdate: '1985-01-01' }); // 3 over
    const fortyTwo = man('42', { birthdate: '1984-01-01' }); // 4 over
    expect(findDailyMatch(me, [fortyTwo], [], TODAY)).toBeNull();
    expect(findDailyMatch(me, [fortyTwo, fortyOne], [], TODAY)).toMatchObject({ profile: { id: '41' }, relaxed: true });
    // Someone inside the range wins over a stretch, even if they live a bit further away (Hamilton)…
    const inRangeNearish = man('ham', { location: { city: 'Hamilton', latitude: 43.26, longitude: -79.87 } });
    expect(findDailyMatch(me, [fortyOne, inRangeNearish], [], TODAY)?.profile.id).toBe('ham');
    // …but a nearby person 3 years over beats someone in range at ten times the distance (Montreal).
    const inRangeFar = man('mtl', { location: { city: 'Montreal', latitude: 45.5, longitude: -73.57 } });
    expect(findDailyMatch(me, [fortyOne, inRangeFar], [], TODAY)?.profile.id).toBe('41');
  });
  it('never matches a 20-year-old looking for 18–20 with someone in their fifties', () => {
    const young = { ...me, birthdate: '2006-01-01', preferences: { ...me.preferences, minAge: 18, maxAge: 20 } };
    const theirPrefs = { ...me.preferences, seeking: 'woman' as const, minAge: 18, maxAge: 99 };
    const fiftyEight = man('58', { birthdate: '1968-01-01', preferences: theirPrefs });
    const twentyFour = man('24', { birthdate: '2002-06-01', preferences: theirPrefs });
    const twentyThree = man('23', { birthdate: '2003-06-01', preferences: theirPrefs });
    expect(findDailyMatch(young, [fiftyEight, twentyFour], [], TODAY)).toBeNull();
    expect(findDailyMatch(young, [fiftyEight, twentyFour, twentyThree], [], TODAY)?.profile.id).toBe('23');
  });
  it('never relaxes gender, the pledge or deal-breakers', () => {
    const strict = person('s', { preferences: { ...me.preferences, dealBreakers: { smoking: true, kidsMismatch: false, religionMismatch: false } } });
    expect(findDailyMatch(strict, [person('w')], [], TODAY)).toBeNull(); // a woman, but strict seeks men
    expect(findDailyMatch(strict, [man('np', { seriousCommitment: false })], [], TODAY)).toBeNull();
    expect(findDailyMatch(strict, [man('smk', { lifestyle: { ...me.lifestyle, smoking: 'often' } })], [], TODAY)).toBeNull();
    expect(findDailyMatch(strict, [man('x', { preferences: { ...me.preferences, seeking: 'man' } })], [], TODAY)).toBeNull(); // he seeks men
  });
  it('never repeats someone already shown', () => {
    expect(findDailyMatch(me, [man('a')], ['a'], TODAY)).toBeNull();
  });
});
