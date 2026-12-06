// Registro de las cinco pantallas de la DEMO comercial. Hoy son de relleno: las pantallas reales se escriben en
// src/demo/tourist/ y src/demo/provider/. Para conectarlas basta con cambiar DEMO_SCREENS, p. ej.:
//
//   import { TouristHomeScreen, ExploreScreen, StoriesFeedScreen, MyOrdersScreen } from './tourist';
//   import { ProviderHubScreen } from './provider';
//   export const DEMO_SCREENS: Record<DemoTabId, DemoScreen> = {
//     home: TouristHomeScreen, explore: ExploreScreen, stories: StoriesFeedScreen,
//     orders: MyOrdersScreen, business: ProviderHubScreen,
//   };
//
// Este archivo solo lo importa src/demo/DemoApp.tsx (entrada index.demo.js); la app de producción no lo ve.
import type { ComponentType } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { IconName } from '../components/Icon';
import type { DemoLanguage, Localized } from './types';

export type DemoTabId = 'home' | 'explore' | 'stories' | 'orders' | 'business';

export type DemoScreenProps = {
  language: DemoLanguage;
  /** Cambia de pestaña (p. ej. tras una compra simulada, ir a Pedidos). */
  onNavigate?: (tab: DemoTabId) => void;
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

function placeholder(id: DemoTabId, title: Localized): DemoScreen {
  function PlaceholderScreen({ language }: DemoScreenProps) {
    return (
      <View style={styles.box} testID={`demo-screen-${id}`}>
        <Text style={styles.title}>{title[language]}</Text>
        <Text style={styles.note}>
          {language === 'pt' ? 'Tela de demonstração em preparação.' : 'Pantalla de demostración en preparación.'}
        </Text>
      </View>
    );
  }
  PlaceholderScreen.displayName = `DemoPlaceholder(${id})`;
  return PlaceholderScreen;
}

export const DEMO_SCREENS: Record<DemoTabId, DemoScreen> = {
  home: placeholder('home', { pt: 'Início', es: 'Inicio' }),
  explore: placeholder('explore', { pt: 'Explorar Búzios', es: 'Explorar Búzios' }),
  stories: placeholder('stories', { pt: 'Stories', es: 'Stories' }),
  orders: placeholder('orders', { pt: 'Meus pedidos', es: 'Mis pedidos' }),
  business: placeholder('business', { pt: 'Painel do negócio', es: 'Panel del negocio' }),
};

const styles = StyleSheet.create({
  box: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { fontSize: 22, fontWeight: '700', color: '#0B3954', marginBottom: 8 },
  note: { fontSize: 15, color: '#4A5A66', textAlign: 'center' },
});
