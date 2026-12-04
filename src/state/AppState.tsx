import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { getMemberPool, sampleMember } from '../data/demoPool';
import { emptyMatchState, resolveDailyMatch, unmatch as unmatchRule } from '../lib/dailyMatch';
import type { Account, ChatMessage, DailyMatchState, Profile } from '../lib/types';

const KEY = 'intention/state/v1';

interface Persisted {
  account: Account | null;
  profile: Profile | null;
  match: DailyMatchState;
}

interface AppState extends Persisted {
  ready: boolean;
  pool: Profile[];
  currentMatch: Profile | null;
  signIn(email: string): Promise<void>;
  /** Demo only: sign in as the built-in sample member. */
  signInAsSample(): void;
  signOut(): Promise<void>;
  saveProfile(profile: Profile): Promise<void>;
  refreshMatch(): void;
  unmatch(): void;
  sendMessage(text: string): void;
}

const Ctx = createContext<AppState | null>(null);

const initial: Persisted = { account: null, profile: null, match: emptyMatchState() };

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>(initial);
  const [pool, setPool] = useState<Profile[]>([]);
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

  const refreshMatch = useCallback(() => {
    setState((s) => (s.profile ? { ...s, match: resolveDailyMatch(s.match, s.profile, pool) } : s));
  }, [pool]);

  const value = useMemo<AppState>(() => {
    const currentMatch = pool.find((p) => p.id === state.match.matchId) ?? null;
    return {
      ...state,
      ready,
      pool,
      currentMatch,
      // TODO(backend): replace with real authentication (e.g. Sign in with Apple / Google / email OTP).
      async signIn(email) {
        setState((s) => ({ ...s, account: { email: email.trim().toLowerCase(), createdAt: new Date().toISOString() } }));
      },
      signInAsSample() {
        const { email, profile } = sampleMember();
        setState({ account: { email, createdAt: new Date().toISOString() }, profile, match: emptyMatchState() });
      },
      async signOut() {
        setState(initial);
      },
      async saveProfile(profile) {
        // Changing preferences doesn't hand out an extra match today; it applies from the next match.
        setState((s) => ({ ...s, profile }));
      },
      refreshMatch,
      unmatch() {
        setState((s) => ({ ...s, match: unmatchRule(s.match) }));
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
  }, [state, ready, pool, refreshMatch]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppState(): AppState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAppState must be used inside AppStateProvider');
  return ctx;
}
