// Pedidos y reservas del turista: estado, QR, cancelación y «Minha economia Flow».
import { memo, useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/Icon';
import { colors, radius } from '../../theme';
import type { DemoStore } from '../storeContract';
import type { DemoLanguage, DemoOrder } from '../types';
import { copyFor, type TouristCopy } from './copy';
import { money, shortDate, useTouristStore } from './pricing';
import { errorMessage, ReceiptCard } from './Receipt';
import { DemoRibbon, IconButton, palette, ToneArt } from './ui';

export type MyOrdersScreenProps = { language?: DemoLanguage; onClose?: () => void };

export function MyOrdersScreen({ language = 'pt', onClose }: MyOrdersScreenProps) {
  const copy = copyFor(language);
  const insets = useSafeAreaInsets();
  const { store, revision } = useTouristStore();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const orders = useMemo(() => [...store.orders()], [store, revision]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const savings = useMemo(() => store.savings(), [store, revision]);

  const shareSavings = () => {
    Share.share({ message: copy.savingsMessage(money(savings.totalSavedCents)) }).catch(() => undefined);
  };

  const renderItem = useCallback(
    ({ item }: { item: DemoOrder }) => <OrderCard order={item} store={store} copy={copy} language={language} status={item.status} />,
    [store, copy, language],
  );

  const header = (
    <View>
      <View style={styles.savings}>
        <View style={styles.savingsTop}>
          <Icon name="percent" size={20} color={colors.sand} />
          <Text style={styles.savingsTitle}>{copy.savingsTitle}</Text>
        </View>
        <Text style={styles.savingsValue} testID="savings-total">
          {money(savings.totalSavedCents)}
        </Text>
        <Text style={styles.savingsNote}>{copy.savingsNote(savings.ordersWithSavings)}</Text>
        <Pressable onPress={shareSavings} accessibilityRole="button" accessibilityLabel={copy.shareSavings} style={({ pressed }) => [styles.savingsButton, pressed && styles.pressed]}>
          <Icon name="share" size={16} color={colors.dark} />
          <Text style={styles.savingsButtonText}>{copy.shareSavings}</Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <View style={styles.screen}>
      {/* Como pestaña, DemoApp ya consume el área segura superior; a pantalla completa (onClose) se respeta aquí. */}
      <DemoRibbon copy={copy} style={{ paddingTop: (onClose ? insets.top : 0) + 5 }} />
      <View style={styles.topBar}>
        {onClose ? <IconButton icon="chevron" flip label={copy.back} onPress={onClose} /> : null}
        <Text style={styles.title} accessibilityRole="header">
          {copy.ordersTitle}
        </Text>
      </View>
      <FlatList
        data={orders}
        keyExtractor={o => o.id}
        renderItem={renderItem}
        extraData={revision}
        ListHeaderComponent={header}
        ItemSeparatorComponent={Separator}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 40 }]}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Icon name="ticket" size={40} color={colors.muted} />
            <Text style={styles.emptyText}>{copy.noOrders}</Text>
          </View>
        }
      />
    </View>
  );
}

