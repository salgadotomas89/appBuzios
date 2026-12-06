# Búzios Flow — Documento estratégico maestro

Versión 1 · 06-12-2026 · rama `work/rc-1.0`. Consolida las órdenes del CEO del 05-12-2026 (reactivación, protocolo
multiagente, distribución bilateral del costo de procesamiento, social commerce, marketplace integral, Flow Shopping,
social analytics, integración bidireccional, benchmark) y el estado técnico verificado. Cada tema tiene su documento de
detalle (índice al final); aquí están las conclusiones, el alcance por etapa, el camino crítico y las decisiones.

Niveles de estado: **Desarrollado** (código en la rama) · **Probado** (pruebas automáticas: Jest, PostgreSQL local,
laboratorio InsForge 2.3.5, simulador iOS) · **Desplegado** (aplicado en buziosflow) · **Operativo** (validado con
clientes, cuentas o dispositivos reales). Nada está operativo para clientes todavía.

---

## 1. Principio empresarial

Cada proveedor promociona y vende sus propios servicios; Búzios Flow aporta la infraestructura comercial, la
exposición, las reservas, los pagos mediante instituciones autorizadas y la monetización. Prioridades: conversión,
reserva rápida, precio final honesto, incorporación sencilla de proveedores, rentabilidad por transacción y seguridad
financiera. Nada que retrase el lanzamiento sin aportar valor medible al turista, al proveedor o a la plataforma.

## 2. Estado real (verificado el 05/06-12-2026)

| Componente | Estado | Evidencia y lo que falta |
| --- | --- | --- |
| Aplicación turística (catálogo, búsqueda, detalle, agenda) | Probado | Jest 338; iOS UI test03; catálogo vacío muestra «llegan pronto» |
| Registro de turistas y verificación de correo | Probado | iOS test01/02 contra Mailpit; **falta un buzón real** (correo llega en inglés) |
| Portal de proveedores | Probado | Ofertas, cupo, rangos, fotos, promociones, estadísticas; iOS test05 |
| Administración general | Probado | Finanzas, KPI, auditoría, moderación, incidencias, reembolsos; iOS test06 |
| Alojamientos | Probado | Inventario por noche, concurrencia de 8 sesiones sin sobreventa |
| Paseos en barco / excursiones | Probado | Por persona y por grupo; mismas garantías de cupo |
| Discotecas y VIP | Probado (genérico) | Categorías `noche` y `experiencias`; falta `min_age` +18 (MKT-07) |
| Reservas y disponibilidad | Probado | Retenciones, idempotencia, cancelación; desde la 29 sin cancelar tras el inicio |
| Promociones | Parcial | Motor por fechas, ahora noche a noche (29); **falta referencia honesta 30/90** (riesgo CDC art. 37) |
| Comisiones configurables | Parcial | Tres niveles, congeladas por reserva, referencia 10/18/15/19 % probada (e2e 5e); **falta el modelo bilateral** |
| Pagos con tarjeta y Pix | Simulado / bloqueado | Pagos simulados con doble llave (28); sin pasarela contratada |
| Reembolsos y cancelaciones | Parcial | Reembolso con topes y cierre de reembolso (29); falta reparto entre cargo, comisión y proveedor; política sin aprobar |
| Notificaciones | Bloqueado | Sin SMTP propio ni push; el comprobante se comparte desde la app |
| Español y portugués | Probado | Contrato de errores SQL ↔ textos; inglés parcial |
| Seguridad y protección de datos | Probado, sin desplegar | Eliminación de cuenta (27), guardia de pagos (28), endurecimiento (29); dos auditorías independientes sin hallazgos críticos |
| Publicación iOS | Parcial | Build Release y 7/7 pruebas de interfaz en simulador; falta bundle ID, cuenta Apple, iPhone real |
| Publicación Android | Parcial | APK/AAB de laboratorio compilados (JDK 17 y SDK instalados); sin emulador ni teléfono; falta applicationId y clave de Play |
| Rentabilidad comercial | Diseñado | Motor bilateral especificado; sin costo de pasarela en la base ni liquidación a proveedores |

**Backend buziosflow:** 26 de 29 migraciones aplicadas, esquema sin deriva (verificado con lecturas). 0 usuarios,
0 ofertas, 0 reservas. Las migraciones 27, 28 y 29 están desarrolladas, probadas, revisadas dos veces y ensayadas sobre
una copia restaurada de producción, **sin aplicar** (ver §8, decisión D5). Hallazgo vigente: en producción el
interruptor de pagos simulados está **encendido** y no hay marca de entorno; con 0 usuarios no hay exposición hoy, y la
migración 28 lo neutraliza (producción rechaza pagos simulados y, con la 29, también las retenciones sin pasarela).

