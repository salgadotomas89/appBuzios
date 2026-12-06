# Marketplace turístico integral y ventaja comercial — estrategia y diseño

Búzios Flow · 05-12-2026 · rama `work/rc-1.0` · **solo diseño**: no cambia código, migraciones ni pruebas.

Trabajos paralelos que este documento **no duplica**, solo referencia:

- Motor financiero bilateral — [docs/finanzas/motor-financiero-bilateral.md](../finanzas/motor-financiero-bilateral.md)
  (cargo al turista, comisión al proveedor, reparto 50/50 del procesamiento, precio final con todos los cargos
  obligatorios, vista previa de liquidación del proveedor, subsidios, libro y KPIs financieros; migraciones 30–34).
- Viabilidad regulatoria en Brasil — `docs/finanzas/viabilidad-regulatoria-brasil.md` (en curso, aún no existe en
  la rama).
- Ecosistema de social commerce — `docs/social-commerce/diseno-ecosistema.md` (en curso; la carpeta está vacía).

Numeración: las migraciones propuestas aquí van **después** de las del motor financiero (30–34). Se citan como
M-A, M-B… hasta fijar el número al implementar.

---

## 1. Auditoría: requisito → existente → decisión → esfuerzo

Leyenda: **Reusar** (tal cual) · **Extender** (cambio acotado sobre lo existente) · **Nuevo**. Horas = desarrollo +
pruebas (Jest y SQL en Postgres local) + ensayo en el laboratorio; no incluyen revisión humana ni despliegue.

