import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Keyboard,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeepAwake } from 'expo-keep-awake';
import * as Haptics from 'expo-haptics';
import {
  ROOM_CODE_LENGTH,
  cleanRoomCode,
  formatRoomCode,
  splitCardName,
  type CardRef,
} from '@riftlog/core';
import { useAuth } from '@/contexts/authContext';
import { useProfile } from '@/contexts/profileContext';
import { LegendPortrait } from '@/components/deck/cardArt';
import DeckPicker from '@/components/deck/deckPicker';
import { LegendSheet } from '@/components/match/legendPicker';
import AndroidKeyboardAvoider from '@/components/androidKeyboardAvoider';
import CodeScanner from '@/components/room/codeScanner';
import PulseText from '@/components/room/pulseText';
import ShareRow from '@/components/room/shareSwitch';
import Icon from '@/components/icon';
import { CTA_GLOW } from '@/components/ctaGlow';
import { useAndroidBack } from '@/hooks/useAndroidBack';
import { useKeyboardHeight } from '@/hooks/useKeyboardHeight';
import { useMatchRoom } from '@/hooks/useMatchRoom';
import type { Deck } from '@/lib/decks';
import {
  joinRoom,
  joinedMatch,
  leaveRoom,
  readyInRoom,
  unreadyInRoom,
  type JoinError,
  type Room,
} from '@/lib/matchRoom';
import { registerPush } from '@/lib/push';
import { matchHistoryCache } from '@/lib/sessionCache';

const JOIN_ERROR: Record<JoinError, string> = {
  not_found: "That code doesn't work. Check it with your opponent.",
  own_room: 'This is your own code. Your opponent has to enter it.',
  full: 'Someone else has already joined this match.',
  rate_limited: 'Too many tries. Wait a few minutes.',
};
const OFFLINE = "Couldn't connect. Check your connection.";

/**
 * Join someone's match: scan or type the code, pick your deck or a legend,
 * say you're ready. The other phone keeps score; the match lands in your
 * history when it's over. Opened from the setup sheet, or by a code scanned with the
 * phone's own camera (`/join?code=`).
 */
const Join = () => {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { status } = useAuth();
  const { code: linked } = useLocalSearchParams<{ code?: string }>();
  const { room, closed, setRoom } = useMatchRoom();
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const leave = () => {
    if (!room || room.started || room.delivered) return close();
    const go = () => {
      leaveRoom(room.id).catch(() => {});
      close();
    };
    if (!room.guestReady) return go();
    Alert.alert('Leave this match?', "It won't be saved to your history.", [
      { text: 'Stay', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: go },
    ]);
  };
  useAndroidBack(leave);

  const join = async (code: string) => {
    if (joining) return false;
    setJoining(true);
    setError(null);
    try {
      const result = await joinRoom(code);
      if (typeof result === 'string') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        setError(JOIN_ERROR[result]);
      } else {
        Keyboard.dismiss();
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setRoom(result);
        return true;
      }
    } catch {
      setError(OFFLINE);
    } finally {
      setJoining(false);
    }
    return false;
  };

  // A scanned link brings its code along.
  const tried = useRef<string | null>(null);
  useEffect(() => {
    const code = cleanRoomCode(linked ?? '');
    if (status !== 'authed' || code.length !== ROOM_CODE_LENGTH || tried.current === code) return;
    tried.current = code;
    void join(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linked, status]);

  // Played, so closing this doesn't go back to setting up a match.
  const played = room?.started || room?.delivered;
  useEffect(() => {
    if (played) joinedMatch.current = true;
  }, [played]);

  // It's over, and yours: open it.
  const matchId = room?.delivered ? room.matchId : null;
  useEffect(() => {
    if (!matchId) return;
    void matchHistoryCache.refresh();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.replace({ pathname: '/matches/[id]', params: { id: matchId } });
  }, [matchId, router]);

  const host = room?.hostName ?? 'your opponent';
  const title = !room
    ? 'Join a match'
    : room.finished
      ? `Add match with ${host}`
      : `Match with ${host}`;

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top + 12 }}>
      <View className="flex-row items-center justify-between gap-3 px-5 pb-3">
        <Text
          className="flex-1 font-display-bold text-[24px] tracking-tight text-ink-primary"
          numberOfLines={1}
        >
          {title}
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={room ? 'Leave' : 'Close'}
          onPress={leave}
          hitSlop={8}
          className="h-9 w-9 items-center justify-center rounded-full border border-border bg-elevated"
        >
          <Icon name="x" size={17} className="text-ink-secondary" />
        </TouchableOpacity>
      </View>

      {status === 'guest' ? (
        <View className="flex-1 items-center justify-center gap-4 px-8">
          <Text className="text-center text-[15px] text-ink-secondary">
            Sign in to join a match.
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => router.push('/login')}
            className="rounded-full bg-accent px-8 py-3.5"
          >
            <Text className="font-display-bold text-base text-background">Sign in</Text>
          </TouchableOpacity>
        </View>
      ) : !room ? (
        <EnterCode
          error={error ?? (closed ? 'Your opponent closed this match.' : null)}
          busy={joining}
          onJoin={join}
        />
      ) : room.guestReady ? (
        <Waiting room={room} onRoom={setRoom} />
      ) : (
        <Choose room={room} onRoom={setRoom} />
      )}
    </View>
  );
};