**Avance estimado (metodología):** sobre los 18 componentes anteriores, contando 1 por Probado, 0,5 por Parcial y 0
por Simulado, Bloqueado o Diseñado: **13 de 18 ≈ 72 %** del lanzamiento comercial con dinero real. Para un piloto
cerrado con pagos simulados el desarrollo está prácticamente completo (faltan identificadores, cuentas y aplicar
27–29). Por horas, el lanzamiento comercial requiere **≈ 405 h** de desarrollo más la integración de la pasarela
(≈ 60–100 h según el contrato), además de operaciones y trámites externos.

## 3. Modelo comercial definitivo

**Turismo — modelo bilateral** ([motor-financiero-bilateral.md](../finanzas/motor-financiero-bilateral.md)):
cargo de servicio al turista + comisión comercial al proveedor + costo real de la pasarela repartido entre ambos.
Configuración inicial propuesta por el CEO: turista 12 %, alojamiento 10 %, procesamiento de referencia 3 %, reparto
50/50, absorción de la plataforma 0 %. Caso de referencia reproducido al centavo: R$ 140,00 → el turista paga 159,19;
el proveedor recibe 123,61; Búzios Flow 30,80; pasarela 4,78. Todo en centavos, con políticas versionadas por
categoría y medio de pago, congeladas en cada reserva, libro de asignaciones para reembolsos, contracargos,
conciliación de la tarifa real y liquidaciones.

**Condiciones regulatorias** ([viabilidad-regulatoria-brasil.md](../finanzas/viabilidad-regulatoria-brasil.md)):
viable con condiciones. Mostrar el total por medio de pago antes de confirmar; preferir «desconto Pix» sobre el precio
con tarjeta antes que un recargo; **no cobrar un 3 % fijo como «processamento» en Pix** cuando el costo real es de
≈ R$ 1 (usar el costo real por medio, que el motor ya admite); cobrar mediante el split de una institución de pago
autorizada (no custodiar dinero); Cadastur obligatorio; la parte de procesamiento que paga el turista es ingreso
gravado, así que «absorción 0 %» no se cumple después de impuestos. Requiere abogado y contador brasileños.

**Comercio local (Flow Shopping):** solo comisión al comercio (6–10 % recomendado), sin el cargo turístico del 12 %:
con ese cargo el comercio debería bajar un 16,5 % su precio para que el cliente ahorre un 5 % real.

**Suscripciones de proveedores (hipótesis, no precios):** Básico gratis · Social R$ 49,90 · Premium R$ 99,90 ·
Elite R$ 199,90, primer mes gratis, sin permanencia. Benchmark local: ACHA R$ 59,90, Conecta Búzios R$ 99,90 (primer
mes gratis). Ingreso potencial R$ 3.100–19.800/mes; una sola reserva de pousada de R$ 1.500 deja ≈ R$ 330 brutos, más
que tres planes Premium: **la comisión por reserva es el motor de ingresos; los planes son complemento**. Se venden
fuera de la app (Apple 3.1.3(g): un patrocinio vendido dentro de la app exige compra integrada con 15 %).

## 4. Producto por capas

| Capa | Qué es | Documento |
| --- | --- | --- |
| Núcleo de reservas | Catálogo, cotización congelada, cupo sin sobreventa, comprobante BZ y check-in, panel de proveedor y administración | (existente) |
| Motor financiero bilateral | Precio final con todos los cargos, liquidación previa, libro, conciliación, liquidaciones | [motor-financiero-bilateral.md](../finanzas/motor-financiero-bilateral.md) |
| Marketplace integral | 15 categorías del CEO como subcategorías administrables bajo 7 raíces; Oferta Flow con referencia honesta; «Mi viaje» futuro | [marketplace-integral.md](marketplace-integral.md) |
| Social commerce | Contenido propio de IG/TikTok por reproductores oficiales y subida propia, vinculado a servicios; feed vertical; planes | [diseno-ecosistema.md](../social-commerce/diseno-ecosistema.md) |
| Integración bidireccional | Enlaces comerciales inteligentes, página web de respaldo, publicación en redes por APIs oficiales | [integracion-bidireccional.md](../social-commerce/integracion-bidireccional.md) |
| Analítica social | Un único modelo de eventos anónimos, atribución, integridad, paneles del proveedor y del CEO | [social-analytics.md](../analitica/social-analytics.md) |
| Flow Shopping | Comercio local con productos, variantes, stock y Click & Collect con el comprobante como QR | [flow-shopping.md](../expansion/flow-shopping.md) |
| Conceptos del benchmark | Flow Connect, Flow Agora, Mi ahorro Flow, tienda digital, promociones avanzadas | [benchmark-y-backlog.md](benchmark-y-backlog.md) |

