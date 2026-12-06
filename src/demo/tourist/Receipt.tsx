import { StyleSheet, Text, View } from 'react-native';
import { Icon } from '../../components/Icon';
import { colors, radius } from '../../theme';
import { DemoError } from '../storeContract';
import type { DemoLanguage, DemoOffer, DemoOrder } from '../types';
import type { TouristCopy } from './copy';
import { QrCode } from './QrCode';

export function errorMessage(error: unknown, copy: TouristCopy): string {
  if (error instanceof DemoError || (error as { code?: string })?.code) {
    const code = (error as { code: string }).code;
    return copy.errors[code] ?? copy.errors.generic;
  }
  return copy.errors.generic;
}

/** Comprobante: código BZ-XXXX-XXXX, QR de un solo uso e instrucción de check-in o de retiro. */
export function ReceiptCard({ order, offer, copy, language, qrSize = 196 }: { order: DemoOrder; offer?: DemoOffer; copy: TouristCopy; language: DemoLanguage; qrSize?: number }) {
  const isProduct = offer?.priceMode === 'product';
  return (
    <View style={styles.card}>
      <Text style={styles.label}>{copy.receiptCode}</Text>
      <Text style={styles.code} selectable accessibilityLabel={`${copy.receiptCode}: ${order.code.split('').join(' ')}`}>
        {order.code}
      </Text>
      <View style={styles.qrFrame}>
        <QrCode value={order.code} size={qrSize} label={`QR ${order.code}`} />
      </View>
      <Text style={styles.note}>{copy.showQr}</Text>
      <View style={styles.instruction}>
        <Icon name={isProduct ? 'bag' : 'ticket'} size={18} color={colors.sea} />
        <Text style={styles.instructionText}>
          {isProduct ? `${copy.pickup} ${offer?.pickupNote?.[language] ?? ''}` : copy.checkIn}
        </Text>
      </View>
      <Text style={styles.simulated}>{copy.simulatedPaymentLong}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', padding: 18, borderRadius: 16, backgroundColor: colors.card },
  label: { fontSize: 11, fontWeight: '700', color: colors.muted, letterSpacing: 0.8, textTransform: 'uppercase' },
  code: { marginTop: 6, fontSize: 24, fontWeight: '800', letterSpacing: 2, color: colors.dark, fontVariant: ['tabular-nums'] },
  qrFrame: { marginTop: 14, padding: 10, borderRadius: radius.card, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E6DDC8' },
  note: { marginTop: 10, fontSize: 12, color: colors.muted, textAlign: 'center' },
  instruction: { alignSelf: 'stretch', flexDirection: 'row', gap: 10, marginTop: 14, padding: 12, borderRadius: radius.card, backgroundColor: colors.iconSoft },
  instructionText: { flex: 1, fontSize: 13, lineHeight: 18, color: colors.text },
  simulated: { marginTop: 12, fontSize: 11, fontWeight: '700', color: '#B5462E', textAlign: 'center' },
});
