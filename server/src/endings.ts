/**
 * Closing a loophole: "Not for me" costs the person who says it a day, but the person let go gets
 * someone new straight away. So someone wanting a fresh match could push their match into ending it.
 *
 * When a match ends and the person let go had been talking, store.endMatch holds them back from a
 * new match, and this asks the AI whether they pushed for the ending on purpose. A clear yes (high
 * confidence) counts it as their own "Not for me": nobody new until tomorrow, and the app tells them
 * why. Anything less, or no answer, lifts the hold. Every verdict is kept for moderators.
 */
import type { Db } from './db.js';
import { judgeEnding, type EndingVerdict, type Line } from './judgeEnding.js';
import { finishReview, getProfile, transcript } from './store.js';

export type Judge = (lines: Line[], names: { letGo: string; ended: string }) => Promise<EndingVerdict | null>;

export async function reviewEnding(db: Db, matchId: string, letGo: string, endedBy: string, judge: Judge = judgeEnding): Promise<void> {
  let verdict: EndingVerdict | null = null;
  try {
    const a = getProfile(db, letGo);
    const b = getProfile(db, endedBy);
    if (a && b) verdict = await judge(transcript(db, matchId, letGo), { letGo: a.firstName, ended: b.firstName });
  } catch (e) {
    console.error('ending review failed:', e);
  }
  finishReview(db, matchId, letGo, verdict, !!verdict && verdict.provoked && verdict.confidence === 'high');
}