Reglas transversales: solo APIs y reproductores oficiales (sin scraping, descargas ni marcas de agua), sin catálogo
musical propio, sin escasez ficticia ni «de/por» engañoso, privacidad por diseño (el proveedor nunca ve el uuid del
turista; el turista nunca ve la comisión; nadie ve quién vio una publicación), categorías reguladas deshabilitadas.

## 5. Alcance por etapa

El backlog único y deduplicado está en [benchmark-y-backlog.md §5](benchmark-y-backlog.md). Resumen:

**Lanzamiento inicial (≈ 405 h + pasarela):** motor financiero bilateral (migraciones 30–33, interfaz del turista,
del proveedor y de administración; 180 h); adaptador de pasarela con webhook firmado y apagado del pago simulado;
subcategorías y portada por categorías; tarifa por fecha; referencia honesta 30/90 con congelación del ahorro;
`min_age` +18; base de analítica anónima, búsquedas sin resultados y atribución (77 h); LGPD y fichas de tienda
corregidas (hoy dicen «sin analítica»); enlaces cortos y página de respaldo **solo si el dominio existe antes**
(42 h). No recortables: motor financiero, tarifa por fecha, referencia honesta, base de analítica y LGPD.

**Segunda etapa (≈ 1.100 h):** feed vertical social y planes de proveedor; Me gusta, guardados, seguir y paneles
completos; notificaciones por correo y dentro de la app; Universal/App Links; publicación en Instagram por API;
Flow Shopping etapa 1 (piloto de moda, beachwear, surf y souvenirs en Centro, Rua das Pedras y Orla Bardot); Flow
Connect, Flow Agora, Mi ahorro Flow y promociones avanzadas; Traslados.

**Expansión futura:** «Mi viaje a Búzios» (itinerario con cobros independientes por proveedor; sin cobro agrupado sin
certificación financiera), TikTok y Facebook por API, push, programa de creadores, Flow Shopping etapa 2, otros
destinos de Brasil.

## 6. Camino crítico del lanzamiento comercial

1. Decisiones D1–D4 del CEO (§8) → 2. aplicar 27–29 en buziosflow con respaldo (D5) → 3. migraciones 30–31 del motor
financiero con tarifa por fecha y atribución → 4. contrato de pasarela y adaptador en su sandbox → 5. migraciones
32–33, interfaces y analítica base → 6. ensayo completo en laboratorio y sobre copia de producción → 7. bundle ID,
cuentas de desarrollador, recorrido en iPhone y Android reales → 8. revisión jurídica y fiscal, Cadastur →
9. prueba cerrada (TestFlight / Play) con proveedores reales → 10. publicación.

## 7. Calidad, seguridad y operación (esta jornada)

- **Pruebas en verde sobre el código final:** Jest 338, TypeScript y ESLint limpios, inventario de esquema (420
  objetos), integración PostgreSQL 67, piloto 8, compatibilidad InsForge 7, actualización de migraciones 3, e2e del
  laboratorio InsForge 2.3.5 143 comprobaciones, interfaz iOS 7/7 (registro con código, sesión, catálogo, reserva con
  pago simulado y cancelación, proveedor, administración con reembolso, eliminación de cuenta).
- **Defectos encontrados y corregidos:** el teclado tapaba botones en iOS (afectaba a todos los formularios); la clave
  del laboratorio quedaba obsoleta al compilar; cancelación de reservas ya prestadas; promoción multinoche aplicada a
  toda la estancia; eliminación de cuenta bloqueada para siempre con reembolsos parciales; pagos asíncronos tardíos;
  interbloqueo eliminación/reserva; carrera eliminación/aprobación de proveedor; retenciones sin pasarela en producción;
  y un rechazo que habría ocurrido al aplicar en producción: InsForge prohíbe `set_config` en migraciones (detectado por
  el laboratorio real, sustituido por una tabla de marcas por transacción).
