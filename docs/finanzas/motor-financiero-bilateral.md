# Motor financiero bilateral — especificación

Búzios Flow · 05-12-2026 · rama `work/rc-1.0` · **solo diseño**: este documento no cambia código, migraciones ni
pruebas. Se apoya en la migración 29 (`202612050001_rc_hardening.sql`, en curso en otro árbol de trabajo) y numera sus
migraciones desde la 30. Pagos siguen simulados; pasarela recomendada Asaas, alternativa Stripe
([comparativa](../pagos/comparativa-pasarelas-brasil.md)).

**Requisito del CEO (autoritativo).** Dos comisiones independientes —cargo de servicio al turista y comisión
comercial al proveedor— más el reparto del costo **real** de la pasarela entre turista y proveedor. Configuración
inicial: cargo turista 12 %, comisión alojamiento 10 %, procesamiento de referencia 3 %, reparto 50 % turista /
50 % proveedor, Búzios Flow absorbe 0 %. Todo configurable desde la consola de administración, versionado y auditado.

Notación usada en todo el documento: importes en **centavos BRL enteros**; tasas en **puntos básicos** (bps,
1 % = 100 bps); `RHU(a, b)` = redondeo *half-up* de `a / b` con enteros (`a ≥ 0`, `b > 0`):
`RHU(a, b) = floor((2a + b) / (2b))`. En PostgreSQL `round(a::numeric / b)` da el mismo resultado para `a ≥ 0`
(redondea la mitad alejándose de cero), que es el que ya fija `__tests__/fixtures/quote-parity.json`.

---

## 1. Auditoría del motor actual

### 1.1 Estado encontrado

| Pieza | Dónde | Qué hace hoy |
| --- | --- | --- |
| Cotización | `connectical_create_quote` (última versión en `202611160006`; la 29 la reescribe para promociones noche a noche) | Lista = precio × cantidad × noches; descuento por promoción (lo financia el proveedor); `fee = round(subtotal × p_service_fee_rate_bps)` con `p_service_fee_rate_bps ∈ {400, 600, 800}` **elegido por el cliente**; comisión resuelta producto > proveedor+categoría > proveedor; guarda `provider_commission_source`; redacta la comisión si quien cotiza no es admin. Caduca a los 15 min. |
| Retención | `connectical_create_reservation_hold` (`202611150002`) | Copia la cotización a la reserva: `amount_cents = traveler_total_cents = subtotal + fee`; **`connectical_margin_cents = service_fee_cents`** (nombre engañoso: no es margen). |
| Restricciones | `202611110001` | `connectical_reservations.service_fee_rate_bps in (400,600,800)` (CHECK y DEFAULT 600); `connectical_quotes.traveler_total_cents = subtotal_cents + service_fee_cents`; `payment_method in ('card','pix')`. |
| Privacidad | `202611140010` | `connectical_redact_reservation`: el turista nunca ve comisión; quien no es el turista no ve su uuid ni la clave de idempotencia. `connectical_quotes` sin `traveler_user_id` ni comisión en lectura directa. |
| Pago simulado | `202612040002` | Dos llaves (`simulated_payments_enabled` + `environment ∈ {lab, staging}`); `payment_simulated` marca la reserva; `connectical_payment_mode()` devuelve `simulated` o `unavailable`. |
| Webhooks | `202611140008` / `202611140010` | `connectical_system_ingest_payment_event`: idempotente por `(gateway, event_id)`, exige BRL e importe exacto, deja revisiones. **No recibe la tarifa real** de la pasarela. Tipos: aprobado, rechazado, pendiente. |
| Reembolsos | `202611140003` | `connectical_refunds` + `connectical_admin_record_refund`: tope en lo cobrado, idempotente, total exige cancelar. **No reparte** el reembolso entre cargo, comisión y neto del proveedor. La 29 añade `refund_settled_at` y `connectical_admin_settle_refund`. |
| KPIs | `connectical_admin_kpis` (`202611150002`), `connectical_admin_category_kpis` (`202611170004`), `connectical_provider_stats` (`202611170002`) | Ingresos solo de reservas en estado `confirmed` (una reserva reembolsada parcialmente y cancelada sale del ingreso, pero su reembolso se resta igual: **bases mezcladas**); categoría tomada de la oferta **actual**, no la congelada; el periodo es la fecha de creación, no la de cobro. |
| Cliente | `src/utils/pricingPolicy.ts`, `src/utils/journey.ts` | Demo con `DEMO_SERVICE_FEE_RATES` 4/6/8 % y costos de pasarela ilustrativos (3,99 % + 39 c) que **no** se congelan en la base. `src/utils/reservationTotals.ts` replica las bases mezcladas. El portal (`ReservationPortal.tsx` ~l. 797) muestra chips 4/6/8 % para el turista y la línea `connecticalIncome` con `connectical_margin_cents`. |
| Pasarela | `src/utils/paymentEngine.ts`, `src/payments/gateways.ts` | Tres llaves para cobrar de verdad; ningún adaptador vivo. |

Huecos conocidos (auditoría previa, confirmados): reembolsos sin asignación; KPIs solo sobre confirmadas y con
bases mezcladas; sin libro de liquidaciones ni pagos al proveedor; sin contracargos; KPI por categoría actual;
`connectical_margin_cents` engañoso. Nuevos: el procesamiento no existe en el servidor; el turista elige su propio
cargo; las tasas de comisión se editan en sitio (solo el registro de auditoría guarda el valor anterior) y no
tienen vigencia futura.

### 1.2 Qué se reutiliza tal cual

- Bloqueo por oferta (`connectical_lock_offer`), inventario por noches, expiración de retenciones y barrido.
- Resolución de comisión en tres niveles y su trazabilidad (`provider_commission_source`); se añade un cuarto nivel
  al final (política por categoría).
- Promociones por oferta y la lógica noche a noche de la 29 (el descuento se sigue calculando ahí).
- Congelación en la cotización y copia a la reserva; caducidad de 15 min de la cotización y 10 min de la retención.
- `connectical_redact_reservation`, `connectical_can_read_reservation` y la norma de grants por columna.
- Idempotencia de webhooks y de reembolsos; revisiones de pago para la administración.
- `connectical_admin_audit_log` para toda acción administrativa.
- `connectical_categories` como catálogo (las 7 categorías aplican igual: pousadas, barcos, noche, buggy,
  experiencias, restaurantes, actividades).
- Las dos llaves de pago simulado y `connectical_payment_mode()` (la 29 hace que la retención falle si es
  `unavailable`).

### 1.3 Qué cambia

- `connectical_create_quote`: deja de recibir la tasa de cargo; la resuelve el servidor desde la política vigente;
  calcula procesamiento por método y congela una **tabla de precios por método**.
- `connectical_create_reservation_hold`: recibe la opción de pago; `amount_cents` pasa a ser el total con
  procesamiento de esa opción.
- `connectical_simulate_payment` y `connectical_system_ingest_payment_event`: aceptan `debit`/`credit` y cuotas;
  publican el asiento de cobro en el libro; el webhook acepta la tarifa real.
- `connectical_admin_record_refund`: recibe la **causa** y asigna el reembolso por partes.
- Setters de comisión (`connectical_admin_set_offer_commission`, `..._set_provider_commission`,
  `..._set_provider_category_rate`): pasan a escribir historial con vigencia (quedan como envoltorios).
- KPIs: se recalculan desde el libro, con categoría congelada y reconocimiento por cobrado − reembolsado.
- Restricciones: se elimina `in (400,600,800)`; `connectical_margin_cents` queda obsoleto (se elimina en la 34).

### 1.4 Qué es nuevo

Versiones de política financiera con vigencia; tasas por categoría; costos por método y cuotas; subsidios
promocionales con tope y presupuesto; margen mínimo; opciones de pago congeladas por cotización; libro de
asignación por reserva con invariante de suma exacta; conciliación de tarifas reales; pagos al proveedor (*payouts*);
contracargos; KPIs de ingreso bruto, costo de procesamiento e ingreso neto; vista previa de liquidación para el
proveedor; editor de políticas con historial.

---

## 2. Fórmulas exactas

### 2.1 Entradas (todas congeladas en la cotización)

| Símbolo | Significado | Origen |
| --- | --- | --- |
| `L` | Precio de lista: Σ por noche/unidad de precio × cantidad | oferta (y calendario de la 29) |
| `D` | Descuento total de promociones, noche a noche | promoción (29) |
| `S` | Parte de `D` que financia la plataforma (subsidio), con topes | programa de subsidio (§3.5) |
| `D_p = D − S` | Parte de `D` que financia el proveedor | |
| `f` | Cargo al turista (bps) | política, por categoría |
| `c` | Comisión del proveedor (bps) | producto > proveedor+categoría > proveedor > política por categoría |
| `r`, `k` | Tasa (bps) y fijo (centavos) de la pasarela para la opción de pago | tabla de costos por método |
| `s_t`, `s_p`, `s_b` | Reparto del procesamiento turista / proveedor / plataforma (bps, suman 10 000) | política (con anulación por opción) |
| modelo | `total_charged` (porcentaje del total cobrado, *gross-up*) o `pre_processing` (porcentaje de la base) | política |

