import React, { useState } from 'react';
import { Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import {
  legendArtPrinting,
  NO_LEGEND_ART,
  splitCardName,
  type CardRef,
  type CatalogPrinting,
} from '@riftlog/core';
import Icon from '@/components/icon';
import Foil, { isFoiled } from '@/components/deck/foil';
import { useCardMatch } from '@/hooks/useCardMatch';
import { useCatalog } from '@/contexts/catalogContext';
import { useProfile } from '@/contexts/profileContext';
import { cardImageUrls } from '@/lib/cardImage';
import legendArtFocus from '@/lib/legendArtFocus.json';

type CardArtProps = {
  card: CardRef;
  /**
   * `thumb` sits inside a card row; `feature` is the identity card in a deck
   * header (legend, chosen champion); `tile` fills a gallery cell and `sheet`
   * the card details sheet (both take their width from `width`).
   */
  variant: 'thumb' | 'feature' | 'tile' | 'sheet';
  /** `tile` / `sheet`: the width, in points. */
  width?: number;
  /** The chosen champion in a decklist: framed in gold. */
  chosen?: boolean;
  /**
   * The foil sheen on rare-and-better art — only where you look at the card
   * itself: on by default in the card sheet, and on tiles only when asked
   * for (the decklist gallery), not in pickers like the legend grid.
   */
  foil?: boolean;
  /** Show exactly this printing, ignoring the legend-art preference. */
  asPrinted?: boolean;
  /**
   * For long grids: the small picture shows at once and the sharp one
   * replaces it, so scrolling never runs into empty cards.
   */
  quick?: boolean;
};

const THUMB_W = 30;
const FEATURE_W = 72;
/** Card proportions, 63 × 88 mm; battlefields are the same card turned sideways. */
const PORTRAIT = 88 / 63;

/**
 * The ONE place card art is decided. Every deck surface renders cards through
 * `CardRow` / `CardGrid` / the deck header / the card sheet → here.
 *
 * Art shows when the card matches the catalog: by code, else by name to the
 * card's base printing. Otherwise it's the named placeholder — `thumb`
 * renders nothing, so rows stay text-only.
 */
const CardArt = ({
  card,
  variant,
  width,
  chosen = false,
  foil,
  asPrinted = false,
  quick = false,
}: CardArtProps) => {
  const frame = chosen ? 'border-2 border-chosen' : 'border border-border';
  const { profile } = useProfile();
  // Decklists follow your legend art too (unless turned off there), and so
  // does the card sheet (it resolves the printing itself, for its details,
  // and passes it `asPrinted`). Not where a printing is shown on purpose
  // (`asPrinted`: the legend-art picker, the sheet).
  const applyPref = !asPrinted && (profile?.legendArt ?? NO_LEGEND_ART).decklists;
  const printing = usePrinting(card, applyPref);
  const landscape = printing?.orientation === 'landscape';

  if (printing && (printing.image_url || printing.storage_path)) {
    const w =
      variant === 'thumb'
        ? landscape
          ? THUMB_W * PORTRAIT
          : THUMB_W
        : variant === 'feature'
          ? FEATURE_W
          : (width ?? FEATURE_W);
    // A landscape card keeps its width and gets shorter.
    const h = landscape ? w / PORTRAIT : w * PORTRAIT;
    return (
      <CardImage
        printing={printing}
        width={w}
        height={h}
        rounded={variant === 'thumb' ? 'rounded-[3px]' : 'rounded-lg'}
        chosen={chosen}
        foil={(foil ?? variant === 'sheet') && isFoiled(printing.rarity)}
        quick={quick}
        name={quick ? card.name : null}
      />
    );
  }

  if (variant === 'thumb') return null;

  if (variant === 'tile' || variant === 'sheet') {
    // Card-shaped placeholder that names the card, since there's no image to
    // tell tiles apart. "Champion, Title" breaks after the champion.
    const { head, title } = splitCardName(card.name);
    return (
      <View
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        style={{ width }}
        className={`aspect-[63/88] items-center justify-center gap-1.5 rounded-lg bg-elevated px-2 ${frame}`}
      >
        <Icon name="image" size={16} className="text-ink-tertiary" />
        <Text
          className="text-center font-display text-[12px] leading-4 text-ink-primary"
          numberOfLines={3}
        >
          {head?.trim()}
        </Text>
        {title !== '' && (
          <Text
            className="text-center text-[10px] leading-[13px] text-ink-secondary"
            numberOfLines={2}
          >
            {title}
          </Text>
        )}
      </View>
    );
  }

  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      className={`aspect-[63/88] w-[72px] items-center justify-center rounded-lg bg-elevated ${frame}`}
    >
      <Icon name="image" size={18} className="text-ink-tertiary" />
    </View>
  );
};

