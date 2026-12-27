import React, { useRef } from 'react';
import { TextInput, TouchableOpacity, View } from 'react-native';
import Icon from '@/components/icon';

/**
 * The search field at the bottom, in thumb reach and right above the
 * keyboard. The keyboard closes with ✕ (which also clears), the search key,
 * or by scrolling the cards.
 */
const BuilderSearch = ({
  value,
  onChange,
  placeholder,
  onFocusChange,
  children,
}: {
  value: string;
  onChange: (text: string) => void;
  placeholder: string;
  onFocusChange?: (focused: boolean) => void;
  /** Beside the field (the Filter button). */
  children?: React.ReactNode;
}) => {
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  return (
    <View className="mx-4 flex-row gap-2">
      <View className="flex-1 flex-row items-center gap-2 rounded-xl border border-border bg-background pl-3">
        <Icon name="search" size={16} className="text-ink-tertiary" />
        <TextInput
          ref={input}
          value={value}
          onChangeText={onChange}
          onFocus={() => onFocusChange?.(true)}
          onBlur={() => onFocusChange?.(false)}
          placeholder={placeholder}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          accessibilityLabel={placeholder}
          className="h-12 flex-1 text-[16px] text-ink-primary placeholder:text-ink-tertiary"
        />
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Clear search and close the keyboard"
          onPress={() => {
            onChange('');
            input.current?.blur();
          }}
          style={{ width: 44, height: 44, opacity: value === '' ? 0.4 : 1 }}
          className="items-center justify-center"
        >
          <Icon name="x" size={17} className="text-ink-secondary" />
        </TouchableOpacity>
      </View>
      {children}
    </View>
  );
};

export default BuilderSearch;
