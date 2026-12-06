// Piezas visuales compartidas por los paneles de la DEMO: tarjetas, chips, botones (toque ≥ 44 pt), sellos y KPI.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon, type IconName } from '../../components/Icon';
import { colors, radius } from '../../theme';

export const TOUCH = 44;

export function Card({ children, title, icon, badge }: { children: ReactNode; title?: string; icon?: IconName; badge?: string }) {
  return (
    <View style={ui.card}>
      {title ? (
        <View style={ui.cardHeader}>
          {icon ? (
            <View style={ui.iconBubble}>
              <Icon name={icon} size={18} color={colors.sea} />
            </View>
          ) : null}
          <Text style={ui.cardTitle} accessibilityRole="header">
            {title}
          </Text>
        </View>
      ) : null}
      {badge ? <Badge text={badge} tone="sand" /> : null}
      {children}
    </View>
  );
}

export function Badge({ text, tone = 'accent' }: { text: string; tone?: 'accent' | 'sand' | 'sea' }) {
  const background = tone === 'accent' ? colors.accent : tone === 'sea' ? colors.sea : colors.sand;
  const color = tone === 'sand' ? colors.text : colors.onDark;
  return (
    <View style={[ui.badge, { backgroundColor: background }]}>
      <Text style={[ui.badgeText, { color }]}>{text}</Text>
    </View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  accessibilityLabel,
  onDark,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
  /** Sobre un fondo oscuro el chip seleccionado se invierte (claro) para que no se confunda con el fondo. */
  onDark?: boolean;
}) {
  const selectedStyle = onDark ? ui.chipSelectedOnDark : ui.chipSelected;
  const selectedText = onDark ? ui.chipTextSelectedOnDark : ui.chipTextSelected;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [ui.chip, onDark && ui.chipOnDark, selected && selectedStyle, pressed && ui.pressed]}
    >
      <Text style={[ui.chipText, onDark && ui.chipTextOnDark, selected && selectedText]}>{label}</Text>
    </Pressable>
  );
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  disabled,
  icon,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary';
  disabled?: boolean;
  icon?: IconName;
}) {
  const primary = kind === 'primary';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      accessibilityLabel={title}
      style={({ pressed }) => [ui.button, primary ? ui.buttonPrimary : ui.buttonSecondary, disabled && ui.disabled, pressed && ui.pressed]}
    >
      {icon ? <Icon name={icon} size={18} color={primary ? colors.onDark : colors.sea} /> : null}
      <Text style={[ui.buttonText, { color: primary ? colors.onDark : colors.sea }]}>{title}</Text>
    </Pressable>
  );
}

export function Kpi({ label, value, hint, wide }: { label: string; value: string; hint?: string; wide?: boolean }) {
  return (
    <View style={[ui.kpi, wide && ui.kpiWide]} accessible accessibilityLabel={`${label}: ${value}${hint ? `, ${hint}` : ''}`}>
      <Text style={ui.kpiValue}>{value}</Text>
      <Text style={ui.kpiLabel}>{label}</Text>
      {hint ? <Text style={ui.kpiHint}>{hint}</Text> : null}
    </View>
  );
}

export function Notice({ text, tone = 'sand' }: { text: string; tone?: 'sand' | 'warn' }) {
  return (
    <View style={[ui.notice, tone === 'warn' && ui.noticeWarn]} accessibilityRole="text">
      <Icon name="shield" size={16} color={tone === 'warn' ? colors.accent : colors.sea} />
      <Text style={ui.noticeText}>{text}</Text>
    </View>
  );
}

/** Barra horizontal proporcional (suscripciones, conversión). */
export function MeterRow({ label, value, ratio }: { label: string; value: string; ratio: number }) {
  const width = `${Math.max(2, Math.min(100, Math.round(ratio * 100)))}%` as const;
  return (
    <View style={ui.meterRow} accessible accessibilityLabel={`${label}: ${value}`}>
      <View style={ui.meterHead}>
        <Text style={ui.meterLabel}>{label}</Text>
        <Text style={ui.meterValue}>{value}</Text>
      </View>
      <View style={ui.meterTrack}>
        <View style={[ui.meterFill, { width }]} />
      </View>
    </View>
  );
}

export const ui = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: 16,
    marginBottom: 12,
    gap: 10,
    shadowColor: colors.text,
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBubble: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.iconSoft, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { flex: 1, fontSize: 17, fontWeight: '700', color: colors.text },
  badge: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  chip: {
    minHeight: TOUCH,
    minWidth: TOUCH,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.track,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: { backgroundColor: colors.dark, borderColor: colors.dark },
  chipText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  chipTextSelected: { color: colors.onDark },
  chipOnDark: { backgroundColor: 'transparent', borderColor: colors.sand },
  chipSelectedOnDark: { backgroundColor: colors.sand, borderColor: colors.sand },
  chipTextOnDark: { color: colors.onDark },
  chipTextSelectedOnDark: { color: colors.dark, fontWeight: '800' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  button: {
    minHeight: TOUCH,
    borderRadius: radius.card,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonPrimary: { backgroundColor: colors.accent },
  buttonSecondary: { backgroundColor: colors.iconSoft },
  buttonText: { fontSize: 15, fontWeight: '700' },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.75 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kpi: { flexGrow: 1, flexBasis: '46%', backgroundColor: colors.background, borderRadius: radius.card, padding: 12 },
  kpiWide: { flexBasis: '100%' },
  kpiValue: { fontSize: 20, fontWeight: '800', color: colors.text },
  kpiLabel: { fontSize: 13, color: colors.muted, marginTop: 2 },
  kpiHint: { fontSize: 12, color: colors.sea, marginTop: 4 },
  notice: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: colors.iconSoft, borderRadius: radius.card, padding: 10 },
  noticeWarn: { backgroundColor: '#FBE9E1' },
  noticeText: { flex: 1, fontSize: 13, color: colors.text, lineHeight: 18 },
  label: { fontSize: 13, fontWeight: '600', color: colors.muted },
  body: { fontSize: 14, color: colors.text, lineHeight: 20 },
  muted: { fontSize: 13, color: colors.muted },
  strong: { fontSize: 15, fontWeight: '700', color: colors.text },
  input: {
    minHeight: TOUCH,
    borderWidth: 1,
    borderColor: colors.track,
    borderRadius: radius.card,
    paddingHorizontal: 12,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.card,
  },
  error: { fontSize: 14, color: '#B3402A', fontWeight: '600' },
  success: { fontSize: 14, color: colors.sea, fontWeight: '600' },
  divider: { height: 1, backgroundColor: colors.track },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  flexFill: { flex: 1, gap: 6 },
  settlementRow: { gap: 2, paddingTop: 4 },
  field: { gap: 4 },
  meterRow: { gap: 4 },
  meterHead: { flexDirection: 'row', justifyContent: 'space-between' },
  meterLabel: { fontSize: 14, color: colors.text },
  meterValue: { fontSize: 14, fontWeight: '700', color: colors.text },
  meterTrack: { height: 8, borderRadius: 4, backgroundColor: colors.track, overflow: 'hidden' },
  meterFill: { height: 8, borderRadius: 4, backgroundColor: colors.sea },
});
