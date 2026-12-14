import Svg, { Circle, Path } from 'react-native-svg';
import { palette } from './theme';

/** Logo de StyleMap: pin de mapa con un destello (mismo dibujo que web/public/favicon.svg). */
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessibilityLabel="StyleMap">
      <Path d="M32 3c-12.7 0-23 10-23 22.6C9 41 32 61 32 61s23-20 23-35.4C55 13 44.7 3 32 3Z" fill={palette.accent} />
      <Path d="M32 12c1.3 7.2 4.2 10.3 11.5 11.8-7.3 1.5-10.2 4.6-11.5 11.8-1.3-7.2-4.2-10.3-11.5-11.8C27.8 22.3 30.7 19.2 32 12Z" fill="#fff" />
      <Circle cx={44} cy={12} r={3} fill="#fff" opacity={0.9} />
    </Svg>
  );
}
