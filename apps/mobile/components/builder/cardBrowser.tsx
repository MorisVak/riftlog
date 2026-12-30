import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import {
  artByCard,
  artOptions,
  buildCandidates,
  cardOf,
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
import BuilderTile, { type TileActions } from '@/components/builder/builderTile';

export type BrowserSection = 'main' | 'sideboard' | 'battlefields';

const PAD = 16;
const GAP = 10;
const RATIO = 88 / 63;
const HEADING_H = 34;
const LIST_TOP = 4;

type Row = { key: string; heading: string } | { key: string; cards: CatalogCard[] };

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
  onReset,
}: {
  list: DeckList;
  index: CatalogIndex;
  section: BrowserSection;
  filter: BrowserFilter;
  /** How many cards the filter leaves. */
  onCount: (n: number) => void;
  actions: TileActions;
  onReset: () => void;
}) => {
  const { width } = useWindowDimensions();
  const legend = cardOf(list.legend, index);
  const battlefields = section === 'battlefields';
  const columns = battlefields ? 2 : 3;
  const tileW = Math.floor((width - PAD * 2 - GAP * (columns - 1)) / columns);
  const tileH = Math.round(battlefields ? tileW / RATIO : tileW * RATIO);

  const counts = useMemo(() => countsById(list[section], index), [list, section, index]);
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

  const searching = filter.query.trim() !== '';
  const { rows, offsets } = useMemo(() => {
    const out: Row[] = [];
    const put = (key: string, heading: string | null, cards: CatalogCard[]) => {
      if (cards.length === 0) return;
      if (heading !== null) out.push({ key, heading });
      for (let i = 0; i < cards.length; i += columns) {
        out.push({ key: `${key}-${i}`, cards: cards.slice(i, i + columns) });
      }
    };
    if (searching) put('found', null, shown);
    else {
      // Banned cards last: they can be looked up, but nobody wants them first.
      const banned = (c: CatalogCard) => index.bannedCardIds.has(c.id);
      const first = (c: CatalogCard) => battlefields && openedIds.has(c.id);
      put('yours', 'In your deck', shown.filter(first));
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
      at += 'heading' in row ? HEADING_H : tileH + GAP;
      return top;
    });
    return { rows: out, offsets: tops };
  }, [shown, searching, filter.sets, battlefields, openedIds, columns, tileH, index]);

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
        : mainRoom(list) === 0;

  const elsewhere = (card: CatalogCard): string | null => {
    if (battlefields) return null;
    if (section === 'main' && card.id === championId) return 'CC';
    const n = (copies.get(card.id) ?? 0) - (counts.get(card.id) ?? 0);
    return n > 0 ? `${n} in ${section === 'main' ? 'side' : 'main'}` : null;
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
          length: row && 'heading' in row ? HEADING_H : tileH + GAP,
          offset: offsets[at] ?? 0,
          index: at,
        };
      }}
      initialNumToRender={5}
      windowSize={7}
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
          <View style={{ height: tileH + GAP, gap: GAP }} className="flex-row">
            {row.cards.map(tile)}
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
  if (section === 'sideboard') return `${MAX_SIDEBOARD} cards fit in the sideboard`;
  if (signaturesFull(list, card, index)) return `${MAX_SIGNATURES} signature cards is the limit`;
  return list.champion
    ? `${DECK_TARGETS.main} cards is the limit`
    : 'The last place is for your champion';
}

export default CardBrowser;
