# Flow Shopping — comercio local dentro de Búzios Flow (unidad de expansión)

Búzios Flow · 05-12-2026 · rama `work/rc-1.0` · **solo diseño e investigación**: no cambia código, migraciones ni
pruebas; no se consultó el proyecto remoto de InsForge. **No amplía el primer lanzamiento turístico** (Etapa 0 = nada
en ese lanzamiento). Las migraciones se numeran «después del motor financiero (30–34) y del comercio social», sin
número fijo.

Se apoya en, y no repite: `docs/finanzas/motor-financiero-bilateral.md` (en adelante **MFB**),
`docs/finanzas/viabilidad-regulatoria-brasil.md` (**VRB**), `docs/social-commerce/diseno-ecosistema.md` (**SC**),
`docs/pagos/comparativa-pasarelas-brasil.md` (**PAG**, Asaas recomendada) y `docs/politicas-comerciales.md`.
`docs/estrategia/marketplace-integral.md` **no existe** en la rama: la regla «Oferta Exclusiva Flow» se define aquí
(§4) y ese documento, cuando exista, debe remitir a esta sección.

Marcas: **VERIFICADO** = leído en fuente oficial o consultado en su API el 05-12-2026. **NO VERIFICADO** (UNVERIFIED) =
fuente secundaria, página bloqueada o inferencia. Nada de lo jurídico o fiscal está validado por un profesional.

---

## 1. Auditoría de reutilización

Hallazgo central: el motor actual ya resuelve lo difícil de un comercio con retirada en tienda —precio congelado,
retención con bloqueo, idempotencia, cobro, comprobante de un solo uso y validación por el proveedor—. Lo que no existe
es **stock por variante sin fecha** y **taxonomía jerárquica con reglas por categoría**.

| Componente existente | Dónde | Decisión | Qué cambia | h |
| --- | --- | --- | --- | --- |
| Proveedores, solicitudes y aprobación | `202611110001`, `202611150001` | **Reutilizar** | El comerciante es un `connectical_providers` (la solicitud ya valida la categoría por FK desde `202611160006`). Añadir CNPJ, dirección de tienda y horario (Dec. 7.962 art. 2º I-II) | 4 |
| `connectical_categories` (datos, FK) | `202611160006` | **Extender** | `parent_id`, `vertical` (`tourism`/`commerce`), nombres PT/ES/EN, icono; tabla de reglas por categoría (§3); RPC de alta/edición/suspensión/orden con auditoría | 12 |
| `connectical_offers` + `price_mode` | `202611110001`, `…0009` | **Extender** (decisión §2.1) | `kind` (`service`/`product`), `price_mode = 'unit'`, condiciones de retirada, política de cambio/devolución | 6 |
| Inventario por fecha + `connectical_lock_offer` (advisory lock por oferta) + `check (held+sold <= total)` | `202611140001` | **Reutilizar el patrón; tabla nueva** | `connectical_variant_stock` con el mismo invariante y **el mismo lock** | 10 |
| Variantes (talla/color) | — | **Nuevo** | `connectical_offer_variants` | 8 |
| Cotización congelada 15 min, retención 10 min, idempotencia `(traveler_user_id, idempotency_key)` | `202611110001`, `202612050001` | **Extender** | Sobrecarga de cotización por variante; la retención descuenta stock de variante; el barrido libera stock de variante | 20 |
| Motor financiero bilateral (políticas, `connectical_fin_compute`, libro, payouts, reembolsos por causa) | MFB §2–§7 (migraciones 30–33, por implementar) | **Reutilizar tal cual** | Filas de política para categorías de comercio; causas `withdrawal`, `not_collected`, `out_of_stock`; regla de `available_on` para productos; **herencia de tasa de la categoría padre** (§3.3) | 10 |
| Promociones por oferta (porcentaje, rango de fechas) | `202611160006`, `PromotionManager.tsx` | **Reutilizar** | Para productos el rango es la **vigencia**; se añade la validación de ahorro real (§4) | 4 |
| Comprobante `BZ-XXXX-XXXX` (31⁸, único, emitido al confirmar) y `connectical_provider_check_in` (una vez, 20 fallos/h) | `202611170001` | **Reutilizar** | Ventana de validación para productos = `[confirmación, pickup_until]` en vez de víspera–último día; evento `delivered`; QR que contiene el mismo código | 6 |
| QR en pantalla / escáner | — (hay `react-native-svg` 15.16, no hay cámara) | **Nuevo** | Render QR con librería JS sobre `react-native-svg` (Etapa 1); escáner con cámara, dependencia nativa (Etapa 2). Escribir el código ya funciona hoy | 6 + 16 |
| Fotos (`functions/offer-media.ts`, bucket privado, moderación, 5 MB) | `202611150003`…`0005` | **Reutilizar** | Ruta por variante opcional (`/offers/<id>?variant=`) | 4 |
| Publicaciones/historias + embeds IG/TikTok | `202611170003`, SC §4 | **Reutilizar** | El post ya apunta a una oferta; un producto es una oferta. Nada nuevo | 0 |
| Planes y suscripciones de proveedor | SC §4.1 (por implementar) | **Reutilizar** | Cupos de comercio (productos, variantes, cupones, destacados) como columnas o `benefits` del mismo plan | 4 |
| Moderación de ofertas, auditoría, consola | `202611150002`, `AdminConsole.tsx` | **Extender** | Cola de productos y bandera `restricted_class`; editor de árbol de categorías | 16 |
| KPIs admin, por categoría y del proveedor | `202611150002`, `…0002`, `…0004`; MFB §8 | **Extender** | Métricas de §9 desde el libro de MFB | 8 |
| Baja de cuenta | `202612040001`, `…0001_rc_hardening` | **Extender** | Pedidos pendientes de retirar bloquean la baja como hoy una reserva confirmada | 2 |
| Pago simulado (dos llaves), `connectical_payment_mode()` | `202612040002` | **Reutilizar** | Sin cambios | 0 |

Total de reutilización + extensión de la Etapa 1: ver §8 (≈ 262 h de desarrollo).

---

## 2. Arquitectura

### 2.1 Decisión: generalizar `connectical_offers` con `kind`, variantes y stock en tablas hijas

