import React from 'react';
import { Text, TextInput } from 'react-native';
import ReactTestRenderer, { type ReactTestInstance } from 'react-test-renderer';
import { AuthFlowError } from '../src/auth/authErrors';
import { ReservationPortal } from '../src/screens/ReservationPortal';
import { minutesUntil } from '../src/components/PortalControls';
import { buziosIsoDate } from '../src/utils/portalInput';
import * as service from '../src/lib/reservationService';
import type { SharedOffer, SharedReservation } from '../src/lib/reservationService';

jest.mock('../src/lib/insforge', () => ({ insforge: null }));
jest.mock('../src/lib/reservationService', () => {
  const actual = jest.requireActual('../src/lib/reservationService');
  const names = [
    'cancelSharedReservation', 'createSharedQuote', 'createSharedReservationHold', 'getSharedRole',
    'listProviderInventory', 'listProviderOffers', 'listSharedOffers', 'listSharedProviders',
    'listSharedReservations', 'listSharedReservationEvents', 'signInSharedAccount',
    'signUpTravelerAccount', 'signOutSharedAccount', 'simulateSharedPayment',
    'upsertProviderOffer', 'publishProviderInventory', 'listOfferAvailability', 'recordSharedRefund',
    'publishProviderInventoryRange', 'setSharedProviderActive', 'getSweepHealth',
    'listCommissionTerms', 'setOfferCommission', 'listPaymentReviews', 'setProviderOfferDetails',
    'restoreSharedSession', 'isSharedSessionPersisted', 'verifyTravelerEmail', 'resendVerificationCode',
    'requestPasswordReset', 'resetAccountPassword', 'listProviderPromotions', 'saveProviderPromotion',
    'providerCheckIn', 'assertPaymentsAvailable',
  ];
  return { ...actual, ...Object.fromEntries(names.map(name => [name, jest.fn()])) };
});

const mocked = service as jest.Mocked<typeof service>;

const pousada: SharedOffer = {
  id: 'offer-pousada', provider_id: 'p1', category: 'pousadas', title: 'Pousada Porto',
  base_price_cents: 32000, price_mode: 'night', currency: 'BRL', published: true,
};
const boat: SharedOffer = {
  id: 'offer-boat', provider_id: 'p1', category: 'barcos', title: 'Barco Azul',
  base_price_cents: 15000, price_mode: 'person', currency: 'BRL', published: true,
};

function reservation(overrides: Partial<SharedReservation>): SharedReservation {
  return {
    id: 'r1', quote_id: 'q1', offer_id: pousada.id, provider_id: 'p1',
    service_date: '2099-01-10', nights: 2, quantity: 1, status: 'confirmed', hold_expires_at: null,
    payment_status: 'approved', payment_method: 'card', amount_cents: 67840,
    service_fee_rate_bps: 600, service_fee_cents: 3840, provider_commission_rate_bps: 1000,
    provider_commission_cents: 6400, connectical_margin_cents: 3840, refund_cents: 0, quote_version: 'connectical-brl-v1',
    created_at: '2099-01-01T00:00:00Z', updated_at: '2099-01-01T00:00:00Z',
    ...overrides,
  };
}

function flattenText(children: unknown): string {
  if (Array.isArray(children)) return children.map(flattenText).join('');
  return children === null || children === undefined || typeof children === 'boolean' ? '' : String(children);
}

function texts(root: ReactTestInstance) {
  return root.findAllByType(Text).map(node => flattenText(node.props.children));
}

function hasText(root: ReactTestInstance, label: string) {
  return texts(root).some(text => text.includes(label));
}

async function press(root: ReactTestInstance, label: string) {
  const node = root.findAllByType(Text).find(item => flattenText(item.props.children) === label);
  if (!node) throw new Error(`Text not found: ${label}\n${texts(root).join('\n')}`);
  let parent = node.parent;
  while (parent && typeof parent.props.onPress !== 'function') parent = parent.parent;
  if (!parent) throw new Error(`No press handler for ${label}`);
  await ReactTestRenderer.act(async () => parent?.props.onPress());
}

async function type(root: ReactTestInstance, label: string, value: string) {
  const input = root.findAll(node => node.type === TextInput && node.props.accessibilityLabel === label)[0];
  if (!input) throw new Error(`Input not found: ${label}`);
  await ReactTestRenderer.act(async () => input.props.onChangeText(value));
}

async function render(language: 'es' | 'pt' | 'en' = 'es', shareText?: (content: { message: string }) => Promise<unknown>) {
  let renderer: ReactTestRenderer.ReactTestRenderer | undefined;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<ReservationPortal onClose={jest.fn()} language={language} shareText={shareText} />);
  });
  return renderer!.root;
}

beforeEach(() => {
  jest.clearAllMocks();
  mocked.listSharedOffers.mockResolvedValue([pousada, boat]);
  mocked.listSharedReservations.mockResolvedValue([]);
  mocked.listSharedProviders.mockResolvedValue([]);
  mocked.listSharedReservationEvents.mockResolvedValue([]);
  mocked.listProviderOffers.mockResolvedValue([]);
  mocked.listProviderInventory.mockResolvedValue([]);
  mocked.listOfferAvailability.mockResolvedValue([]);
  mocked.getSweepHealth.mockResolvedValue(null);
  mocked.listCommissionTerms.mockResolvedValue([]);
  mocked.listPaymentReviews.mockResolvedValue([]);
  mocked.restoreSharedSession.mockResolvedValue(null);
  mocked.isSharedSessionPersisted.mockReturnValue(true);
});

it('shows the sign-in form when there is no session', async () => {
  mocked.getSharedRole.mockResolvedValue(null);
  const root = await render();
  expect(hasText(root, 'Acceso de cuenta')).toBe(true);
  expect(mocked.listSharedOffers).not.toHaveBeenCalled();
});

it('validates traveler input before calling the backend', async () => {
  mocked.getSharedRole.mockResolvedValue('traveler');
  const root = await render();
  await press(root, 'Pousada Porto');
  await type(root, 'Entrada (AAAA-MM-DD)', '2020-01-01');
  await press(root, 'Crear cotización');
  expect(hasText(root, 'La fecha no puede ser anterior a hoy.')).toBe(true);

  await type(root, 'Entrada (AAAA-MM-DD)', '2099-01-10');
  await type(root, 'Noches', '45');
  await press(root, 'Crear cotización');
  expect(hasText(root, 'Noches: debe estar entre 1 y 30.')).toBe(true);
  expect(mocked.createSharedQuote).not.toHaveBeenCalled();
});

