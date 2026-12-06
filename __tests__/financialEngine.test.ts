import {
  DEFAULT_POLICY,
  computeAllocation,
  computeBreakdown,
  roundHalfUp,
  totalsByMethod,
  validatePolicy,
} from '../src/lib/financialEngine';
import type { FinancialPolicy } from '../src/demo/storeContract';
import type { DemoPaymentMethod } from '../src/demo/types';
import { createRandom } from '../src/demo/data/random';

// Política con un único costo para todos los medios (los ejemplos de la especificación usan uno por caso).
function policyWith(
  rateBps: number,
  fixedCents: number,
  overrides: Partial<FinancialPolicy> = {},
): FinancialPolicy {
  const cost = { rateBps, fixedCents };
  return {
    travelerFeeBps: 1200,
    providerCommissionBps: 1000,
    processingModel: 'percent_of_total',
    travelerProcessingShareBps: 5000,
    processing: { pix: cost, debit: cost, credit: cost, credit_3x: cost, credit_6x: cost },
    ...overrides,
  };
}


describe('roundHalfUp', () => {
  it('redondea la mitad hacia arriba con enteros', () => {
    expect(roundHalfUp(BigInt(5), BigInt(10))).toBe(BigInt(1));
    expect(roundHalfUp(BigInt(4), BigInt(10))).toBe(BigInt(0));
    expect(roundHalfUp(BigInt(15), BigInt(10))).toBe(BigInt(2));
    expect(roundHalfUp(BigInt(0), BigInt(7))).toBe(BigInt(0));
  });
});

describe('caso de referencia del CEO (§2.4)', () => {
  it('reproduce exactamente R$ 140 con 12 % / 10 % / crédito 3 % / 50-50 / gross-up', () => {
    const b = computeBreakdown({ subtotalCents: 14000, policy: DEFAULT_POLICY, method: 'credit' });
    expect(b).toEqual({
      subtotalCents: 14000,
      travelerFeeCents: 1680,
      travelerProcessingCents: 239,
      totalCents: 15919,
      providerCommissionCents: 1400,
      providerProcessingCents: 239,
      providerSettlementCents: 12361,
      platformRevenueCents: 3080,
      gatewayFeeCents: 478,
    });
    expect(b.providerSettlementCents + b.platformRevenueCents + b.gatewayFeeCents).toBe(b.totalCents);
  });

  it('modelo percent_of_base da 15 915 (§2.4)', () => {
    const a = computeAllocation({
      subtotalCents: 14000,
      policy: policyWith(300, 0, { processingModel: 'percent_of_base' }),
      method: 'credit',
    });
    expect(a.gatewayFeeCents).toBe(470);
    expect(a.travelerProcessingCents).toBe(235);
    expect(a.totalCents).toBe(15915);
    expect(a.providerProcessingCents).toBe(235);
    expect(a.platformProcessingCents).toBe(0);
    expect(a.providerSettlementCents).toBe(12365);
    expect(a.platformRevenueCents).toBe(3080);
  });
});

describe('ejemplos de la especificación (§2.5–2.8)', () => {
  it('Ejemplo 1: Pix fijo, la plataforma gana el centavo de residuo', () => {
    const a = computeAllocation({
      subtotalCents: 30000,
      policy: policyWith(0, 199, { providerCommissionBps: 1500 }),
      method: 'pix',
    });
    expect([a.totalCents, a.gatewayFeeCents, a.travelerProcessingCents, a.providerProcessingCents]).toEqual([
      33700, 199, 100, 100,
    ]);
    expect(a.platformProcessingCents).toBe(-1);
    expect(a.providerSettlementCents).toBe(25400);
    expect(a.platformRevenueCents).toBe(8101);
  });

  it('Ejemplo 2: crédito 6 cuotas, pousada 3 noches', () => {
    const a = computeAllocation({ subtotalCents: 135000, policy: policyWith(349, 49), method: 'credit_6x' });
    expect([a.totalCents, a.gatewayFeeCents, a.travelerProcessingCents, a.providerProcessingCents]).toEqual([
      153910, 5420, 2710, 2710,
    ]);
    expect(a.providerSettlementCents).toBe(118790);
    expect(a.platformRevenueCents).toBe(29700);
  });

  it('Ejemplo 3: barco por persona × 3', () => {
    const a = computeAllocation({
      subtotalCents: 54000,
      policy: policyWith(299, 49, { providerCommissionBps: 1800 }),
      method: 'credit',
    });
    expect([a.totalCents, a.gatewayFeeCents, a.travelerProcessingCents]).toEqual([61423, 1886, 943]);
    expect(a.providerSettlementCents).toBe(43337);
    expect(a.platformRevenueCents).toBe(16200);
  });

  it('Ejemplo 4: promoción subsidiada por la plataforma', () => {
    const a = computeAllocation({
      subtotalCents: 90000,
      subsidyCents: 8000,
      policy: policyWith(299, 49),
      method: 'credit',
    });
    expect(a.travelerFeeCents).toBe(10800);
    expect(a.commissionBaseCents).toBe(98000);
    expect(a.providerCommissionCents).toBe(9800);
    expect(a.totalCents).toBe(102355);
    expect(a.gatewayFeeCents).toBe(3109);
    expect(a.platformProcessingCents).toBe(-1);
    expect(a.providerSettlementCents).toBe(86645);
    expect(a.platformGrossCents).toBe(20600);
    expect(a.platformRevenueCents).toBe(12601);
  });

  it('tabla por método del caso de referencia (§2.9)', () => {
    const rows: [number, number, number, number, number, number, number, number][] = [
      // r, k, T, P_t, G, P_p, N, R
      [300, 0, 15919, 239, 478, 239, 12361, 3080],
      [0, 199, 15780, 100, 199, 100, 12500, 3081],
      [189, 35, 15847, 167, 335, 168, 12432, 3080],
      [299, 49, 15943, 263, 526, 263, 12337, 3080],
      [349, 49, 15983, 303, 607, 304, 12296, 3080],
      [399, 49, 16024, 344, 688, 344, 12256, 3080],
    ];
    for (const [r, k, T, Pt, G, Pp, N, R] of rows) {
      const b = computeBreakdown({ subtotalCents: 14000, policy: policyWith(r, k), method: 'credit' });
      expect([b.totalCents, b.travelerProcessingCents, b.gatewayFeeCents, b.providerProcessingCents]).toEqual([
        T,
        Pt,
        G,
        Pp,
      ]);
      expect([b.providerSettlementCents, b.platformRevenueCents]).toEqual([N, R]);
    }
  });
});

