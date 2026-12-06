// Piezas visuales compartidas por las pantallas del turista (marca coherente con src/screens/FlowScreen.tsx).
import { memo, useId, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop, Circle } from 'react-native-svg';
import { Icon, type IconName } from '../../components/Icon';
import { colors, radius } from '../../theme';
import type { DemoStore } from '../storeContract';
import type { DemoLanguage, DemoOffer } from '../types';
import type { TouristCopy } from './copy';
import { creditedReference, fromPrice, isAvailable, lastMinuteActive, money, promoInfo, realUnitsLeft } from './pricing';

export const palette = {
  ...colors,
  promo: '#E57855',
  sponsored: '#8A6D1F',
  sponsoredBg: '#F6EBC8',
  danger: '#B5462E',
  line: '#E6DDC8',
  night: '#12241F',
};

/** Oscurece o aclara un color #RRGGBB (amount -1..1). Si no es hex, lo devuelve igual. */
export function shade(hex: string, amount: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  /* eslint-disable no-bitwise */
  const n = parseInt(m[1], 16);
  const channel = (v: number) => {
    const target = amount < 0 ? 0 : 255;
    return Math.round(v + (target - v) * Math.abs(amount));
  };
  const r = channel((n >> 16) & 255);
  const g = channel((n >> 8) & 255);
  const b = channel(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
  /* eslint-enable no-bitwise */
}

/** Banda fija «DEMO · dados fictícios · pagamento simulado». */
export function DemoRibbon({ copy, style }: { copy: TouristCopy; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[ui.ribbon, style]} accessibilityRole="text" accessibilityLabel={`${copy.demoBanner}. ${copy.simulatedPayment}`}>
      <Text style={ui.ribbonText}>
        {copy.demoBanner} · {copy.simulatedPayment}
      </Text>
    </View>
  );
}

