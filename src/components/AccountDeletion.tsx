import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Language } from '../data/homeMock';
import { portalCopy } from '../i18n/portalCopy';
import { colors } from '../theme';
import { ActionButton, portalStyles as styles } from './PortalControls';

// «Eliminar mi cuenta» (App Store 5.1.1(v), Google Play y LGPD art. 18). Plegado por defecto y con una palabra que
// hay que escribir: el servidor vuelve a comprobarla y decide si se puede (reservas en curso, rol de administración).
export function AccountDeletion({
  language,
  busy,
  onDelete,
}: {
  language: Language;
  busy: boolean;
  onDelete: (confirmation: string) => void;
}) {
  const words = portalCopy[language].deletion;
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const matches = typed.trim().toUpperCase() === words.confirmWord;

  if (!open) {
    return (
      <Pressable onPress={() => setOpen(true)} disabled={busy} accessibilityRole="button" style={local.openButton}>
        <Text style={local.openLabel}>{words.open}</Text>
      </Pressable>
    );
  }
  return (
    <View style={styles.section} accessibilityLabel={words.title}>
      <Text style={styles.sectionTitle}>{words.title}</Text>
      <Text style={styles.helper}>{words.warning}</Text>
      <TextInput
        value={typed}
        onChangeText={setTyped}
        autoCapitalize="characters"
        autoCorrect={false}
        placeholder={words.confirmLabel}
        accessibilityLabel={words.confirmLabel}
        placeholderTextColor={colors.muted}
        style={local.input}
      />
      <ActionButton title={words.confirm} onPress={() => onDelete(typed.trim().toUpperCase())} disabled={busy || !matches} />
      <ActionButton
        title={words.cancel}
        onPress={() => {
          setOpen(false);
          setTyped('');
        }}
        disabled={busy}
        secondary
      />
    </View>
  );
}

const local = StyleSheet.create({
  openButton: { alignSelf: 'center', padding: 10 },
  openLabel: { color: '#9B2C2C', fontSize: 13, fontWeight: '700' },
  input: { borderWidth: 1, borderColor: '#D9D2C3', borderRadius: 10, padding: 12, color: colors.dark, backgroundColor: colors.card },
});
