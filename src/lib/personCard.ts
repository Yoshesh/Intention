/**
 * What the AI matchmaker reads about one person: words only, no photos. Shared by the app and the
 * server (server/src/matchmaker.ts), so both describe people the same way.
 */
import { ageOn, distanceKm } from './matching';
import { KIDS_ON_PROFILE } from './options';
import { describePersonality } from './personality';
import type { Profile } from './types';

/** What the AI reads about one person. Same shape as server/src/pickMatch.ts. */
export interface PersonCard {
  id: string;
  firstName: string;
  age: number;
  city: string;
  /** Only on candidates: how far they are from the member. */
  distanceKm?: number;
  bio: string;
  interests: string[];
  lifestyle: string[];
  /** Their Big Five scores in words, when they took the personality test. */
  personality?: string;
}

export function personCard(p: Profile, from?: Profile, today: Date = new Date()): PersonCard {
  const l = p.lifestyle;
  return {
    id: p.id,
    firstName: p.firstName,
    age: ageOn(p.birthdate, today),
    city: p.location.city,
    ...(from ? { distanceKm: Math.round(distanceKm(from.location, p.location)) } : {}),
    bio: p.bio.slice(0, 500),
    interests: p.interests.slice(0, 12),
    lifestyle: [
      KIDS_ON_PROFILE[l.kids] ?? l.kids,
      `faith: ${l.religion} (${l.religionImportance === 'very' ? 'very important to them' : l.religionImportance === 'somewhat' ? 'somewhat important' : 'not important'})`,
      `drinks ${l.drinking}`,
      `smokes ${l.smoking}`,
      `exercises ${l.exercise}`,
      `diet: ${l.diet}`,
      l.schedule === 'early-bird' ? 'early bird' : l.schedule === 'night-owl' ? 'night owl' : 'flexible schedule',
    ],
    ...(p.personality ? { personality: describePersonality(p.personality) } : {}),
  };
}

