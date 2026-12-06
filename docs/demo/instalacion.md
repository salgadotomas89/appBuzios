# Búzios Flow DEMO: compilar, instalar y presentar

La variante **«Búzios Flow DEMO»** es una app aparte para enseñar el producto a empresarios: datos ficticios,
pago simulado, sin red hacia InsForge y sin pasarela. Convive con la app normal en el mismo teléfono porque tiene
otro identificador (`com.buziosflow.demo` en Android e iOS) y otro nombre en la pantalla de inicio.

| | Producción | DEMO |
| --- | --- | --- |
| Entrada JS | `index.js` → `App.tsx` | `index.demo.js` → `src/demo/DemoApp.tsx` |
| Android | `com.ofertasapp`, «Búzios Flow» | `com.buziosflow.demo`, «Búzios Flow DEMO», versión `1.0-demo` |
| iOS | `org.reactjs.native.example.OfertasApp`, «Búzios Flow» | `com.buziosflow.demo`, «Búzios Flow DEMO» |
| Backend | buziosflow (`.env`) | ninguno: `~/LaboratorioBuziosFlow/app-demo.env` con `INSFORGE_URL=` e `INSFORGE_ANON_KEY=` vacíos |
| Firma Android | clave de subida de la empresa | clave de **laboratorio** (`LAB-NO-PLAY`), nunca para Google Play |

Sin `-PbuziosDemo=true` (Android) ni las variables del script (iOS), las builds son exactamente las de producción.
`__tests__/demoApp.test.tsx` comprueba que `index.js`, `App.tsx` y `src/screens` no importan `src/demo`.

## 1. Compilar

Ambos scripts se niegan a compilar si existe `~/Proyecto/lab-e32/PAUSA-COMPILACIONES` o si hay menos de 15 GB libres
(`df -g /`), compilan con `nice -n 10`, revisan con `strings` que el bundle no contiene `ykfv5j3m`, dominios
`insforge.app` ni claves, y copian el resultado con su SHA-256 a `~/Documents/BUZIOS-FLOW-1.0-RELEASE-CANDIDATE/demo/`
(`SHA256SUMS.txt`). Necesitan `node_modules` reales (`npm ci`): un enlace simbólico no sirve a Metro.

Barrera adicional: `react-native-dotenv` trata un valor vacío como no definido y la compilación **falla** si algún
módulo del grafo de `index.demo.js` importa `@env` (p. ej. `src/lib/insforge.ts` o `src/media/offerPhotos.ts`). Es
intencionado: la demo no debe arrastrar código de red. Si falla con «INSFORGE_URL is not defined», quitar ese import
de la demo en lugar de rellenar el archivo.

```sh
sh scripts/demo/build-android-apk.sh            # APK firmado con la clave de laboratorio; --clean borra android/app/build
sh scripts/demo/build-ios.sh sim                # simulador (BUZIOS_SIM_ID=<udid> para instalarla y abrirla)
BUZIOS_APPLE_TEAM=XXXXXXXXXX sh scripts/demo/build-ios.sh device   # iPhone físico (ver §3)
```

El script de Android verifica con `aapt2` el paquete y la etiqueta y con `apksigner` que el certificado es el de
laboratorio (SHA-256 `209b89f1…6b8f`). La contraseña de la clave se lee de su archivo `.pass` y llega a Gradle por
variables `ORG_GRADLE_PROJECT_*`; nunca se escribe en el repositorio ni se imprime.

## 2. Instalar en Android

**Por cable (adb):**

1. En el teléfono: Ajustes → Acerca del teléfono → tocar 7 veces «Número de compilación»; después Ajustes → Sistema →
   Opciones de desarrollador → activar «Depuración USB».
2. Conectar por USB y aceptar la huella del ordenador en el teléfono.
3. `~/Library/Android/sdk/platform-tools/adb devices` (debe listar el teléfono como `device`).
4. `~/Library/Android/sdk/platform-tools/adb install -r ~/Documents/BUZIOS-FLOW-1.0-RELEASE-CANDIDATE/demo/BuziosFlow-DEMO-<fecha>-<sha>-LAB-firma.apk`

**Compartiendo el archivo** (AirDrop no existe en Android: usar Drive, WhatsApp «documento», correo o cable USB en modo
archivos):

1. Abrir el `.apk` desde Archivos/Descargas en el teléfono.
2. Android pedirá permiso para «instalar apps desconocidas» a esa app (Archivos, Chrome, WhatsApp…): Ajustes →
   permitir de esta fuente → volver → Instalar.
3. Play Protect puede avisar de «app no reconocida» (firma de laboratorio): «Más detalles» → «Instalar de todos modos».