it('quotes a multi-night stay and books it with the quote id as idempotency key', async () => {
  mocked.getSharedRole.mockResolvedValue('traveler');
  mocked.createSharedQuote.mockResolvedValue({
    id: 'q1', offer_id: pousada.id, service_date: '2099-01-10', quantity: 1, nights: 2,
    service_fee_rate_bps: 800, subtotal_cents: 64000, service_fee_cents: 5120, traveler_total_cents: 69120,
    provider_commission_rate_bps: 1000, provider_commission_cents: 6400,
    quote_version: 'connectical-brl-v1', expires_at: '2099-01-01T00:15:00Z',
  });
  mocked.createSharedReservationHold.mockResolvedValue(reservation({ status: 'held', payment_status: null }));
  mocked.simulateSharedPayment.mockResolvedValue(reservation({ status: 'confirmed' }));
  const root = await render();

  await press(root, 'Pousada Porto');
  await type(root, 'Entrada (AAAA-MM-DD)', '2099-01-10');
  await type(root, 'Noches', '2');
  expect(hasText(root, 'Salida: 2099-01-12')).toBe(true);
  await press(root, '8%');
  await press(root, 'Crear cotización');
  expect(mocked.createSharedQuote).toHaveBeenCalledWith({
    offerId: pousada.id, serviceDate: '2099-01-10', quantity: 1, nights: 2, serviceFeeRateBps: 800,
  });
  expect(hasText(root, 'R$ 691,20')).toBe(true);

  await press(root, 'Pix · simulado');
  await press(root, 'Reservar con pago simulado');
  expect(mocked.createSharedReservationHold).toHaveBeenCalledWith('q1', 'q1');
  expect(mocked.simulateSharedPayment).toHaveBeenCalledWith('r1', 'approved', 'pix');
  expect(hasText(root, 'Reserva: Confirmada · r1')).toBe(true);
});

it('does not hold any place when the server does not accept payments', async () => {
  mocked.getSharedRole.mockResolvedValue('traveler');
  mocked.createSharedQuote.mockResolvedValue({
    id: 'q9', offer_id: pousada.id, service_date: '2099-01-10', quantity: 1, nights: 1,
    service_fee_rate_bps: 600, subtotal_cents: 32000, service_fee_cents: 1920, traveler_total_cents: 33920,
    provider_commission_rate_bps: 1000, provider_commission_cents: 3200,
    quote_version: 'connectical-brl-v1', expires_at: '2099-01-01T00:15:00Z',
  });
  const { ReservationError } = jest.requireActual('../src/lib/reservationService');
  mocked.assertPaymentsAvailable.mockRejectedValueOnce(
    new ReservationError('unavailable', 'simulated_payments_disabled'),
  );
  const root = await render();

  await press(root, 'Pousada Porto');
  await type(root, 'Entrada (AAAA-MM-DD)', '2099-01-10');
  await press(root, 'Crear cotización');
  await press(root, 'Reservar con pago simulado');
  expect(mocked.createSharedReservationHold).not.toHaveBeenCalled();
  expect(mocked.simulateSharedPayment).not.toHaveBeenCalled();
  expect(hasText(root, 'Los pagos todavía no están disponibles en la app. No se reservó ninguna plaza ni se cobró nada.')).toBe(true);
});

it('shows the list price and the promotion discount frozen in the quote', async () => {
  mocked.getSharedRole.mockResolvedValue('traveler');
  mocked.createSharedQuote.mockResolvedValue({
    id: 'q2', offer_id: pousada.id, service_date: '2099-01-10', quantity: 1, nights: 1,
    service_fee_rate_bps: 600, subtotal_cents: 24000, service_fee_cents: 1440, traveler_total_cents: 25440,
    provider_commission_rate_bps: null, provider_commission_cents: null,
    quote_version: 'connectical-brl-v2-promo', expires_at: '2099-01-01T00:15:00Z',
    list_subtotal_cents: 32000, discount_cents: 8000, promotion_id: 'promo-1', provider_commission_source: null,
  });
  const root = await render();
  await press(root, 'Pousada Porto');
  await type(root, 'Entrada (AAAA-MM-DD)', '2099-01-10');
  await press(root, 'Crear cotización');
  expect(hasText(root, 'Precio de lista')).toBe(true);
  expect(hasText(root, 'R$ 320,00')).toBe(true);
  expect(hasText(root, '-R$ 80,00')).toBe(true);
  expect(hasText(root, 'R$ 254,40')).toBe(true);
});

it('shows no discount rows for a quote without a promotion', async () => {
  mocked.getSharedRole.mockResolvedValue('traveler');
  mocked.createSharedQuote.mockResolvedValue({
    id: 'q3', offer_id: pousada.id, service_date: '2099-01-10', quantity: 1, nights: 1,
    service_fee_rate_bps: 600, subtotal_cents: 32000, service_fee_cents: 1920, traveler_total_cents: 33920,
    provider_commission_rate_bps: null, provider_commission_cents: null,
    quote_version: 'connectical-brl-v1', expires_at: '2099-01-01T00:15:00Z', discount_cents: 0,
  });
  const root = await render();
  await press(root, 'Pousada Porto');
  await type(root, 'Entrada (AAAA-MM-DD)', '2099-01-10');
  await press(root, 'Crear cotización');
  expect(hasText(root, 'R$ 339,20')).toBe(true);
  expect(hasText(root, 'Precio de lista')).toBe(false);
});

it('hides nights for per-person offers and always sends one night', async () => {
  mocked.getSharedRole.mockResolvedValue('traveler');
  mocked.createSharedQuote.mockRejectedValue(new service.ReservationError('x', 'inventory_unavailable'));
  const root = await render('pt');

  await press(root, 'Barco Azul');
  expect(root.findAll(node => node.type === TextInput && node.props.accessibilityLabel === 'Noites')).toHaveLength(0);
  await type(root, 'Data (AAAA-MM-DD)', '2099-02-01');
  await type(root, 'Pessoas', '4');
  await press(root, 'Criar cotação');
  expect(mocked.createSharedQuote).toHaveBeenCalledWith(expect.objectContaining({ quantity: 4, nights: 1 }));
  expect(hasText(root, 'Não há vagas suficientes para essas datas.')).toBe(true);
});

it('lets providers publish offers in any category with a BRL price', async () => {
  mocked.getSharedRole.mockResolvedValue('provider');
  mocked.upsertProviderOffer.mockResolvedValue({ ...boat, id: 'new-offer' });
  mocked.publishProviderInventory.mockResolvedValue({
    offer_id: 'new-offer', service_date: '2099-03-01', total_units: 12, held_units: 0, sold_units: 0,
    version: 1, updated_at: '2099-01-01T00:00:00Z',
  });
  const root = await render();
  await press(root, 'Mis ofertas');

  await type(root, 'Nombre de la oferta', '  Fiesta en barco  ');
  await press(root, 'Barcos');
  await press(root, 'por persona');
  await type(root, 'Precio BRL (ej. 320,00)', '1.234,56');
  await type(root, 'Fecha (AAAA-MM-DD)', '2099-03-01');
  await type(root, 'Cupo disponible para esa fecha', '12');
  await press(root, 'Publicar oferta y cupo');

  // Se crea sin publicar y se publica al final, con el mismo contenido.
  expect(mocked.upsertProviderOffer.mock.calls.map(call => call[0])).toEqual([
    { offerId: undefined, category: 'barcos', title: 'Fiesta en barco', basePriceCents: 123456, priceMode: 'person', published: false },
    { offerId: 'new-offer', category: 'barcos', title: 'Fiesta en barco', basePriceCents: 123456, priceMode: 'person', published: true },
  ]);
  expect(mocked.publishProviderInventory).toHaveBeenCalledWith({
    offerId: 'new-offer', serviceDate: '2099-03-01', totalUnits: 12,
  });
  expect(hasText(root, 'Oferta y disponibilidad guardadas en la base compartida.')).toBe(true);
});

