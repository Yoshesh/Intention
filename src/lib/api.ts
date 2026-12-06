/**
 * The Intention API server (see server/). Set EXPO_PUBLIC_API_URL to use it: accounts, profiles,
 * matching, chat, safety and the AI checks then all run there. Without it (as in the demo
 * preview) the app runs entirely on the device with sample members.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const API_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');

export const apiEnabled = Boolean(API_URL);

// ── The session token ───────────────────────────────────────────────────────
// Kept in the Keychain / Keystore on phones. (The web has no secure store: it uses local storage.)

const TOKEN_KEY = 'intention.session';
let token: string | null = null;

async function secureStore() {
  return Platform.OS === 'web' ? null : await import('expo-secure-store');
}

export async function loadToken(): Promise<string | null> {
  try {
    const s = await secureStore();
    token = s ? await s.getItemAsync(TOKEN_KEY) : await AsyncStorage.getItem(TOKEN_KEY);
  } catch {
    token = null;
  }
  return token;
}

export async function saveToken(t: string | null): Promise<void> {
  token = t;
  try {
    const s = await secureStore();
    if (s) await (t ? s.setItemAsync(TOKEN_KEY, t) : s.deleteItemAsync(TOKEN_KEY));
    else await (t ? AsyncStorage.setItem(TOKEN_KEY, t) : AsyncStorage.removeItem(TOKEN_KEY));
  } catch {
    // Best effort: the session still works until the app closes.
  }
}

// ── Requests ────────────────────────────────────────────────────────────────

/** A request the server answered with an error. `message` is written for members to read. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Called when the server says the session is no longer valid (so the app can sign out). */
let onSignedOut: (() => void) | null = null;
export function setSignedOutHandler(fn: (() => void) | null) {
  onSignedOut = fn;
}

function headers(): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    // Minutes east of UTC, so "today" and "tomorrow" on the server are the member's own.
    'X-Timezone-Offset': String(-new Date().getTimezoneOffset()),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

/** Calls the server. Throws ApiError with a readable message when it fails or can't be reached. */
export async function request<T>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<T> {
  if (!API_URL) throw new ApiError(0, 'The app isn’t connected to a server.');
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { method, headers: headers(), body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, 'Can’t reach Intention right now. Check your connection and try again.');
  }
  const json = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    if (res.status === 401 && token && !path.startsWith('/auth/')) onSignedOut?.();
    throw new ApiError(res.status, json.error ?? 'Something went wrong. Please try again.');
  }
  return json as T;
}

/** POSTs JSON for the best-effort AI features. Returns null when there's no server, it fails, or it can't be reached. */
export async function post<T>(path: string, body: unknown): Promise<T | null> {
  if (!API_URL) return null;
  try {
    return await request<T>('POST', path, body);
  } catch {
    return null;
  }
}

/** Splits a `data:image/jpeg;base64,...` URI into what the server expects. */
export function imageFromDataUri(uri: string): { data: string; mediaType: string } | null {
  const m = /^data:(image\/[a-z+]+);base64,(.+)$/.exec(uri);
  return m ? { mediaType: m[1], data: m[2] } : null;
}
