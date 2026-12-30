import { describe, expect, it } from 'vitest';
import type { CardRef, DeckList } from '../types/deck';
import { emptyDeckList } from './sections';
import {
  fitPlan,
  isEmptyPlan,
  planCards,
  planIssues,
  plansFor,
  shownPlans,
  splitPlan,
  stepPlan,
  swapOf,
  type SideboardPlan,
} from './sideboardPlan';

const ref = (name: string, count: number, code: string | null = null): CardRef => ({ name, code, count });
const list: DeckList = {
  ...emptyDeckList(),
  champion: ref('Riven - Shattered', 1),
  main: [ref('Defy', 2), ref('Riven, Shattered', 1, 'OGN-102'), ref('Riven - Shattered', 1)],
  sideboard: [ref('Hush', 2), ref('Defy', 1)],
};
const plan = (over: Partial<SideboardPlan> = {}): SideboardPlan => ({
  id: 'p', deckId: 'd', legend: 'Jinx - Loose Cannon', domains: [], name: '', out: [], in: [], second: null, notes: null, ...over,
});

describe('sideboard plans', () => {
  it('chooses from the main deck without the champion, and the sideboard', () => {
    expect(planCards(list, 'out').map((c) => [c.name, c.count])).toEqual([['Defy', 2], ['Riven, Shattered', 2]]);
    expect(planCards(list, 'in').map((c) => c.name)).toEqual(['Hush', 'Defy']);
  });

  it('never moves more copies than the deck has', () => {
    const defy = ref('Defy', 2);
    let p = stepPlan(plan(), 'first', 'out', defy, 1, list);
    expect(p.out).toEqual([ref('Defy', 1)]);
    p = stepPlan(p, 'first', 'out', defy, 1, list);
    expect(stepPlan(p, 'first', 'out', defy, 1, list)).toBe(p);
    expect(stepPlan(stepPlan(p, 'first', 'out', defy, -1, list), 'first', 'out', defy, -1, list).out).toEqual([]);
    expect(stepPlan(plan(), 'first', 'in', defy, -1, list)).toEqual(plan());
  });

  it('finds every plan against a legend, however its name is spelled', () => {
    const plans = [plan({ id: 'a', name: 'Aggro' }), plan({ id: 'b', legend: 'Vex - Gloomist' }), plan({ id: 'c', legend: 'Jinx, Loose Cannon' })];
    expect(plansFor(plans, 'Jinx - Loose Cannon', []).map((p) => p.id)).toEqual(['a', 'c']);
  });

  it('says what no longer fits after a deck edit, and cuts it down', () => {
    const p = plan({ out: [ref('Defy', 3), ref('Gust', 1)], in: [ref('Hush', 2)] });
    expect(planIssues(p, list)).toEqual([
      { kind: 'short', side: 'out', name: 'Defy', planned: 3, have: 2 },
      { kind: 'short', side: 'out', name: 'Gust', planned: 1, have: 0 },
      { kind: 'uneven', out: 4, in: 2 },
    ]);
    const fitted = fitPlan(p, list);
    expect(fitted.out).toEqual([ref('Defy', 2)]);
    expect(planIssues(fitted, list)).toEqual([]);
  });

  it('knows an untouched plan', () => {
    expect(isEmptyPlan(plan({ notes: '  ' }))).toBe(true);
    expect(isEmptyPlan(plan({ name: 'Aggro' }))).toBe(false);
  });

  it('falls back to general plans by domain, both domains before one', () => {
    const general = (id: string, domains: SideboardPlan['domains']) => plan({ id, legend: null, domains });
    const plans = [
      general('fury', ['fury']),
      general('chaos-fury', ['chaos', 'fury']),
      general('fury-mind', ['fury', 'mind']),
      general('calm', ['calm']),
      plan({ id: 'jinx' }),
    ];
    const ids = (legend: string) => shownPlans(plansFor(plans, legend, ['fury', 'chaos'])).map((p) => p.id);
    expect(ids('Jinx - Loose Cannon')).toEqual(['jinx']);
    expect(ids('Someone - New')).toEqual(['chaos-fury', 'fury']);
    expect(plansFor(plans, 'Someone - New', [])).toEqual([]);
  });

  it('keeps going first and second apart once split', () => {
    const base = plan({ out: [ref('Defy', 1)], in: [ref('Hush', 1)] });
    expect(swapOf(base, 'second')).toEqual(swapOf(base, 'first'));
    const p = stepPlan(splitPlan(base, true), 'second', 'in', ref('Hush', 2), 1, list);
    expect(swapOf(p, 'first').in).toEqual([ref('Hush', 1)]);
    expect(swapOf(p, 'second').in).toEqual([ref('Hush', 2)]);
    expect(planIssues(swapOf(p, 'second'), list)).toEqual([{ kind: 'uneven', out: 1, in: 2 }]);
    expect(splitPlan(p, false)).toEqual(base);
    expect(isEmptyPlan({ ...plan(), second: { out: [], in: [ref('Hush', 1)] } })).toBe(false);
  });
});