| Opción | A favor | En contra |
| --- | --- | --- |
| **A. `offers.kind` + `offer_variants` + `variant_stock`** (recomendada) | Cotización, reserva, comprobante, check-in, libro, reembolsos, payouts, privacidad (`connectical_redact_reservation`), fotos, posts, promociones, moderación y KPIs están **todos claveados por `offer_id`**: se heredan sin copiar | Cada consulta turística debe filtrar `kind = 'service'`; la cotización necesita una rama por tipo |
| B. Tablas `products`/`orders` separadas | Esquema «limpio» | Duplica ~15 funciones `security definer` (quote, hold, barrido, pago, webhook, check-in, refund, ledger, redacción, stats…) y obliga a MFB a tener dos fuentes de cobro; doble superficie de RLS y de pruebas |

**Por qué no meter los productos en `connectical_inventory`**: su clave es `(offer_id, service_date)`; el stock de una
tienda no depende de la fecha y una fecha ficticia rompería las consultas de disponibilidad y el barrido. Se crea una
tabla hermana con **el mismo invariante y el mismo lock**.

```sql
alter table connectical_offers
  add column kind text not null default 'service' check (kind in ('service','product')),
  add column pickup_conditions text not null default '' check (char_length(pickup_conditions) <= 500),
  add column return_policy text not null default '' check (char_length(return_policy) <= 1000),
  add column store_hours jsonb;                      -- {"mon":[["09:00","19:00"]], ...}
-- price_mode: se añade 'unit'; CHECK: kind='product' ⇔ price_mode='unit'; la categoría debe tener vertical compatible.

connectical_offer_variants (
  id uuid pk, offer_id uuid fk on delete cascade,
  sku text, attributes jsonb not null,               -- {"tamanho":"M","cor":"azul"}; claves validadas por la categoría
  price_cents int not null check (price_cents > 0),  -- precio en la app antes de cargos (B por unidad)
  usual_price_cents int,                             -- precio habitual comparable en tienda (U declarado, §4)
  active boolean, sort_order int, created_at, updated_at,
  unique (offer_id, attributes)
);
connectical_variant_stock (
  variant_id uuid pk fk on delete cascade,
  on_hand int not null check (on_hand >= 0),
  held int not null default 0 check (held >= 0),
  sold int not null default 0 check (sold >= 0),     -- vendido y aún no entregado o ya entregado (contable)
  safety_buffer int not null default 0,              -- unidades que el comercio reserva para la venta física
  version bigint not null default 1,
  check (held + sold + safety_buffer <= on_hand)
);
connectical_variant_price_history (                  -- append-only (trigger), evidencia del precio habitual
  id bigint identity pk, variant_id uuid, usual_price_cents int, price_cents int,
  promo_bps int, effective_at timestamptz, source text check (source in ('merchant','admin','import')),
  evidence_key text                                  -- foto de etiqueta / NFC-e reciente en offer-media (opcional)
);
```

`connectical_quotes` y `connectical_reservations` añaden `variant_id uuid null` y `pickup_until date null`. Se usan
los estados existentes (`held`, `pending_payment`, `confirmed`, `expired`, `cancelled`, `refunded`); «entregado» =
`confirmed` + `checked_in_at`, como hoy. `service_date` = fecha de retirada elegida, `nights = 1`.

**Concurrencia (no doble venta)**: `connectical_create_product_quote(p_variant_id, p_quantity, p_pickup_on)` y la
retención llaman `connectical_lock_offer(offer_id)` y luego
`update connectical_variant_stock set held = held + q, version = version + 1 where variant_id = $1 and on_hand - held
- sold - safety_buffer >= q` (0 filas → `out_of_stock`). El `check` de fila es la red de seguridad. Edición de stock por
el comerciante: mismo lock; rechaza `on_hand < held + sold + safety_buffer`. Pago aprobado: `held → sold`. Expiración,
rechazo o cancelación antes de entregar: devuelve a disponible. `connectical_expire_offer_holds` gana una rama por
`kind`. Una variante = una línea por pedido en la Etapa 1 (cantidad ≥ 1); carrito multiartículo en Etapa 2 (cabecera
`connectical_orders` que agrupa reservas del mismo comercio con un único cobro: exige que MFB cobre por pedido).

**Riesgo propio del comercio**: la tienda vende también en el mostrador. Mitigación: `safety_buffer`, recordatorio
diario de confirmar stock, botón «sin stock» que cancela con reembolso total (causa `out_of_stock`, cuenta en la tasa
de cancelación del comercio, §9) e integración con PDV/ERP en Futuro.

### 2.2 Máquina de estados de Click & Collect

```
quote (15 min) ──hold──► held (10 min, stock.held+=q)
held ──timeout/sweep──► expired (stock.held−=q)
held ──pagar──► pending_payment ──aprobado──► confirmed  (held→sold, voucher BZ-XXXX-XXXX + QR, pickup_until)
pending_payment ──rechazado/expira──► expired
confirmed ──comercio valida QR/código (una vez, dentro de [confirmación, pickup_until])──► DELIVERED
          (checked_in_at, evento 'delivered', NFC-e opcional/obligatoria según §6) ──► liquidación disponible
confirmed ──cliente desiste antes de retirar (art. 49)──► cancelled + refund total (causa withdrawal), stock repuesto
confirmed ──pickup_until vencido (barrido)──► cancelled + refund según política (causa not_collected), stock repuesto
confirmed ──comercio «sin stock»──► cancelled + refund total (causa out_of_stock, cargo al comercio)
DELIVERED ──devolución ≤ 7 días en tienda (art. 49) o cambio con reembolso──► refunded (parcial/total, causa withdrawal|merchant_return)
DELIVERED ──cambio de talla al mismo precio──► evento 'exchanged' (sin dinero; la diferencia de precio no se admite en Etapa 1)
```

Pasos del cliente, como pidió el CEO: producto + variante → comprobación de stock (cotización) → precio final con todos
los cargos por medio de pago (MFB §5) → pago → recibo + QR de un solo uso → el comercio valida → entrega → entrega
registrada → liquidación generada en el libro.

Reglas: el QR codifica `buziosflow://v/BZ-XXXX-XXXX` (el mismo secreto del comprobante; sin datos personales); el
comercio solo ve nombre de pila + código corto del pedido (LGPD; la redacción existente ya oculta el uuid del cliente).
Validación fuera de ventana → `outside_dates`; segunda validación → `already_checked_in` (ya existe).

### 2.3 Liquidación por el libro bilateral

Sin libro propio: cada pedido produce la fila `charge` de MFB §3.7 con su invariante de suma exacta. Diferencias:

- `available_on` de un producto = `max(fecha de entrega + 7 días, cobro + settlement_days)`. Los 7 días cubren el
  desistimiento del art. 49 después de la retirada; sin entrega no hay liquidación.
