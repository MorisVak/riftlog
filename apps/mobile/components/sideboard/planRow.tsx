import React, { useState } from 'react';
import { Pressable, Text, TouchableOpacity, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import {
  planIssues,
  swapOf,
  type DeckList,
  type PlanTurn,
  type SideboardPlan,
} from '@riftlog/core';
import Icon from '@/components/icon';
import PlanCards, { PlanNote } from '@/components/sideboard/planCards';
import TurnSwitch from '@/components/sideboard/turnSwitch';
import SwipeToDelete from '@/components/swipeToDelete';

/** What the deck's list no longer lets a plan do, both turns. */
export const issuesOf = (plan: SideboardPlan, list: DeckList) => {
  const turns: PlanTurn[] = plan.second ? ['first', 'second'] : ['first'];
  return turns.flatMap((t) => planIssues(swapOf(plan, t), list));
};

/** One plan in the guide: a line to tap or swipe away, unfolded its cards. */
const PlanRow = ({
  plan,
  title,
  list,
  open,
  onToggle,
  onEdit,
  onDelete,
}: {
  plan: SideboardPlan;
  title: string;
  /** The deck as it is now. */
  list: DeckList;
  open: boolean;
  onToggle: () => void;
  /** Opens the editor on the half that's showing. */
  onEdit: (turn: PlanTurn) => void;
  onDelete: () => void;
}) => {
  const [turn, setTurn] = useState<PlanTurn>('first');
  const issues = issuesOf(plan, list);
  const short = issues.some((x) => x.kind === 'short');

  return (
    <SwipeToDelete
      accessibilityLabel={`Delete ${title}`}
      confirmTitle="Delete this plan?"
      confirmMessage="This can't be undone."
      onDelete={onDelete}
      className="border-t border-border"
    >
      {(row) => (
        <View className="bg-surface">
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            accessibilityLabel={`${title}${issues.length > 0 ? ', needs a look' : ''}`}
            // Screen readers don't reach a button inside a button.
            accessibilityActions={[{ name: 'edit', label: 'Edit' }]}
            onAccessibilityAction={() => onEdit(turn)}
            onPress={() => {
              if (row.isOpen) {
                row.close();
                return;
              }
              Haptics.selectionAsync();
              onToggle();
            }}
            className="min-h-[52px] flex-row items-center gap-2.5 px-4 active:bg-elevated"
          >
            <Text
              numberOfLines={1}
              className="flex-1 font-display-bold text-[15px] text-ink-primary"
            >
              {title}
            </Text>
            {issues.length > 0 && (
              <Icon name="alert-triangle" size={14} className="text-ink-primary" />
            )}
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`Edit ${title}`}
              onPress={() => onEdit(turn)}
              hitSlop={{ top: 8, bottom: 8, left: 8 }}
              className="h-9 flex-row items-center gap-1.5 rounded-full border border-border bg-elevated px-3.5"
            >
              <Icon name="edit-2" size={14} className="text-accent" />
              <Text className="font-display text-[15px] text-accent">Edit</Text>
            </TouchableOpacity>
            <Icon
              name={open ? 'chevron-up' : 'chevron-down'}
              size={18}
              className="text-ink-secondary"
            />
          </Pressable>
          {open && (
            <Animated.View entering={FadeIn.duration(150)}>
              <View className="px-4 pb-1">
                {issues.length > 0 && (
                  <Text className="mb-2.5 text-[13px] text-ink-primary">
                    {short ? 'Some cards are no longer in your deck' : 'Out and in don’t match'}
                  </Text>
                )}
                {plan.second && (
                  <View className="mb-3">
                    <TurnSwitch value={turn} onChange={setTurn} />
                  </View>
                )}
                {/* The cards are a way into the editor too. */}
                <Pressable
                  accessible={false}
                  onPress={() => (row.isOpen ? row.close() : onEdit(turn))}
                  className="pb-3"
                >
                  <PlanCards swap={swapOf(plan, turn)} />
                  <PlanNote plan={plan} />
                </Pressable>
              </View>
            </Animated.View>
          )}
        </View>
      )}
    </SwipeToDelete>
  );
};

export default PlanRow;
