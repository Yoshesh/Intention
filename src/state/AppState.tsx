import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { demoMembersNear, getMemberPool } from '../data/demoPool';
import { pickWithAI } from '../lib/aiMatch';
import { apiEnabled, loadToken, request, saveToken, setSignedOutHandler } from '../lib/api';
import { emptyMatchState, needsNewMatch, resolveDailyMatch, unmatch as unmatchRule, type MatchPick } from '../lib/dailyMatch';
import { findCandidates, isMutualFit } from '../lib/matching';
import type { Account, ChatMessage, DailyMatchState, Profile } from '../lib/types';

/**
 * Everything the app knows about the member, their match and their chat.
 *
 * Two modes, one interface for the screens:
 *  - **Server** (EXPO_PUBLIC_API_URL set): the server holds accounts, profiles, matches and chat;
 *    the device keeps only the session token. See server/.
 *  - **On-device** (the demo preview): sample members, matching and chat all live on the device.
 */

const KEY = 'intention/state/v2';

export type ReportReason = 'fake' | 'inappropriate' | 'harassment' | 'underage' | 'scam' | 'other';

interface Persisted {
  account: Account | null;
  profile: Profile | null;
  match: DailyMatchState;
  /** On-device mode: people the member blocked or reported. */
  blocked?: string[];
}

/** What the server said about today (server mode only). */
interface RemoteMatch {
  matchId: string | null;
  profile: Profile | null;
  why?: string;
  relaxed: boolean;
  resting: boolean;
  waiting?: { nearby: number };
  movedOn?: { matchId: string; firstName: string };
  restReason?: 'provoked';
  reviewing?: boolean;
  past: Profile[];
  messages: ChatMessage[];
}

interface TodayResponse {
  match: { id: string; profile: Profile; why?: string; relaxed: boolean } | null;
  resting: boolean;
  waiting?: { nearby: number };
  /** Someone they were matched with moved on, and they haven't been shown it yet. */
  movedOn?: { matchId: string; firstName: string };
  /** Resting because their last match was ended after they pushed for it. */
  restReason?: 'provoked';
  /** A moment after a match ended: the server is checking how it ended before finding someone new. */
  reviewing?: boolean;
}

/** What signing in gave: an error to show, or whether this member has finished their profile yet. */
export type SignInResult = { error: string } | { error: null; hasProfile: boolean };

interface SignedIn {
  token: string;
  account: Account;
  profile: Profile | null;
}

type Login = { email: string } | { phone: string };

interface AppState extends Persisted {
  ready: boolean;
  pool: Profile[];
  currentMatch: Profile | null;
  /** Today's match sits outside some of the member's own preferences. */
  matchRelaxed: boolean;
  /** People met before who ended it (newest first). Never anyone the member turned down or blocked. */
  /** Why they're resting today: 'provoked' if their last match ended because they pushed for it. */
  restReason?: 'provoked';
  /** Someone who moved on from you, to break the news gently (a breaking heart). Server mode only. */
  movedOn: { firstName: string } | null;
  /** Call once the member has seen that they moved on. */
  acknowledgeMovedOn(): void;
  pastMatches: Profile[];
  /** Nobody fits yet; `nearby` counts members around them, so the app can say it's still growing there. */
  waiting?: { nearby: number };
  /** True while the AI matchmaker is choosing today's match. */
  choosing: boolean;
  /** Returns an error to show, or null. */
  signInWithPassword(login: Login, password: string, mode: 'sign-up' | 'sign-in'): Promise<SignInResult>;
  signInWithGoogle(proof: { idToken?: string; accessToken?: string }, email: string): Promise<SignInResult>;
  signInWithApple(identityToken: string | null, email: string | null): Promise<SignInResult>;
  /** Demo only: sign in as the built-in sample member. */
  signOut(): Promise<void>;
  /** Deletes the account and everything in it, on the server too. Returns an error, or null. */
  deleteAccount(): Promise<string | null>;
  /** Returns an error to show (e.g. a photo the server hasn't checked), or null. */
  saveProfile(profile: Profile): Promise<string | null>;
  refreshMatch(): Promise<void>;
  /** Fetches new messages (server mode); the Chat tab calls this while it's open. */
  refreshMessages(): Promise<void>;
  /** Moves the member's own location (from the location tracker). Today's match stays. */
  updateLocation(location: Profile['location']): void;
  unmatch(): void;
  sendMessage(text: string): void;
  /** Reports and blocks someone; they never meet again. Returns an error, or null. */
  report(userId: string, reason: ReportReason, details: string): Promise<string | null>;
  block(userId: string): Promise<string | null>;
  registerPushToken(token: string): Promise<void>;
}

