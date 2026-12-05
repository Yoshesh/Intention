/**
 * DEMO DATA ONLY.
 * Until the backend exists, the app matches against these generated sample
 * members so every screen can be exercised end to end. Replace `getMemberPool`
 * with an API call when the server is ready.
 */
import { BODY_TYPES, CITIES, DIETS, EXERCISE, FREQUENCIES, INTEREST_GROUPS, KIDS, RELIGIONS, SCHEDULES } from '../lib/options';
import { seedRating, type Rating } from '../lib/rating';
import { distanceKm } from '../lib/matching';
import type { Gender, Location, Profile } from '../lib/types';

const WOMEN = ['Maya', 'Noa', 'Claire', 'Sofia', 'Leah', 'Hannah', 'Amira', 'Julia', 'Grace', 'Elena', 'Priya', 'Talia', 'Nora', 'Isabel', 'Rachel'];
const MEN = ['Daniel', 'Ethan', 'Omar', 'Lucas', 'Noah', 'Adam', 'Marco', 'Ben', 'Samuel', 'Arjun', 'Jonah', 'Theo', 'David', 'Liam', 'Eli'];

const BIOS = [
  'Looking for my person — someone to build a home and a life with.',
  'Close with my family, loyal to my friends. Ready for the real thing.',
  'I believe in long talks, slow Sundays, and showing up for each other.',
  'Done with small talk. Tell me what you care about.',
  'Here to meet someone kind, curious and ready to commit.',
];

// Small deterministic PRNG so the demo pool is identical on every device.
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ALL_INTERESTS = INTEREST_GROUPS.flatMap((g) => g.items);

function build(places: readonly Location[], seed: number, idPrefix: string): Profile[] {
  const rand = mulberry32(seed);
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];
  const between = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
  const out: Profile[] = [];
  const thisYear = new Date().getFullYear();

  places.forEach((city, ci) => {
    for (let i = 0; i < 64; i++) {
      const gender: Gender = i % 2 === 0 ? 'woman' : 'man';
      // Every fourth pair seeks the same gender, so every combination has people to meet.
      const seeking: Gender = i % 8 >= 6 ? gender : gender === 'woman' ? 'man' : 'woman';
      // About one in five sample members is in their late teens or early twenties, so young members
      // have people their own age. (The birthday may not have come yet this year, so 19 can mean 18.)
      const age = rand() < 0.2 ? between(19, 23) : between(21, 62);
      const interests = Array.from(new Set(Array.from({ length: between(4, 8) }, () => pick(ALL_INTERESTS))));
      const heightCm = gender === 'woman' ? between(152, 180) : between(165, 195);
      out.push({
        id: `${idPrefix}${ci}-${i}`,
        firstName: pick(gender === 'woman' ? WOMEN : MEN),
        birthdate: `${thisYear - age}-0${between(1, 9)}-1${between(0, 9)}`,
        gender,
        bio: pick(BIOS),
        location: {
          city: city.city,
          latitude: city.latitude + (rand() - 0.5) * 0.2,
          longitude: city.longitude + (rand() - 0.5) * 0.2,
        },
        interests,
        lifestyle: {
          drinking: pick(FREQUENCIES.slice(0, 3)).value,
          smoking: rand() < 0.85 ? 'never' : pick(FREQUENCIES).value,
          exercise: pick(EXERCISE).value,
          kids: pick(KIDS).value,
          religion: pick(RELIGIONS),
          religionImportance: pick(['not-important', 'somewhat', 'very'] as const),
          diet: rand() < 0.6 ? 'anything' : pick(DIETS).value,
          schedule: pick(SCHEDULES).value,
        },
        looks: { heightCm, bodyType: pick(BODY_TYPES).value },
        preferences: {
          seeking,
          minAge: Math.max(18, age - 8),
          maxAge: age + 8,
          maxDistanceKm: 100,
          minHeightCm: 140,
          maxHeightCm: 220,
          bodyTypes: [],
          dealBreakers: { smoking: false, kidsMismatch: rand() < 0.5, religionMismatch: false },
        },
        seriousCommitment: true,
      });
    }
  });
  return out;
}

/** Most sample members have passed the selfie check; a few haven't yet. */
const withBadges = (ps: Profile[]) => ps.map((p, i) => ({ ...p, verified: (i * 7) % 10 < 7 }));
const POOL = withBadges(build(CITIES, 20261204, 'demo-'));

/**
 * Location comes from the member's real GPS, which may be far from every demo city. Then we
 * place a set of sample members around them, so the demo still has people to meet.
 */
export function demoMembersNear(here: Location | null | undefined): Profile[] {
  if (!here || CITIES.some((c) => distanceKm(c, here) <= 100)) return [];
  const lat = Math.round(here.latitude * 10) / 10;
  const lon = Math.round(here.longitude * 10) / 10;
  const seed = Math.round((lat + 90) * 1000) * 4000 + Math.round((lon + 180) * 10);
  return withBadges(build([{ city: here.city, latitude: lat, longitude: lon }], seed, `demo-near-${lat}_${lon}-`));
}

/**
 * Sample members have no photos, so each gets a stand-in hidden rating as if
 * their photos had been scored (spread 3–8 out of 10), plus a few past matches.
 */
const DEMO_RATINGS: Record<string, Rating> = (() => {
  const rand = mulberry32(777);
  const out: Record<string, Rating> = {};
  for (const p of POOL) out[p.id] = { ...seedRating(3 + rand() * 5), games: Math.floor(rand() * 15) };
  return out;
})();

export function demoRating(id: string): Rating | undefined {
  if (DEMO_RATINGS[id]) return DEMO_RATINGS[id];
  if (!id.startsWith('demo-near-')) return undefined;
  // Members placed near the user get a stable stand-in rating from their id.
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  const r = mulberry32(h >>> 0);
  return { ...seedRating(3 + r() * 5), games: Math.floor(r() * 15) };
}

export async function getMemberPool(): Promise<Profile[]> {
  return POOL;
}

/** While the app runs on the demo pool, offer a ready-made sample member so people can try it without entering real details. */
export const DEMO_MODE = true;

export function sampleMember(): { email: string; profile: Profile } {
  return {
    email: 'sample@intention.demo',
    profile: {
      id: 'sample-member',
      firstName: 'Alex',
      birthdate: '1994-05-20',
      gender: 'woman',
      bio: 'Sample profile — explore the app without entering your own details.',
      location: { city: 'Toronto', latitude: 43.6532, longitude: -79.3832 },
      interests: ['Hiking', 'Cooking', 'Reading', 'Travel', 'Coffee', 'Live music'],
      lifestyle: {
        drinking: 'socially',
        smoking: 'never',
        exercise: 'regularly',
        kids: 'open',
        religion: 'Spiritual',
        religionImportance: 'somewhat',
        diet: 'anything',
        schedule: 'flexible',
      },
      looks: { heightCm: 168, bodyType: 'athletic' },
      preferences: {
        seeking: 'man',
        minAge: 27,
        maxAge: 40,
        maxDistanceKm: 50,
        minHeightCm: 169,
        maxHeightCm: 187,
        bodyTypes: [],
        dealBreakers: { smoking: true, kidsMismatch: true, religionMismatch: false },
      },
      seriousCommitment: true,
    },
  };
}
