// Alta demostrativa de un establecimiento en 4 pasos: negocio (categoría y barrio), contacto, primera oferta con la
// LIQUIDACIÓN ESTIMADA antes de publicar, y plan. register() solo guarda en memoria: nada se envía.
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { tryComputeBreakdown } from '../../lib/financialEngine';
import type { DemoBreakdown } from '../types';
import { useDemoBackHandler } from '../backHandling';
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

const EMPTY: Draft = {
  businessName: '',
  categoryId: '',
  neighborhood: '',
  contactName: '',
  phone: '',
  sampleOfferTitle: '',
  priceText: '',
};

type FieldKey = keyof ProviderCopy['signup']['fieldErrors'];

/** Campos que valida cada paso (el último, el plan, siempre tiene uno elegido). */
const STEP_FIELDS: FieldKey[][] = [
  ['businessName', 'categoryId', 'neighborhood'],
  ['contactName', 'phone'],
  ['sampleOfferTitle', 'price'],
  [],
];

/** Precio admitido en el alta: R$ 1,00 a R$ 100.000,00 (mismos límites que store.register). */
export const MIN_PRICE_CENTS = 100;
export const MAX_PRICE_CENTS = 10_000_000;

/** Mismas reglas que validateRegistration de src/demo/store.ts, campo a campo. */
export function registrationProblems(
  draft: Draft,
  categoryExists: (id: string) => boolean,
): Set<FieldKey> {
  const problems = new Set<FieldKey>();
  const text = (v: string, min: number) =>
    v.trim().length >= min && v.trim().length <= 80;
  if (!text(draft.businessName, 3)) problems.add('businessName');
  if (!categoryExists(draft.categoryId)) problems.add('categoryId');
  if (!text(draft.neighborhood, 2)) problems.add('neighborhood');
  if (!text(draft.contactName, 2)) problems.add('contactName');
  const digits = draft.phone.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 13) problems.add('phone');
  if (!text(draft.sampleOfferTitle, 3)) problems.add('sampleOfferTitle');
  const cents = parseReais(draft.priceText);
  if (
    !Number.isInteger(cents) ||
    cents < MIN_PRICE_CENTS ||
    cents > MAX_PRICE_CENTS
  )
    problems.add('price');
  return problems;
}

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
  // Campos marcados tras pulsar «Continuar» en el paso actual.
  const [marked, setMarked] = useState<Set<FieldKey>>(new Set());
  const [created, setCreated] = useState<DemoEstablishment | null>(null);
  const total = t.signup.steps.length;
  const priceCents = parseReais(draft.priceText);
  const validPrice =
    Number.isInteger(priceCents) &&
    priceCents >= MIN_PRICE_CENTS &&
    priceCents <= MAX_PRICE_CENTS;
  const problems = registrationProblems(draft, id =>
    store.categories().some(c => c.id === id),
  );

  const goBack = () => {
    setStep(current => Math.max(0, current - 1));
    setError(null);
    setMarked(new Set());
  };

  // Atrás de Android: vuelve al paso anterior del alta antes de salir de la pestaña.
  useDemoBackHandler(() => {
    if (created || step === 0) return false;
    goBack();
    return true;
  }, 2);

  const set = (field: keyof Draft) => (value: string) => {
    setDraft(current => ({ ...current, [field]: value }));
    setError(null);
    const key: FieldKey = field === 'priceText' ? 'price' : field;
    setMarked(current => {
      if (!current.has(key)) return current;
      const nextMarked = new Set(current);
      nextMarked.delete(key);
      return nextMarked;
    });
  };

  function stepProblems(index: number): FieldKey[] {
    return (STEP_FIELDS[index] ?? []).filter(field => problems.has(field));
  }

  function next() {
    const wrong = stepProblems(step);
    if (wrong.length) {
      setMarked(new Set(wrong));
      setError(
        wrong.length === 1 && wrong[0] === 'price'
          ? t.signup.invalidPrice
          : t.signup.required,
      );
      return;
    }
    setMarked(new Set());
    setStep(step + 1);
  }

  const fieldError = (field: FieldKey) =>
    marked.has(field) ? t.signup.fieldErrors[field] : undefined;

  function publish() {
    // Si algún paso anterior quedó inválido, se vuelve a él con el campo marcado (mismas reglas que el almacén).
    const firstBad = STEP_FIELDS.findIndex(
      (_, index) => stepProblems(index).length > 0,
    );
    if (firstBad >= 0) {
      setStep(firstBad);
      setMarked(new Set(stepProblems(firstBad)));
      setError(t.signup.required);
      return;
    }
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
        <Button
          title={t.signup.openPanel}
          onPress={() => onOpenPanel(created.id)}
          icon="home"
        />
        <Button
          title={t.signup.again}
          kind="secondary"
          onPress={() => {
            setCreated(null);
            setDraft(EMPTY);
            setMarked(new Set());
            setStep(0);
          }}
        />
      </Card>
    );
  }

  const policy = store.policy();
  // Nunca se calcula en el render con un precio fuera de rango, y si el motor lo rechaza (p. ej. política extrema del
  // simulador) se muestra «valor fora do intervalo» en vez de cerrar la app.
  const settlements = validPrice
    ? (['pix', 'credit'] as const).map(method => ({
        method,
        breakdown: tryComputeBreakdown({
          subtotalCents: priceCents,
          policy,
          method,
        }),
      }))
    : [];
  const settlementBlocked = settlements.some(item => !item.breakdown);

  return (
    <Card title={t.signup.title} icon="plus">
      <Notice text={t.signup.disclaimer} />
      <Text style={ui.label} accessibilityLiveRegion="polite">
        {t.signup.step(step + 1, total)} · {t.signup.steps[step]}
      </Text>

      {step === 0 ? (
        <>
          <Field
            label={t.signup.businessName}
            value={draft.businessName}
            onChange={set('businessName')}
            placeholder={t.signup.businessPlaceholder}
            error={fieldError('businessName')}
          />
          <Text style={[ui.label, marked.has('categoryId') && ui.error]}>
            {t.signup.category}
          </Text>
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
          <FieldError text={fieldError('categoryId')} />
          <Text style={[ui.label, marked.has('neighborhood') && ui.error]}>
            {t.signup.neighborhood}
          </Text>
          <View style={ui.row}>
            {NEIGHBORHOODS.map(name => (
              <Chip
                key={name}
                label={name}
                selected={draft.neighborhood === name}
                onPress={() => set('neighborhood')(name)}
              />
            ))}
          </View>
          <FieldError text={fieldError('neighborhood')} />
        </>
      ) : null}

      {step === 1 ? (
        <>
          <Field
            label={t.signup.contactName}
            value={draft.contactName}
            onChange={set('contactName')}
            placeholder={t.signup.contactPlaceholder}
            error={fieldError('contactName')}
          />
          <Field
            label={t.signup.phone}
            value={draft.phone}
            onChange={set('phone')}
            placeholder={t.signup.phonePlaceholder}
            keyboard="phone-pad"
            error={fieldError('phone')}
          />
        </>
      ) : null}

      {step === 2 ? (
        <>
          <Field
            label={t.signup.offerTitle}
            value={draft.sampleOfferTitle}
            onChange={set('sampleOfferTitle')}
            placeholder={t.signup.offerPlaceholder}
            error={fieldError('sampleOfferTitle')}
          />
          <Field
            label={t.signup.offerPrice}
            value={draft.priceText}
            onChange={set('priceText')}
            placeholder="140,00"
            keyboard="decimal-pad"
            error={fieldError('price')}
          />
          {draft.priceText.trim() && !validPrice && !marked.has('price') ? (
            <Text style={ui.muted} testID="price-out-of-range">
              {t.signup.outOfRange} · {t.signup.fieldErrors.price}
            </Text>
          ) : null}
          {settlementBlocked ? (
            <Text style={ui.error}>{t.signup.outOfRange}</Text>
          ) : null}
          {settlements.length && !settlementBlocked ? (
            <Settlement t={t} settlements={settlements} />
          ) : null}
        </>
      ) : null}

      {step === 3 ? (
        <>
          <Text style={ui.label}>{t.signup.planTitle}</Text>
          <View style={ui.row}>
            {store.plans().map(item => (
              <Chip
                key={item.id}
                label={`${item.label} · ${
                  item.monthlyPriceCents
                    ? brl(item.monthlyPriceCents)
                    : t.plans.free
                }`}
                selected={plan === item.id}
                onPress={() => onPlanChange(item.id)}
              />
            ))}
          </View>
          <Text style={ui.label}>{t.signup.summary}</Text>
          <Text style={ui.body}>
            {draft.businessName} ·{' '}
            {
              store.categories().find(c => c.id === draft.categoryId)?.label[
                language
              ]
            }{' '}
            · {draft.neighborhood}
          </Text>
          <Text style={ui.body}>
            {draft.sampleOfferTitle} · {validPrice ? brl(priceCents) : ''}
          </Text>
          {settlements.length && !settlementBlocked ? (
            <Settlement t={t} settlements={settlements} />
          ) : null}
        </>
      ) : null}

      {error ? (
        <Text style={ui.error} accessibilityLiveRegion="assertive">
          {error}
        </Text>
      ) : null}
      <View style={ui.row}>
        {step > 0 ? (
          <Button title={t.signup.back} kind="secondary" onPress={goBack} />
        ) : null}
        {step < total - 1 ? (
          <Button title={t.signup.next} onPress={next} icon="chevron" />
        ) : (
          <Button title={t.signup.publish} onPress={publish} icon="check" />
        )}
      </View>
    </Card>
  );
}

