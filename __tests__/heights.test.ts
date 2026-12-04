import { describe, expect, it } from '@jest/globals';
import { countryOf, suggestedHeightRange, WORLD_AVERAGE } from '../src/lib/heights';
import { blankDraft, draftFromProfile, withSuggestedHeightRange } from '../src/state/Draft';
import { CITIES } from '../src/lib/options';

const toronto = CITIES[0];

describe('height suggestions', () => {
  it('finds the country from the phone, or from the nearest big city', () => {
    expect(countryOf({ ...toronto, country: 'ca' })).toBe('CA');
    expect(countryOf(toronto)).toBe('CA');
    expect(countryOf({ city: 'Amsterdam', latitude: 52.37, longitude: 4.9 })).toBe('NL');
    expect(countryOf({ city: 'Mid-Pacific', latitude: 0, longitude: -150 })).toBeNull();
  });

  it('centres the range on the average height of who they are looking for', () => {
    expect(suggestedHeightRange('man', toronto)).toMatchObject({ minHeightCm: 169, maxHeightCm: 187, average: 178, where: 'Canada' });
    expect(suggestedHeightRange('woman', toronto)).toMatchObject({ minHeightCm: 155, maxHeightCm: 173, average: 164 });
    expect(suggestedHeightRange('man', null)).toMatchObject({ average: WORLD_AVERAGE.man, where: null });
  });

  it('suggests a range until the member picks their own', () => {
    const d = { ...blankDraft(), location: toronto, preferences: { ...blankDraft().preferences, seeking: 'man' as const } };
    expect(withSuggestedHeightRange(d).preferences).toMatchObject({ minHeightCm: 169, maxHeightCm: 187 });
    const chosen = { ...d, heightRangeChosen: true };
    expect(withSuggestedHeightRange(chosen)).toBe(chosen);
  });

  it('keeps a range a member already saved, but replaces the old 150–200 default', () => {
    const base = { ...withSuggestedHeightRange({ ...blankDraft(), location: toronto, preferences: { ...blankDraft().preferences, seeking: 'woman' as const } }) };
    const profile = (min: number, max: number) => ({
      id: 'me', firstName: 'Sam', birthdate: '1990-01-01', gender: 'man' as const, bio: '', seriousCommitment: true,
      location: toronto, interests: [], lifestyle: {} as never, looks: { heightCm: 180, bodyType: 'average' as never },
      preferences: { ...base.preferences, seeking: 'woman' as const, minHeightCm: min, maxHeightCm: max },
    });
    expect(draftFromProfile(profile(160, 170)).heightRangeChosen).toBe(true);
    expect(draftFromProfile(profile(150, 200)).heightRangeChosen).toBe(false);
  });
});
