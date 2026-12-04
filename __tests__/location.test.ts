import { describe, expect, it, jest } from '@jest/globals';

jest.mock('expo-location', () => ({}));

import { coarse, hasMovedEnough, nearestCityName } from '../src/lib/locationTracker';
import { demoMembersNear, demoRating } from '../src/data/demoPool';
import { findDailyMatch } from '../src/lib/matching';
import { sampleMember } from '../src/data/demoPool';

const toronto = { city: 'Toronto', latitude: 43.6532, longitude: -79.3832 };

describe('location tracker', () => {
  it('rounds positions to about 1 km', () => {
    expect(coarse(43.65321)).toBe(43.65);
    expect(coarse(-79.38789)).toBe(-79.39);
  });
  it('ignores GPS jitter but notices a real move', () => {
    expect(hasMovedEnough(toronto, { ...toronto, latitude: 43.66 })).toBe(false);
    expect(hasMovedEnough(toronto, { city: 'Montreal', latitude: 45.5, longitude: -73.57 })).toBe(true);
    expect(hasMovedEnough(null, toronto)).toBe(true);
  });
  it('names the nearest city, or says "Near you" in the middle of nowhere', () => {
    expect(nearestCityName(43.7, -79.4)).toBe('Toronto');
    expect(nearestCityName(0, 0)).toBe('Near you');
  });
});

describe('demo members near a real location', () => {
  it('adds no one near a demo city', () => {
    expect(demoMembersNear(toronto)).toHaveLength(0);
  });
  it('places people around someone far from every demo city, so they still get a match', () => {
    const halifax = { city: 'Halifax', latitude: 44.65, longitude: -63.57 };
    const near = demoMembersNear(halifax);
    expect(near.length).toBeGreaterThan(0);
    expect(near.every((p) => p.location.city === 'Halifax')).toBe(true);
    expect(demoMembersNear(halifax).map((p) => p.id)).toEqual(near.map((p) => p.id)); // stable
    const me = { ...sampleMember().profile, location: halifax };
    expect(findDailyMatch(me, near, [], new Date(), demoRating)).not.toBeNull();
  });
});
