// Registro de las cinco pantallas de la DEMO comercial: turista (src/demo/tourist/) y negocio/CEO
// (src/demo/provider/). Este archivo solo lo importa src/demo/DemoApp.tsx (entrada index.demo.js); la app de
// producción no lo ve.
import type { ComponentType } from 'react';
import type { IconName } from '../components/Icon';
import type { DemoLanguage, Localized } from './types';
import { ProviderHubScreen } from './provider';
import { ExploreScreen, MyOrdersScreen, StoriesFeedScreen, TouristHomeScreen } from './tourist';

export type DemoTabId = 'home' | 'explore' | 'stories' | 'orders' | 'business';

export type DemoScreenProps = {
  language: DemoLanguage;
  /** Cambia de pestaña (p. ej. tras una compra simulada, ir a Pedidos). */
  onNavigate?: (tab: DemoTabId) => void;
  /** «Ver meus pedidos» (tras confirmar una compra): lleva a la pestaña Pedidos. */
  onViewOrders?: () => void;
};

export type DemoScreen = ComponentType<DemoScreenProps>;

/** Orden, texto e icono de la barra inferior. */
export const DEMO_TABS: { id: DemoTabId; label: Localized; icon: IconName }[] = [
  { id: 'home', label: { pt: 'Início', es: 'Inicio' }, icon: 'home' },
  { id: 'explore', label: { pt: 'Explorar', es: 'Explorar' }, icon: 'compass' },
  { id: 'stories', label: { pt: 'Stories', es: 'Stories' }, icon: 'heart' },
  { id: 'orders', label: { pt: 'Pedidos', es: 'Pedidos' }, icon: 'ticket' },
  { id: 'business', label: { pt: 'Negócio', es: 'Negocio' }, icon: 'chart' },
];

export const DEMO_SCREENS: Record<DemoTabId, DemoScreen> = {
  home: TouristHomeScreen,
  explore: ExploreScreen,
  stories: StoriesFeedScreen,
  orders: MyOrdersScreen,
  business: ProviderHubScreen,
};

