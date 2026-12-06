# Búzios Flow — Tablero único de ejecución

Actualizado: 06-12-2026. Fuente de verdad para no duplicar trabajo entre agentes. Detalle de cada iniciativa en
[benchmark-y-backlog.md §5](benchmark-y-backlog.md); contexto en [documento-maestro.md](documento-maestro.md).

Reglas de ejecución (auditoría del Mac, 06-12): 3–4 agentes de desarrollo a la vez (hasta 5 si son ligeros), **una**
compilación nativa a la vez, **un** simulador, **un** laboratorio Docker; no compilar con <10 GB libres (iOS necesita
5–8 GB, Android 2–4 GB) ni con swap >7 GB. Cada agente trabaja en su worktree; la integración la centraliza la
dirección técnica; ningún componente crítico se certifica sin auditoría independiente.

## 1. Objetivo 1 — Demostración comercial instalable

| Tarea | Estado | Evidencia / bloqueo |
| --- | --- | --- |
| Contrato de datos y almacén en memoria | Hecho | `src/demo/types.ts`, `storeContract.ts`, `store.ts` (25 pruebas) |
| Motor financiero bilateral real | Hecho | `src/lib/financialEngine.ts`: caso R$140 exacto y 5.000 casos por modelo |
| Datos ficticios: 19 categorías, 27 establecimientos, 60 ofertas, 31 publicaciones | Hecho | `src/demo/data/` |
| Turista: portada, categorías, Ofertas Flow, Agora, detalle con total por medio, compra/reserva con QR, stories, pedidos, Mi ahorro | Hecho | `src/demo/tourist/` (21 pruebas, QR verificado con lector independiente) |
| Negocio: panel, estadísticas demostrativas, Flow Finanças, alta con liquidación previa, planes, panel CEO | Hecho | `src/demo/provider/` (9 pruebas) |
| Contenedor DEMO, entrada separada, aislamiento de producción | Hecho | `index.demo.js`, prueba de no-importación |
| APK Android firmado con clave de laboratorio | Hecho (`e870b4d`) | `BuziosFlow-DEMO-20261206-e870b4d-LAB-firma.apk`, SHA-256 `21dc21be…31bab3`, paquete `com.buziosflow.demo`, certificado `209b89f1…`, sin URL ni claves de producción |
| Auditoría independiente de la demo | Hecha: 1 bloqueante, 2 altos, 15 hallazgos | Los 15 corregidos (428 pruebas) |
| Revisión visual en simulador iOS (recorrido automático `DemoTourUITests`) | Hecha | Corregidos: carruseles horizontales invisibles, tarjeta de fila estirada, chips seleccionados ilegibles en el encabezado de Negocio. Capturas en `demo/capturas/` |
| Instalación en iPhone | **Bloqueado** | Requiere que Christopher inicie sesión con su Apple ID en Xcode («Personal Team», 7 días) o cuenta de empresa para TestFlight |
| Prueba en teléfono físico | Pendiente | Requiere el teléfono de Christopher |

## 2. Objetivo 2 — Versión comercial diferenciada (lanzamiento)

| Bloque | Horas | Paralelizable | Depende de |
| --- | --- | --- | --- |
| Motor financiero: migraciones 30–33 + interfaces + pruebas | 180 | Parcial (30→31→32→33 en serie; interfaces en paralelo tras 31) | Decisión D3 |
| Adaptador de pasarela + webhook firmado + apagar simulado | 60–100 | Tras 31 | Contrato (D2) |
| Marketplace: subcategorías, portada, tarifa por fecha, referencia honesta, +18 | 106 (≈48 dentro de 31/33) | Sí (subcategorías ya; precio tras 31) | D4 |
| Analítica base, atribución, LGPD | 77 | Sí | Política de privacidad (jurídico) |
| Enlaces cortos y página de respaldo | 42 | Sí | Dominio (D1) |
| Identificadores, firma real, builds de tienda | 5 | — | D1 |
| **Total** | **≈ 470–510 h** | | |

Segunda etapa (social, planes, Flow Shopping piloto, Connect, Agora, Mi ahorro completo): ≈ 1.100 h.

**Ruta crítica:** decisiones D1–D5 → aplicar 27–29 en producción → migraciones 30–31 → pasarela en sandbox → 32–33,
interfaces y analítica → ensayo completo → cuentas y dispositivos reales → revisión jurídica y fiscal → prueba cerrada
→ publicación.

## 3. Fechas estimadas (con supuestos explícitos)

| Hito | Estimación | Supuestos |
| --- | --- | --- |
| Demo instalable en Android | 06–07-12-2026 | Correcciones de la auditoría hoy; APK recompilado y verificado |
| Demo en iPhone | El mismo día en que Christopher conecte su iPhone e inicie sesión en Xcode | Equipo personal gratuito; caduca a los 7 días |
| Versión candidata técnica (pagos aún en sandbox) | 2–3 semanas desde las decisiones D3–D4 | 3–4 agentes en paralelo con integración y auditoría diarias; ≈ 470 h de trabajo de agentes |
| Publicación en prueba cerrada (TestFlight / Play) | ≥ 1 semana después de la candidata | Cuentas Apple/Google de la empresa, dominio, bundle ID, contrato de pasarela firmado y en sandbox |
| Publicación comercial | No se puede fechar con fundamento hoy | Depende de revisión jurídica y fiscal, Cadastur, aprobación de la pasarela y revisión de Apple/Google (habitualmente 1–7 días por envío) |

No hay porcentajes inventados: el avance se mide por componentes verificados (documento maestro §2: 13 de 18,
≈ 72 % para el lanzamiento comercial con dinero real) y por horas restantes de este tablero.

## 4. Dependencias externas y responsables

| Dependencia | Responsable | Bloquea |
| --- | --- | --- |
| Apple ID para instalar la demo en iPhone | Christopher | Demo en iPhone |
| Dominio, bundle ID, cuentas Apple/Google, verificación Meta | Dirección | Publicación, enlaces |
| Pasarela (Asaas recomendada), contador, abogado, Cadastur | Dirección | Dinero real |
| Tarifas por categoría, política de cancelación, referencia honesta | CEO | Motor financiero |
| Autorizar aplicar 27–29 en buziosflow | CEO | Todo lo que va a producción |
| Proveedores reales | Christopher / equipo comercial | Catálogo real |

## 5. Riesgos y bloqueos actuales

- Disco: 14–17 GB libres; solo cabe una compilación nativa a la vez. Steam (26 GB) es la mayor ganancia posible y es
  decisión personal del usuario.
- Swap del Mac alto (≈ 6,5/8 GB, 17 días sin reiniciar): reiniciar cuando no haya agentes ni pruebas activas.
- Producción con el interruptor de pagos simulados encendido (0 usuarios): lo neutraliza la migración 28.
- La demo vende con datos ficticios: el guion y las etiquetas lo dejan claro; no confundir con la versión comercial.
