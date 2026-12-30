import type { ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';

/** How far (or how fast) a swipe has to go to count. */
const FAR = 70;
const FAST = 600;

/**
 * The root of a screen you can leave with a swipe to the right. iPhones do
 * that by themselves; Android only with its swipe navigation, not with the
 * three buttons, so there the app listens for it. A row's own swipe and
 * scrolling win over it.
 */
const SwipeBack = ({
  onBack,
  enabled = true,
  children,
}: {
  onBack: () => void;
  /** Off while something is open over the screen. */
  enabled?: boolean;
  children: ReactNode;
}) => {
  const body = <View className="flex-1 bg-background">{children}</View>;
  if (Platform.OS !== 'android') return body;

  const pan = Gesture.Pan()
    .enabled(enabled)
    .activeOffsetX(24)
    .failOffsetX(-10)
    .failOffsetY([-14, 14])
    .onEnd((e) => {
      if (e.translationX > FAR || e.velocityX > FAST) runOnJS(onBack)();
    });
  return <GestureDetector gesture={pan}>{body}</GestureDetector>;
};

export default SwipeBack;
