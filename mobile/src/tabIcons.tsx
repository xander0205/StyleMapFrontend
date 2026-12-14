import Svg, { Circle, Path, Rect } from 'react-native-svg';

/**
 * Íconos del menú inferior, dibujados con trazo (sin dependencias nuevas: react-native-svg ya está en el proyecto).
 * Siempre van con su texto; el ícono es decorativo para los lectores de pantalla.
 */
export type TabIconName = 'explore' | 'bookings' | 'alerts' | 'pro' | 'account';

export function TabIcon({ name, color, size = 22 }: { name: TabIconName; color: string; size?: number }) {
  const p = { stroke: color, strokeWidth: 1.9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false} importantForAccessibility="no">
      {name === 'explore' && (
        <>
          <Circle cx={12} cy={12} r={9} {...p} />
          <Path d="M15.5 8.5l-2 5-5 2 2-5 5-2z" {...p} />
        </>
      )}
      {name === 'bookings' && (
        <>
          <Rect x={3.5} y={5} width={17} height={15} rx={2.5} {...p} />
          <Path d="M8 3v4M16 3v4M3.5 10h17M8.5 14.5l2 2 4-4" {...p} />
        </>
      )}
      {name === 'alerts' && (
        <>
          <Path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15L6 16z" {...p} />
          <Path d="M10 20.5a2 2 0 004 0" {...p} />
        </>
      )}
      {name === 'pro' && (
        <>
          <Circle cx={6.5} cy={7} r={2.5} {...p} />
          <Circle cx={6.5} cy={17} r={2.5} {...p} />
          <Path d="M8.6 8.4L20 17M8.6 15.6L20 7" {...p} />
        </>
      )}
      {name === 'account' && (
        <>
          <Circle cx={12} cy={8.5} r={3.8} {...p} />
          <Path d="M4.5 20c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" {...p} />
        </>
      )}
    </Svg>
  );
}