it('rejects a malformed provider price without calling the backend', async () => {
  mocked.getSharedRole.mockResolvedValue('provider');
  const root = await render();
  await press(root, 'Mis ofertas');
  await type(root, 'Precio BRL (ej. 320,00)', '12,345');
  await press(root, 'Publicar oferta y cupo');
  expect(hasText(root, 'Precio BRL inválido. Usa el formato 1.234,56.')).toBe(true);
  expect(mocked.upsertProviderOffer).not.toHaveBeenCalled();
});

it('filters admin reservations by status and shows provider net without the traveler fee', async () => {
  mocked.getSharedRole.mockResolvedValue('admin');
  mocked.listSharedReservations.mockResolvedValue([
    reservation({ id: 'r-confirmed' }),
    reservation({ id: 'r-cancelled', status: 'cancelled' }),
  ]);
  const root = await render();

  expect(hasText(root, 'Reservas · 2')).toBe(true);
  expect(hasText(root, 'Comisión proveedor de reservas confirmadas: R$ 64,00')).toBe(true);
  // Subtotal 640,00 − comisión 64,00; el cargo del turista no es del proveedor.
  expect(hasText(root, 'proveedor recibe neto sujeto a conciliación: R$ 576,00')).toBe(true);
  expect(hasText(root, 'Pousada Porto · 2099-01-10 → 2099-01-12 · ×1')).toBe(true);

  await press(root, 'Cancelada');
  expect(hasText(root, 'Reservas · 1')).toBe(true);
  expect(hasText(root, 'r-confirmed')).toBe(false);
  // Una reserva cancelada no genera comisión ni cargo de servicio.
  expect(hasText(root, 'Comisión proveedor de reservas confirmadas: R$ 0,00')).toBe(true);
  expect(hasText(root, 'Cargo de servicio de reservas confirmadas: R$ 0,00')).toBe(true);
});

it('shows collected, refunded and pending-review totals to admins', async () => {
  mocked.getSharedRole.mockResolvedValue('admin');
  mocked.listSharedReservations.mockResolvedValue([
    reservation({ id: 'r-paid', payment_status: 'approved' }),
    reservation({ id: 'r-partial', status: 'cancelled', payment_status: 'approved', refund_cents: 10000 }),
    reservation({ id: 'r-refunded', status: 'refunded', payment_status: 'approved', refund_cents: 67840 }),
    reservation({ id: 'r-expired', status: 'expired', payment_status: null }),
  ]);
  const root = await render();
  expect(hasText(root, 'Cobrado (simulado): R$ 2.035,20 · Reembolsado (simulado): R$ 778,40')).toBe(true);
  expect(hasText(root, 'Cobrado neto de reembolsos: R$ 1.256,80')).toBe(true);
  expect(hasText(root, 'Canceladas con cobro sin reembolso completo: 1.')).toBe(true);
  expect(hasText(root, 'R$ 100,00 reembolsado')).toBe(true);
});

it('records an admin refund with a stable idempotency key across retries', async () => {
  mocked.getSharedRole.mockResolvedValue('admin');
  mocked.listSharedReservations.mockResolvedValue([
    reservation({ id: 'r-paid', payment_status: 'approved' }),
    reservation({ id: 'r-unpaid', status: 'held', payment_status: null }),
  ]);
  mocked.recordSharedRefund
    .mockRejectedValueOnce(new Error('Network request failed'))
    .mockResolvedValueOnce(reservation({ id: 'r-paid', payment_status: 'approved', refund_cents: 5000 }));
  const root = await render();

  // Solo la reserva pagada ofrece reembolso.
  expect(root.findAll(node => node.props.accessibilityLabel === 'Reembolsar r-paid').length).toBeGreaterThan(0);
  expect(root.findAll(node => node.props.accessibilityLabel === 'Reembolsar r-unpaid')).toHaveLength(0);

  await press(root, 'Reembolsar');
  // Confirmada: el máximo deja un centavo, el total exige cancelar antes.
  expect(hasText(root, 'Máximo reembolsable: R$ 678,39')).toBe(true);
  expect(hasText(root, 'Para devolver el total, cancela primero la reserva.')).toBe(true);

  await press(root, 'Registrar reembolso');
  expect(hasText(root, 'Indica el motivo del reembolso.')).toBe(true);
  expect(mocked.recordSharedRefund).not.toHaveBeenCalled();

  await type(root, 'Importe a devolver (BRL)', '50,00');
  await type(root, 'Motivo', '  Gesto comercial  ');
  await press(root, 'Registrar reembolso');
  expect(hasText(root, 'Network request failed')).toBe(true);
  await press(root, 'Registrar reembolso');

  expect(mocked.recordSharedRefund).toHaveBeenCalledTimes(2);
  const [first, second] = mocked.recordSharedRefund.mock.calls.map(call => call[0]);
  expect(first).toEqual({ reservationId: 'r-paid', amountCents: 5000, reason: 'Gesto comercial', idempotencyKey: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/) });
  expect(second.idempotencyKey).toBe(first.idempotencyKey);
  expect(hasText(root, 'Reembolso registrado.')).toBe(true);
  expect(hasText(root, 'Registrar reembolso simulado')).toBe(false);
});

it('uses a new idempotency key when the refund amount changes', async () => {
  mocked.getSharedRole.mockResolvedValue('admin');
  mocked.listSharedReservations.mockResolvedValue([
    reservation({ id: 'r-cancelled', status: 'cancelled', payment_status: 'approved' }),
  ]);
  mocked.recordSharedRefund
    .mockRejectedValueOnce(service.toReservationError('connectical_admin_record_refund', 'refund_exceeds_paid'))
    .mockResolvedValueOnce(reservation({ status: 'refunded', payment_status: 'approved', refund_cents: 67840 }));
  const root = await render('pt');

  await press(root, 'Reembolsar');
  // Cancelada: se puede devolver el total.
  expect(hasText(root, 'Máximo reembolsável: R$ 678,40')).toBe(true);
  await type(root, 'Motivo', 'Cancelamento');
  await type(root, 'Valor a devolver (BRL)', '700,00');
  await press(root, 'Registrar reembolso');
  expect(hasText(root, 'O reembolso excede o que resta a devolver.')).toBe(true);
  await type(root, 'Valor a devolver (BRL)', '678,40');
  await press(root, 'Registrar reembolso');

  const [first, second] = mocked.recordSharedRefund.mock.calls.map(call => call[0]);
  expect(second.amountCents).toBe(67840);
  expect(second.idempotencyKey).not.toBe(first.idempotencyKey);
});

it('cancels a reservation with the role-specific reason', async () => {
  mocked.getSharedRole.mockResolvedValue('traveler');
  mocked.listSharedReservations.mockResolvedValue([reservation({})]);
  mocked.cancelSharedReservation.mockResolvedValue(reservation({ status: 'cancelled' }));
  const root = await render();
  await press(root, 'Cancelar');
  expect(mocked.cancelSharedReservation).toHaveBeenCalledWith('r1', 'traveler_request');
  expect(hasText(root, 'Reserva cancelada.')).toBe(true);
});

