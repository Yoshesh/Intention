import { selfiePrompt, selfieVerdict, type SelfieAnswer } from './aiPrompts';
import { apiEnabled, imageFromDataUri, post } from './api';
import { askClaude } from './claudeInPage';

/** Gestures we ask for in the verification selfie. Keep the ids in step with server/src/verification.ts. */
export const CHALLENGES = [
  { id: 'thumbs-up', emoji: '👍', ask: 'give a thumbs up', past: 'giving a thumbs up' },
  { id: 'touch-nose', emoji: '👃', ask: 'touch your nose with one finger', past: 'touching your nose' },
  { id: 'three-fingers', emoji: '3️⃣', ask: 'hold up three fingers', past: 'holding up three fingers' },
  { id: 'hand-cheek', emoji: '🤚', ask: 'rest a hand on your cheek', past: 'resting a hand on your cheek' },
  { id: 'peace', emoji: '✌️', ask: 'make a peace sign', past: 'making a peace sign' },
  { id: 'wave', emoji: '👋', ask: 'wave at the camera', past: 'waving at the camera' },
] as const;
export type Challenge = (typeof CHALLENGES)[number];

export function randomChallenge(not?: Challenge['id']): Challenge {
  const options = CHALLENGES.filter((c) => c.id !== not);
  return options[Math.floor(Math.random() * options.length)];
}

export type VerificationStatus = 'verified' | 'failed' | 'unavailable';

export interface VerificationResult {
  status: VerificationStatus;
  reason?: string;
  /** True when nothing could compare it (no server, no Claude): the selfie was taken but not checked. */
  demo?: boolean;
}

/**
 * Sends a live selfie and the profile photos to the server, which checks the selfie is live,
 * shows the requested gesture, and matches the photos. The selfie is not stored.
 */
export async function verifySelfie(selfieBase64: string, mediaType: string, challenge: Challenge, photos: string[]): Promise<VerificationResult> {
  const profilePhotos = photos.map(imageFromDataUri).filter((p) => p !== null);
  if (!profilePhotos.length) return { status: 'failed', reason: 'Add your profile photos first, then verify.' };
  if (!apiEnabled) {
    // Inside Claude (the web preview), ask Claude directly.
    const asked = await askClaude<SelfieAnswer>(selfiePrompt(challenge, profilePhotos.length), [{ data: selfieBase64, mediaType }, ...profilePhotos]);
    if (asked.ok) return selfieVerdict(asked.value, challenge);
    if (asked.code === 'unavailable') return { status: 'verified', demo: true };
    return { status: 'unavailable', reason: 'We couldn’t complete the check right now. You can carry on and verify later from your profile.' };
  }
  const res = await post<VerificationResult>('/verify/selfie', {
    selfie: { data: selfieBase64, mediaType },
    challenge: challenge.id,
    photos: profilePhotos,
  });
  if (!res || !['verified', 'failed', 'unavailable'].includes(res.status)) {
    return { status: 'unavailable', reason: 'We couldn’t reach the check right now. You can carry on and verify later from your profile.' };
  }
  return { status: res.status, reason: res.reason };
}
