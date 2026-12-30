import { Alert } from 'react-native';
import {
  DOMAINS,
  normalizeNote,
  type CardRef,
  type Database,
  type PlanSwap,
  type SideboardPlan,
} from '@riftlog/core';
import { randomUUID } from 'expo-crypto';
import { DEMO } from './demo';
import { supabase } from './supabase';

/**
 * The sideboard guide's plans, read from Postgres on demand like decks. The
 * owner writes the rows directly (RLS). Ids are made on the device, so a
 * save is an upsert and safe to repeat.
 */

type PlanInsert = Database['public']['Tables']['sideboard_plans']['Insert'];

/** jsonb, defensively: anything that isn't a card entry is dropped. */
const toCards = (value: unknown): CardRef[] =>
  Array.isArray(value)
    ? value.flatMap((c: Partial<CardRef> | null) =>
        c && typeof c.name === 'string' && typeof c.count === 'number' && c.count > 0
          ? [{ name: c.name, code: typeof c.code === 'string' ? c.code : null, count: c.count }]
          : [],
      )
    : [];

const toSwap = (value: unknown): PlanSwap | null => {
  if (typeof value !== 'object' || value === null) return null;
  const swap = value as { out?: unknown; in?: unknown };
  return { out: toCards(swap.out), in: toCards(swap.in) };
};

/** A deck's plans, oldest first. */
export async function fetchPlans(deckId: string): Promise<SideboardPlan[]> {
  if (DEMO) return [];
  const { data, error } = await supabase
    .from('sideboard_plans')
    .select('id, deck_id, legend, domains, name, cards_out, cards_in, going_second, notes')
    .eq('deck_id', deckId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data.map((row) => ({
    id: row.id,
    deckId: row.deck_id,
    legend: row.legend,
    domains: DOMAINS.filter((d) => row.domains.includes(d)),
    name: row.name,
    out: toCards(row.cards_out),
    in: toCards(row.cards_in),
    second: toSwap(row.going_second),
    notes: row.notes,
  }));
}

async function writePlan(plan: SideboardPlan): Promise<void> {
  if (DEMO) return;
  const { error } = await supabase.from('sideboard_plans').upsert({
    id: plan.id,
    deck_id: plan.deckId,
    legend: plan.legend,
    domains: plan.domains,
    name: plan.name.trim(),
    cards_out: plan.out as unknown as PlanInsert['cards_out'],
    cards_in: plan.in as unknown as PlanInsert['cards_in'],
    going_second: plan.second as unknown as PlanInsert['going_second'],
    notes: normalizeNote(plan.notes ?? ''),
  });
  if (error) throw error;
}

/** Saves a plan already on screen; without a connection it offers another try. */
export function savePlan(plan: SideboardPlan): void {
  writePlan(plan).catch((e: unknown) => {
    if (__DEV__) console.warn('[sideboard] save failed:', e);
    Alert.alert('Plan not saved', 'Please check your connection and try again.', [
      { text: 'Not now', style: 'cancel' },
      { text: 'Try again', onPress: () => savePlan(plan) },
    ]);
  });
}

export async function deletePlan(id: string): Promise<void> {
  if (DEMO) return;
  const { error } = await supabase.from('sideboard_plans').delete().eq('id', id);
  if (error) throw error;
}

/** Writes one deck's plans onto another (its copy), in the same order. */
export async function copyPlans(fromDeckId: string, toDeckId: string): Promise<void> {
  // One after the other: a deck's plans are ordered by when they were written.
  for (const plan of await fetchPlans(fromDeckId)) {
    await writePlan({ ...plan, id: randomUUID(), deckId: toDeckId });
  }
}

/** The list with this plan in its place, or added at the end. */
export const withPlan = (plans: SideboardPlan[], plan: SideboardPlan): SideboardPlan[] =>
  plans.some((p) => p.id === plan.id)
    ? plans.map((p) => (p.id === plan.id ? plan : p))
    : [...plans, plan];
