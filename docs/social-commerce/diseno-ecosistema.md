# Ecosistema de comercio social autogestionado — diseño

Estado: **diseño e investigación** (05-12-2026, rama `work/rc-1.0`). No se cambió código ni migraciones; no se tocó
el proyecto remoto de InsForge. Las migraciones propuestas se numeran **«después del motor financiero»**
(`docs/finanzas/motor-financiero-bilateral.md`, en curso), sin número fijo.

Qué es y qué no es: no es una red social ni un catálogo de música. Es una forma de que el proveedor con plan activo
**reutilice el contenido comercial que ya hace** en Instagram/TikTok (o suba el suyo) y lo **conecte a un servicio
reservable**, y de que el turista pase de ese contenido a reservar **sin salir de la app**.

Marcas: **VERIFICADO** = leído en la fuente oficial o probado con una llamada real el 05-12-2026. **NO VERIFICADO** =
no hay fuente primaria o falta probarlo en un dispositivo real.

---

## 1. Auditoría de lo que ya existe y cómo se reutiliza

| Componente existente | Dónde | Qué hace hoy | Decisión |
| --- | --- | --- | --- |
| Publicaciones e historias | `supabase/migrations/202611170003_offer_posts.sql` (aplicada en buziosflow 17-11) | `connectical_offer_posts`: texto 1-280, enlace IG/TikTok validado en servidor, una oferta por publicación, moderación previa con motivo, historias 24 h desde la aprobación, 10 altas/día, auditoría | **Extender**: tipo de medio, URL canónica, estado de inserción, promoción enlazada, patrocinio, cupo según plan en vez de 10/día fijo |
| Validación de enlaces con paridad | `src/utils/social.ts`, `connectical_social_platform`, `__tests__/social.test.ts` | Solo https y forma de permalink; quita `?igsh`, `utm` y el fragmento | **Extender**: faltan `vt.tiktok.com`, `tiktok.com/t/…`, `/photo/` de TikTok y `/reels/`; los enlaces cortos se resuelven en el servidor (§6) |
| Feed público | `connectical_list_feed`, `listFeed` en `src/lib/platformService.ts`, `useCatalog.ts`, `OfferFeed.tsx` | 50 últimas aprobadas, sin paginar, sin precio; abre la red con `Linking.openURL` | **Extender** a feed v2 (cursor, datos de oferta, precio final, promoción, patrocinio); `OfferFeed` se sustituye por el feed vertical |
| Gestor de publicaciones del proveedor | `src/components/PostManager.tsx`, `portalCopy.posts` | Alta, edición y borrado con el enlace pegado | **Extender** con vista previa, selector de promoción, declaración de derechos y cupo del plan |
| Moderación en la consola | `AdminConsole.tsx`, sección `posts`; `connectical_admin_moderate_post` | Cola de pendientes, aprobar/rechazar con motivo y auditoría | **Reutilizar tal cual**, añadiendo la vista previa y la cola de denuncias |
| Fotos de ofertas | `functions/offer-media.ts`, bucket privado `offer-media`, 202611160003/4/5 | Única vía de subida: tipo y medidas leídos de los bytes, 5 MB, 600-6000 px, 30/h, moderación, limpieza horaria de huérfanos | **Reutilizar el patrón** y añadir la ruta `/posts/<id>` (fotos propias de publicaciones e historias) |
| Selector de fotos | `src/media/photoPicker.ts` (react-native-image-picker 8.3.0) | Solo `mediaType: 'photo'` | **Reutilizar**; la misma librería admite vídeo con límite de duración y calidad (fase 2) |
| Perfil comercial del proveedor | 202611170005, `ProviderProfileForm.tsx` | Descripción, barrio e idiomas; público solo si el proveedor está activo | **Extender** con cuentas sociales declaradas y verificadas, y con la página de perfil que abre el feed |
| Promociones | 202611160006, `PromotionManager.tsx` | Descuento por fechas, la cotización lo congela | **Reutilizar**: la publicación apunta a una promoción vigente |
| Categorías | `connectical_categories` (pousadas, barcos, noche, buggy, experiencias VIP, restaurantes, actividades) | Datos, no listas fijas | **Reutilizar**: habitaciones, restaurantes, excursiones, discotecas, barcos fiesta y VIP ya son ofertas de una categoría; no hace falta otra entidad |
| Campañas | `connectical_campaigns` (202611150002) | Contenido editorial del admin, sin descuento; el `check` de categoría tiene la lista vieja | **Reutilizar** para portadas temáticas del feed; corregir el `check` cuando se toque |
| Cotización y reserva | `connectical_quotes`, `reservationService.ts`, motor financiero bilateral (en curso) | Precio congelado, retención de 10 min, idempotencia | **Reutilizar**: la tarjeta lleva al detalle y a la cotización actual; el precio final lo da el motor de cotización |
| Estadísticas del proveedor | `connectical_provider_stats` (202611170002), `ProviderStats.tsx` | Cotizaciones, confirmadas, conversión e importes por oferta | **Extender** con vistas, clics y reservas atribuidas a cada publicación |
| Indicadores admin | 202611170004 | KPIs por categoría | **Extender** con ingresos por planes e impacto del contenido |
| Ajustes globales | `connectical_settings` (clave → jsonb) | Interruptores | **Reutilizar** para el plan gratuito por defecto y los interruptores del módulo |
| Baja de cuenta | 202612040001 | Anonimiza las publicaciones del proveedor | **Extender** a medios, eventos, denuncias y suscripción |
| Auditoría | `connectical_admin_audit_log` | Toda acción de admin | **Reutilizar** para planes, suscripciones, patrocinios y denuncias |
| Suscripciones o planes de proveedor | — | **No existen** (verificado: ninguna tabla ni función) | **Nuevo** |
| Valoraciones y reseñas | — | **No existen** (verificado: los resultados de «review» son de moderación) | **Nuevo**, en fase 2 |
| WebView y extensiones para compartir | `package.json` | No hay `react-native-webview` ni extensiones | **Nuevo** |

