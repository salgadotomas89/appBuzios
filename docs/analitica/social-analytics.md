# Social analytics y rendimiento comercial — diseño

Búzios Flow · 05-12-2026 · rama `work/rc-1.0` · **solo diseño**: no cambia código, migraciones ni pruebas; no se
consultó el proyecto remoto de InsForge.

Este documento **no duplica**; referencia:

- **SC** — `docs/social-commerce/diseno-ecosistema.md` (planes, feed vertical, publicaciones ligadas a servicios,
  patrocinio, `connectical_content_events` §4.1, `connectical_track_content_event` §4.3, entregable M12).
- **MI** — `docs/estrategia/marketplace-integral.md` (KPIs §5.2, contadores diarios M-D §5.1, búsquedas sin
  resultados, atribución en la cotización §5.1).
- **MF** — `docs/finanzas/motor-financiero-bilateral.md` (fórmulas §2.2, libro §3.7, `provider_stats` v2 §8.2,
  KPIs §8.1, migraciones 30–34 §9).
- `docs/expansion/flow-shopping.md` **no existe** en la rama (verificado); nada que reutilizar.

**Unificación (decisión de este documento):** `connectical_content_events` de SC §4.1 y `connectical_daily_counters`
de MI §5.1 se sustituyen por **un único modelo de eventos** (§2). SC-M12 (14 h) y MI-M-D (14 h) quedan absorbidos
por E1–E2 de este documento; sus horas no se suman dos veces (§9). La tabla de búsquedas sin resultados de MI
(`connectical_search_misses`) se mantiene tal cual.

Migraciones: se citan como **A-1…A-3**; van después de las del motor financiero (30–34) y de las de SC/MI.

---

## 1. Auditoría de reutilización

Verificado leyendo el código el 05-12-2026.

| Componente | Estado real | Decisión | h |
| --- | --- | --- | --- |
| Publicaciones/historias `202611170003_offer_posts.sql` | Una oferta por publicación, moderación previa, 10 altas/día. **Sin contadores ni interacciones** | Reutilizar (objeto de las interacciones) | 0 |
| Feed `OfferFeed.tsx` | Tarjetas con «Ver oferta» y enlace externo por `Linking`. **No registra nada** | Extender: eventos de clic (lanzamiento); botones de interacción con el feed vertical de SC (etapa 2) | en E2 / S5 |
| Favoritos `src/lib/favoritesStorage.ts` + `FlowScreen.tsx:468-545` | **Solo locales** (AsyncStorage `@buzios-flow/favorites-v1`, ≤200 ids de **ofertas**, sin cuenta). La política de privacidad dice «no salen del dispositivo» (`docs/legal/politica-privacidad-es.md` l.34) | Lanzamiento: siguen locales + recuento anónimo de altas/bajas. Etapa 2: sincronizar con la cuenta al iniciar sesión y añadir guardado de publicaciones | 2 / 10 |
| Compartir | `Share.share` ya se usa para el comprobante (`ReservationPortal.tsx:171, 672`) | Reutilizar el patrón para compartir publicación/oferta | 4 |
| Seguir establecimiento, Me gusta | **No existen** (ninguna tabla, RPC ni componente) | Nuevo | 8 + 8 |
| `connectical_provider_stats` (`202611170002`) | Por oferta: cotizaciones, confirmadas, canceladas, importes, check-in. Sin vistas ni atribución. MF §8.2 lo reescribe en la 33 (drop + create) | Extender **dentro de la 33** con vistas, únicos, guardados y atribuidas (una sola recreación) | 8 |
| `ProviderStats.tsx` (portal del proveedor, `ReservationPortal.tsx:986`) | Carga a demanda, 30 días fijos, texto plano | Extender: tarjetas, comparación, por publicación, horarios | 24 |
| `connectical_admin_kpis` (`202611150002` l.474) | Global: cotizaciones→confirmadas, importes por estado | MF §8.1 lo reescribe sobre el libro; aquí solo se añade el embudo con vistas | en MI |
| `connectical_admin_category_kpis` (`202611170004`) | Confirmadas e importes por categoría, sin cotizaciones | MI §6 + MF 33 ya lo extienden; aquí, vistas por categoría | 2 |
| `AdminConsole.tsx` | Secciones fijas (`SECTIONS` l.45): `kpis` es texto plano; no hay panel social | Extender: secciones `social` e `integrity` | 16 + 6 |
| `connectical_admin_audit_log` | Toda acción de admin | Reutilizar para resoluciones de manipulación y cambios de umbrales | 0 |
| `connectical_campaigns` | Contenido editorial sin descuento | Reutilizar como «origen» de atribución `campaign` | 0 |
| Lápida de baja `202612040001` (27) redefinida en `202612050001` (29, §3) | Reasigna **toda** columna uuid de `public.*` a la lápida y comprueba al final que ninguna conserva el id (29-3d) | Extender: borrar antes interacciones sin base legal para conservarse (§2.6) | 4 |
| Limitador de `functions/offer-media.ts` (l.309) | `Map` en memoria **por instancia** de función: no es fiable con varias instancias ni tras reinicios | No reutilizar para analítica: límites en Postgres (§4) | — |
| Barridos programados (`202611140006_sweep_runs.sql`) | Patrón: función SQL idempotente, sin solapes, registro de ejecuciones, ejecutada por un rol de confianza | Reutilizar para el rollup diario y la retención | 0 |
| Notificaciones | **Bloqueadas** (verificado: `docs/matriz-estado-modulos.md` l.50 «BLOQUEADO, sin SMTP propio ni proveedor de push»; `[auth.smtp] enabled = false`; ninguna dependencia de push en `package.json`) | Nuevo (§7) | §7 |
| Identificador de instalación | **No existe** (sin `installId`/`deviceId` en `src/`) | Nuevo (§2.2) | en E2 |
| Política de privacidad y etiquetas de tienda | Declaran «no usa SDK de analítica ni rastreo»; `PrivacyInfo.xcprivacy` declara solo datos de funcionalidad | **Actualizar antes del primer evento** (§2.6) | 6 |

