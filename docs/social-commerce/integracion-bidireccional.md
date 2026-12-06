# Centro de publicaciones comerciales multiplataforma (bidireccional) — diseño

Estado: **diseño e investigación** (05-12-2026, rama `work/rc-1.0`). No se cambió código ni migraciones, no se tocó el
proyecto remoto de InsForge y no se registró ninguna cuenta ni app en Meta, TikTok, Apple ni Google. Las migraciones
propuestas van **«después del motor financiero»**, como en `docs/social-commerce/diseno-ecosistema.md`.

Este documento **no repite** el diseño del ecosistema social. Lo amplía en tres direcciones:
- **Flow → redes**: publicar y compartir hacia afuera.
- **Enlaces comerciales inteligentes**: que lo publicado afuera vuelva a una reserva dentro de Flow.
- **Panel del proveedor**: qué pasó con cada publicación externa.

Lo que ya está resuelto allí se cita por sección (p. ej. «ecosistema §6»):
- la importación (oEmbed de Instagram sin token desde el 15-06-2026, reproductor de TikTok, hoja de compartir entrante);
- los planes y el veredicto 3.1.3(g);
- la moderación;
- las denuncias.

Marcas:
- **VERIFICADO**: leído en la fuente oficial el 05-12-2026.
- **NO VERIFICADO**: no hay fuente primaria, la fuente es contradictoria o falta probarlo en un dispositivo.

Las fuentes están al final, con sus identificadores (F1, F2…). Todas se consultaron el 05-12-2026.

---

## 1. Auditoría de lo que existe

| Elemento | Dónde | Estado real | Qué significa para este diseño |
| --- | --- | --- | --- |
| Publicaciones e historias | `supabase/migrations/202611170003_offer_posts.sql` | `connectical_offer_posts`: texto de 1 a 280 caracteres, enlace IG/TikTok validado con `connectical_social_platform`, moderación previa, historias de 24 h, 10 altas al día | Es la **publicación maestra** («crear una vez»). Las publicaciones externas cuelgan de ella (§4.1). No se crea otra entidad de contenido |
| Extensiones ya diseñadas | ecosistema §4 | Medios propios (`connectical_post_media`), caché oEmbed, eventos de contenido, denuncias, cuentas sociales declaradas (`connectical_provider_social_accounts`), planes y suscripciones | Se reutilizan. Este diseño añade conexiones OAuth, publicaciones externas, enlaces cortos y métricas externas |
| Subida de fotos | `functions/offer-media.ts` | Bucket **privado** `offer-media`, única vía de subida. JPEG, PNG o WebP leídos de los bytes; 5 MB; lados de 600 a 6.000 px; 20 subidas por ventana. Sirve **sin sesión solo lo aprobado**, con `Cache-Control: public, max-age=60` | Hay **una sola copia** del archivo. Instagram exige una URL pública y **solo JPEG** [F1]: se sirve el mismo objeto con un enlace firmado y temporal (§4.4). PNG y WebP necesitan un derivado JPEG para la API de Instagram |
| Compartir saliente | `src/screens/ReservationPortal.tsx:172` (`Share.share` del núcleo de RN) | Solo comparte texto | `Share.share` basta para compartir **texto con enlace** en las dos plataformas. Para **archivos**: en iOS acepta `url` local (**NO VERIFICADO** con fotos del bucket); en Android solo texto, así que hace falta un módulo propio (ecosistema §2 ya descarta las librerías sin mantenimiento) |
| Apertura de enlaces | `OfferFeed.tsx:16`, `FlowScreen.tsx:1076`, `LegalLinks.tsx` | `Linking.openURL` hacia fuera. **No hay manejo de enlaces entrantes** (`getInitialURL` no aparece en `src/`) | Las rutas entrantes son trabajo nuevo |
| Deep links en iOS | `ios/OfertasApp/Info.plist` | Sin `CFBundleURLTypes` ni `LSApplicationQueriesSchemes`; **ningún `.entitlements`** en el proyecto | No hay esquema propio, Universal Links ni consulta de `instagram-stories` |
| Deep links en Android | `android/app/src/main/AndroidManifest.xml` | Solo `MAIN/LAUNCHER`; `launchMode="singleTask"` (adecuado para recibir enlaces) | No hay `intent-filter` VIEW, `autoVerify` ni `ACTION_SEND` |
| Contrato OAuth | `docs/autenticacion-oauth.md` | PKCE del SDK de InsForge para el inicio de sesión. Retorno propuesto `buziosflow://auth/callback`, con la alternativa de Universal Links/App Links en un dominio propio. Nada configurado | El **mismo módulo** de sesión de autenticación (navegador del sistema) y el mismo esquema sirven para conectar redes (§4.6). Ojo: el OAuth social es otro contrato, con cliente confidencial en el servidor |
| Dominio | `docs/publicacion/identificadores-propuestos.md` | `buziosflow.com` propuesto y **no registrado**. Bundle ID de plantilla (`org.reactjs.native.example.OfertasApp` y `com.ofertasapp`); se propone `com.buziosflow.app` | Bloquea los enlaces permanentes, los archivos de asociación y las URL de privacidad que piden Meta y TikTok. Es el **primer elemento del camino crítico** |
| Atribución | `docs/estrategia/marketplace-integral.md` §5.1 | Propone `connectical_quotes.attribution_source` (`post:<id>`, `story:<id>`, …) y `attribution_post_id` como parámetro opcional de la nueva `create_quote` (migración 31) | Se añade el valor `link:<code>`. **Hueco**: `docs/finanzas/motor-financiero-bilateral.md` aún no recoge ese parámetro en la firma de la 31 (§473). Lo tiene que incorporar el equipo de finanzas |
| Métricas | Ecosistema §4.1 (`connectical_content_events`, eventos con `install_id`) frente a marketplace-integral §5.1 (`connectical_daily_counters`, contadores diarios sin identificador) | **Las dos propuestas no coinciden** | Para los clics web se usan **contadores diarios** (en la web no hay `install_id`). Hay que reconciliar las dos antes de la migración (decisión técnica, no del CEO) |
| `docs/analitica/social-analytics.md`, `docs/expansion/flow-shopping.md` | — | **No existen** | Nada que reutilizar |
| Schedules de InsForge | `docs/despliegue-fotos.md` (`offer-media-cleanup`) | Ya se usan | La cola de publicación usa el mismo mecanismo. **Los schedules no reintentan** [F20]: los reintentos los gestiona la tabla |

---

## 2. Matriz de capacidades por plataforma y mecanismo

Las horas son de ingeniería, sin contar las esperas de revisión. El coste de API es 0 en todos los casos; ninguna
plataforma publica un precio (**NO VERIFICADO** formalmente). Los tiempos de aprobación **no están documentados en
ninguna plataforma** (**NO VERIFICADO**). Como supuesto de planificación: Meta 2-6 semanas (Business Verification + App
Review), TikTok 2-4 semanas de auditoría.

