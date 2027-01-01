import React, { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

/** "Waiting for …" with a softly breathing dot. */
const PulseText = ({ children, small = false }: { children: string; small?: boolean }) => {
  const still = useReducedMotion();
  const glow = useSharedValue(1);
  useEffect(() => {
    if (!still) glow.value = withRepeat(withTiming(0.25, { duration: 900 }), -1, true);
  }, [glow, still]);
  const dot = useAnimatedStyle(() => ({ opacity: glow.value }));
  return (
    <View className="flex-row items-center justify-center gap-2" accessibilityLiveRegion="polite">
      <Animated.View style={dot} className="h-2 w-2 rounded-full bg-accent" />
      <Text className={`${small ? 'text-[12px]' : 'text-[15px]'} text-ink-secondary`}>
        {children}
      </Text>
    </View>
  );
};

export default PulseText;
