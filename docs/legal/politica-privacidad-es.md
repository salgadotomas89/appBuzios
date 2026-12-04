> **BORRADOR — requiere revisión de un abogado brasileño antes de publicarse.**
> Traducción al español de [politica-privacidade-pt-BR.md](politica-privacidade-pt-BR.md), que es la versión de
> referencia. Basada en el comportamiento real del código el 04-12-2026 (rama `work/rc-1.0`). No afirma cumplimiento
> legal. Los campos entre corchetes se completan según [expediente-pendientes-juridicos.md](expediente-pendientes-juridicos.md).

# Política de Privacidad — Búzios Flow

Última actualización: [FECHA DE PUBLICACIÓN]

Esta política explica cómo la aplicación **Búzios Flow** ("la app") trata datos personales conforme a la Ley
brasileña nº 13.709/2018 (Ley General de Protección de Datos — LGPD). En caso de divergencia prevalece la versión en
portugués.

## 1. Responsable (controlador)

[RAZÃO SOCIAL], CNPJ [CNPJ], con domicilio en [ENDEREÇO] ("nosotros"). Contacto: [E-MAIL DE CONTATO].

Búzios Flow es un marketplace que conecta viajeros con proveedores locales de servicios turísticos en Armação dos
Búzios (RJ, Brasil). Cada proveedor responde por los datos que trate fuera de la app para prestar su servicio.
[CONFIRMAR CON EL ABOGADO: rol del proveedor respecto de los datos de reserva.]

## 2. Datos que tratamos

| Categoría | Datos | Cuándo |
| --- | --- | --- |
| Cuenta | Nombre indicado al registrarse, correo, contraseña (gestionada por el proveedor de autenticación; la app no la guarda), identificador interno, rol (viajero, proveedor, administración), fecha de alta, país del perfil | Al crear la cuenta |
| Verificación y acceso | Código de verificación enviado por correo; token de sesión guardado cifrado en el propio dispositivo (Keychain en iOS, Keystore en Android) | Al verificar el correo e iniciar sesión |
| Reservas | Oferta, fechas del servicio, cantidad, importes en BRL (subtotal, cargo de servicio, descuentos), estado, medio de pago elegido (tarjeta o Pix), código del comprobante (BZ-XXXX-XXXX), fecha y hora del check-in | Al cotizar, reservar, pagar, cancelar o hacer check-in |
| Pagos | En esta versión **no hay cobros reales ni se recogen datos de tarjeta**: el pago es simulado. Antes de activar un medio de pago real se actualizará esta política. | — |
| Incidencias | Categoría y descripción libre de la incidencia que reportes, y la respuesta de la administración | Al reportar una incidencia |
| Solicitud de proveedor | Nombre del establecimiento, categoría, nombre, teléfono y correo de contacto, ubicación y descripción; resultado de la revisión | Al pedir el alta como proveedor |
| Contenido del proveedor | Ofertas (título, descripción, ubicación, punto de encuentro, horario, precios, cupo, promociones), perfil comercial (descripción, barrio, idiomas), publicaciones con enlace a Instagram o TikTok y, cuando la función esté activa, fotos de las ofertas (se eliminan los metadatos GPS antes de guardarlas) | Al publicar en el portal del proveedor |
| Registros de seguridad y auditoría | Acciones de administración y moderación con autor y fecha; intentos de validar comprobantes (cuenta, resultado, fecha); eventos de reserva | Automáticamente |
| Datos solo en el dispositivo | Favoritos (lista de ofertas), idioma elegido; el idioma del dispositivo se lee solo para elegir el idioma inicial | No salen del dispositivo |
| Registros técnicos del servidor | Dirección IP y datos técnicos de las peticiones, según la operación del proveedor de alojamiento | [CONFIRMAR CON INSFORGE: qué registros guarda y cuánto tiempo] |

**Lo que la app no hace:** no usa tu ubicación, no accede a contactos, no usa SDK de publicidad, analítica ni
rastreo, y no pide documentos de identidad. La cámara y la galería solo las usa el proveedor cuando decide
fotografiar o elegir fotos de sus propias ofertas.

## 3. Finalidades y bases legales (art. 7 de la LGPD)

| Finalidad | Base legal |
| --- | --- |
| Crear y mantener la cuenta, verificar el correo, mantener la sesión | Ejecución de contrato (art. 7, V) |
| Cotizar, reservar, emitir el comprobante, permitir el check-in, cancelar | Ejecución de contrato (art. 7, V) |
| Revisar solicitudes de alta de proveedores | Procedimientos preliminares a un contrato (art. 7, V) |
| Publicar ofertas, perfiles y publicaciones de proveedores aprobados | Ejecución de contrato (art. 7, V) |
| Moderar contenido, auditar acciones de administración, limitar intentos abusivos, prevenir fraude y cobros duplicados | Interés legítimo (art. 7, IX), con evaluación [A ELABORAR POR EL ABOGADO] |
| Responder incidencias y defender derechos | Ejercicio regular de derechos (art. 7, VI) |
| Conservar registros de reservas y pagos exigidos por ley | Cumplimiento de obligación legal o regulatoria (art. 7, II) [CONFIRMAR NORMAS] |

No usamos datos personales para publicidad ni para decisiones automatizadas que afecten tus intereses.

## 4. Quién ve tus datos

- **Tú:** tus datos de cuenta, reservas, comprobantes e incidencias.
- **Proveedor:** las reservas de sus propias ofertas (fechas, cantidades, importes, estado) **sin** tu nombre, correo
  ni identificador. Al validar el comprobante que presentes, confirma la reserva correspondiente.
- **Administración de Búzios Flow:** nombre, correo, país y rol de cada cuenta, reservas, incidencias, solicitudes de
  proveedor y registros de auditoría, para operar y dar soporte.
