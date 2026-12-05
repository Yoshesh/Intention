import { describe, expect, it } from '@jest/globals';

import { toResult } from '../server/src/assessment';
import { toVerification } from '../server/src/verification';
import { isFoundOnline } from '../server/src/webSearch';
import { photoVerdict, selfieVerdict } from '../src/lib/aiPrompts';
import { CHALLENGES } from '../src/lib/verification';

/** Every true/false combination of the given keys. */
function combos<K extends string>(keys: K[]): Record<K, boolean>[] {
  return Array.from({ length: 2 ** keys.length }, (_, n) => Object.fromEntries(keys.map((k, i) => [k, !!(n & (1 << i))])) as Record<K, boolean>);
}

describe('the web preview reaches the same verdicts as the server', () => {
  it('for profile photos', () => {
    const keys = ['real_photograph', 'single_person', 'face_clearly_visible', 'appears_minor', 'appropriate', 'published_image', 'same_person_as_others'] as const;
    for (const a of combos([...keys])) {
      for (const others of [false, true]) {
        expect(photoVerdict({ ...a, looks_score: 6.27 }, others)).toEqual(toResult({ ...a, looks_score: 6.27 }, others));
      }
    }
  });
  it('for verification selfies, with every gesture', () => {
    for (const c of CHALLENGES) {
      for (const a of combos(['live_selfie', 'one_face_visible', 'challenge_done', 'same_person'])) {
        expect(selfieVerdict(a, c)).toEqual(toVerification(a, c.id));
      }
    }
  });
  it('accepts an ordinary adult photo, even when the answers come back as text', () => {
    const fine = { real_photograph: true, single_person: true, face_clearly_visible: true, appears_minor: false, appropriate: true, published_image: false, same_person_as_others: true, looks_score: 6 };
    expect(photoVerdict(fine)).toEqual({ accepted: true, score: 6 });
    expect(photoVerdict({ ...fine, real_photograph: 'true', appears_minor: 'false' } as never)).toEqual({ accepted: true, score: 6 });
    // A missing age answer is not a reason to turn someone away.
    const { appears_minor: _, ...noAge } = fine;
    expect(photoVerdict(noAge as never).accepted).toBe(true);
  });
  it('turns away a photo that clearly shows a minor', () => {
    const kid = { real_photograph: true, single_person: true, face_clearly_visible: true, appears_minor: true, appropriate: true, published_image: false, same_person_as_others: true, looks_score: 5 };
    expect(photoVerdict(kid)).toMatchObject({ accepted: false, reason: expect.stringMatching(/adults only/) });
  });
  it('turns away a press or red-carpet photo of a famous person', () => {
    const press = { real_photograph: true, single_person: true, face_clearly_visible: true, appears_minor: false, appropriate: true, published_image: true, same_person_as_others: true, looks_score: 7 };
    expect(photoVerdict(press)).toMatchObject({ accepted: false, reason: expect.stringMatching(/from the internet/) });
  });
  it('turns away a photo of someone other than the person in their other photos', () => {
    const other = { real_photograph: true, single_person: true, face_clearly_visible: true, appears_minor: false, appropriate: true, published_image: false, same_person_as_others: false, looks_score: 6 };
    expect(photoVerdict(other, true)).toMatchObject({ accepted: false, reason: expect.stringMatching(/different person/) });
    // The first photo has nothing to be compared with.
    expect(photoVerdict(other, false).accepted).toBe(true);
    // An unclear answer doesn't block a real member.
    const { same_person_as_others: _, ...unclear } = other;
    expect(photoVerdict(unclear as never, true).accepted).toBe(true);
  });
  it('treats a photo found on many web pages as not theirs', () => {
    expect(isFoundOnline({ fullMatches: 0, pages: 0 })).toBe(false);
    expect(isFoundOnline({ fullMatches: 1, pages: 2 })).toBe(false); // e.g. their own public social profiles
    expect(isFoundOnline({ fullMatches: 12, pages: 40 })).toBe(true);
  });
  it('turns a mountain photo away', () => {
    const mountain = { real_photograph: false, single_person: false, face_clearly_visible: false, appears_minor: false, appropriate: true, published_image: false, same_person_as_others: true, looks_score: 1 };
    expect(photoVerdict(mountain)).toMatchObject({ accepted: false, score: null });
    expect(photoVerdict(mountain).reason).toMatch(/real photo of you/);
  });
});
