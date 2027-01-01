import React, { useCallback, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import Animated, { FadeIn, useSharedValue } from 'react-native-reanimated';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  deleteDeckVersion,
  fetchDeck,
  fetchDeckVersions,
  renameDeck,
  type Deck,
  type DeckVersion,
} from '@/lib/decks';
import { useAndroidBack } from '@/hooks/useAndroidBack';
import { glow } from '@/lib/glow';
import { useSideboardPlans } from '@/hooks/useSideboardPlans';
import { myDecksCache } from '@/lib/sessionCache';
import { diffDeckLists, type SideboardPlan } from '@riftlog/core';
import DeckVersions, {
  DELETE_VERSION_MESSAGE,
  deleteVersionTitle,
  formatVersionDate,
} from '@/components/deck/deckVersions';
import ChangesToggle, {
  type CompareOption,
} from '@/components/deck/changesToggle';
import DeckView, { type DeckLayout } from '@/components/deck/deckView';
import DeckNameEditor from '@/components/deck/deckNameEditor';
import DeckShareSheet from '@/components/share/deckShareSheet';
import CopyDeckCode from '@/components/deck/copyDeckCode';
import CopyDeckSheet from '@/components/deck/copyDeckSheet';
import DefaultDeckToggle from '@/components/deck/defaultDeckToggle';
import Icon from '@/components/icon';
import NavBarShade from '@/components/navBarShade';
import SwipeBack from '@/components/swipeBack';
import { useCatalog } from '@/contexts/catalogContext';
import { playIntro, useRise } from '@/hooks/useScreenIntro';

// As the Decks tab's menus.
const MENU_SHADOW = glow('#0D1B2A', 0.6, 16, 8);

type LoadState =
  | { kind: 'loading' }
  | {
      kind: 'ready';
      deck: Deck;
      /** The deck's whole history, oldest first (version 1 = first import). */
      versions: DeckVersion[];
      /** Set when showing an earlier version (the list a match was played
       *  with, or one picked from "Show versions") instead of the current. */
      played: DeckVersion | null;
    }
  | { kind: 'missing' }
  | { kind: 'error' };

/**
 * One saved deck, read from Postgres (its current version). The name can be
 * changed in place; "Edit" offers the deckbuilder (`/decks/build?deckId=…`),
 * which saves a new immutable version, or a copy. The deck
 * re-reads on every focus — quietly, once it's on screen — so returning from
 * an edit shows the new list.
 *
 * With a `version` param (a match's deck link, see `deckHref`, or a row in
 * "Show versions") it shows that version read-only, with its number, a
 * before/after against the current list, and a way back to the current list.
 * If that version is still current, it's just the normal view.
 *
 * At the bottom, "Show versions" lists the deck's history once it has more
 * than one version. Renames don't create versions — the name lives on the
 * deck — so the history always starts from the first imported list.
 */
