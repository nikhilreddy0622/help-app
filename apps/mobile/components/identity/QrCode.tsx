import React, { useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';
import qrcode from 'qrcode-generator';

/** A QR code drawn with our own SVG (one path, crisp at any size). Dark modules on a light tile. */
export function QrCode({ value, size, fg = '#17140F', bg = '#FFFFFF', pad = 2 }: { value: string; size: number; fg?: string; bg?: string; pad?: number }) {
  const { d, n } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const count = qr.getModuleCount();
    let path = '';
    for (let r = 0; r < count; r++) for (let c = 0; c < count; c++) if (qr.isDark(r, c)) path += `M${c + pad} ${r + pad}h1v1h-1z`;
    return { d: path, n: count + pad * 2 };
  }, [value, pad]);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${n} ${n}`}>
      <Rect width={n} height={n} fill={bg} />
      <Path d={d} fill={fg} />
    </Svg>
  );
}
