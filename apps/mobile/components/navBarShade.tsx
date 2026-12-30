import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * A dark strip behind Android's three navigation buttons, for screens that
 * scroll all the way to the bottom edge: the bar is see-through, and rows
 * running behind the buttons made them hard to read. Nothing with a swipe
 * strip (iOS, or Android's gestures). Goes last in the screen's root view.
 */
const NavBarShade = () => {
  const { bottom } = useSafeAreaInsets();
  if (bottom < 40) return null;
  return (
    <View
      pointerEvents="none"
      style={{ height: bottom }}
      className="absolute inset-x-0 bottom-0 bg-background/90"
    />
  );
};

export default NavBarShade;
