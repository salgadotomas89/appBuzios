# Identificadores definitivos propuestos (Android `applicationId` / iOS bundle ID)

Fecha de las comprobaciones: **2026-12-04**. Nada se ha registrado, comprado, reservado ni enviado.
Complementa el punto 6 de pendientes de `expediente-tiendas.md` (hoy la app usa `com.ofertasapp` en Android y
`org.reactjs.native.example.OfertasApp` en iOS, ambos de plantilla).

## Resumen

**Recomendación: `com.buziosflow.app`** en Android y en iOS (la misma cadena en las dos tiendas), condicionada a que la
empresa registre **`buziosflow.com`**, que hoy figura como **no registrado**. Ninguno de los candidatos tiene ficha pública
en Google Play ni app pública en el App Store, y no se encontró ninguna app ni negocio llamado «Búzios Flow».

## 1. Google Play: ¿existe ficha pública?

Consulta `https://play.google.com/store/apps/details?id=<id>`. Control: `com.whatsapp` → HTTP 200.

| Identificador | Resultado | Ficha pública |
|---|---|---|
| `com.buziosflow.app` | HTTP 404 | No |
| `br.com.buziosflow.app` | HTTP 404 | No |
| `com.buziosflow` | HTTP 404 | No |
| `app.buziosflow` | HTTP 404 | No |
| `com.buziosflow.mobile` (añadido) | HTTP 404 | No |
| `br.com.buziosflow` (añadido) | HTTP 404 | No |

Un 404 solo prueba que **no hay app pública** con ese id. **No verificado**: que el id no esté ya ocupado en la consola de
otra persona (borrador, prueba interna o app retirada). Eso solo se sabe al crear la app en Play Console.

## 2. Apple App Store

Los bundle IDs no se pueden buscar públicamente. Se hicieron estas comprobaciones:

- Búsqueda `term=buzios flow` (`itunes.apple.com/search`, `entity=software`): **Brasil: 0 resultados**. **EE. UU.: 18
  resultados**, todos apps genéricas de «Flow» (caudalímetros, cálculo de tuberías, etc.). Ninguna se llama Búzios Flow
  ni tiene que ver con Búzios.
- Búsqueda `term=buziosflow`: BR 0. US 3 resultados sin relación (Work-in Frauenfeld, Rooboo, Betapelado).
- `itunes.apple.com/lookup?bundleId=<id>` para los 4 candidatos principales: **0 resultados** en todos.
  Esto solo cubre apps publicadas.
- **No verificado**: si alguien ya registró el bundle ID en su cuenta de Apple Developer. Apple exige que sea único y lo
  rechaza al crearlo si está ocupado. Se comprueba al reservarlo (ver tareas).

Conflicto de nombre en el App Store: **ninguno encontrado**.

## 3. Dominios (convención de dominio invertido)

Consultas RDAP a los registros autoritativos. Controles con respuesta 200: `google.com` (Verisign) y `registro.br`
(Registro.br).

| Dominio | RDAP | DNS (A/NS) | Estado |
|---|---|---|---|
| `buziosflow.com` | 404 en `rdap.org` y en `rdap.verisign.com`. Whois: `No match for domain` | Sin resolución | **No registrado** |
| `buziosflow.com.br` | 404 en `rdap.registro.br` | Sin resolución | **No registrado** |
| `buziosflow.app` | 404 en `pubapi.registry.google` («buziosflow.app not found») | Sin resolución | **No registrado** |
| `buziosflow.net` (añadido) | 404 en `rdap.verisign.com` | Sin resolución | **No registrado** |
| `buzios-flow.com` (añadido) | 404 en `rdap.org` | — | **No registrado** |

Como no hay registros, no hay registrador ni fechas que anotar. La situación puede cambiar en cualquier momento hasta que la
empresa los registre. Precio y disponibilidad real de compra: **no verificado** (no se consultó a ningún registrador).

Notas:
- `.com.br` exige un titular con CPF o CNPJ brasileño.
- `.app` obliga a usar HTTPS (HSTS precargado). Para un dominio solo de identificación no es un problema.

## 4. Conflictos de nombre o marca

- **Google Play**: la búsqueda «buzios flow» (pt_BR, BR) no devuelve ninguna app con ese nombre, solo juegos y apps
  genéricas de «flow». La búsqueda «buzios» devuelve apps de la ciudad con otros nombres: `com.shopbuzios.app`,
  `br.com.lanchaembuzios.app`, `br.leg.rj.buzios.app` (Cámara municipal), Aretê Búzios y apps de adivinación con búzios.
  **Ningún conflicto directo.**
- **Web** (búsquedas «"Buzios Flow"» y «"Búzios Flow" app/empresa/marca»): no aparece ninguna empresa, app ni marca con
  ese nombre. Los resultados hablan del campo petrolífero de Búzios de Petrobras y del turismo en la ciudad. En el mismo
  sector (turismo en Búzios) hay plataformas con otro nombre: **Visit Búzios** (Búzios Convention & Visitors Bureau) y
  **VisitNow Búzios** (alianza con la Prefeitura). No es un conflicto de nombre, pero sí son competencia en el mismo
  mercado.