it('offers Cancelar for a started or checked-in confirmed reservation only to admins', async () => {
  const startedToday = reservation({ id: 'r-started', service_date: buziosIsoDate() });
  const checkedIn = reservation({ id: 'r-checked', checked_in_at: '2099-01-09T12:00:00Z' });
  const future = reservation({ id: 'r-future' });
  const held = reservation({ id: 'r-held', status: 'held', service_date: buziosIsoDate(), payment_status: null });
  const cancelOffered = (root: ReactTestInstance, id: string) =>
    root.findAll(node => node.props.accessibilityLabel === `Cancelar ${id}`).length > 0;
  mocked.listSharedReservations.mockResolvedValue([startedToday, checkedIn, future, held]);

  mocked.getSharedRole.mockResolvedValue('traveler');
  const travelerRoot = await render();
  expect(cancelOffered(travelerRoot, 'r-started')).toBe(false);
  expect(cancelOffered(travelerRoot, 'r-checked')).toBe(false);
  expect(cancelOffered(travelerRoot, 'r-future')).toBe(true);
  expect(cancelOffered(travelerRoot, 'r-held')).toBe(true);

  mocked.getSharedRole.mockResolvedValue('admin');
  const adminRoot = await render();
  expect(cancelOffered(adminRoot, 'r-started')).toBe(true);
  expect(cancelOffered(adminRoot, 'r-checked')).toBe(true);
});

it('discards a quote that resolves after the traveler changed the inputs', async () => {
  mocked.getSharedRole.mockResolvedValue('traveler');
  let resolveQuote: (quote: service.SharedQuote) => void = () => {};
  mocked.createSharedQuote.mockReturnValue(new Promise(resolve => { resolveQuote = resolve; }));
  const root = await render();

  await press(root, 'Pousada Porto');
  await type(root, 'Entrada (AAAA-MM-DD)', '2099-01-10');
  await press(root, 'Crear cotización');
  await type(root, 'Noches', '3');
  await ReactTestRenderer.act(async () => resolveQuote({
    id: 'q-old', offer_id: pousada.id, service_date: '2099-01-10', quantity: 1, nights: 1,
    service_fee_rate_bps: 600, subtotal_cents: 32000, service_fee_cents: 1920, traveler_total_cents: 33920,
    provider_commission_rate_bps: 1000, provider_commission_cents: 3200,
    quote_version: 'connectical-brl-v1', expires_at: '2099-01-01T00:15:00Z',
  }));
  expect(hasText(root, 'R$ 339,20')).toBe(false);
  expect(hasText(root, 'Reservar con pago simulado')).toBe(false);
});

it('tells the traveler how many minutes are left to pay a hold, independent of the time zone', async () => {
  mocked.getSharedRole.mockResolvedValue('traveler');
  mocked.listSharedReservations.mockResolvedValue([
    reservation({ id: 'r-soon', status: 'held', payment_status: null, hold_expires_at: new Date(Date.now() + 6.5 * 60000).toISOString() }),
    reservation({ id: 'r-late', status: 'pending_payment', payment_status: 'pending', hold_expires_at: new Date(Date.now() - 60000).toISOString() }),
  ]);
  const root = await render();
  expect(hasText(root, 'quedan 7 min para pagar')).toBe(true);
  expect(hasText(root, 'el plazo para pagar terminó; actualiza la lista')).toBe(true);
  expect(minutesUntil('2099-01-01T00:10:00Z', Date.parse('2099-01-01T00:00:01Z'))).toBe(10);
  expect(minutesUntil('2099-01-01T00:10:00Z', Date.parse('2099-01-01T00:10:00Z'))).toBe(0);
  expect(minutesUntil('not a date')).toBeNull();
});

it('lets a traveler retry a pending simulated payment and labels admin events', async () => {
  mocked.getSharedRole.mockResolvedValue('traveler');
  mocked.listSharedReservations.mockResolvedValue([
    reservation({ status: 'pending_payment', payment_status: 'pending', hold_expires_at: '2099-01-01T12:05:00Z' }),
  ]);
  mocked.simulateSharedPayment.mockResolvedValue(reservation({ status: 'confirmed' }));
  const root = await render();
  expect(hasText(root, 'retención vence')).toBe(true);
  await press(root, 'Pagar (simulado)');
  expect(mocked.simulateSharedPayment).toHaveBeenCalledWith('r1', 'approved', 'card');
  expect(hasText(root, 'Reserva: Confirmada · r1')).toBe(true);
});

it('sends the chosen simulated outcome and hides payment actions from admins', async () => {
  mocked.getSharedRole.mockResolvedValue('admin');
  mocked.listSharedReservations.mockResolvedValue([reservation({ status: 'held', payment_status: null, hold_expires_at: '2099-01-01T12:05:00Z' })]);
  mocked.listSharedReservationEvents.mockResolvedValue([
    { id: 1, reservation_id: 'r1', event_type: 'payment_rejected', details: {}, created_at: '2099-01-01T12:00:00Z' },
    { id: 2, reservation_id: 'r1', event_type: 'custom_event', details: {}, created_at: '2099-01-01T12:01:00Z' },
  ]);
  const root = await render('pt');
  expect(hasText(root, 'Pagamento recusado (simulado)')).toBe(true);
  expect(hasText(root, 'custom_event')).toBe(true);
  expect(hasText(root, 'Pagar (simulado)')).toBe(false);
});

it('shows dates with free units and fills the date when one is chosen', async () => {
  mocked.getSharedRole.mockResolvedValue('traveler');
  const slot = { offer_id: pousada.id, version: 1, updated_at: '2099-01-01T00:00:00Z' };
  mocked.listOfferAvailability.mockResolvedValue([
    { ...slot, service_date: '2099-05-01', total_units: 2, held_units: 1, sold_units: 1 },
    { ...slot, service_date: '2099-05-02', total_units: 3, held_units: 0, sold_units: 1 },
  ]);
  const root = await render();
  await press(root, 'Pousada Porto');
  expect(mocked.listOfferAvailability).toHaveBeenCalledWith(pousada.id, expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/));
  expect(hasText(root, '2099-05-01 ·')).toBe(false);
  await press(root, '2099-05-02 · 2');
  const input = root.findAll(node => node.type === TextInput && node.props.accessibilityLabel === 'Entrada (AAAA-MM-DD)')[0];
  expect(input.props.value).toBe('2099-05-02');
});

it('says when an offer has no published availability', async () => {
  mocked.getSharedRole.mockResolvedValue('traveler');
  const root = await render();
  await press(root, 'Barco Azul');
  expect(hasText(root, 'El proveedor todavía no publicó cupo para esta oferta.')).toBe(true);
});