---

## 2. Modelo de datos

### 2.1 Decisión: eventos append-only + agregados diarios + tablas de estado

| Necesidad | Dónde vive | Motivo |
| --- | --- | --- |
| Vistas, clics, compartidos, búsquedas (alto volumen, anónimo) | `connectical_analytics_events` append-only, **particionada por mes**, retención corta | Deduplicar, detectar fraude y recalcular agregados si cambia una regla |
| Me gusta, guardados, seguimientos (estado actual por persona) | Tablas de estado con **clave primaria única** | «Un solo Me gusta activo por usuario y publicación» lo garantiza la base, no el cliente |
| Lo que ven proveedor y CEO | Agregados diarios/periodo | Lecturas baratas, sin datos por persona, y sobreviven a la purga de eventos |
| Reservas y ventas atribuidas | `connectical_quotes` (atribución) + libro `connectical_fin_ledger` (MF §3.7) | No se copian importes: una sola fuente de verdad financiera |

Contadores en la fila de la publicación (`likes_count`) **no**: generan contención y se desincronizan; el recuento se
lee de la tabla de estado (índice) o del agregado.

### 2.2 Únicos sin datos personales

1. **Identificador de instalación**: UUID v4 aleatorio generado al primer arranque en AsyncStorage (no Keychain: se
   pierde al desinstalar), **rotado cada 90 días** en el cliente. No deriva del hardware ni del IDFA/AAID.
2. El identificador **nunca se guarda**: llega en la petición y el servidor calcula tres claves truncadas a 64 bits:
   `k_day = sha256(sal_día ‖ install)`, `k_week` (sal de la semana ISO) y `k_month` (sal del mes), todo en hora de
   Búzios. Se usa `sha256()` nativo de Postgres (≥ 11); no depende de `pgcrypto` (disponibilidad en InsForge **NO
   VERIFICADA**).
3. Las sales viven en `connectical_analytics_salts(period_type, period_start, salt bytea)` sin grants; el rollup
   **borra cada sal 2 días después de cerrar su periodo**. Desde ese momento ni con la base completa se puede ligar
   un evento a una instalación ni eventos de periodos distintos entre sí.
4. Las vistas se cuentan **por instalación, nunca por usuario**, aunque haya sesión: si se usara `user_id`, quien
   tuviera la sal y la lista de usuarios podría reidentificar quién vio qué. Coste aceptado: una persona con dos
   dispositivos cuenta dos veces.
5. Colisiones a 64 bits con 10⁵ instalaciones/periodo: ~3·10⁻¹⁰, despreciable.

**Ventanas de deduplicación** (en la ingesta, por `k_day`):

| Evento | Se cuenta una vez por |
| --- | --- |
| `impression` (tarjeta ≥50 % visible) | publicación/oferta y 30 min |
| `post_view` (≥3 s visible ≥50 %) — la «visualización» | publicación y 30 min |
| `offer_view`, `profile_view` | objeto y 30 min |
| `product_click`, `book_click`, `share` | objeto y 10 s (dobles toques) |
| `favorite_add/remove` anónimo (local) | oferta y día, neto |

**Visualizaciones** = `post_view` deduplicados. **Alcance único** = `count(distinct k_*)` del periodo. Se muestran
siempre por separado y con su definición.

### 2.3 Tablas (migración A-1, lanzamiento)

