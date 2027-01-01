/**
 * Building a deck card by card: which cards fit, and adding / removing them.
 * Pure functions on a DeckList; every edit returns a new list. Riftbound core
 * rules 103 (deck construction); the sideboard size is Tournament Rules
 * 601.1.c.1 (10 since 2026-07-24).
 *
 * Nothing here blocks a save. Adding stops at every limit (copies, section
 * sizes, signature cards); `deckBuildIssues` says what a list that came in
 * another way breaks, as notes.
 */
import { domainFromRuneName, type Domain } from '../decks/domains';
import type { CardRef, DeckList } from '../types/deck';
import { DECK_TARGETS, sectionTotals } from '../decks/sections';
import { isSpecialPrint } from './basePrinting';
import { bannedCardNames } from './legality';
import { normalizeCardName } from './names';
import {
  matchCard,
  type CatalogCard,
  type CatalogIndex,
  type CatalogPrinting,
  type CatalogSet,
} from './match';

/** Copies of one card (by name): chosen champion, main deck, sideboard and bench together. */
export const MAX_COPIES = 3;
/** Signature cards in a deck, whatever their names. */
export const MAX_SIGNATURES = 3;
export const MAX_SIDEBOARD = 10;

/** The sections the builder adds single cards to. */
export type BuildSection = 'main' | 'battlefields' | 'runes' | 'sideboard' | 'bench';
/** The places one card can move between. */
export type MovePlace = 'main' | 'sideboard' | 'bench';

/** A section's cards; a list without a bench has an empty one. */
export const cardsIn = (list: DeckList, section: BuildSection): CardRef[] => list[section] ?? [];

/** What's saved as the deck's version, and the bench that stays with the deck. */
export function splitBench(list: DeckList): { list: DeckList; bench: CardRef[] } {
  const { bench = [], ...rest } = list;
  return { list: rest, bench };
}

const MAIN_TYPES: readonly string[] = ['Unit', 'Spell', 'Gear'];

const typesOf = (section: BuildSection): readonly string[] =>
  section === 'battlefields' ? ['Battlefield'] : section === 'runes' ? ['Rune'] : MAIN_TYPES;

/** The catalog's card for a deck entry, or null if it doesn't know it. */
export function cardOf(ref: Pick<CardRef, 'name' | 'code'> | null, index: CatalogIndex): CatalogCard | null {
  if (!ref) return null;
  const match = matchCard(ref, index);
  return match.kind === 'unknown' ? null : match.card;
}

/** "Colorless" and the like aren't domains: such a card goes in any deck. */
const DOMAIN_NAMES = new Set(['fury', 'calm', 'mind', 'body', 'chaos', 'order']);
export const domainsOf = (card: CatalogCard): Domain[] =>
  card.domains
    .map((d) => d.toLowerCase())
    .filter((d): d is Domain => DOMAIN_NAMES.has(d));

/** All of a card's domains are the legend's; a card without any always fits. */
export const inDomains = (card: CatalogCard, legend: CatalogCard): boolean => {
  const allowed = domainsOf(legend);
  return domainsOf(card).every((d) => allowed.includes(d));
};

const sharesTag = (a: CatalogCard, b: CatalogCard): boolean => a.tags.some((t) => b.tags.includes(t));
const isSignature = (card: CatalogCard): boolean => card.supertype === 'Signature';
const isChampionUnit = (card: CatalogCard): boolean => card.type === 'Unit' && card.supertype === 'Champion';

/** Whether a card may be the chosen champion of this legend's deck. */
export const canBeChampion = (card: CatalogCard, legend: CatalogCard): boolean =>
  isChampionUnit(card) && sharesTag(card, legend) && inDomains(card, legend);

/** Whether a card may go in a deck led by this legend. */
export const fitsLegend = (card: CatalogCard, legend: CatalogCard): boolean =>
  inDomains(card, legend) && (!isSignature(card) || sharesTag(card, legend));

