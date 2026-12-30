import { describe, expect, it } from 'vitest';
import kennenCode from '../decks/__fixtures__/kennen.code.txt?raw';
import kennenText from '../decks/__fixtures__/kennen.txt?raw';
import catalogJson from './__fixtures__/catalog-kennen.json';
import { DeckCodeError, decodeDeckCode, deckCodeCanCarry, encodeDeckCode } from '../decks/deckCode';
import { formatDeckText } from '../decks/formatText';
import { parseDeckText } from '../decks/parseText';
import { emptyDeckList } from '../decks/sections';
import { isDeckList } from '../decks/validate';
import type { CardRef, DeckList } from '../types/deck';
import { deckCodeFromList, deckListFromCode, resortUnsorted } from './deckFromCode';
import { buildCatalogIndex, matchCard, type Catalog } from './match';

// The real catalog rows (from the Riftcodex snapshot) for every card in the
// Kennen deck, all printings included.
const index = buildCatalogIndex(catalogJson as Catalog);

/** A section as catalog card ids with counts — what "the same deck" means. */
const cardsBySection = (list: DeckList) => {
  const ids = (cards: (CardRef | null)[]) =>
    cards
      .filter((c): c is CardRef => c !== null)
      .map((c) => {
        const m = matchCard(c, index);
        return `${m.kind === 'unknown' ? `?${c.name}` : m.card.id}×${c.count}`;
      })
      .sort();
  return {
    legend: ids([list.legend]),
    champion: ids([list.champion]),
    main: ids(list.main),
    battlefields: ids(list.battlefields),
    runes: ids(list.runes),
    sideboard: ids(list.sideboard),
    additionalLegends: ids(list.additionalLegends),
    unsorted: ids(list.unsorted ?? []),
  };
};

describe('deck code ↔ text export (proof)', () => {
  const fromCode = deckListFromCode(decodeDeckCode(kennenCode), index);
  const fromText = parseDeckText(kennenText).list;

  it('resolve to the same deck: same cards, same counts, same sections', () => {
    expect(cardsBySection(fromCode)).toEqual(cardsBySection(fromText));
    expect(fromCode.unsorted).toBeUndefined();
  });

  it('keeps the exact printings on the code side (the alt-art Ezreal)', () => {
    expect(fromCode.main.find((c) => c.code === 'SFD-149a')).toMatchObject({ count: 2 });
    expect(fromCode.legend?.code).toBe('VEN-155');
    expect(fromCode.champion).toMatchObject({ code: 'VEN-113', count: 1 });
    // Text imports carry names only.
    expect(fromText.main.every((c) => c.code === null)).toBe(true);
  });

  it('takes the chosen champion copy out of the main deck, as the text export does', () => {
    expect(fromCode.main.some((c) => c.code === 'VEN-113')).toBe(false);
  });

  it('round-trips through a deck code', () => {
    const encoded = deckCodeFromList(fromCode, index);
    if (!('deck' in encoded)) throw new Error(`missing: ${encoded.missing.join(', ')}`);
    const again = deckListFromCode(decodeDeckCode(encodeDeckCode(encoded.deck)), index);
    expect(cardsBySection(again)).toEqual(cardsBySection(fromCode));
    expect(again.main.find((c) => c.code === 'SFD-149a')).toBeDefined();
  });

  it('writes a code for a text import, using each card’s base printing', () => {
    const encoded = deckCodeFromList(fromText, index);
    if (!('deck' in encoded)) throw new Error(`missing: ${encoded.missing.join(', ')}`);
    const back = deckListFromCode(decodeDeckCode(encodeDeckCode(encoded.deck)), index);
    expect(cardsBySection(back)).toEqual(cardsBySection(fromText));
  });
});

