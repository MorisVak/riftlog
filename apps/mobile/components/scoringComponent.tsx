import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import type { PlayerId } from '@riftlog/core';
import { useMatch } from '@/contexts/matchContext';
import React from 'react';

type ScoringComponentProps = {
  playerId: PlayerId;
};

/**
 * The score for one player: the numeral, and under it the buttons. The match's
 * scoring mode (Profile → Scoring, fixed when the match starts) picks them:
 *
 * - **Detailed** (the opt-in) — the three ways a point is taken: conquer, hold, special. A
 *   point is scored by saying HOW, which reads off the board at a glance and
 *   is recorded with the point (the match detail's graph colors by it).
 * - **Classic** (`simple`, the default) — a plain counter, like most score apps: the left half of the
 *   field takes a point back, the right half scores one, with a large − and +
 *   either side of the numeral. Points are recorded without an action.
 *
 * On the detailed board, tapping the numeral takes a point back.
 */

// Action tokens as raw values: Feather takes a color prop, not a className.
// Mirrors the conquer / hold / special families in tailwind.config.js.
const ACTION_COLOR = {
  conquer: '#34D399',
  hold: '#E0B94A',
  special: '#E879C7',
} as const;

type ActionKey = keyof typeof ACTION_COLOR;

const ACTIONS: {
  key: ActionKey;
  icon: React.ComponentProps<typeof Feather>['name'];
  label: string;
  className: string;
  textClass: string;
}[] = [
  {
    key: 'conquer',
    icon: 'flag',
    label: 'CONQUER',
    className: 'border-conquer bg-conquer-tint',
    textClass: 'text-conquer',
  },
  {
    key: 'hold',
    icon: 'shield',
    label: 'HOLD',
    className: 'border-hold bg-hold-tint',
    textClass: 'text-hold',
  },
  {
    key: 'special',
    icon: 'star',
    label: 'SPECIAL',
    className: 'border-special bg-special-tint',
    textClass: 'text-special',
  },
];

// A take-back is usually fixing a mis-tap, so its feedback is quiet: the
// numeral dips a little and tints toward red for a moment. Raw values mirror
// `ink-primary` and `loss-text` (an animated color can't take a class).
const INK_PRIMARY = '#E4E5F2';
// The simple board's icons (Feather takes a color, not a class): mirror
// `ink-primary` and `accent-soft` — bright, so they hold up over any legend.
const ACCENT_SOFT = '#A6ADE6';
// A soft dark halo around them (and the touch "+1"), mirroring `background`:
// keeps them readable over light, busy legend art without a button shape.
const ICON_HALO = {
  textShadowColor: 'rgba(13, 27, 42, 0.9)',
  textShadowOffset: { width: 0, height: 0 },
  textShadowRadius: 14,
} as const;
const LOSS_TEXT = '#FB8181';
// A point scored: the numeral swells and lights up in the accent, and settles.
const LIFT_SCALE = 1.12;
const LIFT_MS = 80;
const DIP_SCALE = 0.92;
const DIP_MS = 90;
const SETTLE_MS = 260;
const TINT = 0.7;

// The "+1" that lifts off the pressed button: how far it travels, and how long
// it takes to rise and fade out.
const FLOAT_PX = 36;
const FLOAT_MS = 650;

type Action = (typeof ACTIONS)[number];

/** Rises out of a button and fades: the receipt for a point scored. */
const useFloat = () => {
  const fly = useSharedValue(0);
  const style = useAnimatedStyle(() => ({
    // Fades in fast, then drifts away over the rest of the travel.
    opacity: interpolate(fly.value, [0, 0.15, 1], [0, 1, 0]),
    transform: [{ translateY: -FLOAT_PX * fly.value }],
  }));
  // A ring spreading from the touch as the "+1" lifts (classic board).
  const ringStyle = useAnimatedStyle(() => ({
    opacity: interpolate(fly.value, [0, 0.05, 0.8, 1], [0, 0.6, 0, 0]),
    transform: [{ scale: interpolate(fly.value, [0, 1], [0.15, 1]) }],
  }));
  const play = () => {
    // Restart from zero so rapid taps each get their own lift rather than
    // continuing a run that's already fading.
    fly.value = 0;
    fly.value = withTiming(1, {
      duration: FLOAT_MS,
      easing: Easing.out(Easing.quad),
    });
  };
  return { style, ringStyle, play };
};

