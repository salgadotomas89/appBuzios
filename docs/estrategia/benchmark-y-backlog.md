# Benchmark competitivo, conceptos nuevos y backlog consolidado

Búzios Flow · 06-12-2026 · rama `work/rc-1.0` · **solo investigación y diseño**: no cambia código, migraciones ni
pruebas; no se consultó el proyecto remoto de InsForge.

Este documento **no duplica** los diseños existentes, los cita por sección con estas siglas:

| Sigla | Documento |
| --- | --- |
| **MF** | `docs/finanzas/motor-financiero-bilateral.md` |
| **VRB** | `docs/finanzas/viabilidad-regulatoria-brasil.md` |
| **MI** | `docs/estrategia/marketplace-integral.md` |
| **SC** | `docs/social-commerce/diseno-ecosistema.md` |
| **IB** | `docs/social-commerce/integracion-bidireccional.md` |
| **SA** | `docs/analitica/social-analytics.md` |
| **FS** | `docs/expansion/flow-shopping.md` |
| **MAT** | `docs/matriz-estado-modulos.md` |
| **POL** | `docs/politicas-comerciales.md` |

Marcas:
- **VERIFICADO**: leído en una página pública el 05 o el 06-12-2026.
- **NO VERIFICADO**: fuente secundaria, página bloqueada o inferencia.

Método del benchmark: lectura normal de páginas públicas y búsqueda web, sin login, sin scraping y sin Instagram (pide
sesión). Klook devolvió 403 y se usaron su FAQ y fuentes de terceros.

---

## 1. Benchmark

### 1.1 Por competidor

**Conecta Búzios** — https://conectabuzios.shop/ (cargó; releído el 06-12-2026)
- **Propuesta:** vitrina y directorio del comercio local, en web y app («Tudo que você precisa em um só lugar»).
- **Público:** residentes, visitantes y comercios.
- **Categorías:** tiendas, belleza, salones, hospedaje, restaurantes, inmobiliarias, delivery, mercados, gimnasios,
  servicios profesionales, transporte.
- **Monetización (VERIFICADO):** suscripción del comercio a **R$ 99,90/mes**, «Sem fidelidade», con la **primera
  mensualidad gratis**. Tiene «Destaque da Semana» y difusión orgánica con un socio de marketing. Sin comisión.
- **Flujo:** no hay checkout ni reservas. El cliente sale a WhatsApp, a la web del comercio o al mapa. El comercio se da
  de alta por WhatsApp y tiene un generador de QR de su ficha.
- **Contenido social, cupones y fidelización:** no aparecen.
- **Cifras:** declara 250+ comercios y «5.000+» descargas, pero en otro lugar dice «2 mil downloads ativos». Son
  incoherentes y no están auditadas: **NO VERIFICADO**.
- **Fuertes:** competidor local directo con precio publicado y marca de ciudad.
- **Débiles:** solo vitrina, sin medir ventas, sin promociones y con métricas contradictorias.
- **Frente a Búzios Flow:** Flow ya tiene perfil comercial público, catálogo, reserva con cupo, promociones y
  estadísticas del proveedor (MAT). Le falta el enlace de bio y el QR, ya diseñados en IB B1-B4 y B9.

**ACHA (Studio Adamas)** — https://acha.studioadamas.com.br/ y https://acha.studioadamas.com.br/shop-viral (cargaron;
Shop Viral releído el 06-12-2026)
- **Propuesta:** buscador local nacional («Procure. Compare. Entre em contato.»). Dice tener 2,9 M de negocios mapeados.
- **Público:** consumidores, comercios, creadores, conductores y repartidores.
- **Monetización (VERIFICADO):** gestión completa a **R$ 59,90/mes «sem comissão por venda»**, con descuentos de 5 %,
  10 % y 15 % por pago trimestral, semestral o anual con Pix. Incluye perfil, catálogo, PDV, pedidos, agenda, finanzas
  y Shop Viral.
- **Flujo:** checkout de ACHA. El pago va directo al comercio (Pix, tarjeta en la entrega, efectivo o Mercado Pago).
- **Contenido social (VERIFICADO):** el comercio pega el enlace de un vídeo público (YouTube, TikTok, Instagram o
  Facebook) y cada producto del vídeo se convierte en un «balão» con precio y botón Comprar. El vídeo sigue alojado en
  la red de origen. También puede marcar **productos de tiendas vecinas**, con estas reglas:
  - la tienda dueña tiene que participar en la red;
  - el producto tiene que estar activo;
  - hay un límite de marcas por vídeo;
  - la tienda recibe el aviso «Seu produto apareceu em um vídeo!».

  **No hay autorización previa**: la tienda solo puede denunciar o bloquear después. Hay además directos (ACHA Live) y
  Web Stories.
- **Cupones y fidelización:** el comercio publica ofertas y cupones. No hay programa de fidelidad.
- **Fuertes:** precio bajo con todo incluido y el modelo vídeo → producto → pedido.
- **Débiles:** genérico, sin foco turístico ni reservas con cupo (pousadas, barcos). Su tracción en Búzios: **NO
  VERIFICADO**.
- **Frente a Búzios Flow:** Flow ya tiene publicaciones ligadas a una oferta (MAT, SC §1). Le faltan el vídeo insertado,
  ya diseñado en SC M2-M4, y el etiquetado colaborativo, que es nuevo aquí: Flow Connect, §3.1, **con autorización
  previa** a diferencia de ACHA.

**Portal da Cidade (Búzios Digital)** — https://buzios.digital/servico/portal-da-cidade/ (cargó)
- **Propuesta:** guía digital de Búzios con mapa geolocalizado y perfiles con horario, fotos y reseñas.
- **Monetización:** **no publicada**; los valores se piden por teléfono o email. Es un servicio más de una agencia de
  marketing.
- **Promociones:** «clube de descontos» con cupones exclusivos y promociones de temporada. La empresa recibe informes
  de vistas y de uso de cupones.
- **Débiles:** precio opaco. Que el portal funcione (y no sea solo la página del servicio): **NO VERIFICADO**.
- **Frente a Búzios Flow:** los cupones de tienda con informe de canje ya están diseñados (FS §2.4-A, Etapa 2). Las
  reseñas no existen en Flow (MI §6, Segunda).

**Duo Gourmet** — https://www.duogourmet.com.br/ y /assinar (cargaron)
- **Propuesta:** club gastronómico 2×1: de dos platos principales, el más barato sale gratis.
- **Monetización (VERIFICADO, precios vistos con Belo Horizonte seleccionada):** el consumidor paga **R$ 45/mes en el
  plan semestral** (R$ 270) o **R$ 59/mes en el anual** (R$ 708), con renovación automática. Si el restaurante paga
  algo: **NO VERIFICADO**.
- **Cobertura:** **Armação dos Búzios aparece en la lista de ciudades**, junto con Cabo Frio, Arraial y otras. Cuántos
  restaurantes tiene en Búzios: **NO VERIFICADO**.
- **Flujo:** en la app se elige restaurante, día y horario; al pedir la cuenta se muestra el código del suscriptor y
  después se valora la visita.
- **Fidelización:** «Indique e ganhe» y alianza con el banco Inter.
- **Fuertes:** hábito de uso y presencia en Búzios.
- **Débiles:** solo gastronomía y con restricciones de días y horarios.
- **Frente a Búzios Flow:** ya ocupa el nicho de club de restaurantes. Flow **no debe competir con una suscripción de
  consumidor** (§2, O6). El 2×1 como mecánica del proveedor está en §3.5.

