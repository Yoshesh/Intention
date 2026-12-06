/**
 * Push notifications through Expo's push service (the app registers an Expo push token).
 * Set EXPO_ACCESS_TOKEN if "enhanced push security" is turned on for the project.
 */
import type { Db } from './db.js';
import { pushTokens, removePushTokens } from './store.js';

export interface Push {
  title: string;
  body: string;
  /** Which tab the app opens when the notification is tapped. */
  data?: { screen: 'matches' | 'chat' };
}

/** Sends to every device the member signed in on. Best-effort: failures are logged, never thrown. */
export async function notify(db: Db, userId: string, push: Push): Promise<void> {
  const tokens = pushTokens(db, userId);
  if (!tokens.length || process.env.PUSH_DISABLED === '1') return;
  try {
    const res = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.EXPO_ACCESS_TOKEN ? { Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` } : {}),
      },
      body: JSON.stringify(tokens.map((to) => ({ to, sound: 'default', title: push.title, body: push.body, data: push.data ?? {} }))),
    });
    const out = (await res.json().catch(() => null)) as { data?: { status: string; details?: { error?: string } }[] } | null;
    // Forget tokens for apps that were uninstalled.
    const dead = tokens.filter((_, i) => out?.data?.[i]?.details?.error === 'DeviceNotRegistered');
    if (dead.length) removePushTokens(db, dead);
  } catch (e) {
    console.error('push failed:', e instanceof Error ? e.message : e);
  }
}