it('reuses the refund key after a failed reload even if the form is reopened or retyped', async () => {
  mocked.getSharedRole.mockResolvedValue('admin');
  const paid = reservation({ id: 'r-cancelled', status: 'cancelled', payment_status: 'approved' });
  mocked.listSharedReservations
    .mockResolvedValueOnce([paid])
    .mockRejectedValueOnce(new Error('reload timeout'))
    .mockResolvedValue([{ ...paid, refund_cents: 5000 }]);
  mocked.recordSharedRefund.mockResolvedValue({ ...paid, refund_cents: 5000 });
  const root = await render();

  await press(root, 'Reembolsar');
  await type(root, 'Importe a devolver (BRL)', '50,00');
  await type(root, 'Motivo', 'Gesto');
  await press(root, 'Registrar reembolso');
  // El servidor registró el reembolso pero la recarga falló: la pantalla solo ve el error.
  expect(hasText(root, 'reload timeout')).toBe(true);

  await press(root, 'Reembolsar');
  await type(root, 'Importe a devolver (BRL)', '');
  await type(root, 'Importe a devolver (BRL)', '50,00');
  await type(root, 'Motivo', 'Gesto');
  await press(root, 'Registrar reembolso');

  const [first, second] = mocked.recordSharedRefund.mock.calls.map(call => call[0]);
  expect(second.idempotencyKey).toBe(first.idempotencyKey);
  expect(hasText(root, 'Reembolso registrado.')).toBe(true);
});

it('publishes a range of nights in one call and keeps single dates on the single-date RPC', async () => {
  mocked.getSharedRole.mockResolvedValue('provider');
  mocked.upsertProviderOffer.mockResolvedValue({ ...pousada, id: 'offer-new' });
  mocked.publishProviderInventory.mockResolvedValue({} as never);
  mocked.publishProviderInventoryRange.mockResolvedValue(7);
  const root = await render();
  await press(root, 'Mis ofertas');

  await type(root, 'Fecha (AAAA-MM-DD)', '2099-03-01');
  await type(root, 'Cupo disponible para esa fecha', '3');
  await type(root, 'Noches a publicar desde esa fecha', '7');
  await press(root, 'Publicar oferta y cupo');
  expect(mocked.publishProviderInventoryRange).toHaveBeenCalledWith({
    offerId: 'offer-new', fromDate: '2099-03-01', nights: 7, totalUnits: 3,
  });
  expect(mocked.publishProviderInventory).not.toHaveBeenCalled();

  await type(root, 'Noches a publicar desde esa fecha', '91');
  await press(root, 'Guardar cambios y cupo');
  expect(hasText(root, 'Noches a publicar desde esa fecha: debe estar entre 1 y 90.')).toBe(true);
  expect(mocked.publishProviderInventoryRange).toHaveBeenCalledTimes(1);

  await type(root, 'Noches a publicar desde esa fecha', '1');
  await press(root, 'Guardar cambios y cupo');
  expect(mocked.publishProviderInventory).toHaveBeenCalledWith({ offerId: 'offer-new', serviceDate: '2099-03-01', totalUnits: 3 });
});

it('lets admins pause and resume providers', async () => {
  mocked.getSharedRole.mockResolvedValue('admin');
  mocked.listSharedProviders
    .mockResolvedValueOnce([{ id: 'p1', name: 'Pousada Sol', country_code: 'BR', commission_rate_bps: 1000, active: true }])
    .mockResolvedValue([{ id: 'p1', name: 'Pousada Sol', country_code: 'BR', commission_rate_bps: 1000, active: false }]);
  mocked.setSharedProviderActive.mockResolvedValue({ id: 'p1', name: 'Pousada Sol', country_code: 'BR', commission_rate_bps: 1000, active: false });
  const root = await render('pt');
  await press(root, 'Fornecedores');

  expect(hasText(root, 'Pausar impede novas cotações e publicações. As reservas existentes não mudam.')).toBe(true);
  await press(root, 'Pausar');
  expect(mocked.setSharedProviderActive).toHaveBeenCalledWith('p1', false);
  expect(hasText(root, 'Fornecedor atualizado.')).toBe(true);
  expect(hasText(root, '10% · pausado')).toBe(true);
  expect(root.findAll(node => node.props.accessibilityLabel === 'Reativar Pousada Sol').length).toBeGreaterThan(0);
});

it('separates holds, confirmed gross and provider net and flags inconsistent states for admins', async () => {
  mocked.getSharedRole.mockResolvedValue('admin');
  mocked.listSharedReservations.mockResolvedValue([
    reservation({ id: 'r-paid', payment_status: 'approved' }),
    reservation({ id: 'r-held', status: 'held', payment_status: null, hold_expires_at: '2099-01-01T00:10:00Z' }),
    reservation({ id: 'r-odd', status: 'confirmed', payment_status: 'pending' }),
  ]);
  const root = await render();
  expect(hasText(root, 'Retenidas 1 · confirmadas 2 · canceladas 0 · reembolsadas 0')).toBe(true);
  expect(hasText(root, 'Retenido o pago pendiente (no es ingreso): R$ 678,40')).toBe(true);
  expect(hasText(root, 'Bruto de reservas confirmadas: R$ 1.356,80')).toBe(true);
  // 2 × (678,40 − 38,40 − 64,00)
  expect(hasText(root, 'Neto proveedor de reservas confirmadas, antes de reembolsos: R$ 1.152,00')).toBe(true);
  expect(hasText(root, 'Estados inconsistentes para revisar: 1')).toBe(true);
  expect(hasText(root, 'confirmada sin pago aprobado · r-odd')).toBe(true);
});

it('tells admins when no scheduled sweep has run and when runs were partial', async () => {
  mocked.getSharedRole.mockResolvedValue('admin');
  mocked.getSweepHealth.mockResolvedValueOnce({
    last_success_at: null, last_run_at: null, last_status: null, runs_last_hour: 0,
    partial_runs_last_hour: 0, overdue_holds: 3, stale: true,
  });
  let root = await render();
  await press(root, 'Configuración');
  expect(hasText(root, 'Sin ejecuciones correctas registradas: el scheduler no está instalado o no funciona.')).toBe(true);
  expect(hasText(root, 'Retenciones vencidas esperando barrido: 3')).toBe(true);

  mocked.getSweepHealth.mockResolvedValueOnce({
    last_success_at: '2099-01-01T12:00:00Z', last_run_at: '2099-01-01T12:20:00Z', last_status: 'partial',
    runs_last_hour: 4, partial_runs_last_hour: 2, overdue_holds: 0, stale: true,
  });
  root = await render('pt');
  await press(root, 'Configurações');
  expect(hasText(root, 'Atenção: mais de 15 minutos sem uma execução correta.')).toBe(true);
  expect(hasText(root, 'Execuções parciais na última hora: 2')).toBe(true);
});

it('keeps the admin panel working when sweep health is unavailable', async () => {
  mocked.getSharedRole.mockResolvedValue('admin');
  mocked.getSweepHealth.mockRejectedValue(new Error('function does not exist'));
  const root = await render();
  expect(hasText(root, 'Barrido de retenciones vencidas')).toBe(false);
  expect(hasText(root, 'function does not exist')).toBe(false);
  expect(hasText(root, 'Reservas · 0')).toBe(true);
});

