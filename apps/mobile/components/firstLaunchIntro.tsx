import React, { useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  Pressable,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, {
  FadeOut,
  interpolate,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import type { ScoringMode } from '@riftlog/core';
import { CTA_GLOW } from '@/components/ctaGlow';
import Icon from '@/components/icon';
import Wordmark from '@/components/wordmark';
import { SCORING_LABEL } from '@/components/scoringChoice';
import { glow } from '@/lib/glow';
import { SCREEN_EASING } from '@/hooks/useScreenIntro';

/**
 * The first-launch intro: a welcome (the app icon, what Riftlog does, a
 * thank-you), then the app's main screens and which tab holds each, ending
 * at sign-in. Shown once per device, to a signed-out user, over Home (an
 * overlay in `app/_layout.tsx`, not a route, so Home and the login modal
 * behave exactly as they always do once it's gone).
 *
 * A "More to come" page (the website's roadmap, and a call for feedback)
 * comes just before sign-in.
 *
 * Each screen page is a real screen of the app (demo-mode shots shared with
 * the website, `apps/web/public/screenshots`), so the tab bar in the shot
 * shows where to find it. The scoring page has a Classic / Detailed switch
 * that swaps the board; it's only a preview (the mode itself is chosen at
 * sign-up and on Profile). The last page leads to sign-in; "Not now" leaves
 * the user on the signed-out Home.
 */

type Page =
  | { kind: 'welcome'; key: string }
  | { kind: 'roadmap'; key: string }
  | { kind: 'scoring'; key: string; title: string }
  | { kind: 'shot'; key: string; image: number; title: string; body: string };

const PAGES: Page[] = [
  { kind: 'welcome', key: 'welcome' },
  { kind: 'scoring', key: 'scoring', title: 'Keep score' },
  {
    kind: 'shot',
    key: 'history',
    image: require('@/assets/images/intro/history.webp'),
    title: 'Log every match',
    body: 'Every match you finish is saved to your match history, with score graphs and notes.',
  },
  {
    kind: 'shot',
    key: 'decks',
    image: require('@/assets/images/intro/decks.webp'),
    title: 'Track your decks',
    body: 'Import your own decks by pasting a deck code or a decklist.',
  },
  { kind: 'roadmap', key: 'roadmap' },
  {
    kind: 'shot',
    key: 'signin',
    image: require('@/assets/images/intro/home.webp'),
    title: 'Sign in to save it all',
    body: 'Your matches and decks, on any device. As a guest you can still keep score, but nothing is saved.',
  },
];

const BOARD: Record<ScoringMode, number> = {
  detailed: require('@/assets/images/intro/board.webp'),
  simple: require('@/assets/images/intro/board-simple.webp'),
};

const LAST = PAGES.length - 1;
/** The screenshots' aspect ratio (780 × 1691). */
const SHOT_RATIO = 780 / 1691;
/** The app icon itself, so a new icon shows here as soon as it's generated. */
const APP_ICON = require('@/assets/images/icon.png');
const ICON_GLOW = glow('#8B93D9', 0.35, 22, 6); // accent

const WELCOME_ROWS = [
  { icon: 'play', title: 'Keep score' },
  { icon: 'list', title: 'Log every match' },
  { icon: 'layers', title: 'Track your decks' },
] as const;

/** What's coming: the website's roadmap ("Coming later"), first five
 *  items, in its order — keep the two in step. Stats means your own stats
 *  only, never cross-player data (Riot policy). */
const ROADMAP = [
  { icon: 'smartphone', title: 'Matchmode', phase: 'Up next' },
  { icon: 'repeat', title: 'Sideboard guide', phase: 'Planned' },
  { icon: 'bar-chart-2', title: 'Stats', phase: 'Planned' },
  { icon: 'tag', title: 'Tags', phase: 'Planned' },
  { icon: 'edit-3', title: 'Quick log', phase: 'Planned' },
] as const;

/** One row of the welcome and roadmap cards: a round accent lead and a title. */
const CardRow = ({
  icon,
  title,
  first,
  children,
}: {
  icon: React.ComponentProps<typeof Icon>['name'];
  title: string;
  first: boolean;
  children?: React.ReactNode;
}) => (
  <View className={`flex-row items-center gap-3.5 py-3 ${first ? '' : 'border-t border-border'}`}>
    <View className="h-9 w-9 items-center justify-center rounded-full bg-accent/15">
      <Icon name={icon} size={16} className="text-accent" />
    </View>
    <Text className="flex-1 font-display text-[15px] text-ink-primary">{title}</Text>
    {children}
  </View>
);

/** The first page: the icon, what Riftlog does, and a thank-you. */
const Welcome = () => (
  <View className="flex-1 justify-center pb-4">
    <View className="items-center">
      <View style={ICON_GLOW} className="rounded-[22px]">
        <Image
          source={APP_ICON}
          style={{ width: 88, height: 88, borderRadius: 22 }}
          accessibilityIgnoresInvertColors
        />
      </View>
      <View accessible accessibilityRole="header" accessibilityLabel="Welcome to Riftlog" className="mt-6 items-center">
        <Text className="font-display text-[17px] text-ink-secondary">Welcome to</Text>
        <View className="mt-2">
          <Wordmark height={44} />
        </View>
      </View>
      <Text className="mt-3 text-center text-[15px] leading-5 text-ink-secondary">
        Your companion app for Riftbound.
      </Text>
    </View>

    <View className="mt-7 rounded-2xl border border-border bg-surface px-4 py-1">
      {WELCOME_ROWS.map((r, i) => (
        <CardRow key={r.title} icon={r.icon} title={r.title} first={i === 0} />
      ))}
    </View>

    <View className="mt-7 flex-row items-start gap-2.5 px-1">
      <Icon name="heart" size={16} className="mt-0.5 text-accent" />
      <Text className="flex-1 text-[15px] leading-5 text-ink-primary">
        Thank you so much for downloading Riftlog and giving it a try. It means a lot.
      </Text>
    </View>
  </View>
);

/** The rail behind the roadmap's stops: accent at "Up next", fading out. */
const RAIL = ['#8B93D9', '#3E506E', '#3E506E00'] as const; // accent → border → clear
const NODE = 34;

/** One stop on the roadmap: a numbered node on the rail, and its card. */
const Stop = ({
  n,
  icon,
  title,
  next,
}: {
  n: number;
  icon: React.ComponentProps<typeof Icon>['name'];
  title: string;
  next: boolean;
}) => (
  <View className="flex-row items-center gap-3">
    <View
      style={[{ width: NODE, height: NODE }, next ? CTA_GLOW : undefined]}
      className={`items-center justify-center rounded-full ${
        next ? 'bg-accent' : 'border border-border bg-surface'
      }`}
    >
      <Text className={`font-mono text-[12px] ${next ? 'text-accent-deep' : 'text-ink-secondary'}`}>
        {String(n).padStart(2, '0')}
      </Text>
    </View>
    <View
      className={`flex-1 flex-row items-center gap-3 rounded-xl border bg-surface px-3 py-2.5 ${
        next ? 'border-accent/50' : 'border-border'
      }`}
    >
      <View className="h-8 w-8 items-center justify-center rounded-lg bg-accent/15">
        <Icon name={icon} size={15} className="text-accent-soft" />
      </View>
      <Text className="flex-1 font-display text-[15px] text-ink-primary">{title}</Text>
      <View className={`rounded-full px-2.5 py-1 ${next ? 'bg-accent/15' : 'border border-border'}`}>
        <Text
          className={`font-display text-[11px] uppercase tracking-wider ${
            next ? 'text-accent-soft' : 'text-ink-secondary'
          }`}
        >
          {next ? 'Up next' : 'Planned'}
        </Text>
      </View>
    </View>
  </View>
);

/** In active development: the roadmap, and a call for feedback. */
const Roadmap = () => (
  <View className="flex-1 justify-center pb-4">
    <Text className="text-center font-display-bold text-[28px] tracking-tight text-ink-primary">
      More to come
    </Text>
    <Text className="mt-1.5 text-center text-[15px] leading-5 text-ink-secondary">
      Riftlog is in active development, and new features are on the way.
    </Text>

    <View className="mt-7 gap-2.5">
      <LinearGradient
        colors={RAIL}
        style={{ position: 'absolute', left: NODE / 2 - 0.5, width: 1, top: NODE / 2, bottom: NODE / 2 }}
      />
      {ROADMAP.map((r, i) => (
        <Stop key={r.title} n={i + 1} icon={r.icon} title={r.title} next={r.phase === 'Up next'} />
      ))}
      {/* And after that: an open, dashed stop. */}
      <View className="flex-row items-center gap-3">
        <View
          style={{ width: NODE, height: NODE }}
          className="items-center justify-center rounded-full border border-dashed border-border bg-background"
        >
          <Text className="font-mono text-[12px] text-ink-secondary">…</Text>
        </View>
        <View className="flex-1 rounded-xl border border-dashed border-border px-3 py-3">
          <Text className="font-display text-[15px] text-ink-tertiary">And more after that</Text>
        </View>
      </View>
    </View>

    <View className="mt-7 flex-row items-start gap-2.5 px-1">
      <Icon name="message-circle" size={16} className="mt-0.5 text-accent" />
      <Text className="flex-1 text-[15px] leading-5 text-ink-primary">
        Feedback is very welcome. Send it from the app, or email support@riftlog.net.
      </Text>
    </View>
  </View>
);

/** The phone-framed screenshot every screen page shows. */
const Shot = ({ image }: { image: number }) => (
  <View className="flex-1 items-center justify-center">
    <View
      style={{ height: '100%', aspectRatio: SHOT_RATIO }}
      className="overflow-hidden rounded-[26px] border border-border bg-surface"
    >
      <Image
        source={image}
        style={{ width: '100%', height: '100%' }}
        contentFit="cover"
        transition={180}
        accessibilityIgnoresInvertColors
      />
    </View>
  </View>
);

const SEGMENT_W = 96;
const MODES: ScoringMode[] = ['simple', 'detailed'];

/** Classic / Detailed, with the soft accent pill sliding to the chosen one (no bounce). */
const ModeSwitch = ({
  mode,
  onChange,
}: {
  mode: ScoringMode;
  onChange: (m: ScoringMode) => void;
}) => {
  const pos = useSharedValue(0);
  useEffect(() => {
    pos.value = withTiming(MODES.indexOf(mode), { duration: 220, easing: SCREEN_EASING });
  }, [mode, pos]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: pos.value * SEGMENT_W }] }));

  return (
    <View accessibilityRole="radiogroup" className="flex-row self-center rounded-full border border-border bg-surface p-1">
      <Animated.View
        style={[{ width: SEGMENT_W, top: 4, bottom: 4, left: 4 }, pill]}
        className="absolute rounded-full bg-accent/20"
      />
      {MODES.map((m) => (
        <Pressable
          key={m}
          accessibilityRole="radio"
          accessibilityState={{ selected: m === mode }}
          onPress={() => {
            if (m === mode) return;
            Haptics.selectionAsync();
            onChange(m);
          }}
          style={{ width: SEGMENT_W }}
          className="items-center py-1.5"
        >
          <Text
            className={`font-display text-[14px] ${m === mode ? 'text-accent-soft' : 'text-ink-secondary'}`}
          >
            {SCORING_LABEL[m]}
          </Text>
        </Pressable>
      ))}
    </View>
  );
};

