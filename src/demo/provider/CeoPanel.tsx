// Panel del CEO en la DEMO: indicadores de la plataforma (todos demostrativos).
import { Text, View } from 'react-native';
import type { DemoStore } from '../storeContract';
import type { DemoLanguage } from '../types';
import type { ProviderCopy } from './copy';
import { brl, int, pct } from './format';
import { Card, Kpi, MeterRow, ui } from './ui';

export function CeoPanel({ store, t, language }: { store: DemoStore; t: ProviderCopy; language: DemoLanguage }) {
  const overview = store.ceoOverview();
  const categories = new Map(store.categories().map(category => [category.id, category.label[language]]));
  const plans = new Map(store.plans().map(plan => [plan.id as string, plan.label]));
  const subscriptions = Object.entries(overview.activeSubscriptions);
  const totalSubscriptions = Math.max(1, subscriptions.reduce((sum, [, count]) => sum + count, 0));
  const maxConversion = Math.max(1, ...overview.conversionByCategory.map(row => row.conversionBps));

  return (
    <View>
      <Card title={t.ceo.title} icon="shield" badge={t.statsBadge}>
        <View style={ui.kpiGrid}>
          <Kpi label={t.ceo.activeProviders} value={int(overview.activeProviders)} />
          <Kpi label={t.ceo.mrr} value={brl(overview.monthlyRecurringCents)} />
          <Kpi label={t.ceo.posts} value={int(overview.posts)} />
          <Kpi label={t.ceo.interactions} value={int(overview.interactions)} />
          <Kpi label={t.ceo.activeUsers} value={int(overview.activeUsers)} />
          <Kpi label={t.ceo.orders} value={int(overview.ordersThisMonth)} />
          <Kpi label={t.ceo.gross} value={brl(overview.grossCents)} />
          <Kpi label={t.ceo.platformRevenue} value={brl(overview.platformRevenueCents)} hint={t.ceo.platformNote} />
          <Kpi label={t.ceo.churn} value={pct(overview.churnBps)} />
          <Kpi label={t.ceo.blocked} value={int(overview.manipulationAttemptsBlocked)} />
        </View>
      </Card>
      <Card title={t.ceo.subscriptions} icon="star">
        {subscriptions.map(([planId, count]) => (
          <MeterRow key={planId} label={plans.get(planId) ?? planId} value={int(count)} ratio={count / totalSubscriptions} />
        ))}
      </Card>
      <Card title={t.ceo.conversionByCategory} icon="percent">
        {overview.conversionByCategory.map(row => (
          <MeterRow
            key={row.categoryId}
            label={categories.get(row.categoryId) ?? row.categoryId}
            value={pct(row.conversionBps)}
            ratio={row.conversionBps / maxConversion}
          />
        ))}
        {!overview.conversionByCategory.length ? <Text style={ui.muted}>—</Text> : null}
      </Card>
    </View>
  );
}
