import React from 'react';
import { Pressable, Text } from 'react-native';
import * as Haptics from 'expo-haptics';
import { timeCall } from '@riftlog/core';
import { useMatch } from '@/contexts/matchContext';
import { useTimeUp } from '@/hooks/useTimeUp';
import Icon from '@/components/icon';

/**
 * Beside END once time has run out: a tap when a turn is finished counts the
 * round's last turns (core `timeCall`). Where the count stands shows under
 * both players' clocks (`MatchClock`). After the last turn it offers the way
 * back from a mis-tap. It never ends the game, and can simply be ignored.
 */
const TurnCounter = () => {
  const { match, countTurn } = useMatch();
  const timeUp = useTimeUp();
  if (!match || !timeUp) return null;
  const over = timeCall(match.turnsDone ?? 0).kind === 'over';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={over ? 'Go back one turn' : 'This turn is finished'}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        countTurn(over ? -1 : 1);
      }}
      className="h-11 flex-row items-center gap-2 rounded-full border border-border bg-surface px-5 active:bg-border"
    >
      <Icon name={over ? 'rotate-ccw' : 'skip-forward'} size={15} className="text-ink-primary" />
      <Text className="font-display-bold text-[15px] text-ink-primary">
        {over ? 'Back' : 'Turn done'}
      </Text>
    </Pressable>
  );
};

export default TurnCounter;
