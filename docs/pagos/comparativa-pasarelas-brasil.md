# Comparativa de pasarelas de pago en Brasil — Búzios Flow

Estado: **borrador de investigación**. No se contactó a ninguna pasarela, no se abrieron cuentas ni se enviaron
formularios. Todas las cifras salen de documentación o páginas de precios oficiales leídas el **2026-12-04**; cada una
lleva su fuente. "No verificado" significa que la cifra no es pública o que no se pudo leer en una fuente oficial: no
se completó con suposiciones. Todas las pasarelas permiten negociar tarifas (ver cada sección), así que estas cifras
son el **techo de lista**, no el precio final.

Encaja con lo que ya existe: `docs/arquitectura-pagos.md`, la ingesta idempotente
`connectical_system_ingest_payment_event` (migración `202611140008`), el registro de reembolsos
`connectical_admin_record_refund` (migración `202611140003`) y los tres controles de `src/payments/gateways.ts`.

## 1. Qué necesita Búzios Flow de una pasarela

1. **Cobro en BRL** con importe exacto en centavos (la ingesta rechaza moneda distinta o importe distinto).
2. **Pix** (turista brasileño) y **tarjeta de crédito** incluidas tarjetas **emitidas fuera de Brasil** (turistas de
   Argentina, Chile, Europa, EE. UU.). Parcelamento es deseable para pousadas y VIP de ticket alto.
3. **Marketplace**: la plataforma cobra un cargo de servicio al turista y retiene comisión al proveedor (laboratorio:
   hospedaje 10 %, barcos 18 %, nocturno 15 %, VIP 18–20 %; no aprobadas). Proveedores con CNPJ, MEI o CPF.
4. **Webhooks verificables** en una función edge Deno de InsForge, con `event_id` estable para `(gateway, event_id)`.
5. **Reembolsos** por API (Pix devolução / estorno de tarjeta) que se puedan conciliar con `connectical_refunds`.
6. **Alcance PCI mínimo**: ningún dato de tarjeta pasa por la app ni por InsForge (checkout hospedado o tokenización en
   el cliente).

## 2. Fuentes (todas leídas el 2026-12-04)

| Id | Fuente oficial |
|---|---|
| MP1 | https://www.mercadopago.com.br/ferramentas-para-vender/link-de-pagamento (tarifas de Link de pagamento) |
| MP2 | https://www.mercadopago.com.br/developers/pt/docs/your-integrations/notifications/webhooks |
| MP3 | https://www.mercadopago.com.br/developers/pt/docs/checkout-api-payments/how-tos/integrate-marketplace |
| MP4 | https://www.mercadopago.com.br/developers/pt/docs/split-payments/integration-configuration/integrate-marketplace |
| MP5 | https://www.mercadopago.com.br/developers/pt/docs/split-payments/landing |
| MPx | https://www.mercadopago.com.br/custos-e-tarifas — **devolvió HTTP 403**; no se pudo leer |
| ST1 | https://stripe.com/br/pricing |
| ST2 | https://stripe.com/br/connect/pricing |
| ST3 | https://docs.stripe.com/payments/pix |
| ST4 | https://support.stripe.com/questions/accepted-payment-methods-in-brazil |
| ST5 | https://support.stripe.com/questions/brazil-specific-information-to-open-a-stripe-account |
| ST6 | https://docs.stripe.com/connect/cross-border-payouts y https://docs.stripe.com/connect/custom-accounts |
| ST7 | https://support.stripe.com/questions/brazil-updates-to-verification-requirements-for-connected-accounts-of-platforms |
| ST8 | https://docs.stripe.com/payments/installments?locale=pt-BR |
| AS1 | https://www.asaas.com/precos-e-taxas |
| AS2 | https://www.asaas.com/cobranca-cartao |
| AS3 | https://docs.asaas.com/docs/split-de-pagamentos |
| AS4 | https://docs.asaas.com/docs/criacao-de-subcontas |
| AS5 | https://docs.asaas.com/docs/sobre-os-webhooks |
| AS6 | https://docs.asaas.com/docs/webhook-para-cobrancas |
| AS7 | https://docs.asaas.com/docs/cobrancas-via-cartao-de-credito y https://docs.asaas.com/reference/credit-card-tokenization |
| AS8 | https://central.ajuda.asaas.com/hc/pt-br/articles/32095332785947-Regulamento-Promo%C3%A7%C3%A3o-3-meses-de-taxas-reduzidas (vía resultado de búsqueda) |
| PG1 | https://pagar.me/precos/ |
| PG2 | https://pagar.me/ofertas |
| PG3 | https://docs.pagar.me/docs/split-1 |
| PG4 | https://docs.pagar.me/docs/webhooks y https://docs.pagar.me/reference/eventos-de-webhook-1 |
| EF1 | https://sejaefi.com.br/tarifas |
| EF2 | https://dev.efipay.com.br/docs/api-pix/webhooks |
| EF3 | https://dev.efipay.com.br/docs/api-pix/split-de-pagamento-pix |