---

## 2. Matriz de integraciones verificada

| Integración | Qué funciona (verificado) | Requisitos | Coste | Riesgos y límites |
| --- | --- | --- | --- | --- |
| **TikTok: oEmbed + reproductor** | `GET https://www.tiktok.com/oembed?url=…` sin token. **Probado el 05-12-2026**: devuelve `html` con un iframe a `https://www.tiktok.com/player/v1/{id}?embed_from=oembed&…`, más `embed_product_id` (el id del vídeo). **No devuelve** `thumbnail_url`, `title` ni `author_name`. El reproductor v1 admite `autoplay`, `loop`, `controls`, `rel=0`, `force_muted`, `description`, `music_info`; avisa por `postMessage` de `onPlayerReady`, `onStateChange` y `onPlayerError` (1001 INVALID_VIDEO) [T1, T2] | Ninguna cuenta ni token. iframe dentro de `react-native-webview` | 0 € de API; el vídeo lo sirve TikTok (no consume nuestro ancho de banda) | La página antigua dice que el «Embed Videos» de blockquote **se va a retirar**: hay que usar el reproductor [T1]. **oEmbed responde 200 aunque el vídeo no exista** (probado con un id inventado), así que la caducidad se detecta con `onPlayerError` desde la app, no con oEmbed. TikTok puede limitar el uso por dominio de origen [T2]. Las condiciones de uso hablan de «uso personal, no comercial» y prohíben descargar o copiar contenido [T3]: usar solo el reproductor oficial; **revisión jurídica pendiente** (ya figuraba en `docs/contenido-social.md`) |
| **Instagram: oEmbed de Meta** | Desde el **15-06-2026** Meta permite llamar a oEmbed de Instagram **sin token** [M1]. **Probado el 05-12-2026**: `GET https://graph.facebook.com/v25.0/instagram_oembed?url=…` devuelve 200 con `html` (blockquote + `embed.js`); un post inexistente o no insertable devuelve **400, code 24, subcode 2207045**. Admite `/p/` y `/reel/` y perfiles; **las historias no** («Stories are not supported») [M2] | Ya no hace falta app de Meta ni App Review para contenido público [M1]. Con token y la función «Meta oEmbed Read» aprobada (exige verificación de empresa) los límites son mayores [M1, M3] | 0 € | Los campos `author_name`, `thumbnail_url` y similares se dejaron de devolver (retirada total el 03-11-2025) [M4]: no hay miniatura ni autor, así que **la propiedad de la cuenta no se puede comprobar con oEmbed**. Límite documentado de 1.000 llamadas/hora con token [M2]; el límite sin token no está publicado (**NO VERIFICADO**). No admite cuentas privadas, inactivas o con edad restringida, ni las que desactivaron la inserción [M2]. Uso permitido: solo mostrar la publicación; **prohibido derivar analíticas de los metadatos** [M2] |
| **Compartir desde Instagram/TikTok a Búzios Flow, iOS** | Una *Share Extension* recibe la URL que la otra app pone en la hoja para compartir | Target de extensión en Swift + App Group; **ninguna librería para RN CLI está mantenida** (verificado en npm el 05-12-2026: `react-native-share-menu` 6.0.0 sin cambios desde 08-2023; `react-native-receive-sharing-intent` desde 05-2022; `expo-share-intent` 9.0.0 exige `expo ^58` y `expo-share-extension` también exige Expo) | ~16 h de código nativo propio, pequeño | Abrir la app contenedora desde la extensión **no es una API pública**: la extensión guarda el enlace en el App Group y muestra «Guardado: abre Búzios Flow para terminar»; la app lo recoge al volver a primer plano. Qué pone exactamente cada app en la hoja (URL sola o texto con URL, `?igsh=`, enlaces cortos `vm.`, `vt.` o `tiktok.com/t/`) sale de fuentes secundarias [S1]: **NO VERIFICADO, hay que probarlo en un iPhone real** |
| **Compartir, Android** | Un `intent-filter` con `ACTION_SEND` y `text/plain` en `MainActivity` hace que la app salga en la hoja; el enlace llega en `EXTRA_TEXT` | ~8 h (manifiesto + módulo nativo pequeño en Kotlin) | 0 € | Android compila en este equipo (JDK 17 y SDK en `~/LaboratorioBuziosFlow`; APK/AAB de laboratorio generados), pero no hay emulador por la regla de disco. El formato de `EXTRA_TEXT` (texto con URL) está **NO VERIFICADO**: extraer la primera URL y canonicalizarla en el servidor |
| **Pegar enlace** (ya existe) | Funciona hoy | — | 0 € | Es el camino seguro en ambas plataformas: botón «Pegar enlace copiado» |
| **Fotos propias** | Canal `offer-media` ya desplegado y probado | Nueva ruta en la función, tabla de medios por publicación | Despreciable: InsForge Pro incluye 100 GB de almacenamiento y 250 GB de transferencia; excedente 0,021 US$/GB almacenado y 0,09 US$/GB transferido [I1]. Gratis: 1 GB y 5 GB [I1]. **No se comprobó en qué plan está buziosflow** (no se consultó el remoto) | Moderación previa ya existe |
| **Vídeos propios** | react-native-image-picker admite vídeo; InsForge Storage guarda archivos | Validar en el servidor el contenedor MP4/MOV, la duración y el tamaño; reproductor nativo (`react-native-video`, dependencia nueva); declarar los derechos del audio | **Lo caro es la transferencia**: 1.000 reproducciones/día × 8 MB ≈ 240 GB/mes, casi todo el cupo de Pro; a partir de ahí, 0,09 US$/GB. Sin transcodificación en InsForge (**NO VERIFICADO**): se sirve el archivo tal cual | Música sin licencia; contenido pesado. **Fase 2**, con tope de 30-60 s y compresión en el dispositivo; animar a usar el reproductor de TikTok/Instagram, que no nos cuesta transferencia |
| **WebView** | `react-native-webview` 14.0.1 (11-2026), `peerDependencies` libres [N1] | `pod install` + build nativo | 0 € | Varios WebView a la vez en un feed son pesados: **montar solo el de la tarjeta visible**. Usar `incognito` para no guardar cookies de terceros (LGPD) |
| **Suscripción con la pasarela** | Asaas: suscripciones con boleto, Pix y tarjeta, un cargo por ciclo y webhooks [A1]. Mercado Pago: suscripciones con o sin plan, Pix, tarjeta y boleto, reintentos [MP1] | Asaas es la pasarela recomendada en `docs/pagos/comparativa-pasarelas-brasil.md` §6: misma integración y webhooks | Tarifa por cobro de la pasarela (ver la comparativa) | Ninguna contratada todavía. Nota fiscal de servicio (NFS-e) por cada cuota: Asaas puede emitirla (**NO VERIFICADO** para este caso) |
| **Importar «mis publicaciones»** con la API de Instagram (Instagram Login) o la Display API de TikTok | Permitiría elegir entre las publicaciones propias y verificar automáticamente la cuenta | App de Meta y de TikTok con revisión; OAuth del proveedor | Revisión de ambas apps | **Más adelante**; no hace falta para lanzar |

