import { ScrollView, StyleSheet, Text, Pressable } from 'react-native';
import { CalendarDay, hm } from './api/types';
import { colors, P, Row, Chip } from './ui';
import { fonts, palette } from './theme';

const WEEK = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

/** Días con cupo (desplazable). Los días sin cupo se ven pero no se pueden elegir. */
export function DayPicker({ days, selected, onPick }: { days: CalendarDay[]; selected: string | null; onPick: (d: string) => void }) {
  if (!days.some((d) => d.slotCount > 0)) return <P>No hay días con cupo en las próximas semanas.</P>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
      {days.map((d) => {
        const date = new Date(d.date + 'T12:00:00Z');
        const on = d.date === selected;
        return (
          <Pressable key={d.date} disabled={!d.slotCount} onPress={() => onPick(d.date)} accessibilityRole="button"
            accessibilityState={{ selected: on, disabled: !d.slotCount }}
            accessibilityLabel={`${d.date}, ${d.slotCount} horarios libres`}
            style={[st.day, on && st.dayOn, !d.slotCount && st.dayOff]}>
            <Text style={[st.dayTop, on && st.on]}>{WEEK[date.getUTCDay()]}</Text>
            <Text style={[st.dayNum, on && st.on]}>{date.getUTCDate()}</Text>
            <Text style={[st.dayCount, on && st.on]}>{d.slotCount ? `${d.slotCount} libres` : '—'}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function SlotPicker({ slots, selected, onPick }: { slots: string[]; selected: string | null; onPick: (s: string) => void }) {
  if (!slots.length) return <P>No hay horarios ese día.</P>;
  return (
    <Row>
      {slots.map((s) => <Chip key={s} label={hm(s)} selected={s === selected} onPress={() => onPick(s)} />)}
    </Row>
  );
}

const st = StyleSheet.create({
  day: { width: 64, borderWidth: 1, borderColor: palette.okLine, borderRadius: 16, padding: 8, alignItems: 'center', backgroundColor: palette.okSoft },
  dayOn: { backgroundColor: palette.ink, borderColor: palette.ink },
  dayOff: { backgroundColor: palette.surfaceSoft, borderColor: palette.mist, opacity: 0.5 },
  dayTop: { fontSize: 11, color: palette.ink2, fontFamily: fonts.bold, textTransform: 'uppercase' },
  dayNum: { fontSize: 20, fontFamily: fonts.bold, color: palette.ink },
  dayCount: { fontSize: 11, color: palette.ink2, fontFamily: fonts.medium },
  on: { color: '#fff' },
});
