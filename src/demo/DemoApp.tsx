// Raíz de la variante «Búzios Flow DEMO» (entrada index.demo.js). Sin red ni pagos: todo es ficticio y en memoria.
// Barra superior fija con el aviso, selector de idioma pt/es y cinco pestañas. Sin dependencias de navegación: la
// pestaña activa es estado local. Las pantallas salen de DEMO_SCREENS (src/demo/screensRegistry.tsx).
import { useState } from 'react';
import { Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { DEMO_SCREENS, DEMO_TABS, type DemoTabId } from './screensRegistry';
import type { DemoLanguage } from './types';

const BANNER: Record<DemoLanguage, string> = {
  pt: 'Búzios Flow · DEMO — dados fictícios, pagamento simulado',
  es: 'Búzios Flow · DEMO — datos ficticios, pago simulado',
};

const LANGUAGES: DemoLanguage[] = ['pt', 'es'];
const ACTIVE = '#0B7A75';
const INACTIVE = '#7A8790';

export function DemoApp() {
  const [language, setLanguage] = useState<DemoLanguage>('pt');
  const [tab, setTab] = useState<DemoTabId>('home');
  const Screen = DEMO_SCREENS[tab];

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <SafeAreaView edges={['top']} style={styles.topSafe}>
        <View style={styles.banner} testID="demo-banner">
          <Text style={styles.bannerText} numberOfLines={2}>{BANNER[language]}</Text>
          <View style={styles.languages}>
            {LANGUAGES.map(code => (
              <Pressable
                key={code}
                testID={`demo-language-${code}`}
                accessibilityRole="button"
                accessibilityState={{ selected: code === language }}
                onPress={() => setLanguage(code)}
                style={[styles.language, code === language && styles.languageActive]}>
                <Text style={[styles.languageText, code === language && styles.languageTextActive]}>
                  {code.toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </SafeAreaView>
      <View style={styles.body}>
        <View style={styles.screen} testID={`demo-screen-${tab}`}>
          <Screen language={language} onNavigate={setTab} />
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
                style={styles.tab}>
                <Icon name={item.icon} size={22} color={active ? ACTIVE : INACTIVE} />
                <Text style={[styles.tabText, { color: active ? ACTIVE : INACTIVE }]}>{item.label[language]}</Text>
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
  topSafe: { backgroundColor: '#0B3954' },
  banner: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8 },
  bannerText: { flex: 1, color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  languages: { flexDirection: 'row', marginLeft: 8 },
  language: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, marginLeft: 4, borderWidth: 1, borderColor: '#FFFFFF66' },
  languageActive: { backgroundColor: '#FFFFFF' },
  languageText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  languageTextActive: { color: '#0B3954' },
  body: { flex: 1, backgroundColor: '#F6F8F9' },
  bottomSafe: { backgroundColor: '#FFFFFF', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#D5DCE0' },
  tabs: { flexDirection: 'row' },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 8 },
  tabText: { fontSize: 11, marginTop: 2, fontWeight: '600' },
});