---

## 3. Alcance: lanzamiento, fase 2 y más adelante

Criterio: el menor coste y la menor complejidad con el mayor impacto comercial. **Lo que más vende es que el turista
pase del contenido a reservar**, no el formato del contenido.

### Imprescindible para el lanzamiento (MVP)

| # | Entregable | Horas |
| --- | --- | --- |
| M1 | Canonicalización ampliada (enlaces de la hoja para compartir, `igsh`, enlaces cortos resueltos en el servidor) con prueba de paridad | 8 |
| M2 | Función `social-embed`: proxy oEmbed (TikTok + Instagram sin token) con lista de dominios permitidos, caché en tabla y defensa contra SSRF | 16 |
| M3 | Componente de inserción en WebView (iframe de TikTok y blockquote de Instagram), montado solo en la tarjeta activa, con alternativa «Ver en Instagram/TikTok» | 16 |
| M4 | Feed vertical (paginado, anatomía de tarjeta, etiqueta de patrocinio, ES/PT/EN, accesibilidad) | 24 |
| M5 | De la tarjeta al detalle, la cotización y la reserva dentro de la app (reutilizando lo que hay) | 6 |
| M6 | Feed v2 en la base: cursor, oferta, precio final del motor de cotización, promoción vigente, publicación ↔ promoción | 10 |
| M7 | Planes, suscripciones y derechos (tablas, CRUD del admin con auditoría, cupos aplicados en `save_post`) | 20 |
| M8 | Cobro del plan **fuera de la app**: el admin activa o renueva tras el pago (link de Asaas o Pix) y queda registrado; cancelación sin permanencia | 6 |
| M9 | Fotos propias en publicaciones e historias (ruta `/posts/<id>` de la función de medios) | 12 |
| M10 | Denuncias, ocultación automática, cola en la consola y «ocultar este proveedor» en el dispositivo (App Store 1.2) | 12 |
| M11 | Tarea programada de disponibilidad: Instagram por oEmbed; TikTok por informes de `onPlayerError` | 8 |
| M12 | Eventos de métricas y atribución (vista, clic, cotización y reserva por publicación) y su sección en `ProviderStats` | 14 |
| M13 | Botón «Pegar enlace copiado» y vista previa antes de enviar | 4 |
| M14 | Textos legales: condiciones de contenido, declaración de derechos y audio, etiqueta de publicidad, política de privacidad (terceros que cargan al insertar) | 6 (+ revisión jurídica externa) |
| M15 | Pruebas: integración SQL, Jest, prueba de UI en iOS contra el laboratorio y recorrido en un iPhone real | 30 |
| | **Total MVP** | **≈ 192 h** |

### Fase 2 (poco después del lanzamiento, según uso)

