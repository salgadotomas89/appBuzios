// Planes de suscripción: HIPÓTESIS DEL CEO, no precios autorizados (la pantalla lo dice).

import type { DemoPlan } from '../types';

export const DEMO_PLANS: DemoPlan[] = [
  {
    id: 'basico',
    label: 'Básico',
    monthlyPriceCents: 0,
    firstMonthFree: false,
    benefits: [
      { es: 'Perfil del establecimiento y ofertas ilimitadas', pt: 'Perfil do estabelecimento e ofertas ilimitadas' },
      { es: 'Reservas y Click & Collect con código QR', pt: 'Reservas e Click & Collect com QR code' },
      { es: 'Paga solo comisión por venta', pt: 'Paga só comissão por venda' },
    ],
    postsPerMonth: 2,
    activeStories: 0,
    sponsoredSlots: 0,
  },
  {
    id: 'social',
    label: 'Social',
    monthlyPriceCents: 4990,
    firstMonthFree: true,
    benefits: [
      { es: 'Publicaciones e historias en el feed Flow', pt: 'Posts e stories no feed Flow' },
      { es: 'Enlaces a Instagram y TikTok', pt: 'Links para Instagram e TikTok' },
      { es: 'Estadísticas básicas de alcance', pt: 'Estatísticas básicas de alcance' },
    ],
    postsPerMonth: 12,
    activeStories: 3,
    sponsoredSlots: 0,
  },
  {
    id: 'premium',
    label: 'Premium',
    monthlyPriceCents: 9990,
    firstMonthFree: true,
    benefits: [
      { es: 'Todo lo de Social', pt: 'Tudo do Social' },
      { es: 'Publicaciones patrocinadas y Flow Agora', pt: 'Posts patrocinados e Flow Agora' },
      { es: 'Estadísticas de conversión por publicación', pt: 'Estatísticas de conversão por post' },
    ],
    postsPerMonth: 30,
    activeStories: 10,
    sponsoredSlots: 2,
  },
  {
    id: 'elite',
    label: 'Elite',
    monthlyPriceCents: 19990,
    firstMonthFree: true,
    benefits: [
      { es: 'Todo lo de Premium', pt: 'Tudo do Premium' },
      { es: 'Destaque en portada y en «Ofertas Flow»', pt: 'Destaque na home e em «Ofertas Flow»' },
      { es: 'Gerente de cuenta y reporte mensual', pt: 'Gerente de conta e relatório mensal' },
    ],
    postsPerMonth: 90,
    activeStories: 30,
    sponsoredSlots: 6,
  },
];
