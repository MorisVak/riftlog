import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { fetchRoom, type Room } from '@/lib/matchRoom';

const POLL_MS = 2000;

/**
 * A room, read again every two seconds while the app is open, until the other
 * player has the match. A failed read keeps what's there (bad reception at the
 * table). `room` is null without one, and once it was closed.
 */
export function useMatchRoom() {
  const [room, setRoom] = useState<Room | null>(null);
  const [closed, setClosed] = useState(false);
  const id = room?.id ?? null;
  const done = room?.delivered ?? false;

  useEffect(() => {
    if (!id || done) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const read = async () => {
      if (AppState.currentState !== 'background') {
        try {
          const next = await fetchRoom(id);
          if (!active) return;
          // Another room, or an answer of our own, may have come first.
          setRoom((cur) => (cur?.id === id ? next : cur));
          if (!next) setClosed(true);
        } catch {
          // Try again below.
        }
      }
      if (active) timer = setTimeout(() => void read(), POLL_MS);
    };
    timer = setTimeout(() => void read(), POLL_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [id, done]);

  const enter = (next: Room | null) => {
    setClosed(false);
    setRoom(next);
  };
  return { room, closed, setRoom: enter };
}
