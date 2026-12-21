import { describe, expect, it } from 'vitest';
import { emptyDeckList } from '../decks/sections';
import type { CardRef } from '../types/deck';
import { bannedCardNames, isDeckIllegal } from './legality';
import { buildCatalogIndex, type Catalog, type CatalogPrinting } from './match';

const card = (id: string, name: string, name_key: string, type: string) => ({
  id, name, name_key, type, supertype: null, domains: [], energy: null, might: null, power: null,
  tags: [], current_text: '', status: 'released' as const,
});
const printing = (code: string, card_id: string): CatalogPrinting => ({
  code, card_id, set_code: code.split('-')[0] ?? '', variant: '', alt_art: false, overnumbered: false,
  signed: false, promo: false, image_url: null, storage_path: null, orientation: 'portrait', artist: null, rarity: null,
  status: 'released',
});

const catalog: Catalog = {
  version: 1,
  sets: [],
  cards: [
    card('noc', 'Nocturne - Horrifying', 'nocturne, horrifying', 'Unit'),
    card('hook', 'Baited Hook', 'baited hook', 'Gear'),
    card('gust', 'Gust', 'gust', 'Spell'),
    card('yi', 'Master Yi - Wuju Bladesman', 'master yi, wuju bladesman', 'Legend'),
    card('later', 'Later Ban', 'later ban', 'Spell'),
  ],
  printings: [
    printing('OGN-194', 'noc'),
    printing('OGN-242', 'hook'),
    printing('OGN-169', 'gust'),
    printing('OGN-300', 'yi'),
    printing('OGN-301', 'later'),
  ],
  bans: [
    { card_id: 'noc', format: 'standard', effective_on: '2026-11-23' },
    { card_id: 'hook', format: 'standard', effective_on: '2026-11-23' },
    { card_id: 'yi', format: '2v2', effective_on: '2026-07-24' },
    { card_id: 'later', format: 'standard', effective_on: '2027-01-01' },
  ],
};
const index = buildCatalogIndex(catalog, '2026-12-11');
const ref = (name: string, count = 1, code: string | null = null): CardRef => ({ name, code, count });

describe('banned cards', () => {
  it('finds banned cards by name or code, in any section, each once', () => {
    const list = emptyDeckList();
    list.main = [ref('Nocturne, Horrifying', 3), ref('Gust', 3)];
    list.sideboard = [ref('Baited Hook', 1, 'OGN-242'), ref('Nocturne, Horrifying', 1)];
    expect(bannedCardNames(list, index)).toEqual(['Nocturne - Horrifying', 'Baited Hook']);
    expect(isDeckIllegal(list, index)).toBe(true);
  });

  it('counts only Standard bans in effect today', () => {
    const list = emptyDeckList();
    list.legend = ref('Master Yi, Wuju Bladesman'); // 2v2 only
    list.main = [ref('Later Ban', 3), ref('Gust', 3)]; // not yet in effect
    expect(isDeckIllegal(list, index)).toBe(false);
    expect(isDeckIllegal(list, buildCatalogIndex(catalog, '2027-01-01'))).toBe(true);
  });

  it('treats a catalog without bans (an old cache) as banning nothing', () => {
    const { bans: _bans, ...old } = catalog;
    const list = emptyDeckList();
    list.main = [ref('Nocturne, Horrifying', 3)];
    expect(isDeckIllegal(list, buildCatalogIndex(old))).toBe(false);
  });
});
