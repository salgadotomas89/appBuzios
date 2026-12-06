// Centro del empresario y del CEO en la DEMO comercial de Búzios Flow. Navegación interna por estado (sin librería
// de navegación): selector de perfil (Empresário | CEO), de establecimiento demo, de idioma y pestañas.
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme';
import { useDemoBackHandler } from '../backHandling';
import { useDemoStore } from '../useDemoStore';
import type { DemoLanguage, DemoPlanId } from '../types';
import { CeoPanel } from './CeoPanel';
import { providerCopy } from './copy';
import { FinanceSimulator } from './FinanceSimulator';
import { PlansScreen } from './PlansScreen';
import { ProviderPanel } from './ProviderPanel';
import { RegistrationWizard } from './RegistrationWizard';
import { StatsPanel } from './StatsPanel';
import { Badge, Chip, ui } from './ui';

type Tab = 'panel' | 'stats' | 'finance' | 'signup' | 'plans' | 'ceo';
type HubRole = 'proveedor' | 'ceo';

const PROVIDER_TABS: Tab[] = ['panel', 'stats', 'finance', 'signup', 'plans'];
const CEO_TABS: Tab[] = ['ceo', 'finance', 'plans', 'signup'];

export function ProviderHubScreen({ language: languageProp }: { language?: DemoLanguage }) {
  const initialLanguage = languageProp ?? 'pt';
  // Con idioma fijado por el contenedor (DemoApp) se oculta el selector propio.
  const controlled = languageProp !== undefined;
  const store = useDemoStore();
  const [language, setLanguage] = useState<DemoLanguage>(initialLanguage);
  useEffect(() => setLanguage(initialLanguage), [initialLanguage]);
  const role: HubRole = store.role() === 'ceo' ? 'ceo' : 'proveedor';
  const tabs = role === 'ceo' ? CEO_TABS : PROVIDER_TABS;
  const [tab, setTab] = useState<Tab>(tabs[0]);
  const activeTab = tabs.includes(tab) ? tab : tabs[0];
  const [chosenPlan, setChosenPlan] = useState<DemoPlanId | null>(null);
  const t = providerCopy[language];
  const currentId = store.currentEstablishmentId();
  // El establecimiento activo puede estar lejos en la lista horizontal: se desplaza hasta él al cambiar.
  const establishmentScroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const chipOffsets = useRef<Record<string, number>>({});
  const [scrolledTo, setScrolledTo] = useState<string | null>(null);
  function revealCurrent() {
    const x = chipOffsets.current[currentId];
    if (x === undefined || scrolledTo === currentId) return;
    establishmentScroller.current?.scrollTo({ x: Math.max(0, x - 16), animated: false });
    setScrolledTo(currentId);
  }

  // Atrás de Android: desde una pestaña interna vuelve a la primera (Painel o Visão CEO) antes de salir de Negócio.
  useDemoBackHandler(() => {
    if (activeTab === tabs[0]) return false;
    setTab(tabs[0]);
    return true;
  }, 1);

  function switchRole(next: HubRole) {
    store.setRole(next);
    setTab(next === 'ceo' ? CEO_TABS[0] : PROVIDER_TABS[0]);
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Badge tone="accent" text={t.demoBadge} />
          {controlled ? null : (
            <View style={styles.langs} accessibilityLabel={t.language}>
              <Chip onDark label="PT" accessibilityLabel="Português" selected={language === 'pt'} onPress={() => setLanguage('pt')} />
              <Chip onDark label="ES" accessibilityLabel="Español" selected={language === 'es'} onPress={() => setLanguage('es')} />
            </View>
          )}
        </View>
        <Text style={styles.title} accessibilityRole="header">
          {t.hubTitle}
        </Text>
        <Text style={styles.subtitle}>{t.hubSubtitle}</Text>
        <Text style={styles.headerLabel}>{t.roleLabel}</Text>
        <View style={ui.row}>
          <Chip onDark label={t.roles.proveedor} selected={role === 'proveedor'} onPress={() => switchRole('proveedor')} />
          <Chip onDark label={t.roles.ceo} selected={role === 'ceo'} onPress={() => switchRole('ceo')} />
        </View>
        {role === 'proveedor' ? (
          <>
            <Text style={styles.headerLabel}>{t.establishment}</Text>
            <ScrollView
              ref={establishmentScroller}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.hScroll}
              onContentSizeChange={revealCurrent}
            >
              {store.establishments().map(item => (
                <View
                  key={item.id}
                  onLayout={event => {
                    chipOffsets.current[item.id] = event.nativeEvent.layout.x;
                    if (item.id === currentId) revealCurrent();
                  }}
                >
                  <Chip
                    onDark
                    label={item.name}
                    selected={item.id === currentId}
                    onPress={() => {
                      setScrolledTo(item.id);
                      store.setCurrentEstablishment(item.id);
                    }}
                  />
                </View>
              ))}
            </ScrollView>
          </>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabBar}
        contentContainerStyle={styles.hScroll}
        accessibilityRole="tablist"
      >
        {tabs.map(item => (
          <Chip key={item} label={t.tabs[item]} selected={activeTab === item} onPress={() => setTab(item)} />
        ))}
      </ScrollView>

      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag">
        {activeTab === 'panel' ? <ProviderPanel store={store} t={t} language={language} /> : null}
        {activeTab === 'stats' ? <StatsPanel store={store} t={t} language={language} /> : null}
        {activeTab === 'finance' ? <FinanceSimulator store={store} t={t} /> : null}
        {activeTab === 'signup' ? (
          <RegistrationWizard
            store={store}
            t={t}
            language={language}
            plan={chosenPlan ?? 'basico'}
            onPlanChange={setChosenPlan}
            onOpenPanel={id => {
              store.setRole('proveedor');
              store.setCurrentEstablishment(id);
              setTab('panel');
            }}
          />
        ) : null}
        {activeTab === 'plans' ? <PlansScreen store={store} t={t} language={language} chosen={chosenPlan} onChoose={setChosenPlan} /> : null}
        {activeTab === 'ceo' ? <CeoPanel store={store} t={t} language={language} /> : null}
        <Text style={styles.footer}>{t.demoBadge}</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { backgroundColor: colors.dark, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12, gap: 8 },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  langs: { flexDirection: 'row', gap: 6 },
  title: { fontSize: 22, fontWeight: '800', color: colors.onDark },
  subtitle: { fontSize: 14, color: colors.sand },
  headerLabel: { fontSize: 12, fontWeight: '700', color: colors.sand, textTransform: 'uppercase' },
  hScroll: { gap: 8, paddingRight: 16 },
  tabBar: { flexGrow: 0, paddingHorizontal: 16, paddingVertical: 10 },
  body: { flex: 1 },
  bodyContent: { paddingHorizontal: 16, paddingBottom: 32 },
  footer: { textAlign: 'center', fontSize: 12, color: colors.muted, marginTop: 8 },
});
