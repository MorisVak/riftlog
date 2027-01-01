import React, { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import DeckView, { type DeckLayout } from '@/components/deck/deckView';
import Icon from '@/components/icon';
import SwipeBack from '@/components/swipeBack';
import { createDeck } from '@/lib/decks';
import { fetchMatchOpponent, type MatchOpponent } from '@/lib/matchRoom';
import { myDecksCache } from '@/lib/sessionCache';

type State = { kind: 'loading' | 'error' | 'hidden' } | { kind: 'ready'; opponent: MatchOpponent };

/**
 * The deck an opponent shared, as they played it. Read-only: no edit, no
 * version history, no bench, no sideboard guide. A saved copy is a new deck
 * of your own.
 */
const SharedDeck = () => {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { match } = useLocalSearchParams<{ match: string }>();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [layout, setLayout] = useState<DeckLayout>('list');
  const [copy, setCopy] = useState<'none' | 'saving' | 'saved'>('none');

  const load = useCallback(() => {
    let active = true;
    setState({ kind: 'loading' });
    fetchMatchOpponent(match)
      .then((opponent) => {
        if (active) setState(opponent?.deck ? { kind: 'ready', opponent } : { kind: 'hidden' });
      })
      .catch(() => {
        if (active) setState({ kind: 'error' });
      });
    return () => {
      active = false;
    };
  }, [match]);
  useEffect(load, [load]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/history'));
  const deck = state.kind === 'ready' ? state.opponent.deck : null;
  const save = async () => {
    if (!deck || copy !== 'none') return;
    setCopy('saving');
    try {
      await createDeck({ name: deck.name, list: deck.list, importSource: 'manual' });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setCopy('saved');
      void myDecksCache.refresh();
    } catch {
      setCopy('none');
      Alert.alert('Could not save', 'Please check your connection and try again.');
    }
  };

  return (
    <SwipeBack onBack={back}>
      <View
        className="flex-row items-center gap-3 px-4 pb-2"
        style={{ paddingTop: insets.top + 8 }}
      >
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={back}
          hitSlop={8}
          className="h-10 w-10 items-center justify-center rounded-xl border border-border bg-elevated active:bg-surface"
        >
          <Icon name="chevron-left" size={18} className="text-ink-secondary" />
        </TouchableOpacity>
        <Text className="flex-1 font-display-bold text-lg text-ink-primary" numberOfLines={1}>
          {state.kind === 'ready' ? `${state.opponent.name ?? 'Opponent'}'s deck` : 'Deck'}
        </Text>
      </View>

      {deck ? (
        <>
          <ScrollView
            contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24 }}
            showsVerticalScrollIndicator={false}
          >
            <DeckView
              name={deck.name}
              list={deck.list}
              layout={layout}
              onLayoutChange={setLayout}
            />
          </ScrollView>
          <View
            className="border-t border-border/60 bg-background px-4 pt-3"
            style={{ paddingBottom: insets.bottom + 12 }}
          >
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityState={{ disabled: copy !== 'none' }}
              disabled={copy !== 'none'}
              onPress={() => void save()}
              className={`h-14 flex-row items-center justify-center gap-2 rounded-full ${
                copy === 'none' ? 'bg-accent' : 'border border-border bg-surface'
              }`}
            >
              {copy === 'saved' && <Icon name="check" size={17} className="text-ink-primary" />}
              <Text
                className={`font-display-bold text-base ${
                  copy === 'none' ? 'text-background' : 'text-ink-primary'
                }`}
              >
                {copy === 'none' ? 'Save a copy' : copy === 'saving' ? 'Saving…' : 'In your decks'}
              </Text>
            </TouchableOpacity>
          </View>
        </>
      ) : (
        <View className="flex-1 items-center justify-center px-8">
          <Text className="text-center text-sm text-ink-secondary">
            {state.kind === 'loading'
              ? 'Loading deck…'
              : state.kind === 'hidden'
                ? "This deck isn't shared any more."
                : "Couldn't load this deck. Check your connection."}
          </Text>
          {state.kind === 'error' && (
            <TouchableOpacity accessibilityRole="button" onPress={load} className="mt-3 px-4 py-2">
              <Text className="font-display text-sm text-accent">Try again</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </SwipeBack>
  );
};

export default SharedDeck;
