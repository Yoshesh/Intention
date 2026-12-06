/**
 * Client for the photo-analysis server (see server/).
 *
 * The server checks each photo: a real, personal photo of one adult, face visible in the main photo,
 * appropriate, not found online, and the same person as the member's other photos. Nothing about
 * how anyone looks is scored.
 *
 * Set EXPO_PUBLIC_API_URL to the server's address. Without it (as in the demo preview) Claude
 * checks the photo directly in the page.
 */

import { DUPLICATE_REASON, photoPrompt, photoVerdict, type PhotoAnswer } from './aiPrompts';
import { apiEnabled, imageFromDataUri, post } from './api';
import { askClaude } from './claudeInPage';

export interface PhotoCheck {
  accepted: boolean;
  /** Why a photo was turned down, in words the member can act on. */
  reason?: string;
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
  if (existing.some((uri) => imageFromDataUri(uri)?.data === base64)) return { accepted: false, reason: DUPLICATE_REASON };
  const others = existing
    .map(imageFromDataUri)
    .filter((x): x is { data: string; mediaType: string } => !!x)
    .slice(0, 3);
  if (!apiEnabled) {
    // Inside Claude (the web preview), ask Claude directly. Elsewhere with no server, accept unchecked.
    // (No web search here: the reverse image search runs on the server only.)
    const asked = await askClaude<PhotoAnswer>(photoPrompt(others.length), [{ data: base64, mediaType }, ...others], 'default');
    return asked.ok ? photoVerdict(asked.value, others.length > 0, main) : { accepted: true };
  }
  const body = await post<PhotoCheck>('/photos/analyze', { image: base64, mediaType, others, main });
  // The server only lets a profile use photos it checked itself, so a failed check can't be skipped.
  if (!body) return { accepted: false, reason: 'We couldn’t check this photo just now. Check your connection and try again.' };
  return { accepted: !!body.accepted, reason: body.reason };
}