### 2.2 Cálculo (orden obligatorio)

```
1. B   = L − D                       precio del servicio que paga el turista
2. F   = RHU(B · f, 10⁴)             cargo de servicio al turista
3. V   = B + S                       venta del proveedor (base comisionable)
4. C   = RHU(V · c, 10⁴)             comisión del proveedor
5. A   = B + F                       importe antes de procesamiento

6a. Modelo total_charged (gross-up; la pasarela cobra r sobre lo que se le pide cobrar):
    T   = RHU(A · 10⁸ + k · s_t · 10⁴,  10⁸ − r · s_t)
    G   = RHU(T · r, 10⁴) + k        costo estimado de la pasarela sobre T
    P_t = T − A                      procesamiento que paga el turista
6b. Modelo pre_processing (la cuota se calcula sobre A, sin gross-up):
    G   = RHU(A · r, 10⁴) + k
    P_t = RHU(G · s_t, 10⁴)
    T   = A + P_t

7. P_p = RHU(G · s_p, 10⁴)           procesamiento a cargo del proveedor
8. P_b = G − P_t − P_p               procesamiento a cargo de la plataforma (incluye el residuo de redondeo)
9. N   = V − C − P_p                 liquidación estimada al proveedor
10. Ingreso bruto plataforma  I = F + C
    Ingreso neto plataforma   R = F + C − S − P_b
```

Derivación del gross-up: se busca `T` tal que `T = A + s_t·(r·T + k)` (con `r`, `s_t` como fracciones), de donde
`T = (A + s_t·k) / (1 − r·s_t)`. En enteros: numerador `A·10⁸ + k·s_t·10⁴`, denominador `10⁸ − r·s_t`. El
denominador es positivo si `r ≤ 2 500` bps (validación de la política; ninguna pasarela supera el 25 %).

**Recargos.** Todo recargo que decide Búzios Flow (procesamiento, cuotas) va **dentro de `T`** y, en el modelo
`total_charged`, el gross-up hace que el propio recargo quede procesado. Los intereses de cuotas que una pasarela
cobra directamente al comprador fuera de nuestro importe (p. ej. "parcelado comprador") **no** entran en `T` ni en
el libro: la opción se marca `buyer_interest_by_gateway = true` y la app avisa que la pasarela puede añadir intereses.

**Modelo `pre_processing`.** Sirve cuando el contrato fija la cuota sobre la base (o se quiere un recargo sin
gross-up). Si la pasarela en realidad cobra sobre `T`, la diferencia `r·P_t` aparece como varianza en la conciliación
(§3.8) y la absorbe quien diga la regla de varianza. Recomendación: `total_charged` mientras la pasarela cobre sobre
el total, que es el caso de Asaas y Stripe.

### 2.3 Invariante de suma exacta y residuo

Distribución: proveedor `N` + plataforma `R` + pasarela `G` = total cobrado `T`.

```
N + R + G = (V − C − P_p) + (F + C − S − P_b) + (P_t + P_p + P_b)
          = V − S + F + P_t = B + F + P_t = A + P_t = T
```

Cada término es entero, así que la igualdad es exacta para cualquier entrada. **El residuo de redondeo del
procesamiento lo asume la plataforma** (`P_b` se calcula como diferencia, nunca redondeando). Cota del residuo:

- `total_charged`: sea `X` el valor exacto (`T = X + ε`, `|ε| ≤ ½`) y `G = r·T + k + η` (`|η| ≤ ½`). De
  `X − A = s_t(r·X + k)` resulta `P_t − s_t·G = ε(1 − s_t·r) − s_t·η`; con `P_p = s_p·G + η₂` (`|η₂| ≤ ½`):
  `P_b − s_b·G = −ε(1 − s_t·r) + s_t·η − η₂`, de módulo `< 1,5`.
- `pre_processing`: `P_b − s_b·G = −η₁ − η₂`, de módulo `≤ 1`.

Con `s_b = 0` (configuración inicial) `P_b ∈ {−1, 0, +1}` centavos: la plataforma paga o gana como máximo un
centavo por reserva. Lo comprueba la prueba de propiedad de §10 (200 000 casos aleatorios sin excepción en el
prototipo usado para este documento).

Validaciones (la cotización falla con `quote_amount_out_of_range` o `quote_economics_invalid`): `B > 0`, `N ≥ 0`,
`T ≤ 2 147 483 647`, `0 ≤ S ≤ D`. Cálculo interno en `numeric` (SQL) y `BigInt` (TypeScript: el numerador del
gross-up supera `Number.MAX_SAFE_INTEGER` con importes altos).

### 2.4 Caso de referencia del CEO (reproducido exactamente)

Alojamiento, `L = 14 000`, sin promoción, `f = 1 200`, `c = 1 000`, `r = 300`, `k = 0`, 50/50/0, `total_charged`.

| Paso | Cálculo | Centavos |
| --- | --- | --- |
| B | 14 000 − 0 | 14 000 |
| F | RHU(14 000 · 1 200, 10⁴) | 1 680 |
| C | RHU(14 000 · 1 000, 10⁴) | 1 400 |
| A | 14 000 + 1 680 | 15 680 |
| T | RHU(15 680 · 10⁸, 10⁸ − 1 500 000) = RHU(1 568 000 000 000, 98 500 000) = 15 918,78 → | **15 919** |
| G | RHU(15 919 · 300, 10⁴) = 477,57 → | **478** |
| P_t | 15 919 − 15 680 | **239** |
| P_p | RHU(478 · 5 000, 10⁴) | **239** |
| P_b | 478 − 239 − 239 | 0 |
| N | 14 000 − 1 400 − 239 | **12 361** |
| R | 1 680 + 1 400 − 0 − 0 | **3 080** |
| Suma | 12 361 + 3 080 + 478 | **15 919** ✓ |

Turista: habitación 140,00 + servicio 16,80 + procesamiento 2,39 = **159,19**. Proveedor: 140,00 − 14,00 − 2,39 =
**123,61**.

Mismo caso con modelo `pre_processing`: `G = RHU(15 680·300, 10⁴) = 470`, `P_t = 235`, `T = 15 915`, `P_p = 235`,
`P_b = 0`, `N = 12 365`, `R = 3 080`; suma 12 365 + 3 080 + 470 = 15 915 ✓. La pasarela real cobraría
3 % × 15 915 = 477 → varianza de 7 centavos (§3.8).

### 2.5 Ejemplo 1 — Pix con tarifa fija (actividades/excursión)

`L = 30 000`, `f = 1 200`, `c = 1 500` (ilustrativo: actividades no tiene tasa aprobada), Pix Asaas `r = 0`,
`k = 199`, 50/50/0.

| Paso | Cálculo | Centavos |
| --- | --- | --- |
| B, F, C, A | 30 000; 3 600; 4 500; 33 600 | |
| T | RHU(33 600·10⁸ + 199·5 000·10⁴, 10⁸) = 33 699,5 → | 33 700 |
| G | 0 + 199 | 199 |
| P_t | 33 700 − 33 600 | 100 |
| P_p | RHU(199 · 5 000, 10⁴) = 99,5 → | 100 |
| P_b | 199 − 100 − 100 | **−1** (residuo: la plataforma gana 1 centavo) |
| N | 30 000 − 4 500 − 100 | 25 400 |
| R | 3 600 + 4 500 − 0 − (−1) | 8 101 |
| Suma | 25 400 + 8 101 + 199 | 33 700 ✓ |

### 2.6 Ejemplo 2 — Crédito en 6 cuotas (pousada, 3 noches)

`L = 3 × 45 000 = 135 000`, `f = 1 200`, `c = 1 000`, crédito 2–6x Asaas lista `r = 349`, `k = 49`, 50/50/0.

| Paso | Cálculo | Centavos |
| --- | --- | --- |
| B, F, C, A | 135 000; 16 200; 13 500; 151 200 | |
| T | RHU(151 200·10⁸ + 49·5 000·10⁴, 10⁸ − 1 745 000) = RHU(15 122 450 000 000, 98 255 000) = 153 910,2 → | 153 910 |
| G | RHU(153 910 · 349, 10⁴) + 49 = 5 371 + 49 | 5 420 |
| P_t | 153 910 − 151 200 | 2 710 |
| P_p | RHU(5 420 · 5 000, 10⁴) | 2 710 |
| P_b | 5 420 − 2 710 − 2 710 | 0 |
| N | 135 000 − 13 500 − 2 710 | 118 790 |
| R | 16 200 + 13 500 | 29 700 |
| Suma | 118 790 + 29 700 + 5 420 | 153 910 ✓ |

