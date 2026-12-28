import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { randomUUID } from 'expo-crypto';
import {
  deckCardKey,
  planIssues,
  splitCardName,
  swapOf,
  type Domain,
  type PlanTurn,
  type SideboardPlan,
} from '@riftlog/core';
import { CardBackdrop } from '@/components/deck/cardArt';
import Icon from '@/components/icon';
import { LegendSheet } from '@/components/match/legendPicker';
import { DomainIcons } from '@/components/deck/domain';
import DomainSheet from '@/components/sideboard/domainSheet';
import PlanCards, { PlanNote, planTarget, planTitle } from '@/components/sideboard/planCards';
import PlanEditor from '@/components/sideboard/planEditor';
import { TURN_LABEL } from '@/components/sideboard/turnSwitch';
import { useSideboardPlans } from '@/hooks/useSideboardPlans';
import { fetchDeck, type Deck } from '@/lib/decks';
import { myDecksCache } from '@/lib/sessionCache';

type Group = Pick<SideboardPlan, 'legend' | 'domains'> & { key: string; plans: SideboardPlan[] };

/** Legends by name, then the general plans by domain; plans as they were written. */
const grouped = (plans: SideboardPlan[]): Group[] => {
  const groups = new Map<string, Group>();
  for (const plan of plans) {
    const { legend, domains } = plan;
    const key = legend === null ? `general ${domains.join()}` : deckCardKey(legend);
    const group = groups.get(key);
    if (group) group.plans.push(plan);
    else groups.set(key, { key, legend, domains, plans: [plan] });
  }
  return [...groups.values()].sort(
    (a, b) =>
      Number(a.legend === null) - Number(b.legend === null) ||
      planTarget(a).localeCompare(planTarget(b)),
  );
};

