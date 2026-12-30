import React, { useState } from 'react';
import {
  Alert,
  Keyboard,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  NOTE_MAX,
  PLAN_NAME_MAX,
  cardOf,
  deckCardKey,
  fitPlan,
  isEmptyPlan,
  planCards,
  planCount,
  planIssues,
  refTo,
  sortByCost,
  splitPlan,
  stepPlan,
  swapOf,
  type CardRef,
  type DeckList,
  type PlanSide,
  type PlanTurn,
  type SideboardPlan,
} from '@riftlog/core';
import BuilderTile from '@/components/builder/builderTile';
import OverlaySheet from '@/components/builder/overlaySheet';
import QtyStepper from '@/components/builder/qtyStepper';
import { LegendPortrait } from '@/components/deck/cardArt';
import { DomainIcons } from '@/components/deck/domain';
import { planTarget } from '@/components/sideboard/planCards';
import TurnSwitch from '@/components/sideboard/turnSwitch';
import Icon from '@/components/icon';
import KeyboardDoneBar from '@/components/keyboardDoneBar';
import { useCardSheet } from '@/contexts/cardSheetContext';
import { useCatalog } from '@/contexts/catalogContext';

const COLUMNS = 3;
const GAP = 8;
const NOTE_BAR = 'sideboard-note';

type Tab = PlanSide | 'note';

/**
 * One plan of the sideboard guide: tap the cards that go out, then the ones
 * that come in, as in the deckbuilder. There's no save button to forget: it
 * saves when it closes, and a new plan left empty is dropped.
 */
