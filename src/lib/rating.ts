/**
 * Hidden match rating ("Elo"), never shown to members.
 *
 * Like chess: a new member gets a provisional rating, seeded from the AI's
 * photo score, and it settles as real outcomes come in. Matching prefers
 * people with a similar rating.
 *
 * A match is treated as a game:
 *  - One person unmatches the other → the one who unmatched "wins".
 *  - The two keep talking (a real conversation) → a draw.
 * Ratings only move on outcomes, so over time behaviour outweighs the AI's
 * first impression.
 */

export interface Rating {
  elo: number;
  games: number;
  /** Where the starting value came from. */
  seed: 'photo' | 'default';
}

export const DEFAULT_ELO = 1500;
/** Range the photo score maps onto: 1 → 1100, 10 → 1900. */
const SEED_SPREAD = 400;
/** Ratings move faster while provisional, like a chess player's first games. */
const PROVISIONAL_GAMES = 10;
const K_PROVISIONAL = 40;
const K_ESTABLISHED = 20;

export function defaultRating(): Rating {
  return { elo: DEFAULT_ELO, games: 0, seed: 'default' };
}

/** Starting rating from the AI photo score (1–10). Null score = default. */
export function seedRating(photoScore: number | null | undefined): Rating {
  if (photoScore == null || Number.isNaN(photoScore)) return defaultRating();
  const clamped = Math.min(10, Math.max(1, photoScore));
  const elo = Math.round(DEFAULT_ELO + ((clamped - 5.5) / 4.5) * SEED_SPREAD);
  return { elo, games: 0, seed: 'photo' };
}

/** Probability that A "wins" against B (standard Elo curve). */
export function expectedScore(a: number, b: number): number {
  return 1 / (1 + 10 ** ((b - a) / 400));
}

const kFactor = (r: Rating) => (r.games < PROVISIONAL_GAMES ? K_PROVISIONAL : K_ESTABLISHED);

export type Outcome = 'a-wins' | 'b-wins' | 'draw';

/** New ratings for both people after one match. */
export function applyOutcome(a: Rating, b: Rating, outcome: Outcome): [Rating, Rating] {
  const scoreA = outcome === 'a-wins' ? 1 : outcome === 'b-wins' ? 0 : 0.5;
  const ea = expectedScore(a.elo, b.elo);
  const nextA = { ...a, elo: Math.round(a.elo + kFactor(a) * (scoreA - ea)), games: a.games + 1 };
  const nextB = { ...b, elo: Math.round(b.elo + kFactor(b) * (1 - scoreA - (1 - ea))), games: b.games + 1 };
  return [nextA, nextB];
}

/**
 * How many rating points apart two people may be at a given search tier.
 * Tier 0 is the tightest; later tiers widen so there is always a match.
 */
export function ratingWindow(tier: number, games: number): number {
  const base = games < PROVISIONAL_GAMES ? 250 : 150; // unsure about new members: wider window
  return tier === 0 ? base : tier === 1 ? base * 2 : Infinity;
}
