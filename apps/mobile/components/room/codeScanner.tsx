import React, { useRef } from 'react';
import { Linking, Text, TouchableOpacity, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { roomCodeFromScan } from '@riftlog/core';
import Icon from '@/components/icon';

/**
 * The camera, reading only Riftlog's own codes. Pictures stay in the camera:
 * nothing is taken or kept. Permission is asked on a tap, not on opening.
 */
const CodeScanner = ({
  size,
  paused,
  onCode,
}: {
  size: number;
  paused: boolean;
  onCode: (code: string) => void;
}) => {
  const [permission, request] = useCameraPermissions();
  // The camera reports the same code many times a second.
  const last = useRef<{ code: string; at: number } | null>(null);

  if (permission?.granted) {
    return (
      <View
        style={{ width: size, height: size }}
        className="overflow-hidden rounded-3xl border border-border bg-surface"
      >
        <CameraView
          style={{ flex: 1 }}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={
            paused
              ? undefined
              : ({ data }) => {
                  const code = roomCodeFromScan(data);
                  if (!code) return;
                  const now = Date.now();
                  if (last.current?.code === code && now - last.current.at < 4000) return;
                  last.current = { code, at: now };
                  onCode(code);
                }
          }
        />
      </View>
    );
  }
  const blocked = permission !== null && !permission.canAskAgain;
  return (
    <TouchableOpacity
      accessibilityRole="button"
      onPress={() => void (blocked ? Linking.openSettings() : request())}
      style={{ width: size, height: size }}
      className="items-center justify-center gap-3 rounded-3xl border border-dashed border-border bg-surface px-6"
    >
      <Icon name="camera" size={34} className="text-accent" />
      <Text className="text-center font-display text-[16px] text-ink-primary">
        {blocked ? 'Allow the camera in Settings' : 'Scan the QR code'}
      </Text>
    </TouchableOpacity>
  );
};

export default CodeScanner;
