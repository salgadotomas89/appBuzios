// Raíz de la variante «Búzios Flow DEMO» (entrada index.demo.js). Sin red ni pagos: todo es ficticio y en memoria.
// Barra superior fija con el aviso, «Reiniciar demo», selector de idioma pt/es y cinco pestañas. Sin dependencias de
// navegación: la pestaña activa es estado local. Las pantallas salen de DEMO_SCREENS (src/demo/screensRegistry.tsx).
//
// Comportamiento de sesión (docs/demo/instalacion.md §5):
// - Los pedidos, altas y cambios viven en memoria hasta «Reiniciar demo» (con confirmación) o hasta cerrar la app.
// - Al volver a primer plano, si cambió el día en Búzios (UTC−3), «hoy» y el calendario avanzan SIN borrar pedidos.
// - Atrás de Android: subpantalla interna → paso anterior; otra pestaña → Início; en Início, lo normal del sistema.
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  AppState,
  BackHandler,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { colors } from '../theme';
import { handleDemoBack } from './backHandling';
import { DEMO_SCREENS, DEMO_TABS, type DemoTabId } from './screensRegistry';
import type { DemoStore } from './storeContract';
import { demoStore } from './store';
import type { DemoLanguage } from './types';

const BANNER: Record<DemoLanguage, string> = {
  pt: 'Búzios Flow · DEMO — dados fictícios, pagamento simulado',
  es: 'Búzios Flow · DEMO — datos ficticios, pago simulado',
};

const RESET: Record<
  DemoLanguage,
  {
    button: string;
    title: string;
    body: string;
    cancel: string;
    confirm: string;
  }
> = {
  pt: {
    button: 'Reiniciar demo',
    title: 'Reiniciar a demo?',
    body: 'Apaga os pedidos, cadastros e ajustes feitos nesta sessão e volta aos dados iniciais.',
    cancel: 'Cancelar',
    confirm: 'Reiniciar',
  },
  es: {
    button: 'Reiniciar demo',
    title: '¿Reiniciar la demo?',
    body: 'Borra los pedidos, altas y ajustes hechos en esta sesión y vuelve a los datos iniciales.',
    cancel: 'Cancelar',
    confirm: 'Reiniciar',
  },
};

const LANGUAGES: DemoLanguage[] = ['pt', 'es'];
const ACTIVE = colors.sea;
const INACTIVE = colors.muted;
const HIT_SLOP = { top: 8, bottom: 8, left: 4, right: 4 };

export function DemoApp({ store = demoStore }: { store?: DemoStore }) {
  const [language, setLanguage] = useState<DemoLanguage>('pt');
  const [tab, setTab] = useState<DemoTabId>('home');
  // Cambia con cada reinicio: remonta las pantallas para cerrar hojas abiertas y limpiar su estado interno.
  const [session, setSession] = useState(0);
  const Screen = DEMO_SCREENS[tab];
  const reset = RESET[language];

  // Cambio de día en Búzios con la app en segundo plano: avanza «hoy» sin perder pedidos.
  useEffect(() => {
    store.refreshDay();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') store.refreshDay();
    });
    return () => subscription.remove();
  }, [store]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (handleDemoBack()) return true;
        if (tab !== 'home') {
          setTab('home');
          return true;
        }
        return false;
      },
    );
    return () => subscription.remove();
  }, [tab]);

  const viewOrders = useCallback(() => setTab('orders'), []);

  const confirmReset = () => {
    Alert.alert(reset.title, reset.body, [
      { text: reset.cancel, style: 'cancel' },
      {
        text: reset.confirm,
        style: 'destructive',
        onPress: () => {
          store.reset();
          setTab('home');
          setSession(s => s + 1);
        },
      },
    ]);
  };

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <SafeAreaView edges={['top']} style={styles.topSafe}>
        <View style={styles.banner} testID="demo-banner">
          <Text style={styles.bannerText} numberOfLines={2}>
            {BANNER[language]}
          </Text>
          <View style={styles.controls}>
            <Pressable
              testID="demo-reset"
              accessibilityRole="button"
              accessibilityLabel={reset.button}
              hitSlop={HIT_SLOP}
              onPress={confirmReset}
              style={({ pressed }) => [styles.reset, pressed && styles.pressed]}
            >
              <Text style={styles.resetText}>{reset.button}</Text>
            </Pressable>
            <View style={styles.languages}>
              {LANGUAGES.map(code => (
                <Pressable
                  key={code}
                  testID={`demo-language-${code}`}
                  accessibilityRole="button"
                  accessibilityLabel={code === 'pt' ? 'Português' : 'Español'}
                  accessibilityState={{ selected: code === language }}
                  hitSlop={HIT_SLOP}
                  onPress={() => setLanguage(code)}
                  style={[
                    styles.language,
                    code === language && styles.languageActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.languageText,
                      code === language && styles.languageTextActive,
                    ]}
                  >
                    {code.toUpperCase()}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </SafeAreaView>
      <View style={styles.body}>
        <View
          style={styles.screen}
          testID={`demo-screen-${tab}`}
          key={`${session}-${tab}`}
        >
          <Screen
            language={language}
            onNavigate={setTab}
            onViewOrders={viewOrders}
          />
        </View>
      </View>
      <SafeAreaView edges={['bottom']} style={styles.bottomSafe}>
        <View style={styles.tabs} accessibilityRole="tablist">
          {DEMO_TABS.map(item => {
            const active = item.id === tab;
            return (
              <Pressable
                key={item.id}
                testID={`demo-tab-${item.id}`}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => setTab(item.id)}
                style={styles.tab}
              >
                <Icon
                  name={item.icon}
                  size={22}
                  color={active ? ACTIVE : INACTIVE}
                />
                <Text
                  style={[
                    styles.tabText,
                    { color: active ? ACTIVE : INACTIVE },
                  ]}
                >
                  {item.label[language]}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

export default DemoApp;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  pressed: { opacity: 0.7 },
  topSafe: { backgroundColor: colors.dark },
  banner: { paddingHorizontal: 12, paddingTop: 4, paddingBottom: 4 },
  bannerText: {
    color: colors.onDark,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  reset: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.sand,
  },
  resetText: { color: colors.sand, fontSize: 12, fontWeight: '700' },
  languages: { flexDirection: 'row', marginLeft: 4 },
  // 36 pt visibles + hitSlop vertical de 8 → área táctil de 52 pt (mínimo 44).
  language: {
    minWidth: 44,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
    marginLeft: 4,
    borderWidth: 1,
    borderColor: colors.sand,
  },
  languageActive: {
    backgroundColor: colors.onDark,
    borderColor: colors.onDark,
  },
  languageText: { color: colors.onDark, fontSize: 13, fontWeight: '700' },
  languageTextActive: { color: colors.dark },
  body: { flex: 1, backgroundColor: colors.background },
  bottomSafe: {
    backgroundColor: colors.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.sand,
  },
  tabs: { flexDirection: 'row' },
  tab: {
    flex: 1,
    alignItems: 'center',
    minHeight: 52,
    justifyContent: 'center',
    paddingVertical: 6,
  },
  tabText: { fontSize: 11, marginTop: 2, fontWeight: '600' },
});
