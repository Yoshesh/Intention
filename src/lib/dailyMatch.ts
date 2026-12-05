import { findCandidates, withinAgeLimits, type RatingLookup } from './matching';
import { applyOutcome, defaultRating, type Rating } from './rating';
import type { DailyMatchState, Profile } from './types';

/** Local calendar day as yyyy-mm-dd. */
export function dayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function emptyMatchState(): DailyMatchState {
  return { day: '', matchId: null, unmatchedToday: false, history: [], passed: [], conversations: {} };
}

/** The AI's choice from the shortlist, and the one sentence it wrote about why. */
export interface MatchPick {
  id: string;
  why?: string;
}

/** Clears a saved match that's far outside the ages the app would introduce now. */
function dropOutOfRange(state: DailyMatchState, me: Profile, pool: Profile[], now: Date): DailyMatchState {
  const current = state.matchId ? pool.find((p) => p.id === state.matchId) : undefined;
  if (!current || withinAgeLimits(me, current, now)) return state;
  const { [current.id]: _closed, ...conversations } = state.conversations;
  return { ...state, matchId: null, unmatchedToday: false, conversations, passed: [...(state.passed ?? []), current.id] };
}

/** True when it's time to look for someone new (so the app can ask the AI first). */
export function needsNewMatch(state: DailyMatchState, me: Profile, pool: Profile[], now: Date = new Date()): boolean {
  const s = dropOutOfRange(state, me, pool, now);
  if (s.matchId) return false;
  return !(s.day === dayKey(now) && s.unmatchedToday);
}

/**
 * The rules of Intention:
 *  - One match per day, picked automatically (no swiping). The app shortlists people who fit the
 *    few things members choose (who, ages, how far), and the AI picks the one they'll most likely
 *    get along with (`pick`). Without the AI, the top of the shortlist. If nobody fits, the closest
 *    person is matched instead of nobody.
 *  - The match stays until you unmatch — a conversation can continue across days.
 *  - Unmatch works immediately, and then there are no more matches until tomorrow.
 *  - Nobody is ever shown to you twice, and people you turned down are hidden from your matches.
 */
export function resolveDailyMatch(
  state: DailyMatchState,
  me: Profile,
  pool: Profile[],
  now: Date = new Date(),
  ratingOf?: RatingLookup,
  pick?: MatchPick | null,
): DailyMatchState {
  const today = dayKey(now);
  state = dropOutOfRange(state, me, pool, now);

  // Still talking to someone? Keep them — the point is to connect, not to churn.
  if (state.matchId) {
    return state.day === today ? state : { ...state, day: today, unmatchedToday: false };
  }

  // Unmatched earlier today: nothing more until tomorrow.
  if (state.day === today && state.unmatchedToday) return state;

  // No match yet today (new member, or nobody was available earlier): look now.
  const { candidates } = findCandidates(me, pool, state.history, now, ratingOf);
  // The AI's pick counts only if it's one of today's candidates.
  const chosen = (pick && candidates.find((c) => c.profile.id === pick.id)) || candidates[0];
  if (!chosen) return { ...state, day: today, unmatchedToday: false };
  const id = chosen.profile.id;
  const why = pick?.id === id && pick.why ? { ...(state.why ?? {}), [id]: pick.why } : state.why;
  return {
    ...state,
    day: today,
    unmatchedToday: false,
    matchId: id,
    history: [...state.history, id],
    ...(why ? { why } : {}),
  };
}

export function unmatch(state: DailyMatchState, now: Date = new Date()): DailyMatchState {
  if (!state.matchId) return state;
  const { [state.matchId]: _closed, ...conversations } = state.conversations;
  const passed = [...(state.passed ?? []), state.matchId];
  return { ...state, day: dayKey(now), matchId: null, unmatchedToday: true, passed, conversations };
}

/** Milliseconds until the next local midnight, when a new match can arrive. */
export function msUntilNextMatch(now: Date = new Date()): number {
  const next = new Date(now);
  next.setHours(24, 0, 0, 0);
  return next.getTime() - now.getTime();
}

/**
 * Hidden-rating update when a match ends. The person who unmatched "wins"
 * that game; a conversation that kept going (enough messages) is a draw.
 * Returns the new ratings for [me, them].
 */
export function rateMatchEnding(
  me: Rating | undefined,
  them: Rating | undefined,
  iUnmatched: boolean,
  messagesExchanged: number,
): [Rating, Rating] {
  const a = me ?? defaultRating();
  const b = them ?? defaultRating();
  const realConversation = messagesExchanged >= 20;
  return applyOutcome(a, b, realConversation ? 'draw' : iUnmatched ? 'a-wins' : 'b-wins');
}
