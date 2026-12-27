import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  cardOf,
  deckStats,
  type CardRef,
  type CatalogIndex,
  type DeckList,
  type DeckStats,
} from '@riftlog/core';
import { DomainIcon, asDomain, domainLabel } from '@/components/deck/domain';

const TYPES = [
  { key: 'Unit', label: 'Units', fill: 'bg-type-unit' },
  { key: 'Spell', label: 'Spells', fill: 'bg-type-spell' },
  { key: 'Gear', label: 'Gear', fill: 'bg-type-gear' },
] as const;

const CURVE_H = 132;
const MIGHT_H = 64;
/** A part of a column shows its number from this height on. */
const LABEL_H = 15;

const Card = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <View className="rounded-2xl border border-border bg-surface p-4">
    <Text className="mb-3 font-display text-base text-ink-secondary">{title}</Text>
    {children}
  </View>
);

const Tile = ({ value, label }: { value: string; label: string }) => (
  <View className="flex-1 rounded-2xl border border-border bg-surface px-3 py-3">
    <Text className="font-display-bold text-[22px] text-ink-primary">{value}</Text>
    <Text className="text-[12px] text-ink-secondary">{label}</Text>
  </View>
);

const oneDecimal = (n: number | null) => (n === null ? '–' : n.toFixed(1));

/** The curve as a few bars, for the bar at the bottom of the builder. */
export const MiniCurve = ({ stats }: { stats: DeckStats }) => {
  const top = Math.max(1, ...stats.curve.map((c) => c.total));
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      className="h-8 flex-row items-end gap-[3px]"
    >
      {stats.curve.map((c) => (
        <View
          key={c.energy}
          style={{ width: 6, height: Math.max(2, (c.total / top) * 30) }}
          className={`rounded-t-sm ${c.total > 0 ? 'bg-accent-soft' : 'bg-border'}`}
        />
      ))}
    </View>
  );
};

/**
 * What the deck is made of: energy curve by type, averages, power against
 * runes, unit might and keywords. Tap a cost to see its cards. Every bar has
 * its number, so color never carries anything alone.
 */
