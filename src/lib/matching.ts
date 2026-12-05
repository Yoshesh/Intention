import { DEFAULT_ELO, ratingWindow, type Rating } from './rating';
import { seeks, type Lifestyle, type Profile } from './types';

/** Age in whole years on the given date. */
export function ageOn(birthdate: string, today: Date = new Date()): number {
  const [y, m, d] = birthdate.split('-').map(Number);
  let age = today.getFullYear() - y;
  const beforeBirthday = today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d);
  if (beforeBirthday) age -= 1;
  return age;
}

/** Great-circle distance in kilometres. */
export function distanceKm(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const wantsKids = (l: Lifestyle) => l.kids === 'want' || l.kids === 'have-and-want-more';
const noKids = (l: Lifestyle) => l.kids === 'dont-want' || l.kids === 'have-and-done';

/**
 * How far a search may loosen preferences when nobody fits all of them.
 * Never loosened: who each person wants to meet and the serious-relationship pledge.
 */
export interface Relax {
  ageYears: number; // widen the age range by this many years each side
  distanceFactor: number; // multiply the maximum distance (Infinity = any distance)
}

const STRICT: Relax = { ageYears: 0, distanceFactor: 1 };

/**
 * Does `candidate` fit what `seeker` asked for? (one direction) Members only choose who they'd
 * like to meet, an age range and how far they'd travel. Everything else (interests, lifestyle,
 * faith, kids, looks) isn't a filter: it's what the AI reads to judge who they'd get along with.
 */
function meetsRequirementsOf(seeker: Profile, candidate: Profile, today: Date, relax: Relax = STRICT): boolean {
  const p = seeker.preferences;
  if (!seeks(p.seeking, candidate.gender)) return false;

  const age = ageOn(candidate.birthdate, today);
  if (age < 18 || age < p.minAge - relax.ageYears || age > p.maxAge + relax.ageYears) return false;

  return distanceKm(seeker.location, candidate.location) <= p.maxDistanceKm * relax.distanceFactor;
}

/** Is the candidate within the seeker's age range, stretched by at most MAX_AGE_STRETCH? Never under 18. */
export function withinAgeLimits(seeker: Profile, candidate: Profile, today: Date = new Date()): boolean {
  const age = ageOn(candidate.birthdate, today);
  const p = seeker.preferences;
  return age >= 18 && age >= p.minAge - MAX_AGE_STRETCH && age <= p.maxAge + MAX_AGE_STRETCH;
}

/** Both people must fit each other's requirements, and both must be here for something serious. */
export function isMutualFit(a: Profile, b: Profile, today: Date = new Date()): boolean {
  if (a.id === b.id) return false;
  if (!a.seriousCommitment || !b.seriousCommitment) return false;
  return meetsRequirementsOf(a, b, today) && meetsRequirementsOf(b, a, today);
}

const FREQ_RANK = { never: 0, rarely: 1, socially: 2, often: 3 } as const;
const EXERCISE_RANK = { never: 0, sometimes: 1, regularly: 2, daily: 3 } as const;

/** 0..1 — how closely two lifestyles line up. */
export function lifestyleScore(a: Lifestyle, b: Lifestyle): number {
  const parts: number[] = [];
  parts.push(1 - Math.abs(FREQ_RANK[a.drinking] - FREQ_RANK[b.drinking]) / 3);
  parts.push(1 - Math.abs(FREQ_RANK[a.smoking] - FREQ_RANK[b.smoking]) / 3);
  parts.push(1 - Math.abs(EXERCISE_RANK[a.exercise] - EXERCISE_RANK[b.exercise]) / 3);

  let kids = 0.5;
  if (a.kids === b.kids) kids = 1;
  else if (a.kids === 'open' || b.kids === 'open') kids = 0.75;
  else if ((wantsKids(a) && noKids(b)) || (noKids(a) && wantsKids(b))) kids = 0;
  parts.push(kids);

  const caresAboutFaith = a.religionImportance === 'very' || b.religionImportance === 'very';
  parts.push(a.religion === b.religion ? 1 : caresAboutFaith ? 0 : 0.6);

  parts.push(a.diet === b.diet ? 1 : 0.6);
  parts.push(a.schedule === b.schedule || a.schedule === 'flexible' || b.schedule === 'flexible' ? 1 : 0.4);

  return parts.reduce((s, x) => s + x, 0) / parts.length;
}

/** 0..1 — overlap of interests relative to the smaller list (so short lists aren't punished). */
export function interestScore(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const setB = new Set(b);
  const shared = a.filter((x) => setB.has(x)).length;
  return shared / Math.min(a.length, b.length);
}

export function sharedInterests(a: string[], b: string[]): string[] {
  const setB = new Set(b);
  return a.filter((x) => setB.has(x));
}

/** 0..1 — closer is better, relative to the tighter of the two distance limits. */
function proximityScore(a: Profile, b: Profile): number {
  const limit = Math.min(a.preferences.maxDistanceKm, b.preferences.maxDistanceKm);
  return Math.max(0, 1 - distanceKm(a.location, b.location) / Math.max(1, limit));
}

/** 0..1 — how near each person is to the middle of the other's age range. */
function ageFitScore(a: Profile, b: Profile, today: Date): number {
  const fit = (seeker: Profile, other: Profile) => {
    const { minAge, maxAge } = seeker.preferences;
    const mid = (minAge + maxAge) / 2;
    const half = Math.max(1, (maxAge - minAge) / 2);
    return Math.max(0, 1 - Math.abs(ageOn(other.birthdate, today) - mid) / half / 2);
  };
  return (fit(a, b) + fit(b, a)) / 2;
}

export const WEIGHTS = { interests: 0.4, lifestyle: 0.35, proximity: 0.1, age: 0.15 } as const;

/** Compatibility as a whole percentage (0–100). Assumes isMutualFit already passed. */
export function compatibility(a: Profile, b: Profile, today: Date = new Date()): number {
  const score =
    WEIGHTS.interests * interestScore(a.interests, b.interests) +
    WEIGHTS.lifestyle * lifestyleScore(a.lifestyle, b.lifestyle) +
    WEIGHTS.proximity * proximityScore(a, b) +
    WEIGHTS.age * ageFitScore(a, b, today);
  return Math.round(score * 100);
}

export interface RankedCandidate {
  profile: Profile;
  score: number;
}

/** Everyone who fits both ways and hasn't been shown before, best first. */
export function rankCandidates(
  me: Profile,
  pool: Profile[],
  exclude: Iterable<string> = [],
  today: Date = new Date(),
): RankedCandidate[] {
  const seen = new Set(exclude);
  return pool
    .filter((c) => !seen.has(c.id) && isMutualFit(me, c, today))
    .map((profile) => ({ profile, score: compatibility(me, profile, today) }))
    .sort((x, y) => y.score - x.score || x.profile.id.localeCompare(y.profile.id));
}

/**
 * Search tiers, tried in order until someone is found. Each tier keeps the basics
 * (each wants the other's gender, both took the pledge), and my age
 * range stretches by at most MAX_AGE_STRETCH (3) years either side, never below 18. Their age range
 * stretches by at most 5 years. Distance loosens more.
 */
/** The most a member's own age range is ever stretched, either side, when nobody fits it. */
export const MAX_AGE_STRETCH = 3;

const LOOSE_THEIRS: Relax = { ageYears: 5, distanceFactor: Infinity };
const TIERS: { mine: Relax; theirs: Relax }[] = [
  { mine: STRICT, theirs: STRICT }, // fits both ways
  { mine: STRICT, theirs: { ageYears: 3, distanceFactor: 3 } }, // fits me; roughly fits them
  // Then loosen distance, trying my exact ages before stretching them a little.
  { mine: { ageYears: 0, distanceFactor: 2 }, theirs: LOOSE_THEIRS },
  { mine: { ageYears: MAX_AGE_STRETCH, distanceFactor: 2 }, theirs: LOOSE_THEIRS },
  { mine: { ageYears: 0, distanceFactor: 5 }, theirs: LOOSE_THEIRS },
  { mine: { ageYears: MAX_AGE_STRETCH, distanceFactor: 5 }, theirs: LOOSE_THEIRS },
  { mine: { ageYears: 0, distanceFactor: Infinity }, theirs: LOOSE_THEIRS },
  { mine: { ageYears: MAX_AGE_STRETCH, distanceFactor: Infinity }, theirs: LOOSE_THEIRS },
];

export interface DailyPick extends RankedCandidate {
  /** True when the match sits outside some of the member's preferences. */
  relaxed: boolean;
}

/** Looks up a member's hidden rating. Members without one count as new (default rating). */
export type RatingLookup = (id: string) => Rating | undefined;

/** Points of ranking lost per rating point apart: 100 Elo apart costs 4 compatibility points. */
const GAP_PENALTY = 1 / 25;

/** How many people the AI gets to choose between. */
export const SHORTLIST_SIZE = 6;

/**
 * The people today's match could be: the best few from the first search step that finds anyone.
 * Steps loosen distance when nobody fits, and stretch the age range by 3 years at most.
 * Within a step, people with a similar hidden rating come first (like pairing chess players).
 */
export function findCandidates(
  me: Profile,
  pool: Profile[],
  exclude: Iterable<string> = [],
  today: Date = new Date(),
  ratingOf: RatingLookup = () => undefined,
  size: number = SHORTLIST_SIZE,
): { candidates: RankedCandidate[]; relaxed: boolean } {
  const seen = new Set(exclude);
  const eligible = pool.filter(
    (c) => c.id !== me.id && !seen.has(c.id) && me.seriousCommitment && c.seriousCommitment && seeks(c.preferences.seeking, me.gender),
  );
  const mine = ratingOf(me.id);
  const myElo = mine?.elo ?? DEFAULT_ELO;
  const gap = (c: Profile) => Math.abs((ratingOf(c.id)?.elo ?? DEFAULT_ELO) - myElo);

  for (const [i, tier] of TIERS.entries()) {
    const fits = eligible.filter((c) => meetsRequirementsOf(me, c, today, tier.mine) && meetsRequirementsOf(c, me, today, tier.theirs));
    if (fits.length === 0) continue;

    for (const step of [0, 1, 2]) {
      const window = ratingWindow(step, mine?.games ?? 0);
      const inWindow = fits.filter((c) => gap(c) <= window);
      if (inWindow.length === 0) continue;
      // Strict steps rank by compatibility less the rating gap; looser steps favour whoever is nearest.
      const ranked = inWindow
        .map((profile) => ({ profile, score: compatibility(me, profile, today) }))
        .sort((x, y) =>
          i <= 1
            ? y.score - gap(y.profile) * GAP_PENALTY - (x.score - gap(x.profile) * GAP_PENALTY) ||
              x.profile.id.localeCompare(y.profile.id)
            : distanceKm(me.location, x.profile.location) - distanceKm(me.location, y.profile.location) ||
              gap(x.profile) - gap(y.profile),
        );
      return { candidates: ranked.slice(0, size), relaxed: i > 0 };
    }
  }
  return { candidates: [], relaxed: false };
}

/** Today's match without the AI: the top of the shortlist. */
export function findDailyMatch(
  me: Profile,
  pool: Profile[],
  exclude: Iterable<string> = [],
  today: Date = new Date(),
  ratingOf: RatingLookup = () => undefined,
): DailyPick | null {
  const { candidates, relaxed } = findCandidates(me, pool, exclude, today, ratingOf, 1);
  return candidates[0] ? { ...candidates[0], relaxed } : null;
}
