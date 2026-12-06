// Motor financiero bilateral PURO (docs/finanzas/motor-financiero-bilateral.md §2). Sin estado ni red: lo usa la
// DEMO y está pensado para la versión real (mismas fórmulas que connectical_fin_compute en SQL).
//
// Importes en centavos BRL enteros, tasas en puntos básicos. Redondeo explícito half-up con enteros:
// RHU(a, b) = floor((2a + b) / (2b)). Los cálculos intermedios van en BigInt porque el numerador del gross-up
// (A·10⁸) supera Number.MAX_SAFE_INTEGER con importes altos.
//
// Invariante: liquidación proveedor + ingreso plataforma + pasarela == total cobrado, exacto. El residuo de redondeo
// del procesamiento (P_b) lo absorbe la plataforma: se calcula por diferencia, nunca redondeando.

import type { DemoBreakdown, DemoPaymentMethod } from '../demo/types';
import type { FinancialPolicy } from '../demo/storeContract';

export const PAYMENT_METHODS: readonly DemoPaymentMethod[] = ['pix', 'debit', 'credit', 'credit_3x', 'credit_6x'];

/** Mayor importe admitido (integer de PostgreSQL). */
export const MAX_AMOUNT_CENTS = 2_147_483_647;

/**
 * Política inicial de la DEMO. Cargo turista 12 %, comisión 10 %, reparto del procesamiento 50/50, plataforma 0 %.
 * Costos por medio = VALORES DE REFERENCIA, no contratados (docs/finanzas/viabilidad-regulatoria-brasil.md §7):
 * - pix: R$ 0,99 fijo (Asaas destacado; el estudio exige costo real por medio, no 3 % en Pix);
 * - debit: 1,89 % + R$ 0,35 (lista Asaas);
 * - credit: 3 % sin fijo (procesamiento de referencia del CEO, caso §2.4);
 * - credit_3x / credit_6x: 3,49 % + R$ 0,49 (Asaas cobra la misma franja 2–6x; sin intereses al comprador).
 */
export const DEFAULT_POLICY: FinancialPolicy = Object.freeze({
  travelerFeeBps: 1200,
  providerCommissionBps: 1000,
  processing: Object.freeze({
    pix: Object.freeze({ rateBps: 0, fixedCents: 99 }),
    debit: Object.freeze({ rateBps: 189, fixedCents: 35 }),
    credit: Object.freeze({ rateBps: 300, fixedCents: 0 }),
    credit_3x: Object.freeze({ rateBps: 349, fixedCents: 49 }),
    credit_6x: Object.freeze({ rateBps: 349, fixedCents: 49 }),
  }),
  processingModel: 'percent_of_total',
  travelerProcessingShareBps: 5000,
}) as FinancialPolicy;

const B0 = BigInt(0);
const B2 = BigInt(2);
const BPS = BigInt(10_000);
const BPS2 = BigInt(100_000_000);

/** Redondeo half-up de a / b con enteros (a ≥ 0, b > 0). */
export function roundHalfUp(a: bigint, b: bigint): bigint {
  if (b <= B0) {
    throw new RangeError('roundHalfUp: divisor must be positive');
  }
  if (a < B0) {
    // Simetría alejándose de cero (como round() de PostgreSQL); no ocurre con entradas válidas.
    return -roundHalfUp(-a, b);
  }
  return (B2 * a + b) / (B2 * b);
}

/** Lista de problemas de la política (vacía si es válida). Rangos de la especificación §3.1–3.3. */
export function validatePolicy(policy: FinancialPolicy): string[] {
  const errors: string[] = [];
  const intIn = (value: unknown, min: number, max: number) =>
    typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
  if (!intIn(policy.travelerFeeBps, 0, 3000)) errors.push('travelerFeeBps');
  if (!intIn(policy.providerCommissionBps, 0, 10_000)) errors.push('providerCommissionBps');
  if (!intIn(policy.travelerProcessingShareBps, 0, 10_000)) errors.push('travelerProcessingShareBps');
  if (policy.processingModel !== 'percent_of_total' && policy.processingModel !== 'percent_of_base') {
    errors.push('processingModel');
  }
  for (const method of PAYMENT_METHODS) {
    const cost = policy.processing?.[method];
    if (!cost || !intIn(cost.rateBps, 0, 2500) || !intIn(cost.fixedCents, 0, 1000)) {
      errors.push(`processing.${method}`);
    }
  }
  return errors;
}

export type BreakdownInput = {
  /** Precio de lo comprado ya con promoción (B), en centavos. */
  subtotalCents: number;
  policy: FinancialPolicy;
  method: DemoPaymentMethod;
  /** Parte del descuento que financia la plataforma (S, §3.5). La DEMO no la usa: 0. */
  subsidyCents?: number;
};

