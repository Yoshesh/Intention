/**
 * The Intention API server (see server/). Set EXPO_PUBLIC_API_URL to turn on the AI features:
 * photo checks, selfie verification and profile tips. Without it (as in the demo preview),
 * each feature falls back to a simple on-device version.
 */
const API_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');

export const apiEnabled = Boolean(API_URL);

/** POSTs JSON to the server. Returns null when there's no server, it fails, or it can't be reached. */
export async function post<T>(path: string, body: unknown): Promise<T | null> {
  if (!API_URL) return null;
  try {
    const res = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

/** Splits a `data:image/jpeg;base64,...` URI into what the server expects. */
export function imageFromDataUri(uri: string): { data: string; mediaType: string } | null {
  const m = /^data:(image\/[a-z+]+);base64,(.+)$/.exec(uri);
  return m ? { mediaType: m[1], data: m[2] } : null;
}