- Causas nuevas de reembolso (MFB §7.2 da la asignación): `withdrawal` y `not_collected` → portador a decidir por el CEO
  (§10-B3; el art. 49 obliga a devolver **todo** lo pagado, incluidos cargo y procesamiento); `out_of_stock` y
  `merchant_return` → portador = proveedor.
- El dinero se mueve por split de una institución de pago autorizada a la subcuenta del comercio (VRB §4.3); Búzios no
  custodia saldos.

### 2.4 Cupones digitales para compras en tienda

| Modalidad | Qué es | Veredicto |
| --- | --- | --- |
| **A. Cupón gratuito de descuento** | El cliente lo «guarda» gratis en la app; en caja muestra el QR; el comercio lo valida (mismo patrón de check-in, tabla `connectical_coupon_redemptions` con límite por usuario y stock de cupones). Búzios cobra al comercio por canje (B2B, mensual, fuera de la app) | **Recomendado, Etapa 2**. No pasa dinero del cliente por la app; riesgo regulatorio bajo. La venta en tienda la factura el comercio. Debe cumplir el ahorro real (§4) sobre el precio de mostrador |
| B. Vale prepago («paga 80, gasta 100») | Saldo canjeable en tienda | **No**. Es un instrumento de valor almacenado: se acerca a moneda electrónica / cuenta de pago (Lei 12.865 art. 6º, VRB §4) y a anticipo de venta con ICMS/obligaciones del comercio. Va contra la recomendación VRB §4.3-2 («sin carteira ni créditos») |
| C. Vale de producto concreto | Pagar en la app un artículo y retirarlo | Es **Click & Collect**: ya cubierto |

---

## 3. Modelo de categorías de comercio

### 3.1 Taxonomía compartida con turismo

`connectical_categories` pasa a árbol de dos niveles (`parent_id`), con `vertical`, nombres PT/ES/EN, icono,
`sort_order` y `active`. Turismo y comercio comparten la tabla y las RPC; **`restaurantes` es la misma categoría**:
reserva de mesa (`kind='service'`) y comida para llevar (`kind='product'`, Etapa 2). Altas, cambios de nombre, orden y
suspensión desde la consola, sin código: `connectical_admin_save_category`, `…_reorder_categories`,
`…_set_category_active`. **Nunca se borra** una categoría con ofertas: se suspende (sus ofertas salen del catálogo; las
reservas vivas siguen). Todo con `connectical_admin_audit_log`.

### 3.2 Reglas por categoría — `connectical_category_rules`

`category pk/fk`, `sales_enabled` (bool), `allows_click_collect`, `allows_coupons`, `restricted_class`
(`none|alcohol|tobacco|medicine|pet_medicine|adult|weapons|fireworks`), `min_age` (null/18), `requires_license`
(texto: ANVISA, alvará sanitario…), `variant_schema` (jsonb: claves permitidas, p. ej. `tamanho`, `cor`, `numeração`),
`pickup_window_days` (por defecto 3), `default_return_policy`, `min_saving_bps` y `min_saving_cents` (§4),
`max_promo_bps`. Regla dura en servidor: **`restricted_class <> 'none'` ⇒ `sales_enabled = false`** hasta que exista un
control de edad verificable (CHECK + RPC). Producto individual: `connectical_offers.restricted_class` lo fija la
moderación (una conveniencia vende refrescos, pero no cerveza).

### 3.3 Tasas: en la política financiera, no en la categoría

Cargo al cliente, comisión y mínimo de margen viven en `connectical_fin_policy_category_rates` (MFB §3.2), versionados.
**Cambio propuesto a MFB**: MFB exige una fila por categoría activa para programar una política; con decenas de
subcategorías eso obligaría a una versión de política por cada alta. Propuesta: la resolución cae a la **categoría
padre** si la hija no tiene fila (quinto nivel: `policy_category` → `policy_parent_category`), así se agregan
subcategorías sin tocar la política. Las tarifas de turismo **no** se heredan: cada padre de comercio tiene su fila.
Comisiones especiales por comercio: el historial de MFB §3.4 (`provider`, `provider_category`, `offer`) ya lo cubre.

### 3.4 Lista del CEO mapeada

| Padre (id) | Subcategorías (id) | Tipo | Estado inicial | CNAE de referencia |
| --- | --- | --- | --- | --- |
| `moda` | `moda_masculina`, `moda_feminina`, `moda_infantil`, `moda_praia`, `calcados`, `acessorios_bolsas`, `oculos_joias` | product | **Piloto (E1)**. Óptica solo gafas de sol, no graduadas | 47.81, 47.82, 47.83, 47.74 |
| `esportes` | `pranchas_surf`, `sup`, `beach_tennis`, `artigos_esportivos` | product | **Piloto (E1)** | 47.63 |
| `presentes` | `artesanato_souvenirs`, `presentes_decoracao` | product | **Piloto (E1)** | 47.89, 47.59 |
| `mercado` | `supermercados`, `conveniencia`, `distribuidoras_bebidas` | product | E2 (catálogo grande, perecibles). Alcohol y tabaco **desactivados** (§6); distribuidoras: solo sin alcohol hasta control de edad | 47.12, 47.29, 47.23, 46.35 |
| `alimentacao` | `restaurantes` (compartida), `padarias_doces` | service + product | Mesa: ya es turismo. Para llevar: E2 | 56.11, 47.21 |
| `servicos_pessoais` | `barbearias_saloes`, `beleza_bemestar`, `academias_spas`, `lavanderias` | **service** (motor actual; necesita franjas horarias) | E2 | 96.02, 93.13, 96.01 |
| `eletronicos` | `eletronicos_acessorios_celular` | product | E2 (garantía legal, alto riesgo de fraude) | 47.52, 47.53 |
| `pet` | `pet_shops` | product | E2; medicamentos veterinarios **desactivados** | 47.89, 75.00 |
| `outros` | `outros_autorizados` | product | Solo con aprobación caso a caso del admin | — |
| (bloqueadas) | `tabaco_vapes`, `medicamentos`, `bebidas_alcoolicas` | — | `active=false`, `restricted_class` fijada: existen para que la moderación pueda clasificar y rechazar | 47.71 |

---

## 4. Regla de ahorro real («Oferta Exclusiva Flow»)

### 4.1 Fórmula

Por variante, cantidad 1, con la política vigente y cada opción de pago habilitada `o` (MFB §2.2):

