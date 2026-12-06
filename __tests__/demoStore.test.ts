import React from 'react';
import { Text } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { createDemoStore, normalizeText } from '../src/demo/store';
import { useDemoStore } from '../src/demo/useDemoStore';
import { DemoError, type DemoStore } from '../src/demo/storeContract';
import type { DemoPromotionKind, DemoRegistration } from '../src/demo/types';
import { DEFAULT_POLICY } from '../src/lib/financialEngine';
import { addDays, buziosDate } from '../src/demo/data/dates';

// 12:00 en Búzios del 10 de diciembre de 2026.
const NOW = new Date('2026-12-10T15:00:00Z');
const TODAY = '2026-12-10';
const day = (n: number) => addDays(TODAY, n);

function expectDemoError(fn: () => unknown, code: string) {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(DemoError);
    expect((error as DemoError).code).toBe(code);
    return;
  }
  throw new Error(`expected DemoError ${code}`);
}

let store: DemoStore;
beforeEach(() => {
  store = createDemoStore(NOW);
});

describe('fechas de Búzios', () => {
  it('usa UTC−3 para el día civil', () => {
    expect(buziosDate(NOW)).toBe(TODAY);
    expect(buziosDate(new Date('2026-12-11T02:59:00Z'))).toBe(TODAY);
    expect(buziosDate(new Date('2026-12-11T03:00:00Z'))).toBe('2026-12-11');
  });
});

describe('datos ficticios', () => {
  it('tiene el catálogo esperado y todo se ve de ejemplo', () => {
    const categories = store.categories();
    expect(categories).toHaveLength(19);
    expect(categories.some(c => normalizeText(c.label.es).includes('exclusiva'))).toBe(false);
    expect(categories.filter(c => c.root === 'tiendas')).toHaveLength(5);

    const establishments = store.establishments();
    expect(establishments.length).toBeGreaterThanOrEqual(24);
    expect(establishments.length).toBeLessThanOrEqual(30);
    expect(establishments.every(e => e.name.includes('Demo'))).toBe(true);

    const offers = store.offers();
    expect(offers.length).toBeGreaterThanOrEqual(50);
    expect(offers.length).toBeLessThanOrEqual(70);
    const ids = new Set(categories.map(c => c.id));
    const estIds = new Set(establishments.map(e => e.id));
    expect(offers.every(o => ids.has(o.categoryId) && estIds.has(o.establishmentId))).toBe(true);
    const kinds = new Set(offers.map(o => o.promotion?.kind).filter(Boolean));
    const all: DemoPromotionKind[] = ['percent', 'fixed', 'two_for_one', 'early_booking', 'last_minute', 'season'];
    expect(all.every(k => kinds.has(k))).toBe(true);
    // Referencia acreditada solo en algunas promociones.
    const promos = offers.filter(o => o.promotion);
    const withRef = promos.filter(o => o.referencePriceCents);
    expect(withRef.length).toBeGreaterThan(0);
    expect(withRef.length).toBeLessThan(promos.length);
    // Cupo de 30 días desde hoy en servicios; noche y fiestas +18.
    const room = store.offer('off-onda-privada')!;
    expect(Object.keys(room.freeUnitsByDate!)).toHaveLength(30);
    expect(Object.keys(room.freeUnitsByDate!)[0]).toBe(TODAY);
    expect(store.offers({ root: 'noche' }).every(o => o.minAge === 18)).toBe(true);

    const posts = store.posts();
    expect(posts.length).toBeGreaterThanOrEqual(28);
    expect(posts.some(p => p.sponsored)).toBe(true);
    expect(store.posts({ kind: 'story' }).length).toBeGreaterThan(5);
    // Sin enlaces externos inventados: Instagram/TikTok se muestran como ejemplo, sin abrir nada.
    expect(posts.some(p => p.source === 'instagram' || p.source === 'tiktok')).toBe(true);
    for (const p of posts) {
      expect(p.externalUrl).toBeUndefined();
    }
    expect(store.plans().map(p => p.monthlyPriceCents)).toEqual([0, 4990, 9990, 19990]);
  });
});

