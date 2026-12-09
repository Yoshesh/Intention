import { describe, expect, it } from '@jest/globals';

import { compatibility } from '../src/lib/matching';
import { isComplete, personalityFit, QUESTIONS, scorePersonality, traitWords, type Answers } from '../src/lib/personality';
import { sampleMember } from '../src/data/demoPool';

const all = (v: number): Answers => Object.fromEntries(QUESTIONS.map((q) => [q.id, v]));

describe('the OCEAN test', () => {
  it('has four questions for each of the five traits', () => {
    expect(QUESTIONS).toHaveLength(20);
    for (const t of ['openness', 'conscientiousness', 'extraversion', 'agreeableness', 'neuroticism']) {
      expect(QUESTIONS.filter((q) => q.trait === t)).toHaveLength(4);
    }
  });

  it('needs every question answered', () => {
    const some = all(3);
    delete some.o4;
    expect(isComplete(some)).toBe(false);
    expect(() => scorePersonality(some)).toThrow();
  });

  it('scores the middle answer as 50 and reverses the reversed questions', () => {
    expect(scorePersonality(all(3))).toEqual({ openness: 50, conscientiousness: 50, extraversion: 50, agreeableness: 50, neuroticism: 50 });
    // "Just like me" on every extraversion statement: the two reversed ones pull it back to the middle.
    const outgoing = { ...all(3), e1: 5, e3: 5, e2: 1, e4: 1 };
    expect(scorePersonality(outgoing).extraversion).toBe(100);
    expect(scorePersonality({ ...all(3), e1: 1, e3: 1, e2: 5, e4: 5 }).extraversion).toBe(0);
  });

  it('describes only clear traits, strongest first', () => {
    expect(traitWords({ openness: 50, conscientiousness: 55, extraversion: 52, agreeableness: 48, neuroticism: 50 })).toEqual([]);
    expect(traitWords({ openness: 90, conscientiousness: 50, extraversion: 20, agreeableness: 70, neuroticism: 10 })).toEqual(['Curious', 'Calm', 'Reserved']);
  });

  it('fits alike, warm and steady people best', () => {
    const steady = { openness: 70, conscientiousness: 75, extraversion: 60, agreeableness: 80, neuroticism: 20 };
    const opposite = { openness: 10, conscientiousness: 20, extraversion: 5, agreeableness: 25, neuroticism: 90 };
    expect(personalityFit(steady, steady)).toBeGreaterThan(personalityFit(steady, opposite));
  });

  it('counts toward compatibility only when both took it', () => {
    const me = sampleMember().profile;
    const them = { ...me, id: 'them' };
    const today = new Date('2026-06-01');
    const without = compatibility(me, them, today);
    const good = { openness: 60, conscientiousness: 80, extraversion: 55, agreeableness: 85, neuroticism: 15 };
    expect(compatibility({ ...me, personality: good }, them, today)).toBe(without);
    expect(compatibility({ ...me, personality: good }, { ...them, personality: good }, today)).not.toBe(without);
  });
});
