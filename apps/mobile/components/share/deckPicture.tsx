import React from 'react';
import { Text, View } from 'react-native';
import { Image } from 'expo-image';
import {
  resortUnsorted,
  sortByCost,
  type CardRef,
  type CatalogIndex,
  type DeckList,
} from '@riftlog/core';
import CardArt from '@/components/deck/cardArt';
import Wordmark from '@/components/wordmark';

/** The picture's size; every measure below is in these pixels. */
export const PICTURE_W = 1920;
export const PICTURE_H = 1080;

const MARGIN = 48;
/** The header: the deck's name left, Riftlog right. */
const HEAD_H = 72;
const TOP = MARGIN + HEAD_H + 20;
const RATIO = 88 / 63;
/**
 * Left: legend and champion side by side over the battlefields and runes.
 * `LEFT_CARDS` is the width of two cards beside each other. The battlefields
 * take the part of it that makes three of them as tall as two runes.
 */
const LEFT_CARDS = 444;
const FACE_W = LEFT_CARDS / 2;
const LEFT_GAP = 20;
const LEFT_W = LEFT_CARDS + LEFT_GAP;
const FIELD_GAP = 14;
const FIELD_W = (2 * RATIO * LEFT_CARDS - FIELD_GAP) / (2 * RATIO + 3 / RATIO);
const RUNE_W = LEFT_CARDS - FIELD_W;
const RUNE_H = RUNE_W * RATIO;
/** Right: the main deck, then the sideboard, below the header. */
const GRID_X = MARGIN + LEFT_W + 52;
const GRID_W = PICTURE_W - GRID_X - MARGIN;
const GRID_H = PICTURE_H - TOP - MARGIN;
const LABEL_H = 56;
const ROW_GAP = 14;
const MIN_GAP = 12;
const MAX_GAP = 28;
/** The sideboard's cards are a little smaller than the main deck's. */
const SIDE_SIZE = 0.86;

/** The widest card that fits `n` times in a row. */
const inRow = (n: number): number => (GRID_W - MIN_GAP * (n - 1)) / Math.max(n, 1);

/** The largest cards that still fit: how many in a row, and their widths. */
const fitGrid = (main: number, side: number) => {
  let best = { columns: 1, w: 0, sideW: 0 };
  for (let rows = 1; rows <= 6; rows++) {
    const columns = Math.max(1, Math.ceil(main / rows));
    const room = GRID_H - LABEL_H - ROW_GAP * (rows - 1);
    // Sharing the height with the sideboard, unless its row is narrower still.
    const shared = room / RATIO / (rows + (side > 0 ? SIDE_SIZE : 0));
    const capped = side > 0 ? (room / RATIO - inRow(side)) / rows : 0;
    const w = Math.floor(
      Math.min(inRow(columns), shared * SIDE_SIZE > inRow(side) ? capped : shared),
    );
    if (w > best.w) best = { columns, w, sideW: Math.floor(Math.min(w * SIDE_SIZE, inRow(side))) };
  }
  return best;
};

const gapFor = (columns: number, w: number): number =>
  columns < 2 ? 0 : Math.min(MAX_GAP, Math.floor((GRID_W - columns * w) / (columns - 1)));

/**
 * A whole deck as one picture, 16:9, to post or send: on the left the legend
 * and the chosen champion side by side over the battlefields and runes, on
 * the right every card with its count, by cost. It lies on the sky of
 * Riftlog's own painting, as the website does. Drawn `width` points wide.
 */