const DeckStatsView = ({
  list,
  index,
  onCard,
}: {
  list: DeckList;
  index: CatalogIndex;
  onCard: (ref: CardRef) => void;
}) => {
  const stats = useMemo(() => deckStats(list, index), [list, index]);
  const [open, setOpen] = useState<number | null>(null);
  const top = Math.max(4, ...stats.curve.map((c) => c.total));
  const mightTop = Math.max(1, ...stats.might);
  const cardsAt = (energy: number) =>
    [...(list.champion ? [list.champion] : []), ...list.main].filter((ref) => {
      const card = cardOf(ref, index);
      return card !== null && (card.energy ?? 0) === energy;
    });

  return (
    <View className="gap-3">
      <Card title="Energy curve">
        <View className="mb-3 flex-row flex-wrap gap-x-4 gap-y-1">
          {TYPES.map((t) => (
            <View key={t.key} className="flex-row items-center gap-1.5">
              <View className={`h-2.5 w-2.5 rounded-sm ${t.fill}`} />
              <Text className="text-[13px] text-ink-primary">
                {t.label} <Text className="font-display-bold">{stats.types[t.key]}</Text>
              </Text>
            </View>
          ))}
        </View>
        <View className="flex-row gap-1.5">
          {stats.curve.map((c) => (
            <Pressable
              key={c.energy}
              accessibilityRole="button"
              accessibilityState={{ expanded: open === c.energy }}
              accessibilityLabel={`${c.energy} energy: ${c.total} cards, ${c.Unit} units, ${c.Spell} spells, ${c.Gear} gear`}
              disabled={c.total === 0}
              onPress={() => setOpen((o) => (o === c.energy ? null : c.energy))}
              className={`flex-1 rounded-lg ${open === c.energy ? 'bg-accent/15' : ''}`}
            >
              <View style={{ height: CURVE_H + 20 }} className="items-center justify-end">
                {c.total > 0 && (
                  <Text className="mb-1 font-display-bold text-[13px] text-ink-primary">
                    {c.total}
                  </Text>
                )}
                <View className="w-full max-w-[30px] gap-0.5 overflow-hidden rounded-t">
                  {[...TYPES].reverse().map((t) => {
                    const h = (c[t.key] / top) * CURVE_H;
                    return h > 0 ? (
                      <View
                        key={t.key}
                        style={{ height: h }}
                        className={`items-center justify-center ${t.fill}`}
                      >
                        {h >= LABEL_H && c[t.key] !== c.total && (
                          <Text className="font-display text-[11px] text-background">
                            {c[t.key]}
                          </Text>
                        )}
                      </View>
                    ) : null;
                  })}
                </View>
              </View>
              <View className="border-t border-border pt-1">
                <Text className="text-center text-[12px] text-ink-secondary">{c.energy}</Text>
              </View>
            </Pressable>
          ))}
        </View>
        {open !== null && (
          <View className="mt-3 border-t border-border pt-2">
            {cardsAt(open).map((ref, i) => (
              <Pressable
                key={`${ref.name}-${ref.code}-${i}`}
                accessibilityRole="button"
                onPress={() => onCard(ref)}
                className="min-h-[40px] flex-row items-center gap-3 active:opacity-60"
              >
                <Text className="w-5 font-display-bold text-[14px] text-accent-soft">
                  {ref.count}
                </Text>
                <Text numberOfLines={1} className="flex-1 text-[14px] text-ink-primary">
                  {ref.name}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </Card>

      <View className="flex-row gap-3">
        <Tile value={oneDecimal(stats.averageEnergy)} label="Avg. energy" />
        <Tile value={oneDecimal(stats.averageMight)} label="Avg. might" />
        <Tile value={String(stats.powerCards)} label="Power cards" />
      </View>

      <Card title="Power and runes">
        <View className="mb-1 flex-row">
          <View className="flex-1" />
          {['Cards', 'Power', 'Runes'].map((h) => (
            <Text key={h} className="w-14 text-right text-[12px] text-ink-secondary">
              {h}
            </Text>
          ))}
        </View>
        {stats.domains.map((d) => {
          const domain = asDomain(d.domain);
          return (
            <View key={d.domain} className="min-h-[34px] flex-row items-center">
              <View className="flex-1 flex-row items-center gap-2">
                {domain && <DomainIcon domain={domain} size={18} />}
                <Text className="text-[14px] text-ink-primary">
                  {domain ? domainLabel(domain) : d.domain === 'both' ? 'Both' : 'No domain'}
                </Text>
              </View>
              {[d.cards, d.power, d.runes].map((n, i) => (
                <Text
                  key={i}
                  className="w-14 text-right font-display-bold text-[15px] text-ink-primary"
                >
                  {n ?? '–'}
                </Text>
              ))}
            </View>
          );
        })}
      </Card>

      {stats.might.length > 0 && (
        <Card title="Unit might">
          <View className="flex-row gap-1.5">
            {stats.might.map((n, m) => (
              <View
                key={m}
                accessible
                accessibilityLabel={`${m} might: ${n} units`}
                className="flex-1"
              >
                <View style={{ height: MIGHT_H + 20 }} className="items-center justify-end">
                  {n > 0 && (
                    <Text className="mb-1 font-display-bold text-[12px] text-ink-primary">{n}</Text>
                  )}
                  <View
                    style={{ height: (n / mightTop) * MIGHT_H }}
                    className="w-full max-w-[26px] rounded-t bg-type-unit"
                  />
                </View>
                <View className="border-t border-border pt-1">
                  <Text className="text-center text-[12px] text-ink-secondary">{m}</Text>
                </View>
              </View>
            ))}
          </View>
        </Card>
      )}

      {stats.keywords.length > 0 && (
        <Card title="Keywords">
          <View className="flex-row flex-wrap gap-2">
            {stats.keywords.map((k) => (
              <View
                key={k.word}
                className="flex-row items-center gap-1.5 rounded-full bg-elevated px-3 py-1"
              >
                <Text className="text-[13px] text-ink-primary">{k.word}</Text>
                <Text className="font-display-bold text-[13px] text-accent-soft">{k.cards}</Text>
              </View>
            ))}
          </View>
        </Card>
      )}
    </View>
  );
};

export default DeckStatsView;