/** Where the set a card first came out in stands (Origins first). */
const setRanks = (index: CatalogIndex) => {
  const rank = new Map(index.sets.map((s, i) => [s.code, i]));
  return (c: CatalogCard) => rank.get(index.setsByCard.get(c.id)?.[0] ?? '') ?? index.sets.length;
};
const byEnergy = (a: CatalogCard, b: CatalogCard): number => (a.energy ?? 0) - (b.energy ?? 0);
const byName = (a: CatalogCard, b: CatalogCard): number => a.name.localeCompare(b.name);

/** A deck's own order: by energy, then set, then name. */
const byCost = (index: CatalogIndex) => {
  const setRank = setRanks(index);
  return (a: CatalogCard, b: CatalogCard): number =>
    byEnergy(a, b) || setRank(a) - setRank(b) || byName(a, b);
};

/** The browser's order: set by set, each from its cheapest card to its dearest. */
const bySet = (index: CatalogIndex) => {
  const setRank = setRanks(index);
  return (a: CatalogCard, b: CatalogCard): number =>
    setRank(a) - setRank(b) || byEnergy(a, b) || byName(a, b);
};

export type SetGroup = { set: CatalogSet | null; cards: CatalogCard[] };

/**
 * Cards under the set they first came out in, or, with `only`, under the first
 * of those sets they're in. By energy within a set; cards of no known set last.
 */
export function groupBySet(
  cards: readonly CatalogCard[],
  index: CatalogIndex,
  only: readonly string[] = [],
): SetGroup[] {
  const groups = new Map<string, CatalogCard[]>();
  for (const card of cards) {
    const codes = index.setsByCard.get(card.id) ?? [];
    const code = (only.length > 0 ? codes.find((c) => only.includes(c)) : undefined) ?? codes[0] ?? '';
    const group = groups.get(code);
    if (group) group.push(card);
    else groups.set(code, [card]);
  }
  return [...index.sets, null].flatMap((set) => {
    const own = groups.get(set?.code ?? '');
    return own ? [{ set, cards: own.sort((a, b) => byEnergy(a, b) || byName(a, b)) }] : [];
  });
}

/**
 * A section's cards in reading order: by energy, then set, then name, whatever
 * their type. Cards the catalog doesn't know come last. Returns a new array.
 */
export function sortByCost(refs: readonly CardRef[], index: CatalogIndex): CardRef[] {
  const compare = byCost(index);
  return refs
    .map((ref) => ({ ref, card: cardOf(ref, index) }))
    .sort((a, b) =>
      a.card && b.card
        ? compare(a.card, b.card)
        : Number(!a.card) - Number(!b.card) || a.ref.name.localeCompare(b.ref.name),
    )
    .map(({ ref }) => ref);
}

/**
 * Every card that can be added to a section, set by set, by energy within
 * each. Only cards of the legend's domains; without a legend, none.
 */
export function buildCandidates(
  section: BuildSection,
  legend: CatalogCard | null,
  index: CatalogIndex,
): CatalogCard[] {
  const types = typesOf(section);
  return [...index.cardById.values()]
    .filter(
      (c) => types.includes(c.type) && c.supertype !== 'Token' && (legend !== null && fitsLegend(c, legend)),
    )
    .sort(bySet(index));
}

/** The champions a legend's deck can choose from, by name. */
export const championCandidates = (legend: CatalogCard, index: CatalogIndex): CatalogCard[] =>
  [...index.cardById.values()]
    .filter((c) => canBeChampion(c, legend))
    .sort((a, b) => a.name.localeCompare(b.name));

/** A deck entry for a catalog card. No code = the standard art. */
export const refTo = (
  card: Pick<CatalogCard, 'name'>,
  count = 1,
  code: string | null = null,
): CardRef => ({ name: card.name, code, count });

/**
 * Copies per card id for a set of entries. Entries of one card in several
 * printings add up.
 */
export function countsById(cards: readonly CardRef[], index: CatalogIndex): Map<string, number> {
  const out = new Map<string, number>();
  for (const ref of cards) {
    const card = cardOf(ref, index);
    if (card) out.set(card.id, (out.get(card.id) ?? 0) + ref.count);
  }
  return out;
}