describe('cotización', () => {
  it('caso de referencia R$ 140 con crédito', () => {
    const q = store.quote({ offerId: 'off-onda-privada', quantity: 1, nights: 1, serviceDate: day(2), method: 'credit' });
    expect(q).toMatchObject({
      subtotalCents: 14000,
      travelerFeeCents: 1680,
      travelerProcessingCents: 239,
      totalCents: 15919,
      providerCommissionCents: 1400,
      providerProcessingCents: 239,
      providerSettlementCents: 12361,
      platformRevenueCents: 3080,
      gatewayFeeCents: 478,
    });
    expect(q.savingsCents).toBeUndefined();
    expect(q.referenceTotalCents).toBeUndefined();
  });

  it('aplica la promoción noche a noche en estancias', () => {
    // Temporada del día 7 al 20: llegada el día 6, 3 noches → solo 2 con descuento de 12 %.
    const q = store.quote({ offerId: 'off-brisa-deluxe', quantity: 1, nights: 3, serviceDate: day(6), method: 'pix' });
    expect(q.subtotalCents).toBe(3 * 98000 - 2 * 11760);
    expect(q.promotionLabel).toBeDefined();
    expect(q.savingsCents).toBe(q.referenceTotalCents! - q.totalCents);
  });

  it('descuento fijo por noche y unidad', () => {
    const q = store.quote({ offerId: 'off-coqueiros-duplo', quantity: 1, nights: 2, serviceDate: day(1), method: 'pix' });
    expect(q.subtotalCents).toBe(2 * (38000 - 5000));
  });

  it('2×1 cobra una de cada dos unidades y muestra ahorro con referencia', () => {
    const q = store.quote({ offerId: 'off-escuna-sol-12', quantity: 3, serviceDate: day(1), method: 'pix' });
    expect(q.subtotalCents).toBe(2 * 9000);
    const full = store.quote({ offerId: 'off-escuna-sol-12', quantity: 1, serviceDate: day(1), method: 'pix' });
    expect(full.subtotalCents).toBe(9000);
    expect(q.savingsCents).toBeGreaterThan(0);
  });

  it('reserva anticipada depende de los días de antelación', () => {
    const soon = store.quote({ offerId: 'off-escuna-sol-snorkel', quantity: 2, serviceDate: day(3), method: 'pix' });
    const later = store.quote({ offerId: 'off-escuna-sol-snorkel', quantity: 2, serviceDate: day(10), method: 'pix' });
    expect(soon.subtotalCents).toBe(22000);
    expect(soon.promotionLabel).toBeUndefined();
    expect(later.subtotalCents).toBe(22000 - 3300);
  });

  it('última hora: solo hoy y mañana y con cupos reales', () => {
    const now = store.quote({ offerId: 'off-party-openbar', quantity: 2, serviceDate: TODAY, method: 'pix' });
    expect(now.subtotalCents).toBe(2 * 22000 - 11000);
    const later = store.quote({ offerId: 'off-party-openbar', quantity: 2, serviceDate: day(5), method: 'pix' });
    expect(later.subtotalCents).toBe(44000);
    // 8 entradas con 6 cupos promocionales: solo 6 con descuento.
    const many = store.quote({ offerId: 'off-party-openbar', quantity: 8, serviceDate: TODAY, method: 'pix' });
    expect(many.subtotalCents).toBe(8 * 22000 - 6 * 5500);
  });

  it('el ahorro solo aparece con referencia acreditada', () => {
    const noRef = store.quote({ offerId: 'off-golfinho-classico', quantity: 2, serviceDate: day(1), method: 'pix' });
    expect(noRef.promotionLabel).toBeDefined();
    expect(noRef.subtotalCents).toBe(16000 - 1600);
    expect(noRef.savingsCents).toBeUndefined();
    expect(noRef.referenceTotalCents).toBeUndefined();

    const withRef = store.quote({ offerId: 'off-maresia-degustacao', quantity: 2, serviceDate: day(1), method: 'credit' });
    const plain = store.quote({ offerId: 'off-maresia-degustacao', quantity: 2, serviceDate: day(1), method: 'credit' });
    expect(withRef).toEqual(plain);
    // Comparación de totales con todos los cargos, no de subtotales.
    expect(withRef.savingsCents).toBe(withRef.referenceTotalCents! - withRef.totalCents);
    expect(withRef.savingsCents).toBeGreaterThan(56000 - withRef.subtotalCents);
  });

  it('valida cantidad, fecha y medio', () => {
    expectDemoError(() => store.quote({ offerId: 'off-onda-cama', quantity: 0, serviceDate: day(1), method: 'pix' }), 'invalid_quantity');
    expectDemoError(() => store.quote({ offerId: 'off-onda-cama', quantity: 1.5, serviceDate: day(1), method: 'pix' }), 'invalid_quantity');
    expectDemoError(() => store.quote({ offerId: 'off-onda-cama', quantity: 1, method: 'pix' }), 'date_required');
    expectDemoError(() => store.quote({ offerId: 'off-onda-cama', quantity: 1, serviceDate: day(-1), method: 'pix' }), 'date_required');
    expectDemoError(() => store.quote({ offerId: 'off-onda-cama', quantity: 1, serviceDate: day(1), nights: 30, method: 'pix' }), 'invalid_quantity');
    const pix = store.quote({ offerId: 'off-onda-cama', quantity: 1, serviceDate: day(1), method: 'pix' });
    const card6 = store.quote({ offerId: 'off-onda-cama', quantity: 1, serviceDate: day(1), method: 'credit_6x' });
    expect(pix.totalCents).toBeLessThan(card6.totalCents);
  });
});

