import { StyleSheet, Text, View } from 'react-native';
import { QueueLoadLevel } from './api/types';
import { fonts } from './theme';

const TEXT: Record<QueueLoadLevel, string> = {
  LOW: 'disponibilidad amplia',
  MEDIUM: 'disponibilidad media',
  FULL: 'fila llena por hoy',
  CLOSED: 'no recibe turnos ahora',
};

const TONE: Record<QueueLoadLevel, { bg: string; border: string; fg: string; dot: string }> = {
  LOW: { bg: '#e6f4ec', border: '#b7dfc7', fg: '#1d5a39', dot: '#2c7a4f' },
  MEDIUM: { bg: '#fdf3dc', border: '#f0d28c', fg: '#7a5208', dot: '#d69e2e' },
  FULL: { bg: '#fde8e6', border: '#f3b9b2', fg: '#8f2318', dot: '#c53030' },
  CLOSED: { bg: '#eef1f3', border: '#d5dbe0', fg: '#4a5964', dot: '#8a99a4' },
};

/** Semáforo de la fila de hoy. El color siempre va con texto (accesibilidad). */
export function QueueLight({ load, waiting }: { load?: QueueLoadLevel | null; waiting?: number | null }) {
  if (!load) return null;
  const t = TONE[load];
  const label = `Fila de hoy: ${TEXT[load]}${waiting != null && load !== 'CLOSED' ? ` · ${waiting} en espera` : ''}`;
  return (
    <View style={[s.pill, { backgroundColor: t.bg, borderColor: t.border }]} accessible accessibilityLabel={label} testID="queue-light">
      <View style={[s.dot, { backgroundColor: t.dot }]} />
      <Text style={[s.text, { color: t.fg }]}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8, borderWidth: 1, borderRadius: 999, paddingVertical: 5, paddingHorizontal: 12 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  text: { fontFamily: fonts.semibold, fontSize: 13 },
});
