import { Linking, StyleSheet, Text, View } from 'react-native';
import type { Language } from '../data/homeMock';
import { PRIVACY_POLICY_URL, TERMS_OF_USE_URL } from '../config/legal';
import { portalCopy } from '../i18n/portalCopy';
import { colors } from '../theme';

// Aviso de aceptación (registro) o enlaces sueltos (cuenta). Sin URL configurada no muestra nada.
export function LegalLinks({ language, consent = false }: { language: Language; consent?: boolean }) {
  const words = portalCopy[language].legal;
  if (!PRIVACY_POLICY_URL || !TERMS_OF_USE_URL) return null;
  const terms = (
    <Text style={local.link} accessibilityRole="link" onPress={() => Linking.openURL(TERMS_OF_USE_URL)}>
      {words.terms}
    </Text>
  );
  const privacy = (
    <Text style={local.link} accessibilityRole="link" onPress={() => Linking.openURL(PRIVACY_POLICY_URL)}>
      {words.privacy}
    </Text>
  );
  return (
    <View>
      <Text style={local.text}>
        {consent ? `${words.consent} ` : ''}
        {terms} · {privacy}
      </Text>
    </View>
  );
}

const local = StyleSheet.create({
  text: { color: colors.muted, fontSize: 12, lineHeight: 18, textAlign: 'center' },
  link: { color: colors.sea, fontWeight: '700', textDecorationLine: 'underline' },
});