describe('compra y cupo', () => {
  it('compra con variante descuenta stock y valida variante', () => {
    const order = store.placeOrder({ offerId: 'off-biquini-ondas', quantity: 2, variantId: 'm', method: 'pix' });
    expect(order.status).toBe('confirmed');
    expect(order.code).toMatch(/^BZ-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    expect(store.offer('off-biquini-ondas')!.variants!.find(v => v.id === 'm')!.stock).toBe(4);
    expectDemoError(() => store.placeOrder({ offerId: 'off-biquini-ondas', quantity: 1, variantId: 'g', method: 'pix' }), 'sold_out');
    expectDemoError(() => store.placeOrder({ offerId: 'off-biquini-ondas', quantity: 5, variantId: 'm', method: 'pix' }), 'sold_out');
    expectDemoError(() => store.placeOrder({ offerId: 'off-biquini-ondas', quantity: 1, method: 'pix' }), 'variant_required');
    // Variante única: no hace falta elegirla.
    const single = store.placeOrder({ offerId: 'off-prancha-sup', quantity: 2, method: 'pix' });
    expect(single.variantId).toBe('unico');
    expectDemoError(() => store.placeOrder({ offerId: 'off-prancha-sup', quantity: 1, method: 'pix' }), 'sold_out');
  });

  it('sold_out en fechas agotadas y al vender el último cupo', () => {
    expectDemoError(
      () => store.quote({ offerId: 'off-mar-azul-standard', quantity: 1, nights: 1, serviceDate: day(5), method: 'pix' }),
      'sold_out',
    );
    // Una estancia que cruza una noche agotada también falla.
    expectDemoError(
      () => store.quote({ offerId: 'off-mar-azul-standard', quantity: 1, nights: 3, serviceDate: day(4), method: 'pix' }),
      'sold_out',
    );
    const free = store.offer('off-vip-mesa')!.freeUnitsByDate![day(2)];
    expect(free).toBeGreaterThan(0);
    store.placeOrder({ offerId: 'off-vip-mesa', quantity: free, serviceDate: day(2), method: 'pix' });
    expect(store.offer('off-vip-mesa')!.freeUnitsByDate![day(2)]).toBe(0);
    expectDemoError(() => store.placeOrder({ offerId: 'off-vip-mesa', quantity: 1, serviceDate: day(2), method: 'pix' }), 'sold_out');
    // Fuera de la ventana de 30 días no hay cupo.
    expectDemoError(() => store.quote({ offerId: 'off-vip-mesa', quantity: 1, serviceDate: day(40), method: 'pix' }), 'sold_out');
  });

  it('los códigos son únicos', () => {
    const codes = new Set<string>();
    for (let i = 0; i < 40; i++) {
      codes.add(store.placeOrder({ offerId: 'off-atelie-ima', quantity: 1, method: 'pix' }).code);
    }
    expect(codes.size).toBe(40);
  });

  it('el QR vale una sola vez', () => {
    const order = store.placeOrder({ offerId: 'off-dunas-dia', quantity: 1, serviceDate: day(3), method: 'debit' });
    expectDemoError(() => store.redeemCode('BZ-ZZZZ-ZZZZ'), 'code_not_found');
    const redeemed = store.redeemCode(order.code.toLowerCase().replace(/-/g, ' '));
    expect(redeemed.status).toBe('checked_in');
    expectDemoError(() => store.redeemCode(order.code), 'code_already_used');
    expectDemoError(() => store.cancelOrder(order.id), 'order_not_cancellable');

    const product = store.placeOrder({ offerId: 'off-brilho-colar', quantity: 1, method: 'pix' });
    expect(store.redeemCode(product.code).status).toBe('collected');
  });

  it('cancelar devuelve cupo, stock y cupos de última hora', () => {
    const before = store.offer('off-mar-azul-standard')!.freeUnitsByDate!;
    const stay = store.placeOrder({ offerId: 'off-mar-azul-standard', quantity: 1, nights: 2, serviceDate: day(1), method: 'credit' });
    expect(store.offer('off-mar-azul-standard')!.freeUnitsByDate![day(1)]).toBe(before[day(1)] - 1);
    expect(store.offer('off-mar-azul-standard')!.freeUnitsByDate![day(2)]).toBe(before[day(2)] - 1);
    const cancelled = store.cancelOrder(stay.id);
    expect(cancelled.status).toBe('cancelled');
    expect(store.offer('off-mar-azul-standard')!.freeUnitsByDate).toEqual(before);
    expectDemoError(() => store.cancelOrder(stay.id), 'order_not_cancellable');
    expectDemoError(() => store.redeemCode(stay.code), 'code_not_found');

    const party = store.placeOrder({ offerId: 'off-party-openbar', quantity: 4, serviceDate: TODAY, method: 'pix' });
    expect(store.offer('off-party-openbar')!.promotion!.remainingUnits).toBe(2);
    store.cancelOrder(party.id);
    expect(store.offer('off-party-openbar')!.promotion!.remainingUnits).toBe(6);

    const shop = store.placeOrder({ offerId: 'off-linho-camisa', quantity: 2, variantId: 'g', method: 'pix' });
    store.cancelOrder(shop.id);
    expect(store.offer('off-linho-camisa')!.variants!.find(v => v.id === 'g')!.stock).toBe(4);
  });

  it('Flow Agora se agota con los cupos reales', () => {
    store.placeOrder({ offerId: 'off-ventos-standard', quantity: 2, nights: 1, serviceDate: TODAY, method: 'pix' });
    expect(store.offer('off-ventos-standard')!.promotion!.remainingUnits).toBe(0);
    expect(store.offers({ lastMinute: true }).some(o => o.id === 'off-ventos-standard')).toBe(false);
    const q = store.quote({ offerId: 'off-ventos-standard', quantity: 1, nights: 1, serviceDate: day(1), method: 'pix' });
    expect(q.subtotalCents).toBe(35000);
  });

  it('Mi ahorro Flow suma solo compras con referencia acreditada', () => {
    store.placeOrder({ offerId: 'off-golfinho-classico', quantity: 2, serviceDate: day(1), method: 'pix' }); // sin referencia
    expect(store.savings()).toEqual({ totalSavedCents: 0, ordersWithSavings: 0 });
    const q = store.quote({ offerId: 'off-coral-batismo', quantity: 1, serviceDate: day(2), method: 'pix' });
    const order = store.placeOrder({ offerId: 'off-coral-batismo', quantity: 1, serviceDate: day(2), method: 'pix' });
    expect(store.savings()).toEqual({ totalSavedCents: q.savingsCents, ordersWithSavings: 1 });
    store.cancelOrder(order.id);
    expect(store.savings().totalSavedCents).toBe(0);
    expect(store.orders()).toHaveLength(2);
  });
});

describe('catálogo, social y paneles', () => {
  it('busca sin acentos y filtra', () => {
    expect(normalizeText('Búzios Geribá Ação')).toBe('buzios geriba acao');
    expect(store.offers({ query: 'MERGULHO credenciado' }).map(o => o.id)).toEqual(['off-coral-credenciado']);
    expect(store.offers({ query: 'cafe' }).length).toBeGreaterThan(0); // «café» sin acento
    expect(store.offers({ query: 'geriba suite' }).map(o => o.id)).toContain('off-mar-azul-standard');
    expect(store.offers({ query: 'xyz inexistente' })).toEqual([]);
    expect(store.offers({ root: 'tiendas' }).every(o => o.priceMode === 'product')).toBe(true);
    expect(store.offers({ categoryId: 'buceo' })).toHaveLength(3);
    const flow = store.offers({ onlyFlowOffers: true });
    expect(flow.length).toBeGreaterThan(5);
    expect(flow.every(o => o.promotion && o.referencePriceCents)).toBe(true);
    expect(store.offers({ lastMinute: true }).every(o => o.promotion?.kind === 'last_minute')).toBe(true);
  });

  it('me gusta, favoritos y seguir son locales y notifican', () => {
    const listener = jest.fn();
    const unsubscribe = store.subscribe(listener);
    const post = store.posts()[0];
    expect(store.toggleLike(post.id)).toBe(true);
    expect(store.isLiked(post.id)).toBe(true);
    expect(store.posts().find(p => p.id === post.id)!.likes).toBe(post.likes + 1);
    expect(store.toggleLike(post.id)).toBe(false);
    expect(store.toggleFavorite('off-surf-aula')).toBe(true);
    expect(store.isFavorite('off-surf-aula')).toBe(true);
    const followers = store.establishment('est-surf')!.followers;
    expect(store.toggleFollow('est-surf')).toBe(true);
    expect(store.establishment('est-surf')!.followers).toBe(followers + 1);
    expect(listener).toHaveBeenCalledTimes(4);
    unsubscribe();
    store.toggleFollow('est-surf');
    expect(listener).toHaveBeenCalledTimes(4);
  });

  it('estadísticas deterministas que reaccionan a pedidos atribuidos', () => {
    const a = store.stats('est-escuna-sol');
    expect(createDemoStore(NOW).stats('est-escuna-sol')).toEqual(a);
    expect(a.byHour).toHaveLength(24);
    expect(a.weekly).toHaveLength(8);
    expect(a.topPosts.length).toBeGreaterThan(0);
    store.placeOrder({
      offerId: 'off-escuna-sol-12',
      quantity: 2,
      serviceDate: day(1),
      method: 'pix',
      originPostId: 'post-escuna-sol-1',
    });
    const b = store.stats('est-escuna-sol');
    expect(b.attributedOrders).toBe(a.attributedOrders + 1);
    expect(b.attributedGrossCents).toBeGreaterThan(a.attributedGrossCents);
  });

  it('visión del CEO', () => {
    const o = store.ceoOverview();
    expect(o.activeProviders).toBe(store.establishments().length);
    expect(Object.values(o.activeSubscriptions).reduce((s, n) => s + n, 0)).toBe(o.activeProviders);
    expect(o.monthlyRecurringCents).toBeGreaterThan(0);
    expect(o.conversionByCategory.length).toBeGreaterThan(10);
    store.setPolicy({ ...DEFAULT_POLICY, travelerFeeBps: 1500 });
    expect(store.ceoOverview().platformRevenueCents).toBeGreaterThan(o.platformRevenueCents);
  });
});

describe('alta demostrativa y simulador', () => {
  const valid: DemoRegistration = {
    businessName: 'Pousada Demo Nova',
    categoryId: 'posadas',
    neighborhood: 'Ossos',
    contactName: 'Ana Exemplo',
    phone: '(22) 99999-0000',
    plan: 'social',
    sampleOfferTitle: 'Quarto casal',
    sampleOfferPriceCents: 40000,
  };

  it('registra el establecimiento con una oferta de ejemplo', () => {
    const est = store.register(valid);
    expect(est).toMatchObject({ name: 'Pousada Demo Nova', plan: 'social', verified: false, followers: 0 });
    expect(store.establishment(est.id)).toBeDefined();
    const [sample] = store.offers({ establishmentId: est.id });
    expect(sample.priceMode).toBe('night');
    expect(sample.basePriceCents).toBe(40000);
    const order = store.placeOrder({ offerId: sample.id, quantity: 1, nights: 2, serviceDate: day(1), method: 'pix' });
    expect(order.breakdown.subtotalCents).toBe(80000);
    store.setCurrentEstablishment(est.id);
    expect(store.currentEstablishmentId()).toBe(est.id);

    const club = store.register({ ...valid, businessName: 'Club Demo Novo', categoryId: 'discotecas' });
    expect(store.offers({ establishmentId: club.id })[0]).toMatchObject({ priceMode: 'ticket', minAge: 18 });
  });

  it('rechaza altas inválidas', () => {
    expectDemoError(() => store.register({ ...valid, businessName: ' ' }), 'invalid_registration');
    expectDemoError(() => store.register({ ...valid, categoryId: 'ofertas-exclusivas' }), 'invalid_registration');
    expectDemoError(() => store.register({ ...valid, phone: '123' }), 'invalid_registration');
    expectDemoError(() => store.register({ ...valid, sampleOfferPriceCents: 0 }), 'invalid_registration');
  });

  it('la política nueva se usa en las cotizaciones siguientes y reset la restaura', () => {
    const input = { offerId: 'off-onda-privada', quantity: 1, nights: 1, serviceDate: day(2), method: 'credit' as const };
    expect(store.quote(input).totalCents).toBe(15919);
    store.setPolicy({ ...DEFAULT_POLICY, travelerFeeBps: 0, travelerProcessingShareBps: 0 });
    const q = store.quote(input);
    expect(q.totalCents).toBe(14000);
    expect(q.providerSettlementCents + q.platformRevenueCents + q.gatewayFeeCents).toBe(q.totalCents);
    expect(store.policy().travelerFeeBps).toBe(0);
    // La copia devuelta no modifica el estado interno.
    store.policy().processing.credit.rateBps = 2000;
    expect(store.quote(input).totalCents).toBe(14000);
    expect(() => store.setPolicy({ ...DEFAULT_POLICY, travelerFeeBps: -1 })).toThrow('invalid_policy');

    store.setRole('ceo');
    store.placeOrder(input);
    store.reset();
    expect(store.quote(input).totalCents).toBe(15919);
    expect(store.role()).toBe('turista');
    expect(store.orders()).toEqual([]);
  });
});

describe('useDemoStore', () => {
  it('re-renderiza cuando cambia el almacén', () => {
    function Probe({ s }: { s: DemoStore }) {
      const current = useDemoStore(s);
      return React.createElement(Text, null, `${current.orders().length}`);
    }
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(React.createElement(Probe, { s: store }));
    });
    expect(renderer.root.findByType(Text).props.children).toBe('0');
    ReactTestRenderer.act(() => {
      store.placeOrder({ offerId: 'off-atelie-ima', quantity: 1, method: 'pix' });
    });
    expect(renderer.root.findByType(Text).props.children).toBe('1');
    ReactTestRenderer.act(() => renderer.unmount());
  });
});
