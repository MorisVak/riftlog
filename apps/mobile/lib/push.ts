import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { supabase } from './supabase';

/**
 * Phone notifications. For now only the feedback admin gets any ("New
 * feedback"), and only on iPhone: nobody else is asked for permission or has a
 * token made, and the server refuses to register them. Opening this up (match
 * mode) needs /privacy first, and Firebase for Android.
 * See supabase/migrations/20270101170000_feedback_notice.sql.
 */

const SUPPORTED = Platform.OS === 'ios';
const SIGN_OUT_WAIT_MS = 3000;

/** The screens a notification may open. */
const ROUTES = ['/feedback'] as const;
export type PushRoute = (typeof ROUTES)[number];

export const pushRoute = (response: Notifications.NotificationResponse): PushRoute | null => {
  const url = response.notification.request.content.data?.url;
  return ROUTES.find((route) => route === url) ?? null;
};

// Shown while the app is open too.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** This phone's token once registered, for taking it off again at sign-out. */
let registered: string | null = null;

/**
 * Register this phone. `ask` shows the system's permission question if it
 * hasn't been answered; without it, only a phone that already said yes is
 * registered again (its token can change).
 */
export async function registerPush({ ask }: { ask: boolean }): Promise<void> {
  if (!SUPPORTED) return;
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && ask && permission.canAskAgain) {
    permission = await Notifications.requestPermissionsAsync();
  }
  if (!permission.granted) return;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  const { data, error } = await supabase.rpc('register_push_device', { p_token: token });
  if (error) throw error;
  registered = data ? token : null;
}

/** Before signing out, so the next account's phone doesn't get these. */
export async function removePush(): Promise<void> {
  if (!registered) return;
  const token = registered;
  registered = null;
  // Never holds up the sign-out (offline, a hanging connection).
  await Promise.race([
    supabase.rpc('remove_push_device', { p_token: token }).then(
      () => undefined,
      () => undefined,
    ),
    new Promise<void>((resolve) => setTimeout(resolve, SIGN_OUT_WAIT_MS)),
  ]);
}