Cuota mostrada: 153 910 / 6 = 25 651,67; la pasarela fija el reparto por cuota (Asaas reparte el resto en la
primera); nuestro libro registra el total, no las cuotas. La liquidación de cuotas es una cuota cada 32 días en
Asaas: afecta `available_on` del pago al proveedor (§3.7), no al importe.

### 2.7 Ejemplo 3 — Barco por persona × 3

`L = 3 × 18 000 = 54 000`, `f = 1 200`, `c = 1 800` (referencia barcos, sin aprobar), crédito à vista `r = 299`,
`k = 49`, 50/50/0.

| Paso | Cálculo | Centavos |
| --- | --- | --- |
| B, F, C, A | 54 000; 6 480; 9 720; 60 480 | |
| T | RHU(6 048 000 000 000 + 2 450 000 000, 98 505 000) = 61 422,77 → | 61 423 |
| G | RHU(61 423 · 299, 10⁴) + 49 = 1 837 + 49 | 1 886 |
| P_t | 61 423 − 60 480 | 943 |
| P_p | RHU(1 886 · 5 000, 10⁴) | 943 |
| P_b | 1 886 − 943 − 943 | 0 |
| N | 54 000 − 9 720 − 943 | 43 337 |
| R | 6 480 + 9 720 | 16 200 |
| Suma | 43 337 + 16 200 + 1 886 | 61 423 ✓ |

### 2.8 Ejemplo 4 — Pousada 4 noches con promoción subsidiada por la plataforma

`L = 4 × 25 000 = 100 000`. Promoción 20 % en las noches 3 y 4 (noche a noche, 29): `D = 2 × 5 000 = 10 000`.
Programa de subsidio: plataforma financia 100 % del descuento con tope de 8 000 por reserva → `S = 8 000`,
`D_p = 2 000`. `f = 1 200`, `c = 1 000`, crédito à vista `r = 299`, `k = 49`, 50/50/0. Margen mínimo
ilustrativo: 5 % de `T`.

| Paso | Cálculo | Centavos |
| --- | --- | --- |
| B | 100 000 − 10 000 | 90 000 |
| F | RHU(90 000 · 1 200, 10⁴) | 10 800 |
| V | 90 000 + 8 000 | 98 000 |
| C | RHU(98 000 · 1 000, 10⁴) | 9 800 |
| A | 90 000 + 10 800 | 100 800 |
| T | RHU(10 080 000 000 000 + 2 450 000 000, 98 505 000) = 102 354,6 → | 102 355 |
| G | RHU(102 355 · 299, 10⁴) + 49 = 3 060 + 49 | 3 109 |
| P_t | 102 355 − 100 800 | 1 555 |
| P_p | RHU(3 109 · 5 000, 10⁴) = 1 554,5 → | 1 555 |
| P_b | 3 109 − 1 555 − 1 555 | −1 |
| N | 98 000 − 9 800 − 1 555 | 86 645 |
| I (bruto) | 10 800 + 9 800 | 20 600 |
| R (neto) | 20 600 − 8 000 − (−1) | 12 601 |
| Suma | 86 645 + 12 601 + 3 109 | 102 355 ✓ |
| Margen mínimo | R ≥ RHU(102 355 · 500, 10⁴) = 5 118 | cumple |

El proveedor cobra como si el descuento fuera solo el suyo (`V = 98 000`) y paga comisión sobre esa venta; el
turista ve un único descuento de 100,00 sin saber quién lo financia.

### 2.9 Tabla por método para el caso de referencia (costos lista Asaas, ilustrativos)

Base 14 000, `f` 12 %, `c` 10 %, 50/50/0. Muestra por qué el precio depende del método (§5).

| Opción | r / k | T | P_t | G | P_p | P_b | N | R |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Referencia 3 % (política inicial) | 300 / 0 | 15 919 | 239 | 478 | 239 | 0 | 12 361 | 3 080 |
| Pix | 0 / 199 | 15 780 | 100 | 199 | 100 | −1 | 12 500 | 3 081 |
| Débito | 189 / 35 | 15 847 | 167 | 335 | 168 | 0 | 12 432 | 3 080 |
| Crédito 1x | 299 / 49 | 15 943 | 263 | 526 | 263 | 0 | 12 337 | 3 080 |
| Crédito 2–6x | 349 / 49 | 15 983 | 303 | 607 | 304 | 0 | 12 296 | 3 080 |
| Crédito 7–12x | 399 / 49 | 16 024 | 344 | 688 | 344 | 0 | 12 256 | 3 080 |

Cada fila suma exactamente `T`. Las tarifas de Asaas están sin verificar contractualmente (comparativa §3.3).

---

## 3. Modelo de datos

Convenciones: todas las tablas nuevas con RLS activada y `revoke all ... from public, anon, authenticated`; acceso
solo por RPC `security definer` con `set search_path = public, auth`; importes `integer` (centavos), tasas
`integer` (bps). Prefijo `connectical_fin_`.

### 3.1 Versiones de política — `connectical_fin_policy_versions`

| Columna | Tipo | Regla |
| --- | --- | --- |
| `id` | uuid pk | |
| `version_no` | integer unique | correlativo |
| `status` | text | `draft` → `scheduled` → `active` → `superseded`; `draft`/`scheduled` → `cancelled` |
| `effective_from` | timestamptz | obligatorio al programar; `≥ now() + 15 min` (mayor que la vida de una cotización) |
| `processing_model` | text | `total_charged` \| `pre_processing` |
| `split_traveler_bps`, `split_provider_bps`, `split_platform_bps` | integer | CHECK suman 10 000 |
| `default_payment_option` | text | p. ej. `pix`; la que usa la retención sin opción explícita |
| `min_margin_bps`, `min_margin_cents` | integer | piso: `R ≥ max(min_margin_cents, RHU(T·min_margin_bps, 10⁴))` |
| `min_margin_action` | text | `refuse` (la opción se ofrece como no disponible; si ninguna cumple, `quote_below_min_margin`) \| `flag` (se cotiza y se marca para revisión) |
| `variance_rule` | text | `platform_absorbs` (propuesta) \| `split_like_processing` |
| `variance_review_threshold_bps`, `variance_review_threshold_cents` | integer | varianza que abre revisión |
| `provider_processing_basis` | text | `actual_method` (CEO) \| `reference_option` (el proveedor siempre paga el `P_p` de la opción de referencia; la plataforma absorbe la diferencia) |
| `cancellation_policy` | jsonb | la estructura de `src/utils/cancellationPolicy.ts` (tramos, `serviceFeeRefund`, `providerCancellationFullRefund`) |
| `tax_profile` | jsonb null | **gancho fiscal**: sin uso; ver §8.3 |
| `gateway` | text | `simulated`, `asaas`, `stripe` |
| `note` | text | motivo del cambio (obligatorio al programar) |
| `content_hash` | text | sha256 del contenido canónico (política + hijos), fijado al programar |
| `created_by`, `scheduled_by`, `scheduled_at`, `approved_by`, `approved_at`, `created_at` | | `approved_by` distinto de `scheduled_by` si se aprueba la decisión de cuatro ojos (§11) |

**Inmutabilidad**: trigger `connectical_fin_policy_guard` rechaza UPDATE/DELETE si `status <> 'draft'`, salvo las
transiciones de estado permitidas (y nunca cambia contenido). Las tablas hijas tienen un trigger que exige que su
política esté en `draft`. Vigencia: vista `connectical_fin_policy_timeline` con `effective_to = lead(effective_from)`.
Política vigente en `t`: la de mayor `effective_from ≤ t` con estado `scheduled`/`active`/`superseded` (el barrido
de retenciones pasa `scheduled` a `active` y la anterior a `superseded`, solo para lectura humana; la resolución
no depende del barrido).

### 3.2 Tasas por categoría — `connectical_fin_policy_category_rates`

`(policy_id, category)` pk; `traveler_fee_bps` (0–3 000), `provider_commission_bps` (0–10 000; cuarto nivel de
resolución), `min_margin_bps`/`min_margin_cents` null (anulan los de la política). Una fila por categoría activa es
obligatoria para programar la política.

### 3.3 Costos por método — `connectical_fin_method_costs`

`(policy_id, payment_option)` pk. `payment_option` ∈ `pix`, `debit`, `credit_1x` … `credit_21x`.
Columnas: `method` (`pix`|`debit`|`credit`), `installments` (1–21), `rate_bps` (0–2 500), `fixed_cents` (0–1 000),
`enabled`, `traveler_split_bps`/`provider_split_bps`/`platform_split_bps` null (anulación por opción, p. ej. cuotas
pagadas 100 % por el turista; si una es no nula, las tres lo son y suman 10 000), `buyer_interest_by_gateway`,
`settlement_days` (días hasta disponibilidad en la pasarela, p. ej. Pix 1, tarjeta 32), `is_reference` (una por
política; base del modo `reference_option`).