| Entregable | Horas |
| --- | --- |
| Compartir desde la hoja del sistema: extensión de iOS (Swift + App Group) y `ACTION_SEND` en Android | 24 |
| Vídeos propios (validación de contenedor y duración en la función, `react-native-video`, cupo de almacenamiento por plan) | 32 |
| Suscripción automática con Asaas (alta, webhook firmado, reintentos, impago → periodo de gracia → plan gratuito) | 24 |
| Valoraciones y reseñas solo de reservas con check-in, moderadas | 32 |
| Varios servicios por publicación (hasta 3) | 8 |
| Verificación de la cuenta de TikTok por el `@usuario` del permalink frente a la cuenta verificada del perfil | 6 |
| Proveedor de confianza: aprobación automática con moderación posterior y denuncias | 6 |
| Calendario de espacios patrocinados (franjas y rotación justa) | 12 |
| **Total fase 2** | **≈ 144 h** |

### Más adelante

Importar publicaciones propias por OAuth (API de Instagram con Instagram Login y Display API de TikTok), compra
dentro de la app si Apple lo exige (§7), métricas avanzadas o cohortes, y transcodificación de vídeo en un CDN externo.

---

## 4. Modelo de datos, funciones, permisos y tareas

Todo en migraciones **«después del motor financiero»**, con el patrón de la casa: tablas con RLS y sin privilegios
directos (`revoke all … from public, anon, authenticated`), acceso solo por RPC `security definer` con
`search_path` fijo, auditoría de cada acción de admin y códigos de error con traducción ES/PT/EN.

### 4.1 Tablas nuevas

```sql
-- Planes configurables por el admin. Un cambio crea una versión nueva; las suscripciones apuntan a la versión
-- vigente al renovar (nadie sufre una subida de precio a mitad de ciclo).
connectical_plans (
  id uuid pk, code text unique, version int, name_es text, name_pt text, name_en text,
  price_cents int check (price_cents >= 0), currency text default 'BRL', interval text check (interval in ('month')),
  posts_per_month int, active_stories int, max_photos int, max_videos int, storage_mb int,
  sponsored_slots_per_month int, feed_weight numeric(4,2) default 1.0,   -- visibilidad
  stats_level text check (stats_level in ('basic','full')),
  benefits jsonb,            -- lista de beneficios por idioma, solo texto que se muestra
  public boolean, active boolean, created_by uuid, created_at timestamptz
);

connectical_provider_subscriptions (
  id uuid pk, provider_id uuid fk, plan_id uuid fk,
  status text check (status in ('active','past_due','canceled','expired')),
  current_period_start timestamptz, current_period_end timestamptz,
  cancel_at_period_end boolean default false, grace_until timestamptz,
  gateway text, gateway_subscription_id text, last_payment_reference text,
  created_at, updated_at
  -- índice único parcial: una sola suscripción no terminada por proveedor
);

-- Medios propios de una publicación. Mismo esquema de claves que connectical_offer_media.
connectical_post_media (
  id uuid pk, post_id uuid fk on delete cascade, kind text check (kind in ('photo','video')),
  storage_key text, url text, bytes int, width int, height int, duration_ms int,
  rights_declared_at timestamptz not null,    -- «es mío y tengo derechos de imagen y audio»
  created_by uuid, created_at
);

-- Caché del proxy oEmbed (solo el html y el estado; nada de metadatos para analítica: lo prohíben las condiciones de Meta).
connectical_embed_cache (
  canonical_url text pk, platform text, external_id text, html text, status text
  check (status in ('ok','unavailable','error')), checked_at timestamptz, fail_count int default 0
);

-- Eventos de contenido. Seudónimos: install_id aleatorio por instalación, nunca el email.
connectical_content_events (
  id bigint identity pk, post_id uuid, offer_id uuid, provider_id uuid,
  kind text check (kind in ('impression','view_3s','open_profile','open_offer','open_external',
                            'quote_started','reservation_confirmed','player_error')),
  install_id uuid, user_id uuid null, created_at timestamptz
  -- índices (post_id, created_at) y (provider_id, created_at); conservar 13 meses
);

connectical_content_reports (
  id uuid pk, post_id uuid fk, reporter_user_id uuid null, install_id uuid,
  reason text check (reason in ('copyright','music','misleading_price','offensive','spam','not_own_content','other')),
  details text check (char_length(details) <= 500),
  status text check (status in ('open','actioned','dismissed')), resolved_by uuid, resolved_at, created_at
);

connectical_provider_social_accounts (
  provider_id uuid fk, platform text, handle text, verified_at timestamptz, verified_by uuid,
  primary key (provider_id, platform)
);
```

### 4.2 Cambios en tablas existentes

- `connectical_offer_posts`: `media_type` (`text|link|photo|video`), `canonical_url`, `external_id`,
  `embed_status` (`unchecked|ok|unavailable`), `promotion_id` (FK a `connectical_offer_promotions`, opcional,
  y la promoción tiene que ser de la misma oferta), `sponsored_from` y `sponsored_until`, `rights_declared_at`,
  `hidden_reason` (`reports|expired|plan_limit|unavailable`).
- `connectical_quotes`: `source_post_id` opcional para la atribución. **Hay que coordinarlo con el equipo del
  motor financiero**, que es dueño de las cotizaciones; solo es una columna de trazabilidad y no cambia ningún importe.
- `connectical_settings`: clave `social_free_tier` (cupos sin plan, por ejemplo 3 publicaciones/mes y 0 patrocinios)
  y `social_commerce_enabled`.

### 4.3 Funciones (RPC y edge)