**Klook** — https://www.klook.com/ (403, no cargó; datos de su FAQ y de terceros)
- **Propuesta:** OTA de actividades, atracciones y transporte.
- **Monetización:** comisión negociada con cada proveedor; el porcentaje no es público. El alta es por un portal de
  proveedores (según Bokun, **NO VERIFICADO**).
- **Afiliados y creadores:** el programa «Kreators» da enlaces y una «Kreator Shop» por creador. Klook declara 30.000+
  Kreators; cifra propia, no auditada. Las comisiones de afiliado que publican terceros se contradicen (2-20 %):
  **NO VERIFICADO**.
- **Fidelización:** Klook Rewards (niveles Explorer y Gold) con KlookCash por reserva, del ~0,1 % al 2,4 % según su FAQ.
  Los créditos no caducan si se compra al menos una vez cada 12 meses. Hay además códigos promocionales y alianzas con
  tarjetas.
- **Flujo:** pago en la app y voucher QR. El detalle actual no se pudo ver por el 403.
- **Fuertes:** escala, distribución por creadores y fidelidad con saldo.
- **Débiles:** no está presente en el comercio local de Búzios. El saldo propio es un instrumento de valor almacenado.
- **Frente a Búzios Flow:** Flow ya tiene voucher, código y check-in (MAT). **No debe copiar el saldo o cashback**: FS
  §2.4-B y VRB §4.3 descartan «carteira» y créditos. La alternativa sin riesgo es Mi ahorro Flow (§3.3).

**TikTok GO** — newsroom.tiktok.com/introducing-tiktok-go (comunicado oficial del 12-05-2026, localizado por búsqueda);
socialmediatoday.com/news/tiktok-expands-tiktok-go-in-the-us/820056; cut.pro/pt-BR/blog/tiktok-go-brasil-reserva-hotel-passeio-comissao-criador-2026
- **Propuesta:** descubrir y **reservar alojamiento y actividades dentro de TikTok**, desde vídeos, la búsqueda o las
  páginas de lugar.
- **Socios en EE. UU.:** Booking.com, Expedia, Viator, GetYourGuide, Tiqets y Trip.com.
- **Brasil:** anunciado el 30-11-2026 con despliegue gradual desde diciembre y Agoda y Trip.com como socios. Fuente:
  prensa (cut.pro, Seu Dinheiro, Brasilturis). En fuente oficial de TikTok: **NO VERIFICADO**.
- **Flujo:** la reserva se hace sin salir de TikTok, pero **el pago, la cancelación y la atención los gestiona la OTA
  socia**.
- **Creadores:** etiquetan el lugar y el negocio con aviso de comisión y cobran por reserva. El porcentaje no es
  público. En EE. UU. se exige ser mayor de 18, tener 1.000 seguidores o más y ser invitado; esos requisitos salen de la
  prensa: **NO VERIFICADO**.
- **Comercios:** solo entran los hoteles y las experiencias que ya están en el catálogo de una OTA socia, que les cobra
  su comisión habitual. **Las pousadas pequeñas sin OTA, los barcos y los comercios quedan fuera**. Restaurantes:
  **NO VERIFICADO**.
- **Frente a Búzios Flow:** es una amenaza en el descubrimiento social y a la vez abre un hueco (§2, O1). Flow ya tiene
  publicaciones ligadas a ofertas y atribución diseñada (SA §3). No tiene programa de creadores (§2, O5).

**Búzios Club** — no se encontró ningún sitio o app oficial con esa propuesta.
- buziosclub.com.br carga una página de relleno de Hostinger, sin contenido.
- En la App Store hay una app «Búzios Club» (id6651826735, Mind Developer Ltda ME), pero su descripción habla de una
  guía gastronómica de Recife: es incoherente y no tiene valoraciones.
- Club de descuentos activo con ese nombre: **NO VERIFICADO**, no se analiza.

**Conexão Lagos Club** — **no encontrado**.
- conexaolagosclub.com.br no resuelve (DNS).
- Tres búsquedas (Região dos Lagos, Cabo Frio, Araruama) no dieron resultados pertinentes.
- No se afirma que exista.

**Referentes adicionales encontrados (para contexto, NO VERIFICADO el detalle):**
- **VisitNow Búzios:** canal de reserva directa de hoteles y pousadas de la Prefeitura con VisitNow y Omnibees, lanzado
  en 07-2023 según diariodorio.com y Panrotas. Argumenta frente a las OTA que cobran «até 40 %». Su comisión no es
  pública.
- **Visit Búzios (Convention & Visitors Bureau):** red de descuentos en comercios para quien reserva por su plataforma.
  La página dio 403.

### 1.2 Tabla comparativa

| | Conecta Búzios | ACHA | Portal da Cidade | Duo Gourmet | Klook | TikTok GO | **Búzios Flow (hoy / diseñado)** |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Foco Búzios / turismo | Sí / parcial | No / no | Sí / parcial | Nacional, con Búzios / gastronomía | No / sí | No / sí | **Sí / sí** |
| Transacción dentro | No (WhatsApp) | Sí (pago directo al comercio) | No (NO VERIFICADO) | No (descuento en la mesa) | Sí | Sí, la cobra la OTA | Sí, simulada hoy; real con MF y la pasarela |
| Reserva con cupo y fecha | No | No | No | No | Sí | Sí, vía OTA | **Sí** (MAT: inventario por noche, retenciones) |
| Monetización | R$ 99,90/mes | R$ 59,90/mes, 0 % | No pública | Consumidor R$ 45–59/mes | Comisión + afiliados | Comisión de la OTA; creador por reserva | Cargo turista + comisión (MF); planes fuera de la app (SC §7) |
| Cupones / promociones | No / destaque | Sí / sí | Sí (club) | 2×1 fijo | Códigos | De la OTA | Promociones por fecha (MAT); cupones de tienda diseñados (FS §2.4) |
| Precio honesto verificable | — | No consta | No consta | — | No consta | — | **Diseñado**: referencia 30/90 (MI §3.3), ahorro real (FS §4) |
| Contenido → compra | No | Vídeo con globos | No | No | Kreator Shop | Vídeo → reserva | Publicación → oferta (MAT); feed vertical (SC); enlaces (IB) |
| Etiquetar a terceros | No | Sí, sin consentimiento previo | No | No | No | El creador etiqueta negocios | **No** → Flow Connect (§3.1) |
| Creadores con comisión | No | No | No | No | Sí | Sí | No → O5 (Futura) |
| Fidelización | No | No | Club de cupones | Indique e ganhe | Saldo KlookCash | No | No → Mi ahorro (§3.3), reseñas (MI) |
| Métricas para el negocio | No consta | Panel | Vistas y cupones | No consta | Portal | De la OTA | Estadísticas por oferta (MAT); eventos y atribución (SA) |

---

## 2. Oportunidades detectadas

