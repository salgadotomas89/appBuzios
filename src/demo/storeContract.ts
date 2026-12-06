// Interfaz del almacén de la DEMO. La implementa src/demo/store.ts (en memoria, con datos ficticios) y la consumen
// todas las pantallas de src/demo/. Las pantallas no importan los datos directamente.

import type {
  DemoBreakdown,
  DemoCategory,
  DemoEstablishment,
  DemoOffer,
  DemoOrder,
  DemoPaymentMethod,
  DemoPlan,
  DemoPost,
  DemoRegistration,
  DemoRole,
  DemoRootCategory,
  DemoStats,
} from './types';

/** Política financiera bilateral (docs/finanzas/motor-financiero-bilateral.md). Porcentajes en puntos básicos. */
export type FinancialPolicy = {
  travelerFeeBps: number; // 1200 = 12 %
  providerCommissionBps: number; // 1000 = 10 %
  /** Costo de la pasarela por medio de pago: porcentaje + fijo, sobre el total cobrado (gross-up) o sobre la base. */
  processing: Record<DemoPaymentMethod, { rateBps: number; fixedCents: number }>;
  processingModel: 'percent_of_total' | 'percent_of_base';
  travelerProcessingShareBps: number; // 5000 = 50 % lo paga el cliente; el resto el proveedor
};

export type QuoteInput = {
  offerId: string;
  quantity: number;
  nights?: number;
  serviceDate?: string;
  variantId?: string;
  method: DemoPaymentMethod;
};

export type DemoQuote = DemoBreakdown & {
  /** Total que habría pagado al precio habitual comparable, con los mismos cargos (si hay referencia acreditada). */
  referenceTotalCents?: number;
  /** Ahorro real = referenceTotalCents − totalCents, solo si es positivo (Mi ahorro Flow). */
  savingsCents?: number;
  promotionLabel?: string;
};

export type DemoErrorCode =
  | 'sold_out'
  | 'invalid_quantity'
  | 'date_required'
  | 'variant_required'
  | 'code_not_found'
  | 'code_already_used'
  | 'order_not_cancellable'
  | 'invalid_registration';

export class DemoError extends Error {
  constructor(public readonly code: DemoErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'DemoError';
  }
}

export type CatalogFilter = {
  root?: DemoRootCategory;
  categoryId?: string;
  establishmentId?: string;
  query?: string; // sin acentos ni mayúsculas, todas las palabras
  onlyFlowOffers?: boolean; // colección «Ofertas Flow»: promoción vigente con ahorro real
  lastMinute?: boolean; // Flow Agora
};

export type CeoOverview = {
  activeProviders: number;
  activeSubscriptions: Record<string, number>;
  monthlyRecurringCents: number;
  posts: number;
  interactions: number;
  activeUsers: number;
  ordersThisMonth: number;
  grossCents: number;
  platformRevenueCents: number;
  conversionByCategory: { categoryId: string; conversionBps: number }[];
  churnBps: number;
  manipulationAttemptsBlocked: number;
};

export interface DemoStore {
  // Catálogo
  categories(): DemoCategory[];
  establishments(): DemoEstablishment[];
  establishment(id: string): DemoEstablishment | undefined;
  offers(filter?: CatalogFilter): DemoOffer[];
  offer(id: string): DemoOffer | undefined;
  posts(filter?: { kind?: 'story' | 'post'; establishmentId?: string }): DemoPost[];
  plans(): DemoPlan[];

  // Compra y reserva (sin dinero real)
  quote(input: QuoteInput): DemoQuote;
  placeOrder(input: QuoteInput & { originPostId?: string }): DemoOrder;
  orders(): DemoOrder[];
  cancelOrder(orderId: string): DemoOrder;
  /** El establecimiento valida el código/QR una sola vez. */
  redeemCode(code: string): DemoOrder;
  savings(): { totalSavedCents: number; ordersWithSavings: number };

  // Interacción social (local)
  toggleLike(postId: string): boolean;
  isLiked(postId: string): boolean;
  toggleFavorite(offerId: string): boolean;
  isFavorite(offerId: string): boolean;
  toggleFollow(establishmentId: string): boolean;
  isFollowing(establishmentId: string): boolean;

  // Paneles (estadísticas DEMOSTRATIVAS)
  stats(establishmentId: string): DemoStats;
  ceoOverview(): CeoOverview;

  // Alta demostrativa y simulador
  register(registration: DemoRegistration): DemoEstablishment;
  policy(): FinancialPolicy;
  setPolicy(policy: FinancialPolicy): void;

  // Sesión de demo
  role(): DemoRole;
  setRole(role: DemoRole): void;
  /** Establecimiento que «es» el proveedor en la demo. */
  currentEstablishmentId(): string;
  setCurrentEstablishment(id: string): void;

  /** «Hoy» en hora de Búzios (UTC−3), 'YYYY-MM-DD'. */
  today(): string;
  /** Si cambió el día en Búzios desde la última vez, avanza «hoy» y el calendario SIN perder pedidos. true si cambió. */
  refreshDay(): boolean;
  subscribe(listener: () => void): () => void;
  /** Vuelve al estado inicial: borra pedidos, altas, favoritos y cambios de política. */
  reset(): void;
}