| # | Requisito CEO | Existente (archivos) | Decisión | h |
| --- | --- | --- | --- | --- |
| 1.1 | Categorías como datos administrables | `connectical_categories` (id, sort_order, active) y FK en ofertas, solicitudes, campañas y referencias de comisión — `supabase/migrations/202611160006_catalog_commerce.sql`. **Sin etiquetas, icono ni subcategorías en la base; sin RPC ni pantalla de alta/edición** (solo SQL). En el cliente la lista es fija: unión `PortalCategory` y `PORTAL_CATEGORIES` en `src/i18n/portalCopy.ts:20-37`, iconos en `CATEGORY_ICONS` (`src/data/catalog.ts`), etiquetas en `src/data/homeMock.ts:62-72` | Extender | ver 2.4 |
| 1.2 | Subcategorías | No existen (ni `parent_id` ni columna en ofertas) | Nuevo (M-A) | 20 |
| 1.3 | Home con categorías visibles + selector desplegable | Barras por categoría (`src/components/CategoryBars.tsx`), chips de categoría en `ExploreView` (`src/screens/FlowScreen.tsx` ~l. 950-1052), `buildCatalog` cuenta ofertas por categoría | Extender | 10 |
| 1.4 | Filtros específicos por categoría | `filterOffers` (`src/data/catalog.ts`): fecha (cupo real), personas (límites por reserva en `person`/`ticket`), favoritos. Nada por categoría; no hay atributos estructurados (piscina, desayuno, tipo de entrada…) | Extender (lanzamiento) / Nuevo (atributos) | 6 / 40 |
| 1.5 | Precios por categoría | `price_mode` night/person/ticket/group, `base_price_cents` **único por oferta** (`202611110001`), límites `min/max_quantity` (`202611140009`) | Reusar; **falta tarifa por fecha** (temporada) | 28 |
| 1.6 | Disponibilidad | `connectical_inventory` por oferta y fecha; estancias de 1–30 noches (`202611140001`); retenciones, barrido. **Sin horarios/salidas por día** ni noches mínimas | Reusar; salidas y noches mínimas en 2ª etapa | — |
| 1.7 | Fotos | `connectical_offer_media` + bucket privado y moderación (`202611150003`, `202611160003-05`), `OfferPhotoManager.tsx` | Reusar | 0 |
| 1.8 | Videos | **No hay subida de video.** Solo enlaces a publicaciones de Instagram/TikTok (`202611170003_offer_posts.sql`, `src/utils/social.ts`), abiertos con `Linking` (`OfferFeed.tsx`) | Reusar vía social commerce; video propio = Futura | 0 / 40+ |
| 1.9 | Calificaciones y reseñas | **No existen** (verificado: ninguna tabla, RPC ni componente) | Nuevo (2ª etapa) | 40 |
| 1.10 | Reservas por categoría | Cotización → retención → pago simulado → comprobante, igual para todas (`ReservationPortal.tsx`, `202611170001`) | Reusar | 0 |
| 2.1 | Promociones del proveedor | `connectical_offer_promotions`: % 1–90 por rango de fechas de servicio, sin solapes, auditadas (`202611160006`); aplicadas **noche a noche** desde la 29 (`202612050001_rc_hardening.sql` §2); gestor `PromotionManager.tsx`; precio tachado en catálogo (`withPromotionOn`) | Reusar (temporada) | 0 |
| 2.2 | Anticipada / última hora / exclusiva | No hay condiciones de antelación, disponibilidad ni marca | Extender la misma tabla (M-C) | 16 + 6 |
| 2.3 | Precio de referencia honesto | **Riesgo hoy:** el tachado usa `base_price_cents` actual sin historial; un proveedor puede subir el precio y "descontar" el mismo día, o tener una promoción de hasta 366 días | Nuevo (M-B) | 20 |
| 2.4 | Precio final con cargos obligatorios; liquidación antes de publicar; comisiones bilaterales | Motor financiero (§2, §3.6, §6.2 de su doc) | Referencia, no se duplica | 0 |
| 2.5 | Quién financia el descuento | Hoy siempre el proveedor (`202611160006`; `docs/politicas-comerciales.md` §3); subsidio de plataforma diseñado en el motor (§3.5 `connectical_fin_subsidy_programs`) | Reusar | 0 |
| 3 | Contenido propio ligado a servicios | Publicaciones/historias ligadas a `offer_id`, moderadas (`202611170003`, `PostManager.tsx`, `OfferFeed.tsx`) | Referencia al doc de social commerce | 0 |
| 4 | "Mi viaje a Búzios" | "Mi viaje" demo: `TripItem`, `priceTripItems` (`src/utils/journey.ts`) **solo con ofertas de ejemplo** (`FlowScreen.tsx:490` excluye las reales); `TravelerAgenda.tsx` + `src/utils/agenda.ts` agrupan reservas reales por día; recomendaciones `src/utils/recommendations.ts` | Futura (reusa agenda) | 60–80 |
| 5.1 | Conversión por categoría | `connectical_admin_kpis` (cotizaciones→confirmadas global, `202611150002`), `connectical_admin_category_kpis` (sin cotizaciones por categoría, `202611170004`), `connectical_provider_stats` por oferta (`202611170002`) | Extender | 6 |
| 5.2 | Búsquedas sin resultados, vistas, clics en publicaciones | **No existe ningún registro de eventos**; `matchesSearch` es local y el vacío solo muestra `noResults` (`FlowScreen.tsx:1052`) | Nuevo (M-D) | 14 |
| 5.3 | Reservas generadas por publicaciones | Sin atribución (el feed abre la oferta, pero la cotización no guarda el origen) | Nuevo (columna en la cotización) | 4 |
| 5.4 | Rentabilidad por proveedor, ingresos | Libro y KPIs del motor financiero (§8) | Referencia | 0 |
| 5.5 | Ingresos recurrentes | Suscripciones del social commerce (no existen aún) | Referencia | 0 |
| 5.6 | Clientes recurrentes, cancelaciones, ocupación, rendimiento de promociones | Datos presentes (`reservations`, `reservation_events`, `inventory`, `quotes.promotion_id`), sin informe | Extender | 12 |
| — | Búsqueda | `matchesSearch` sin acentos/mayúsculas sobre título, ubicación, descripción y categoría | Extender (subcategoría y sinónimos) | 3 |

Hallazgos de la auditoría que conviene corregir en cualquier caso:

- Las ofertas de ejemplo (`homeMock.ts`) traen `originalPrice` fijos (140, 200, 120, 430) sin respaldo: es justo el
  "de/por" que la norma prohíbe. Hoy solo aparecen en desarrollo (`DEMO_CATALOG_ENABLED = __DEV__`,
  `src/config/featureFlags.ts:14`, prueba `__tests__/releaseCatalog.test.tsx`). Mantenerlo así y no usarlas en
  capturas de tienda ni material comercial.
- Desde la 29, `quotes.promotion_id` guarda solo la promoción de la **primera noche con descuento**; el rendimiento por
  promoción de estancias con varias promociones es aproximado (ver §5).

---

## 2. Taxonomía de categorías

### 2.1 Principio

Siete categorías raíz **estables** (las de hoy, más `traslados` en 2ª etapa) que llevan comisión, referencia de
comisión, KPIs y política; las 15 del CEO se muestran como **subcategorías** administrables. Así no se duplican tasas
(`connectical_provider_category_rates`, `connectical_fin_policy_category_rates` del motor) ni KPIs, y el cliente
puede seguir con la unión fija de raíces mientras las subcategorías llegan como datos.

### 2.2 Mapeo de las 15 categorías

