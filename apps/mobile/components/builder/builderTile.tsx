import React, { useEffect, useRef } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { refTo, type CatalogCard } from '@riftlog/core';
import CardArt from '@/components/deck/cardArt';
import { BannedBadge } from '@/components/deck/legality';
import Icon from '@/components/icon';

export type TileActions = {
  add: (card: CatalogCard) => void;
  remove: (card: CatalogCard) => void;
  details: (card: CatalogCard) => void;
};

/** "2 arts" as a small mark; the tap area is larger than what you see. */
export const ArtsBadge = ({ count, onPress }: { count: number; onPress: () => void }) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={`${count} arts, choose one`}
    onPress={onPress}
    style={{ width: 44, height: 38 }}
    className="absolute right-0 top-0 items-end p-1.5"
  >
    <View className="flex-row items-center gap-1 rounded-full bg-background/90 px-1.5 py-0.5">
      <Icon name="copy" size={10} className="text-ink-primary" />
      <Text className="font-display text-[11px] text-ink-primary">{count}</Text>
    </View>
  </Pressable>
);

/**
 * One card in the builder's grid. Tap = one more copy, hold = its details.
 * Once it's in the deck it's framed and carries − n + over its lower edge.
 *
 * Memoized, with plain values as props: a tap redraws the card it changed
 * and nothing else in the grid.
 */
const BuilderTile = ({
  card,
  code,
  width,
  height,
  count,
  countLabel,
  elsewhere,
  full,
  single,
  arts,
  banned,
  tapOpens = false,
  chosen = false,
  actions,
}: {
  card: CatalogCard;
  /** The deck's printing of it; null = the standard art. */
  code: string | null;
  width: number;
  height: number;
  count: number;
  /** The count for screen readers; "2 in the deck" without it. */
  countLabel?: string;
  /** "CC", "1 in side" … copies in another place, or null. */
  elsewhere: string | null;
  full: boolean;
  /** One copy at most (battlefields): a check instead of a number. */
  single: boolean;
  arts: number;
  banned: boolean;
  /** A tap opens the details instead of adding (the deck sheet's gallery). */
  tapOpens?: boolean;
  /** The chosen champion: gold frame, no counter. */
  chosen?: boolean;
  actions: TileActions;
}) => {
  const scale = useSharedValue(1);
  const before = useRef(count);
  useEffect(() => {
    if (count > before.current) {
      scale.value = withSequence(
        withTiming(1.05, { duration: 80 }),
        withTiming(1, { duration: 120 }),
      );
    }
    before.current = count;
  }, [count, scale]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View
      // Dim the tile as one: Android otherwise dims each layer, and the name
      // behind the art shows through.
      needsOffscreenAlphaCompositing={full && count === 0}
      style={[{ width, height, opacity: full && count === 0 ? 0.6 : 1 }, pop]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${card.name}, ${countLabel ?? `${count} in the deck`}${banned ? ', banned' : ''}`}
        accessibilityHint={tapOpens ? 'Opens its details.' : 'Adds a copy. Hold for details.'}
        onPress={() => (tapOpens ? actions.details(card) : actions.add(card))}
        onLongPress={() => actions.details(card)}
        delayLongPress={300}
        className="active:opacity-80"
      >
        <CardArt card={refTo(card, 1, code)} variant="tile" width={width} chosen={chosen} quick />
      </Pressable>
      {count > 0 && !tapOpens && (
        <View
          pointerEvents="none"
          className="absolute -inset-0.5 rounded-[10px] border-2 border-accent"
        />
      )}
      {(banned || elsewhere !== null) && (
        <View pointerEvents="none" className="absolute left-1.5 top-1.5">
          {banned ? (
            <BannedBadge />
          ) : (
            <View className="rounded-full bg-background/90 px-1.5 py-0.5">
              <Text className="font-display text-[11px] text-ink-primary">{elsewhere}</Text>
            </View>
          )}
        </View>
      )}
      {arts > 1 && <ArtsBadge count={arts} onPress={() => actions.details(card)} />}
      {count > 0 && !chosen && (
        <View
          style={{ height: 40 }}
          className="absolute inset-x-1 bottom-1 flex-row items-center justify-between rounded-lg border border-accent bg-background/95"
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove one ${card.name}`}
            onPress={() => actions.remove(card)}
            style={{ width: 38, height: 40 }}
            className="items-center justify-center active:opacity-50"
          >
            <Icon name="minus" size={17} className="text-accent-soft" />
          </Pressable>
          {single ? (
            <Icon name="check" size={17} className="text-ink-primary" />
          ) : (
            <Text className="font-display-bold text-[16px] text-ink-primary">{count}</Text>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Add one ${card.name}`}
            disabled={single}
            onPress={() => actions.add(card)}
            style={{
              width: 38,
              height: 40,
              opacity: single ? 0 : full ? 0.3 : 1,
            }}
            className="items-center justify-center active:opacity-50"
          >
            <Icon name="plus" size={17} className="text-accent-soft" />
          </Pressable>
        </View>
      )}
    </Animated.View>
  );
};

export default React.memo(BuilderTile);
