import AsyncStorage from '@react-native-async-storage/async-storage';
import { isDeckList, type DeckList } from '@riftlog/core';

/**
 * The one unfinished deck: what's in the deckbuilder but not saved yet, so a
 * phone call or a closed app doesn't cost anyone their work. One key,
 * replaced on every change and removed on save, on "Discard" and on sign-out
 * (owner, 2026-12-27). Saved decks themselves are never kept on the device.
 */
const KEY = 'riftlog.deckDraft';

export type DeckDraft = {
  /** Whose it is: another account on this phone never sees it. */
  userId: string;
  /** The saved deck being edited, or null for a new one. */
  deckId: string | null;
  name: string;
  list: DeckList;
};

export async function readDeckDraft(userId: string): Promise<DeckDraft | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<DeckDraft>;
    if (v.userId !== userId || typeof v.name !== 'string' || !isDeckList(v.list)) return null;
    return { userId, deckId: v.deckId ?? null, name: v.name, list: v.list };
  } catch {
    return null;
  }
}

export async function writeDeckDraft(draft: DeckDraft): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(draft));
}

export async function clearDeckDraft(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}
