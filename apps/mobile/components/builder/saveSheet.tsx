import React, { useState } from 'react';
import { ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { diffDeckLists, type DeckList } from '@riftlog/core';
import OverlaySheet from '@/components/builder/overlaySheet';
import { DECK_NAME_MAX, isValidDeckName } from '@/lib/decks';

/** The last step: a name for a new deck, or what changed for a saved one. */
const SaveSheet = ({
  before,
  list,
  name: startName,
  onSave,
  onClose,
}: {
  /** The saved list, or null for a new deck. */
  before: DeckList | null;
  list: DeckList;
  name: string;
  /** Rejects when it couldn't be saved. */
  onSave: (name: string) => Promise<void>;
  onClose: () => void;
}) => {
  const insets = useSafeAreaInsets();
  const [name, setName] = useState(startName);
  const [state, setState] = useState<'idle' | 'saving' | 'failed'>('idle');
  const changes = before ? diffDeckLists(before, list) : [];
  const ready = state !== 'saving' && (before !== null || isValidDeckName(name));

  const save = () => {
    if (!ready) return;
    setState('saving');
    onSave(name).catch((e) => {
      if (__DEV__) console.warn('[builder] save failed:', e);
      setState('failed');
    });
  };

  return (
    <OverlaySheet
      onClose={onClose}
      header={() => (
        <Text className="pb-3 font-display-bold text-[22px] text-ink-primary">
          {before ? 'Save changes' : 'Name your deck'}
        </Text>
      )}
    >
      {() => (
        <View className="px-4" style={{ paddingBottom: insets.bottom + 12 }}>
          {before ? (
            <ScrollView style={{ maxHeight: 340, flexGrow: 0 }}>
              {changes.length === 0 && (
                <Text className="py-2 text-[15px] text-ink-primary">Same cards, other art.</Text>
              )}
              {changes.map((s) => (
                <View key={s.section} className="mb-3">
                  <Text className="mb-1 font-display text-[14px] text-ink-secondary">
                    {s.section === 'main'
                      ? 'Main deck'
                      : s.section.charAt(0).toUpperCase() + s.section.slice(1)}
                  </Text>
                  {s.changes.map((c) => {
                    const by = c.after - c.before;
                    return (
                      <View key={c.name} className="min-h-[28px] flex-row items-center gap-3">
                        <Text
                          className={`w-8 font-display-bold text-[15px] ${by > 0 ? 'text-added' : 'text-cut'}`}
                        >
                          {by > 0 ? `+${by}` : `−${-by}`}
                        </Text>
                        <Text numberOfLines={1} className="flex-1 text-[15px] text-ink-primary">
                          {c.name}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              ))}
            </ScrollView>
          ) : (
            <TextInput
              value={name}
              onChangeText={setName}
              autoFocus
              selectTextOnFocus
              maxLength={DECK_NAME_MAX}
              returnKeyType="done"
              onSubmitEditing={save}
              placeholder="Deck name"
              accessibilityLabel="Deck name"
              className="h-12 rounded-xl border border-border bg-surface px-4 text-[17px] text-ink-primary placeholder:text-ink-tertiary"
            />
          )}
          {state === 'failed' && (
            <Text className="mt-3 text-[14px] text-ink-primary">
              Couldn’t save. Check your connection and try again.
            </Text>
          )}
          <TouchableOpacity
            accessibilityRole="button"
            disabled={!ready}
            onPress={save}
            style={{ opacity: ready ? 1 : 0.5 }}
            className="mt-4 h-12 items-center justify-center rounded-full bg-accent"
          >
            <Text className="font-display-bold text-[16px] text-background">
              {state === 'saving' ? 'Saving…' : 'Save deck'}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </OverlaySheet>
  );
};

export default SaveSheet;
