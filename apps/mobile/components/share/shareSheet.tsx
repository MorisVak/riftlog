import React, { useRef, useState } from 'react';
import {
  Alert,
  Modal,
  PixelRatio,
  Pressable,
  Switch,
  Text,
  TouchableOpacity,
  View,
  type ViewInstance,
  useWindowDimensions,
} from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import Icon from '@/components/icon';
import { SLIDE_UP } from '@/lib/slideUp';
import ResultCard, {
  CARD_RATIO,
  type ShareMatch,
  type ShareStyle,
} from '@/components/share/resultCard';

/** The shared picture, in pixels (4:5). */
const OUT_W = 1080;
/** The sheet around the preview: title, looks, name switch, button. */
const CHROME_H = 290;

const LOOKS: { value: ShareStyle; label: string }[] = [
  { value: 'faceoff', label: 'Face-off' },
  { value: 'spotlight', label: 'Spotlight' },
  { value: 'race', label: 'Score race' },
];

// `accent` and `border` mirrored: Switch takes colors, not classes.
const TRACK = { true: '#8B93D9', false: '#3E506E' } as const;
const THUMB = '#E4E5F2';

/**
 * Share a match as a picture: the card as it will look, a choice of three
 * looks, the opponent's name on or off (off to begin with), then the phone's
 * own share sheet. The picture is made on the device and sent nowhere by us.
 */
const ShareSheet = ({
  match,
  visible,
  onClose,
}: {
  match: ShareMatch;
  visible: boolean;
  onClose: () => void;
}) => {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const card = useRef<ViewInstance>(null);
  const [look, setLook] = useState<ShareStyle>('faceoff');
  const [showOpponent, setShowOpponent] = useState(false);
  const [busy, setBusy] = useState(false);

  // The race needs recorded points (matches from before them have none).
  const looks = LOOKS.filter((l) => l.value !== 'race' || match.games.some((g) => g.graph));
  const cardW = Math.floor(
    Math.min(width - 40, 380, (height - insets.top - insets.bottom - CHROME_H) / CARD_RATIO),
  );

  const share = async () => {
    if (busy) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setBusy(true);
    try {
      const uri = await captureRef(card, {
        format: 'png',
        // Points, not pixels: the capture multiplies by the screen's density.
        width: OUT_W / PixelRatio.get(),
        height: (OUT_W * CARD_RATIO) / PixelRatio.get(),
        fileName: 'riftlog-match',
      });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png' });
    } catch (e) {
      if (__DEV__) console.warn('[share] failed:', e);
      Alert.alert('Could not share', 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <Animated.View
        entering={FadeIn.duration(160)}
        className="flex-1 justify-end bg-background/70"
      >
        <Pressable accessibilityLabel="Close" onPress={onClose} className="absolute inset-0" />
        <Animated.View
          entering={SLIDE_UP}
          style={{ paddingBottom: insets.bottom + 12 }}
          className="rounded-t-3xl border border-b-0 border-border bg-elevated px-5"
        >
          <View className="flex-row items-center justify-between pb-3 pt-4">
            <Text className="font-display-bold text-xl text-ink-primary">Share match</Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              className="h-9 w-9 items-center justify-center rounded-full border border-border bg-surface"
            >
              <Icon name="x" size={16} className="text-ink-secondary" />
            </TouchableOpacity>
          </View>

          {/* Rounded only here: the picture itself has square corners. */}
          <View className="self-center overflow-hidden rounded-2xl">
            <View ref={card} collapsable={false} style={{ width: cardW }}>
              <ResultCard match={match} look={look} width={cardW} showOpponent={showOpponent} />
            </View>
          </View>

          <View accessibilityRole="radiogroup" className="mt-4 flex-row gap-2">
            {looks.map((l) => {
              const on = l.value === look;
              return (
                <Pressable
                  key={l.value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => {
                    if (on) return;
                    Haptics.selectionAsync();
                    setLook(l.value);
                  }}
                  className={`h-10 flex-1 items-center justify-center rounded-xl border ${
                    on ? 'border-accent bg-accent/15' : 'border-border bg-surface'
                  }`}
                >
                  <Text
                    className={`font-display text-[14px] ${on ? 'text-accent-soft' : 'text-ink-secondary'}`}
                  >
                    {l.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View className="mt-3 h-11 flex-row items-center justify-between px-1">
            <Text className="font-display text-[15px] text-ink-primary">Opponent&apos;s name</Text>
            <Switch
              accessibilityLabel="Show the opponent's name"
              value={showOpponent}
              onValueChange={setShowOpponent}
              trackColor={TRACK}
              thumbColor={THUMB}
            />
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ busy }}
            disabled={busy}
            onPress={share}
            className="mt-3 h-12 flex-row items-center justify-center gap-2 rounded-full bg-accent active:bg-accent-strong"
          >
            <Icon name="share" size={17} className="text-background" />
            <Text className="font-display-bold text-base text-background">Share</Text>
          </TouchableOpacity>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
};

export default ShareSheet;
