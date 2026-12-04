import { createContext, useContext, useState, type ReactNode } from 'react';

import { suggestedHeightRange } from '../lib/heights';
import { ageOn } from '../lib/matching';
import { MAX_INTERESTS, MIN_AGE, MIN_INTERESTS } from '../lib/options';
import type { BodyType, Gender, Lifestyle, Location, Preferences, Profile } from '../lib/types';

export interface Draft {
  firstName: string;
  birthdate: string;
  gender: Gender | null;
  bio: string;
  /** Photo URIs (data URIs while there is no upload server). */
  photos: string[];
  /** Hidden looks scores from photo analysis, one per photo (null = not analysed). Never shown. */
  photoScores: (number | null)[];
  seriousCommitment: boolean;
  /** Passed the live-selfie check against the current photos. Reset whenever the photos change. */
  verified: boolean;
  /** The check couldn't run (service unavailable): they may carry on and verify later. */
  verifyLater: boolean;
  location: Location | null;
  interests: string[];
  lifestyle: Partial<Lifestyle>;
  looks: { heightCm: number; bodyType: BodyType | null };
  preferences: Omit<Preferences, 'seeking'> & { seeking: Gender | null };
  /** The member has set the "their height" range themselves, so we stop suggesting one. */
  heightRangeChosen: boolean;
}

export const MIN_PHOTOS = 1;
export const MAX_PHOTOS = 4;

export const STEPS = ['about', 'photos', 'verify', 'location', 'age', 'interests', 'lifestyle', 'looks'] as const;
export type Step = (typeof STEPS)[number];

const DEFAULT_AGE_RANGE = { minAge: 25, maxAge: 38 };

/** A sensible starting age range around the member's own age. */
export function suggestedAgeRange(age: number): { minAge: number; maxAge: number } {
  return { minAge: Math.max(MIN_AGE, age - 6), maxAge: Math.min(80, age + 6) };
}

/** Once the birthday is known, centre the age range on it — unless the member already chose one. */
export function withSuggestedAgeRange(d: Draft, today: Date = new Date()): Draft {
  const untouched = d.preferences.minAge === DEFAULT_AGE_RANGE.minAge && d.preferences.maxAge === DEFAULT_AGE_RANGE.maxAge;
  if (!untouched || !/^\d{4}-\d{2}-\d{2}$/.test(d.birthdate)) return d;
  const age = ageOn(d.birthdate, today);
  if (age < MIN_AGE || age > 100) return d;
  return { ...d, preferences: { ...d.preferences, ...suggestedAgeRange(age) } };
}

export function blankDraft(): Draft {
  return {
    firstName: '',
    birthdate: '',
    gender: null,
    bio: '',
    photos: [],
    photoScores: [],
    seriousCommitment: false,
    verified: false,
    verifyLater: false,
    location: null,
    interests: [],
    lifestyle: {},
    looks: { heightCm: 170, bodyType: null },
    preferences: {
      seeking: null,
      ...DEFAULT_AGE_RANGE,
      maxDistanceKm: 50,
      minHeightCm: 150,
      maxHeightCm: 200,
      bodyTypes: [],
      dealBreakers: { smoking: false, kidsMismatch: true, religionMismatch: false },
    },
    heightRangeChosen: false,
  };
}

/** The old one-size-fits-all default, which profiles saved before height suggestions still carry. */
const OLD_HEIGHT_DEFAULT = { minHeightCm: 150, maxHeightCm: 200 };

/**
 * Starts "their height" around the average height of the people they're looking for, where they
 * live, unless the member has already chosen a range.
 */
export function withSuggestedHeightRange(d: Draft): Draft {
  if (d.heightRangeChosen || !d.preferences.seeking) return d;
  const { minHeightCm, maxHeightCm } = suggestedHeightRange(d.preferences.seeking, d.location);
  if (d.preferences.minHeightCm === minHeightCm && d.preferences.maxHeightCm === maxHeightCm) return d;
  return { ...d, preferences: { ...d.preferences, minHeightCm, maxHeightCm } };
}

