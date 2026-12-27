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
import * as Haptics from 'expo-haptics';
import {
  NO_LEGEND_ART,
  artOptions,
  legendArtPrinting,
  refTo,
  type CatalogCard,
  type Domain,
} from '@riftlog/core';
import OverlaySheet from '@/components/builder/overlaySheet';
import CardArt from '@/components/deck/cardArt';
import { Chip, ChipText, Stats } from '@/components/deck/cardSheet';
import CardText from '@/components/deck/cardText';
import { BannedBadge } from '@/components/deck/legality';
import { DomainChip, asDomain } from '@/components/deck/domain';
import { useCatalog } from '@/contexts/catalogContext';
import { useProfile } from '@/contexts/profileContext';

/**
 * A card up close: its text, and every art we have of it. In the deck, a tap
 * on an art puts it on every copy at once; while choosing a legend or
 * champion, the button at the bottom takes the one shown (`choose`).
 */
const CardDetails = ({
  card,
  code,
  onArt,
  choose,
  footer,
  onClose,
}: {
  card: CatalogCard;
  /** The art to start on; null = the standard one. */
  code: string | null;
  onArt?: (code: string | null) => void;
  choose?: { label: string; onChoose: (code: string | null) => void };
  /** Counters for the sections it can be in. */
  footer?: React.ReactNode;
  onClose: () => void;
}) => {
  const { index } = useCatalog();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const options = index ? artOptions(card, index) : [];
  const { profile } = useProfile();
  // No art of its own yet: start on the one your legend-art setting shows
  // everywhere else (it only ever changes legends).
  const [picked, setPicked] = useState(() => {
    const pref = profile?.legendArt ?? NO_LEGEND_ART;
    const base = options[0]?.printing;
    if (code !== null || !index || !base || !pref.decklists) return code;
    const preferred = legendArtPrinting(card, base, pref, index);
    return preferred && preferred.code !== base.code ? preferred.code : null;
  });
  // A plain reprint of the standard art counts as the standard one.
  const shown = options.find((o) => o.code === picked) ?? options[0];
  const landscape = shown?.printing.orientation === 'landscape';
  const artW = landscape ? Math.min(width - 48, 400) : Math.min(width * 0.56, 260);
  const domains = card.domains.map(asDomain).filter((d): d is Domain => d !== null);

  return (
    <OverlaySheet onClose={onClose}>
      {(close) => (
        <>
          <ScrollView
            style={{ flexGrow: 0, flexShrink: 1 }}
            contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 20 }}
            showsVerticalScrollIndicator={false}
          >
            <View className="items-center">
              <CardArt
                card={refTo(card, 1, shown?.printing.code ?? null)}
                variant="sheet"
                width={artW}
                asPrinted
              />
            </View>
            {options.length > 1 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginHorizontal: -24, marginTop: 14 }}
                contentContainerStyle={{
                  paddingHorizontal: 24,
                  gap: 10,
                  flexGrow: 1,
                  justifyContent: 'center',
                }}
              >
                {options.map((o) => {
                  const on = o === shown;
                  return (
                    <Pressable
                      key={o.printing.code}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={`${o.label}, ${o.printing.code}`}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setPicked(o.code);
                        onArt?.(o.code);
                      }}
                      style={{ width: landscape ? 104 : 76 }}
                      className="items-center"
                    >
                      <View
                        className={`rounded-xl border-2 p-0.5 ${on ? 'border-accent' : 'border-transparent'}`}
                      >
                        <CardArt
                          card={refTo(card, 1, o.printing.code)}
                          variant="tile"
                          width={landscape ? 98 : 64}
                          asPrinted
                        />
                      </View>
                      <Text
                        numberOfLines={1}
                        className={`mt-1 text-[11px] ${on ? 'font-display text-accent-soft' : 'text-ink-secondary'}`}
                      >
                        {o.label}
                      </Text>
                      <Text className="text-[10px] text-ink-secondary">{o.printing.code}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
            <Text className="mt-4 text-center font-display-bold text-[21px] text-ink-primary">
              {card.name}
            </Text>
            <View className="mt-3 flex-row flex-wrap items-center justify-center gap-2">
              {index?.bannedCardIds.has(card.id) && <BannedBadge size="md" />}
              <Chip>
                <ChipText>{[card.supertype, card.type].filter(Boolean).join(' ')}</ChipText>
              </Chip>
              {domains.map((d) => (
                <DomainChip key={d} domain={d} />
              ))}
            </View>
            <Stats info={card} domains={domains} />
            {card.current_text !== '' && (
              <View className="mt-4">
                <CardText text={card.current_text} />
              </View>
            )}
          </ScrollView>
          <View
            className="border-t border-border bg-surface px-4 pt-3"
            style={{ paddingBottom: insets.bottom + 10 }}
          >
            {footer}
            {choose ? (
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  choose.onChoose(shown?.code ?? null);
                  close();
                }}
                className="h-12 items-center justify-center rounded-full bg-accent"
              >
                <Text className="font-display-bold text-[16px] text-background">
                  {choose.label}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </>
      )}
    </OverlaySheet>
  );
};

export default CardDetails;
