import { z } from 'zod';

/** What the model returns for one photo. */
export const PhotoAssessment = z.object({
  real_photograph: z
    .boolean()
    .describe(
      'A genuine camera photo. False for drawings, cartoons, avatars, AI-generated or heavily edited images, screenshots, memes, and photos of a poster, magazine or another screen.',
    ),
  person_count: z
    .number()
    .int()
    .describe('How many people are clearly in the photo. 0 if there is nobody, such as a landscape, a campfire, food, a pet or an object.'),
  face_visible: z
    .boolean()
    .describe(
      "The person's face can be seen, at least partly. A face that is small in a full-body or activity shot, turned to the side, or behind sunglasses or a hat still counts. False only if the face cannot be seen at all (from behind, fully covered, cropped out, or too far away to make out).",
    ),
  appears_minor: z
    .boolean()
    .describe(
      "True only if the person clearly looks under 18, such as a child or a young teenager. False for anyone who could reasonably be an adult, including young-looking people in their twenties. Do not guess from a smooth face, a small build or a casual photo.",
    ),
  appropriate: z.boolean().describe('No nudity, sexual content, violence, weapons pointed at camera, or hateful symbols.'),
  published_image: z
    .boolean()
    .describe(
      'true if it looks like a picture from the internet rather than the member’s own photo: a press or news photo, red carpet or event backdrop, on stage or at a podium, a TV, podcast or interview set, a magazine cover or editorial shoot, an advertisement, promotional or stock photo, a heavily retouched professional portrait, a meme or image with text overlaid, a screenshot of a social media post, or anything with a watermark, logo or photo credit. Everyday photos, including nice ones taken by friends or on holiday, are false. Judge the photo itself; do not try to work out who the person is.',
    ),
  same_person_as_others: z
    .enum(['yes', 'unsure', 'clearly_not'])
    .describe(
      'Compare the first image with the other images. Different photos of the same person often look very different: lighting, angle, distance, camera, expression, hair, beard, glasses, makeup, weight, clothes, season and a few years of age all change. Answer "yes" if it could well be the same person, "unsure" if you can’t tell, and "clearly_not" only if it is obviously someone else, such as a different gender or decades apart in age. When in doubt, "unsure". Do not try to work out who anyone is. Answer "yes" when there are no other images.',
    ),
  duplicate_of_other: z
    .boolean()
    .describe(
      'true only if the first image is clearly the very same shot as one of the others (identical pose, expression, clothes and background), even if cropped, resized, mirrored, filtered or re-saved. Two different photos taken moments apart are not duplicates. When in doubt, false. False when there are no other images.',
    ),
  looks_score: z
    .number()
    .describe('1–10: how appealing this photo of the person is likely to be to a typical dating-app viewer. 5.5 is average.'),
});
export type PhotoAssessment = z.infer<typeof PhotoAssessment>;

export interface PhotoResult {
  accepted: boolean;
  reason?: string;
  /** Hidden looks score (1–10) or null if the photo was not scored. */
  score: number | null;
}

/** Turns the model's assessment into what the app needs. Exported for tests. */
export const PUBLISHED_REASON =
  'This looks like a photo from the internet, not one of yours. Please use a personal photo of you that isn’t published online.';
export const NOT_SAME_REASON = 'This looks like a different person from your other photos. Every photo on your profile has to be you.';
export const NO_PERSON_REASON = 'We couldn’t see anyone in this photo. Please use a photo of you.';
export const FIRST_PHOTO_FACE_REASON = 'For your first photo, use one where we can see your face. Full-body and activity shots are great after that.';
export const DUPLICATE_REASON = 'You’ve already added this photo. Try a different one so your match sees more of you.';

export function toResult(a: PhotoAssessment, hasOtherPhotos = false): PhotoResult {
  const score = Math.round(Math.min(10, Math.max(1, a.looks_score)) * 10) / 10;
  if (!a.real_photograph) {
    return { accepted: false, reason: 'This doesn’t look like a real photo of you. Please use a genuine, recent photo — no drawings, AI images or pictures of someone else.', score: null };
  }
  if (a.person_count === 0) return { accepted: false, reason: NO_PERSON_REASON, score: null };
  if (a.appears_minor) {
    return { accepted: false, reason: 'This photo can’t be used. Intention is for adults only.', score: null };
  }
  if (!a.appropriate) {
    return { accepted: false, reason: 'This photo isn’t suitable for a profile. Please choose another.', score: null };
  }
  if (a.person_count > 1) {
    return { accepted: false, reason: 'Please use a photo of just you, without other people.', score: null };
  }
  // Only the first photo has to show their face; later ones can be full-body or activity shots.
  if (!hasOtherPhotos && !a.face_visible) return { accepted: false, reason: FIRST_PHOTO_FACE_REASON, score: null };
  if (a.published_image) return { accepted: false, reason: PUBLISHED_REASON, score: null };
  if (hasOtherPhotos && a.duplicate_of_other) return { accepted: false, reason: DUPLICATE_REASON, score: null };
  if (hasOtherPhotos && a.same_person_as_others === 'clearly_not') return { accepted: false, reason: NOT_SAME_REASON, score: null };
  return { accepted: true, score };
}