- **INPI** (`busca.inpi.gov.br/pePI/`): la página responde, pero muestra un formulario de **login y senha** (también hay
  acceso anónimo con navegación interactiva). No se pudo consultar de forma automatizada. Búsqueda de marcas en INPI:
  **no verificado**. Debe hacerla una persona (búsqueda por «BUZIOS FLOW», fonética y exacta, clases NCL 39, 41 y 42).
- **Observación sin verificar, a revisar con asesoría**: «Búzios» es un nombre geográfico, así que la exclusividad de una
  marca con ese término puede estar limitada. Esto afecta a la protección de la marca, no al identificador técnico.

## 5. Recomendación: `com.buziosflow.app`

Motivos:

1. **Coincide con un dominio que la empresa puede controlar.** La convención es usar el dominio propio invertido.
   `buziosflow.com` está libre hoy. Es el dominio más reconocible y lo puede registrar cualquier titular (no exige CNPJ).
2. **Es la propuesta que ya figura en `expediente-tiendas.md`**, así que no hay que cambiar nada de la documentación.
3. **Es válido en las dos plataformas** (solo minúsculas, segmentos que empiezan por letra, sin guiones), así que se puede
   usar **la misma cadena en Android y en iOS**.
4. El sufijo `.app` deja sitio para otros productos bajo el mismo dominio (por ejemplo `com.buziosflow.partners`) sin
   ocupar el identificador «raíz».

**Es irreversible.** En Google Play el `applicationId` no se puede cambiar después de la primera publicación (incluidas las
pruebas internas y cerradas): cambiarlo significa crear otra app, perder reseñas e instalaciones, y los usuarios tendrían
que instalarla de nuevo. En iOS, el bundle ID tampoco se puede cambiar una vez que el registro de App Store Connect tiene
una build subida.

Alternativa: si la empresa prefiere registrar solo `buziosflow.com.br` (empresa brasileña con CNPJ), el identificador
coherente sería **`br.com.buziosflow.app`**. Funciona igual de bien. Lo importante es elegir uno y que coincida con el
dominio registrado.

Descartados:
- `com.buziosflow`: válido, pero ocupa el prefijo raíz y deja menos sitio para otros productos.
- `app.buziosflow`: depende de `buziosflow.app`, un dominio menos habitual para la marca principal.

## 6. Tareas de la empresa (Dirección), por orden

| # | Tarea | Responsable | Estado |
|---|---|---|---|
| 1 | Confirmar el identificador (`com.buziosflow.app` recomendado) | Dirección | Pendiente |
| 2 | Registrar **`buziosflow.com`** a nombre de la empresa (no de una persona). Recomendado también, para proteger la marca: `buziosflow.com.br` (con CNPJ) y, opcionalmente, `buziosflow.app` | Dirección | Pendiente. Libres el 2026-12-04, disponibilidad real no verificada |
| 3 | Buscar la marca «Búzios Flow» en INPI (y, si procede, solicitar el registro) | Dirección / asesoría | No verificado |
| 4 | Apple Developer → Certificates, Identifiers & Profiles → Identifiers → registrar el App ID explícito `com.buziosflow.app` (con las capacidades que se usen, como Push Notifications si aplica) | Dirección (titular de la cuenta) | Pendiente |
| 5 | App Store Connect → crear la app con ese bundle ID, nombre «Búzios Flow» y SKU | Dirección | Pendiente. La disponibilidad del nombre en la tienda se verifica aquí |
| 6 | Play Console → crear la app «Búzios Flow». El paquete queda fijado al subir el primer AAB con `applicationId = com.buziosflow.app` | Dirección + Ingeniería | Pendiente |
| 7 | Cambiar `applicationId` (`android/app/build.gradle`) y `PRODUCT_BUNDLE_IDENTIFIER` (`ios/OfertasApp.xcodeproj/project.pbxproj`) y revisar las configuraciones de auth/OAuth y deep links que dependan del id | Ingeniería, después de 1 | Pendiente |

## Fuentes consultadas

- `https://play.google.com/store/apps/details?id=…` y `https://play.google.com/store/search?q=…&c=apps&hl=pt_BR&gl=BR`
- `https://itunes.apple.com/search?term=buzios+flow&entity=software&country=br|us` y `https://itunes.apple.com/lookup?bundleId=…`
- `https://rdap.org/domain/…`, `https://rdap.verisign.com/…`, `https://pubapi.registry.google/rdap/domain/buziosflow.app`,
  `https://rdap.registro.br/domain/buziosflow.com.br`
- `https://busca.inpi.gov.br/pePI/` (requiere interacción, no consultado)
- Búsquedas web: [Visit Búzios (Mercado & Eventos)](https://www.mercadoeeventos.com.br/noticias/destinos/buzios-convention-visitors-bureau-bcvb-lanca-a-plataforma-visit-buzios/),
  [VisitNow Búzios](https://www.mercadoeeventos.com.br/?p=479663)