La política inicial (v1) siembra `pix`, `debit`, `credit_1x` con `rate_bps = 300`, `fixed_cents = 0`
(procesamiento de referencia 3 % uniforme). Al contratar Asaas se programa la v2 con su tabla real.

### 3.4 Comisiones especiales con historial — `connectical_fin_commission_overrides`

Append-only. `id`, `scope` (`offer`|`provider_category`|`provider`), `offer_id`, `provider_id`, `category`,
`rate_bps` (null = quitar la anulación de ese nivel), `effective_from` (≥ now()), `reason`, `created_by`,
`created_at`. CHECK de coherencia de claves por `scope`. Resolución en `t`: por nivel, la fila más reciente con
`effective_from ≤ t`; si su `rate_bps` es null, el nivel no aplica. Orden: producto > proveedor+categoría >
proveedor > `policy_category_rates.provider_commission_bps`.

Retrocompatibilidad: la 30 siembra una fila por cada valor actual (`connectical_offers.commission_rate_bps`,
`connectical_provider_category_rates`, `connectical_providers.commission_rate_bps`) con
`effective_from = '-infinity'` y `reason = 'migrado de 202611140007/202611160006'`. Las columnas viejas se siguen
actualizando (cuando la vigencia es inmediata) para las pantallas actuales, pero la cotización ya no las lee.
`connectical_providers.commission_rate_bps` pasa a admitir null ("sigue la política").

### 3.5 Subsidios — `connectical_fin_subsidy_programs` y `connectical_fin_subsidy_usage`

Programa: `id`, `name`, `platform_share_bps` (parte del descuento que paga la plataforma), `cap_per_reservation_cents`,
`budget_cents`, `category` null, `provider_id` null, `starts_on`, `ends_on`, `status` (`draft`|`active`|`closed`),
`approved_by`, `created_by`, `created_at`. Inmutable salvo `status` (cerrar); para cambiar condiciones se crea otro.

`connectical_offer_promotions` añade `subsidy_program_id` null (solo lo fija la administración; el proveedor no
puede auto-subsidiarse).

Cálculo: `S = min(cap_per_reservation, Σ_noches RHU(d_n · platform_share_bps, 10⁴), presupuesto restante)`.
Uso: `connectical_fin_subsidy_usage(reservation_id pk, program_id, cents, status held|consumed|released)`. La
retención bloquea la fila del programa (`for update`), vuelve a comprobar el presupuesto (si ya no alcanza:
`subsidy_budget_exhausted`, el turista recotiza) e inserta `held`; el cobro la pasa a `consumed`; expiración,
rechazo o cancelación sin cobro la pasan a `released`. Restante = `budget − Σ(held + consumed)`.

### 3.6 Congelación en cotización y reserva

`connectical_quotes` añade: `fin_policy_id`, `category` (congelada), `traveler_fee_source` (`policy_category`),
`discount_provider_cents`, `subsidy_cents`, `subsidy_program_id`, `commission_base_cents` (`V`),
`processing_model`, `quote_version = 'connectical-brl-v3-fin'`. Se mantiene `traveler_total_cents = subtotal +
service_fee` con el significado **"importe antes de procesamiento" (`A`)**; el total real va por opción.

Nueva `connectical_quote_payment_options` (pk `quote_id, payment_option`): `rate_bps`, `fixed_cents`, los tres
`split_*_bps` efectivos, `traveler_total_cents` (`T`), `processing_traveler_cents` (`P_t`),
`processing_provider_cents` (`P_p`), `processing_platform_cents` (`P_b`), `gateway_estimate_cents` (`G`),
`provider_settlement_cents` (`N`), `platform_net_cents` (`R`), `margin_ok`, `available`. CHECK de fila:
`provider_settlement_cents + platform_net_cents + gateway_estimate_cents = traveler_total_cents`.

`connectical_reservations` añade: `fin_policy_id`, `category`, `subtotal_cents` (`B`), `list_subtotal_cents`,
`discount_provider_cents`, `subsidy_cents`, `commission_base_cents`, `payment_option`, `installments`,
`processing_traveler_cents`, `processing_provider_cents`, `processing_platform_cents`, `gateway_estimate_cents`,
`provider_settlement_cents`, `platform_net_estimate_cents`, `processing_model`, `fin_snapshot jsonb` (todas las
entradas de §2.1 y la versión de fórmula, para auditoría), `cancelled_by_role` (`traveler`|`provider`|`admin`|`system`).
`amount_cents` = `T` de la opción elegida. CHECK nuevo (con `NOT VALID` para filas antiguas, validado después):
`fin_policy_id is null or amount_cents = subtotal_cents + service_fee_cents + processing_traveler_cents`.
Se elimina el CHECK `service_fee_rate_bps in (400,600,800)` y su DEFAULT 600 (pasa a `between 0 and 3000`).
`payment_method` admite `card`, `pix`, `debit`, `credit` (y `connectical_payment_events.method` igual).

### 3.7 Libro de asignación — `connectical_fin_ledger`

Una fila por hecho económico; **cada fila reparte exactamente su movimiento de caja del turista**:

| Columna | Significado (signo: + entra a esa parte, − sale) |
| --- | --- |
| `id` bigint identity, `reservation_id`, `provider_id`, `category` (congeladas) | |
| `event` | `charge`, `refund`, `chargeback`, `chargeback_reversal`, `chargeback_fee`, `fee_variance`, `subsidy_adjustment`, `legacy_charge`, `legacy_refund` |
| `cause` | `traveler_cancellation`, `provider_cancellation`, `platform_decision`, `goodwill`, `fraud_guaranteed`, `fraud_unguaranteed`, `service_not_provided`, null |
| `traveler_cents` | lo que paga el turista (+) o recupera (−) |
| `provider_cents` | a pagar al proveedor |
| `gateway_cents` | costo retenido por la pasarela |
| `platform_fee_cents` | ingreso por cargo de servicio |
| `platform_commission_cents` | ingreso por comisión |
| `platform_subsidy_cents` | subsidios promocionales (≤ 0 en cobros) |
| `platform_processing_cents` | procesamiento a cargo de la plataforma (`−P_b`, varianzas, no recuperables asumidos) |
| `platform_loss_cents` | pérdidas: goodwill, garantía de pago en fraude, tarifas de disputa asumidas |
| `simulated` | copia de `payment_simulated` |
| `available_on` date | fecha desde la que el `provider_cents` puede pagarse (§ payouts) |
| `source_table`, `source_id` | `connectical_refunds`, `connectical_payment_events`, … (unique por `event, source_id`: idempotencia) |
| `posted_at`, `actor_user_id` | |

CHECK de fila (la prueba de la suma exacta vive en la base):
`traveler_cents = provider_cents + gateway_cents + platform_fee_cents + platform_commission_cents +
platform_subsidy_cents + platform_processing_cents + platform_loss_cents`.

Append-only (trigger rechaza UPDATE/DELETE). Fila `charge` del caso de referencia:
`15 919 = 12 361 + 478 + 1 680 + 1 400 + 0 + 0 + 0`. Del ejemplo 4:
`102 355 = 86 645 + 3 109 + 10 800 + 9 800 − 8 000 + 1 + 0`.

### 3.8 Conciliación — `connectical_fin_gateway_fees`

`id`, `reservation_id`, `payment_event_id` (unique), `gateway`, `reported_fee_cents`, `estimated_fee_cents`,
`variance_cents = reported − estimated`, `absorbed_by`, `needs_review`, `ledger_id`. Al recibir la tarifa real se
publica una fila `fee_variance` con `traveler_cents = 0`:

- `platform_absorbs` (propuesta): `gateway_cents = +v`, `platform_processing_cents = −v`.
- `split_like_processing`: `gateway_cents = +v`, `provider_cents = −RHU(v·s_p)` (residuo a plataforma), plataforma el resto.

Propuesta de regla: **el proveedor y el turista nunca ven cambiar lo congelado**; la plataforma absorbe la
varianza, se revisa si `|v| > max(threshold_cents, RHU(G·threshold_bps))` y una varianza sistemática por opción se
corrige en la siguiente versión de política. Ejemplo: referencia estimada 478, la pasarela informa 487 (p. ej.
tarjeta internacional) → `v = +9`, `R` real 3 071.

### 3.9 Reembolsos, contracargos y pagos al proveedor

- `connectical_refunds` añade `cause`, `allocation jsonb` (copia de la fila del libro) y `ledger_id`; mantiene
  idempotencia y topes. La 29 aporta `refund_settled_at`.
- `connectical_fin_chargebacks`: `id`, `reservation_id`, `gateway`, `gateway_dispute_id` unique, `amount_cents`,
  `fee_cents`, `status` (`opened`|`won`|`lost`), `cause`, `opened_at`, `closed_at`, ledger ids.
- `connectical_fin_payouts`: `id`, `provider_id`, `period_until`, `amount_cents`, `status`
  (`draft`|`approved`|`paid`|`failed`), `gateway_transfer_ref`, `created_by`, `approved_by`, `paid_at`.
