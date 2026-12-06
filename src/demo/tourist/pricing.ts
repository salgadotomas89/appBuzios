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

/** Unidades reales que quedan: cupo de la promoción de última hora o cupo de la primera fecha abierta / stock. */
export function realUnitsLeft(offer: DemoOffer): number {
  if (offer.promotion?.remainingUnits != null) return offer.promotion.remainingUnits;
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
