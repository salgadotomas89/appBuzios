import React from 'react';
import { Linking, Share, StyleSheet, Text } from 'react-native';
import ReactTestRenderer, { type ReactTestInstance } from 'react-test-renderer';
import type { DemoStore, QuoteInput } from '../src/demo/storeContract';
import { createFakeTouristStore } from '../src/demo/tourist/testing/fakeTouristStore';
import { brlFromCents } from '../src/utils/format';
import {
  ExploreScreen,
  MyOrdersScreen,
  OfferDetailScreen,
  StoriesFeedScreen,
  TouristHomeScreen,
} from '../src/demo/tourist';

let mockStore: DemoStore & { placed: QuoteInput[] };

jest.mock('../src/demo/useDemoStore', () => ({ useDemoStore: () => mockStore }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

beforeEach(() => {
  mockStore = createFakeTouristStore();
  jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as never);
  jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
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

function texts(root: ReactTestInstance): string[] {
  return root.findAllByType(Text).map(n => flatten(n.props.children));
}

function allText(root: ReactTestInstance): string {
  return texts(root).join('\n');
}

function byLabel(root: ReactTestInstance, label: string | RegExp): ReactTestInstance {
  const matches = root.findAll(
    n =>
      typeof n.props.onPress === 'function' &&
      typeof n.props.accessibilityLabel === 'string' &&
      (typeof label === 'string' ? n.props.accessibilityLabel === label : label.test(n.props.accessibilityLabel)),
  );
  if (!matches.length) throw new Error(`No pressable with label ${label}`);
  return matches[0];
}

function press(node: ReactTestInstance) {
  ReactTestRenderer.act(() => {
    node.props.onPress();
  });
}

function pressText(root: ReactTestInstance, label: string) {
  const textNode = root.findAllByType(Text).find(n => flatten(n.props.children) === label);
  if (!textNode) throw new Error(`Text not found: ${label}`);
  let parent = textNode.parent;
  while (parent && typeof parent.props.onPress !== 'function') parent = parent.parent;
  if (!parent) throw new Error(`No press handler for ${label}`);
  press(parent);
}

function struckTexts(root: ReactTestInstance): string[] {
  return root
    .findAllByType(Text)
    .filter(n => StyleSheet.flatten(n.props.style)?.textDecorationLine === 'line-through')
    .map(n => flatten(n.props.children));
}

describe('Pantallas del turista (DEMO)', () => {
  it('Inicio: marca, banda demo, Ofertas Flow solo con ahorro real, Agora, patrocinado e idioma', () => {
    const root = render(<TouristHomeScreen />);
    const text = allText(root);
    expect(text).toContain('Búzios Flow');
    expect(text).toContain('DEMO · dados fictícios · pagamento simulado');
    expect(text).toContain('Ofertas Flow');
    expect(text).toContain('Agora · última hora');
    expect(text).toContain('Patrocinado');
    expect(text).toContain('4 vagas reais');
    expect(text).toContain('Suíte vista mar'); // tiene referencia acreditada y ahorro
    // Flow Offers: la suite (con ahorro) sí; el barco (promo sin referencia) no aparece en esa colección.
    const flowCards = root.findAll(n => typeof n.props.accessibilityLabel === 'string' && n.props.accessibilityLabel.startsWith('Suíte vista mar'));
    expect(flowCards.length).toBeGreaterThan(0);
    expect(root.findAll(n => n.props.accessibilityLabel === 'Histórias: Pousada Demo Mar Azul').length).toBeGreaterThan(0);

    press(byLabel(root, 'Español'));
    expect(allText(root)).toContain('DEMO · datos ficticios · pago simulado');
    expect(allText(root)).toContain('Ahora · última hora');
  });

  it('Explorar: filtra por categoría y por promoción, con valoración marcada como ficticia', () => {
    const root = render(<ExploreScreen />);
    expect(allText(root)).toContain('4 resultados');
    expect(allText(root)).toContain('avaliação fictícia');
    pressText(root, 'Em promoção');
    expect(allText(root)).toContain('2 resultados');
    pressText(root, 'Barcos');
    expect(allText(root)).toContain('1 resultado');
    expect(allText(root)).toContain('Passeios de barco');
  });

  it('Detalle: total final por medio visible antes de confirmar y compra con el medio elegido', () => {
    const root = render(<OfferDetailScreen offerId="o-suite" />);
    const text = allText(root);
    const base = { offerId: 'o-suite', quantity: 1, nights: 1, serviceDate: '2026-12-20' };
    (['pix', 'debit', 'credit', 'credit_3x', 'credit_6x'] as const).forEach(method => {
      const total = mockStore.quote({ ...base, method }).totalCents;
      expect(text).toContain(brlFromCents(total));
    });
    // Desglose del turista
    expect(text).toContain('Subtotal');
    expect(text).toContain('Serviço Búzios Flow');
    expect(text).toContain('Participação no processamento');

    press(byLabel(root, /^Crédito 3x, Total/));
    const q3 = mockStore.quote({ ...base, method: 'credit_3x' });
    expect(flatten(root.findByProps({ testID: 'detail-total' }).props.children)).toBe(brlFromCents(q3.totalCents));
    expect(allText(root)).toContain(`3x de ${brlFromCents(Math.ceil(q3.totalCents / 3))}`);

    press(byLabel(root, 'Reservar'));
    expect(allText(root)).toContain('Revise antes de confirmar');
    expect(allText(root)).toContain('Pagamento simulado — nenhum valor é cobrado');
    expect(mockStore.placed).toHaveLength(0);
    press(byLabel(root, `Confirmar · ${brlFromCents(q3.totalCents)}`));

    expect(mockStore.placed).toHaveLength(1);
    expect(mockStore.placed[0]).toMatchObject({ offerId: 'o-suite', method: 'credit_3x', quantity: 1, nights: 1 });
    const receipt = allText(root);
    expect(receipt).toContain('Reserva confirmada');
    expect(receipt).toContain('BZ-TEST-0001');
    expect(receipt).toContain('Check-in');
    expect(root.findAllByProps({ testID: 'receipt-qr' }).length).toBeGreaterThan(0);
  });

  it('nunca muestra la comisión ni la liquidación del proveedor al turista', () => {
    const detail = render(<OfferDetailScreen offerId="o-suite" />);
    press(byLabel(detail, 'Reservar'));
    const reviewText = allText(detail);
    press(byLabel(detail, /^Confirmar · /));
    const receiptText = allText(detail);
    const ordersText = allText(render(<MyOrdersScreen />));
    const order = mockStore.orders()[0];
    const forbidden = [brlFromCents(order.breakdown.providerCommissionCents), brlFromCents(order.breakdown.providerSettlementCents)];
    [reviewText, receiptText, ordersText].forEach(t => {
      forbidden.forEach(amount => expect(t).not.toContain(amount));
      expect(t).not.toMatch(/comiss|comisi|repasse|liquida|settlement|commission/i);
    });
  });

  it('tacha el precio habitual solo cuando hay referencia acreditada', () => {
    const withRef = render(<OfferDetailScreen offerId="o-suite" />);
    expect(allText(withRef)).toContain('Preço habitual');
    expect(struckTexts(withRef).length).toBeGreaterThan(0);

    const noRef = render(<OfferDetailScreen offerId="o-barco" />);
    expect(allText(noRef)).not.toContain('Preço habitual');
    expect(allText(noRef)).toContain('tarifa promocional');
    expect(struckTexts(noRef)).toHaveLength(0);

    const explore = render(<ExploreScreen initialRoot="barcos" />);
    expect(struckTexts(explore)).toHaveLength(0);
  });

  it('+18: exige confirmar la edad antes de comprar entradas de noche', () => {
    const root = render(<OfferDetailScreen offerId="o-festa" />);
    expect(allText(root)).toContain('+18 · documento na entrada');
    press(byLabel(root, 'Reservar'));
    const confirm = root.findAll(n => typeof n.props.accessibilityLabel === 'string' && n.props.accessibilityLabel.startsWith('Confirmar ·') && n.props.accessibilityState)[0];
    expect(confirm.props.accessibilityState.disabled).toBe(true);
    press(byLabel(root, 'Confirmo que tenho 18 anos ou mais'));
    press(byLabel(root, /^Confirmar · /));
    expect(mockStore.placed).toHaveLength(1);
  });

  it('producto: variante con stock, Click & Collect, compartir y enlace demo', () => {
    const root = render(<OfferDetailScreen offerId="o-bikini" language="es" />);
    expect(allText(root)).toContain('M · azul · 3 en stock');
    expect(allText(root)).toContain('P · azul · agotado');
    press(byLabel(root, 'Copiar enlace'));
    expect(allText(root)).toContain('https://buziosflow.example/demo/o/o-bikini');
    press(byLabel(root, 'Compartir'));
    expect(Share.share).toHaveBeenCalledWith(expect.objectContaining({ url: 'https://buziosflow.example/demo/o/o-bikini' }));
    press(byLabel(root, 'Favorito'));
    expect(mockStore.isFavorite('o-bikini')).toBe(true);
    press(byLabel(root, 'Comprar'));
    press(byLabel(root, /^Confirmar · /));
    expect(mockStore.placed[0]).toMatchObject({ variantId: 'v-m', method: 'pix' });
    expect(allText(root)).toContain('Compra confirmada');
    expect(allText(root)).toContain('Retira en la tienda del Centro');
  });

  it('Feed: me gusta alternable, Instagram como ejemplo sin enlace y reserva con atribución', () => {
    const root = render(<StoriesFeedScreen initialPostId="p-insta" />);
    expect(allText(root)).toContain('Patrocinado');
    expect(allText(root)).toContain('41');
    press(byLabel(root, 'Curtir'));
    expect(mockStore.isLiked('p-insta')).toBe(true);
    expect(allText(root)).toContain('42');
    press(byLabel(root, 'Curtido'));
    expect(mockStore.isLiked('p-insta')).toBe(false);

    // Sin abrir nada ni prometer el «perfil oficial»: solo el aviso de ejemplo.
    expect(allText(root)).toContain('Exemplo: conteúdo do Instagram do estabelecimento (na versão final abre a publicação oficial)');
    expect(allText(root)).not.toMatch(/perfil oficial/);
    expect(root.findAll(n => n.props.accessibilityRole === 'link')).toHaveLength(0);
    expect(Linking.openURL).not.toHaveBeenCalled();

    press(byLabel(root, 'Reservar: Passeio das 12 praias'));
    expect(allText(root)).toContain('Veio de uma publicação');
    press(byLabel(root, 'Reservar'));
    press(byLabel(root, /^Confirmar · /));
    expect(mockStore.placed[0]).toMatchObject({ offerId: 'o-barco', originPostId: 'p-insta' });
  });

  it('Mis pedidos: estado, QR, cancelación y ahorro Flow compartible', () => {
    const order = mockStore.placeOrder({ offerId: 'o-suite', quantity: 1, nights: 2, serviceDate: '2026-12-20', method: 'pix' });
    const saved = mockStore.savings().totalSavedCents;
    expect(saved).toBeGreaterThan(0);
    const root = render(<MyOrdersScreen />);
    expect(allText(root)).toContain('Minha economia Flow');
    expect(flatten(root.findByProps({ testID: 'savings-total' }).props.children)).toBe(brlFromCents(saved));
    expect(allText(root)).toContain(order.code);
    expect(allText(root)).toContain('Confirmado');

    press(byLabel(root, `Mostrar QR ${order.code}`));
    expect(root.findAllByProps({ testID: 'receipt-qr' }).length).toBeGreaterThan(0);

    press(byLabel(root, 'Compartilhar economia'));
    expect(Share.share).toHaveBeenCalledWith({ message: expect.stringContaining(brlFromCents(saved)) });

    press(byLabel(root, `Cancelar ${order.code}`));
    press(byLabel(root, 'Confirmar cancelamento'));
    expect(mockStore.orders()[0].status).toBe('cancelled');
    expect(allText(root)).toContain('Cancelado');
  });

  it('Mis pedidos vacío en español', () => {
    const root = render(<MyOrdersScreen language="es" />);
    expect(allText(root)).toContain('Mi ahorro Flow');
    expect(allText(root)).toContain('Todavía no tienes reservas ni compras.');
  });
});
