/**
 * Checks what the app sends before it's stored. The app is never trusted to have checked it.
 */
import { ageOn } from '../../src/lib/matching';
import { BODY_TYPES, DIETS, EXERCISE, FREQUENCIES, IMPORTANCE, KIDS, MAX_INTERESTS, MIN_INTERESTS, SCHEDULES } from '../../src/lib/options';
import { isComplete, QUESTIONS, scorePersonality, type Answers } from '../../src/lib/personality';
import type { Profile } from '../../src/lib/types';

export class BadInput extends Error {}

const MAX_PHOTOS = 4;
const MAX_PHOTO_CHARS = 4 * 1024 * 1024; // about 3 MB of image per photo

function str(x: unknown, what: string, max: number, min = 0): string {
  if (typeof x !== 'string') throw new BadInput(`${what} must be text.`);
  const s = x.trim();
  if (s.length < min) throw new BadInput(`${what} is missing.`);
  return s.slice(0, max);
}

function num(x: unknown, what: string, min: number, max: number): number {
  if (typeof x !== 'number' || !Number.isFinite(x) || x < min || x > max) throw new BadInput(`${what} must be a number from ${min} to ${max}.`);
  return x;
}

function oneOf<T extends string>(x: unknown, what: string, allowed: readonly T[]): T {
  if (!allowed.includes(x as T)) throw new BadInput(`${what} must be one of: ${allowed.join(', ')}.`);
  return x as T;
}

const values = <T extends string>(xs: { value: T }[]) => xs.map((x) => x.value);

/** A profile from the app, cleaned. Throws BadInput with a readable reason. */
export function cleanProfile(x: unknown, today: Date = new Date()): Profile {
  const p = (x ?? {}) as Record<string, any>;
  const birthdate = str(p.birthdate, 'birthdate', 10, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthdate) || Number.isNaN(Date.parse(birthdate))) throw new BadInput('birthdate must be yyyy-mm-dd.');
  if (ageOn(birthdate, today) < 18) throw new BadInput('Intention is for adults 18 and over.');
  if (p.seriousCommitment !== true) throw new BadInput('Intention is only for people here for real connections.');

  const photos = Array.isArray(p.photos) ? p.photos : [];
  if (photos.length < 1 || photos.length > MAX_PHOTOS) throw new BadInput(`Add 1 to ${MAX_PHOTOS} photos.`);
  for (const ph of photos) {
    if (typeof ph !== 'string' || !/^data:image\/(jpeg|png|webp|gif);base64,/.test(ph) || ph.length > MAX_PHOTO_CHARS) throw new BadInput('Each photo must be a JPEG, PNG, WebP or GIF under 3 MB.');
  }

  const interests = Array.isArray(p.interests) ? p.interests.filter((i: unknown) => typeof i === 'string').map((i: string) => i.slice(0, 40)) : [];
  if (interests.length < MIN_INTERESTS || interests.length > MAX_INTERESTS) throw new BadInput(`Pick ${MIN_INTERESTS} to ${MAX_INTERESTS} interests.`);

  const l = (p.lifestyle ?? {}) as Record<string, unknown>;
  const looks = (p.looks ?? {}) as Record<string, unknown>;
  const pref = (p.preferences ?? {}) as Record<string, unknown>;
  const loc = (p.location ?? {}) as Record<string, unknown>;
  const minAge = num(pref.minAge, 'minAge', 18, 99);
  const maxAge = num(pref.maxAge, 'maxAge', minAge, 99);

  return {
    id: '',
    firstName: str(p.firstName, 'firstName', 40, 2),
    birthdate,
    gender: oneOf(p.gender, 'gender', ['man', 'woman'] as const),
    bio: typeof p.bio === 'string' ? p.bio.slice(0, 600) : '',
    photos,
    location: {
      city: str(loc.city, 'city', 80),
      // About 1 km: members are never pinpointed.
      latitude: Math.round(num(loc.latitude, 'latitude', -90, 90) * 100) / 100,
      longitude: Math.round(num(loc.longitude, 'longitude', -180, 180) * 100) / 100,
      ...(typeof loc.country === 'string' ? { country: loc.country.slice(0, 2) } : {}),
    },
    interests,
    lifestyle: {
      drinking: oneOf(l.drinking, 'drinking', values(FREQUENCIES)),
      smoking: oneOf(l.smoking, 'smoking', values(FREQUENCIES)),
      exercise: oneOf(l.exercise, 'exercise', values(EXERCISE)),
      kids: oneOf(l.kids, 'kids', values(KIDS)),
      religion: str(l.religion, 'religion', 40),
      religionImportance: oneOf(l.religionImportance, 'religionImportance', values(IMPORTANCE)),
      diet: oneOf(l.diet, 'diet', values(DIETS)),
      schedule: oneOf(l.schedule, 'schedule', values(SCHEDULES)),
    },
    looks: { heightCm: num(looks.heightCm, 'heightCm', 120, 230), bodyType: oneOf(looks.bodyType, 'bodyType', values(BODY_TYPES)) },
    preferences: {
      seeking: oneOf(pref.seeking, 'seeking', ['man', 'woman', 'both'] as const),
      minAge,
      maxAge,
      maxDistanceKm: num(pref.maxDistanceKm, 'maxDistanceKm', 1, 20000),
    },
    seriousCommitment: true,
    // The scores are worked out here from the answers, so the app can't send made-up ones.
    ...personalityFrom(p.personalityAnswers),
  };
}

function personalityFrom(raw: unknown): Pick<Profile, 'personality' | 'personalityAnswers'> {
  if (raw === undefined || raw === null) return {};
  if (typeof raw !== 'object') throw new BadInput('personalityAnswers must be an object.');
  const answers: Answers = {};
  for (const q of QUESTIONS) answers[q.id] = (raw as Record<string, unknown>)[q.id] as number;
  if (!isComplete(answers)) throw new BadInput('Answer every personality question with 1 to 5.');
  return { personality: scorePersonality(answers), personalityAnswers: answers };
}

export const REPORT_REASONS = ['fake', 'inappropriate', 'harassment', 'underage', 'scam', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
