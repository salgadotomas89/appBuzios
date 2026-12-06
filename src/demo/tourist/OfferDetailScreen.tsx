// Detalle de oferta + flujo de reserva/compra (detalle → revisión → comprobante) con navegación interna por estado.
import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { Modal, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/Icon';
import { colors, radius } from '../../theme';
import type { QuoteInput } from '../storeContract';
import type { DemoLanguage, DemoOrder, DemoPaymentMethod } from '../types';
import { copyFor, type TouristCopy } from './copy';
import {
  creditedReference,
  defaultQuoteInput,
  demoLink,
  INSTALLMENTS,
  initials,
  installmentsLabel,
  money,
  openDates,
  PAYMENT_METHODS,
  promoInfo,
  safeQuote,
  dateParts,
  shortDate,
  useTouristStore,
} from './pricing';
import { errorMessage, ReceiptCard } from './Receipt';
import { Badge, Chip, DemoRibbon, IconButton, palette, PrimaryButton, RatingTag, SecondaryButton, Stepper, ToneArt, ui } from './ui';
import type { DemoQuote } from '../storeContract';

export type OfferDetailProps = {
  offerId: string;
  /** Publicación de la que viene el turista (atribución en el pedido). */
  originPostId?: string;
  language?: DemoLanguage;
  onClose?: () => void;
  onViewOrders?: () => void;
  /**
   * Botón atrás (Android) cuando el detalle va dentro de un Modal: el contenedor llama a `backRef.current()` y, si
   * devuelve true, la pantalla ya retrocedió un paso (revisión → detalle) y no hay que cerrar.
   */
  backRef?: MutableRefObject<(() => boolean) | null>;
};

type Step = 'detail' | 'review' | 'receipt';

export function OfferDetailScreen({ offerId, originPostId, language = 'pt', onClose, onViewOrders, backRef }: OfferDetailProps) {
  const copy = copyFor(language);
  const insets = useSafeAreaInsets();
  const { store, revision } = useTouristStore();
  const offer = store.offer(offerId);
  const [step, setStep] = useState<Step>('detail');
  const [input, setInput] = useState<QuoteInput | undefined>(() => (offer ? defaultQuoteInput(offer) : undefined));
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [order, setOrder] = useState<DemoOrder>();
  const [error, setError] = useState<string>();
  const [showLink, setShowLink] = useState(false);
  // Bloquea el doble toque en «Confirmar»: el ref corta en el mismo ciclo, el estado deshabilita el botón.
  const placingRef = useRef(false);
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    if (!backRef) return undefined;
    backRef.current = () => {
      if (step === 'review') {
        setStep('detail');
        return true;
      }
      return false;
    };
    return () => {
      backRef.current = null;
    };
  }, [backRef, step]);

  // Total final por medio de pago (lo que el turista ve antes de elegir).
  const quotes = useMemo(() => {
    const byMethod = {} as Record<DemoPaymentMethod, DemoQuote | undefined>;
    if (input) PAYMENT_METHODS.forEach(m => (byMethod[m] = safeQuote(store, { ...input, method: m })));
    return byMethod;
    // revision: el cupo puede cambiar tras otra compra
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, input, revision]);

  const update = useCallback((patch: Partial<QuoteInput>) => {
    setError(undefined);
    setInput(prev => (prev ? { ...prev, ...patch } : prev));
  }, []);

  if (!offer || !input) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + 20 }]}>
        <Text style={styles.title}>{copy.errors.generic}</Text>
        {onClose ? <SecondaryButton label={copy.back} onPress={onClose} /> : null}
      </View>
    );
  }

  const establishment = store.establishment(offer.establishmentId);
  const category = store.categories().find(c => c.id === offer.categoryId);
  const selected = quotes[input.method];
  const reference = creditedReference(offer, selected);
  const isProduct = offer.priceMode === 'product';
  const adult = (offer.minAge ?? 0) >= 18;
  const favorite = store.isFavorite(offer.id);
  const following = establishment ? store.isFollowing(establishment.id) : false;
  const link = demoLink('offer', offer.id);
  const title = offer.title[language];
  const ctaVerb = isProduct ? copy.buy : copy.reserve;
  const promo = promoInfo(offer, selected, store.today(), language);

  // Toda la ventana de venta (30 días): la reserva anticipada exige fechas a 7–14 días o más.
  const dates = openDates(offer);
  const freeOnDate = input.serviceDate ? offer.freeUnitsByDate?.[input.serviceDate] ?? 0 : 0;
  const variant = offer.variants?.find(v => v.id === input.variantId);
  const maxQuantity = Math.max(1, Math.min(10, isProduct ? variant?.stock ?? 1 : freeOnDate || 1));

  // Motivo concreto cuando la selección no se puede cotizar (sin cupo en alguna noche, sin stock…).
  let quoteError: string | undefined;
  if (!selected) {
    try {
      store.quote(input);
    } catch (e) {
      quoteError = errorMessage(e, copy);
    }
  }

  const share = () => {
    Share.share({ message: copy.shareMessage(title, selected ? money(selected.totalCents) : '', link), url: link, title }).catch(() => undefined);
  };

  const confirm = () => {
    if (placingRef.current || order) return;
    placingRef.current = true;
    setPlacing(true);
    try {
      const placed = store.placeOrder({ ...input, originPostId });
      setOrder(placed);
      setStep('receipt');
    } catch (e) {
      placingRef.current = false;
      setPlacing(false);
      setError(errorMessage(e, copy));
    }
  };

  const goReview = () => {
    if (!selected) {
      // Recalcular para mostrar el motivo concreto (sin cupo, falta fecha…).
      try {
        store.quote(input);
      } catch (e) {
        setError(errorMessage(e, copy));
      }
      return;
    }
    setStep('review');
  };

  const header = (
    <View style={[styles.topBar, { paddingTop: insets.top + 6 }]}>
      {onClose || step !== 'detail' ? (
        <IconButton
          icon="chevron"
          flip
          label={copy.back}
          onPress={() => {
            if (step === 'review') setStep('detail');
            else onClose?.();
          }}
        />
      ) : (
        <View style={styles.topSpacer} />
      )}
      <Text style={styles.topTitle} numberOfLines={1}>
        {establishment?.name}
      </Text>
      <IconButton icon="share" label={copy.share} onPress={share} />
      <IconButton icon="heart" label={favorite ? copy.favorited : copy.favorite} active={favorite} onPress={() => store.toggleFavorite(offer.id)} />
    </View>
  );

  if (step === 'receipt' && order) {
    return (
      <View style={styles.screen}>
        <DemoRibbon copy={copy} style={{ paddingTop: insets.top + 5 }} />
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
          <View style={styles.successHero}>
            <View style={styles.successMark}>
              <Icon name="check" size={30} color={colors.onDark} />
            </View>
            <Text style={styles.successTitle} accessibilityRole="header">
              {isProduct ? copy.purchaseTitle : copy.receiptTitle}
            </Text>
            <Text style={styles.successSub}>
              {title} · {money(order.breakdown.totalCents)} · {copy.methods[order.method]}
            </Text>
          </View>
          <ReceiptCard order={order} offer={offer} copy={copy} language={language} />
          <PrimaryButton label={copy.done} onPress={() => onClose?.()} style={styles.gapTop} />
          {onViewOrders ? <SecondaryButton label={copy.viewOrders} icon="ticket" onPress={onViewOrders} /> : null}
        </ScrollView>
      </View>
    );
  }

  if (step === 'review' && selected) {
    return (
      <View style={styles.screen}>
        {header}
        <DemoRibbon copy={copy} />
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
          <Text style={styles.title} accessibilityRole="header">
            {copy.review}
          </Text>
          <View style={styles.panel}>
            <Text style={styles.reviewTitle}>{title}</Text>
            <Text style={styles.reviewLine}>{establishment?.name}</Text>
            {input.serviceDate ? <Text style={styles.reviewLine}>{copy.date}: {shortDate(input.serviceDate, language)}</Text> : null}
            {offer.priceMode === 'night' ? <Text style={styles.reviewLine}>{copy.nights}: {input.nights}</Text> : null}
            {variant ? <Text style={styles.reviewLine}>{copy.variant}: {variant.label[language]}</Text> : null}
            <Text style={styles.reviewLine}>{copy.quantityByMode[offer.priceMode]}: {input.quantity}</Text>
            <Text style={styles.reviewLine}>{copy.paymentMethod}: {copy.methods[input.method]}</Text>
          </View>
          <Breakdown quote={selected} copy={copy} method={input.method} />
          <View style={styles.simulatedBox}>
            <Icon name="shield" size={18} color={palette.danger} />
            <Text style={styles.simulatedText}>{copy.simulatedPaymentLong}</Text>
          </View>
          {adult ? (
            <Pressable
              onPress={() => setAgeConfirmed(v => !v)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: ageConfirmed }}
              accessibilityLabel={copy.confirmAge}
              style={styles.checkRow}>
              <View style={[styles.checkbox, ageConfirmed && styles.checkboxOn]}>{ageConfirmed ? <Icon name="check" size={16} color={colors.onDark} /> : null}</View>
              <Text style={styles.checkText}>{copy.confirmAge}</Text>
            </Pressable>
          ) : null}
          {error ? <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text> : null}
          <PrimaryButton
            label={`${copy.confirm} · ${money(selected.totalCents)}`}
            onPress={confirm}
            disabled={(adult && !ageConfirmed) || placing}
            style={styles.gapTop}
          />
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      {header}
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 120 }]}>
        <ToneArt tone={offer.image.tone} icon={offer.image.icon} height={220} rounded={16} iconSize={44}>
          <View style={styles.heroBadges}>
            {category ? <Badge label={category.label[language]} tone="dark" /> : null}
            {promo.state === 'applied' ? <Badge label={promo.label} /> : null}
            {promo.state === 'condition' ? <Badge label={promo.label} tone="dark" /> : null}
            {adult ? <Badge label={copy.adultsOnly} tone="adult" /> : null}
          </View>
          <View style={styles.heroDemo}>
            <Badge label={copy.demoBanner} tone="light" />
          </View>
        </ToneArt>

        {establishment ? (
          <View style={styles.estRow}>
            <View style={[styles.avatar, { backgroundColor: offer.image.tone }]}>
              <Text style={styles.avatarText}>{initials(establishment.name)}</Text>
            </View>
            <View style={styles.flex}>
              <Text style={styles.estName} numberOfLines={1}>
                {establishment.name} {establishment.verified ? <Text style={styles.verified}>✓ {copy.verified}</Text> : null}
              </Text>
              <Text style={styles.estMeta} numberOfLines={1}>
                {establishment.neighborhood} · {copy.followers(establishment.followers + (following ? 1 : 0))}
              </Text>
            </View>
            <Pressable
              onPress={() => store.toggleFollow(establishment.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: following }}
              accessibilityLabel={`${following ? copy.following : copy.follow} ${establishment.name}`}
              style={[styles.followButton, following && styles.followButtonOn]}>
              <Text style={[styles.followText, following && styles.followTextOn]}>{following ? copy.following : copy.follow}</Text>
            </Pressable>
          </View>
        ) : null}

        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        <RatingTag offer={offer} copy={copy} />
        {originPostId ? <Text style={styles.attribution}>{copy.attribution}</Text> : null}

        <View style={styles.priceBlock}>
          {reference ? (
            <Text style={styles.reference} accessibilityLabel={`${copy.regularPrice} ${money(reference)}`}>
              {copy.regularPrice} <Text style={styles.struck}>{money(reference)}</Text>
            </Text>
          ) : promo.state === 'applied' ? (
            <Text style={styles.promoRate}>{copy.promoRate}</Text>
          ) : promo.state === 'condition' ? (
            <Text style={styles.promoCondition} testID="promo-condition">
              {promo.label}
            </Text>
          ) : null}
          <Text style={styles.bigPrice} testID="detail-total">
            {selected ? money(selected.totalCents) : '—'}
          </Text>
          <Text style={styles.priceNote}>
            {copy.finalPrice} · {copy.methods[input.method]} · {money(offer.basePriceCents)} {copy.unitByMode[offer.priceMode]}
          </Text>
          {selected?.savingsCents ? <Text style={styles.savings}>{copy.youSave(money(selected.savingsCents))}</Text> : null}
        </View>

        <Text style={styles.sectionTitle}>{copy.about}</Text>
        <Text style={styles.body}>{offer.description[language]}</Text>
        {establishment ? <Text style={[styles.body, styles.gapSmall]}>{establishment.description[language]}</Text> : null}
        {offer.tags.length ? (
          <View style={styles.tags}>
            {offer.tags.map(tag => (
              <View key={tag.pt} style={styles.tag}>
                <Text style={styles.tagText}>{tag[language]}</Text>
              </View>
            ))}
          </View>
        ) : null}
        {isProduct && offer.pickupNote ? (
          <View style={styles.pickup}>
            <Icon name="bag" size={18} color={colors.sea} />
            <Text style={styles.pickupText}>
              {copy.pickup} {offer.pickupNote[language]}
            </Text>
          </View>
        ) : null}

        {isProduct ? (
          <>
            <Text style={styles.sectionTitle}>{copy.variant}</Text>
            <View style={styles.wrap}>
              {offer.variants?.map(v => (
                <Chip
                  key={v.id}
                  label={`${v.label[language]} · ${v.stock > 0 ? copy.inStock(v.stock) : copy.outOfStock}`}
                  active={v.id === input.variantId}
                  onPress={v.stock > 0 ? () => update({ variantId: v.id, quantity: 1 }) : undefined}
                />
              ))}
            </View>
          </>
        ) : (
          <>
            <Text style={styles.sectionTitle}>{copy.date}</Text>
            <ScrollView horizontal style={ui.hScroller} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dates}>
              {dates.map(d => {
                const free = offer.freeUnitsByDate?.[d] ?? 0;
                const p = dateParts(d, language);
                const active = d === input.serviceDate;
                return (
                  <Pressable
                    key={d}
                    disabled={free <= 0}
                    onPress={() => update({ serviceDate: d, quantity: Math.min(input.quantity, Math.max(1, free)) })}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active, disabled: free <= 0 }}
                    accessibilityLabel={`${shortDate(d, language)}, ${free > 0 ? copy.spotsLeft(free) : copy.unavailable}`}
                    style={[styles.date, active && styles.dateActive, free <= 0 && styles.dateOff]}>
                    <Text style={[styles.dateWeek, active && styles.onDark]}>{p.weekday}</Text>
                    <Text style={[styles.dateDay, active && styles.onDark]}>{p.day}</Text>
                    <Text style={[styles.dateMonth, active && styles.onDark]}>{p.month}</Text>
                    <Text style={[styles.dateFree, active && styles.onDark]}>{free > 0 ? free : '—'}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            {offer.priceMode === 'night' ? (
              <Stepper label={copy.nights} value={input.nights ?? 1} min={1} max={14} onChange={n => update({ nights: n })} />
            ) : null}
          </>
        )}
        <Stepper label={copy.quantityByMode[offer.priceMode]} value={input.quantity} min={1} max={maxQuantity} onChange={q => update({ quantity: q })} />

        <Text style={styles.sectionTitle}>{copy.paymentMethod}</Text>
        <View style={styles.methods} accessibilityRole="radiogroup">
          {PAYMENT_METHODS.map(m => {
            const q = quotes[m];
            const active = m === input.method;
            const n = INSTALLMENTS[m];
            return (
              <Pressable
                key={m}
                onPress={() => update({ method: m })}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                accessibilityLabel={`${copy.methods[m]}, ${copy.total} ${q ? money(q.totalCents) : '—'}`}
                testID={`method-${m}`}
                style={[styles.method, active && styles.methodActive]}>
                <View style={[styles.radio, active && styles.radioOn]}>{active ? <View style={styles.radioDot} /> : null}</View>
                <View style={styles.flex}>
                  <Text style={styles.methodName}>{copy.methods[m]}</Text>
                  {n && q ? <Text style={styles.methodSub}>{installmentsLabel(q.totalCents, n)}</Text> : null}
                </View>
                <Text style={styles.methodTotal}>{q ? money(q.totalCents) : '—'}</Text>
              </Pressable>
            );
          })}
        </View>
        {selected ? <Breakdown quote={selected} copy={copy} method={input.method} /> : null}
        <Text style={styles.simulatedSmall}>{copy.simulatedPaymentLong}</Text>

        <View style={styles.shareRow}>
          <SecondaryButton label={copy.share} icon="share" onPress={share} />
          <SecondaryButton label={copy.copyLink} onPress={() => setShowLink(v => !v)} />
        </View>
        {showLink ? (
          <View style={styles.linkBox}>
            <Text style={styles.linkNote}>{copy.demoLink}</Text>
            <Text selectable style={styles.link}>
              {link}
            </Text>
          </View>
        ) : null}
        {error || quoteError ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {error ?? quoteError}
          </Text>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.flex}>
          <Text style={styles.footerLabel}>
            {copy.total} · {copy.methods[input.method]}
          </Text>
          <Text style={styles.footerTotal}>{selected ? money(selected.totalCents) : '—'}</Text>
        </View>
        <PrimaryButton label={ctaVerb} onPress={goReview} disabled={!selected} style={styles.footerButton} />
      </View>
    </View>
  );
}