const OrderCard = memo(function OrderCardView({
  order,
  store,
  copy,
  language,
}: {
  order: DemoOrder;
  store: DemoStore;
  copy: TouristCopy;
  language: DemoLanguage;
  /** Se pasa aparte para que memo detecte el cambio de estado (el pedido puede mutar en el almacén). */
  status: DemoOrder['status'];
}) {
  const offer = store.offer(order.offerId);
  const establishment = offer ? store.establishment(offer.establishmentId) : undefined;
  const [expanded, setExpanded] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const variant = offer?.variants?.find(v => v.id === order.variantId);
  const confirmed = order.status === 'confirmed';
  const statusStyle = order.status === 'cancelled' ? styles.statusCancelled : confirmed ? styles.statusConfirmed : styles.statusDone;

  const cancel = () => {
    try {
      store.cancelOrder(order.id);
      setConfirming(false);
      setExpanded(false);
    } catch (e) {
      setError(errorMessage(e, copy));
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.cardRow}>
        {offer ? <ToneArt tone={offer.image.tone} icon={offer.image.icon} height={64} iconSize={18} style={styles.thumb} /> : null}
        <View style={styles.flex}>
          <Text style={styles.cardEst} numberOfLines={1}>
            {establishment?.name}
          </Text>
          <Text style={styles.cardTitle} numberOfLines={2}>
            {offer?.title[language] ?? order.offerId}
          </Text>
          <Text style={styles.cardMeta}>
            {[
              order.serviceDate ? shortDate(order.serviceDate, language) : undefined,
              order.nights ? `${order.nights} ${copy.nights.toLowerCase()}` : undefined,
              variant?.label[language],
              `×${order.quantity}`,
              copy.methods[order.method],
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
        <View style={styles.right}>
          <View style={[styles.status, statusStyle]}>
            <Text style={styles.statusText}>{copy.status[order.status]}</Text>
          </View>
          <Text style={styles.total}>{money(order.breakdown.totalCents)}</Text>
        </View>
      </View>
      <Text style={styles.code} selectable>
        {order.code}
      </Text>
      <View style={styles.buttons}>
        {order.status !== 'cancelled' ? (
          <Pressable
            onPress={() => setExpanded(v => !v)}
            accessibilityRole="button"
            accessibilityLabel={`${expanded ? copy.hideCode : copy.showCode} ${order.code}`}
            style={styles.smallButton}>
            <Icon name="qr" size={16} color={colors.sea} />
            <Text style={styles.smallButtonText}>{expanded ? copy.hideCode : copy.showCode}</Text>
          </Pressable>
        ) : null}
        {confirmed && !confirming ? (
          <Pressable onPress={() => setConfirming(true)} accessibilityRole="button" accessibilityLabel={`${copy.cancel} ${order.code}`} style={styles.smallButton}>
            <Text style={[styles.smallButtonText, styles.danger]}>{copy.cancel}</Text>
          </Pressable>
        ) : null}
        {confirming ? (
          <>
            <Pressable onPress={cancel} accessibilityRole="button" accessibilityLabel={copy.confirmCancel} style={[styles.smallButton, styles.dangerButton]}>
              <Text style={[styles.smallButtonText, styles.onDark]}>{copy.confirmCancel}</Text>
            </Pressable>
            <Pressable onPress={() => setConfirming(false)} accessibilityRole="button" accessibilityLabel={copy.keep} style={styles.smallButton}>
              <Text style={styles.smallButtonText}>{copy.keep}</Text>
            </Pressable>
          </>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {expanded && order.status !== 'cancelled' ? (
        <View style={styles.receipt}>
          <ReceiptCard order={order} offer={offer} copy={copy} language={language} qrSize={170} />
        </View>
      ) : null}
    </View>
  );
});

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  pressed: { opacity: 0.8 },
  onDark: { color: colors.onDark },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingTop: 10 },
  title: { flex: 1, fontSize: 28, fontFamily: 'Georgia', color: colors.text },
  list: { paddingHorizontal: 20, paddingTop: 12 },
  savings: { marginBottom: 18, padding: 20, borderRadius: 18, backgroundColor: colors.dark },
  savingsTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  savingsTitle: { fontSize: 13, fontWeight: '800', color: colors.sand, letterSpacing: 0.6, textTransform: 'uppercase' },
  savingsValue: { marginTop: 8, fontSize: 36, fontWeight: '800', color: colors.onDark, fontVariant: ['tabular-nums'] },
  savingsNote: { marginTop: 4, fontSize: 12, color: colors.sand },
  savingsButton: { alignSelf: 'flex-start', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: colors.sand },
  savingsButtonText: { fontSize: 13, fontWeight: '800', color: colors.dark },
  separator: { height: 12 },
  card: { padding: 14, borderRadius: 16, backgroundColor: colors.card },
  cardRow: { flexDirection: 'row', gap: 12 },
  thumb: { width: 64 },
  cardEst: { fontSize: 11, fontWeight: '700', color: colors.sea },
  cardTitle: { marginTop: 2, fontSize: 15, fontWeight: '700', color: colors.text },
  cardMeta: { marginTop: 4, fontSize: 11, color: colors.muted },
  right: { alignItems: 'flex-end', gap: 6 },
  status: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill },
  statusConfirmed: { backgroundColor: colors.sea },
  statusCancelled: { backgroundColor: palette.danger },
  statusDone: { backgroundColor: colors.muted },
  statusText: { fontSize: 10, fontWeight: '800', color: colors.onDark },
  total: { fontSize: 14, fontWeight: '800', color: colors.dark, fontVariant: ['tabular-nums'] },
  code: { marginTop: 10, fontSize: 13, fontWeight: '800', letterSpacing: 1.5, color: colors.text },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  smallButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.iconSoft },
  smallButtonText: { fontSize: 13, fontWeight: '700', color: colors.sea },
  danger: { color: palette.danger },
  dangerButton: { backgroundColor: palette.danger },
  error: { marginTop: 8, fontSize: 12, fontWeight: '700', color: palette.danger },
  receipt: { marginTop: 12 },
  empty: { alignItems: 'center', gap: 12, paddingVertical: 40 },
  emptyText: { fontSize: 15, color: colors.muted, textAlign: 'center' },
});
