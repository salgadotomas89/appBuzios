// Correcciones de la auditoría de la DEMO (RC 1.0): sin cierres por el motor en el render, promociones honestas,
// cambio de día sin perder pedidos, cuotas exactas, doble toque en «Confirmar» y atrás de Android en el detalle.
import React from 'react';
import { Share, Text } from 'react-native';
import ReactTestRenderer, { type ReactTestInstance } from 'react-test-renderer';
import { DEFAULT_POLICY, tryComputeBreakdown } from '../src/lib/financialEngine';
import { createDemoStore } from '../src/demo/store';
import type { DemoStore } from '../src/demo/storeContract';
import { addDays } from '../src/demo/data/dates';
import { OfferDetailModal, OfferDetailScreen } from '../src/demo/tourist';
import { installmentsLabel, promoInfo, realUnitsLeft, splitInstallments } from '../src/demo/tourist/pricing';
import { FinanceSimulator } from '../src/demo/provider/FinanceSimulator';
import { RegistrationWizard, registrationProblems } from '../src/demo/provider/RegistrationWizard';
import { providerCopy } from '../src/demo/provider/copy';

const NOW = new Date('2026-12-10T15:00:00Z'); // 12:00 en Búzios
const TODAY = '2026-12-10';
let mockStore: DemoStore;

jest.mock('../src/demo/useDemoStore', () => ({ useDemoStore: () => mockStore }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

beforeEach(() => {
  mockStore = createDemoStore(NOW);
  jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as never);
});
afterEach(() => jest.restoreAllMocks());

function render(element: React.ReactElement) {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(element);
  });
  return renderer.root;
}

function flatten(children: unknown): string {
  if (children == null || typeof children === 'boolean') return '';
  if (Array.isArray(children)) return children.map(flatten).join('');
  if (typeof children === 'object' && 'props' in (children as object)) return flatten((children as { props: { children: unknown } }).props.children);
  return String(children);
}

const allText = (root: ReactTestInstance) => root.findAllByType(Text).map(n => flatten(n.props.children)).join('\n');

function byLabel(root: ReactTestInstance, label: string | RegExp): ReactTestInstance {
  const match = root.findAll(
    n =>
      typeof n.props.onPress === 'function' &&
      typeof n.props.accessibilityLabel === 'string' &&
      (typeof label === 'string' ? n.props.accessibilityLabel === label : label.test(n.props.accessibilityLabel)),
  )[0];
  if (!match) throw new Error(`No pressable with label ${label}`);
  return match;
}

function press(node: ReactTestInstance) {
  ReactTestRenderer.act(() => {
    node.props.onPress();
  });
}

function type(root: ReactTestInstance, label: string, value: string) {
  const input = root.find(n => n.props.accessibilityLabel === label && typeof n.props.onChangeText === 'function');
  ReactTestRenderer.act(() => input.props.onChangeText(value));
}