/** Whether two lists hold the same cards in the same printings, in any order. */
export function sameDeck(a: DeckList, b: DeckList): boolean {
  const key = (list: DeckList) =>
    JSON.stringify(
      [
        list.legend ? [list.legend] : [],
        list.champion ? [list.champion] : [],
        list.main,
        list.battlefields,
        list.runes,
        list.sideboard,
        list.additionalLegends,
        list.unsorted ?? [],
        list.bench ?? [],
      ].map((cards) => {
        const counts = new Map<string, number>();
        for (const c of cards) {
          const k = `${normalizeCardName(c.name)}|${c.code ?? ''}`;
          counts.set(k, (counts.get(k) ?? 0) + c.count);
        }
        return [...counts].sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0));
      }),
    );
  return key(a) === key(b);
}

/** Copies that count toward the limit: chosen champion + main deck + sideboard + bench. */
export const copiesById = (list: DeckList, index: CatalogIndex): Map<string, number> =>
  countsById(
    [...(list.champion ? [list.champion] : []), ...list.main, ...list.sideboard, ...cardsIn(list, 'bench')],
    index,
  );

/**
 * How many more cards fit in the main deck. The chosen champion is one of its
 * 40, so its place is kept free until there is one.
 */
export const mainRoom = (list: DeckList): number =>
  Math.max(0, DECK_TARGETS.main - sectionTotals(list).main - (list.champion ? 0 : 1));

const signatureCount = (list: DeckList, index: CatalogIndex): number =>
  list.main.reduce((n, ref) => {
    const card = cardOf(ref, index);
    return card && isSignature(card) ? n + ref.count : n;
  }, 0);

/** A signature card that has no place left in the main deck. */
export const signaturesFull = (list: DeckList, card: CatalogCard, index: CatalogIndex): boolean =>
  isSignature(card) && signatureCount(list, index) >= MAX_SIGNATURES;

/**
 * How many more copies of a card a section takes. Battlefields are one of
 * each; every section stops at its size, but the bench has none.
 */
export function roomFor(
  list: DeckList,
  section: BuildSection,
  card: CatalogCard,
  index: CatalogIndex,
): number {
  const legend = cardOf(list.legend, index);
  if (legend && !fitsLegend(card, legend)) return 0;
  const totals = sectionTotals(list);
  if (section === 'runes') return Math.max(0, DECK_TARGETS.runes - totals.runes);
  if (section === 'battlefields') {
    const has = countsById(list.battlefields, index).get(card.id) ?? 0;
    return has > 0 || totals.battlefields >= DECK_TARGETS.battlefields ? 0 : 1;
  }
  const copies = MAX_COPIES - (copiesById(list, index).get(card.id) ?? 0);
  if (section === 'bench') return Math.max(0, copies);
  if (section === 'main' && signaturesFull(list, card, index)) return 0;
  const places = section === 'sideboard' ? MAX_SIDEBOARD - totals.sideboard : mainRoom(list);
  return Math.max(0, Math.min(copies, places));
}

/** One more copy, on the entry the deck already has (so its printing stays). */
export function addCard(
  list: DeckList,
  section: BuildSection,
  card: CatalogCard,
  index: CatalogIndex,
): DeckList {
  if (roomFor(list, section, card, index) === 0) return list;
  const cards = cardsIn(list, section);
  const at = cards.findIndex((ref) => cardOf(ref, index)?.id === card.id);
  return {
    ...list,
    [section]:
      at === -1 ? [...cards, refTo(card)] : cards.map((ref, i) => (i === at ? { ...ref, count: ref.count + 1 } : ref)),
  };
}

/** One copy less, from the card's last entry; the entry goes with its last copy. */
export function removeCard(
  list: DeckList,
  section: BuildSection,
  card: Pick<CatalogCard, 'id'>,
  index: CatalogIndex,
): DeckList {
  const cards = cardsIn(list, section);
  const at = cards.map((ref) => cardOf(ref, index)?.id).lastIndexOf(card.id);
  if (at === -1) return list;
  return {
    ...list,
    [section]: cards.flatMap((ref, i) => (i !== at ? [ref] : ref.count > 1 ? [{ ...ref, count: ref.count - 1 }] : [])),
  };
}

