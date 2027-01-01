import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import {
  artByCard,
  artOptions,
  buildCandidates,
  cardOf,
  cardsIn,
  copiesById,
  countsById,
  filterCards,
  fitsLegend,
  groupBySet,
  mainRoom,
  roomFor,
  signaturesFull,
  MAX_COPIES,
  MAX_SIDEBOARD,
  MAX_SIGNATURES,
  sectionTotals,
  DECK_TARGETS,
  type CatalogCard,
  type CatalogIndex,
  type DeckList,
} from '@riftlog/core';
import type { BrowserFilter } from '@/components/builder/cardFilterSheet';
import MoveButtons, { MOVE_ROW_H, type OnMove } from '@/components/builder/moveButtons';
import BuilderTile, { type TileActions } from '@/components/builder/builderTile';

export type BrowserSection = 'main' | 'sideboard' | 'battlefields' | 'bench';

const PAD = 16;
const GAP = 10;
const RATIO = 88 / 63;
const HEADING_H = 34;
const LIST_TOP = 4;

/** `bench`: the cards on your bench, with buttons under them to move them. */
type Row =
  | { key: string; heading: string }
  | { key: string; cards: CatalogCard[]; bench?: boolean };

const rowHeight = (row: Row, tileH: number): number =>
  'heading' in row ? HEADING_H : tileH + GAP + (row.bench ? MOVE_ROW_H : 0);

/**
 * The shop: every card that fits the legend, as a grid you add from, set by
 * set under its name. A text search has no headings: name matches come first.
 * Rows have known heights, so the list never measures.
 */
