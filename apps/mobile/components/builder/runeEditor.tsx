import React from 'react';
import { Pressable, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import {
  artByCard,
  artOptions,
  buildCandidates,
  cardOf,
  countsById,
  deckStats,
  refTo,
  roomFor,
  runesLikePower,
  type CatalogCard,
  type CatalogIndex,
  type DeckList,
} from '@riftlog/core';
import QtyStepper from '@/components/builder/qtyStepper';
import CardArt from '@/components/deck/cardArt';
import Icon from '@/components/icon';

/** The rune deck: a counter per domain, and one tap to follow the deck's power. */
const RuneEditor = ({
  list,
  index,
  onChange,
  onSplit,
  onDetails,
}: {
  list: DeckList;
  index: CatalogIndex;
  onChange: (rune: CatalogCard, by: 1 | -1) => void;
  onSplit: () => void;
  onDetails: (rune: CatalogCard) => void;
}) => {
  const counts = countsById(list.runes, index);
  const art = artByCard(list, index);
  const fitting = buildCandidates('runes', cardOf(list.legend, index), index);
  const known = new Set(fitting.map((r) => r.id));
  // Runes of other domains the deck holds stay here, so they can go.
  const strangers = [...counts.keys()].flatMap((id) => {
    const card = index.cardById.get(id);
    return card && !known.has(id) ? [card] : [];
  });
  const { domains } = deckStats(list, index);
  const own = domains.filter((d) => d.runes !== null);
  const splittable = runesLikePower(list, index) !== list;

  return (
    <ScrollView
      contentContainerStyle={{
        paddingHorizontal: 16,
        paddingTop: 4,
        paddingBottom: 24,
        gap: 10,
      }}
    >
      {[...fitting, ...strangers].map((rune) => {
        const count = counts.get(rune.id) ?? 0;
        const arts = artOptions(rune, index).length;
        const row = own.find((d) => rune.name.toLowerCase().startsWith(d.domain));
        const others = [...counts.keys()].some((id) => id !== rune.id);
        return (
          <View
            key={rune.id}
            className="flex-row items-center gap-3 rounded-2xl border border-border bg-surface p-3"
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${rune.name}, ${arts} arts`}
              onPress={() => onDetails(rune)}
              className="active:opacity-70"
            >
              <CardArt card={refTo(rune, 1, art.get(rune.id) ?? null)} variant="tile" width={64} />
            </Pressable>
            <View className="flex-1">
              <Text className="font-display-bold text-[16px] text-ink-primary">{rune.name}</Text>
              {row && (
                <Text className="mt-0.5 text-[13px] text-ink-secondary">
                  {row.power} power in the deck
                </Text>
              )}
              {arts > 1 && (
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => onDetails(rune)}
                  hitSlop={8}
                  className="mt-1.5 flex-row items-center gap-1.5 self-start"
                >
                  <Icon name="copy" size={12} className="text-accent" />
                  <Text className="font-display text-[13px] text-accent">{arts} arts</Text>
                </TouchableOpacity>
              )}
            </View>
            <QtyStepper
              name={rune.name}
              count={count}
              // Full: one more takes one from the other domain.
              canAdd={known.has(rune.id) && (roomFor(list, 'runes', rune, index) > 0 || others)}
              onChange={(by) => onChange(rune, by)}
            />
          </View>
        );
      })}
      {splittable && (
        <TouchableOpacity
          accessibilityRole="button"
          onPress={onSplit}
          className="h-12 flex-row items-center justify-center gap-2 rounded-2xl border border-accent/40 bg-accent/15"
        >
          <Icon name="sliders" size={16} className="text-accent-soft" />
          <Text className="font-display text-[15px] text-accent-soft">
            Split like the deck’s power
          </Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
};

export default RuneEditor;
