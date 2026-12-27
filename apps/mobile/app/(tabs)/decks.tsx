import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, { FadeIn, FadeOut, useSharedValue } from 'react-native-reanimated';
import { useFocusEffect, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/contexts/authContext';
import { useProfile } from '@/contexts/profileContext';
import AuthGate from '@/components/authGate';
import Icon from '@/components/icon';
import DeckRow from '@/components/deck/deckRow';
import { clearDeckDraft, readDeckDraft, type DeckDraft } from '@/lib/deckDraft';
import { deleteDeck, deleteDecks, type Deck } from '@/lib/decks';
import { myDecksCache, useMyDecks } from '@/lib/sessionCache';
import { useSelection } from '@/hooks/useSelection';
import SelectionBar from '@/components/selectionBar';
import { playIntro, useRise } from '@/hooks/useScreenIntro';
import { glow } from '@/lib/glow';

type DecksState = { kind: 'loading' } | { kind: 'ready'; decks: Deck[] } | { kind: 'error' };

/** "My decks" order: last edited (the server's order) or when imported. */
type DeckSort = 'updated' | 'created';
const SORTS: { key: DeckSort; label: string; short: string }[] = [
  { key: 'updated', label: 'Recently updated', short: 'Updated' },
  { key: 'created', label: 'Recently created', short: 'Created' },
];

// The sort menu floats over the list — same lift as the deck picker's menu,
// as a style object (see the shadow note in apps/mobile/CLAUDE.md).
const MENU_SHADOW = glow('#0D1B2A', 0.6, 16, 8);

/**
 * Decks tab: your decks, and the way in to importing one. A tab of its own —
 * decks are one of the two things you come back for (matches the other), so
 * they don't sit under Profile, which is about you and your settings.
 *
 * With more than one deck it gets a search (deck name or legend, like the deck
 * picker) and a sort; rows swipe to delete, long-press to select. The default
 * deck carries a "Default" tag (set on Profile).
 */
const Decks = () => {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { status, user } = useAuth();
  const userId = user?.id ?? null;
  const { profile, refresh: refreshProfile } = useProfile();
  const defaultDeckId = profile?.defaultDeckId ?? null;
  // Your decks, kept in memory for the session (shared with Home, Profile
  // and the deck picker): shown at once, refreshed quietly on focus.
  const { data: cached, error: decksError } = useMyDecks();
  const decksState: DecksState = cached
    ? { kind: 'ready', decks: cached }
    : decksError
      ? { kind: 'error' }
      : { kind: 'loading' };
  // Optimistic deletes (and their undo) change the cached list in place.
  const setDecksState = (fn: (cur: DecksState) => DecksState) =>
    myDecksCache.update((cur) => {
      const next = fn(cur ? { kind: 'ready', decks: cur } : { kind: 'loading' });
      return next.kind === 'ready' ? next.decks : cur;
    });
  const selection = useSelection();
  const { exit: exitSelection, clearSelected } = selection;
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<DeckSort>('updated');
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  // "New": build one card by card, or import a finished list.
  const [newMenuOpen, setNewMenuOpen] = useState(false);
  // The deck left unfinished in the builder, if any.
  const [draft, setDraft] = useState<DeckDraft | null>(null);
  const closeMenus = () => {
    setSortMenuOpen(false);
    setNewMenuOpen(false);
  };
  const pickSort = (key: DeckSort) => {
    Haptics.selectionAsync();
    setSort(key);
    setSortMenuOpen(false);
  };

  const allDecks = useMemo(() => cached ?? [], [cached]);
  const shownDecks = useMemo(() => {
    const q = query.trim().toLowerCase();
    const key = sort === 'updated' ? 'updatedAt' : 'createdAt';
    return allDecks
      .filter(
        (d) =>
          q === '' ||
          d.name.toLowerCase().includes(q) ||
          (d.list.legend?.name.toLowerCase().includes(q) ?? false),
      )
      .sort((a, b) => b[key].localeCompare(a[key]));
  }, [allDecks, query, sort]);

  // A search can hide selected rows; never act on rows you can't see.
  useEffect(() => {
    clearSelected();
  }, [query, clearSelected]);

  // Leaving the tab ends selection mode.
  useFocusEffect(useCallback(() => () => exitSelection(), [exitSelection]));

  const titleIntro = useSharedValue(0);
  const listIntro = useSharedValue(0);
  const titleStyle = useRise(titleIntro);
  const listStyle = useRise(listIntro);

  // Re-read on every focus: an import or edit elsewhere shows up here.
  useFocusEffect(
    useCallback(() => {
      playIntro([titleIntro, listIntro]);
      // Signed out, this screen renders behind the login gate; fetching
      // would only paint an RLS error under the blur.
      if (status !== 'authed') return;
      void myDecksCache.refresh();
      if (userId) void readDeckDraft(userId).then(setDraft);
      return () => setNewMenuOpen(false);
    }, [titleIntro, listIntro, status, userId]),
  );

  const openImport = () => {
    setNewMenuOpen(false);
    router.push('/decks/import');
  };
  const openBuilder = () => {
    setNewMenuOpen(false);
    router.push('/decks/build');
  };
  const discardDraft = () =>
    Alert.alert('Discard this unfinished deck?', draft?.name, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          setDraft(null);
          void clearDeckDraft();
        },
      },
    ]);

  // Multi-select delete: confirm, drop the rows at once, archive them in one
  // call; on failure put them all back.
  const deleteSelectedDecks = () => {
    if (decksState.kind !== 'ready') return;
    const ids = [...selection.selected];
    if (ids.length === 0) return;
    const n = ids.length;
    Alert.alert(
      n === 1 ? 'Delete 1 deck?' : `Delete ${n} decks?`,
      `${n === 1 ? 'It' : 'They'}'ll be removed from your decks. This can't be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            const idSet = new Set(ids);
            const removed = decksState.decks.filter((d) => idSet.has(d.id));
            setDecksState((cur) =>
              cur.kind === 'ready'
                ? { kind: 'ready', decks: cur.decks.filter((d) => !idSet.has(d.id)) }
                : cur,
            );
            exitSelection();
            deleteDecks(ids)
              .then(() => refreshProfile())
              .catch((e) => {
                if (__DEV__) console.warn('[decks] bulk delete failed:', e);
                setDecksState((cur) =>
                  cur.kind === 'ready'
                    ? {
                        kind: 'ready',
                        decks: [...cur.decks, ...removed].sort((a, b) =>
                          b.updatedAt.localeCompare(a.updatedAt),
                        ),
                      }
                    : cur,
                );
                Alert.alert('Could not delete', 'Please check your connection and try again.');
              });
          },
        },
      ],
    );
  };

  // Same as match history: drop the row at once, then delete on the server;
  // on failure put it back (in updated order) so the list stays truthful.
  const handleDeleteDeck = (deck: Deck) => {
    setDecksState((cur) =>
      cur.kind === 'ready'
        ? { kind: 'ready', decks: cur.decks.filter((d) => d.id !== deck.id) }
        : cur,
    );
    deleteDeck(deck.id)
      .then(() => refreshProfile())
      .catch((e) => {
        if (__DEV__) console.warn('[decks] delete failed:', e);
        setDecksState((cur) =>
          cur.kind === 'ready'
            ? {
                kind: 'ready',
                decks: [...cur.decks, deck].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
              }
            : cur,
        );
        Alert.alert('Could not delete', 'Please check your connection and try again.');
      });
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{
        paddingHorizontal: 20,
        paddingTop: insets.top + 14,
        paddingBottom: 32,
      }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      onScrollBeginDrag={closeMenus}
    >
      {/* Like History: the title row carries the actions, and selecting
          swaps it for the selection bar — both states share one fixed slot
          and cross-fade, so the swap doesn't pop in a single frame. */}
      <Animated.View style={titleStyle} className="z-30 mb-4 h-11">
        {selection.active ? (
          <Animated.View
            key="selecting"
            entering={FadeIn.duration(200)}
            exiting={FadeOut.duration(150)}
            className="absolute inset-0"
          >
            <SelectionBar
              count={selection.count}
              onCancel={selection.exit}
              actions={[
                {
                  key: 'delete',
                  icon: 'trash-2',
                  label: 'Delete selected decks',
                  onPress: deleteSelectedDecks,
                  destructive: true,
                },
              ]}
            />
          </Animated.View>
        ) : (
          <Animated.View
            key="title"
            entering={FadeIn.duration(200)}
            exiting={FadeOut.duration(150)}
            className="absolute inset-0 flex-row items-center justify-between"
          >
            <Text className="font-display-bold text-2xl text-ink-primary">Decks</Text>
            <View className="flex-row items-center gap-1">
              {decksState.kind === 'ready' && decksState.decks.length > 0 && (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Select decks"
                  onPress={() => selection.start()}
                  className="h-11 justify-center px-3"
                >
                  <Text className="font-display text-[15px] text-accent">Select</Text>
                </TouchableOpacity>
              )}
              {/* A real touch target (44pt tall), not a text link. */}
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="New deck"
                accessibilityState={{ expanded: newMenuOpen }}
                onPress={() => {
                  Haptics.selectionAsync();
                  setSortMenuOpen(false);
                  setNewMenuOpen((o) => !o);
                }}
                className="h-11 flex-row items-center gap-2 rounded-full border border-accent/40 bg-accent/15 px-4 active:bg-accent/25"
              >
                <Icon name="plus" size={17} className="text-accent" />
                <Text className="font-display text-[15px] text-accent">New</Text>
              </TouchableOpacity>
            </View>
            {newMenuOpen && (
              <Animated.View
                entering={FadeIn.duration(120)}
                exiting={FadeOut.duration(100)}
                style={MENU_SHADOW}
                className="absolute right-0 top-[52px] w-56 overflow-hidden rounded-xl border border-border bg-elevated"
              >
                {(
                  [
                    { label: 'Build a deck', icon: 'grid', onPress: openBuilder },
                    { label: 'Import a deck', icon: 'download', onPress: openImport },
                  ] as const
                ).map((o, i) => (
                  <Pressable
                    key={o.label}
                    accessibilityRole="button"
                    onPress={o.onPress}
                    className={`min-h-[52px] flex-row items-center gap-3 px-4 active:bg-surface ${
                      i > 0 ? 'border-t border-border/60' : ''
                    }`}
                  >
                    <Icon name={o.icon} size={17} className="text-accent" />
                    <Text className="flex-1 text-[15px] text-ink-primary">{o.label}</Text>
                  </Pressable>
                ))}
              </Animated.View>
            )}
          </Animated.View>
        )}
      </Animated.View>

      <Animated.View style={listStyle}>
        {draft && !selection.active && (
          <View className="mb-3 flex-row items-center rounded-2xl border border-accent/40 bg-accent/15 pl-4">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Continue ${draft.name}`}
              onPress={() => router.push({ pathname: '/decks/build', params: { draft: '1' } })}
              className="min-h-[56px] flex-1 flex-row items-center gap-3 active:opacity-60"
            >
              <Icon name="edit-2" size={16} className="text-accent-soft" />
              <View className="flex-1">
                <Text numberOfLines={1} className="font-display text-[15px] text-ink-primary">
                  Continue {draft.name}
                </Text>
                <Text className="text-[12px] text-ink-secondary">
                  {draft.deckId ? 'Unsaved changes' : 'Not saved yet'}
                </Text>
              </View>
            </Pressable>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Discard unfinished deck"
              onPress={discardDraft}
              style={{ width: 48, height: 56 }}
              className="items-center justify-center"
            >
              <Icon name="x" size={17} className="text-ink-secondary" />
            </TouchableOpacity>
          </View>
        )}
        {allDecks.length > 1 && (
          // z-20 so the sort menu drops over the list below.
          <View className="z-20 mb-3 flex-row items-center gap-2">
            <View className="flex-1 flex-row items-center gap-2 rounded-xl border border-border bg-surface px-3">
              <Icon name="search" size={16} className="text-ink-tertiary" />
              <TextInput
                value={query}
                onChangeText={setQuery}
                onFocus={() => setSortMenuOpen(false)}
                placeholder={`Search ${allDecks.length} decks or legends`}
                autoCorrect={false}
                autoCapitalize="none"
                returnKeyType="search"
                clearButtonMode="while-editing"
                accessibilityLabel="Search decks"
                className="h-11 flex-1 text-[16px] text-ink-primary placeholder:text-ink-tertiary"
              />
            </View>
            <View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={`Sort: ${SORTS.find((o) => o.key === sort)?.label}`}
                accessibilityState={{ expanded: sortMenuOpen }}
                onPress={() => {
                  Haptics.selectionAsync();
                  setSortMenuOpen((o) => !o);
                }}
                className={`h-11 flex-row items-center gap-1.5 rounded-xl border px-3 ${
                  sortMenuOpen ? 'border-accent bg-accent/15' : 'border-border bg-surface'
                }`}
              >
                <Icon
                  name="filter"
                  size={15}
                  className={sortMenuOpen ? 'text-accent' : 'text-ink-secondary'}
                />
                <Text
                  className={`font-display text-[14px] ${
                    sortMenuOpen ? 'text-accent' : 'text-ink-secondary'
                  }`}
                >
                  {SORTS.find((o) => o.key === sort)?.short}
                </Text>
                <Icon
                  name={sortMenuOpen ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  className={sortMenuOpen ? 'text-accent' : 'text-ink-secondary'}
                />
              </TouchableOpacity>

              {sortMenuOpen && (
                <Animated.View
                  entering={FadeIn.duration(120)}
                  exiting={FadeOut.duration(100)}
                  style={MENU_SHADOW}
                  className="absolute right-0 top-[52px] w-56 overflow-hidden rounded-xl border border-border bg-elevated"
                >
                  {SORTS.map((o, i) => (
                    <Pressable
                      key={o.key}
                      accessibilityRole="button"
                      accessibilityState={{ selected: sort === o.key }}
                      onPress={() => pickSort(o.key)}
                      className={`min-h-[44px] flex-row items-center gap-2 px-3.5 py-2.5 active:bg-surface ${
                        i > 0 ? 'border-t border-border/60' : ''
                      }`}
                    >
                      <Text className="flex-1 text-[15px] text-ink-primary">{o.label}</Text>
                      {sort === o.key && <Icon name="check" size={16} className="text-accent" />}
                    </Pressable>
                  ))}
                </Animated.View>
              )}
            </View>
          </View>
        )}

        {decksState.kind === 'loading' ? (
          <Text className="py-6 text-center text-sm text-ink-tertiary">Loading decks…</Text>
        ) : decksState.kind === 'error' ? (
          <Text className="py-6 text-center text-sm text-ink-secondary">
            {"Couldn't load your decks. Check your connection."}
          </Text>
        ) : decksState.decks.length === 0 ? (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={openBuilder}
            className="items-center rounded-2xl border border-dashed border-border px-6 py-8 active:bg-surface"
          >
            <Icon name="layers" size={20} className="text-ink-tertiary" />
            <Text className="mt-2 font-display text-[15px] text-ink-primary">No decks yet</Text>
            <Text className="mt-1 text-center text-[13px] leading-[18px] text-ink-secondary">
              Build your first one.
            </Text>
          </TouchableOpacity>
        ) : shownDecks.length === 0 ? (
          <View className="items-center py-6">
            <Text className="text-center text-[14px] text-ink-secondary">
              No decks match “{query.trim()}”.
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => setQuery('')}
              className="mt-2 px-3 py-2"
            >
              <Text className="font-display text-[14px] text-accent">Clear search</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View className="gap-2.5">
            {shownDecks.map((deck) => (
              <DeckRow
                key={deck.id}
                deck={deck}
                isDefault={deck.id === defaultDeckId}
                date={sort}
                onPress={() => router.push(`/decks/${deck.id}`)}
                onDelete={() => handleDeleteDeck(deck)}
                selecting={selection.active}
                selected={selection.isSelected(deck.id)}
                onSelect={() => selection.toggle(deck.id)}
                onLongPress={() => selection.start(deck.id)}
              />
            ))}
          </View>
        )}

        {/* Tap anywhere else in the section to close the sort menu. */}
        {(sortMenuOpen || newMenuOpen) && (
          <Pressable
            accessibilityLabel="Close menu"
            onPress={closeMenus}
            className="absolute inset-0 z-10"
          />
        )}
      </Animated.View>
    </ScrollView>
  );
};

const DecksTab = () => (
  <AuthGate>
    <Decks />
  </AuthGate>
);

export default DecksTab;