```
T_o   = total que paga el cliente con la opción o (incluye B, cargo F y procesamiento P_t)   ← connectical_fin_compute
T_ref = max_o T_o   sobre opciones sin cuotas con interés (pix, débito, crédito 1x)          ← peor caso honesto
U     = precio habitual comparable = min(usual_price en los últimos 30 días, cualquier precio de venta mostrado
        en la app en esos 30 días, precio verificado en campo si existe)
Ahorro    A  = U − T_ref
Ahorro %  a  = RHU(A · 10⁴, U)  (bps)
Insignia «Oferta Exclusiva Flow» ⇔  A ≥ max(min_saving_cents, RHU(U · min_saving_bps, 10⁴))  y  historial ≥ 30 días
```

Ejemplo (política inicial de MFB: f 12 %, c ilustrativa, 3 % 50/50): bikini con U = R$ 200,00. Para mostrar la
insignia con mínimo 5 % (`T_ref ≤ 190,00`): `T = (B·1,12)/0,985 ≤ 190,00` ⇒ `B ≤ 167,10`. Es decir, con un cargo de
12 % el comercio tiene que bajar ~16,5 % su precio de app para que el cliente ahorre un 5 % real. Con `f = 0` (solo
comisión, recomendado para comercio, §5) basta `B ≤ 187,15`. **Esta cuenta es el argumento para no aplicar el cargo de
turismo al comercio.**

### 4.2 Evidencia del precio habitual