- `connectical_fin_payout_items`: `(payout_id, ledger_id)` pk, ledger_id unique (una fila del libro se paga una
  vez). Elegible: `provider_cents ≠ 0`, `available_on ≤ hoy`, no simulada, no incluida. `available_on` del cobro =
  `max(fin del servicio (service_date + nights) o check-in, fecha de cobro + settlement_days)`; filas negativas
  (reembolsos, deudas del proveedor) están disponibles de inmediato y se compensan en el siguiente pago. Un saldo
  negativo no genera pago: se arrastra.

---

## 4. Funciones de servidor

Todas `security definer`, `set search_path = public, auth`, `revoke ... from public, anon`, errores con los
códigos SQLSTATE ya usados (`28000`, `42501`, `22023`, `P0001`, `P0002`, `23505`, `22003`). Toda acción de
administración escribe `connectical_admin_audit_log` con valores anterior/nuevo.

### 4.1 Núcleo (internas, sin grant a `authenticated`)

| Firma | Notas |
| --- | --- |
| `connectical_fin_compute(p_list int, p_discount_provider int, p_subsidy int, p_fee_bps int, p_commission_bps int, p_rate_bps int, p_fixed_cents int, p_split_t int, p_split_p int, p_split_b int, p_model text) returns connectical_fin_breakdown` (tipo compuesto con B, F, V, C, A, T, G, P_t, P_p, P_b, N, I, R) | `immutable`, `numeric` interno, aplica §2.2 y las validaciones; **única implementación SQL** de la fórmula. |
| `connectical_fin_policy_at(p_at timestamptz) returns connectical_fin_policy_versions` | falla con `financial_policy_missing` si no hay. |
| `connectical_fin_resolve_commission(p_offer_id uuid, p_at timestamptz, out rate_bps int, out source text)` | cuatro niveles; `source ∈ {offer, provider_category, provider, policy_category}`. |
| `connectical_fin_post_charge(p_reservation_id uuid, p_source_table text, p_source_id text)` | idempotente; la llaman el pago simulado y la ingesta de webhooks al confirmar; consume el subsidio. |
| `connectical_fin_allocate_refund(p_reservation_id uuid, p_amount int, p_cause text) returns connectical_fin_ledger` | §7; no inserta, devuelve la fila propuesta (lo usa también la vista previa de la consola). |

### 4.2 Turista

| Firma | Cambio |
| --- | --- |
| `connectical_create_quote(p_offer_id uuid, p_service_date date, p_quantity int, p_nights int) returns connectical_quotes` | **Nueva firma** sin tasa de cargo. Resuelve política, tasa por categoría, comisión, promoción noche a noche (29), subsidio; inserta la cotización y todas las opciones habilitadas. Redacta comisión, `V`, subsidio y fuentes si quien cotiza no es admin (como hoy). |
| `connectical_create_quote(uuid, date, int, int, int)` (firma vieja) | Durante la transición: `raise 'app_update_required'` (22023) cuando hay política vigente. No hay versión pública en tiendas (RC 1.0, piloto cerrado), y servir un total sin procesamiento a una app vieja mostraría un precio menor al cobrado. |
| `connectical_list_quote_options(p_quote_id uuid) returns table (payment_option text, method text, installments int, traveler_total_cents int, processing_traveler_cents int, installment_cents int, available boolean, buyer_interest_by_gateway boolean)` | Solo el dueño de la cotización. **Nunca** devuelve `P_p`, `P_b`, `G`, `N`, `R`. |
| `connectical_create_reservation_hold(p_quote_id uuid, p_idempotency_key uuid, p_payment_option text)` | Nueva sobrecarga; la de dos argumentos usa `default_payment_option`. Rechaza opción no disponible (`payment_option_unavailable`). Copia la fila de opción a la reserva, bloquea subsidio. Mantiene el rechazo de la 29 si el modo de pago es `unavailable`. |
| `connectical_select_payment_option(p_reservation_id uuid, p_payment_option text) returns connectical_reservations` | Solo el turista dueño, reserva `held` vigente y **sin intento de pago abierto** (`payment_status is null` o `rejected`); copia los valores congelados de esa opción (misma cotización, misma política: nada se recalcula); evento `payment_option_changed`. |
| `connectical_simulate_payment(p_reservation_id uuid, p_outcome text, p_method text, p_reference text)` | Acepta `pix|debit|credit|card`; exige que `p_method` sea compatible con `payment_option`; al aprobar llama `connectical_fin_post_charge`. |

### 4.3 Proveedor

| Firma | Notas |
| --- | --- |
| `connectical_provider_preview_settlement(p_offer_id uuid, p_category text, p_unit_price_cents int, p_quantity int default 1, p_nights int default 1) returns table (payment_option text, traveler_total_cents int, traveler_fee_cents int, commission_rate_bps int, commission_cents int, processing_provider_cents int, provider_settlement_cents int)` | `p_offer_id` null = oferta nueva (usa `p_category` y la comisión de proveedor/política). Solo ofertas propias o proveedor activo. Política vigente ahora; aviso si hay una programada (devuelve también la fila con la política programada, marcada). Sin datos de turistas. |
| `connectical_provider_list_settlements(p_from date, p_to date)` | Filas del libro del proveedor redactadas: fecha, reserva (id corto), evento, `provider_cents`, `available_on`, payout. Sin uuid del turista, sin `platform_*`. |
| `connectical_provider_stats` | Se reemplaza su cálculo (§8); misma firma más columnas nuevas (`processing_cents`, `subsidy_cents`, `settlement_cents`, `paid_out_cents`), por lo que exige `drop function` + recreación en la 33. |

### 4.4 Administración

| Firma | Notas |
| --- | --- |
| `connectical_admin_create_policy_draft(p_from_policy_id uuid) returns uuid` | Copia una política (y sus hijas) como `draft`. |
| `connectical_admin_update_policy_draft(p_policy_id uuid, p_payload jsonb)` | Solo `draft`; valida rangos; reemplaza hijas desde el payload (`category_rates[]`, `method_costs[]`). |
| `connectical_admin_simulate_policy(p_policy_id uuid, p_cases jsonb) returns jsonb` | Ejecuta `connectical_fin_compute` sobre casos (incluye siempre el caso de referencia) y las 30 últimas reservas cobradas: compara `T`, `N`, `R` con lo congelado. |
| `connectical_admin_schedule_policy(p_policy_id uuid, p_effective_from timestamptz, p_note text)` | `draft → scheduled`; calcula `content_hash`; exige filas para todas las categorías activas y una opción de referencia. |
| `connectical_admin_approve_policy(p_policy_id uuid)` | Solo si se aprueba cuatro ojos: otro admin distinto de quien programó. |
| `connectical_admin_cancel_policy(p_policy_id uuid, p_reason text)` | `scheduled` con `effective_from > now()`. |
| `connectical_admin_list_policies()` / `connectical_admin_get_policy(p_policy_id uuid)` / `connectical_admin_policy_diff(p_a uuid, p_b uuid)` | Historial completo y diferencias campo a campo. |
| `connectical_admin_set_commission_override(p_scope text, p_offer_id uuid, p_provider_id uuid, p_category text, p_rate_bps int, p_effective_from timestamptz, p_reason text)` | Inserta en el historial; los tres setters actuales pasan a envolverla con `effective_from = now()`. |
| `connectical_admin_save_subsidy_program(...)`, `connectical_admin_attach_subsidy(p_promotion_id uuid, p_program_id uuid)` | Auditadas; adjuntar exige que la promoción y el programa coincidan en categoría/proveedor. |
| `connectical_admin_record_refund(p_reservation_id uuid, p_amount_cents int, p_cause text, p_reason text, p_idempotency_key uuid)` | Nueva sobrecarga: `p_amount_cents` null = el importe que da la política de cancelación; un importe distinto exige `p_reason` (anulación auditada). La de 4 argumentos queda como `cause = 'platform_decision'` con asignación prorrateada (§7.4). |
| `connectical_admin_preview_refund(p_reservation_id uuid, p_cause text, p_amount_cents int)` | Devuelve la asignación sin escribir. |
| `connectical_admin_build_payout(p_provider_id uuid, p_until date) returns uuid`, `connectical_admin_approve_payout(uuid)`, `connectical_admin_mark_payout_paid(uuid, text)` | Libro de pagos; marcar pagado lo hará el adaptador cuando exista. |
| `connectical_admin_finance_kpis(p_from date, p_to date, p_basis text default 'posted', p_include_simulated boolean default false)` y `connectical_admin_category_kpis` v2 | §8. |
| `connectical_admin_list_reconciliation(p_only_review boolean)` | Varianzas y contracargos abiertos. |

### 4.5 Sistema (sin grant: rol de servicio, función edge del webhook)

