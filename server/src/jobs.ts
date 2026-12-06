/**
 * Things the server does on its own, every few minutes:
 *  - The morning reminder: at 9am local, members with no match yet get today's match made and a
 *    push ("Your match for today is here").
 *  - The nudge: a match where nobody has written for a day gets one gentle push to both.
 */
import type { Db } from './db.js';
import { aiPicker, today, type Picker } from './matchmaker.js';
import { notify } from './push.js';
import { activeMatch, getProfile, localDay, localHour, quietMatches, setNudged, setNudgedDay, usersWithPush } from './store.js';

const MORNING_HOUR = 9;
const QUIET_HOURS = 24;

export async function runJobs(db: Db, picker: Picker = aiPicker, at: Date = new Date()): Promise<void> {
  for (const user of usersWithPush(db)) {
    const day = localDay(user, at);
    if (localHour(user, at) < MORNING_HOUR || user.nudged_day === day || activeMatch(db, user.id)) continue;
    setNudgedDay(db, user.id, day);
    const t = await today(db, user.id, picker, at);
    if (t.match) {
      await notify(db, user.id, { title: 'Your match for today is here', body: `Meet ${t.match.profile.firstName}.`, data: { screen: 'matches' } });
    }
  }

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

export function startJobs(db: Db, everyMs = 5 * 60_000): () => void {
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
  const timer = setInterval(tick, everyMs);
  return () => clearInterval(timer);
}