```sql
connectical_analytics_events (               -- PARTITION BY RANGE (occurred_at), una partición por mes
  id bigint generated always as identity, occurred_at timestamptz not null default now(),
  day date not null,                         -- hora de Búzios
  kind text not null check (kind in ('impression','post_view','offer_view','profile_view','product_click',
        'book_click','share','favorite_add','favorite_remove','search','search_empty','promo_view',
        'notification_open','like_added','like_removed','save_added','save_removed','follow_added','follow_removed')),
  post_id uuid, offer_id uuid, provider_id uuid,  -- validados y completados por el servidor (provider/category)
  category text,                              -- congelada al ingerir
  source text check (source in ('feed','home','search','offer_detail','profile','promo_rail','campaign',
        'favorites','notification','other')),
  placement text not null default 'organic' check (placement in ('organic','sponsored')),
  k_day bigint, k_week bigint, k_month bigint,   -- null en eventos que escribe el servidor (likes…)
  app_language text check (app_language in ('es','pt','en')),
  excluded text                               -- null = válido; si no, regla que lo excluyó (§4)
);
-- Índices por partición: (post_id, day), (provider_id, day), (k_day, occurred_at). RLS activa y sin grants.

connectical_analytics_salts (period_type text, period_start date, salt bytea, primary key (period_type, period_start));
connectical_analytics_rate (bucket bigint, window_start timestamptz, hits int, primary key (bucket, window_start));
connectical_analytics_excluded_keys (day date, k_day bigint, provider_id uuid, reason text,   -- §4.3
  primary key (day, k_day, provider_id));
connectical_analytics_integrity_log (id bigint identity pk, detected_at timestamptz, rule text, severity text,
  provider_id uuid, post_id uuid, actor_user_id uuid null, key_hash bigint null, hits int, details jsonb,
  status text check (status in ('open','dismissed','actioned')), resolved_by uuid, resolved_at timestamptz);
connectical_analytics_rollup_runs (...)     -- mismo patrón que connectical_sweep_runs
```

Sin `user_id`, IP ni identificador de dispositivo en `connectical_analytics_events`.

### 2.4 Tablas de estado (migración A-2, etapa 2)

```sql
connectical_post_likes   (post_id uuid references connectical_offer_posts on delete cascade,
                          user_id uuid references auth.users, created_at timestamptz, primary key (post_id, user_id));
connectical_saved_items  (user_id uuid, target_type text check (target_type in ('offer','post')), target_id uuid,
                          created_at timestamptz, primary key (user_id, target_type, target_id));   -- tope 500/usuario
connectical_provider_follows (provider_id uuid references connectical_providers on delete cascade,
                          user_id uuid, created_at timestamptz, primary key (provider_id, user_id));
connectical_interaction_toggles (user_id uuid, target_type text, target_id uuid, day date, toggles smallint,
                          primary key (user_id, target_type, target_id, day));   -- antiabuso, 7 días
```

- «Dar/retirar» = insertar/borrar la fila; las RPC son **`set`, no `toggle`** (`p_liked boolean`): reintentos y
  dobles toques son idempotentes y no duplican.
- Cada cambio efectivo escribe además un evento `like_added/removed` (sin `user_id`, con `provider_id`/`post_id`)
  para «me gusta del periodo».
- Me gusta, guardar y seguir **exigen cuenta**. Sin cuenta, «Guardar» sigue funcionando en local y se fusiona al
  iniciar sesión (`connectical_sync_saved`); «Me gusta» y «Seguir» piden iniciar sesión.

### 2.5 Agregados (A-1 con lo del lanzamiento; A-2 añade columnas sociales)

```sql
connectical_analytics_daily_object (day, provider_id, post_id null, offer_id null, placement, source_group,
  impressions, views, uniq_day, product_clicks, book_clicks, shares, profile_views,
  likes_added, likes_removed, saves_added, saves_removed, favorites_net, excluded_events,
  primary key (day, provider_id, coalesce(post_id,…), coalesce(offer_id,…), placement, source_group));
connectical_analytics_daily_provider (day, provider_id, profile_views, uniq_profile, follows_added, follows_removed,
  offer_views, uniq_offer_viewers, followers_eod);
connectical_analytics_period_reach (period_type text check (period_type in ('week','month')), period_start,
  provider_id, post_id null, placement, uniq, primary key (...));      -- congelado al cerrar el periodo
connectical_analytics_hourly_provider (week_start, provider_id, weekday smallint, hour smallint, views, uniq);
connectical_analytics_daily_platform (day, category, active_installs, searches, searches_empty, offer_views,
  uniq_offer_viewers, post_views, interactions);                        -- sustituye a connectical_daily_counters de MI
```

Rollup (función SQL con el patrón de `connectical_sweep_runs`, ejecutada por la tarea programada de la
plataforma o pg_cron): cada hora recalcula «hoy» (upsert); a las 03:00 de Búzios cierra el día anterior; el lunes y
el día 1 congela `period_reach` y luego borra las sales vencidas; el día 5 elimina la partición de hace dos meses.

### 2.6 Retención, LGPD y baja de cuenta

