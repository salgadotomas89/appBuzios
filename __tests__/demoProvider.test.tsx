import React from 'react';
import { Text } from 'react-native';
import ReactTestRenderer, { act, type ReactTestInstance } from 'react-test-renderer';
import { DemoError, type CeoOverview, type DemoStore, type FinancialPolicy } from '../src/demo/storeContract';
import type { DemoEstablishment, DemoOrder, DemoPlan, DemoRegistration, DemoRole } from '../src/demo/types';
import { DEFAULT_POLICY } from '../src/lib/financialEngine';
import { parseReais, pct } from '../src/demo/provider/format';

// Almacén falso que implementa DemoStore en memoria: las pantallas solo conocen la interfaz.
function createFakeStore() {
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach(listener => listener());
  let role: DemoRole = 'proveedor';
  let current = 'est-1';
  let policy: FinancialPolicy = DEFAULT_POLICY;
  const establishments: DemoEstablishment[] = [
    { id: 'est-1', name: 'Pousada Demo Mar Azul', categoryId: 'posadas', neighborhood: 'Geribá', description: { es: 'd', pt: 'd' }, languages: ['pt'], plan: 'social', verified: true, followers: 1200 },
    { id: 'est-2', name: 'Escuna Demo Sol', categoryId: 'paseos-barco', neighborhood: 'Centro', description: { es: 'd', pt: 'd' }, languages: ['pt'], plan: 'premium', verified: true, followers: 800 },
  ];
  const plans: DemoPlan[] = (['basico', 'social', 'premium', 'elite'] as const).map((id, index) => ({
    id,
    label: ['Básico', 'Social', 'Premium', 'Elite'][index],
    monthlyPriceCents: [0, 4990, 9990, 19990][index],
    firstMonthFree: true,
    benefits: [{ es: `Beneficio ${id}`, pt: `Benefício ${id}` }],
    postsPerMonth: [2, 8, 20, 60][index],
    activeStories: [0, 2, 5, 10][index],
    sponsoredSlots: [0, 0, 1, 3][index],
  }));
  const breakdown = { subtotalCents: 14000, travelerFeeCents: 1680, travelerProcessingCents: 239, totalCents: 15919, providerCommissionCents: 1400, providerProcessingCents: 239, providerSettlementCents: 12361, platformRevenueCents: 3080, gatewayFeeCents: 478 };
  const orders: DemoOrder[] = [
    { id: 'o1', offerId: 'of-1', quantity: 1, method: 'credit', breakdown, status: 'confirmed', code: 'BZ-AAAA-1111', createdAt: '2026-12-01T10:00:00Z', serviceDate: '2026-12-20' },
  ];
  const overview: CeoOverview = {
    activeProviders: 42, activeSubscriptions: { basico: 20, social: 12, premium: 8, elite: 2 }, monthlyRecurringCents: 179640, posts: 310,
    interactions: 18450, activeUsers: 2300, ordersThisMonth: 187, grossCents: 4567800, platformRevenueCents: 912300,
    conversionByCategory: [{ categoryId: 'posadas', conversionBps: 420 }], churnBps: 350, manipulationAttemptsBlocked: 17,
  };
  const registered: DemoRegistration[] = [];

  const store: DemoStore = {
    categories: () => [
      { id: 'posadas', root: 'hospedaje', label: { es: 'Posadas', pt: 'Pousadas' }, icon: 'bed', order: 1, filters: [] },
      { id: 'paseos-barco', root: 'barcos', label: { es: 'Paseos en barco', pt: 'Passeios de barco' }, icon: 'boat', order: 2, filters: [] },
    ],
    establishments: () => establishments,
    establishment: id => establishments.find(item => item.id === id),
    offers: filter => [
      { id: 'of-1', establishmentId: 'est-1', categoryId: 'posadas', title: { es: 'Suite vista al mar', pt: 'Suíte vista mar' }, description: { es: '', pt: '' }, priceMode: 'night' as const, basePriceCents: 14000, freeUnitsByDate: { '2026-12-20': 3 }, image: { kind: 'tone' as const, tone: '#1B6657', icon: 'bed' as const }, tags: [], promotion: { kind: 'percent' as const, label: { es: '-10 %', pt: '-10 %' }, valueBps: 1000, startsOn: '2026-12-01', endsOn: '2026-12-31', remainingUnits: 2 } },
    ].filter(offer => !filter?.establishmentId || offer.establishmentId === filter.establishmentId),
    offer: id => store.offers().find(offer => offer.id === id),
    posts: () => [{ id: 'p1', establishmentId: 'est-1', source: 'own_photo', caption: { es: 'Atardecer en Geribá', pt: 'Pôr do sol em Geribá' }, sponsored: false, kind: 'post', image: { kind: 'tone', tone: '#E57855', icon: 'wave' }, likes: 340, publishedAt: '2026-12-01T10:00:00Z' }],
    plans: () => plans,
    quote: () => breakdown,
    placeOrder: () => orders[0],
    orders: () => orders,
    cancelOrder: () => orders[0],
    redeemCode: code => {
      const order = orders.find(item => item.code === code);
      if (!order) throw new DemoError('code_not_found');
      if (order.status === 'checked_in') throw new DemoError('code_already_used');
      order.status = 'checked_in';
      emit();
      return order;
    },
    savings: () => ({ totalSavedCents: 0, ordersWithSavings: 0 }),
    toggleLike: () => true,
    isLiked: () => false,
    toggleFavorite: () => true,
    isFavorite: () => false,
    toggleFollow: () => true,
    isFollowing: () => false,
    stats: () => ({
      views: 12000, uniqueReach: 4800, likes: 900, followers: 1200, saves: 210, shares: 95, profileVisits: 1500, productClicks: 640,
      bookClicks: 220, attributedOrders: 31, attributedGrossCents: 543200, conversionBps: 1409,
      byHour: Array.from({ length: 24 }, (_, hour) => (hour === 19 ? 90 : hour)),
      weekly: [{ label: 'S1', views: 2500, orders: 6 }, { label: 'S2', views: 3000, orders: 9 }],
      topPosts: [{ postId: 'p1', views: 5400, orders: 12 }],
    }),
    ceoOverview: () => overview,
    register: registration => {
      registered.push(registration);
      const created: DemoEstablishment = { id: 'est-new', name: registration.businessName, categoryId: registration.categoryId, neighborhood: registration.neighborhood, description: { es: '', pt: '' }, languages: ['pt'], plan: registration.plan, verified: false, followers: 0 };
      establishments.push(created);
      emit();
      return created;
    },
    policy: () => policy,
    setPolicy: next => {
      policy = next;
      emit();
    },
    role: () => role,
    setRole: next => {
      role = next;
      emit();
    },
    currentEstablishmentId: () => current,
    setCurrentEstablishment: id => {
      current = id;
      emit();
    },
    subscribe: listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    today: () => '2026-12-20',
    refreshDay: () => false,
    reset: () => undefined,
  };
  return { store, registered, orders };
}

