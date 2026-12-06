// Planes Flow Premium (hipótesis de precios en validación). Sin pago real: «Quero este plano» solo marca el plan
// elegido en la demo.
import { StyleSheet, Text, View } from 'react-native';
import { Icon } from '../../components/Icon';
import { colors } from '../../theme';
import type { DemoStore } from '../storeContract';
import type { DemoLanguage, DemoPlanId } from '../types';
import type { ProviderCopy } from './copy';
import { brl, int } from './format';
import { Badge, Button, Card, Notice, ui } from './ui';

export function PlansScreen({
  store,
  t,
  language,
  chosen,
  onChoose,
}: {
  store: DemoStore;
  t: ProviderCopy;
  language: DemoLanguage;
  chosen: DemoPlanId | null;
  onChoose: (plan: DemoPlanId) => void;
}) {
  const plans = store.plans();
  const current = store.establishment(store.currentEstablishmentId())?.plan;
  const rows: { label: string; value: (index: number) => string }[] = [
    { label: t.plans.postsPerMonth, value: i => int(plans[i].postsPerMonth) },
    { label: t.plans.activeStories, value: i => int(plans[i].activeStories) },
    { label: t.plans.sponsoredSlots, value: i => int(plans[i].sponsoredSlots) },
  ];

  return (
    <View>
      <Card title={t.plans.title} icon="star">
        <Text style={ui.body}>{t.plans.intro}</Text>
        <Notice tone="warn" text={t.plans.disclaimer} />
      </Card>

      {plans.map(plan => {
        const isChosen = chosen === plan.id;
        return (
          <Card key={plan.id} title={plan.label} icon={plan.id === 'elite' ? 'star' : plan.id === 'basico' ? 'home' : 'chart'}>
            <View style={ui.row}>
              {current === plan.id ? <Badge tone="sand" text={t.plans.current} /> : null}
              {plan.firstMonthFree && plan.monthlyPriceCents > 0 ? <Badge tone="accent" text={t.plans.firstMonthFree} /> : null}
              {isChosen ? <Badge tone="sea" text={t.plans.chosen} /> : null}
            </View>
            <Text style={styles.price}>
              {plan.monthlyPriceCents ? brl(plan.monthlyPriceCents) : t.plans.free}
              {plan.monthlyPriceCents ? <Text style={ui.muted}>{t.plans.perMonth}</Text> : null}
            </Text>
            {plan.benefits.map((benefit, index) => (
              <View key={index} style={styles.benefit}>
                <Icon name="check" size={16} color={colors.sea} />
                <Text style={[ui.body, styles.flex]}>{benefit[language]}</Text>
              </View>
            ))}
            <Button title={isChosen ? t.plans.chosen : t.plans.choose} kind={isChosen ? 'secondary' : 'primary'} onPress={() => onChoose(plan.id)} />
          </Card>
        );
      })}

      <Card title={t.plans.compare} icon="chart">
        <View style={styles.tableRow}>
          <Text style={[ui.label, styles.firstCol]} />
          {plans.map(plan => (
            <Text key={plan.id} style={[ui.label, styles.col]}>
              {plan.label}
            </Text>
          ))}
        </View>
        {rows.map(row => (
          <View key={row.label} style={styles.tableRow} accessible accessibilityLabel={`${row.label}: ${plans.map((p, i) => `${p.label} ${row.value(i)}`).join(', ')}`}>
            <Text style={[ui.body, styles.firstCol]}>{row.label}</Text>
            {plans.map((plan, index) => (
              <Text key={plan.id} style={[ui.strong, styles.col]}>
                {row.value(index)}
              </Text>
            ))}
          </View>
        ))}
        <Text style={ui.muted}>{t.plans.noPayment}</Text>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  price: { fontSize: 26, fontWeight: '800', color: colors.text },
  benefit: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  flex: { flex: 1 },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.track },
  firstCol: { flex: 2 },
  col: { flex: 1, textAlign: 'center' },
});
