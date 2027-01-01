import { Keyboard, Pressable, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '@/contexts/authContext';
import { useMatch } from '@/contexts/matchContext';
import { longDate, resultFor, TITLE, toDetailGameVM } from '@/lib/matchDetailView';
import VersusBanner from './match/versusBanner';
import ShareSheet from './share/shareSheet';
import Icon from './icon';
import GameCard from './match/gameCard';
import { InviteSheet } from './room/inviteView';
import { AddOpponent, OpponentDeck, OpponentShare, useMatchOpponent } from './match/opponentDecks';
import InlineNote from './match/inlineNote';
import { riseIn } from './transitions';
import React, { useState } from 'react';
import AndroidKeyboardAvoider from '@/components/androidKeyboardAvoider';
import { useAndroidBack } from '@/hooks/useAndroidBack';

// `background` mirrored for gradient stops: a shade under the status bar, so
// the time and battery read over bright art.
const STATUS_SHADE = ['#0D1B2AB3', '#0D1B2A00'] as const;

const RESULT_TEXT = {
  win: 'text-win-text',
  loss: 'text-loss-text',
  draw: 'text-draw-text',
} as const;

/**
 * Shown when a match is over. Built like the match detail it becomes — and
 * the between-games break before it — so the three read as one: the versus
 * banner, full bleed under the status bar, with the result ("Victory") over
 * the final score (a Bo1's points, a Bo3's games); then the Games card (each
 * game's line, tap for its score graph), and — signed in — the notes, written
 * in place. "Done" is pinned at the bottom, always in reach.
 *
 * The match was saved the moment it ended; notes added here re-sync (see
 * MatchSync). Done clears it from memory and returns to idle.
 */
const MatchOverview = () => {
  const { match, endMatch, rematch, setGameNote, setMatchNote } = useMatch();
  const { status } = useAuth();
  const [sharing, setSharing] = useState(false);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const authed = status === 'authed';
  const { opponent: linked, setOpponent: setLinked, reload } = useMatchOpponent(match?.id ?? '', {
    enabled: authed && match !== null,
    wait: match?.room !== undefined,
  });
  const [inviting, setInviting] = useState(false);
  // Android's back button works like Done: ends note editing first, then
  // leaves (instead of closing the app from the Home tab).
  useAndroidBack(() => {
    const focused = TextInput.State.currentlyFocusedInput();
    if (focused) TextInput.State.blurTextInput(focused);
    else endMatch();
  });
  if (!match) return null;

  const [p1, p2] = match.players;
  const you = p1?.name ?? 'You';
  const opponent = p2?.name ?? 'Opponent';
  // p1 is always you: the result, the score order and the dimmed side follow.
  const result = resultFor(match.winnerId);
  const first = match.games[0];
  const score =
    match.bestOf === 1
      ? `${first?.scoresAtEnd.p1 ?? 0}–${first?.scoresAtEnd.p2 ?? 0}`
      : `${p1?.gameWins ?? 0}–${p2?.gameWins ?? 0}`;

  const games = match.games.map((g, i) =>
    toDetailGameVM(
      {
        id: g.id,
        n: i + 1,
        scores: g.scoresAtEnd,
        winnerId: g.winnerId,
        startedAt: g.startedAt,
        endedAt: g.endedAt,
        events: g.events,
        notes: g.notes ?? null,
      },
      opponent,
    ),
  );

  // While a note is being typed, Done (or Rematch)
  // first ends editing (its blur saves the
  // note) — also with a hardware keyboard, where no keyboard is showing.
  const leaveWith = (action: () => void) => () => {
    const focused = TextInput.State.currentlyFocusedInput();
    if (focused) {
      TextInput.State.blurTextInput(focused);
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    action();
  };

  return (
    <View className="flex-1 bg-background">
      {/* Notes are written in place: keep a field above the keyboard; a tap
          on empty space or a drag ends editing (which saves the note). */}
      <AndroidKeyboardAvoider>
        <ScrollView
          automaticallyAdjustKeyboardInsets
          keyboardDismissMode="interactive"
          contentContainerStyle={{ paddingBottom: 24 }}
          showsVerticalScrollIndicator={false}
        >
          <Pressable accessible={false} onPress={Keyboard.dismiss}>
            <Animated.View entering={FadeIn.duration(400)}>
              <VersusBanner
                you={{ name: you, legend: p1?.legend ?? null }}
                them={{ name: opponent, legend: p2?.legend ?? null }}
                outcome={result}
                title={TITLE[result]}
                titleClass={RESULT_TEXT[result]}
                score={score}
                large
                height={insets.top + 280}
                accessibilityLabel={`Match complete. ${TITLE[result]}, ${score}. ${you} versus ${opponent}.`}
              />
              <LinearGradient
                colors={STATUS_SHADE}
                pointerEvents="none"
                style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top + 36 }}
              />
            </Animated.View>

            <View className="px-4">
              <Animated.View entering={riseIn(0)}>
                <Text className="mt-3 text-[13px] text-ink-secondary">
                  Match complete · Best of {match.bestOf}
                </Text>

                <Text className="mb-2 mt-6 font-display text-base text-ink-secondary">Games</Text>
                <View className="overflow-hidden rounded-2xl border border-border bg-surface">
                  {games.map((g, i) => (
                    <GameCard key={g.id} game={g} first={i === 0} />
                  ))}
                </View>
              </Animated.View>

              {/* Match mode: both have it, or the way to give it to them. */}
              {authed && (
                <Animated.View entering={riseIn(1)}>
                  {linked ? (
                    <>
                      <View className="mt-5 flex-row items-center gap-2">
                        <Icon name="check" size={15} className="text-win-text" />
                        <Text className="text-[14px] text-win-text">
                          Saved for you and {linked.name ?? 'your opponent'}
                        </Text>
                      </View>
                      <OpponentDeck
                        matchId={match.id}
                        opponent={linked}
                        legend={p2?.legend ?? null}
                      />
                      {p1?.deck && (
                        <View className="mt-2.5">
                          <OpponentShare
                            matchId={match.id}
                            opponent={linked}
                            onChange={setLinked}
                          />
                        </View>
                      )}
                    </>
                  ) : match.room ? (
                    <Text className="mt-5 text-[14px] text-ink-secondary">
                      {p2?.name ?? 'Your opponent'} gets this match too.
                    </Text>
                  ) : (
                    <AddOpponent onPress={() => setInviting(true)} />
                  )}
                </Animated.View>
              )}

              {/* Notes while it's fresh — each game (the last one has had no
                  between-games screen) and the round. A Bo1 gets the round
                  note only: its one game IS the round. Signed-in only. */}
              {status === 'authed' && (
                <Animated.View entering={riseIn(1)}>
                  <Text className="mb-2 mt-6 font-display text-base text-ink-secondary">Notes</Text>
                  <View className="overflow-hidden rounded-2xl border border-border bg-surface">
                    <InlineNote
                      label="Round"
                      note={match.notes ?? null}
                      placeholder="How did the round go?"
                      onSave={async (text) => setMatchNote(text)}
                    />
                    {match.bestOf > 1 &&
                      match.games.map((game, i) => (
                        <View key={game.id} className="border-t border-border/60">
                          <InlineNote
                            label={`Game ${i + 1}`}
                            note={game.notes ?? null}
                            onSave={async (text) => setGameNote(i, text)}
                          />
                        </View>
                      ))}
                  </View>
                </Animated.View>
              )}

              {/* A guest's match ends here and is gone — Done discards it and
                  nothing was ever written. This is the moment that loss is
                  actually felt, so it's the moment worth saying so. */}
              {status === 'guest' && (
                <Animated.View entering={riseIn(1)}>
                  <TouchableOpacity
                    accessibilityRole="button"
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      router.push('/login');
                    }}
                    className="mt-6 rounded-2xl border border-border bg-surface px-5 py-4 active:bg-elevated"
                  >
                    <Text className="text-center text-sm text-ink-secondary">
                      This match wasn&apos;t saved.{' '}
                      <Text className="font-display text-accent">Sign in</Text> to keep your
                      history.
                    </Text>
                  </TouchableOpacity>
                </Animated.View>
              )}
            </View>
          </Pressable>
        </ScrollView>
      </AndroidKeyboardAvoider>

      {/* Pinned, so it's in reach however long the notes run. */}
      <View
        className="flex-row gap-3 border-t border-border/60 bg-background px-4 pt-3"
        style={{ paddingBottom: insets.bottom + 12 }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Share match"
          onPress={() => setSharing(true)}
          className="h-14 w-14 items-center justify-center rounded-full border border-border bg-surface active:bg-elevated"
        >
          <Icon name="share" size={20} className="text-ink-primary" />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={leaveWith(rematch)}
          className="h-14 flex-1 flex-row items-center justify-center gap-2 rounded-full border border-border bg-surface active:bg-elevated"
        >
          <Icon name="repeat" size={17} className="text-ink-primary" />
          <Text className="font-display-bold text-base text-ink-primary">Rematch</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={leaveWith(endMatch)}
          className="h-14 flex-1 items-center justify-center rounded-full bg-accent active:bg-accent-strong"
        >
          <Text className="font-display-bold text-base text-background">Done</Text>
        </Pressable>
      </View>

      {inviting && (
        <InviteSheet
          matchId={match.id}
          bestOf={match.bestOf}
          legend={p1?.legend ?? null}
          onClose={() => setInviting(false)}
          onDelivered={reload}
        />
      )}
      <ShareSheet
        visible={sharing}
        onClose={() => setSharing(false)}
        match={{
          result,
          title: TITLE[result],
          score,
          you: { name: you, legend: p1?.legend ?? null },
          them: { name: opponent, legend: p2?.legend ?? null },
          format: `Best of ${match.bestOf}`,
          date: longDate(match.endedAt ?? match.startedAt),
          deck: p1?.deck?.name ?? null,
          games,
        }}
      />
    </View>
  );
};

export default MatchOverview;
