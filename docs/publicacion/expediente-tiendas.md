# Expediente de publicación en tiendas — Búzios Flow 1.0

Preparado el 04-12-2026 sobre la rama `work/rc-1.0` (commit `b1d5cf7`). Todo lo que depende de un dato de la empresa
usa marcadores (ver [expediente-pendientes-juridicos.md](../legal/expediente-pendientes-juridicos.md)). Las respuestas
de privacidad son un **borrador** derivado del código; se revisan con Jurídico antes de enviarlas.

## 1. Fuentes oficiales consultadas (04-12-2026)

| Tema | URL | Lo relevante |
| --- | --- | --- |
| App Review Guidelines | https://developer.apple.com/app-store/review/guidelines/ | 5.1.1(i) enlace a la política **en la ficha y dentro de la app**; 5.1.1(v) «If your app supports account creation, you must also offer account deletion within the app»; 1.2 contenido de usuarios (filtro, denuncia, bloqueo, contacto publicado); 2.1(a) cuenta demo y backend encendido, sin contenido provisional; 3.1.3(e) servicios consumidos fuera de la app se cobran **fuera** de la compra integrada; 4.8 si hay login de terceros, ofrecer uno equivalente (p. ej. Sign in with Apple) |
| Eliminación de cuenta (Apple) | https://developer.apple.com/support/offering-account-deletion-in-your-app/ | Borrar la cuenta y los datos asociados (desactivar no basta); se puede conservar lo que exija la ley **informándolo**; apps de sectores no regulados «should not require people to make a phone call, send an email, use a chat support flow»; confirmar la intención está permitido |
| App Privacy (etiquetas) | https://developer.apple.com/app-store/app-privacy-details/ | Definición de «collect», «linked», «tracking»; datos solo en el dispositivo no se declaran |
| Manifiesto de privacidad | https://developer.apple.com/documentation/bundleresources/privacy-manifest-files | Claves `NSPrivacyTracking`, `NSPrivacyCollectedDataTypes`, `NSPrivacyAccessedAPITypes` (la página no se pudo leer como texto; contenido verificado vía la lista de requisitos de abajo) |
| Requisitos vigentes Apple | https://developer.apple.com/news/upcoming-requirements/ | Desde 28-04-2026: compilar con **Xcode 26 y SDK iOS 26**; desde 09-09-2026: objetivo mínimo **iOS 13**; cuestionario de edad actualizado (31-01-2026); razones de API en el manifiesto (01-05-2024); eliminación de cuenta (30-06-2022) |
| Edad (Apple) | https://developer.apple.com/support/upcoming-requirements/requirement-20260131a | Nuevo cuestionario de clasificación por edades |
| Capturas Apple | https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/ | 1–10 por tamaño; iPhone 6,9" 1320×2868 (o 6,5" 1284×2778); iPad 13" 2064×2752 obligatorio si la app corre en iPad; sin transparencia |
| Google Play: eliminación de cuenta | https://support.google.com/googleplay/android-developer/answer/13327111 | Ruta dentro de la app **y** enlace web donde pedir la eliminación sin reinstalar; la página debe nombrar la app/desarrollador como en la ficha; explicar qué se conserva |
| Google Play: Data safety | https://support.google.com/googleplay/android-developer/answer/10787469 | Recogida vs. compartir; exenciones (proveedor de servicios, transferencia iniciada por el usuario, solo en el dispositivo); preguntas de cifrado en tránsito y de eliminación |
| Google Play: API objetivo | https://support.google.com/googleplay/android-developer/answer/11926878 | Desde 31-08-2026 apps nuevas y actualizaciones deben apuntar a **Android 16 (API 36)** |
| Google Play: cuentas personales nuevas | https://support.google.com/googleplay/android-developer/answer/14151465 | Cuentas personales creadas después del 13-11-2023: **prueba cerrada con ≥ 12 testers durante 14 días seguidos** antes de pedir acceso a producción (revisión ~7 días) |
| Google Play: recursos gráficos | https://support.google.com/googleplay/android-developer/answer/9866151 | Icono 512×512; gráfico destacado 1024×500; teléfono 2–8 capturas (320–3840 px); descripción breve 80 caracteres |

Límites de texto usados abajo (de memoria, verificar en cada consola): App Store nombre 30, subtítulo 30, texto
promocional 170, palabras clave 100, descripción 4000; Google Play título 30, breve 80, completa 4000.