/**
 * One card image: our self-hosted copy first, then Riot's CDN, and an empty
 * card-shaped frame if every URL fails.
 */
const CardImage = ({
  printing,
  width,
  height,
  rounded,
  chosen,
  foil,
  quick,
  name,
}: {
  printing: CatalogPrinting;
  width: number;
  height: number;
  rounded: string;
  chosen: boolean;
  foil: boolean;
  quick: boolean;
  /** Shown until the art is there. */
  name: string | null;
}) => {
  // Our bucket first (small or full), then Riot's CDN; each failure tries the next.
  const urls = cardImageUrls(printing, width);
  const [attempt, setAttempt] = useState(0);
  const uri = urls[attempt] ?? null;
  const small = quick ? cardImageUrls(printing, 1)[0] : undefined;

  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      // `isolate` keeps the foil's blend inside the card.
      style={{ width, height, isolation: 'isolate' }}
      className={`overflow-hidden bg-elevated ${rounded} ${
        chosen ? 'border-2 border-chosen' : 'border border-border/60'
      }`}
    >
      {name !== null && (
        <View className="absolute inset-0 items-center justify-center px-2">
          <Text numberOfLines={3} className="text-center font-display text-[12px] text-ink-secondary">
            {name}
          </Text>
        </View>
      )}
      {uri && (
        <Image
          source={{ uri }}
          placeholder={small && small !== uri ? { uri: small } : undefined}
          placeholderContentFit="cover"
          style={{ width: '100%', height: '100%' }}
          contentFit="cover"
          // Decoded art stays in memory: a card shown again (a list
          // scrolled back, a screen revisited) appears at once instead of
          // being read from disk and decoded again.
          cachePolicy="memory-disk"
          transition={120}
          recyclingKey={`${printing.code}-${attempt}`}
          onError={() => setAttempt((a) => a + 1)}
        />
      )}
      {uri && foil && <Foil width={width} height={height} />}
    </View>
  );
};

/**
 * The backdrop fades into its card's fill: `bg-surface`, or `bg-elevated` for
 * a selected / pressed row (tailwind.config.js). Opaque, clear, and a shade
 * for the right edge — gradient stops can't take a class.
 */

const FADES = {
  surface: { solid: '#18223A', clear: '#18223A00', shade: '#18223AD9' },
  elevated: { solid: '#222D47', clear: '#222D4700', shade: '#222D47D9' },
} as const;

/** Where a legend's face is on its art: centre and height, as fractions of the image. */
type Face = { x: number; y: number; h: number };

/**
 * Every legend printing's face, checked by eye (`pnpm catalog:legend-focus`
 * plus `legendArtFocus.manual.json`). The crop itself is worked out per box
 * (`artRect`), so a face sits right in a wide deck row and a tall banner half.
 */
const LEGEND_FACES: Record<string, Face> = legendArtFocus;
/** For printings the file doesn't know yet: the upper middle of the art. */
const DEFAULT_FACE: Face = { x: 0.5, y: 0.25, h: 0.12 };

/** Where the face goes in its box: its centre, and its height over the box's. */
export type FacePlace = {
  x: number;
  y: number;
  size: number;
  /**
   * Only the illustration: never the card's name bar and text below it, nor
   * its domain icons. For big, clear art (the board), at the price of a face
   * sitting a little off its place on some cards.
   */
  pictureOnly?: boolean;
};
/** Deck and match rows: right of centre, clear of the fade. */
const IN_ROW: FacePlace = { x: 0.62, y: 0.5, size: 0.55 };
/** Portraits (setup, "who won", round faces). */
const IN_PORTRAIT: FacePlace = { x: 0.5, y: 0.45, size: 0.42 };