/** A deck's sideboard guide: one card per legend, with every plan against it. */
const SideboardGuide = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { deckId } = useLocalSearchParams<{ deckId: string }>();
  const { plans, failed, load, save, remove } = useSideboardPlans(deckId);
  const [deck, setDeck] = useState<Deck | null>(
    () => myDecksCache.getSnapshot().data?.find((d) => d.id === deckId) ?? null,
  );
  const [deckFailed, setDeckFailed] = useState(false);
  const [picking, setPicking] = useState<'legend' | 'domains' | null>(null);
  const [editing, setEditing] = useState<{ plan: SideboardPlan; isNew: boolean } | null>(null);

  const loadDeck = useCallback(() => {
    fetchDeck(deckId)
      .then((d) => (d ? setDeck(d) : setDeckFailed(true)))
      .catch(() => setDeckFailed(true));
  }, [deckId]);
  useEffect(loadDeck, [loadDeck]);

  const write = (legend: string | null, domains: Domain[] = []) =>
    setEditing({
      plan: {
        id: randomUUID(),
        deckId,
        legend,
        domains,
        name: '',
        out: [],
        in: [],
        second: null,
        notes: null,
      },
      isNew: true,
    });
  const ready = deck !== null && plans !== null;

  return (
    <View className="flex-1 bg-background">
      <View
        className="flex-row items-center gap-3 px-4 pb-3"
        style={{ paddingTop: insets.top + 8 }}
      >
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/decks'))}
          hitSlop={8}
          className="h-9 w-9 items-center justify-center rounded-full border border-border bg-elevated"
        >
          <Icon name="chevron-left" size={18} className="text-ink-secondary" />
        </TouchableOpacity>
        <View className="flex-1">
          <Text className="font-display-bold text-[19px] text-ink-primary">Sideboard guide</Text>
          {deck && (
            <Text numberOfLines={1} className="text-[13px] text-ink-secondary">
              {deck.name}
            </Text>
          )}
        </View>
      </View>

      {!ready ? (
        <View className="flex-1 items-center justify-center px-8">
          {(failed && !plans) || (deckFailed && !deck) ? (
            <>
              <Text className="text-center text-[15px] text-ink-secondary">
                Couldn&apos;t load the guide. Check your connection.
              </Text>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => {
                  setDeckFailed(false);
                  loadDeck();
                  load();
                }}
                className="mt-2 px-4 py-3"
              >
                <Text className="font-display text-[15px] text-accent">Try again</Text>
              </TouchableOpacity>
            </>
          ) : (
            <Text className="text-[15px] text-ink-tertiary">Loading…</Text>
          )}
        </View>
      ) : (
        <>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              flexGrow: 1,
              paddingHorizontal: 16,
              paddingBottom: 16,
              gap: 14,
            }}
          >
            {plans.length === 0 && (
              <View className="flex-1 items-center justify-center gap-3 px-8">
                <Icon name="repeat" size={30} className="text-ink-tertiary" />
                <Text className="text-center font-display text-[17px] text-ink-primary">
                  No plans yet
                </Text>
              </View>
            )}
            {grouped(plans).map((group) => {
              const title =
                group.legend === null ? 'General plan' : splitCardName(group.legend).title;
              const target = planTarget(group);
              return (
                <View
                  key={group.key}
                  className="overflow-hidden rounded-2xl border border-border bg-surface"
                >
                  <View className="h-[72px] flex-row items-center overflow-hidden pl-4 pr-2">
                    {group.legend !== null ? (
                      <CardBackdrop card={{ name: group.legend, code: null, count: 1 }} />
                    ) : (
                      <View className="mr-3">
                        <DomainIcons domains={group.domains} size={26} />
                      </View>
                    )}
                    <View className="flex-1">
                      <Text className="font-display-bold text-[17px] text-ink-primary">
                        {target}
                      </Text>
                      <Text numberOfLines={1} className="text-[13px] text-ink-secondary">
                        {title}
                      </Text>
                    </View>
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel={`Add another plan against ${target}`}
                      onPress={() => write(group.legend, group.domains)}
                      className="h-11 w-11 items-center justify-center rounded-full bg-background/80"
                    >
                      <Icon name="plus" size={18} className="text-accent-soft" />
                    </TouchableOpacity>
                  </View>
                  {group.plans.map((plan, i) => {
                    const turns: PlanTurn[] = plan.second ? ['first', 'second'] : ['first'];
                    const issues = turns.flatMap((t) => planIssues(swapOf(plan, t), deck.list));
                    const short = issues.some((x) => x.kind === 'short');
                    const uneven = issues.some((x) => x.kind === 'uneven');
                    const named = group.plans.length > 1 || plan.name !== '';
                    return (
                      <Pressable
                        key={plan.id}
                        accessibilityRole="button"
                        accessibilityHint="Edits this plan"
                        onPress={() => setEditing({ plan, isNew: false })}
                        className="border-t border-border px-4 py-3 active:bg-elevated"
                      >
                        {named && (
                          <Text className="mb-2 font-display-bold text-[15px] text-ink-primary">
                            {planTitle(plan, i)}
                          </Text>
                        )}
                        {(short || uneven) && (
                          <View className="mb-2 flex-row items-center gap-1.5">
                            <Icon name="alert-triangle" size={13} className="text-ink-primary" />
                            <Text className="flex-1 text-[13px] text-ink-primary">
                              {short
                                ? 'Some cards are no longer in your deck'
                                : 'Out and in don’t match'}
                            </Text>
                          </View>
                        )}
                        {turns.map((t, at) => (
                          <View key={t} className={at > 0 ? 'mt-3' : ''}>
                            {plan.second && (
                              <Text className="mb-1.5 font-display text-[13px] text-ink-secondary">
                                {TURN_LABEL[t]}
                              </Text>
                            )}
                            <PlanCards swap={swapOf(plan, t)} />
                          </View>
                        ))}
                        <PlanNote plan={plan} />
                      </Pressable>
                    );
                  })}
                </View>
              );
            })}
          </ScrollView>
          <View
            className="border-t border-border bg-surface px-4 pt-3"
            style={{ paddingBottom: insets.bottom + 8 }}
          >
            <View className="flex-row gap-3">
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => setPicking('domains')}
                className="h-12 flex-1 items-center justify-center rounded-full border border-border bg-elevated"
              >
                <Text className="font-display-bold text-base text-ink-primary">General plan</Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => setPicking('legend')}
                className="h-12 flex-1 flex-row items-center justify-center gap-2 rounded-full bg-accent"
              >
                <Icon name="plus" size={18} className="text-background" />
                <Text className="font-display-bold text-base text-background">Legend</Text>
              </TouchableOpacity>
            </View>
          </View>
        </>
      )}

      <LegendSheet
        visible={picking === 'legend'}
        title="Their legend"
        value={null}
        onClose={() => setPicking(null)}
        onChange={(legend) => legend && write(legend.name)}
      />
      {picking === 'domains' && (
        <DomainSheet
          onClose={() => setPicking(null)}
          onPick={(domains) => {
            setPicking(null);
            write(null, domains);
          }}
        />
      )}
      {editing && deck && (
        <PlanEditor
          key={editing.plan.id}
          plan={editing.plan}
          list={deck.list}
          onDone={(changed) => {
            if (changed) save(changed);
            setEditing(null);
          }}
          onDelete={
            editing.isNew
              ? undefined
              : () => {
                  remove(editing.plan);
                  setEditing(null);
                }
          }
        />
      )}
    </View>
  );
};

export default SideboardGuide;