| Firma | Notas |
| --- | --- |
| `connectical_system_ingest_payment_event(..., p_fee_cents int default null, p_installments int default null)` | Sobrecarga de la actual. Tipos nuevos: `refund_completed`, `chargeback_opened`, `chargeback_won`, `chargeback_lost`, `fee_reported`. Al aplicar `payment_approved` publica el cobro; si trae tarifa, la conciliación. `amount_mismatch` se mantiene: el importe debe ser el `T` de la opción congelada. |
| `connectical_system_record_gateway_fee(p_gateway text, p_event_id text, p_reservation_id uuid, p_fee_cents int)` | Idempotente por evento (Asaas informa `netValue`; la tarifa es `value − netValue`). |

### 4.6 Privacidad (se mantiene y se extiende)

- Turista: ve `B`, descuento total, `F`, `P_t`, `T` y cuotas; nunca `c`, `C`, `V`, `S`, fuentes, `P_p`, `P_b`, `G`,
  `N`, `R`. `connectical_redact_reservation` añade a la lista de columnas anuladas para no admins que no son el
  proveedor dueño: `commission_base_cents`, `subsidy_cents`, `processing_provider_cents`,
  `processing_platform_cents`, `gateway_estimate_cents`, `provider_settlement_cents`, `platform_net_estimate_cents`,
  y del `fin_snapshot` deja solo las claves del turista.
- Proveedor: ve su comisión, subsidio, `P_p`, `N` (su contrato); **no** ve `traveler_user_id` (ya redactado), ni
  `P_b`/`R`, ni el libro de otros proveedores. Grants por columna en `connectical_quotes` y
  `connectical_reservations` se amplían solo con columnas del turista (`payment_option`, `processing_traveler_cents`).
- `connectical_fin_*`: sin grants directos; todo por RPC.

---

## 5. Método de pago elegido después de cotizar

**Decisión: tabla de precios por método congelada en la cotización** (no recotizar).

- La cotización calcula y guarda todas las opciones habilitadas por la política vigente. Base, cargo, comisión y
  subsidio son idénticos en todas; solo cambian `r`, `k`, el reparto y por tanto `T`, `P_t`, `P_p`, `N`.
- La app muestra "desde" el `T` más bajo y, al elegir método, el `T` exacto de esa opción **antes** de confirmar.
- La retención fija la opción; `connectical_select_payment_option` permite cambiarla mientras no haya intento de
  pago abierto, sin recalcular (los valores salen de la cotización congelada aunque la política haya cambiado).
- El adaptador crea el cobro restringido a ese método y cuotas (Asaas `billingType`, Stripe
  `payment_method_types`) por exactamente `amount_cents`. Si el turista paga con otro método en la página de la
  pasarela, el webhook llega con importe distinto → `amount_mismatch` (ya existe) → revisión y devolución.
- Por qué no recotizar: recotizar puede cruzar un cambio de política, de promoción o de subsidio y cambiar el
  precio entre la pantalla y el pago; la tabla congelada garantiza que lo mostrado es lo cobrado (CDC; la Lei
  13.455/2017 permite precios distintos por medio de pago siempre que se informen).
- Cotización vencida (15 min) → nueva cotización, como hoy.

---

## 6. Puntos de contacto en la interfaz

### 6.1 Turista (`ReservationPortal.tsx`, `FlowScreen` y la pantalla de pago)

- Se quitan los chips 4/6/8 % (`DEMO_SERVICE_FEE_RATES`) y `serviceFeeRateBps` del estado.
- Desglose antes de confirmar, para la opción elegida:
  `Precio (3 noches)` · `Promoción −100,00` (si hay) · `Taxa de serviço Búzios Flow` · `Taxa de processamento
  (Pix | Débito | Crédito 6x)` · **`Total cobrado em BRL`** · cuota si aplica · aviso de intereses de la pasarela si
  `buyer_interest_by_gateway`.
- Selector de método con el total de cada opción visible ("Pix R$ 157,80 · Crédito 1x R$ 159,43 · 6x de R$ 26,64").
- El voucher y el detalle de la reserva muestran el mismo desglose congelado.
- Se elimina la línea `connecticalIncome` de la vista de reserva (l. ~1213); en admin se sustituye por `R` estimado.

### 6.2 Proveedor (editor de oferta y promociones)

- Al escribir el precio: tabla de vista previa (`connectical_provider_preview_settlement`) con, por método, "El
  turista paga", "Tu comisión (10 %)", "Procesamiento a tu cargo", **"Recibes"**; aviso si hay una política
  programada que cambia los valores y desde qué fecha.
- En promociones: mismo cálculo con el descuento; si hay subsidio adjunto, "Búzios Flow aporta R$ X por reserva
  (tope)".
- Estadísticas: ventas, comisión, procesamiento, liquidación, pagado y pendiente (§8), con fecha disponible.

### 6.3 Administración (`AdminConsole.tsx`, nueva sección `finance`)

- **Políticas**: lista con versión, estado, vigencia, autor/aprobador; editor de borrador (reparto, modelo, margen,
  regla de varianza, tasas por categoría, costos por método); botón "Simular" que muestra el caso de referencia y
  el impacto sobre las últimas reservas; "Programar" con fecha y motivo; diff entre versiones.
- **Comisiones especiales**: historial por nivel con vigencia futura (sustituye la edición en sitio de
  `categoryRates` y de las tarjetas de comisión del portal).
- **Subsidios**: programas, consumo y presupuesto restante.
- **Reembolsos**: al registrar, se elige la causa y se ve la asignación antes de confirmar.
- **Conciliación**: varianzas por revisar y contracargos.
- **Pagos a proveedores**: lotes, aprobación, estado.
- **KPIs**: §8, con selector de base (cobro / fecha de servicio) e inclusión de simulados.

---

## 7. Reembolsos, cancelaciones, contracargos y costos no recuperables

### 7.1 Principio

**Quien causa, paga el procesamiento no recuperable** (las pasarelas no devuelven su tarifa en un reembolso:
Stripe lo declara; Asaas sin verificar). La cancelación del turista sigue la política de tramos versionada en la
política financiera (congelada en la reserva vía `fin_policy_id`).

### 7.2 Asignación general

Para un reembolso con base reembolsada `r_B ≤ B`, cargo reembolsado `r_F ≤ F` y portador `X`:

```
rc = RHU(r_B · C, B)          comisión que se devuelve
rs = RHU(r_B · S, B)          subsidio que la plataforma recupera
X = turista (cancelación del turista):
    q_p = RHU(r_B · P_p, B);  q_b = signo(P_b) · RHU(r_B · |P_b|, B)   (P_b puede ser −1)
    R_ref = r_B + r_F − q_p − q_b
    Δproveedor = −(r_B + rs − rc) + q_p;  Δcomisión = −rc;  Δsubsidio = +rs;  Δcargo = −r_F;  Δproc = +q_b
X = proveedor (cancela o no presta el servicio): r_B = B, r_F = F, R_ref = T
    Δproveedor = −(V − C) − P_t − P_b;  Δcomisión = −C;  Δsubsidio = +S;  Δcargo = −F;  Δproc = +P_b
X = plataforma (decisión o error de Búzios Flow): r_B = B, r_F = F, R_ref = T
    Δproveedor = −(V − C) + P_p;  Δcomisión = −C;  Δsubsidio = +S;  Δcargo = −F;  Δproc = −(P_t + P_p)
```

Fila del libro: `traveler_cents = −R_ref` y los Δ en sus columnas; `gateway_cents = 0` salvo que la pasarela
devuelva parte de su tarifa (entonces `gateway_cents < 0` y esa devolución se abona al portador). La suma exacta se
verifica algebraicamente (los `rc`, `rs`, `q` se cancelan) y la impone el CHECK de fila. Resultado final de cada
parte: turista recupera `R_ref`; con `X` = proveedor el proveedor queda en `−G` (deuda compensada en el siguiente
pago); con `X` = plataforma el proveedor queda en 0 y la plataforma en `−G`.

### 7.3 Ejemplos sobre el caso de referencia (T 15 919, N 12 361, R 3 080, G 478)

Política ilustrativa: tramo ≥ 48 h 100 %, 48–24 h 50 %, < 24 h 0 %; cargo de servicio `never` salvo culpa del
proveedor o de la plataforma (decisión §11).