## 3. Pasarela por pasarela

### 3.1 Mercado Pago Brasil

- **Tarifas** (MP1, página de *Link de pagamento*; la página general de costos MPx devolvió 403, así que **las tarifas
  específicas de Checkout Pro / Checkout API (Transparente) quedan no verificadas**):
  - Pix: 0,99 % "na hora".
  - Crédito: 4,98 % na hora; 4,48 % en 14 días; 3,99 % en 30 días.
  - Parcelado (recargo al comprador o absorbido): 2x 2,53 % … 6x 9,96 % … 12x 17,28 % … 18x 24,28 %.
  - Boleto: 3,99 %, acreditado "em até 3 dias".
  - Sin mensualidad. Vendedores nuevos pueden recibir "em 7 dias" hasta tener historial.
- **Reembolsos**: en marketplace el importe se descuenta proporcionalmente de vendedor y marketplace; "o Marketplace não
  poderá realizar o reembolso total se o vendedor não tiver dinheiro na conta" (MP4). Plazos y si se devuelve la tarifa:
  **no verificado** (la página de reembolsos de Checkout API devolvió 404).
- **Split / marketplace** (MP3, MP4, MP5): cada proveedor necesita **cuenta Mercado Pago propia** vinculada por
  **OAuth**; el cobro se crea con el `access_token` del vendedor y la comisión con `application_fee` (Checkout API) o
  `marketplace_fee` (Checkout Pro). MP descuenta primero su tarifa del vendedor y luego la comisión del marketplace.
  En la práctica **el proveedor es quien vende**; la documentación leída no lo dice con esas palabras. Responsabilidad
  por contracargos, elegibilidad CPF/MEI de vendedores y si Pix funciona en el flujo de split: **no verificado**.
- **Seguridad**: webhooks firmados en cabecera `x-signature` (`ts=…,v1=…`), verificación HMAC con clave secreta del
  panel; los SDK usan `x-request-id` y `data.id`. Reintentos cada 15 min, espera 22 s, responder 200/201 (MP2).
  Las notificaciones de QR Code **no** se pueden verificar con la clave (MP2). 3DS y antifraude: **no verificado**.
- **Encaje con Búzios**: marca muy conocida por turistas argentinos y brasileños; pero obligar a cada pousada o barquero
  a tener cuenta MP y hacer OAuth añade fricción, y los reembolsos dependen del saldo del proveedor.

### 3.2 Stripe Brasil

- **Tarifas** (ST1): tarjeta nacional 3,99 % + R$ 0,39; tarjeta internacional **+2 %**; Pix 1,19 %; boleto R$ 3,45;
  3DS independiente R$ 0,60 por intento. Disputas: R$ 55,00 por disputa recibida. Reembolsos: sin tarifa en la mayoría
  de los métodos, pero **no se devuelven** las tarifas de procesamiento. Precios personalizados por volumen bajo consulta.
