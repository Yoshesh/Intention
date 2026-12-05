/**
 * The questions we ask Claude when the app talks to it directly (the web preview), and how the
 * answers become decisions. They mirror server/src/assessment.ts and server/src/verification.ts;
 * __tests__/ai.test.ts checks that both reach the same verdicts.
 */
import type { Challenge } from './verification';

export type SamePerson = 'yes' | 'unsure' | 'clearly_not';

export interface PhotoAnswer {
  real_photograph: boolean;
  /** How many people are in the photo: 0 for a landscape, campfire, pet or object. */
  person_count: number;
  face_visible: boolean;
  appears_minor: boolean;
  appropriate: boolean;
  /** A press, red-carpet, stage, magazine, promotional or stock image, or one with a watermark or credit. */
  published_image: boolean;
  /** Whether the new photo shows the same person as the member's other photos. Only "clearly_not" turns it away. */
  same_person_as_others: SamePerson;
  /** The new photo is the same shot as one already on the profile (even cropped, filtered or flipped). */
  duplicate_of_other: boolean;
  looks_score: number;
}

/** The question for one new profile photo; `others` is how many of the member's photos come after it. */
export function photoPrompt(others: number): string {
  const intro =
    others > 0
      ? `The FIRST image is a photo someone wants to add to their profile. The other ${others} image${others === 1 ? ' is a photo' : 's are photos'} already on their profile.`
      : 'The image is a photo someone wants to use on their profile.';
  return `You review profile photos for Intention, a dating app for people seeking serious relationships. ${intro}

Check the FIRST image:
- real_photograph (true/false): a genuine camera photo. False for drawings, cartoons, avatars, AI-generated or heavily edited images, screenshots, memes, and photos of a poster, magazine or another screen.
- person_count (a number): how many people are clearly in the photo. 0 if there is nobody, such as a landscape, a campfire, food, a pet or an object.

Then answer true or false:
- face_visible: their face can be seen, at least partly. A face that is small in a full-body or activity shot, turned to the side, or behind sunglasses or a hat still counts. False only if the face can't be seen at all (from behind, fully covered, cropped out, or too far away to make out).
- appears_minor: true only if the person ${MINOR}
- appropriate: no nudity, sexual content, violence or hateful symbols.
- published_image: true if it looks like a picture from the internet rather than the member's own photo: a press or news photo, red carpet or event backdrop, on stage or at a podium, a TV, podcast or interview set, a magazine cover or editorial shoot, an advertisement, promotional or stock photo, a heavily retouched professional portrait, a meme or image with text overlaid, a screenshot of a social media post, or anything with a watermark, logo or photo credit. Everyday photos, including nice ones taken by friends or on holiday, are false. Judge the photo itself; do not try to work out who the person is.
- same_person_as_others ("yes", "unsure" or "clearly_not"): ${
    others > 0
      ? 'Compare the first image with the other images. Different photos of the same person often look very different: lighting, angle, distance, camera, expression, hair, beard, glasses, makeup, weight, clothes, season and a few years of age all change. Answer "yes" if it could well be the same person, "unsure" if you can’t tell, and "clearly_not" only if it is obviously someone else, such as a different gender or decades apart in age. When in doubt, "unsure". Do not try to work out who anyone is.'
      : '"yes" (there are no other photos).'
  }
- duplicate_of_other: ${
    others > 0
      ? 'true only if the first image is clearly the very same shot as one of the others (identical pose, expression, clothes and background), even if cropped, resized, mirrored, filtered or re-saved. Two different photos taken moments apart are not duplicates. When in doubt, false.'
      : 'always false (there are no other photos).'
  }

Also give looks_score, 1 to 10, for how appealing the photo is likely to be to a typical dating-app viewer (5.5 is average). It is never shown to anyone; it only sets a starting point for matching. Base it only on grooming, styling, expression, posture, photo quality, lighting and framing. Never let race, ethnicity, skin tone, national origin, religion or religious dress, disability, or body size affect it.

Reply with only JSON like {"real_photograph": true, "person_count": 1, "face_visible": true, "appears_minor": false, "appropriate": true, "published_image": false, "same_person_as_others": "yes", "duplicate_of_other": false, "looks_score": 6.0}`;
}

