// Panel del establecimiento en la DEMO: ofertas (precio, cupo/stock, promoción), pedidos recibidos, validación de
// código/QR de un solo uso y publicaciones con su rendimiento. Lee todo del almacén de la demo.
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Icon } from '../../components/Icon';
import { colors } from '../../theme';
import type { DemoStore } from '../storeContract';
import { DemoError } from '../storeContract';
import type { DemoLanguage, DemoOffer } from '../types';
import type { ProviderCopy } from './copy';
import { brl, int } from './format';
import { Badge, Button, Card, ui } from './ui';

export function promotionalPriceCents(offer: DemoOffer): number {
  const promo = offer.promotion;
  if (!promo) return offer.basePriceCents;
  if (promo.kind === 'fixed' && promo.valueCents) return Math.max(0, offer.basePriceCents - promo.valueCents);
  if (promo.valueBps) return Math.round((offer.basePriceCents * (10000 - promo.valueBps)) / 10000);
  return offer.basePriceCents;
}

function shortDate(iso: string): string {
  const [, month, day] = iso.split('-');
  return `${day}/${month}`;
}

function availability(offer: DemoOffer, t: ProviderCopy): string {
  if (offer.variants?.length) return t.panel.items(offer.variants.reduce((sum, v) => sum + v.stock, 0));
  const dates = Object.keys(offer.freeUnitsByDate ?? {}).sort();
  if (!dates.length) return '—';
  return `${t.panel.units(offer.freeUnitsByDate![dates[0]])} · ${shortDate(dates[0])}`;
}

export function ProviderPanel({ store, t, language }: { store: DemoStore; t: ProviderCopy; language: DemoLanguage }) {
  const establishmentId = store.currentEstablishmentId();
  const offers = store.offers({ establishmentId });
  const ownOfferIds = new Set(offers.map(offer => offer.id));
  const orders = store.orders().filter(order => ownOfferIds.has(order.offerId));
  const posts = store.posts({ establishmentId });
  const topPosts = new Map(store.stats(establishmentId).topPosts.map(row => [row.postId, row]));

  return (
    <View>
      <Card title={t.panel.offers} icon="ticket">
        {!offers.length ? <Text style={ui.muted}>{t.panel.noOffers}</Text> : null}
        {offers.map(offer => {
          const finalPrice = promotionalPriceCents(offer);
          return (
            <View key={offer.id} style={styles.offer}>
              <Text style={ui.strong}>{offer.title[language]}</Text>
              <Text style={ui.body}>
                {t.panel.price}: {brl(finalPrice)} {t.priceMode[offer.priceMode]}
                {finalPrice !== offer.basePriceCents ? ` (${brl(offer.basePriceCents)})` : ''}
              </Text>
              <Text style={ui.muted}>
                {t.panel.stock}: {availability(offer, t)}
              </Text>
              {offer.promotion ? (
                <Badge
                  tone="accent"
                  text={`${t.promotionKind[offer.promotion.kind]} · ${offer.promotion.label[language]}${
                    offer.promotion.remainingUnits !== undefined ? ` · ${t.panel.units(offer.promotion.remainingUnits)}` : ''
                  }`}
                />
              ) : (
                <Text style={ui.muted}>{t.panel.noPromotion}</Text>
              )}
              <View style={ui.divider} />
            </View>
          );
        })}
      </Card>

      <RedeemCard store={store} t={t} language={language} />

      <Card title={t.panel.orders} icon="bag">
        {!orders.length ? <Text style={ui.muted}>{t.panel.noOrders}</Text> : null}
        {orders.map(order => (
          <View key={order.id} style={styles.order}>
            <View style={ui.line}>
              <Text style={ui.strong}>{store.offer(order.offerId)?.title[language] ?? order.offerId}</Text>
              <Badge text={t.status[order.status]} tone={order.status === 'cancelled' ? 'sand' : 'sea'} />
            </View>
            <Text style={ui.muted}>
              {order.code} · {t.methods[order.method]}
              {order.serviceDate ? ` · ${shortDate(order.serviceDate)}` : ''}
            </Text>
            <Text style={ui.body}>{t.panel.orderLine(order.quantity, brl(order.breakdown.totalCents))}</Text>
            <Text style={ui.success}>
              {t.panel.youReceive}: {brl(order.breakdown.providerSettlementCents)}
            </Text>
          </View>
        ))}
      </Card>

      <Card title={t.panel.posts} icon="heart">
        {!posts.length ? <Text style={ui.muted}>{t.panel.noPosts}</Text> : null}
        {posts.map(post => {
          const perf = topPosts.get(post.id);
          return (
            <View key={post.id} style={styles.post}>
              <View
                style={[styles.thumb, { backgroundColor: post.image.tone }]}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              >
                <Icon name={post.image.icon} size={22} color={colors.onDark} />
              </View>
              <View style={styles.postText}>
                <Text style={ui.body} numberOfLines={2}>
                  {post.caption[language]}
                </Text>
                <Text style={ui.muted}>
                  {post.kind === 'story' ? t.panel.story : t.panel.post} · {t.source[post.source]}
                  {post.sponsored ? ` · ${t.panel.sponsored}` : ''}
                </Text>
                <Text style={ui.muted}>
                  {int(post.likes)} {t.panel.likes}
                  {perf ? ` · ${int(perf.views)} ${t.panel.views} · ${int(perf.orders)} ${t.panel.ordersShort}` : ''}
                </Text>
              </View>
            </View>
          );
        })}
      </Card>
    </View>
  );
}

function RedeemCard({ store, t, language }: { store: DemoStore; t: ProviderCopy; language: DemoLanguage }) {
  const [code, setCode] = useState('');
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  function redeem() {
    const normalized = code.trim().toUpperCase();
    if (!normalized) {
      setResult({ ok: false, text: t.panel.redeemEmpty });
      return;
    }
    try {
      const order = store.redeemCode(normalized);
      setResult({ ok: true, text: t.panel.redeemOk(order.code, store.offer(order.offerId)?.title[language] ?? order.offerId) });
      setCode('');
    } catch (error) {
      const used = error instanceof DemoError && error.code === 'code_already_used';
      setResult({ ok: false, text: used ? t.panel.redeemUsed : t.panel.redeemNotFound });
    }
  }

  return (
    <Card title={t.panel.redeemTitle} icon="qr">
      <Text style={ui.muted}>{t.panel.redeemHint}</Text>
      <TextInput
        value={code}
        onChangeText={value => {
          setCode(value);
          setResult(null);
        }}
        placeholder={t.panel.redeemPlaceholder}
        placeholderTextColor={colors.muted}
        autoCapitalize="characters"
        autoCorrect={false}
        accessibilityLabel={t.panel.redeemTitle}
        style={ui.input}
        onSubmitEditing={redeem}
        returnKeyType="done"
      />
      <Button title={t.panel.redeemButton} onPress={redeem} icon="check" />
      {result ? (
        <Text style={result.ok ? ui.success : ui.error} accessibilityLiveRegion="polite">
          {result.text}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  offer: { gap: 4, paddingVertical: 6 },
  order: { gap: 2, paddingVertical: 6 },
  post: { flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 4 },
  thumb: { width: 48, height: 48, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  postText: { flex: 1, gap: 2 },
});