export function draftFromProfile(p: Profile): Draft {
  const photos = p.photos ?? [];
  return {
    ...p,
    photos,
    photoScores: photos.map(() => null),
    verified: p.verified ?? false,
    verifyLater: false,
    lifestyle: { ...p.lifestyle },
    looks: { ...p.looks },
    preferences: { ...p.preferences },
    heightRangeChosen:
      p.preferences.minHeightCm !== OLD_HEIGHT_DEFAULT.minHeightCm || p.preferences.maxHeightCm !== OLD_HEIGHT_DEFAULT.maxHeightCm,
  };
}

const LIFESTYLE_KEYS: (keyof Lifestyle)[] = ['drinking', 'smoking', 'exercise', 'kids', 'religion', 'religionImportance', 'diet', 'schedule'];

/** Returns an error message for the step, or null if it's complete. */
export function validateStep(step: Step, d: Draft, today: Date = new Date()): string | null {
  switch (step) {
    case 'about': {
      if (d.firstName.trim().length < 2) return 'Please enter your first name.';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d.birthdate) || Number.isNaN(Date.parse(d.birthdate))) return 'Please enter a valid birthdate.';
      if (ageOn(d.birthdate, today) < MIN_AGE) return `You must be at least ${MIN_AGE} to join Intention.`;
      if (ageOn(d.birthdate, today) > 100) return 'Please check your birthdate.';
      if (!d.gender) return 'Please choose your gender.';
      if (!d.preferences.seeking) return 'Please choose who you would like to meet.';
      if (!d.seriousCommitment) return 'Intention is only for people seeking a serious relationship.';
      return null;
    }
    case 'photos':
      if (d.photos.length < MIN_PHOTOS) return 'Add at least one photo where your face is clearly visible.';
      if (d.photos.length > MAX_PHOTOS) return `You can add up to ${MAX_PHOTOS} photos.`;
      return null;
    case 'verify':
      return d.verified || d.verifyLater ? null : 'Take a quick selfie so we know your photos are really you.';
    case 'location':
      return d.location ? null : 'Share your location so we can find people near you.';
    case 'age':
      return d.preferences.minAge <= d.preferences.maxAge ? null : 'Minimum age must be below maximum age.';
    case 'interests':
      if (d.interests.length < MIN_INTERESTS) return `Pick at least ${MIN_INTERESTS} interests.`;
      if (d.interests.length > MAX_INTERESTS) return `Pick at most ${MAX_INTERESTS} interests.`;
      return null;
    case 'lifestyle':
      return LIFESTYLE_KEYS.every((k) => d.lifestyle[k] !== undefined) ? null : 'Please answer every lifestyle question.';
    case 'looks':
      if (!d.looks.bodyType) return 'Please choose your body type.';
      if (d.preferences.minHeightCm > d.preferences.maxHeightCm) return 'Minimum height must be below maximum height.';
      return null;
  }
}

/** Builds the profile, validating `steps` (all by default; an edit checks just the step being edited). */
export function toProfile(d: Draft, id: string, steps: readonly Step[] = STEPS): Profile {
  for (const s of steps) {
    const err = validateStep(s, d);
    if (err) throw new Error(err);
  }
  return {
    id,
    firstName: d.firstName.trim(),
    birthdate: d.birthdate,
    gender: d.gender!,
    bio: d.bio.trim(),
    photos: d.photos,
    seriousCommitment: d.seriousCommitment,
    verified: d.verified,
    location: d.location!,
    interests: d.interests,
    lifestyle: d.lifestyle as Lifestyle,
    looks: { heightCm: d.looks.heightCm, bodyType: d.looks.bodyType! },
    preferences: { ...d.preferences, seeking: d.preferences.seeking! },
  };
}

interface DraftCtx {
  draft: Draft;
  update: (patch: Partial<Draft> | ((d: Draft) => Partial<Draft>)) => void;
  reset: (d: Draft) => void;
}

const Ctx = createContext<DraftCtx | null>(null);

export function DraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<Draft>(blankDraft);
  const update: DraftCtx['update'] = (patch) =>
    setDraft((d) => ({ ...d, ...(typeof patch === 'function' ? patch(d) : patch) }));
  return <Ctx.Provider value={{ draft, update, reset: setDraft }}>{children}</Ctx.Provider>;
}

export function useDraft(): DraftCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useDraft must be used inside DraftProvider');
  return ctx;
}
