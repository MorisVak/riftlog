import React from 'react';
import { Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { splitCardName, type CardRef } from '@riftlog/core';
import { LegendPortrait, type FacePlace } from '@/components/deck/cardArt';
import Icon from '@/components/icon';

// `background` (tailwind.config.js), mirrored for gradient stops (they can't
// take a class): clear → nearly opaque, for the bottom shade.
const SHADE = ['#0D1B2A00', '#0D1B2A99', '#0D1B2AF7'] as const;
/** The slant of the cut between the two sides. */
const CUT = 11;
/** From this height the cut would run out past the left art's edge at the top. */
const TALL_FROM = 280;

// Each face sits in the middle of the part of its side you can see (the rest
// runs under the cut), above the names.
const YOUR_FACE: FacePlace = { x: 0.42, y: 0.4, size: 0.42 };
const THEIR_FACE: FacePlace = { x: 0.59, y: 0.4, size: 0.42 };

export type BannerSide = { name: string; legend: CardRef | null };

/** A side's art: the legend (face crop) or a quiet silhouette; darkened if it lost. */
const BannerArt = ({
  legend,
  lost,
  face,
}: {
  legend: CardRef | null;
  lost: boolean;
  face: FacePlace;
}) => (
  <>
    {legend ? (
      <LegendPortrait card={legend} place={face} />
    ) : (
      <View className="absolute inset-0 items-center justify-center bg-elevated">
        <Icon name="user" size={40} className="text-border" />
      </View>
    )}
    {lost && <View className="absolute inset-0 bg-background/60" />}
  </>
);

/**
 * The two legends meeting at the slanted cut, filling the parent (which must
 * clip). Shared by the banner and the picture you can share of a match.
 */
export const VersusArt = ({
  you,
  them,
  outcome,
  yourFace = YOUR_FACE,
  theirFace = THEIR_FACE,
  tall = false,
}: {
  you: CardRef | null;
  them: CardRef | null;
  outcome: 'win' | 'loss' | 'draw' | null;
  yourFace?: FacePlace;
  theirFace?: FacePlace;
  /** A box taller than wide: the cut leans further out, so the art runs on under it. */
  tall?: boolean;
}) => (
  <>
    {/* Yours: the left side, running under theirs at the cut. */}
    <View className={`absolute bottom-0 left-0 top-0 ${tall ? 'w-[66%]' : 'w-[60%]'}`}>
      <BannerArt legend={you} lost={outcome === 'loss'} face={yourFace} />
    </View>

    {/* Theirs: a box three banners tall, turned CUT° around the middle of
        its left edge — the cut — so its edges never show. Inside, a layer
        the banner's height turns back around that same point (its own left
        edge's middle), so the art in it stands upright. The art ends at the
        banner's edge (right-[28%] of a box 70% wide, from 50%), so a face on
        the art's right isn't pushed out of view. Solid behind: art is
        slightly see-through, and yours would show under theirs. */}
    <View
      style={{ transform: [{ rotate: `${CUT}deg` }], transformOrigin: 'left center' }}
      className="absolute bottom-[-100%] left-[50%] right-[-20%] top-[-100%] overflow-hidden border-l-2 border-background bg-background"
    >
      <View
        style={{ transform: [{ rotate: `-${CUT}deg` }], transformOrigin: 'left center' }}
        className="absolute bottom-[33.333%] left-0 right-0 top-[33.333%]"
      >
        <View
          className={`absolute bottom-0 right-[28%] top-0 ${tall ? 'left-[-20%]' : 'left-[-12%]'}`}
        >
          <BannerArt legend={them} lost={outcome === 'win'} face={theirFace} />
        </View>
      </View>
    </View>
  </>
);

/** A side's names in its bottom corner: the champion, then the player. */
const BannerName = ({ side, align }: { side: BannerSide; align: 'left' | 'right' }) => (
  <View className={`flex-1 ${align === 'right' ? 'items-end' : ''}`}>
    <Text className="font-display-bold text-[18px] text-ink-primary" numberOfLines={1}>
      {side.legend ? splitCardName(side.legend.name).head : 'No legend'}
    </Text>
    <Text className="text-[13px] text-ink-secondary" numberOfLines={1}>
      {side.name}
    </Text>
  </View>
);

/**
 * The versus banner: your legend on the left (you're p1), theirs on the
 * right, meeting at a slanted cut; the side that lost is darkened, so the
 * result reads in the picture too (a draw, or no result, darkens neither).
 * Along the bottom: both sides' names and, in the middle, a title in its
 * color over a score. The match detail's header and the between-games
 * screen share it, with the game-start intro in the same style.
 *
 * The cut needs no mask: the right side's box is a tall box turned CUT°
 * around the middle of the cut (clipping its art along a slanted edge), and
 * the art inside is turned back around the same point, so it stays upright.
 * A rotation, not a skew: Android can't draw skews (a skewed view came out
 * square, so the cut was a straight vertical line there).
 */
const VersusBanner = ({
  you,
  them,
  outcome,
  title,
  titleClass,
  score,
  height = 216,
  large = false,
  className = '',
  accessibilityLabel,
}: {
  you: BannerSide;
  them: BannerSide;
  /** Your result — dims the side that lost. null: no one dimmed. */
  outcome: 'win' | 'loss' | 'draw' | null;
  title: string;
  /** The title's color class, e.g. a result `-text` token. */
  titleClass: string;
  score: string;
  height?: number;
  /** A bigger title and score — the match-complete screen's moment. */
  large?: boolean;
  /** Outer layout, e.g. `-mx-4` to run edge to edge, or a rounded frame. */
  className?: string;
  accessibilityLabel: string;
}) => (
  <View
    accessible
    accessibilityLabel={accessibilityLabel}
    style={{ height }}
    className={`overflow-hidden bg-background ${className}`}
  >
    <VersusArt
      you={you.legend}
      them={them.legend}
      outcome={outcome}
      tall={height > TALL_FROM}
    />

    <LinearGradient
      colors={SHADE}
      locations={[0.35, 0.68, 1]}
      style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
    />

    {/* Along the bottom: you · title and score · them. */}
    <View className="absolute bottom-0 left-0 right-0 flex-row items-end gap-3 px-4 pb-3.5">
      <BannerName side={you} align="left" />
      <View className="items-center">
        <Text
          className={`font-display-bold ${large ? 'text-[22px]' : 'text-[15px]'} ${titleClass}`}
        >
          {title}
        </Text>
        <Text
          className={`font-mono text-ink-primary ${
            large ? 'text-[52px] leading-[56px]' : 'text-[36px] leading-[40px]'
          }`}
        >
          {score}
        </Text>
      </View>
      <BannerName side={them} align="right" />
    </View>
  </View>
);

export default VersusBanner;
