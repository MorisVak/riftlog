import React from 'react';
import { Text, View } from 'react-native';
import {
  planCount,
  sortByCost,
  splitCardName,
  type CardRef,
  type PlanSide,
  type PlanSwap,
  type SideboardPlan,
} from '@riftlog/core';
import { domainLabel } from '@/components/deck/domain';
import CardArt from '@/components/deck/cardArt';
import { useCatalog } from '@/contexts/catalogContext';

// Its word and its sign say the side; the color only helps.
export const SIDES = {
  out: { label: 'Out', sign: '−', text: 'text-cut', tint: 'bg-cut-tint' },
  in: { label: 'In', sign: '+', text: 'text-added', tint: 'bg-added-tint' },
} as const satisfies Record<PlanSide, object>;

/** Who a plan is against: the legend's first name, or its domains ("Fury / Chaos"). */
export const planTarget = (plan: Pick<SideboardPlan, 'legend' | 'domains'>): string =>
  plan.legend === null
    ? plan.domains.map(domainLabel).join(' / ')
    : (splitCardName(plan.legend).head?.trim() ?? plan.legend);

/** What a plan is called: its name, else a general plan's domains, else its number. */
export const planTitle = (plan: SideboardPlan, at: number): string =>
  plan.name.trim() || (plan.legend === null ? planTarget(plan) : `Plan ${at + 1}`);

const Side = ({ side, cards }: { side: PlanSide; cards: CardRef[] }) => {
  const { index } = useCatalog();
  const s = SIDES[side];
  return (
    <View className="flex-1">
      <View className="mb-1 flex-row items-center gap-2">
        <Text className={`font-display-bold text-[15px] ${s.text}`}>{s.label}</Text>
        <Text className="font-mono-medium text-[13px] text-ink-secondary">{planCount(cards)}</Text>
      </View>
      {cards.length === 0 && (
        <Text className="py-1 text-[13px] text-ink-tertiary">Nothing yet</Text>
      )}
      {(index ? sortByCost(cards, index) : cards).map((c) => (
        <View
          key={c.name}
          accessible
          accessibilityLabel={`${s.label}: ${c.count} ${c.name}`}
          className="min-h-[44px] flex-row items-center gap-2 py-0.5"
        >
          <View className={`min-w-[28px] items-center rounded-md px-1 py-0.5 ${s.tint}`}>
            <Text className={`font-mono-medium text-[14px] ${s.text}`}>
              {s.sign}
              {c.count}
            </Text>
          </View>
          <CardArt card={c} variant="thumb" />
          <Text numberOfLines={2} className="flex-1 text-[13px] leading-[17px] text-ink-primary">
            {c.name}
          </Text>
        </View>
      ))}
    </View>
  );
};

/** Swaps to read at a glance: what goes out on the left, what comes in on the right. */
const PlanCards = ({ swap }: { swap: PlanSwap }) => (
  <View className="flex-row gap-4">
    <Side side="out" cards={swap.out} />
    <Side side="in" cards={swap.in} />
  </View>
);

/** The plan's note, under its cards. */
export const PlanNote = ({ plan }: { plan: SideboardPlan }) =>
  plan.notes?.trim() ? (
    <Text className="mt-2 border-t border-border/60 pt-2 text-[14px] leading-5 text-ink-primary">
      {plan.notes.trim()}
    </Text>
  ) : null;

export default PlanCards;