| Dato | Retención | Base legal (LGPD) |
| --- | --- | --- |
| Eventos crudos | ≤ 40 días (se elimina la partición) | Interés legítimo (art. 7 IX, art. 10) con evaluación documentada; seudónimos de corta vida |
| Sales | Fin del periodo + 2 días | — (borrarlas anonimiza: art. 12) |
| Agregados | 25 meses (comparación interanual) | Datos anónimos: fuera del alcance de la LGPD (art. 12) |
| Me gusta / guardados / seguimientos | Mientras exista la cuenta o hasta que la persona los retire | Ejecución del servicio pedido (art. 7 V); su uso en totales del proveedor, interés legítimo |
| Registro de integridad | 180 días | Interés legítimo / prevención de fraude (art. 7 IX; art. 11 II g no aplica: sin datos sensibles) |
| Consentimientos de notificaciones | Mientras esté vigente + 5 años tras la revocación (prueba, art. 8 §2) — **plazo a validar por jurídico** | Consentimiento (art. 7 I) |

Minimización: sin IP, sin user_id en eventos, sin ubicación, sin texto libre (las búsquedas sin resultados siguen
las reglas de MI §5.1). Las sales se rotan por diseño, no por proceso manual.

**k-anonimato**: horarios, segmentos (idioma de la app, origen) y cualquier corte del panel del proveedor solo se
muestran si la celda tiene **≥ 10 únicos** en el periodo; si no, se agrupa (bloques de 4 h, «Otros») o se muestra
«Pocos datos». Los totales (vistas, me gusta, seguidores) se muestran siempre: no revelan a nadie. **Nunca** se
expone la lista de quién vio, dio me gusta, guardó o sigue, ni al proveedor ni en la consola (el CEO ve agregados;
el registro de integridad muestra la cuenta solo cuando es la autora de la manipulación).

**Baja de cuenta** (A-2 redefine `connectical_delete_my_account` con el cuerpo de la 29 completo, como hace la
propia 29): antes del bucle de la lápida, `delete` de `connectical_post_likes`, `connectical_saved_items`,
`connectical_provider_follows`, `connectical_interaction_toggles` y tokens/preferencias de notificación del usuario.
Si no se borran, el bucle los reasignaría a la lápida y quedarían «me gusta fantasma» contando. Si la cuenta es de
proveedor, se borran también los seguimientos **hacia** su negocio (cierra). El registro de integridad y los
consentimientos se dejan al bucle (pasan a la lápida: conservan la prueba sin la identidad). La comprobación 29-3d
sigue siendo la red de seguridad. Los agregados no se tocan (anónimos).

**Antes del primer evento (lanzamiento)**: actualizar la política ES/PT («Datos solo en el dispositivo» y «no usa
analítica» dejan de ser ciertos), las etiquetas de App Store («Product Interaction» y «Other Usage Data»: **no
vinculados** en el lanzamiento; en etapa 2 los me gusta/guardados/seguimientos son **vinculados**; sin «tracking»,
por lo que no hace falta ATT), `PrivacyInfo.xcprivacy` y la sección de seguridad de datos de Google Play.

---

## 3. Atribución

Coherente con MI §5.1: parámetros opcionales `p_attribution_source` y `p_attribution_post_id` en la **nueva firma de
`connectical_create_quote` de la migración 31** (MF §4.2). Aquí se fijan las reglas.

| Regla | Definición |
| --- | --- |
| Modelo | **Último toque dentro de la app**. Un toque = `product_click`/`book_click` desde una publicación, historia, perfil, campaña, carrusel de promociones, búsqueda o notificación |
| Ventana | **24 h** entre el toque y la **cotización**, valor en `connectical_settings.attribution_window_hours` (rango 1–168). El cliente guarda el último toque por oferta en memoria + AsyncStorage (sobrevive al cierre, caduca a las 24 h) |
| Objeto | `post`/`story` exige que la cotización sea **de la oferta de esa publicación**; `profile` y `notification` admiten cualquier oferta del mismo proveedor |
| Validación en servidor | Publicación aprobada, visible en el momento del toque y de la misma oferta/proveedor; si no, la atribución se anula (la cotización sigue) y se registra `attribution_rejected` en integridad |
| Patrocinado vs orgánico | `placement` lo **sella el servidor**: solo es `sponsored` si la publicación tenía patrocinio activo (`sponsored_from/until`, SC §4.2) y el toque llegó desde un espacio patrocinado del feed v2. El cliente no puede declarar patrocinio. Si el último toque fue patrocinado, la reserva es «atribuida patrocinada» |
| Qué cuenta | Reservas con fila `charge` en el libro (cobradas), **excluidas las simuladas**, por `posted_at` en hora de Búzios (MF §8.1, base `posted`) |
| Cancelación/reembolso | Descuenta: se usan los importes netos de reembolso que ya calcula `provider_stats` v2 (MF §8.2). Una reserva reembolsada al 100 % deja de contar como reserva atribuida en el periodo del reembolso |
| Autoatribución | Si quien cotiza es el dueño o el equipo del proveedor, la atribución se descarta |
| Una sola vez | Cada reserva tiene como mucho un origen; nunca se reparte entre varias publicaciones |

Métricas derivadas (todas descriptivas, **no causales**):

