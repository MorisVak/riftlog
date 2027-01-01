import React from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  canMoveTo,
  type CatalogCard,
  type CatalogIndex,
  type DeckList,
  type MovePlace,
} from '@riftlog/core';

const PLACES: { key: Exclude<MovePlace, 'bench'>; label: string; name: string }[] = [
  { key: 'main', label: 'Main', name: 'main deck' },
  { key: 'sideboard', label: 'Side', name: 'sideboard' },
];

/** Under a card's tile: how much height the buttons take, gap included. */
export const MOVE_ROW_H = 42;

export type OnMove = (to: MovePlace, card: CatalogCard) => void;

/**
 * On a benched card: one tap moves one copy into the main deck or sideboard. A
 * full place is dimmed but can still be tapped: the builder then says why.
 * Bench only: on every row of the deck they were clutter (owner).
 */
const MoveButtons = ({
  card,
  list,
  index,
  onMove,
  fill = false,
}: {
  card: CatalogCard;
  list: DeckList;
  index: CatalogIndex;
  onMove: OnMove;
  /** Share the width (under a tile) instead of fitting the words (in a row). */
  fill?: boolean;
}) => (
  <View className="flex-row gap-1.5">
    {PLACES.map((p) => {
      const room = canMoveTo(list, p.key, card, index);
      return (
        <Pressable
          key={p.key}
          accessibilityRole="button"
          accessibilityLabel={`Move one ${card.name} to the ${p.name}${room ? '' : ', full'}`}
          onPress={() => onMove(p.key, card)}
          hitSlop={fill ? { top: 2, bottom: 4 } : { top: 4, bottom: 8 }}
          style={{ height: fill ? 36 : 30, opacity: room ? 1 : 0.4 }}
          className={`items-center justify-center rounded-lg border border-accent/60 bg-accent/15 active:bg-accent/30 ${
            fill ? 'flex-1' : 'px-3'
          }`}
        >
          <Text numberOfLines={1} className="font-display text-[12px] text-accent-soft">
            {fill ? p.label : `To ${p.label.toLowerCase()}`}
          </Text>
        </Pressable>
      );
    })}
  </View>
);

export default MoveButtons;
