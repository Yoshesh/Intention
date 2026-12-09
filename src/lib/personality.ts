/**
 * The OCEAN ("Big Five") personality test used in profile creation: the Mini-IPIP, a 20-question
 * short form with four questions per trait (Donnellan, Oswald, Baird & Lucas, 2006). Its items come
 * from the International Personality Item Pool, which is in the public domain.
 *
 * Answers run 1 (very inaccurate) to 5 (very accurate). Each trait is scored 0–100.
 * Neuroticism is shown to members the other way round, as "emotional steadiness", which says the
 * same thing more kindly.
 */

export type Trait = 'openness' | 'conscientiousness' | 'extraversion' | 'agreeableness' | 'neuroticism';

export const TRAITS: readonly Trait[] = ['openness', 'conscientiousness', 'extraversion', 'agreeableness', 'neuroticism'];

/** Five scores, 0–100. */
export type Personality = Record<Trait, number>;

export interface Question {
  id: string;
  /** Finishes "I…" in the app; the original items are written this way. */
  text: string;
  trait: Trait;
  /** Agreeing means *less* of the trait. */
  reversed: boolean;
}

/** In the Mini-IPIP's own order, which mixes the traits up. */
export const QUESTIONS: readonly Question[] = [
  { id: 'e1', text: 'Am the life of the party.', trait: 'extraversion', reversed: false },
  { id: 'a1', text: "Sympathize with others' feelings.", trait: 'agreeableness', reversed: false },
  { id: 'c1', text: 'Get chores done right away.', trait: 'conscientiousness', reversed: false },
  { id: 'n1', text: 'Have frequent mood swings.', trait: 'neuroticism', reversed: false },
  { id: 'o1', text: 'Have a vivid imagination.', trait: 'openness', reversed: false },
  { id: 'e2', text: "Don't talk a lot.", trait: 'extraversion', reversed: true },
  { id: 'a2', text: "Am not interested in other people's problems.", trait: 'agreeableness', reversed: true },
  { id: 'c2', text: 'Often forget to put things back in their proper place.', trait: 'conscientiousness', reversed: true },
  { id: 'n2', text: 'Am relaxed most of the time.', trait: 'neuroticism', reversed: true },
  { id: 'o2', text: 'Am not interested in abstract ideas.', trait: 'openness', reversed: true },
  { id: 'e3', text: 'Talk to a lot of different people at parties.', trait: 'extraversion', reversed: false },
  { id: 'a3', text: "Feel others' emotions.", trait: 'agreeableness', reversed: false },
  { id: 'c3', text: 'Like order.', trait: 'conscientiousness', reversed: false },
  { id: 'n3', text: 'Get upset easily.', trait: 'neuroticism', reversed: false },
  { id: 'o3', text: 'Have difficulty understanding abstract ideas.', trait: 'openness', reversed: true },
  { id: 'e4', text: 'Keep in the background.', trait: 'extraversion', reversed: true },
  { id: 'a4', text: 'Am not really interested in others.', trait: 'agreeableness', reversed: true },
  { id: 'c4', text: 'Make a mess of things.', trait: 'conscientiousness', reversed: true },
  { id: 'n4', text: 'Seldom feel blue.', trait: 'neuroticism', reversed: true },
  { id: 'o4', text: 'Do not have a good imagination.', trait: 'openness', reversed: true },
];

export const ANSWER_LABELS = ['Very inaccurate', 'Inaccurate', 'Neither', 'Accurate', 'Very accurate'] as const;

/** question id → answer 1–5 */
export type Answers = Record<string, number>;

export const isComplete = (answers: Answers): boolean => QUESTIONS.every((q) => Number.isInteger(answers[q.id]) && answers[q.id] >= 1 && answers[q.id] <= 5);

/** Scores the answers: each trait 0–100. Throws if any question is unanswered. */
export function scorePersonality(answers: Answers): Personality {
  if (!isComplete(answers)) throw new Error('Answer every question.');
  const out = {} as Personality;
  for (const trait of TRAITS) {
    const qs = QUESTIONS.filter((q) => q.trait === trait);
    const sum = qs.reduce((s, q) => s + (q.reversed ? 6 - answers[q.id] : answers[q.id]), 0);
    // 4 questions × 1–5 → 4–20 → 0–100
    out[trait] = Math.round(((sum - qs.length) / (qs.length * 4)) * 100);
  }
  return out;
}

/** A complete, in-range set of scores (for checking what the server is sent). */
export function isPersonality(p: unknown): p is Personality {
  if (!p || typeof p !== 'object') return false;
  return TRAITS.every((t) => {
    const v = (p as Record<string, unknown>)[t];
    return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100;
  });
}

/** How members see each trait: a name, and words for the high and low ends. */
export const TRAIT_INFO: Record<Trait, { name: string; high: string; low: string; about: string }> = {
  openness: { name: 'Openness', high: 'Curious', low: 'Down to earth', about: 'imagination and love of new ideas' },
  conscientiousness: { name: 'Conscientiousness', high: 'Organised', low: 'Easygoing', about: 'order, planning and follow-through' },
  extraversion: { name: 'Extraversion', high: 'Outgoing', low: 'Reserved', about: 'energy from being around people' },
  agreeableness: { name: 'Agreeableness', high: 'Warm', low: 'Straight-talking', about: 'empathy and care for others' },
  // Shown reversed: a high neuroticism score is "sensitive", a low one "calm".
  neuroticism: { name: 'Emotional steadiness', high: 'Sensitive', low: 'Calm', about: 'how steady your moods are' },
};

/** The score as members see it (neuroticism turned into steadiness). */
export const shownScore = (p: Personality, t: Trait): number => (t === 'neuroticism' ? 100 - p[t] : p[t]);

/** Up to `max` words for the clearest traits, strongest first: ["Curious", "Calm", "Outgoing"]. */
export function traitWords(p: Personality, max = 3): string[] {
  return TRAITS.map((t) => ({ t, lean: p[t] - 50 }))
    .filter((x) => Math.abs(x.lean) >= 15)
    .sort((a, b) => Math.abs(b.lean) - Math.abs(a.lean))
    .slice(0, max)
    .map(({ t, lean }) => (lean > 0 ? TRAIT_INFO[t].high : TRAIT_INFO[t].low));
}

/**
 * How well two personalities are likely to fit, 0–1. Couples tend to do best when both are warm,
 * reliable and emotionally steady, and when they're alike in how curious and how sociable they are.
 * So: closeness on openness and extraversion, plus how high the pair is on agreeableness and
 * conscientiousness and how low on neuroticism.
 */
export function personalityFit(a: Personality, b: Personality): number {
  const alike = (t: Trait) => 1 - Math.abs(a[t] - b[t]) / 100;
  const both = (t: Trait, good: 'high' | 'low') => {
    const v = (a[t] + b[t]) / 200;
    return good === 'high' ? v : 1 - v;
  };
  return (alike('openness') + alike('extraversion') + both('agreeableness', 'high') + both('conscientiousness', 'high') + both('neuroticism', 'low')) / 5;
}

/** One line for the AI matchmaker. */
export function describePersonality(p: Personality): string {
  return TRAITS.map((t) => `${TRAIT_INFO[t].name.toLowerCase()} ${shownScore(p, t)}/100`).join(', ');
}
