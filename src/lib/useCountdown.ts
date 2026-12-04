import { useEffect, useState } from 'react';

import { msUntilNextMatch } from './dailyMatch';

/** "5h 12m" until local midnight, ticking every 30 seconds. */
export function useCountdownToNextMatch(): string {
  const [ms, setMs] = useState(() => msUntilNextMatch());
  useEffect(() => {
    const id = setInterval(() => setMs(msUntilNextMatch()), 30_000);
    return () => clearInterval(id);
  }, []);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
