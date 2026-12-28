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
  roomFor,
  MAX_COPIES,
  MAX_SIDEBOARD,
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

/**
 * The shop: every card that fits the legend, as a grid you add from. Cards
 * already in the deck stay in it even if they no longer fit, so they can be
 * taken out. Rows have a fixed height, so the list never measures.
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
  const fitting = useMemo(() => {
    const cards = buildCandidates(
      section,
      legendId ? (index.cardById.get(legendId) ?? null) : null,
      index,
    );
    // Banned cards last: they can be looked up, but nobody wants them first.
    const banned = (c: CatalogCard) => index.bannedCardIds.has(c.id);
    return [...cards.filter((c) => !banned(c)), ...cards.filter(banned)];
  }, [section, legendId, index]);
  // The battlefields you have come first. As they were when the section
  // opened, not re-sorted while you tap: the screen gives this a new `key` per
  // section and legend.
  const [openedIds] = useState(() => new Set(counts.keys()));
  const cards = useMemo(
    () =>
      battlefields
        ? [
            ...fitting.filter((c) => openedIds.has(c.id)),
            ...fitting.filter((c) => !openedIds.has(c.id)),
          ]
        : fitting,
    [fitting, openedIds, battlefields],
  );
  const found = useMemo(
    () =>
      filterCards(
        cards,
        battlefields ? { ...filter, type: null, domain: null, energy: [] } : filter,
        index,
      ),
    [cards, filter, battlefields, index],
  );
  const shown = filter.mineOnly && !battlefields ? found.filter((c) => counts.has(c.id)) : found;

  // Another search or section starts at the top.
  const scroller = useRef<React.ComponentRef<typeof FlatList<CatalogCard>>>(null);
  useEffect(() => {
    scroller.current?.scrollToOffset({ offset: 0, animated: false });
  }, [filter, section]);
  const shownCount = shown.length;
  useEffect(() => onCount(shownCount), [shownCount, onCount]);

  const totals = sectionTotals(list);
  const sectionFull =
    section === 'sideboard'
      ? totals.sideboard >= MAX_SIDEBOARD
      : battlefields && totals.battlefields >= DECK_TARGETS.battlefields;

  const elsewhere = (card: CatalogCard): string | null => {
    if (battlefields) return null;
    if (section === 'main' && card.id === championId) return 'CC';
    const n = (copies.get(card.id) ?? 0) - (counts.get(card.id) ?? 0);
    return n > 0 ? `${n} in ${section === 'main' ? 'side' : 'main'}` : null;
  };

  return (
    <FlatList
      ref={scroller}
      key={columns}
      data={shown}
      extraData={list}
      numColumns={columns}
      keyExtractor={(c) => c.id}
      getItemLayout={(_, row) => ({
        length: tileH + GAP,
        offset: (tileH + GAP) * row + 4,
        index: row,
      })}
      initialNumToRender={5}
      windowSize={7}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={{
        paddingHorizontal: PAD,
        paddingTop: 4,
        paddingBottom: 12,
      }}
      columnWrapperStyle={{ gap: GAP, height: tileH + GAP }}
      ListEmptyComponent={
        <View className="items-center px-6 pt-12">
          <Text className="text-center text-[15px] text-ink-secondary">No cards match.</Text>
          <TouchableOpacity accessibilityRole="button" onPress={onReset} className="mt-2 px-4 py-3">
            <Text className="font-display text-[15px] text-accent">Clear search and filters</Text>
          </TouchableOpacity>
        </View>
      }
      renderItem={({ item }) => (
        <BuilderTile
          card={item}
          code={art.get(item.id) ?? null}
          width={tileW}
          height={tileH}
          count={counts.get(item.id) ?? 0}
          elsewhere={elsewhere(item)}
          full={
            sectionFull ||
            (battlefields ? counts.has(item.id) : (copies.get(item.id) ?? 0) >= MAX_COPIES)
          }
          single={battlefields}
          arts={artOptions(item, index).length}
          banned={index.bannedCardIds.has(item.id)}
          actions={actions}
        />
      )}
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
  return (copiesById(list, index).get(card.id) ?? 0) >= MAX_COPIES
    ? `${MAX_COPIES} copies is the limit`
    : `${MAX_SIDEBOARD} cards fit in the sideboard`;
}

export default CardBrowser;
