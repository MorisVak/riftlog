import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Keyboard, Pressable, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import Animated, { useSharedValue } from 'react-native-reanimated';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  fetchMatch,
  updateGameNote,
  updateMatchNote,
} from '@/lib/matchPersistence';
import { toMatchDetailVM, type MatchDetailVM } from '@/lib/matchDetailView';
import { deckHref, type HistoryDeckVM, type Result } from '@/lib/historyView';
import GameCard from '@/components/match/gameCard';
import InlineNote from '@/components/match/inlineNote';
import Icon from '@/components/icon';
import { CardBackdrop } from '@/components/deck/cardArt';
import ShareSheet from '@/components/share/shareSheet';
import VersusBanner from '@/components/match/versusBanner';
import AndroidKeyboardAvoider from '@/components/androidKeyboardAvoider';
import NavBarShade from '@/components/navBarShade';
import SwipeBack from '@/components/swipeBack';
import { playIntro, useRise } from '@/hooks/useScreenIntro';
import DeckPicker from '@/components/deck/deckPicker';
import { InviteSheet } from '@/components/room/inviteView';
import {
  AddOpponent,
  OpponentDeck,
  OpponentShare,
  useMatchOpponent,
} from '@/components/match/opponentDecks';
import type { Deck } from '@/lib/decks';
import { addMatchDeck } from '@/lib/matchRoom';
import { matchHistoryCache } from '@/lib/sessionCache';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'ready'; vm: MatchDetailVM; bestOf: 1 | 3; endedAt: string }
  | { kind: 'missing' }
  | { kind: 'error' };

/** How long after a match it can still be given to the opponent. */
const GIVE_MS = 24 * 60 * 60 * 1000;
const isRecent = (endedAt: string) => Date.now() - Date.parse(endedAt) < GIVE_MS;

const RESULT: Record<Result, { bar: string; badge: string; text: string }> = {
  win: { bar: 'bg-win', badge: 'bg-win-tint', text: 'text-win-text' },
  loss: { bar: 'bg-loss', badge: 'bg-loss-tint', text: 'text-loss-text' },
  draw: { bar: 'bg-draw', badge: 'bg-draw-tint', text: 'text-draw-text' },
};

/**
 * Match detail (from "View details" on a History row): the result, a per-game
 * breakdown with each game's score graph, and the deck you played.
 *
 * Played in match mode, it also has the opponent's deck (if they share it) and
 * the switch for yours. A match only you have can be given to them for a day.
 */
