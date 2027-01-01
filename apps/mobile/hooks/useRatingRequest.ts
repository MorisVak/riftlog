import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useAuth } from '@/contexts/authContext';
import { useMatch } from '@/contexts/matchContext';
import { maybeAskForRating } from '@/lib/rating';

/**
 * Asks for a rating once a won match is left with Done (not Rematch), signed
 * in. Mounted in MatchSync, so it outlives the match-complete screen.
 */
export function useRatingRequest() {
  const { match } = useMatch();
  const { status } = useAuth();
  const last = useRef(match);
  // A guest's match isn't saved, also if they sign in before leaving it.
  const guestMatch = useRef<string | null>(null);

  useEffect(() => {
    const before = last.current;
    last.current = match;
    if (match && status !== 'authed') guestMatch.current = match.id;
    if (match || status !== 'authed') return;
    if (!before?.endedAt || before.winnerId !== 'p1') return;
    if (before.id === guestMatch.current) return;
    void maybeAskForRating(() => last.current === null && AppState.currentState === 'active');
  }, [match, status]);
}