/** Whether a place has room for a card moving there. The bench always does. */
export const canMoveTo = (
  list: DeckList,
  to: MovePlace,
  card: CatalogCard,
  index: CatalogIndex,
): boolean =>
  to === 'bench'
    ? true
    : to === 'sideboard'
      ? sectionTotals(list).sideboard < MAX_SIDEBOARD
      : mainRoom(list) > 0 && !signaturesFull(list, card, index);

/** Move one copy between main deck, sideboard and bench, in the printing it has. */
export function moveCard(
  list: DeckList,
  from: MovePlace,
  to: MovePlace,
  card: CatalogCard,
  index: CatalogIndex,
): DeckList {
  const entry = cardsIn(list, from).filter((ref) => cardOf(ref, index)?.id === card.id).at(-1);
  if (!entry || from === to || !canMoveTo(list, to, card, index)) return list;
  const next = removeCard(list, from, card, index);
  const there = cardsIn(next, to);
  const at = there.findIndex((ref) => cardOf(ref, index)?.id === card.id && ref.code === entry.code);
  return {
    ...next,
    [to]:
      at === -1
        ? [...there, { ...entry, count: 1 }]
        : there.map((ref, i) => (i === at ? { ...ref, count: ref.count + 1 } : ref)),
  };
}

/**
 * A list with this bench, as far as it fits: cards of the legend's domains,
 * and only the copies the deck itself leaves. For a deck that was replaced as
 * a whole (an import) while its bench stays.
 */
export function keepBench(list: DeckList, bench: readonly CardRef[], index: CatalogIndex): DeckList {
  const legend = cardOf(list.legend, index);
  const used = copiesById({ ...list, bench: [] }, index);
  const kept = bench.flatMap((ref) => {
    const card = cardOf(ref, index);
    if (!card || (legend && !fitsLegend(card, legend))) return [];
    const count = Math.min(ref.count, MAX_COPIES - (used.get(card.id) ?? 0));
    if (count <= 0) return [];
    used.set(card.id, (used.get(card.id) ?? 0) + count);
    return [{ ...ref, count }];
  });
  return { ...list, bench: kept };
}

/**
 * One rune more or less. With the rune deck full, one more of a domain takes
 * one from another, so a full deck stays full while you shift the split.
 */
export function changeRune(list: DeckList, rune: CatalogCard, by: 1 | -1, index: CatalogIndex): DeckList {
  if (by === -1) return removeCard(list, 'runes', rune, index);
  if (roomFor(list, 'runes', rune, index) > 0) return addCard(list, 'runes', rune, index);
  const other = list.runes.map((ref) => cardOf(ref, index)).find((c) => c !== null && c.id !== rune.id);
  return other ? addCard(removeCard(list, 'runes', other, index), 'runes', rune, index) : list;
}

/** The chosen art for every copy of a card in the deck (null = the standard art). */
export function setCardArt(
  list: DeckList,
  card: Pick<CatalogCard, 'id'>,
  code: string | null,
  index: CatalogIndex,
): DeckList {
  const is = (ref: CardRef) => cardOf(ref, index)?.id === card.id;
  const one = (ref: CardRef | null) => (ref && is(ref) ? { ...ref, code } : ref);
  // Copies in several printings become one entry, where the first one was.
  const all = (cards: CardRef[]): CardRef[] => {
    const count = cards.filter(is).reduce((n, ref) => n + ref.count, 0);
    const first = cards.findIndex(is);
    return cards.flatMap((ref, i) => (!is(ref) ? [ref] : i === first ? [{ ...ref, code, count }] : []));
  };
  return {
    ...list,
    legend: one(list.legend),
    champion: one(list.champion),
    main: all(list.main),
    battlefields: all(list.battlefields),
    runes: all(list.runes),
    sideboard: all(list.sideboard),
    additionalLegends: all(list.additionalLegends),
    ...(list.bench ? { bench: all(list.bench) } : {}),
  };
}

