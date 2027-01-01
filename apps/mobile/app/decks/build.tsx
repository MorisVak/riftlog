import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Keyboard, Pressable, Text, TouchableOpacity, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  DECK_TARGETS,
  MAX_COPIES,
  MAX_SIDEBOARD,
  addCard,
  artByCard,
  cardsIn,
  cardOf,
  championCandidates,
  changeRune,
  chooseChampion,
  chooseLegend,
  copiesById,
  countsById,
  deckStats,
  dropOffLegend,
  emptyDeckList,
  keepBench,
  moveCard,
  refTo,
  removeCard,
  resortUnsorted,
  roomFor,
  runesLikePower,
  sameDeck,
  sectionTotals,
  setCardArt,
  splitBench,
  splitCardName,
  type BuildSection,
  type CatalogCard,
  type CatalogIndex,
  type DeckList,
  type Domain,
} from '@riftlog/core';
import CardFilterSheet, {
  ActiveFilters,
  FilterButton,
  NO_BROWSER_FILTER,
  activeFilters,
  type BrowserFilter,
} from '@/components/builder/cardFilterSheet';
import BuilderSearch from '@/components/builder/builderSearch';
import type { TileActions } from '@/components/builder/builderTile';
import CardBrowser, { whyFull } from '@/components/builder/cardBrowser';
import CardDetails from '@/components/builder/cardDetails';
import DeckSheet, { type DeckSheetTab } from '@/components/builder/deckSheet';
import { MiniCurve } from '@/components/builder/deckStatsView';
import type { OnMove } from '@/components/builder/moveButtons';
import PickGrid from '@/components/builder/pickGrid';
import QtyStepper from '@/components/builder/qtyStepper';
import ImportSheet from '@/components/builder/importSheet';
import RuneEditor from '@/components/builder/runeEditor';
import SaveSheet from '@/components/builder/saveSheet';
import CardArt from '@/components/deck/cardArt';
import type { DeckLayout } from '@/components/deck/deckView';
import { asDomain } from '@/components/deck/domain';
import Icon from '@/components/icon';
import { useAuth } from '@/contexts/authContext';
import { useCatalog } from '@/contexts/catalogContext';
import { useAndroidBack } from '@/hooks/useAndroidBack';
import { useKeyboardHeight } from '@/hooks/useKeyboardHeight';
import { clearDeckDraft, readDeckDraft, writeDeckDraft, type DeckDraft } from '@/lib/deckDraft';
import { createDeck, fetchDeck, listWithBench, saveBench, updateDeckList } from '@/lib/decks';
import { myDecksCache } from '@/lib/sessionCache';

type Session = {
  /** The saved deck being edited, or null for a new one. */
  deckId: string | null;
  name: string;
  /** What's saved now; null for a new deck. */
  before: DeckList | null;
  list: DeckList;
};

const UNDO_STEPS = 50;
const TOAST_MS = 1600;

/**
 * The deckbuilder (`/decks/build`): a new deck, or a saved one with
 * `?deckId=`. `?draft=1` goes on with the unfinished deck kept on the device.
 * This part only loads; `Builder` does the work.
 */