/** «Imagen» sin fotos de terceros: degradado del tono con icono y, opcionalmente, título. */
export const ToneArt = memo(function ToneArtView({
  tone,
  icon,
  height,
  title,
  rounded = radius.card,
  iconSize = 34,
  children,
  style,
}: {
  tone: string;
  icon: IconName;
  height: number | '100%';
  title?: string;
  rounded?: number;
  iconSize?: number;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const id = `g${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View style={[ui.art, { height, borderRadius: rounded, backgroundColor: tone }, style]}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={shade(tone, 0.18)} />
            <Stop offset="1" stopColor={shade(tone, -0.45)} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
        <Circle cx="85%" cy="18%" r="28%" fill="#FFFFFF" fillOpacity={0.07} />
        <Circle cx="10%" cy="95%" r="35%" fill="#FFFFFF" fillOpacity={0.05} />
      </Svg>
      <View style={ui.artCenter} pointerEvents="none">
        <View style={[ui.artIcon, { width: iconSize * 1.9, height: iconSize * 1.9 }]}>
          <Icon name={icon} size={iconSize} color={colors.onDark} />
        </View>
        {title ? (
          <Text style={ui.artTitle} numberOfLines={2}>
            {title}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
});

export function Chip({
  label,
  active,
  onPress,
  icon,
  accessibilityLabel,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  icon?: IconName;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: Boolean(active) }}
      accessibilityLabel={accessibilityLabel ?? label}
      hitSlop={4}
      style={({ pressed }) => [ui.chip, active && ui.chipActive, pressed && ui.pressed]}>
      {icon ? <Icon name={icon} size={16} color={active ? colors.onDark : colors.sea} /> : null}
      <Text style={[ui.chipText, active && ui.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ label, tone = 'promo' }: { label: string; tone?: 'promo' | 'sponsored' | 'dark' | 'adult' | 'light' }) {
  return (
    <View style={[ui.badge, ui[`badge_${tone}`]]}>
      <Text style={[ui.badgeText, tone === 'sponsored' && { color: palette.sponsored }, tone === 'light' && { color: colors.text }]}>{label}</Text>
    </View>
  );
}

export function SectionHeader({ title, hint, action, onAction }: { title: string; hint?: string; action?: string; onAction?: () => void }) {
  return (
    <View style={ui.sectionHeader}>
      <View style={ui.flex}>
        <Text style={ui.sectionTitle} accessibilityRole="header">
          {title}
        </Text>
        {hint ? <Text style={ui.sectionHint}>{hint}</Text> : null}
      </View>
      {action && onAction ? (
        <Pressable onPress={onAction} accessibilityRole="button" accessibilityLabel={`${action}: ${title}`} style={ui.sectionAction} hitSlop={8}>
          <Text style={ui.sectionActionText}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  active,
  dark,
  flip,
  rotate,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  active?: boolean;
  dark?: boolean;
  flip?: boolean;
  /** p. ej. '45deg' convierte «plus» en una X de cierre. */
  rotate?: string;
}) {
  const color = active ? palette.promo : dark ? colors.onDark : colors.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: Boolean(active) }}
      style={({ pressed }) => [ui.iconButton, dark && ui.iconButtonDark, pressed && ui.pressed]}>
      <View style={flip ? ui.flip : rotate ? { transform: [{ rotate }] } : undefined}>
        <Icon name={icon} size={20} color={color} />
      </View>
    </Pressable>
  );
}

export function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <View style={ui.stepperRow}>
      <Text style={ui.stepperLabel}>{label}</Text>
      <View style={ui.stepper}>
        <Pressable
          onPress={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          accessibilityRole="button"
          accessibilityLabel={`${label} −`}
          style={[ui.stepperButton, value <= min && ui.disabled]}>
          <Text style={ui.stepperSign}>−</Text>
        </Pressable>
        <Text style={ui.stepperValue} accessibilityLabel={`${label}: ${value}`}>
          {value}
        </Text>
        <Pressable
          onPress={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          accessibilityRole="button"
          accessibilityLabel={`${label} +`}
          style={[ui.stepperButton, value >= max && ui.disabled]}>
          <Text style={ui.stepperSign}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function PrimaryButton({ label, onPress, disabled, style }: { label: string; onPress: () => void; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      style={({ pressed }) => [ui.primary, disabled && ui.disabled, pressed && ui.pressed, style]}>
      <Text style={ui.primaryText}>{label}</Text>
    </Pressable>
  );
}

export function SecondaryButton({ label, onPress, icon }: { label: string; onPress: () => void; icon?: IconName }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [ui.secondary, pressed && ui.pressed]}>
      {icon ? <Icon name={icon} size={18} color={colors.sea} /> : null}
      <Text style={ui.secondaryText}>{label}</Text>
    </Pressable>
  );
}

export function RatingTag({ offer, copy }: { offer: DemoOffer; copy: TouristCopy }) {
  if (!offer.rating) return null;
  return (
    <View style={ui.rating} accessibilityLabel={`${offer.rating.average.toFixed(1)} (${copy.fictitiousRating})`}>
      <Icon name="star" size={13} color="#C99A2E" />
      <Text style={ui.ratingText}>
        {offer.rating.average.toFixed(1).replace('.', ',')} · {offer.rating.count} <Text style={ui.ratingNote}>({copy.fictitiousRating})</Text>
      </Text>
    </View>
  );
}

/** Tarjeta de oferta con precio final «a partir de», badge de promoción y valoración ficticia marcada. */
export const OfferCard = memo(function OfferCardView({
  offer,
  store,
  revision: _revision,
  copy,
  language,
  onOpen,
  layout = 'wide',
  sponsored,
  footer,
}: {
  offer: DemoOffer;
  store: DemoStore;
  revision: number;
  copy: TouristCopy;
  language: DemoLanguage;
  onOpen: (offerId: string) => void;
  layout?: 'wide' | 'compact' | 'row';
  sponsored?: boolean;
  footer?: ReactNode;
}) {
  const establishment = store.establishment(offer.establishmentId);
  const quote = fromPrice(store, offer);
  const reference = creditedReference(offer, quote);
  const available = isAvailable(offer);
  const title = offer.title[language];
  const priceLabel = quote ? `${copy.from} ${money(quote.totalCents)}` : copy.unavailable;
  const promo = promoInfo(offer, quote, store.today(), language);
  const a11y = [
    title,
    establishment?.name,
    priceLabel,
    promo.state !== 'none' ? promo.label : undefined,
    sponsored ? copy.sponsored : undefined,
    available ? undefined : copy.unavailable,
  ]
    .filter(Boolean)
    .join(', ');

  const artHeight = layout === 'row' ? 112 : layout === 'compact' ? 112 : 150;
  return (
    <Pressable
      onPress={() => onOpen(offer.id)}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={({ pressed }) => [ui.card, layout === 'compact' && ui.cardCompact, layout === 'row' && ui.cardRow, pressed && ui.pressed]}>
      <View style={layout === 'row' ? ui.rowArt : undefined}>
        <ToneArt tone={offer.image.tone} icon={offer.image.icon} height={artHeight} rounded={layout === 'row' ? 8 : 0} iconSize={layout === 'wide' ? 30 : 22}>
          <View style={ui.cardBadges}>
            {promo.state === 'applied' ? <Badge label={promo.label} /> : null}
            {sponsored ? <Badge label={copy.sponsored} tone="sponsored" /> : null}
            {offer.minAge && offer.minAge >= 18 ? <Badge label="+18" tone="adult" /> : null}
          </View>
        </ToneArt>
      </View>
      <View style={ui.cardBody}>
        <Text style={ui.cardEst} numberOfLines={1}>
          {establishment?.name}
          {establishment ? ` · ${establishment.neighborhood}` : ''}
        </Text>
        <Text style={ui.cardTitle} numberOfLines={2}>
          {title}
        </Text>
        <RatingTag offer={offer} copy={copy} />
        <View style={ui.priceRow}>
          {reference ? <Text style={ui.struck}>{money(reference)}</Text> : null}
          <Text style={ui.price}>{priceLabel}</Text>
        </View>
        {promo.state === 'applied' && !reference ? <Text style={ui.promoRate}>{copy.promoRate}</Text> : null}
        {promo.state === 'condition' ? <Text style={ui.promoCondition}>{promo.label}</Text> : null}
        {lastMinuteActive(offer) && promo.state === 'applied' && available ? (
          <Text style={ui.spots}>{copy.spotsLeft(realUnitsLeft(offer))}</Text>
        ) : null}
        {footer}
      </View>
    </Pressable>
  );
});

export const ui = StyleSheet.create({
  // Listas horizontales dentro de un ScrollView vertical: sin esto quedaban con alto 0 en el dispositivo.
  hScroller: { flexGrow: 0, flexShrink: 0 },
  flex: { flex: 1 },
  art: { overflow: 'hidden' },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.4 },
  flip: { transform: [{ rotate: '180deg' }] },
  ribbon: { alignSelf: 'stretch', paddingVertical: 5, paddingHorizontal: 12, backgroundColor: palette.night, alignItems: 'center' },
  ribbonText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8, color: colors.sand, textTransform: 'uppercase' },
  artCenter: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: 12 },
  artIcon: { alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.14)' },
  artTitle: { marginTop: 10, textAlign: 'center', fontSize: 18, fontFamily: 'Georgia', color: colors.onDark },
  chip: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: palette.line },
  chipActive: { backgroundColor: colors.sea, borderColor: colors.sea },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.text },
  chipTextActive: { color: colors.onDark },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill },
  badge_promo: { backgroundColor: palette.promo },
  badge_sponsored: { backgroundColor: palette.sponsoredBg },
  badge_dark: { backgroundColor: 'rgba(0,0,0,0.55)' },
  badge_adult: { backgroundColor: '#2A1B3D' },
  badge_light: { backgroundColor: colors.card },
  badgeText: { fontSize: 10, fontWeight: '800', color: colors.onDark, letterSpacing: 0.3 },
  sectionHeader: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 26, marginBottom: 12, gap: 10 },
  sectionTitle: { fontSize: 20, fontFamily: 'Georgia', color: colors.text },
  sectionHint: { marginTop: 3, fontSize: 12, color: colors.muted },
  sectionAction: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  sectionActionText: { fontSize: 13, fontWeight: '700', color: colors.sea },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.card },
  iconButtonDark: { backgroundColor: 'rgba(0,0,0,0.35)' },
  stepperRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 },
  stepperLabel: { fontSize: 14, fontWeight: '600', color: colors.text },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 3, borderRadius: radius.pill, backgroundColor: colors.card },
  stepperButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.iconSoft },
  stepperSign: { fontSize: 22, lineHeight: 26, color: colors.dark },
  stepperValue: { minWidth: 28, textAlign: 'center', fontSize: 16, fontWeight: '700', color: colors.text },
  primary: { minHeight: 54, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, borderRadius: radius.pill, backgroundColor: colors.dark },
  primaryText: { fontSize: 16, fontWeight: '700', color: colors.onDark },
  secondary: { minHeight: 48, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, marginTop: 10, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: palette.line },
  secondaryText: { fontSize: 14, fontWeight: '700', color: colors.sea },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  ratingText: { fontSize: 12, fontWeight: '600', color: colors.text },
  ratingNote: { fontSize: 10, fontWeight: '400', color: colors.muted },
  card: { overflow: 'hidden', borderRadius: 14, backgroundColor: colors.card, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  cardCompact: { width: 200 },
  cardRow: { flexDirection: 'row', padding: 10, gap: 12 },
  rowArt: { width: 104, height: 112 },
  cardBadges: { position: 'absolute', top: 8, left: 8, right: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  cardBody: { flex: 1, padding: 12 },
  cardEst: { fontSize: 11, fontWeight: '700', color: colors.sea },
  cardTitle: { marginTop: 3, fontSize: 15, fontWeight: '700', color: colors.text },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  struck: { fontSize: 12, color: colors.muted, textDecorationLine: 'line-through' },
  price: { fontSize: 15, fontWeight: '800', color: colors.dark, fontVariant: ['tabular-nums'] },
  promoRate: { marginTop: 2, fontSize: 10, fontWeight: '700', color: palette.promo, textTransform: 'uppercase', letterSpacing: 0.4 },
  promoCondition: { marginTop: 2, fontSize: 11, fontWeight: '700', color: colors.sea },
  spots: { marginTop: 4, fontSize: 11, fontWeight: '700', color: palette.danger },
});
