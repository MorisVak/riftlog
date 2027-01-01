import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  DECK_TARGETS,
  bannedCardNames,
  cardsIn,
  MAX_COPIES,
  MAX_SIDEBOARD,
  NEEKO_LEGENDS,
  cardOf,
  deckBuildIssues,
  legendRuleIssue,
  roomFor,
  sectionTotals,
  sortByCost,
  type BuildSection,
  type CardRef,
  type CatalogCard,
  type CatalogIndex,
  type DeckBuildIssue,
  type DeckList,
} from '@riftlog/core';
import BuilderTile from '@/components/builder/builderTile';
import DeckStatsView from '@/components/builder/deckStatsView';
import OverlaySheet from '@/components/builder/overlaySheet';
import MoveButtons, { type OnMove } from '@/components/builder/moveButtons';
import QtyStepper from '@/components/builder/qtyStepper';
import CardArt from '@/components/deck/cardArt';
import { LayoutSwitch, type DeckLayout } from '@/components/deck/deckView';
import { listNames } from '@/components/deck/legality';
import Icon from '@/components/icon';

export type DeckSheetTab = 'deck' | 'stats';

const issueText = (issue: DeckBuildIssue): string => {
  switch (issue.kind) {
    case 'off_legend':
      return `Doesn’t fit your legend: ${listNames(issue.names)}`;
    case 'too_many_copies':
      return `More than ${MAX_COPIES} copies: ${listNames(issue.names)}`;
    case 'too_many_signatures':
      return `${issue.count} signature cards, 3 is the limit`;
    case 'wrong_champion':
      return `${issue.name} can’t be this legend’s champion`;
    case 'repeated_battlefields':
      return `More than once: ${listNames(issue.names)}`;
    case 'main_size':
      return `${issue.count} cards in the main deck, ${DECK_TARGETS.main} is the limit`;
    case 'sideboard_size':
      return `${issue.count} cards in the sideboard, ${MAX_SIDEBOARD} is the limit`;
    case 'banned':
      return `Banned: ${listNames(issue.names)}`;
  }
};

const COLUMNS = 3;
const GAP = 8;

/**
 * The deck so far: every card with its counter, and its stats beside it. The
 * main deck is one list by cost (not split by type), as rows or as a gallery.
 */