/** The printing codes a deck uses, by card id (cards in standard art have none). */
export function artByCard(list: DeckList, index: CatalogIndex): Map<string, string> {
  const out = new Map<string, string>();
  for (const ref of [
    ...(list.legend ? [list.legend] : []),
    ...(list.champion ? [list.champion] : []),
    ...list.main,
    ...list.battlefields,
    ...list.runes,
    ...list.sideboard,
    ...list.additionalLegends,
    ...cardsIn(list, 'bench'),
  ]) {
    if (!ref.code) continue;
    const card = cardOf(ref, index);
    if (card && !out.has(card.id)) out.set(card.id, ref.code);
  }
  return out;
}

export type ArtOption = {
  /** What goes on the deck entry: null for the standard art. */
  code: string | null;
  printing: CatalogPrinting;
  label: 'Standard' | 'Alt art' | 'Overnumbered' | 'Signed' | 'Special' | 'Promo';
};

/**
 * The arts to choose from: the standard one, then every special printing with
 * a picture of its own. Plain reprints look the same and are left out, except
 * for runes (each set drew its own).
 */
export function artOptions(card: CatalogCard, index: CatalogIndex): ArtOption[] {
  let known = artCache.get(index);
  if (!known) artCache.set(index, (known = new Map()));
  let options = known.get(card.id);
  if (!options) known.set(card.id, (options = findArt(card, index)));
  return options;
}

/** Worked out once per card and catalog: the builder's grid asks on every draw. */
const artCache = new WeakMap<CatalogIndex, Map<string, ArtOption[]>>();

function findArt(card: CatalogCard, index: CatalogIndex): ArtOption[] {
  const base = index.basePrinting.get(card.id);
  if (!base) return [];
  const pictureOf = (p: CatalogPrinting) => p.storage_path ?? p.image_url;
  const labelOf = (p: CatalogPrinting): ArtOption['label'] =>
    p.signed
      ? 'Signed'
      : p.overnumbered
        ? 'Overnumbered'
        : p.promo
          ? 'Promo'
          : isSpecialPrint(p.code)
            ? 'Special'
            : p.alt_art || p.variant !== ''
              ? 'Alt art'
              : 'Standard';
  const out: ArtOption[] = [{ code: null, printing: base, label: 'Standard' }];
  const seen = new Set([pictureOf(base)]);
  const others = [...(index.printingsByCard.get(card.id) ?? [])].sort((a, b) => a.code.localeCompare(b.code));
  for (const printing of others) {
    const picture = pictureOf(printing);
    const label = labelOf(printing);
    if (picture === null || seen.has(picture) || (label === 'Standard' && card.type !== 'Rune')) continue;
    seen.add(picture);
    out.push({ code: printing.code, printing, label });
  }
  return out;
}

/**
 * Choose the champion. A copy in the main deck moves into the slot, and the
 * old champion takes its place there; otherwise the old one is replaced. A copy
 * on the bench leaves it for the slot.
 */
export function chooseChampion(
  list: DeckList,
  champion: CatalogCard,
  index: CatalogIndex,
  code: string | null = null,
): DeckList {
  return setCardArt(takeChampion(list, champion, index), champion, code, index);
}

function takeChampion(list: DeckList, champion: CatalogCard, index: CatalogIndex): DeckList {
  const old = list.champion;
  if (cardOf(old, index)?.id === champion.id) return list;
  const entry = list.main.filter((ref) => cardOf(ref, index)?.id === champion.id).at(-1);
  if (!entry) {
    const benched = cardsIn(list, 'bench').find((ref) => cardOf(ref, index)?.id === champion.id);
    return benched
      ? { ...removeCard(list, 'bench', champion, index), champion: { ...benched, count: 1 } }
      : { ...list, champion: refTo(champion) };
  }
  const next = { ...removeCard(list, 'main', champion, index), champion: { ...entry, count: 1 } };
  if (!old) return next;
  const oldCard = cardOf(old, index);
  const at = oldCard ? next.main.findIndex((ref) => cardOf(ref, index)?.id === oldCard.id) : -1;
  return {
    ...next,
    main:
      at === -1
        ? [old, ...next.main]
        : next.main.map((ref, i) => (i === at ? { ...ref, count: ref.count + old.count } : ref)),
  };
}

/**
 * Choose the legend. The champion goes if it can't follow this legend, and
 * new domains bring an even split of runes. Cards that no longer fit stay in
 * the deck and are named by `deckBuildIssues`.
 */