/** Desglose del turista: nunca incluye la comisión ni la liquidación del proveedor. */
export function Breakdown({ quote, copy, method }: { quote: DemoQuote; copy: TouristCopy; method: DemoPaymentMethod }) {
  const rows: [string, number][] = [
    [copy.subtotal, quote.subtotalCents],
    [copy.serviceFee, quote.travelerFeeCents],
    [copy.processing, quote.travelerProcessingCents],
  ];
  return (
    <View style={styles.breakdown} testID="breakdown">
      {rows.map(([label, value]) => (
        <View key={label} style={styles.bRow}>
          <Text style={styles.bLabel}>{label}</Text>
          <Text style={styles.bValue}>{money(value)}</Text>
        </View>
      ))}
      <View style={styles.bDivider} />
      <View style={styles.bRow}>
        <Text style={styles.bTotalLabel}>
          {copy.total} · {copy.methods[method]}
        </Text>
        <Text style={styles.bTotal}>{money(quote.totalCents)}</Text>
      </View>
    </View>
  );
}

/** Abre el detalle como hoja modal desde cualquier pantalla. `offerId` nulo = cerrado. */
export function OfferDetailModal({
  offerId,
  originPostId,
  language,
  onClose,
  onViewOrders,
}: Omit<OfferDetailProps, 'offerId' | 'onClose' | 'backRef'> & { offerId: string | null | undefined; onClose: () => void }) {
  const backRef = useRef<(() => boolean) | null>(null);
  // Atrás de Android: en la revisión vuelve al detalle; en el detalle o el comprobante, cierra.
  const onRequestClose = () => {
    if (!backRef.current?.()) onClose();
  };
  return (
    <Modal visible={Boolean(offerId)} animationType="slide" presentationStyle="fullScreen" onRequestClose={onRequestClose}>
      {offerId ? (
        <OfferDetailScreen
          key={offerId}
          offerId={offerId}
          originPostId={originPostId}
          language={language}
          onClose={onClose}
          onViewOrders={onViewOrders}
          backRef={backRef}
        />
      ) : null}
    </Modal>
  );
}

