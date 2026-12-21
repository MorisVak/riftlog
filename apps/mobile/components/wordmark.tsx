import { Image } from 'expo-image';

/** The lettering, generated from the owner's art (`pnpm --filter @riftlog/web icons`). */
const WORDMARK = require('@/assets/images/wordmark.png');
const ASPECT = 495 / 144; // the PNG's size

/**
 * The "RIFTLOG" lettering. Kept for the moments where who you're talking to
 * matters — the intro's welcome page and sign-in — and off working screens
 * like Home. Decorative unless given a label.
 */
export default function Wordmark({ height, label }: { height: number; label?: string }) {
  return (
    <Image
      source={WORDMARK}
      style={{ width: Math.round(height * ASPECT), height }}
      contentFit="contain"
      accessible={label !== undefined}
      accessibilityLabel={label}
      accessibilityRole={label !== undefined ? 'header' : undefined}
    />
  );
}
