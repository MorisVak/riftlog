import React, { useEffect, useRef, useState } from 'react';
import { Modal, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import * as Haptics from 'expo-haptics';
import { formatRoomCode, roomLink, type CardRef } from '@riftlog/core';
import Icon from '@/components/icon';
import QrCode from './qrCode';
import PulseText from './pulseText';
import { usePageSheetInsets } from '@/lib/pageSheetInsets';
import { createRoom, leaveRoom, type Room } from '@/lib/matchRoom';
import { flushOutbox } from '@/lib/sync';
import { useMatchRoom } from '@/hooks/useMatchRoom';

/** The QR code and the room code, for the other player to join with. */
const InviteView = ({
  room,
  failed,
  onRetry,
  onClose,
  children,
}: {
  room: Room | null;
  failed: boolean;
  onRetry: () => void;
  onClose: () => void;
  /** At the bottom, e.g. "They don't have Riftlog". */
  children?: React.ReactNode;
}) => {
  // The other phone has to read this one.
  useKeepAwake();
  const { width, height } = useWindowDimensions();
  const size = Math.min(width - 96, height * 0.36, 300);
  const guest = room?.guestName ?? null;

  return (
    <View className="flex-1 px-5 pt-4">
      <View className="flex-row items-center justify-between">
        <Text className="font-display-bold text-[24px] text-ink-primary">Invite your opponent</Text>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={onClose}
          hitSlop={8}
          className="h-9 w-9 items-center justify-center rounded-full border border-border bg-elevated"
        >
          <Icon name="x" size={17} className="text-ink-secondary" />
        </TouchableOpacity>
      </View>

      <View className="flex-1 items-center justify-center gap-4">
        {failed ? (
          <>
            <Text className="text-center text-[15px] text-ink-secondary">
              {"Couldn't make a code. Check your connection."}
            </Text>
            <TouchableOpacity accessibilityRole="button" onPress={onRetry} className="px-4 py-2">
              <Text className="font-display text-[15px] text-accent">Try again</Text>
            </TouchableOpacity>
          </>
        ) : room?.delivered ? (
          <>
            <Icon name="check-circle" size={44} className="text-win-text" />
            <Text className="font-display-bold text-[21px] text-ink-primary">
              {guest ?? 'Your opponent'} has the match
            </Text>
          </>
        ) : guest ? (
          <>
            <Text className="font-display-bold text-[21px] text-ink-primary">{guest} is here</Text>
            <PulseText>Choosing a deck</PulseText>
          </>
        ) : room && !room.code ? (
          <>
            <Text className="text-[15px] text-ink-secondary">This code has expired.</Text>
            <TouchableOpacity accessibilityRole="button" onPress={onRetry} className="px-4 py-2">
              <Text className="font-display text-[15px] text-accent">New code</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text className="text-[15px] text-ink-secondary">Scan with Riftlog or the camera</Text>
            {room?.code ? (
              <QrCode value={roomLink(room.code)} size={size} />
            ) : (
              <View style={{ width: size, height: size }} className="rounded-2xl bg-surface" />
            )}
            <Text className="text-[14px] text-ink-secondary">or enter this code</Text>
            <Text
              accessibilityLabel={room?.code ? `Code ${room.code.split('').join(' ')}` : 'Loading'}
              className="font-mono text-[38px] tracking-widest text-ink-primary"
            >
              {room?.code ? formatRoomCode(room.code) : ' '}
            </Text>
            <PulseText>Waiting for your opponent</PulseText>
          </>
        )}
      </View>
      {children}
    </View>
  );
};

export default InviteView;

/**
 * Give a match that's already played to the opponent: a page sheet with its
 * code. Closing it without anyone in the room closes the room.
 */
export const InviteSheet = ({
  matchId,
  bestOf,
  legend,
  onClose,
  onDelivered,
}: {
  matchId: string;
  bestOf: 1 | 3;
  legend: CardRef | null;
  onClose: () => void;
  onDelivered: () => void;
}) => {
  const insets = usePageSheetInsets();
  const { room, setRoom } = useMatchRoom();
  const [failed, setFailed] = useState(false);
  const open = useRef(true);

  const create = async () => {
    setFailed(false);
    try {
      // Just finished: it may still be on its way to the server.
      await flushOutbox();
      const made = await createRoom({ bestOf, legend, matchId });
      if (open.current) setRoom(made);
      else if (!made.delivered) leaveRoom(made.id).catch(() => {});
    } catch {
      if (open.current) setFailed(true);
    }
  };
  useEffect(() => {
    open.current = true;
    void create();
    return () => {
      open.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchId]);

  const delivered = room?.delivered ?? false;
  useEffect(() => {
    if (!delivered) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onDelivered();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [delivered]);

  const close = () => {
    if (room && !room.guestName) leaveRoom(room.id).catch(() => {});
    onClose();
  };

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <View style={insets} className="flex-1 bg-background pb-10">
        <InviteView room={room} failed={failed} onRetry={() => void create()} onClose={close} />
      </View>
    </Modal>
  );
};
