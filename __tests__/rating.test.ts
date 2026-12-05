import { describe, expect, it } from '@jest/globals';

import { toResult } from '../server/src/assessment';
import { rateMatchEnding } from '../src/lib/dailyMatch';
import { findDailyMatch } from '../src/lib/matching';
import { applyOutcome, DEFAULT_ELO, defaultRating, expectedScore, seedRating, type Rating } from '../src/lib/rating';
import type { Profile } from '../src/lib/types';

const TODAY = new Date(2026, 11, 4, 10, 0);

function person(id: string, gender: 'man' | 'woman', seeking: 'man' | 'woman'): Profile {
  return {
    id, firstName: id, birthdate: '1995-06-15', gender, bio: '',
    location: { city: 'Toronto', latitude: 43.65, longitude: -79.38 },
    interests: ['Hiking', 'Cooking', 'Reading'],
    lifestyle: { drinking: 'socially', smoking: 'never', exercise: 'regularly', kids: 'want', religion: 'Other', religionImportance: 'somewhat', diet: 'anything', schedule: 'flexible' },
    looks: { heightCm: 175, bodyType: 'athletic' },
    preferences: { seeking, minAge: 25, maxAge: 40, maxDistanceKm: 50, minHeightCm: 140, maxHeightCm: 220, bodyTypes: [], dealBreakers: { smoking: false, kidsMismatch: false, religionMismatch: false } },
    seriousCommitment: true,
  };
}

describe('hidden rating', () => {
  it('seeds from the photo score: average photo → average rating', () => {
    expect(seedRating(5.5).elo).toBe(DEFAULT_ELO);
    expect(seedRating(10).elo).toBe(1900);
    expect(seedRating(1).elo).toBe(1100);
    expect(seedRating(null)).toEqual(defaultRating());
  });

  it('behaves like chess Elo: equal players split, upsets move more', () => {
    expect(expectedScore(1500, 1500)).toBeCloseTo(0.5);
    const [a, b] = applyOutcome(defaultRating(), defaultRating(), 'a-wins');
    expect(a.elo).toBe(1520);
    expect(b.elo).toBe(1480);
    const strong: Rating = { elo: 1800, games: 20, seed: 'photo' };
    const weak: Rating = { elo: 1400, games: 20, seed: 'photo' };
    const [s1] = applyOutcome(strong, weak, 'a-wins');
    const [s2] = applyOutcome(strong, weak, 'b-wins');
    expect(s1.elo - strong.elo).toBeLessThan(strong.elo - s2.elo); // expected win gains little, upset costs a lot
  });

  it('moves less once established', () => {
    const [newA] = applyOutcome({ elo: 1500, games: 0, seed: 'default' }, defaultRating(), 'a-wins');
    const [oldA] = applyOutcome({ elo: 1500, games: 30, seed: 'default' }, defaultRating(), 'a-wins');
    expect(newA.elo - 1500).toBeGreaterThan(oldA.elo - 1500);
  });

  it('unmatching wins the game; a real conversation is a draw', () => {
    const [me, them] = rateMatchEnding(defaultRating(), defaultRating(), true, 2);
    expect(me.elo).toBeGreaterThan(DEFAULT_ELO);
    expect(them.elo).toBeLessThan(DEFAULT_ELO);
    const [me2, them2] = rateMatchEnding(defaultRating(), defaultRating(), true, 40);
    expect(me2.elo).toBe(DEFAULT_ELO);
    expect(them2.elo).toBe(DEFAULT_ELO);
  });
});

describe('matching by similar rating', () => {
  const me = person('me', 'woman', 'man');
  const near = person('near', 'man', 'woman');
  const far = person('far', 'man', 'woman');
  const ratings: Record<string, Rating> = {
    me: { elo: 1700, games: 20, seed: 'photo' },
    near: { elo: 1680, games: 20, seed: 'photo' },
    far: { elo: 1200, games: 20, seed: 'photo' },
  };
  const ratingOf = (id: string) => ratings[id];

  it('prefers someone with a similar rating', () => {
    expect(findDailyMatch(me, [far, near], [], TODAY, ratingOf)?.profile.id).toBe('near');
  });

  it('still gives a match when nobody is close in rating', () => {
    expect(findDailyMatch(me, [far], [], TODAY, ratingOf)?.profile.id).toBe('far');
  });

  it('works with no ratings at all (everyone default)', () => {
    expect(findDailyMatch(me, [far, near], [], TODAY)?.profile).toBeTruthy();
  });
});

describe('photo verdicts', () => {
  const ok = { real_photograph: true, person_count: 1, face_clearly_visible: true, appears_minor: false, appropriate: true, published_image: false, same_person_as_others: 'yes' as const, duplicate_of_other: false, looks_score: 6.27 };
  it('accepts a good photo and keeps the score hidden-side', () => {
    expect(toResult(ok)).toEqual({ accepted: true, score: 6.3 });
  });
  it('clamps scores into 1–10', () => {
    expect(toResult({ ...ok, looks_score: 14 }).score).toBe(10);
  });
  it('rejects minors, group photos, no face, inappropriate', () => {
    expect(toResult({ ...ok, appears_minor: true })).toMatchObject({ accepted: false, score: null });
    expect(toResult({ ...ok, person_count: 2 }).accepted).toBe(false);
    expect(toResult({ ...ok, face_clearly_visible: false }).accepted).toBe(false);
    expect(toResult({ ...ok, appropriate: false }).accepted).toBe(false);
  });
  it('rejects drawings, AI images and pictures of someone else', () => {
    expect(toResult({ ...ok, real_photograph: false })).toMatchObject({ accepted: false, score: null });
  });
});
