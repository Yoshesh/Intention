/**
 * Client for the photo-analysis server (see server/).
 *
 * The server checks each photo (one adult, face clearly visible, appropriate)
 * and returns a hidden 1–10 looks score used only to seed the member's hidden
 * match rating. The score is never shown in the app.
 *
 * Set EXPO_PUBLIC_API_URL to the server's address to turn analysis on. Without
 * it (as in the demo preview) photos are accepted and the rating starts at the default.
 */

export interface PhotoCheck {
  accepted: boolean;
  /** Why a photo was turned down, in words the member can act on. */
  reason?: string;
  /** Hidden looks score, 1–10, or null when not analysed. Never display this. */
  score: number | null;
}

const API_URL = process.env.EXPO_PUBLIC_API_URL;

export const photoAnalysisEnabled = Boolean(API_URL);

export async function checkPhoto(base64: string, mediaType: string): Promise<PhotoCheck> {
  if (!API_URL) return { accepted: true, score: null };
  try {
    const res = await fetch(`${API_URL.replace(/\/$/, '')}/photos/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: base64, mediaType }),
    });
    if (!res.ok) return { accepted: true, score: null }; // analysis is best-effort; never block sign-up on it
    const body = (await res.json()) as PhotoCheck;
    return { accepted: !!body.accepted, reason: body.reason, score: typeof body.score === 'number' ? body.score : null };
  } catch {
    return { accepted: true, score: null };
  }
}

/** Average of the scores we have for a member's photos, or null. */
export function averageScore(scores: (number | null)[]): number | null {
  const known = scores.filter((s): s is number => s != null);
  return known.length ? known.reduce((a, b) => a + b, 0) / known.length : null;
}
