// Implementación EN MEMORIA de DemoStore (storeContract.ts) para la variante «Búzios Flow DEMO». Ninguna llamada de
// red, ningún pago real: todo vive en este objeto y se pierde al cerrar la app (o con reset()).

import {
  DemoError,
  type CatalogFilter,
  type CeoOverview,
  type DemoQuote,
  type DemoStore,
  type FinancialPolicy,
  type QuoteInput,
} from './storeContract';
import type {
  DemoCategory,
  DemoEstablishment,
  DemoOffer,
  DemoOrder,
  DemoPlan,
  DemoPlanId,
  DemoPost,
  DemoPriceMode,
  DemoRegistration,
  DemoRole,
  DemoStats,
} from './types';
import { DEFAULT_POLICY, computeBreakdown, validatePolicy } from '../lib/financialEngine';
import { DEMO_CATEGORIES } from './data/categories';
import { DEMO_ESTABLISHMENTS } from './data/establishments';
import { buildOffers, buildSampleOffer } from './data/offers';
import { DEMO_PLANS } from './data/plans';
import { buildPosts } from './data/posts';
import { buildCeoOverview, buildStats } from './data/stats';
import { addDays, buziosDate, daysBetween, isIsoDate, windowDates } from './data/dates';
import { createRandom, seedFrom } from './data/random';

const MAX_QUANTITY = 20;
const MAX_NIGHTS = 14;
const DEFAULT_EARLY_DAYS = 14;
const DEFAULT_ESTABLISHMENT = 'est-escuna-sol';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin 0/O ni 1/I para leerlo en voz alta

const PLAN_IDS: DemoPlanId[] = ['basico', 'social', 'premium', 'elite'];

/** Texto sin acentos ni mayúsculas para la búsqueda. */
export function normalizeText(text: string): string {
  const base = typeof text.normalize === 'function' ? text.normalize('NFD') : text;
  return base
    .replace(/[̀-ͯ]/g, '')
    .replace(/[áàâãä]/g, 'a')
    .replace(/[éèêë]/g, 'e')
    .replace(/[íìîï]/g, 'i')
    .replace(/[óòôõö]/g, 'o')
    .replace(/[úùûü]/g, 'u')
    .replace(/ç/g, 'c')
    .replace(/ñ/g, 'n')
    .toLowerCase();
}

const rhu = (a: number, b: number) => Math.floor((2 * a + b) / (2 * b));

function clonePolicy(policy: FinancialPolicy): FinancialPolicy {
  const processing = {} as FinancialPolicy['processing'];
  for (const key of Object.keys(policy.processing) as (keyof FinancialPolicy['processing'])[]) {
    processing[key] = { ...policy.processing[key] };
  }
  return { ...policy, processing };
}

/** Precio calculado de una solicitud (antes del motor financiero). */
type Pricing = {
  offer: DemoOffer;
  dates: string[]; // noches o fecha del servicio; vacío en productos
  quantity: number;
  nights?: number;
  variantId?: string;
  listSubtotalCents: number;
  subtotalCents: number;
  promotionApplied: boolean;
  /** Unidades vendidas al precio de Flow Agora (descuentan remainingUnits). */
  lastMinuteUnits: number;
};