- **Connect** (ST2): si Stripe cobra la tarifa al conectado, sin cargo extra para la plataforma; si la plataforma fija
  precios: R$ 6 por cuenta activa/mes + 0,25 % + R$ 0,67 por repasse. ST1 menciona además 0,25 % para plataformas que
  ganan sobre cada pago (detalle no verificado más allá de esa línea).
- **Métodos en Brasil** (ST4): crédito Visa y Mastercard; **no** Amex, Elo, Hipercard; débito local brasileño **no**;
  Pix, boleto, Apple Pay y Google Pay sí. **Parcelamento en Brasil: no verificado** — la guía de cuotas (ST8) solo
  documenta México, Japón y Mastercard Installments.
- **Pix** (ST3): liquidación hasta T+2; mínimo R$ 0,50; máximo por defecto el equivalente a USD 3.000 por pago;
  reembolsos totales o parciales hasta 90 días; disputas Pix (MED) no contestables. El socio Pix es Ebanx, que aparece
  como receptor en el extracto del pagador.
- **Liquidación de tarjetas en Brasil**: **no verificado**.
- **Marketplace** (ST5–ST7): cuenta brasileña ligada a CPF o CNPJ; representante legal con CPF y residente; cuenta
  bancaria BRL a nombre del mismo CPF/CNPJ. Conectadas brasileñas con KYC reforzado (identidad, entidad, UBO). Express y
  Custom figuran como obsoletas para integraciones nuevas (migrar a Accounts v2). En la plataforma "custom/express" la
  plataforma responde ante Stripe por la actividad de las conectadas.
- **Seguridad**: SDK oficial para React Native (variante "React Native" de *Accept a payment*), Payment Sheet hospedada
  por Stripe (los datos de tarjeta no tocan InsForge), Radar, 3DS, webhooks firmados (`Stripe-Signature`). Mejor sandbox
  del grupo.
- **Encaje con Búzios**: la mejor opción para **tarjetas extranjeras** documentadas; débil en Brasil por falta de Elo,
  parcelamento no verificado y tarjeta más cara que Asaas.

### 3.3 Asaas

- **Tarifas** (AS1, AS2, AS8):
  - Pix recibido: R$ 1,99 por transacción (lista) y R$ 0,99 en destaque, sin aclarar en la página cuál es promocional.
  - Boleto: los mismos valores (R$ 1,99 / R$ 0,99). Débito: 1,89 % + R$ 0,35.
  - Crédito: "a partir de 1,99 % + R$ 0,49" en **los primeros 3 meses** (AS2); tarifa estándar fuera de promoción
    2,99 % + R$ 0,49 à vista, 3,49 % + R$ 0,49 en 2–6x, 3,99 % + R$ 0,49 en 7–12x, 4,29 % + R$ 0,49 en 13–21x —
    **verificación parcial**: aparece en el resultado de búsqueda de AS1/AS8, pero la lectura directa de AS1 no mostró
    esa tabla. Confirmar en la cuenta (Menu > Taxas).
  - Antifraude incluido sin costo (AS2). Sin tarifa si el pago no se realiza.
- **Liquidación**: tarjeta **D+32 días corridos**; en cuotas, una cuota cada 32 días; antecipação desde **1,25 % al
  mes** sujeta a análisis de crédito (AS2). Liquidación de Pix: **no verificado**.
- **Reembolsos**: eventos `PAYMENT_REFUNDED`, `PAYMENT_PARTIALLY_REFUNDED`, `PAYMENT_REFUND_IN_PROGRESS`,
  `PAYMENT_REFUND_DENIED` (AS6). Al estornar una cobranza con split se estornan también los repasses (AS3).
  Tarifa de estorno: **no verificado**.
