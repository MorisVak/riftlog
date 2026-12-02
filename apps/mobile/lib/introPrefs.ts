import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Whether this device has seen the first-launch intro. Device-local and not
 * tied to an account, like `lib/authPrefs.ts` (and for the same reason not in
 * `lib/localStore.ts`, whose keys are match data only). One key, set once.
 */

const KEY = 'riftlog.introSeen';

export async function getIntroSeen(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEY)) !== null;
  } catch {
    // Storage that can't be read must never hold the app behind the intro.
    return true;
  }
}

export async function setIntroSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, '1');
  } catch {
    // Worst case the intro shows once more on the next launch.
  }
}
