import { Easing, Keyframe } from 'react-native-reanimated';

/**
 * How a bottom sheet in a transparent Modal comes in. A transform, not
 * `SlideInDown`: that one animates to the position measured first, and on
 * Android the Modal's window still grows after that, so the sheet stopped
 * short of the bottom of the screen.
 */
export const SLIDE_UP = new Keyframe({
  0: { transform: [{ translateY: 640 }] },
  100: { transform: [{ translateY: 0 }], easing: Easing.out(Easing.cubic) },
}).duration(260);