const Ctx = createContext<AppState | null>(null);

const initial: Persisted = { account: null, profile: null, match: emptyMatchState() };
const noRemote: RemoteMatch = { matchId: null, profile: null, relaxed: false, resting: false, past: [], messages: [] };
const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Please try again.');

/** This phone's push token once registered, so signing out can stop its notifications. */
let pushToken: string | undefined;

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>(initial);
  const [remote, setRemote] = useState<RemoteMatch>(noRemote);
  const [basePool, setPool] = useState<Profile[]>([]);
  const [ready, setReady] = useState(false);

  const clearRemote = useCallback(async () => {
    await saveToken(null);
    setRemote(noRemote);
    setState(initial);
  }, []);

  useEffect(() => {
    (async () => {
      if (apiEnabled) {
        setSignedOutHandler(() => void clearRemote());
        if (await loadToken()) {
          try {
            const me = await request<{ account: Account; profile: Profile | null }>('GET', '/me');
            setState({ ...initial, account: me.account, profile: me.profile });
          } catch {
            // Offline or signed out: they'll land on sign-in, or retry when the app reopens.
          }
        }
        return setReady(true);
      }
      setPool(await getMemberPool());
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) {
          // Older saves held hidden ratings, which the app no longer keeps.
          const { ratings: _dropped, ...saved } = JSON.parse(raw) as Persisted & { ratings?: unknown };
          setState({ ...initial, ...saved });
        }
      } catch {
        // Storage can be unavailable (e.g. a locked-down web view): start fresh instead of hanging.
      }
      setReady(true);
    })();
    return () => setSignedOutHandler(null);
  }, [clearRemote]);

  // On-device mode: persist every change after the first load. (Server mode keeps only the token.)
  useEffect(() => {
    if (!ready || apiEnabled) return;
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
    () => (apiEnabled || lat == null || lon == null ? basePool : [...basePool, ...demoMembersNear({ city, latitude: lat, longitude: lon })]),
    [basePool, lat, lon, city],
  );

  // The latest state, for async work that must not act on a stale copy.
  const latest = useRef(state);
  latest.current = state;
  const latestRemote = useRef(remote);
  latestRemote.current = remote;
  const [choosing, setChoosing] = useState(false);
  const searching = useRef(false);

  // Endings already shown, so a reply that was on its way meanwhile can't show the same one again.
  const seenEnds = useRef(new Set<string>());

  const applyToday = useCallback((t: TodayResponse) => {
    setRemote((r) => {
      const sameMatch = r.matchId === (t.match?.id ?? null);
      return {
        ...r,
        matchId: t.match?.id ?? null,
        profile: t.match?.profile ?? null,
        why: t.match?.why,
        relaxed: t.match?.relaxed ?? false,
        resting: t.resting,
        waiting: t.waiting,
        restReason: t.restReason,
        reviewing: t.reviewing,
        movedOn: t.movedOn && !seenEnds.current.has(t.movedOn.matchId) ? t.movedOn : undefined,
        messages: sameMatch ? r.messages : [],
      };
    });
  }, []);

  const refreshMessages = useCallback(async () => {
    if (!apiEnabled || !latestRemote.current.matchId) return;
    const last = latestRemote.current.messages.at(-1)?.id ?? '0';
    try {
      const res = await request<{ matchId: string | null; messages: ChatMessage[] }>('GET', `/messages?after=${encodeURIComponent(last)}`);
      if (res.matchId !== latestRemote.current.matchId) {
        // The match ended or changed meanwhile (e.g. they moved on): ask what today looks like now.
        applyToday(await request<TodayResponse>('GET', '/match/today'));
        return;
      }
      if (res.messages.length) setRemote((r) => (r.matchId === res.matchId ? { ...r, messages: [...r.messages, ...res.messages] } : r));
    } catch {
      // Try again on the next poll.
    }
  }, [applyToday]);

  const refreshMatch = useCallback(async () => {
    if (searching.current) return;
    const s = latest.current;
    if (!s.profile) return;

    if (apiEnabled) {
      searching.current = true;
      // Only show "Finding someone…" when there's no match on screen yet.
      if (!latestRemote.current.matchId) setChoosing(true);
      try {
        applyToday(await request<TodayResponse>('GET', '/match/today'));
        const past = await request<{ people: Profile[] }>('GET', '/match/past');
        setRemote((r) => ({ ...r, past: past.people }));
        await refreshMessages();
      } catch {
        // Offline: keep what's on screen.
      } finally {
        searching.current = false;
        setChoosing(false);
      }
      return;
    }

    const now = new Date();
    let pick: MatchPick | null = null;
    const exclude = [...s.match.history, ...(s.blocked ?? [])];
    if (needsNewMatch(s.match, s.profile, pool, now)) {
      // Time for someone new: let the AI choose from the shortlist first.
      const { candidates } = findCandidates(s.profile, pool, exclude, now);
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
      // Blocked people go into history too, so they're never matched again.
      const withBlocked = { ...cur.match, history: [...new Set([...cur.match.history, ...(cur.blocked ?? [])])] };
      return { ...cur, match: resolveDailyMatch(withBlocked, cur.profile, pool, new Date(), pick) };
    });
  }, [pool, applyToday, refreshMessages]);

  // While the server checks how the last match ended (a few seconds), look again shortly.
  useEffect(() => {
    if (!remote.reviewing) return;
    const timer = setTimeout(() => void refreshMatch(), 3000);
    return () => clearTimeout(timer);
    // Depends on the whole answer, so each new "still checking" answer schedules the next look.
  }, [remote, refreshMatch]);

  const value = useMemo<AppState>(() => {
    const currentMatch = apiEnabled ? remote.profile : (pool.find((p) => p.id === state.match.matchId) ?? null);

    // Screens read one shape in both modes.
    const match: DailyMatchState = apiEnabled
      ? {
          day: '',
          matchId: remote.matchId ? (remote.profile?.id ?? null) : null,
          unmatchedToday: remote.resting,
          history: [],
          why: remote.profile && remote.why ? { [remote.profile.id]: remote.why } : undefined,
          passed: [],
          conversations: remote.profile ? { [remote.profile.id]: remote.messages } : {},
        }
      : state.match;

    let pastMatches: Profile[];
    if (apiEnabled) pastMatches = remote.past;
    else {
      // Earlier matches, newest first, leaving out anyone you turned down or blocked.
      // (Saves from before `passed` existed: every earlier match was one you ended.)
      const hidden = new Set([...(state.match.passed ?? state.match.history), ...(state.blocked ?? [])]);
      pastMatches = state.match.history
        .filter((id) => id !== state.match.matchId && !hidden.has(id))
        .reverse()
        .map((id) => pool.find((p) => p.id === id))
        .filter((p): p is Profile => !!p);
    }

    const signedIn = async (res: SignedIn): Promise<SignInResult> => {
      await saveToken(res.token);
      setRemote(noRemote);
      setState({ ...initial, account: res.account, profile: res.profile });
      return { error: null, hasProfile: !!res.profile };
    };
    const signInFailed = (e: unknown): SignInResult => ({ error: message(e) });
    const signedInLocally = (account: Account): SignInResult => {
      setState((s) => ({ ...s, account }));
      return { error: null, hasProfile: !!state.profile };
    };

    /** Ends today's match on the device without the "nobody new until tomorrow" rule (for report and block). */
    const endLocally = (userId: string) =>
      setState((s) => {
        const blocked = [...new Set([...(s.blocked ?? []), userId])];
        if (s.match.matchId !== userId) return { ...s, blocked };
        const { [userId]: _closed, ...conversations } = s.match.conversations;
        return { ...s, blocked, match: { ...s.match, matchId: null, conversations, passed: [...(s.match.passed ?? []), userId] } };
      });

    return {
      ...state,
      match,
      ready,
      pool,
      currentMatch,
      matchRelaxed: apiEnabled ? remote.relaxed : !!(state.profile && currentMatch && !isMutualFit(state.profile, currentMatch)),
      pastMatches,
      waiting: apiEnabled ? remote.waiting : undefined,
      restReason: apiEnabled ? remote.restReason : undefined,
      choosing: choosing || (apiEnabled && !!remote.reviewing),
      movedOn: apiEnabled && remote.movedOn ? { firstName: remote.movedOn.firstName } : null,
      acknowledgeMovedOn() {
        const seen = latestRemote.current.movedOn;
        if (!seen) return;
        seenEnds.current.add(seen.matchId);
        setRemote((r) => ({ ...r, movedOn: undefined }));
        request('POST', '/match/moved-on/seen', { matchId: seen.matchId }).catch(() => {});
      },

      async signInWithPassword(login, password, mode) {
        if (!apiEnabled) {
          return signedInLocally({ ...login, createdAt: new Date().toISOString() });
        }
        try {
          return await signedIn(await request<SignedIn>('POST', mode === 'sign-up' ? '/auth/signup' : '/auth/login', { ...login, password }));
        } catch (e) {
          return signInFailed(e);
        }
      },
      async signInWithGoogle(proof, email) {
        if (!apiEnabled) {
          return signedInLocally({ email, via: 'google', createdAt: new Date().toISOString() });
        }
        try {
          return await signedIn(await request<SignedIn>('POST', '/auth/google', proof));
        } catch (e) {
          return signInFailed(e);
        }
      },
      async signInWithApple(identityToken, email) {
        if (!apiEnabled) {
          return signedInLocally({ email: email ?? undefined, via: 'apple', createdAt: new Date().toISOString() });
        }
        try {
          return await signedIn(await request<SignedIn>('POST', '/auth/apple', { identityToken }));
        } catch (e) {
          return signInFailed(e);
        }
      },
      async signOut() {
        if (apiEnabled) {
          await request('POST', '/auth/logout', { pushToken }).catch(() => {});
          pushToken = undefined;
          return clearRemote();
        }
        setState(initial);
      },
      async deleteAccount() {
        if (apiEnabled) {
          try {
            await request('DELETE', '/me');
          } catch (e) {
            return message(e);
          }
          await clearRemote();
          return null;
        }
        await AsyncStorage.removeItem(KEY).catch(() => {});
        setState(initial);
        return null;
      },
      async saveProfile(profile) {
        if (apiEnabled) {
          try {
            const res = await request<{ profile: Profile }>('PUT', '/me/profile', { profile });
            setState((s) => ({ ...s, profile: res.profile }));
            return null;
          } catch (e) {
            return message(e);
          }
        }
        // Changing preferences doesn't hand out an extra match today; it applies from the next match.
        setState((s) => ({ ...s, profile }));
        return null;
      },
      refreshMatch,
      refreshMessages,
      updateLocation(location) {
        const p = latest.current.profile;
        if (!p) return;
        if (apiEnabled) {
          request<{ profile: Profile }>('PUT', '/me/profile', { profile: { ...p, location } })
            .then((res) => setState((s) => ({ ...s, profile: res.profile })))
            .catch(() => {});
          return;
        }
        setState((s) => (s.profile ? { ...s, profile: { ...s.profile, location } } : s));
      },
      unmatch() {
        if (apiEnabled) {
          request<TodayResponse>('POST', '/match/unmatch').then(applyToday).catch(() => {});
          return;
        }
        setState((s) => ({ ...s, match: unmatchRule(s.match) }));
      },
      sendMessage(text) {
        const body = text.trim();
        if (!body) return;
        if (apiEnabled) {
          request<{ messages: ChatMessage[] }>('POST', '/messages', { text: body })
            .then((res) => setRemote((r) => ({ ...r, messages: res.messages })))
            .catch(() => refreshMatch());
          return;
        }
        setState((s) => {
          const id = s.match.matchId;
          if (!id) return s;
          const msg: ChatMessage = { id: `${Date.now()}`, fromMe: true, text: body, sentAt: new Date().toISOString() };
          const thread = s.match.conversations[id] ?? [];
          return { ...s, match: { ...s.match, conversations: { ...s.match.conversations, [id]: [...thread, msg] } } };
        });
      },
      async report(userId, reason, details) {
        if (apiEnabled) {
          try {
            await request('POST', '/reports', { userId, reason, details });
          } catch (e) {
            return message(e);
          }
          await refreshMatch();
          return null;
        }
        endLocally(userId);
        // Reporting or blocking doesn't use up the day: look for someone new straight away.
        setTimeout(refreshMatch, 0);
        return null;
      },
      async block(userId) {
        if (apiEnabled) {
          try {
            await request('POST', '/blocks', { userId });
          } catch (e) {
            return message(e);
          }
          await refreshMatch();
          return null;
        }
        endLocally(userId);
        // Reporting or blocking doesn't use up the day: look for someone new straight away.
        setTimeout(refreshMatch, 0);
        return null;
      },
      async registerPushToken(token) {
        if (!apiEnabled) return;
        pushToken = token;
        await request('POST', '/me/push-token', { token }).catch(() => {});
      },
    };
  }, [state, remote, ready, pool, refreshMatch, refreshMessages, choosing, applyToday, clearRemote]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppState(): AppState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAppState must be used inside AppStateProvider');
  return ctx;
}
