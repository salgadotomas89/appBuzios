// Estadísticas DEMOSTRATIVAS del establecimiento: alcance, interacción, embudo hasta la compra, rendimiento por
// publicación, horas de actividad (barras SVG), comparación semanal y mensualidad frente a ventas atribuidas.
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { colors } from '../../theme';
import type { DemoStore } from '../storeContract';
import type { DemoLanguage, DemoStats } from '../types';
import type { ProviderCopy } from './copy';
import { brl, dec, hourLabel, int, pct } from './format';
import { Badge, Card, Kpi, MeterRow, Notice, ui } from './ui';

export function StatsPanel({ store, t, language }: { store: DemoStore; t: ProviderCopy; language: DemoLanguage }) {
  const establishmentId = store.currentEstablishmentId();
  const stats = store.stats(establishmentId);
  const establishment = store.establishment(establishmentId);
  const plan = store.plans().find(item => item.id === establishment?.plan);
  const posts = new Map(store.posts({ establishmentId }).map(post => [post.id, post]));
  const frequency = stats.uniqueReach ? stats.views / stats.uniqueReach : 0;
  const funnelTop = Math.max(1, stats.profileVisits);

  return (
    <View>
      <Card title={t.stats.title} icon="chart" badge={t.statsBadge}>
        <Text style={ui.muted}>{t.stats.period}</Text>
        <View style={ui.kpiGrid}>
          <Kpi label={t.stats.views} value={int(stats.views)} />
          <Kpi label={t.stats.uniqueReach} value={int(stats.uniqueReach)} />
          <Kpi label={t.stats.likes} value={int(stats.likes)} />
          <Kpi label={t.stats.followers} value={int(stats.followers)} />
          <Kpi label={t.stats.saves} value={int(stats.saves)} />
          <Kpi label={t.stats.shares} value={int(stats.shares)} />
        </View>
        {frequency ? <Text style={ui.body}>{t.stats.viewsVsReach(dec(frequency))}</Text> : null}
      </Card>

      <Card title={t.stats.funnel} icon="bag">
        <MeterRow label={t.stats.profileVisits} value={int(stats.profileVisits)} ratio={1} />
        <MeterRow label={t.stats.productClicks} value={int(stats.productClicks)} ratio={stats.productClicks / funnelTop} />
        <MeterRow label={t.stats.bookClicks} value={int(stats.bookClicks)} ratio={stats.bookClicks / funnelTop} />
        <MeterRow label={t.stats.attributedOrders} value={int(stats.attributedOrders)} ratio={stats.attributedOrders / funnelTop} />
        <View style={ui.kpiGrid}>
          <Kpi label={t.stats.attributedGross} value={brl(stats.attributedGrossCents)} />
          <Kpi label={t.stats.conversion} value={pct(stats.conversionBps)} />
        </View>
      </Card>

      <Card title={t.stats.hours} icon="clock">
        <HourBars byHour={stats.byHour} t={t} />
      </Card>

      <WeeklyCard weekly={stats.weekly} t={t} />

      <Card title={t.stats.byPost} icon="heart">
        {stats.topPosts.map(row => {
          const post = posts.get(row.postId);
          return (
            <View key={row.postId} style={styles.postRow}>
              <Text style={[ui.body, styles.flex]} numberOfLines={1}>
                {post?.caption[language] ?? row.postId}
              </Text>
              <Text style={ui.muted}>
                {int(row.views)} {t.panel.views} · {int(row.orders)} {t.panel.ordersShort}
              </Text>
            </View>
          );
        })}
      </Card>

      <Card title={t.stats.planVsSales} icon="percent">
        <View style={ui.kpiGrid}>
          <Kpi
            label={`${t.stats.monthly}${plan ? ` · ${plan.label}` : ''}`}
            value={plan && plan.monthlyPriceCents > 0 ? brl(plan.monthlyPriceCents) : t.stats.free}
          />
          <Kpi label={t.stats.attributedGross} value={brl(stats.attributedGrossCents)} />
        </View>
        {plan && plan.monthlyPriceCents > 0 ? (
          <Text style={ui.strong}>{t.stats.multiple(`${int(stats.attributedGrossCents / plan.monthlyPriceCents)}×`)}</Text>
        ) : null}
        <Notice tone="warn" text={t.stats.profitWarning} />
      </Card>
    </View>
  );
}

const CHART_HEIGHT = 120;
const CHART_WIDTH = 312;

/** Barras por hora con react-native-svg; la hora pico se resalta. Memoizado: solo cambia con los datos. */
export const HourBars = memo(function HourBarsChart({ byHour, t }: { byHour: number[]; t: ProviderCopy }) {
  const values = byHour.length === 24 ? byHour : Array.from({ length: 24 }, (_, hour) => byHour[hour] ?? 0);
  const max = Math.max(1, ...values);
  const peak = values.indexOf(Math.max(...values));
  const slot = CHART_WIDTH / 24;
  const barWidth = slot - 3;
  const plotHeight = CHART_HEIGHT - 18;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={t.stats.hoursA11y(hourLabel(peak))}>
      <Svg width="100%" height={CHART_HEIGHT} viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}>
        <Line x1={0} x2={CHART_WIDTH} y1={plotHeight} y2={plotHeight} stroke={colors.track} strokeWidth={1} />
        {values.map((value, hour) => {
          const height = Math.max(2, (value / max) * (plotHeight - 4));
          return (
            <Rect
              key={hour}
              x={hour * slot + 1.5}
              y={plotHeight - height}
              width={barWidth}
              height={height}
              rx={2}
              fill={hour === peak ? colors.accent : colors.sea}
              opacity={hour === peak ? 1 : 0.75}
            />
          );
        })}
        {[0, 6, 12, 18, 23].map(hour => (
          <SvgText key={hour} x={hour * slot + slot / 2} y={CHART_HEIGHT - 4} fontSize={10} fill={colors.muted} textAnchor="middle">
            {hourLabel(hour)}
          </SvgText>
        ))}
      </Svg>
      <Badge tone="accent" text={t.stats.peak(hourLabel(peak))} />
    </View>
  );
});

function delta(current: number, previous: number): string {
  if (!previous) return '—';
  const change = Math.round(((current - previous) / previous) * 10000);
  return `${change >= 0 ? '+' : '−'}${pct(Math.abs(change))}`;
}

function WeeklyCard({ weekly, t }: { weekly: DemoStats['weekly']; t: ProviderCopy }) {
  if (!weekly.length) return null;
  const maxViews = Math.max(1, ...weekly.map(week => week.views));
  const last = weekly[weekly.length - 1];
  const previous = weekly.length > 1 ? weekly[weekly.length - 2] : undefined;
  return (
    <Card title={t.stats.weekly} icon="chart">
      {weekly.map(week => (
        <MeterRow
          key={week.label}
          label={week.label}
          value={`${int(week.views)} ${t.stats.weekViews} · ${int(week.orders)} ${t.stats.weekOrders}`}
          ratio={week.views / maxViews}
        />
      ))}
      {previous ? (
        <View style={ui.kpiGrid}>
          <Kpi label={`${t.stats.weekViews} ${t.stats.vsPrevious}`} value={delta(last.views, previous.views)} />
          <Kpi label={`${t.stats.weekOrders} ${t.stats.vsPrevious}`} value={delta(last.orders, previous.orders)} />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  postRow: { gap: 2, paddingVertical: 4 },
  flex: { flex: 1 },
});
