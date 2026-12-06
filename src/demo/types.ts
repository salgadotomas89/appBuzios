// Contrato de datos de la DEMO comercial de Búzios Flow (variante «Búzios Flow DEMO», entrada index.demo.js).
// Todo es ficticio y vive en memoria del teléfono: ningún dato llega a InsForge ni a una pasarela, y cada pantalla
// lo dice. Las interfaces de usuario solo dependen de estos tipos y de DemoStore (src/demo/store.ts), para que más
// adelante la misma interfaz pueda leer de InsForge sin rehacerse.
//
// Dinero siempre en centavos de BRL (enteros). Fechas de servicio 'YYYY-MM-DD' en hora de Búzios.

import type { IconName } from '../components/Icon';

export type DemoLanguage = 'es' | 'pt';
export type Localized = { es: string; pt: string };

/** Raíz estable del catálogo (las 7 actuales más tiendas y traslados para la demo). */
export type DemoRootCategory =
  | 'hospedaje'
  | 'barcos'
  | 'noche'
  | 'gastronomia'
  | 'experiencias'
  | 'actividades'
  | 'tiendas'
  | 'traslados';

/** Subcategoría administrable (las 15 del CEO y las de Flow Shopping). */
export type DemoCategory = {
  id: string; // p. ej. 'posadas', 'fiestas-barco', 'moda-playa'
  root: DemoRootCategory;
  label: Localized;
  icon: IconName;
  order: number;
  /** Filtros propios de la categoría (solo se muestran; la demo filtra por los comunes). */
  filters: Localized[];
};

/** Cómo se vende: por noche (habitaciones), por persona, por entrada, por grupo, o producto con stock. */
export type DemoPriceMode = 'night' | 'person' | 'ticket' | 'group' | 'product';

export type DemoPromotionKind = 'percent' | 'fixed' | 'two_for_one' | 'early_booking' | 'last_minute' | 'season';

export type DemoPromotion = {
  kind: DemoPromotionKind;
  label: Localized;
  /** Porcentaje en puntos básicos (1500 = 15 %) o importe fijo en centavos, según kind. */
  valueBps?: number;
  valueCents?: number;
  /** Vigencia inclusiva de fechas de servicio. */
  startsOn: string;
  endsOn: string;
  /** Flow Agora: cupos reales que quedan a este precio (nunca escasez ficticia). */
  remainingUnits?: number;
  /** early_booking: días mínimos de antelación entre hoy y la fecha de servicio (por defecto 14). Opcional. */
  minDaysAhead?: number;
};

export type DemoVariant = { id: string; label: Localized; stock: number };

export type DemoOffer = {
  id: string;
  establishmentId: string;
  categoryId: string;
  title: Localized;
  description: Localized;
  priceMode: DemoPriceMode;
  /** Precio habitual por unidad, en centavos. */
  basePriceCents: number;
  /**
   * Precio habitual comparable acreditado (mínimo de los 30 días previos sin promoción). Sin él no se muestra
   * tachado: regla de referencia honesta (docs/estrategia/marketplace-integral.md §3.3).
   */
  referencePriceCents?: number;
  promotion?: DemoPromotion;
  /** Cupo libre por fecha (servicios) o null para productos (usa variants). */
  freeUnitsByDate?: Record<string, number>;
  variants?: DemoVariant[];
  /** Imagen: nombre de un asset local de la demo o color de fondo con icono (sin fotos de terceros). */
  image: { kind: 'tone'; tone: string; icon: IconName };
  pickupNote?: Localized; // Click & Collect
  minAge?: number; // +18 en noche y fiestas
  tags: Localized[];
  rating?: { average: number; count: number }; // ficticio, marcado en pantalla
};

export type DemoPlanId = 'basico' | 'social' | 'premium' | 'elite';

export type DemoPlan = {
  id: DemoPlanId;
  label: string;
  /** Hipótesis del CEO, no precios autorizados: la pantalla lo dice. */
  monthlyPriceCents: number;
  firstMonthFree: boolean;
  benefits: Localized[];
  postsPerMonth: number;
  activeStories: number;
  sponsoredSlots: number;
};

export type DemoEstablishment = {
  id: string;
  name: string; // nombre ficticio, siempre con aspecto de ejemplo («Pousada Demo Mar Azul»)
  categoryId: string;
  neighborhood: string; // barrio real de Búzios (Geribá, Centro, Rua das Pedras, Manguinhos, Rasa, Porto da Barra…)
  description: Localized;
  languages: string[];
  plan: DemoPlanId;
  verified: boolean;
  followers: number; // ficticio
};

export type DemoPostSource = 'own_photo' | 'own_video' | 'instagram' | 'tiktok';

export type DemoPost = {
  id: string;
  establishmentId: string;
  offerId?: string;
  source: DemoPostSource;
  caption: Localized;
  sponsored: boolean;
  /** Historia de 24 h o publicación permanente. */
  kind: 'story' | 'post';
  /** Para Instagram/TikTok solo se muestra una tarjeta con el enlace oficial: la demo no carga reproductores. */
  externalUrl?: string;
  image: { kind: 'tone'; tone: string; icon: IconName };
  likes: number; // ficticio
  publishedAt: string; // ISO
};

/** Desglose bilateral de una compra o reserva (src/lib/financialEngine.ts). */
export type DemoBreakdown = {
  subtotalCents: number; // precio de lo comprado, ya con promoción
  travelerFeeCents: number; // servicio Búzios Flow al cliente
  travelerProcessingCents: number; // parte del procesamiento que paga el cliente
  totalCents: number; // lo que paga el cliente
  providerCommissionCents: number;
  providerProcessingCents: number;
  providerSettlementCents: number; // lo que recibe el establecimiento
  platformRevenueCents: number; // ingreso bruto de Búzios Flow (no es utilidad)
  gatewayFeeCents: number; // costo estimado de la pasarela
};

export type DemoPaymentMethod = 'pix' | 'debit' | 'credit' | 'credit_3x' | 'credit_6x';

export type DemoOrderStatus = 'confirmed' | 'cancelled' | 'collected' | 'checked_in';

/** Reserva (servicio) o compra Click & Collect (producto). Se guarda solo en memoria. */
export type DemoOrder = {
  id: string;
  offerId: string;
  variantId?: string;
  serviceDate?: string;
  nights?: number;
  quantity: number;
  method: DemoPaymentMethod;
  breakdown: DemoBreakdown;
  status: DemoOrderStatus;
  /** Código de un solo uso (QR): BZ-XXXX-XXXX como el comprobante real. */
  code: string;
  createdAt: string;
  originPostId?: string; // atribución a una publicación
};

/** Estadísticas DEMOSTRATIVAS de un establecimiento (siempre etiquetadas como tales en pantalla). */
export type DemoStats = {
  views: number;
  uniqueReach: number;
  likes: number;
  followers: number;
  saves: number;
  shares: number;
  profileVisits: number;
  productClicks: number;
  bookClicks: number;
  attributedOrders: number;
  attributedGrossCents: number;
  conversionBps: number;
  byHour: number[]; // 24 valores
  weekly: { label: string; views: number; orders: number }[];
  topPosts: { postId: string; views: number; orders: number }[];
};

/** Solicitud de alta demostrativa de un establecimiento (no se envía a ningún sitio). */
export type DemoRegistration = {
  businessName: string;
  categoryId: string;
  neighborhood: string;
  contactName: string;
  phone: string;
  plan: DemoPlanId;
  sampleOfferTitle: string;
  sampleOfferPriceCents: number;
};

export type DemoRole = 'turista' | 'proveedor' | 'ceo';
