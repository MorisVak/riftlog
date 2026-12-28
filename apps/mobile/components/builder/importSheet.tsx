import React, { useMemo, useState } from 'react';
import { Keyboard, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import {
  DECK_TARGETS,
  MAX_SIDEBOARD,
  sectionTotals,
  type CatalogIndex,
  type DeckList,
} from '@riftlog/core';
import OverlaySheet from '@/components/builder/overlaySheet';
import CardArt from '@/components/deck/cardArt';
import Icon from '@/components/icon';
import KeyboardDoneBar from '@/components/keyboardDoneBar';
import { readDeck } from '@/lib/readDeck';

const DONE_BAR = 'builder-import-done';
const MAX_PROBLEMS = 4;

/**
 * Bring a deck into the builder: paste a decklist or a deck code into one
 * box, see what it is, use it. Nothing is saved yet, and undo brings the
 * deck that was there back.
 */
const ImportSheet = ({
  list,
  index,
  onImport,
  onClose,
}: {
  /** The deck in the builder now. */
  list: DeckList;
  index: CatalogIndex;
  onImport: (list: DeckList) => void;
  onClose: () => void;
}) => {
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [emptyClipboard, setEmptyClipboard] = useState(false);
  const read = useMemo(() => readDeck(text, index, list), [text, index, list]);
  const problems = emptyClipboard ? ['Your clipboard is empty. Copy a deck first.'] : read.problems;
  const usable = read.list !== null && read.problems.length === 0;
  const replaces = list.legend !== null;

  const paste = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // Before reading: iOS may ask first, and would bring the keyboard back after.
    Keyboard.dismiss();
    const clip = await Clipboard.getStringAsync();
    setEmptyClipboard(clip.trim() === '');
    if (clip.trim() !== '') setText(clip);
  };

  return (
    <OverlaySheet
      onClose={onClose}
      header={(close) => (
        <View className="flex-row items-center gap-2.5 pb-3">
          <Icon name="download" size={19} className="text-accent" />
          <Text className="flex-1 font-display-bold text-xl text-ink-primary">Import a deck</Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={close}
            hitSlop={6}
            className="h-10 w-10 items-center justify-center rounded-full border border-border bg-elevated"
          >
            <Icon name="x" size={17} className="text-ink-secondary" />
          </TouchableOpacity>
        </View>
      )}
    >
      {(close) => (
        <ScrollView
          className="shrink"
          bounces={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 12 }}
        >
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => void paste()}
            className="h-12 flex-row items-center justify-center gap-2 rounded-xl border border-accent bg-accent/15"
          >
            <Icon name="clipboard" size={16} className="text-accent" />
            <Text className="font-display text-[15px] text-accent">Paste</Text>
          </TouchableOpacity>
          <TextInput
            value={text}
            onChangeText={(t) => {
              setEmptyClipboard(false);
              setText(t);
            }}
            placeholder="Decklist or deck code"
            multiline
            textAlignVertical="top"
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            accessibilityLabel="Decklist or deck code"
            inputAccessoryViewID={DONE_BAR}
            className="mt-2.5 max-h-40 min-h-[100px] rounded-xl border border-border bg-surface px-4 py-3 font-mono-medium text-[13px] leading-5 text-ink-primary placeholder:text-ink-tertiary"
          />
          <KeyboardDoneBar id={DONE_BAR} />

          {problems.length > 0 && (
            <View className="mt-3 gap-1.5">
              {problems.slice(0, MAX_PROBLEMS).map((p, i) => (
                <View key={i} className="flex-row gap-2">
                  <Icon name="alert-circle" size={14} className="mt-0.5 text-loss-text" />
                  <Text className="flex-1 text-[13px] leading-[18px] text-loss-text">{p}</Text>
                </View>
              ))}
              {problems.length > MAX_PROBLEMS && (
                <Text className="text-[13px] text-loss-text">
                  and {problems.length - MAX_PROBLEMS} more
                </Text>
              )}
            </View>
          )}

          {read.list && <Found list={read.list} />}

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ disabled: !usable }}
            disabled={!usable}
            onPress={() => {
              if (!read.list) return;
              onImport(read.list);
              close();
            }}
            style={{ opacity: usable ? 1 : 0.4 }}
            className="mt-4 h-12 items-center justify-center rounded-full bg-accent active:bg-accent-strong"
          >
            <Text className="font-display-bold text-base text-background">
              {replaces ? 'Replace this deck' : 'Use this deck'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      )}
    </OverlaySheet>
  );
};

/** What the pasted deck is: its legend and how many cards per section. */
const Found = ({ list }: { list: DeckList }) => {
  const totals = sectionTotals(list);
  const counts = [
    { label: 'Main', n: totals.main, of: DECK_TARGETS.main },
    { label: 'Battlefields', n: totals.battlefields, of: DECK_TARGETS.battlefields },
    { label: 'Runes', n: totals.runes, of: DECK_TARGETS.runes },
    { label: 'Sideboard', n: totals.sideboard, of: MAX_SIDEBOARD },
  ];
  return (
    <View className="mt-3 rounded-2xl border border-border bg-surface p-3">
      <View className="flex-row items-center gap-3">
        {list.legend && <CardArt card={list.legend} variant="thumb" />}
        <Text numberOfLines={2} className="flex-1 font-display-bold text-[15px] text-ink-primary">
          {list.legend?.name ?? 'No legend'}
        </Text>
      </View>
      <View className="mt-3 flex-row">
        {counts.map((c) => (
          <View key={c.label} className="flex-1 items-center">
            <Text className="font-display-bold text-[15px] text-ink-primary">
              {c.n}/{c.of}
            </Text>
            <Text numberOfLines={1} className="text-[11px] text-ink-secondary">
              {c.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
};

export default ImportSheet;
