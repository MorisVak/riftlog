import React, { useState } from 'react';
import { Pressable, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { keepBench, type CardRef, type DeckList } from '@riftlog/core';
import OverlaySheet from '@/components/builder/overlaySheet';
import Icon from '@/components/icon';
import { useCatalog } from '@/contexts/catalogContext';
import { DECK_NAME_MAX, createDeck, isValidDeckName, saveBench } from '@/lib/decks';
import { myDecksCache } from '@/lib/sessionCache';
import { copyPlans } from '@/lib/sideboardPlans';

const SUFFIX = ' (copy)';

/** A second deck from this list, to change on its own. The first one stays as it is. */
const CopyDeckSheet = ({
  deckId,
  name: original,
  list,
  bench,
  planCount,
  onCopied,
  onClose,
}: {
  deckId: string;
  name: string;
  /** The version on screen. */
  list: DeckList;
  /** The deck's bench; comes along as far as it fits the list. */
  bench: CardRef[];
  /** How many sideboard plans the deck has. */
  planCount: number;
  onCopied: (deckId: string, missing: string[]) => void;
  onClose: () => void;
}) => {
  const insets = useSafeAreaInsets();
  const { index } = useCatalog();
  const [name, setName] = useState(
    () => original.slice(0, DECK_NAME_MAX - SUFFIX.length).trimEnd() + SUFFIX,
  );
  const [withPlans, setWithPlans] = useState(true);
  const [state, setState] = useState<'idle' | 'saving' | 'failed'>('idle');
  const ready = state !== 'saving' && isValidDeckName(name);

  const copy = async () => {
    if (!ready) return;
    setState('saving');
    try {
      const id = await createDeck({ name, list, importSource: 'manual' });
      // The deck is there from here on: a missing part doesn't make it fail, or
      // another try would leave two copies.
      const missing: string[] = [];
      const kept = index ? (keepBench(list, bench, index).bench ?? []) : bench;
      if (kept.length > 0) {
        await saveBench(id, kept).catch((e: unknown) => {
          if (__DEV__) console.warn('[decks] copying the bench failed:', e);
          missing.push('the bench');
        });
      }
      if (withPlans && planCount > 0) {
        await copyPlans(deckId, id).catch((e: unknown) => {
          if (__DEV__) console.warn('[decks] copying plans failed:', e);
          missing.push('the sideboard guide');
        });
      }
      void myDecksCache.refresh();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onCopied(id, missing);
    } catch (e) {
      if (__DEV__) console.warn('[decks] copy failed:', e);
      setState('failed');
    }
  };

  return (
    <OverlaySheet
      onClose={onClose}
      header={() => (
        <Text className="pb-3 font-display-bold text-[22px] text-ink-primary">Copy this deck</Text>
      )}
    >
      {() => (
        <View className="px-4" style={{ paddingBottom: insets.bottom + 12 }}>
          <TextInput
            value={name}
            onChangeText={setName}
            maxLength={DECK_NAME_MAX}
            returnKeyType="done"
            placeholder="Deck name"
            accessibilityLabel="Name of the copy"
            className="h-12 rounded-xl border border-border bg-surface px-4 text-[17px] text-ink-primary placeholder:text-ink-tertiary"
          />
          {planCount > 0 && (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: withPlans }}
              onPress={() => {
                Haptics.selectionAsync();
                setWithPlans((on) => !on);
              }}
              className="mt-2 h-12 flex-row items-center gap-3 px-1"
            >
              <Icon
                name={withPlans ? 'check-square' : 'square'}
                size={19}
                className={withPlans ? 'text-accent' : 'text-ink-secondary'}
              />
              <Text className="flex-1 text-[15px] text-ink-primary">
                Copy the sideboard guide too
              </Text>
            </Pressable>
          )}
          {state === 'failed' && (
            <Text className="mt-3 text-[14px] text-ink-primary">
              Couldn’t copy. Check your connection and try again.
            </Text>
          )}
          <TouchableOpacity
            accessibilityRole="button"
            disabled={!ready}
            onPress={() => void copy()}
            style={{ opacity: ready ? 1 : 0.5 }}
            className="mt-4 h-12 items-center justify-center rounded-full bg-accent"
          >
            <Text className="font-display-bold text-[16px] text-background">
              {state === 'saving' ? 'Copying…' : 'Create copy'}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </OverlaySheet>
  );
};

export default CopyDeckSheet;