| # | Plataforma · mecanismo | Qué permite | Restricciones clave | Aprobación | Tipo de cuenta | ¿Enlace pulsable? | Dependencias | Horas | Riesgo |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | **Enlace inteligente + copiar enlace** (propio) | Un enlace por proveedor, oferta, publicación y promoción; página web de respaldo; abre la app | Solo es pulsable donde la red lo permite: bio, sticker manual, WhatsApp, Facebook | Ninguna | — | En la bio de IG/TikTok, en el sticker manual de Stories, en WhatsApp y en Facebook | Dominio, alojamiento, migración | 42 (B1-B4) | Bajo |
| 2 | **Universal Links (iOS) / App Links (Android)** | El enlace abre la app directamente en la oferta | AASA y `assetlinks.json` en `/.well-known/`, HTTPS, sin redirecciones, `application/json` [F17, F18]. Android 15+ reverifica [F17]. Con Play App Signing hay que usar el SHA-256 de Play Console [F17] | Ninguna | Apple Developer (Team ID) y Play Console | — | Dominio, bundle ID definitivo, alojamiento de `/.well-known/` | 12 | Medio: el alojamiento de `/.well-known/` está **NO VERIFICADO** (§4.7) |
| 3 | **Hoja de compartir del sistema** (texto + enlace) | Enviar a WhatsApp, Instagram DM, Facebook o copiar | Instagram/TikTok pueden ignorar el texto que acompaña a una imagen (**NO VERIFICADO**): la leyenda se copia al portapapeles antes de abrir la hoja | Ninguna | — | Sí en WhatsApp y Facebook | `Share.share` (ya existe) | 4 | Bajo |
| 4 | **Hoja del sistema con archivo** (foto de la oferta) → IG Feed/Stories, TikTok, WhatsApp | El proveedor termina de publicar en la app oficial con su cuenta | IG Feed por intent `ACTION_SEND` (`image/*`, `video/*`) en Android y archivo `.ig` en iOS [F4]. Imágenes JPEG/GIF/PNG; vídeo MP4/MKV de 3 s a 10 min [F4] | Ninguna | Cualquiera | No en el feed. En Stories, solo si el usuario añade el sticker a mano | Módulo nativo Android (FileProvider) e iOS (`Share.share` con `url` o módulo) | 14 | Bajo-medio: el comportamiento exacto de cada app destino está **NO VERIFICADO** en un dispositivo |
| 5 | **Instagram Sharing to Stories** (`instagram-stories://share`) | Abre el editor de Stories con nuestro fondo y sticker (tarjeta de la oferta) | **Exige el Facebook App ID** (`source_application`) desde 2023. iOS: pasteboard y `LSApplicationQueriesSchemes`. Android: `com.instagram.share.ADD_TO_STORY` con content URI local. Fondo 9:16 de al menos 720×1280; vídeo de hasta 20 s [F3]. **No hay parámetro de sticker de enlace** (no consta en la doc; ausencia **VERIFICADA**, prohibición explícita **NO VERIFICADO**) | Registrar una app de Meta; **sin App Review** para este uso (**NO VERIFICADO** explícito) | Cualquiera | Solo con sticker manual: el proveedor pega el enlace copiado | App de Meta (ID), módulo nativo pequeño | 12 | Bajo |
| 6 | **Instagram Content Publishing API** (Instagram API with Instagram Login) | Publicar foto, carrusel (hasta 20), Reels y Stories desde el servidor; consultar el estado | Solo cuentas **Business o Creator**; con Instagram Login no hace falta Página [F2]. Scopes `instagram_business_basic` + `instagram_business_content_publish` [F1]. **100 publicaciones por API en 24 h** (la misma página dice 50 en la parte de carruseles: se asume **50**), consultable con `content_publishing_limit` [F1]. **URL pública obligatoria** (Meta descarga el archivo) y **solo JPEG** [F1]. Sondeo del contenedor 1 vez por minuto durante 5 min como máximo. Token long-lived de 60 días, renovable con más de 24 h de antigüedad [F6]. Contenido de marca (`is_paid_partnership`) solo con Facebook Login [F1] | **Advanced Access**: App Review con screencast en inglés + **Business Verification** [F5, F7]. Standard Access sin revisión, solo para cuentas con rol en la app [F5] | Business/Creator | **No** en la leyenda (**NO VERIFICADO** en la doc oficial; comportamiento conocido) | Dominio (URL de privacidad y de borrado de datos), CNPJ, cola, almacén de tokens | 110 | Alto: plazos de revisión, rechazo del screencast, cambios de API |
| 7 | **Instagram Insights API** | Métricas por medio: views, reach, likes, comments, saved, shares; en Stories, `link_clicks` | `instagram_business_manage_insights`. Hasta **48 h de retraso**; algunas métricas no existen con menos de 100 seguidores; Stories solo durante 24 h; sin insights por elemento de carrusel; `impressions` deprecada [F8] | Igual que el 6 (en la misma revisión) | Business/Creator | — | Conexión del 6 | 20 | Medio |
| 8 | **Instagram oEmbed** (importación) | Ya diseñado en ecosistema §2 | Prohibido derivar analítica de los metadatos [F9] | Sin token desde el 15-06-2026 (ecosistema [M1]) | — | — | — | 0 (ya contado) | — |
| 9 | **TikTok Share Kit** (SDK nativo) | Abre el editor de TikTok con fotos/vídeos locales (iOS: hasta 35 imágenes o 12 vídeos) [F10, F11] | iOS: medios en la **fototeca** (identificadores locales) y permiso de galería. Android: FileProvider + `grantUriPermission` [F11]. **No hay SDK oficial para RN** (**NO VERIFICADO**, no se menciona): habría que hacer un puente propio en Swift y Kotlin | `client_key`, producto Share Kit añadido en la app; revisión específica **NO VERIFICADO** | Cualquiera | No | App de TikTok, dos SDK nativos | 24 | Medio |
| 10 | **TikTok Content Posting API** | **Direct Post** (`video.publish`) o **Upload to inbox** (`video.upload`, borrador que el usuario termina en TikTok); fotos solo por URL | **Sin auditoría, todo queda privado y la cuenta tiene que ser privada** [F12]. 6 peticiones/min por token; inbox: 5 pendientes en 24 h; tope diario de publicaciones sin cifra (`spam_risk_too_many_posts`, **NO VERIFICADO**) [F12, F13]. `PULL_FROM_URL` exige un **dominio o prefijo verificado** y no sigue 3xx [F14]. Fotos JPEG/WebP de hasta 20 MB. **UX obligatoria**: apodo del creador, privacidad sin valor por defecto, interruptor de contenido comercial («Your brand» / «Branded content»), confirmación de uso de música, vista previa, interacciones desmarcadas; **prohibido añadir logo o marca de agua promocional** [F15] | Login Kit + **auditoría** de la app | Cualquiera (Direct Post según `creator_info`) | No | Dominio verificado (DNS) para las fotos, almacén de tokens, cola | 70 | Alto: la auditoría y la UX obligatoria; las fotos dependen del dominio verificado |
| 11 | **TikTok Display API** | Perfil y vídeos públicos propios con `view_count`, `like_count`, `comment_count`, `share_count` [F16] | Scopes `user.info.basic`, `video.list`; cuáles necesitan revisión **NO VERIFICADO** | Login Kit | Cualquiera | — | Conexión del 10 | 12 | Medio |
| 12 | **Facebook Pages API** | Publicar texto + **enlace pulsable** (`/feed` con `link`), fotos y programación (de 10 min a 30 días) [F19] | `pages_manage_posts`, `pages_read_engagement` y tareas CREATE_CONTENT en la Página [F19] | App Review + Business Verification [F7] | Página de Facebook | **Sí** | Facebook Login for Business (otro flujo distinto del de Instagram Login) | 24 | Medio: poco uso de Facebook entre los turistas (**NO VERIFICADO**) |

