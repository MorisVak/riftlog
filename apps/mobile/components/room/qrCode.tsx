import React, { useMemo } from 'react';
import { View } from 'react-native';
import { toQR } from 'toqr';

/** Light modules around the code: scanners need the margin. */
const QUIET = 3;

/** A QR code from plain views, dark on light (the other way round many scanners miss). */
const QrCode = ({ value, size }: { value: string; size: number }) => {
  // Each row as runs of dark modules: [start, length].
  const { rows, count } = useMemo(() => {
    const modules = toQR(value);
    const n = Math.sqrt(modules.length);
    return {
      count: n,
      rows: Array.from({ length: n }, (_, y) => {
        const runs: [number, number][] = [];
        for (let x = 0; x < n; x++) {
          if (!modules[y * n + x]) continue;
          const last = runs[runs.length - 1];
          if (last && last[0] + last[1] === x) last[1] += 1;
          else runs.push([x, 1]);
        }
        return runs;
      }),
    };
  }, [value]);
  // Whole points, or hairlines show between the rows.
  const unit = Math.floor(size / (count + QUIET * 2));
  const side = unit * (count + QUIET * 2);

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="QR code to join this match"
      style={{ width: side, height: side }}
      className="overflow-hidden rounded-2xl bg-ink-primary"
    >
      {rows.map((runs, y) =>
        runs.map(([x, length]) => (
          <View
            key={`${y}-${x}`}
            className="absolute bg-background"
            style={{
              left: (x + QUIET) * unit,
              top: (y + QUIET) * unit,
              width: length * unit,
              height: unit,
            }}
          />
        )),
      )}
    </View>
  );
};

export default QrCode;
