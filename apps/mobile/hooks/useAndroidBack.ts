import { useCallback, useEffect, useRef } from 'react';
import { BackHandler } from 'react-native';
import { useFocusEffect } from 'expo-router';

/**
 * Takes over Android's back button while its screen is in front (not when
 * another one is open over it, e.g. a deck over the finished match): `onBack`
 * runs instead of the default, which on the match screens left the app —
 * the match lives inside the Home tab, and back on Home closes the app.
 * Always consumes the press. A no-op on iOS (no back button).
 *
 * The latest `onBack` is used without re-registering on every render.
 */
export function useAndroidBack(onBack: () => void, enabled = true) {
  const handler = useRef(onBack);
  useEffect(() => {
    handler.current = onBack;
  });

  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        handler.current();
        return true;
      });
      return () => sub.remove();
    }, [enabled]),
  );
}
