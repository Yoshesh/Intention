import { z } from 'zod';

/** What the model returns for one photo. */
export const PhotoAssessment = z.object({
  real_photograph: z
    .boolean()
    .describe(
      'A genuine camera photo of a real, ordinary person. False for drawings, cartoons, avatars, AI-generated or heavily edited images, screenshots, memes, and photos of a celebrity, poster, magazine or another screen.',
    ),
  single_person: z.boolean().describe('Exactly one person is the clear subject of the photo.'),
  face_clearly_visible: z.boolean().describe("The person's face is visible and recognisable (not hidden, heavily filtered, or tiny)."),
  appears_minor: z
    .boolean()
    .describe(
      "True only if the person clearly looks under 18, such as a child or a young teenager. False for anyone who could reasonably be an adult, including young-looking people in their twenties. Do not guess from a smooth face, a small build or a casual photo.",
    ),
  appropriate: z.boolean().describe('No nudity, sexual content, violence, weapons pointed at camera, or hateful symbols.'),
  published_image: z
    .boolean()
    .describe(
      'True if it looks like a professionally published picture rather than a personal photo: a press or news photo, red carpet or event backdrop, on stage or at a podium, a TV or interview set, a magazine cover or shoot, promotional or stock photography, or it carries a watermark, logo or photo credit. Judge the photo itself; do not try to work out who the person is.',
    ),
  same_person_as_others: z
    .boolean()
    .describe(
      'True if the first image shows the same person as the other images (hair, glasses, makeup, weight, lighting, angle or a few years of age may differ). False only if it is clearly someone else. True when there are no other images. Compare the images with each other; do not try to work out who anyone is.',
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

export function toResult(a: PhotoAssessment, hasOtherPhotos = false): PhotoResult {
  const score = Math.round(Math.min(10, Math.max(1, a.looks_score)) * 10) / 10;
  if (!a.real_photograph) {
    return { accepted: false, reason: 'This doesn’t look like a real photo of you. Please use a genuine, recent photo — no drawings, AI images or pictures of someone else.', score: null };
  }
  if (a.appears_minor) {
    return { accepted: false, reason: 'This photo can’t be used. Intention is for adults only.', score: null };
  }
  if (!a.appropriate) {
    return { accepted: false, reason: 'This photo isn’t suitable for a profile. Please choose another.', score: null };
  }
  if (!a.single_person) {
    return { accepted: false, reason: 'Please use a photo of just you, without other people.', score: null };
  }
  if (!a.face_clearly_visible) {
    return { accepted: false, reason: 'Please use a photo where your face is clearly visible.', score: null };
  }
  if (a.published_image) return { accepted: false, reason: PUBLISHED_REASON, score: null };
  if (hasOtherPhotos && !a.same_person_as_others) return { accepted: false, reason: NOT_SAME_REASON, score: null };
  return { accepted: true, score };
}