| Caso | R_ref | Δ proveedor | Δ comisión | Δ cargo | Δ proc. | Suma de la fila | Final proveedor / plataforma / pasarela |
| --- | --- | --- | --- | --- | --- | --- | --- |
| a) Turista ≥ 48 h: r_B 14 000, r_F 0, q_p 239, q_b 0 | 13 761 | −(14 000 − 1 400) + 239 = −12 361 | −1 400 | 0 | 0 | −13 761 ✓ | 0 / 1 680 / 478 (el turista asume 2 158 = 1 680 + 478) |
| b) Turista 48–24 h, cargo prorrateado: r_B 7 000, r_F 840, rc 700, q_p RHU(119,5) = 120 | 7 720 | −(7 000 − 700) + 120 = −6 180 | −700 | −840 | 0 | −7 720 ✓ | 6 181 / 1 540 / 478 (suma 8 199 = 15 919 − 7 720 ✓) |
| c) Proveedor cancela | 15 919 | −12 600 − 239 − 0 = −12 839 | −1 400 | −1 680 | 0 | −15 919 ✓ | −478 / 0 / 478 (el proveedor asume toda la tarifa) |
| d) Error de la plataforma | 15 919 | −12 600 + 239 = −12 361 | −1 400 | −1 680 | −(239 + 239) = −478 | −15 919 ✓ | 0 / −478 / 478 |

Ejemplo con subsidio (ejemplo 4, turista ≥ 48 h, r_B = 90 000, r_F = 0): `rc = 9 800`, `rs = 8 000`,
`q_p = 1 555`, `q_b = −1`; `R_ref = 90 000 − 1 555 + 1 = 88 446`; `Δproveedor = −(90 000 + 8 000 − 9 800) + 1 555
= −86 645`; `Δcom = −9 800`; `Δsub = +8 000`; `Δproc = −1`. Suma: `−86 645 − 9 800 + 8 000 − 1 = −88 446` ✓. El
subsidio vuelve a la plataforma y el turista asume el procesamiento.

### 7.4 Reembolso discrecional y retrocompatible

- `goodwill` (la plataforma regala `x` sin cancelar): `traveler_cents = −x`, `platform_loss_cents = −x`; nadie más
  cambia.
- Firma vieja / `platform_decision` parcial con importe libre `x`: prorrateo de la fila `charge` por `x / T`, cada
  columna `RHU(col · x, T)` con signo, salvo `platform_loss_cents`, que recibe el residuo para que la fila cumpla el
  CHECK (|residuo| ≤ número de columnas / 2 centavos).

### 7.5 Contracargos

1. `chargeback_opened`: se registra en `connectical_fin_chargebacks` y se bloquea `available_on` de esa reserva
   (no entra en pagos). Sin asiento todavía.
2. `chargeback_lost`: fila `chargeback` por el importe disputado con la asignación del portador según la causa, y
   fila `chargeback_fee` (`traveler_cents = 0`, `gateway_cents = +fee`, portador `−fee`; Stripe cobra R$ 55 por
   disputa, Asaas sin verificar):
   - `service_not_provided` → proveedor (como §7.2 X = proveedor, más la tarifa de disputa).
   - `fraud_unguaranteed` (sin check-in validado) → plataforma (X = plataforma).
   - `fraud_guaranteed` (voucher validado con `connectical_provider_check_in`; decisión §11): la plataforma garantiza
     al proveedor: `traveler_cents = −T`, `platform_loss_cents = −T`, resto 0; tarifa a `platform_loss_cents`.
     Referencia: proveedor 12 361, plataforma 3 080 − 15 919 − 5 500 = −18 339, pasarela 478 + 5 500; total
     `12 361 − 18 339 + 5 978 = 0` = lo neto pagado por el turista ✓.
3. `chargeback_won`: fila `chargeback_reversal` con los signos invertidos de la fila `chargeback` (la tarifa de
   disputa no se revierte salvo que la pasarela la devuelva).

### 7.6 Con la migración 29

La 29 impide que el turista cancele tras el inicio del servicio (no hay tramo post-inicio que calcular) y añade
`refund_settled_at`/`connectical_admin_settle_refund`: el asiento se publica al **registrar** el reembolso
(obligación); `settle` solo marca la salida de dinero, y con pasarela lo hará el evento `refund_completed`.

---

## 8. KPIs redefinidos

### 8.1 Definiciones (todas desde `connectical_fin_ledger`)

| KPI | Fórmula |
| --- | --- |
| Cobrado (GMV cobrado) | Σ `traveler_cents` de `charge` |
| Devuelto | −Σ `traveler_cents` de `refund`, `chargeback` (+ `chargeback_reversal`) |
| GMV neto | Σ `traveler_cents` (todas) = cobrado − devuelto |
| Ingreso por cargo / por comisión | Σ `platform_fee_cents` / Σ `platform_commission_cents` |
| **Ingreso bruto** | cargo + comisión |
| Subsidios | −Σ `platform_subsidy_cents` |
| **Costo de procesamiento de la plataforma** | −Σ `platform_processing_cents` (residuos, varianzas, no recuperables asumidos) |
| Pérdidas | −Σ `platform_loss_cents` |
| **Ingreso neto** | Σ de las cinco columnas `platform_*` = bruto − subsidios − procesamiento − pérdidas |
| Costo total de pasarela (informativo) | Σ `gateway_cents` (la mayor parte la pagan turista y proveedor) |
| A pagar a proveedores / pagado / saldo | Σ `provider_cents`; Σ payouts `paid`; diferencia |
| Tasa efectiva de comisión | Σ comisión / Σ `commission_base_cents` de los cobros |

Reconocimiento: **cobrado − reembolsado**, por `posted_at` en hora de Búzios (`p_basis = 'posted'`), o por fecha de
servicio (`'service'`) para ver devengo. Una reserva cobrada y luego reembolsada cuenta su cobro en su fecha y su
reembolso en la suya; ya no depende del estado actual. Categoría y proveedor: los **congelados** en la fila del
libro. Simuladas excluidas por defecto (`payment_simulated`). El ingreso neto **no es beneficio**: no incluye
impuestos, costos operativos, adquisición ni reservas de contingencia.

`connectical_admin_kpis` y `connectical_admin_category_kpis` se reescriben sobre el libro (la segunda con
`category` congelada); los conteos de reservas (cotizaciones, retenidas, vencidas, conversión) siguen saliendo de
`connectical_reservations`. `src/utils/reservationTotals.ts` (`summarizeReservations`) deja de calcular ingresos y
consume el RPC; `findInconsistencies` añade `ledger_missing_charge` (confirmada con pago aprobado sin fila
`charge`) y `ledger_refund_mismatch` (Σ reembolsos ≠ −Σ `traveler_cents` de reembolso).

### 8.2 Proveedor

`connectical_provider_stats`: `sales_cents` (Σ `V` cobrado), `commission_cents`, `processing_cents` (`P_p`),
`subsidy_cents`, `settlement_cents` (Σ `provider_cents`, neto de reembolsos), `paid_out_cents`, `pending_cents`.
Ya no se muestra el cargo al turista como parte del "bruto" del proveedor.

### 8.3 Gancho fiscal (fuera de alcance)

ISS sobre intermediación, PIS/COFINS, IR/CSLL e IOF en tarjetas extranjeras requieren asesoría fiscal. Ganchos:
`tax_profile jsonb` en la política (vacío) y una futura `connectical_fin_tax_assessments(ledger_id, tax, base_cents,
rate_bps, amount_cents)` que calcula sobre el ingreso bruto sin alterar la fila del libro ni la suma exacta.

---

## 9. Plan de migraciones y compatibilidad

Prefijo de fecha a fijar al implementar; deben ordenar después de `202612050001` (29). Cada una con rollback en
`docs/rollback/`, ensayo en el laboratorio (`npm run lab:up`, `scripts/test-migration-upgrade.sh`), actualización
de `supabase/checks/expected_schema_inventory.txt` y del procedimiento de producción (como
`procedimiento-produccion-migraciones-27-28.md`). Respaldo verificado antes de aplicar (`scripts/backup-verified.sh`).

| # | Archivo propuesto | Contenido | Efecto en la app actual |
| --- | --- | --- | --- |
| 30 | `…_fin_policies.sql` | Tablas §3.1–3.5, triggers de inmutabilidad, historial de comisiones con siembra desde columnas actuales, `providers.commission_rate_bps` nullable, siembra de la **v1 programada** (12 %, comisiones de §3.2 —alojamiento 10 %, resto según referencias y decisión §11—, opciones 3 %, 50/50/0, `total_charged`, margen mínimo 0 con `flag`), RPC de administración de políticas, subsidios y comisiones. | Ninguno: la cotización todavía no lee la política. |
| 31 | `…_fin_quote_engine.sql` | `connectical_fin_compute`, columnas de cotización/reserva, `connectical_quote_payment_options`, nueva `create_quote`, firma vieja → `app_update_required`, hold con opción, `select_payment_option`, `simulate_payment` con métodos, vista previa del proveedor, redacción ampliada, eliminación del CHECK 400/600/800, `category` congelada con backfill desde la oferta en cotizaciones y reservas existentes. | **Requiere la app nueva en el mismo despliegue** (RC sin público). |
| 32 | `…_fin_ledger_refunds.sql` | Libro con CHECK, publicación de cobros en pago simulado e ingesta, `record_refund` con causa, asignación, contracargos, ingesta v2, conciliación de tarifas; backfill del libro. | Reembolsos: la firma vieja sigue funcionando (prorrateo). |
| 33 | `…_fin_payouts_kpis.sql` | Payouts, KPIs v2, `provider_stats` v2 (drop + create), listado de liquidaciones del proveedor. | Pantallas de KPIs actualizadas en el mismo despliegue. |
| 34 | `…_fin_legacy_cleanup.sql` (tras una versión estable) | Elimina `create_quote` de 5 argumentos, `connectical_margin_cents`, `DEMO_SERVICE_FEE_RATES` en servidor, `VALIDATE CONSTRAINT` del CHECK de `amount_cents`. | — |

