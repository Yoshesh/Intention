import { tipsPrompt } from './aiPrompts';
import { apiEnabled, imageFromDataUri, post } from './api';
import { askClaude, pageClaude } from './claudeInPage';
import { ageOn } from './matching';
import { KIDS_ON_PROFILE } from './options';
import type { Profile } from './types';

/** Same shape as server/src/tips.ts. */
export type TipArea = 'bio' | 'photos' | 'interests' | 'lifestyle' | 'verification';

export interface Tip {
  area: TipArea;
  title: string;
  suggestion: string;
  example: string | null;
}

export interface ProfileTips {
  summary: string;
  strengths: string[];
  tips: Tip[];
  /** 'ai' when the coach on the server wrote these, 'quick' for the on-device checks. */
  source: 'ai' | 'quick';
}

/** Lines that appear on thousands of profiles and say little about the person writing them. */
const GENERIC = [
  'love to laugh',
  'work hard play hard',
  'partner in crime',
  'love to travel',
  'just ask',
  'looking for my person',
  'down to earth',
  'easy going',
  'easygoing',
  'fluent in sarcasm',
  'netflix and',
  'not good at this',
  'living my best life',
  'no drama',
  'good vibes',
  'sample profile',
];

/** On-device tips, used when the AI coach isn't available. Pure: exported for tests. */
export function quickTips(p: Profile): ProfileTips {
  const tips: Tip[] = [];
  const strengths: string[] = [];
  const bio = p.bio.trim();
  const lower = bio.toLowerCase();
  const photos = p.photos?.length ?? 0;
  const cliche = GENERIC.find((g) => lower.includes(g));

  if (!bio) {
    tips.push({
      area: 'bio',
      title: 'Say a little about you',
      suggestion: 'An empty bio leaves your match guessing. Two honest sentences about an ordinary day and what you hope to build are plenty.',
      example: p.interests[0] ? `Most Sundays you'll find me ${p.interests[0].toLowerCase()}. I'm hoping to find someone to share the ordinary days with.` : null,
    });
  } else if (cliche) {
    tips.push({
      area: 'bio',
      title: 'Swap the familiar line for your own',
      suggestion: `"${cliche}" shows up on a lot of profiles. Replace it with a detail only you could write, like something you did last weekend.`,
      example: null,
    });
  } else if (bio.length < 80) {
    tips.push({
      area: 'bio',
      title: 'Give them something to ask about',
      suggestion: 'Your bio is short. Add one specific detail, a place, a habit, a small obsession, so your match has an easy first question.',
      example: null,
    });
  } else {
    strengths.push('Your bio has real detail in it.');
  }

  if (photos < 3) {
    tips.push({
      area: 'photos',
      title: photos ? 'Add a photo of you doing something' : 'Add a few real photos',
      suggestion: 'Three or more recent photos help: a clear smile in natural light, one full-length, and one doing something you love. Skip heavy filters and sunglasses.',
      example: null,
    });
  } else {
    strengths.push(`You have ${photos} photos, enough to get a real sense of you.`);
  }

  if (!p.verified) {
    tips.push({
      area: 'verification',
      title: 'Verify with a quick selfie',
      suggestion: 'Verified members get more trust from their match. It takes a few seconds and shows your photos are really you.',
      example: null,
    });
  } else {
    strengths.push("You're verified, so your match knows you're real.");
  }

  if (p.interests.length > 8) {
    tips.push({
      area: 'interests',
      title: 'Keep the interests you light up about',
      suggestion: `You've picked ${p.interests.length}. Trimming to the five you could talk about for an hour makes them feel more like you.`,
      example: null,
    });
  } else if (p.interests.length < 5) {
    tips.push({
      area: 'interests',
      title: 'Add a couple more interests',
      suggestion: 'A few more give your match more ways in, and help us find someone you click with.',
      example: null,
    });
  } else {
    strengths.push(`${p.interests.slice(0, 2).join(' and ')} give your match an easy way in.`);
  }

  const summary = !tips.length
    ? 'Your profile already sounds like a real person. Nice work.'
    : tips.length === 1
      ? "You're nearly there. One small change will make your profile feel even more like you."
      : 'A few small changes will help your match get to know the real you.';
  return { summary, strengths: strengths.slice(0, 3), tips: tips.slice(0, 5), source: 'quick' };
}

function facts(p: Profile) {
  return {
    firstName: p.firstName,
    age: ageOn(p.birthdate),
    bio: p.bio,
    interests: p.interests,
    lifestyle: [KIDS_ON_PROFILE[p.lifestyle.kids], p.lifestyle.religion, `Drinks ${p.lifestyle.drinking}`, `Exercises ${p.lifestyle.exercise}`].filter(Boolean) as string[],
    photoCount: p.photos?.length ?? 0,
    verified: !!p.verified,
  };
}

function usable(t: unknown): t is Omit<ProfileTips, 'source'> {
  const x = t as Partial<ProfileTips> | null;
  return !!x && typeof x.summary === 'string' && Array.isArray(x.tips);
}

function tidy(t: Omit<ProfileTips, 'source'>): Omit<ProfileTips, 'source'> {
  const areas: TipArea[] = ['bio', 'photos', 'interests', 'lifestyle', 'verification'];
  return {
    summary: t.summary,
    strengths: (Array.isArray(t.strengths) ? t.strengths : []).filter((x) => typeof x === 'string').slice(0, 3),
    tips: t.tips
      .filter((x) => x && typeof x.title === 'string' && typeof x.suggestion === 'string')
      .map((x) => ({ ...x, area: areas.includes(x.area) ? x.area : 'bio', example: typeof x.example === 'string' && x.example ? x.example : null }))
      .slice(0, 5),
  };
}

/** Where AI tips can come from here: our server, Claude in the page (web preview), or nowhere. */
export async function aiCoach(): Promise<'server' | 'page' | null> {
  if (apiEnabled) return 'server';
  return (await pageClaude()) ? 'page' : null;
}

/**
 * Tips for the profile. From the server's AI coach when there is one; from Claude in the page
 * only when `askPage` is set (it spends the viewer's Claude usage, so only on a tap);
 * otherwise the on-device quick tips.
 */
export async function getProfileTips(p: Profile, { askPage = false } = {}): Promise<ProfileTips> {
  const photos = (p.photos ?? []).slice(0, 4).map(imageFromDataUri).filter((x) => x !== null);
  if (apiEnabled) {
    const res = await post<Omit<ProfileTips, 'source'>>('/profile/tips', { profile: facts(p), photos });
    return usable(res) ? { ...tidy(res), source: 'ai' } : quickTips(p);
  }
  if (askPage) {
    const f = facts(p);
    const text = [
      `First name: ${f.firstName}, age ${f.age}`,
      `Bio: ${f.bio ? `"${f.bio}"` : '(empty)'}`,
      `Interests: ${f.interests.join(', ') || '(none)'}`,
      `Lifestyle: ${f.lifestyle.join(' · ')}`,
      `Photos: ${f.photoCount}`,
      `Selfie-verified: ${f.verified ? 'yes' : 'no'}`,
    ].join('\n');
    const asked = await askClaude<unknown>(tipsPrompt(text, photos.length), photos);
    if (asked.ok && usable(asked.value)) return { ...tidy(asked.value), source: 'ai' };
  }
  return quickTips(p);
}
