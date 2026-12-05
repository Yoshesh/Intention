import { describe, expect, it } from '@jest/globals';

import { toResult } from '../server/src/assessment';
import { toVerification } from '../server/src/verification';
import { photoVerdict, selfieVerdict } from '../src/lib/aiPrompts';
import { CHALLENGES } from '../src/lib/verification';

/** Every true/false combination of the given keys. */
function combos<K extends string>(keys: K[]): Record<K, boolean>[] {
  return Array.from({ length: 2 ** keys.length }, (_, n) => Object.fromEntries(keys.map((k, i) => [k, !!(n & (1 << i))])) as Record<K, boolean>);
}

describe('the web preview reaches the same verdicts as the server', () => {
  it('for profile photos', () => {
    for (const a of combos(['real_photograph', 'single_person', 'face_clearly_visible', 'appears_minor', 'appropriate'])) {
      expect(photoVerdict({ ...a, looks_score: 6.27 })).toEqual(toResult({ ...a, looks_score: 6.27 }));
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
    const fine = { real_photograph: true, single_person: true, face_clearly_visible: true, appears_minor: false, appropriate: true, looks_score: 6 };
    expect(photoVerdict(fine)).toEqual({ accepted: true, score: 6 });
    expect(photoVerdict({ ...fine, real_photograph: 'true', appears_minor: 'false' } as never)).toEqual({ accepted: true, score: 6 });
    // A missing age answer is not a reason to turn someone away.
    const { appears_minor: _, ...noAge } = fine;
    expect(photoVerdict(noAge as never).accepted).toBe(true);
  });
  it('turns away a photo that clearly shows a minor', () => {
    const kid = { real_photograph: true, single_person: true, face_clearly_visible: true, appears_minor: true, appropriate: true, looks_score: 5 };
    expect(photoVerdict(kid)).toMatchObject({ accepted: false, reason: expect.stringMatching(/adults only/) });
  });
  it('turns a mountain photo away', () => {
    const mountain = { real_photograph: false, single_person: false, face_clearly_visible: false, appears_minor: false, appropriate: true, looks_score: 1 };
    expect(photoVerdict(mountain)).toMatchObject({ accepted: false, score: null });
    expect(photoVerdict(mountain).reason).toMatch(/real photo of you/);
  });
});