## 2. Identificadores, versión y firma

| Elemento | Valor actual en el repo | Propuesta | Responsable |
| --- | --- | --- | --- |
| iOS bundle id | `org.reactjs.native.example.$(PRODUCT_NAME:rfc1034identifier)` → `org.reactjs.native.example.OfertasApp` (plantilla RN; `ios/OfertasApp.xcodeproj/project.pbxproj:280` y `:309`) | `com.buziosflow.app` | **Dirección** (decisión humana: **permanente** una vez publicado; debe coincidir con el dominio/marca que se registre) |
| Android applicationId | `com.ofertasapp` (`android/app/build.gradle:82`; `namespace` en `:80`) | `com.buziosflow.app` | **Dirección** (permanente en Play) — Ingeniería cambia `applicationId` y, opcionalmente, `namespace`/paquetes Kotlin |
| Nombre visible | «Búzios Flow» (`Info.plist` `CFBundleDisplayName`; `android/.../strings.xml`) | Igual | — |
| Versión | iOS `MARKETING_VERSION = 1.0`, `CURRENT_PROJECT_VERSION = 1`; Android `versionName "1.0"`, `versionCode 1`; `package.json` `0.0.1` (no se publica) | 1.0 (1) | Ingeniería |
| SDK Android | `targetSdkVersion = 36`, `compileSdkVersion = 37`, `minSdkVersion = 24` (`android/build.gradle:4-6`) | Cumple API 36 | — |
| iOS mínimo / dispositivos | `IPHONEOS_DEPLOYMENT_TARGET = 15.1`; `TARGETED_DEVICE_FAMILY = "1,2"` (iPhone **y iPad**) | Cumple iOS ≥ 13. Decidir si se publica solo iPhone (quitar «2») o hacer capturas de iPad 13" y probar en iPad | Dirección + Ingeniería |
| Compilación iOS | Debe ser Xcode 26 / SDK iOS 26 | Confirmar versión de Xcode del equipo/CI | Ingeniería |
| Firma iOS | Sin `DEVELOPMENT_TEAM` en el proyecto; `CODE_SIGN_IDENTITY` genérico | Cuenta Apple Developer de la empresa (organización, requiere D-U-N-S), equipo, perfiles de distribución | Dirección (cuenta) + Ingeniería |
| Firma Android | Release **no** firma con la clave debug: exige `BUZIOS_UPLOAD_STORE_FILE/…PASSWORD/…KEY_ALIAS/…KEY_PASSWORD` fuera del repo y falla si faltan (`android/app/build.gradle:96-130`). No hay clave de subida creada; Android sin compilar en este equipo (sin JDK 17/SDK) | Crear clave de subida, guardarla en un gestor de secretos con respaldo, activar Play App Signing | Ingeniería + Dirección (custodia) |
| Cuenta Play | — | Preferible cuenta de **organización** (evita la prueba cerrada obligatoria de 12 testers/14 días de las cuentas personales) | Dirección |

## 3. Permisos que la app declara

| Plataforma | Declarado | Uso real | Acción |
| --- | --- | --- | --- |
| iOS | `NSCameraUsageDescription` (es) | Gestor de fotos del proveedor, **apagado en release** (`OFFER_PHOTOS_ENABLED = __DEV__`) | Mantener; traducir textos de propósito a pt-BR/en (hoy solo en español y `CFBundleDevelopmentRegion = en`) |
| iOS | `NSPhotoLibraryUsageDescription` (es) | Igual | Igual |
| iOS | `NSLocationWhenInUseUsageDescription` **vacío** (`ios/OfertasApp/Info.plist:38-39`) | La app no usa ubicación | **Eliminar la clave** (resto de plantilla) |
| iOS | ATS: sin cargas arbitrarias; `NSAllowsLocalNetworking` | Desarrollo | Valorar quitar `NSAllowsLocalNetworking` en release |
| Android | `INTERNET` | Backend | — |
| Android | (fusionado) `ImagePickerProvider` de react-native-image-picker, sin permisos | Fotos del proveedor | — ; `allowBackup="false"` ya puesto |

## 4. Inventario de datos (base de las respuestas)

