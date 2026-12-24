import { useEffect, useState } from 'react';
import { useMatch } from '@/contexts/matchContext';
import { remainingSeconds } from '@/lib/clock';

const CHECK_MS = 500;

/**
 * Whether a timed match's clock has run out. Reads the clock in an effect and
 * re-renders only when the answer changes, so a screen can use it without
 * redrawing on every tick.
 */
export function useTimeUp(): boolean {
  const { match } = useMatch();
  const [up, setUp] = useState(false);

  useEffect(() => {
    const check = () => setUp(match ? (remainingSeconds(match, Date.now()) ?? 0) < 0 : false);
    check();
    if (match?.timeLimitSeconds == null) return;
    const id = setInterval(check, CHECK_MS);
    return () => clearInterval(id);
  }, [match]);

  return up;
}