- **Reservas atribuidas** = confirmadas cobradas con origen, netas de reembolsos totales.
- **Ventas brutas atribuidas** = Σ `sales_cents` (V, MF §8.2) de esas reservas, neto de reembolsos.
- **Liquidación atribuida** = Σ `provider_cents` del libro de esas reservas (lo que el proveedor cobra).
- **Tasa de conversión de publicación** = reservas atribuidas / `product_click` únicos de la publicación.
- **Conversión del embudo** (proveedor y CEO): vistas únicas de oferta → cotizaciones → confirmadas.

---

## 4. Integridad y antifraude

### 4.1 Límites en el servidor (tabla `connectical_analytics_rate`, ventana deslizante por cubetas)

| Clave | Límite | Al superarlo |
| --- | --- | --- |
| Instalación (`k_day`) | 60 eventos/min, 2.000/día | Se descartan; regla `R1_burst` |
| IP (sha256 con sal diaria, nunca en claro) | 600 eventos/min | Se descartan; **holgado a propósito**: en Brasil es habitual el CGNAT móvil (muchas personas comparten IP) |
| Usuario: me gusta/guardar/seguir | 60 cambios/h, 300/día | Error `interaction_rate_limited` |
| Usuario × objeto | 6 cambios/día | Se aceptan sin contar más eventos; regla `R4_toggle_churn` |
| Lote | ≤ 25 eventos y ≤ 8 KB por petición | 413 |

La ingesta pasa por la función edge **`analytics-ingest`** (única puerta, como `offer-media` para fotos): lee la IP
de `x-forwarded-for` (**NO VERIFICADO** que InsForge entregue ahí la IP del cliente: probarlo en el laboratorio; si
no, el límite por IP queda desactivado y siguen los de instalación y usuario) y llama a
`connectical_system_ingest_events` con la clave de servicio. Los límites viven en Postgres, no en memoria (el
limitador de `offer-media` no sirve con varias instancias). La función debe pasar `npm run check:deno`.

### 4.2 Detección simple (en el rollup horario)

| Regla | Señal | Efecto |
| --- | --- | --- |
| R1 | Ráfagas por instalación o IP | Eventos excluidos |
| R2 | ≥ 5 cuentas creadas hace < 24 h dando me gusta/seguir al mismo proveedor en 24 h | Interacciones excluidas de los totales hasta revisión |
| R3 | Interacción del propio proveedor o su equipo (§4.3) | Excluida siempre, sin revisión |
| R4 | Me gusta/quitar repetido | Solo cuenta el estado final |
| R5 | `post_view` a ritmo imposible (> 1 cada 2 s sostenido) | Excluidos |
| R6 | Atribución inválida (§3) | Atribución anulada |

Los eventos excluidos **se conservan marcados** (`excluded`) hasta la purga, para poder revisar y revertir.

### 4.3 Auto-interacciones del proveedor

- Me gusta, guardar y seguir sobre lo propio: rechazados en la RPC (`own_content_interaction`) y el botón no se
  muestra en el contenido propio.
- Vistas propias: cuando una instalación envía eventos **con sesión** de dueño de proveedor o de admin, su `k_day`
  entra en `connectical_analytics_excluded_keys` para ese día y ese proveedor (admin: todos). Sus vistas de ese día
  no cuentan aunque luego cierre sesión. Lo que haga en un dispositivo sin sesión no es detectable (aceptado).

### 4.4 Registro para el CEO

Toda regla que dispara escribe en `connectical_analytics_integrity_log` (severidad, proveedor beneficiado,
recuento, clave seudónima; `actor_user_id` solo si la autora es una cuenta identificada). En la consola: cola con
«Descartar» / «Confirmar manipulación», auditadas. El proveedor ve solo «N interacciones no válidas excluidas este
periodo», sin detalle. Sanciones: fuera de alcance técnico (decisión CEO 6).

Futura: App Attest (iOS) y Play Integrity (Android), gratuitos, para firmar las peticiones del dispositivo.

---

## 5. API de servidor

Patrón de la casa: `security definer`, `search_path` fijo, `revoke all … from public, anon`, tablas sin grants, errores
con los SQLSTATE existentes y traducción ES/PT/EN.