| Función | Quién | Qué hace |
| --- | --- | --- |
| `connectical_provider_entitlements()` | proveedor | Cupos efectivos: los del plan si está `active` o en gracia, si no los del plan gratuito, y lo consumido en el periodo |
| `connectical_provider_save_post` (versión nueva) | proveedor | Comprueba los cupos (sustituye el 10/día fijo, que queda como límite antiabuso), la URL canónica, la promoción y la declaración de derechos |
| `connectical_list_feed_v2(p_cursor, p_category, p_limit)` | anon y autenticado | Aprobadas y visibles, con la oferta, el proveedor, la promoción y el **precio final de referencia que da el motor de cotización**; intercala patrocinadas en posiciones fijas (por ejemplo 1 de cada 5) con `is_sponsored`. Excluye `hidden_reason` |
| `connectical_track_content_event(…)` | anon y autenticado | Valida los ids, deduplica (una impresión por instalación, publicación y hora) y limita la frecuencia por `install_id` |
| `connectical_report_post(…)` | anon y autenticado | Crea la denuncia; con 3 denunciantes distintos oculta la publicación (`hidden_reason='reports'`) hasta que la revise un admin |
| `connectical_admin_save_plan`, `connectical_admin_set_subscription`, `connectical_admin_resolve_report`, `connectical_admin_verify_social_account` | admin | Siempre con auditoría |
| `connectical_system_mark_embed(…)` | solo clave de servicio | Lo usa la tarea programada |
| Edge `social-embed` | autenticado (vista previa) y servicio (tarea programada) | Proxy oEmbed con caché; resuelve enlaces cortos (§6) |
| Edge `offer-media`, ruta `/posts/<id>` | proveedor | Igual que las fotos de ofertas; los vídeos llegan en la fase 2 |

### 4.4 Permisos

- Publicar exige un proveedor `active` y **cupo disponible**; sin plan se aplica el plan gratuito (sin
  permanencia: al cancelar se conserva todo y lo que supera el cupo gratuito se **oculta, no se borra**, y vuelve a
  verse al renovar).
- El turista solo ve en el feed lo que está aprobado, visible, de ofertas publicadas y de proveedores activos (como hoy).
- El proveedor ve las métricas de sus publicaciones; con `stats_level='basic'` solo los totales.
- Patrocinio: solo lo aplica el sistema, según los espacios del plan o el admin; el proveedor no se puede marcar
  como patrocinado.

### 4.5 Moderación y tareas programadas

| Tarea | Frecuencia | Qué hace |
| --- | --- | --- |
| `connectical-story-expiry` | 15 min | Historias: ya caducan por `visible_until`; además oculta las de proveedores pausados |
| `connectical-embed-recheck` | cada hora, en lotes | Instagram: recomprueba con oEmbed lo aprobado y visible (como mucho cada 24 h por URL, para quedar muy por debajo de los límites); 400 con subcode 2207045 dos veces seguidas → `unavailable` y se oculta. TikTok: oEmbed no detecta el borrado, así que se marca `unavailable` cuando llegan informes `player_error` 1001 de 2 instalaciones distintas |
| `connectical-subscription-sweep` | diaria | `active` pasado el fin del periodo → `past_due` con gracia de N días → `expired`; reaplica los cupos (oculta lo que sobra) |
| `offer-media` cleanup | cada hora (ya existe) | Ampliar al prefijo `posts/` |
| Retención de eventos | mensual | Borra los eventos de más de 13 meses |

Moderación: **previa para todo** en el lanzamiento (el volumen será bajo y ya existe la cola). Con el mismo flujo de
la consola: aprobar/rechazar con motivo, comprobar la propiedad del enlace (en Instagram, a mano; en TikTok, por el
`@usuario` frente a la cuenta verificada) y revisar la declaración de audio.

---

## 5. Experiencia de uso

### 5.1 Turista: feed vertical

- **Entrada**: pestaña «Descubrir» en la portada (sustituye a `OfferFeed`). `FlatList` vertical con
  `pagingEnabled`, una tarjeta por pantalla y precarga de la siguiente.
- **Anatomía de la tarjeta**, de arriba abajo:
  1. Etiqueta **«Publicidade · Patrocinado»** (PT) / «Publicidad · Patrocinado» (ES) si es patrocinada, arriba y
     legible, nunca solo un icono.
  2. Medio: foto o vídeo propio, o la inserción de TikTok/Instagram (WebView montado solo cuando la tarjeta está
     visible; mientras tanto, la foto principal de la oferta, que es nuestra; nunca miniaturas copiadas de terceros).
     Debajo, «Contenido original en Instagram/TikTok» (abre la red en la app oficial).
  3. Proveedor (nombre y barrio, toque → perfil) y, cuando exista, la valoración (fase 2; en el MVP no se muestra).
  4. Servicio enlazado: título, categoría y **precio final** («desde R$ X, tasas incluidas», calculado por el motor
     de cotización para la próxima fecha disponible), con el precio tachado y la promoción si hay una vigente.
  5. Disponibilidad: «Plazas para hoy/mañana» o la próxima fecha con cupo (del inventario real).
  6. Botón principal **«Reservar»** → detalle con la fecha preseleccionada → cotización → pago, todo dentro de la app.
     Botón secundario: guardar en favoritos.
