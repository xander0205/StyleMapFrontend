import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { get } from './api/client';
import { City } from './api/types';
import { fonts, palette, radius } from './theme';

/**
 * Ciudad con autocompletar: al escribir "cart" sugiere "Cartagena, Bolívar". Elegir una opción llama a onSelect;
 * la ✕ la quita (onSelect(null)).
 */
export function CityPicker({ selected, onSelect }: { selected: City | null; onSelect: (c: City | null) => void }) {
  const [text, setText] = useState(selected?.label ?? '');
  const [options, setOptions] = useState<City[]>([]);
  const [open, setOpen] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    if (!open) return;
    const mine = ++seq.current;
    const t = setTimeout(() => {
      get<City[]>('/public/cities', { q: text.trim(), limit: '6' })
        .then((list) => { if (mine === seq.current) setOptions(list); })
        .catch(() => { if (mine === seq.current) setOptions([]); });
    }, 200);
    return () => clearTimeout(t);
  }, [text, open]);

  const pick = (c: City) => {
    setText(c.label);
    setOpen(false);
    onSelect(c);
  };

  return (
    <View style={st.wrap}>
      <Text style={st.label}>Ciudad</Text>
      <View>
        <TextInput style={st.input} value={text} placeholder="Escribe tu ciudad, ej. Cartagena" placeholderTextColor={palette.faint}
          accessibilityLabel="Ciudad" autoCorrect={false}
          onFocus={() => setOpen(true)}
          onChangeText={(v) => { setText(v); setOpen(true); if (selected) onSelect(null); }} />
        {(text.length > 0 || selected) && (
          <Pressable style={st.clear} accessibilityRole="button" accessibilityLabel="Quitar ciudad" hitSlop={10}
            onPress={() => { setText(''); setOptions([]); setOpen(false); onSelect(null); }}>
            <Text style={st.clearText}>✕</Text>
          </Pressable>
        )}
      </View>
      {open && options.length > 0 && (
        <View style={st.list} accessibilityRole="list">
          {options.map((c) => (
            <Pressable key={c.id} onPress={() => pick(c)} accessibilityRole="button" accessibilityLabel={c.label}
              style={({ pressed }) => [st.option, pressed && st.optionPressed]}>
              <Text style={st.optionText}>
                <Text style={st.name}>{c.name}</Text>
                {c.label !== c.name && <Text style={st.dep}>, {c.label.substring(c.name.length + 2)}</Text>}
              </Text>
              {c.branchCount > 0 && <Text style={st.count}>{c.branchCount} sede{c.branchCount === 1 ? '' : 's'}</Text>}
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { gap: 6 },
  label: { fontFamily: fonts.semibold, color: palette.ink },
  input: {
    borderWidth: 1, borderColor: palette.mistStrong, borderRadius: radius.control, paddingHorizontal: 14, paddingVertical: 12,
    paddingRight: 40, fontSize: 16, color: palette.ink, backgroundColor: palette.paper, fontFamily: fonts.regular,
  },
  clear: { position: 'absolute', right: 12, top: 0, bottom: 0, justifyContent: 'center' },
  clearText: { color: palette.ink2, fontSize: 16 },
  list: { backgroundColor: palette.paper, borderRadius: 16, borderWidth: 1, borderColor: palette.mist, padding: 4 },
  option: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 12, borderRadius: 12 },
  optionPressed: { backgroundColor: palette.haze },
  optionText: { color: palette.ink, fontSize: 15, flexShrink: 1 },
  name: { fontFamily: fonts.bold },
  dep: { fontFamily: fonts.regular, color: palette.ink2 },
  count: { fontFamily: fonts.bold, fontSize: 12, color: palette.accentDark },
});
