import { QUESTIONS } from '../src/lib/personality';
import { describe, expect, it } from '@jest/globals';
import { blankDraft, toProfile, validateStep, withSuggestedAgeRange, type Draft } from '../src/state/Draft';
import { listToSeeking, seekingLabel, seekingToList } from '../src/lib/types';

const TODAY = new Date(2026, 11, 4);

function complete(): Draft {
  const d = blankDraft();
  return {
    ...d,
    firstName: 'Dana',
    birthdate: '1994-03-02',
    gender: 'woman',
    seriousCommitment: true,
    photos: ['data:image/jpeg;base64,AAAA'],
    verified: true,
    location: { city: 'Toronto', latitude: 43.65, longitude: -79.38 },
    interests: ['Hiking', 'Cooking', 'Reading'],
    lifestyle: { drinking: 'socially', smoking: 'never', exercise: 'regularly', kids: 'want', religion: 'Jewish', religionImportance: 'somewhat', diet: 'anything', schedule: 'flexible' },
    personalityAnswers: Object.fromEntries(QUESTIONS.map((q) => [q.id, 4])),
    looks: { heightCm: 165, bodyType: 'slim' },
    preferences: { ...d.preferences, seeking: 'man' },
  };
}

describe('onboarding validation', () => {
  it('accepts a complete profile', () => {
    expect(toProfile(complete(), 'id1').firstName).toBe('Dana');
  });
  it('needs the personality test, and scores it into the profile', () => {
    expect(validateStep('personality', { ...complete(), personalityAnswers: {} })).toMatch(/every question/);
    expect(toProfile(complete(), 'id1').personality?.openness).toBeGreaterThanOrEqual(0);
  });
  it('rejects under-18s', () => {
    expect(validateStep('about', { ...complete(), birthdate: '2010-01-01' }, TODAY)).toMatch(/18/);
  });
  it('requires the serious-relationship pledge', () => {
    expect(validateStep('about', { ...complete(), seriousCommitment: false }, TODAY)).toMatch(/real connections/);
  });
  it('requires at least one photo', () => {
    expect(validateStep('photos', { ...complete(), photos: [] })).toMatch(/photo/);
  });
  it('needs the selfie check, unless the check was unavailable', () => {
    expect(validateStep('verify', { ...complete(), verified: false })).toMatch(/selfie/);
    expect(validateStep('verify', { ...complete(), verified: false, verifyLater: true })).toBeNull();
    expect(toProfile(complete(), 'id1').verified).toBe(true);
  });
  it('requires at least 3 interests', () => {
    expect(validateStep('interests', { ...complete(), interests: ['Hiking'] })).not.toBeNull();
  });
  it('requires every lifestyle answer', () => {
    expect(validateStep('lifestyle', { ...complete(), lifestyle: { drinking: 'never' } })).not.toBeNull();
  });
});

describe('age range suggestion', () => {
  it('centres the default range on the member', () => {
    const d = withSuggestedAgeRange({ ...blankDraft(), birthdate: '1971-01-01' }, TODAY); // 55
    expect(d.preferences.minAge).toBe(49);
    expect(d.preferences.maxAge).toBe(61);
  });
  it('keeps a range the member chose', () => {
    const base = blankDraft();
    const d = withSuggestedAgeRange({ ...base, birthdate: '1971-01-01', preferences: { ...base.preferences, minAge: 40, maxAge: 50 } }, TODAY);
    expect(d.preferences.minAge).toBe(40);
  });
});

describe('seeking both', () => {
  it('turns chips into a Seeking value and back', () => {
    expect(listToSeeking([])).toBeNull();
    expect(listToSeeking(['woman'])).toBe('woman');
    expect(listToSeeking(['man', 'woman'])).toBe('both');
    expect(seekingToList('both')).toEqual(['man', 'woman']);
    expect(seekingToList(null)).toEqual([]);
    expect(seekingLabel('both')).toBe('men and women');
  });
});