/** Estado para abrir el detalle: `const detail = useOfferDetail(); detail.open(id, postId); {detail.modal(lang)}`. */
export function useOfferDetail() {
  const [target, setTarget] = useState<{ offerId: string; originPostId?: string } | null>(null);
  const open = useCallback((offerId: string, originPostId?: string) => setTarget({ offerId, originPostId }), []);
  const close = useCallback(() => setTarget(null), []);
  const modal = (language: DemoLanguage, onViewOrders?: () => void) => (
    <OfferDetailModal offerId={target?.offerId} originPostId={target?.originPostId} language={language} onClose={close} onViewOrders={onViewOrders} />
  );
  return { open, close, modal, target };
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  onDark: { color: colors.onDark },
  content: { paddingHorizontal: 20, paddingTop: 8 },
  gapTop: { marginTop: 18 },
  gapSmall: { marginTop: 8 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 8, backgroundColor: colors.background },
  topSpacer: { width: 44 },
  topTitle: { flex: 1, fontSize: 14, fontWeight: '700', color: colors.text },
  heroBadges: { position: 'absolute', top: 12, left: 12, right: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  heroDemo: { position: 'absolute', bottom: 12, right: 12 },
  estRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16 },
  avatar: { width: 46, height: 46, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.onDark, fontWeight: '800', fontSize: 15 },
  estName: { fontSize: 15, fontWeight: '700', color: colors.text },
  verified: { fontSize: 11, fontWeight: '700', color: colors.sea },
  estMeta: { marginTop: 2, fontSize: 12, color: colors.muted },
  followButton: { minHeight: 44, minWidth: 92, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.dark },
  followButtonOn: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.sea },
  followText: { fontSize: 13, fontWeight: '700', color: colors.onDark },
  followTextOn: { color: colors.sea },
  title: { marginTop: 16, fontSize: 28, lineHeight: 34, fontFamily: 'Georgia', color: colors.text },
  attribution: { marginTop: 6, fontSize: 11, fontWeight: '700', color: colors.sea },
  priceBlock: { marginTop: 16, padding: 16, borderRadius: 16, backgroundColor: colors.card },
  reference: { fontSize: 13, color: colors.muted },
  struck: { textDecorationLine: 'line-through' },
  promoCondition: { fontSize: 12, fontWeight: '700', color: colors.sea },
  promoRate: { fontSize: 11, fontWeight: '800', color: palette.promo, letterSpacing: 0.5, textTransform: 'uppercase' },
  bigPrice: { marginTop: 4, fontSize: 32, fontWeight: '800', color: colors.dark, fontVariant: ['tabular-nums'] },
  priceNote: { marginTop: 2, fontSize: 12, color: colors.muted },
  savings: { alignSelf: 'flex-start', marginTop: 10, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: '#E2F1E8', color: colors.sea, fontWeight: '800', fontSize: 12 },
  sectionTitle: { marginTop: 24, marginBottom: 10, fontSize: 16, fontWeight: '700', color: colors.text },
  body: { fontSize: 14, lineHeight: 21, color: colors.muted },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  tag: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.iconSoft },
  tagText: { fontSize: 12, color: colors.dark },
  pickup: { flexDirection: 'row', gap: 10, marginTop: 14, padding: 12, borderRadius: radius.card, backgroundColor: colors.iconSoft },
  pickupText: { flex: 1, fontSize: 13, color: colors.text },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dates: { gap: 8, paddingRight: 20 },
  date: { width: 62, minHeight: 88, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: palette.line },
  dateActive: { backgroundColor: colors.sea, borderColor: colors.sea },
  dateOff: { opacity: 0.35 },
  dateWeek: { fontSize: 11, color: colors.muted, textTransform: 'uppercase' },
  dateDay: { fontSize: 20, fontWeight: '800', color: colors.text },
  dateMonth: { fontSize: 11, color: colors.muted },
  dateFree: { marginTop: 2, fontSize: 10, fontWeight: '700', color: colors.sea },
  methods: { gap: 8 },
  method: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, borderRadius: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: palette.line },
  methodActive: { borderColor: colors.sea, borderWidth: 2 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.muted, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.sea },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.sea },
  methodName: { fontSize: 14, fontWeight: '700', color: colors.text },
  methodSub: { marginTop: 2, fontSize: 11, color: colors.muted },
  methodTotal: { fontSize: 15, fontWeight: '800', color: colors.dark, fontVariant: ['tabular-nums'] },
  breakdown: { marginTop: 14, padding: 16, borderRadius: 14, backgroundColor: colors.card },
  bRow: { minHeight: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  bLabel: { flexShrink: 1, fontSize: 13, color: colors.muted },
  bValue: { fontSize: 13, fontWeight: '600', color: colors.text, fontVariant: ['tabular-nums'] },
  bDivider: { height: StyleSheet.hairlineWidth, marginVertical: 6, backgroundColor: colors.sand },
  bTotalLabel: { fontSize: 15, fontWeight: '700', color: colors.text },
  bTotal: { fontSize: 18, fontWeight: '800', color: colors.dark, fontVariant: ['tabular-nums'] },
  simulatedSmall: { marginTop: 10, fontSize: 11, fontWeight: '700', color: palette.danger },
  simulatedBox: { flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 14, padding: 12, borderRadius: radius.card, backgroundColor: '#F7E5D9' },
  simulatedText: { flex: 1, fontSize: 13, fontWeight: '700', color: palette.danger },
  shareRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', marginTop: 8 },
  linkBox: { marginTop: 10, padding: 12, borderRadius: radius.card, backgroundColor: colors.iconSoft },
  linkNote: { fontSize: 11, color: colors.muted },
  link: { marginTop: 4, fontSize: 13, fontWeight: '700', color: colors.sea },
  error: { marginTop: 12, fontSize: 13, fontWeight: '700', color: palette.danger },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 12, backgroundColor: colors.card, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.sand },
  footerLabel: { fontSize: 11, color: colors.muted },
  footerTotal: { fontSize: 20, fontWeight: '800', color: colors.dark, fontVariant: ['tabular-nums'] },
  footerButton: { minWidth: 150 },
  reviewTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  reviewLine: { marginTop: 5, fontSize: 13, color: colors.muted },
  panel: { marginTop: 14, padding: 16, borderRadius: 14, backgroundColor: colors.card },
  checkRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 },
  checkbox: { width: 26, height: 26, borderRadius: 6, borderWidth: 2, borderColor: colors.sea, alignItems: 'center', justifyContent: 'center' },
  checkboxOn: { backgroundColor: colors.sea },
  checkText: { flex: 1, fontSize: 14, color: colors.text },
  successHero: { alignItems: 'center', marginTop: 16, marginBottom: 16, padding: 22, borderRadius: 16, backgroundColor: colors.dark },
  successMark: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sea },
  successTitle: { marginTop: 12, fontSize: 26, fontFamily: 'Georgia', color: colors.onDark },
  successSub: { marginTop: 6, fontSize: 13, color: colors.sand, textAlign: 'center' },
});
