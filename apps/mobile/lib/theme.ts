import { colors, radius, space, shadow, touchTarget, font, tileColor, tilePalette } from '@help/ui-tokens';
import type { ViewStyle } from 'react-native';

export { colors, radius, space, touchTarget, font, tileColor, tilePalette };

/** Airbnb-style surfaces: white on white, separated by a hairline border instead of a drop shadow. */
export const shadowSm: ViewStyle = { borderWidth: 1, borderColor: colors.border };
export const shadowMd: ViewStyle = {
  shadowColor: shadow.md.color, shadowOpacity: shadow.md.opacity, shadowRadius: shadow.md.radius,
  shadowOffset: { width: 0, height: shadow.md.offsetY }, elevation: 6,
};

export const avatarPalette = tilePalette.map((t) => ({ bg: t.bg, fg: t.fg }));
