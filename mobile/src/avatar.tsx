import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { API_URL } from './api/client';
import { fonts } from './theme';

const TONES = ['#1F6F78', '#10202A', '#175961', '#2C7A4F', '#566771'];

/**
 * Logo del negocio (kind="logo", esquinas redondeadas) o foto del profesional (circular). Sin imagen, o si no carga,
 * muestra las iniciales sobre un color estable. Las rutas de la API llegan relativas (/api/v1/public/media/...).
 */
export function Avatar({ src, name, size = 48, kind = 'photo' }: {
  src?: string | null; name: string; size?: number; kind?: 'logo' | 'photo';
}) {
  const [failed, setFailed] = useState(false);
  const radius = kind === 'logo' ? size * 0.28 : size / 2;
  const box = { width: size, height: size, borderRadius: radius, overflow: 'hidden' as const, backgroundColor: '#fff' };
  if (src && !failed) {
    return (
      <View style={box} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Image source={{ uri: src.startsWith('http') ? src : API_URL + src }} style={{ width: size, height: size }}
          resizeMode={kind === 'logo' ? 'contain' : 'cover'} onError={() => setFailed(true)} />
      </View>
    );
  }
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '·';
  return (
    <View style={[box, { backgroundColor: TONES[h % TONES.length], alignItems: 'center', justifyContent: 'center' }]}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Text style={{ color: '#fff', fontFamily: fonts.display, fontSize: size * 0.38 }}>{initials}</Text>
    </View>
  );
}
