// Almacén falso mínimo que implementa DemoStore, solo para las pruebas de las pantallas del turista.
// No es el almacén de la demo (src/demo/store.ts): sus datos y su cálculo son deliberadamente sencillos.
import type { DemoQuote, DemoStore, FinancialPolicy, QuoteInput, CatalogFilter } from '../../storeContract';
import { DemoError } from '../../storeContract';
import type {
  DemoCategory,
  DemoEstablishment,
  DemoOffer,
  DemoOrder,
  DemoPaymentMethod,
  DemoPost,
  DemoRole,
} from '../../types';

const loc = (pt: string, es = pt) => ({ pt, es });

const PROCESSING_BPS: Record<DemoPaymentMethod, number> = {
  pix: 99,
  debit: 199,
  credit: 349,
  credit_3x: 499,
  credit_6x: 699,
};

export function createFakeTouristStore(): DemoStore & { placed: QuoteInput[] } {
  const categories: DemoCategory[] = [
    { id: 'posadas', root: 'hospedaje', label: loc('Pousadas', 'Posadas'), icon: 'bed', order: 1, filters: [loc('Vista mar', 'Vista al mar')] },
    { id: 'passeios-barco', root: 'barcos', label: loc('Passeios de barco', 'Paseos en barco'), icon: 'boat', order: 2, filters: [loc('Com almoço', 'Con almuerzo')] },
    { id: 'festas', root: 'noche', label: loc('Festas', 'Fiestas'), icon: 'music', order: 3, filters: [] },
    { id: 'moda-praia', root: 'tiendas', label: loc('Moda praia', 'Moda playa'), icon: 'bag', order: 4, filters: [loc('Tamanho', 'Talla')] },
  ];
  const establishments: DemoEstablishment[] = [
    { id: 'e-mar', name: 'Pousada Demo Mar Azul', categoryId: 'posadas', neighborhood: 'Geribá', description: loc('Pousada de exemplo.', 'Posada de ejemplo.'), languages: ['pt', 'es'], plan: 'premium', verified: true, followers: 1200 },
    { id: 'e-barco', name: 'Escuna Demo Sol', categoryId: 'passeios-barco', neighborhood: 'Porto da Barra', description: loc('Barco de exemplo.', 'Barco de ejemplo.'), languages: ['pt'], plan: 'social', verified: true, followers: 800 },
    { id: 'e-festa', name: 'Clube Demo Noite', categoryId: 'festas', neighborhood: 'Rua das Pedras', description: loc('Festa de exemplo.'), languages: ['pt'], plan: 'elite', verified: false, followers: 3000 },
    { id: 'e-loja', name: 'Loja Demo Areia', categoryId: 'moda-praia', neighborhood: 'Centro', description: loc('Loja de exemplo.'), languages: ['pt'], plan: 'basico', verified: true, followers: 150 },
  ];
  const offers: DemoOffer[] = [
    {
      id: 'o-suite', establishmentId: 'e-mar', categoryId: 'posadas', title: loc('Suíte vista mar', 'Suite vista al mar'),
      description: loc('Café da manhã incluso.', 'Desayuno incluido.'), priceMode: 'night', basePriceCents: 50000,
      referencePriceCents: 50000,
      promotion: { kind: 'percent', label: loc('-20% temporada', '-20% temporada'), valueBps: 2000, startsOn: '2026-12-01', endsOn: '2027-02-28' },
      freeUnitsByDate: { '2026-12-20': 3, '2026-12-21': 2 }, image: { kind: 'tone', tone: '#1B6657', icon: 'bed' },
      tags: [loc('Piscina')], rating: { average: 4.8, count: 120 },
    },
    {
      id: 'o-barco', establishmentId: 'e-barco', categoryId: 'passeios-barco', title: loc('Passeio das 12 praias', 'Paseo de las 12 playas'),
      description: loc('Saída 10h.', 'Salida 10h.'), priceMode: 'person', basePriceCents: 12000,
      promotion: { kind: 'last_minute', label: loc('Última hora', 'Última hora'), valueBps: 1000, startsOn: '2026-12-01', endsOn: '2026-12-31', remainingUnits: 4 },
      freeUnitsByDate: { '2026-12-20': 4 }, image: { kind: 'tone', tone: '#2C7DA0', icon: 'boat' }, tags: [],
    },
    {
      id: 'o-festa', establishmentId: 'e-festa', categoryId: 'festas', title: loc('Festa na praia', 'Fiesta en la playa'),
      description: loc('Open bar.'), priceMode: 'ticket', basePriceCents: 15000, minAge: 18,
      freeUnitsByDate: { '2026-12-20': 50 }, image: { kind: 'tone', tone: '#5B2A86', icon: 'music' }, tags: [],
    },
    {
      id: 'o-bikini', establishmentId: 'e-loja', categoryId: 'moda-praia', title: loc('Biquíni Demo', 'Bikini Demo'),
      description: loc('Tecido com proteção UV.'), priceMode: 'product', basePriceCents: 18000,
      variants: [{ id: 'v-p', label: loc('P · azul'), stock: 0 }, { id: 'v-m', label: loc('M · azul'), stock: 3 }],
      image: { kind: 'tone', tone: '#E57855', icon: 'bag' }, pickupNote: loc('Retire na loja do Centro até 19h.', 'Retira en la tienda del Centro hasta las 19h.'),
      tags: [],
    },
  ];
  const posts: DemoPost[] = [
    { id: 'p-story', establishmentId: 'e-mar', offerId: 'o-suite', source: 'own_photo', caption: loc('Pôr do sol na suíte', 'Atardecer en la suite'), sponsored: false, kind: 'story', image: { kind: 'tone', tone: '#1B6657', icon: 'bed' }, likes: 10, publishedAt: '2026-12-05T10:00:00Z' },
    { id: 'p-insta', establishmentId: 'e-barco', offerId: 'o-barco', source: 'instagram', caption: loc('Nosso barco no Instagram'), sponsored: true, kind: 'post', externalUrl: 'https://www.instagram.com/buzios_demo_exemplo', image: { kind: 'tone', tone: '#2C7DA0', icon: 'boat' }, likes: 41, publishedAt: '2026-12-05T11:00:00Z' },
    { id: 'p-loja', establishmentId: 'e-loja', offerId: 'o-bikini', source: 'own_video', caption: loc('Nova coleção'), sponsored: false, kind: 'story', image: { kind: 'tone', tone: '#E57855', icon: 'bag' }, likes: 3, publishedAt: '2026-12-05T12:00:00Z' },
  ];

  const orders: DemoOrder[] = [];
  const liked = new Set<string>();
  const favorites = new Set<string>();
  const follows = new Set<string>();
  const listeners = new Set<() => void>();
  const placed: QuoteInput[] = [];
  let role: DemoRole = 'turista';
  const emit = () => listeners.forEach(l => l());
  const toggle = (set: Set<string>, id: string) => {
    if (set.has(id)) set.delete(id);
    else set.add(id);
    emit();
    return set.has(id);
  };

  const unitPrice = (offer: DemoOffer) => {
    const p = offer.promotion;
    if (!p) return offer.basePriceCents;
    if (p.valueBps) return Math.round(offer.basePriceCents * (1 - p.valueBps / 10000));
    if (p.valueCents) return offer.basePriceCents - p.valueCents;
    return offer.basePriceCents;
  };

  const charges = (subtotal: number, method: DemoPaymentMethod) => {
    const travelerFeeCents = Math.round(subtotal * 0.12);
    const travelerProcessingCents = Math.round(((subtotal + travelerFeeCents) * PROCESSING_BPS[method]) / 20000);
    return { travelerFeeCents, travelerProcessingCents, totalCents: subtotal + travelerFeeCents + travelerProcessingCents };
  };

  const quote = (input: QuoteInput): DemoQuote => {
    const offer = offers.find(o => o.id === input.offerId);
    if (!offer) throw new DemoError('invalid_quantity');
    if (input.quantity < 1) throw new DemoError('invalid_quantity');
    if (offer.priceMode === 'product') {
      const variant = offer.variants?.find(v => v.id === input.variantId);
      if (!variant) throw new DemoError('variant_required');
      if (variant.stock < input.quantity) throw new DemoError('sold_out');
    } else {
      if (!input.serviceDate) throw new DemoError('date_required');
      if ((offer.freeUnitsByDate?.[input.serviceDate] ?? 0) < input.quantity) throw new DemoError('sold_out');
    }
    const multiplier = input.quantity * (offer.priceMode === 'night' ? input.nights ?? 1 : 1);
    const subtotalCents = unitPrice(offer) * multiplier;
    const c = charges(subtotalCents, input.method);
    const providerCommissionCents = Math.round(subtotalCents * 0.1037);
    const providerProcessingCents = c.travelerProcessingCents;
    const result: DemoQuote = {
      subtotalCents,
      ...c,
      providerCommissionCents,
      providerProcessingCents,
      providerSettlementCents: subtotalCents - providerCommissionCents - providerProcessingCents,
      platformRevenueCents: c.travelerFeeCents + providerCommissionCents,
      gatewayFeeCents: c.travelerProcessingCents * 2,
      promotionLabel: offer.promotion?.label.pt,
    };
    if (offer.referencePriceCents) {
      const reference = charges(offer.referencePriceCents * multiplier, input.method).totalCents;
      result.referenceTotalCents = reference;
      if (reference > c.totalCents) result.savingsCents = reference - c.totalCents;
    }
    return result;
  };

  const store: DemoStore & { placed: QuoteInput[] } = {
    placed,
    categories: () => categories,
    establishments: () => establishments,
    establishment: id => establishments.find(e => e.id === id),
    offers: (filter?: CatalogFilter) =>
      offers.filter(o => {
        const category = categories.find(c => c.id === o.categoryId);
        if (filter?.root && category?.root !== filter.root) return false;
        if (filter?.categoryId && o.categoryId !== filter.categoryId) return false;
        if (filter?.establishmentId && o.establishmentId !== filter.establishmentId) return false;
        if (filter?.onlyFlowOffers && !(o.promotion && o.referencePriceCents)) return false;
        if (filter?.lastMinute && o.promotion?.kind !== 'last_minute') return false;
        if (filter?.query) {
          const words = filter.query.toLowerCase().split(/\s+/).filter(Boolean);
          const haystack = `${o.title.pt} ${o.title.es}`.toLowerCase();
          if (!words.every(w => haystack.includes(w))) return false;
        }
        return true;
      }),
    offer: id => offers.find(o => o.id === id),
    posts: filter => posts.filter(p => (!filter?.kind || p.kind === filter.kind) && (!filter?.establishmentId || p.establishmentId === filter.establishmentId)),
    plans: () => [],
    quote,
    placeOrder: input => {
      const q = quote(input);
      placed.push(input);
      const order: DemoOrder = {
        id: `ord-${orders.length + 1}`,
        offerId: input.offerId,
        variantId: input.variantId,
        serviceDate: input.serviceDate,
        nights: input.nights,
        quantity: input.quantity,
        method: input.method,
        breakdown: q,
        status: 'confirmed',
        code: `BZ-TEST-${String(orders.length + 1).padStart(4, '0')}`,
        createdAt: '2026-12-06T12:00:00Z',
        originPostId: input.originPostId,
      };
      orders.unshift(order);
      emit();
      return order;
    },
    orders: () => orders,
    cancelOrder: id => {
      const order = orders.find(o => o.id === id);
      if (!order || order.status !== 'confirmed') throw new DemoError('order_not_cancellable');
      order.status = 'cancelled';
      emit();
      return order;
    },
    redeemCode: code => {
      const order = orders.find(o => o.code === code);
      if (!order) throw new DemoError('code_not_found');
      return order;
    },
    savings: () => {
      const withSavings = orders.filter(o => o.status !== 'cancelled' && quoteSavings(o) > 0);
      return { totalSavedCents: withSavings.reduce((s, o) => s + quoteSavings(o), 0), ordersWithSavings: withSavings.length };
    },
    toggleLike: id => toggle(liked, id),
    isLiked: id => liked.has(id),
    toggleFavorite: id => toggle(favorites, id),
    isFavorite: id => favorites.has(id),
    toggleFollow: id => toggle(follows, id),
    isFollowing: id => follows.has(id),
    stats: () => {
      throw new Error('not used by tourist screens');
    },
    ceoOverview: () => {
      throw new Error('not used by tourist screens');
    },
    register: () => {
      throw new Error('not used by tourist screens');
    },
    policy: () => ({}) as FinancialPolicy,
    setPolicy: () => undefined,
    role: () => role,
    setRole: r => {
      role = r;
    },
    currentEstablishmentId: () => 'e-mar',
    setCurrentEstablishment: () => undefined,
    subscribe: listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    today: () => '2026-12-20',
    refreshDay: () => false,
    reset: () => undefined,
  };

  function quoteSavings(order: DemoOrder): number {
    return (order.breakdown as DemoQuote).savingsCents ?? 0;
  }

  return store;
}
