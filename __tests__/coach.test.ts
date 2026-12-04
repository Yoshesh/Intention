import { describe, expect, it } from '@jest/globals';

import { sampleMember } from '../src/data/demoPool';
import { quickTips } from '../src/lib/profileTips';
import { tidyTips } from '../server/src/tips';
import { isChallengeId, toVerification } from '../server/src/verification';
import { CHALLENGES } from '../src/lib/verification';

const me = sampleMember().profile;

describe('quick profile tips', () => {
  it('flags a generic bio, missing photos and verification', () => {
    const t = quickTips({ ...me, bio: 'I love to laugh and travel', photos: [], verified: false });
    expect(t.tips.map((x) => x.area)).toEqual(expect.arrayContaining(['bio', 'photos', 'verification']));
    expect(t.tips.find((x) => x.area === 'bio')?.suggestion).toContain('love to laugh');
    expect(t.source).toBe('quick');
  });
  it('praises a complete, verified profile', () => {
    const bio = 'I teach grade four, bake terrible bread every Sunday, and I am hoping to build a home full of books and friends.';
    const t = quickTips({ ...me, bio, photos: ['a', 'b', 'c'], verified: true, interests: ['Hiking', 'Cooking', 'Reading', 'Travel', 'Coffee'] });
    expect(t.tips).toHaveLength(0);
    expect(t.strengths.length).toBeGreaterThan(0);
  });
  it('never returns more than five tips', () => {
    expect(quickTips({ ...me, bio: '', photos: [], verified: false, interests: Array(10).fill('x') }).tips.length).toBeLessThanOrEqual(5);
  });
});

describe('selfie verification verdicts', () => {
  const ok = { live_selfie: true, one_face_visible: true, challenge_done: true, same_person: true };
  it('verifies when every check passes', () => {
    expect(toVerification(ok, 'wave')).toEqual({ status: 'verified' });
  });
  it('fails on a photo of a screen, a missed gesture, or a different person', () => {
    expect(toVerification({ ...ok, live_selfie: false }, 'wave').status).toBe('failed');
    expect(toVerification({ ...ok, challenge_done: false }, 'peace').reason).toContain('peace sign');
    expect(toVerification({ ...ok, same_person: false }, 'wave').status).toBe('failed');
  });
  it('app and server agree on the gestures', () => {
    for (const c of CHALLENGES) expect(isChallengeId(c.id)).toBe(true);
    expect(isChallengeId('backflip')).toBe(false);
  });
});

describe('AI tips tidy-up', () => {
  it('caps tips and strengths and drops empty ones', () => {
    const tip = { area: 'bio' as const, title: 'T', suggestion: 'S', example: null };
    const t = tidyTips({ summary: ' Hi ', strengths: ['a', 'b', 'c', 'd', ' '], tips: [...Array(7).fill(tip), { ...tip, title: ' ' }] });
    expect(t.summary).toBe('Hi');
    expect(t.strengths).toHaveLength(3);
    expect(t.tips).toHaveLength(5);
  });
});
