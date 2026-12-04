import type { Lifestyle, Profile } from './types';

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

const smokes = (l: Lifestyle) => l.smoking === 'socially' || l.smoking === 'often';
const wantsKids = (l: Lifestyle) => l.kids === 'want' || l.kids === 'have-and-want-more';
const noKids = (l: Lifestyle) => l.kids === 'dont-want' || l.kids === 'have-and-done';

/** Does `candidate` meet every hard requirement `seeker` set? (one direction) */
function meetsRequirementsOf(seeker: Profile, candidate: Profile, today: Date): boolean {
  const p = seeker.preferences;
  if (candidate.gender !== p.seeking) return false;

  const age = ageOn(candidate.birthdate, today);
  if (age < p.minAge || age > p.maxAge) return false;

  if (distanceKm(seeker.location, candidate.location) > p.maxDistanceKm) return false;

  const h = candidate.looks.heightCm;
  if (h < p.minHeightCm || h > p.maxHeightCm) return false;
  if (p.bodyTypes.length > 0 && !p.bodyTypes.includes(candidate.looks.bodyType)) return false;

  if (p.dealBreakers.smoking && smokes(candidate.lifestyle)) return false;
  if (p.dealBreakers.kidsMismatch) {
    const a = seeker.lifestyle;
    const b = candidate.lifestyle;
    if ((wantsKids(a) && noKids(b)) || (noKids(a) && wantsKids(b))) return false;
  }
  if (p.dealBreakers.religionMismatch && seeker.lifestyle.religion !== candidate.lifestyle.religion) return false;

  return true;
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
  return Math.max(0, 1 - distanceKm(a.location, b.location) / limit);
}

/** 0..1 — how near each person is to the middle of the other's preferred age range. */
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
