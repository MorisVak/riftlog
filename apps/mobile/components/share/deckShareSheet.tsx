import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import {
  NO_LEGEND_ART,
  formatDeckText,
  legendArtPrinting,
  matchCard,
  type CardRef,
  type DeckList,
} from '@riftlog/core';
import Icon from '@/components/icon';
import DeckPicture, { PICTURE_H, PICTURE_W } from '@/components/share/deckPicture';
import { useCatalog } from '@/contexts/catalogContext';
import { useProfile } from '@/contexts/profileContext';
import { cardImageUrls } from '@/lib/cardImage';
import { SLIDE_UP } from '@/lib/slideUp';

// `accent` and `border` mirrored: Switch takes colors, not classes.
const TRACK = { true: '#8B93D9', false: '#3E506E' } as const;
const THUMB = '#E4E5F2';
/** Art that won't load (offline) doesn't hold the button back forever. */
const ART_WAIT_MS = 8000;
/** From loaded to on screen: the art's fade-in, and a little. */
const ART_SETTLE_MS = 350;

/**
 * Share a deck: the whole list as one picture (1920 × 1080) through the
 * phone's own share sheet, or as text on the clipboard. The picture is made
 * on the device and sent nowhere by us.
 */
const DeckShareSheet = ({
  list,
  name,
  onClose,
}: {
  list: DeckList;
  name: string;
  onClose: () => void;
}) => {
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const { index } = useCatalog();
  const { profile } = useProfile();
  const picture = useRef<ViewInstance>(null);
  const [showName, setShowName] = useState(true);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  // Drawn at its real size and scaled down for the preview, so what's
  // captured is as sharp as the file.
  const fullW = PICTURE_W / PixelRatio.get();
  const fullH = PICTURE_H / PixelRatio.get();
  const previewW = Math.min(screenW - 32, 560);
  const scale = previewW / fullW;

  const urls = useMemo(() => {
    if (!index) return [];
    const refs: CardRef[] = [
      ...(list.legend ? [list.legend] : []),
      ...(list.champion ? [list.champion] : []),
      ...list.main,
      ...list.sideboard,
      ...list.battlefields,
      ...list.additionalLegends,
      ...(list.unsorted ?? []),
    ];
    return refs.flatMap((ref) => {
      const match = matchCard(ref, index);
      if (match.kind === 'unknown') return [];
      const pref = profile?.legendArt ?? NO_LEGEND_ART;
      const printing = pref.decklists
        ? legendArtPrinting(match.card, match.printing, pref, index)
        : match.printing;
      const small = printing ? cardImageUrls(printing, ref === list.legend ? 300 : 50)[0] : null;
      return small ? [small] : [];
    });
  }, [list, index, profile?.legendArt]);

  useEffect(() => {
    let active = true;
    let settle: ReturnType<typeof setTimeout> | undefined;
    const done = () => {
      settle ??= setTimeout(() => active && setReady(true), ART_SETTLE_MS);
    };
    const limit = setTimeout(done, ART_WAIT_MS);
    void Image.prefetch(urls, 'memory-disk').then(done, done);
    return () => {
      active = false;
      clearTimeout(limit);
      clearTimeout(settle);
    };
  }, [urls]);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  const share = async () => {
    if (busy) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setBusy(true);
    try {
      const uri = await captureRef(picture, {
        format: 'png',
        // Points, not pixels: the capture multiplies by the screen's density.
        width: fullW,
        height: fullH,
        fileName: 'riftlog-deck',
      });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png' });
    } catch (e) {
      if (__DEV__) console.warn('[share] deck failed:', e);
      Alert.alert('Could not share', 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const copyText = async () => {
    await Clipboard.setStringAsync(formatDeckText(list));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCopied(true);
  };

  const canShare = ready && !busy;
  return (
    <Modal
      visible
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
          className="rounded-t-3xl border border-b-0 border-border bg-elevated px-4"
        >
          <View className="flex-row items-center justify-between pb-3 pt-4">
            <Text className="font-display-bold text-xl text-ink-primary">Share deck</Text>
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
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={`Picture of ${name}`}
            style={{ width: previewW, height: fullH * scale }}
            className="self-center overflow-hidden rounded-xl border border-border"
          >
            <View
              style={{
                width: fullW,
                height: fullH,
                transformOrigin: 'top left',
                transform: [{ scale }],
              }}
            >
              <View ref={picture} collapsable={false} style={{ width: fullW, height: fullH }}>
                <DeckPicture
                  list={list}
                  index={index}
                  name={name}
                  by={showName ? (profile?.displayName ?? null) : null}
                  width={fullW}
                />
              </View>
            </View>
          </View>

          {profile?.displayName ? (
            <View className="mt-3 h-11 flex-row items-center justify-between px-1">
              <Text className="font-display text-[15px] text-ink-primary">Your name</Text>
              <Switch
                accessibilityLabel="Show your name"
                value={showName}
                onValueChange={setShowName}
                trackColor={TRACK}
                thumbColor={THUMB}
              />
            </View>
          ) : null}

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ busy, disabled: !canShare }}
            disabled={!canShare}
            onPress={() => void share()}
            style={{ opacity: canShare ? 1 : 0.5 }}
            className="mt-3 h-12 flex-row items-center justify-center gap-2 rounded-full bg-accent active:bg-accent-strong"
          >
            <Icon name="share" size={17} className="text-background" />
            <Text className="font-display-bold text-base text-background">Share picture</Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => void copyText()}
            className="mt-2.5 h-12 flex-row items-center justify-center gap-2 rounded-full border border-border bg-surface"
          >
            <Icon name={copied ? 'check' : 'align-left'} size={16} className="text-accent" />
            <Text className="font-display text-[15px] text-ink-primary">
              {copied ? 'Decklist copied' : 'Copy as text'}
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
};

export default DeckShareSheet;