describe('1 · el motor nunca lanza dentro del render', () => {
  it('tryComputeBreakdown devuelve null fuera de rango', () => {
    expect(tryComputeBreakdown({ subtotalCents: 50, policy: DEFAULT_POLICY, method: 'pix' })).toBeNull();
    expect(tryComputeBreakdown({ subtotalCents: 2_140_000_000, policy: DEFAULT_POLICY, method: 'credit' })).toBeNull();
    expect(tryComputeBreakdown({ subtotalCents: 14000, policy: DEFAULT_POLICY, method: 'credit' })?.totalCents).toBe(15919);
  });

  it('simulador: «0,5» con Pix y un reparto extremo muestran «Valor fora do intervalo» sin cerrar', () => {
    const root = render(<FinanceSimulator store={mockStore} t={providerCopy.pt} />);
    press(byLabel(root, 'Pix'));
    type(root, providerCopy.pt.finance.basePriceA11y, '0,5');
    expect(allText(root)).toContain('Valor fora do intervalo');
    type(root, providerCopy.pt.finance.basePriceA11y, '0,50');
    expect(allText(root)).toContain('Valor fora do intervalo');
    type(root, providerCopy.pt.finance.basePriceA11y, '250000000');
    expect(allText(root)).toContain('Valor fora do intervalo');
    type(root, providerCopy.pt.finance.basePriceA11y, '140');
    expect(allText(root)).not.toContain('Valor fora do intervalo');

    // Reparto 0 % al turista y R$ 1: la liquidación saldría negativa.
    mockStore.setPolicy({ ...mockStore.policy(), travelerProcessingShareBps: 0 });
    const extreme = render(<FinanceSimulator store={mockStore} t={providerCopy.es} />);
    press(byLabel(extreme, 'Pix'));
    type(extreme, providerCopy.es.finance.basePriceA11y, '1');
    expect(allText(extreme)).toContain('Valor fuera de rango');
  });

  it('alta: precio entre R$ 1 y R$ 100.000, sin calcular fuera de rango y con el campo marcado', () => {
    const root = render(
      <RegistrationWizard store={mockStore} t={providerCopy.pt} language="pt" plan="basico" onPlanChange={() => undefined} onOpenPanel={() => undefined} />,
    );
    // Paso 1: nombre demasiado corto → el campo queda marcado con su motivo.
    type(root, 'Nome do negócio', 'AB');
    press(byLabel(root, 'Continuar'));
    expect(allText(root)).toContain('Use de 3 a 80 caracteres.');
    expect(allText(root)).toContain('Escolha uma categoria.');
    type(root, 'Nome do negócio', 'Pousada Demo Sol');
    press(byLabel(root, 'Pousadas'));
    press(byLabel(root, 'Geribá'));
    press(byLabel(root, 'Continuar'));
    // Paso 2: teléfono con pocos dígitos (el almacén exige 10 a 13).
    type(root, 'Nome do responsável', 'Ana');
    type(root, 'WhatsApp', '9999-0000');
    press(byLabel(root, 'Continuar'));
    expect(allText(root)).toContain('Informe DDD e número (10 a 13 dígitos).');
    type(root, 'WhatsApp', '(22) 99999-0000');
    press(byLabel(root, 'Continuar'));
    // Paso 3: «0,5» (camino de «0,50») no lanza; avisa del rango y no deja continuar.
    type(root, 'Título da primeira oferta', 'Suíte vista mar');
    type(root, 'Preço (R$)', '0,5');
    expect(allText(root)).toContain('Valor fora do intervalo');
    expect(allText(root)).not.toContain('Liquidação estimada por venda');
    press(byLabel(root, 'Continuar'));
    expect(allText(root)).toContain('Informe um preço entre R$ 1,00 e R$ 100.000,00.');
    expect(allText(root)).toContain('Passo 3 de 4');
    type(root, 'Preço (R$)', '100.000,01');
    press(byLabel(root, 'Continuar'));
    expect(allText(root)).toContain('Passo 3 de 4');
    type(root, 'Preço (R$)', '140');
    expect(allText(root)).toContain('Liquidação estimada por venda');
    press(byLabel(root, 'Continuar'));
    expect(allText(root)).toContain('Passo 4 de 4');
  });

  it('las reglas del alta coinciden con las del almacén', () => {
    const ok = { businessName: 'Pousada Demo', categoryId: 'posadas', neighborhood: 'Geribá', contactName: 'Ana', phone: '22999990000', sampleOfferTitle: 'Suíte', priceText: '1' };
    const exists = (id: string) => mockStore.categories().some(c => c.id === id);
    expect([...registrationProblems(ok, exists)]).toEqual([]);
    expect(() =>
      mockStore.register({ ...ok, plan: 'basico', sampleOfferPriceCents: 100 }),
    ).not.toThrow();
    expect([...registrationProblems({ ...ok, priceText: '0,99', phone: '123', businessName: 'ab' }, exists)].sort()).toEqual(['businessName', 'phone', 'price']);
  });
});

