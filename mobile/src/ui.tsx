import { ReactNode } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';

import { fonts, palette, radius, shadow } from './theme';
import { Logo } from './logo';
import { PilotBanner } from './legal';

/** Alias usados por las pantallas; los valores vienen del tema "Bruma azul" (src/theme.ts). */
export const colors = {
  ink: palette.ink, muted: palette.ink2, line: palette.mist, accent: palette.accent, ok: palette.ok,
  error: palette.danger, soft: palette.surfaceSoft,
};

export function Screen({ title, children, onBack, brand }: { title: string; children: ReactNode; onBack?: () => void; brand?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={s.scroll} contentContainerStyle={[s.screen, { paddingTop: insets.top + 12 }]} keyboardShouldPersistTaps="handled">
      <View style={s.header}>
        {brand && (
          <View style={s.brand}>
            <Logo size={30} />
            <Text style={s.brandText}>StyleMap</Text>
          </View>
        )}
        {onBack && (
          <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Volver" hitSlop={12}>
            <Text style={s.back}>‹ Volver</Text>
          </Pressable>
        )}
        {title ? <Text style={s.title} accessibilityRole="header">{title}</Text> : null}
      </View>
      <PilotBanner />
      {children}
    </ScrollView>
  );
}

export function Button({ label, onPress, disabled, kind = 'primary', testID }: {
  label: string; onPress: () => void; disabled?: boolean; kind?: 'primary' | 'secondary'; testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={[s.button, kind === 'secondary' && s.buttonSecondary, disabled && s.disabled]}
    >
      <Text style={[s.buttonText, kind === 'secondary' && s.buttonTextSecondary]}>{label}</Text>
    </Pressable>
  );
}

export function Field(props: TextInputProps & { label: string }) {
  const { label, ...rest } = props;
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <TextInput style={s.input} placeholderTextColor={palette.faint} accessibilityLabel={label} {...rest} />
    </View>
  );
}

export function Card({ children, onPress, selected }: { children: ReactNode; onPress?: () => void; selected?: boolean }) {
  const body = <View style={[s.card, selected && s.cardSelected]}>{children}</View>;
  return onPress ? <Pressable onPress={onPress} accessibilityRole="button">{body}</Pressable> : body;
}

export function Chip({ label, selected, onPress, disabled }: { label: string; selected?: boolean; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      style={[s.chip, selected && s.chipSelected, disabled && s.disabled]}>
      <Text style={[s.chipText, selected && s.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

/** Paginador: « Anterior · Página n de m · Siguiente ». No se muestra si todo cabe en una página. */
export function Pager({ total, page, onPage, size = 5 }: { total: number; page: number; onPage: (p: number) => void; size?: number }) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (total <= 0) return null;
  return (
    <View style={[s.row, { alignItems: 'center' }]}>
      <Chip label="← Anterior" disabled={page === 0} onPress={() => onPage(page - 1)} />
      <Text style={s.p} accessibilityLiveRegion="polite">Página {page + 1} de {pages}</Text>
      <Chip label="Siguiente →" disabled={page + 1 >= pages} onPress={() => onPage(page + 1)} />
    </View>
  );
}

export function Row({ children }: { children: ReactNode }) {
  return <View style={s.row}>{children}</View>;
}

export const H2 = ({ children }: { children: ReactNode }) => <Text style={s.h2} accessibilityRole="header">{children}</Text>;
export const P = ({ children, muted }: { children: ReactNode; muted?: boolean }) => <Text style={[s.p, muted && s.muted]}>{children}</Text>;
export const Strong = ({ children }: { children: ReactNode }) => <Text style={s.strong}>{children}</Text>;
export const ErrorText = ({ text }: { text: string | null }) =>
  text ? <Text style={s.error} accessibilityRole="alert">{text}</Text> : null;
export const OkText = ({ text }: { text: string | null }) => (text ? <Text style={s.ok}>{text}</Text> : null);
export const Loading = () => <ActivityIndicator style={{ marginVertical: 16 }} accessibilityLabel="Cargando" />;

const s = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: palette.sky },
  // Espacio inferior para la barra de pestañas flotante.
  screen: { padding: 20, gap: 12, paddingBottom: 120 },
  header: { gap: 6, marginBottom: 6 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  brandText: { fontFamily: fonts.display, fontSize: 20, color: palette.ink, letterSpacing: -0.5 },
  back: { color: palette.ink2, fontFamily: fonts.semibold, fontSize: 15 },
  title: { fontSize: 32, fontFamily: fonts.display, color: palette.ink, letterSpacing: -0.8 },
  h2: { fontSize: 12, fontFamily: fonts.bold, color: palette.ink2, marginTop: 10, textTransform: 'uppercase', letterSpacing: 1 },
  p: { fontSize: 15, color: palette.ink, lineHeight: 22, fontFamily: fonts.regular },
  muted: { color: palette.ink2 },
  strong: { fontFamily: fonts.bold, color: palette.ink },
  button: {
    backgroundColor: palette.primary, paddingHorizontal: 20, paddingVertical: 14, borderRadius: radius.pill, alignItems: 'center',
    shadowColor: palette.primary, shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 2,
  },
  buttonSecondary: { backgroundColor: palette.paper, borderWidth: 1.5, borderColor: palette.mistStrong, shadowOpacity: 0, elevation: 0 },
  buttonText: { color: '#fff', fontFamily: fonts.bold, fontSize: 15 },
  buttonTextSecondary: { color: palette.ink },
  disabled: { opacity: 0.45 },
  field: { gap: 6 },
  label: { fontFamily: fonts.semibold, color: palette.ink },
  input: {
    borderWidth: 1, borderColor: palette.mistStrong, borderRadius: radius.control, paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 16, color: palette.ink, backgroundColor: palette.paper, fontFamily: fonts.regular,
  },
  card: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)', borderRadius: radius.card, padding: 16, gap: 6, backgroundColor: palette.paper, ...shadow },
  cardSelected: { borderColor: palette.accent, borderWidth: 1.5, backgroundColor: '#F4FBFB' },
  chip: {
    borderWidth: 1, borderColor: palette.mist, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 9,
    marginRight: 8, marginBottom: 8, backgroundColor: palette.paper,
  },
  chipSelected: { backgroundColor: palette.ink, borderColor: palette.ink },
  chipText: { color: palette.ink, fontFamily: fonts.semibold },
  chipTextSelected: { color: '#fff' },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  error: { color: palette.danger, fontFamily: fonts.semibold },
  ok: { color: palette.ok, fontFamily: fonts.semibold },
});
