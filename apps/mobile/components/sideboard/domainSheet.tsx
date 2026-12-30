import React, { useState } from 'react';
import { Pressable, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { DOMAINS, PLAN_DOMAINS_MAX, type Domain } from '@riftlog/core';
import OverlaySheet from '@/components/builder/overlaySheet';
import { DomainIcon, domainLabel } from '@/components/deck/domain';
import Icon from '@/components/icon';

/** Picks the one or two domains a general plan is against. */
const DomainSheet = ({
  onClose,
  onPick,
}: {
  onClose: () => void;
  onPick: (domains: Domain[]) => void;
}) => {
  const insets = useSafeAreaInsets();
  const [picked, setPicked] = useState<Domain[]>([]);
  const toggle = (d: Domain) => {
    if (!picked.includes(d) && picked.length >= PLAN_DOMAINS_MAX) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }
    Haptics.selectionAsync();
    setPicked(picked.includes(d) ? picked.filter((x) => x !== d) : [...picked, d]);
  };

  return (
    <OverlaySheet
      onClose={onClose}
      header={() => (
        <Text className="pb-3 font-display-bold text-[19px] text-ink-primary">
          Against one or two domains
        </Text>
      )}
    >
      {() => (
        <View className="px-4" style={{ paddingBottom: insets.bottom + 12 }}>
          <View className="flex-row flex-wrap justify-between gap-y-2.5">
            {DOMAINS.map((d) => {
              const on = picked.includes(d);
              return (
                <Pressable
                  key={d}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={domainLabel(d)}
                  onPress={() => toggle(d)}
                  style={{ width: '48.5%', height: 56 }}
                  className={`flex-row items-center gap-3 rounded-2xl border px-4 ${
                    on ? 'border-accent bg-accent/15' : 'border-border bg-surface'
                  }`}
                >
                  <DomainIcon domain={d} size={24} />
                  <Text className="flex-1 font-display text-[16px] text-ink-primary">
                    {domainLabel(d)}
                  </Text>
                  {on && <Icon name="check" size={16} className="text-accent" />}
                </Pressable>
              );
            })}
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            disabled={picked.length === 0}
            onPress={() => onPick(DOMAINS.filter((d) => picked.includes(d)))}
            style={{ opacity: picked.length === 0 ? 0.4 : 1 }}
            className="mt-5 h-12 items-center justify-center rounded-full bg-accent"
          >
            <Text className="font-display-bold text-base text-background">Choose cards</Text>
          </TouchableOpacity>
        </View>
      )}
    </OverlaySheet>
  );
};

export default DomainSheet;