| # | Oportunidad | Evidencia | Respuesta (reutilizando) |
| --- | --- | --- | --- |
| O1 | **Hueco de TikTok GO**: pousadas sin OTA, barcos, buggy, noche y comercio no pueden vender desde TikTok | TikTok GO solo integra el inventario de OTA socias | Enlace de bio `/p/<code>` y página de respaldo (IB B1-B4), atribución `link:` (IB §4.5), texto «link na bio» (IB B7). Mensaje comercial: «tu TikTok vende sin pagar a una OTA» |
| O2 | **Ningún competidor local transacciona ni mide ventas**: Conecta y el Portal cobran por vitrina | §1.1 | El plan se vende con datos de reservas atribuidas (SA S8: mensualidad frente a ventas atribuidas). Es la diferencia frente al R$ 99,90 de Conecta |
| O3 | **Precio honesto como marca**: nadie muestra el ahorro con todos los cargos | §1.2 | Referencia 30/90 (MI §3.3), insignia de ahorro real (FS §4) y **Mi ahorro Flow** (§3.3) |
| O4 | **Comercio colaborativo** (pousada ↔ barco ↔ restaurante): ACHA lo hace sin consentimiento previo | ACHA Shop Viral | **Flow Connect** con autorización mutua (§3.1) |
| O5 | **Creadores con comisión por reserva**, como Klook y TikTok GO | §1.1 | **Futura**: obliga a pagar a terceros que no son proveedores (KYC, split, CONAR). Se apoya en la atribución de SA §3 y en los enlaces de IB. Se vigila TikTok GO en Brasil |
| O6 | **No competir con un club de consumidor**: Duo Gourmet ya está en Búzios | §1.1 | Sin suscripción de consumidor. Fidelización sin saldo: Mi ahorro y reseñas verificadas (MI §6) |
| O7 | **QR en el mostrador y en material impreso** (Conecta) | §1.1 | Ya diseñado: IB B9 (campañas y QR) |
| O8 | **Canales institucionales** (VisitNow, CVB) | §1.1, NO VERIFICADO | Decisión del CEO: alianza o coexistencia (§7, G7). No genera desarrollo |
| O9 | **Última hora real** como gancho diario (cupos de barco y pousada sin vender) | Ningún competidor local lo ofrece | **Flow Agora** sobre MI M-C (§3.2) |

---

## 3. Conceptos nuevos (diseño breve, reutilizando)

Regla común a todos: las migraciones van **después** de MF 30-34 y de las de SC, SA e IB. Nada de esta sección entra en
el lanzamiento inicial (§5).

### 3.1 Flow Connect: publicidad colaborativa entre proveedores

**Qué es.** Una publicación de un proveedor A (por ejemplo, una pousada) puede **etiquetar servicios del proveedor B**
(el barco del día siguiente). La etiqueta solo se ve si B la autorizó. Ambos ven sus métricas y cada reserva se atribuye
al proveedor que la vende.

**Reutiliza:**
- `connectical_offer_posts` como publicación maestra (SC §1, IB §1).
- «Varios servicios por publicación (hasta 3)» (SC §3, fase 2, 8 h), que es la base.
- Moderación (SC M10), eventos y atribución (SA §2-§3).
- Página de respaldo (IB B2).

**Nuevo:**
- `connectical_post_collaborations(post_id, offer_id, partner_provider_id, status requested|accepted|rejected|revoked,
  requested_at, decided_at, decided_by, terms_version)`.
- RPC `request`, `decide` y `revoke`, solo para el dueño del proveedor, con auditoría.
- **Acuerdo marco opcional** «autorizo a X a etiquetarme», revocable, para no aprobar publicación por publicación.

**Reglas verificables en el servidor:**
1. Sin `accepted` vigente, la etiqueta no se devuelve en el feed v2 ni en la página de respaldo. Si B revoca, la
   etiqueta desaparece al momento; la publicación de A sigue visible.
2. Solo se pueden etiquetar ofertas publicadas, de proveedores activos y con cupo. El precio que se muestra es siempre
   el del motor (SC §5.1), nunca un texto de A.
3. **Atribución**: se amplía la regla de objeto de SA §3. Una cotización de la oferta etiquetada y aceptada, hecha
   desde la publicación, se atribuye a `post:<id>` con `partner_provider_id`. B ve «reservas que te trajo A» y A ve
   «reservas que generaste para socios». La reserva siempre es de B y la cobra B. Siguen valiendo la autoatribución y
   «una sola vez».
4. **Sin dinero entre proveedores** en esta versión. Una comisión de referencia entre proveedores exigiría una columna
   nueva en el libro de MF §3.7, un contrato y revisión fiscal (VRB §5). Queda como decisión del CEO (§7, G3).
5. Etiqueta «Publicidade» si hay patrocinio (SC §5.1). Las publicaciones colaborativas en Instagram por API dependen de
   IB A1-A8 y quedan fuera de esta versión.

**Etapa y horas:** Segunda etapa, después del feed (SOC-04) y de SOC-15. ≈ 30 h: tabla y RPC 8, UI de petición y
bandeja 10, atribución y estadísticas 6, pruebas 6.

### 3.2 Flow Agora: última hora sin escasez ficticia

**Qué es.** Un carril y una vista «Agora» con plazas para hoy y mañana, horario, vigencia y precio de última hora, más
alertas voluntarias.

**Reutiliza:**
- La promoción de última hora de MI §3.2 (M-C: `max_lead_days` y `max_free_units`, evaluadas en `create_quote` bajo el
  bloqueo de la oferta).
- Inventario real (MAT).
- Horarios y salidas por día (MI §6, Segunda, 30 h), necesarios para barcos.
- «Plazas para hoy/mañana» de la tarjeta del feed (SC §5.1).
- Notificaciones voluntarias con consentimiento por tema y como máximo un envío al día (SA §7, S12).
- Vista previa de liquidación (MF §6.2) y referencia honesta (MI §3.3).

**Reglas verificables en el servidor (lo que distingue a Agora):**

| Mensaje | Condición en el servidor | Prohibido |
| --- | --- | --- |
| «Últimas N plazas» | N = cupo libre real de esa fecha leído al listar; solo si N ≤ umbral de la promoción | Números fijos, redondeos hacia abajo o contar como libres plazas retenidas |
| «Termina en hh:mm» | `valid_until` real de la promoción, **inmutable una vez publicada** (solo se puede adelantar o cancelar, no alargar) | Contadores que se reinician o alargan |
| «Precio de última hora R$ Y» | Precio final del motor con todos los cargos | Tachar si la referencia no es `eligible` (MI §3.3). Si no lo es: «Tarifa de última hora», sin porcentaje |
| Alerta | Consentimiento por categoría o proveedor seguido (SA §7), como máximo 1 al día, solo con cupo real en ese momento | «X personas viendo esto», urgencias sin dato, enviar sin consentimiento |

Un barrido marca como no visible la oferta Agora cuando el cupo llega a 0 o vence la promoción. La cotización vigente
15 minutos protege al turista (MI §3.2).

**Pendiente técnico.** Las promociones diarias de última hora rompen los «30 días limpios» de la referencia (MI §3.3)
si se aplican a todas las fechas. Propuesta: el periodo limpio se evalúa **por fecha de servicio fuera de la ventana de
última hora**. Hay que validarlo con jurídico junto a MI D4.

**Etapa y horas:** Segunda etapa. ≈ 14 h sobre MKT-10 y MKT-19: carril y vista 6, etiquetas verificadas e
inmutabilidad de `valid_until` 4, pruebas 4. Las alertas van dentro de ANA-13.

### 3.3 Mi ahorro Flow

**Qué es.** El turista ve el ahorro **real** acumulado en sus reservas y compras, calculado con todos los cargos, y
puede compartirlo.

**Reutiliza:**
- La regla de MI §3.3-4/5: la referencia y el pagado se comparan sobre la misma base, con cargo y procesamiento de la
  opción de referencia, y el ahorro solo cuenta si la referencia es `eligible`.
- Para Flow Shopping, `U − T_ref` (FS §4.1).
- La cotización congela `reference_price_cents` y `saving_cents` (MI §3.3, FS §4.3).

**Requisito de lanzamiento (0 h extra, ya dentro de MKT-05):** congelar en la cotización el **total de referencia con
cargos** y el ahorro. Sin eso el historial no se puede reconstruir después.