| Categoría CEO | Raíz | Subcategoría (id) | Modelo de precio / inventario | Encaje |
| --- | --- | --- | --- | --- |
| Posadas | `pousadas` → etiqueta "Hospedaje" | `posadas` | `night`, unidades = habitaciones por fecha | Directo |
| Hoteles | `pousadas` | `hoteles` | igual | Directo |
| Hostels | `pousadas` | `hostels` | `night`, unidades = **camas** (cantidad = camas) | Directo; aclarar en el editor que la unidad es la cama |
| Casas y departamentos vacacionales | `pousadas` | `casas` | `night`, `total_units = 1` | Funciona; **faltan noches mínimas** y capacidad por unidad (2ª etapa) |
| Paseos en barco | `barcos` | `paseos_barco` | `person`, unidades = plazas por fecha; privado = `group` | Directo; varias salidas al día = una oferta por salida hasta tener horarios |
| Fiestas en barco | `barcos` | `fiestas_barco` | `ticket`, plazas por fecha | Directo; +18 (ver 2.5) |
| Discotecas | `noche` | `discotecas` | `ticket` (pista) / `group` (camarote, mesa) | Directo; lotes 1/2/3 se aproximan con reserva anticipada (§3) |
| Servicios VIP | `experiencias` (etiqueta "Experiencias VIP") | `vip` | `group` / `person` | Directo |
| Restaurantes | `restaurantes` | `restaurantes` | Hoy exige pago: sirve para experiencias prepagadas (menú degustación, cena en barco). La reserva de mesa sin pago **no cabe** en el modelo | Decisión CEO (§7, D3); 2ª etapa |
| Buggys | `buggy` | `buggys` | `group` (por vehículo/día), unidades = vehículos | Directo |
| Excursiones | `actividades` | `excursiones` | `person` | Directo |
| Buceo | `actividades` | `buceo` | `person` | Directo |
| Actividades deportivas | `actividades` | `deportes` | `person` / `group` | Directo |
| Traslados | **nueva raíz `traslados`** | `traslado_privado`, `traslado_compartido` | Ver 2.3 | 2ª etapa |
| Ofertas exclusivas | **no es categoría** | — | Colección virtual "Ofertas Flow": ofertas con promoción vigente (y marca exclusiva cuando exista), en portada y en el desplegable | Una oferta no puede salir de su categoría real para estar aquí; si fuera categoría, la comisión y los KPIs de la oferta cambiarían al promocionarla |

### 2.3 Traslados: por qué necesita forma propia

Cabe parcialmente: una oferta = ruta + tipo de vehículo (p. ej. "GIG → Búzios, sedán hasta 3 personas"), `group`
(privado, unidades = vehículos por fecha) o `person` (compartido, unidades = plazas). Falta:

1. **Hora de recogida** y dirección/vuelo por reserva: dato personal nuevo (vuelo, dirección); requiere campo en la
   reserva visible solo para el proveedor de esa reserva y redacción en la cuenta borrada (`202612040001`).
2. **Capacidad** de pasajeros y equipaje por vehículo (hoy `max_quantity` cuenta vehículos, no personas).
3. **Salidas por horario** en compartidos (mismo problema que barcos con dos salidas).
4. **Habilitación** del transportista (registro turístico/transporte intermunicipal): pendiente del estudio
   regulatorio; **NO VERIFICADO** aquí.

Por eso va a 2ª etapa (≈30 h + revisión legal), no al lanzamiento.

### 2.4 Modelo de administración (migración M-A, mínima)

Sobre la tabla existente, sin tabla paralela:

```sql
alter table connectical_categories
  add column parent_id text references connectical_categories(id),   -- null = raíz
  add column labels jsonb not null default '{}',   -- {"es":..,"pt":..,"en":..}, validado (3 claves, ≤40 caracteres)
  add column icon text,                            -- nombre de la lista cerrada de Icon.tsx; desconocido → icono de la raíz
  add column home_visible boolean not null default false,
  add column filter_keys text[] not null default '{}';  -- 2ª etapa (ver 2.6); vacío en el lanzamiento
-- Un solo nivel: una subcategoría no puede tener hijos (trigger), y una raíz no se desactiva con hijos activos.
alter table connectical_offers add column subcategory text references connectical_categories(id);
-- Trigger: subcategory null o con parent_id = offers.category.
```

- RPC públicas: `connectical_list_categories()` (activas, con etiquetas, orden, icono y conteo de ofertas visibles).
- RPC de administración (auditadas como el resto): `connectical_admin_save_category(id, parent_id, labels, icon,
  sort_order, active, home_visible)`. **Crear raíces** sigue siendo por migración: cada raíz arrastra comisión,
  referencia y política financiera, y el cliente tipa las raíces.
