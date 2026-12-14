/**
 * Today's match, decided on the server so that both people get each other on the same day.
 * Same rules as the app (src/lib/matching.ts, shared): one match at a time, it stays until someone
 * ends it, "Not for me" means nobody new until tomorrow, nobody is shown twice, and blocked or
 * reported people never meet again. The AI picks from the shortlist when it can.
 */
import { findCandidates } from '../../src/lib/matching';
import { personCard } from '../../src/lib/personCard';
import type { Profile } from '../../src/lib/types';
import type { Db } from './db.js';
import { pickMatch } from './pickMatch.js';
import {
  activeMatch,
  availableProfiles,
  blockedEitherWay,
  createMatch,
  everMatched,
  getProfile,
  getUser,
  localDay,
  otherOf,
  publicProfile,
  type MatchRow,
  underReview,
  unseenEndByOther,
} from './store.js';

export interface TodayMatch {
  id: string;
  profile: Profile;
  why?: string;
  /** Outside some of the member's own preferences (the app says so on the card). */
  relaxed: boolean;
  startedAt: string;
}

export interface Today {
  match: TodayMatch | null;
  /** They ended a match today: nobody new until their next day. */
  resting: boolean;
  /** Nobody fits yet. `nearby` = members within their distance, so the app can say "we're still growing here". */
  waiting?: { nearby: number };
  /** Why they're resting: 'provoked' when their last match was ended because they pushed for it. */
  restReason?: 'provoked';
  /** Briefly, after a match was ended: checking how it ended before finding someone new. */
  reviewing?: boolean;
  /** Someone they were matched with moved on and they haven't been shown it yet. */
  movedOn?: { matchId: string; firstName: string };
}

export function describeMatch(db: Db, m: MatchRow, viewer: string): TodayMatch | null {
  const other = getProfile(db, otherOf(m, viewer));
  if (!other) return null;
  const mine = m.a === viewer;
  return {
    id: m.id,
    profile: publicProfile(other),
    why: (mine ? m.why_a : m.why_b) ?? undefined,
    relaxed: (mine ? m.relaxed_a : m.relaxed_b) === 1,
    startedAt: m.created_at,
  };
}

/**
 * The AI chooses from the shortlist. A test can swap this out.
 */
export type Picker = (me: Profile, candidates: Profile[]) => Promise<{ id: string; why?: string } | null>;

export const aiPicker: Picker = async (me, candidates) => {
  try {
    return await pickMatch(personCard(me), candidates.map((c) => personCard(c, me)));
  } catch {
    return null; // the shortlist's own order decides
  }
};

/** Today's match (made now if there's none yet), plus news of anyone who moved on. */
export async function today(db: Db, userId: string, picker: Picker = aiPicker, at: Date = new Date()): Promise<Today> {
  const t = await matchToday(db, userId, picker, at);
  const ended = unseenEndByOther(db, userId);
  const other = ended && getProfile(db, ended.otherId);
  return ended && other ? { ...t, movedOn: { matchId: ended.matchId, firstName: other.firstName } } : t;
}

async function matchToday(db: Db, userId: string, picker: Picker, at: Date): Promise<Today> {
  const user = getUser(db, userId);
  const me = getProfile(db, userId);
  if (!user || !me) return { match: null, resting: false };

  const current = activeMatch(db, userId);
  if (current) return { match: describeMatch(db, current, userId), resting: false };
  if (user.resting_day === localDay(user, at)) return { match: null, resting: true, ...(user.rest_reason === 'provoked' ? { restReason: 'provoked' as const } : {}) };
  if (underReview(user, at)) return { match: null, resting: false, reviewing: true };

  const exclude = new Set([...everMatched(db, userId), ...blockedEitherWay(db, userId), userId]);
  const pool = availableProfiles(db, at);
  const { candidates, relaxed } = findCandidates(me, pool, exclude, at);
  if (!candidates.length) {
    const nearby = pool.filter((p) => p.id !== userId && !exclude.has(p.id)).length;
    return { match: null, resting: false, waiting: { nearby } };
  }

  const pick = candidates.length > 1 ? await picker(me, candidates.map((c) => c.profile)) : null;
  // The AI's choice first (if it's on the shortlist), then the shortlist in order. Someone may
  // have been matched while the AI was thinking, so fall through to the next free person.
  const order = [
    ...candidates.filter((c) => c.profile.id === pick?.id),
    ...candidates.filter((c) => c.profile.id !== pick?.id),
  ];
  for (const c of order) {
    const theirs = findCandidates(c.profile, [me], everMatched(db, c.profile.id), at, 1);
    const created = createMatch(
      db,
      userId,
      c.profile.id,
      { a: c.profile.id === pick?.id ? pick.why : undefined },
      { a: relaxed, b: theirs.relaxed },
    );
    if (created) {
      // The other person hears about it from the background job (server/src/jobs.ts), within minutes.
      return { match: describeMatch(db, created, userId), resting: false };
    }
  }
  return { match: null, resting: false, waiting: { nearby: 0 } };
}
