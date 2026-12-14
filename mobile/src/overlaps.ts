import { Alert } from 'react-native';
import { get } from './api/client';
import { day, hm } from './api/types';

interface Overlap {
  kind: 'APPOINTMENT' | 'QUEUE_TICKET';
  id: string;
  place: string;
  startsAt: string;
  endsAt: string;
  estimated: boolean;
}

/**
 * Antes de reservar o tomar turno: si el horario se cruza con otra cita o turno del cliente (en cualquier negocio o
 * profesional), pide reconfirmar. Solo avisa; nunca bloquea ni cancela nada. Si la consulta falla, no estorba.
 */
export async function confirmOverlaps(startsAt: string, endsAt: string, queue = false): Promise<boolean> {
  let overlaps: Overlap[] = [];
  try {
    overlaps = (await get<{ overlaps: Overlap[] }>('/me/schedule-conflicts', { startsAt, endsAt })).overlaps;
  } catch {
    return true;
  }
  if (!overlaps.length) return true;
  const lines = overlaps
    .map((o) => `• ${o.kind === 'APPOINTMENT' ? 'Cita' : 'Turno de fila'} en ${o.place}: ${day(o.startsAt)} ${hm(o.startsAt)}–${hm(o.endsAt)}${o.estimated ? ' (aprox.)' : ''}`)
    .join('\n');
  const intro = queue ? 'Hoy también tienes:' : 'Este horario se cruza con:';
  const outro = `${queue ? 'La fila no tiene hora fija y tu turno podría cruzarse. ' : ''}Te avisaremos antes para que decidas cuál priorizar. StyleMap no cancela nada: si no vas a ir a alguna, cancélala tú en Mis turnos.`;
  return new Promise((resolve) =>
    Alert.alert('Ojo: tienes un cruce de horario', `${intro}\n${lines}\n\n${outro}`, [
      { text: queue ? 'Volver' : 'Elegir otro horario', style: 'cancel', onPress: () => resolve(false) },
      { text: queue ? 'Sí, entrar a la fila' : 'Sí, reservar', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) }),
  );
}

/** Suma minutos a una hora ISO y la devuelve en UTC (el backend acepta cualquier offset). */
export function plusMinutes(iso: string, minutes: number): string {
  return new Date(new Date(iso).getTime() + minutes * 60000).toISOString();
}

/** 00:00 del día siguiente en la hora del teléfono. */
export function endOfToday(): string {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1).toISOString();
}