- `connectical_provider_upsert_offer` acepta `p_subcategory` (firma nueva; la vieja queda como envoltorio con null).
- Semilla: las subcategorías de 2.2 para `pousadas`, `barcos`, `noche`, `experiencias`, `buggy`, `actividades`.
- Cliente: el desplegable y los chips leen subcategorías del servidor; las raíces siguen en `PORTAL_CATEGORIES` (cambio
  de raíz = versión de la app, aceptable). Búsqueda: añadir etiqueta de subcategoría y sinónimos fijos
  (`hostel/albergue`, `balada/discoteca/boate`, `festa/fiesta`, `transfer/traslado`) al texto de `matchesSearch`.

Esfuerzo: migración + pruebas SQL 10 h, editor del proveedor y catálogo 6 h, desplegable 10 h (fila 1.3), pantalla de
administración de subcategorías 16 h (2ª etapa: en el lanzamiento la semilla y los cambios van por SQL auditado, como
hoy los roles de administración).

### 2.5 Edad mínima (noche y fiestas en barco)

`connectical_offers.min_age smallint null` (0–21), editable por el proveedor, mostrado en la ficha ("+18, documento
en la entrada") y confirmado por el turista antes de retener. Sin verificación documental en la app. Esencial para
vender noche con seguridad; 6 h. La obligación exacta (ECA, venta de alcohol) → estudio regulatorio, **NO VERIFICADO**.

### 2.6 Filtros por categoría

| Ámbito | Lanzamiento (sin atributos nuevos) | 2ª etapa (atributos) |
| --- | --- | --- |
| Todas | Fecha con cupo, personas, subcategoría, precio máximo (precio final), "Con Oferta Flow", favoritos | — |
| Hospedaje | Noches (check-in + noches), habitaciones/camas | Huéspedes por unidad, desayuno, piscina, vista al mar, mascotas, barrio estructurado |
| Barcos | Tipo (subcategoría) | Duración, bebidas incluidas, punto de salida, horario |
| Noche | Tipo de entrada (subcategoría o `price_mode`), +18 | Estilo musical, horario |
| Traslados | — | Origen/destino, pasajeros, equipaje |

2ª etapa: `connectical_offers.attributes jsonb` validado contra un catálogo cerrado de claves por raíz
(`connectical_category_attributes(category, key, type, labels, options)`), `filter_keys` en la categoría decide qué
atributos se muestran como filtro. ≈40 h. No se hace antes porque obliga a recargar todas las ofertas y el
lanzamiento tendrá pocas por categoría.

---

## 3. Oferta Flow (promociones y precio honesto)

### 3.1 Base normativa

| Norma | Qué exige (texto verificado en planalto.gov.br el 05-12-2026) | Consecuencia de diseño |
| --- | --- | --- |
| CDC, Lei 8.078/1990, art. 6 III, art. 31 y art. 37 §1 y §3 — https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm | Información clara y precisa sobre el precio; es engañosa la publicidad "inteira ou parcialmente falsa" o que por omisión induzca a error sobre el precio | Un precio "de" que nunca se practicó es publicidad engañosa; omitir cargos obligatorios también |
| Decreto 5.903/2006 (reglamenta la Lei 10.962/2004), arts. 2, 3 y 9 — https://www.planalto.gov.br/ccivil_03/_ato2004-2006/2006/decreto/d5903.htm | Precio con "clareza, precisão, ostensividade"; **total à vista** discriminado; en cuotas, total financiado, número y valor de cuotas, intereses y cargos; prohíbe informar solo cuotas y "atribuir preços distintos para o mesmo item" | Mostrar el total à vista con todo incluido; cuotas con su total (lo resuelve la tabla por método del motor financiero). El decreto **no regula el "preço anterior"** expresamente: la regla de referencia sale del art. 37 CDC |
| Decreto 7.962/2013 (comercio electrónico), art. 2 IV y VI, art. 4 I — https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/decreto/d7962.htm | Discriminar en el precio cualquier gasto adicional; informar restricciones de la oferta; resumen del contrato antes de contratar | Condiciones de la promoción (fechas, antelación, cupo) visibles antes de cotizar |
| Orientación PROCON / Senacon sobre "preço de referência" (Black Friday) | **NO VERIFICADO**: se cita habitualmente que los PROCON piden poder acreditar el precio anterior con historial. No se encontró en esta sesión una URL oficial | Guardar historial de precios como prueba (M-B) |
| Directiva UE 2019/2161 (art. 6 bis: precio más bajo de los 30 días previos) — https://eur-lex.europa.eu/eli/dir/2019/2161/oj | Referencia comparada, **no aplica en Brasil**; URL no comprobada en esta sesión | Se toma 30 días como estándar prudente |

Validación jurídica de la regla final: estudio regulatorio / expediente `docs/legal/expediente-pendientes-juridicos.md`.

### 3.2 Tipos de promoción sobre el motor existente

Una sola tabla (`connectical_offer_promotions`) con condiciones opcionales; la cotización (noche a noche desde la 29)
evalúa las condiciones y congela el resultado. Migración M-C:

| Tipo CEO | Modelo | Columnas nuevas | Evaluación en `create_quote` |
| --- | --- | --- | --- |
| Temporada | Rango de fechas de servicio (existe) | — | Igual que hoy |
| Reserva anticipada | Rango + antelación mínima | `min_lead_days smallint null` (1–365) | `service_date − hoy_búzios ≥ min_lead_days` (por noche: antelación de la noche de entrada) |
| Última hora por disponibilidad | Rango + antelación máxima + umbral de cupo | `max_lead_days smallint null` (0–14), `max_free_units int null` | `service_date − hoy ≤ max_lead_days` **y** cupo libre de esa noche ≤ umbral (leído bajo el bloqueo de oferta que ya toma la cotización) |
| Exclusiva | Marca sobre cualquiera de las anteriores | `exclusive boolean default false`, `exclusive_declared_at` | No cambia el cálculo; el proveedor declara (casilla auditada) que esa tarifa no se ofrece más barata en otros canales para esas fechas. Es su declaración, **no una cláusula de paridad impuesta** (riesgo de competencia, **NO VERIFICADO**) |

Reglas:

- **Sin acumulación**: una promoción por noche. Lanzamiento: se mantiene el "sin solapes" actual (simple, ya probado).
  2ª etapa: permitir solapes entre tipos y aplicar **la mayor** por noche, con desempate determinista; exige guardar
  promoción por noche en la cotización (hoy solo la primera), que conviene coordinar con la tabla de opciones de pago
  del motor (migración 31).
- El turista ve las condiciones antes de cotizar ("Reservando con 30 días o más", "Últimas plazas, hasta 3 días antes").
- La cotización vigente 15 min protege al turista si la condición cambia (cupo) durante el pago.

### 3.3 Precio de referencia honesto (migración M-B)

**Definición de "tarifa habitual"** de una noche/fecha: el precio de lista (tarifa por fecha si existe, si no
`base_price_cents`) de **esa misma oferta** (mismo producto, misma modalidad y unidad) que estuvo publicada, con cupo
reservable y **sin promoción activa**, durante **al menos 30 días consecutivos dentro de los 90 previos** al inicio de
visibilidad de la promoción. La referencia es el **precio más bajo** practicado en esos 30 días.

Consecuencias automáticas: no hay promociones perpetuas con tachado (hace falta un periodo limpio antes de cada una);
subir el precio para descontarlo no genera comparativa durante 30 días; ofertas nuevas venden con precio
promocional pero **sin tachado ni porcentaje** hasta acreditar historial.

Implementación:

1. `connectical_offer_price_history(offer_id, service_date null, price_cents, valid_from, valid_to, published,
   source)` — solo inserción, trigger sobre cambios de `base_price_cents`, de la tarifa por fecha y de `published`;
   el proveedor no la edita; retención ≥ 5 años (plazo de prueba ante reclamos, **a confirmar por jurídico**).
2. Al guardar una promoción el servidor calcula y congela `reference_status` (`eligible` | `not_established`) y
   `reference_price_cents` por rango; mientras la promoción esté activa **se bloquea subir el precio** de las fechas
   cubiertas (`price_locked_by_promotion`).
3. El catálogo y la ficha solo muestran "Antes R$ X · Ahora R$ Y (−Z %)" si `eligible`; si no, "Tarifa
   promocional" con el precio final, sin comparación.
4. Comparación **sobre la misma base que el precio final**: ambos importes con cargo al turista y procesamiento de la
   opción de referencia (Pix/à vista), calculados por el motor financiero; el porcentaje se calcula sobre esos
   totales y se redondea hacia abajo. Nunca comparar un "antes" sin cargos con un "ahora" con cargos ni viceversa.
5. Ahorro mostrado en la confirmación = referencia − pagado, solo si `eligible` (base del KPI de §5).

### 3.4 Tarifa por fecha (temporada alta) — por qué es esencial

Con un solo `base_price_cents`, una pousada que cobra el doble en Réveillon/Carnaval tiene dos salidas, ambas malas:
precio alto todo el año con "descuento" permanente (el "de/por" falso que 3.3 bloquea) o precio bajo y perder la
temporada. Propuesta: `connectical_inventory.price_cents int null` (override por fecha; null = precio base), editada
con el mismo editor de rangos de cupo del portal, sumada noche a noche en la cotización (la 29 ya itera por noche) y
"desde R$ X" en el catálogo. **Debe entrar dentro de `connectical_fin_compute`/`create_quote` de la migración 31 del
motor** como la `L` (precio de lista) para no reescribir la cotización dos veces. ≈28 h.

### 3.5 Precio final, liquidación y financiación

- Orden de cálculo: lista `L` → descuento `D` → base `B` → cargo turista, comisión y procesamiento según el motor
  (§2.2 de su doc). Ni la comisión ni el cargo se calculan sobre el precio "antes".
- **Por defecto financia el proveedor** (hoy). La plataforma puede subsidiar con un programa de subsidio que solo fija
  la administración (`subsidy_program_id`, motor §3.5); el turista ve un único descuento.
- El editor de promociones muestra, antes de guardar, la vista previa de liquidación con descuento ("Recibes R$ …"),
  `connectical_provider_preview_settlement` del motor §6.2, más el estado de referencia ("Se mostrará con precio
  tachado" / "Se mostrará como tarifa promocional, sin comparación, hasta el dd/mm").
- Tope de descuento: hoy 90 %; la decisión de bajarlo sigue abierta en `docs/politicas-comerciales.md` §3.

---

## 4. "Mi viaje a Búzios" (futura)

Objetivo: un organizador que combine hospedaje, actividades, comida, fiestas y traslados en una línea de tiempo, sin
cambiar la naturaleza independiente de cada reserva.

Reutiliza:

- `TravelerAgenda.tsx` + `buildAgenda` (`src/utils/agenda.ts`): reservas reales agrupadas por día, cada noche de una
  estancia, comprobante. Es la columna vertebral.
- `TripItem`/`priceTripItems` (`src/utils/journey.ts`) y la pantalla "Mi viaje" del demo: patrón de lista editable.
- `recommendOffers`: sugerencias por hueco ("noche libre el sábado → Noche").

Diseño:

1. **Viaje** = fechas de llegada/salida + elementos. Elemento = reserva real (`reservation_id`) o **idea** (oferta +
   fecha, sin cupo ni precio garantizado). Primera versión local en el dispositivo (como favoritos y el demo: sin
   datos personales en el servidor); sincronización con cuenta, después.
2. Cada idea se reserva **por separado** con el flujo actual (cotización → retención → pago → comprobante por
   proveedor). Si el turista elige varias, son N cotizaciones y N cobros, presentados como tales ("3 pagos
   independientes a 3 prestadores").
3. **Prohibido** en este diseño: carrito con cobro único, retención conjunta "todo o nada", o descuento de paquete.
   Un cobro agrupado convierte a Búzios Flow en vendedor del conjunto (paquete turístico, responsabilidad solidaria
   ampliada, posible exigencia de agencia/instituição de pagamento) y requiere certificación financiera específica:
   decisión regulatoria aparte (estudio en curso).
4. Alertas útiles sin cobro: solapes de horario, traslado sin reserva el día de llegada, hueco sin plan.

Clasificación: Futura (60–80 h para versión local; más con sincronización). Requisito previo: horarios por oferta
(2ª etapa) para detectar solapes con sentido.

---

## 5. KPIs

Principios de privacidad (LGPD): agregados sin identificador de turista fuera de la base; consultas solo por RPC de
administración o del proveedor dueño; contadores diarios en lugar de eventos por persona; ningún dato de Instagram o
TikTok del turista; textos de búsqueda filtrados y con retención corta.

### 5.1 Registro que falta (migración M-D)

- `connectical_daily_counters(day, metric, category null, offer_id null, ref text null, count)` con `upsert` vía
  `connectical_track(metric, …)` (anónimo y autenticado), lista cerrada de métricas: `offer_view`, `post_click`,
  `search`, `search_empty`, `promo_view`. Sin usuario, sin IP, sin dispositivo. Límite de llamadas por sesión en el
  cliente y tope diario por métrica/oferta en el servidor contra inflado.
- `connectical_search_misses(day, query_norm, category, language, filters jsonb, count)`: **solo búsquedas sin
  resultados**, texto normalizado (`normalizeSearch`), ≤ 60 caracteres, descartado si contiene `@` o 5+ dígitos
  (teléfonos, documentos), registrado al enviar o tras 1,5 s sin escribir (no por tecla); retención 90 días.
- Atribución: `connectical_quotes.attribution_source text null` (`post:<id>`, `story:<id>`, `promo_rail`,
  `recommendation`, `search`) y `attribution_post_id uuid null`. La app la pasa al cotizar si la oferta se abrió desde
  ese origen en la misma sesión (último toque, caduca a las 24 h, en memoria). **Añadirla como parámetro opcional
  en la nueva firma de `create_quote` de la migración 31** para no cambiar la firma otra vez.

### 5.2 Definiciones

| KPI | Fórmula | Fuente | Falta |
| --- | --- | --- | --- |
| Conversión por categoría | confirmadas / cotizaciones por raíz y subcategoría, en el periodo (hora de Búzios). Embudo ampliado: vistas → cotizaciones → confirmadas | `quotes`, `reservations`, categoría congelada del motor; vistas de M-D | Cotizaciones en `admin_category_kpis`; `offer_view` |
| Ahorro real del turista | Σ (referencia − pagado) de reservas cobradas no reembolsadas con `reference_status = eligible`; aparte, "descuento sin referencia" | `quotes.list_subtotal_cents/discount_cents` + M-B | M-B |
| Reservas generadas por publicaciones | confirmadas con `attribution_source` post/story; tasa = esas / `post_click` | M-D + atribución | Todo |
| Rentabilidad por proveedor | Ingreso neto de plataforma por proveedor = cargo + comisión − subsidios − procesamiento asumido − pérdidas | Libro del motor (§8.1) | Lo cubre el motor |
| Ingresos recurrentes | MRR de suscripciones de proveedores | Social commerce | Lo cubre ese diseño |
| Clientes recurrentes | % de turistas con reserva confirmada en el periodo que ya tenían otra confirmada antes (y no en la misma estancia: servicio separado > 14 días) | `reservations.traveler_user_id`, solo en el RPC de admin, devuelve recuentos | RPC; las cuentas borradas dejan de contar (aceptado) |
| Búsquedas sin resultados | `search_empty / search`; ranking de `query_norm` y categorías sin oferta | M-D | Todo |
| Disponibilidad | Ocupación = Σ `sold_units` / Σ `total_units` por fecha y categoría; días publicados sin cupo; días sin inventario cargado en los próximos 30 | `connectical_inventory` | RPC |
| Cancelaciones | canceladas tras confirmar / confirmadas, por actor (turista, proveedor, admin) y antelación; vencidas sin pago aparte | `reservation_events` (`reservation_cancelled`, actor) | RPC |
| Rendimiento de promociones | por promoción: cotizaciones, confirmadas, unidades, descuento concedido, financiado por (proveedor/subsidio), conversión durante vs. 30 días previos sin promoción (descriptivo, no causal) | `quotes.promotion_id` (+ por noche en 2ª etapa), `promo_view` | Promoción por noche para estancias mixtas |

---

## 6. Clasificación de cada propuesta

Criterio del lanzamiento: vender **hospedaje + barcos + noche** con seguridad y precios honestos; todo lo demás espera.

| Propuesta | Etapa | Motivo | h |
| --- | --- | --- | --- |
| M-A: subcategorías como datos (semilla, lectura pública, oferta con subcategoría, chips, búsqueda con sinónimos) | **Esencial** | Posadas/Hoteles/Hostels y Paseo/Fiesta son cómo busca el turista; coste bajo y evita reclasificar ofertas después | 19 |
| Home con categorías + desplegable (raíces y subcategorías con conteo, oculta vacías, "Ofertas Flow") | **Esencial** | Requisito visible del CEO; reutiliza `buildCatalog` | 10 |
| Filtros comunes (subcategoría, precio máximo final, "Con Oferta Flow") | **Esencial** | Sin atributos nuevos | 6 |
| Tarifa por fecha (dentro de la migración 31 del motor) | **Esencial** | Sin ella la temporada alta empuja al "de/por" falso en hospedaje | 28 |
| M-B: historial de precios, referencia acreditada (30 de 90 días), bloqueo de subida, tachado solo si `eligible` | **Esencial** | Riesgo CDC art. 37 con el tachado actual | 20 |
| Comparación sobre totales con cargos (catálogo/ficha) | **Esencial** | Coherencia con el precio final del motor | 4 |
| Colección "Ofertas Flow" (promociones vigentes) | **Esencial** | Ventaja comercial con el motor que ya existe | 6 |
| `min_age` (+18) en noche y fiestas en barco | **Esencial** | Vender noche con seguridad | 6 |
| M-D: contadores diarios + búsquedas sin resultados | **Esencial** | Los datos no se recuperan después; barato | 14 |
| Atribución en la cotización (parámetro opcional en la 31) | **Esencial** | 4 h ahora frente a otro cambio de firma luego | 4 |
| Cotizaciones y cancelaciones por categoría en los KPIs (dentro de la 33 del motor) | **Esencial** | Medir el lanzamiento por categoría | 6 |
| Verificar que ninguna oferta de ejemplo con `originalPrice` llega a release/material comercial | **Esencial** | Ya está apagado; solo control | 1 |
| Reserva anticipada y última hora (M-C) | Segunda | Útiles pero no necesarias para vender; requieren historial de demanda | 16 |
| Marca "Exclusiva" con declaración del proveedor | Segunda | Es una afirmación de hecho; requiere validación jurídica | 6 |
| Solapes entre tipos con "la mayor gana" y promoción por noche en la cotización | Segunda | Depende de M-C | 12 |
| Pantalla de administración de categorías/subcategorías | Segunda | En el lanzamiento basta SQL auditado | 16 |
| Atributos y filtros por categoría (`attributes`, catálogo de claves) | Segunda | Pocas ofertas al inicio | 40 |
| Reseñas verificadas (solo con check-in, una por reserva, moderación, respuesta del proveedor, sin ocultar negativas) | Segunda | Necesita volumen; lanzar sin calificaciones inventadas | 40 |
| Traslados (raíz, recogida, capacidad, horarios) | Segunda | Forma nueva + dato personal + habilitación | 30 |
| Restaurantes con reserva sin pago (si el CEO lo decide) | Segunda | Fuera del modelo de cobro actual | 20 |
| Noches mínimas y capacidad (casas) | Segunda | Casas no es núcleo del lanzamiento | 8 |
| Horarios/salidas por día (barcos, compartidos) | Segunda | Hoy: una oferta por salida | 30 |
| Informes: rendimiento de promociones, clientes recurrentes, ocupación, reservas por publicación | Segunda | Datos ya registrados desde el lanzamiento | 20 |
| "Mi viaje a Búzios" (local, reservas independientes) | Futura | Requisito del CEO como extensión | 70 |
| Video propio (subida, transcodificación, moderación) | Futura | Coste y moderación; los videos llegan por social commerce | 40 |
| Recomendaciones personalizadas, mapa incrustado | Futura | Las reglas actuales bastan | — |
| Cobro agrupado de viaje | **No planificado** | Requiere certificación financiera específica | — |

---

## 7. Decisiones abiertas del CEO

**Catálogo**

- D1. Aprobar raíces estables + subcategorías (§2.2), "Ofertas exclusivas" como colección y no como categoría, y
  Traslados como raíz nueva en 2ª etapa.
- D2. Etiqueta pública de la raíz `pousadas` ("Hospedaje") y de `experiencias` ("Experiencias VIP").
- D3. Restaurantes: ¿solo experiencias prepagadas o también reserva de mesa sin pago (2ª etapa)?

**Precio y promociones**

- D4. Regla de referencia: 30 días limpios dentro de 90, referencia = precio más bajo, y "tarifa promocional" sin
  tachado para ofertas nuevas.
- D5. Tarifa por fecha en el lanzamiento (+28 h, recomendado) o lanzar con precio único y sin descuentos de
  temporada.
- D6. ¿Se usa la palabra "Exclusiva" en el lanzamiento? Recomendado: no hasta tener la declaración del proveedor y
  visto bueno jurídico; el lanzamiento usa "Oferta Flow".

**Datos**

- D7. Retención de 90 días para búsquedas sin resultados y contadores anónimos (sin usuario) como única analítica del
  lanzamiento.

(La financiación de descuentos y los subsidios ya están en el motor financiero; el tope de descuento, en
`docs/politicas-comerciales.md` §3.)

---

## 8. Esfuerzo por etapa

| Etapa | Contenido | Horas |
| --- | --- | --- |
| **Esencial para el lanzamiento** | Subcategorías, desplegable, filtros comunes, tarifa por fecha, referencia honesta, comparación con cargos, Ofertas Flow, +18, contadores y búsquedas sin resultados, atribución, KPIs por categoría, control demo | **≈124 h** (de ellas ≈38 h dentro de las migraciones 31 y 33 del motor financiero; deben planificarse juntas) |
| Segunda etapa | Anticipada/última hora, Exclusiva, solapes, admin de categorías, atributos/filtros, reseñas, traslados, restaurantes, noches mínimas, horarios, informes | **≈238 h** |
| Futura | Mi viaje a Búzios, video propio | **≈110 h** |

Las horas excluyen el motor financiero, el social commerce y el estudio regulatorio, y suponen el flujo actual de
pruebas (Jest, Postgres local, laboratorio InsForge), rollback en `docs/rollback/` y procedimiento de producción por
migración.