| Dato | Dónde | Quién lo ve | Tercero |
| --- | --- | --- | --- |
| Correo | `auth.users` (InsForge Auth) | Usuario; admin (lista de usuarios) | InsForge (alojamiento, correo de verificación gestionado) |
| Nombre | `auth.users.profile.name` → `connectical_profiles.display_name` | Usuario; admin (usuarios, incidencias) | InsForge |
| Contraseña | InsForge Auth (la app no la guarda) | Nadie en la app | InsForge |
| País del perfil | `connectical_profiles.country_code` (la app no lo pregunta: «ZZ», desconocido, desde 202612040001) | Admin | InsForge |
| Id de usuario, rol | `connectical_profiles` | Usuario; admin. Oculto al proveedor | InsForge |
| Token de renovación | Keychain/Keystore del dispositivo (solo `userId` + `refreshToken`) | Solo el dispositivo | InsForge emite/valida |
| Reservas y cotizaciones (oferta, fechas, cantidad, importes BRL, estado, método card/pix, comprobante, check-in) | `connectical_quotes`, `connectical_reservations`, `connectical_reservation_events` | Viajero (las suyas); proveedor (las de sus ofertas, sin id ni comprobante del viajero); admin | InsForge |
| Eventos de pago / reembolsos | `connectical_payment_events`, `connectical_refunds` (sin datos de tarjeta; pago simulado) | Admin | Ninguna pasarela |
| Incidencias (texto libre) | `connectical_incidents` | Autor; admin | InsForge |
| Solicitud de proveedor (negocio, nombre, teléfono y correo de contacto, ubicación, descripción) | `connectical_provider_applications` | Solicitante; admin | InsForge |
| Perfil comercial, ofertas, promociones, publicaciones (enlaces IG/TikTok) | `connectical_providers`, `connectical_offers`, `connectical_offer_promotions`, `connectical_offer_posts` | Público si aprobado y activo; proveedor; admin | InsForge; IG/TikTok solo al abrir el enlace |
| Fotos de ofertas (sin EXIF GPS) | Bucket privado `offer-media` + `connectical_offer_media` | Público si aprobada; proveedor; admin | InsForge. **Apagado en release 1.0** |
| Auditoría / intentos de comprobante | `connectical_admin_audit_log`, `connectical_voucher_attempts` | Admin (SQL/RPC) | InsForge |
| Favoritos, idioma elegido, estado demo (solo dev) | AsyncStorage del dispositivo | Solo el dispositivo | Ninguno |
| Idioma del dispositivo | Leído en memoria para elegir idioma | — | Ninguno |
| Ubicación de la oferta al pulsar «Cómo llegar» | URL a Apple/Google Maps | — | Apple/Google (sin ubicación del usuario) |
| IP / registros técnicos | Servidores InsForge | Operador | InsForge `[CONFIRMAR]` |

Sin SDK de analítica, publicidad, crash reporting ni push (verificado en `package.json` y `Podfile.lock`).

## 5. Borrador — Apple App Privacy (App Store Connect)

¿Recoge datos? **Sí.** ¿Rastreo (tracking)? **No.** Todos los tipos: **vinculados a la identidad**, **no** usados para
rastreo, finalidad **App Functionality** (las incidencias además «Customer Support»).

| Categoría Apple | Tipo | Declarar | Nota |
| --- | --- | --- | --- |
| Contact Info | Name | Sí | Registro; nombre de contacto del proveedor |
| Contact Info | Email Address | Sí | Cuenta; correo de contacto del proveedor |
| Contact Info | Phone Number | Sí | Solo solicitud de proveedor (no cumple los criterios de divulgación opcional: es parte del flujo principal del proveedor) |
| Identifiers | User ID | Sí | |
| Purchases | Purchase History | Sí | Reservas (aunque el pago sea simulado, el historial se guarda) |
| User Content | Customer Support | Sí | Incidencias |
| User Content | Other User Content | Sí | Ofertas, perfil comercial, publicaciones del proveedor |
| User Content | Photos or Videos | **No en 1.0** (gestor apagado en release). Sí en cuanto se encienda `OFFER_PHOTOS_ENABLED` | |
| Location | — | No | La app no obtiene ubicación; la ubicación del negocio es contenido del proveedor |
| Financial Info | — | No | Sin datos de pago reales |
| Usage Data / Diagnostics | — | No | Sin analítica ni crash SDK; confirmar con InsForge que sus logs no se usan para otra finalidad |

Debe reflejarse lo mismo en `ios/OfertasApp/PrivacyInfo.xcprivacy` (`NSPrivacyCollectedDataTypes`, hoy vacío) — ver §11.

