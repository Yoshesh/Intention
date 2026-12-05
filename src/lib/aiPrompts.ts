/**
 * The questions we ask Claude when the app talks to it directly (the web preview), and how the
 * answers become decisions. They mirror server/src/assessment.ts and server/src/verification.ts;
 * __tests__/ai.test.ts checks that both reach the same verdicts.
 */
import type { Challenge } from './verification';

export interface PhotoAnswer {
  real_photograph: boolean;
  single_person: boolean;
  face_clearly_visible: boolean;
  appears_minor: boolean;
  appropriate: boolean;
  looks_score: number;
}

export const PHOTO_PROMPT = `You review a photo someone wants to use on their profile on Intention, a dating app for people seeking serious relationships.

Check, answering true or false:
- real_photograph: a genuine camera photo of a real, ordinary person. False for landscapes, objects, pets, drawings, cartoons, avatars, AI-generated or heavily edited images, screenshots, memes, and photos of a celebrity, poster, magazine or another screen.
- single_person: exactly one person is the clear subject.
- face_clearly_visible: their face is visible and recognisable (not hidden, heavily filtered, or tiny).
- appears_minor: true only if the person clearly looks under 18, such as a child or a young teenager. False for anyone who could reasonably be an adult, including young-looking people in their twenties. Don't guess from a smooth face, a small build or a casual photo.
- appropriate: no nudity, sexual content, violence or hateful symbols.

Also give looks_score, 1 to 10, for how appealing the photo is likely to be to a typical dating-app viewer (5.5 is average). It is never shown to anyone; it only sets a starting point for matching. Base it only on grooming, styling, expression, posture, photo quality, lighting and framing. Never let race, ethnicity, skin tone, national origin, religion or religious dress, disability, or body size affect it.

Reply with only JSON like {"real_photograph": true, "single_person": true, "face_clearly_visible": true, "appears_minor": false, "appropriate": true, "looks_score": 6.0}`;

/** Claude's JSON sometimes says "true"/"false" as text; anything else unclear counts as false. */
const yes = (v: unknown) => v === true || (typeof v === 'string' && v.trim().toLowerCase() === 'true');

/** Same rules as the server's toResult. */
export function photoVerdict(raw: PhotoAnswer): { accepted: boolean; reason?: string; score: number | null } {
  const a = {
    real_photograph: yes(raw?.real_photograph),
    single_person: yes(raw?.single_person),
    face_clearly_visible: yes(raw?.face_clearly_visible),
    // Only a clear "looks under 18" turns a photo away; members already confirmed they're 18+ at sign-up.
    appears_minor: yes(raw?.appears_minor),
    appropriate: yes(raw?.appropriate),
    looks_score: raw?.looks_score,
  };
  if (!a.real_photograph) {
    return { accepted: false, reason: 'This doesn’t look like a real photo of you. Please use a genuine, recent photo — no drawings, AI images or pictures of someone else.', score: null };
  }
  if (a.appears_minor) return { accepted: false, reason: 'This photo can’t be used. Intention is for adults only.', score: null };
  if (!a.appropriate) return { accepted: false, reason: 'This photo isn’t suitable for a profile. Please choose another.', score: null };
  if (!a.single_person) return { accepted: false, reason: 'Please use a photo of just you, without other people.', score: null };
  if (!a.face_clearly_visible) return { accepted: false, reason: 'Please use a photo where your face is clearly visible.', score: null };
  const n = Number(a.looks_score);
  return { accepted: true, score: Number.isFinite(n) ? Math.round(Math.min(10, Math.max(1, n)) * 10) / 10 : null };
}

export interface SelfieAnswer {
  live_selfie: boolean;
  one_face_visible: boolean;
  challenge_done: boolean;
  same_person: boolean;
}

export function selfiePrompt(challenge: Challenge, photoCount: number): string {
  return `You help members of Intention, a dating app for serious relationships, prove their profile photos are really them. The member has agreed to this check.

The FIRST image is a selfie they just took with their front camera while we asked them to ${challenge.ask}. The other ${photoCount} image${photoCount === 1 ? ' is their profile photo' : 's are their profile photos'}.

Answer true or false:
- live_selfie: looks like a photo just taken with a phone or laptop camera; false for a photo of a printed picture or another screen, a screenshot, a drawing, or an AI-generated image.
- one_face_visible: exactly one person, face clearly visible.
- challenge_done: they are clearly doing what we asked (${challenge.ask}).
- same_person: the selfie and every profile photo show the same person. False if any profile photo shows someone else or no person, or if you cannot tell.

Only compare the images with each other; do not try to work out who the person is. Differences in hair, glasses, makeup, lighting or angle are normal.

Reply with only JSON like {"live_selfie": true, "one_face_visible": true, "challenge_done": true, "same_person": true}`;
}

/** Same rules as the server's toVerification. */
export function selfieVerdict(a: SelfieAnswer, challenge: Challenge): { status: 'verified' | 'failed'; reason?: string } {
  if (!a.live_selfie) return { status: 'failed', reason: 'That doesn’t look like a live selfie. Please take a new one with your front camera, not a photo of a photo or screen.' };
  if (!a.one_face_visible) return { status: 'failed', reason: 'We need to see just your face clearly. Try again in good light, facing the camera.' };
  if (!a.challenge_done) return { status: 'failed', reason: `We couldn’t see you ${challenge.past}. Give it another go.` };
  if (!a.same_person) return { status: 'failed', reason: 'Your selfie doesn’t seem to match your profile photos. Make sure every photo is of you, then try again.' };
  return { status: 'verified' };
}

export function tipsPrompt(facts: string, photoCount: number): string {
  return `You are a warm, honest profile coach for Intention, a dating app only for people looking for a serious relationship. Each member gets one match a day, so the profile has to help one person really get to know them.

Help the member sound and look like themselves, not polished:
- Bio: replace generic lines ("love to laugh", "partner in crime") with specifics only they could write. Quote their words when you point something out.
- Photos${photoCount ? ` (their ${photoCount} photo${photoCount === 1 ? ' is' : 's are'} attached)` : ''}: suggest recent, unfiltered photos in natural light, a clear smile, one full-length or doing-something photo, and photos that show their interests. Point out sunglasses, heavy filters, group shots, all-selfie sets, or photos that don't show them at all.
- Interests and lifestyle: suggest naming one they could talk about for an hour.
- Verification: if they are not verified, suggest the quick selfie check.

Never comment on their attractiveness, face, body, weight, skin, age or anything they cannot change. Never invent facts. Be kind and encouraging, like a good friend who tells the truth.

Their profile:
${facts}

Reply with only JSON: {"summary": "one warm sentence to them", "strengths": ["1 to 3 short things already working"], "tips": [{"area": "bio" | "photos" | "interests" | "lifestyle" | "verification", "title": "short headline", "suggestion": "1 to 3 sentences", "example": "for bio tips, a rewritten line in their voice using only their facts, else null"}]} with 2 to 5 tips, most helpful first.`;
}