/** `now`: instante fijo o reloj (pruebas). Por defecto, la hora del teléfono. */
export function createDemoStore(now?: Date | (() => Date)): DemoStore {
  const clock = () => (typeof now === 'function' ? now() : now ? new Date(now.getTime()) : new Date());
  const listeners = new Set<() => void>();

  // Estado (lo rellena initState).
  let today = '';
  let sessionStart = new Date();
  let categories: DemoCategory[] = [];
  let establishments: DemoEstablishment[] = [];
  let offers: DemoOffer[] = [];
  let posts: DemoPost[] = [];
  let plans: DemoPlan[] = [];
  let orders: DemoOrder[] = [];
  let savingsByOrder = new Map<string, number>();
  let lastMinuteByOrder = new Map<string, number>();
  let likes = new Set<string>();
  let favorites = new Set<string>();
  let follows = new Set<string>();
  let policy: FinancialPolicy = clonePolicy(DEFAULT_POLICY);
  let role: DemoRole = 'turista';
  let currentEstablishment = DEFAULT_ESTABLISHMENT;
  let sequence = 0;
  let codeRandom = createRandom(1);

  function initState() {
    sessionStart = clock();
    today = buziosDate(sessionStart);
    categories = DEMO_CATEGORIES.map(c => ({ ...c }));
    establishments = DEMO_ESTABLISHMENTS.map(e => ({ ...e }));
    offers = buildOffers(today);
    posts = buildPosts(sessionStart);
    plans = DEMO_PLANS.map(p => ({ ...p }));
    orders = [];
    savingsByOrder = new Map();
    lastMinuteByOrder = new Map();
    likes = new Set();
    favorites = new Set();
    follows = new Set();
    policy = clonePolicy(DEFAULT_POLICY);
    role = 'turista';
    currentEstablishment = DEFAULT_ESTABLISHMENT;
    sequence = 0;
    codeRandom = createRandom(seedFrom(`codes:${today}`));
  }

  function emit() {
    for (const listener of Array.from(listeners)) {
      listener();
    }
  }

  /**
   * Cambio de día en Búzios con la app abierta (o en segundo plano): mueve «hoy» y la ventana de 30 días sin borrar
   * pedidos, favoritos ni altas. Las fechas pasadas salen del calendario, las nuevas entran con el cupo del catálogo
   * y las promociones (relativas a «hoy») se recalculan; Flow Agora empieza el día con su cupo nuevo.
   */
  function rollDay(): boolean {
    const next = buziosDate(clock());
    if (next <= today) {
      return false;
    }
    const fresh = new Map(buildOffers(next).map(o => [o.id, o]));
    const window = windowDates(next);
    offers = offers.map(old => {
      const base = fresh.get(old.id);
      const moved: DemoOffer = { ...old };
      if (old.freeUnitsByDate) {
        const free: Record<string, number> = {};
        for (const date of window) {
          free[date] = old.freeUnitsByDate[date] ?? base?.freeUnitsByDate?.[date] ?? (old.priceMode === 'night' ? 3 : 10);
        }
        moved.freeUnitsByDate = free;
      }
      if (base?.promotion) {
        moved.promotion = base.promotion;
      }
      return moved;
    });
    // Las unidades de Flow Agora vendidas ayer no vuelven a la promoción de hoy si se cancela el pedido.
    lastMinuteByOrder = new Map();
    today = next;
    emit();
    return true;
  }

  const categoryOf = (id: string) => categories.find(c => c.id === id);
  const findOffer = (id: string) => offers.find(o => o.id === id);
  const replaceOffer = (next: DemoOffer) => {
    offers = offers.map(o => (o.id === next.id ? next : o));
  };

  /** ¿La promoción vale para esta fecha (de servicio, o de hoy en productos)? */
  function promotionAppliesOn(offer: DemoOffer, date: string): boolean {
    const promo = offer.promotion;
    if (!promo || date < promo.startsOn || date > promo.endsOn) {
      return false;
    }
    if (promo.kind === 'early_booking') {
      return daysBetween(today, date) >= (promo.minDaysAhead ?? DEFAULT_EARLY_DAYS);
    }
    if (promo.kind === 'last_minute') {
      return (promo.remainingUnits ?? 0) > 0;
    }
    return true;
  }

  /** Descuento de una línea (una noche/fecha) con `units` unidades a precio `unit`. */
  function lineDiscount(offer: DemoOffer, unit: number, units: number): { cents: number; lastMinuteUnits: number } {
    const promo = offer.promotion;
    if (!promo) {
      return { cents: 0, lastMinuteUnits: 0 };
    }
    switch (promo.kind) {
      case 'percent':
      case 'season':
      case 'early_booking':
        return { cents: rhu(unit * units * (promo.valueBps ?? 0), 10_000), lastMinuteUnits: 0 };
      case 'last_minute': {
        const discounted = Math.min(units, promo.remainingUnits ?? 0);
        return { cents: rhu(unit * discounted * (promo.valueBps ?? 0), 10_000), lastMinuteUnits: discounted };
      }
      case 'fixed':
        return { cents: Math.min(promo.valueCents ?? 0, unit) * units, lastMinuteUnits: 0 };
      case 'two_for_one':
        return { cents: Math.floor(units / 2) * unit, lastMinuteUnits: 0 };
    }
    return { cents: 0, lastMinuteUnits: 0 };
  }

  /** Valida la solicitud y calcula el subtotal con promoción (noche a noche en estancias). Lanza DemoError. */
  function price(input: QuoteInput): Pricing {
    const offer = findOffer(input.offerId);
    if (!offer) {
      throw new Error(`offer_not_found: ${input.offerId}`);
    }
    const { quantity } = input;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      throw new DemoError('invalid_quantity');
    }

    let dates: string[] = [];
    let nights: number | undefined;
    let variantId: string | undefined;

    if (offer.priceMode === 'product') {
      const variants = offer.variants ?? [];
      variantId = input.variantId ?? (variants.length === 1 ? variants[0].id : undefined);
      const variant = variants.find(v => v.id === variantId);
      if (!variant) {
        throw new DemoError('variant_required');
      }
      if (variant.stock < quantity) {
        throw new DemoError('sold_out', `stock ${variant.stock}`);
      }
    } else {
      if (!isIsoDate(input.serviceDate) || input.serviceDate < today) {
        throw new DemoError('date_required');
      }
      if (offer.priceMode === 'night') {
        nights = input.nights ?? 1;
        if (!Number.isInteger(nights) || nights < 1 || nights > MAX_NIGHTS) {
          throw new DemoError('invalid_quantity', 'nights');
        }
        dates = Array.from({ length: nights }, (_, i) => addDays(input.serviceDate as string, i));
      } else {
        dates = [input.serviceDate];
      }
      for (const date of dates) {
        if ((offer.freeUnitsByDate?.[date] ?? 0) < quantity) {
          throw new DemoError('sold_out', date);
        }
      }
    }

    const unit = offer.basePriceCents;
    const lines = offer.priceMode === 'product' ? [today] : dates;
    let listSubtotalCents = 0;
    let discountCents = 0;
    let lastMinuteUnits = 0;
    let promotionApplied = false;
    for (const date of lines) {
      listSubtotalCents += unit * quantity;
      if (promotionAppliesOn(offer, date)) {
        const d = lineDiscount(offer, unit, quantity);
        if (d.cents > 0) {
          promotionApplied = true;
          discountCents += d.cents;
          lastMinuteUnits = Math.max(lastMinuteUnits, d.lastMinuteUnits);
        }
      }
    }
    return {
      offer,
      dates,
      quantity,
      nights,
      variantId,
      listSubtotalCents,
      subtotalCents: Math.max(0, listSubtotalCents - discountCents),
      promotionApplied,
      lastMinuteUnits,
    };
  }

  function quoteFrom(pricing: Pricing, method: QuoteInput['method']): DemoQuote {
    const { offer } = pricing;
    // El método solo cambia los cargos; el ahorro compara totales con los MISMOS cargos (regla honesta §3.3).
    const breakdown = computeBreakdown({ subtotalCents: pricing.subtotalCents, policy, method });
    const result: DemoQuote = { ...breakdown };
    if (offer.referencePriceCents) {
      const units = pricing.quantity * (offer.priceMode === 'product' ? 1 : pricing.dates.length);
      const reference = computeBreakdown({
        subtotalCents: offer.referencePriceCents * units,
        policy,
        method,
      });
      result.referenceTotalCents = reference.totalCents;
      const saved = reference.totalCents - breakdown.totalCents;
      if (saved > 0) {
        result.savingsCents = saved;
      }
    }
    if (pricing.promotionApplied && offer.promotion) {
      result.promotionLabel = offer.promotion.label.pt;
    }
    return result;
  }

  function quote(input: QuoteInput): DemoQuote {
    return quoteFrom(price(input), input.method);
  }

  function newCode(): string {
    const block = () =>
      Array.from({ length: 4 }, () => CODE_ALPHABET[codeRandom.int(0, CODE_ALPHABET.length - 1)]).join('');
    let code = '';
    do {
      code = `BZ-${block()}-${block()}`;
    } while (orders.some(o => o.code === code));
    return code;
  }

  function adjustInventory(order: DemoOrder, sign: 1 | -1, lastMinuteUnits: number) {
    const offer = findOffer(order.offerId);
    if (!offer) {
      return;
    }
    const next: DemoOffer = { ...offer };
    if (offer.priceMode === 'product') {
      next.variants = (offer.variants ?? []).map(v =>
        v.id === order.variantId ? { ...v, stock: v.stock + sign * order.quantity } : v,
      );
    } else if (order.serviceDate) {
      const free = { ...(offer.freeUnitsByDate ?? {}) };
      const count = order.nights ?? 1;
      for (let i = 0; i < count; i++) {
        const date = addDays(order.serviceDate, i);
        free[date] = (free[date] ?? 0) + sign * order.quantity;
      }
      next.freeUnitsByDate = free;
    }
    if (lastMinuteUnits > 0 && offer.promotion?.kind === 'last_minute') {
      next.promotion = {
        ...offer.promotion,
        remainingUnits: (offer.promotion.remainingUnits ?? 0) + sign * lastMinuteUnits,
      };
    }
    replaceOffer(next);
  }

  function isFlowOffer(offer: DemoOffer): boolean {
    const promo = offer.promotion;
    if (!promo || !offer.referencePriceCents || promo.endsOn < today) {
      return false;
    }
    if (promo.kind === 'last_minute' && (promo.remainingUnits ?? 0) <= 0) {
      return false;
    }
    return true;
  }

  function searchableText(offer: DemoOffer): string {
    const est = establishments.find(e => e.id === offer.establishmentId);
    const cat = categoryOf(offer.categoryId);
    return normalizeText(
      [
        offer.title.es,
        offer.title.pt,
        offer.description.es,
        offer.description.pt,
        ...offer.tags.flatMap(t => [t.es, t.pt]),
        est?.name ?? '',
        est?.neighborhood ?? '',
        cat?.label.es ?? '',
        cat?.label.pt ?? '',
      ].join(' '),
    );
  }

  const withFollowers = (e: DemoEstablishment): DemoEstablishment =>
    follows.has(e.id) ? { ...e, followers: e.followers + 1 } : e;
  const withLikes = (p: DemoPost): DemoPost => (likes.has(p.id) ? { ...p, likes: p.likes + 1 } : p);

  function validateRegistration(r: DemoRegistration): string[] {
    const problems: string[] = [];
    const text = (v: unknown, min: number) => typeof v === 'string' && v.trim().length >= min && v.trim().length <= 80;
    if (!text(r.businessName, 3)) problems.push('businessName');
    if (!categoryOf(r.categoryId)) problems.push('categoryId');
    if (!text(r.neighborhood, 2)) problems.push('neighborhood');
    if (!text(r.contactName, 2)) problems.push('contactName');
    const digits = typeof r.phone === 'string' ? r.phone.replace(/\D/g, '') : '';
    if (digits.length < 10 || digits.length > 13) problems.push('phone');
    if (!PLAN_IDS.includes(r.plan)) problems.push('plan');
    if (!text(r.sampleOfferTitle, 3)) problems.push('sampleOfferTitle');
    if (
      !Number.isInteger(r.sampleOfferPriceCents) ||
      r.sampleOfferPriceCents < 100 ||
      r.sampleOfferPriceCents > 10_000_000
    ) {
      problems.push('sampleOfferPriceCents');
    }
    return problems;
  }

  function modeFor(category: DemoCategory): DemoPriceMode {
    switch (category.root) {
      case 'hospedaje':
        return 'night';
      case 'tiendas':
        return 'product';
      case 'noche':
        return 'ticket';
      case 'traslados':
        return 'group';
      default:
        return 'person';
    }
  }

  initState();

  const store: DemoStore = {
    categories: () => [...categories].sort((a, b) => a.order - b.order),
    establishments: () => establishments.map(withFollowers),
    establishment: id => {
      const e = establishments.find(x => x.id === id);
      return e ? withFollowers(e) : undefined;
    },
    offers: (filter: CatalogFilter = {}) => {
      const words = filter.query ? normalizeText(filter.query).split(/\s+/).filter(Boolean) : [];
      return offers.filter(o => {
        if (filter.root && categoryOf(o.categoryId)?.root !== filter.root) return false;
        if (filter.categoryId && o.categoryId !== filter.categoryId) return false;
        if (filter.establishmentId && o.establishmentId !== filter.establishmentId) return false;
        if (filter.onlyFlowOffers && !isFlowOffer(o)) return false;
        if (
          filter.lastMinute &&
          !(o.promotion?.kind === 'last_minute' && (o.promotion.remainingUnits ?? 0) > 0 && o.promotion.endsOn >= today)
        ) {
          return false;
        }
        if (words.length > 0) {
          const haystack = searchableText(o);
          return words.every(w => haystack.includes(w));
        }
        return true;
      });
    },
    offer: id => findOffer(id),
    posts: (filter = {}) =>
      posts
        .filter(p => (!filter.kind || p.kind === filter.kind) && (!filter.establishmentId || p.establishmentId === filter.establishmentId))
        .map(withLikes)
        .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)),
    plans: () => plans,

    quote,
    placeOrder: input => {
      const pricing = price(input);
      const q = quoteFrom(pricing, input.method);
      sequence += 1;
      const order: DemoOrder = {
        id: `ord-${sequence}`,
        offerId: pricing.offer.id,
        variantId: pricing.variantId,
        serviceDate: pricing.offer.priceMode === 'product' ? undefined : pricing.dates[0],
        nights: pricing.nights,
        quantity: pricing.quantity,
        method: input.method,
        breakdown: {
          subtotalCents: q.subtotalCents,
          travelerFeeCents: q.travelerFeeCents,
          travelerProcessingCents: q.travelerProcessingCents,
          totalCents: q.totalCents,
          providerCommissionCents: q.providerCommissionCents,
          providerProcessingCents: q.providerProcessingCents,
          providerSettlementCents: q.providerSettlementCents,
          platformRevenueCents: q.platformRevenueCents,
          gatewayFeeCents: q.gatewayFeeCents,
        },
        status: 'confirmed',
        code: newCode(),
        createdAt: clock().toISOString(),
        originPostId: input.originPostId,
      };
      adjustInventory(order, -1, pricing.lastMinuteUnits);
      orders = [order, ...orders];
      if (q.savingsCents) {
        savingsByOrder.set(order.id, q.savingsCents);
      }
      lastMinuteByOrder.set(order.id, pricing.lastMinuteUnits);
      emit();
      return order;
    },
    orders: () => [...orders],
    cancelOrder: orderId => {
      const order = orders.find(o => o.id === orderId);
      if (!order || order.status !== 'confirmed') {
        throw new DemoError('order_not_cancellable');
      }
      const cancelled: DemoOrder = { ...order, status: 'cancelled' };
      orders = orders.map(o => (o.id === orderId ? cancelled : o));
      adjustInventory(order, 1, lastMinuteByOrder.get(orderId) ?? 0);
      emit();
      return cancelled;
    },
    redeemCode: raw => {
      const compact = normalizeText(String(raw)).toUpperCase().replace(/[^A-Z0-9]/g, '');
      const code = compact.length === 10 ? `${compact.slice(0, 2)}-${compact.slice(2, 6)}-${compact.slice(6)}` : '';
      const order = orders.find(o => o.code === code);
      if (!order || order.status === 'cancelled') {
        throw new DemoError('code_not_found');
      }
      if (order.status !== 'confirmed') {
        throw new DemoError('code_already_used');
      }
      const isProduct = findOffer(order.offerId)?.priceMode === 'product';
      const redeemed: DemoOrder = { ...order, status: isProduct ? 'collected' : 'checked_in' };
      orders = orders.map(o => (o.id === order.id ? redeemed : o));
      emit();
      return redeemed;
    },
    savings: () => {
      let totalSavedCents = 0;
      let ordersWithSavings = 0;
      for (const order of orders) {
        const saved = savingsByOrder.get(order.id) ?? 0;
        if (order.status !== 'cancelled' && saved > 0) {
          totalSavedCents += saved;
          ordersWithSavings += 1;
        }
      }
      return { totalSavedCents, ordersWithSavings };
    },

    toggleLike: postId => {
      const liked = !likes.has(postId);
      if (liked) likes.add(postId);
      else likes.delete(postId);
      emit();
      return liked;
    },
    isLiked: postId => likes.has(postId),
    toggleFavorite: offerId => {
      const fav = !favorites.has(offerId);
      if (fav) favorites.add(offerId);
      else favorites.delete(offerId);
      emit();
      return fav;
    },
    isFavorite: offerId => favorites.has(offerId),
    toggleFollow: establishmentId => {
      const following = !follows.has(establishmentId);
      if (following) follows.add(establishmentId);
      else follows.delete(establishmentId);
      emit();
      return following;
    },
    isFollowing: establishmentId => follows.has(establishmentId),

    stats: (establishmentId): DemoStats => {
      const est = establishments.find(e => e.id === establishmentId);
      if (!est) {
        throw new Error(`establishment_not_found: ${establishmentId}`);
      }
      const estOffers = offers.filter(o => o.establishmentId === establishmentId);
      const offerIds = new Set(estOffers.map(o => o.id));
      return buildStats({
        establishment: est,
        posts: posts.filter(p => p.establishmentId === establishmentId).map(withLikes),
        offers: estOffers,
        orders: orders.filter(o => offerIds.has(o.offerId)),
        followersNow: withFollowers(est).followers,
        today,
      });
    },
    ceoOverview: (): CeoOverview =>
      buildCeoOverview({
        establishments,
        plans,
        posts: posts.map(withLikes),
        offers,
        categories,
        orders,
        policy,
      }),

    register: registration => {
      const problems = validateRegistration(registration);
      if (problems.length > 0) {
        throw new DemoError('invalid_registration', problems.join(', '));
      }
      const category = categoryOf(registration.categoryId) as DemoCategory;
      sequence += 1;
      const establishment: DemoEstablishment = {
        id: `est-alta-${sequence}`,
        name: registration.businessName.trim(),
        categoryId: category.id,
        neighborhood: registration.neighborhood.trim(),
        description: {
          es: 'Establecimiento dado de alta en la demo (sin enviar a ningún sitio).',
          pt: 'Estabelecimento cadastrado na demo (sem enviar para lugar nenhum).',
        },
        languages: ['pt'],
        plan: registration.plan,
        verified: false,
        followers: 0,
      };
      const adultsOnly = category.root === 'noche' || category.id === 'fiestas-barco';
      const sample = buildSampleOffer({
        id: `off-alta-${sequence}`,
        establishmentId: establishment.id,
        categoryId: category.id,
        mode: modeFor(category),
        title: registration.sampleOfferTitle.trim(),
        priceCents: registration.sampleOfferPriceCents,
        icon: category.icon,
        today,
        minAge: adultsOnly ? 18 : undefined,
      });
      establishments = [...establishments, establishment];
      offers = [...offers, sample];
      emit();
      return establishment;
    },
    policy: () => clonePolicy(policy),
    setPolicy: next => {
      const problems = validatePolicy(next);
      if (problems.length > 0) {
        throw new RangeError(`invalid_policy: ${problems.join(', ')}`);
      }
      policy = clonePolicy(next);
      emit();
    },

    role: () => role,
    setRole: next => {
      role = next;
      emit();
    },
    currentEstablishmentId: () => currentEstablishment,
    setCurrentEstablishment: id => {
      if (!establishments.some(e => e.id === id)) {
        throw new Error(`establishment_not_found: ${id}`);
      }
      currentEstablishment = id;
      emit();
    },

    subscribe: listener => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    today: () => today,
    refreshDay: () => rollDay(),
    reset: () => {
      initState();
      emit();
    },
  };
  return store;
}

/** Instancia única que usan las pantallas de la demo. */
export const demoStore: DemoStore = createDemoStore();

export default demoStore;
