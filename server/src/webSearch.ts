/**
 * Reverse image search: is this photo already out on the web? Uses Google Cloud Vision's web
 * detection, which looks the image up against Google's index of images on public pages.
 *
 * A photo that appears on several web pages (a celebrity, a model, a stock or press photo) isn't
 * someone's own profile photo. One or two matches are allowed, since members may have the same
 * photo on their own public social profile.
 *
 * Set GOOGLE_VISION_API_KEY to turn this on. Without it, or if Google can't be reached, the photo
 * isn't searched (the Claude check and the selfie match still apply).
 */

const KEY = process.env.GOOGLE_VISION_API_KEY;
/** Web pages (or identical copies) showing the photo before we call it "found online". */
export const FOUND_ONLINE_AT = 3;

export const webSearchEnabled = !!KEY;

export interface WebMatches {
  /** Identical copies of the image found on the web. */
  fullMatches: number;
  /** Web pages that show the image (or a crop or resize of it). */
  pages: number;
}

export function isFoundOnline(m: WebMatches): boolean {
  return m.pages >= FOUND_ONLINE_AT || m.fullMatches >= FOUND_ONLINE_AT;
}

interface VisionResponse {
  responses?: { webDetection?: { fullMatchingImages?: unknown[]; pagesWithMatchingImages?: unknown[] }; error?: { message?: string } }[];
}

/** Looks the photo up on the web. Null when search is off or failed. */
export async function findOnWeb(base64: string): Promise<WebMatches | null> {
  if (!KEY) return null;
  try {
    const res = await fetch(`https://vision.googleapis.com/v1/images:annotate?key=${encodeURIComponent(KEY)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requests: [{ image: { content: base64 }, features: [{ type: 'WEB_DETECTION', maxResults: 20 }] }] }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const r = ((await res.json()) as VisionResponse).responses?.[0];
    if (!r || r.error) return null;
    return {
      fullMatches: r.webDetection?.fullMatchingImages?.length ?? 0,
      pages: r.webDetection?.pagesWithMatchingImages?.length ?? 0,
    };
  } catch {
    return null;
  }
}
