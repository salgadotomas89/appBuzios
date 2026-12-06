#!/bin/sh
# APK de la variante «Búzios Flow DEMO» (com.buziosflow.demo, entrada index.demo.js, sin credenciales de InsForge),
# firmado con la clave de LABORATORIO (no es la de Google Play) y copiado con su SHA-256 a
# ~/Documents/BUZIOS-FLOW-1.0-RELEASE-CANDIDATE/demo/.
#
#   sh scripts/demo/build-android-apk.sh [--clean]     # --clean borra android/app/build al terminar
#
# La contraseña de la clave se lee de su archivo .pass y llega a Gradle por variables ORG_GRADLE_PROJECT_* (no
# aparece en la línea de comandos ni en archivos del repositorio). Nunca se imprime.
set -eu
DEMO_MIN_FREE_GB=${DEMO_MIN_FREE_GB:-10}
. "$(dirname "$0")/common.sh"
clean=false
[ "${1:-}" = "--clean" ] && clean=true

keys="$lab/claves-laboratorio"
store="$keys/LAB-NO-PLAY-upload.jks"
pass_file="$keys/LAB-NO-PLAY-upload.pass"
alias_name=lab-no-play
lab_cert_sha256=209b89f1788b3063b746a580f3df16b90ccc5b24ab55c758dc0aa9e3093b6b8f
[ -f "$store" ] && [ -f "$pass_file" ] || { echo "Falta la clave de laboratorio en $keys" >&2; exit 1; }

demo_preflight

export JAVA_HOME="${JAVA_HOME_17:-$lab/jdk/jdk-17.0.21.1+2/Contents/Home}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
build_tools=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
[ -x "$JAVA_HOME/bin/java" ] || { echo "No hay JDK 17 en $JAVA_HOME" >&2; exit 1; }

ORG_GRADLE_PROJECT_BUZIOS_UPLOAD_STORE_FILE="$store"
ORG_GRADLE_PROJECT_BUZIOS_UPLOAD_KEY_ALIAS="$alias_name"
ORG_GRADLE_PROJECT_BUZIOS_UPLOAD_STORE_PASSWORD=$(cat "$pass_file")
ORG_GRADLE_PROJECT_BUZIOS_UPLOAD_KEY_PASSWORD=$ORG_GRADLE_PROJECT_BUZIOS_UPLOAD_STORE_PASSWORD
export ORG_GRADLE_PROJECT_BUZIOS_UPLOAD_STORE_FILE ORG_GRADLE_PROJECT_BUZIOS_UPLOAD_KEY_ALIAS \
  ORG_GRADLE_PROJECT_BUZIOS_UPLOAD_STORE_PASSWORD ORG_GRADLE_PROJECT_BUZIOS_UPLOAD_KEY_PASSWORD
export BUZIOS_ENV_FILE="$demo_env"

log="$out_dir/build-android-$(date +%Y%m%d-%H%M%S).log"
echo "Compilando APK DEMO (registro: $log)"
(cd "$repo/android" && nice -n 10 ./gradlew --no-daemon --max-workers=3 -PbuziosDemo=true assembleRelease) > "$log" 2>&1 \
  || { grep -E "error|FAILURE|What went wrong" -A3 "$log" | head -30 >&2; exit 1; }
unset ORG_GRADLE_PROJECT_BUZIOS_UPLOAD_STORE_PASSWORD ORG_GRADLE_PROJECT_BUZIOS_UPLOAD_KEY_PASSWORD

apk="$repo/android/app/build/outputs/apk/release/app-release.apk"
[ -f "$apk" ] || { echo "No se generó $apk" >&2; exit 1; }

# Paquete, etiqueta y certificado.
badging=$("$build_tools/aapt2" dump badging "$apk")
echo "$badging" | grep -q "package: name='com.buziosflow.demo'" || { echo "Paquete inesperado" >&2; exit 1; }
echo "$badging" | grep -q "application-label:'Búzios Flow DEMO'" || { echo "Etiqueta inesperada" >&2; exit 1; }
cert=$("$build_tools/apksigner" verify --print-certs "$apk" | awk '/certificate SHA-256 digest/ {print $NF; exit}')
[ "$cert" = "$lab_cert_sha256" ] || { echo "El APK no está firmado con la clave de laboratorio ($cert)" >&2; exit 1; }
echo "Paquete com.buziosflow.demo, etiqueta «Búzios Flow DEMO», firma de laboratorio $cert"

scan_dir=$(mktemp -d)
unzip -q -o "$apk" assets/index.android.bundle -d "$scan_dir"
demo_scan_bundle "$scan_dir/assets/index.android.bundle"
rm -rf "$scan_dir"

sha=$(git -C "$repo" rev-parse --short HEAD)
demo_publish "$apk" "BuziosFlow-DEMO-$(date +%Y%m%d)-$sha-LAB-firma.apk"

if $clean; then rm -rf "$repo/android/app/build"; echo "Borrado android/app/build"; fi
