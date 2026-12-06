// Ayudas de precio y formato para las pantallas del turista. Todo el cálculo de dinero lo hace el almacén
// (store.quote); aquí solo se eligen entradas por defecto y se formatea.
import { useEffect, useState } from 'react';
import { brlFromCents } from '../../utils/format';
import type { DemoQuote, DemoStore, QuoteInput } from '../storeContract';
import type { DemoLanguage, DemoOffer, DemoPaymentMethod } from '../types';
import { useDemoStore } from '../useDemoStore';

export const PAYMENT_METHODS: DemoPaymentMethod[] = ['pix', 'debit', 'credit', 'credit_3x', 'credit_6x'];
export const INSTALLMENTS: Partial<Record<DemoPaymentMethod, number>> = { credit_3x: 3, credit_6x: 6 };

/** R$ 1.234,56 */
export const money = (cents: number) => brlFromCents(cents);

/** Almacén + revisión: la revisión cambia con cada notificación para recalcular memos dependientes. */
export function useTouristStore(): { store: DemoStore; revision: number } {
  const store = useDemoStore();
  const [revision, setRevision] = useState(0);
  useEffect(() => store.subscribe(() => setRevision(r => r + 1)), [store]);
  return { store, revision };
}

export function openDates(offer: DemoOffer): string[] {
  return Object.keys(offer.freeUnitsByDate ?? {}).sort();
}

export function firstOpenDate(offer: DemoOffer): string | undefined {
  return openDates(offer).find(d => (offer.freeUnitsByDate?.[d] ?? 0) > 0);
}

export function firstVariantInStock(offer: DemoOffer): string | undefined {
  return offer.variants?.find(v => v.stock > 0)?.id;
}

export function isAvailable(offer: DemoOffer): boolean {
  return offer.priceMode === 'product' ? Boolean(firstVariantInStock(offer)) : Boolean(firstOpenDate(offer));
}

/** ¿Queda cupo de Flow Agora (última hora) a precio promocional? */
export function lastMinuteActive(offer: DemoOffer): boolean {
  return offer.promotion?.kind === 'last_minute' && (offer.promotion.remainingUnits ?? 0) > 0;
}

/**
 * Unidades reales que quedan: cupo de la promoción de última hora mientras dure; agotada esa promoción, el cupo de
 * la primera fecha abierta / stock (la oferta sigue a precio normal).
 */
export function realUnitsLeft(offer: DemoOffer): number {
  if (lastMinuteActive(offer)) return offer.promotion?.remainingUnits ?? 0;
  if (offer.priceMode === 'product') return (offer.variants ?? []).reduce((s, v) => s + v.stock, 0);
  const date = firstOpenDate(offer);
  return date ? offer.freeUnitsByDate?.[date] ?? 0 : 0;
}

export function defaultQuoteInput(offer: DemoOffer, method: DemoPaymentMethod = 'pix'): QuoteInput {
  return offer.priceMode === 'product'
    ? { offerId: offer.id, quantity: 1, variantId: firstVariantInStock(offer) ?? offer.variants?.[0]?.id, method }
    : {
        offerId: offer.id,
        quantity: 1,
        nights: offer.priceMode === 'night' ? 1 : undefined,
        serviceDate: firstOpenDate(offer) ?? openDates(offer)[0],
        method,
      };
}

export function safeQuote(store: DemoStore, input: QuoteInput): DemoQuote | undefined {
  try {
    return store.quote(input);
  } catch {
    return undefined;
  }
}

/** Precio final «a partir de» (total con cargos, pagando con Pix, 1 unidad / 1 noche). */
export function fromPrice(store: DemoStore, offer: DemoOffer): DemoQuote | undefined {
  return safeQuote(store, defaultQuoteInput(offer));
}

/** Tachado honesto: solo con precio de referencia acreditado y si de verdad es mayor que lo que se paga. */
export function creditedReference(offer: DemoOffer, quote?: DemoQuote): number | undefined {
  if (offer.referencePriceCents == null || !quote?.referenceTotalCents) return undefined;
  return quote.referenceTotalCents > quote.totalCents ? quote.referenceTotalCents : undefined;
}

/** Reparte un total en n cuotas que suman EXACTAMENTE el total: las primeras llevan el centavo sobrante. */
export function splitInstallments(totalCents: number, n: number): number[] {
  const count = Math.max(1, Math.floor(n));
  const base = Math.floor(totalCents / count);
  const extra = totalCents - base * count;
  return Array.from({ length: count }, (_, i) => base + (i < extra ? 1 : 0));
}

