> **BORRADOR — requiere revisión de un abogado brasileño antes de publicarse.**

# Expediente de pendientes jurídicos y de datos de la empresa — Búzios Flow

Lista única de lo que falta para publicar la [política de privacidad (pt-BR)](politica-privacidade-pt-BR.md)
([es](politica-privacidad-es.md)), los [términos de uso](termos-de-uso-pt-BR.md) y la
[página de eliminación de cuenta](../publicacion/expediente-tiendas.md#7-página-web-de-eliminación-de-cuenta-google-play).
Estado al 04-12-2026: **nada está validado**. Responsables: **Dirección** (negocio), **Jurídico** (abogado
brasileño), **Equipo** (operación/soporte), **Ingeniería**, **Contabilidad** (si existe; si no, Dirección).

## A. Datos de la empresa (marcadores de los documentos)

| # | Marcador | Qué hace falta | Responsable |
| --- | --- | --- | --- |
| A1 | `[RAZÃO SOCIAL]`, `[CNPJ]`, `[ENDEREÇO]` | Entidad que opera la app y será controladora (LGPD) y titular de las cuentas de desarrollador | Dirección |
| A2 | `[E-MAIL DE CONTATO]`, `[TELEFONE / CANAL DE SUPORTE]` | Buzón de soporte atendido; también se publica en las tiendas | Dirección + Equipo |
| A3 | `[ENCARREGADO/DPO]` y su correo | Designar encargado (art. 41 LGPD) o justificar dispensa (Res. CD/ANPD nº 2/2022 para agentes de pequeño porte, si aplica) | Dirección + Jurídico |
| A4 | `[URL DA POLÍTICA]`, `[URL DA PÁGINA DE EXCLUSÃO]` | Dominio propio y alojamiento de ambas páginas (requisito de Apple y Google) | Dirección + Equipo |
| A5 | `[RAZÃO SOCIAL DO FORNECEDOR INSFORGE]`, suboperadores, logs | Razón social de InsForge, contrato/DPA, proveedor de nube y de envío de correo, registros técnicos que guarda y plazo | Equipo (pedir a InsForge) |
| A6 | `[DATA DE PUBLICAÇÃO]` | Fecha de entrada en vigor | Jurídico |
| A7 | `[CANAL DE DENÚNCIA]` | Canal para denunciar contenido (Apple 1.2 pide mecanismo de denuncia y contacto publicado) | Dirección + Ingeniería |

## B. Validaciones jurídicas

| # | Tema | Pregunta concreta | Responsable |
| --- | --- | --- | --- |
| B1 | Rol de la plataforma | Alcance de la responsabilidad del intermediario ante el consumidor (CDC, cadena de suministro) y cláusulas admisibles en los términos | Jurídico |
| B2 | Rol del proveedor en LGPD | ¿Controlador independiente, conjunto u operador respecto de los datos de reserva? | Jurídico |
| B3 | Bases legales | Validar la tabla del punto 3 y elaborar la evaluación de interés legítimo (moderación, auditoría, límites de intentos) | Jurídico |
| B4 | Transferencia internacional | Mecanismo del art. 33 para alojar en InsForge us-east (EE. UU.); revisar el contrato de InsForge | Jurídico + Equipo |
| B5 | Plazos de conservación | `[PRAZO A CONFIRMAR PELO JURÍDICO]`: reservas, eventos de pago y auditoría anonimizados; solicitudes de proveedor; incidencias; intentos de comprobante. Considerar obligaciones fiscales y el Marco Civil (registros de acceso) | Jurídico + Contabilidad |
| B6 | Plazo de respuesta a titulares | Plazo comprometido para las solicitudes del art. 18 | Jurídico |
| B7 | Edad mínima | 18 años sugerido; confirmar y revisar art. 14 LGPD | Jurídico |
| B8 | **Art. 49 CDC** | ¿Aplica el derecho de arrepentimiento a servicios turísticos con fecha reservados por app? Compatibilidad con la política por tramos | Jurídico |
| B9 | Pagos simulados en público | ¿Se puede distribuir al público una app que confirma reservas reales con pago simulado? Riesgo de oferta engañosa (CDC) y de rechazo en tiendas | Jurídico + Dirección |
| B10 | Requisitos del proveedor | Licencias exigibles por categoría (p. ej. Cadastur, autorizaciones náuticas, alvarás) y si la plataforma debe verificarlas | Jurídico |
| B11 | Foro y idioma | Cláusula de foro compatible con el CDC; prevalencia del portugués | Jurídico |
| B12 | Eliminación de cuenta | Validar que negar la eliminación con reservas futuras confirmadas/pendientes, dinero por devolver (reserva pagada y cancelada sin reembolso completo, o cobro en revisión en los últimos 180 días) o incidencias abiertas, y anonimizar (en vez de borrar) registros de reserva, cumple LGPD y la norma de Apple (que no permite exigir soporte salvo sectores regulados). Validar también que conservar el **nombre comercial** del proveedor en el historial de comisiones es aceptable cuando el proveedor es persona física/MEI, y fijar el plazo de borrado de los archivos de fotos | Jurídico |
| B13 | Términos de Instagram/TikTok | Uso de permalinks y futura vista oEmbed (ya señalado en `docs/contenido-social.md`) | Jurídico |
| B14 | Inglés | Términos legales en inglés no aprobados; decidir si se publican o solo pt-BR/es | Jurídico + Dirección |
| B15 | Plan de respuesta a incidentes | Procedimiento de comunicación a la ANPD y titulares (art. 48, Res. CD/ANPD nº 15/2024) | Jurídico + Ingeniería |

## C. Decisiones comerciales que bloquean textos legales

| # | Decisión | Texto afectado | Responsable |
| --- | --- | --- | --- |
| C1 | Política de cancelación y reembolso (tramos, cargo de servicio reembolsable, cancelación del proveedor) | Términos §6 | Dirección (ver `docs/politicas-comerciales.md` §4) |
| C2 | Cargo de servicio al turista (único % o ninguno) | Términos §4.2 | Dirección |
| C3 | Comisiones y contrato del proveedor | Términos §7 | Dirección + Jurídico |
| C4 | Moderación previa de ofertas nuevas en el lanzamiento | Términos §8 | Dirección |
| C5 | Pasarela de pago, receptor de los fondos, emisión fiscal | Términos §5; política de privacidad (nuevo tercero) | Dirección + Contabilidad + Jurídico |
| C6 | Lanzamiento público con pagos simulados o solo pruebas cerradas (TestFlight / prueba cerrada de Play) | Términos §5, fichas de tienda | Dirección |

## D. Correcciones de Ingeniería que afectan a promesas de privacidad

Detalle con archivo y línea en [expediente-tiendas.md §11](../publicacion/expediente-tiendas.md#11-contradicciones-código--promesas-o-normas).
Estado al 04-12-2026 (`work/rc-1.0`): corregidos en código el aviso y los enlaces legales (falta publicar las URL),
el manifiesto de privacidad iOS, la clave de ubicación vacía, el país por defecto y la eliminación de cuenta
(migración 202612040001 sin aplicar en buziosflow). Diferido: mecanismo de denuncia de contenido.