it('shows effective commissions against unapproved references and sets a product exception', async () => {
  mocked.getSharedRole.mockResolvedValue('admin');
  mocked.listCommissionTerms.mockResolvedValue([
    {
      offer_id: 'o-vip', offer_title: 'Tour privado', category: 'experiencias', provider_name: 'Lab',
      provider_rate_bps: 1000, offer_rate_bps: null, effective_rate_bps: 1000,
      reference_min_bps: 1800, reference_max_bps: 2000, reference_status: 'reference', outside_reference: true,
    },
    {
      offer_id: 'o-buggy', offer_title: 'Buggy', category: 'buggy', provider_name: 'Lab',
      provider_rate_bps: 1000, offer_rate_bps: 1250, effective_rate_bps: 1250,
      reference_min_bps: null, reference_max_bps: null, reference_status: 'reference', outside_reference: false,
    },
  ]);
  mocked.setOfferCommission.mockResolvedValue(1850);
  const root = await render();
  await press(root, 'Finanzas y comisiones');

  expect(hasText(root, 'Experiencias privadas y VIP · efectiva 10 %')).toBe(true);
  expect(hasText(root, 'referencia 18 %–20 % (propuesta) · fuera de la referencia')).toBe(true);
  expect(hasText(root, 'Buggy · efectiva 12,5 % · excepción del producto')).toBe(true);
  expect(hasText(root, 'sin referencia definida')).toBe(true);

  await press(root, 'Cambiar');
  await type(root, 'Comisión del producto (%), vacío para usar la del proveedor', '18,555');
  await press(root, 'Guardar comisión');
  expect(hasText(root, 'Porcentaje inválido. Usa por ejemplo 18 o 18,5.')).toBe(true);
  expect(mocked.setOfferCommission).not.toHaveBeenCalled();

  await type(root, 'Comisión del producto (%), vacío para usar la del proveedor', '18,5');
  await press(root, 'Guardar comisión');
  expect(mocked.setOfferCommission).toHaveBeenCalledWith('o-vip', 1850);
  expect(hasText(root, 'Comisión actualizada.')).toBe(true);
});

it('lists gateway events that need a human decision', async () => {
  mocked.getSharedRole.mockResolvedValue('admin');
  mocked.listPaymentReviews.mockResolvedValue([
    { id: 7, gateway: 'lab', event_id: 'evt-2', reservation_id: 'r1', kind: 'payment_approved', amount_cents: 67840, currency: 'BRL', outcome: 'possible_double_charge', received_at: '2099-01-01T12:00:00Z' },
    { id: 8, gateway: 'lab', event_id: 'evt-9', reservation_id: null, kind: 'payment_approved', amount_cents: 100, currency: 'BRL', outcome: 'unknown_reservation', received_at: '2099-01-01T12:01:00Z' },
  ]);
  const root = await render('pt');
  expect(hasText(root, 'Eventos do gateway para revisar · 2')).toBe(true);
  expect(hasText(root, 'possível cobrança dupla · R$ 678,40 BRL')).toBe(true);
  expect(hasText(root, 'lab · evt-9 · — · 2099-01-01T12:01:00Z')).toBe(true);
});

it('saves offer details with the offer and enforces per-booking limits for travelers', async () => {
  mocked.getSharedRole.mockResolvedValue('provider');
  mocked.upsertProviderOffer.mockResolvedValue({ ...boat, id: 'offer-boat' });
  mocked.publishProviderInventory.mockResolvedValue({} as never);
  mocked.setProviderOfferDetails.mockResolvedValue('offer-boat');
  let root = await render();
  await press(root, 'Mis ofertas');
  await type(root, 'Fecha (AAAA-MM-DD)', '2099-03-01');
  await type(root, 'Descripción para el turista', ' Escuna de 4 horas ');
  await type(root, 'Ubicación', 'Praia dos Ossos');
  await type(root, 'Mínimo por reserva', '2');
  await type(root, 'Máximo por reserva (vacío = sin máximo)', '1');
  await press(root, 'Publicar oferta y cupo');
  expect(hasText(root, 'Máximo por reserva (vacío = sin máximo): debe estar entre 2 y 500.')).toBe(true);
  expect(mocked.upsertProviderOffer).not.toHaveBeenCalled();

  await type(root, 'Máximo por reserva (vacío = sin máximo)', '12');
  await press(root, 'Publicar oferta y cupo');
  expect(mocked.setProviderOfferDetails).toHaveBeenCalledWith({
    offerId: 'offer-boat', description: 'Escuna de 4 horas', location: 'Praia dos Ossos',
    meetingPoint: '', schedule: '', minQuantity: 2, maxQuantity: 12,
  });

  mocked.getSharedRole.mockResolvedValue('traveler');
  mocked.listSharedOffers.mockResolvedValue([{ ...boat, description: 'Escuna de 4 horas', location: 'Praia dos Ossos', schedule: 'Saída 10:00', min_quantity: 2, max_quantity: 12 }]);
  root = await render();
  await press(root, 'Barco Azul');
  expect(hasText(root, 'Escuna de 4 horas')).toBe(true);
  expect(hasText(root, 'Praia dos Ossos · Saída 10:00')).toBe(true);
  expect(hasText(root, 'Por reserva: entre 2 y 12.')).toBe(true);
  await type(root, 'Fecha (AAAA-MM-DD)', '2099-03-01');
  await press(root, 'Crear cotización');
  expect(hasText(root, 'debe estar entre 2 y 12.')).toBe(true);
  expect(mocked.createSharedQuote).not.toHaveBeenCalled();
});

it('shows providers their net income and the platform commission, without counting holds', async () => {
  mocked.getSharedRole.mockResolvedValue('provider');
  mocked.listSharedReservations.mockResolvedValue([
    reservation({ id: 'r-paid' }),
    reservation({ id: 'r-held', status: 'held', payment_status: null }),
    reservation({ id: 'r-cancel', status: 'cancelled', payment_status: 'rejected' }),
  ]);
  const root = await render();
  await press(root, 'Mi negocio');
  expect(hasText(root, 'Tus ingresos')).toBe(true);
  expect(hasText(root, 'Neto proveedor de reservas confirmadas, antes de reembolsos: R$ 576,00')).toBe(true);
  expect(hasText(root, 'Comisión de la plataforma en reservas confirmadas: R$ 64,00')).toBe(true);
  expect(hasText(root, 'Retenido o pago pendiente (no es ingreso): R$ 678,40')).toBe(true);
});

it('shows travelers what they paid but not the commission between provider and platform', async () => {
  mocked.getSharedRole.mockResolvedValue('traveler');
  mocked.listSharedReservations.mockResolvedValue([
    reservation({ id: 'r-mine', provider_commission_rate_bps: null, provider_commission_cents: null }),
  ]);
  const root = await render();
  expect(hasText(root, 'Cargo servicio turista 6% · R$ 38,40')).toBe(true);
  expect(hasText(root, 'comisión proveedor')).toBe(false);
  expect(hasText(root, 'proveedor recibe neto')).toBe(false);
});