const DeckPicture = ({
  list: saved,
  index,
  name,
  by,
  width,
}: {
  list: DeckList;
  index: CatalogIndex | null;
  name: string;
  /** Your name below the deck's; null leaves it out. */
  by: string | null;
  width: number;
}) => {
  const list = index ? resortUnsorted(saved, index) : saved;
  const s = (px: number) => (px * width) / PICTURE_W;
  const sorted = (refs: CardRef[]) => (index ? sortByCost(refs, index) : refs);
  const main = sorted([...list.main, ...(list.unsorted ?? [])]);
  // Neeko's extra legends stand with the sideboard.
  const side = [...sorted(list.sideboard), ...list.additionalLegends];
  const { columns, w, sideW } = fitGrid(main.length, side.length);
  const rows = Array.from({ length: Math.ceil(main.length / columns) }, (_, i) =>
    main.slice(i * columns, (i + 1) * columns),
  );
  // Width the cards don't need goes left, between and right in equal parts.
  const rowW = (n: number, size: number) => n * size + (n - 1) * gapFor(n, size);
  const used = Math.min(GRID_W, Math.max(rowW(columns, w), rowW(side.length, sideW), 700));
  const spare = (GRID_W - used) / 3;

  return (
    <View
      style={{ width: s(PICTURE_W), height: s(PICTURE_H) }}
      className="overflow-hidden bg-background"
    >
      <Image
        source={require('../../assets/images/sky.webp')}
        contentFit="cover"
        style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, opacity: 0.3 }}
      />

      <View
        style={{
          left: s(MARGIN + spare),
          right: s(MARGIN + spare),
          top: s(MARGIN - 4),
          height: s(HEAD_H),
          gap: s(40),
        }}
        className="absolute flex-row items-center justify-between"
      >
        <View style={{ gap: s(20) }} className="shrink flex-row items-baseline">
          <Text
            numberOfLines={1}
            allowFontScaling={false}
            style={{ fontSize: s(54), lineHeight: s(68) }}
            className="shrink font-display-bold text-ink-primary"
          >
            {name}
          </Text>
          {by !== null && (
            <Text
              numberOfLines={1}
              allowFontScaling={false}
              style={{ fontSize: s(32), lineHeight: s(68) }}
              className="font-display text-accent-soft"
            >
              by {by}
            </Text>
          )}
        </View>
        <View style={{ gap: s(20) }} className="flex-row items-center">
          <Text
            allowFontScaling={false}
            style={{ fontSize: s(26), lineHeight: s(36) }}
            className="font-display text-ink-primary"
          >
            riftlog.net
          </Text>
          <Wordmark height={s(64)} />
        </View>
      </View>

      <View style={{ left: s(MARGIN + spare), top: s(TOP), width: s(LEFT_W) }} className="absolute">
        <View style={{ gap: s(LEFT_GAP) }}>
          <View style={{ gap: s(LEFT_GAP) }} className="flex-row">
            {list.legend && <CardArt card={list.legend} variant="tile" width={s(FACE_W)} />}
            {list.champion && (
              <CardArt card={list.champion} variant="tile" width={s(FACE_W)} chosen />
            )}
          </View>
          <View style={{ gap: s(LEFT_GAP) }} className="flex-row">
            <View style={{ gap: s(FIELD_GAP) }}>
              {list.battlefields.map((ref, i) => (
                <CardArt key={i} card={ref} variant="tile" width={s(FIELD_W)} />
              ))}
            </View>
            <RuneStack runes={list.runes} s={s} />
          </View>
        </View>
      </View>

      <View
        style={{
          left: s(GRID_X + 2 * spare),
          top: s(TOP),
          width: s(used) + 1,
          height: s(GRID_H),
        }}
        className="absolute"
      >
        <View style={{ gap: s(ROW_GAP) }}>
          {rows.map((row, r) => (
            <View key={r} style={{ gap: s(gapFor(columns, w)) }} className="flex-row">
              {row.map((ref, i) => (
                <Card key={i} card={ref} w={w} s={s} />
              ))}
            </View>
          ))}
        </View>
        <View style={{ height: s(LABEL_H) }} className="justify-center">
          <Text
            allowFontScaling={false}
            style={{ fontSize: s(28), lineHeight: s(40) }}
            className="font-display text-ink-primary"
          >
            {side.length > 0 ? 'Sideboard' : ''}
          </Text>
        </View>
        <View style={{ gap: s(gapFor(side.length, sideW)) }} className="flex-row">
          {side.map((ref, i) => (
            <Card key={i} card={ref} w={sideW} s={s} />
          ))}
        </View>
      </View>
    </View>
  );
};

/**
 * The runes as their cards, one below the other. More than two (several arts
 * of one rune) overlap in the same height, with the count on what shows.
 */
const RuneStack = ({ runes, s }: { runes: CardRef[]; s: (px: number) => number }) => {
  const step = runes.length > 2 ? (RUNE_H + FIELD_GAP) / (runes.length - 1) : RUNE_H + FIELD_GAP;
  return (
    <View style={{ width: s(RUNE_W), height: s(RUNE_H * 2 + FIELD_GAP) }}>
      {runes.map((rune, i) => {
        const covered = i < runes.length - 1 && step < RUNE_H;
        return (
          <View key={i} style={{ top: s(i * step) }} className="absolute">
            <Card card={rune} w={RUNE_W} s={s} badgeUp={covered ? RUNE_H - step : 0} />
          </View>
        );
      })}
    </View>
  );
};

/** One card with how many copies are played. */
const Card = ({
  card,
  w,
  s,
  badgeUp = 0,
}: {
  card: CardRef;
  w: number;
  s: (px: number) => number;
  /** How far the count moves up, when a card lies over the bottom. */
  badgeUp?: number;
}) => (
  <View>
    <CardArt card={card} variant="tile" width={s(w)} />
    {card.count > 1 && (
      <View
        style={{ bottom: s(8 + badgeUp), paddingHorizontal: s(13), borderRadius: s(19) }}
        className="absolute self-center bg-accent"
      >
        <Text
          allowFontScaling={false}
          style={{ fontSize: s(26), lineHeight: s(36) }}
          className="font-display-bold text-background"
        >
          ×{card.count}
        </Text>
      </View>
    )}
  </View>
);

export default DeckPicture;