/**
 * One scoring button, with its own floating "+1". The receipt rises out of the
 * button that was pressed, in that button's color, so at a glance you can see
 * which action scored — and on the rotated half it lifts toward that player,
 * since the whole field is turned to face them.
 */
const ActionButton = ({
  action,
  onScore,
}: {
  action: Action;
  onScore: (action: Action['key']) => void;
}) => {
  const float = useFloat();

  const press = () => {
    onScore(action.key);
    float.play();
  };

  return (
    <View>
      <Animated.View
        pointerEvents="none"
        style={float.style}
        className="absolute inset-x-0 -top-6 items-center"
      >
        <Text className={`font-mono text-xl ${action.textClass}`}>+1</Text>
      </Animated.View>

      <Pressable
        onPress={press}
        accessibilityRole="button"
        accessibilityLabel={`${action.label} — score a point`}
        className={`h-[67px] w-[83px] items-center justify-center rounded-2xl border-2 active:opacity-80 ${action.className}`}
      >
        <Feather
          name={action.icon}
          size={22}
          color={ACTION_COLOR[action.key]}
        />
        {/* Labelled as well as colored — the icons alone don't carry the
            Riftbound meaning, and color is never the only signal. */}
        <Text
          className={`mt-1 font-display text-[9px] tracking-wider ${action.textClass}`}
        >
          {action.label}
        </Text>
      </Pressable>
    </View>
  );
};

/** The floating "+1" box on the simple board, centred on the touch. */
const TOUCH_FLOAT_W = 80;
const TOUCH_FLOAT_H = 44;
/** The ring that spreads from the touch. */
const RING = 150;

/**
 * The simple board: the player's whole half is the button. Anything left of
 * the middle takes a point back, anything right of it scores one — easy to
 * hit without looking. A large − and + either side of the numeral say which
 * side does what (icons only — the whole side is the target, so no button
 * shapes), and dim while their side is held. The "+1" rises from the spot
 * that was touched.
 *
 * Covers the half (absolute fill of the tracking field); the name, END and the
 * clock are drawn after it, so they stay on top and keep their own taps.
 * Turned with the half, so it's left / right for each player.
 */
const SimpleBoard = ({
  name,
  numeral,
  landscape,
  onScore,
  onUndo,
}: {
  name: string;
  numeral: React.ReactNode;
  landscape: boolean;
  onScore: () => void;
  onUndo: () => void;
}) => {
  const float = useFloat();
  const [held, setHeld] = React.useState<'minus' | 'plus' | null>(null);
  const [touch, setTouch] = React.useState({ x: 0, y: 0 });
  const icon = landscape ? 46 : 60;

  return (
    <View className="absolute inset-0 flex-row">
      <Pressable
        onPress={onUndo}
        onPressIn={() => setHeld('minus')}
        onPressOut={() => setHeld(null)}
        accessibilityRole="button"
        accessibilityLabel={`Remove a point from ${name}`}
        className={`flex-1 ${held === 'minus' ? 'bg-ink-primary/5' : ''}`}
      />
      <Pressable
        onPress={(e) => {
          // Relative to this half of the field (its children let taps through).
          setTouch({ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY });
          onScore();
          float.play();
        }}
        onPressIn={() => setHeld('plus')}
        onPressOut={() => setHeld(null)}
        accessibilityRole="button"
        accessibilityLabel={`Add a point for ${name}`}
        className={`flex-1 ${held === 'plus' ? 'bg-accent/10' : ''}`}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            float.ringStyle,
            {
              position: 'absolute',
              left: touch.x - RING / 2,
              top: touch.y - RING / 2,
              width: RING,
              height: RING,
            },
          ]}
          className="rounded-full border-2 border-accent-soft"
        />
        <Animated.View
          pointerEvents="none"
          style={[
            float.style,
            {
              position: 'absolute',
              left: touch.x - TOUCH_FLOAT_W / 2,
              top: touch.y - TOUCH_FLOAT_H,
              width: TOUCH_FLOAT_W,
              height: TOUCH_FLOAT_H,
            },
          ]}
          className="items-center justify-center"
        >
          <Text style={ICON_HALO} className="font-mono text-[34px] leading-[40px] text-accent-soft">
            +1
          </Text>
        </Animated.View>
      </Pressable>

      <View
        pointerEvents="none"
        className={`absolute inset-0 flex-row items-center justify-center ${
          landscape ? 'gap-6' : 'gap-5'
        }`}
      >
        <View className={held === 'minus' ? 'opacity-50' : ''}>
          <Feather name="minus" size={icon} color={INK_PRIMARY} style={ICON_HALO} />
        </View>
        {numeral}
        <View className={held === 'plus' ? 'opacity-50' : ''}>
          <Feather name="plus" size={icon} color={ACCENT_SOFT} style={ICON_HALO} />
        </View>
      </View>
    </View>
  );
};