export function chooseLegend(
  list: DeckList,
  legend: CatalogCard,
  index: CatalogIndex,
  code: string | null = null,
): DeckList {
  const old = cardOf(list.legend, index);
  if (old?.id === legend.id) return { ...list, legend: refTo(legend, 1, code) };
  const champion = cardOf(list.champion, index);
  const domains = domainsOf(legend);
  const same = old !== null && [...domains].sort().join() === [...domainsOf(old)].sort().join();
  const runes = domains.flatMap((d) => {
    const rune = index.cardByKey.get(`${d} rune`);
    return rune ? [refTo(rune, DECK_TARGETS.runes / domains.length)] : [];
  });
  return {
    ...list,
    legend: refTo(legend, 1, code),
    champion: champion && canBeChampion(champion, legend) ? list.champion : null,
    runes: same && list.runes.length > 0 ? list.runes : runes,
  };
}

export type DeckBuildIssue =
  /** Cards outside the legend's domains, or another champion's signature cards. */
  | { kind: 'off_legend'; names: string[] }
  | { kind: 'too_many_copies'; names: string[] }
  | { kind: 'too_many_signatures'; count: number }
  | { kind: 'wrong_champion'; name: string }
  | { kind: 'repeated_battlefields'; names: string[] }
  | { kind: 'main_size'; count: number }
  | { kind: 'sideboard_size'; count: number }
  | { kind: 'banned'; names: string[] };

/** The list without the cards that don't fit its legend (another domain, or another champion's signature). */
export function dropOffLegend(list: DeckList, index: CatalogIndex): DeckList {
  const legend = cardOf(list.legend, index);
  if (!legend) return list;
  const fitting = (refs: CardRef[]) =>
    refs.filter((ref) => {
      const card = cardOf(ref, index);
      return card === null || card === undefined || fitsLegend(card, legend);
    });
  const next = {
    ...list,
    main: fitting(list.main),
    runes: fitting(list.runes),
    battlefields: fitting(list.battlefields),
    sideboard: fitting(list.sideboard),
    ...(list.bench ? { bench: fitting(list.bench) } : {}),
  };
  return sameDeck(next, list) ? list : next;
}

/** What a list breaks. A section that isn't full yet is no issue (the counters show it). */
export function deckBuildIssues(list: DeckList, index: CatalogIndex): DeckBuildIssue[] {
  const out: DeckBuildIssue[] = [];
  const legend = cardOf(list.legend, index);
  const champion = cardOf(list.champion, index);
  const nameOf = (id: string) => index.cardById.get(id)?.name ?? id;

  if (legend && champion && !canBeChampion(champion, legend)) {
    out.push({ kind: 'wrong_champion', name: champion.name });
  }
  if (legend) {
    const names = new Set<string>();
    for (const ref of [
      ...list.main,
      ...list.runes,
      ...list.battlefields,
      ...list.sideboard,
      ...cardsIn(list, 'bench'),
    ]) {
      const card = cardOf(ref, index);
      if (card && !fitsLegend(card, legend)) names.add(card.name);
    }
    if (names.size > 0) out.push({ kind: 'off_legend', names: [...names] });
  }
  const over = [...copiesById(list, index)].filter(([, n]) => n > MAX_COPIES);
  if (over.length > 0) out.push({ kind: 'too_many_copies', names: over.map(([id]) => nameOf(id)) });

  const signatures = signatureCount(list, index);
  if (signatures > MAX_SIGNATURES) out.push({ kind: 'too_many_signatures', count: signatures });

  const twice = [...countsById(list.battlefields, index)].filter(([, n]) => n > 1);
  if (twice.length > 0) out.push({ kind: 'repeated_battlefields', names: twice.map(([id]) => nameOf(id)) });

  const { main, sideboard } = sectionTotals(list);
  if (main > DECK_TARGETS.main) out.push({ kind: 'main_size', count: main });
  if (sideboard > MAX_SIDEBOARD) out.push({ kind: 'sideboard_size', count: sideboard });

  const banned = bannedCardNames(list, index);
  if (banned.length > 0) out.push({ kind: 'banned', names: banned });
  return out;
}