| Función | Quién | Qué devuelve / hace |
| --- | --- | --- |
| Edge `analytics-ingest` → `connectical_system_ingest_events(p_install text, p_ip_hash bigint, p_user uuid, p_events jsonb)` | anon y autenticado (vía edge); SQL solo rol de servicio | Valida ids y lista cerrada, completa `provider_id`/`category`, calcula claves, deduplica, limita, sella `placement` y `excluded` |
| `connectical_set_post_like(p_post_id, p_liked)` | autenticado | Estado + recuento propio visible (decisión 2) |
| `connectical_set_saved(p_target_type, p_target_id, p_saved)`, `connectical_sync_saved(p_offer_ids uuid[])`, `connectical_list_my_saved()` | autenticado | Guardados; la sincronización fusiona los favoritos locales |
| `connectical_set_follow(p_provider_id, p_follow)`, `connectical_list_my_follows()` | autenticado | Seguimientos |
| `connectical_my_interaction_state(p_post_ids uuid[])` | autenticado | Qué publicaciones del lote le gustan / tiene guardadas (≤ 50 ids) |
| `connectical_provider_stats` v2 (MF 33) | proveedor | + `offer_views`, `uniq_offer_viewers`, `favorites_net`, `attributed_reservations`, `attributed_sales_cents` |
| `connectical_provider_social_summary(p_from, p_to, p_compare text check in ('previous','none'))` | proveedor | Tarjetas del §6.2 con el periodo anterior de igual duración |
| `connectical_provider_post_stats(p_from, p_to)` | proveedor | Por publicación: vistas, únicos, me gusta, guardados, compartidos, clics, reservas y ventas atribuidas, orgánico/patrocinado |
| `connectical_provider_activity_hours(p_weeks int)` | proveedor | Mapa día × hora con k ≥ 10 |
| `connectical_provider_plan_roi(p_month date)` | proveedor | Mensualidad pagada vs ventas y liquidación atribuidas |
| `connectical_admin_social_kpis(p_from, p_to)` | admin | §6.3 |
| `connectical_admin_list_integrity(p_status)`, `connectical_admin_resolve_integrity(p_id, p_status, p_note)` | admin | Cola de manipulación, auditada |
| `connectical_system_analytics_rollup()`, `connectical_system_analytics_retention()` | rol de servicio | Tareas programadas |

**El proveedor** solo obtiene agregados de su `provider_id` (resuelto por `auth.uid()`, nunca por parámetro), con el
filtro k-anónimo; nunca ids de turistas, claves ni eventos sueltos. **El CEO** ve agregados de toda la plataforma y el
registro de integridad; tampoco tiene listados de quién vio o dio me gusta.

---

## 6. Experiencia de uso

### 6.1 Turista (feed vertical de SC §5.1 y detalle de oferta)

- Fila de acciones en la tarjeta: **Me gusta** (corazón), **Guardar** (marcador), **Compartir**, y el botón
  principal **Reservar** (SC). En el detalle: Guardar (el favorito actual), Compartir y **Seguir** junto al nombre
  del establecimiento.
- Interfaz optimista con reversión si la RPC falla; cola local si no hay red. Sin cuenta, Me gusta/Seguir abren el
  inicio de sesión y completan la acción al volver.
- Contador público de me gusta: según decisión 2 (recomendado: no mostrarlo en la etapa 2).
- Compartir: `Share.share` con título, «desde R$ X» del motor y enlace a la tienda. El enlace profundo a la oferta
  es Futura (exige dominio y enlaces universales).
- Accesibilidad: objetivos ≥ 44 pt; `accessibilityRole="button"` con `accessibilityState={{ selected }}`; etiquetas
  «Me gusta, activado» / «Curtir, ativado»; anuncio con `AccessibilityInfo.announceForAccessibility` («Guardado»);
  sin animación con «Reducir movimiento»; el estado no depende solo del color (icono relleno + texto accesible).
- Textos nuevos en ES/PT (y EN, como el resto) en `platformCopy`/`portalCopy`: me gusta/curtir, guardar/salvar,
  seguir/seguir, compartir/compartilhar.

### 6.2 Panel del proveedor (`ProviderStats` ampliado en `ReservationPortal`)

- Selector **Semana / Mes** (por defecto: últimos 7 días vs 7 anteriores; mes natural vs anterior) y pestañas
  **Resumen · Publicaciones · Horarios · Plan**.
- **Resumen** (tarjetas con valor, variación % y flecha + texto, no solo color): Visualizaciones · Alcance único ·
  Me gusta · Seguidores (total y nuevos) · Guardados · Compartidos · Visitas al perfil · Clics en producto · Clics en
  Reservar · Reservas atribuidas · Ventas brutas atribuidas · Conversión. Cada tarjeta con «¿Qué es esto?»
  (visualización ≠ persona única; atribuida = último toque en 24 h).
- **Publicaciones**: lista ordenable con las mismas métricas por publicación y etiqueta Orgánico/Patrocinado.
- **Horarios**: mapa 7 × 24 de visualizaciones únicas; celdas con < 10 únicos se agrupan en bloques de 4 h o
  muestran «Pocos datos».
- **Plan**: «Mensualidad: R$ X · Ventas brutas atribuidas: R$ Y · Lo que recibes de esas ventas: R$ Z». Aviso fijo:
  **«Ventas atribuidas ≠ utilidad. No descuentan tus costos ni tus impuestos, y parte de estas reservas podría haber
  llegado sin la publicación.»** / **«Vendas atribuídas ≠ lucro. Não descontam seus custos nem impostos, e parte
  dessas reservas poderia ter acontecido sem a publicação.»** Sin la palabra «ROI» ni un multiplicador destacado.
- Gráficos con `react-native-svg` (ya instalado), sin dependencias nuevas; cada gráfico con su tabla accesible.

### 6.3 Panel del CEO (`AdminConsole`, secciones `social` e `integrity`)

