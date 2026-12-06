import { memo, useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';
import { encodeQr } from './qr';

const QUIET_ZONE = 4;

/** QR estándar dibujado con react-native-svg (un solo Path para que sea ligero). */
export const QrCode = memo(function QrCodeView({ value, size = 200, label }: { value: string; size?: number; label?: string }) {
  const { path, extent } = useMemo(() => {
    const qr = encodeQr(value);
    let d = '';
    qr.modules.forEach((row, r) =>
      row.forEach((dark, c) => {
        if (dark) d += `M${c + QUIET_ZONE} ${r + QUIET_ZONE}h1v1h-1z`;
      }),
    );
    return { path: d, extent: qr.size + QUIET_ZONE * 2 };
  }, [value]);

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${extent} ${extent}`} accessibilityLabel={label ?? `QR ${value}`} testID="receipt-qr">
      <Rect x="0" y="0" width={extent} height={extent} fill="#FFFFFF" />
      <Path d={path} fill="#0F2420" />
    </Svg>
  );
});