**Diseño:**
- RPC `connectical_my_savings()`, solo para el dueño:
  - Σ ahorro de reservas cobradas, **no simuladas**, neto de reembolsos (un reembolso total resta el ahorro);
  - desglose por reserva: fecha, oferta, «precio habitual con cargos», «pagaste» y «ahorraste».
- Pantalla en el perfil del turista con el texto «Comparado con el precio habitual de la misma oferta en Búzios Flow
  (el más bajo de los últimos 30 días), con todos los cargos».
- **Nunca** se compara con precios de otras plataformas ni con un «precio de mercado» sin verificar (CDC art. 37,
  MI §3.1).
- Compartir con `Share.share`: solo el total y el número de reservas, sin nombres ni fechas, más el enlace de la app
  (IB B1 cuando exista).
- Baja de cuenta: se borra con el turista. Es un agregado de sus propias reservas y no necesita tabla nueva.

**Etapa y horas:** Segunda etapa (necesita reservas reales con referencia `eligible`). ≈ 12 h: RPC 4, pantalla y
compartir 6, pruebas 2.

### 3.4 Tienda digital del proveedor: verificación de cobertura

| Pedido del CEO | Ya cubierto en | Hueco |
| --- | --- | --- |
| Enlace individual | IB B1/§4.5: `buziosflow.com/p/<code>`, enlace de bio por proveedor y canal | — |
| Catálogo con precios | Perfil comercial público (MAT, 202611170005) + catálogo; página de respaldo con «desde R$ X» del motor (IB B2), **pero descrita para una oferta** | La página de respaldo en **modo perfil**: lista de ofertas con precio final, próxima fecha con cupo y promociones vigentes |
| Publicaciones | Feed y perfil que abre el feed (SC §1, S3 de SA) | Pantalla de perfil dentro de la app: no tiene horas propias en SC |
| Promociones | Promociones vigentes (MAT) y colección Ofertas Flow (MI §6) | Incluido en el modo perfil |
| Ubicación | Barrio + «Cómo llegar» (MAT, Mapas PARCIAL) | Sin coordenadas por oferta: MKT-23, Futura |
| Disponibilidad y reservas | Inventario, cotización y reserva (MAT); B4 abre la oferta en la app | — |

**Conclusión: casi todo está cubierto.** No se crea una entidad nueva: hay que ampliar B2 con el modo perfil (≈ 10 h) y
añadir la pantalla de perfil en la app (≈ 12 h). Total ≈ 22 h, en la Segunda etapa (necesita LNK-01).

### 3.5 Motor avanzado de promociones

**Base existente:**
- Porcentaje por fechas, aplicado noche a noche, sin solapes y financiado por el proveedor (MAT, POL §3).
- Anticipada y última hora (MI M-C).
- Subsidio de plataforma solo por la administración (MF §3.5).
- Vista previa de liquidación obligatoria (MF §6.2, FS §4.3).
- Cupones gratuitos de tienda con QR (FS §2.4-A).

**Nuevos tipos** (columnas opcionales en la misma `connectical_offer_promotions`, evaluadas en `create_quote`, que lo
congela todo):

| Tipo | Modelo | Cálculo de `D` | Texto obligatorio |
| --- | --- | --- | --- |
| Importe fijo | `amount_off_cents` por unidad de precio o por reserva | min(importe, `L` de la fecha) | «R$ X de desconto», con el total final |
| N×M («2×1», «3×2») | `buy_n`, `pay_m`, solo en `person` y `ticket` | ⌊q / n⌋ · (n − m) · precio unitario de la fecha | Precio final por persona equivalente y total. Solo si la unidad gratis es el mismo servicio |
| Grupo | `min_quantity` + porcentaje | Porcentaje sobre `L` si q ≥ mínimo | «A partir de N personas» |
| Anticipada, última hora, temporada | MI §3.2 | Ya diseñado | Ya diseñado |
| Código promocional en la app | `code` único por promoción, con usos máximos y por cuenta | Igual que el tipo base | Condiciones visibles antes de cotizar (Dec. 7.962 art. 2) |
| Cupón QR en tienda | FS §2.4-A | En la caja, fuera del cobro de la app | FS §4 |

**Reglas:**
- Una sola promoción por noche y **los códigos no se acumulan** con otra promoción: gana la mayor, que es la regla de
  la Segunda etapa de MI §3.2.
- **Validación de rentabilidad y liquidación antes de publicar.** Al guardar, el servidor ejecuta `connectical_fin_compute`
  sobre escenarios representativos: cada opción de pago habilitada, la cantidad mínima y la máxima, y la fecha más
  barata y la más cara del rango. Rechaza si:
  - `N` (liquidación del proveedor) es ≤ 0;
  - `R` (neto de la plataforma) queda por debajo del margen mínimo de la política (MF §11 A4);
  - el subsidio supera el presupuesto restante.

  Guarda `preview_seen_at`, como FS §4.3.
- Tope de descuento: POL §3 (decisión abierta).

**Etapa y horas:** Segunda etapa.
- Importe fijo, N×M y grupo: ≈ 24 h.
- Códigos: ≈ 16 h.
- Validación por escenarios: ≈ 8 h.
- Cupones QR: ya están en FS, Expansión.

### 3.6 Suscripciones en cuatro niveles

Análisis completo en §4. La infraestructura ya está diseñada: tablas de planes, suscripciones, cupos, cobro manual
fuera de la app y renovación automática con Asaas (SC M7, M8 y fase 2). Los cuatro niveles son **datos** de
`connectical_plans`, no una entidad nueva: ≈ 6 h de configuración, textos y pruebas.

---

## 4. Análisis de los niveles de suscripción (hipotéticos)

### 4.1 Unificación de nombres y capacidades

Los documentos usan nombres incompatibles: el «Básico» de SC es un plan de pago, y el «Básico» del CEO es gratis. Esta
es la propuesta única, que consolida SC §8-1, IB §9-3 y FS §5:

| Capacidad | **Básico (gratis)** | **Social R$ 49,90** | **Premium R$ 99,90** | **Elite R$ 199,90** |
| --- | --- | --- | --- | --- |
| Vender y reservar, perfil, catálogo, promociones, check-in | Sí (**nunca se cobra el derecho a vender**: SC §7.2, FS §5) | Sí | Sí | Sí |
| Enlaces de perfil, oferta y publicación; copiar y compartir (IB) | Sí | Sí | Sí | Sí |
| Publicaciones al mes / historias activas | 3 / 1 | 10 / 3 | 15 / 5 | 40 / 10 |
| Estadísticas | Básicas (MAT) | Por publicación (SA S7) | + canal y campaña (IB B8) | + export e insights de redes (IB A6) |
| Campañas y QR (IB B9) | — | — | Sí | Sí |
| Flow Connect (§3.1) | Recibir etiquetas | Etiquetar a 1 socio | A 3 socios | Sin límite razonable |
| Espacios patrocinados al mes (SC §7.1) | 0 | 0 | 1 | 3 |
| Redes conectadas y publicaciones por API (IB A) | — | — | 1 red, 20/mes | 3 redes, 60/mes, con programación |

### 4.2 ¿Son razonables los precios para Búzios?