const ScoringComponent = ({ playerId }: ScoringComponentProps) => {
  const { match, incrementScore, decrementScore } = useMatch();

  // The take-back: a small dip and a brief red tint — different from a point
  // scored, without making a fuss of a correction.
  const dip = useSharedValue(1);
  const tint = useSharedValue(0);
  const numeralStyle = useAnimatedStyle(() => ({
    color: interpolateColor(tint.value, [-1, 0, 1], [ACCENT_SOFT, INK_PRIMARY, LOSS_TEXT]),
    transform: [{ scale: dip.value }],
  }));

  // Landscape halves are short, so the numeral shrinks to keep the buttons
  // on screen.
  const { width, height } = useWindowDimensions();
  const landscape = width > height;

  const player = match?.players.find((p) => p.id === playerId);
  if (!player) return null;

  // Which button was pressed is recorded with the point (the match detail's
  // timeline shows it).
  const simple = match?.scoringMode === 'simple';

  const onScore = (action: Action['key'] | null) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    incrementScore(playerId, action);
    const ease = Easing.out(Easing.quad);
    dip.value = withSequence(
      withTiming(LIFT_SCALE, { duration: LIFT_MS, easing: ease }),
      withTiming(1, { duration: SETTLE_MS, easing: ease }),
    );
    tint.value = withSequence(
      withTiming(-1, { duration: LIFT_MS }),
      withTiming(0, { duration: SETTLE_MS + 120, easing: ease }),
    );
  };

  const onUndo = () => {
    // At 0 there's nothing to take back (and nothing is recorded).
    if (player.gameScore <= 0) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft);
    decrementScore(playerId);
    const ease = Easing.out(Easing.quad);
    dip.value = withSequence(
      withTiming(DIP_SCALE, { duration: DIP_MS, easing: ease }),
      withTiming(1, { duration: SETTLE_MS, easing: ease }),
    );
    tint.value = withSequence(
      withTiming(TINT, { duration: DIP_MS }),
      withTiming(0, { duration: SETTLE_MS + 120, easing: ease }),
    );
  };

  // The numeral is the correction on the detailed board: the buttons add,
  // tapping the score takes one back. On the simple board it's only the
  // number — the half it sits on is the button.
  const numeralText = (
    <Animated.Text
      style={numeralStyle}
      // On the simple board the numeral holds two digits' width, so the
      // icons beside it don't shift when the score reaches 10.
      className={`text-center font-mono leading-none ${
        landscape ? 'text-[80px]' : 'text-[150px]'
      } ${simple ? (landscape ? 'min-w-[100px]' : 'min-w-[184px]') : ''}`}
    >
      {player.gameScore}
    </Animated.Text>
  );

  if (simple) {
    return (
      <SimpleBoard
        name={player.name}
        numeral={numeralText}
        landscape={landscape}
        onScore={() => onScore(null)}
        onUndo={onUndo}
      />
    );
  }

  const numeral = (
    <Pressable
      onPress={onUndo}
      accessibilityRole="button"
      accessibilityLabel={`Remove a point from ${player.name}`}
      className="active:opacity-80"
    >
      {numeralText}
    </Pressable>
  );

  return (
    <View className="items-center">
      {numeral}
      <View className={`flex-row gap-3 ${landscape ? 'mt-2' : 'mt-7'}`}>
        {ACTIONS.map((action) => (
          <ActionButton key={action.key} action={action} onScore={onScore} />
        ))}
      </View>
    </View>
  );
};

export default ScoringComponent;