const DeckSheet = ({
  list,
  index,
  tab: startTab,
  layout,
  onLayoutChange,
  onClose,
  onStep,
  onMove,
  onDrop,
  onCard,
  onChangeLegend,
  onChangeChampion,
  onAddLegend,
  onDropOffLegend,
}: {
  list: DeckList;
  index: CatalogIndex;
  tab: DeckSheetTab;
  layout: DeckLayout;
  onLayoutChange: (layout: DeckLayout) => void;
  onClose: () => void;
  onStep: (section: BuildSection, card: CatalogCard, by: 1 | -1) => void;
  onMove: OnMove;
  /** Take out an entry the catalog doesn't know, or an additional legend. */
  onDrop: (section: BuildSection | 'unsorted' | 'additionalLegends', at: number) => void;
  onCard: (card: CatalogCard) => void;
  onChangeLegend: () => void;
  onChangeChampion: () => void;
  onAddLegend: () => void;
  /** Takes every card out that doesn't fit the legend. */
  onDropOffLegend: () => void;
}) => {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState(startTab);
  const totals = sectionTotals(list);
  const issues = deckBuildIssues(list, index);
  const legendIssue = legendRuleIssue(list);
  const banned = bannedCardNames(list, index);
  // Three tiles a row inside a group: screen, sheet and group padding.
  const { width: screen } = useWindowDimensions();
  const tileW = Math.floor((screen - 32 - 2 - 24 - GAP * (COLUMNS - 1)) / COLUMNS);

  type Entry = { ref: CardRef; at: number; card: CatalogCard | null };
  const entries = (cards: readonly CardRef[]): Entry[] =>
    sortByCost(cards, index).map((ref) => ({
      ref,
      at: cards.indexOf(ref),
      card: cardOf(ref, index),
    }));

  const row = (section: BuildSection, { ref, at, card }: Entry) => {
    const costs = section === 'main' || section === 'sideboard' || section === 'bench';
    const benched = section === 'bench';
    const open = () => card && onCard(card);
    return (
      <View
        key={`${section}-${at}`}
        className={`flex-row items-center gap-2.5 border-t border-border/60 pl-1.5 pr-1 ${
          benched ? 'min-h-[72px] py-2' : 'min-h-[60px] py-1'
        }`}
      >
        {/* The name beside it is the button screen readers find. */}
        <Pressable
          accessible={false}
          disabled={!card}
          onPress={open}
          className="flex-row items-center gap-2.5 active:opacity-60"
        >
          {costs && (
            <Text className="w-6 text-center font-display text-[13px] text-ink-secondary">
              {card?.energy ?? ''}
            </Text>
          )}
          {/* The printing in the deck, as in the saved deck's list. */}
          <CardArt card={ref} variant="thumb" />
        </Pressable>
        <View className="flex-1 gap-1.5">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${ref.count} ${ref.name}, details`}
            disabled={!card}
            onPress={open}
            hitSlop={{ top: 8 }}
            className="active:opacity-60"
          >
            <Text numberOfLines={2} className="text-[15px] text-ink-primary">
              {ref.name}
            </Text>
            {!card && (
              <Text className="text-[12px] text-ink-secondary">Not in the card catalog</Text>
            )}
          </Pressable>
          {card && benched && <MoveButtons card={card} list={list} index={index} onMove={onMove} />}
        </View>
        {card ? (
          <QtyStepper
            name={ref.name}
            count={ref.count}
            canAdd={roomFor(list, section, card, index) > 0}
            onChange={(by) => onStep(section, card, by)}
          />
        ) : (
          <DropButton name={ref.name} onPress={() => onDrop(section, at)} />
        )}
      </View>
    );
  };

  /** A section's cards in the chosen layout; the champion stands at its cost. */
  const cards = (section: BuildSection, champion: CardRef | null = null) => {
    const all = entries(champion ? [...cardsIn(list, section), champion] : cardsIn(list, section));
    const isChampion = (e: Entry) => champion !== null && e.ref === champion;
    if (layout === 'list') {
      return all.map((e) =>
        isChampion(e) ? (
          <ChampionRow key="champion" card={e.ref} known={e.card} onCard={onCard} />
        ) : (
          row(section, e)
        ),
      );
    }
    const height = Math.round(section === 'battlefields' ? (tileW * 63) / 88 : (tileW * 88) / 63);
    return (
      <>
        <View style={{ gap: GAP }} className="flex-row flex-wrap px-3 pb-3">
          {all.map((e) =>
            e.card ? (
              <View
                key={isChampion(e) ? 'champion' : `${section}-${e.at}`}
                style={{ width: tileW, gap: 6 }}
              >
                <BuilderTile
                  card={e.card}
                  code={e.ref.code}
                  width={tileW}
                  height={height}
                  count={e.ref.count}
                  elsewhere={isChampion(e) ? 'CC' : null}
                  full={roomFor(list, section, e.card, index) <= 0}
                  single={section === 'battlefields'}
                  arts={1}
                  banned={banned.includes(e.card.name)}
                  tapOpens
                  chosen={isChampion(e)}
                  actions={{
                    add: (card) => onStep(section, card, 1),
                    remove: (card) => onStep(section, card, -1),
                    details: onCard,
                  }}
                />
                {section === 'bench' && (
                  <MoveButtons fill card={e.card} list={list} index={index} onMove={onMove} />
                )}
              </View>
            ) : null,
          )}
        </View>
        {/* No art to show: these stay rows. */}
        {all.filter((e) => !e.card && !isChampion(e)).map((e) => row(section, e))}
      </>
    );
  };

  return (
    <OverlaySheet
      tall
      onClose={onClose}
      header={(close) => (
        <View className="flex-row items-center gap-3 pb-3">
          <View className="flex-1 flex-row rounded-xl bg-surface p-1">
            {(['deck', 'stats'] as const).map((t) => (
              <Pressable
                key={t}
                accessibilityRole="tab"
                accessibilityState={{ selected: tab === t }}
                onPress={() => setTab(t)}
                style={{ height: 38 }}
                className={`flex-1 items-center justify-center rounded-lg ${tab === t ? 'bg-accent' : ''}`}
              >
                <Text
                  className={`font-display text-[15px] ${tab === t ? 'text-background' : 'text-ink-secondary'}`}
                >
                  {t === 'deck' ? 'Deck' : 'Stats'}
                </Text>
              </Pressable>
            ))}
          </View>
          {tab === 'deck' && <LayoutSwitch value={layout} onChange={onLayoutChange} />}
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={close}
            hitSlop={6}
            className="h-10 w-10 items-center justify-center rounded-full border border-border bg-elevated"
          >
            <Icon name="chevron-down" size={19} className="text-ink-secondary" />
          </TouchableOpacity>
        </View>
      )}
    >
      {() => (
        <ScrollView
          key={tab}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingBottom: insets.bottom + 24,
            gap: 12,
          }}
          showsVerticalScrollIndicator={false}
        >
          {tab === 'stats' ? (
            <DeckStatsView
              list={list}
              index={index}
              onCard={(ref) => {
                const card = cardOf(ref, index);
                if (card) onCard(card);
              }}
            />
          ) : (
            <>
              {issues.length > 0 && (
                <View className="gap-2 rounded-2xl border border-border bg-surface p-4">
                  {issues.map((issue) => (
                    <View key={issue.kind} className="flex-row gap-2">
                      <Icon name="alert-triangle" size={14} className="mt-0.5 text-ink-primary" />
                      <Text className="flex-1 text-[13px] leading-[18px] text-ink-primary">
                        {issueText(issue)}
                      </Text>
                      {issue.kind === 'off_legend' && (
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel="Remove the cards that don’t fit your legend"
                          hitSlop={12}
                          onPress={onDropOffLegend}
                          className="pl-2"
                        >
                          <Text className="font-display text-[14px] text-accent">Remove</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  ))}
                </View>
              )}

              <View className="flex-row gap-3">
                <Lead
                  label="Legend"
                  card={list.legend}
                  onChange={onChangeLegend}
                  onOpen={onCard}
                  index={index}
                />
                <Lead
                  label="Champion"
                  card={list.champion}
                  onChange={onChangeChampion}
                  onOpen={onCard}
                  index={index}
                />
              </View>

              {(legendIssue !== null || list.additionalLegends.length > 0) && (
                <Group
                  title="Additional legends"
                  count={`${list.additionalLegends.length}/${NEEKO_LEGENDS}`}
                >
                  {list.additionalLegends.map((ref, at) => (
                    <View
                      key={at}
                      className="min-h-[52px] flex-row items-center border-t border-border/60 pl-4 pr-1"
                    >
                      <Text numberOfLines={1} className="flex-1 text-[15px] text-ink-primary">
                        {ref.name}
                      </Text>
                      <DropButton name={ref.name} onPress={() => onDrop('additionalLegends', at)} />
                    </View>
                  ))}
                  {list.additionalLegends.length < NEEKO_LEGENDS && (
                    <TouchableOpacity
                      accessibilityRole="button"
                      onPress={onAddLegend}
                      className="h-12 flex-row items-center gap-2 border-t border-border/60 px-4"
                    >
                      <Icon name="plus" size={16} className="text-accent" />
                      <Text className="font-display text-[14px] text-accent">Add a legend</Text>
                    </TouchableOpacity>
                  )}
                </Group>
              )}

              {list.runes.length > 0 && (
                <Group title="Runes" count={`${totals.runes}/${DECK_TARGETS.runes}`}>
                  {cards('runes')}
                </Group>
              )}

              {totals.main > 0 && (
                <Group title="Main deck" count={`${totals.main}/${DECK_TARGETS.main}`}>
                  {cards('main', list.champion)}
                </Group>
              )}
              {list.battlefields.length > 0 && (
                <Group
                  title="Battlefields"
                  count={`${totals.battlefields}/${DECK_TARGETS.battlefields}`}
                >
                  {cards('battlefields')}
                </Group>
              )}
              {list.sideboard.length > 0 && (
                <Group title="Sideboard" count={`${totals.sideboard}/${MAX_SIDEBOARD}`}>
                  {cards('sideboard')}
                </Group>
              )}
              {cardsIn(list, 'bench').length > 0 && (
                <Group
                  title="Bench"
                  count={`${cardsIn(list, 'bench').reduce((n, c) => n + c.count, 0)}`}
                >
                  {cards('bench')}
                </Group>
              )}
              {(list.unsorted?.length ?? 0) > 0 && (
                <Group title="Unsorted">
                  {list.unsorted?.map((ref, at) => (
                    <View
                      key={at}
                      className="min-h-[52px] flex-row items-center border-t border-border/60 pl-4 pr-1"
                    >
                      <Text className="flex-1 text-[15px] text-ink-primary">
                        {ref.count}× {ref.name}
                      </Text>
                      <DropButton name={ref.name} onPress={() => onDrop('unsorted', at)} />
                    </View>
                  ))}
                </Group>
              )}
            </>
          )}
        </ScrollView>
      )}
    </OverlaySheet>
  );
};

/** The chosen champion in the main deck's list: changed above, not counted here. */
const ChampionRow = ({
  card,
  known,
  onCard,
}: {
  card: CardRef;
  known: CatalogCard | null;
  onCard: (card: CatalogCard) => void;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={`${card.name}, chosen champion, details`}
    disabled={!known}
    onPress={() => known && onCard(known)}
    className="min-h-[60px] flex-row items-center gap-2.5 border-t border-border/60 py-1 pl-1.5 pr-4 active:opacity-60"
  >
    <Text className="w-6 text-center font-display text-[13px] text-ink-secondary">
      {known?.energy ?? ''}
    </Text>
    <CardArt card={card} variant="thumb" chosen />
    <Text numberOfLines={2} className="flex-1 text-[15px] text-ink-primary">
      {card.name}
    </Text>
    <View className="rounded-full bg-chosen-tint px-2 py-0.5">
      <Text className="font-display text-[11px] text-chosen">CC</Text>
    </View>
  </Pressable>
);

const DropButton = ({ name, onPress }: { name: string; onPress: () => void }) => (
  <TouchableOpacity
    accessibilityRole="button"
    accessibilityLabel={`Remove ${name}`}
    onPress={onPress}
    style={{ width: 44, height: 44 }}
    className="items-center justify-center"
  >
    <Icon name="x" size={17} className="text-ink-secondary" />
  </TouchableOpacity>
);

const Group = ({
  title,
  count,
  children,
}: {
  title: string;
  count?: string;
  children: React.ReactNode;
}) => (
  <View className="overflow-hidden rounded-2xl border border-border bg-surface">
    <View className="flex-row items-center justify-between px-4 py-2.5">
      <Text className="font-display text-base text-ink-secondary">{title}</Text>
      {count !== undefined && (
        <Text className="font-display-bold text-[14px] text-ink-primary">{count}</Text>
      )}
    </View>
    {children}
  </View>
);

/** Legend and champion, side by side: tap the art for its arts, "Change" for another. */
const Lead = ({
  label,
  card,
  index,
  onChange,
  onOpen,
}: {
  label: string;
  card: CardRef | null;
  index: CatalogIndex;
  onChange: () => void;
  onOpen: (card: CatalogCard) => void;
}) => {
  const known = cardOf(card, index);
  return (
    <View className="flex-1 flex-row gap-3 rounded-2xl border border-border bg-surface p-3">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          card ? `${label}: ${card.name}, details` : `Choose a ${label.toLowerCase()}`
        }
        onPress={() => (known ? onOpen(known) : onChange())}
        className="active:opacity-70"
      >
        {card ? (
          <CardArt card={card} variant="tile" width={58} />
        ) : (
          <View
            style={{ width: 58, height: 81 }}
            className="items-center justify-center rounded-lg border border-dashed border-border"
          >
            <Icon name="plus" size={18} className="text-accent" />
          </View>
        )}
      </Pressable>
      <View className="flex-1 justify-between">
        <View>
          <Text className="text-[12px] text-ink-secondary">{label}</Text>
          <Text
            numberOfLines={2}
            className="font-display text-[13px] leading-[17px] text-ink-primary"
          >
            {card?.name ?? 'None yet'}
          </Text>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Change ${label.toLowerCase()}`}
          onPress={onChange}
          hitSlop={10}
        >
          <Text className="font-display text-[14px] text-accent">{card ? 'Change' : 'Choose'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default DeckSheet;
