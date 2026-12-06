// Generador DETERMINISTA de estadísticas DEMOSTRATIVAS (la interfaz las etiqueta como tales). Mezcla una base
// ficticia estable por establecimiento con lo que realmente pasa en la sesión (pedidos, me gusta), para que la
// demo reaccione a lo que hace el presentador.

import type { CeoOverview, FinancialPolicy } from '../storeContract';
import type { DemoCategory, DemoEstablishment, DemoOffer, DemoOrder, DemoPlan, DemoPlanId, DemoPost, DemoStats } from '../types';
import { tryComputeBreakdown } from '../../lib/financialEngine';
import { addDays } from './dates';
import { createRandom, seedFrom } from './random';

const PLAN_FACTOR: Record<DemoPlanId, number> = { basico: 0.4, social: 1, premium: 1.8, elite: 3 };

/** Curva horaria típica de un destino de playa: picos a media mañana y por la noche. */
const HOUR_SHAPE = [2, 1, 1, 0, 0, 1, 2, 4, 6, 8, 10, 10, 9, 8, 7, 7, 8, 9, 10, 11, 12, 11, 8, 4];

export type StatsInput = {
  establishment: DemoEstablishment;
  posts: DemoPost[]; // del establecimiento, con los me gusta de la sesión
  offers: DemoOffer[]; // del establecimiento
  orders: DemoOrder[]; // pedidos de la sesión de sus ofertas (cualquier estado)
  followersNow: number;
  today: string;
};

export function buildStats({ establishment, posts, offers, orders, followersNow, today }: StatsInput): DemoStats {
  const rand = createRandom(seedFrom(`stats:${establishment.id}`));
  const factor = PLAN_FACTOR[establishment.plan];
  const views = Math.round(rand.int(2500, 4500) * factor);
  const uniqueReach = Math.round(views * (0.55 + rand.next() * 0.15));
  const profileVisits = Math.round(views * (0.1 + rand.next() * 0.05));
  const productClicks = Math.round(views * (0.06 + rand.next() * 0.04));
  const bookClicks = Math.round(productClicks * (0.3 + rand.next() * 0.15));
  const baseOrders = Math.max(1, Math.round(bookClicks * (0.15 + rand.next() * 0.1)));
  const averagePrice = offers.length
    ? Math.round(offers.reduce((sum, o) => sum + o.basePriceCents, 0) / offers.length)
    : 20000;

  const live = orders.filter(o => o.status !== 'cancelled');
  const postIds = new Set(posts.map(p => p.id));
  const attributedLive = live.filter(o => o.originPostId && postIds.has(o.originPostId));
  const attributedOrders = baseOrders + attributedLive.length;
  const attributedGrossCents =
    baseOrders * averagePrice + attributedLive.reduce((sum, o) => sum + o.breakdown.totalCents, 0);

  const generatedLikes = Math.round(views * 0.05);
  const likes = generatedLikes + posts.reduce((sum, p) => sum + p.likes, 0);

  const byHour = HOUR_SHAPE.map(weight => Math.round((views / 150) * weight * (0.8 + rand.next() * 0.4)));

  const weekly = Array.from({ length: 8 }, (_, i) => {
    const start = addDays(today, -7 * (7 - i));
    const growth = 0.7 + i * 0.06;
    const weekViews = Math.round((views / 8) * growth * (0.85 + rand.next() * 0.3));
    const weekOrders = Math.max(0, Math.round((baseOrders / 8) * growth * (0.7 + rand.next() * 0.6)));
    return { label: `${start.slice(8, 10)}/${start.slice(5, 7)}`, views: weekViews, orders: weekOrders };
  });
  // La semana en curso suma los pedidos reales de la sesión.
  weekly[weekly.length - 1].orders += live.length;

  const topPosts = posts
    .map(post => {
      const postRand = createRandom(seedFrom(`post:${post.id}`));
      const postViews = post.likes * postRand.int(6, 12) + postRand.int(50, 400);
      const postOrders =
        Math.round(postViews * 0.004) + attributedLive.filter(o => o.originPostId === post.id).length;
      return { postId: post.id, views: postViews, orders: postOrders };
    })
    .sort((a, b) => b.views - a.views)
    .slice(0, 3);

  return {
    views,
    uniqueReach,
    likes,
    followers: followersNow,
    saves: Math.round(views * 0.04),
    shares: Math.round(views * 0.015),
    profileVisits,
    productClicks,
    bookClicks,
    attributedOrders,
    attributedGrossCents,
    conversionBps: profileVisits > 0 ? Math.round((attributedOrders * 10_000) / profileVisits) : 0,
    byHour,
    weekly,
    topPosts,
  };
}

export type OverviewInput = {
  establishments: DemoEstablishment[];
  plans: DemoPlan[];
  posts: DemoPost[];
  offers: DemoOffer[];
  categories: DemoCategory[];
  orders: DemoOrder[];
  policy: FinancialPolicy;
};

/** Pedidos ficticios del mes (base estable) y su ticket medio en centavos. */
const BASE_MONTH_ORDERS = 412;
const BASE_AVERAGE_TICKET_CENTS = 46_000;

export function buildCeoOverview({ establishments, plans, posts, offers, categories, orders, policy }: OverviewInput): CeoOverview {
  const rand = createRandom(seedFrom('ceo-overview'));
  const activeSubscriptions: Record<string, number> = {};
  for (const plan of plans) {
    activeSubscriptions[plan.id] = 0;
  }
  let monthlyRecurringCents = 0;
  for (const est of establishments) {
    activeSubscriptions[est.plan] = (activeSubscriptions[est.plan] ?? 0) + 1;
    monthlyRecurringCents += plans.find(p => p.id === est.plan)?.monthlyPriceCents ?? 0;
  }

  // La base del mes se recalcula con la política vigente: el simulador cambia el ingreso de la plataforma.
  // Sin lanzar en el render del panel CEO aunque el simulador deje una política extrema.
  const base = tryComputeBreakdown({
    subtotalCents: BASE_MONTH_ORDERS * BASE_AVERAGE_TICKET_CENTS,
    policy,
    method: 'credit',
  }) ?? { totalCents: 0, platformRevenueCents: 0 };
  const live = orders.filter(o => o.status !== 'cancelled');
  const grossCents = base.totalCents + live.reduce((sum, o) => sum + o.breakdown.totalCents, 0);
  const platformRevenueCents =
    base.platformRevenueCents + live.reduce((sum, o) => sum + o.breakdown.platformRevenueCents, 0);

  const usedCategories = categories.filter(c => offers.some(o => o.categoryId === c.id));
  const conversionByCategory = usedCategories.map(c => {
    const catRand = createRandom(seedFrom(`conv:${c.id}`));
    return { categoryId: c.id, conversionBps: catRand.int(150, 900) };
  });

  const interactions = posts.reduce((sum, p) => sum + p.likes, 0) + rand.int(4000, 6000);

  return {
    activeProviders: establishments.length,
    activeSubscriptions,
    monthlyRecurringCents,
    posts: posts.length,
    interactions,
    activeUsers: rand.int(3200, 3800),
    ordersThisMonth: BASE_MONTH_ORDERS + live.length,
    grossCents,
    platformRevenueCents,
    conversionByCategory,
    churnBps: 380,
    manipulationAttemptsBlocked: 7,
  };
}