/** What narrows the card browser. Empty / null = no limit. */
export type CardFilter = {
  query: string;
  type: string | null;
  /** Lowercase domain name. */
  domain: string | null;
  /** Energy costs, any of them; `ENERGY_TOP` means that much or more. */
  energy: readonly number[];
  /** Set codes, any of them; a reprint counts for each set it's in. */
  sets: readonly string[];
};

export const NO_CARD_FILTER: CardFilter = { query: '', type: null, domain: null, energy: [], sets: [] };
export const ENERGY_TOP = 7;

/**
 * Everything a card can be found by, lowercase: its name, type, tags and card
 * text. The text's symbol codes (":rb_rune_fury:") go, so "fury" finds Fury
 * tags and words, not every card with a Fury cost in its text.
 */
const searchText = new WeakMap<CatalogCard, string>();
const plain = (text: string): string =>
  text
    .replace(/:rb_might:/g, 'might')
    .replace(/:rb_\w+:/g, ' ')
    .replace(/[‘’ʼ]/g, "'")
    .toLowerCase();
const searchTextOf = (card: CatalogCard): string => {
  let text = searchText.get(card);
  if (text === undefined) {
    text = plain([card.name, card.supertype ?? '', card.type, ...card.tags, card.current_text].join(' '));
    searchText.set(card, text);
  }
  return text;
};

/**
 * Cards matching a filter. Every word has to be in the card's name, type,
 * tags or text; cards with all of them in the name come first.
 */
export function filterCards(
  cards: readonly CatalogCard[],
  filter: CardFilter,
  index: CatalogIndex,
): CatalogCard[] {
  const words = plain(filter.query).split(/[\s,]+/).filter(Boolean);
  const found = cards.filter((c) => {
    if (filter.type && c.type !== filter.type) return false;
    if (filter.domain && !domainsOf(c).some((d) => d === filter.domain)) return false;
    if (filter.energy.length > 0 && !filter.energy.includes(Math.min(c.energy ?? 0, ENERGY_TOP))) {
      return false;
    }
    if (
      filter.sets.length > 0 &&
      !index.setsByCard.get(c.id)?.some((code) => filter.sets.includes(code))
    ) {
      return false;
    }
    return words.every((w) => searchTextOf(c).includes(w));
  });
  if (words.length === 0) return found;
  const inName = (c: CatalogCard) => words.every((w) => plain(c.name).includes(w));
  return [...found.filter(inName), ...found.filter((c) => !inName(c))];
}

/** One energy cost in the curve: how many cards of each type. */
export type CurveColumn = { energy: number; Unit: number; Spell: number; Gear: number; total: number };

export type DeckStats = {
  /** Main deck with the chosen champion. */
  cards: number;
  averageEnergy: number | null;
  /** Over units only. */
  averageMight: number | null;
  /** Cards with a power cost. */
  powerCards: number;
  types: { Unit: number; Spell: number; Gear: number };
  /** Every cost from 0, without gaps, up to at least `ENERGY_TOP`. */
  curve: CurveColumn[];
  /**
   * Per legend domain, then cards of both ('both') and of none ('none'):
   * cards, power to pay, and runes (null where a rune can't be either).
   */
  domains: { domain: string; cards: number; power: number; runes: number | null }[];
  /** Units per might, from 0. */
  might: number[];
  /** Cards with a keyword in their text, most first. */
  keywords: { word: string; cards: number }[];
};

/** "[Shield 2]" → "Shield"; the sources write some in capitals. */
const keywordsIn = (text: string): Set<string> =>
  new Set(
    [...text.matchAll(/\[([A-Z][A-Za-z -]*?)(?: \d+)?\]/g)].map(([, word = '']) =>
      word === word.toUpperCase() ? word.charAt(0) + word.slice(1).toLowerCase() : word,
    ),
  );

