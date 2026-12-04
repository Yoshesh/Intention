import { useEffect, useRef } from 'react';
import { AppState as RNAppState } from 'react-native';

import { useAppState } from '../state/AppState';
import { CHECK_EVERY_MS, hasMovedEnough, readCurrentLocation } from './locationTracker';

/**
 * While the app is open, refreshes the member's own location when it comes to the foreground
 * (at most every 30 minutes). Location always comes from the phone: members can't pick a place.
 */
export function useLocationTracker() {
  const { profile, updateLocation } = useAppState();
  const lastCheck = useRef(0);
  const enabled = !!profile;
  const current = profile?.location;
  const latest = useRef(current);
  latest.current = current;
  const update = useRef(updateLocation);
  update.current = updateLocation;

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const check = async () => {
      if (Date.now() - lastCheck.current < CHECK_EVERY_MS) return;
      lastCheck.current = Date.now();
      try {
        const here = await readCurrentLocation({ ask: false });
        if (!cancelled && here && hasMovedEnough(latest.current, here)) update.current(here);
      } catch {
        // No fix right now (indoors, airplane mode…): try again next time.
      }
    };
    check();
    const sub = RNAppState.addEventListener('change', (s) => s === 'active' && check());
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, [enabled]);
}