| Nivel | Referencia pública | Lectura |
| --- | --- | --- |
| Social R$ 49,90 | ACHA R$ 59,90 con todo incluido y **0 % de comisión** | Razonable como entrada para comercios, barcos individuales y buggy. Ojo: Flow además cobra comisión por reserva, así que el plan tiene que vender visibilidad y datos, no gestión |
| Premium R$ 99,90 | **Conecta Búzios R$ 99,90** (solo vitrina, sin transacción) | Razonable para pousadas y barcos, que tienen ticket alto. Hay que superar claramente a Conecta: reservas atribuidas, campañas y QR, patrocinio. Para tiendas pequeñas es caro mientras Flow Shopping no exista |
| Elite R$ 199,90 | No hay referencia local pública. FS §5 proponía R$ 149–249 | **Sin validar**. Sus diferenciales (publicación por API, insights) dependen de IB A1-A8, que es Segunda etapa tardía y está sujeta a la revisión de Meta. **No lanzar Elite hasta que existan**, o sustituirlo por patrocinio por resultado (SC §7.2-3) |
| Primer mes gratis | Conecta hace lo mismo | Razonable. **Sin tarjeta y sin conversión automática**: al final del mes, alta explícita con link de Asaas o Pix (SC M8). Así no hay sorpresa ni reclamación |

Comparación clave con la comisión: una reserva de pousada de 3 noches por R$ 1.500 deja a Flow un ingreso bruto de
**R$ 330** (cargo del 12 % = 180, más comisión del 10 % = 150; MF §2.2). Eso equivale a ~3,3 planes Premium. **Los
planes son un ingreso secundario: no pueden frenar la oferta reservable ni competir con ella.**

### 4.3 Ingresos potenciales (rangos, hipótesis)

**Universo** (FS §7):
- ~3.100–3.300 empresas en Búzios (CEMPRE 2024: 3.102–3.344).
- Por segmento:
  - alojamiento: 489 empresas (CNAE 55);
  - restaurantes y bares: 413;
  - barcos y paseos: sin dato CNAE (**NO VERIFICADO**);
  - comercio con vitrina: 400–650, que solo cuenta cuando exista Flow Shopping.
- Universo de planes: **≈ 900–1.000 de turismo + 400–650 de comercio ≈ 1.300–1.650**.

**ARPU** con una mezcla supuesta de 60 % Social, 30 % Premium y 10 % Elite = **R$ 79,90/mes**.

| Escenario a 12 meses del hito social | Pagadores | MRR | Anual |
| --- | --- | --- | --- |
| Conservador: 3 % de 1.300 | 39 | ≈ R$ 3.100 | ≈ R$ 37 mil |
| Base: 8 % de 1.450 | 116 | ≈ R$ 9.300 | ≈ R$ 111 mil |
| Optimista: 15 % de 1.650 (meta de FS §9 para comercio) | 248 | ≈ R$ 19.800 | ≈ R$ 238 mil |

Restas que no están en la tabla:
- coste de la pasarela por cobro (PAG);
- ISS y tributos sobre el ingreso (VRB §5);
- conversión tras el mes gratis, desconocida: se supone entre 30 % y 50 %;
- si las tiendas obligan a usar su compra dentro de la app (IAP), una comisión del 15 %.

Las 250 empresas que declara Conecta (unos R$ 25 mil de MRR si todas pagaran) están **NO VERIFICADAS** e incluyen meses
gratis.

### 4.4 Riesgo de compra dentro de la app

Remite a SC §7.2, sin repetirlo:
- lo que vende el plan (cupos, visibilidad, patrocinios dentro de la app) es contenido digital, y la guía 3.1.3(g) de
  Apple exige IAP para los «boosts»;
- veredicto: **vender solo fuera de la app**, sin precios ni botones en el binario;
- plan B: StoreKit / Play Billing, unas 40 h y un 15 % de comisión;
- alternativa sin IAP: patrocinio por resultado.

Cuatro niveles con precios visibles en el material comercial no cambian el veredicto, pero **la app no debe mostrar la
tabla de §4.1 con precios**: solo «Tu plan» y los cupos. Publicar en redes por API (Elite) también es un servicio
digital y refuerza el riesgo (IB §9-3).

---

## 5. Backlog consolidado único

**Etapas:**
- **L** = Lanzamiento inicial.
- **S** = Segunda etapa.
- **F** = Expansión futura.

**Columnas:**
- **h**: horas de desarrollo, pruebas y ensayo, tomadas del documento de origen. `n/e` = no estimado.
- **P**: prioridad según el método de §6.2. **OBL** = obligatorio (requisito legal, de seguridad o habilitante; no se
  puntúa).

**Deduplicaciones aplicadas:**
1. MI M-D (14 h) y SC M12 (14 h) quedan absorbidos por ANA-01 a ANA-08 (SA §9).
2. Las reseñas de MI (40 h) y de SC (32 h) quedan en MKT-15, con 40 h.
3. Vídeo propio: MI Futura (40 h) y SC fase 2 (32 h) quedan en MKT-22, con 32 h en S. La transcodificación en CDN pasa
   a F.
4. SA F2 (enlaces profundos) queda en LNK-01/LNK-02.
5. SA F5 y la importación por OAuth de SC quedan en PUB-01/PUB-02.
6. El editor de categorías de FS E1.10 lo cubre MKT-13. SHOP-01 baja ≈ 16 h si MKT-01 y MKT-13 ya existen.
7. El parámetro de atribución de MI (4 h) va en ANA-03, dentro de la migración 31.

**Sesgo aplicado:** el lanzamiento conserva **solo** lo que los documentos de origen ya marcaron como esencial, más los
pendientes P0/P1 de MAT y POL. **Ningún concepto nuevo entra en L.** El hito social (feed vertical y planes, que SC
llama «MVP») se clasifica en **S**, con decisión del CEO en §7.

### 5.1 Lanzamiento inicial (L)

