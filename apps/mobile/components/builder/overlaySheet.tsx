import React, { useCallback, useEffect } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAndroidBack } from '@/hooks/useAndroidBack';
import { useKeyboardHeight } from '@/hooks/useKeyboardHeight';

const ENTER_MS = 260;
const EXIT_MS = 200;
const DISMISS_DISTANCE = 90;
const DISMISS_VELOCITY = 800;

/**
 * A bottom sheet inside the builder screen — a plain view, not a Modal, so a
 * card's details can open over the deck sheet (iOS doesn't stack Modals of
 * one screen) and it opens without a native window. Drag the top down, tap
 * outside or press back to close.
 */
const OverlaySheet = ({
  onClose,
  header,
  tall = false,
  children,
}: {
  onClose: () => void;
  /** Also the area you can drag; `close` slides the sheet away. */
  header?: (close: () => void) => React.ReactNode;
  /** Always the full height, so switching its content doesn't jump. */
  tall?: boolean;
  children: (close: () => void) => React.ReactNode;
}) => {
  const { height: screenH } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const keyboardH = useKeyboardHeight();
  const y = useSharedValue(screenH);
  const start = useSharedValue(0);

  useEffect(() => {
    y.value = withTiming(0, {
      duration: ENTER_MS,
      easing: Easing.out(Easing.cubic),
    });
  }, [y]);
  const close = useCallback(() => {
    y.value = withTiming(screenH, { duration: EXIT_MS }, () => runOnJS(onClose)());
  }, [y, screenH, onClose]);
  useAndroidBack(close);

  const pan = Gesture.Pan()
    .activeOffsetY(8)
    .onStart(() => {
      start.value = y.value;
    })
    .onUpdate((e) => {
      y.value = Math.max(0, start.value + e.translationY);
    })
    .onEnd((e) => {
      if (y.value > DISMISS_DISTANCE || e.velocityY > DISMISS_VELOCITY) {
        y.value = withTiming(screenH, { duration: EXIT_MS }, () => runOnJS(onClose)());
      } else {
        y.value = withSpring(0, { damping: 24, stiffness: 240 });
      }
    });
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }],
  }));
  const shadeStyle = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(y.value / (screenH * 0.6), 1),
  }));
  const maxH = screenH - insets.top - 12 - keyboardH;

  return (
    <View accessibilityViewIsModal className="absolute inset-0 z-40 justify-end">
      <Animated.View style={shadeStyle} className="absolute inset-0 bg-background/80">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={close}
          className="flex-1"
        />
      </Animated.View>
      <Animated.View
        style={[
          {
            maxHeight: maxH,
            marginBottom: keyboardH,
            height: tall ? maxH : undefined,
          },
          sheetStyle,
        ]}
        className="overflow-hidden rounded-t-3xl border-t border-border bg-background"
      >
        <GestureDetector gesture={pan}>
          <View className="px-4 pt-2">
            <View className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" />
            {header?.(close)}
          </View>
        </GestureDetector>
        {children(close)}
      </Animated.View>
    </View>
  );
};

export default OverlaySheet;