- **Sin salir de la app**: el enlace externo es secundario y nunca es el paso de la reserva.
- **Accesibilidad**: reproducción automática **silenciada** y desactivada si «Reducir movimiento» está activo;
  etiquetas accesibles en toda la tarjeta (el contenido del WebView no es fiable para VoiceOver o TalkBack, así que el
  texto del proveedor se muestra también en nativo); acciones accesibles «Reservar», «Ver proveedor» y «Denunciar»;
  contraste AA; respeta el tamaño de letra del sistema.
- **Idiomas**: ES/PT/EN con el sistema actual de textos; el texto del proveedor se muestra en el idioma en que lo
  escribió (sin traducción automática en el MVP).
- **Menú «⋯»**: denunciar (motivos de §4.1), ocultar este proveedor y abrir el original.

### 5.2 Proveedor: publicar en menos de 30 segundos

1. **Origen**: «Pegar enlace» (con el botón «Pegar enlace copiado») · «Foto» · «Vídeo» (fase 2) · llegada desde la
   hoja para compartir (fase 2, con el enlace ya relleno).
2. **Vista previa**: el servidor canonicaliza y llama a oEmbed; se ve la inserción real. Si falla, el motivo es
   claro: «La publicación es privada, se borró o tiene la inserción desactivada» o «Las historias no se pueden insertar:
   sube tu archivo original o comparte el enlace».
3. **Enlazar el servicio**: elegir una oferta propia (se propone la última usada) y, si quiere, una promoción vigente.
4. **Texto** (1-280, ya existe) y tipo: publicación o historia de 24 h.
5. **Declaración** obligatoria: «Es contenido propio o tengo autorización; la música y las imágenes tienen licencia
   para uso comercial».
6. **Enviar** → «En revisión», con el cupo del plan a la vista («Te quedan 7 de 10 este mes»). Si llega un rechazo,
   se ve el motivo (ya existe).

---

## 6. Seguridad y cumplimiento

**Enlaces**
- [ ] Lista cerrada de dominios: `instagram.com`, `www.instagram.com`, `tiktok.com`, `www.tiktok.com`,
      `vm.tiktok.com`, `vt.tiktok.com`. Solo https, sin credenciales en la URL, sin puerto, sin IP literal; se
      normaliza en minúsculas y en punycode.
- [ ] Solo se guarda la **URL canónica** que reconstruye el servidor (`https://www.instagram.com/{p|reel}/{code}/`,
      `https://www.tiktok.com/@{user}/video/{id}`), nunca la pegada; se descartan los parámetros y el fragmento.
- [ ] Enlaces cortos: la función hace **una sola petición HEAD sin seguir redirecciones**, con tiempo máximo de 3 s y
      sin cookies; el `Location` tiene que ser de un dominio de la lista y tener forma de permalink. Si no, se
      rechaza. Las respuestas oEmbed se aceptan solo con `content-type` JSON y como mucho 64 KB.
- [ ] **SSRF**: la función solo llama a dos endpoints oEmbed y a los hosts cortos de la lista. La URL del usuario va
      como parámetro (`url=`, codificado), nunca como destino.
- [ ] **Sin redirección abierta**: la app solo abre `canonical_url` de la base de datos con `Linking.openURL`.
- [ ] WebView: `originWhitelist` limitado a `https://www.tiktok.com` / `https://www.instagram.com`,
      `onShouldStartLoadWithRequest` manda la navegación fuera del player a la app oficial (o la bloquea),
      `javaScriptCanOpenWindowsAutomatically=false`, `incognito`, `postMessage` con origen comprobado, y el html
      de Instagram envuelto en una plantilla propia sin otros scripts.
- [ ] Antiabuso: límite por proveedor (cupo del plan + 10 altas/día), por instalación en eventos y denuncias, y
      cola de moderación.

**Derechos de autor y música**
- [ ] Sin biblioteca de música propia. En las inserciones, la música va por cuenta de TikTok/Instagram (su
      reproductor oficial). En los archivos propios, declaración obligatoria y motivo de rechazo «audio sin licencia».
- [ ] Nada de descargar, copiar, raspar ni quitar marcas de agua: solo oEmbed y el reproductor oficial (App Store
      5.2.2 y 5.2.3 [AP1]; condiciones de TikTok [T3]; uso permitido de Meta [M2]). Guardar la evidencia de los
      permisos («Authorization must be provided upon request» [AP1]).
- [ ] Historias de Instagram y TikTok: no se insertan; alternativa legítima: enlace o archivo original subido por el
      proveedor.
- [ ] Retirada a petición de terceros con un plazo de respuesta (propuesta: 48 h) y registro; **revisión jurídica**
      del régimen de responsabilidad tras la sentencia del STF de 2025 sobre el art. 19 del Marco Civil
      (**NO VERIFICADO**: confirmar con el jurídico).

**Publicidad (Brasil)**
- [ ] CDC art. 36: la publicidad tiene que ser identificable «fácil e imediatamente» [L1]. Código del CONAR (art. 28)
      y Guía de Publicidad por Influenciadores Digitales: identificar el contenido comercial [L2] (**NO VERIFICADO**:
      versión vigente). Toda tarjeta patrocinada lleva «Publicidade»; todo el feed es contenido comercial de
      proveedores, identificado con el nombre del proveedor.
- [ ] Precio: el «desde» debe coincidir con lo que da la cotización (CDC arts. 30-31; decreto 5.903/2006 sobre la
      información de precios) — es la razón de que salga del motor de cotización y no del texto del proveedor.