| ID | Iniciativa | Origen | Reutiliza | h | Depende de | P |
| --- | --- | --- | --- | --- | --- | --- |
| OPS-01 | Cuentas del equipo y entrega real de códigos de correo | MAT (Despliegue P0, Autenticación) | `scripts/verify-email-delivery.mjs` | 4 | — | OBL |
| OPS-02 | Recorrido manual en iPhone y Android reales (incluidas las fotos) | MAT (iOS P1, Android, Fotos) | Builds actuales | 16 (est.) | Dispositivos | OBL |
| OPS-03 | SMTP propio o correo en pt-BR (hoy llega en inglés) | MAT | `[auth.smtp]` | 4 (est.) | Dominio | 30 |
| DOM-01 | Registrar `buziosflow.com`/`.com.br` y fijar el bundle ID | IB §8 D1-D2 | `identificadores-propuestos.md` | 0 (Dirección) | — | OBL |
| REG-01 | Cadastur, contrato de intermediación, NFS-e, textos de checkout pt-BR, evidencia de la cotización | VRB §8 | — | externo | Asesoría | OBL |
| POL-01 | Aprobar comisiones, cargo, tope de descuento y política de cancelación; encender el motor de cancelación | POL §1-4, MF §11 | Motor de cancelación ya probado | 2 | Decisión | OBL |
| POL-02 | Moderación previa de ofertas en el piloto | POL §5 | Consulta en `piloto-cerrado.md` | 0,5 | — | 30 |
| FIN-01 | Mig. 30: políticas versionadas, comisiones con historial, subsidios | MF §3.1-3.5 | Comisiones de 3 niveles (MAT) | 16 | — | 25 |
| FIN-02 | Mig. 31: `fin_compute`, opciones de pago, nueva `create_quote` con tarifa por fecha y atribución, `financialEngine.ts` | MF §2, §4, §9 | Cotización de la 29 | 34 | FIN-01 | 17 |
| FIN-03 | Mig. 32: libro, reembolsos con causa, contracargos, conciliación | MF §3.7-3.9, §7 | Reembolsos de la 0003 | 24 | FIN-02 | 25 |
| FIN-04 | Mig. 33: payouts, KPIs v2, `provider_stats` v2 | MF §8 | KPIs 202611150002/0004 | 18 | FIN-03 | 20 |
| FIN-05 | UI del turista: desglose, total por medio antes de elegir, voucher | MF §6.1, VRB §2.5 | `ReservationPortal` | 10 | FIN-02 | 25 |
| FIN-06 | UI del proveedor: vista previa de liquidación | MF §6.2 | `PromotionManager` | 10 | FIN-02 | 16 |
| FIN-07 | UI de administración de finanzas | MF §6.3 | `AdminConsole` | 24 | FIN-01..04 | 15 |
| FIN-08 | Pruebas, ensayo, procedimiento de producción y revisión | MF §10, §12 | `scripts/lab`, CI | 44 | FIN-01..07 | OBL |
| FIN-10 | Adaptador de pasarela (Asaas) + webhook firmado + sandbox; apagar el pago simulado | MAT (Pagos, Webhooks), PAG | Ingesta idempotente 0008 | n/e | Contrato | OBL |
| MKT-01 | Subcategorías (M-A), chips, búsqueda con sinónimos | MI §2, §6 | `connectical_categories` | 19 | — | 12 |
| MKT-02 | Portada con categorías y desplegable | MI §6 | `buildCatalog`, `CategoryBars` | 10 | MKT-01 | 12 |
| MKT-03 | Filtros comunes | MI §6 | `filterOffers` | 6 | MKT-01 | 16 |
| MKT-04 | Tarifa por fecha, dentro de la 31 | MI §3.4 | `connectical_inventory` | 28 | FIN-02 | 17 |
| MKT-05 | Referencia honesta 30/90 (M-B) + comparación sobre totales + **congelar el total de referencia y el ahorro** (base de Mi ahorro) | MI §3.3 | Promociones de la 29 | 24 | FIN-02 | 20 (veto legal si falta) |
| MKT-06 | Colección «Ofertas Flow» | MI §6 | Promociones vigentes | 6 | MKT-05 | 24 |
| MKT-07 | `min_age` +18 en noche y fiestas en barco | MI §2.5 | — | 6 | — | OBL |
| MKT-08 | Cotizaciones y cancelaciones por categoría en los KPIs (dentro de la 33) | MI §6 | 202611170004 | 6 | FIN-04 | 30 |
| MKT-09 | Control: ninguna `originalPrice` de demo en release ni en material | MI §1 | `releaseCatalog.test` | 1 | — | OBL |
| ANA-01 | Eventos append-only, ingesta, rollup y retención (A-1) | SA §2, E1 | Patrón de barridos | 24 | — | 16 |
| ANA-02 | Cliente: id de instalación rotativo, cola, `offer_view`, búsquedas y búsquedas sin resultados | SA E2, MI §5.1 | `matchesSearch` | 10 | ANA-01 | 16 |
| ANA-03 | Atribución: parámetro en la 31 y validación en el servidor | MI §5.1, SA §3, E3 | — | 7 | FIN-02 | 32 |
| ANA-04 | `provider_stats` v2 con vistas y atribuidas (dentro de la 33) | SA E4 | `ProviderStats` | 8 | FIN-04, ANA-01 | 32 |
| ANA-05 | Vistas en el embudo por categoría | SA E5 | — | 2 | ANA-01 | 20 |
| ANA-06 | Integridad básica | SA §4, E6 | Registro de auditoría | 8 | ANA-01 | 24 |
| ANA-07 | LGPD y tiendas: política, etiquetas, `PrivacyInfo` | SA E7 | Documentos legales | 6 | — | OBL |
| ANA-08 | Pruebas de analítica | SA E8 | CI | 12 | ANA-01..06 | OBL |
| LNK-01 | Enlaces cortos, página de respaldo, copiar y compartir, rutas entrantes y `link:` (B1-B4). **Condicionado a DOM-01**; sin dominio pasa a S | IB §3.1, §7 | `Share.share` | 42 | DOM-01, FIN-02 | 11 |
| SHOP-00 | Flow Shopping Etapa 0: decisiones y preguntas jurídicas. El conteo de campo es opcional (60 h de operaciones) | FS §8 | — | 4 | — | 16 |

**Total de desarrollo L ≈ 405 h** (MF 180 + MI 106 + SA 77 + IB 42) más la pasarela (n/e), las operaciones y lo
externo. ≈ 48 h caen dentro de las migraciones 31 y 33 y hay que planificarlas juntas.

**Recortables si el calendario aprieta:** LNK-01 (pasa a S sin perder nada si no hay dominio), MKT-02, MKT-03 y MKT-06.
**No recortables:** FIN-*, MKT-04, MKT-05, ANA-01..03 y ANA-07: son datos que no se recuperan después o riesgos CDC/LGPD.

### 5.2 Segunda etapa (S)