const CardBrowser = ({
  list,
  index,
  section,
  filter,
  onCount,
  actions,
  onMove,
  onReset,
}: {
  list: DeckList;
  index: CatalogIndex;
  section: BrowserSection;
  filter: BrowserFilter;
  /** How many cards the filter leaves. */
  onCount: (n: number) => void;
  actions: TileActions;
  onMove: OnMove;
  onReset: () => void;
}) => {
  const { width } = useWindowDimensions();
  const legend = cardOf(list.legend, index);
  const battlefields = section === 'battlefields';
  const columns = battlefields ? 2 : 3;
  const tileW = Math.floor((width - PAD * 2 - GAP * (columns - 1)) / columns);
  const tileH = Math.round(battlefields ? tileW / RATIO : tileW * RATIO);

  const counts = useMemo(() => countsById(cardsIn(list, section), index), [list, section, index]);
  const copies = useMemo(() => copiesById(list, index), [list, index]);
  const art = useMemo(() => artByCard(list, index), [list, index]);
  const championId = cardOf(list.champion, index)?.id;

  // The cards that fit change with the legend and the section only.
  const legendId = legend?.id;
  const fitting = useMemo(
    () => buildCandidates(section, legendId ? (index.cardById.get(legendId) ?? null) : null, index),
    [section, legendId, index],
  );
  // The battlefields you have come first. As they were when the section
  // opened, not re-sorted while you tap: the screen gives this a new `key` per
  // section and legend.
  const [openedIds] = useState(() => new Set(counts.keys()));
  const found = useMemo(
    () =>
      filterCards(
        fitting,
        battlefields ? { ...filter, type: null, domain: null, energy: [] } : filter,
        index,
      ),
    [fitting, filter, battlefields, index],
  );
  const mineOnly = filter.mineOnly && !battlefields;
  // Only then do the counts decide what's shown.
  const mine = mineOnly ? counts : null;
  const shown = useMemo(() => (mine ? found.filter((c) => mine.has(c.id)) : found), [found, mine]);

  // Only the Bench tab lists them; the ids change, not with every count.
  const benchKey = section === 'bench' ? [...counts.keys()].sort().join() : null;
  const benchedIds = useMemo(
    () => (benchKey === null ? null : new Set(benchKey.split(',').filter(Boolean))),
    [benchKey],
  );

  const searching = filter.query.trim() !== '';
  const { rows, offsets } = useMemo(() => {
    const out: Row[] = [];
    const put = (key: string, heading: string | null, cards: CatalogCard[], bench = false) => {
      if (cards.length === 0) return;
      if (heading !== null) out.push({ key, heading });
      for (let i = 0; i < cards.length; i += columns) {
        out.push({ key: `${key}-${i}`, cards: cards.slice(i, i + columns), bench });
      }
    };
    if (searching) put('found', null, shown);
    else {
      // Banned cards last: they can be looked up, but nobody wants them first.
      const banned = (c: CatalogCard) => index.bannedCardIds.has(c.id);
      const first = (c: CatalogCard) => battlefields && openedIds.has(c.id);
      put('yours', 'In your deck', shown.filter(first));
      // The bench is up to date at once. Its cards also stay in their set
      // below, so nothing moves away under your finger.
      if (benchedIds)
        put(
          'bench',
          'On your bench',
          shown.filter((c) => benchedIds.has(c.id)),
          true,
        );
      const rest = shown.filter((c) => !first(c) && !banned(c));
      for (const { set, cards } of groupBySet(rest, index, filter.sets)) {
        put(set?.code ?? 'other', set?.name ?? 'Other cards', cards);
      }
      put(
        'banned',
        'Banned',
        shown.filter((c) => !first(c) && banned(c)),
      );
    }
    let at = LIST_TOP;
    const tops = out.map((row) => {
      const top = at;
      at += rowHeight(row, tileH);
      return top;
    });
    return { rows: out, offsets: tops };
  }, [shown, searching, filter.sets, battlefields, benchedIds, openedIds, columns, tileH, index]);

  // Another search or section starts at the top.
  const scroller = useRef<React.ComponentRef<typeof FlatList<Row>>>(null);
  useEffect(() => {
    scroller.current?.scrollToOffset({ offset: 0, animated: false });
  }, [filter, section]);
  const shownCount = shown.length;
  useEffect(() => onCount(shownCount), [shownCount, onCount]);

  const totals = sectionTotals(list);
  const sectionFull =
    section === 'sideboard'
      ? totals.sideboard >= MAX_SIDEBOARD
      : battlefields
        ? totals.battlefields >= DECK_TARGETS.battlefields
        : section === 'main' && mainRoom(list) === 0;

  // Where the copies that aren't in this section are.
  const others = useMemo(
    () =>
      (
        [
          ['main', 'main', [...list.main, ...(list.champion ? [list.champion] : [])]],
          ['sideboard', 'side', list.sideboard],
          ['bench', 'bench', cardsIn(list, 'bench')],
        ] as const
      ).flatMap(([key, name, cards]) =>
        key === section ? [] : [{ name, counts: countsById(cards, index) }],
      ),
    [list, section, index],
  );

  const elsewhere = (card: CatalogCard): string | null => {
    if (battlefields) return null;
    if (section === 'main' && card.id === championId) return 'CC';
    const places = others.flatMap(({ name, counts: there }) => {
      const n = there.get(card.id) ?? 0;
      return n > 0 ? [{ name, n }] : [];
    });
    const [first, second] = places;
    if (!first) return null;
    return second ? `${first.n + second.n} elsewhere` : `${first.n} in ${first.name}`;
  };

  const tile = (item: CatalogCard) => (
    <BuilderTile
      key={item.id}
      card={item}
      code={art.get(item.id) ?? null}
      width={tileW}
      height={tileH}
      count={counts.get(item.id) ?? 0}
      elsewhere={elsewhere(item)}
      full={
        sectionFull ||
        (battlefields ? counts.has(item.id) : (copies.get(item.id) ?? 0) >= MAX_COPIES) ||
        (section === 'main' && signaturesFull(list, item, index))
      }
      single={battlefields}
      arts={artOptions(item, index).length}
      banned={index.bannedCardIds.has(item.id)}
      actions={actions}
    />
  );

  return (
    <FlatList
      ref={scroller}
      key={columns}
      data={rows}
      extraData={list}
      keyExtractor={(row) => row.key}
      getItemLayout={(data, at) => {
        const row = data?.[at];
        return {
          length: row ? rowHeight(row, tileH) : 0,
          offset: offsets[at] ?? 0,
          index: at,
        };
      }}
      initialNumToRender={5}
      windowSize={7}
      // A new bench row pushes the list down; what you look at stays put, and at
      // the top you see it arrive.
      maintainVisibleContentPosition={
        section === 'bench' ? { minIndexForVisible: 0, autoscrollToTopThreshold: 20 } : undefined
      }
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={{
        paddingHorizontal: PAD,
        paddingTop: LIST_TOP,
        paddingBottom: 12,
      }}
      ListEmptyComponent={
        <View className="items-center px-6 pt-12">
          <Text className="text-center text-[15px] text-ink-secondary">No cards match.</Text>
          <TouchableOpacity accessibilityRole="button" onPress={onReset} className="mt-2 px-4 py-3">
            <Text className="font-display text-[15px] text-accent">Clear search and filters</Text>
          </TouchableOpacity>
        </View>
      }
      renderItem={({ item: row }) =>
        'heading' in row ? (
          <View style={{ height: HEADING_H }} className="justify-center">
            <Text
              accessibilityRole="header"
              className="font-display text-[15px] text-ink-secondary"
            >
              {row.heading}
            </Text>
          </View>
        ) : (
          <View style={{ height: rowHeight(row, tileH), gap: GAP }} className="flex-row">
            {row.bench
              ? row.cards.map((card) => (
                  <View key={card.id} style={{ width: tileW, gap: 6 }}>
                    {tile(card)}
                    <MoveButtons fill card={card} list={list} index={index} onMove={onMove} />
                  </View>
                ))
              : row.cards.map(tile)}
          </View>
        )
      }
    />
  );
};

/** Why a card can't be added, in words. */
export function whyFull(
  list: DeckList,
  section: BrowserSection,
  card: CatalogCard,
  index: CatalogIndex,
): string | null {
  if (roomFor(list, section, card, index) > 0) return null;
  const legend = cardOf(list.legend, index);
  if (legend && !fitsLegend(card, legend)) return 'Doesn’t fit your legend';
  if (section === 'battlefields') {
    return countsById(list.battlefields, index).has(card.id)
      ? 'One of each battlefield'
      : `${DECK_TARGETS.battlefields} battlefields is the limit`;
  }
  if ((copiesById(list, index).get(card.id) ?? 0) >= MAX_COPIES) {
    return `${MAX_COPIES} copies is the limit`;
  }
  if (section === 'bench') return null;
  if (section === 'sideboard') return `${MAX_SIDEBOARD} cards fit in the sideboard`;
  if (signaturesFull(list, card, index)) return `${MAX_SIGNATURES} signature cards is the limit`;
  return list.champion
    ? `${DECK_TARGETS.main} cards is the limit`
    : 'The last place is for your champion';
}

export default CardBrowser;
