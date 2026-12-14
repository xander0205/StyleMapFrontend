/**
 * Tema "Bruma azul" (logo del destello), el mismo de la web (web/src/styles.css). Cambiar un valor aquí y allá mantiene
 * la app y la web iguales. Una sola tipografía: Figtree. Contraste: blanco sobre tinta 16:1, sobre petróleo 5,9:1.
 */
export const palette = {
  ink: '#10202A',
  ink2: '#566771',
  faint: '#8B99A2',
  sky: '#EEF3F8',
  paper: '#FFFFFF',
  surfaceSoft: '#F1F6F9',
  mist: '#DFE8EE',
  mistStrong: '#C6D3DB',
  primary: '#10202A',
  accent: '#1F6F78',
  accentDark: '#175961',
  water: '#9FD3CF',
  haze: '#DCF0F1',
  ok: '#2C7A4F',
  okSoft: '#E0F1E6',
  okLine: '#B8DCC5',
  star: '#C4891C',
  danger: '#B8392A',
} as const;

/** Familias cargadas en app/_layout.tsx con expo-font (en Android el peso va en el nombre, no en fontWeight). */
export const fonts = {
  regular: 'Figtree_400Regular',
  medium: 'Figtree_500Medium',
  semibold: 'Figtree_600SemiBold',
  bold: 'Figtree_700Bold',
  display: 'Figtree_800ExtraBold',
  italic: 'Figtree_600SemiBold_Italic',
} as const;

export const radius = { control: 14, card: 24, pill: 999 } as const;

export const shadow = {
  shadowColor: '#10202A',
  shadowOpacity: 0.1,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 10 },
  elevation: 3,
} as const;