## 6. Borrador — Google Play Data safety

- ¿Recoge o comparte datos de usuario? **Recoge: sí. Comparte: no** (InsForge es proveedor de servicios; abrir mapas o
  IG/TikTok es iniciado por el usuario y no envía datos personales).
- ¿Cifrado en tránsito? **Sí** (HTTPS; release sin tráfico en claro — confirmar `usesCleartextTraffic=false` en el AAB).
- ¿El usuario puede pedir la eliminación? **Sí**: en la app y en `[URL DA PÁGINA DE EXCLUSÃO]`.

| Categoría Play | Tipo | Obligatorio/opcional | Finalidad |
| --- | --- | --- | --- |
| Información personal | Nombre | Obligatorio | Funcionalidad de la app, gestión de la cuenta |
| Información personal | Dirección de correo | Obligatorio | Funcionalidad, gestión de la cuenta |
| Información personal | ID de usuario | Obligatorio | Funcionalidad, gestión de la cuenta, prevención de fraude/seguridad |
| Información personal | Teléfono | Opcional (solo quien pide ser proveedor) | Funcionalidad |
| Información financiera | Historial de compras | Opcional (solo quien reserva) | Funcionalidad |
| Actividad en la app | Otro contenido generado por el usuario | Opcional | Funcionalidad, comunicaciones con el desarrollador (incidencias) |
| Fotos y vídeos | Fotos | **No en 1.0**; opcional al activar el gestor | Funcionalidad |
| Ubicación, contactos, mensajes, IDs de dispositivo, rendimiento | — | No | — |

## 7. Página web de eliminación de cuenta (Google Play)

Texto para alojar en `[URL DA PÁGINA DE EXCLUSÃO]` (hosting: tarea humana, **Equipo**). Requisito: debe nombrar la
app/desarrollador tal como en la ficha de Play.

> **BORRADOR — requiere revisión de un abogado brasileño antes de publicarse.**
>
> ### Excluir sua conta do Búzios Flow
>
> App: **Búzios Flow** · Desenvolvedor: **[NOME DO DESENVOLVEDOR NA GOOGLE PLAY]** ([RAZÃO SOCIAL])
>
> **Pelo app (mais rápido):** abra o Búzios Flow → **Minha conta → Excluir minha conta** e confirme digitando EXCLUIR.
>
> **Sem o app:** envie um e-mail para [E-MAIL DE CONTATO] com o assunto «Excluir conta» a partir do e-mail
> cadastrado. Para proteger sua conta, poderemos pedir que confirme o pedido por esse e-mail. Prazo de atendimento:
> [PRAZO A CONFIRMAR PELO JURÍDICO]; avisaremos quando a exclusão for concluída.
>
> **Antes de excluir:** se você tiver reservas futuras confirmadas ou aguardando pagamento, cancele-as no app ou
> fale conosco; a exclusão não é feita enquanto existirem. Também não é feita enquanto houver valores a devolver ou
> ocorrências abertas: o suporte as resolve antes.
>
> **O que é excluído ou anonimizado:** nome, e-mail e demais dados pessoais do perfil; o acesso é desativado e todas
> as sessões são encerradas; os textos que você escreveu (ocorrências, motivos de cancelamento, solicitação de
> prestador) são substituídos. Se você é prestador, suas ofertas, fotos e publicações deixam de aparecer, a descrição
> pública e os links são apagados e o negócio fica pausado (o nome comercial fica no histórico de comissões).
>
> **O que é mantido:** registros de reservas, de eventos de pagamento e de auditoria, **sem seus dados pessoais**,
> por [PRAZO A CONFIRMAR PELO JURÍDICO], para cumprir obrigações legais e fiscais.
>
> **No seu aparelho:** favoritos e idioma ficam apenas no telefone; desinstale o app para apagá-los.
>
> Se você é prestador e seu negócio tem reservas confirmadas ou aguardando pagamento, atenda-as ou cancele-as
> antes de excluir a conta.
>
> Mais informações: [Política de Privacidade]([URL DA POLÍTICA]) · Encarregado: [ENCARREGADO/DPO]

## 8. Clasificación por edades — notas

- Sin violencia, sexo, apuestas, chat entre usuarios ni navegador web abierto (los enlaces salen al navegador/apps
  del sistema).