| ID | Iniciativa | Origen | Reutiliza | h | Depende de | P |
| --- | --- | --- | --- | --- | --- | --- |
| SOC-01 | Canonicalización ampliada de enlaces | SC M1 | `src/utils/social.ts` | 8 | — | 30 |
| SOC-02 | Función `social-embed` (oEmbed sin token) | SC M2 | Patrón de funciones | 16 | — | 12 |
| SOC-03 | Inserción en WebView | SC M3 | — | 16 | SOC-02 | 12 |
| SOC-04 | Feed vertical + feed v2 + de la tarjeta a la reserva | SC M4-M6 | `OfferFeed`, cotización | 40 | FIN-02, SOC-03 | 13 |
| SOC-05 | Planes, suscripciones, cupos y cobro fuera de la app (**4 niveles, §4**) | SC M7-M8, §3.6 | `connectical_settings`, auditoría | 26 + 6 | Decisión G2 | 7 |
| SOC-06 | Fotos propias en publicaciones | SC M9 | `offer-media` | 12 | — | 12 |
| SOC-07 | Denuncias y ocultar proveedor (App Store 1.2) | SC M10 | Moderación | 12 | SOC-04 | OBL |
| SOC-08 | Tarea de disponibilidad de inserciones | SC M11 | Schedules | 8 | SOC-02 | 16 |
| SOC-10 | «Pegar enlace copiado» + vista previa | SC M13 | `PostManager` | 4 | SOC-02 | 20 |
| SOC-11 | Textos legales de contenido | SC M14 | — | 6 + jurídico | — | OBL |
| SOC-12 | Pruebas del hito social | SC M15 | — | 30 | SOC-* | OBL |
| SOC-13 | Hoja de compartir entrante iOS/Android | SC §3 fase 2 | — | 24 | — | 8 |
| SOC-14 | Suscripción automática con Asaas | SC fase 2 | FIN-10 | 24 | SOC-05 | 12 |
| SOC-15 | Varios servicios por publicación (base de Flow Connect) | SC fase 2 | — | 8 | SOC-04 | 24 |
| SOC-16 | Verificación de la cuenta de TikTok | SC fase 2 | — | 6 | — | 16 |
| SOC-17 | Proveedor de confianza | SC fase 2 | — | 6 | SOC-07 | 16 |
| SOC-18 | Calendario de patrocinados | SC fase 2 | — | 12 | SOC-05 | 8 |
| MKT-10 | Anticipada y última hora (M-C) | MI §3.2 | Promociones | 16 | MKT-05 | 16 |
| MKT-11 | Marca «Exclusiva» con declaración | MI §3.2 | — | 6 | Jurídico | 10 |
| MKT-12 | Solapes «la mayor gana» + promoción por noche | MI §3.2 | — | 12 | MKT-10 | 8 |
| MKT-13 | Administración de categorías y subcategorías (cubre FS E1.10) | MI §6 | — | 16 | MKT-01 | 10 |
| MKT-14 | Atributos y filtros por categoría | MI §6 | — | 40 | MKT-01 | 8 |
| MKT-15 | Reseñas verificadas con check-in | MI §6, SC fase 2 | Check-in 202611170001 | 40 | — | 13 |
| MKT-16 | Traslados | MI §2.3 | — | 30 | — | 5 |
| MKT-17 | Restaurantes con reserva sin pago | MI §6, D3 | — | 20 | Decisión | 8 |
| MKT-18 | Noches mínimas y capacidad | MI §6 | — | 8 | — | 16 |
| MKT-19 | Horarios y salidas por día | MI §6 | Inventario | 30 | — | 11 |
| MKT-20 | Informes: promociones, recurrentes, ocupación, por publicación | MI §5.2 | — | 20 | ANA-01 | 15 |
| MKT-22 | Vídeo propio (30-60 s) | SC fase 2, MI §6 | `offer-media` | 32 | SOC-04 | 5 |
| ANA-09 | Me gusta, guardados, seguir, compartir, botones (S1-S5) | SA §8 | — | 44 | SOC-04 | 5 |
| ANA-10 | Agregados, panel completo del proveedor, plan frente a atribuidas, orgánico frente a patrocinado (S6-S9) | SA §8 | `ProviderStats` | 44 | SOC-05 | 11 |
| ANA-11 | Panel social del CEO (MRR, bajas) + retención de suscriptores (§6.1) | SA S10 | `AdminConsole` | 16 + 2 | SOC-05 | 15 |
| ANA-12 | Integridad avanzada | SA S11 | — | 10 | ANA-09 | 8 |
| ANA-13 | Notificaciones voluntarias (bandeja, consentimiento, resumen por correo); incluye las alertas de Agora | SA §7, S12 | — | 20 | Plan de InsForge | 16 |
| ANA-14 | Baja ampliada + pruebas de etapa 2 | SA S13-S14 | Lápida 29 | 24 | ANA-09 | OBL |
| LNK-02 | Universal Links / App Links | IB B5 | — | 12 | LNK-01, DOM-01 | 12 |
| LNK-03 | Compartir con foto + textos por destino | IB B6-B7 | — | 20 | LNK-01 | 12 |
| LNK-04 | Panel de enlaces | IB B8 | ANA-01 | 10 | LNK-01 | 15 |
| LNK-05 | Campañas y QR | IB B9 | `react-native-svg` | 8 | LNK-01 | 24 |
| LNK-06 | Pruebas de enlaces | IB B10 | — | 16 | LNK-02..05 | OBL |
| LNK-07 | Instagram Sharing to Stories | IB §7 | — | 12 | App de Meta | 12 |
| LNK-08 | Install Referrer (Android) | IB §4.5 | — | n/e | LNK-01 | — |
| PUB-01 | Instagram Publishing + Insights (A1-A8). **Abrir ya los trámites de Meta** | IB §3.2 | — | 170 | Verificación de Meta | 3 |
| NEW-01 | **Flow Connect** | §3.1 | SOC-15, SA §3 | 30 | SOC-15 | 7 |
| NEW-02 | **Flow Agora** | §3.2 | MKT-10, MKT-19, ANA-13 | 14 | MKT-10 | 16 |
| NEW-03 | **Mi ahorro Flow** | §3.3 | MKT-05 | 12 | MKT-05 + reservas reales | 16 |
| NEW-04 | **Tienda digital**: B2 en modo perfil + pantalla de perfil | §3.4 | IB B2, perfil 202611170005 | 22 | LNK-01 | 16 |
| NEW-05 | **Promociones avanzadas**: importe fijo, N×M, grupo | §3.5 | Promociones, MF | 24 | MKT-10 | 12 |
| NEW-06 | Códigos promocionales en la app | §3.5 | — | 16 | NEW-05 | 8 |
| NEW-07 | Validación de rentabilidad por escenarios antes de publicar | §3.5 | `fin_compute`, vista previa MF | 8 | FIN-02 | 40 |
| MEJ-01 | Métricas que faltan: tiempo hasta reservar, búsqueda → compra (§6.1) | §6 | ANA-01, `reservation_events` | 6 | ANA-01 | 30 |
| FIN-09 | Mig. 34: limpieza del legado | MF §9 | — | n/e | Versión estable | OBL |
| FIN-11 | Registro contable de las cuotas de planes (fuera de la cotización) | SC §7.1 | Libro MF | 8 (est.) | SOC-05 | OBL |
| REG-02 | Desde 2027: documento fiscal del proveedor por reserva (IBS/CBS) | VRB §8-12 | — | n/e | Asesoría | OBL |
| OPS-04 | OAuth de inicio de sesión | MAT, `autenticacion-oauth.md` | PKCE del SDK | n/e | Decisión | — |
| OPS-05 | Tipos de cambio reales | MAT (P2) | — | n/e | — | — |
| POL-03 | Políticas propias del proveedor | MAT | — | n/e | POL-01 | — |

**Total de desarrollo S ≈ 1.100 h** sin contar los n/e. Orden sugerido por P y dependencias:
1. Primero las piezas baratas: NEW-07, SOC-01, MEJ-01, LNK-05 y SOC-15.
2. El bloque indivisible del hito social: SOC-01..12, ANA-09..14 y SOC-05.
3. Después Agora, Mi ahorro y Tienda digital.
4. PUB-01, al final.

### 5.3 Expansión futura (F)

| ID | Iniciativa | Origen | Reutiliza | h | Depende de | P |
| --- | --- | --- | --- | --- | --- | --- |
| MKT-21 | «Mi viaje a Búzios», local, con reservas independientes | MI §4 | `TravelerAgenda` | 70 | MKT-19 | 4 |
| MKT-23 | Mapa incrustado, coordenadas, recomendaciones personalizadas | MI §6, MAT | — | n/e | — | — |
| ANA-15 | Push (APNs/FCM) | SA F1 | — | 32 | — | 8 |
| ANA-16 | App Attest / Play Integrity | SA F3 | — | 16 | — | 5 |
| ANA-17 | Cohortes y exportación | SA F4 | — | 20 | — | 8 |
| PUB-02 | TikTok Posting, Display y Share Kit | IB A9-A10 | — | 106 | Auditoría de TikTok | 4 |
| PUB-03 | Facebook Pages | IB A11 | — | 24 | Meta | 3 |
| PUB-04 | Programación propia + Reels | IB A12-A13 | MKT-22 | 26 | PUB-01 | 3 |
| SOC-19 | Compra dentro de la app (solo si Apple o Google lo exigen) | SC §7.2 | SOC-05 | 40 | Rechazo | condicional |
| SHOP-01 | Flow Shopping Etapa 1: piloto de Click & Collect (E1.1-E1.14) | FS §8 | Cotización, check-in, MF | 226 (−16 por dedup.) | L estable, MF 30-33, split | 3 |
| SHOP-02 | Cupones gratuitos con canje QR en tienda | FS §2.4-A | Check-in | 24 | SHOP-01 | 12 |
| SHOP-03 | Clave NFC-e e informe IBS/CBS (2027) | FS §6, §8 | — | 12 | SHOP-01 | OBL |
| SHOP-04 | Resto de la Etapa 2 (carrito, escáner, mercado, servicios por franja, comida, cupos de planes, electrónica, pruebas) | FS §8 | — | 202 | SHOP-01 | 3 |
| SHOP-05 | Futuro de FS (entregas, PDV/ERP, KYC de alcohol, multicomercio, fidelidad de residentes) | FS §8 | — | 260 | SHOP-04 | 2 |
| NEW-08 | Programa de creadores con comisión por reserva (O5) | §2 | SA §3, IB | 60 + jurídico | Payouts a terceros, KYC | 7 |

