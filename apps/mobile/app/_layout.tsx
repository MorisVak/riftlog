import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Stack, router } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import {
  IBMPlexMono_500Medium,
  IBMPlexMono_600SemiBold,
} from '@expo-google-fonts/ibm-plex-mono';
import {
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import './global.css';
import AuthProvider, { useAuth } from '@/contexts/authContext';
import ProfileProvider, { useProfile } from '@/contexts/profileContext';
import MatchProvider from '@/contexts/matchContext';
import CatalogProvider from '@/contexts/catalogContext';
import CardSheetProvider from '@/contexts/cardSheetContext';
import TapClosesKeyboard from '@/components/tapClosesKeyboard';
import MatchSync from '@/components/matchSync';
import PushSync from '@/components/pushSync';
import FirstLaunchIntro from '@/components/firstLaunchIntro';
import { getIntroSeen, setIntroSeen } from '@/lib/introPrefs';
import { LOGIN_CLOSE_MS } from '@/lib/sheetClose';
import { useEndEditingOnKeyboardHide } from '@/hooks/useEndEditingOnKeyboardHide';

/**
 * The navigator, split out so it can read auth + profile context.
 *
 * Onboarding is a guard, not a redirect effect: while `needsOnboarding` holds,
 * the app's routes don't exist and the onboarding screen is the only one that
 * does. Nothing is stored on-device to remember "mid-onboarding" — the gate is
 * re-derived from `profiles.onboarded_at` on every launch, which is what makes
 * killing the app mid-flow safe.
 */
const RootStack = () => {
  const { status } = useAuth();
  const { profileStatus, needsOnboarding: onboardingDue } = useProfile();

  // Just signed in: the login sheets are still closing. Swapping the stack to
  // onboarding under them can freeze iOS, so let them finish first.
  const [loginClosing, setLoginClosing] = useState(false);
  const lastStatus = useRef(status);
  useLayoutEffect(() => {
    const signedIn = lastStatus.current === 'guest' && status === 'authed';
    lastStatus.current = status;
    if (!signedIn) {
      setLoginClosing(false);
      return;
    }
    setLoginClosing(true);
    const timer = setTimeout(() => setLoginClosing(false), LOGIN_CLOSE_MS);
    return () => clearTimeout(timer);
  }, [status]);
  const needsOnboarding = onboardingDue && !loginClosing;

  // Signed in but the profile isn't read yet: cover the app so the tabs don't
  // flash and then get yanked away by the guard. An overlay rather than
  // swapping out <Stack> keeps the navigator (and its state) mounted.
  const holding =
    status === 'authed' &&
    (profileStatus === 'loading' || (onboardingDue && loginClosing));

  // The first-launch intro (components/firstLaunchIntro.tsx): once per
  // device, for a signed-out user. `null` until the flag is read.
  // EXPO_PUBLIC_SHOW_INTRO=1 shows it on every launch in a dev build.
  const forceIntro = __DEV__ && process.env.EXPO_PUBLIC_SHOW_INTRO === '1';
  const [introSeen, setIntroSeenState] = useState<boolean | null>(
    forceIntro ? false : null,
  );
  useEffect(() => {
    if (!forceIntro) void getIntroSeen().then(setIntroSeenState);
  }, [forceIntro]);
  // Already signed in (an update from a build before the intro): skip it.
  useEffect(() => {
    if (forceIntro || introSeen !== false || status !== 'authed') return;
    setIntroSeenState(true);
    void setIntroSeen();
  }, [forceIntro, introSeen, status]);
  const showIntro = introSeen === false && (forceIntro || status === 'guest');
  // Not known yet whether the intro shows: cover Home rather than flash it.
  const introPending =
    !forceIntro && (introSeen === null || (introSeen === false && status === 'loading'));
  const closeIntro = (signIn: boolean) => {
    setIntroSeenState(true);
    void setIntroSeen();
    if (signIn) router.push('/login');
  };

  return (
    <>
      <Stack screenOptions={{ animation: 'default' }}>
        <Stack.Protected guard={!needsOnboarding}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          {/* Modal, not a redirect: a gated tab stays mounted behind the
              login sheet, so dismissing returns you exactly where you were. */}
          <Stack.Screen
            name="login"
            options={{ headerShown: false, presentation: 'modal' }}
          />
          <Stack.Screen
            name="verify-otp"
            options={{ headerShown: false, presentation: 'modal' }}
          />
          <Stack.Screen
            name="decks/import"
            options={{ headerShown: false, presentation: 'modal' }}
          />
          {/* No swipe back: the builder asks before unsaved changes go. */}
          <Stack.Screen
            name="decks/build"
            options={{ headerShown: false, gestureEnabled: false }}
          />
          <Stack.Screen name="decks/guide" options={{ headerShown: false }} />
          <Stack.Screen name="decks/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="matches/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="matches/deck" options={{ headerShown: false }} />
          {/* No swipe back: leaving gives up your seat, so it asks. */}
          <Stack.Screen name="join" options={{ headerShown: false, gestureEnabled: false }} />
          <Stack.Screen name="feedback" options={{ headerShown: false }} />
          <Stack.Screen name="legend-art" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={needsOnboarding}>
          <Stack.Screen
            name="onboarding"
            options={{ headerShown: false, gestureEnabled: false }}
          />
        </Stack.Protected>
      </Stack>
      {(holding || introPending) && <View className="absolute inset-0 bg-background" />}
      {showIntro && <FirstLaunchIntro onDone={closeIntro} />}
    </>
  );
};

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    IBMPlexMono_500Medium,
    IBMPlexMono_600SemiBold,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
  });
  useEndEditingOnKeyboardHide();

  // Hold the splash until the design fonts are ready so numerals and headings
  // don't flash a fallback face on first paint.
  if (!fontsLoaded) return null;

  // AuthProvider sits ABOVE MatchProvider: MatchSync needs both (it suppresses
  // every write while signed out), and nothing in the match layer needs to be
  // mounted for auth to resolve. ProfileProvider sits between: it keys off the
  // session and feeds the onboarding guard in RootStack. CatalogProvider is
  // outside auth on purpose: the card catalog is public, cached on the device,
  // and the same for everyone. CardSheetProvider hosts the one card details
  // sheet every deck surface opens.
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <CatalogProvider>
          <AuthProvider>
            <ProfileProvider>
              <MatchProvider>
                <CardSheetProvider>
                  <MatchSync />
                  <PushSync />
                  <TapClosesKeyboard>
                    <RootStack />
                  </TapClosesKeyboard>
                </CardSheetProvider>
              </MatchProvider>
            </ProfileProvider>
          </AuthProvider>
        </CatalogProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
