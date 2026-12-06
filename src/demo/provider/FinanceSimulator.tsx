// Simulador Flow Finanzas: edita la política bilateral (cargo al turista, comisión, procesamiento y reparto) y el
// precio base, y muestra en vivo el desglose del motor financiero con una barra apilada.
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { DEFAULT_POLICY, tryComputeBreakdown } from '../../lib/financialEngine';
import { colors } from '../../theme';
import type { DemoStore, FinancialPolicy } from '../storeContract';
import type { DemoPaymentMethod } from '../types';
import type { ProviderCopy } from './copy';
import { brl, parseReais, pct } from './format';
import { Button, Card, Chip, Notice, TOUCH, ui } from './ui';

const METHODS: DemoPaymentMethod[] = ['pix', 'debit', 'credit', 'credit_3x', 'credit_6x'];
const REFERENCE_CENTS = 14000;

/** Medio cuyo costo es 3 % sin fijo en la política por defecto (el del caso de referencia del CEO). */
export function referenceMethod(policy: FinancialPolicy = DEFAULT_POLICY): DemoPaymentMethod {
  return METHODS.find(m => policy.processing[m].rateBps === 300 && policy.processing[m].fixedCents === 0) ?? 'credit';
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function FinanceSimulator({ store, t }: { store: DemoStore; t: ProviderCopy }) {
  const policy = store.policy();
  const [priceText, setPriceText] = useState('140,00');
  const [method, setMethod] = useState<DemoPaymentMethod>(() => referenceMethod());
  const parsed = parseReais(priceText);
  const subtotalCents = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  // Sin lanzar en el render: un precio fuera de rango (p. ej. «0,5» al teclear «0,50» con Pix) o una política que
  // deja la liquidación negativa muestran «valor fora do intervalo» en vez de cerrar la app.
  const breakdown = subtotalCents ? tryComputeBreakdown({ subtotalCents, policy, method }) : null;
  const outOfRange = priceText.trim() !== '' && !breakdown;
  const processing = policy.processing[method];

  function update(patch: Partial<FinancialPolicy>) {
    store.setPolicy({ ...policy, ...patch });
  }
  function updateProcessing(patch: Partial<{ rateBps: number; fixedCents: number }>) {
    update({ processing: { ...policy.processing, [method]: { ...processing, ...patch } } });
  }
  function loadReference() {
    store.setPolicy(DEFAULT_POLICY);
    setMethod(referenceMethod());
    setPriceText('140,00');
  }

  return (
    <View>
      <Card title={t.finance.title} icon="percent">
        <Text style={ui.body}>{t.finance.intro}</Text>
        <Button title={t.finance.reference} onPress={loadReference} icon="star" />
        <Text style={ui.label}>{t.finance.basePrice}</Text>
        <TextInput
          value={priceText}
          onChangeText={setPriceText}
          keyboardType="decimal-pad"
          accessibilityLabel={t.finance.basePriceA11y}
          style={ui.input}
        />
        <View style={ui.row}>
          {[REFERENCE_CENTS, 30000, 100000].map(cents => (
            <Chip key={cents} label={brl(cents)} selected={subtotalCents === cents} onPress={() => setPriceText(brl(cents).replace('R$ ', ''))} />
          ))}
        </View>
        {outOfRange ? (
          <Text style={ui.error} accessibilityLiveRegion="polite" testID="finance-out-of-range">
            {t.signup.outOfRange}
          </Text>
        ) : null}
      </Card>

      {breakdown ? (
        <Card>
          <View style={ui.kpiGrid}>
            <Result label={t.finance.touristPays} value={brl(breakdown.totalCents)} color={colors.text} />
            <Result label={t.finance.providerReceives} value={brl(breakdown.providerSettlementCents)} color={colors.sea} />
            <Result label={t.finance.platformKeeps} value={brl(breakdown.platformRevenueCents)} hint={t.finance.platformNote} color={colors.accent} />
            <Result label={t.finance.gateway} value={brl(breakdown.gatewayFeeCents)} color={colors.muted} />
          </View>
          <StackedBar
            parts={[
              { value: breakdown.providerSettlementCents, color: colors.sea },
              { value: breakdown.platformRevenueCents, color: colors.accent },
              { value: breakdown.gatewayFeeCents, color: colors.muted },
            ]}
            label={t.finance.barA11y(brl(breakdown.providerSettlementCents), brl(breakdown.platformRevenueCents), brl(breakdown.gatewayFeeCents))}
          />
          <Text style={ui.label}>{t.finance.detail}</Text>
          <DetailLine label={t.finance.subtotal} value={brl(breakdown.subtotalCents)} />
          <DetailLine label={`+ ${t.finance.travelerFeeLine}`} value={brl(breakdown.travelerFeeCents)} />
          <DetailLine label={`+ ${t.finance.travelerProcessingLine}`} value={brl(breakdown.travelerProcessingCents)} />
          <DetailLine label={`− ${t.finance.commissionLine}`} value={brl(breakdown.providerCommissionCents)} />
          <DetailLine label={`− ${t.finance.providerProcessingLine}`} value={brl(breakdown.providerProcessingCents)} />
        </Card>
      ) : null}

      <Card>
        <Stepper
          label={t.finance.travelerFee}
          value={pct(policy.travelerFeeBps)}
          t={t}
          onChange={step => update({ travelerFeeBps: clamp(policy.travelerFeeBps + step * 50, 0, 3000) })}
        />
        <Stepper
          label={t.finance.providerCommission}
          value={pct(policy.providerCommissionBps)}
          t={t}
          onChange={step => update({ providerCommissionBps: clamp(policy.providerCommissionBps + step * 50, 0, 3000) })}
        />
        <Text style={ui.label}>{t.finance.method}</Text>
        <View style={ui.row}>
          {METHODS.map(item => (
            <Chip key={item} label={t.methods[item]} selected={method === item} onPress={() => setMethod(item)} />
          ))}
        </View>
        <Stepper
          label={t.finance.processingRate}
          value={pct(processing.rateBps)}
          t={t}
          onChange={step => updateProcessing({ rateBps: clamp(processing.rateBps + step * 25, 0, 1000) })}
        />
        <Stepper
          label={t.finance.processingFixed}
          value={brl(processing.fixedCents)}
          t={t}
          onChange={step => updateProcessing({ fixedCents: clamp(processing.fixedCents + step * 10, 0, 1000) })}
        />
        <Stepper
          label={t.finance.share}
          value={pct(policy.travelerProcessingShareBps)}
          t={t}
          onChange={step => update({ travelerProcessingShareBps: clamp(policy.travelerProcessingShareBps + step * 1000, 0, 10000) })}
        />
        <Text style={ui.label}>{t.finance.processingModel}</Text>
        <View style={ui.row}>
          <Chip label={t.finance.modelTotal} selected={policy.processingModel === 'percent_of_total'} onPress={() => update({ processingModel: 'percent_of_total' })} />
          <Chip label={t.finance.modelBase} selected={policy.processingModel === 'percent_of_base'} onPress={() => update({ processingModel: 'percent_of_base' })} />
        </View>
        <Notice text={t.finance.disclaimer} tone="warn" />
      </Card>
    </View>
  );
}

function Result({ label, value, hint, color }: { label: string; value: string; hint?: string; color: string }) {
  return (
    <View style={ui.kpi} accessible accessibilityLabel={`${label}: ${value}${hint ? `, ${hint}` : ''}`}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={ui.kpiValue}>{value}</Text>
      <Text style={ui.kpiLabel}>{label}</Text>
      {hint ? <Text style={ui.kpiHint}>{hint}</Text> : null}
    </View>
  );
}

function DetailLine({ label, value }: { label: string; value: string }) {
  return (
    <View style={ui.line}>
      <Text style={ui.body}>{label}</Text>
      <Text style={ui.body}>{value}</Text>
    </View>
  );
}

function StackedBar({ parts, label }: { parts: { value: number; color: string }[]; label: string }) {
  const total = parts.reduce((sum, part) => sum + Math.max(0, part.value), 0) || 1;
  return (
    <View style={styles.bar} accessible accessibilityRole="image" accessibilityLabel={label}>
      {parts.map((part, index) => (
        <View key={index} style={{ flex: Math.max(0, part.value) / total, backgroundColor: part.color }} />
      ))}
    </View>
  );
}

function Stepper({ label, value, onChange, t }: { label: string; value: string; onChange: (step: 1 | -1) => void; t: ProviderCopy }) {
  return (
    <View style={styles.stepper}>
      <Text style={[ui.body, styles.flex]}>{label}</Text>
      <StepButton text="−" a11y={t.finance.decrease(label)} onPress={() => onChange(-1)} />
      <Text style={[ui.strong, styles.stepValue]}>{value}</Text>
      <StepButton text="+" a11y={t.finance.increase(label)} onPress={() => onChange(1)} />
    </View>
  );
}

function StepButton({ text, a11y, onPress }: { text: string; a11y: string; onPress: () => void }) {
  return (
    <Text onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y} style={styles.stepButton} suppressHighlighting>
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  dot: { width: 10, height: 10, borderRadius: 5, marginBottom: 4 },
  bar: { flexDirection: 'row', height: 18, borderRadius: 9, overflow: 'hidden', backgroundColor: colors.track },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  stepValue: { minWidth: 72, textAlign: 'center' },
  stepButton: {
    width: TOUCH,
    height: TOUCH,
    lineHeight: TOUCH,
    textAlign: 'center',
    borderRadius: TOUCH / 2,
    backgroundColor: colors.iconSoft,
    color: colors.sea,
    fontSize: 22,
    fontWeight: '700',
    overflow: 'hidden',
  },
});