const MatchDetail = () => {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [sharing, setSharing] = useState(false);
  const [state, setState] = useState<LoadState>({ kind: 'loading' });

  const resultIntro = useSharedValue(0);
  const gamesIntro = useSharedValue(0);
  const deckIntro = useSharedValue(0);
  const resultStyle = useRise(resultIntro);
  const gamesStyle = useRise(gamesIntro);
  const deckStyle = useRise(deckIntro);

  const load = useCallback(() => {
    let active = true;
    setState({ kind: 'loading' });
    fetchMatch(id)
      .then((m) => {
        if (!active) return;
        setState(
          m
            ? {
                kind: 'ready',
                vm: toMatchDetailVM(m),
                bestOf: m.best_of === 3 ? 3 : 1,
                endedAt: m.ended_at,
              }
            : { kind: 'missing' },
        );
        if (m) playIntro([resultIntro, gamesIntro, deckIntro]);
      })
      .catch(() => {
        if (active) setState({ kind: 'error' });
      });
    return () => {
      active = false;
    };
  }, [id, resultIntro, gamesIntro, deckIntro]);

  useEffect(load, [load]);

  // Notes save straight to Postgres (the match is long since saved), then the
  // screen keeps what was stored. Errors reach the field, which says so.
  const saveMatchNote = async (text: string) => {
    if (state.kind !== 'ready') return;
    const notes = await updateMatchNote(state.vm.id, text);
    setState((cur) => (cur.kind === 'ready' ? { ...cur, vm: { ...cur.vm, notes } } : cur));
  };
  const saveGameNote = async (gameId: string, text: string) => {
    const notes = await updateGameNote(gameId, text);
    setState((cur) =>
      cur.kind === 'ready'
        ? {
            ...cur,
            vm: {
              ...cur.vm,
              detailGames: cur.vm.detailGames.map((g) => (g.id === gameId ? { ...g, notes } : g)),
            },
          }
        : cur,
    );
  };

  // Match mode: whoever has the other copy of this match.
  const { opponent, setOpponent, reload: reloadOpponent } = useMatchOpponent(id);
  const [inviting, setInviting] = useState(false);
  const addDeck = async (deck: Deck | null) => {
    if (!deck) return;
    try {
      await addMatchDeck(id, deck.versionId);
      load();
      reloadOpponent();
      void matchHistoryCache.refresh();
    } catch {
      Alert.alert('Could not save', 'Please check your connection and try again.');
    }
  };

  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/history');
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
        <Text className="flex-1 font-display-bold text-lg text-ink-primary">
          Match detail
        </Text>
        {state.kind === 'ready' && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Share match"
            onPress={() => setSharing(true)}
            hitSlop={8}
            className="h-10 w-10 items-center justify-center rounded-xl border border-border bg-elevated active:bg-surface"
          >
            <Icon name="share" size={17} className="text-ink-secondary" />
          </TouchableOpacity>
        )}
      </View>

      {state.kind === 'ready' ? (
        <AndroidKeyboardAvoider>
          <ScrollView
            // Notes are written in place at the bottom: keep the field above
            // the keyboard; a tap anywhere else or a drag dismisses it, which
            // saves the note (the default keyboardShouldPersistTaps).
            automaticallyAdjustKeyboardInsets
            keyboardDismissMode="interactive"
            contentContainerStyle={{
              paddingHorizontal: 16,
              paddingTop: 8,
              paddingBottom: insets.bottom + 32,
            }}
            showsVerticalScrollIndicator={false}
          >
            {/* A tap on empty space ends editing a note (which saves it) — even
                with a hardware keyboard, where there's no keyboard to dismiss. */}
            <Pressable accessible={false} onPress={Keyboard.dismiss}>
              <Animated.View style={resultStyle}>
                <ResultCard vm={state.vm} />
              </Animated.View>

              <Animated.View style={gamesStyle}>
                <Text className="mb-2 mt-6 font-display text-base text-ink-secondary">
                  Games
                </Text>
                <View className="overflow-hidden rounded-2xl border border-border bg-surface">
                  {state.vm.detailGames.map((g, i) => (
                    <GameCard key={g.n} game={g} first={i === 0} />
                  ))}
                </View>
              </Animated.View>

              <Animated.View style={deckStyle}>
                <Text className="mb-2 mt-6 font-display text-base text-ink-secondary">
                  Your deck
                </Text>
                <DeckCard
                  vm={state.vm}
                  onOpen={(deck) => router.push(deckHref(deck))}
                  onAdd={(deck) => void addDeck(deck)}
                />
                {opponent && state.vm.deck && (
                  <View className="mt-2.5">
                    <OpponentShare matchId={id} opponent={opponent} onChange={setOpponent} />
                  </View>
                )}
                {opponent && (
                  <OpponentDeck
                    matchId={id}
                    opponent={opponent}
                    legend={state.vm.opponentLegend}
                  />
                )}
                {opponent === null && isRecent(state.endedAt) && (
                  <AddOpponent onPress={() => setInviting(true)} />
                )}

                <Text className="mb-2 mt-6 font-display text-base text-ink-secondary">
                  Notes
                </Text>
                {/* Written in place. A Bo1 has a round note only — its one game is
                    the round — unless an older game note exists. */}
                <View className="overflow-hidden rounded-2xl border border-border bg-surface">
                  <InlineNote
                    label="Round"
                    note={state.vm.notes}
                    placeholder="How did the round go?"
                    onSave={saveMatchNote}
                  />
                  {state.vm.detailGames
                    .filter((g) => state.vm.format === 'BO3' || g.notes)
                    .map((g) => (
                      <View key={g.id} className="border-t border-border/60">
                        <InlineNote
                          label={`Game ${g.n}`}
                          note={g.notes}
                          onSave={(text) => saveGameNote(g.id, text)}
                        />
                      </View>
                    ))}
                </View>
              </Animated.View>
            </Pressable>
          </ScrollView>
        </AndroidKeyboardAvoider>
      ) : (
        <View className="flex-1 items-center justify-center px-8">
          {state.kind === 'loading' ? (
            <Text className="text-sm text-ink-tertiary">Loading match…</Text>
          ) : (
            <>
              <Text className="text-center text-sm text-ink-secondary">
                {state.kind === 'missing'
                  ? "This match doesn't exist or isn't yours."
                  : "Couldn't load this match. Check your connection."}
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

      {state.kind === 'ready' && inviting && (
        <InviteSheet
          matchId={id}
          bestOf={state.bestOf}
          legend={state.vm.yourLegend}
          onClose={() => setInviting(false)}
          onDelivered={() => {
            load();
            reloadOpponent();
            void matchHistoryCache.refresh();
          }}
        />
      )}
      {state.kind === 'ready' && (
        <ShareSheet
          visible={sharing}
          onClose={() => setSharing(false)}
          match={{
            result: state.vm.result,
            title: state.vm.title,
            score: state.vm.score,
            you: { name: state.vm.you, legend: state.vm.yourLegend },
            them: { name: state.vm.opponent, legend: state.vm.opponentLegend },
            format: state.vm.formatLong,
            date: state.vm.dateLong,
            deck: state.vm.deck?.name ?? null,
            games: state.vm.detailGames,
          }}
        />
      )}
      <NavBarShade />
    </SwipeBack>
  );
};

/**
 * The match as a versus banner, edge to edge (`VersusBanner`), then format,
 * date and clock as one quiet line.
 */
const ResultCard = ({ vm }: { vm: MatchDetailVM }) => {
  const r = RESULT[vm.result];
  return (
    <View>
      <VersusBanner
        you={{ name: vm.you, legend: vm.yourLegend }}
        them={{ name: vm.opponent, legend: vm.opponentLegend }}
        outcome={vm.result}
        title={vm.title}
        titleClass={r.text}
        score={vm.score}
        className="-mx-4"
        accessibilityLabel={`${vm.title}, ${vm.score}. ${vm.you} with ${
          vm.yourLegend?.name ?? 'no legend'
        } versus ${vm.opponent} with ${vm.opponentLegend?.name ?? 'no legend'}`}
      />

      <View className="mt-3 flex-row flex-wrap items-center gap-x-2 gap-y-1">
        <Text className="text-[13px] text-ink-secondary">{vm.formatLong}</Text>
        <Text className="text-[13px] text-ink-tertiary">·</Text>
        <Text className="text-[13px] text-ink-secondary">{vm.dateLong}</Text>
        {vm.timer && (
          <>
            <Text className="text-[13px] text-ink-tertiary">·</Text>
            <Text className="text-[13px] text-ink-secondary">
              played {vm.timer.played} of {vm.timer.limit}
            </Text>
            {vm.timer.overtime && <Text className="text-[13px] text-loss-text">· overtime</Text>}
          </>
        )}
      </View>
    </View>
  );
};

/**
 * The deck you played, linking to its list AS PLAYED (the pinned version) —
 * or the way to add one (any of yours; the match then takes its legend). Says so when the deck was edited since.
 */
const DeckCard = ({
  vm,
  onOpen,
  onAdd,
}: {
  vm: MatchDetailVM;
  onOpen: (deck: HistoryDeckVM) => void;
  onAdd: (deck: Deck | null) => void;
}) => {
  if (!vm.deck) {
    return (
      <DeckPicker
        value={null}
        onChange={onAdd}
        noneLabel={null}
        title="Add your deck"
        renderTrigger={(open) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add your deck"
            onPress={open}
            className="relative min-h-[64px] flex-row items-center gap-3 overflow-hidden rounded-2xl border border-border bg-surface px-4 py-3 active:opacity-80"
          >
            {vm.yourLegend && <CardBackdrop card={vm.yourLegend} />}
            <View className="flex-1">
              <Text className="font-display-bold text-[17px] text-ink-primary">Add your deck</Text>
              {vm.yourLegend && (
                <Text className="text-[13px] text-ink-secondary" numberOfLines={1}>
                  {vm.yourLegend.name}
                </Text>
              )}
            </View>
            <View className="h-8 w-8 items-center justify-center rounded-full bg-background/70">
              <Icon name="plus" size={16} className="text-ink-primary" />
            </View>
          </Pressable>
        )}
      />
    );
  }
  const deck = vm.deck;
  // The whole card opens the list as played; deleted since: named, not linked.
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Open decklist ${deck.name}`}
      disabled={deck.deleted}
      onPress={() => onOpen(deck)}
      className="relative min-h-[64px] flex-row items-center gap-3 overflow-hidden rounded-2xl border border-border bg-surface px-4 py-3 active:opacity-80"
    >
      {vm.yourLegend && <CardBackdrop card={vm.yourLegend} />}
      <View className="flex-1">
        <View className="flex-row items-center gap-2">
          <Text className="flex-shrink font-display-bold text-[17px] text-ink-primary" numberOfLines={1}>
            {deck.name}
          </Text>
          {deck.edited && (
            <View className="rounded-full bg-background/70 px-2 py-0.5">
              <Text className="font-display text-[11px] text-ink-secondary">Older version</Text>
            </View>
          )}
        </View>
        {vm.yourLegend && (
          <Text className="text-[13px] text-ink-secondary" numberOfLines={1}>
            {vm.yourLegend.name}
          </Text>
        )}
      </View>
      {deck.deleted ? (
        <View className="rounded-md bg-background/70 px-2 py-1">
          <Text className="text-[12px] text-ink-tertiary">Deleted</Text>
        </View>
      ) : (
        <View className="h-8 w-8 items-center justify-center rounded-full bg-background/70">
          <Icon name="chevron-right" size={16} className="text-ink-primary" />
        </View>
      )}
    </Pressable>
  );
};

export default MatchDetail;
