import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useMatch } from '@/contexts/matchContext';
import TrackingField from './trackingField';
import EndGamePrompt from './endGamePrompt';
import BoardDivider from './boardDivider';
import React, { useState } from 'react';
import { useAndroidBack } from '@/hooks/useAndroidBack';
import { glow } from '@/lib/glow';

/**
 * Lightweight confirm shown when the player taps the board's exit (✕). Exiting
 * discards the in-progress match (no persistence yet), so it's guarded to avoid
 * losing a live game to a stray tap. Mirrors the EndGamePrompt overlay pattern.
 */
const ExitConfirm = ({
  onCancel,
  onConfirm,
}: {
  onCancel: () => void;
  onConfirm: () => void;
}) => (
  <View className="absolute inset-0 items-center justify-center bg-background/80 px-8">
    <View className="w-full max-w-sm rounded-2xl border border-border bg-elevated p-6">
      <Text className="mb-1 text-center font-display-bold text-xl text-ink-primary">
        Exit match?
      </Text>
      <Text className="mb-6 text-center text-sm text-ink-secondary">
        This match won&apos;t be saved.
      </Text>

      <Pressable
        onPress={onConfirm}
        className="mb-3 rounded-xl bg-loss px-5 py-4 active:opacity-90"
      >
        <Text className="text-center font-display-bold text-base text-background">
          Exit and discard
        </Text>
      </Pressable>
      <Pressable onPress={onCancel} className="px-5 py-3">
        <Text className="text-center text-base font-medium text-ink-secondary">
          Keep playing
        </Text>
      </Pressable>
    </View>
  </View>
);

/** The round controls on the divider. */
const CONTROL = 40;

// Tokens as raw values (background, ink-primary, accent) — Feather takes a
// color prop, not a className.
const BACKGROUND = '#0D1B2A';
const INK_PRIMARY = '#E4E5F2';
const ACCENT = '#8B93D9';

/**
 * Shadows here are plain RN style objects, NOT NativeWind `shadow-*` classes.
 * Those are parsed at render time, and on this stack (expo-router + NativeWind)
 * that has been implicated in spurious "Couldn't find a navigation context"
 * errors — which is exactly what the shadowed elements on this screen threw.
 * Values mirror the design tokens.
 *
 * Mirrors the `accent-btn` glow the END pill and Start CTA carry.
 */
const ACCENT_GLOW = glow(ACCENT, 0.28, 10, 3);

const PlayField = () => {
  const { match, endMatch, pauseClock, resumeClock } = useMatch();
  const [promptOpen, setPromptOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  // Zero in portrait. In landscape the notch sits on one side, so the
  // controls move in by its width.
  const insets = useSafeAreaInsets();

  // Android's back button never leaves a game: it closes an open prompt,
  // or asks "Exit match?" like the ✕.
  useAndroidBack(() => {
    if (exitOpen) setExitOpen(false);
    else if (promptOpen) setPromptOpen(false);
    else setExitOpen(true);
  });

  if (!match) return null;

  const timed = match.timeLimitSeconds != null;
  const paused = match.clockPausedAt != null;

  const toggleClock = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (paused) resumeClock();
    else pauseClock();
  };

  const openEnd = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setPromptOpen(true);
  };

  const openExit = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setExitOpen(true);
  };

  const confirmExit = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setExitOpen(false);
    endMatch();
  };

  return (
    <View className="flex-1">
      <TrackingField className="rotate-180" playerId="p2" />

      <TrackingField playerId="p1" onEnd={openEnd} />

      {/* The halves are separated by a line, not a band — the Bo3 series pips
          live inside it (see BoardDivider). It takes no height: the halves
          (and their legend art) meet exactly at the line, and the divider is
          drawn over the seam, centred on it (as a plain row it was a ~16pt
          band of background between the two arts). Placed by paint order —
          after both halves, before the controls and the prompts — never by
          zIndex, which once drew it over the "Who won" dialog. */}
      <View
        pointerEvents="none"
        style={{ height: 0 }}
        className="absolute inset-x-0 top-1/2 justify-center"
      >
        <BoardDivider />
      </View>

      {/* The controls sit on the divider, so neither player loses board space
          to them. `box-none` lets taps through to the halves everywhere except
          on the buttons. Each player's clock is on their own half
          (TrackingField), right beside the pause button. */}
      <View
        pointerEvents="box-none"
        style={{
          height: CONTROL,
          marginTop: -CONTROL / 2,
          paddingLeft: insets.left + 16,
          paddingRight: insets.right + 16,
        }}
        className="absolute inset-x-0 top-1/2 flex-row items-center justify-between"
      >
        {timed ? (
          <Pressable
            onPress={toggleClock}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={paused ? 'Resume clock' : 'Pause clock'}
            style={[{ width: CONTROL, height: CONTROL }, paused ? ACCENT_GLOW : null]}
            className={`items-center justify-center rounded-full border ${
              paused ? 'border-accent bg-accent' : 'border-border bg-surface active:bg-border'
            }`}
          >
            <Feather
              name={paused ? 'play' : 'pause'}
              size={17}
              color={paused ? BACKGROUND : INK_PRIMARY}
              // The play triangle looks off-centre when it's centred.
              style={paused ? { marginLeft: 2 } : undefined}
            />
          </Pressable>
        ) : (
          <View />
        )}

        <Pressable
          onPress={openExit}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Exit match"
          style={{ width: CONTROL, height: CONTROL }}
          className="items-center justify-center rounded-full border border-border bg-surface active:bg-border"
        >
          <Feather name="x" size={18} color={INK_PRIMARY} />
        </Pressable>
      </View>

      {promptOpen && <EndGamePrompt onClose={() => setPromptOpen(false)} />}
      {exitOpen && (
        <ExitConfirm
          onCancel={() => setExitOpen(false)}
          onConfirm={confirmExit}
        />
      )}
    </View>
  );
};

export default PlayField;