- **Auditorías independientes:** migraciones 27/28 (sin críticos ni altos), finanzas (ocho hallazgos, los de código
  corregidos en la 29 y los de modelo resueltos por el motor bilateral), migración 29 dos veces (sin bloqueantes).
- **Respaldo:** `~/RespaldosBuziosFlow/20261206_020802_snapshot`, verificado por huella idéntica a producción.
- **Riesgos abiertos:** referencia de precios tachados sin historial (CDC); pasarela sin contratar; política de
  privacidad desalineada con la analítica futura; ningún dispositivo real probado; correo de verificación en inglés y
  sin buzón real validado; rechazo en App Review si los planes se venden dentro de la app.

## 8. Decisiones del CEO

**Bloqueantes del lanzamiento (agrupadas):**

- **D1. Identidad y cuentas:** registrar `buziosflow.com`/`.com.br`, fijar `com.buziosflow.app`, abrir Apple
  Developer y Google Play de la empresa, iniciar la verificación de empresa en Meta (costo 0, plazo largo).
- **D2. Pasarela y cumplimiento:** elegir pasarela (recomendado Asaas con split; Stripe de respaldo), contador y
  abogado brasileños, Cadastur.
- **D3. Economía:** tasas por categoría (cargo 12 % en todas o no; barcos 18 %, noche 15 %, VIP 18–20 %),
  procesamiento por costo real de cada medio (recomendado por el estudio regulatorio) o por opción de referencia,
  cuotas, margen mínimo, devolución del cargo de servicio al cancelar, «quien causa, paga» lo no recuperable,
  frecuencia de liquidación.
- **D4. Precio honesto:** regla de referencia 30/90, tarifa por fecha en el lanzamiento (+28 h, recomendado), no usar
  «Exclusiva» hasta el visto bueno jurídico (usar «Oferta Flow»).
- **D5. Autorizar aplicar 27, 28 y 29 en buziosflow** siguiendo el procedimiento ensayado (respaldo previo, un
  archivo a la vez, comprobación remota 29/29). Efecto: producción rechaza pagos simulados y retenciones hasta que
  exista la pasarela, que es lo correcto.
- **D6. Alcance:** confirmar el feed social, los planes y Flow Shopping en la segunda etapa (fuera del lanzamiento).
- **D7. Operación:** primer administrador real, cuentas del equipo, buzón real para validar el correo, plan de InsForge
  (condiciona el correo propio en portugués).

**No bloqueantes** (ver cada documento): niveles de suscripción como hipótesis validada con 15–20 entrevistas y sin
Elite hasta tener publicación por API; contador público de Me gusta (recomendado: no); ventana de atribución (24 h);
retenciones de analítica; Flow Connect sin dinero entre proveedores; umbrales de Flow Agora; financiación de cupones;
programa de creadores pospuesto; alianzas con VisitNow Búzios y el Convention Bureau.

## 9. Dependencias externas

| Dependencia | Responsable |
| --- | --- |
| Dominio, bundle ID, cuentas Apple/Google/Meta | Dirección |
| Contrato de pasarela, receptor de fondos, emisión fiscal | Dirección + Contabilidad |
| Revisión jurídica (política, términos, checkout, eliminación de cuenta, TikTok, Marco Civil) | Abogado brasileño |
| Cadastur, ISS/PIS/COFINS, IBS/CBS | Contador |
| Proveedores reales y primeras ofertas | Equipo comercial |
| iPhone y Android reales para el recorrido | Equipo |
| Autorizar migraciones en producción | Dirección (autoriza) + Ingeniería (ejecuta) |

## 10. Índice de documentos

- Finanzas: [motor-financiero-bilateral.md](../finanzas/motor-financiero-bilateral.md),
  [viabilidad-regulatoria-brasil.md](../finanzas/viabilidad-regulatoria-brasil.md),
  [comparativa-pasarelas-brasil.md](../pagos/comparativa-pasarelas-brasil.md)
- Producto: [marketplace-integral.md](marketplace-integral.md), [benchmark-y-backlog.md](benchmark-y-backlog.md),
  [diseno-ecosistema.md](../social-commerce/diseno-ecosistema.md),
  [integracion-bidireccional.md](../social-commerce/integracion-bidireccional.md),
  [social-analytics.md](../analitica/social-analytics.md), [flow-shopping.md](../expansion/flow-shopping.md)
- Operación: [procedimiento-produccion-migraciones-27-29.md](../procedimiento-produccion-migraciones-27-29.md),
  [rollback/](../rollback/), [publicacion/](../publicacion/), [legal/](../legal/)