/** Shared with the server prompt so both describe a minor the same way. */
export const MINOR =
  "clearly looks under 18, such as a child or a young teenager. False for anyone who could reasonably be an adult, including young-looking people in their twenties. Don't guess from a smooth face, a small build or a casual photo.";

/** Claude's JSON sometimes says "true"/"false" as text; anything else unclear counts as false. */
const yes = (v: unknown) => v === true || (typeof v === 'string' && v.trim().toLowerCase() === 'true');
/** Only a definite "clearly someone else" counts; yes, unsure, or anything unclear lets the photo through. */
const clearlyNot = (v: unknown) => typeof v === 'string' && /^\s*clearly[_ ]not\s*$/i.test(v);

export const PUBLISHED_REASON =
  'This looks like a photo from the internet, not one of yours. Please use a personal photo of you that isn’t published online.';
export const NOT_SAME_REASON = 'This looks like a different person from your other photos. Every photo on your profile has to be you.';
export const NO_PERSON_REASON = 'We couldn’t see anyone in this photo. Please use a photo of you.';
export const FIRST_PHOTO_FACE_REASON = 'For your first photo, use one where we can see your face. Full-body and activity shots are great after that.';
export const DUPLICATE_REASON = 'You’ve already added this photo. Try a different one so your match sees more of you.';

/** A count from Claude's JSON; when it's missing, assume one person rather than turn a photo away. */
function countOf(v: unknown): number {
  const n = typeof v === 'string' ? Number(v.trim()) : v;
  return typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.round(n)) : 1;
}

/** Same rules as the server's toResult. */
export function photoVerdict(raw: PhotoAnswer, hasOtherPhotos = false): { accepted: boolean; reason?: string; score: number | null } {
  const a = {
    real_photograph: yes(raw?.real_photograph),
    person_count: countOf(raw?.person_count),
    face_visible: yes(raw?.face_visible),
    // Only a clear "looks under 18" turns a photo away; members already confirmed they're 18+ at sign-up.
    appears_minor: yes(raw?.appears_minor),
    appropriate: yes(raw?.appropriate),
    // These two only turn a photo away on a clear answer, so a vague reply never blocks a real member.
    published_image: yes(raw?.published_image),
    same_person_as_others: clearlyNot(raw?.same_person_as_others) ? ('clearly_not' as const) : ('yes' as const),
    duplicate_of_other: yes(raw?.duplicate_of_other),
    looks_score: raw?.looks_score,
  };
  if (!a.real_photograph) {
    return { accepted: false, reason: 'This doesn’t look like a real photo of you. Please use a genuine, recent photo — no drawings, AI images or pictures of someone else.', score: null };
  }
  if (a.person_count === 0) return { accepted: false, reason: NO_PERSON_REASON, score: null };
  if (a.appears_minor) return { accepted: false, reason: 'This photo can’t be used. Intention is for adults only.', score: null };
  if (!a.appropriate) return { accepted: false, reason: 'This photo isn’t suitable for a profile. Please choose another.', score: null };
  if (a.person_count > 1) return { accepted: false, reason: 'Please use a photo of just you, without other people.', score: null };
  // Only the first photo has to show their face; later ones can be full-body or activity shots.
  if (!hasOtherPhotos && !a.face_visible) return { accepted: false, reason: FIRST_PHOTO_FACE_REASON, score: null };
  if (a.published_image) return { accepted: false, reason: PUBLISHED_REASON, score: null };
  if (hasOtherPhotos && a.duplicate_of_other) return { accepted: false, reason: DUPLICATE_REASON, score: null };
  if (hasOtherPhotos && a.same_person_as_others === 'clearly_not') return { accepted: false, reason: NOT_SAME_REASON, score: null };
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