const Dot = ({ index, x, width }: { index: number; x: SharedValue<number>; width: number }) => {
  const style = useAnimatedStyle(() => {
    const t = interpolate(x.value / width, [index - 1, index, index + 1], [0, 1, 0], 'clamp');
    return { width: 6 + t * 14, opacity: 0.35 + t * 0.65 };
  });
  return <Animated.View style={style} className="h-1.5 rounded-full bg-accent" />;
};

const FirstLaunchIntro = ({ onDone }: { onDone: (signIn: boolean) => void }) => {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const x = useSharedValue(0);
  const [page, setPage] = useState(0);
  const [mode, setMode] = useState<ScoringMode>('simple');
  const done = useRef(false);

  const onScroll = useAnimatedScrollHandler((e) => {
    x.value = e.contentOffset.x;
  });

  const goTo = (p: number) => {
    setPage(p);
    scrollRef.current?.scrollTo({ x: p * width, animated: true });
  };

  const finish = (signIn: boolean) => {
    if (done.current) return;
    done.current = true;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onDone(signIn);
  };

  // Android's back button steps back a page instead of leaving the app.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (page === 0) return false;
      goTo(page - 1);
      return true;
    });
    return () => sub.remove();
  });

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    setPage(Math.round(e.nativeEvent.contentOffset.x / width));

  const last = page === LAST;

  return (
    <Animated.View
      exiting={FadeOut.duration(220)}
      accessibilityViewIsModal
      className="absolute inset-0 bg-background"
      style={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 8 }}
    >
      <Animated.ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onMomentumScrollEnd={onMomentumEnd}
        className="flex-1"
      >
        {PAGES.map((p) => (
          <View key={p.key} style={{ width }} className="flex-1 px-6">
            {p.kind === 'welcome' ? (
              <Welcome />
            ) : p.kind === 'roadmap' ? (
              <Roadmap />
            ) : (
              <>
                <Shot image={p.kind === 'scoring' ? BOARD[mode] : p.image} />
                {/* A fixed height, so the shots line up across pages whatever
                    the text under them. */}
                <View className="h-[150px] pt-5">
                  <Text className="text-center font-display-bold text-[26px] tracking-tight text-ink-primary">
                    {p.title}
                  </Text>
                  {p.kind === 'scoring' ? (
                    <>
                      <View className="mt-2.5">
                        <ModeSwitch mode={mode} onChange={setMode} />
                      </View>
                      <Text className="mt-2.5 text-center text-[15px] leading-5 text-ink-secondary">
                        Track your score in Classic or Detailed mode.
                      </Text>
                    </>
                  ) : (
                    <Text className="mt-2 text-center text-[15px] leading-5 text-ink-secondary">
                      {p.body}
                    </Text>
                  )}
                </View>
              </>
            )}
          </View>
        ))}
      </Animated.ScrollView>

      <View className="px-6">
        <View className="mb-5 mt-3 flex-row items-center justify-center gap-1.5">
          {PAGES.map((p, i) => (
            <Dot key={p.key} index={i} x={x} width={width} />
          ))}
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => {
            if (last) finish(true);
            else {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              goTo(page + 1);
            }
          }}
          style={CTA_GLOW}
          className="items-center rounded-full bg-accent px-5 py-4 active:bg-accent-strong"
        >
          <Text className="font-display-bold text-base text-background">
            {last ? 'Sign in' : 'Next'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => (last ? finish(false) : goTo(LAST))}
          className="mt-1 px-5 py-3"
        >
          <Text className="text-center text-sm text-ink-secondary">
            {last ? 'Not now' : 'Skip'}
          </Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
};

export default FirstLaunchIntro;