- **Patrón UE (Omnibus, Directiva 2019/2161, nuevo art. 6 bis de la Directiva 98/6/CE)**: el precio anterior de
  referencia de un anuncio de reducción es el **más bajo aplicado en un periodo no inferior a 30 días** antes de la
  reducción (texto conocido, **no releído en esta sesión**:
  https://eur-lex.europa.eu/eli/dir/2019/2161/oj).
- **Brasil**: no se encontró una norma con un periodo fijo de referencia (**NO VERIFICADO**: búsqueda sin resultado,
  confirmar con el abogado). Aplican el deber de información correcta (CDC arts. 6º III, 30, 31), la prohibición de
  publicidad engañosa «inclusive por omissão» sobre precio (CDC art. 37 §1º y §3º; delito del art. 66–67) y el Decreto
  5.903/2006 sobre información de precios, también en comercio electrónico (VRB §2.1). La práctica de inflar el precio
  antes de rebajar («metade do dobro») es la que persiguen los PROCON en Black Friday (**NO VERIFICADO** en fuente
  oficial). Conclusión: el mínimo de 30 días es **política propia más estricta**, defendible ante PROCON y coherente
  con las pasarelas y tiendas de apps.
- Fuentes de U, en orden: (1) historial append-only `connectical_variant_price_history` dentro de la app; (2) en el
  alta, declaración del comercio con evidencia opcional (foto de la etiqueta, NFC-e reciente de venta del artículo,
  captura de su web/Instagram) guardada en el bucket privado; (3) verificación de campo por muestreo (comprador
  incógnito, 5 % de productos con insignia al mes en el piloto). Subir `usual_price` reinicia el reloj (U es el mínimo).

### 4.3 Aplicación en servidor

- `connectical_provider_save_variant` y `…_save_promotion` calculan `T_o` con `connectical_fin_compute` y rechazan
  `exclusive_saving_not_real` / `usual_price_history_too_short` si el comercio pide la insignia sin cumplir. Precio de
  app > U → `price_above_usual` (no se publica: sería pagar más por comprar en la app).
- **La insignia no se guarda: se calcula** en la lectura del catálogo y en la cotización. Si cambia la política (más
  cargo) o expira la promoción, desaparece sola. La cotización congela `usual_price_cents`, `saving_cents` y la versión
  de la regla (evidencia del art. 4º del Dec. 7.962).
- Texto pt-BR del tachado: «Preço habitual na loja: R$ U (menor preço dos últimos 30 dias)» y «Você economiza R$ A
  (a %) — taxas incluídas».
- **Vista previa de liquidación obligatoria antes de publicar**: `connectical_provider_preview_settlement` (MFB §4.3)
  con `p_variant_id`: por opción de pago, «el cliente paga», «tu comisión», «procesamiento a tu cargo», **«recibes»**,
  y si la insignia aplica o cuánto falta. El botón «Publicar» queda deshabilitado hasta que el comercio la haya visto
  (marca `preview_seen_at` en el servidor).
- Moderación rechaza textos con precios o descuentos propios en descripción/posts (`misleading_price`, ya existe en SC).

---

## 5. Monetización y planes

| Fuente | Mecánica | Restricciones |
| --- | --- | --- |
| Comisión al comercio | Por categoría padre en la política (MFB §3.2), con especiales por comercio. **Propuesta de partida: 6–10 % moda/esportes/presentes; 3–5 % mercado**. Nada de 10–20 % de turismo | Configurable y versionada; el comercio la ve en la vista previa |
| Cargo al cliente | **Propuesta: 0 % en comercio** (§4.1); como mucho un fijo pequeño en pedidos chicos si el margen mínimo lo exige | CDC: total visible antes de elegir medio (VRB §2.5) |
| Procesamiento | Reparto de MFB (por defecto 50/50) con costo real por medio | Con `f = 0`, el 50 % del cliente encarece la app frente a la tienda: alternativa `split` 0/100 en comercio (lo paga el comercio) — decisión §10-B |
| Planes Premium / Elite | Mismas tablas que SC §4.1 (`connectical_plans`); cupos de comercio en el plan | **Vendidos fuera de la app** (Apple 3.1.3(g) exige IAP para «boosts» dentro de la app; SC §7.2). La app solo muestra «Tu plan» |
| Espacio patrocinado | **Por resultado**: punto extra de comisión solo en ventas que vienen de una tarjeta patrocinada (SC §7.2-3): es cargo sobre un bien físico, sin IAP | Etiqueta «Publicidade» (CDC art. 36) |
| Historias comerciales y campañas | Contrato B2B fuera de la app; `connectical_campaigns` para portadas temáticas | Igual |
| Cupones gratuitos | Tarifa por canje facturada al comercio (§2.4-A) | Ahorro real exigido |

Planes (hipótesis para validar en el campo; precios **no** validados):

| | Grátis | Premium | Elite |
| --- | --- | --- | --- |
| Productos activos | 10 | 100 | ilimitado |
| Fotos por producto | 3 | 8 | 8 + vídeo (embed o propio en E2) |
| Posts/historias al mes | 3 | 15 | 40 |
| Cupones gratuitos activos | 0 | 2 | 10 |
| Destacado en zona/categoría | — | — | 2 franjas/mes |
| Estadísticas | básicas | completas | completas + export |
| Precio mensual (propuesta) | 0 | R$ 49–79 | R$ 149–249 |

Click & Collect está en todos los planes: el plan vende visibilidad y herramientas, nunca el derecho a vender (así la
app sigue siendo usable sin pagar fuera, que es la mitigación del riesgo de revisión de SC §7.2-1).

---

## 6. Cumplimiento

| # | Requisito | Fuente | Producto |
| --- | --- | --- | --- |
| 1 | Identificación del vendedor: razón social, CNPJ/CPF, dirección física y electrónica en la ficha | Dec. 7.962/2013 art. 2º I-II (VERIFICADO, planalto) | Ficha de producto muestra los datos del comercio, no solo los de Búzios |
| 2 | Características esenciales, gastos adicionales discriminados, condiciones y restricciones de la oferta | Dec. 7.962 art. 2º III–VI | Variante, retirada, política de cambio, vigencia de la promoción |
| 3 | Resumen del contrato antes de pagar, confirmación inmediata, contrato conservable | Dec. 7.962 art. 4º | Reutiliza el resumen de MFB §6.1; recibo con desglose |
| 4 | **Derecho de desistimiento 7 días**, por el mismo canal, con confirmación inmediata y aviso a la emisora de la tarjeta | CDC art. 49; Dec. 7.962 art. 5º §1º–§4º (VERIFICADO) | Botón «Desistir da compra» en el pedido. Antes de retirar: cancelación y reembolso total automáticos. Después de retirar: 7 días desde la retirada («recebimento do produto»), devolución en la tienda con el producto sin uso; reembolso de **todo lo pagado** (art. 49 párrafo único: «valores eventualmente pagos, a qualquer título»), incluidos cargo y procesamiento |
| 5 | ¿Aplica el art. 49 si el cliente examina el producto en la tienda? | La ley no exceptúa; hay opiniones de que la retirada presencial atenúa el fundamento (**NO VERIFICADO**, sin jurisprudencia leída) | **Aplicarlo igual** en el piloto (riesgo bajo con moda/souvenirs) y llevarlo al abogado. Perecibles y comida: **no lanzar** sin dictamen (E2) |
| 6 | Cambios por talla/defecto | CDC arts. 18 y 26 (vicio: 30/90 días); cambio por gusto es voluntario del comercio | `return_policy` obligatoria por producto; el vicio lo gestiona el comercio con soporte de Búzios |
| 7 | Precio y ahorro honestos | CDC arts. 30, 31, 37; Dec. 5.903/2006 | §4 |
| 8 | Publicidad identificada | CDC art. 36 | Etiqueta «Publicidade» (SC) |
| 9 | LGPD | Lei 13.709/2018 | El comercio ve nombre de pila + código; sin teléfono/email; eventos seudónimos (SC §6); baja de cuenta extendida |
| 10 | ICMS de la mercadería | Lo debe el comercio; Búzios es intermediaria. Leyes estatales que hacen solidario al marketplace en RJ: **NO VERIFICADO** → contador | Contrato de intermediación; Búzios no figura como vendedor |
| 11 | NF-e/NFC-e de la venta | Emite el comercio (NFC-e modelo 65 al consumidor). Dispensa del MEI en ventas a persona física: **NO VERIFICADO** → contador | Campo «chave NFC-e» (44 dígitos) al validar el QR: opcional en 2026, obligatorio desde 2027 |
| 12 | ISS de Búzios por su comisión/cargo | LC 116 ítem 10.05 (intermediación de bienes), 3 % en Búzios según NFS-e Nacional (VRB §5.1, **NO VERIFICADO** en fuente oficial) | NFS-e de Búzios al comercio (y al cliente si hay cargo) |
| 13 | **IBS/CBS: responsabilidad de plataforma** | LC 214/2025 art. 22 (solidaria si el vendedor no emite documento fiscal) y art. 23 (inscripción) — VRB §5.4 | Desde 2027: exigir la chave NFC-e por pedido (fila 11) o sustitución tributaria (art. 22 §13); informe por comercio |
| 14 | Pagos | Split en institución autorizada, sin saldos (VRB §4.3) | Subcuenta Asaas del comercio (PAG §6) |
| 15 | Alcohol 18+ | ECA art. 243 (Lei 13.106/2015: vender bebida alcohólica a menor es delito) — **NO VERIFICADO** en esta sesión | `bebidas_alcoolicas` **desactivada**; productos con alcohol en conveniencia/mercado/distribuidoras rechazados por moderación. Reactivar solo con verificación documental de edad (proveedor KYC) **y** comprobación del documento en la entrega |
| 16 | Tabaco | Lei 9.294/1996 art. 3º-A: prohibidas la venta por vía postal y a menores de 18 y la propaganda electrónica, incluida internet (VERIFICADO) | `tabaco_vapes` **desactivada** sin fecha (la propaganda en la app ya sería ilegal). Cigarrillos electrónicos prohibidos por ANVISA (RDC 855/2024, **NO VERIFICADO**) |
| 17 | Medicamentos | ANVISA RDC 44/2009: venta remota solo por farmacia con establecimiento físico y nunca controlados (**NO VERIFICADO**) | `medicamentos` y medicamentos veterinarios **desactivados** |
| 18 | Otros restringidos | Fuegos artificiales, armas/cuchillos, contenido adulto, loterías, CBD | `restricted_class`; desactivados |
| 19 | Turismo | Cadastur de Búzios (VRB §6) no cambia por vender productos; el comercio no necesita Cadastur | — |

---

## 7. Base comercial de Armação dos Búzios

### 7.1 Datos oficiales (IBGE, consultados por API el 05-12-2026 — VERIFICADO)

- Población: **40.006** (Censo 2022) — https://www.ibge.gov.br/cidades-e-estados/rj/armacao-dos-buzios.html (la
  página dio 403; cifra confirmada por varias réplicas; **NO VERIFICADO** en la página oficial).
- CEMPRE, tabla SIDRA 9509 (municipio 3300233): unidades locales **3.107 / 3.320 / 3.499** (2022/23/24); empresas
  atuantes **2.967 / 3.176 / 3.344**; personal ocupado **18.173 / 20.783 / 21.674**.
  https://apisidra.ibge.gov.br/values/t/9509/n6/3300233/v/706,367,707/p/all
