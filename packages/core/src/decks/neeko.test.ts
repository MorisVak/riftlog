import { describe, expect, it } from 'vitest';
import type { CardRef } from '../types/deck';
import { legendRuleIssue, playsNeeko } from './neeko';
import { emptyDeckList } from './sections';

const ref = (name: string, count = 1): CardRef => ({ name, code: null, count });
const deck = (extra: string[], neeko: 'main' | 'champion' | 'sideboard' | null = 'main') => {
  const list = emptyDeckList();
  list.legend = ref('Kennen, Heart of the Tempest');
  list.main = [ref('Gust', 3)];
  if (neeko === 'main') list.main.push(ref('Neeko, Blending In', 2));
  if (neeko === 'champion') list.champion = ref('Neeko - Blending In');
  if (neeko === 'sideboard') list.sideboard = [ref('Neeko, Blending In')];
  list.additionalLegends = extra.map((n) => ref(n));
  return list;
};
const three = ['Rengar, Pridestalker', 'Jayce, Defender of Tomorrow', 'Lillia, Bashful Bloom'];

describe('Neeko', () => {
  it('spots Neeko in the main deck or as the chosen champion, by either spelling', () => {
    expect(playsNeeko(deck([], 'main'))).toBe(true);
    expect(playsNeeko(deck([], 'champion'))).toBe(true);
    expect(playsNeeko(deck([], null))).toBe(false);
  });

  it('is happy with three different additional legends', () => {
    expect(legendRuleIssue(deck(three))).toBeNull();
    expect(legendRuleIssue(deck([], null))).toBeNull();
  });

  it('asks for three legends when Neeko is in the deck', () => {
    expect(legendRuleIssue(deck([]))).toEqual({ kind: 'neeko_needs_legends', chosen: 0 });
    expect(legendRuleIssue(deck(three.slice(0, 2)))).toEqual({ kind: 'neeko_needs_legends', chosen: 2 });
  });

  it('flags additional legends without Neeko, but allows them with Neeko in the sideboard', () => {
    expect(legendRuleIssue(deck(three, null))).toEqual({ kind: 'legends_without_neeko' });
    expect(legendRuleIssue(deck(three, 'sideboard'))).toBeNull();
  });

  it('flags legends that share a name, the starting legend included', () => {
    expect(
      legendRuleIssue(deck(['Kennen - Heart of the Tempest', three[0] ?? '', three[1] ?? ''])),
    ).toEqual({ kind: 'legends_repeat' });
  });
});