let mockFake = createFakeStore();

jest.mock('../src/demo/useDemoStore', () => {
  const { useEffect, useReducer } = jest.requireActual('react');
  return {
    useDemoStore: () => {
      const [, bump] = useReducer((n: number) => n + 1, 0);
      useEffect(() => mockFake.store.subscribe(bump), []);
      return mockFake.store;
    },
  };
});

import { ProviderHubScreen } from '../src/demo/provider';

function flatten(children: unknown): string {
  if (Array.isArray(children)) return children.map(flatten).join('');
  return children === null || children === undefined || typeof children === 'boolean' ? '' : String(children);
}
const texts = (root: ReactTestInstance) => root.findAllByType(Text).map(node => flatten(node.props.children));
const allText = (root: ReactTestInstance) => texts(root).join('\n');

function press(root: ReactTestInstance, label: string) {
  const target = root.findAll(node => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function')[0];
  if (!target) throw new Error(`No button: ${label}`);
  act(() => target.props.onPress());
}
function type(root: ReactTestInstance, label: string, value: string) {
  const input = root.findAll(node => node.props.accessibilityLabel === label && typeof node.props.onChangeText === 'function')[0];
  if (!input) throw new Error(`No input: ${label}`);
  act(() => input.props.onChangeText(value));
}
function render(language?: 'pt' | 'es') {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(<ProviderHubScreen language={language} />);
  });
  return renderer.root;
}

beforeEach(() => {
  mockFake = createFakeStore();
});

it('formats Brazilian money input and percentages', () => {
  expect(parseReais('140')).toBe(14000);
  expect(parseReais('1.234,56')).toBe(123456);
  expect(parseReais('1.234')).toBe(123400);
  expect(parseReais('abc')).toBeNaN();
  expect(pct(1200)).toBe('12 %');
  expect(pct(1409)).toBe('14,09 %');
});

it('opens in Portuguese with the DEMO label and switches to Spanish', () => {
  const root = render();
  expect(allText(root)).toContain('DEMO · dados fictícios');
  expect(allText(root)).toContain('Minhas ofertas');
  press(root, 'Español');
  expect(allText(root)).toContain('DEMO · datos ficticios');
  expect(allText(root)).toContain('Mis ofertas');
  expect(allText(root)).not.toContain('Minhas ofertas');
});

it('shows offers with promotion and stock, and orders with what the provider receives', () => {
  const root = render('pt');
  const all = allText(root);
  expect(all).toContain('Preço: R$ 126,00 por noite (R$ 140,00)');
  expect(all).toContain('Disponível: 3 vagas · 20/12');
  expect(all).toContain('BZ-AAAA-1111 · Crédito · 20/12');
  expect(all).toContain('Você recebe: R$ 123,61');
});

