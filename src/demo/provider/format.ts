// Formatos brasileños del panel: «R$ 1.234,56», miles con punto, porcentajes con coma.
import { brlFromCents } from '../../utils/format';

export const brl = brlFromCents;

export function int(value: number): string {
  return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Puntos básicos a porcentaje legible: 1200 → «12 %», 1234 → «12,34 %». */
export function pct(bps: number): string {
  const fixed = (bps / 100).toFixed(2).replace(/\.?0+$/, '');
  return `${fixed.replace('.', ',')} %`;
}

/** Número decimal con coma y una cifra: 2.25 → «2,3». */
export function dec(value: number): string {
  return value.toFixed(1).replace('.', ',');
}

/** Texto en reales escrito por el usuario («140», «1.234,56», «99.9») a centavos; NaN si no es válido. */
export function parseReais(text: string): number {
  const clean = text.replace(/[R$\s]/g, '');
  if (!clean) return NaN;
  const thousandsOnly = /^\d{1,3}(\.\d{3})+$/.test(clean);
  const normalized = clean.includes(',') || thousandsOnly ? clean.replace(/\./g, '').replace(',', '.') : clean;
  if (!/^\d+(\.\d{0,2})?$/.test(normalized)) return NaN;
  return Math.round(Number(normalized) * 100);
}

export function hourLabel(hour: number): string {
  return `${String(hour).padStart(2, '0')}h`;
}
