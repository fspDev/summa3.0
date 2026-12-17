// Reglas de horario para Control X

/**
 * Viáticos fijos por día trabajado en Control X: 1.5 hs.
 * No se muestran como línea aparte: se suman dentro de una tarea del día
 * (la que tiene `viaticoMinutes`), así el total del día ya los incluye.
 */
export const VIATICO_MINUTES = 90;

/** true si alguna tarea del día ya lleva los viáticos sumados */
export const dayHasViatico = (tasks: { viaticoMinutes?: number }[] = []): boolean =>
  tasks.some(t => (t.viaticoMinutes ?? 0) > 0);

interface ViaticoTask { category: string; minutes: number; profit: number; viaticoMinutes?: number }

/**
 * Si el día todavía no tiene viáticos, los suma a una tarea de Control X con horas:
 * la del índice `preferIdx` (la recién cargada) o, si es null, la primera que haya.
 * `rate` es la tarifa por hora de Control X de ese mes.
 */
export function assignViatico<T extends ViaticoTask>(list: T[], preferIdx: number | null, rate: number): T[] {
  if (dayHasViatico(list)) return list;
  const idx = preferIdx ?? list.findIndex(t => t.category === 'Control X' && t.minutes > 0);
  const t = list[idx];
  if (!t || t.category !== 'Control X' || t.minutes <= 0) return list;
  const minutes = t.minutes + VIATICO_MINUTES;
  const out = [...list];
  out[idx] = { ...t, minutes, viaticoMinutes: VIATICO_MINUTES, profit: (minutes / 60) * rate };
  return out;
}

/**
 * Redondea minutos trabajados a la media hora más cercana; 15 min exactos suben.
 * 4:20 → 4:30 (4.5 hs) · 4:14 → 4:00 · 4:15 → 4:30
 */
export const roundToHalfHour = (minutes: number): number =>
  Math.max(0, Math.floor(minutes / 30 + 0.5) * 30);

/** Minutos entre dos horas "HH:mm" del mismo día (0 si la salida no es posterior) */
export const minutesBetween = (start: string, end: string): number => {
  if (!start || !end) return 0;
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  const mins = (eh * 60 + em) - (sh * 60 + sm);
  return mins > 0 ? mins : 0;
};

/** 260 → "4:20" */
export const formatHM = (minutes: number): string => {
  const m = Math.max(0, Math.round(minutes));
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
};

/** Fecha local "YYYY-MM-DD" (sin desfase de zona horaria) */
export const localDateStr = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Hora local "HH:mm" */
export const hhmm = (d: Date): string =>
  `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
