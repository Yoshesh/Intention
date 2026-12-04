import { z } from 'zod';

/**
 * Selfie verification: the member takes a live selfie while doing a gesture we pick at random,
 * and we check it against their profile photos. The random gesture makes it hard to pass with
 * an old photo or a picture of someone else.
 */
export const CHALLENGES = {
  'thumbs-up': 'giving a thumbs up',
  'touch-nose': 'touching their nose with one finger',
  'three-fingers': 'holding up three fingers',
  'hand-cheek': 'resting a hand on their cheek',
  peace: 'making a peace sign',
  wave: 'waving at the camera with an open hand',
} as const;
export type ChallengeId = keyof typeof CHALLENGES;

/** The same gestures, said to the member ("We couldn't see you …"). */
const TO_MEMBER: Record<ChallengeId, string> = {
  'thumbs-up': 'giving a thumbs up',
  'touch-nose': 'touching your nose',
  'three-fingers': 'holding up three fingers',
  'hand-cheek': 'resting a hand on your cheek',
  peace: 'making a peace sign',
  wave: 'waving at the camera',
};

export function isChallengeId(x: unknown): x is ChallengeId {
  return typeof x === 'string' && Object.hasOwn(CHALLENGES, x);
}

export const SelfieAssessment = z.object({
  live_selfie: z
    .boolean()
    .describe(
      'Looks like a photo just taken with a phone front camera. False for a photo of a printed picture or of another screen, a screenshot, a drawing, or an AI-generated or heavily edited image.',
    ),
  one_face_visible: z.boolean().describe('Exactly one person, with their face clearly visible and not covered.'),
  challenge_done: z.boolean().describe('The person is clearly doing the requested gesture.'),
  same_person: z
    .boolean()
    .describe(
      'The selfie and every profile photo show the same person. False if any profile photo appears to show someone else, or if you cannot tell.',
    ),
});
export type SelfieAssessment = z.infer<typeof SelfieAssessment>;

export type VerificationStatus = 'verified' | 'failed' | 'unavailable';

export interface VerificationResult {
  status: VerificationStatus;
  /** What to do next, in words the member can act on. */
  reason?: string;
}

/** Turns the model's assessment into the app's answer. Exported for tests. */
export function toVerification(a: SelfieAssessment, challenge: ChallengeId): VerificationResult {
  if (!a.live_selfie) {
    return { status: 'failed', reason: 'That doesn’t look like a live selfie. Please take a new one with your front camera, not a photo of a photo or screen.' };
  }
  if (!a.one_face_visible) {
    return { status: 'failed', reason: 'We need to see just your face clearly. Try again in good light, facing the camera.' };
  }
  if (!a.challenge_done) {
    return { status: 'failed', reason: `We couldn’t see you ${TO_MEMBER[challenge]}. Give it another go.` };
  }
  if (!a.same_person) {
    return { status: 'failed', reason: 'Your selfie doesn’t seem to match your profile photos. Make sure every photo is of you, then try again.' };
  }
  return { status: 'verified' };
}