- **Público (también sin cuenta):** solo ofertas, fotos, perfiles comerciales y publicaciones aprobados de proveedores
  activos.

## 5. Terceros

- **InsForge** ([RAZÓN SOCIAL DEL PROVEEDOR INSFORGE]): alojamiento de base de datos, autenticación, archivos y
  funciones, y envío de los correos de verificación con el servicio de correo gestionado de la plataforma. Actúa como
  encargado (operador) por cuenta nuestra. [CONFIRMAR SUBENCARGADOS: nube y envío de correo.]
- **Apple Maps / Google Maps:** «Cómo llegar» abre la app o web de mapas con la dirección o punto de encuentro **de la
  oferta**. No enviamos tu ubicación.
- **Instagram / TikTok:** al tocar una publicación se abre el enlace público en la app o web oficial de esas redes,
  que aplican sus propias políticas. La app no usa credenciales ni recoge datos de ellas.
- **Compartir por iniciativa tuya:** el comprobante puede compartirse con la hoja del sistema con quien elijas.
- **Autoridades:** cuando lo exija la ley o una orden judicial.

No vendemos datos personales.

## 6. Transferencia internacional

Los datos se alojan en InsForge, región **us-east (Estados Unidos)**. La transferencia se apoya en [MECANISMO DEL
ART. 33 DE LA LGPD A DEFINIR POR EL ABOGADO — p. ej., cláusulas contractuales estándar aprobadas por la ANPD].

## 7. Conservación

- **Cuenta:** mientras esté activa.
- **Tras eliminar la cuenta:** los datos personales del perfil se anonimizan y el acceso se desactiva. Los registros
  de reservas, eventos de pago y auditoría se conservan **sin los datos personales** durante
  [PRAZO A CONFIRMAR PELO JURÍDICO], por obligaciones legales y fiscales.
- **Solicitudes de proveedor, incidencias e intentos de validar comprobantes:** [PRAZO A CONFIRMAR PELO JURÍDICO].
- **Registros técnicos del servidor:** [PLAZO INFORMADO POR INSFORGE].
- **Datos en el dispositivo:** hasta que los borres o desinstales la app.

## 8. Tus derechos (art. 18 de la LGPD)

Confirmación del tratamiento; acceso; corrección; anonimización, bloqueo o eliminación de datos innecesarios o
excesivos; portabilidad; eliminación de datos tratados con consentimiento; información sobre con quién compartimos;
información sobre la posibilidad de no consentir; revocación del consentimiento; y revisión de decisiones
automatizadas. También puedes reclamar ante la ANPD.

Solicitudes: [E-MAIL DE CONTATO] o al encargado (punto 9). Respuesta en [PLAZO A CONFIRMAR POR EL ABOGADO].

### Eliminar la cuenta

En la app: **Mi cuenta → Eliminar mi cuenta**, con confirmación explícita (escribir ELIMINAR). Fuera de la app: [URL DE LA PÁGINA DE
ELIMINACIÓN].

- Se rechaza mientras tengas **reservas futuras confirmadas o pendientes de pago**: cancélalas antes o contacta con
  soporte. Si eres proveedor, también se rechaza mientras tu negocio tenga reservas confirmadas o pendientes de
  pago: atiéndelas o cancélalas antes.
- También se rechaza mientras haya **dinero por devolver** (una reserva pagada y cancelada sin reembolso completo, o
  un cobro en revisión) o **incidencias abiertas**, tuyas o sobre reservas de tu negocio: soporte debe resolverlas
  antes, para poder contactarte.
- Las cuentas de administración deben perder ese rol antes.
- Al completarse: tus datos personales del perfil se anonimizan; los textos que escribiste (descripción de
  incidencias, motivos de cancelación, datos de contacto, ubicación y descripción de tu solicitud de proveedor) se
  sustituyen; una solicitud de proveedor pendiente se rechaza; el acceso se desactiva y las sesiones se revocan en
  todos los dispositivos. Si eres proveedor, tus ofertas y publicaciones dejan de mostrarse, se borran la descripción
  pública, el barrio y los enlaces a redes, y el negocio queda pausado; su nombre comercial se conserva en el
  historial de comisiones. Las fotos de tus ofertas dejan de mostrarse al instante y sus archivos se borran en
  [PLAZO A CONFIRMAR POR EL ABOGADO]. Se conservan, sin datos personales, los registros del punto 7.
- Favoritos e idioma solo están en el dispositivo: desinstalar la app los borra.

## 9. Encargado de protección de datos (DPO)

[ENCARREGADO/DPO] — [E-MAIL DE CONTATO DO ENCARREGADO].

## 10. Seguridad

Entre otras medidas: conexión cifrada (HTTPS); token de sesión solo en el dispositivo, cifrado y sin copia en la
nube; reglas de acceso por fila en la base de datos; identificadores de viajeros ocultos a los proveedores; fotos
subidas solo por una función del servidor que verifica el archivo y elimina metadatos de ubicación; moderación previa
de fotos y publicaciones; registro de auditoría de la administración; copia de seguridad de la app desactivada en
Android. Ninguna medida elimina todo riesgo; ante un incidente relevante se comunicará a la ANPD y a los titulares
según el art. 48 de la LGPD.

## 11. Menores

La app no está dirigida a menores de [EDAD MÍNIMA A DEFINIR — se sugiere 18 años, por contratar servicios]. No
recogemos intencionalmente datos de menores. [CONFIRMAR CON EL ABOGADO, incluido el art. 14 de la LGPD.]

## 12. Cambios

Avisaremos en la app o por correo de los cambios relevantes, en especial antes de activar pagos reales,
notificaciones o nuevos terceros. La versión vigente está en [URL DA POLÍTICA].
