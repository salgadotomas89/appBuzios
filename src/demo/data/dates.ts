// Fechas de la demo en hora de Búzios (UTC−3, sin horario de verano desde 2019). Todo 'YYYY-MM-DD'.

const BUZIOS_OFFSET_MS = 3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Fecha civil de Búzios para un instante. */
export function buziosDate(now: Date): string {
  return new Date(now.getTime() - BUZIOS_OFFSET_MS).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  const t = Date.parse(`${date}T00:00:00Z`) + days * DAY_MS;
  return new Date(t).toISOString().slice(0, 10);
}

/** Días de `from` a `to` (negativo si `to` es anterior). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

export function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

/** Ventana de venta de la demo: hoy y los 29 días siguientes. */
export const DEMO_WINDOW_DAYS = 30;

export function windowDates(today: string, days = DEMO_WINDOW_DAYS): string[] {
  return Array.from({ length: days }, (_, i) => addDays(today, i));
}
