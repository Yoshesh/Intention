/**
 * Client for the photo-analysis server (see server/).
 *
 * The server checks each photo (a real photo of one adult, face clearly visible, appropriate)
 * and returns a hidden 1–10 looks score used only to seed the member's hidden
 * match rating. The score is never shown in the app.
 *
 * Set EXPO_PUBLIC_API_URL to the server's address to turn analysis on. Without
 * it (as in the demo preview) photos are accepted and the rating starts at the default.
 */

import { PHOTO_PROMPT, photoVerdict, type PhotoAnswer } from './aiPrompts';
import { apiEnabled, post } from './api';
import { askClaude } from './claudeInPage';

export interface PhotoCheck {
  accepted: boolean;
  /** Why a photo was turned down, in words the member can act on. */
  reason?: string;
  /** Hidden looks score, 1–10, or null when not analysed. Never display this. */
  score: number | null;
}

export const photoAnalysisEnabled = apiEnabled;

export async function checkPhoto(base64: string, mediaType: string): Promise<PhotoCheck> {
  if (!apiEnabled) {
    // Inside Claude (the web preview), ask Claude directly. Elsewhere with no server, accept unchecked.
    const asked = await askClaude<PhotoAnswer>(PHOTO_PROMPT, [{ data: base64, mediaType }], 'default');
    return asked.ok ? photoVerdict(asked.value) : { accepted: true, score: null };
  }
  const body = await post<PhotoCheck>('/photos/analyze', { image: base64, mediaType });
  // Analysis is best-effort: if the server is off or down, accept the photo unscored.
  // The selfie check still has to match it before the profile counts as verified.
  if (!body) return { accepted: true, score: null };
  return { accepted: !!body.accepted, reason: body.reason, score: typeof body.score === 'number' ? body.score : null };
}

/** Average of the scores we have for a member's photos, or null. */
export function averageScore(scores: (number | null)[]): number | null {
  const known = scores.filter((s): s is number => s != null);
  return known.length ? known.reduce((a, b) => a + b, 0) / known.length : null;
}