describe('DEFAULT_POLICY y validación', () => {
  it('es válida y el Pix sale más barato que el crédito', () => {
    expect(validatePolicy(DEFAULT_POLICY)).toEqual([]);
    const totals = totalsByMethod(14000, DEFAULT_POLICY);
    expect(totals.credit).toBe(15919);
    expect(totals.pix).toBeLessThan(totals.debit);
    expect(totals.debit).toBeLessThan(totals.credit);
    expect(totals.credit).toBeLessThan(totals.credit_3x);
  });

  it('rechaza políticas y entradas fuera de rango', () => {
    expect(validatePolicy({ ...DEFAULT_POLICY, travelerFeeBps: 3500 })).toEqual(['travelerFeeBps']);
    expect(validatePolicy(policyWith(2600, 0))).toContain('processing.pix');
    expect(() => computeBreakdown({ subtotalCents: 10.5, policy: DEFAULT_POLICY, method: 'pix' })).toThrow(
      'quote_amount_out_of_range',
    );
    expect(() =>
      computeBreakdown({ subtotalCents: 1000, policy: { ...DEFAULT_POLICY, providerCommissionBps: 10000 }, method: 'credit' }),
    ).toThrow('quote_economics_invalid');
  });

  it('con costo 0 no hay procesamiento', () => {
    const b = computeBreakdown({ subtotalCents: 12345, policy: policyWith(0, 0), method: 'debit' });
    expect(b.gatewayFeeCents).toBe(0);
    expect(b.totalCents).toBe(12345 + b.travelerFeeCents);
  });
});

describe('propiedad: 5.000 entradas pseudoaleatorias por modelo (semilla fija)', () => {
  const methods: DemoPaymentMethod[] = ['pix', 'debit', 'credit', 'credit_3x', 'credit_6x'];

  for (const model of ['percent_of_total', 'percent_of_base'] as const) {
    it(`suma exacta, no negativos, residuo acotado y monotonía (${model})`, () => {
      // PRNG determinista con semilla fija.
      const { int } = createRandom(model === 'percent_of_total' ? 20261206 : 6122026);
      for (let i = 0; i < 5000; i++) {
        const policy = policyWith(int(0, 2500), int(0, 500), {
          processingModel: model,
          travelerFeeBps: int(0, 3000),
          providerCommissionBps: int(0, 3000),
          travelerProcessingShareBps: int(0, 10000),
        });
        // Base suficiente para que la liquidación no sea negativa con el fijo máximo.
        const subtotalCents = int(1000, 5_000_000);
        const method = methods[i % methods.length];
        const a = computeAllocation({ subtotalCents, policy, method });

        expect(a.providerSettlementCents + a.platformRevenueCents + a.gatewayFeeCents).toBe(a.totalCents);
        expect(a.travelerProcessingCents + a.providerProcessingCents + a.platformProcessingCents).toBe(
          a.gatewayFeeCents,
        );
        expect(a.subtotalCents + a.travelerFeeCents + a.travelerProcessingCents).toBe(a.totalCents);
        for (const v of [
          a.travelerFeeCents,
          a.travelerProcessingCents,
          a.providerCommissionCents,
          a.providerProcessingCents,
          a.providerSettlementCents,
          a.platformRevenueCents,
          a.gatewayFeeCents,
        ]) {
          expect(v).toBeGreaterThanOrEqual(0);
          expect(Number.isInteger(v)).toBe(true);
        }
        // Reparto sin parte de la plataforma: el residuo es de ±1 centavo como máximo.
        expect(Math.abs(a.platformProcessingCents)).toBeLessThanOrEqual(1);
        expect(a.totalCents).toBeGreaterThanOrEqual(a.amountBeforeProcessingCents);

        // Monotonía: más subtotal → total y liquidación no menores.
        const b = computeAllocation({ subtotalCents: subtotalCents + 100, policy, method });
        expect(b.totalCents).toBeGreaterThanOrEqual(a.totalCents);
        expect(b.providerSettlementCents).toBeGreaterThanOrEqual(a.providerSettlementCents);
        // Más cargo al turista → total no menor.
        const c = computeAllocation({
          subtotalCents,
          policy: { ...policy, travelerFeeBps: Math.min(3000, policy.travelerFeeBps + 100) },
          method,
        });
        expect(c.totalCents).toBeGreaterThanOrEqual(a.totalCents);
      }
    });
  }

  it('es determinista', () => {
    const input = { subtotalCents: 987654, policy: DEFAULT_POLICY, method: 'credit_6x' as const };
    expect(computeAllocation(input)).toEqual(computeAllocation(input));
  });
});