**Qué enlaces son pulsables** (es lo que se le dice al proveedor):

| Destino | ¿Pulsable? | Qué hace Flow |
| --- | --- | --- |
| Pie de foto del feed de IG y descripción de TikTok | No (**NO VERIFICADO** como texto oficial) | El texto propuesto dice «link na bio» y Flow le da al proveedor su enlace de perfil `/p/<code>` para la bio |
| Stories de Instagram | Solo con el sticker de enlace que el usuario añade a mano | Copia el enlace antes de abrir Instagram e indica «pega el enlace en el sticker» |
| Facebook Pages | Sí | Lo resuelve la API (Futura) o la hoja del sistema |
| WhatsApp | Sí | Hoja del sistema |

Nunca se promete un enlace pulsable donde no existe.

---

## 3. Nivel Básico frente a Nivel Avanzado

### 3.1 Nivel Básico: sin OAuth y sin revisión de apps

| # | Entregable | Horas |
| --- | --- | --- |
| B1 | Tabla `connectical_short_links` + RPC idempotente `connectical_provider_get_link(target_type, target_id, channel, campaign)` (devuelve el mismo código si ya existe) + revocación | 8 |
| B2 | Función `link` (resolución): código → destino calculado en la base. Página de respaldo ES/PT/EN con OG propias (foto aprobada de la oferta, título, «desde R$ X» del motor de cotización, disponibilidad), botones «Abrir en la app» y de las tiendas. Estados: vigente, no disponible y revocado (410). Contadores de clic | 16 |
| B3 | Botones **«Copiar enlace»** y **«Compartir»** en el portal del proveedor (perfil, oferta, publicación, promoción) y «Compartir» en el detalle de oferta del turista. El canal se fija según el botón que se pulsa. Dependencia `@react-native-clipboard/clipboard` (el núcleo de RN ya no trae portapapeles; **NO VERIFICADO**: versión compatible con 0.88) | 8 |
| B4 | Rutas entrantes en la app: esquema `buziosflow://` + `getInitialURL`/evento `url` → detalle de oferta, perfil o publicación; `attribution_source = 'link:<code>'` al cotizar (último toque, 24 h, en memoria, regla de marketplace-integral §5.1) | 10 |
| B5 | Universal Links + App Links: entitlement `applinks:`, AASA, `assetlinks.json`, `intent-filter` con `autoVerify`, prueba en un iPhone y un Android reales | 12 |
| B6 | «Compartir con foto»: módulo Android (FileProvider + `ACTION_SEND`) e iOS (archivo temporal + hoja); **la leyenda se copia al portapapeles** con el aviso «Texto copiado: pégalo en Instagram/TikTok» | 14 |
| B7 | Generador de texto por destino: descripción, precio y promoción vigentes del motor (nunca escritos a mano), enlace o «link na bio», límites de longitud y aviso de publicidad («#publi» / «Publicidade») | 6 |
| B8 | Panel básico: clics por enlace y canal, aperturas de la app, cotizaciones y reservas atribuidas (`link:`), con los contadores de marketplace-integral §5.1 | 10 |
| B9 | Campañas: el proveedor crea `campaign` (slug) y obtiene un enlace por canal; QR del enlace para recepción y material impreso (dependencia SVG, **NO VERIFICADO**: si `react-native-svg` ya está en el proyecto) | 8 |
| B10 | Pruebas: SQL de integración (códigos, revocación, aislamiento entre proveedores), Jest, función en el laboratorio y recorrido en dispositivo | 16 |
| | **Total Básico** | **≈ 108 h** |

### 3.2 Nivel Avanzado: OAuth, APIs de publicación e insights

| # | Entregable | Horas |
| --- | --- | --- |
| A1 | Trámites técnicos de Meta: app, Instagram Login, URL de privacidad, de condiciones y de **solicitud de borrado de datos** y *deauthorize*, testers, screencast en inglés para la revisión | 16 |
| A2 | Conector OAuth en el servidor: función `social-oauth` (`/start`, `/callback/<platform>`), `state` de un solo uso y PKCE donde la plataforma lo admita, intercambio con el `client_secret` en secretos, regreso a la app (§4.6). Módulo nativo de sesión de autenticación **compartido** con el login OAuth (`docs/autenticacion-oauth.md`) | 24 |
| A3 | Almacén de tokens: cifrado AES-256-GCM en la función con clave en secretos de InsForge, `key_version` y rotación, renovación programada, desconexión y revocación, borrado con la baja de cuenta | 16 |
| A4 | Cola de publicación: `connectical_external_publications` como cola (estado, `next_attempt_at`), schedule cada minuto, reclamo con `for update skip locked`, idempotencia por fases (§4.3), espera exponencial y errores normalizados | 32 |
| A5 | Instagram: foto, carrusel y Story de imagen por API; derivado JPEG; URL firmada temporal del mismo objeto; sondeo del contenedor; control con `content_publishing_limit` | 22 |
| A6 | Insights de Instagram: tarea diaria por publicación externa durante 30 días, más la ventana de 24 h de las Stories | 20 |
| A7 | UX del compositor con destinos por API, estados, «Reintentar» y «Reconectar» | 20 |
| A8 | Pruebas con cuentas propias (Standard Access) y piloto con proveedores como testers | 20 |
| | **Subtotal Avanzado (Instagram)** | **≈ 170 h** |
| A9 | TikTok: Login Kit, Upload to inbox primero y Direct Post tras la auditoría, UX obligatoria [F15], verificación DNS del dominio para fotos por URL, Display API | 82 |
| A10 | TikTok Share Kit (puente nativo propio) | 24 |
| A11 | Facebook Pages (Facebook Login for Business, `pages_manage_posts`, enlace pulsable y programación nativa) | 24 |
| A12 | Programación propia (`scheduled_for` en la cola) para IG y TikTok | 10 |
| A13 | Reels y vídeo por API: depende de los vídeos propios (fase 2 de ecosistema §3, 32 h) | 16 |
| | **Total Avanzado completo** | **≈ 326 h** |

---

## 4. Arquitectura

Patrón de la casa (ecosistema §4):
- RLS activado y `revoke all … from public, anon, authenticated`;
- acceso solo por RPC `security definer` con `search_path` fijo;
- auditoría de admin;
- errores traducidos ES/PT/EN.

**El cliente nunca ve un token de red social.**

### 4.1 Modelo de datos

```sql
-- Básico ----------------------------------------------------------------------------------------------
-- Enlace corto con ID opaco. El destino SIEMPRE se calcula desde (target_type, target_id); no existe ningún
-- campo ni parámetro con una URL de destino libre.
connectical_short_links (
  code text primary key check (code ~ '^[A-Za-z0-9]{10}$'), -- 10 base62 aleatorios (≈59 bits), generados en el servidor
  provider_id uuid not null references connectical_providers on delete cascade,
  target_type text not null check (target_type in ('provider','offer','post','promotion')),
  target_id uuid not null,               -- validado en la RPC: tiene que ser del mismo proveedor
  channel text not null check (channel in ('instagram_bio','instagram_story','instagram_post','tiktok_bio',
                                           'tiktok_post','whatsapp','facebook','copy','qr','other')),
  campaign text not null default '' check (campaign ~ '^[a-z0-9-]{0,40}$'),
  created_by uuid, created_at timestamptz default now(),
  revoked_at timestamptz, revoked_reason text,
  unique (target_type, target_id, channel, campaign)   -- idempotente: pedirlo dos veces da el mismo código
);
-- Clics: SIN tabla por evento. Métricas 'link_click', 'link_preview' (rastreadores de vista previa),
-- 'link_app_open' en connectical_daily_counters (marketplace-integral §5.1) con ref = code. Atribución en
-- connectical_quotes.attribution_source = 'link:<code>'.

-- Avanzado --------------------------------------------------------------------------------------------
connectical_social_connections (
  id uuid pk, provider_id uuid not null references connectical_providers on delete cascade,
  platform text check (platform in ('instagram','tiktok','facebook_page')),
  external_account_id text not null, handle text, account_type text,      -- business | creator | page
  granted_scopes text[] not null,
  status text check (status in ('active','expired','revoked','error')),
  access_token_ct bytea, access_token_iv bytea, refresh_token_ct bytea, refresh_token_iv bytea,
  key_version smallint not null,
  access_expires_at timestamptz, refresh_expires_at timestamptz, last_refreshed_at timestamptz,
  connected_by uuid, connected_at timestamptz, disconnected_at timestamptz
  -- índice único parcial (platform, external_account_id) where status='active':
  -- una cuenta de IG no puede estar conectada a dos proveedores
);
-- Al conectar se marca verified_at en connectical_provider_social_accounts (ecosistema §4.1): la verificación
-- de la cuenta pasa a ser automática.

connectical_oauth_states (
  state text pk,                       -- 32 bytes aleatorios en base64url
  provider_id uuid, user_id uuid, platform text,
  code_verifier_ct bytea, code_verifier_iv bytea,      -- PKCE en el servidor (cliente confidencial)
  created_at timestamptz, expires_at timestamptz,      -- 10 min
  used_at timestamptz                                  -- un solo uso
);

-- Una fila por (publicación maestra × destino). También es la cola de trabajos.
connectical_external_publications (
  id uuid pk, post_id uuid not null references connectical_offer_posts on delete cascade,
  provider_id uuid not null,
  platform text, format text check (format in ('feed_photo','carousel','story','reel','video','page_post')),
  mode text check (mode in ('api','native_share','manual')),
  connection_id uuid null references connectical_social_connections,       -- solo en mode='api'
  caption text check (char_length(caption) <= 2200),
  media_ids uuid[] not null default '{}',             -- connectical_post_media: referencias, nunca copias
  short_link_code text references connectical_short_links,
  revision int not null,                               -- revisión de la publicación maestra que se publicó
  idempotency_key text unique not null,                -- sha256(post_id|platform|format|connection_id|revision)
  status text check (status in ('draft','queued','creating','created','publishing','published',
                                'needs_action','failed','canceled','shared_manually')),
  external_container_id text,                          -- IG: id del contenedor; TikTok: publish_id
  external_media_id text, external_permalink text,
  attempts int default 0, next_attempt_at timestamptz, locked_until timestamptz,
  last_error_code text, last_error_message text,       -- saneado: sin tokens ni URLs firmadas
  scheduled_for timestamptz, published_at timestamptz,
  created_by uuid, created_at timestamptz, updated_at timestamptz
);

connectical_external_insights (
  external_publication_id uuid references connectical_external_publications on delete cascade,
  metric text, value bigint, as_of date, fetched_at timestamptz,
  primary key (external_publication_id, metric, as_of)
);
```

**Sin duplicar archivos**:
- Cada foto o vídeo propio existe **una sola vez** en `offer-media` (`connectical_post_media`).
- Añadir `sha256` a `connectical_post_media`, con `unique (provider_id, sha256)`: volver a subir el mismo archivo devuelve el registro existente.
- Lo importado de IG/TikTok es **solo una referencia**: URL canónica + oEmbed (ecosistema §2). Nunca se descarga.
- Lo publicado por API lo copia la plataforma de destino; eso es inevitable y es la plataforma quien lo guarda, no nosotros.
- La única representación adicional es el **derivado JPEG** para la API de Instagram, cuando el original es PNG o WebP: se genera una vez, se vincula al original y se borra con él.

**Cierre del ciclo (bidireccional)**: después de un «compartido manualmente», el proveedor puede pegar el permalink resultante, o traerlo desde la hoja de compartir entrante (ecosistema, fase 2). En ese caso:
- se guarda en `external_permalink`;
- se ofrece convertirlo en la inserción oEmbed de la publicación de Flow, sin subir nada de nuevo.

### 4.2 Funciones y tareas

| Pieza | Tipo | Quién | Qué hace |
| --- | --- | --- | --- |
| `connectical_provider_get_link` | RPC | Proveedor activo | Valida que el destino es suyo y está publicado o aprobado; devuelve el código existente o crea uno |
| `connectical_provider_revoke_link` | RPC | Proveedor y admin | Revoca; la página muestra 410 |
| `connectical_resolve_link(code)` | RPC (solo clave de servicio) | Función `link` | Devuelve el destino **solo si está vigente**: oferta publicada, proveedor activo, publicación aprobada y visible, promoción dentro de fechas. Si no, devuelve el estado y las alternativas del mismo proveedor |
| `link` | Edge (pública) | Cualquiera | HTML de respaldo, contadores, cabeceras de seguridad (§6) |
| `connectical_provider_queue_publication` | RPC | Proveedor con plan y conexión | Crea las filas (`idempotency_key`). La publicación maestra tiene que estar **aprobada** (moderación de ecosistema §4.5). Comprueba el cupo del plan |
| `social-oauth` | Edge | Proveedor (`/start`), plataforma (`/callback`) | §4.6 |
| `social-publisher` | Edge + schedule `* * * * *` | Clave de servicio | Reclama hasta N filas `queued` o `creating` con `next_attempt_at <= now()` y avanza cada una una fase |
| `social-token-refresh` | Edge + schedule diario | Clave de servicio | IG: renueva los tokens con más de 24 h y menos de 60 días [F6]. Marca `expired` y avisa al proveedor si falla |
| `social-insights-sync` | Edge + schedule diario | Clave de servicio | Insights de los últimos 30 días; Stories cada hora mientras duran 24 h |

### 4.3 Idempotencia y reintentos sin duplicar

El riesgo principal es **publicar dos veces** si la función cae entre «publicar» y «guardar el resultado». Para evitarlo se publica en fases. Cada fase persiste su resultado antes de pasar a la siguiente.

1. **`queued → creating`**: se crea el contenedor de IG (`POST /<ig_id>/media`) o se inicializa TikTok, y se guarda
   `external_container_id`. Si la función cae antes de guardarlo, el siguiente intento crea otro contenedor. Eso es
   inocuo: los contenedores no publicados caducan solos (**NO VERIFICADO**: plazo exacto).
2. **`created`**: se sondea el estado del contenedor (como mucho 1 vez por minuto durante 5 min [F1]) hasta `FINISHED`.
3. **`publishing`**: **antes** de llamar a `media_publish` se marca la fila como `publishing` y se confirma. Después se
   llama y se guarda `external_media_id`.
4. **Recuperación**: si una fila sigue en `publishing` sin `external_media_id`, **no se vuelve a llamar a publicar a
   ciegas**. Primero se consulta el estado del contenedor (en IG pasa a `PUBLISHED`, **NO VERIFICADO**) o
   `publish/status/fetch` en TikTok. Si consta como publicado, se recupera el id. Si no se puede determinar, la fila
   pasa a `needs_action` («Revisa tu Instagram: ¿se publicó?») en vez de duplicar.
5. **Errores**:
   - transitorios (5xx, límite de frecuencia): `attempts + 1` y `next_attempt_at = now() + 2^attempts min`, con un
     máximo de 6 intentos, y luego `failed`;
   - permanentes (token inválido, permiso retirado, medio rechazado): `needs_action` o `failed`, sin reintento;
   - antes de reintentar en IG se comprueba `content_publishing_limit`.
6. **Reintento manual**: no crea otra fila. Reutiliza la misma (misma `idempotency_key`). Una edición de la publicación
   maestra sube `revision`, y una nueva publicación externa de esa revisión es explícitamente otra fila.
7. **Concurrencia**: el reclamo usa `locked_until` + `for update skip locked`, así que dos ejecuciones del schedule no
   toman la misma fila.

### 4.4 Medios hacia las APIs

- **Instagram**: la URL tiene que ser pública cuando Meta la descarga [F1]. La ruta de servicio de `offer-media` ya
  entrega sin sesión lo **aprobado**. Se añade un parámetro de **firma HMAC con caducidad** (p. ej. 1 h, clave en
  secretos) para servir el derivado JPEG de una publicación aprobada a quien tenga la firma. Sin redirecciones.
- **TikTok, fotos**: solo `PULL_FROM_URL` desde un dominio o prefijo verificado [F12, F14]. El host de InsForge
  (`*.insforge.app`) no se puede verificar por DNS. Hace falta servir los medios a través de `buziosflow.com/m/…`
  (reescritura en el alojamiento, **NO VERIFICADO** en InsForge Sites) o verificar un prefijo de URL (**NO VERIFICADO**
  que sea posible sin DNS).
- **TikTok, vídeo**: `FILE_UPLOAD` en bloques de 5 a 64 MB [F12]. Los límites de memoria y tiempo de las funciones de
  InsForge están **NO VERIFICADOS**: riesgo para vídeos grandes, y otra razón para dejar TikTok en Futura.

### 4.5 Enlaces cortos: formato y página de respaldo

**Formato**:
- `https://buziosflow.com/p/<code>`: perfil del proveedor. Es **el enlace de la bio**, uno por proveedor y canal.
- `https://buziosflow.com/o/<code>`: oferta, publicación o promoción. La letra es estética; el destino lo decide la fila.

**Canal y campaña** viajan dentro del código, no como `utm_*` en la URL:
- así no se pueden falsificar ni hace falta validarlos;
- los `utm_*` que lleguen se **ignoran** para el enrutamiento;
- solo se cuenta `utm_source` si está en la lista cerrada de canales.

**Página de respaldo** (sin la app, o en el navegador interno de Instagram/TikTok, donde los Universal Links a menudo no
saltan, **NO VERIFICADO**):
- foto aprobada, título, «desde R$ X, tasas incluidas» calculado por el motor;
- próxima fecha con cupo;
- «Abrir en Búzios Flow» (`buziosflow://o/<code>`, o la tienda si no está instalada);
- con el enlace no vigente: «Esta oferta ya no está disponible» + otras ofertas **del mismo proveedor**. Nunca otro destino.

**Vistas previas**: las etiquetas OG se generan **en el servidor**, porque WhatsApp e Instagram no ejecutan JS. Las
peticiones de rastreadores (`facebookexternalhit`, `WhatsApp`, etc.) cuentan como `link_preview` y no como clic.

**Instalación diferida**: Android permite pasar `referrer=<code>` a la ficha de Play (Install Referrer API, oficial y
gratuita; **NO VERIFICADO** en esta sesión). iOS no tiene un equivalente sin huellas digitales, que no usamos. Queda en
Segunda etapa solo para Android.

### 4.6 Flujos OAuth y retorno

```
App (proveedor)             social-oauth (Edge)                 Instagram / TikTok
  | POST /start {platform}  -> crea state (10 min, 1 uso) + PKCE
  |                           <- {authorizeUrl}
  | abre navegador del sistema (ASWebAuthenticationSession / Custom Tabs; nunca WebView)
  |-------------------------------------------------------------> consentimiento (scopes mínimos)
  |                          GET /callback/<platform>?code&state <-
  |                           valida state (no usado, no caducado, mismo user), canjea code con client_secret,
  |                           cambia a token long-lived (IG), cifra y guarda, audita
  |   <- 302 buziosflow://social/connected?result=ok|denied|error   (sin token, sin code, sin ids)
  | refresca "Redes conectadas" vía RPC
```

- Para Meta y TikTok, `redirect_uri` es **HTTPS**: `https://buziosflow.com/oauth/callback/<platform>`, reescrito a la
  función, o directamente la URL de la función si el alojamiento no reescribe (**NO VERIFICADO**: si Meta acepta un
  dominio de InsForge en la app; sí acepta cualquier HTTPS registrado, con la misma reserva).
- El retorno a la app reutiliza el esquema `buziosflow://` y el módulo de sesión de autenticación de
  `docs/autenticacion-oauth.md`. Diferencias con el login de InsForge:
  - aquí el verificador PKCE y el `client_secret` **se quedan en el servidor** (cliente confidencial);
  - la app solo recibe un resultado.
- `ASWebAuthenticationSession` intercepta el esquema de retorno aunque no esté registrado. En Android hace falta un
  `intent-filter` VIEW para `buziosflow://social/*`.
- **Desconexión**: «Desconectar» → revocación en la plataforma si existe endpoint (TikTok `oauth/revoke`, **NO
  VERIFICADO**; en IG no hay revocación documentada en lo leído) → borrado del texto cifrado → `revoked`. Además se
  procesa la *deauthorize callback* y la solicitud de borrado de datos de Meta.

### 4.7 Dominio, alojamiento y archivos de asociación

| Ruta en `buziosflow.com` | Contenido | Dónde |
| --- | --- | --- |
| `/.well-known/apple-app-site-association` | `applinks` para `/o/*`, `/p/*`, `/app/*`; excluye `/oauth/*`, `/legal/*` y `/m/*`. Sin extensión, `application/json`, sin redirecciones; Apple lo cachea en su CDN (`?mode=developer` para pruebas) | Estático (**NO VERIFICADO**: la página de Apple no cargó, son datos de memoria [F18]) |
| `/.well-known/assetlinks.json` | `delegate_permission/common.handle_all_urls` con el paquete `com.buziosflow.app` y el **SHA-256 de Play App Signing** | Estático [F17] |
| `/p/*`, `/o/*` | Página de respaldo con OG | Función `link` |
| `/oauth/callback/*` | Retorno OAuth | Función `social-oauth` (Avanzado) |
| `/legal/*` | Privacidad, condiciones y borrado de datos (las piden Meta y TikTok) | Estático |
| `/m/*` | Medios con firma (solo para TikTok por URL) | Función `offer-media` (Futura) |

**Alojamiento sin coste nuevo**:
- InsForge ofrece **Sites**: despliegue estático o de frontend sobre Vercel con URL `<appkey>.insforge.site` y dominio
  propio por CNAME [F21].
- Las **funciones** se sirven solo bajo `/functions/<name>` [F22]. No pueden publicar `/.well-known/` en la raíz del
  dominio, así que los archivos de asociación **tienen que ir en Sites**.
- **NO VERIFICADO**:
  - que Sites sirva `/.well-known/` con `application/json` y sin redirecciones;
  - que admita reescrituras de `/o/*` → función;
  - su precio o cupo en el plan actual.

  Hay que comprobarlo en el laboratorio antes de comprometerse.
- Plan B, si Sites no reescribe:
  - la página `/o/<code>` es un HTML estático que pide el destino en JSON a la función `link`. Las vistas previas de
    WhatsApp serían entonces genéricas (sin foto ni precio de la oferta);
  - alternativa con vista previa correcta: un CDN gratuito con reescrituras. **Exige abrir una cuenta nueva: decisión
    del CEO** y no se hace aquí.

**Dominio**: `buziosflow.com` (o `.com.br` con CNPJ), según `identificadores-propuestos.md` §6. Coste anual de registro
**NO VERIFICADO** (no se consultó a ningún registrador). Es el único gasto nuevo, y ya estaba previsto para el bundle ID.

---

## 5. Experiencia de uso

### 5.1 Centro de publicaciones del proveedor: crear una vez y elegir destinos

1. **Crear**: el compositor actual (ecosistema §5.2): origen (pegar enlace, foto, vídeo en fase 2), oferta, promoción,
   texto y declaración de derechos. El resultado es la publicación maestra en Flow (moderación previa).
2. **Vista previa por plataforma**: pestañas Flow · Instagram (feed 4:5, Story 9:16) · TikTok (9:16) · WhatsApp
   (texto + vista previa del enlace) · Facebook. Cada una muestra:
   - el recorte y el texto generado (precio del motor, «link na bio» o el enlace según el destino, etiqueta de publicidad);
   - el **mecanismo** con un distintivo claro:
     - «Publicación automática» (API conectada);
     - «Terminas en la app de Instagram» (hoja del sistema / Stories);
     - «Copiar texto y enlace».
3. **Destinos**: casillas. Las de API aparecen solo si la red está conectada y el plan lo incluye. Si no lo incluye, se
   muestra «Disponible en Elite», **sin precio ni botón de compra** (veredicto de ecosistema §7.2). TikTok por API
   añade los controles obligatorios [F15]: apodo de la cuenta, privacidad **sin valor por defecto**, interruptor «Tu
   marca» (recomendado para un negocio propio) y confirmación de uso de la música.
4. **Revisar y confirmar**: resumen por destino y consentimiento explícito.
5. **Publicar o compartir**:
   - API: «En cola».
   - Nativo: secuencia guiada, un destino tras otro. Se copia el texto, se abre Instagram o la hoja, y al volver:
     «¿Lo publicaste?» → «Sí» (`shared_manually`; opcional, pegar el enlace de la publicación) o «Ahora no».
6. **Estado**: lista por destino con En cola · Publicando · Publicado (Ver en Instagram) · Requiere acción (Reconectar /
   Revisar) · Falló (Reintentar) · Compartido manualmente.

### 5.2 Panel del proveedor

| Pestaña | Contenido | Fuente | Nivel |
| --- | --- | --- | --- |
| Publicaciones | Publicaciones de Flow con su estado de moderación y, debajo, sus publicaciones externas con estado | `offer_posts` + `external_publications` | Básico (las externas manuales) / Avanzado |
| Enlaces y campañas | Enlace de bio, enlaces por oferta, publicación y campaña, «Copiar», QR, revocar | `short_links` | Básico |
| Redes conectadas | Cuenta, tipo, permisos concedidos, caducidad, «Reconectar», «Desconectar» | `social_connections` | Avanzado |
| Rendimiento en Flow | Vistas, clics por red y canal, aperturas de la app, cotizaciones, **reservas e importe atribuidos** por publicación, enlace y campaña | Contadores + `attribution_source` (marketplace-integral §5.1) | Básico (totales) / Premium-Elite (por campaña y canal) |
| Datos de las redes | Alcance, views, likes, guardados y `link_clicks` de Stories, con la etiqueta «Datos de Instagram, hasta 48 h de retraso» | `external_insights` | Avanzado |
| Tu plan | Plan, cupos usados y «este mes: N reservas y R$ X atribuidos a tus publicaciones y enlaces» (descriptivo, sin promesas de retorno) | Suscripciones (ecosistema §4.1) + atribución | Básico |

**Nunca se suman métricas internas y externas** (miden cosas distintas). Las métricas de oEmbed no se usan jamás (lo
prohíbe Meta [F9]).

### 5.3 Textos clave ES/PT (el EN sigue el sistema actual de textos)

| Clave | ES | PT |
| --- | --- | --- |
| `links.copy` | Copiar enlace | Copiar link |
| `links.copied` | Enlace copiado | Link copiado |
| `links.bio_hint` | Instagram y TikTok no permiten enlaces en el texto: pon este enlace en tu bio | Instagram e TikTok não permitem links na legenda: coloque este link na sua bio |
| `links.story_hint` | En tu Story, añade el sticker «Enlace» y pega el enlace copiado | No seu Story, adicione o adesivo «Link» e cole o link copiado |
| `share.caption_copied` | Texto copiado: pégalo en {red} | Texto copiado: cole no {rede} |
| `share.did_you_post` | ¿Lo publicaste? | Você publicou? |
| `pub.status.queued` / `published` / `needs_action` / `failed` / `manual` | En cola / Publicado / Requiere acción / Falló / Compartido por ti | Na fila / Publicado / Requer ação / Falhou / Compartilhado por você |
| `pub.reconnect` | Tu conexión con {red} caducó. Reconéctala | Sua conexão com {rede} expirou. Reconecte |
| `link.unavailable` | Esta oferta ya no está disponible. Mira otras de {proveedor} | Esta oferta não está mais disponível. Veja outras de {fornecedor} |

---

## 6. Seguridad y cumplimiento

**Tokens**
- [ ] Cifrado AES-256-GCM **en la función**, con clave en los secretos de InsForge (`SOCIAL_TOKEN_KEY_V<n>`; los
      secretos van cifrados y pueden caducar [F23]) y `key_version` para rotarla sin cortes. La clave no se pasa
      nunca a SQL (por eso no se usa `pgcrypto`: la clave aparecería en las sentencias o en los registros).
- [ ] Columnas cifradas sin `grant` a `anon` ni a `authenticated`. Ninguna RPC devuelve tokens. Solo las funciones con
      la clave de API los leen.
- [ ] Nada de tokens, `code`, `state` ni URLs firmadas en registros, errores (`last_error_message` saneado) ni en la
      URL de retorno a la app.
- [ ] Caducidad: tarea de renovación, `expired` y aviso. Revocación: desconexión, *deauthorize callback* de Meta y
      borrado con la baja de cuenta (extender `202612040001`).

**Permisos mínimos**: Instagram, solo `instagram_business_basic`, `instagram_business_content_publish` y
`instagram_business_manage_insights`. TikTok, solo `user.info.basic`, `video.upload` (primero), `video.publish` (tras
la auditoría) y `video.list`. Nada de mensajes, comentarios ni anuncios.

**Aislamiento entre proveedores**
- [ ] Toda RPC filtra por el proveedor del usuario de la sesión.
- [ ] Pruebas SQL de que el proveedor A no puede:
  - crear un enlace a una oferta de B;
  - encolar una publicación externa con una conexión de B;
  - ver métricas de B.
- [ ] Índice único que impide conectar la misma cuenta de IG a dos proveedores.

**Enlaces**
- [ ] IDs opacos de 10 caracteres base62 aleatorios (≈59 bits; no se pueden enumerar).
- [ ] **Sin parámetro de destino**: ni redirección abierta ni URL libre.
- [ ] Límite de frecuencia por IP en la función.
- [ ] HTML de respaldo con `Content-Security-Policy` estricta, sin scripts de terceros y con escape de todo dato del proveedor.
- [ ] Revocación inmediata.
- [ ] Clics sin IP ni dispositivo guardados (contadores, LGPD). La deduplicación diaria usa un hash con sal rotatoria,
      que se descarta.

**Derechos de autor, música y marcas**: se reutiliza ecosistema §6 (declaración de derechos, sin catálogo musical, sin
descargar ni quitar marcas de agua). Se añade:
- en TikTok por API, confirmación obligatoria de la música y prohibición de logos o marcas de agua promocionales [F15]:
  **las imágenes enviadas a las APIs no llevan marca de Búzios Flow**;
- la tarjeta de oferta como sticker en Stories es contenido propio que el usuario decide publicar (**NO VERIFICADO** si
  Meta pone límites a un sticker con marca).

**Publicidad**: CDC art. 36 y CONAR (ecosistema §6). El texto generado incluye la identificación publicitaria. En
TikTok, el interruptor «Tu marca» es el mecanismo oficial [F15]. En IG, `is_paid_partnership` solo aplica a acuerdos
pagados con terceros, y por API solo existe con Facebook Login [F1]: para un negocio que se promociona a sí mismo no
procede, y basta la identificación en el texto.

**Moderación y auditoría**
- [ ] Solo se publica por API lo **aprobado en Flow** (si nuestra app difunde contenido infractor, la revocación de la
      app de Meta o TikTok afectaría a todos los proveedores).
- [ ] La compartición nativa no se modera (es un acto del propio proveedor con su cuenta), pero el enlace incluido
      solo resuelve contenido aprobado.
- [ ] Auditoría de conexión, desconexión, encolado, publicación, revocación de enlaces y acciones de admin.
      Pausar a un proveedor cancela su cola y revoca sus enlaces de oferta (la página muestra «no disponible»).

**Tiendas**: si se usa `instagram-stories`, se declara en `LSApplicationQueriesSchemes`. La privacidad declarada en las
fichas añade «contenido enviado a terceros a petición del usuario».

---

## 7. Clasificación

Criterio: **el lanzamiento turístico no se amplía**. Se adelanta solo lo que cumple tres condiciones:
1. es barato;
2. no depende de revisiones de terceros;
3. su formato tiene que ser **permanente desde el primer día**: un enlace impreso o puesto en una bio no puede
   cambiar de dominio después.

| Elemento | Clasificación | Justificación |
| --- | --- | --- |
| B1 enlaces cortos, B2 página de respaldo, B3 copiar y compartir, B4 rutas entrantes con esquema propio y atribución `link:` | **Esencial para el lanzamiento, condicionado a que el dominio y el bundle ID estén fijados antes**. Si no lo están, pasa a Segunda etapa sin degradar a un dominio provisional | ≈42 h. Es la **única entrada pulsable** desde Instagram y TikTok (la bio) y la base de la atribución. El esquema propio también lo necesita el login OAuth. Lanzar enlaces en `*.insforge.app` para cambiarlos luego rompería bios e impresos |
| B5 Universal Links / App Links | Segunda etapa (adelantable a Esencial con +12 h si el alojamiento de `/.well-known/` se verifica a tiempo) | Mejora la experiencia, no la habilita: la página de respaldo ya abre la app con el botón. Depende de un dispositivo real y del SHA-256 de Play |
| B6 compartir con foto, B7 textos por destino, B8 panel de enlaces, B9 campañas y QR, B10 resto de pruebas | Segunda etapa | Valor comercial sin bloquear el lanzamiento; módulos nativos nuevos |
| Sharing to Stories (`instagram-stories://`) | Segunda etapa, tras abrir la app de Meta | Barato (12 h), pero exige el Facebook App ID |
| Instagram Content Publishing + Insights (A1-A8) | Segunda etapa, tardía (abrir los trámites ya) | Es la plataforma principal en Brasil para turismo (**NO VERIFICADO** como dato), pero exige Business Verification y App Review de plazo incierto |
| TikTok Content Posting, Display y Share Kit (A9, A10) | Futura | Sin auditoría todo queda privado [F12]; UX obligatoria pesada; fotos con dominio verificado; vídeo con límites de funciones NO VERIFICADOS |
| Facebook Pages (A11) | Futura | Enlace pulsable, pero otro flujo de login y otra revisión; poco peso para el turista |
| Programación (A12), Reels y vídeo (A13), Install Referrer en Android | Futura / Segunda etapa (Install Referrer) | Dependen de piezas previas |

---

## 8. Dependencias externas y responsables

| # | Dependencia | Para qué | Quién la resuelve | Bloquea |
| --- | --- | --- | --- | --- |
| D1 | Registrar `buziosflow.com` (y `.com.br` con CNPJ) a nombre de la empresa | Enlaces, archivos de asociación, URLs legales | **Dirección** (`identificadores-propuestos.md` §6, tarea 2) | Todo el Básico |
| D2 | Bundle ID y `applicationId` definitivos (`com.buziosflow.app`) | AASA y `assetlinks` | Dirección decide; Ingeniería cambia (tarea 7) | B5 |
| D3 | Apple Developer (Team ID, capacidad Associated Domains) y Play Console (huella de Play App Signing) | B5 | Dirección (titular) + Ingeniería | B5 |
| D4 | Verificar InsForge Sites: dominio propio, `/.well-known/`, reescrituras, coste | Alojamiento sin coste nuevo | Ingeniería, en el laboratorio (sin tocar buziosflow) | B2 y B5 |
| D5 | Parámetro `p_attribution_source` en la nueva `create_quote` (migración 31) | Atribución `link:` | **Equipo del motor financiero** | B4 |
| D6 | Reconciliar eventos (ecosistema) frente a contadores (marketplace-integral) | Métricas | Ingeniería (arquitectura) | B8 |
| D7 | Meta: Business Portfolio, **Business Verification** (CNPJ y documentos), app con Instagram Login, URLs legales, App Review con screencast | Stories (solo app ID), Publishing, Insights | **Dirección** (identidad legal) + Ingeniería (app, screencast) | A1-A8 |
| D8 | TikTok for Developers: app, Login Kit, Content Posting, verificación DNS del dominio, auditoría | A9 y A10 | Dirección + Ingeniería | Futura |
| D9 | Revisión jurídica: textos de publicidad y derechos (ya pedida en ecosistema §8-6) más las condiciones de Meta y TikTok para uso comercial por API | Cumplimiento | Dirección / asesoría externa | Avanzado |
| D10 | Dispositivos reales iPhone + Android para Universal/App Links y hoja de compartir | Pruebas | Dirección (equipo físico) | B5 y B6 |

---

## 9. Decisiones abiertas del CEO

1. **Lanzamiento**: ¿adelantar el paquete de enlaces (B1-B4, ≈42 h)?
   - **Recomendación: sí**, siempre que `buziosflow.com` se registre y el bundle ID se fije **antes de empezar**.
     Si el dominio no está, no se adelanta.
   - Incluye registrar el dominio ya: D1, que también lo pide la publicación en las tiendas.
2. **Meta**: ¿iniciar ya la Business Verification y la app de Meta aunque el desarrollo de publicación sea de Segunda
   etapa? **Recomendación: sí**: coste 0, plazo largo e incierto, y desbloquea Stories.
3. **Planes** (complementa la decisión 1 de ecosistema §8). Propuesta de capacidades:

   | Capacidad | Gratis | Premium | Elite |
   | --- | --- | --- | --- |
   | Enlaces de perfil, oferta y publicación | Sí | Sí | Sí |
   | Compartir y copiar | Sí | Sí | Sí |
   | Campañas | — | Sí | Sí |
   | Estadísticas por canal y campaña | — | Sí | Sí |
   | Redes conectadas por API | — | 1 | 3 |
   | Publicaciones externas por API al mes | — | 20 | 60 |
   | Programación | — | — | Sí |
   | Datos de las redes (insights) | — | — | Sí |

   Los precios los decide el CEO. Se venden fuera de la app (ecosistema §7.2): publicar en redes desde la app es un
   servicio digital, así que refuerza el riesgo 3.1.3 si se cobra dentro.
4. **Alojamiento**: si InsForge Sites no sirve `/.well-known/` o no reescribe, ¿se aprueba abrir una cuenta gratuita en
   un CDN externo? ¿O se acepta el plan B, con vistas previas genéricas en WhatsApp?

---

## 10. Esfuerzo total y camino crítico

| Bloque | Horas |
| --- | --- |
| Esencial (B1-B4), si se adelanta | ≈ 42 |
| Segunda etapa, Básico (B5-B10) + Stories | ≈ 78 |
| Segunda etapa, Avanzado Instagram (A1-A8) | ≈ 170 |
| Futura (TikTok A9-A10, Facebook A11, programación A12, vídeo A13) | ≈ 156 |
| **Total** | **≈ 446 h** |

Las 446 h no incluyen la fase 2 de vídeos propios de ecosistema §3 (32 h), de la que depende A13.

**Camino crítico del Básico**:
1. D1 (dominio) y D2 (bundle ID).
2. D4 (verificar Sites en el laboratorio).
3. D5: la migración 31 incluye `attribution_source`.
4. Migración «después del motor financiero» con `connectical_short_links` y las métricas `link_*`, ensayada en
   `scripts/lab`.
5. Función `link` + `npm run check:deno` (el despliegue en la nube ejecuta `deno check`).
6. B3 y B4 en la app.
7. Recorrido en dispositivo.

Con un desarrollador: unos 6 días hábiles para B1-B4, una vez resueltos D1, D2 y D4.

**Camino crítico del Avanzado**:
1. D7 en paralelo desde ya: Business Portfolio → Business Verification (semanas, **NO VERIFICADO**).
2. Construir A2-A5 y probar con la cuenta de Instagram propia de Búzios Flow en **Standard Access** (no necesita
   revisión [F5]).
3. Piloto con 2-3 proveedores añadidos como testers de la app (límite de testers **NO VERIFICADO**).
4. Screencast y App Review → Advanced Access.
5. Apertura gradual por plan.

Con un desarrollador: unas 5 semanas de construcción. El plazo real lo marca Meta.

---

## Fuentes (consultadas el 05-12-2026)

| Id | Fuente |
| --- | --- |
| F1 | Meta, Instagram Platform — Content Publishing — https://developers.facebook.com/docs/instagram-platform/content-publishing |
| F2 | Meta, Instagram API with Instagram Login — https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login |
| F3 | Meta, Sharing to Stories — https://developers.facebook.com/docs/instagram-platform/sharing-to-stories |
| F4 | Meta, Sharing to Feed — https://developers.facebook.com/docs/instagram-platform/sharing-to-feed |
| F5 | Meta, Instagram Platform — App Review — https://developers.facebook.com/docs/instagram-platform/app-review |
| F6 | Meta, Business Login for Instagram (tokens, refresh) — https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/business-login |
| F7 | Meta, Permissions Reference (Advanced Access y Business Verification) — https://developers.facebook.com/docs/permissions |
| F8 | Meta, Instagram Insights — https://developers.facebook.com/docs/instagram-platform/insights y …/reference/instagram-media/insights |
| F9 | Meta, Instagram oEmbed — https://developers.facebook.com/docs/instagram-platform/oembed |
| F10 | TikTok, Share Kit iOS — https://developers.tiktok.com/doc/share-kit-ios-quickstart-v2 |
| F11 | TikTok, Share Kit Android — https://developers.tiktok.com/doc/share-kit-android-quickstart-v2 |
| F12 | TikTok, Content Posting API — Get Started / Direct Post / Upload — https://developers.tiktok.com/doc/content-posting-api-get-started , …/content-posting-api-reference-direct-post , …/content-posting-api-reference-upload-video |
| F13 | TikTok, Media Transfer Guide — https://developers.tiktok.com/doc/content-posting-api-media-transfer-guide |
| F14 | TikTok, PULL_FROM_URL y verificación de dominio (en F12/F13) |
| F15 | TikTok, Content Sharing Guidelines — https://developers.tiktok.com/doc/content-sharing-guidelines |
| F16 | TikTok, Scopes y Video Object — https://developers.tiktok.com/doc/tiktok-api-scopes , https://developers.tiktok.com/doc/tiktok-api-v2-video-object |
| F17 | Android, Verify App Links / Configure assetlinks — https://developer.android.com/training/app-links/verify-android-applinks |
| F18 | Apple, Supporting associated domains — https://developer.apple.com/documentation/xcode/supporting-associated-domains (**no cargó el contenido**: los detalles son NO VERIFICADO) |
| F19 | Meta, Pages API — Posts — https://developers.facebook.com/docs/pages-api/posts |
| F20 | InsForge, Schedules — https://docs.insforge.dev/core-concepts/functions/schedules.md |
| F21 | InsForge, Sites — https://docs.insforge.dev/core-concepts/sites/overview.md |
| F22 | InsForge, Functions — https://docs.insforge.dev/core-concepts/functions/overview.md |
| F23 | InsForge, Secrets (en la documentación de Functions/CLI) — https://docs.insforge.dev |

No se hicieron llamadas a APIs con credenciales ni se registraron apps. Las cifras contradictorias de la propia
documentación se dejaron señaladas: Instagram da 100 y 50 como límite de publicaciones en 24 h, y aquí se asume 50.
