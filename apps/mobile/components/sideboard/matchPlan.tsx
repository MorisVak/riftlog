import React from 'react';
import { Pressable, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { shownPlans, swapOf, type Match, type PlanTurn, type SideboardPlan } from '@riftlog/core';
import PlanCards, { PlanNote, planTarget, planTitle } from '@/components/sideboard/planCards';
import TurnSwitch from '@/components/sideboard/turnSwitch';
import Icon from '@/components/icon';

/**
 * Your sideboard plan for this matchup, on the break of a Bo3. **Closed until
 * you open it**: the phone lies between both players, and what you side is
 * nobody else's business. Closed it says the same with or without a plan, so
 * it doesn't even give that away. With several plans their names switch
 * between them; general ones show only when the legend has none of its own.
 */
const MatchPlan = ({
  match,
  open,
  onToggle,
  turn,
  onTurn,
  onPick,
  onEdit,
}: {
  match: Match;
  open: boolean;
  onToggle: () => void;
  turn: PlanTurn;
  onTurn: (turn: PlanTurn) => void;
  onPick: (planId: string) => void;
  /** Null = write a new one against their legend. */
  onEdit: (plan: SideboardPlan | null) => void;
}) => {
  const legend = match.players[1]?.legend;
  if (!legend) return null;
  const toggle = () => {
    Haptics.selectionAsync();
    onToggle();
  };

  if (!open) {
    return (
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Show sideboard plan"
        onPress={toggle}
        className="h-[52px] flex-row items-center gap-3 rounded-2xl border border-border bg-surface px-4"
      >
        <Icon name="eye-off" size={16} className="text-ink-secondary" />
        <Text className="flex-1 font-display text-[15px] text-ink-primary">Sideboard plan</Text>
        <Text className="font-display text-[15px] text-accent">Show</Text>
      </TouchableOpacity>
    );
  }

  const loaded = match.sideboard !== undefined;
  const plans = shownPlans(match.sideboard?.plans ?? []);
  const plan = plans.find((p) => p.id === match.sideboard?.pickedId) ?? plans[0] ?? null;
  const them = planTarget({ legend: legend.name, domains: [] });
  const general = plan?.legend === null;
  const only = plans.length === 1 && plan ? (general ? planTarget(plan) : plan.name) : '';

  return (
    <View className="rounded-2xl border border-border bg-surface pb-3">
      <View className="flex-row items-center pl-4 pr-1">
        <Text numberOfLines={1} className="flex-1 font-display text-[13px] text-ink-secondary">
          {general ? 'General plan' : `Against ${them}`}
          {only ? ` · ${only}` : ''}
        </Text>
        {loaded && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`Add a plan against ${them}`}
            onPress={() => onEdit(null)}
            className="h-11 w-11 items-center justify-center"
          >
            <Icon name="plus" size={17} className="text-accent" />
          </TouchableOpacity>
        )}
        {plan && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Edit plan"
            onPress={() => onEdit(plan)}
            className="h-11 w-11 items-center justify-center"
          >
            <Icon name="edit-2" size={15} className="text-accent" />
          </TouchableOpacity>
        )}
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Hide sideboard plan"
          onPress={toggle}
          className="h-11 justify-center px-3"
        >
          <Text className="font-display text-[15px] text-accent">Hide</Text>
        </TouchableOpacity>
      </View>
      {plans.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mb-3 grow-0"
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
        >
          {plans.map((p, i) => {
            const on = p.id === plan?.id;
            return (
              <Pressable
                key={p.id}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => {
                  Haptics.selectionAsync();
                  onPick(p.id);
                }}
                className={`h-11 justify-center rounded-full border px-4 ${
                  on ? 'border-accent bg-accent' : 'border-border bg-elevated'
                }`}
              >
                <Text
                  className={`font-display text-[14px] ${on ? 'text-background' : 'text-ink-primary'}`}
                >
                  {planTitle(p, i)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
      <View className="px-4">
        {plan ? (
          <>
            {plan.second && (
              <View className="mb-3">
                <TurnSwitch value={turn} onChange={onTurn} />
              </View>
            )}
            <PlanCards swap={swapOf(plan, turn)} />
            <PlanNote plan={plan} />
          </>
        ) : (
          <Text className="py-1 text-[14px] text-ink-secondary">
            {loaded ? 'No plan yet' : 'Your plans aren’t loaded yet'}
          </Text>
        )}
      </View>
    </View>
  );
};

export default MatchPlan;