---

## 6. Mejora continua

### 6.1 Métricas pedidas → definición existente

| Métrica | Ya definida en | Fuente | Qué falta |
| --- | --- | --- | --- |
| Conversión búsqueda → compra | Embudo de MI §5.2; atribución con origen `search` (SA §3) | Eventos `search` + cotizaciones atribuidas | **Solo el informe** (MEJ-01): reservas cobradas atribuidas a búsqueda / instalaciones únicas con búsqueda con resultado |
| Publicación → reserva | SA §3 (tasa de conversión de publicación); IB B8 (`link:`) | Eventos + libro | — |
| Ahorro real | MI §5.2, FS §9 | M-B, `fin_compute` | Vista por turista: NEW-03 |
| Ingresos de proveedores | MF §8.2 (`settlement_cents`, pagado, pendiente) | Libro | — |
| Rentabilidad de Flow | MF §8.1 (ingreso neto `R`); por proveedor en MI §5.2 | Libro | Cuotas de planes en el libro: FIN-11 |
| Retención de suscriptores | SA S10 (MRR, bajas), sin fórmula | Suscripciones de SC | **Nuevo**: retención de logos mensual = activos al cierre que ya lo estaban al inicio / activos al inicio; conversión tras el mes gratis; ingresos netos retenidos (con subidas y bajadas de nivel) |
| Búsquedas sin resultados | MI §5.1-5.2 | `connectical_search_misses` | — |
| Cancelaciones y devoluciones | MI §5.2 (por actor y antelación), MF §7 (por causa), FS §9 (`withdrawal`) | `reservation_events`, libro | — |
| Rendimiento de ofertas | MI §5.2 (por promoción), `provider_stats` | Cotizaciones, eventos | Para Agora: plazas vendidas en la ventana de última hora / plazas ofrecidas |
| Tiempo hasta completar una reserva | **No existe** | Cotización y reserva (`created_at`, pago aprobado), eventos | **Nuevo** (MEJ-01): mediana y p90 de minutos entre cotización y pago aprobado, % de retenciones vencidas y reintentos de pago. Sin identificador de usuario no se mide «desde la primera vista» (decisión de privacidad de SA §2.2) |

Métricas de control que se vigilan siempre:
- reclamaciones por cada 1.000 reservas (FS §9);
- % de eventos excluidos por integridad (SA §4);
- descuadres entre el libro y la pasarela, que tienen que ser **0** (FS §9).

### 6.2 Método de priorización

**Puntuación:** `P = round(10 × I × C / E)`.

**Variables:**
- **I** (impacto comercial, 1–5): efecto esperado en reservas cobradas, ingreso neto `R` o retención de proveedores.
- **C** (confianza): 1,0 con dato propio o requisito firme; 0,8 con referencia de benchmark; 0,5 si es hipótesis sin
  validar.
- **E** (esfuerzo): XS ≤ 8 h = 1; S 9–24 h = 2; M 25–60 h = 3; L 61–120 h = 4; XL > 120 h = 6.

**Vetos, que se aplican antes de puntuar y con los que no sale nada aunque tenga P alto:**
1. **Seguridad y privacidad**: sin RLS revisada, sin sondas de fuga (MAT, «Privacidad»), o con un dato personal sin
   base legal LGPD.
2. **Rentabilidad**: si en los escenarios del motor `N ≤ 0` o `R` queda por debajo del margen mínimo (MF §11 A4), o si
   la iniciativa es un subsidio sin presupuesto aprobado (MF §3.5).
3. **Cumplimiento**: CDC/Decreto 5.903 (precio total y referencia honesta), tiendas de apps (3.1.3, 1.2), Cadastur.

**Regla de lanzamiento:** a L solo entra lo que es **OBL**, o lo que es irrecuperable si se hace después y cuesta
≤ 8 h. El resto espera, aunque tenga P alto.

**Cadencia:**
- Revisión mensual con las métricas de §6.1.
- C se recalcula con datos de campo, como las entrevistas de precios de §4.
- Una iniciativa con P < 5 durante dos revisiones seguidas se archiva.

---

## 7. Decisiones abiertas del CEO (solo las nuevas)

Las decisiones de MF §11, MI §7, SC §8, IB §9, SA §10, FS §10 y POL siguen abiertas y no se repiten aquí.

**Alcance**
- **G1.** ¿Se confirma el **hito social** (feed vertical y planes, SC «MVP») en la Segunda etapa y fuera del
  lanzamiento? Recomendado: **sí**. El feed actual se mantiene tal cual. Esto cierra a la vez SA D1.

**Suscripciones**
- **G2.** Aprobar los cuatro niveles **como hipótesis** con los nombres de §4.1 («Básico» = gratis), validarlos con
  15–20 entrevistas a pousadas, barcos y comercios antes de fijar precios, primer mes gratis sin tarjeta, y venta solo
  fuera de la app. Recomendado: **no ofrecer Elite** hasta que exista PUB-01, o sustituirlo por patrocinio por
  resultado.

**Flow Connect**
- **G3.** ¿Solo métricas y atribución, sin dinero entre proveedores (recomendado), o una comisión de referencia entre
  proveedores, con libro, contrato y revisión fiscal?

**Agora y promociones**
- **G4.** Umbral máximo de «Últimas N plazas» (propuesta: N ≤ 3 o ≤ 20 % del cupo), `valid_until` inmutable y alertas
  con un máximo de 1 al día y solo con consentimiento. Y la regla de referencia por fecha fuera de la ventana de última
  hora (§3.2), para jurídico.
- **G5.** Códigos promocionales: ¿quién los financia (el proveedor por defecto o un subsidio aprobado) y se acepta que
  no se acumulen?

**Ecosistema**
- **G6.** Programa de creadores (NEW-08): ¿se pospone a Futura vigilando TikTok GO Brasil? Recomendado: sí.
- **G7.** ¿Se exploran VisitNow Búzios y el Convention & Visitors Bureau como alianza (distribución institucional) o
  como competencia? No requiere desarrollo.

---

## Fuentes (consultadas el 05 y el 06-12-2026)

- https://conectabuzios.shop/ (VERIFICADO, releído el 06-12)
- https://acha.studioadamas.com.br/ y https://acha.studioadamas.com.br/shop-viral (VERIFICADO, releído el 06-12)
- https://buzios.digital/servico/portal-da-cidade/
- https://www.duogourmet.com.br/ y https://www.duogourmet.com.br/assinar
- https://www.klook.com/ (403); klook.com/faq (Rewards); klook.com/newsroom/kreator-socialcommerce-2024; bokun.io;
  involve.asia; ecomobi.com; uppromote.com (comisiones de afiliados contradictorias, NO VERIFICADO)
- newsroom.tiktok.com/introducing-tiktok-go; socialmediatoday.com/news/tiktok-expands-tiktok-go-in-the-us/820056;
  technode.com (14-05-2026); cut.pro/pt-BR/blog/tiktok-go-brasil-reserva-hotel-passeio-comissao-criador-2026;
  Seu Dinheiro y Brasilturis (Brasil, prensa)
- buziosclub.com.br (página de relleno); apps.apple.com/us/app/id6651826735
- conexaolagosclub.com.br (no resuelve)
- diariodorio.com y Panrotas (VisitNow Búzios); Visit Búzios (403)
- Datos de mercado: FS §7.1 (IBGE CEMPRE, SIDRA 9509/9418)
