/**
 * What the server does on its own, every minute, whether or not anyone has the app open:
 *  - Matching: everyone with a profile and no current match is matched as soon as there's someone
 *    who fits — a new member, someone whose match moved on, or someone whose "until tomorrow"
 *    wait is over at midnight. (Members who said "Not for me" today wait until their tomorrow.)
 *  - Telling them: a push for each new match they haven't seen yet ("Someone new to meet"), sent
 *    only between 8am and 10pm in their own time. Matches made overnight are announced at 8am.
 *  - The nudge: a match where nobody has written for a day gets one gentle push to both.
 */
import type { Db } from './db.js';
import { aiPicker, today, type Picker } from './matchmaker.js';
import { notify } from './push.js';
import { getProfile, getUser, localDay, localHour, otherOf, quietMatches, setNudged, setToldMatch, unmatchedUsers, untoldMatches } from './store.js';

/** Notifications about new matches only go out between these local hours. */
const WAKING_HOURS = { from: 8, to: 22 };
const QUIET_HOURS = 24;

export async function runJobs(db: Db, picker: Picker = aiPicker, at: Date = new Date()): Promise<void> {
  // 1. Match everyone who's free. today() skips anyone who's resting or was matched a moment ago.
  for (const user of unmatchedUsers(db)) {
    if (user.resting_day === localDay(user, at)) continue;
    await today(db, user.id, picker, at);
  }

  // 2. Tell people about matches they haven't seen, at a decent hour.
  for (const { match, userId } of untoldMatches(db)) {
    const user = getUser(db, userId);
    if (!user) continue;
    const hour = localHour(user, at);
    if (hour < WAKING_HOURS.from || hour >= WAKING_HOURS.to) continue;
    setToldMatch(db, userId, match.id);
    const other = getProfile(db, otherOf(match, userId));
    if (!other) continue;
    await notify(db, userId, { title: 'Someone new to meet', body: `Say hello to ${other.firstName}.`, data: { screen: 'matches' } });
  }

  // 3. Nudge conversations that never started.
  for (const m of quietMatches(db, QUIET_HOURS)) {
    setNudged(db, m.id);
    const a = getProfile(db, m.a);
    const b = getProfile(db, m.b);
    if (!a || !b) continue;
    const nudge = (to: string, other: string) =>
      notify(db, to, { title: `${other} is waiting to hear from you`, body: 'Not sure what to say? Open the chat for an easy first question.', data: { screen: 'chat' } });
    await Promise.all([nudge(m.a, b.firstName), nudge(m.b, a.firstName)]);
  }
}

export function startJobs(db: Db, everyMs = 60_000): () => void {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await runJobs(db);
    } catch (e) {
      console.error('jobs failed:', e);
    } finally {
      running = false;
    }
  };
  void tick();
  const timer = setInterval(tick, everyMs);
  return () => clearInterval(timer);
}
