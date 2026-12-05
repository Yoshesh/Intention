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
    const keys = ['real_photograph', 'face_visible', 'appears_minor', 'appropriate', 'published_image', 'duplicate_of_other'] as const;
    for (const a of combos([...keys])) {
      for (const person_count of [0, 1, 2]) {
        for (const same_person_as_others of ['yes', 'unsure', 'clearly_not'] as const) {
          for (const others of [false, true]) {
            for (const main of [false, true]) {
              const answer = { ...a, person_count, same_person_as_others, looks_score: 6.27 };
              expect(photoVerdict(answer, others, main)).toEqual(toResult(answer, others, main));
            }
          }
        }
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
    const fine = { real_photograph: true, person_count: 1, face_visible: true, appears_minor: false, appropriate: true, published_image: false, same_person_as_others: 'yes' as const, duplicate_of_other: false, looks_score: 6 };
    expect(photoVerdict(fine)).toEqual({ accepted: true, score: 6 });
    expect(photoVerdict({ ...fine, real_photograph: 'true', appears_minor: 'false' } as never)).toEqual({ accepted: true, score: 6 });
    // A missing age answer is not a reason to turn someone away.
    const { appears_minor: _, ...noAge } = fine;
    expect(photoVerdict(noAge as never).accepted).toBe(true);
  });
  it('accepts a full-body shot without a visible face, except as the main photo', () => {
    const body = { real_photograph: true, person_count: 1, face_visible: false, appears_minor: false, appropriate: true, published_image: false, same_person_as_others: 'unsure' as const, duplicate_of_other: false, looks_score: 6 };
    expect(photoVerdict(body, true).accepted).toBe(true);
    expect(photoVerdict(body, false)).toMatchObject({ accepted: false, reason: expect.stringMatching(/main photo/) });
    // Swapping in a new main photo while other photos are already up still needs a face.
    expect(photoVerdict(body, true, true)).toMatchObject({ accepted: false, reason: expect.stringMatching(/main photo/) });
  });
  it('turns away a photo that clearly shows a minor', () => {
    const kid = { real_photograph: true, person_count: 1, face_visible: true, appears_minor: true, appropriate: true, published_image: false, same_person_as_others: 'yes' as const, duplicate_of_other: false, looks_score: 5 };
    expect(photoVerdict(kid)).toMatchObject({ accepted: false, reason: expect.stringMatching(/adults only/) });
  });
  it('turns away a press or red-carpet photo of a famous person', () => {
    const press = { real_photograph: true, person_count: 1, face_visible: true, appears_minor: false, appropriate: true, published_image: true, same_person_as_others: 'yes' as const, duplicate_of_other: false, looks_score: 7 };
    expect(photoVerdict(press)).toMatchObject({ accepted: false, reason: expect.stringMatching(/from the internet/) });
  });
  it('turns away a photo of someone other than the person in their other photos', () => {
    const other = { real_photograph: true, person_count: 1, face_visible: true, appears_minor: false, appropriate: true, published_image: false, same_person_as_others: 'clearly_not' as const, duplicate_of_other: false, looks_score: 6 };
    expect(photoVerdict(other, true)).toMatchObject({ accepted: false, reason: expect.stringMatching(/different person/) });
    // The first photo has nothing to be compared with.
    expect(photoVerdict(other, false).accepted).toBe(true);
    // "Unsure" (two quite different photos of the same person) is fine, and so is an unclear answer.
    expect(photoVerdict({ ...other, same_person_as_others: 'unsure' }, true).accepted).toBe(true);
    expect(photoVerdict({ ...other, same_person_as_others: false } as never, true).accepted).toBe(true);
    const { same_person_as_others: _, ...unclear } = other;
    expect(photoVerdict(unclear as never, true).accepted).toBe(true);
  });
  it('treats a photo found on many web pages as not theirs', () => {
    expect(isFoundOnline({ fullMatches: 0, pages: 0 })).toBe(false);
    expect(isFoundOnline({ fullMatches: 1, pages: 2 })).toBe(false); // e.g. their own public social profiles
    expect(isFoundOnline({ fullMatches: 12, pages: 40 })).toBe(true);
  });
  it('turns a mountain photo away', () => {
    const mountain = { real_photograph: false, person_count: 0, face_visible: false, appears_minor: false, appropriate: true, published_image: false, same_person_as_others: 'yes' as const, duplicate_of_other: false, looks_score: 1 };
    expect(photoVerdict(mountain)).toMatchObject({ accepted: false, score: null });
    expect(photoVerdict(mountain).reason).toMatch(/real photo of you/);
    // Even when Claude calls it a genuine photo, nobody in it means it can't be used.
    expect(photoVerdict({ ...mountain, real_photograph: true }).reason).toMatch(/couldn’t see anyone/);
  });
  it('says "nobody in it", not "other people", for a campfire', () => {
    const campfire = { real_photograph: true, person_count: 0, face_visible: false, appears_minor: false, appropriate: true, published_image: false, same_person_as_others: 'yes' as const, duplicate_of_other: false, looks_score: 2 };
    expect(photoVerdict(campfire).reason).toMatch(/couldn’t see anyone/);
    expect(photoVerdict({ ...campfire, person_count: 3, face_visible: true }).reason).toMatch(/without other people/);
  });
  it('turns away the same photo added twice', () => {
    const again = { real_photograph: true, person_count: 1, face_visible: true, appears_minor: false, appropriate: true, published_image: false, same_person_as_others: 'yes' as const, duplicate_of_other: true, looks_score: 6 };
    expect(photoVerdict(again, true).reason).toMatch(/already added this photo/);
    expect(photoVerdict(again, false).accepted).toBe(true);
  });
});