const PlanEditor = ({
  plan: start,
  list,
  startTurn = 'first',
  onDone,
  onDelete,
}: {
  plan: SideboardPlan;
  /** The deck it's for: what can be moved. */
  list: DeckList;
  /** Which half of a split plan it opens on. */
  startTurn?: PlanTurn;
  /** Closed; `changed` is null when there's nothing to save. */
  onDone: (changed: SideboardPlan | null) => void;
  /** Only for a plan that's already saved. */
  onDelete?: () => void;
}) => {
  const { index } = useCatalog();
  const { openCard } = useCardSheet();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [plan, setPlan] = useState(start);
  const [tab, setTab] = useState<Tab>('out');
  const [turn, setTurn] = useState<PlanTurn>(start.second ? startTurn : 'first');
  const swap = swapOf(plan, turn);

  const done = () => {
    Keyboard.dismiss();
    const same = JSON.stringify(plan) === JSON.stringify(start);
    onDone(same || (!onDelete && isEmptyPlan(plan)) ? null : plan);
  };
  const step = (side: PlanSide, card: CardRef, by: 1 | -1) => {
    const next = stepPlan(plan, turn, side, card, by, list);
    if (next === plan) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPlan(next);
  };

  const toggleSplit = () => {
    Keyboard.dismiss();
    Haptics.selectionAsync();
    const join = () => {
      setPlan(splitPlan(plan, false));
      setTurn('first');
    };
    if (!plan.second) setPlan(splitPlan(plan, true));
    else if (JSON.stringify(plan.second) === JSON.stringify({ out: plan.out, in: plan.in })) join();
    else {
      Alert.alert('Use one list?', 'Your list for going second will be removed.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: join },
      ]);
    }
  };

  const out = planCount(swap.out);
  const into = planCount(swap.in);
  const short = planIssues(swap, list).filter((i) => i.kind === 'short');
  const tabs: { key: Tab; label: string }[] = [
    { key: 'out', label: `Out ${out}` },
    { key: 'in', label: `In ${into}` },
    { key: 'note', label: 'Note' },
  ];

  const grid = (side: PlanSide) => {
    const cards = index ? sortByCost(planCards(list, side), index) : planCards(list, side);
    if (cards.length === 0) {
      return (
        <Text className="pt-8 text-center text-[15px] text-ink-secondary">
          {side === 'in' ? 'This deck has no sideboard yet.' : 'This deck has no main deck yet.'}
        </Text>
      );
    }
    const columns = width > 600 ? COLUMNS * 2 : COLUMNS;
    const tileW = Math.floor((width - 32 - GAP * (columns - 1)) / columns);
    const countOf = (ref: CardRef) =>
      planCount(swap[side].filter((c) => deckCardKey(c.name) === deckCardKey(ref.name)));
    const known = cards.flatMap((ref) => {
      const card = index ? cardOf(ref, index) : null;
      return card ? [{ ref, card }] : [];
    });
    const unknown = cards.filter((ref) => !known.some((k) => k.ref === ref));
    return (
      <>
        <View style={{ gap: GAP }} className="flex-row flex-wrap">
          {known.map(({ ref, card }) => {
            const count = countOf(ref);
            return (
              <BuilderTile
                key={ref.name}
                card={card}
                code={ref.code}
                width={tileW}
                height={Math.round((tileW * 88) / 63)}
                count={count}
                countLabel={`${count} of ${ref.count} ${side}`}
                elsewhere={`×${ref.count}`}
                full={count >= ref.count}
                single={false}
                arts={1}
                banned={false}
                actions={{
                  add: () => step(side, ref, 1),
                  remove: () => step(side, ref, -1),
                  details: (c) => openCard(refTo(c, 1, ref.code)),
                }}
              />
            );
          })}
        </View>
        {unknown.map((ref) => (
          <View key={ref.name} className="min-h-[56px] flex-row items-center gap-3">
            <Text className="flex-1 text-[15px] text-ink-primary">
              {ref.name} <Text className="text-ink-secondary">×{ref.count}</Text>
            </Text>
            <QtyStepper
              name={ref.name}
              count={countOf(ref)}
              canAdd={countOf(ref) < ref.count}
              onChange={(by) => step(side, ref, by)}
            />
          </View>
        ))}
      </>
    );
  };

  return (
    <OverlaySheet
      tall
      onClose={done}
      header={(close) => (
        <View className="gap-3 pb-3">
          <View className="flex-row items-center gap-3">
            <View className="h-12 w-12 overflow-hidden rounded-full bg-elevated">
              {plan.legend !== null ? (
                <LegendPortrait card={{ name: plan.legend, code: null, count: 1 }} />
              ) : (
                <View className="flex-1 items-center justify-center">
                  <DomainIcons domains={plan.domains} size={16} />
                </View>
              )}
            </View>
            <Text
              numberOfLines={2}
              className="flex-1 font-display-bold text-[17px] text-ink-primary"
            >
              {plan.legend ?? planTarget(plan)}
            </Text>
            {onDelete && (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Delete plan"
                onPress={() =>
                  Alert.alert('Delete this plan?', undefined, [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete', style: 'destructive', onPress: onDelete },
                  ])
                }
                className="h-11 w-11 items-center justify-center rounded-full border border-border bg-elevated"
              >
                <Icon name="trash-2" size={17} className="text-ink-secondary" />
              </TouchableOpacity>
            )}
            <TouchableOpacity
              accessibilityRole="button"
              onPress={close}
              className="h-11 justify-center rounded-full bg-accent px-5"
            >
              <Text className="font-display-bold text-[15px] text-background">Done</Text>
            </TouchableOpacity>
          </View>
          <View className="flex-row gap-2">
            <TextInput
              value={plan.name}
              onChangeText={(name) => setPlan({ ...plan, name })}
              placeholder="Name, e.g. Aggro"
              maxLength={PLAN_NAME_MAX}
              returnKeyType="done"
              accessibilityLabel="Plan name"
              className="h-11 flex-1 rounded-xl border border-border bg-surface px-3.5 text-[16px] text-ink-primary placeholder:text-ink-tertiary"
            />
            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: plan.second !== null }}
              accessibilityLabel="Separate lists for going first and second"
              onPress={toggleSplit}
              className={`h-11 flex-row items-center gap-2 rounded-xl border px-3 ${
                plan.second ? 'border-accent bg-accent/15' : 'border-border bg-surface'
              }`}
            >
              <Icon
                name={plan.second ? 'check-square' : 'square'}
                size={16}
                className={plan.second ? 'text-accent' : 'text-ink-secondary'}
              />
              <Text
                className={`font-display text-[14px] ${plan.second ? 'text-accent' : 'text-ink-secondary'}`}
              >
                1st / 2nd
              </Text>
            </Pressable>
          </View>
          {plan.second && <TurnSwitch value={turn} onChange={setTurn} />}
          <View className="flex-row rounded-xl bg-surface p-1">
            {tabs.map((t) => {
              const on = t.key === tab;
              return (
                <Pressable
                  key={t.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  onPress={() => {
                    Keyboard.dismiss();
                    Haptics.selectionAsync();
                    setTab(t.key);
                  }}
                  style={{ height: 42 }}
                  className={`flex-1 flex-row items-center justify-center gap-1.5 rounded-lg ${on ? 'bg-accent' : ''}`}
                >
                  <Text
                    className={`font-display text-[15px] ${on ? 'text-background' : 'text-ink-secondary'}`}
                  >
                    {t.label}
                  </Text>
                  {t.key === 'note' && plan.notes?.trim() ? (
                    <View
                      className={`h-1.5 w-1.5 rounded-full ${on ? 'bg-background' : 'bg-accent'}`}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
    >
      {() => (
        <ScrollView
          key={`${tab}-${turn}`}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingBottom: insets.bottom + 24,
            gap: 12,
          }}
        >
          {/* Its line is always there: appearing on the first tap, it pushed
              the cards away from under the finger. */}
          {tab !== 'note' && (
            <View className="min-h-[20px] flex-row items-center gap-2">
              {out + into > 0 && (
                <>
                  <Icon
                    name={out === into ? 'check' : 'alert-triangle'}
                    size={14}
                    className={out === into ? 'text-accent' : 'text-ink-primary'}
                  />
                  <Text className="flex-1 text-[14px] text-ink-primary">
                    {out} out, {into} in
                  </Text>
                </>
              )}
            </View>
          )}
          {tab !== 'note' && short.length > 0 && (
            <View className="flex-row items-center gap-3 rounded-2xl border border-border bg-surface p-4">
              <Text className="flex-1 text-[14px] leading-5 text-ink-primary">
                No longer in your deck:{' '}
                {short.map((i) => `${i.planned - i.have}× ${i.name}`).join(', ')}
              </Text>
              <TouchableOpacity
                accessibilityRole="button"
                hitSlop={12}
                onPress={() => {
                  Haptics.selectionAsync();
                  setPlan(fitPlan(plan, list));
                }}
              >
                <Text className="font-display text-[15px] text-accent">Remove</Text>
              </TouchableOpacity>
            </View>
          )}
          {tab === 'note' ? (
            <>
              <TextInput
                value={plan.notes ?? ''}
                onChangeText={(notes) => setPlan({ ...plan, notes: notes === '' ? null : notes })}
                placeholder="Mulligan, key cards, going first or second…"
                multiline
                scrollEnabled={false}
                maxLength={NOTE_MAX}
                inputAccessoryViewID={NOTE_BAR}
                accessibilityLabel="Note"
                textAlignVertical="top"
                className="min-h-[160px] rounded-2xl border border-border bg-surface p-4 text-[16px] leading-6 text-ink-primary placeholder:text-ink-tertiary"
              />
              <KeyboardDoneBar id={NOTE_BAR} />
            </>
          ) : (
            grid(tab)
          )}
        </ScrollView>
      )}
    </OverlaySheet>
  );
};

export default PlanEditor;
