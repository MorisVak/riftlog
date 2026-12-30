import React, { useMemo } from 'react';
import { FlatList, Pressable, Text, View, useWindowDimensions } from 'react-native';
import {
  artOptions,
  filterCards,
  NO_CARD_FILTER,
  refTo,
  splitCardName,
  type CatalogCard,
  type CatalogIndex,
} from '@riftlog/core';
import { ArtsBadge } from '@/components/builder/builderTile';
import CardArt from '@/components/deck/cardArt';
import { BannedBadge } from '@/components/deck/legality';

/** Legends or champions to choose from: three across, named below. */
const PickGrid = ({
  cards,
  index,
  query,
  onPick,
}: {
  cards: CatalogCard[];
  index: CatalogIndex;
  query: string;
  onPick: (card: CatalogCard) => void;
}) => {
  const { width } = useWindowDimensions();
  const w = Math.floor((width - 32 - 20) / 3);
  const shown = useMemo(
    () => filterCards(cards, { ...NO_CARD_FILTER, query }, index),
    [cards, query, index],
  );
  return (
    <FlatList
      data={shown}
      numColumns={3}
      keyExtractor={(c) => c.id}
      initialNumToRender={5}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={{
        paddingHorizontal: 16,
        paddingTop: 4,
        paddingBottom: 24,
      }}
      columnWrapperStyle={{ gap: 10, marginBottom: 14 }}
      ListEmptyComponent={
        <Text className="pt-12 text-center text-[15px] text-ink-secondary">Nothing matches.</Text>
      }
      renderItem={({ item }) => {
        const { head, title } = splitCardName(item.name);
        const arts = artOptions(item, index).length;
        return (
          <View style={{ width: w }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.name}
              onPress={() => onPick(item)}
              className="active:opacity-70"
            >
              <CardArt card={refTo(item)} variant="tile" width={w} quick />
              <Text numberOfLines={1} className="mt-1.5 font-display text-[14px] text-ink-primary">
                {head?.trim()}
              </Text>
              <Text numberOfLines={1} className="text-[12px] text-ink-secondary">
                {title}
              </Text>
            </Pressable>
            {index.bannedCardIds.has(item.id) && (
              <View pointerEvents="none" className="absolute left-1.5 top-1.5">
                <BannedBadge />
              </View>
            )}
            {arts > 1 && <ArtsBadge count={arts} onPress={() => onPick(item)} />}
          </View>
        );
      }}
    />
  );
};

export default PickGrid;
