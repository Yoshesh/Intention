import type { Answers, Personality } from './personality';

export type Gender = 'man' | 'woman';

export type BodyType = 'slim' | 'athletic' | 'average' | 'curvy' | 'muscular' | 'full-figured';

export type Frequency = 'never' | 'rarely' | 'socially' | 'often';
export type Exercise = 'never' | 'sometimes' | 'regularly' | 'daily';
export type KidsPlan = 'want' | 'open' | 'dont-want' | 'have-and-want-more' | 'have-and-done';
export type Importance = 'not-important' | 'somewhat' | 'very';
export type Diet = 'anything' | 'vegetarian' | 'vegan' | 'halal' | 'kosher' | 'other';
export type Schedule = 'early-bird' | 'night-owl' | 'flexible';

export interface Location {
  city: string;
  latitude: number;
  longitude: number;
  /** ISO country code when the phone reported one (e.g. "CA"). */
  country?: string;
}

export interface Lifestyle {
  drinking: Frequency;
  smoking: Frequency;
  exercise: Exercise;
  kids: KidsPlan;
  religion: string; // e.g. 'Christian', 'Jewish', 'Muslim', 'Spiritual', 'None'
  religionImportance: Importance;
  diet: Diet;
  schedule: Schedule;
}

/** What the person looks like (self-described). */
export interface Looks {
  heightCm: number;
  bodyType: BodyType;
}

/** Who the person would like to meet: men, women, or both. */
export type Seeking = Gender | 'both';

/** All a member chooses about who they meet. Everything else is for the AI matchmaker to weigh. */
export interface Preferences {
  seeking: Seeking;
  minAge: number;
  maxAge: number;
  maxDistanceKm: number;
}

export interface Profile {
  id: string;
  firstName: string;
  birthdate: string; // ISO yyyy-mm-dd
  gender: Gender;
  bio: string;
  /** Profile photos (URIs). The first is the main photo. */
  photos?: string[];
  photoUrl?: string;
  location: Location;
  interests: string[];
  lifestyle: Lifestyle;
  looks: Looks;
  preferences: Preferences;
  /** Every member must affirm they are here for a committed relationship. */
  seriousCommitment: boolean;
  /** Passed the live-selfie check against their photos. */
  verified?: boolean;
  /** OCEAN (Big Five) scores from the personality test, 0–100 each. Missing on profiles made before it. */
  personality?: Personality;
  /** The member's own answers, kept so they can retake or adjust the test. Never shown to anyone else. */
  personalityAnswers?: Answers;
  /** On other members' profiles from the server: words for their clearest traits, in place of the scores. */
  traits?: string[];
}

/** How someone signs in: with an email address, a phone number, or (in principle) both. */
export interface Account {
  email?: string;
  phone?: string;
  /** Set when they signed in with Google or Apple rather than a password. */
  via?: 'google' | 'apple';
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  fromMe: boolean;
  text: string;
  sentAt: string;
}

/** The single match a member gets for a given calendar day. */
export interface DailyMatchState {
  day: string; // yyyy-mm-dd, local time
  matchId: string | null;
  /** True once the member pressed Unmatch today — no more matches until tomorrow. */
  unmatchedToday: boolean;
  /** Everyone the member has ever been shown; never shown again. */
  history: string[];
  /** The AI's one-sentence reason for each match it picked, by member id. */
  why?: Record<string, string>;
  /** People the member turned down. Hidden from the Matches tab for good. */
  passed?: string[];
  conversations: Record<string, ChatMessage[]>;
}

/** Whether someone looking for `seeking` would like to meet a person of `gender`. */
export function seeks(seeking: Seeking, gender: Gender): boolean {
  return seeking === 'both' || seeking === gender;
}

/** The genders behind a Seeking value, for showing it as chips. */
export function seekingToList(seeking: Seeking | null): Gender[] {
  return seeking === 'both' ? ['man', 'woman'] : seeking ? [seeking] : [];
}

/** Chips back to a Seeking value: none picked is null, both picked is 'both'. */
export function listToSeeking(list: Gender[]): Seeking | null {
  if (list.length === 0) return null;
  return list.length > 1 ? 'both' : list[0];
}

/** "men", "women" or "men and women". */
export function seekingLabel(seeking: Seeking): string {
  return seeking === 'both' ? 'men and women' : seeking === 'man' ? 'men' : 'women';
}
