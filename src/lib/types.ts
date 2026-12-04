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

/** Who the person is looking for. */
export interface Preferences {
  seeking: Gender;
  minAge: number;
  maxAge: number;
  maxDistanceKm: number;
  minHeightCm: number;
  maxHeightCm: number;
  /** Empty = no preference. */
  bodyTypes: BodyType[];
  /** Lifestyle deal-breakers. */
  dealBreakers: {
    smoking: boolean; // won't date someone who smokes often/socially
    kidsMismatch: boolean; // must agree on wanting kids
    religionMismatch: boolean; // must share religion
  };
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
}

export interface Account {
  email: string;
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
  /** People the member turned down. Hidden from the Matches tab for good. */
  passed?: string[];
  conversations: Record<string, ChatMessage[]>;
}