describe('promo art', () => {
  it('goes into a deck code as the card’s normal printing', () => {
    const base = index.printingByCode.get('SFD-086') ?? [...index.printingByCode.values()][0]!;
    const card = index.cardById.get(base.card_id)!;
    const promo = { ...base, id: 'promo', code: 'OPP-SFD-999', set_code: 'OPP' };
    const withPromo = buildCatalogIndex({
      ...(catalogJson as Catalog),
      printings: [...(catalogJson as Catalog).printings, promo],
    });
    const list = { ...emptyDeckList(), main: [{ name: card.name, code: promo.code, count: 2 }] };
    const encoded = deckCodeFromList(list, withPromo);
    if (!('deck' in encoded)) throw new Error(`missing: ${encoded.missing.join(', ')}`);
    expect(encoded.deck.cards).toEqual([
      { code: withPromo.basePrinting.get(card.id)?.code, count: 2 },
    ]);
  });
});

describe('unknown codes', () => {
  const decoded = decodeDeckCode(kennenCode);
  const withNew = {
    ...decoded,
    cards: [...decoded.cards, { code: 'RAD-012', count: 2 }],
  };

  it('go to their own unsorted bucket, named by code', () => {
    const list = deckListFromCode(withNew, index);
    expect(list.unsorted).toEqual([{ name: 'RAD-012', code: 'RAD-012', count: 2 }]);
    expect(isDeckList(list)).toBe(true);
  });

  it('keep the champion slot even when the champion is unknown', () => {
    const list = deckListFromCode({ ...decoded, chosenChampion: 'RAD-099', cards: [...decoded.cards, { code: 'RAD-099', count: 3 }] }, index);
    expect(list.champion).toEqual({ name: 'RAD-099', code: 'RAD-099', count: 1 });
    expect(list.unsorted).toEqual([{ name: 'RAD-099', code: 'RAD-099', count: 2 }]);
  });

  it('move into their section on screen once the catalog knows them', () => {
    const list = deckListFromCode(withNew, index);
    // Pretend RAD-012 arrived as a battlefield.
    const later = buildCatalogIndex({
      ...(catalogJson as Catalog),
      cards: [...(catalogJson as Catalog).cards, { ...(catalogJson as Catalog).cards[0]!, id: 'card:new', name: 'New Field', name_key: 'new field', type: 'Battlefield' }],
      printings: [...(catalogJson as Catalog).printings, { ...(catalogJson as Catalog).printings[0]!, code: 'RAD-012', card_id: 'card:new', set_code: 'RAD' }],
    });
    const shown = resortUnsorted(list, later);
    expect(shown.unsorted).toBeUndefined();
    expect(shown.battlefields.at(-1)).toEqual({ name: 'New Field', code: 'RAD-012', count: 2 });
    // The stored list isn't touched.
    expect(list.unsorted).toHaveLength(1);
  });

  it('survive editing as text: "Unsorted:" keeps their codes', () => {
    const list = deckListFromCode(withNew, index);
    const reparsed = parseDeckText(formatDeckText(list));
    expect(reparsed.list.unsorted).toEqual([{ name: 'RAD-012', code: 'RAD-012', count: 2 }]);
    expect(reparsed.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
  });

  it('are kept when writing a code; cards with no printing at all are named', () => {
    const list = deckListFromCode(withNew, index);
    const encoded = deckCodeFromList(list, index);
    expect('deck' in encoded && encoded.deck.cards).toContainEqual({ code: 'RAD-012', count: 2 });
    const unknownByName = { ...list, sideboard: [...list.sideboard, { name: 'Not A Card', code: null, count: 1 }] };
    expect(deckCodeFromList(unknownByName, index)).toEqual({ missing: ['Not A Card'] });
  });
});

describe('decoding errors', () => {
  it('rejects things that are not deck codes', () => {
    expect(() => decodeDeckCode('hello')).toThrow(DeckCodeError);
    try {
      decodeDeckCode('AAAAAAAAAAAAAAAAAAAA');
    } catch (e) {
      expect((e as DeckCodeError).kind).toBe('invalid');
    }
  });

  it('tells a code from a newer format apart', () => {
    // Version 15 in the header byte (this library knows up to 6).
    const newer = `D4${kennenCode.trim().slice(2)}`;
    try {
      decodeDeckCode(newer);
      throw new Error('should have thrown');
    } catch (e) {
      expect(e).toBeInstanceOf(DeckCodeError);
      expect((e as DeckCodeError).kind).toBe('newer_format');
    }
  });

  it('knows which printings a deck code can carry', () => {
    for (const code of ['SFD-149', 'SFD-149a', 'UNL-229*', 'VEN-R01', 'VEN-SP1', 'OGS-011']) {
      expect(deckCodeCanCarry(code), code).toBe(true);
    }
    for (const code of ['OPP-OGN-259m', 'OPP-SFD-086', 'PR-OGN-246b', 'SFD-T03', 'XYZ-001']) {
      expect(deckCodeCanCarry(code), code).toBe(false);
    }
  });
});

describe('printings the catalog lacks', () => {
  const deck = (codes: [string, number][]) => ({
    cards: codes.map(([code, count]) => ({ code, count })),
    sideboard: [],
    chosenChampion: null,
    additionalLegends: [],
  });

  it('shows an unknown alt-art rune as the normal rune, and keeps its code', () => {
    const list = deckListFromCode(deck([['RAD-R05b', 6], ['SFD-R06b', 5], ['UNL-R06', 1]]), index);
    expect(list.unsorted).toBeUndefined();
    expect(list.runes).toEqual([
      { name: 'Chaos Rune', code: 'RAD-R05b', count: 6 },
      { name: 'Order Rune', code: 'SFD-R06b', count: 5 },
      { name: 'Order Rune', code: 'UNL-R06', count: 1 },
    ]);
    const match = matchCard(list.runes[0]!, index);
    expect(match).toMatchObject({ kind: 'matched', card: { name: 'Chaos Rune' } });
    expect(match.kind === 'matched' && match.printing?.alt_art).toBe(false);
    const encoded = deckCodeFromList(list, index);
    expect('deck' in encoded && encoded.deck.cards.map((c) => c.code)).toEqual(['RAD-R05b', 'SFD-R06b', 'UNL-R06']);
  });

  it('reads deck codes with a `c` rune and with the Legacy set', () => {
    const code = encodeDeckCode(deck([['RAD-R05c', 7], ['SFD-R06c', 5], ['LGC-001', 3]]));
    const list = deckListFromCode(decodeDeckCode(code), index);
    expect(list.runes).toEqual([
      { name: 'Order Rune', code: 'SFD-R06c', count: 5 },
      { name: 'Chaos Rune', code: 'RAD-R05c', count: 7 },
    ].sort((a, b) => b.count - a.count));
    // Not in the catalog yet: kept, not lost, and the rest still imports.
    expect(list.unsorted).toEqual([{ name: 'LGC-001', code: 'LGC-001', count: 3 }]);
  });

  it('shows any other unknown variant as its plain version', () => {
    const list = deckListFromCode(deck([['SFD-149b', 2]]), index);
    expect(list.main[0]).toMatchObject({ code: 'SFD-149b', count: 2 });
    expect(matchCard(list.main[0]!, index)).toMatchObject({ kind: 'matched', printing: { code: 'SFD-149' } });
  });

  it('sorts runes that an older app saved as unsorted', () => {
    const stored = { ...deckListFromCode(deck([]), index), unsorted: [{ name: 'RAD-R05b', code: 'RAD-R05b', count: 6 }] };
    const list = resortUnsorted(stored, index);
    expect(list.unsorted).toBeUndefined();
    expect(list.runes).toEqual([{ name: 'Chaos Rune', code: 'RAD-R05b', count: 6 }]);
  });

  it('still leaves a card it knows nothing about unsorted', () => {
    for (const code of ['RAD-999b', 'RAD-R07', 'OPP-OGN-999b']) {
      expect(deckListFromCode(deck([[code, 1]]), index).unsorted).toHaveLength(1);
    }
  });
});
