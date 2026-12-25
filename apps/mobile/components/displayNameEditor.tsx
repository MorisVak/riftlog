import React, { useState } from 'react';
import { Text, TextInput, TouchableOpacity, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { DISPLAY_NAME_MAX } from '@riftlog/core';
import Icon from '@/components/icon';

/**
 * The profile header's name and @handle, with a pencil to change the display
 * name in place (the same pattern as `DeckNameEditor`). The handle stays as it
 * is: renaming it goes through its own RPC and has no UI yet.
 */
const DisplayNameEditor = ({
  name,
  handle,
  onSave,
}: {
  name: string;
  handle: string;
  /** Persist the new name; throw to keep the editor open with an error. */
  onSave: (name: string) => Promise<void>;
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const trimmed = draft.trim();
  const valid = trimmed.length >= 1 && trimmed.length <= DISPLAY_NAME_MAX;
  const canSave = valid && !saving;

  const startEditing = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setDraft(name);
    setFailed(false);
    setEditing(true);
  };

  const save = async () => {
    if (!canSave) return;
    if (trimmed === name) {
      setEditing(false);
      return;
    }
    setSaving(true);
    setFailed(false);
    try {
      await onSave(trimmed);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setEditing(false);
    } catch (e) {
      if (__DEV__) console.warn('[profile] name save failed:', e);
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <View className="flex-1 flex-row items-center gap-3">
        <View className="flex-1">
          <Text className="font-display-bold text-lg text-ink-primary" numberOfLines={1}>
            {name}
          </Text>
          <Text
            className="mt-0.5 font-mono-medium text-[13px] text-ink-secondary"
            numberOfLines={1}
          >
            @{handle}
          </Text>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Change display name"
          onPress={startEditing}
          className="h-11 w-11 items-center justify-center rounded-full border border-border bg-elevated active:bg-surface"
        >
          <Icon name="edit-2" size={16} className="text-ink-secondary" />
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View className="flex-1">
      <TextInput
        value={draft}
        onChangeText={(t) => {
          setDraft(t);
          setFailed(false);
        }}
        autoFocus
        selectTextOnFocus
        autoCorrect={false}
        maxLength={DISPLAY_NAME_MAX}
        returnKeyType="done"
        onSubmitEditing={() => void save()}
        placeholder="Your name"
        accessibilityLabel="Display name"
        className="rounded-xl border border-accent bg-elevated px-4 py-3 text-base text-ink-primary placeholder:text-ink-tertiary"
      />
      {failed && (
        <Text className="mt-1.5 px-1 text-[12px] leading-4 text-loss-text">
          Couldn&apos;t save your name. Check your connection and try again.
        </Text>
      )}
      <View className="mt-3 flex-row justify-end gap-2">
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => setEditing(false)}
          className="h-11 items-center justify-center rounded-full px-5 active:bg-elevated"
        >
          <Text className="font-display text-[15px] text-ink-secondary">Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSave, busy: saving }}
          disabled={!canSave}
          onPress={() => void save()}
          className={`h-11 items-center justify-center rounded-full px-6 ${
            canSave ? 'bg-accent active:bg-accent-strong' : 'bg-elevated'
          }`}
        >
          <Text
            className={`font-display-bold text-[15px] ${
              canSave ? 'text-background' : 'text-ink-tertiary'
            }`}
          >
            {saving ? 'Saving…' : 'Save'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default DisplayNameEditor;