- **Split / subcuentas** (AS3, AS4): la **cuenta madre debe ser CNPJ** ("Contas de pessoa física (CPF) não podem criar
  subcontas"). Las subcuentas admiten persona jurídica incl. **MEI** (`companyType`) y el campo `birthDate` es para
  titulares persona física; KYC de la subcuenta por documentos en la interfaz Asaas o por enlace (BaaS). Split por
  `walletId` con `fixedValue` y/o `percentualValue` sobre el `netValue` (ya descontada la tarifa); la cobranza queda en
  la cuenta que la crea (Búzios como vendedor, proveedores como receptores). Divergencias bloquean el valor con 2 días
  útiles para corregir (`PAYMENT_SPLIT_DIVERGENCE_BLOCK`). Tarifa por subcuenta: existe, importe **no verificado**
  ("pode gerar cobranças de taxas específicas", AS4). Responsabilidad por contracargo en split: **no verificado**.
- **Seguridad** (AS5, AS7): webhook autenticado por **token fijo** en la cabecera `asaas-access-token` (no hay firma
  HMAC); entrega *at least once*, la cola se pausa tras 15 fallos y descarta eventos de más de 14 días. Tarjeta por
  **fatura hospedada** (`invoiceUrl`, PCI mínimo) o por API directa / tokenización (`/v3/creditCard/tokenizeCreditCard`,
  requiere habilitación), lo que meterá datos de tarjeta en el servidor. 3DS y PCI: **no verificado**.
  Aceptación de **tarjetas emitidas fuera de Brasil**: **no verificado** (crítico).
- **Encaje con Búzios**: el modelo más cercano a la arquitectura actual (Búzios cobra y reparte), subcuentas para
  MEI, Pix con tarifa fija (barato en tickets altos), API REST simple para Deno.

### 3.4 Pagar.me (Stone)

- **Tarifas** (PG2, plan Essencial, sin mensualidad): Pix 0,99 %; crédito à vista 4,19 %; 6x 13,63 %; 12x 20,95 %;
  antifraude sin costo. Recebimento "em até 2 dias" tras historial; ventas nuevas pueden retenerse hasta 30 días.
  Boleto y antecipação: **no verificado**. Plan **Flex** (incluye split): "taxas customizadas" (sob consulta). PG1
  no publica cifras.
- **Split** (PG3): solo para **clientes PSP**; recebedores con `document` y `type: "individual"` en los ejemplos (CPF);
  flags `liable` (quién responde por chargeback), `charge_processing_fee`, `charge_remainder_fee`; el split se envía en
  la autorización. KYC de recebedores y reembolso con split: **no verificado**.
- **Seguridad** (PG4): API con Basic Auth (`sk_…`); webhooks POST con reintentos configurables y reenvío manual;
  **firma o autenticación del webhook: no verificado** (la documentación leída no la menciona). `charge.chargedback`
  se sustituye por `chargeback.received`.
- **Encaje**: técnicamente sólido para marketplace (flag `liable` explícito), pero el split exige negociar el plan Flex
  y el precio no es público.

### 3.5 Pix vía proveedor autorizado: Efí (ex-Gerencianet)

- **Tarifas** (EF1, Efí Empresas): Pix 1,19 % (QR dinámico, cobranza vía API; los 30 Pix gratis/mes **no** aplican a la
  API); boleto R$ 3,45 con saldo en 1 día útil; crédito à vista 3,49 %; parcelado 2–6x 3,99 %, 7–12x 4,39 %;
  anticipado hasta 12x 3,49 % + 1,29 % por cuota; tarjeta recibida hasta 31 días. "Podem variar de acordo com … negociações
  comerciais". Tarifa de devolução Pix: **no verificado**.
- **Split Pix** (EF3): solo **entre cuentas Efí**, máximo 20 receptores, liquidación inmediata, fijo o porcentaje; la
  devolución de un split Pix **debita solo a la cuenta integradora** (Búzios asumiría todo el reembolso).
- **Seguridad** (EF2): webhooks con **mTLS obligatorio** por norma del Banco Central, más `?hmac=` en la URL y
  allowlist de IP; hasta 9 reintentos (5, 5, 5, 10, 20, 40, 80, 160 min). Una función edge de InsForge **no** termina
  mTLS por sí misma: haría falta un proxy propio con certificado. Certificado `.p12` para la API: **no verificado**.
- **APIs Pix directas de bancos**: requieren cuenta PJ en cada banco, certificados y homologación propia; no se evaluaron
  tarifas (no verificado) y no resuelven tarjetas ni split. Se descartan para la primera versión.

## 4. Ejemplo numérico (lista, sin negociar, sin impuestos) — reserva de R$ 1.000,00

| Pasarela | Pix | Crédito à vista | Plazo crédito | Fuente |
|---|---|---|---|---|
| Asaas | R$ 1,99 (o 0,99) | R$ 30,39 (2,99 % + 0,49; promo 3 meses R$ 20,39) | D+32 | AS1, AS2, AS8 |
| Mercado Pago | R$ 9,90 | R$ 39,90 (30 días) / R$ 49,80 (na hora) | 30 días / na hora | MP1 (Link de pagamento) |
| Stripe | R$ 11,90 | R$ 40,29 nacional; R$ 60,29 internacional | no verificado | ST1 |
| Pagar.me Essencial | R$ 9,90 | R$ 41,90 | hasta 2 días (tras historial) | PG2 |
| Efí | R$ 11,90 | R$ 34,90 | hasta 31 días | EF1 |

Con comisión de hospedaje del 10 % (R$ 100), la tarifa de tarjeta se come entre el 20 % y el 60 % de la comisión: la
**política de quién absorbe la tarifa** (Búzios, proveedor o cargo de servicio) debe decidirse antes de fijar precios.

## 5. Tabla comparativa

| Criterio | Asaas | Mercado Pago | Stripe BR | Pagar.me | Efí |
|---|---|---|---|---|---|
| Pix | Fija R$ 1,99/0,99 | 0,99 % | 1,19 %, T+2 | 0,99 % | 1,19 % |
| Crédito à vista | 2,99 % + 0,49 (parcial) | 3,99–4,98 % según plazo | 3,99 % + 0,39 | 4,19 % | 3,49 % |
| Parcelado | Sí, 2–21x | Sí, hasta 18x | No verificado | Sí (6x/12x) | Sí, hasta 12x |
| Tarjeta extranjera | No verificado | No verificado | Sí, +2 % | No verificado | No verificado |
| Elo / Amex | No verificado | No verificado | No | No verificado | No verificado |
| Liquidación tarjeta | D+32; antecip. 1,25 %/mes | 14/30 días o na hora | No verificado | ~2 días (tras historial) | ≤31 días |
| Split | Subcuentas por walletId | OAuth, proveedor con cuenta MP | Connect (KYC fuerte) | Solo PSP / plan Flex | Solo Pix, cuentas Efí |
| Vendedor (MoR) | Búzios (cuenta que cobra) | Proveedor | Según tipo de cargo | Configurable (`liable`) | Búzios |
| Sub-vendedor MEI/CPF | MEI sí; CPF probable | No verificado | CPF o CNPJ | CPF en ejemplos | No verificado |
| Contracargo en split | No verificado | No verificado | Plataforma responde | Flag `liable` | n/a (Pix) |
| Firma webhook | Token fijo en cabecera | HMAC `x-signature` | HMAC `Stripe-Signature` | No verificado | mTLS + hmac en URL |
| PCI mínimo | Fatura hospedada | Checkout Pro / Bricks | Payment Sheet RN | Checkout (no verif.) | No verificado |
| Precio público | Sí | Sí (Link) | Sí | Parcial | Sí |
| Negociable | Sí (contrato en cuenta) | No verificado | Sí (volumen) | Sí (Flex) | Sí |
| Complejidad Deno | Baja (REST + token) | Media (OAuth por vendedor) | Media (Connect) | Media | Alta (mTLS) |

## 6. Recomendación

**Principal: Asaas**, con cobro por **fatura hospedada** (`invoiceUrl`) para tarjeta y **Pix por API**, y split a
subcuentas de los proveedores. **Condición de entrada:** que Asaas confirme por escrito la aceptación de tarjetas
emitidas fuera de Brasil; si no las acepta, se mantiene Asaas para Pix y tarjetas brasileñas y se agrega el respaldo.

Por qué encaja con Búzios Flow:

1. **Mismo modelo que la base de datos**: Búzios crea la cobranza por el `amount_cents` exacto y reparte a cada
   proveedor; la ingesta actual ya asume un único cobro por reserva bajo la cuenta de la plataforma.
2. **Proveedores MEI** pueden tener subcuenta bajo la cuenta CNPJ de Búzios, sin obligarlos a abrir cuenta en otra
   marca ni a vincular OAuth.
3. **Pix con tarifa fija**: en pousadas y VIP (tickets altos) cuesta una fracción de las tarifas porcentuales.
4. **Eventos granulares** (confirmado vs recibido, estornos, contracargos, divergencia de split) que se mapean limpio a
   `payment_events` (ver §9).
5. **REST simple**: `fetch` desde Deno con una API key, sin certificados.

**Respaldo: Stripe Brasil**, por ser la única opción con **tarjetas internacionales documentadas** (+2 %), Payment
Sheet para React Native (alcance PCI mínimo), webhooks con firma HMAC y el mejor sandbox. Se usaría para tarjetas
extranjeras si Asaas no las acepta, o como pasarela completa si Asaas no aprueba la cuenta. Costos: tarjeta más cara,
sin Elo, parcelamento no verificado, KYC fuerte para conectadas.

**Mercado Pago** queda como tercera vía: Pix barato y marca conocida, pero el proveedor pasa a ser el vendedor (cambia
el modelo de comisión y de reembolso) y las tarifas de Checkout API no se pudieron verificar.
**Pagar.me** solo si se negocia el plan Flex con buenas tasas; **Efí** no conviene por mTLS en el webhook y porque el
split Pix carga todas las devoluciones a la cuenta integradora.

## 7. Riesgos

- **Tarjetas extranjeras** en Asaas, Mercado Pago, Pagar.me y Efí: no verificado. Es el riesgo comercial principal para
  una app de turismo.
- **Liquidación D+32** de tarjeta en Asaas: el proveedor cobra un mes después salvo antecipação (1,25 %/mes, sujeta a
  crédito). Hay que decidir si Búzios anticipa y quién paga ese costo.
- **Webhook Asaas sin firma** (token fijo): mitigar consultando siempre la cobranza por API (`GET /v3/payments/{id}`)
  antes de ingerir y rotando el token; nunca confiar en importe o estado del cuerpo del webhook.
- **Contracargo con split**: no verificado en Asaas; si el repasse ya salió, Búzios puede quedar con saldo negativo.
  Pedir la regla por escrito y retener la comisión hasta la fecha del servicio.
- **Política de cancelación y reembolso** aún apagada: sin ella, los reembolsos serán manuales.
- **Fiscal**: la intermediación y el split pueden cambiar la base imponible (ISS, emisión de nota fiscal sobre la
  comisión, eventual bitributação). Requiere contador; el laboratorio de precios no incluye impuestos.
- **Tiendas de apps**: servicios turísticos consumidos fuera de la app se suelen cobrar fuera del sistema de compras
  integradas; confirmar con las reglas vigentes de Apple y Google antes de publicar (no verificado en esta lectura).
- **Tarifas promocionales** de Asaas (3 meses) pueden inducir a error en el cálculo de márgenes: usar la tarifa estándar.

## 8. Qué debe hacer la empresa para contratar (dueño: socios / administración)

1. **Constituir la empresa** (LTDA u otra) con CNPJ y CNAE compatible con intermediación de servicios turísticos
   (contador). Opcional: registro en Cadastur (no verificado como requisito de pasarela).
2. **Abrir cuenta PJ** en un banco brasileño a nombre del CNPJ (Stripe lo exige; ST5).
3. **Representante legal con CPF y residente en Brasil**; si hay socios extranjeros no residentes, poder notarial a un
   representante brasileño (exigido por Stripe, ST5; para Asaas no verificado).
4. **Documentos habituales**: contrato social, comprobante de domicilio, documentos de los socios, sitio o app con
   políticas publicadas (privacidad, términos, cancelación — borradores en `docs/legal`). Lista exacta de Asaas: no
   verificada; se ve en el alta de la cuenta.
5. **Alta en Asaas** (cuenta PJ), habilitar Split (confirmación por SMS/Token App, AS3) y API; pedir por escrito:
   tarjetas extranjeras, regla de contracargo con split, tarifa de subcuenta, liquidación de Pix y tarifa estándar
   vigente. Negociar tasa con volumen estimado.
6. **Alta en Stripe** (respaldo) con el mismo CNPJ, solo si la respuesta de Asaas sobre tarjetas extranjeras es negativa.
7. **Contrato con proveedores**: aceptación de subcuenta, comisión, plazo de repasse y responsabilidad por contracargos
   (asesoría legal).
8. **Decisiones comerciales**: aprobar comisiones, cargo de servicio, quién absorbe tarifas y antecipação.

Nada de esto lo puede hacer el equipo técnico: requiere a los socios, contador y abogado.

## 9. Plan de integración reutilizando los módulos existentes

### 9.1 Base de datos (migración nueva, no editar las aplicadas)

- `connectical_payment_events`: ampliar `kind` con `payment_refunded`, `payment_chargeback`, `payment_split_blocked`;
  ampliar `method` con `boleto` si se ofrece; añadir `gateway_payment_id`, `payload_sha256` y `verified_by`
  (`signature`/`token+refetch`). Mantener `unique (gateway, event_id)`.
- Ingesta: `connectical_system_ingest_payment_event` sigue igual para aprobado/rechazado/pendiente; las nuevas clases
  solo registran y marcan `needs_review` (un reembolso o contracargo nunca cambia la reserva sin acción admin).
- `connectical_refunds`: añadir `gateway`, `gateway_refund_id`, `gateway_status` (`requested/done/denied`) y una
  función `connectical_system_update_refund_status` llamada por el webhook. `connectical_admin_record_refund` sigue
  siendo la única entrada y su `idempotency_key` se envía a la pasarela.
- Tabla nueva `connectical_provider_payout_accounts` (provider_id, gateway, wallet_id, kyc_status, documento
  enmascarado), RLS: dueño del proveedor lee, administración escribe.
- `connectical_create_quote` / reservas: guardar el split calculado (`provider_net_cents`, `platform_cents`) para que
  el repasse se derive de la cotización congelada, no del cliente.

### 9.2 Funciones edge (Deno, con `npm run check:deno` antes de desplegar)

- `payments-gateway` (adaptador): interfaz `createCharge`, `getCharge`, `refund`, `createSubaccount`, implementada
  para `asaas` (y luego `stripe`). Crea la cobranza con `externalReference = reservation_id`, importe en BRL desde la
  reserva, split por `walletId`, y devuelve `invoiceUrl` o el QR Pix. Clave de API solo en secretos de InsForge.
- `payments-webhook-asaas`: valida `asaas-access-token` en tiempo constante, persiste y responde 200 rápido; re-consulta
  la cobranza por API y llama a la ingesta con el importe y estado **de la API**, no del cuerpo.
  `payments-webhook-stripe` (respaldo): verifica `Stripe-Signature` sobre el cuerpo crudo.
- Activación: añadir `asaas` a `GatewayId` en `src/payments/gateways.ts`, un adaptador en `LIVE_ADAPTERS` tras revisión,
  y los tres controles existentes.

### 9.3 Mapeo de estados a `payment_events.kind`

| Asaas (AS6) | Stripe (respaldo) | `kind` | Efecto |
|---|---|---|---|
| `PAYMENT_CREATED`, `PAYMENT_AWAITING_RISK_ANALYSIS`, `PAYMENT_AUTHORIZED` | `payment_intent.processing` | `payment_pending` | Reserva a `pending_payment` |
| `PAYMENT_CONFIRMED` (tarjeta, saldo aún no disponible) / `PAYMENT_RECEIVED` (Pix) | `payment_intent.succeeded` | `payment_approved` | Confirma si importe y BRL coinciden |
| `PAYMENT_REPROVED_BY_RISK_ANALYSIS`, `PAYMENT_CREDIT_CARD_CAPTURE_REFUSED`, `PAYMENT_OVERDUE`, `PAYMENT_DELETED` | `payment_intent.payment_failed`, `.canceled` | `payment_rejected` | Libera cupo |
| `PAYMENT_REFUNDED`, `PAYMENT_PARTIALLY_REFUNDED`, `PAYMENT_REFUND_DENIED` | `charge.refunded`, `refund.updated` | `payment_refunded` | Actualiza `connectical_refunds`; revisión |
| `PAYMENT_CHARGEBACK_REQUESTED`, `PAYMENT_CHARGEBACK_DISPUTE` | `charge.dispute.created` | `payment_chargeback` | `needs_review` |
| `PAYMENT_SPLIT_DIVERGENCE_BLOCK` | — | `payment_split_blocked` | `needs_review`, plazo 2 días útiles |
| `PAYMENT_RECEIVED` tras `PAYMENT_CONFIRMED` (tarjeta) | — | (solo conciliación) | No re-confirma: mismo pago |

`event_id`: el `id` del evento de Asaas (AS5) o el `evt_…` de Stripe. Un `PAYMENT_RECEIVED` posterior a
`PAYMENT_CONFIRMED` tiene otro `id` y sería `possible_double_charge` con la función actual: el adaptador debe
tratarlo como conciliación (registrar sin llamar a la ingesta de aprobado) — punto a cubrir con prueba.

### 9.4 App (React Native)

- Pantalla de pago: Pix (QR + copia e cola con contador ligado a la retención de 10 min) y tarjeta abriendo
  `invoiceUrl` en navegador seguro; volver a la app y esperar el estado por la base (nunca confirmar en el cliente).
- Portal de proveedor: alta de subcuenta y estado de KYC. Portal admin: revisiones ya existentes + reembolsos con estado.

### 9.5 Estimación (horas de desarrollo, sin contratación ni espera de KYC)

| Bloque | Horas |
|---|---|
| Migración (kinds, columnas de reembolso, cuentas de repasse, split en cotización) + pruebas SQL | 16 |
| Adaptador `payments-gateway` Asaas (cobro, consulta, reembolso, subcuenta) + deno check | 20 |
| Webhook Asaas (token, re-consulta, mapeo, conciliación CONFIRMED/RECEIVED) + pruebas de reintento | 14 |
| App: pantalla Pix/fatura, estados, errores, i18n | 18 |
| Portal proveedor (alta subcuenta/KYC) y admin (reembolsos con estado) | 16 |
| Sandbox end-to-end: Pix, tarjeta, rechazo, reembolso parcial/total, split, webhook duplicado | 14 |
| Revisión de seguridad, runbook y ensayo en `scripts/lab` | 8 |
| **Total Asaas** | **106** |
| Respaldo Stripe (Payment Sheet RN, webhook firmado, Connect) | +40 aprox. |

Rango realista con imprevistos de sandbox y KYC: **100–130 h** para Asaas.
