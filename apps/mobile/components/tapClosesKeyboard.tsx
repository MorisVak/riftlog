import React, { useRef } from 'react';
import { Keyboard, TextInput, View, type GestureResponderEvent } from 'react-native';

/** Further than this is a drag, not a tap. */
const TAP_SLOP = 10;

const focused = () => TextInput.State.currentlyFocusedInput();

/**
 * Around the whole app: a tap on anything but the field being typed in closes
 * the keyboard, and the tap still does what it's for. Only listens, so it
 * never takes a touch from a button. Touches inside Modals arrive here too.
 */
const TapClosesKeyboard = ({ children }: { children: React.ReactNode }) => {
  const start = useRef<{ x: number; y: number; input: ReturnType<typeof focused> } | null>(null);

  const onTouchStart = ({ nativeEvent: t }: GestureResponderEvent) => {
    start.current = { x: t.pageX, y: t.pageY, input: focused() };
  };
  const onTouchEnd = (e: GestureResponderEvent) => {
    const from = start.current;
    start.current = null;
    if (!from?.input || (e.target as unknown) === from.input) return;
    const { pageX, pageY } = e.nativeEvent;
    if (Math.hypot(pageX - from.x, pageY - from.y) > TAP_SLOP) return;
    // At once, before a sheet this tap opens is up: iOS would remember the
    // field and bring the keyboard back when the sheet closes. After a tap on
    // another field this only leaves the old one.
    if (focused() === from.input) Keyboard.dismiss();
  };

  return (
    <View className="flex-1" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      {children}
    </View>
  );
};

export default TapClosesKeyboard;
