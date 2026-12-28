import React from 'react';
import { Pressable, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import type { PlanTurn } from '@riftlog/core';

export const TURN_LABEL: Record<PlanTurn, string> = {
  first: 'Going first',
  second: 'Going second',
};

/** Which half of a split plan is shown. */
const TurnSwitch = ({
  value,
  onChange,
}: {
  value: PlanTurn;
  onChange: (turn: PlanTurn) => void;
}) => (
  <View className="flex-row rounded-xl border border-border bg-background p-1">
    {(['first', 'second'] as const).map((turn) => {
      const on = turn === value;
      return (
        <Pressable
          key={turn}
          accessibilityRole="button"
          accessibilityState={{ selected: on }}
          onPress={() => {
            Haptics.selectionAsync();
            onChange(turn);
          }}
          style={{ height: 38 }}
          className={`flex-1 items-center justify-center rounded-lg ${on ? 'bg-accent/20' : ''}`}
        >
          <Text className={`font-display text-[14px] ${on ? 'text-accent' : 'text-ink-secondary'}`}>
            {TURN_LABEL[turn]}
          </Text>
        </Pressable>
      );
    })}
  </View>
);

export default TurnSwitch;
