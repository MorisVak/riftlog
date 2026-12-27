import React from 'react';
import { Pressable, Text, View } from 'react-native';
import Icon from '@/components/icon';

/** − n + on one pill. A side that can't go further is dimmed and off. */
const QtyStepper = ({
  name,
  count,
  onChange,
  canAdd = true,
}: {
  /** What it counts, for screen readers. */
  name: string;
  count: number;
  onChange: (by: 1 | -1) => void;
  canAdd?: boolean;
}) => (
  <View className="flex-row items-center rounded-xl bg-elevated">
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Remove one ${name}`}
      disabled={count === 0}
      onPress={() => onChange(-1)}
      style={{ width: 40, height: 44, opacity: count === 0 ? 0.3 : 1 }}
      className="items-center justify-center rounded-xl active:bg-border"
    >
      <Icon name="minus" size={17} className="text-accent-soft" />
    </Pressable>
    <Text className="min-w-[20px] text-center font-display-bold text-[16px] text-ink-primary">
      {count}
    </Text>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Add one ${name}`}
      disabled={!canAdd}
      onPress={() => onChange(1)}
      style={{ width: 40, height: 44, opacity: canAdd ? 1 : 0.3 }}
      className="items-center justify-center rounded-xl active:bg-border"
    >
      <Icon name="plus" size={17} className="text-accent-soft" />
    </Pressable>
  </View>
);

export default QtyStepper;