const DeckDetail = () => {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id, version, from } = useLocalSearchParams<{
    id: string;
    version?: string;
    /** 'versions' when opened from this deck's own version list. */
    from?: string;
  }>();
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const { plans } = useSideboardPlans(id);

  const intro = useSharedValue(0);
  const introStyle = useRise(intro);

  // Whether the deck has been shown: later loads refresh in place, without
  // the loading text or the intro.
  const shown = useRef(false);
  // "Show changes": mark what the shown version changed from the one before.
  const [showChanges, setShowChanges] = useState(false);
  // List or gallery, for this visit (not persisted).
  const [layout, setLayout] = useState<DeckLayout>('list');
  const [sharing, setSharing] = useState(false);
  const [copying, setCopying] = useState(false);
  const [editMenuOpen, setEditMenuOpen] = useState(false);
  useAndroidBack(() => setEditMenuOpen(false), editMenuOpen);
  // Which earlier version to compare with; null = the one just before.
  const [compareId, setCompareId] = useState<string | null>(null);

  const load = useCallback(() => {
    let active = true;
    const quiet = shown.current;
    if (!quiet) setState({ kind: 'loading' });
    Promise.all([fetchDeck(id), fetchDeckVersions(id)])
      .then(([deck, versions]) => {
        // An earlier version, when a link asked for one that isn't current.
        const played =
          deck && version && version !== deck.versionId
            ? (versions.find((v) => v.id === version) ?? null)
            : null;
        if (!active) return;
        if (deck && version && version !== deck.versionId && !played) {
          setState({ kind: 'missing' });
          return;
        }
        setState(
          deck
            ? { kind: 'ready', deck, versions, played }
            : { kind: 'missing' },
        );
        if (deck && !quiet) {
          shown.current = true;
          playIntro([intro]);
        }
      })
      .catch(() => {
        // A failed quiet refresh keeps the deck already on screen.
        if (active && !quiet) setState({ kind: 'error' });
      });
    return () => {
      active = false;
    };
  }, [id, version, intro]);

  useFocusEffect(load);
  // Pick up catalog changes (new cards, fixes) when the deck opens.
  const { refresh: refreshCatalog } = useCatalog();
  useFocusEffect(refreshCatalog);

  const rename = async (name: string) => {
    if (state.kind !== 'ready') return;
    const saved = await renameDeck(state.deck.id, name);
    setState({
      ...state,
      deck: { ...state.deck, name: saved.name, updatedAt: saved.updatedAt },
    });
  };

  const setDeleted = (versionId: string, deleted: boolean) =>
    setState((cur) =>
      cur.kind === 'ready'
        ? {
            ...cur,
            versions: cur.versions.map((v) =>
              v.id === versionId ? { ...v, deleted } : v,
            ),
          }
        : cur,
    );

  const deleteFailed = (e: unknown) => {
    if (__DEV__) console.warn('[decks] version delete failed:', e);
    Alert.alert('Could not delete', 'Please check your connection and try again.');
  };

  // From the version list (the swipe has asked already): drop the row at
  // once, put it back on failure.
  const deleteFromList = (versionId: string) => {
    if (state.kind !== 'ready') return;
    if (versionId === state.deck.versionId) {
      deleteCurrent(state.deck, state.versions);
      return;
    }
    setDeleted(versionId, true);
    deleteDeckVersion(versionId).catch((e) => {
      setDeleted(versionId, false);
      deleteFailed(e);
    });
  };

  // The current one: the deck goes back to the newest version left, as on the
  // server.
  const deleteCurrent = (deck: Deck, versions: DeckVersion[]) => {
    const before = versions.filter((v) => !v.deleted && v.id !== deck.versionId).at(-1);
    if (!before) return;
    const show = (to: Pick<Deck, 'versionId' | 'list'>, deleted: boolean) => {
      setState((cur) =>
        cur.kind === 'ready'
          ? { ...cur, deck: { ...cur.deck, versionId: to.versionId, list: to.list } }
          : cur,
      );
      setDeleted(deck.versionId, deleted);
    };
    show({ versionId: before.id, list: before.list }, true);
    deleteDeckVersion(deck.versionId)
      .then(() => myDecksCache.refresh())
      .catch((e) => {
        show(deck, false);
        deleteFailed(e);
      });
  };

  const openBuilder = () =>
    router.push({ pathname: '/decks/build', params: { deckId: id } });

  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/decks');
  };

  // The opened version: leave only once it's gone, so the deck underneath
  // re-reads its list without it.
  const deleteOpened = (v: DeckVersion, n: number) =>
    Alert.alert(deleteVersionTitle(n), DELETE_VERSION_MESSAGE, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteDeckVersion(v.id).then(back).catch(deleteFailed);
        },
      },
    ]);

  // The version on screen (an earlier one, or the current), and the one
  // before it — what "Show changes" compares against. Version 1 has none.
  const shownIndex =
    state.kind === 'ready'
      ? state.versions.findIndex(
          (v) => v.id === (state.played?.id ?? state.deck.versionId),
        )
      : -1;
  // Earlier versions to compare with, newest first; the first is the default.
  const earlier: CompareOption[] =
    state.kind === 'ready' && shownIndex > 0
      ? state.versions
          .slice(0, shownIndex)
          .map((v, i) => ({
            id: v.id,
            label: `Version ${i + 1}`,
            date: formatVersionDate(v.createdAt),
            deleted: v.deleted,
          }))
          .filter((v) => !v.deleted)
          .reverse()
      : [];
  const previous =
    state.kind === 'ready' && earlier.length > 0
      ? (state.versions.find((v) => v.id === compareId && !v.deleted) ??
        state.versions.find((v) => v.id === earlier[0]?.id) ??
        null)
      : null;

  return (
    <SwipeBack onBack={back}>
      <View
        className="flex-row items-center px-4 pb-2"
        style={{ paddingTop: insets.top + 8 }}
      >
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={back}
          hitSlop={8}
          className="h-9 w-9 items-center justify-center rounded-full border border-border bg-elevated active:bg-surface"
        >
          <Icon name="chevron-left" size={18} className="text-ink-secondary" />
        </TouchableOpacity>
        {state.kind === 'ready' && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Share deck"
            onPress={() => setSharing(true)}
            hitSlop={8}
            className="ml-auto mr-2 h-9 w-9 items-center justify-center rounded-full border border-border bg-elevated active:bg-surface"
          >
            <Icon name="share" size={16} className="text-accent" />
          </TouchableOpacity>
        )}
        {/* Make it the default right where you look at it — not on an
            earlier version: the default is the deck as it is now. */}
        {state.kind === 'ready' && !state.played && (
          <View className="mr-2">
            <DefaultDeckToggle deckId={state.deck.id} />
          </View>
        )}
        {/* An earlier version can't be edited, only copied. */}
        {state.kind === 'ready' && state.played && (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => setCopying(true)}
            hitSlop={8}
            className="mr-2 h-9 justify-center rounded-full border border-border bg-elevated px-3.5 active:bg-surface"
          >
            <Text className="font-display text-[15px] text-accent">Make a copy</Text>
          </TouchableOpacity>
        )}
        {state.kind === 'ready' && state.played && !state.played.deleted && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`Delete version ${shownIndex + 1}`}
            onPress={() => {
              if (state.played) deleteOpened(state.played, shownIndex + 1);
            }}
            hitSlop={8}
            className="h-9 w-9 items-center justify-center rounded-full border border-border bg-elevated active:bg-surface"
          >
            <Icon name="trash-2" size={16} className="text-ink-secondary" />
          </TouchableOpacity>
        )}
        {state.kind === 'ready' && !state.played && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Edit deck"
            accessibilityState={{ expanded: editMenuOpen }}
            onPress={() => {
              Haptics.selectionAsync();
              setEditMenuOpen((o) => !o);
            }}
            hitSlop={8}
            className="h-9 flex-row items-center gap-1.5 rounded-full border border-border bg-elevated px-3.5 active:bg-surface"
          >
            <Icon name="edit-2" size={14} className="text-accent" />
            <Text className="font-display text-[15px] text-accent">
              Edit
            </Text>
          </TouchableOpacity>
        )}
      </View>
      {editMenuOpen && state.kind === 'ready' && (
        <View className="absolute inset-0 z-30">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close menu"
            onPress={() => setEditMenuOpen(false)}
            className="absolute inset-0"
          />
          <Animated.View
            entering={FadeIn.duration(120)}
            style={[MENU_SHADOW, { top: insets.top + 52 }]}
            className="absolute right-4 w-56 overflow-hidden rounded-xl border border-border bg-elevated"
          >
            {(
              [
                { label: 'Edit this deck', icon: 'edit-2', onPress: openBuilder },
                { label: 'Make a copy', icon: 'copy', onPress: () => setCopying(true) },
              ] as const
            ).map((o, i) => (
              <Pressable
                key={o.label}
                accessibilityRole="button"
                onPress={() => {
                  setEditMenuOpen(false);
                  o.onPress();
                }}
                className={`min-h-[52px] flex-row items-center gap-3 px-4 active:bg-surface ${
                  i > 0 ? 'border-t border-border/60' : ''
                }`}
              >
                <Icon name={o.icon} size={17} className="text-accent" />
                <Text className="flex-1 text-[15px] text-ink-primary">{o.label}</Text>
              </Pressable>
            ))}
          </Animated.View>
        </View>
      )}

      {state.kind === 'ready' ? (
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 8,
            paddingBottom: insets.bottom + 32,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View style={introStyle}>
            {state.played && (
              <View className="mb-5 flex-row gap-3 rounded-2xl border border-border bg-surface p-4">
                <Icon name="clock" size={16} className="mt-0.5 text-accent" />
                <View className="flex-1">
                  <Text className="font-display-bold text-[15px] text-ink-primary">
                    Outdated version
                  </Text>
                  <Text className="mt-1 text-[13px] leading-[18px] text-ink-secondary">
                    Version{' '}
                    {state.versions.findIndex(
                      (v) => v.id === state.played?.id,
                    ) + 1}{' '}
                    of {state.versions.length}, from{' '}
                    {formatVersionDate(state.played.createdAt)}.{' '}
                    {state.played.deleted
                      ? 'You deleted this version.'
                      : 'You’ve edited this deck since.'}
                  </Text>
                  <TouchableOpacity
                    accessibilityRole="link"
                    onPress={() =>
                      // From the version list, the current deck is the
                      // screen underneath; otherwise open it.
                      from === 'versions' && router.canGoBack()
                        ? router.back()
                        : router.push({
                            pathname: '/decks/[id]',
                            params: { id: state.deck.id },
                          })
                    }
                    hitSlop={8}
                    className="mt-2.5 flex-row items-center gap-1 self-start"
                  >
                    <Text className="font-display text-[14px] text-accent">
                      See current list
                    </Text>
                    <Icon
                      name="chevron-right"
                      size={15}
                      className="text-accent"
                    />
                  </TouchableOpacity>
                </View>
              </View>
            )}
            <DeckView
              name={state.deck.name}
              list={state.played?.list ?? state.deck.list}
              // An earlier version is read-only: no rename from here.
              title={
                state.played ? undefined : (
                  <DeckNameEditor name={state.deck.name} onSave={rename} />
                )
              }
              layout={layout}
              onLayoutChange={setLayout}
              guide={
                state.played ? undefined : (
                  <GuideRow
                    plans={plans}
                    onPress={() =>
                      router.push({
                        pathname: '/decks/guide',
                        params: { deckId: state.deck.id },
                      })
                    }
                  />
                )
              }
              changes={
                previous && showChanges
                  ? diffDeckLists(
                      previous.list,
                      state.played?.list ?? state.deck.list,
                    )
                  : null
              }
            />
            <CopyDeckCode list={state.played?.list ?? state.deck.list} />
            {/* Below the list, so the decklist itself stays clean. */}
            {previous && (
              <ChangesToggle
                on={showChanges}
                onChange={setShowChanges}
                options={earlier}
                selectedId={previous.id}
                onSelect={setCompareId}
              />
            )}
            {!state.played &&
              state.versions.filter((v) => !v.deleted).length > 1 && (
              <DeckVersions
                versions={state.versions}
                currentId={state.deck.versionId}
                onDelete={deleteFromList}
                onOpen={(versionId) =>
                  router.push({
                    pathname: '/decks/[id]',
                    params: {
                      id: state.deck.id,
                      version: versionId,
                      from: 'versions',
                    },
                  })
                }
              />
            )}
          </Animated.View>
        </ScrollView>
      ) : (
        <View className="flex-1 items-center justify-center px-8">
          {state.kind === 'loading' ? (
            <Text className="text-sm text-ink-tertiary">Loading deck…</Text>
          ) : (
            <>
              <Text className="text-center text-sm text-ink-secondary">
                {state.kind === 'missing'
                  ? "This deck doesn't exist or isn't yours."
                  : "Couldn't load this deck. Check your connection."}
              </Text>
              {state.kind === 'error' && (
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={load}
                  className="mt-3 px-4 py-2"
                >
                  <Text className="font-display text-sm text-accent">
                    Try again
                  </Text>
                </TouchableOpacity>
              )}
            </>
          )}
        </View>
      )}

      {sharing && state.kind === 'ready' && (
        <DeckShareSheet
          list={state.played?.list ?? state.deck.list}
          name={state.deck.name}
          onClose={() => setSharing(false)}
        />
      )}
      {copying && state.kind === 'ready' && (
        <CopyDeckSheet
          deckId={state.deck.id}
          name={state.deck.name}
          list={state.played?.list ?? state.deck.list}
          bench={state.deck.bench}
          planCount={plans?.length ?? 0}
          onClose={() => setCopying(false)}
          onCopied={(copyId, missing) => {
            setCopying(false);
            router.push({ pathname: '/decks/[id]', params: { id: copyId } });
            if (missing.length > 0) {
              Alert.alert('Deck copied', `Couldn’t copy completely: ${missing.join(' and ')}.`);
            }
          }}
        />
      )}
      <NavBarShade />
    </SwipeBack>
  );
};

/** Opens the deck's sideboard guide; says how many plans it has. */
const GuideRow = ({
  plans,
  onPress,
}: {
  plans: SideboardPlan[] | null;
  onPress: () => void;
}) => {
  const count = plans?.length ?? 0;
  return (
    <TouchableOpacity
      accessibilityRole="button"
      onPress={onPress}
      className="mt-4 min-h-[52px] flex-row items-center gap-2.5 rounded-2xl border border-border bg-surface px-4"
    >
      <Icon name="repeat" size={16} className="text-accent" />
      <Text className="flex-1 font-display text-base text-ink-primary">Sideboard guide</Text>
      {count > 0 && (
        <Text className="text-[13px] text-ink-secondary">
          {count} {count === 1 ? 'plan' : 'plans'}
        </Text>
      )}
      <Icon name="chevron-right" size={18} className="text-ink-secondary" />
    </TouchableOpacity>
  );
};

export default DeckDetail;
