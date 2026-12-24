import React from 'react';
import { Text, View } from 'react-native';
import Icon from '@/components/icon';

const SIZES = {
  sm: { box: 'gap-1 px-1.5 py-0.5', icon: 10, text: 'text-[10px]' },
  // Beside the domain chips in a deck row: the same height and text.
  chip: { box: 'gap-1 py-[3px] pl-1.5 pr-2.5', icon: 13, text: 'text-[12px]' },
  md: { box: 'gap-1.5 px-2.5 py-1', icon: 13, text: 'text-[13px]' },
} as const;

/**
 * Riot's ban list, as Piltover Archive marks it: a red "Banned" pill on a
 * banned card, a red "Illegal" badge on a deck that holds one. Icon + word,
 * never color alone. Sizes: `sm` for rows and tiles, `md` for the deck header.
 */
const Pill = ({
  icon,
  label,
  size = 'sm',
}: {
  icon: 'x-circle' | 'alert-triangle';
  label: string;
  size?: 'sm' | 'md' | 'chip';
}) => (
  <View
    className={`flex-row items-center self-start rounded-full border border-banned/70 bg-banned-tint ${
      SIZES[size].box
    }`}
  >
    <Icon name={icon} size={SIZES[size].icon} className="text-banned-text" />
    <Text
      className={`font-display text-banned-text ${SIZES[size].text}`}
      numberOfLines={1}
    >
      {label}
    </Text>
  </View>
);

/** On a card: it's on the ban list. */
export const BannedBadge = ({ size }: { size?: 'sm' | 'md' }) => (
  <Pill icon="x-circle" label="Banned" size={size} />
);

/** On a deck: it holds a banned card. */
export const IllegalBadge = ({ size }: { size?: 'sm' | 'md' | 'chip' }) => (
  <Pill icon={size === 'md' ? 'alert-triangle' : 'x-circle'} label="Illegal" size={size} />
);

/** "Nocturne - Horrifying and Baited Hook", for a sentence. */
export const listNames = (names: string[]): string =>
  names.length <= 1
    ? (names[0] ?? '')
    : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
