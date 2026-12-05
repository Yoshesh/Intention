import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { demoMembersNear, demoRating, getMemberPool, sampleMember } from '../data/demoPool';
import { pickWithAI } from '../lib/aiMatch';
import { emptyMatchState, needsNewMatch, rateMatchEnding, resolveDailyMatch, unmatch as unmatchRule, type MatchPick } from '../lib/dailyMatch';
import { findCandidates } from '../lib/matching';
import { seedRating, type Rating } from '../lib/rating';
import type { Account, ChatMessage, DailyMatchState, Profile } from '../lib/types';

const KEY = 'intention/state/v2';

interface Persisted {
  account: Account | null;
  profile: Profile | null;
  match: DailyMatchState;
  /**
   * Hidden match ratings by member id. Deliberately not exposed through the context,
   * so no screen can show them. TODO(backend): keep these on the server only.
   */
  ratings: Record<string, Rating>;
}

interface AppState extends Omit<Persisted, 'ratings'> {
  ready: boolean;
  pool: Profile[];
  currentMatch: Profile | null;
  /** True while the AI matchmaker is choosing today's match. */
  choosing: boolean;
  /** Signs in with an email address or a phone number, already checked and normalized. */
  signIn(login: { email: string; via?: 'google' } | { phone: string }): Promise<void>;
  /** Demo only: sign in as the built-in sample member. */
  signInAsSample(): void;
  signOut(): Promise<void>;
  /** Saves the profile. `photoScore` (hidden, 1–10) seeds the match rating while it's still provisional. */
  saveProfile(profile: Profile, photoScore?: number | null): Promise<void>;
  refreshMatch(): Promise<void>;
  /** Moves the member's own location (from the location tracker). Today's match stays. */
  updateLocation(location: Profile['location']): void;
  unmatch(): void;
  sendMessage(text: string): void;
}

const Ctx = createContext<AppState | null>(null);

const initial: Persisted = { account: null, profile: null, match: emptyMatchState(), ratings: {} };

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>(initial);
  const [basePool, setPool] = useState<Profile[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      setPool(await getMemberPool());
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) setState({ ...initial, ...(JSON.parse(raw) as Persisted) });
      } catch {
        // Storage can be unavailable (e.g. a locked-down web view): start fresh instead of hanging.
      }
      setReady(true);
    })();
  }, []);

  // Persist every change after the first load.
  useEffect(() => {
    if (!ready) return;
    try {
      AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
    } catch {
      // Best-effort persistence.
    }
  }, [state, ready]);

  const lat = state.profile?.location.latitude;
  const lon = state.profile?.location.longitude;
  const city = state.profile?.location.city ?? '';
  const pool = useMemo(
    () => (lat == null || lon == null ? basePool : [...basePool, ...demoMembersNear({ city, latitude: lat, longitude: lon })]),
    [basePool, lat, lon, city],
  );

  // The latest state, for the async match search (which must not act on a stale copy).
  const latest = useRef(state);
  latest.current = state;
  const [choosing, setChoosing] = useState(false);
  const searching = useRef(false);

  const refreshMatch = useCallback(async () => {
    if (searching.current) return;
    const s = latest.current;
    const now = new Date();
    let pick: MatchPick | null = null;
    if (s.profile && needsNewMatch(s.match, s.profile, pool, now)) {
      // Time for someone new: let the AI choose from the shortlist first.
      const ratingOf = (id: string) => s.ratings[id] ?? demoRating(id);
      const { candidates } = findCandidates(s.profile, pool, s.match.history, now, ratingOf);
      if (candidates.length > 1) {
        searching.current = true;
        setChoosing(true);
        try {
          pick = await pickWithAI(s.profile, candidates.map((c) => c.profile));
        } catch {
          pick = null; // the app's own ranking decides instead
        } finally {
          searching.current = false;
          setChoosing(false);
        }
      }
    }
    setState((cur) => {
      if (!cur.profile) return cur;
      const ratingOf = (id: string) => cur.ratings[id] ?? demoRating(id);
      return { ...cur, match: resolveDailyMatch(cur.match, cur.profile, pool, new Date(), ratingOf, pick) };
    });
  }, [pool]);

  const value = useMemo<AppState>(() => {
    const currentMatch = pool.find((p) => p.id === state.match.matchId) ?? null;
    const { ratings: _hidden, ...visible } = state;
    return {
      ...visible,
      ready,
      pool,
      currentMatch,
      choosing,
      // TODO(backend): replace with real authentication (e.g. Sign in with Apple / Google, an email link,
      // or a one-time code by SMS for phone numbers).
      async signIn(login) {
        setState((s) => ({ ...s, account: { ...login, createdAt: new Date().toISOString() } }));
      },
      signInAsSample() {
        const { email, profile } = sampleMember();
        setState({ account: { email, createdAt: new Date().toISOString() }, profile, match: emptyMatchState(), ratings: {} });
      },
      async signOut() {
        setState(initial);
      },
      async saveProfile(profile, photoScore) {
        // Changing preferences doesn't hand out an extra match today; it applies from the next match.
        setState((s) => {
          const current = s.ratings[profile.id];
          // Like chess: the photo score only sets the starting rating; once real outcomes exist they decide.
          const reseed = (!current || current.games === 0) && (photoScore != null || !current);
          return reseed ? { ...s, profile, ratings: { ...s.ratings, [profile.id]: seedRating(photoScore) } } : { ...s, profile };
        });
      },
      refreshMatch,
      updateLocation(location) {
        setState((s) => (s.profile ? { ...s, profile: { ...s.profile, location } } : s));
      },
      unmatch() {
        setState((s) => {
          const them = s.match.matchId;
          if (!them || !s.profile) return { ...s, match: unmatchRule(s.match) };
          const me = s.profile.id;
          const messages = s.match.conversations[them]?.length ?? 0;
          const [mine, theirs] = rateMatchEnding(s.ratings[me], s.ratings[them] ?? demoRating(them), true, messages);
          return { ...s, match: unmatchRule(s.match), ratings: { ...s.ratings, [me]: mine, [them]: theirs } };
        });
      },
      sendMessage(text) {
        const body = text.trim();
        if (!body) return;
        setState((s) => {
          const id = s.match.matchId;
          if (!id) return s;
          const msg: ChatMessage = { id: `${Date.now()}`, fromMe: true, text: body, sentAt: new Date().toISOString() };
          const thread = s.match.conversations[id] ?? [];
          return { ...s, match: { ...s.match, conversations: { ...s.match.conversations, [id]: [...thread, msg] } } };
        });
      },
    };
  }, [state, ready, pool, refreshMatch, choosing]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppState(): AppState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAppState must be used inside AppStateProvider');
  return ctx;
}