/**
 * A card's catalog printing, with your legend-art preference applied when
 * `applyPref` (Profile → Legend art; core's `legendArtPrinting`: it replaces
 * the *standard* art of a legend only — a deck's special printing is kept).
 * null with the flag off or the card not in the catalog.
 */
const usePrinting = (card: CardRef | null, applyPref: boolean): CatalogPrinting | null => {
  const { match } = useCardMatch(card ?? { name: '', code: null });
  const { index } = useCatalog();
  const { profile } = useProfile();
  if (!card || !match || match.kind === 'unknown') return null;
  if (!applyPref || !index) return match.printing;
  return legendArtPrinting(match.card, match.printing, profile?.legendArt ?? NO_LEGEND_ART, index);
};

/** The printing for a legend's decorative art (backdrops, portraits): always with the preference. */
const useArtPrinting = (card: CardRef | null): CatalogPrinting | null => {
  const p = usePrinting(card, true);
  return p && (p.image_url || p.storage_path) ? p : null;
};

/** Never enlarge the art past this many box widths: it gets blurry. */
const MAX_ZOOM = 2.4;

/** The printed card frame's width at each edge, as a share of the image. */
const FRAME_X = 0.07;
const FRAME_Y = 0.06;
/** Where the illustration ends and the card's name bar begins. */
const PICTURE_BOTTOM = 0.58;
/** The backdrop's fade into the card's fill, as stops across the box (solid → clear). */
const FADE_STOPS = [0.05, 0.75] as const;

/** The left margin that also skips the domain-icon column (top-left)… */
const ICON_COLUMN = 0.25;
/** …unless that would push the face further than this (of the box's width). */
const ICON_NUDGE = 0.06;
/** On the board the picture is large, so a bigger shift is worth it. */
const ICON_NUDGE_BOARD = 0.25;

/**
 * Where the art's edge goes (its `left` / `top`): `wanted`, but kept inside
 * the illustration so the card frame never shows at the box's edges — and,
 * when the box is too big for that, at least inside the image.
 */
function clampInside(
  wanted: number,
  boxSize: number,
  artSize: number,
  frame: number,
  frameEnd = frame,
): number {
  const max = -frame * artSize; // the frame's inner edge at the box's start
  const min = boxSize - (1 - frameEnd) * artSize; // …and at its end
  if (min <= max) return Math.min(max, Math.max(min, wanted));
  // The illustration is narrower than the box (a zoomed-out crop): keep the
  // focus where it was asked for, but never short of the box's end (no gap
  // there); the start is left to the caller's edge fade.
  return Math.max(min, wanted);
}

type Rect = { width: number; height: number; left: number; top: number };

/**
 * Where a printing's art goes to fill a `boxW` × `boxH` box with the legend's
 * face at `place`. The art always covers the box and the card frame stays out
 * of it, so a face at the art's very edge can end up a little off its place.
 */
function artRect(
  code: string,
  boxW: number,
  boxH: number,
  place: FacePlace,
  /** Keep the domain icons out too, where the face allows it. */
  skipIcons: boolean,
): Rect {
  const face = LEGEND_FACES[code] ?? DEFAULT_FACE;
  const bottom = place.pictureOnly ? 1 - PICTURE_BOTTOM : FRAME_Y;
  const start = place.pictureOnly ? ICON_COLUMN : FRAME_X;
  const nudge = place.pictureOnly ? ICON_NUDGE_BOARD : ICON_NUDGE;
  const width = Math.max(
    Math.min((place.size * boxH) / face.h / PORTRAIT, boxW * MAX_ZOOM),
    boxW / (1 - start - FRAME_X),
    boxH / ((1 - FRAME_Y - bottom) * PORTRAIT),
  );
  const height = width * PORTRAIT;
  const wanted = boxW * place.x - face.x * width;
  const plain = clampInside(wanted, boxW, width, FRAME_X);
  const noIcons = clampInside(wanted, boxW, width, ICON_COLUMN, FRAME_X);
  return {
    width,
    height,
    left: skipIcons && Math.abs(noIcons - plain) <= boxW * nudge ? noIcons : plain,
    top: clampInside(boxH * place.y - face.y * height, boxH, height, FRAME_Y, bottom),
  };
}

