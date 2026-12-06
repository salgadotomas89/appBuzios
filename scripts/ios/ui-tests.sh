#!/bin/sh
# Pruebas de interfaz iOS (XCUITest) contra el laboratorio. Nunca contra buziosflow: la app se compila con
# BUZIOS_ENV_FILE=~/LaboratorioBuziosFlow/app-lab.env (URL y clave anónima del laboratorio).
#
#   sh scripts/lab/insforge-lab.sh up && node --no-warnings scripts/lab/seed-ui.mjs
#   sh scripts/ios/ui-tests.sh [--no-build] [-only-testing:OfertasAppUITests/BuziosFlowUITests/testX]
#
# Respeta la coordinación del Mac compartido: no compila si hay menos de 10 GB libres o si existe el archivo de pausa
# de compilaciones. Los datos de acceso de ui-fixtures.json pasan al ejecutor por TEST_RUNNER_* y no se imprimen.
set -eu
repo=$(cd "$(dirname "$0")/../.." && pwd)
lab="$HOME/LaboratorioBuziosFlow"
device=${BUZIOS_SIM_ID:-FB521171-416D-4A39-9F34-1C310B6F9386}
out="$lab/uitest-results"
build=true
if [ "${1:-}" = "--no-build" ]; then build=false; shift; fi

[ -f "$lab/lab.env" ] || { echo "Falta $lab/lab.env: sh scripts/lab/insforge-lab.sh up" >&2; exit 1; }
# Cada `insforge-lab.sh up` genera una clave anónima nueva: app-lab.env se rehace desde lab.env y, si cambió, el
# bundle se compila sin la caché de Metro (react-native-dotenv no invalida la caché al cambiar el .env).
fresh=$(awk -F= '$1=="LAB_URL"{sub(/^[^=]*=/,""); print "INSFORGE_URL=" $0} $1=="LAB_ANON_KEY"{sub(/^[^=]*=/,""); print "INSFORGE_ANON_KEY=" $0}' "$lab/lab.env")
reset_cache=
if [ ! -f "$lab/app-lab.env" ] || [ "$fresh" != "$(cat "$lab/app-lab.env")" ]; then
  (umask 077; printf '%s\n' "$fresh" > "$lab/app-lab.env")
  reset_cache=--reset-cache
  if ! $build; then echo "La clave del laboratorio cambió: hace falta compilar (sin --no-build)" >&2; exit 1; fi
fi
[ -f "$lab/ui-fixtures.json" ] || { echo "Falta $lab/ui-fixtures.json: node --no-warnings scripts/lab/seed-ui.mjs" >&2; exit 1; }
if [ -e "$HOME/Proyecto/lab-e32/PAUSA-COMPILACIONES" ]; then echo "Pausa de compilaciones activa: no se compila" >&2; exit 3; fi
free=$(df -g / | awk 'NR==2 {print $4}')
if [ "$free" -lt 10 ]; then echo "Solo ${free} GB libres (<10): no se compila" >&2; exit 3; fi

cd "$repo/ios"
if $build; then
  BUZIOS_ENV_FILE="$lab/app-lab.env" EXTRA_PACKAGER_ARGS="$reset_cache" nice -n 10 xcodebuild -workspace OfertasApp.xcworkspace -scheme OfertasApp \
    -configuration Release -destination "id=$device" -derivedDataPath "$lab/ios-derived" -jobs 4 build-for-testing \
    > "$out/build.log" 2>&1 || { grep -E "error:" "$out/build.log" | head -20 >&2; exit 1; }
fi

field() { node -e "const f=require('$lab/ui-fixtures.json'); console.log($1)"; }
export TEST_RUNNER_UI_MAILPIT="$(field 'f.mailpit')"
export TEST_RUNNER_UI_ADMIN_EMAIL="$(field 'f.admin.email')"
export TEST_RUNNER_UI_ADMIN_PASSWORD="$(field 'f.admin.password')"
export TEST_RUNNER_UI_PROVIDER_EMAIL="$(field 'f.provider.email')"
export TEST_RUNNER_UI_PROVIDER_PASSWORD="$(field 'f.provider.password')"
export TEST_RUNNER_UI_RUN="$(field 'f.run')"

stamp=$(date +%Y%m%d-%H%M%S)
xcrun simctl uninstall "$device" org.reactjs.native.example.OfertasApp >/dev/null 2>&1 || true
set +e
xcodebuild -workspace OfertasApp.xcworkspace -scheme OfertasApp -configuration Release -destination "id=$device" \
  -derivedDataPath "$lab/ios-derived" test-without-building -resultBundlePath "$out/run-$stamp.xcresult" "$@" \
  > "$out/run-$stamp.log" 2>&1
status=$?
set -e
grep -E "Test Case .*(passed|failed)|error:" "$out/run-$stamp.log" | sed -E 's/^.*error: /error: /'
echo "Resultado: $out/run-$stamp.xcresult (exit $status)"
exit $status