describe('2 · «tarifa promocional» solo con descuento real', () => {
  it('reserva anticipada con la fecha de hoy: muestra la condición, y el descuento al elegir una fecha a 14 días', () => {
    const root = render(<OfferDetailScreen offerId="off-mar-azul-master" />);
    let text = allText(root);
    expect(text).not.toContain('tarifa promocional');
    expect(text).toContain('−10% reservando com 14 dias de antecedência');
    expect(text).not.toContain('Reserva antecipada: 10%');

    const target = addDays(TODAY, 14);
    const day = String(Number(target.slice(8)));
    const datePress = root.findAll(
      n => typeof n.props.onPress === 'function' && typeof n.props.accessibilityLabel === 'string' && n.props.accessibilityLabel.includes(` ${day} `) && !n.props.disabled,
    );
    const free = datePress.find(n => n.props.accessibilityState?.disabled === false);
    expect(free).toBeDefined();
    press(free!);
    text = allText(root);
    expect(text).toContain('tarifa promocional');
    expect(text).toContain('Reserva antecipada: 10% com 14 dias de antecedência');
  });

  it('temporada que empieza en 7 días: «a partir de DD/MM»; 2×1 con 1 unidad: la condición', () => {
    const brisa = render(<OfferDetailScreen offerId="off-brisa-deluxe" language="es" />);
    const start = addDays(TODAY, 7);
    expect(allText(brisa)).toContain(`−12 % a partir del ${start.slice(8)}/${start.slice(5, 7)}`);
    expect(allText(brisa)).not.toContain('tarifa promocional');

    const escuna = render(<OfferDetailScreen offerId="off-escuna-sol-12" />);
    expect(allText(escuna)).toContain('Leve 2 pague 1 a partir de 2 unidades');
    expect(allText(escuna)).not.toContain('2×1: pague um e leve dois');
    press(byLabel(escuna, 'Pessoas +'));
    expect(allText(escuna)).not.toContain('Leve 2 pague 1 a partir de 2 unidades');
    expect(allText(escuna)).toContain('2×1: pague um e leve dois');
  });

  it('Flow Agora agotado: ni promoción ni «0 vagas reais», el cupo normal', () => {
    const offer = mockStore.offer('off-ventos-standard')!;
    const exhausted = { ...offer, promotion: { ...offer.promotion!, remainingUnits: 0 } };
    expect(promoInfo(exhausted, undefined, TODAY, 'pt')).toEqual({ state: 'none' });
    expect(realUnitsLeft(exhausted)).toBeGreaterThan(0);
    expect(realUnitsLeft(offer)).toBe(2);
  });
});

describe('3 · cambio de día sin perder pedidos', () => {
  it('refreshDay avanza «hoy» y el calendario y conserva los pedidos; reset los borra', () => {
    let now = NOW;
    const store = createDemoStore(() => now);
    const order = store.placeOrder({ offerId: 'off-escuna-sol-sunset', quantity: 2, serviceDate: addDays(TODAY, 3), method: 'pix' });
    const freeAfterOrder = store.offer('off-escuna-sol-sunset')!.freeUnitsByDate![addDays(TODAY, 3)];
    expect(store.refreshDay()).toBe(false);

    now = new Date('2026-12-11T03:30:00Z'); // 00:30 del 11 en Búzios
    const listener = jest.fn();
    store.subscribe(listener);
    expect(store.refreshDay()).toBe(true);
    expect(listener).toHaveBeenCalled();
    expect(store.today()).toBe('2026-12-11');
    expect(store.orders().map(o => o.code)).toEqual([order.code]);
    const dates = Object.keys(store.offer('off-escuna-sol-sunset')!.freeUnitsByDate!).sort();
    expect(dates[0]).toBe('2026-12-11');
    expect(dates).toHaveLength(30);
    // El cupo ya vendido sigue descontado.
    expect(store.offer('off-escuna-sol-sunset')!.freeUnitsByDate![addDays(TODAY, 3)]).toBe(freeAfterOrder);
    expect(() => store.quote({ offerId: 'off-escuna-sol-sunset', quantity: 1, serviceDate: TODAY, method: 'pix' })).toThrow();
    expect(store.offer('off-ventos-standard')!.promotion!.startsOn).toBe('2026-12-11');

    store.reset();
    expect(store.orders()).toEqual([]);
  });
});

