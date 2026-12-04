import type {
  BodyType,
  Diet,
  Exercise,
  Frequency,
  Importance,
  KidsPlan,
  Location,
  Schedule,
} from './types';

export const MIN_AGE = 18;
export const MAX_AGE = 80;

export const INTEREST_GROUPS: { title: string; items: string[] }[] = [
  { title: 'Outdoors', items: ['Hiking', 'Camping', 'Skiing', 'Cycling', 'Running', 'Beach days', 'Gardening'] },
  { title: 'Creative', items: ['Photography', 'Painting', 'Writing', 'Music', 'Dancing', 'Design', 'Crafts'] },
  { title: 'Food & drink', items: ['Cooking', 'Baking', 'Coffee', 'Wine tasting', 'Trying restaurants', 'Brunch'] },
  { title: 'Culture', items: ['Reading', 'Museums', 'Theatre', 'Live music', 'Movies', 'Podcasts', 'History'] },
  { title: 'Active', items: ['Gym', 'Yoga', 'Pilates', 'Martial arts', 'Tennis', 'Soccer', 'Basketball', 'Golf', 'Swimming'] },
  { title: 'Home & heart', items: ['Volunteering', 'Faith', 'Family time', 'Pets', 'Board games', 'Video games', 'Travel'] },
  { title: 'Mind', items: ['Entrepreneurship', 'Investing', 'Tech', 'Languages', 'Meditation', 'Self-growth', 'Science'] },
];

export const MIN_INTERESTS = 3;
export const MAX_INTERESTS = 10;

export const BODY_TYPES: { value: BodyType; label: string }[] = [
  { value: 'slim', label: 'Slim' },
  { value: 'athletic', label: 'Athletic' },
  { value: 'average', label: 'Average' },
  { value: 'curvy', label: 'Curvy' },
  { value: 'muscular', label: 'Muscular' },
  { value: 'full-figured', label: 'Full-figured' },
];

export const FREQUENCIES: { value: Frequency; label: string }[] = [
  { value: 'never', label: 'Never' },
  { value: 'rarely', label: 'Rarely' },
  { value: 'socially', label: 'Socially' },
  { value: 'often', label: 'Often' },
];

export const EXERCISE: { value: Exercise; label: string }[] = [
  { value: 'never', label: 'Never' },
  { value: 'sometimes', label: 'Sometimes' },
  { value: 'regularly', label: 'Regularly' },
  { value: 'daily', label: 'Daily' },
];

export const KIDS: { value: KidsPlan; label: string }[] = [
  { value: 'want', label: 'Yes, someday' },
  { value: 'open', label: 'Open to it' },
  { value: 'dont-want', label: 'Not for me' },
  { value: 'have-and-want-more', label: 'Have kids, want more' },
  { value: 'have-and-done', label: 'Have kids, all set' },
];

export const RELIGIONS = ['Christian', 'Catholic', 'Jewish', 'Muslim', 'Hindu', 'Buddhist', 'Spiritual', 'Agnostic', 'Atheist', 'Other'];

export const IMPORTANCE: { value: Importance; label: string }[] = [
  { value: 'not-important', label: 'Not important' },
  { value: 'somewhat', label: 'Somewhat' },
  { value: 'very', label: 'Very important' },
];

export const DIETS: { value: Diet; label: string }[] = [
  { value: 'anything', label: 'Eat anything' },
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'vegan', label: 'Vegan' },
  { value: 'halal', label: 'Halal' },
  { value: 'kosher', label: 'Kosher' },
  { value: 'other', label: 'Other' },
];

export const SCHEDULES: { value: Schedule; label: string }[] = [
  { value: 'early-bird', label: 'Early bird' },
  { value: 'night-owl', label: 'Night owl' },
  { value: 'flexible', label: 'Flexible' },
];

export const DISTANCES_KM = [10, 25, 50, 100, 250];

/** Cities offered when the member prefers not to share GPS location. */
export const CITIES: Location[] = [
  { city: 'Toronto', latitude: 43.6532, longitude: -79.3832 },
  { city: 'Montreal', latitude: 45.5019, longitude: -73.5674 },
  { city: 'Vancouver', latitude: 49.2827, longitude: -123.1207 },
  { city: 'Calgary', latitude: 51.0447, longitude: -114.0719 },
  { city: 'Ottawa', latitude: 45.4215, longitude: -75.6972 },
  { city: 'New York', latitude: 40.7128, longitude: -74.006 },
  { city: 'Los Angeles', latitude: 34.0522, longitude: -118.2437 },
  { city: 'Chicago', latitude: 41.8781, longitude: -87.6298 },
  { city: 'Miami', latitude: 25.7617, longitude: -80.1918 },
  { city: 'London', latitude: 51.5072, longitude: -0.1276 },
  { city: 'Tel Aviv', latitude: 32.0853, longitude: 34.7818 },
  { city: 'Sydney', latitude: -33.8688, longitude: 151.2093 },
];

export function cmToFeetInches(cm: number): string {
  const totalInches = Math.round(cm / 2.54);
  return `${Math.floor(totalInches / 12)}'${totalInches % 12}"`;
}

/** How a member's family plans read on their profile. */
export const KIDS_ON_PROFILE: Record<string, string> = {
  want: 'Wants kids',
  open: 'Open to kids',
  'dont-want': "Doesn't want kids",
  'have-and-want-more': 'Has kids, wants more',
  'have-and-done': 'Has kids',
};