/** «6x de R$ 10,00 (total R$ 60,00)» o, si no divide exacto, «2x de R$ 10,01 + 4x de R$ 10,00 (total R$ 60,02)». */
export function installmentsLabel(totalCents: number, n: number): string {
  const parts = splitInstallments(totalCents, n);
  const high = parts[0];
  const low = parts[parts.length - 1];
  if (high === low) return `${parts.length}x de ${money(high)} (total ${money(totalCents)})`;
  const highCount = parts.filter(v => v === high).length;
  return `${highCount}x de ${money(high)} + ${parts.length - highCount}x de ${money(low)} (total ${money(totalCents)})`;
}

/** 'YYYY-MM-DD' → 'DD/MM'. */
export function dayMonth(iso: string): string {
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
}

const pctText = (bps: number | undefined, language: DemoLanguage) => {
  const value = String((bps ?? 0) / 100).replace('.', ',');
  return language === 'es' ? `${value} %` : `${value}%`;
};

export type PromoInfo =
  /** La cotización mostrada lleva el descuento: etiqueta de promoción y «tarifa promocional». */
  | { state: 'applied'; label: string }
  /** Hay promoción pero no aplica a esta selección: se muestra SOLO la condición, sin decir que el precio es promocional. */
  | { state: 'condition'; label: string }
  | { state: 'none' };

/**
 * Qué decir de la promoción de una oferta para una cotización concreta. Regla honesta: «tarifa promocional» y la
 * etiqueta de promoción solo si el precio mostrado tiene descuento; si no, la condición para obtenerlo.
 */
export function promoInfo(offer: DemoOffer, quote: DemoQuote | undefined, today: string, language: DemoLanguage): PromoInfo {
  const promo = offer.promotion;
  if (!promo || promo.endsOn < today) return { state: 'none' };
  if (quote?.promotionLabel) return { state: 'applied', label: promo.label[language] };
  const es = language === 'es';
  const pct = pctText(promo.valueBps, language);
  switch (promo.kind) {
    case 'last_minute':
      // Agotado el cupo de última hora, la oferta sigue a precio normal: no se anuncia nada.
      if ((promo.remainingUnits ?? 0) <= 0) return { state: 'none' };
      return { state: 'condition', label: es ? `−${pct} solo hoy y mañana` : `−${pct} só hoje e amanhã` };
    case 'early_booking': {
      const n = promo.minDaysAhead ?? 14;
      return {
        state: 'condition',
        label: es ? `−${pct} reservando con ${n} días de antelación` : `−${pct} reservando com ${n} dias de antecedência`,
      };
    }
    case 'two_for_one':
      return { state: 'condition', label: es ? 'Lleva 2 paga 1 a partir de 2 unidades' : 'Leve 2 pague 1 a partir de 2 unidades' };
    case 'season':
    case 'percent':
    case 'fixed': {
      const amount = promo.kind === 'fixed' ? `−${money(promo.valueCents ?? 0)}` : `−${pct}`;
      if (promo.startsOn > today) {
        return { state: 'condition', label: es ? `${amount} a partir del ${dayMonth(promo.startsOn)}` : `${amount} a partir de ${dayMonth(promo.startsOn)}` };
      }
      return {
        state: 'condition',
        label: es
          ? `${amount} del ${dayMonth(promo.startsOn)} al ${dayMonth(promo.endsOn)}`
          : `${amount} de ${dayMonth(promo.startsOn)} a ${dayMonth(promo.endsOn)}`,
      };
    }
  }
  return { state: 'none' };
}

const WEEKDAYS: Record<DemoLanguage, string[]> = {
  pt: ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'],
  es: ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'],
};
const MONTHS: Record<DemoLanguage, string[]> = {
  pt: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
  es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
};

/** 'YYYY-MM-DD' → { weekday: 'sáb', day: '20', month: 'dez' } sin depender de la zona horaria del teléfono. */
export function dateParts(iso: string, language: DemoLanguage) {
  const [y, m, d] = iso.split('-').map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { weekday: WEEKDAYS[language][weekday], day: String(d), month: MONTHS[language][m - 1] };
}

export function shortDate(iso: string, language: DemoLanguage): string {
  const p = dateParts(iso, language);
  return `${p.weekday} ${p.day} ${p.month}`;
}

export function initials(name: string): string {
  const words = name.replace(/\bDemo\b/gi, '').split(/\s+/).filter(Boolean);
  return (words.slice(0, 2).map(w => w[0]).join('') || name.slice(0, 2)).toUpperCase();
}

/** Enlace de ejemplo, claramente ficticio (dominio reservado .example). */
export function demoLink(kind: 'offer' | 'post', id: string): string {
  return `https://buziosflow.example/demo/${kind === 'offer' ? 'o' : 'p'}/${encodeURIComponent(id)}`;
}