- La categoría «noche / discotecas» puede incluir **referencias a alcohol** en textos de proveedores → responder
  «infrecuente/leve» si se admite ese contenido; la moderación debe vigilarlo.
- **Contenido generado por usuarios:** sí (ofertas, publicaciones y fotos de proveedores, con moderación previa de
  fotos y publicaciones). Compras: servicios físicos fuera de la app, sin compras integradas.
- Apple: completar el cuestionario actualizado (incluidas las nuevas preguntas y descriptores de 2026). Google: IARC.
- Recomendado: términos con edad mínima 18 para reservar (pendiente B7) aunque la clasificación resulte menor.

## 9. Instrucciones para la revisión (plantilla)

**Notas para App Review / acceso a la app en Play Console**

> Búzios Flow is a marketplace for tourism services in Búzios, Brazil (stays, boat tours, nightlife, buggy,
> experiences, restaurants, activities). Services are provided offline by independent local providers.
>
> **Payments are simulated in this version.** No money is charged and no card data is collected; every payment
> screen is labelled "simulado/simulated". Real payments for these offline services will be processed outside the
> app (Guideline 3.1.3(e)) once a payment provider is contracted.
>
> Demo accounts (email verified):
> - Traveler: `[EMAIL VIAJERO DEMO]` / `[CONTRASEÑA]`
> - Provider: `[EMAIL PROVEEDOR DEMO]` / `[CONTRASEÑA]` (portal: offers, availability, promotions, voucher check-in)
>
> Suggested path: Explore → open an offer → choose date and people → Reserve → simulated payment "approved" →
> **My account** (Mi cuenta / Minha conta) shows the booking and voucher code. Account deletion: **My account → delete account** (type the confirmation word shown).
> Language can be switched ES / PT / EN. Privacy policy: `[URL DA POLÍTICA]`. Contact: `[E-MAIL DE CONTATO]`.

Antes de enviar: buziosflow debe tener **ofertas reales aprobadas** con cupo en fechas futuras (el 17-11-2026 tenía
0 ofertas y el release solo muestra el catálogo de buziosflow) y las cuentas demo creadas y verificadas.

## 10. Ficha de tienda (borrador factual)

No mencionar fotos subidas por proveedores, notificaciones, mapas integrados, pagos reales ni OAuth: no existen en
1.0. Revisar cada frase con el estado real al enviar.

### Nombre y subtítulo

| Idioma | Nombre (≤30) | Subtítulo App Store (≤30) | Descripción breve Play (≤80) |
| --- | --- | --- | --- |
| pt-BR | Búzios Flow | Passeios e estadias em Búzios | Pousadas, passeios de barco, buggy e mais em Búzios, de prestadores locais. |
| es | Búzios Flow | Paseos y estadías en Búzios | Posadas, paseos en barco, buggy y más en Búzios, de proveedores locales. |
| en | Búzios Flow | Tours and stays in Búzios | Guesthouses, boat tours, buggy rides and more in Búzios, from local providers. |

### Descripción completa — pt-BR

Búzios Flow reúne ofertas de prestadores locais de Armação dos Búzios em um só app.

• Explore pousadas, passeios de barco, vida noturna, buggy, experiências, restaurantes e atividades.
• Busque por nome, local ou categoria e filtre por data e número de pessoas, vendo só o que tem vaga.
• Salve favoritos no seu aparelho.
• Reserve com preço em reais, com a taxa de serviço mostrada à parte, e receba um código de comprovante para
  apresentar ao prestador.
• Veja sua agenda de reservas e use «Como chegar» para abrir o endereço no app de mapas.
• Prestadores podem pedir cadastro e, depois de aprovados, gerenciar ofertas, disponibilidade, promoções e validar
  comprovantes.
• Disponível em português, espanhol e inglês.

[ENQUANTO VIGENTE] Nesta versão os pagamentos são simulados: nenhum valor é cobrado.

### Descripción completa — es

Búzios Flow reúne en una sola app ofertas de proveedores locales de Armação dos Búzios.

• Explora posadas, paseos en barco, vida nocturna, buggy, experiencias, restaurantes y actividades.
• Busca por nombre, lugar o categoría y filtra por fecha y número de personas, viendo solo lo que tiene cupo.
• Guarda favoritos en tu teléfono.
• Reserva con precio en reales (BRL), con el cargo de servicio mostrado aparte, y recibe un código de comprobante
  para presentar al proveedor.