- CEMPRE, tabla SIDRA 9418 (empresas por CNAE, 2024; total 3.102 en esta tabla — difiere de 9509 por la definición
  de «atuantes»; la serie desde 2022 no es comparable con 2006–2021, IBGE):
  https://apisidra.ibge.gov.br/values/t/9418/n6/3300233/v/2585,707/p/2024/c12762/all (consulta filtrada)

| CNAE (2024) | Empresas | Ocupados | Mapea a |
| --- | --- | --- | --- |
| 47 Comercio minorista (total) | 715 | 2.958 | — |
| 47.81 Vestuario y accesorios | 108 | 352 | moda (piloto) |
| 47.82 Calzado y artículos de viaje | 20 | 88 | moda (piloto) |
| 47.83 Joyas y relojes | 8 | 19 | moda (piloto) |
| 47.74 Óptica | 18 | 77 | moda (piloto, solo gafas de sol) |
| 47.63 Artículos recreativos y deportivos | 16 | 56 | esportes (piloto) |
| 47.89 Otros productos nuevos (souvenirs, regalos, pet…) | 59 | 265 | presentes/pet |
| 47.12 + 47.11 + 47.13 Minimercados/supermercados | 84 | 340 | mercado |
| 47.23 Bebidas | 44 | 101 | distribuidoras (alcohol desactivado) |
| 47.29 Alimentos en general/especializados | 53 | 228 | mercado |
| 47.21 Panadería, dulces | 40 | 232 | alimentação |
| 47.52 Telefonía | 6 | 29 | eletrônicos |
| 47.72 Cosméticos | 7 | 25 | beleza |
| 47.71 Farmacias | 32 | 189 | **desactivada** |
| 46.35 Mayorista de bebidas | 4 | 5 | distribuidoras |
| 56.11 Restaurantes y bares | 413 | n/d (X) | restaurantes |
| 96.02 Peluquerías y belleza | 28 | 98 | servicos_pessoais |
| 93.13 Gimnasios | 15 | 86 | servicos_pessoais |
| 96.01 Lavanderías | 13 | 44 | servicos_pessoais |
| 55 Alojamiento (referencia turismo) | 489 | 4.029 | ya es turismo |

### 7.2 Estimación del universo direccionable

| Segmento | Base CEMPRE 2024 | Ajuste | Rango de puntos de venta con vitrina |
| --- | --- | --- | --- |
| Piloto (moda, esportes, presentes: 47.81/82/83/74/63/89) | 229 empresas | 70–90 % con tienda abierta al público (algunas son oficinas, venta online o domicilio) + MEI sin empleados no cubiertos por CEMPRE (+15–40 %, **hipótesis**) | **185–290** |
| Comercio E2 (mercado, bebidas, alimentos, panadería, telefonía, cosméticos) | 234 | 75–90 % | 175–210 (+MEI) |
| Servicios personales E2 | 56 | 60–80 % (muchos MEI en domicilio) | 35–45 (+MEI, aquí el efecto MEI es el mayor) |
| Restaurantes | 413 | ya entran por turismo | — |
| **Total comercio direccionable (sin restaurantes ni restringidos)** | 519 | | **≈ 400–650** |