**Reservas existentes** (todas simuladas hoy): conservan `quote_version` `connectical-brl-v1`/`v2-promo`/`v3-promo-nightly`,
`fin_policy_id` null, procesamiento 0, `amount_cents = subtotal + fee`. Backfill de la 32: una fila `legacy_charge`
por reserva con pago aprobado (`provider = amount − fee − commission`, `fee`, `commission`, `gateway = 0`,
`simulated = payment_simulated`) y una `legacy_refund` por cada `connectical_refunds` prorrateada (§7.4); el CHECK
de fila se cumple por construcción. `connectical_margin_cents` se sigue rellenando con `F` hasta la 34 para no
romper lecturas. Cotizaciones abiertas al aplicar la 31 (≤ 15 min): la retención de una cotización sin
`fin_policy_id` falla con `quote_expired` para forzar recotizar (evita cobrar sin procesamiento congelado).

Cliente: `src/utils/financialEngine.ts` (nuevo, `BigInt`) replica `connectical_fin_compute` para la demo y las
vistas previas fuera de línea; `pricingPolicy.ts` (`calculateDemoQuote`) pasa a usarlo y se retira
`gatewayRateBps/operatingReserveRateBps`; `reservationService.ts` cambia tipos (`service_fee_rate_bps: number`,
nuevas columnas) y firmas RPC; `__tests__/rpcContract.test.ts` se actualiza.

---

## 10. Plan de pruebas

### 10.1 Unidad y propiedad (Jest, sin dependencias nuevas; PRNG con semilla fija)

- `financialEngine.test.ts`: caso de referencia exacto (15 919 / 12 361 / 3 080 / 478 / 239 / 239), los cuatro
  ejemplos de §2.5–2.8, la tabla §2.9 y el modelo `pre_processing` (15 915).
- Propiedad (≥ 100 000 casos por modelo): para `L ∈ [1, 5·10⁶]`, `f, c ∈ [0, 3 000]`, `r ∈ [0, 2 500]`,
  `k ∈ [0, 500]`, reparto aleatorio que suma 10 000, `S ≤ D ≤ L−1`: `N + R + G = T`; `P_t + P_p + P_b = G`;
  `T ≥ A`; `|P_b − G·s_b/10⁴| < 1,5`; con `s_b = 0`, `P_b ∈ {−1,0,1}`; determinismo.
- Asignación de reembolsos: para cada portador y `r_B` aleatorio, suma de la fila = `−R_ref`; reembolsos sucesivos
  nunca superan `T`; proveedor final = `−G` (X = proveedor) o 0 (X = plataforma).
- Paridad: `__tests__/fixtures/fin-parity.json` (≥ 40 casos, valores calculados con aritmética decimal independiente)
  usado por Jest y por SQL, como `quote-parity.json` hoy.

### 10.2 Integración SQL (`scripts/test-shared-reservations.sh`, contenedor Postgres 17 local)

- `connectical_fin_compute` contra `fin-parity.json` y 10 000 casos generados en SQL con
  `generate_series` + CHECK de suma.
- Cotización: tasa del cliente ignorada/firma vieja → `app_update_required`; resolución de comisión en cuatro
  niveles con vigencias futuras; promoción noche a noche + subsidio con tope y presupuesto; opción bajo margen
  `refuse`/`flag`; turista no recibe columnas del proveedor; proveedor no recibe `traveler_user_id`.
- Retención y cambio de opción: importe = `T` congelado; cambio bloqueado con intento abierto; política cambiada
  entre cotización y retención no altera nada; presupuesto de subsidio agotado concurrente (dos sesiones).
- Inmutabilidad: UPDATE/DELETE en política no borrador, hijas de política programada, libro → error.
- Libro: un `charge` por cobro aunque el webhook se repita; reembolso por cada causa; contracargo ganado/perdido;
  varianza; payouts no incluyen filas no disponibles ni simuladas ni con disputa abierta.
- KPIs: reserva cobrada y reembolsada en distinto periodo; categoría cambiada después de la reserva; simuladas
  excluidas.
- Backfill: base con datos de la 28 → aplicar 30–33 → `findInconsistencies` vacío y Σ libro = Σ `amount_cents`
  aprobados − Σ reembolsos (`scripts/test-migration-upgrade.sh`).

### 10.3 Bordes

`L = 1` centavo; `f = c = 0`; `r = 0, k = 0` (`G = 0`, `T = A`); `s_t = 10 000` y `s_p = 10 000`; `k` mayor que
`P_t` nominal; `T` cerca de `2³¹−1` (`quote_amount_out_of_range`); `N < 0` por comisión alta + procesamiento
(`quote_economics_invalid`); subsidio = descuento total; promoción 90 %; 30 noches con precios distintos; reembolso
de 1 centavo; reembolso tras contracargo; política programada que entra en vigor durante una cotización abierta.

### 10.4 Interfaz

`reservationPortal.test.tsx`: desglose y total por método antes de confirmar, sin chips de tasa; proveedor ve la
vista previa y no ve uuid de turistas; consola: borrador → simular → programar, historial y diff. Pruebas de UI iOS
contra el laboratorio (`scripts/ios/ui-tests.sh`) con el caso de referencia.

---

## 11. Decisiones abiertas para el CEO

**A. Economía**
1. Tasas por categoría además de alojamiento: ¿cargo turista 12 % en todas? Comisión de barcos 18 %, noche 15 %,
   experiencias 18–20 %, y buggy, restaurantes, actividades (hoy sin valor). ¿Los proveedores actuales con tasa
   propia pasan a "seguir política"?
2. Procesamiento del proveedor por método real (`actual_method`, lo pedido; su liquidación varía entre 125,00 y
   122,56 en el caso de referencia según método) o por la opción de referencia (`reference_option`, liquidación
   fija; la plataforma absorbe la diferencia).
3. Cuotas: ¿mismo 50/50 o el turista paga el 100 % del procesamiento en cuotas?
4. Margen mínimo: valor del piso y acción (`refuse` o `flag`). Propuesta: 5 % del total, `flag` durante el piloto.

**B. Cancelaciones y riesgo**
5. ¿El cargo de servicio se devuelve cuando cancela el turista? Propuesta: no (sí si cancela el proveedor o hay
   error de la plataforma).
6. Confirmar "quien causa, paga" el procesamiento no recuperable (el turista lo asume en su propia cancelación).
7. ¿Garantía de pago al proveedor en fraude con voucher validado (la plataforma asume el contracargo)?
8. Varianza de tarifas: propuesta, la absorbe la plataforma y se corrige en la siguiente versión de política.

**C. Gobierno**
9. ¿Activación de políticas con dos administradores (cuatro ojos)?
10. Presupuesto mensual de subsidios y quién los aprueba.
11. Frecuencia de pago a proveedores (propuesta: semanal, tras el servicio y la disponibilidad en la pasarela) y si
    se usa anticipación de tarjeta (costo ~1,25 %/mes en Asaas: ¿quién lo paga?).

Fiscal (no es decisión del CEO sino de asesoría): tratamiento de ISS/PIS/COFINS sobre cargo y comisión antes de
la primera venta real.

---

## 12. Estimación de esfuerzo

| Parte | Horas |
| --- | --- |
| 30 — políticas, historial de comisiones, subsidios, RPC de administración, rollback | 16 |
| 31 — `connectical_fin_compute`, cotización/opciones/retención/cambio de opción, vista previa, redacción | 24 |
| `financialEngine.ts` + fixtures de paridad + adaptación de `pricingPolicy.ts`/`reservationService.ts` | 10 |
| 32 — libro, publicación de cobros, reembolsos con causa, contracargos, ingesta v2, conciliación, backfill | 24 |
| 33 — payouts, KPIs v2, estadísticas del proveedor | 18 |
| UI turista (desglose, selector de método, voucher) | 10 |
| UI proveedor (vista previa de liquidación, promociones, liquidaciones) | 10 |
| UI administración (editor + historial + diff, comisiones, subsidios, reembolsos, conciliación, payouts, KPIs) | 24 |
| Pruebas: propiedad, integración SQL, migración de actualización, UI | 20 |
| Ensayo en laboratorio, procedimiento de producción, inventario de esquema, documentación | 10 |
| Revisión y correcciones | 14 |
| **Total** | **180** |

No incluye el adaptador de pasarela (Asaas) ni su homologación en sandbox, que se estiman aparte.