it('publishes a new offer only after its details and inventory are saved, and retries on the same offer', async () => {
  mocked.getSharedRole.mockResolvedValue('provider');
  mocked.upsertProviderOffer.mockImplementation(async input => ({ ...boat, id: 'offer-new', published: input.published }));
  mocked.setProviderOfferDetails.mockResolvedValue('offer-new');
  mocked.publishProviderInventory
    .mockRejectedValueOnce(new Error('network down'))
    .mockResolvedValue({} as never);
  const root = await render();
  await press(root, 'Mis ofertas');
  await type(root, 'Fecha (AAAA-MM-DD)', '2099-03-01');
  await press(root, 'Publicar oferta y cupo');
  expect(hasText(root, 'network down')).toBe(true);
  // Creada sin publicar y nunca publicada porque el cupo falló.
  expect(mocked.upsertProviderOffer.mock.calls.map(call => [call[0].offerId, call[0].published])).toEqual([[undefined, false]]);

  await press(root, 'Guardar cambios y cupo');
  expect(mocked.upsertProviderOffer.mock.calls.slice(1).map(call => [call[0].offerId, call[0].published]))
    .toEqual([['offer-new', true]]);
  expect(mocked.publishProviderInventory).toHaveBeenCalledTimes(2);
});

it('explains an expired or unreachable stored session and still shows the sign-in form', async () => {
  mocked.restoreSharedSession.mockResolvedValueOnce('expired');
  mocked.getSharedRole.mockResolvedValue(null);
  let root = await render();
  expect(hasText(root, 'Tu sesión expiró. Inicia sesión de nuevo.')).toBe(true);
  expect(hasText(root, 'Acceso de cuenta')).toBe(true);

  mocked.restoreSharedSession.mockResolvedValueOnce('unavailable');
  root = await render('pt');
  expect(hasText(root, 'Não foi possível verificar sua sessão por falta de conexão.')).toBe(true);
});

it('warns after sign-in when the session could not be stored on the device', async () => {
  mocked.getSharedRole.mockResolvedValueOnce(null).mockResolvedValue('traveler');
  mocked.signInSharedAccount.mockResolvedValue(undefined);
  mocked.isSharedSessionPersisted.mockReturnValue(false);
  const root = await render();
  await type(root, 'Correo', 'ana@example.com');
  await type(root, 'Contraseña', 'secret123');
  await press(root, 'Iniciar sesión');
  expect(hasText(root, 'no se pudo guardar en el dispositivo')).toBe(true);
  expect(hasText(root, 'Mis reservas')).toBe(true);
});

it('renders the portal in English with the translation notice', async () => {
  mocked.getSharedRole.mockResolvedValue(null);
  const root = await render('en');
  expect(hasText(root, 'Account access')).toBe(true);
  expect(hasText(root, 'English translation pending professional review.')).toBe(true);
  expect(hasText(root, 'Contract currency BRL · lab payments · no real charges')).toBe(true);
});

it('asks for the emailed code after sign-up, validates it and signs the traveler in', async () => {
  mocked.getSharedRole.mockResolvedValueOnce(null).mockResolvedValue('traveler');
  mocked.signUpTravelerAccount.mockResolvedValue(undefined);
  mocked.verifyTravelerEmail.mockResolvedValue(undefined);
  mocked.resendVerificationCode.mockResolvedValue(undefined);
  const root = await render();
  await type(root, 'Nombre', 'Ana');
  await type(root, 'Correo', ' ana@example.com ');
  await type(root, 'Contraseña', 'secret123');
  await press(root, 'Crear cuenta de turista');
  expect(hasText(root, 'Te enviamos un código de 6 dígitos por correo para verificarla.')).toBe(true);

  await type(root, 'Código de verificación (6 dígitos)', '12a4');
  await press(root, 'Verificar correo');
  expect(hasText(root, 'El código tiene 6 dígitos.')).toBe(true);
  expect(mocked.verifyTravelerEmail).not.toHaveBeenCalled();

  await press(root, 'Reenviar código');
  expect(mocked.resendVerificationCode).toHaveBeenCalledWith('ana@example.com');

  await type(root, 'Código de verificación (6 dígitos)', '123456');
  await press(root, 'Verificar correo');
  expect(mocked.verifyTravelerEmail).toHaveBeenCalledWith('ana@example.com', '123456');
  expect(hasText(root, 'Mis reservas')).toBe(true);
});

it('sends a password reset code, checks the new password and changes it without signing in', async () => {
  mocked.getSharedRole.mockResolvedValue(null);
  mocked.requestPasswordReset.mockResolvedValue(undefined);
  mocked.resetAccountPassword
    .mockRejectedValueOnce(new AuthFlowError('invalid_code', 'Invalid or expired code'))
    .mockResolvedValue(undefined);
  const root = await render();
  await type(root, 'Correo', ' ana@example.com ');
  await press(root, '¿Olvidaste tu contraseña?');
  expect(mocked.requestPasswordReset).toHaveBeenCalledWith('ana@example.com');
  expect(hasText(root, 'te enviamos un código de 6 dígitos para cambiar la contraseña')).toBe(true);

  await type(root, 'Código de verificación (6 dígitos)', '123456');
  await type(root, 'Contraseña nueva (mínimo 8 caracteres)', 'corta');
  await press(root, 'Cambiar contraseña');
  expect(hasText(root, 'La contraseña debe tener al menos 8 caracteres.')).toBe(true);
  expect(mocked.resetAccountPassword).not.toHaveBeenCalled();

  await type(root, 'Contraseña nueva (mínimo 8 caracteres)', 'nueva-clave-1');
  await press(root, 'Cambiar contraseña');
  expect(hasText(root, 'El código no es válido o ya venció.')).toBe(true);

  await press(root, 'Reenviar código');
  expect(mocked.requestPasswordReset).toHaveBeenCalledTimes(2);
  await type(root, 'Código de verificación (6 dígitos)', '654321');
  await press(root, 'Cambiar contraseña');
  expect(mocked.resetAccountPassword).toHaveBeenLastCalledWith('ana@example.com', '654321', 'nueva-clave-1');
  expect(hasText(root, 'Contraseña cambiada. Inicia sesión con la nueva.')).toBe(true);
  expect(mocked.signInSharedAccount).not.toHaveBeenCalled();
  expect(hasText(root, 'Cambiar contraseña')).toBe(false);
});

it('shows sign-in and verification rejections in the chosen language', async () => {
  mocked.getSharedRole.mockResolvedValue(null);
  mocked.signInSharedAccount.mockRejectedValueOnce(new AuthFlowError('invalid_credentials', 'Invalid credentials'));
  let root = await render('pt');
  await type(root, 'E-mail', 'ana@example.com');
  await type(root, 'Senha', 'errada1');
  await press(root, 'Entrar');
  expect(hasText(root, 'E-mail ou senha incorretos.')).toBe(true);

  mocked.signUpTravelerAccount.mockResolvedValue(undefined);
  mocked.verifyTravelerEmail.mockRejectedValueOnce(new AuthFlowError('invalid_code', 'Invalid or expired code'));
  mocked.verifyTravelerEmail.mockRejectedValueOnce(new AuthFlowError('unknown', 'Email service unavailable'));
  root = await render();
  await type(root, 'Nombre', 'Ana');
  await type(root, 'Correo', 'ana@example.com');
  await type(root, 'Contraseña', 'secret123');
  await press(root, 'Crear cuenta de turista');
  await type(root, 'Código de verificación (6 dígitos)', '123456');
  await press(root, 'Verificar correo');
  expect(hasText(root, 'El código no es válido o ya venció.')).toBe(true);
  await press(root, 'Verificar correo');
  expect(hasText(root, 'No se pudo completar el acceso (Email service unavailable)')).toBe(true);
});

