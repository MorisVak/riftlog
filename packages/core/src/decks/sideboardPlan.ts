/**
 * The sideboard guide: what you take out of your main deck and bring in from
 * your sideboard. A plan is against a legend (which can have several, named
 * after the kind of deck they play) or, as a general plan, against one or two
 * domains, for legends you have no plan for. It belongs to a deck, not to one
 * of its versions. Cards are matched by name, like everywhere across versions.
 */
import type { CardRef, DeckList } from '../types/deck';
import { deckCardKey } from './diff';
import type { Domain } from './domains';

/** One set of swaps. */
export type PlanSwap = { out: CardRef[]; in: CardRef[] };

export type SideboardPlan = PlanSwap & {
  id: string;
  deckId: string;
  /** The opponent's legend, by card name; null for a general plan. */
  legend: string | null;
  /** A general plan's one or two domains; empty with a legend. */
  domains: Domain[];
  /** The kind of deck, e.g. "Aggro"; '' when one plan is enough. */
  name: string;
  /** Going second, when that differs: `out` / `in` are then for going first. */
  second: PlanSwap | null;
  notes: string | null;
};

export type PlanSide = 'out' | 'in';
export type PlanTurn = 'first' | 'second';

export const PLAN_NAME_MAX = 40;
export const PLAN_DOMAINS_MAX = 2;

export const planCount = (cards: readonly CardRef[]): number =>
  cards.reduce((n, c) => n + c.count, 0);

/** The swaps for going first or second; the same ones unless the plan is split. */
export const swapOf = (plan: SideboardPlan, turn: PlanTurn): PlanSwap =>
  turn === 'second' && plan.second ? plan.second : { out: plan.out, in: plan.in };

const withSwap = (plan: SideboardPlan, turn: PlanTurn, swap: PlanSwap): SideboardPlan =>
  turn === 'second' && plan.second ? { ...plan, second: swap } : { ...plan, ...swap };

/** Separate swaps for going second (starting as a copy), or back to one set. */
export const splitPlan = (plan: SideboardPlan, split: boolean): SideboardPlan => ({
  ...plan,
  second: split ? (plan.second ?? { out: plan.out, in: plan.in }) : null,
});

/** Nothing written yet: not worth saving. */
export const isEmptyPlan = (plan: SideboardPlan): boolean =>
  [plan, plan.second].every((s) => !s || (s.out.length === 0 && s.in.length === 0)) &&
  plan.name.trim() === '' &&
  !plan.notes?.trim();

/**
 * Every plan that fits an opponent: the ones against their legend, then the
 * general ones whose domains the legend has, two domains before one.
 */
export function plansFor(
  plans: readonly SideboardPlan[],
  legend: string,
  domains: readonly Domain[],
): SideboardPlan[] {
  const key = deckCardKey(legend);
  const own = plans.filter((p) => p.legend !== null && deckCardKey(p.legend) === key);
  const general = plans.filter(
    (p) => p.legend === null && p.domains.length > 0 && p.domains.every((d) => domains.includes(d)),
  );
  return [...own, ...general.sort((a, b) => b.domains.length - a.domains.length)];
}

/** Of the plans that fit, the ones to show: general ones only without the legend's own. */
export const shownPlans = (fitting: readonly SideboardPlan[]): SideboardPlan[] => {
  const own = fitting.filter((p) => p.legend !== null);
  return own.length > 0 ? own : [...fitting];
};

/**
 * What a side can choose from: the main deck for "out" (without the chosen
 * champion), the sideboard for "in". Each card once, even if the list has it
 * under two printings.
 */
export function planCards(list: DeckList, side: PlanSide): CardRef[] {
  const out = new Map<string, CardRef>();
  for (const ref of side === 'out' ? list.main : list.sideboard) {
    const key = deckCardKey(ref.name);
    const seen = out.get(key);
    out.set(key, seen ? { ...seen, count: seen.count + ref.count } : ref);
  }
  return [...out.values()];
}

const copies = (cards: readonly CardRef[], name: string): number =>
  planCount(cards.filter((c) => deckCardKey(c.name) === deckCardKey(name)));

/** One copy more or less on a side, never more than the deck has. */
export function stepPlan(
  plan: SideboardPlan,
  turn: PlanTurn,
  side: PlanSide,
  card: CardRef,
  by: 1 | -1,
  list: DeckList,
): SideboardPlan {
  const swap = swapOf(plan, turn);
  const now = copies(swap[side], card.name);
  if (by === 1 && now >= copies(planCards(list, side), card.name)) return plan;
  const next = Math.max(0, now + by);
  if (next === now) return plan;
  const key = deckCardKey(card.name);
  const cards =
    now === 0
      ? [...swap[side], { ...card, count: next }]
      : swap[side]
          .map((c) => (deckCardKey(c.name) === key ? { ...c, count: next } : c))
          .filter((c) => c.count > 0);
  return withSwap(plan, turn, { ...swap, [side]: cards });
}

export type PlanIssue =
  /** The deck was edited: it has fewer of this card than the plan moves. */
  | { kind: 'short'; side: PlanSide; name: string; planned: number; have: number }
  /** Not as many in as out. */
  | { kind: 'uneven'; out: number; in: number };

/** What's off with a set of swaps for this list. Notes, never blockers. */
export function planIssues(swap: PlanSwap, list: DeckList): PlanIssue[] {
  const issues: PlanIssue[] = [];
  for (const side of ['out', 'in'] as const) {
    const cards = planCards(list, side);
    for (const c of swap[side]) {
      const have = copies(cards, c.name);
      if (have < c.count) issues.push({ kind: 'short', side, name: c.name, planned: c.count, have });
    }
  }
  const out = planCount(swap.out);
  const into = planCount(swap.in);
  if (out !== into) issues.push({ kind: 'uneven', out, in: into });
  return issues;
}

/** The plan cut down to what the deck has now, going first and second. */
export function fitPlan(plan: SideboardPlan, list: DeckList): SideboardPlan {
  const fit = (cards: CardRef[], side: PlanSide) => {
    const have = planCards(list, side);
    return cards
      .map((c) => ({ ...c, count: Math.min(c.count, copies(have, c.name)) }))
      .filter((c) => c.count > 0);
  };
  const fitSwap = (swap: PlanSwap): PlanSwap => ({
    out: fit(swap.out, 'out'),
    in: fit(swap.in, 'in'),
  });
  return { ...plan, ...fitSwap(plan), second: plan.second && fitSwap(plan.second) };
}
