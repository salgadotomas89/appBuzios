import React from 'react';
import { Text } from 'react-native';
import ReactTestRenderer, { type ReactTestInstance } from 'react-test-renderer';
import App from '../App';
import * as service from '../src/lib/reservationService';

// Build release: catálogo de buziosflow sin ofertas de ejemplo (DEMO_CATALOG_ENABLED apagado).
jest.mock('../src/config/featureFlags', () => ({ SHARED_CATALOG_ENABLED: true, DEMO_CATALOG_ENABLED: false }));
jest.mock('react-native-safe-area-context', () => {
  const ReactNative = require('react');
  return {
    SafeAreaProvider: ({ children }: { children: React.ReactNode }) =>
      ReactNative.createElement(ReactNative.Fragment, null, children),
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}), removeItem: jest.fn(async () => {}) },
}));
jest.mock('../src/lib/insforge', () => ({ insforge: {}, isInsforgeConfigured: () => true }));
jest.mock('../src/lib/reservationService', () => ({
  ...jest.requireActual('../src/lib/reservationService'),
  listSharedOffers: jest.fn(),
  listPublishedAvailability: jest.fn(),
  getSharedRole: jest.fn(async () => null),
  listActivePromotions: jest.fn(async () => []),
}));

jest.mock('../src/lib/platformService', () => ({
  listOfferMedia: jest.fn(async () => []),
  listFeed: jest.fn(async () => []),
  listProviderProfiles: jest.fn(async () => []),
}));

const mocked = service as jest.Mocked<typeof service>;

function flattenText(children: unknown): string {
  if (typeof children === 'string' || typeof children === 'number') return String(children);
  if (Array.isArray(children)) return children.map(flattenText).join('');
  return '';
}

function hasText(root: ReactTestInstance, label: string) {
  return root.findAllByType(Text).some(node => flattenText(node.props.children).includes(label));
}

async function pressText(root: ReactTestInstance, label: string) {
  const textNode = root.findAllByType(Text).find(node => flattenText(node.props.children) === label);
  if (!textNode) throw new Error(`Text not found: ${label}`);
  let parent = textNode.parent;
  while (parent && typeof parent.props.onPress !== 'function') parent = parent.parent;
  await ReactTestRenderer.act(async () => parent?.props.onPress?.());
}

async function renderApp() {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<App />);
  });
  return renderer.root;
}

beforeEach(() => jest.clearAllMocks());

const realOffer = {
  id: 'o-1', provider_id: 'p-1', category: 'barcos', title: 'Escuna real',
  base_price_cents: 12550, price_mode: 'person', currency: 'BRL', published: true,
} as const;

test('release shows only published offers, no demo wording and no demo trip tab', async () => {
  mocked.listSharedOffers.mockResolvedValue([realOffer] as never);
  mocked.listPublishedAvailability.mockResolvedValue([]);
  const root = await renderApp();

  expect(hasText(root, '1 experiencias para descubrir')).toBe(true);
  expect(hasText(root, 'Mi viaje')).toBe(false);
  expect(hasText(root, '· demo')).toBe(false);
  await pressText(root, 'Explorar ofertas');
  expect(hasText(root, 'Escuna real')).toBe(true);
  expect(hasText(root, 'OFERTA PUBLICADA POR EL PROVEEDOR')).toBe(true);
  expect(hasText(root, 'EJEMPLO · NO ES UNA RESERVA REAL')).toBe(false);
  // Ninguna oferta de src/data/homeMock.ts aparece.
  const { homeMock } = jest.requireActual('../src/data/homeMock');
  for (const offer of homeMock.offers) expect(hasText(root, offer.title.es)).toBe(false);
});

test('release says the catalog failed and retries instead of falling back to sample offers', async () => {
  mocked.listSharedOffers.mockRejectedValueOnce(new Error('network down')).mockResolvedValueOnce([realOffer] as never);
  mocked.listPublishedAvailability.mockResolvedValue([]);
  const root = await renderApp();

  expect(hasText(root, 'No se pudieron cargar las ofertas. Revisa tu conexión.')).toBe(true);
  expect(hasText(root, '0 experiencias para descubrir')).toBe(true);
  await pressText(root, 'Reintentar');
  expect(mocked.listSharedOffers).toHaveBeenCalledTimes(2);
  expect(hasText(root, 'No se pudieron cargar las ofertas. Revisa tu conexión.')).toBe(false);
  expect(hasText(root, '1 experiencias para descubrir')).toBe(true);
});

test('an empty published catalog says offers are coming, shows the brand and no empty sections', async () => {
  mocked.listSharedOffers.mockResolvedValue([]);
  mocked.listPublishedAvailability.mockResolvedValue([]);
  const root = await renderApp();

  expect(hasText(root, 'Las primeras ofertas llegan pronto')).toBe(true);
  expect(hasText(root, '0 experiencias para descubrir')).toBe(false);
  expect(hasText(root, 'Ideas para tu viaje')).toBe(false);
  expect(hasText(root, 'BÚZIOS FLOW')).toBe(true);
  expect(hasText(root, 'CONNECTICAL')).toBe(false);
});