| Indicador | Definición |
| --- | --- |
| Proveedores activos | `active` con ≥ 1 oferta publicada |
| Suscripciones activas, MRR, cancelación | De `connectical_provider_subscriptions` (SC §4.1): MRR = Σ precio mensual de `active` (y en gracia, aparte); cancelación = canceladas+vencidas del mes / activas al inicio |
| Publicaciones | Aprobadas, nuevas, pendientes, rechazadas |
| Interacciones | Me gusta, guardados, seguimientos, compartidos, netos y excluidos |
| Usuarios activos | Instalaciones activas diarias/semanales/mensuales (`k_*` distintos) — es instalaciones, no personas |
| Conversión por categoría | Embudo vistas únicas → cotizaciones → confirmadas (MI §5.2) |
| Ventas generadas | GMV cobrado y neto (MF §8.1) y la parte atribuida a contenido (orgánico/patrocinado) |
| Rendimiento publicitario | Por patrocinio: impresiones, vistas, clics, reservas y ventas atribuidas; CTR y conversión frente al orgánico del mismo periodo (descriptivo) |
| Intentos de manipulación | Por regla, proveedor y estado; cola de revisión |

---

## 7. Notificaciones voluntarias de nuevas ofertas

| Canal | Coste | Requisitos | Estado / etapa |
| --- | --- | --- | --- |
| **Bandeja dentro de la app** («Novedades de quienes sigues», insignia) | 0 | Solo seguimientos (A-2) | Etapa 2 |
| **Correo** con `insforge.emails.send()` | 0 adicional **si el proyecto está en plan de pago** (según la skill de InsForge: vista previa privada, solo planes de pago, 10–50 correos/h según plan, remitente fijo `noreply@<appkey>.send.insforge.dev`). El SMTP propio de `[auth.smtp]` es para los correos de autenticación | Confirmar el plan de buziosflow (**NO VERIFICADO**; no se consultó el remoto) | Etapa 2, como **resumen diario/semanal** (encaja con el límite horario) |
| **Push directo APNs + FCM** | 0 de envío | Apple Developer Program (ya necesario para publicar) con clave APNs `.p8`; proyecto Firebase gratuito y Play Console; módulo nativo o `@react-native-firebase/messaging`; función edge que firme JWT de APNs y OAuth de FCM (soporte HTTP/2 en el runtime de funciones **NO VERIFICADO**) | Futura |

Consentimiento (LGPD art. 7 I y art. 8): **desactivado por defecto**, por canal (bandeja/correo/push) y por tema
(proveedores que sigo · categorías que elijo); texto y versión guardados en `connectical_notification_consents(user_id,
channel, topic, granted_at, revoked_at, text_version)`; revocación en un toque desde Ajustes y enlace de baja en cada
correo; tope de 1 envío/día por persona; nunca condicionar la reserva al consentimiento. En iOS/Android 13+ el permiso
del sistema se pide **solo** tras el sí dentro de la app.

---

## 8. Clasificación por etapa

Criterio: el lanzamiento vende turismo (hospedaje, barcos, noche) con el catálogo actual; **lo social llega con el
feed social** (SC). Me gusta, guardados de publicaciones, seguimientos y panel social del proveedor **van a la segunda
etapa**: sin feed vertical no hay dónde usarlos, y un proveedor con plan de pago necesita el conjunto completo, no
piezas. Va al lanzamiento solo lo que (a) no se puede recuperar después (datos de embudo y atribución desde el día 1),
(b) es barato porque se apoya en migraciones que se tocan igualmente (31, 33), o (c) es obligatorio legalmente al
empezar a medir.

