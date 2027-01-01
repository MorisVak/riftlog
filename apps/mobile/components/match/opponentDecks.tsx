import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { CardRef } from '@riftlog/core';
import { CardBackdrop } from '@/components/deck/cardArt';
import Icon from '@/components/icon';
import ShareRow from '@/components/room/shareSwitch';
import { fetchMatchOpponent, shareMatchDeck, type MatchOpponent } from '@/lib/matchRoom';

const RETRY_MS = 2500;
const TRIES = 12;

/**
 * The opponent linked to a saved match. `undefined` = not known yet, null =
 * nobody. `wait` keeps asking for a while: right after a match their copy is
 * still being made.
 */
export function useMatchOpponent(matchId: string, { enabled = true, wait = false } = {}) {
  const [opponent, setOpponent] = useState<MatchOpponent | null | undefined>(undefined);
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const read = async (left: number) => {
      const next = await fetchMatchOpponent(matchId).catch(() => undefined);
      if (!active) return;
      if (next !== undefined) setOpponent(next);
      if (!next && wait && left > 0) timer = setTimeout(() => void read(left - 1), RETRY_MS);
    };
    void read(TRIES);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [matchId, enabled, wait, round]);
  const reload = useCallback(() => setRound((n) => n + 1), []);
  return { opponent, setOpponent, reload };
}

/** "Mika can see my deck": under your own deck. */
export const OpponentShare = ({
  matchId,
  opponent,
  onChange,
}: {
  matchId: string;
  opponent: MatchOpponent;
  onChange: (opponent: MatchOpponent) => void;
}) => {
  const label = `${opponent.name ?? 'Your opponent'} can see my deck`;
  const set = (sharing: boolean) => {
    onChange({ ...opponent, sharing });
    shareMatchDeck(matchId, sharing).catch(() => {
      onChange(opponent);
      Alert.alert('Could not save', 'Please check your connection and try again.');
    });
  };
  return <ShareRow label={label} value={opponent.sharing} onChange={set} />;
};

/** Their deck: the list they played if they share it, else why there's none. */
export const OpponentDeck = ({
  matchId,
  opponent,
  legend,
}: {
  matchId: string;
  opponent: MatchOpponent;
  legend: CardRef | null;
}) => {
  const router = useRouter();
  const deck = opponent.deck;
  return (
    <View>
      <Text className="mb-2 mt-6 font-display text-base text-ink-secondary">
        {opponent.name ? `${opponent.name}'s deck` : "Opponent's deck"}
      </Text>
      <Pressable
        accessibilityRole={deck ? 'link' : undefined}
        accessibilityLabel={deck ? `Open decklist ${deck.name}` : undefined}
        disabled={!deck}
        onPress={() => router.push({ pathname: '/matches/deck', params: { match: matchId } })}
        className="relative min-h-[64px] flex-row items-center gap-3 overflow-hidden rounded-2xl border border-border bg-surface px-4 py-3 active:opacity-80"
      >
        {legend && <CardBackdrop card={legend} />}
        <View className="flex-1">
          <Text className="font-display-bold text-[17px] text-ink-primary" numberOfLines={1}>
            {deck?.name ?? legend?.name ?? 'No legend'}
          </Text>
          <Text className="text-[13px] text-ink-secondary" numberOfLines={1}>
            {deck ? legend?.name : opponent.hasDeck ? 'Deck not shared' : 'No deck chosen'}
          </Text>
        </View>
        {deck && (
          <View className="h-8 w-8 items-center justify-center rounded-full bg-background/70">
            <Icon name="chevron-right" size={16} className="text-ink-primary" />
          </View>
        )}
      </Pressable>
    </View>
  );
};

/** A match only you have: the way to give it to your opponent. */
export const AddOpponent = ({ onPress }: { onPress: () => void }) => (
  <Pressable
    accessibilityRole="button"
    onPress={onPress}
    className="mt-6 min-h-[56px] flex-row items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-3 active:bg-elevated"
  >
    <Icon name="user-plus" size={18} className="text-accent" />
    <Text className="flex-1 font-display text-[15px] text-ink-primary">
      Give your opponent this match
    </Text>
    <Icon name="chevron-right" size={16} className="text-ink-tertiary" />
  </Pressable>
);