- [ ] Rechazar los textos con precios que no coincidan (motivo `misleading_price`).

**LGPD y privacidad**
- [ ] Eventos con `install_id` seudónimo, sin datos del turista visibles para el proveedor (solo totales), 13 meses
      de retención, borrado con la baja de cuenta.
- [ ] Las inserciones cargan scripts de Meta/TikTok, que pueden tratar datos del dispositivo: declararlo en la
      política de privacidad (ES/PT) y usar WebView `incognito`. Opcional: «toca para cargar» en vez de la carga
      automática (decisión §8).
- [ ] Prohibido derivar analíticas de los metadatos de oEmbed (Meta [M2]): nuestras métricas salen de nuestros
      propios eventos.

**Tiendas**
- [ ] App Store 1.2 (contenido generado por usuarios): filtro o moderación, denuncias, bloqueo de usuarios y contacto
      publicado [AP1]. Lo cubren M10 y la moderación previa. Google Play tiene una política equivalente.
- [ ] 4.2: la app aporta reserva nativa, no es una web empaquetada.

---

## 7. Monetización: configuración en el admin y veredicto sobre la compra dentro de la app

### 7.1 Qué configura el admin (sección «Planes»)

Por plan: nombre ES/PT/EN, precio mensual (BRL), publicaciones al mes, historias activas a la vez, fotos y vídeos
máximos, almacenamiento (MB), espacios patrocinados al mes, peso de visibilidad en el feed (0,5-2,0), nivel de
estadísticas, lista de beneficios por idioma, público u oculto, activo o archivado. Plan gratuito en `connectical_settings`.

Por proveedor: plan, estado, periodo, «cancelar al final del periodo», gracia, referencia de pago. **Sin permanencia**:
cancelar es un clic, el plan sigue hasta el fin del periodo pagado y no hay penalización. Renovación: automática con la
suscripción de Asaas en la fase 2; manual (link o Pix) en el MVP. Todo queda auditado. Ingresos por planes en los KPI;
**el registro contable de esas cuotas lo define el motor financiero** (avisar a ese equipo: es un flujo distinto de
las reservas y no pasa por la cotización).

### 7.2 Veredicto sobre la compra dentro de la app (lo más importante de esta sección)

- **Apple**: lo que vende el plan (cupos de publicación, visibilidad y **posts patrocinados dentro de la propia app**)
  es contenido digital que se consume en la app. La guía 3.1.3(g) lo dice de forma literal: «buying advertisements to
  display in the same app (such as sales of "boosts" for posts in a social media app) must use in-app purchase» [AP1].
  La excepción de servicios físicos (3.1.3(e)) cubre las **reservas**, no el plan. 3.1.3(b) (multiplataforma) solo
  ampara lo comprado fuera «provided those items are also available as in-app purchases» [AP1]. 3.1.3(c) (enterprise)
  es para empleados de organizaciones y no encaja.
- **Google Play**: exige su facturación para funciones y servicios digitales dentro de la app, también suscripciones de
  software profesional; las excepciones son bienes y servicios físicos, entre otras [G1]. No hay excepción para
  publicidad o *boosts* en esa página.
- **Brasil**: desde junio de 2026 (acuerdo con el CADE, iOS 26.5) Apple permite en Brasil un pago alternativo o un
  enlace a la web, **siempre junto a la compra dentro de la app** y con comisión de Apple (15 % sobre la compra hecha
  desde el enlace, según la nota; las cifras varían entre versiones de la nota: **NO VERIFICADO** frente a los
  términos para desarrolladores) [AP2].

**Veredicto:**
1. **Lanzamiento (riesgo aceptable y coste mínimo)**: vender y gestionar el plan **solo fuera de la app**
   (contrato comercial, link de Asaas o Pix, cancelación por web o WhatsApp o desde la consola). La app **no muestra
   precios, ni botones de compra, ni llamadas a comprar fuera**; solo «Tu plan: Pro, activo hasta 31/12» y los cupos.
   Apple permite comunicarse fuera de la app sobre otros métodos de compra (3.1.3, introducción [AP1]). **Riesgo
   residual real**: los revisores han rechazado apps B2B sin compra dentro de la app citando 3.1.1 (hilos de los
   foros de desarrolladores, no texto oficial [AP3]). Mitigación: notas para la revisión (servicio B2B contratado
   fuera, sin venta en la app) y que las funciones del proveedor no dependan de forma visible del pago dentro del
   binario (el plan gratuito permite publicar).
2. **Si Apple o Google lo rechazan**: añadir la suscripción con StoreKit / Play Billing para el mismo plan (15 % con el
   Small Business Program de Apple y 15 % en suscripciones de Play), con un precio en la app que absorba la comisión.
   Unas 40 h; queda en «más adelante».
3. **Alternativa sin compra dentro de la app**: cobrar la **visibilidad patrocinada por resultado**, como un punto
   extra de comisión solo en las reservas que vienen de una tarjeta patrocinada. Es un cargo sobre un servicio físico
   (3.1.3(e)), sin pago digital en la app. Encaja con el motor bilateral y con `source_post_id`, pero hay que acordarlo
   con el equipo de finanzas.

---

## 8. Decisiones abiertas para el CEO

**Comercial**
1. Precios y cupos de los planes (propuesta para arrancar: Gratis 3 publicaciones/mes · Básico · Destacado con
   espacios patrocinados) y periodo de gracia por impago (propuesta: 7 días).