• Consulta tu agenda de reservas y usa «Cómo llegar» para abrir la dirección en la app de mapas.
• Los proveedores pueden solicitar el alta y, una vez aprobados, gestionar ofertas, cupo, promociones y validar
  comprobantes.
• Disponible en portugués, español e inglés.

[MIENTRAS APLIQUE] En esta versión los pagos son simulados: no se cobra ningún importe.

### Descripción completa — en

Búzios Flow brings offers from local providers in Armação dos Búzios, Brazil, together in one app.

• Explore guesthouses, boat tours, nightlife, buggy rides, experiences, restaurants and activities.
• Search by name, place or category and filter by date and group size, seeing only what is available.
• Save favorites on your device.
• Book with prices in Brazilian reais (BRL), with the service fee shown separately, and get a voucher code to show
  the provider.
• See your upcoming bookings and use "Directions" to open the address in your maps app.
• Providers can apply to join and, once approved, manage offers, availability, promotions and voucher check-in.
• Available in Portuguese, Spanish and English (English translation pending professional review).

[WHILE APPLICABLE] Payments are simulated in this version: no money is charged.

### Notas de la versión 1.0

- pt-BR: «Primeira versão do Búzios Flow: explore e reserve ofertas de prestadores locais de Búzios, com comprovante
  e agenda. Pagamentos simulados nesta versão.»
- es: «Primera versión de Búzios Flow: explora y reserva ofertas de proveedores locales de Búzios, con comprobante y
  agenda. Pagos simulados en esta versión.»
- en: «First release of Búzios Flow: explore and book offers from local providers in Búzios, with voucher and
  schedule. Payments are simulated in this version.»

Otros campos: categoría principal **Viajes / Travel**; URL de soporte `[URL DE SOPORTE]`; URL de marketing opcional;
copyright `© [AÑO] [RAZÃO SOCIAL]`; palabras clave (pt-BR, ≤100): `búzios,passeio,barco,pousada,buggy,turismo,rio de
janeiro,reserva,praia`.

### Capturas necesarias

Por idioma publicado (pt-BR obligatorio; es y en recomendados), con datos reales de buziosflow, sin datos personales
reales y sin la palabra «demo» si no aplica:

1. Portada / exploración por categorías.
2. Búsqueda con filtro de fecha y personas.
3. Detalle de una oferta (precio BRL, «Ofrecido por», «Cómo llegar»).
4. Resumen de la reserva con cargo de servicio y aviso de pago simulado.
5. «Mi cuenta» con reserva confirmada y código de comprobante.
6. Portal del proveedor (ofertas y cupo) o check-in por comprobante.

Tamaños: Apple iPhone 6,9" 1320×2868 (o 6,5" 1284×2778) y, si se mantiene iPad, iPad 13" 2064×2752; Google 2–8
capturas de teléfono, icono 512×512 y gráfico destacado 1024×500. Icono App Store 1024×1024 sin transparencia.

## 11. Contradicciones código ↔ promesas o normas (estado en `work/rc-1.0`, 04-12-2026)