function Settlement({
  t,
  settlements,
}: {
  t: ProviderCopy;
  settlements: { method: 'pix' | 'credit'; breakdown: DemoBreakdown | null }[];
}) {
  return (
    <View style={ui.notice}>
      <View style={ui.flexFill}>
        <Text style={ui.strong}>{t.signup.settlementTitle}</Text>
        <Text style={ui.muted}>{t.signup.settlementHint}</Text>
        {settlements.map(({ method, breakdown }) =>
          breakdown ? (
            <View key={method} style={ui.settlementRow}>
              <Badge tone="sea" text={t.methods[method]} />
              <Text style={ui.body}>
                {t.finance.touristPays}: {brl(breakdown.totalCents)}
              </Text>
              <Text style={ui.success}>
                {t.panel.youReceive}: {brl(breakdown.providerSettlementCents)}
              </Text>
            </View>
          ) : null,
        )}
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
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  keyboard?: 'phone-pad' | 'decimal-pad';
  error?: string;
}) {
  return (
    <View style={ui.field}>
      <Text style={[ui.label, error ? ui.error : null]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        keyboardType={keyboard ?? 'default'}
        accessibilityLabel={label}
        accessibilityHint={error}
        style={[ui.input, error ? styles.inputError : null]}
      />
      <FieldError text={error} />
    </View>
  );
}

function FieldError({ text }: { text?: string }) {
  return text ? (
    <Text style={ui.error} accessibilityLiveRegion="polite">
      {text}
    </Text>
  ) : null;
}

const styles = StyleSheet.create({
  inputError: { borderColor: '#B3402A', borderWidth: 2 },
});