const EnterCode = ({
  error,
  busy,
  onJoin,
}: {
  error: string | null;
  busy: boolean;
  /** false = it didn't work. */
  onJoin: (code: string) => Promise<boolean>;
}) => {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [code, setCode] = useState('');
  const type = (text: string) => {
    const next = cleanRoomCode(text);
    setCode(next);
    if (next.length !== ROOM_CODE_LENGTH || next === code) return;
    // A wrong code goes, so the next try starts empty.
    void onJoin(next).then((ok) => {
      if (!ok) setCode('');
    });
  };
  // While typing, the camera makes room for the field.
  const typing = useKeyboardHeight() > 0;
  return (
    <AndroidKeyboardAvoider>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          flexGrow: 1,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 18,
          padding: 20,
          paddingBottom: insets.bottom + 24,
        }}
      >
        {!typing && (
          <CodeScanner
            size={Math.min(width - 64, height * 0.4)}
            paused={busy}
            onCode={(scanned) => void onJoin(scanned)}
          />
        )}
        <Text className="text-[14px] text-ink-secondary">
          {typing ? 'Enter the code' : 'or enter the code'}
        </Text>
        <TextInput
          value={code.length > 3 ? formatRoomCode(code) : code}
          onChangeText={type}
          placeholder="––– –––"
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          spellCheck={false}
          returnKeyType="done"
          accessibilityLabel="Room code"
          className="h-16 w-full rounded-2xl border border-border bg-elevated text-center font-mono text-[28px] tracking-widest text-ink-primary placeholder:text-ink-tertiary"
        />
        <Text
          accessibilityLiveRegion="polite"
          className="min-h-[40px] text-center text-[14px] text-loss-text"
        >
          {busy ? '' : (error ?? '')}
        </Text>
      </ScrollView>
    </AndroidKeyboardAvoider>
  );
};