2. Patrocinio: ¿por plan (cuota fija), **por resultado** (punto extra de comisión, §7.2-3) o ambos?
3. ¿Devolución de 7 días también para proveedores MEI/CPF? (El art. 49 del CDC protege al consumidor; en B2B es
   opcional.)

**Tiendas y riesgo**
4. Aceptar el riesgo del §7.2-1 (vender solo fuera de la app) o lanzar ya con la compra dentro de la app en iOS y
   Android (+40 h y 15 % de comisión).

**Producto y legal**
5. Carga automática de las inserciones o «toca para cargar» (privacidad frente a fluidez).
6. Encargar la revisión jurídica de: condiciones de TikTok para un uso comercial con el reproductor oficial,
   régimen de retirada (Marco Civil / STF) y textos de la declaración de derechos.
7. Moderación previa para todos al lanzar (recomendado) y cuándo pasar a «proveedor de confianza».

---

## 9. Esfuerzo total y camino crítico

| Bloque | Horas |
| --- | --- |
| MVP (M1-M15) | ≈ 192 |
| Fase 2 | ≈ 144 |
| Compra dentro de la app (solo si hace falta) | ≈ 40 |

**Camino crítico del MVP:**

1. Decisiones 1, 2 y 4 del CEO (planes y estrategia en las tiendas).
2. El motor financiero publica su función de **precio final de referencia** (lo usan el feed v2 y la tarjeta) →
   **migración «después del motor financiero»** (planes, suscripciones, cambios en publicaciones, eventos y denuncias)
   ensayada en `scripts/lab`.
3. M2 (`social-embed`) y M6 (feed v2) en paralelo con M7 y M8 (planes y admin).
4. M3 y M4 (WebView y feed vertical): nueva dependencia nativa → `pod install` y build de iOS.
5. M10-M12 (denuncias, tareas programadas y métricas) → M15 (pruebas y recorrido en un iPhone real; **Android: compila,
   pero sin emulador ni teléfono para el recorrido** y la validación de la hoja para compartir necesita los dos dispositivos).
6. Revisión jurídica (M14) y envío a App Review con las notas del §7.2.

Con un desarrollador, unas 5 semanas de MVP después de las decisiones y del motor financiero; con dos, unas 3 semanas
(los bloques 3 y 4 son paralelizables).

---

## Fuentes (todas consultadas el 05-12-2026)

| Id | Fuente |
| --- | --- |
| T1 | TikTok for Developers, Embed Videos — https://developers.tiktok.com/doc/embed-videos/ |
| T2 | TikTok for Developers, Embed Player — https://developers.tiktok.com/doc/embed-player |
| T3 | TikTok, Terms of Service — https://www.tiktok.com/legal/page/global/terms-of-service/en |
| M1 | Meta for Developers, «Tokenless access to Meta oEmbed APIs» (15-06-2026) — https://developers.facebook.com/blog/post/2026/06/15/tokenless-access-to-meta-oembed-apis/ |
| M2 | Meta, Embed an Instagram Post (oEmbed) — https://developers.facebook.com/docs/instagram-platform/oembed |
| M3 | Meta, Meta oEmbed Read (feature) — https://developers.facebook.com/docs/features-reference/meta-oembed-read |
| M4 | Meta, oEmbed Read: campos retirados el 03-11-2025 — https://developers.facebook.com/docs/features-reference/oembed-read (resumen de búsqueda; no se leyó la página entera) |
| S1 | Comportamiento de los enlaces de la hoja para compartir (fuente secundaria) — https://sociavault.com/blog/short-links-to-real-post-url |
| N1 | Registro npm (`npm view`, 05-12-2026): react-native-webview, expo-share-intent, react-native-share-menu, expo-share-extension, react-native-receive-sharing-intent |
| I1 | InsForge, precios — https://insforge.dev/pricing |
| A1 | Asaas, Assinaturas — https://docs.asaas.com/docs/assinaturas |
| MP1 | Mercado Pago, Assinaturas — https://www.mercadopago.com.br/developers/pt/docs/subscriptions/overview |
| AP1 | Apple, App Review Guidelines (1.2, 3.1.1, 3.1.3, 4.2, 5.2) — https://developer.apple.com/app-store/review/guidelines/ |
| AP2 | Apple Newsroom, cambios de iOS en Brasil (06-2026) — https://www.apple.com/br/newsroom/2026/06/apple-announces-changes-to-ios-in-brazil/ |
| AP3 | Apple Developer Forums (casos de rechazo, no oficiales) — https://developer.apple.com/forums/thread/811018 , https://developer.apple.com/forums/thread/828238 |
| G1 | Google Play, política de pagos — https://support.google.com/googleplay/android-developer/answer/9858738 |
| L1 | Código de Defesa do Consumidor, Lei 8.078/1990, art. 36 — https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm |
| L2 | CONAR, Código y Guía de Publicidad por Influenciadores Digitales — http://www.conar.org.br/ (**NO VERIFICADO**: no se leyó en esta sesión) |

Pruebas en vivo hechas el 05-12-2026 (sin credenciales): oEmbed de TikTok con un vídeo público de la documentación y
con un id inventado (los dos devuelven 200); oEmbed de Instagram sin token con un post público (200) y con uno
inexistente (400, subcode 2207045).