Bases y límites: CEMPRE cuenta empresas con actividad declarada (filtra CNPJ inactivos) por CNAE **principal** (una
tienda de surf registrada como 47.81 cuenta como vestuario). La cobertura de MEI sin empleados en CEMPRE no quedó
confirmada (**NO VERIFICADO**; IBGE publica estadísticas experimentales de MEI aparte:
https://www.ibge.gov.br/estatisticas/multidominio/empreendedorismo/38014-estatisticas-dos-cadastros-de-microempreendedores-individuais.html).
El número de MEI del municipio **no se obtuvo** (Portal do Empreendedor / DataSebrae no devolvieron el corte municipal).
**No hay dato oficial por barrio**: la distribución por zonas (Rua das Pedras, Centro, Orla Bardot, Porto da Barra,
Manguinhos, Geribá, Rasa) sale solo del método de §7.3. Hipótesis a validar: Centro + Rua das Pedras + Orla Bardot
concentran 35–50 % de moda, beachwear y souvenirs (**NO VERIFICADO**).

Demanda: residentes 40.006; turistas ~1–1,5 millones/año según prensa que cita al Ministerio de Turismo (cifras
divergentes, **NO VERIFICADO**: https://www.uai.com.br/?p=10508, https://www.mercadoeeventos.com.br/?p=601793);
**91 escalas de cruceros y >300 mil pasajeros previstos** en 2025/26 según la Secretaría Municipal de Turismo
(previsión, citada por https://diariodorio.com/buzios-deve-receber-91-cruzeiros-e-300-mil-visitantes-durante-a-temporada-2025-2026/,
**NO VERIFICADO** en fuente municipal). El crucerista (pocas horas en tierra, recorrido a pie por el Centro) es un
público natural para «comprar antes de desembarcar y retirar».

### 7.3 Método de conteo y validación de campo

1. **CNPJ abiertos de Receita Federal** (conjunto oficial: https://dados.gov.br/dados/conjuntos-dados/cadastro-nacional-da-pessoa-juridica---cnpj;
   descarga actual en https://arquivos.receitafederal.gov.br/index.php/s/YggdBLfdninEJX9 — respondió 200, contenido no
   inspeccionado). **No descargar el volcado completo**: procesar en flujo solo los `Estabelecimentos*.zip` (descomprimir
   a stdout y filtrar con `awk`/DuckDB sin guardar), más `Municipios.zip` y `Simples.zip`. El código de municipio del
   volcado es el **de la Receita (tabla SIAFI/TOM del propio volcado), no el 3300233 del IBGE**: tomarlo de
   `Municipios`. Filtros: situación cadastral `02` (activa), municipio, CNAE principal **o secundaria** en la lista de
   §3.4; marcar MEI con `Simples.opcao_mei = 'S'`. Hacerlo en el laboratorio, nunca en el proyecto remoto.
2. **Depurar**: CEP y barrio → zona; descartar direcciones con complemento «casa/apto/lote» sin número comercial,
   direcciones con >5 CNPJ (contador/coworking), CNPJ abiertos hace < 3 meses sin presencia en mapas.
3. **Cruce digital**: presencia en Google Maps con horario y fotos, Instagram activo en los últimos 60 días.
4. **Campo** (2 personas × 3 días, zonas piloto; ~48 h): por vitrina, ficha con abierto/cerrado, categoría real,
   horario, temporada (abre todo el año o solo verano), Instagram, acepta Pix, emite NFC-e, interés 1–5, disposición a
   comisión 5/8/10 %, precio habitual de 3 artículos (base para auditar §4). Fotos solo de fachada, sin personas.
5. **Prefeitura**: pedir por LAI (e-SIC) la lista de alvarás de funcionamiento por CNAE y barrio (no se encontró
   publicada, **NO VERIFICADO**). Contactar ACIB/Sebrae RJ para convocatoria.
6. Resultado: cuadro por zona × categoría con «registrados → activos → con vitrina → interesados», que sustituye los
   rangos de §7.2.

---

## 8. Etapas

### Etapa 0 — Lanzamiento turístico (nada de Flow Shopping)

Ninguna migración, tabla, bandera ni pantalla de comercio en el RC 1.0. Solo trabajo que no toca la app: decisiones
§10 (≈ 2 h de CEO), preguntas añadidas a `docs/legal/expediente-pendientes-juridicos.md` (4 h) y conteo de §7.3
(≈ 60 h de operaciones, opcional). **Requisitos para empezar la Etapa 1**: lanzamiento turístico estable, MFB 30–33
aplicadas, pasarela con split contratada.

### Etapa 1 — Piloto (moda, beachwear, accesorios, gafas de sol, surf/SUP/beach tennis, souvenirs; Centro + Rua das Pedras + Orla Bardot; 15–30 comercios)

| # | Entregable | h |
| --- | --- | --- |
| E1.1 | Migración categorías: árbol, vertical, i18n, `category_rules`, RPC admin con auditoría, herencia de tasa padre en MFB | 14 |
| E1.2 | Migración productos: `kind`, `unit`, variantes, stock, historial de precios, lock y barrido por variante, campos de retirada/cambio | 24 |
| E1.3 | Cotización/retención/pago por variante, `pickup_until`, ventana de validación de productos, evento `delivered`, barrido `not_collected` | 20 |
| E1.4 | Regla de ahorro real (cálculo, rechazo, insignia calculada, congelación en cotización) | 12 |
| E1.5 | Vista previa de liquidación por variante + `preview_seen_at` | 4 |
| E1.6 | Libro: `available_on` de productos, causas `withdrawal`/`not_collected`/`out_of_stock`/`merchant_return` | 8 |
| E1.7 | App comercio: editor de producto (variantes, stock, `safety_buffer`, fotos reutilizadas, promoción con vista previa), botón «sin stock», validación por código | 32 |
| E1.8 | App cliente: tienda por categoría y zona, ficha con selector de variante y stock, checkout reutilizado, recibo con QR | 34 |
| E1.9 | Desistimiento (art. 49) en el pedido y reembolso automático antes de retirar | 8 |
| E1.10 | Consola: editor de categorías y reglas, cola de productos, `restricted_class` | 16 |
| E1.11 | KPIs de comercio (§9) | 8 |
| E1.12 | Textos: términos del comercio, ficha (Dec. 7.962), política de cambios, pt-BR/ES/EN | 6 (+ revisión externa) |
| E1.13 | Pruebas: concurrencia de stock (N compradores, última unidad), invariantes del libro, barridos, Jest, UI iOS en laboratorio, recorrido en iPhone real | 36 |
| E1.14 | Baja de cuenta y redacción ampliadas | 4 |
| | **Total desarrollo Etapa 1** | **≈ 226 h** (≈ 262 h con 15 % de margen) |
| | Operación del piloto: alta asistida de comercios, fotos, auditoría de precios (no desarrollo) | ≈ 60 |

Mínimo deliberado: un artículo por pedido, sin cupones, sin escáner de cámara (se escribe el código o se muestra el
QR para que el comercio lo lea con el código impreso), sin entrega a domicilio.

### Etapa 2 — Ampliación (tras 90 días de piloto con KPIs en verde)

| Entregable | h |
| --- | --- |
| Carrito multiartículo por comercio (`connectical_orders`, un cobro, cancelación parcial) | 40 |
| Escáner QR con cámara (dependencia nativa, `pod install`) | 16 |
| Cupones gratuitos con canje en tienda (§2.4-A) y facturación B2B por canje | 24 |
| Mercado/conveniencia: importación CSV de catálogo, catálogo grande, perecibles (con dictamen art. 49) | 24 |
| Servicios personales con franjas horarias (motor de servicios + slots) | 40 |
| Comida para llevar (tiempo de preparación, ventana corta) | 24 |
| Cupos de comercio en planes Premium/Elite y destacados por resultado | 20 |
| Chave NFC-e obligatoria + informe IBS/CBS por comercio (2027) | 12 |
| Electrónica y pet (sin medicamentos) con reglas de garantía | 8 |
| Pruebas | 30 |
| **Total Etapa 2** | **≈ 238 h** |

### Futuro

Entrega por terceros (integración con un operador logístico, sin flota propia) ≈ 60 h; sincronización de stock con
PDV/ERP ≈ 80 h; verificación de edad (KYC documental + comprobación en la entrega) para reactivar bebidas alcohólicas
≈ 40 h + dictamen; carrito multicomercio ≈ 40 h; fidelidad para residentes ≈ 40 h.

---

## 9. KPIs (desde el libro de MFB y eventos de SC)

| KPI | Definición | Meta del piloto (propuesta) |
| --- | --- | --- |
| Comercios activos | ≥ 1 venta entregada en 30 días / aprobados | ≥ 60 % |
| Catálogo vivo | productos con stock > 0 y foto aprobada | ≥ 15 por comercio |
| Ahorro real medio | media de `a` en pedidos con insignia | ≥ 8 % |
| GMV y *take rate* | Σ `T` entregados; `R` neto / GMV | según política |
| Conversión | vista de producto → pedido pagado | ≥ 2 % |
| Tasa de retirada | entregados / confirmados | ≥ 95 % |
| No retirados | `not_collected` / confirmados | ≤ 3 % |
| Cancelación por falta de stock | `out_of_stock` / confirmados, por comercio | ≤ 2 % (aviso al 5 %) |
| Desistimientos/devoluciones | `withdrawal` / entregados | medir (sin meta) |
| Doble venta | stock negativo o validación duplicada | **0** |
| Conciliación | descuadres libro ↔ pasarela | **0** |
| Tiempo hasta liquidación | entrega → payout | ≤ 10 días |
| Residentes vs turistas | % pedidos de usuarios con ≥ 3 meses de uso fuera de temporada | medir |
| Recompra | clientes con ≥ 2 pedidos en 60 días | ≥ 20 % |
| Planes | % comercios en Premium/Elite | ≥ 15 % a 90 días |
| Auditoría de precios | % de productos auditados con U correcto | ≥ 95 % |
| Reclamaciones | PROCON/Reclame Aqui por 1.000 pedidos | ≤ 1 |

---

## 10. Decisiones abiertas para el CEO

**A. Alcance**
1. Aprobar que Flow Shopping quede fuera del RC 1.0 y que la Etapa 1 empiece tras MFB 30–33 y la pasarela.
2. Zona y categorías del piloto (propuesta §8) y meta de 15–30 comercios.

**B. Dinero**
3. Modelo de comercio: **solo comisión** (`f = 0`, recomendado) o bilateral; rangos de comisión por padre (propuesta §5).
4. Procesamiento en comercio: 50/50 como turismo o 100 % comercio.
5. Quién asume lo no recuperable en `withdrawal` y `not_collected` (cliente no puede: el art. 49 obliga a devolver
   todo; opciones: comercio o plataforma) y retención de liquidación hasta entrega + 7 días.

**C. Ahorro real**
6. Umbral de la insignia (propuesta: 5 % y R$ 2,00) y adoptar la regla de 30 días como política propia.

**D. Planes y publicidad**
7. Precios de Premium/Elite y destacados por resultado (sin IAP) frente a cuota fija.
8. Cupones: solo gratuitos (recomendado); vales prepago descartados.

**E. Legal** (encargar): art. 49 en Click & Collect y perecibles; ICMS y solidaridad del marketplace en RJ; NFC-e del
MEI; IBS/CBS art. 22 para bienes; reactivación futura de alcohol.

---

## 11. Riesgos

| # | Riesgo | Prob. | Impacto | Mitigación |
| --- | --- | --- | --- | --- |
| 1 | Ampliar por accidente el lanzamiento turístico | Media | Alto | Etapa 0 sin nada; migraciones después de MFB; consultas turísticas filtran `kind='service'` con prueba de regresión |
| 2 | Stock desincronizado con la venta en mostrador → cancelaciones | Alta | Medio | `safety_buffer`, confirmación diaria, KPI por comercio, suspensión automática al 5 % |
| 3 | Descuentos ficticios / PROCON | Media | Alto | §4 en servidor, historial append-only, auditoría de campo |
| 4 | Costo del art. 49 (reembolso total incluido procesamiento) | Media | Medio | Liquidación tras entrega + 7 días; decisión B5; categorías piloto de bajo retorno |
| 5 | Responsabilidad IBS/CBS por comercios sin NFC-e (2027) | Alta con MEI | Medio–alto | Chave NFC-e obligatoria en 2027; filtrar comercios; contador |
| 6 | Productos restringidos colados (alcohol, vapes, medicamentos) | Media | Muy alto | Categorías bloqueadas, `restricted_class`, moderación previa, lista de términos, denuncias |
| 7 | Baja adopción: el comercio ya vende por Instagram/WhatsApp sin comisión | Alta | Alto | Comisión baja, plan gratuito, ventaja concreta (turista/crucerista que no conoce la tienda, cobro con split, QR) |
| 8 | Competencia (iFood, Mercado Livre, Instagram/WhatsApp) | Alta | Medio | Nicho local-turístico, retirada en minutos, contenido social propio |
| 9 | Rechazo en tiendas de apps por planes/destacados | Media | Medio | Venta fuera de la app, destacados por resultado (SC §7.2) |
| 10 | Acoplamiento con la política financiera (fila por categoría) | Cierta sin cambio | Medio | Herencia de la categoría padre (§3.3) |
| 11 | Estacionalidad: tiendas cerradas fuera de temporada | Alta | Medio | Campo registra temporada; foco en residentes en invierno; ocultar comercio en pausa |
| 12 | Estimaciones de mercado sesgadas (CNAE principal, MEI fuera de CEMPRE) | Media | Bajo | Validación de §7.3 antes de comprometer metas |
| 13 | Soporte operativo (no retirados, cambios, disputas) | Media | Medio | Flujos automáticos, incidencias existentes (`connectical_incidents`) |
| 14 | Custodia de fondos / BCB | Baja con split | Muy alto | VRB §4.3; sin vales prepago ni saldos |

---

## Fuentes (consultadas el 05-12-2026)

- IBGE SIDRA, CEMPRE tablas 9509 y 9418 (API oficial, VERIFICADO): https://apisidra.ibge.gov.br/values/t/9509/n6/3300233/v/706,367,707/p/all ;
  https://apisidra.ibge.gov.br/values/t/9418/n6/3300233/v/2585,707/p/2024/c12762/all ; metadatos
  https://servicodados.ibge.gov.br/api/v3/agregados/9418/metadados
- IBGE Cidades (403 al lector): https://www.ibge.gov.br/cidades-e-estados/rj/armacao-dos-buzios.html
- IBGE, estadísticas de MEI (experimentales): https://www.ibge.gov.br/estatisticas/multidominio/empreendedorismo/38014-estatisticas-dos-cadastros-de-microempreendedores-individuais.html
- Receita Federal, CNPJ abiertos: https://dados.gov.br/dados/conjuntos-dados/cadastro-nacional-da-pessoa-juridica---cnpj ;
  https://arquivos.receitafederal.gov.br/index.php/s/YggdBLfdninEJX9
- Decreto 7.962/2013 (VERIFICADO): https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/decreto/d7962.htm
- Lei 9.294/1996 art. 3º-A (VERIFICADO): https://www.planalto.gov.br/ccivil_03/leis/l9294.htm
- CDC, Lei 8.078/1990 (leído en VRB): https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm
- LC 214/2025 (leído en VRB): https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm
- Directiva (UE) 2019/2161 (no releída): https://eur-lex.europa.eu/eli/dir/2019/2161/oj
- Cruceros 2025/26 (prensa, NO VERIFICADO): https://diariodorio.com/buzios-deve-receber-91-cruzeiros-e-300-mil-visitantes-durante-a-temporada-2025-2026/
- Flujo turístico (prensa, NO VERIFICADO): https://www.uai.com.br/?p=10508 ; https://www.mercadoeeventos.com.br/?p=601793
- Bloqueadas/no obtenidas: cnpja.com (403), Portal do Empreendedor y DataSebrae (sin corte municipal), alvarás de la
  Prefeitura (no publicados), ECA art. 243, RDC ANVISA 44/2009 y 855/2024 (no leídas en esta sesión).