| Id | Elemento | Etapa | Justificación | h |
| --- | --- | --- | --- | --- |
| E1 | Eventos append-only particionados, sales rotativas, ingesta con deduplicación y límites, función `analytics-ingest`, rollup y retención (A-1) | **Esencial** | Base de todo; los datos no se recuperan | 24 |
| E2 | Cliente: id de instalación rotativo, cola por lotes sin conexión, instrumentar `offer_view`, búsquedas (MI), clics del `OfferFeed` actual, favoritos anónimos | **Esencial** | Embudo y búsquedas desde el día 1 | 10 |
| E3 | Reglas y validación de atribución en servidor (el parámetro ya está en MI, 4 h, dentro de la 31) | **Esencial** | Sin esto el parámetro acepta cualquier cosa | 3 |
| E4 | `provider_stats` v2 (dentro de la 33) con vistas, únicos, favoritos y atribuidas + `ProviderStats` mínimo | **Esencial** | El proveedor ve que la app le trae demanda; coste marginal | 8 |
| E5 | Vistas en KPIs por categoría y embudo del admin (el resto en MI/MF) | **Esencial** | Conversión por categoría es prioridad del CEO | 2 |
| E6 | Integridad básica: R1, R3, R5, R6, claves excluidas, registro + lista en consola | **Esencial** | Una métrica inflada desde el inicio invalida todo lo posterior | 8 |
| E7 | LGPD y tiendas: política ES/PT, etiquetas, `PrivacyInfo`, evaluación de interés legítimo | **Esencial** | Hoy la política dice que no hay analítica | 6 |
| E8 | Pruebas: SQL (deduplicación, límites, purga, sales, atribución), Jest, laboratorio | **Esencial** | — | 12 |
| S1 | Me gusta (tabla única, RPC `set`, límites, autoexclusión) | Segunda | Con el feed social | 8 |
| S2 | Guardados en servidor: ofertas (fusión de favoritos locales) y publicaciones | Segunda | Ídem | 10 |
| S3 | Seguir establecimiento + visitas al perfil | Segunda | Necesita la página de perfil de SC | 8 |
| S4 | Compartir (nativo) con evento | Segunda | Barato pero sin enlace profundo aporta poco | 4 |
| S5 | Botones de interacción en feed y detalle, optimistas, accesibles, ES/PT/EN | Segunda | — | 14 |
| S6 | Agregados por publicación/proveedor, alcance semanal/mensual, horario (A-2) | Segunda | — | 10 |
| S7 | Panel del proveedor completo (tarjetas, comparación, por publicación, horarios k-anónimos) | Segunda | — | 24 |
| S8 | Plan: mensualidad vs atribuidas con advertencia | Segunda | Depende de los planes (SC-M7) | 6 |
| S9 | Orgánico vs patrocinado sellado por el servidor y en informes | Segunda | Depende del patrocinio de SC | 4 |
| S10 | Panel del CEO social (MRR, cancelación, interacciones, activos, publicidad) | Segunda | Depende de suscripciones | 16 |
| S11 | Integridad avanzada (R2, R4), cola con resolución auditada, aviso al proveedor | Segunda | Hace falta cuando hay me gusta | 10 |
| S12 | Notificaciones: bandeja de seguidos + centro de consentimiento + resumen por correo | Segunda | Coste 0 si hay plan de pago | 20 |
| S13 | Baja de cuenta extendida (§2.6) | Segunda | Obligatoria en cuanto existan S1–S3 | 4 |
| S14 | Pruebas etapa 2 (incluye recorrido en iPhone real) | Segunda | — | 20 |
| F1 | Push APNs/FCM | Futura | Cuentas, dependencia nativa, verificar HTTP/2 | 32 |
| F2 | Enlaces profundos/universales y atribución `share_link` | Futura | Exige dominio y configuración de tiendas | 16 |
| F3 | App Attest / Play Integrity | Futura | Solo si la detección simple no basta | 16 |
| F4 | Cohortes, retención de usuarios, exportación | Futura | Con volumen | 20 |
| F5 | Integraciones oficiales externas (estadísticas de Instagram/TikTok por OAuth) | Futura | Revisión de apps de Meta/TikTok (SC §2); prohibido derivarlas de oEmbed | 40 |

Fuera de alcance: comentarios públicos y mensajería.

**Si el CEO mantiene el feed social en el lanzamiento** (SC lo clasifica como MVP), la segunda etapa entera se adelanta
a ese hito: es un bloque indivisible.

---

## 9. Horas

| Etapa | Horas | Nota |
| --- | --- | --- |
| Esencial para el lanzamiento (E1–E8) | **73** | Sustituye a MI-M-D (14 h) y SC-M12 (14 h): neto nuevo ≈ 45 h sobre lo ya presupuestado. ≈ 10 h caen dentro de las migraciones 31 y 33 de MF y deben planificarse juntas |
| Segunda etapa (S1–S14) | **158** | Después de SC-M7 (planes) y del feed v2 |
| Futura (F1–F5) | **124** | |
| **Total** | **355** | Desarrollo + pruebas + ensayo en laboratorio; sin revisión jurídica externa ni despliegue |

Supuestos: flujo actual (Jest, Postgres local, `scripts/lab`, rollback en `docs/rollback/`, procedimiento de
producción por migración, `npm run check:deno` para la función edge, respaldo verificado antes de aplicar).

---

## 10. Decisiones abiertas del CEO

**Alcance**
1. Interacciones sociales y panel social del proveedor en la **segunda etapa con el feed** (recomendado) o en el
   lanzamiento (+158 h al camino crítico).

**Privacidad y producto**
2. ¿Contador público de me gusta? Recomendado: **no** en la etapa 2 (quita el incentivo a inflarlo); el proveedor ve
   sus totales.
3. Retenciones: eventos 40 días, agregados 25 meses, integridad 180 días; umbral k = 10.

**Atribución**
4. Ventana de 24 h al cotizar (recomendada, coherente con MI) o 72 h / 7 días; el último toque patrocinado gana.

**Notificaciones**
5. Confirmar si buziosflow está en plan de pago de InsForge (condición del correo) y aceptar push como Futura.

**Integridad**
6. Política ante manipulación confirmada (aviso → suspensión de patrocinio → baja del plan) y si se informa al
   proveedor del número de interacciones excluidas (recomendado: sí, sin detalle). Requiere texto en las condiciones
   comerciales para proveedores.
