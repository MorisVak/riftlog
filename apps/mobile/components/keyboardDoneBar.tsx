import React from 'react';
import { InputAccessoryView, Keyboard, Platform, Text, TouchableOpacity, View } from 'react-native';

/**
 * A slim bar with "Done" on top of the iOS keyboard, for multi-line fields,
 * where return adds a line instead of closing it. Render one per field, after
 * it, and give the field the same `inputAccessoryViewID` (iOS attaches a bar
 * to one field only). Android's keyboard has its own hide button.
 */
const KeyboardDoneBar = ({ id }: { id: string }) => {
  if (Platform.OS !== 'ios') return null;
  return (
    <InputAccessoryView nativeID={id}>
      <View className="flex-row justify-end border-t border-border bg-surface px-2">
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Close keyboard"
          onPress={Keyboard.dismiss}
          className="h-11 justify-center px-4"
        >
          <Text className="font-display text-base text-accent">Done</Text>
        </TouchableOpacity>
      </View>
    </InputAccessoryView>
  );
};

export default KeyboardDoneBar;
