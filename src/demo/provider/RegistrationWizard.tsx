// Alta demostrativa de un establecimiento en 4 pasos: negocio (categoría y barrio), contacto, primera oferta con la
// LIQUIDACIÓN ESTIMADA antes de publicar, y plan. register() solo guarda en memoria: nada se envía.
import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { computeBreakdown } from '../../lib/financialEngine';
import { colors } from '../../theme';
import type { DemoStore } from '../storeContract';
import type { DemoEstablishment, DemoLanguage, DemoPlanId } from '../types';
import { NEIGHBORHOODS, type ProviderCopy } from './copy';
import { brl, parseReais } from './format';
import { Badge, Button, Card, Chip, Notice, ui } from './ui';

type Draft = {
  businessName: string;
  categoryId: string;
  neighborhood: string;
  contactName: string;
  phone: string;
  sampleOfferTitle: string;
  priceText: string;
};

const EMPTY: Draft = { businessName: '', categoryId: '', neighborhood: '', contactName: '', phone: '', sampleOfferTitle: '', priceText: '' };

export function RegistrationWizard({
  store,
  t,
  language,
  plan,
  onPlanChange,
  onOpenPanel,
}: {
  store: DemoStore;
  t: ProviderCopy;
  language: DemoLanguage;
  plan: DemoPlanId;
  onPlanChange: (plan: DemoPlanId) => void;
  onOpenPanel: (establishmentId: string) => void;
}) {
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<DemoEstablishment | null>(null);
  const total = t.signup.steps.length;
  const priceCents = parseReais(draft.priceText);
  const validPrice = Number.isFinite(priceCents) && priceCents > 0;

  const set = (field: keyof Draft) => (value: string) => {
    setDraft(current => ({ ...current, [field]: value }));
    setError(null);
  };

  function stepError(index: number): string | null {
    if (index === 0 && (!draft.businessName.trim() || !draft.categoryId || !draft.neighborhood)) return t.signup.required;
    if (index === 1 && (!draft.contactName.trim() || !draft.phone.trim())) return t.signup.required;
    if (index === 2 && !draft.sampleOfferTitle.trim()) return t.signup.required;
    if (index === 2 && !validPrice) return t.signup.invalidPrice;
    return null;
  }

  function next() {
    const problem = stepError(step);
    if (problem) {
      setError(problem);
      return;
    }
    setStep(step + 1);
  }

  function publish() {
    try {
      const establishment = store.register({
        businessName: draft.businessName.trim(),
        categoryId: draft.categoryId,
        neighborhood: draft.neighborhood,
        contactName: draft.contactName.trim(),
        phone: draft.phone.trim(),
        plan,
        sampleOfferTitle: draft.sampleOfferTitle.trim(),
        sampleOfferPriceCents: priceCents,
      });
      setCreated(establishment);
    } catch {
      setError(t.signup.invalid);
    }
  }

  if (created) {
    return (
      <Card title={t.signup.successTitle} icon="check">
        <Text style={ui.body}>{t.signup.successBody(created.name)}</Text>
        <Notice text={t.signup.disclaimer} />
        <Button title={t.signup.openPanel} onPress={() => onOpenPanel(created.id)} icon="home" />
        <Button
          title={t.signup.again}
          kind="secondary"
          onPress={() => {
            setCreated(null);
            setDraft(EMPTY);
            setStep(0);
          }}
        />
      </Card>
    );
  }

  const policy = store.policy();
  const settlements = validPrice
    ? (['pix', 'credit'] as const).map(method => ({ method, breakdown: computeBreakdown({ subtotalCents: priceCents, policy, method }) }))
    : [];

  return (
    <Card title={t.signup.title} icon="plus">
      <Notice text={t.signup.disclaimer} />
      <Text style={ui.label} accessibilityLiveRegion="polite">
        {t.signup.step(step + 1, total)} · {t.signup.steps[step]}
      </Text>

      {step === 0 ? (
        <>
          <Field label={t.signup.businessName} value={draft.businessName} onChange={set('businessName')} placeholder={t.signup.businessPlaceholder} />
          <Text style={ui.label}>{t.signup.category}</Text>
          <View style={ui.row}>
            {store.categories().map(category => (
              <Chip
                key={category.id}
                label={category.label[language]}
                selected={draft.categoryId === category.id}
                onPress={() => set('categoryId')(category.id)}
              />
            ))}
          </View>
          <Text style={ui.label}>{t.signup.neighborhood}</Text>
          <View style={ui.row}>
            {NEIGHBORHOODS.map(name => (
              <Chip key={name} label={name} selected={draft.neighborhood === name} onPress={() => set('neighborhood')(name)} />
            ))}
          </View>
        </>
      ) : null}

      {step === 1 ? (
        <>
          <Field label={t.signup.contactName} value={draft.contactName} onChange={set('contactName')} placeholder={t.signup.contactPlaceholder} />
          <Field label={t.signup.phone} value={draft.phone} onChange={set('phone')} placeholder={t.signup.phonePlaceholder} keyboard="phone-pad" />
        </>
      ) : null}

      {step === 2 ? (
        <>
          <Field label={t.signup.offerTitle} value={draft.sampleOfferTitle} onChange={set('sampleOfferTitle')} placeholder={t.signup.offerPlaceholder} />
          <Field label={t.signup.offerPrice} value={draft.priceText} onChange={set('priceText')} placeholder="140,00" keyboard="decimal-pad" />
          {settlements.length ? <Settlement t={t} settlements={settlements} /> : null}
        </>
      ) : null}

      {step === 3 ? (
        <>
          <Text style={ui.label}>{t.signup.planTitle}</Text>
          <View style={ui.row}>
            {store.plans().map(item => (
              <Chip
                key={item.id}
                label={`${item.label} · ${item.monthlyPriceCents ? brl(item.monthlyPriceCents) : t.plans.free}`}
                selected={plan === item.id}
                onPress={() => onPlanChange(item.id)}
              />
            ))}
          </View>
          <Text style={ui.label}>{t.signup.summary}</Text>
          <Text style={ui.body}>
            {draft.businessName} · {store.categories().find(c => c.id === draft.categoryId)?.label[language]} · {draft.neighborhood}
          </Text>
          <Text style={ui.body}>
            {draft.sampleOfferTitle} · {validPrice ? brl(priceCents) : ''}
          </Text>
          {settlements.length ? <Settlement t={t} settlements={settlements} /> : null}
        </>
      ) : null}

      {error ? (
        <Text style={ui.error} accessibilityLiveRegion="assertive">
          {error}
        </Text>
      ) : null}
      <View style={ui.row}>
        {step > 0 ? <Button title={t.signup.back} kind="secondary" onPress={() => setStep(step - 1)} /> : null}
        {step < total - 1 ? <Button title={t.signup.next} onPress={next} icon="chevron" /> : <Button title={t.signup.publish} onPress={publish} icon="check" />}
      </View>
    </Card>
  );
}

function Settlement({
  t,
  settlements,
}: {
  t: ProviderCopy;
  settlements: { method: 'pix' | 'credit'; breakdown: ReturnType<typeof computeBreakdown> }[];
}) {
  return (
    <View style={ui.notice}>
      <View style={ui.flexFill}>
        <Text style={ui.strong}>{t.signup.settlementTitle}</Text>
        <Text style={ui.muted}>{t.signup.settlementHint}</Text>
        {settlements.map(({ method, breakdown }) => (
          <View key={method} style={ui.settlementRow}>
            <Badge tone="sea" text={t.methods[method]} />
            <Text style={ui.body}>
              {t.finance.touristPays}: {brl(breakdown.totalCents)}
            </Text>
            <Text style={ui.success}>
              {t.panel.youReceive}: {brl(breakdown.providerSettlementCents)}
            </Text>
          </View>
        ))}
        <Text style={ui.muted}>{t.finance.disclaimer}</Text>
      </View>
    </View>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  keyboard,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  keyboard?: 'phone-pad' | 'decimal-pad';
}) {
  return (
    <View style={ui.field}>
      <Text style={ui.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        keyboardType={keyboard ?? 'default'}
        accessibilityLabel={label}
        style={ui.input}
      />
    </View>
  );
}