/** What the main deck is made of. Cards the catalog doesn't know are left out. */
export function deckStats(list: DeckList, index: CatalogIndex): DeckStats {
  const legend = cardOf(list.legend, index);
  const entries = [...(list.champion ? [list.champion] : []), ...list.main].flatMap((ref) => {
    const card = cardOf(ref, index);
    return card ? [{ card, count: ref.count }] : [];
  });
  const types = { Unit: 0, Spell: 0, Gear: 0 };
  const columns = new Map<number, CurveColumn>();
  const column = (energy: number): CurveColumn => {
    const c = columns.get(energy) ?? { energy, Unit: 0, Spell: 0, Gear: 0, total: 0 };
    columns.set(energy, c);
    return c;
  };
  for (let e = 0; e <= ENERGY_TOP; e++) column(e);
  const runes = new Map<string, number>();
  for (const ref of list.runes) {
    const domain = domainFromRuneName(cardOf(ref, index)?.name ?? ref.name);
    if (domain) runes.set(domain, (runes.get(domain) ?? 0) + ref.count);
  }
  const domains = new Map<string, { cards: number; power: number }>();
  for (const d of legend ? domainsOf(legend) : []) domains.set(d, { cards: 0, power: 0 });
  const might: number[] = [];
  const keywords = new Map<string, number>();
  let cards = 0;
  let energy = 0;
  let mightSum = 0;
  let mightCards = 0;
  let powerCards = 0;

  for (const { card, count } of entries) {
    cards += count;
    energy += (card.energy ?? 0) * count;
    if (card.type === 'Unit' || card.type === 'Spell' || card.type === 'Gear') {
      types[card.type] += count;
      const c = column(card.energy ?? 0);
      c[card.type] += count;
      c.total += count;
    }
    const own = domainsOf(card);
    const key = own.length > 1 ? 'both' : (own[0] ?? 'none');
    const row = domains.get(key) ?? { cards: 0, power: 0 };
    domains.set(key, { cards: row.cards + count, power: row.power + (card.power ?? 0) * count });
    if ((card.power ?? 0) > 0) powerCards += count;
    if (card.type === 'Unit' && card.might !== null) {
      might[card.might] = (might[card.might] ?? 0) + count;
      mightSum += card.might * count;
      mightCards += count;
    }
    for (const word of keywordsIn(card.current_text)) keywords.set(word, (keywords.get(word) ?? 0) + count);
  }

  for (let e = 0; e <= Math.max(...columns.keys()); e++) column(e);
  const last = (d: string) => (d === 'both' ? 1 : d === 'none' ? 2 : 0);
  return {
    cards,
    averageEnergy: cards > 0 ? energy / cards : null,
    averageMight: mightCards > 0 ? mightSum / mightCards : null,
    powerCards,
    types,
    curve: [...columns.values()].sort((a, b) => a.energy - b.energy),
    domains: [...domains]
      .map(([domain, row]) => ({ domain, ...row, runes: last(domain) > 0 ? null : (runes.get(domain) ?? 0) }))
      .sort((a, b) => last(a.domain) - last(b.domain)),
    might: Array.from({ length: might.length }, (_, i) => might[i] ?? 0),
    keywords: [...keywords]
      .map(([word, n]) => ({ word, cards: n }))
      .sort((a, b) => b.cards - a.cards || a.word.localeCompare(b.word)),
  };
}

/** Twelve runes split like the main deck's power, at least one of each domain. */
export function runesLikePower(list: DeckList, index: CatalogIndex): DeckList {
  const legend = cardOf(list.legend, index);
  const own = legend ? domainsOf(legend) : [];
  // The legend's two only: a stray card of another domain gets no runes.
  const rows = deckStats(list, index).domains.filter((d) => own.some((o) => o === d.domain));
  const [a, b] = rows;
  if (rows.length !== 2 || !a || !b || a.power + b.power === 0) return list;
  const n = Math.min(
    DECK_TARGETS.runes - 1,
    Math.max(1, Math.round((a.power / (a.power + b.power)) * DECK_TARGETS.runes)),
  );
  const art = artByCard(list, index);
  const entry = (domain: string, count: number): CardRef[] => {
    const rune = index.cardByKey.get(`${domain} rune`);
    return rune ? [refTo(rune, count, art.get(rune.id) ?? null)] : [];
  };
  const next = { ...list, runes: [...entry(a.domain, n), ...entry(b.domain, DECK_TARGETS.runes - n)] };
  return sameDeck(next, list) ? list : next;
}
