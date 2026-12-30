import { useEffect } from 'react';
import { cardOf, domainsOf, plansFor, type Domain } from '@riftlog/core';
import { useCatalog } from '@/contexts/catalogContext';
import { useMatch } from '@/contexts/matchContext';
import { fetchPlans } from '@/lib/sideboardPlans';

/**
 * Brings the sideboard plans for this matchup into a running Bo3. Read when
 * the match starts, not at the break: a venue may have no signal by then, and
 * the match is kept on the device while it runs. Read again at each break for
 * edits made meanwhile; a failed read keeps what's there.
 */
export function useMatchPlans(enabled: boolean) {
  const { match, phase, setMatchPlans } = useMatch();
  const matchId = match?.id;
  const [you, them] = match?.players ?? [];
  const deckId = match?.bestOf === 3 ? you?.deck?.deckId : null;
  const legend = them?.legend?.name;
  // The legend's domains find the general plans; none without a catalog.
  const { index } = useCatalog();
  const legendCard = index && them?.legend ? cardOf(them.legend, index) : null;
  const domainKey = legendCard ? domainsOf(legendCard).join() : '';
  const live = phase === 'playing' || phase === 'between-games';

  useEffect(() => {
    if (!enabled || !live || !matchId || !deckId || !legend) return;
    const domains = domainKey === '' ? [] : (domainKey.split(',') as Domain[]);
    let active = true;
    fetchPlans(deckId)
      .then((plans) => active && setMatchPlans(matchId, () => plansFor(plans, legend, domains)))
      .catch((e: unknown) => {
        if (__DEV__) console.warn('[sideboard] no plans for this match:', e);
      });
    return () => {
      active = false;
    };
    // `phase` on purpose: the break reads again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, live, phase, matchId, deckId, legend, domainKey]);
}