it('validates a single-use code once and refuses it the second time', () => {
  const root = render('pt');
  type(root, 'Validar código ou QR', 'bz-aaaa-1111');
  press(root, 'Validar');
  expect(allText(root)).toContain('Código BZ-AAAA-1111 validado: Suíte vista mar.');
  expect(mockFake.orders[0].status).toBe('checked_in');
  type(root, 'Validar código ou QR', 'BZ-AAAA-1111');
  press(root, 'Validar');
  expect(allText(root)).toContain('Este código já foi utilizado. Não entregue o serviço de novo.');
  type(root, 'Validar código ou QR', 'BZ-ZZZZ-9999');
  press(root, 'Validar');
  expect(allText(root)).toContain('Código não encontrado. Confira as letras e os números.');
});

it('shows demonstrative statistics with the attributed sales ≠ profit warning', () => {
  const root = render('pt');
  press(root, 'Estatísticas');
  const all = allText(root);
  expect(all).toContain('Estatísticas demonstrativas');
  expect(all).toContain('12.000');
  expect(all).toContain('R$ 5.432,00');
  expect(all).toContain('14,09 %');
  expect(all).toContain('Pico: 19h');
  expect(all).toContain('As vendas atribuídas equivalem a 109× a mensalidade');
  expect(all).toContain('Vendas atribuídas ≠ lucro');
});

it('shows the R$ 140 reference case exactly: 159,19 / 123,61 / 30,80 / 4,78', () => {
  const root = render('pt');
  press(root, 'Flow Finanças');
  press(root, 'Aumentar Taxa de serviço ao turista');
  expect(mockFake.store.policy().travelerFeeBps).toBe(1250);
  expect(allText(root)).not.toContain('R$ 159,19');
  type(root, 'Preço base em reais', '300');
  press(root, 'Caso de referência R$ 140');
  const values = texts(root);
  expect(values).toContain('R$ 159,19');
  expect(values).toContain('R$ 123,61');
  expect(values).toContain('R$ 30,80');
  expect(values).toContain('R$ 4,78');
  expect(allText(root)).toContain('Valores de referência, não são tarifas definitivas.');
  expect(allText(root)).toContain('receita bruta, não lucro');
});

it('registers a demo business, showing the estimated settlement before publishing', () => {
  const root = render('pt');
  press(root, 'Cadastro');
  expect(allText(root)).toContain('Cadastro demonstrativo, nada é enviado.');
  press(root, 'Continuar');
  expect(allText(root)).toContain('Preencha os campos obrigatórios para continuar.');
  type(root, 'Nome do negócio', 'Pousada Demo Sol');
  press(root, 'Pousadas');
  press(root, 'Geribá');
  press(root, 'Continuar');
  type(root, 'Nome do responsável', 'Ana Demo');
  type(root, 'WhatsApp', '(22) 99999-0000');
  press(root, 'Continuar');
  type(root, 'Título da primeira oferta', 'Suíte vista mar');
  type(root, 'Preço (R$)', '140');
  const before = allText(root);
  expect(before).toContain('Liquidação estimada por venda');
  expect(before).toContain('Você recebe: R$ 123,61');
  expect(mockFake.registered).toHaveLength(0);
  press(root, 'Continuar');
  press(root, 'Premium · R$ 99,90');
  press(root, 'Publicar na demo');
  expect(mockFake.registered).toEqual([
    { businessName: 'Pousada Demo Sol', categoryId: 'posadas', neighborhood: 'Geribá', contactName: 'Ana Demo', phone: '(22) 99999-0000', plan: 'premium', sampleOfferTitle: 'Suíte vista mar', sampleOfferPriceCents: 14000 },
  ]);
  expect(allText(root)).toContain('Negócio publicado na demo!');
  press(root, 'Ver meu painel');
  expect(mockFake.store.currentEstablishmentId()).toBe('est-new');
});

it('marks a plan in the demo without any payment', () => {
  const root = render('pt');
  press(root, 'Planos');
  const all = allText(root);
  expect(all).toContain('Preços hipotéticos em validação.');
  expect(all).toContain('R$ 49,90');
  expect(all).toContain('/mês');
  expect(all).toContain('Plano atual');
  const choose = root.findAll(node => node.props.accessibilityLabel === 'Quero este plano' && typeof node.props.onPress === 'function');
  act(() => choose[choose.length - 1].props.onPress());
  expect(allText(root)).toContain('Plano escolhido na demo');
});

it('renders the CEO panel when the CEO role is chosen', () => {
  const root = render('es');
  press(root, 'CEO');
  expect(mockFake.store.role()).toBe('ceo');
  const all = allText(root);
  expect(all).toContain('Vista del CEO');
  expect(all).toContain('R$ 1.796,40');
  expect(all).toContain('Intentos de manipulación bloqueados');
  expect(all).toContain('17');
  expect(all).toContain('Posadas');
  expect(all).toContain('3,5 %');
  expect(all).toContain('ingreso bruto, no utilidad');
});