/** Desglose completo: DemoBreakdown más los términos intermedios de la especificación. */
export type Allocation = DemoBreakdown & {
  amountBeforeProcessingCents: number; // A = B + F
  commissionBaseCents: number; // V = B + S
  subsidyCents: number; // S
  platformProcessingCents: number; // P_b (residuo de redondeo con reparto 50/50)
  platformGrossCents: number; // I = F + C
};

const toInt = (value: bigint) => Number(value);

/** Calcula el reparto bilateral completo (§2.2, pasos 1–10). Lanza RangeError si la entrada es inválida. */
export function computeAllocation({ subtotalCents, policy, method, subsidyCents = 0 }: BreakdownInput): Allocation {
  if (!Number.isInteger(subtotalCents) || subtotalCents < 0 || subtotalCents > MAX_AMOUNT_CENTS) {
    throw new RangeError('quote_amount_out_of_range');
  }
  if (!Number.isInteger(subsidyCents) || subsidyCents < 0) {
    throw new RangeError('quote_economics_invalid');
  }
  const problems = validatePolicy(policy);
  if (problems.length > 0) {
    throw new RangeError(`invalid_policy: ${problems.join(', ')}`);
  }

  const cost = policy.processing[method];
  const f = BigInt(policy.travelerFeeBps);
  const c = BigInt(policy.providerCommissionBps);
  const r = BigInt(cost.rateBps);
  const k = BigInt(cost.fixedCents);
  const st = BigInt(policy.travelerProcessingShareBps);
  const sp = BPS - st; // el resto lo paga el proveedor; la plataforma absorbe 0 % (solo el residuo)

  const B = BigInt(subtotalCents);
  const S = BigInt(subsidyCents);
  const F = roundHalfUp(B * f, BPS);
  const V = B + S;
  const C = roundHalfUp(V * c, BPS);
  const A = B + F;

  let T: bigint;
  let G: bigint;
  let Pt: bigint;
  if (policy.processingModel === 'percent_of_total') {
    // Gross-up: T = (A + s_t·k) / (1 − r·s_t), en enteros.
    T = roundHalfUp(A * BPS2 + k * st * BPS, BPS2 - r * st);
    G = roundHalfUp(T * r, BPS) + k;
    Pt = T - A;
  } else {
    G = roundHalfUp(A * r, BPS) + k;
    Pt = roundHalfUp(G * st, BPS);
    T = A + Pt;
  }
  const Pp = roundHalfUp(G * sp, BPS);
  const Pb = G - Pt - Pp;
  const N = V - C - Pp;
  const R = F + C - S - Pb;

  if (T > BigInt(MAX_AMOUNT_CENTS)) {
    throw new RangeError('quote_amount_out_of_range');
  }
  if (N < B0 || Pt < B0) {
    throw new RangeError('quote_economics_invalid');
  }
  if (N + R + G !== T) {
    // Imposible por construcción (§2.3); se deja como guarda explícita.
    throw new Error('financial_invariant_broken');
  }

  return {
    subtotalCents,
    travelerFeeCents: toInt(F),
    travelerProcessingCents: toInt(Pt),
    totalCents: toInt(T),
    providerCommissionCents: toInt(C),
    providerProcessingCents: toInt(Pp),
    providerSettlementCents: toInt(N),
    platformRevenueCents: toInt(R),
    gatewayFeeCents: toInt(G),
    amountBeforeProcessingCents: toInt(A),
    commissionBaseCents: toInt(V),
    subsidyCents,
    platformProcessingCents: toInt(Pb),
    platformGrossCents: toInt(F + C),
  };
}

/** Desglose que muestran la DEMO y el simulador (DemoBreakdown). */
export function computeBreakdown(input: BreakdownInput): DemoBreakdown {
  const a = computeAllocation(input);
  return {
    subtotalCents: a.subtotalCents,
    travelerFeeCents: a.travelerFeeCents,
    travelerProcessingCents: a.travelerProcessingCents,
    totalCents: a.totalCents,
    providerCommissionCents: a.providerCommissionCents,
    providerProcessingCents: a.providerProcessingCents,
    providerSettlementCents: a.providerSettlementCents,
    platformRevenueCents: a.platformRevenueCents,
    gatewayFeeCents: a.gatewayFeeCents,
  };
}

/** Total por cada medio de pago (para mostrarlos todos antes de elegir, como exige el estudio regulatorio). */
export function totalsByMethod(subtotalCents: number, policy: FinancialPolicy): Record<DemoPaymentMethod, number> {
  const out = {} as Record<DemoPaymentMethod, number>;
  for (const method of PAYMENT_METHODS) {
    out[method] = computeBreakdown({ subtotalCents, policy, method }).totalCents;
  }
  return out;
}

/**
 * Como computeBreakdown, pero devuelve null en vez de lanzar (importe fuera de rango, política que deja la
 * liquidación negativa…). Para pantallas que calculan durante el render: un error ahí cerraría la app.
 */
export function tryComputeBreakdown(input: BreakdownInput): DemoBreakdown | null {
  try {
    return computeBreakdown(input);
  } catch {
    return null;
  }
}