/** A printing's image URL at `widthPt`, moving to the next source on error. */
function useArtUri(printing: CatalogPrinting | null, widthPt: number) {
  const [attempt, setAttempt] = useState(0);
  const urls = printing ? cardImageUrls(printing, widthPt) : [];
  return {
    uri: urls[attempt] ?? null,
    key: `${printing?.code}-backdrop-${attempt}`,
    onError: () => setAttempt((a) => a + 1),
  };
}

/** One printing's art filling its parent box, placed by `artRect`. */
const FocusedArt = ({
  printing,
  place,
  skipIcons = false,
  edgeFade,
}: {
  printing: CatalogPrinting;
  place: FacePlace;
  /** Keep the domain-icon column out too (portraits), not just the frame. */
  skipIcons?: boolean;
  /** The box's fill: the art fades into it toward the left, the same for every legend. */
  edgeFade?: { solid: string; clear: string };
}) => {
  const { width: screen } = useWindowDimensions();
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const art = box ? artRect(printing.code, box.w, box.h, place, skipIcons) : null;
  const { uri, key, onError } = useArtUri(printing, art?.width ?? screen);
  return (
    <View
      className="absolute inset-0 overflow-hidden"
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        // Only a real change re-renders (a re-layout reports the same size).
        setBox((cur) => (cur && cur.w === w && cur.h === h ? cur : { w, h }));
      }}
    >
      {art && uri && (
        <Image
          source={{ uri }}
          style={{ position: 'absolute', ...art, opacity: 0.85 }}
          contentFit="cover"
          // See CardArt: decoded art stays in memory between showings.
          cachePolicy="memory-disk"
          transition={120}
          recyclingKey={key}
          onError={onError}
        />
      )}
      {art && edgeFade && (
        <LinearGradient
          colors={[edgeFade.solid, edgeFade.clear]}
          locations={FADE_STOPS}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
        />
      )}
    </View>
  );
};

/**
 * A legend's art filling its parent box (which must be `relative`), cropped
 * on its face. `place` says where in the box the face goes, for boxes with
 * text over them or partly covered (the versus banners, the board). Nothing
 * without art; decorative.
 */
export const LegendPortrait = ({
  card,
  place = IN_PORTRAIT,
}: {
  card: CardRef;
  place?: FacePlace;
}) => {
  const printing = useArtPrinting(card);
  if (!printing) return null;
  return (
    <View
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      className="absolute inset-0"
    >
      <FocusedArt printing={printing} place={place} skipIcons />
    </View>
  );
};

type Fill = keyof typeof FADES;
/**
 * The shade over backdrop art on the right edge, for the date and chevron.
 * (The fade on the left is `FocusedArt`'s `edgeFade`.)
 */
const BackdropOverlays = ({ fill }: { fill: Fill }) => {
  const fade = FADES[fill];
  return (
    <LinearGradient
      colors={[fade.clear, fade.shade]}
      start={{ x: 0.6, y: 0.5 }}
      end={{ x: 1, y: 0.5 }}
      style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
    />
  );
};

const BACKDROP_BOX = 'absolute bottom-0 right-0 top-0 overflow-hidden';

/**
 * A card's art as the backdrop of a deck card (Home's "Recently played deck",
 * "My decks", the deck picker field, a match row): the art, cropped on
 * its face, fills the right ~70% of the parent, which must be
 * `relative` + `overflow-hidden`, and fades into the card's fill toward the
 * left so the text there stays readable. Nothing with the flag off or no art.
 * Decorative: hidden from screen readers.
 */
export const CardBackdrop = ({
  card,
  fill = 'surface',
}: {
  card: CardRef;
  /** The card's background, so the fade meets it seamlessly. */
  fill?: Fill;
}) => {
  const printing = useArtPrinting(card);
  if (!printing) return null;
  return (
    <View
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      className={`${BACKDROP_BOX} w-[70%]`}
    >
      <FocusedArt printing={printing} place={IN_ROW} edgeFade={FADES[fill]} />
      <BackdropOverlays fill={fill} />
    </View>
  );
};

export default CardArt;
