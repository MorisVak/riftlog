import React from 'react';
import { Switch, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';

// `accent` / `border` and `ink-primary`, mirrored: a Switch takes no classes.
const TRACK = { true: '#8B93D9', false: '#3E506E' } as const;
const THUMB = '#E4E5F2';

type Props = { label: string; value: boolean; onChange: (on: boolean) => void };

export const ShareSwitch = ({ label, value, onChange }: Props) => (
  <Switch
    accessibilityLabel={label}
    value={value}
    onValueChange={(on) => {
      Haptics.selectionAsync();
      onChange(on);
    }}
    trackColor={TRACK}
    thumbColor={THUMB}
  />
);

/** Who may see your deck: a card with the switch. Off unless you turn it on. */
const ShareRow = ({ hint, ...props }: Props & { hint?: string }) => (
  <View className="min-h-[56px] flex-row items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-2.5">
    <View className="flex-1">
      <Text className="font-display text-[15px] text-ink-primary">{props.label}</Text>
      {hint && <Text className="text-[12px] text-ink-secondary">{hint}</Text>}
    </View>
    <ShareSwitch {...props} />
  </View>
);

export default ShareRow;