| # | Hallazgo | Estado | Responsable |
| --- | --- | --- | --- |
| 1 | Sin enlace a política y términos ni aceptación al registrarse | **Corregido en código**: `src/components/LegalLinks.tsx` muestra el aviso de aceptación en el registro y los enlaces en «Mi cuenta» en cuanto `src/config/legal.ts` tenga las URL publicadas. **Falta publicar los textos** (no se muestran enlaces rotos mientras tanto; `scripts/check-release-readiness.mjs` falla) | Jurídico + Dirección |
| 2 | Eliminación de cuenta | **Corregido**: «Mi cuenta → Eliminar mi cuenta» (`src/components/AccountDeletion.tsx`) + migración `202612040001` (sin aplicar en buziosflow). Borra la identidad, revoca sesiones (el token de renovación deja de valer y otros dispositivos reciben «sesión expirada»), anonimiza, conserva reservas e incidencias ligadas a una «lápida» anónima y lo audita. 25 comprobaciones en el laboratorio | Ingeniería (hecho); aplicar la migración: Dirección autoriza |
| 3 | Rechazo con reservas en curso | El turista puede cancelar él mismo sus reservas desde la app (`ReservationPortal`, «Cancelar»), así que no se le obliga a pasar por soporte. El proveedor con reservas de clientes en curso debe atenderlas o cancelarlas primero (también desde la app) | Jurídico revisa el texto |
| 4 | Pagos simulados sobre el catálogo real | **Decisión de Dirección**, no de código: en buziosflow `simulated_payments_enabled` debe pasar a `false` antes de abrir al público mientras no haya pasarela (sin él no se puede confirmar ninguna reserva). Para TestFlight / prueba cerrada se mantiene en `true`. Recordado por `check-release-readiness.mjs` | Dirección |
| 5 | `PrivacyInfo.xcprivacy` declaraba cero datos | **Corregido**: declara correo, nombre, teléfono, id de usuario, historial de compras, fotos, otro contenido y soporte; ligados a la cuenta, solo funcionalidad, sin seguimiento | — |
| 6 | Clave de ubicación iOS vacía | **Corregido**: eliminada | — |
| 7 | País «CL» inventado | **Corregido** en `202612040001`: «ZZ» (desconocido), mostrado como «—» | — |
| 8 | Sin denuncia de contenido | Diferido (D): todo el contenido de proveedores se modera antes de publicarse y no hay contenido entre usuarios; las incidencias van ligadas a reservas. Si Apple lo pide en revisión, añadir «Denunciar» en ofertas y publicaciones | Ingeniería + Dirección |
| 9 | Identificadores de plantilla | Pendiente: decisión permanente. El nombre visible ya es «Búzios Flow» | Dirección |
| 10 | Textos de permisos solo en español | **Corregido**: en portugués (mercado principal), región de desarrollo pt-BR | — |
| 11 | Correo de verificación en inglés y entrega sin comprobar | Pendiente: `node scripts/verify-email-delivery.mjs <correo del equipo>` | Equipo |
| 12 | Catálogo vacío | Pendiente: proveedores reales con ofertas aprobadas antes de la revisión | Equipo + Dirección |

Además: la app se publica **solo para iPhone** (`TARGETED_DEVICE_FAMILY = 1`), así que no hacen falta capturas de iPad.

## 12. Checklist de lanzamiento

| # | Tarea | Responsable |
| --- | --- | --- |
| 1 | Decidir: lanzamiento público con pagos simulados o solo TestFlight / prueba cerrada hasta tener pasarela (§11-4) | Dirección |
| 2 | Datos de empresa, correo de soporte, DPO (expediente jurídico A1–A7) | Dirección |
| 3 | Revisar y completar política de privacidad, términos y página de eliminación | Jurídico |
| 4 | Política de cancelación y cargo de servicio aprobados | Dirección |
| 5 | Alojar política y página de eliminación en dominio propio | Equipo |
| 6 | Elegir bundle id / applicationId definitivos (propuesta `com.buziosflow.app`) | Dirección |
| 7 | Cuentas Apple Developer (organización) y Google Play (organización preferible) | Dirección |
| 8 | Aplicar identificadores definitivos (lo demás de este punto ya está hecho) | Ingeniería, tras la decisión 6 |
| 9 | Poner las URL publicadas en `src/config/legal.ts` (el código ya está) | Ingeniería |
| 10 | Aplicar la migración `202612040001` en buziosflow con respaldo previo (código y pruebas hechos) | Ingeniería, con autorización |
| 11 | Mecanismo de denuncia de contenido | Ingeniería |
| 12 | ~~iPhone solo o iPad~~: solo iPhone en la 1.0 (reversible) | — |
| 13 | Clave de subida Android, Play App Signing; equipo y certificados iOS; compilar con Xcode 26 | Ingeniería |
| 14 | Comprobar entrega de códigos por correo (o SMTP propio con plantillas pt-BR) | Equipo |
| 15 | Proveedores reales con ofertas aprobadas y cupo; cuentas demo para revisión | Equipo + Dirección |
| 16 | Recorrido completo en iPhone y Android reales | Equipo |
| 17 | Completar App Privacy, Data safety, cuestionarios de edad, ficha, capturas y notas de revisión | Equipo (con Jurídico para privacidad) |
| 18 | Si la cuenta Play es personal: prueba cerrada con ≥ 12 testers durante 14 días | Equipo |
| 19 | Respaldo verificado del backend antes de abrir el registro público | Ingeniería |
| 20 | `node scripts/check-release-readiness.mjs` termina en «Listo para enviar a revisión» | Ingeniería |