/** Your deck, or just a legend, and whether the host may see the list. */
const Choose = ({ room, onRoom }: { room: Room; onRoom: (room: Room) => void }) => {
  const insets = useSafeAreaInsets();
  const { profile } = useProfile();
  const [deck, setDeck] = useState<Deck | null>(null);
  const [legend, setLegend] = useState<CardRef | null>(null);
  const [share, setShare] = useState(profile?.shareDecks ?? false);
  const [picking, setPicking] = useState(false);
  const [sending, setSending] = useState(false);

  const chosen = deck ? deck.list.legend : legend;
  const ready = async () => {
    if (!chosen || sending) return;
    setSending(true);
    try {
      const ok = await readyInRoom(room.id, {
        deckVersionId: deck?.versionId ?? null,
        legend: chosen,
        share: deck !== null && share,
      });
      if (!ok) {
        Alert.alert('Too late', 'This match has already started or was closed.');
        return;
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onRoom({ ...room, guestReady: true, guestLegend: chosen });
      // Now it's clear what a notification is for: the match being saved.
      registerPush({ ask: true }).catch(() => {});
    } catch {
      Alert.alert('Could not connect', 'Please check your connection and try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 10 }}>
        <Text className="font-display text-base text-ink-secondary">Your deck</Text>
        <DeckPicker
          value={deck}
          onChange={(next) => {
            setDeck(next);
            if (next) setLegend(null);
          }}
          defaultDeckId={profile?.defaultDeckId ?? null}
          preselect
        />
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityState={{ selected: !deck && legend !== null }}
          onPress={() => setPicking(true)}
          className={`min-h-[64px] flex-row items-center gap-3 rounded-2xl border bg-surface px-4 py-2.5 ${
            !deck && legend ? 'border-accent' : 'border-border'
          }`}
        >
          <View className="h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-elevated">
            {!deck && legend ? (
              <LegendPortrait card={legend} />
            ) : (
              <Icon name="plus" size={18} className="text-ink-secondary" />
            )}
          </View>
          <View className="flex-1">
            <Text className="font-display text-[16px] text-ink-primary" numberOfLines={1}>
              {!deck && legend ? legend.name : 'Just a legend'}
            </Text>
            <Text className="text-[13px] text-ink-secondary">
              {!deck && legend ? 'No deck' : 'Play without a saved deck'}
            </Text>
          </View>
          <Icon name="chevron-right" size={16} className="text-ink-tertiary" />
        </TouchableOpacity>
        {deck && (
          <ShareRow
            label={`Show my deck to ${room.hostName ?? 'my opponent'}`}
            hint={room.finished ? undefined : 'After the match'}
            value={share}
            onChange={setShare}
          />
        )}
      </ScrollView>
      <View
        className="border-t border-border/60 px-5 pt-3"
        style={{ paddingBottom: insets.bottom + 12 }}
      >
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityState={{ disabled: !chosen || sending }}
          disabled={!chosen || sending}
          onPress={() => void ready()}
          style={chosen ? CTA_GLOW : undefined}
          className={`h-14 items-center justify-center rounded-full ${chosen ? 'bg-accent' : 'bg-elevated'}`}
        >
          <Text
            className={`font-display-bold text-base ${chosen ? 'text-background' : 'text-ink-tertiary'}`}
          >
            {!chosen
              ? 'Choose a deck or a legend'
              : room.finished
                ? 'Save to my history'
                : "I'm ready"}
          </Text>
        </TouchableOpacity>
      </View>
      <LegendSheet
        visible={picking}
        onClose={() => setPicking(false)}
        value={deck ? null : legend}
        onChange={(next) => {
          setLegend(next);
          if (next) setDeck(null);
        }}
        title="Your legend"
      />
    </>
  );
};

/** Ready: both legends, and where the match stands on the other phone. */
const Waiting = ({ room, onRoom }: { room: Room; onRoom: (room: Room) => void }) => {
  useKeepAwake();
  const insets = useSafeAreaInsets();
  const change = async () => {
    try {
      if (await unreadyInRoom(room.id)) onRoom({ ...room, guestReady: false });
      else Alert.alert('Too late', 'The match has already started.');
    } catch {
      Alert.alert('Could not connect', 'Please check your connection and try again.');
    }
  };
  return (
    <>
      <View className="flex-1 px-5 pt-2">
        <View className="relative flex-row gap-3">
          <Side name="You" legend={room.guestLegend} />
          <Side name={room.hostName ?? 'Opponent'} legend={room.hostLegend} />
          <View
            pointerEvents="none"
            style={{ top: 78, left: '50%', marginLeft: -20 }}
            className="absolute h-10 w-10 items-center justify-center rounded-full border border-border bg-background"
          >
            <Text className="font-display-bold text-[13px] text-ink-primary">VS</Text>
          </View>
        </View>
        <View className="mt-10 items-center gap-2">
          <Text className="font-display-bold text-[22px] text-ink-primary">
            {room.started ? 'Match running' : "You're in"}
          </Text>
          <PulseText>
            {room.started
              ? "You'll get it when it's over"
              : `Waiting for ${room.hostName ?? 'your opponent'} to start`}
          </PulseText>
        </View>
      </View>
      {!room.started && (
        <View className="px-5" style={{ paddingBottom: insets.bottom + 12 }}>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => void change()}
            className="h-14 items-center justify-center rounded-full border border-border bg-surface"
          >
            <Text className="font-display-bold text-base text-ink-primary">Change deck</Text>
          </TouchableOpacity>
        </View>
      )}
    </>
  );
};

const Side = ({ name, legend }: { name: string; legend: CardRef | null }) => (
  <View className="flex-1 gap-2">
    <View
      style={{ height: 196 }}
      className="items-center justify-center overflow-hidden rounded-2xl border border-border bg-surface"
    >
      {legend ? (
        <LegendPortrait card={legend} />
      ) : (
        <Icon name="user" size={36} className="text-border" />
      )}
    </View>
    <Text className="text-center font-display-bold text-[16px] text-ink-primary" numberOfLines={1}>
      {name}
    </Text>
    <Text className="-mt-1.5 text-center text-[13px] text-ink-secondary" numberOfLines={1}>
      {legend ? splitCardName(legend.name).head : ' '}
    </Text>
  </View>
);

export default Join;
