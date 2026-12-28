import React from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  ENERGY_TOP,
  NO_CARD_FILTER,
  type CardFilter,
  type CatalogSet,
  type Domain,
} from '@riftlog/core';
import OverlaySheet from '@/components/builder/overlaySheet';
import { DomainIcon, domainLabel } from '@/components/deck/domain';
import { Section, Segmented } from '@/components/history/filterSheet';
import Icon from '@/components/icon';

const TYPES = [
  { value: 'Unit', label: 'Units' },
  { value: 'Spell', label: 'Spells' },
  { value: 'Gear', label: 'Gear' },
];
const ENERGIES = Array.from({ length: ENERGY_TOP + 1 }, (_, i) => i);
const energyLabel = (e: number) => (e === ENERGY_TOP ? `${e}+` : `${e}`);

/** The browser's filters: the core filter plus "only what's in the deck". */
export type BrowserFilter = CardFilter & { mineOnly: boolean };
export const NO_BROWSER_FILTER: BrowserFilter = { ...NO_CARD_FILTER, mineOnly: false };

type ActiveFilter = { key: string; label: string; clear: Partial<BrowserFilter> };

/** What's filtered (not the search), each with what removing it resets. */
export const activeFilters = (f: BrowserFilter, sets: CatalogSet[]): ActiveFilter[] => {
  const out: ActiveFilter[] = [];
  if (f.mineOnly) out.push({ key: 'mine', label: 'In deck', clear: { mineOnly: false } });
  const type = TYPES.find((t) => t.value === f.type);
  if (type) out.push({ key: 'type', label: type.label, clear: { type: null } });
  if (f.domain) {
    out.push({ key: 'domain', label: domainLabel(f.domain as Domain), clear: { domain: null } });
  }
  if (f.energy.length > 0) {
    out.push({
      key: 'energy',
      label: `Energy ${f.energy.map(energyLabel).join(', ')}`,
      clear: { energy: [] },
    });
  }
  if (f.sets.length > 0) {
    const names = sets.filter((s) => f.sets.includes(s.code)).map((s) => s.name);
    out.push({ key: 'sets', label: names.join(', '), clear: { sets: [] } });
  }
  return out;
};

/** Beside the search, with how many filters are on. */
export const FilterButton = ({ count, onPress }: { count: number; onPress: () => void }) => (
  <TouchableOpacity
    accessibilityRole="button"
    accessibilityLabel={count > 0 ? `Filters, ${count} on` : 'Filters'}
    onPress={onPress}
    className={`flex-row items-center gap-1.5 rounded-xl border px-3.5 ${
      count > 0 ? 'border-accent bg-accent/15' : 'border-border bg-background'
    }`}
  >
    <Icon name="sliders" size={16} className={count > 0 ? 'text-accent' : 'text-ink-secondary'} />
    <Text className={`font-display text-[15px] ${count > 0 ? 'text-accent' : 'text-ink-primary'}`}>
      Filter
    </Text>
    {count > 0 && (
      <View className="min-w-[18px] items-center rounded-full bg-accent px-1">
        <Text className="font-display-bold text-[11px] text-background">{count}</Text>
      </View>
    )}
  </TouchableOpacity>
);

/** The active filters above the search; tap one to drop it. */
export const ActiveFilters = ({
  filter,
  sets,
  onChange,
}: {
  filter: BrowserFilter;
  sets: CatalogSet[];
  onChange: (f: BrowserFilter) => void;
}) => (
  <View className="mx-4 flex-row flex-wrap gap-2">
    {activeFilters(filter, sets).map((a) => (
      <TouchableOpacity
        key={a.key}
        accessibilityRole="button"
        accessibilityLabel={`Remove filter ${a.label}`}
        hitSlop={4}
        onPress={() => {
          Haptics.selectionAsync();
          onChange({ ...filter, ...a.clear });
        }}
        className="h-9 flex-row items-center gap-1.5 rounded-full border border-accent bg-accent/15 pl-3.5 pr-2.5"
      >
        <Text numberOfLines={1} className="shrink font-display text-[14px] text-ink-primary">
          {a.label}
        </Text>
        <Icon name="x" size={14} className="text-accent-soft" />
      </TouchableOpacity>
    ))}
  </View>
);

/**
 * The card browser's filters, laid out like History's: everything in view at
 * once, applied at once, and the button says how many cards are left.
 */