const BuildDeck = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { index } = useCatalog();
  const { deckId, draft: wantsDraft } = useLocalSearchParams<{
    deckId?: string;
    draft?: string;
  }>();
  const userId = user?.id ?? null;
  const [session, setSession] = useState<Session | null>(null);
  const [failed, setFailed] = useState(false);
  // Another unfinished deck is in the way. Asked on the page, not in an
  // Alert: one opening during the slide-in stopped the transition halfway.
  const [other, setOther] = useState<DeckDraft | null>(null);
  const [attempt, setAttempt] = useState(0);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const open = useCallback(async (id: string | null, draft: DeckDraft | null) => {
    setOther(null);
    try {
      // Always the saved list as it is now: the one in memory can be a save
      // behind. Offline, that one is still better than nothing.
      const deck = id
        ? await fetchDeck(id).catch((e) => {
            const known = myDecksCache.getSnapshot().data?.find((d) => d.id === id);
            if (!known) throw e;
            return known;
          })
        : null;
      if (!mounted.current) return;
      if (id && !deck && !draft) {
        setFailed(true);
        return;
      }
      const saved = deck ? listWithBench(deck) : null;
      const list = draft?.list ?? saved ?? emptyDeckList();
      setSession({
        deckId: deck?.id ?? null,
        name: deck?.name ?? draft?.name ?? '',
        before: saved,
        list,
      });
    } catch {
      if (mounted.current) setFailed(true);
    }
  }, []);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    void readDeckDraft(userId).then((draft) => {
      if (!active) return;
      const target = deckId ?? null;
      if (!draft) void open(target, null);
      else if (wantsDraft || (target !== null && draft.deckId === target))
        void open(draft.deckId, draft);
      else setOther(draft);
    });
    return () => {
      active = false;
    };
  }, [userId, deckId, wantsDraft, attempt, open]);

  if (session && index && userId) {
    return <Builder session={session} index={index} userId={userId} />;
  }
  return (
    <View className="flex-1 bg-background px-4" style={{ paddingTop: insets.top + 8 }}>
      <RoundButton icon="chevron-left" label="Back" onPress={() => router.back()} />
      {other ? (
        <View className="flex-1 justify-center gap-3 pb-16">
          <Text className="text-center font-display-bold text-[21px] text-ink-primary">
            You have an unfinished deck
          </Text>
          <View className="mb-3 flex-row items-center justify-center gap-3">
            {other.list.legend && <CardArt card={other.list.legend} variant="thumb" />}
            <Text className="text-[16px] text-ink-primary">
              {other.name} · {sectionTotals(other.list).main}/{DECK_TARGETS.main}
            </Text>
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => void open(other.deckId, other)}
            className="h-12 items-center justify-center rounded-full bg-accent"
          >
            <Text className="font-display-bold text-[16px] text-background">Continue it</Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => {
              void clearDeckDraft();
              void open(deckId ?? null, null);
            }}
            className="h-12 items-center justify-center rounded-full border border-border bg-surface"
          >
            <Text className="font-display text-[16px] text-ink-primary">Discard it</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View className="flex-1 items-center justify-center">
          <Text className="text-center text-[15px] text-ink-secondary">
            {failed ? 'Couldn’t open this deck. Check your connection.' : 'Loading cards…'}
          </Text>
          {failed && (
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => {
                setFailed(false);
                setAttempt((a) => a + 1);
              }}
              className="mt-2 px-4 py-3"
            >
              <Text className="font-display text-[15px] text-accent">Try again</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
};

type Step = 'legend' | 'champion' | 'extra' | 'cards';
type Details = { card: CatalogCard; pick: Exclude<Step, 'cards'> | null };

const SECTIONS: { key: BuildSection; label: string; target: number | null }[] = [
  { key: 'main', label: 'Main', target: DECK_TARGETS.main },
  {
    key: 'battlefields',
    label: 'Battlefields',
    target: DECK_TARGETS.battlefields,
  },
  { key: 'runes', label: 'Runes', target: DECK_TARGETS.runes },
  { key: 'sideboard', label: 'Sideboard', target: MAX_SIDEBOARD },
  { key: 'bench', label: 'Bench', target: null },
];

const PICK_TITLE = {
  legend: 'Choose your legend',
  champion: 'Choose your champion',
  extra: 'Add a legend',
} as const;

const Builder = ({
  session,
  index,
  userId,
}: {
  session: Session;
  index: CatalogIndex;
  userId: string;
}) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const keyboardH = useKeyboardHeight();

  // Unsorted cards the catalog knows by now start in their place; what's
  // compared with is that same list, so it doesn't count as a change.
  const [before] = useState(() => (session.before ? resortUnsorted(session.before, index) : null));
  const [list, setList] = useState(() => resortUnsorted(session.list, index));
  const [undo, setUndo] = useState<DeckList[]>([]);
  // The latest list for the grid's callbacks, which stay the same between
  // taps (that's what keeps the other cards from redrawing).
  const latest = useRef(list);

  const [step, setStep] = useState<Step>(cardOf(list.legend, index) ? 'cards' : 'legend');
  const [section, setSection] = useState<BuildSection>('main');
  const [filter, setFilter] = useState<BrowserFilter>(NO_BROWSER_FILTER);
  const [filtering, setFiltering] = useState(false);
  const filterCount = activeFilters(filter, index.sets).length;
  const [shownCount, setShownCount] = useState(0);
  const [pickQuery, setPickQuery] = useState('');
  const [details, setDetails] = useState<Details | null>(null);
  const [sheet, setSheet] = useState<DeckSheetTab | null>(null);
  const [layout, setLayout] = useState<DeckLayout>('list');
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null);

  const legend = cardOf(list.legend, index);
  const stats = useMemo(() => deckStats(list, index), [list, index]);
  const totals = {
    ...sectionTotals(list),
    bench: cardsIn(list, 'bench').reduce((n, c) => n + c.count, 0),
  };
  const changed = before ? !sameDeck(before, list) : list.legend !== null;
  const title =
    session.name ||
    (list.legend ? (splitCardName(list.legend.name).head?.trim() ?? 'New deck') : 'New deck');

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(t);
  }, [toast]);
  const say = useCallback((text: string) => setToast({ text, id: Date.now() }), []);

  // Every change goes through here: undo step and draft included.
  const apply = useCallback((next: DeckList) => {
    const prev = latest.current;
    if (next === prev) return false;
    latest.current = next;
    touched.current = true;
    setList(next);
    setUndo((u) => [...u.slice(1 - UNDO_STEPS), prev]);
    return true;
  }, []);

  // Kept on the device a moment after the last change, so quick taps don't
  // each write. Leaving the screen decides what becomes of it (`leave`).
  const settled = useRef(false);
  // Anything done yet? Not `undo.length`: back at the start after an undo, the
  // draft from before the undo still has to go.
  const touched = useRef(false);
  useEffect(() => {
    if (!touched.current) return;
    const t = setTimeout(() => {
      if (settled.current) return;
      if (changed)
        void writeDeckDraft({
          userId,
          deckId: session.deckId,
          name: title,
          list,
        });
      else void clearDeckDraft();
    }, 400);
    return () => clearTimeout(t);
  }, [list, changed, userId, session.deckId, title]);

  const step1 = useCallback(
    (to: BuildSection, card: CatalogCard, by: 1 | -1) => {
      const cur = latest.current;
      const next =
        to === 'runes'
          ? changeRune(cur, card, by, index)
          : by === 1
            ? addCard(cur, to, card, index)
            : removeCard(cur, to, card, index);
      // Found it, picked it: the keyboard has done its job.
      Keyboard.dismiss();
      if (apply(next)) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } else if (by === 1 && to !== 'runes') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        const why = whyFull(cur, to, card, index);
        if (why) say(why);
      }
    },
    [apply, index, say],
  );
  const move = useCallback<OnMove>(
    (to, card) => {
      const cur = latest.current;
      if (apply(moveCard(cur, 'bench', to, card, index))) {
        Haptics.selectionAsync();
        return;
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      // Without the copy that would move: it's the place that's full.
      const why = whyFull(removeCard(cur, 'bench', card, index), to, card, index);
      if (why) say(why);
    },
    [apply, index, say],
  );
  const actions = useMemo<TileActions>(
    () => ({
      add: (card) => step1(section, card, 1),
      remove: (card) => step1(section, card, -1),
      details: (card) => {
        Keyboard.dismiss();
        Haptics.selectionAsync();
        setDetails({ card, pick: null });
      },
    }),
    [step1, section],
  );

  const undoLast = () => {
    const prev = undo[undo.length - 1];
    if (!prev) return;
    Haptics.selectionAsync();
    latest.current = prev;
    setList(prev);
    setUndo((u) => u.slice(0, -1));
    if (!cardOf(prev.legend, index)) setStep('legend');
  };

  const leave = () => {
    settled.current = true;
    if (router.canGoBack()) router.back();
    else router.replace('/decks');
  };
  const close = () => {
    if (!changed) {
      if (touched.current) void clearDeckDraft();
      leave();
      return;
    }
    Alert.alert(before ? 'Leave without saving?' : 'Finish this deck later?', undefined, [
      {
        text: 'Keep for later',
        onPress: () => {
          void writeDeckDraft({
            userId,
            deckId: session.deckId,
            name: title,
            list: latest.current,
          });
          leave();
        },
      },
      {
        text: before ? 'Discard changes' : 'Discard deck',
        style: 'destructive',
        onPress: () => {
          void clearDeckDraft();
          leave();
        },
      },
      { text: 'Go on building', style: 'cancel' },
    ]);
  };
  // "Change" in the deck sheet: picking a card or going back returns there.
  const fromSheet = useRef(false);
  const changeInSheet = (to: Exclude<Step, 'cards'>) => {
    fromSheet.current = true;
    setSheet(null);
    setStep(to);
  };
  const toCards = () => {
    setPickQuery('');
    setStep('cards');
    if (fromSheet.current) setSheet('deck');
    fromSheet.current = false;
  };
  const back = () => {
    if (step === 'cards' || !legend) close();
    else toCards();
  };
  useAndroidBack(back);

  const created = useRef<string | null>(null);
  const save = async (name: string) => {
    const now = latest.current;
    const { bench } = splitBench(now);
    if (session.deckId) {
      await updateDeckList(session.deckId, now);
      // Unchanged benches aren't written: that would touch the deck for nothing.
      if (JSON.stringify(bench) !== JSON.stringify(splitBench(before ?? now).bench)) {
        await saveBench(session.deckId, bench);
      }
      settled.current = true;
      await clearDeckDraft();
      void myDecksCache.refresh();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      leave();
      return;
    }
    // Kept for another try: if only the bench failed, the deck is there already.
    const id = (created.current ??= await createDeck({ name, list: now, importSource: 'manual' }));
    if (bench.length > 0) await saveBench(id, bench);
    settled.current = true;
    await clearDeckDraft();
    void myDecksCache.refresh();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.replace(`/decks/${id}`);
  };

  const pick = (kind: Exclude<Step, 'cards'>, card: CatalogCard, code: string | null) => {
    const cur = latest.current;
    if (kind === 'legend') {
      const next = chooseLegend(cur, card, index, code);
      apply(next);
      setFilter(NO_BROWSER_FILTER);
      if (next.champion) toCards();
      else setStep('champion');
    } else if (kind === 'champion') {
      apply(chooseChampion(cur, card, index, code));
      toCards();
    } else {
      apply({
        ...cur,
        additionalLegends: [...cur.additionalLegends, refTo(card, 1, code)],
      });
      toCards();
    }
    setPickQuery('');
  };

  // A pasted deck takes the place of the one here; undo brings that back.
  const bringIn = (next: DeckList) => {
    const known = cardOf(next.legend, index);
    // The bench stays, as far as it fits the new deck.
    const { bench } = splitBench(latest.current);
    if (!apply(bench.length > 0 ? keepBench(next, bench, index) : next)) return;
    fromSheet.current = false;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setFilter(NO_BROWSER_FILTER);
    setSection('main');
    setStep(known ? 'cards' : 'legend');
    if (known) say('Deck imported');
  };

  const pickCards = useMemo(() => {
    if (step === 'champion') return legend ? championCandidates(legend, index) : [];
    const taken = new Set(
      step === 'extra'
        ? [list.legend, ...list.additionalLegends].flatMap((ref) => cardOf(ref, index)?.id ?? [])
        : [],
    );
    return [...index.cardById.values()]
      .filter((c) => c.type === 'Legend' && !taken.has(c.id))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [step, legend, index, list.legend, list.additionalLegends]);

  const typing = keyboardH > 0;
  const bottomPad = typing ? keyboardH + 8 : insets.bottom + 8;

  return (
    <View className="flex-1 bg-background">
      <View
        className="flex-row items-center gap-2 px-4 pb-2"
        style={{ paddingTop: insets.top + 6 }}
      >
        <RoundButton
          icon={step === 'cards' || !list.legend ? 'x' : 'chevron-left'}
          label={step === 'cards' || !list.legend ? 'Close' : 'Back'}
          onPress={back}
        />
        <Text
          numberOfLines={1}
          className="flex-1 px-1 font-display-bold text-[19px] text-ink-primary"
        >
          {step === 'cards' ? title : PICK_TITLE[step]}
        </Text>
        {step === 'cards' && (
          <>
            <RoundButton icon="download" label="Import a deck" onPress={() => setImporting(true)} />
            <RoundButton
              icon="corner-up-left"
              label="Undo"
              onPress={undoLast}
              disabled={undo.length === 0}
            />
            <TouchableOpacity
              accessibilityRole="button"
              disabled={!changed}
              onPress={() => setSaving(true)}
              style={{ height: 40, opacity: changed ? 1 : 0.4 }}
              className="justify-center rounded-full bg-accent px-5"
            >
              <Text className="font-display-bold text-[15px] text-background">Save</Text>
            </TouchableOpacity>
          </>
        )}
      </View>

      {step !== 'cards' ? (
        <>
          {!list.legend && (
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => {
                Keyboard.dismiss();
                setImporting(true);
              }}
              className="mx-4 mb-2.5 h-12 flex-row items-center justify-center gap-2 rounded-xl border border-accent bg-accent/15"
            >
              <Icon name="download" size={17} className="text-accent" />
              <Text className="font-display text-[15px] text-accent">Import a deck instead</Text>
            </TouchableOpacity>
          )}
          <View className="flex-1">
            <PickGrid
              key={step}
              cards={pickCards}
              index={index}
              query={step === 'champion' ? '' : pickQuery}
              onPick={(card) => {
                Keyboard.dismiss();
                setDetails({ card, pick: step });
              }}
            />
          </View>
          {step !== 'champion' && (
            <View
              className="border-t border-border bg-surface pt-2.5"
              style={{ paddingBottom: bottomPad }}
            >
              <BuilderSearch
                value={pickQuery}
                onChange={setPickQuery}
                placeholder="Search legends"
              />
            </View>
          )}
        </>
      ) : (
        <>
          <View className="flex-row gap-1.5 px-4 pb-2.5">
            {SECTIONS.map((s) => {
              const on = s.key === section;
              return (
                <Pressable
                  key={s.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${s.label}, ${totals[s.key]}${s.target === null ? ' cards' : ` of ${s.target}`}`}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setSection(s.key);
                    setFilter(NO_BROWSER_FILTER);
                  }}
                  style={{ height: 48 }}
                  className={`flex-1 items-center justify-center rounded-xl border ${
                    on ? 'border-accent bg-accent/15' : 'border-transparent bg-surface'
                  }`}
                >
                  <Text className="font-display-bold text-[15px] text-ink-primary">
                    {totals[s.key]}
                    {s.target !== null && `/${s.target}`}
                  </Text>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                    className={`text-[11px] ${on ? 'text-accent-soft' : 'text-ink-secondary'}`}
                  >
                    {s.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View className="flex-1">
            {section === 'runes' ? (
              <RuneEditor
                list={list}
                index={index}
                onChange={(rune, by) => step1('runes', rune, by)}
                onSplit={() => {
                  if (apply(runesLikePower(latest.current, index))) Haptics.selectionAsync();
                }}
                onDetails={(card) => setDetails({ card, pick: null })}
              />
            ) : (
              <CardBrowser
                key={`${section}-${legend?.id ?? ''}`}
                list={list}
                index={index}
                section={section}
                filter={filter}
                onCount={setShownCount}
                actions={actions}
                onMove={move}
                onReset={() => {
                  setFilter(NO_BROWSER_FILTER);
                }}
              />
            )}
          </View>

          <View
            className="gap-2.5 border-t border-border bg-surface pt-2.5"
            style={{ paddingBottom: bottomPad }}
          >
            {section !== 'runes' && (
              <>
                {filterCount > 0 && (
                  <ActiveFilters filter={filter} sets={index.sets} onChange={setFilter} />
                )}
                <BuilderSearch
                  value={filter.query}
                  onChange={(query) => setFilter((f) => ({ ...f, query }))}
                  placeholder="Name, tag or card text"
                >
                  <FilterButton
                    count={filterCount}
                    onPress={() => {
                      Keyboard.dismiss();
                      setFiltering(true);
                    }}
                  />
                </BuilderSearch>
              </>
            )}
            {!typing && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${totals.main} of ${DECK_TARGETS.main} cards. Your deck and stats`}
                onPress={() => setSheet('deck')}
                className="mx-4 flex-row items-center gap-3 rounded-2xl border border-accent bg-background px-3 py-2 active:bg-elevated"
              >
                {list.legend && <CardArt card={list.legend} variant="thumb" />}
                <View className="flex-1">
                  <Text className="font-display-bold text-[15px] text-ink-primary">
                    {totals.main}/{DECK_TARGETS.main} cards
                  </Text>
                  <Text className="text-[12px] text-ink-secondary">Deck and stats</Text>
                </View>
                <MiniCurve stats={stats} />
                <Icon name="chevron-up" size={19} className="text-accent-soft" />
              </Pressable>
            )}
          </View>
        </>
      )}

      {filtering && (
        <CardFilterSheet
          filter={filter}
          onChange={setFilter}
          domains={(legend?.domains ?? []).map(asDomain).filter((d): d is Domain => d !== null)}
          sets={index.sets}
          setsOnly={section === 'battlefields'}
          resultCount={shownCount}
          onClose={() => setFiltering(false)}
        />
      )}

      {sheet !== null && (
        <DeckSheet
          list={list}
          index={index}
          tab={sheet}
          layout={layout}
          onLayoutChange={setLayout}
          onClose={() => setSheet(null)}
          onStep={step1}
          onMove={move}
          onDrop={(from, at) => {
            const cur = latest.current;
            apply({
              ...cur,
              [from]: (cur[from] ?? []).filter((_, i) => i !== at),
            });
          }}
          onCard={(card) => setDetails({ card, pick: null })}
          onChangeLegend={() => {
            changeInSheet('legend');
          }}
          onChangeChampion={() => {
            changeInSheet(legend ? 'champion' : 'legend');
          }}
          onAddLegend={() => {
            changeInSheet('extra');
          }}
          onDropOffLegend={() => {
            if (apply(dropOffLegend(latest.current, index))) Haptics.selectionAsync();
          }}
        />
      )}

      {details && (
        <CardDetails
          key={details.card.id}
          card={details.card}
          code={artByCard(list, index).get(details.card.id) ?? null}
          onClose={() => setDetails(null)}
          onArt={
            details.pick
              ? undefined
              : (code) => {
                  apply(setCardArt(latest.current, details.card, code, index));
                }
          }
          choose={
            details.pick
              ? {
                  label:
                    details.pick === 'champion'
                      ? 'Choose this champion'
                      : details.pick === 'extra'
                        ? 'Add this legend'
                        : 'Choose this legend',
                  onChoose: (code) => {
                    if (details.pick) pick(details.pick, details.card, code);
                  },
                }
              : undefined
          }
          footer={
            details.pick ? undefined : (
              <Counters card={details.card} list={list} index={index} onStep={step1} />
            )
          }
        />
      )}

      {importing && (
        <ImportSheet
          list={list}
          index={index}
          onImport={bringIn}
          onClose={() => setImporting(false)}
        />
      )}

      {saving && (
        <SaveSheet
          before={before}
          list={list}
          name={title}
          onSave={save}
          onClose={() => setSaving(false)}
        />
      )}

      {toast && (
        <Animated.View
          key={toast.id}
          entering={FadeIn.duration(120)}
          exiting={FadeOut.duration(150)}
          pointerEvents="none"
          accessibilityLiveRegion="polite"
          style={{ bottom: bottomPad + 190 }}
          className="absolute z-50 self-center rounded-full border border-border bg-elevated px-4 py-2.5"
        >
          <Text className="font-display text-[14px] text-ink-primary">{toast.text}</Text>
        </Animated.View>
      )}
    </View>
  );
};

const RoundButton = ({
  icon,
  label,
  onPress,
  disabled = false,
}: {
  icon: React.ComponentProps<typeof Icon>['name'];
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) => (
  <TouchableOpacity
    accessibilityRole="button"
    accessibilityLabel={label}
    disabled={disabled}
    onPress={onPress}
    hitSlop={4}
    style={{ width: 40, height: 40, opacity: disabled ? 0.4 : 1 }}
    className="items-center justify-center rounded-full border border-border bg-elevated"
  >
    <Icon name={icon} size={18} className="text-ink-primary" />
  </TouchableOpacity>
);

/** How many copies, where: main deck, sideboard and bench, or just the one section. */
const Counters = ({
  card,
  list,
  index,
  onStep,
}: {
  card: CatalogCard;
  list: DeckList;
  index: CatalogIndex;
  onStep: (section: BuildSection, card: CatalogCard, by: 1 | -1) => void;
}) => {
  if (card.type === 'Legend') return null;
  const sections: BuildSection[] =
    card.type === 'Battlefield'
      ? ['battlefields']
      : card.type === 'Rune'
        ? ['runes']
        : ['main', 'sideboard', 'bench'];
  const champion = cardOf(list.champion, index)?.id === card.id;
  return (
    <View className="gap-2">
      <View className={sections.length > 1 ? 'flex-row justify-between' : ''}>
        {sections.map((s) => (
          <View
            key={s}
            className={
              sections.length > 1 ? 'items-center gap-1.5' : 'flex-row items-center justify-between'
            }
          >
            <Text className="font-display text-[14px] text-ink-primary">
              {s === 'main' ? 'Main' : s === 'sideboard' ? 'Sideboard' : s === 'bench' ? 'Bench' : 'In the deck'}
            </Text>
            <QtyStepper
              name={card.name}
              count={countsById(cardsIn(list, s), index).get(card.id) ?? 0}
              canAdd={s === 'runes' ? list.runes.length > 0 : roomFor(list, s, card, index) > 0}
              onChange={(by) => onStep(s, card, by)}
            />
          </View>
        ))}
      </View>
      {sections.length > 1 && (
        <Text className="text-center text-[12px] text-ink-secondary">
          {copiesById(list, index).get(card.id) ?? 0} of {MAX_COPIES} copies
          {champion ? ', chosen champion included' : ''}
        </Text>
      )}
    </View>
  );
};

export default BuildDeck;
