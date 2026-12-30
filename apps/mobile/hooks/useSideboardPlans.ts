import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { useFocusEffect } from 'expo-router';
import type { SideboardPlan } from '@riftlog/core';
import { deletePlan, fetchPlans, savePlan, withPlan } from '@/lib/sideboardPlans';

/** A deck's sideboard plans, re-read on focus; changes show at once. */
export function useSideboardPlans(deckId: string) {
  const [plans, setPlans] = useState<SideboardPlan[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    let active = true;
    setFailed(false);
    fetchPlans(deckId)
      .then((next) => active && setPlans(next))
      .catch((e: unknown) => {
        if (__DEV__) console.warn('[sideboard] load failed:', e);
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [deckId]);
  useFocusEffect(load);

  const save = (plan: SideboardPlan) => {
    setPlans((cur) => withPlan(cur ?? [], plan));
    savePlan(plan);
  };
  const remove = (gone: SideboardPlan[]) => {
    const ids = new Set(gone.map((p) => p.id));
    setPlans((cur) => (cur ?? []).filter((p) => !ids.has(p.id)));
    Promise.all([...ids].map((id) => deletePlan(id))).catch(() => {
      load();
      Alert.alert('Could not delete', 'Please check your connection and try again.');
    });
  };
  return { plans, failed, load, save, remove };
}