describe('10 · cuotas exactas', () => {
  it('reparte los centavos para que la suma sea el total', () => {
    expect(splitInstallments(6001, 6)).toEqual([1001, 1000, 1000, 1000, 1000, 1000]);
    expect(splitInstallments(6000, 6)).toEqual([1000, 1000, 1000, 1000, 1000, 1000]);
    for (const total of [1, 99, 10007, 123456]) {
      expect(splitInstallments(total, 6).reduce((a, b) => a + b, 0)).toBe(total);
      expect(splitInstallments(total, 3).reduce((a, b) => a + b, 0)).toBe(total);
    }
    expect(installmentsLabel(6000, 6)).toBe('6x de R$ 10,00 (total R$ 60,00)');
    expect(installmentsLabel(6002, 6)).toBe('2x de R$ 10,01 + 4x de R$ 10,00 (total R$ 60,02)');
  });

  it('el detalle muestra las cuotas con el total', () => {
    const root = render(<OfferDetailScreen offerId="off-escuna-sol-sunset" />);
    const total = mockStore.quote({ offerId: 'off-escuna-sol-sunset', quantity: 1, serviceDate: TODAY, method: 'credit_6x' }).totalCents;
    expect(allText(root)).toContain(installmentsLabel(total, 6));
    expect(installmentsLabel(total, 6)).toMatch(/^\d+x de R\$ [\d.,]+.*\(total R\$ [\d.,]+\)$/);
  });
});

describe('11 · doble toque en «Confirmar»', () => {
  it('dos toques seguidos crean un solo pedido', () => {
    const placeOrder = jest.spyOn(mockStore, 'placeOrder');
    const root = render(<OfferDetailScreen offerId="off-escuna-sol-sunset" />);
    press(byLabel(root, 'Reservar'));
    const confirm = byLabel(root, /^Confirmar · /);
    ReactTestRenderer.act(() => {
      confirm.props.onPress();
      confirm.props.onPress();
    });
    expect(placeOrder).toHaveBeenCalledTimes(1);
    expect(mockStore.orders()).toHaveLength(1);
    expect(allText(root)).toContain('Reserva confirmada');
  });
});

describe('7 y 8 · navegación del detalle', () => {
  it('«Ver meus pedidos» tras confirmar llama a onViewOrders', () => {
    const onViewOrders = jest.fn();
    const root = render(<OfferDetailScreen offerId="off-escuna-sol-sunset" onViewOrders={onViewOrders} onClose={() => undefined} />);
    press(byLabel(root, 'Reservar'));
    press(byLabel(root, /^Confirmar · /));
    press(byLabel(root, 'Ver meus pedidos'));
    expect(onViewOrders).toHaveBeenCalledTimes(1);
  });

  it('atrás de Android en la revisión vuelve al detalle; en el detalle, cierra', () => {
    const onClose = jest.fn();
    const root = render(<OfferDetailModal offerId="off-escuna-sol-sunset" onClose={onClose} />);
    const modal = () => root.find(n => typeof n.props.onRequestClose === 'function');
    press(byLabel(root, 'Reservar'));
    expect(allText(root)).toContain('Revise antes de confirmar');
    ReactTestRenderer.act(() => modal().props.onRequestClose());
    expect(allText(root)).not.toContain('Revise antes de confirmar');
    expect(onClose).not.toHaveBeenCalled();
    ReactTestRenderer.act(() => modal().props.onRequestClose());
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
