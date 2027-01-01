import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useAuth } from '@/contexts/authContext';
import { useProfile } from '@/contexts/profileContext';
import { pushRoute, registerPush } from '@/lib/push';
import { matchHistoryCache } from '@/lib/sessionCache';

/**
 * Keeps this phone registered for notifications and opens the right screen
 * when one is tapped, also when the tap launched the app. Renders nothing.
 */
const PushSync = () => {
  const router = useRouter();
  const { user, status } = useAuth();
  const { profileStatus, needsOnboarding } = useProfile();
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    registerPush({ ask: false }).catch((e) => {
      if (__DEV__) console.warn('[push] registering failed:', e);
    });
  }, [userId]);

  // Wait until the app's screens exist (see the onboarding guard).
  const response = Notifications.useLastNotificationResponse();
  const ready =
    status === 'authed' &&
    profileStatus !== 'loading' &&
    profileStatus !== 'idle' &&
    !needsOnboarding;
  useEffect(() => {
    if (!response || !ready) return;
    const route = pushRoute(response);
    Notifications.clearLastNotificationResponse();
    if (!route) return;
    // A match someone else kept score for isn't in the list yet.
    void matchHistoryCache.refresh();
    router.navigate(route);
  }, [response, ready, router]);

  return null;
};

export default PushSync;