it('shows the traveler their voucher and shares it without internal ids', async () => {
  mocked.getSharedRole.mockResolvedValue('traveler');
  mocked.listSharedReservations.mockResolvedValue([
    reservation({ voucher_code: 'BZ-ABCD-EFGH', provider_commission_rate_bps: null, provider_commission_cents: null }),
    reservation({ id: 'r2', status: 'held', payment_status: null, voucher_code: null, provider_commission_rate_bps: null, provider_commission_cents: null }),
  ]);
  const shareText = jest.fn(async () => undefined);
  const root = await render('es', shareText);
  expect(hasText(root, 'Comprobante: BZ-ABCD-EFGH')).toBe(true);
  // Solo la reserva confirmada con código se puede compartir.
  expect(texts(root).filter(text => text === 'Compartir comprobante')).toHaveLength(1);
  await press(root, 'Compartir comprobante');
  const shared = (shareText.mock.calls[0] as unknown as [{ message: string }])[0].message;
  expect(shared).toBe('Búzios Flow · Comprobante BZ-ABCD-EFGH\nPousada Porto\n2099-01-10 → 2099-01-12 · ×1\nTotal: R$ 678,40\nMuéstralo al proveedor al llegar.');
  expect(shared).not.toContain('r1');
});

it('lets a provider validate a voucher once and explains each refusal', async () => {
  mocked.getSharedRole.mockResolvedValue('provider');
  mocked.listProviderOffers.mockResolvedValue([pousada]);
  mocked.providerCheckIn
    .mockResolvedValueOnce({ status: 'checked_in', reservation: reservation({ checked_in_at: '2099-01-10T15:00:00Z' }) })
    .mockResolvedValueOnce({ status: 'already_checked_in', reservation: reservation({}) })
    .mockResolvedValueOnce({ status: 'too_many_attempts' });
  const root = await render();
  expect(hasText(root, 'Check-in con comprobante')).toBe(true);

  await type(root, 'Código del comprobante', 'bz-abcd-efgh');
  await press(root, 'Validar comprobante');
  expect(mocked.providerCheckIn).toHaveBeenCalledWith('bz-abcd-efgh');
  expect(hasText(root, 'Check-in registrado.')).toBe(true);
  expect(hasText(root, 'Pousada Porto · 2099-01-10 · ×1')).toBe(true);
  // Tras un check-in correcto el campo se vacía y se recargan las reservas.
  const input = root.findAll(node => node.type === TextInput && node.props.accessibilityLabel === 'Código del comprobante')[0];
  expect(input.props.value).toBe('');

  await type(root, 'Código del comprobante', 'BZ-ABCD-EFGH');
  await press(root, 'Validar comprobante');
  expect(hasText(root, 'Este comprobante ya se usó.')).toBe(true);
  await press(root, 'Validar comprobante');
  expect(hasText(root, 'Demasiados códigos incorrectos.')).toBe(true);
});

it('shows the traveler a day-by-day agenda with today, tomorrow and each night of a stay', async () => {
  const { addDays } = jest.requireActual('../src/utils/portalInput');
  const today = buziosIsoDate();
  mocked.getSharedRole.mockResolvedValue('traveler');
  mocked.listSharedReservations.mockResolvedValue([
    reservation({ id: 'stay', service_date: today, nights: 2, voucher_code: 'BZ-ABCD-EFGH', provider_commission_rate_bps: null, provider_commission_cents: null }),
    reservation({ id: 'boat', offer_id: boat.id, service_date: addDays(today, 3), nights: 1, quantity: 2, status: 'held', payment_status: null, provider_commission_rate_bps: null, provider_commission_cents: null }),
    reservation({ id: 'gone', status: 'cancelled', service_date: today, provider_commission_rate_bps: null, provider_commission_cents: null }),
  ]);
  const root = await render();
  expect(hasText(root, 'Mi agenda en Búzios')).toBe(true);
  expect(texts(root)).toContain('Hoy');
  expect(texts(root)).toContain('Mañana');
  expect(hasText(root, 'Pousada Porto · ×1 · noche 1 de 2 · BZ-ABCD-EFGH')).toBe(true);
  expect(hasText(root, 'Pousada Porto · ×1 · noche 2 de 2')).toBe(true);
  expect(hasText(root, 'Barco Azul · ×2 · pendiente de pago')).toBe(true);
});

it('opens with the offer, date and quantities chosen in the catalog so the traveler only confirms the quote', async () => {
  mocked.getSharedRole.mockResolvedValue('traveler');
  mocked.createSharedQuote.mockRejectedValue(new service.ReservationError('x', 'inventory_unavailable'));
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <ReservationPortal onClose={jest.fn()} language="es" initialBooking={{ offerId: pousada.id, date: '2099-01-10', quantity: 2, nights: 3 }} />,
    );
  });
  const root = renderer.root;
  const field = (label: string) => root.findAll(node => node.type === TextInput && node.props.accessibilityLabel === label)[0]?.props.value;
  expect(field('Entrada (AAAA-MM-DD)')).toBe('2099-01-10');
  expect(field('Noches')).toBe('3');
  expect(mocked.listOfferAvailability).toHaveBeenCalledWith(pousada.id, expect.any(String));
  await press(root, 'Crear cotización');
  expect(mocked.createSharedQuote).toHaveBeenCalledWith({ offerId: pousada.id, serviceDate: '2099-01-10', quantity: 2, nights: 3, serviceFeeRateBps: 600 });
});

it('ignores a preselected offer that is no longer published', async () => {
  mocked.getSharedRole.mockResolvedValue('traveler');
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <ReservationPortal onClose={jest.fn()} language="es" initialBooking={{ offerId: 'gone', date: '2099-01-10', quantity: 1, nights: 1 }} />,
    );
  });
  expect(texts(renderer.root)).not.toContain('Crear cotización');
});

it('groups administration in six areas and opens a single-section area directly', async () => {
  mocked.getSharedRole.mockResolvedValue('admin');
  const root = await render();
  for (const area of ['Proveedores', 'Catálogo', 'Reservas', 'Promociones y contenido', 'Finanzas y comisiones', 'Configuración']) {
    expect(texts(root)).toContain(area);
  }
  // Por defecto, Reservas: la lista de reservas está a la vista sin más toques.
  expect(hasText(root, 'Historial')).toBe(true);
  await press(root, 'Configuración');
  expect(texts(root)).toContain('Usuarios');
  expect(texts(root)).toContain('Actividad');
  expect(texts(root)).not.toContain('Solicitudes');
});

it('opens a new provider without offers on My offers and an established one on Bookings', async () => {
  mocked.getSharedRole.mockResolvedValue('provider');
  mocked.listProviderOffers.mockResolvedValue([]);
  let root = await render();
  expect(hasText(root, 'Nombre de la oferta')).toBe(true);
  expect(hasText(root, 'Check-in con comprobante')).toBe(false);

  mocked.listProviderOffers.mockResolvedValue([pousada]);
  root = await render();
  expect(hasText(root, 'Check-in con comprobante')).toBe(true);
});