const CardFilterSheet = ({
  filter,
  onChange,
  domains,
  sets,
  setsOnly = false,
  resultCount,
  onClose,
}: {
  filter: BrowserFilter;
  onChange: (f: BrowserFilter) => void;
  /** The legend's; with one there is nothing to choose. */
  domains: Domain[];
  sets: CatalogSet[];
  /** Battlefields: they have no energy, domain or other type. */
  setsOnly?: boolean;
  resultCount: number;
  onClose: () => void;
}) => {
  const insets = useSafeAreaInsets();
  const toggleEnergy = (e: number) =>
    onChange({
      ...filter,
      energy: filter.energy.includes(e)
        ? filter.energy.filter((x) => x !== e)
        : [...filter.energy, e].sort((a, b) => a - b),
    });

  const toggleSet = (code: string) =>
    onChange({
      ...filter,
      sets: filter.sets.includes(code)
        ? filter.sets.filter((x) => x !== code)
        : [...filter.sets, code],
    });

  return (
    <OverlaySheet
      onClose={onClose}
      header={() => (
        <View className="flex-row items-center justify-between">
          <Text className="font-display-bold text-xl text-ink-primary">Filter cards</Text>
          {activeFilters(filter, sets).length > 0 && (
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => {
                Haptics.selectionAsync();
                onChange({ ...NO_BROWSER_FILTER, query: filter.query });
              }}
              hitSlop={10}
              className="px-2"
            >
              <Text className="font-display text-[15px] text-accent">Reset</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    >
      {(close) => (
        <>
          <ScrollView className="shrink px-4" bounces={false} showsVerticalScrollIndicator={false}>
            {!setsOnly && (
              <>
                <Section title="Type">
                  <Segmented<string>
                    value={filter.type}
                    onChange={(type) => onChange({ ...filter, type })}
                    options={[{ value: null, label: 'All' }, ...TYPES]}
                  />
                </Section>
                {domains.length > 1 && (
                  <Section title="Domain">
                    <Segmented<string>
                      value={filter.domain}
                      onChange={(domain) => onChange({ ...filter, domain })}
                      options={[
                        { value: null, label: 'All' },
                        ...domains.map((d) => ({
                          value: d,
                          label: domainLabel(d),
                          icon: <DomainIcon domain={d} size={18} />,
                        })),
                      ]}
                    />
                  </Section>
                )}
                <Section title="Energy">
                  <View className="flex-row gap-1.5">
                    {ENERGIES.map((e) => {
                      const on = filter.energy.includes(e);
                      return (
                        <TouchableOpacity
                          key={e}
                          accessibilityRole="button"
                          accessibilityLabel={`Energy ${e}${e === ENERGY_TOP ? ' or more' : ''}`}
                          accessibilityState={{ selected: on }}
                          onPress={() => {
                            Haptics.selectionAsync();
                            toggleEnergy(e);
                          }}
                          className={`h-12 flex-1 items-center justify-center rounded-xl border ${
                            on ? 'border-accent bg-accent' : 'border-border bg-surface'
                          }`}
                        >
                          <Text
                            className={`font-display-bold text-[16px] ${on ? 'text-background' : 'text-ink-primary'}`}
                          >
                            {energyLabel(e)}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </Section>
              </>
            )}
            <Section title="Set">
              <View className="flex-row flex-wrap gap-2">
                {sets.map((s) => {
                  const on = filter.sets.includes(s.code);
                  return (
                    <TouchableOpacity
                      key={s.code}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      onPress={() => {
                        Haptics.selectionAsync();
                        toggleSet(s.code);
                      }}
                      className={`h-11 justify-center rounded-xl border px-3.5 ${
                        on ? 'border-accent bg-accent' : 'border-border bg-surface'
                      }`}
                    >
                      <Text
                        className={`font-display text-[14px] ${on ? 'text-background' : 'text-ink-secondary'}`}
                      >
                        {s.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </Section>
            {!setsOnly && (
              <Section title="Show">
                <Segmented<'mine'>
                  value={filter.mineOnly ? 'mine' : null}
                  onChange={(v) => onChange({ ...filter, mineOnly: v === 'mine' })}
                  options={[
                    { value: null, label: 'All cards' },
                    { value: 'mine', label: 'In this deck' },
                  ]}
                />
              </Section>
            )}
          </ScrollView>
          <View className="px-4 pt-6" style={{ paddingBottom: insets.bottom + 12 }}>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={close}
              className="h-12 items-center justify-center rounded-full bg-accent active:bg-accent-strong"
            >
              <Text className="font-display-bold text-base text-background">
                {resultCount === 0
                  ? 'No cards'
                  : `Show ${resultCount} ${resultCount === 1 ? 'card' : 'cards'}`}
              </Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </OverlaySheet>
  );
};

export default CardFilterSheet;
