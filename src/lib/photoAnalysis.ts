/**
 * Client for the photo-analysis server (see server/).
 *
 * The server checks each photo (a real photo of one adult, face visible in the first photo, appropriate)
 * and returns a hidden 1–10 looks score used only to seed the member's hidden
 * match rating. The score is never shown in the app.
 *
 * Set EXPO_PUBLIC_API_URL to the server's address to turn analysis on. Without
 * it (as in the demo preview) photos are accepted and the rating starts at the default.
 */

import { DUPLICATE_REASON, photoPrompt, photoVerdict, type PhotoAnswer } from './aiPrompts';
import { apiEnabled, imageFromDataUri, post } from './api';
import { askClaude } from './claudeInPage';

export interface PhotoCheck {
  accepted: boolean;
  /** Why a photo was turned down, in words the member can act on. */
  reason?: string;
  /** Hidden looks score, 1–10, or null when not analysed. Never display this. */
  score: number | null;
}

export const photoAnalysisEnabled = apiEnabled;

/**
 * Checks a new profile photo. `existing` are the member's other photos (data URIs), so the
 * check can make sure every photo shows the same person.
 */
export async function checkPhoto(
  base64: string,
  mediaType: string,
  existing: string[] = [],
  { main = existing.length === 0 }: { main?: boolean } = {},
): Promise<PhotoCheck> {
  // The very same file twice: no need to ask anyone.
  if (existing.some((uri) => imageFromDataUri(uri)?.data === base64)) return { accepted: false, reason: DUPLICATE_REASON, score: null };
  const others = existing
    .map(imageFromDataUri)
    .filter((x): x is { data: string; mediaType: string } => !!x)
    .slice(0, 3);
  if (!apiEnabled) {
    // Inside Claude (the web preview), ask Claude directly. Elsewhere with no server, accept unchecked.
    // (No web search here: the reverse image search runs on the server only.)
    const asked = await askClaude<PhotoAnswer>(photoPrompt(others.length), [{ data: base64, mediaType }, ...others], 'default');
    return asked.ok ? photoVerdict(asked.value, others.length > 0, main) : { accepted: true, score: null };
  }
  const body = await post<PhotoCheck>('/photos/analyze', { image: base64, mediaType, others, main });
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