Aparece como «Búzios Flow DEMO» junto a la app normal. Para quitarla: mantener pulsado el icono → Desinstalar.

## 3. Instalar en iPhone con Xcode y equipo personal gratuito

Lo hace la persona dueña del Apple ID; ningún script inicia sesión por ella.

1. Xcode → Settings → Accounts → «+» → Apple ID → iniciar sesión. Aparece el equipo «<Nombre> (Personal Team)».
2. En el iPhone: Ajustes → Privacidad y seguridad → **Modo de desarrollador** → activar y reiniciar (iOS 16+).
3. Conectar el iPhone por cable, desbloquearlo y aceptar «Confiar en este ordenador».
4. Obtener el Team ID del equipo personal (10 caracteres): en Xcode, abrir `ios/OfertasApp.xcworkspace` → target
   OfertasApp → Signing & Capabilities → Team (se ve al elegirlo), o
   `security find-identity -v -p codesigning` (el código entre paréntesis de «Apple Development: …»).
   **No guardar el equipo en el proyecto**: si Xcode lo escribe en `project.pbxproj`, descartar ese cambio.
5. Obtener el identificador del iPhone: `xcrun devicectl list devices`.
6. Compilar e instalar:
   `BUZIOS_APPLE_TEAM=<TeamID> BUZIOS_DEVICE_ID=<id> sh scripts/demo/build-ios.sh device`
   Si Apple responde que el bundle ID no está disponible, añadir `BUZIOS_DEMO_BUNDLE_ID=com.buziosflow.demo.<iniciales>`.
7. La primera vez, en el iPhone: Ajustes → General → VPN y gestión de dispositivos → «Apple Development: <Apple ID>» →
   Confiar. Después abrir «Búzios Flow DEMO».

Límites del equipo gratuito: el perfil **caduca a los 7 días** (la app deja de abrir; repetir el paso 6 la renueva),
**máximo 3 apps** instaladas así por dispositivo a la vez y 10 identificadores de app nuevos por semana. Sin
notificaciones push ni otros servicios de pago de Apple (la demo no los usa).

## 4. Alternativa: TestFlight (cuando exista la cuenta de empresa)

Con la cuenta Apple Developer Program de la empresa (99 USD/año): crear el App ID `com.buziosflow.demo` y la app
«Búzios Flow DEMO» en App Store Connect, archivar con `xcodebuild archive` usando el equipo de la empresa y las mismas
variables del script (`ENTRY_FILE=index.demo.js`, `BUZIOS_BUNDLE_ID`, `BUZIOS_DISPLAY_NAME`), subir con Xcode
Organizer o `xcrun altool`, y añadir probadores. Los probadores internos (hasta 100) instalan en minutos desde la
app TestFlight; la build dura 90 días y no hay límite de 7 días ni de 3 apps. Para externos hace falta una revisión
beta de Apple. En Android, el equivalente es una pista de prueba interna de Google Play, firmada con la clave real de
la empresa (nunca con la de laboratorio).

## 5. Guion de 5 minutos para un empresario

Antes: teléfono cargado, modo no molestar, brillo alto, app abierta en **Início** y en el idioma del cliente (botón
PT/ES arriba a la derecha). Decir al empezar: «Todo lo que ves es de ejemplo: datos ficticios y pago simulado».

1. **(0:00–0:30) Barra superior.** Señalar el aviso DEMO y cambiar PT ↔ ES delante del cliente: el turista ve la app
   en su idioma.
2. **(0:30–1:30) Início → Explorar.** Mostrar categorías (pousadas, barcos, noche, gastronomía, tiendas), filtrar y
   abrir una oferta con promoción: precio habitual acreditado y cupos reales, sin escasez inventada.
3. **(1:30–2:30) Comprar.** Reservar o comprar (Click & Collect), elegir Pix o tarjeta y confirmar el pago simulado;
   enseñar el desglose: lo que paga el turista, comisión y lo que recibe el negocio.
4. **(2:30–3:15) Pedidos.** Abrir el comprobante con QR (código BZ-XXXX): es lo que el negocio escanea en la puerta.
5. **(3:15–4:00) Stories.** Publicaciones y stories de negocios con su oferta enlazada: cómo una story termina en
   venta atribuida.
6. **(4:00–5:00) Negócio.** Panel del establecimiento: ventas atribuidas, estadísticas demostrativas, promociones y
   planes (precios aún en hipótesis). Cerrar con la pregunta: «¿Qué oferta publicarías la primera semana?».

Si algo falla durante la demo, cerrar y reabrir la app: todo vive en memoria y vuelve al estado inicial.
