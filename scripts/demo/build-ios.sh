#!/bin/sh
# App iOS de la variante «Búzios Flow DEMO» (entrada index.demo.js, sin credenciales de InsForge). No toca el
# proyecto: sustituye por línea de comandos BUZIOS_BUNDLE_ID y BUZIOS_DISPLAY_NAME (ajustes del target OfertasApp).
#
#   sh scripts/demo/build-ios.sh sim                      # simulador; con BUZIOS_SIM_ID=<udid> además la instala
#   BUZIOS_APPLE_TEAM=XXXXXXXXXX sh scripts/demo/build-ios.sh device
#                                                         # iPhone físico con el «Personal Team» gratuito; con
#                                                         # BUZIOS_DEVICE_ID=<id de devicectl> además la instala
#
# Para «device», antes hay que iniciar sesión con el Apple ID en Xcode → Settings → Accounts (lo hace la persona,
# nunca este script). El Team ID aparece en Xcode o en `security find-identity -v -p codesigning` ((XXXXXXXXXX)).
# Con equipo gratuito el perfil caduca a los 7 días. Si Apple rechaza el bundle ID por estar ocupado, usar
# BUZIOS_DEMO_BUNDLE_ID=com.buziosflow.demo.<algo-único>.
set -eu
. "$(dirname "$0")/common.sh"
mode=${1:-sim}
bundle_id=${BUZIOS_DEMO_BUNDLE_ID:-com.buziosflow.demo}
derived="$lab/ios-demo-derived"

case "$mode" in
  sim) sdk=iphonesimulator; destination='generic/platform=iOS Simulator'; signing= ;;
  device)
    team=${BUZIOS_APPLE_TEAM:-}
    echo "$team" | grep -Eq '^[A-Z0-9]{10}$' || {
      echo "Define BUZIOS_APPLE_TEAM con el Team ID de tu «Personal Team» (10 caracteres). Ver docs/demo/instalacion.md" >&2; exit 2; }
    sdk=iphoneos; destination='generic/platform=iOS'
    signing="-allowProvisioningUpdates DEVELOPMENT_TEAM=$team CODE_SIGN_STYLE=Automatic" ;;
  *) echo "Uso: $0 sim|device" >&2; exit 2 ;;
esac

demo_preflight
[ -d "$repo/ios/Pods" ] || { echo "Faltan los Pods: cd ios && pod install" >&2; exit 1; }

log="$out_dir/build-ios-$mode-$(date +%Y%m%d-%H%M%S).log"
echo "Compilando DEMO iOS ($mode, $bundle_id; registro: $log)"
# shellcheck disable=SC2086
(cd "$repo/ios" && ENTRY_FILE=index.demo.js BUZIOS_ENV_FILE="$demo_env" EXTRA_PACKAGER_ARGS=--reset-cache \
  nice -n 10 xcodebuild -workspace OfertasApp.xcworkspace -scheme OfertasApp -configuration Release \
  -sdk "$sdk" -destination "$destination" -derivedDataPath "$derived" -jobs 3 $signing \
  BUZIOS_BUNDLE_ID="$bundle_id" BUZIOS_DISPLAY_NAME="Búzios Flow DEMO" build) > "$log" 2>&1 \
  || { grep -E "error:" "$log" | head -20 >&2; exit 1; }

app="$derived/Build/Products/Release-$sdk/OfertasApp.app"
plist="$app/Info.plist"
id=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$plist")
name=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleDisplayName' "$plist")
[ "$id" = "$bundle_id" ] && [ "$name" = "Búzios Flow DEMO" ] || { echo "Info.plist inesperado: $id / $name" >&2; exit 1; }
echo "Bundle $id, nombre «${name}»"
demo_scan_bundle "$app/main.jsbundle"

sha=$(git -C "$repo" rev-parse --short HEAD)
zip="$lab/BuziosFlow-DEMO-iOS-$mode.app.zip"
rm -f "$zip"
ditto -c -k --keepParent "$app" "$zip"
demo_publish "$zip" "BuziosFlow-DEMO-$(date +%Y%m%d)-$sha-iOS-$mode.app.zip"
rm -f "$zip"

if [ "$mode" = sim ] && [ -z "${BUZIOS_SIM_ID:-}" ]; then
  echo "Aviso: no se instaló en ningún simulador (defina BUZIOS_SIM_ID=<UDID> para instalar y abrir la demo)." >&2
fi
if [ "$mode" = sim ] && [ -n "${BUZIOS_SIM_ID:-}" ]; then
  xcrun simctl boot "$BUZIOS_SIM_ID" 2>/dev/null || true
  xcrun simctl install "$BUZIOS_SIM_ID" "$app" && xcrun simctl launch "$BUZIOS_SIM_ID" "$bundle_id"
fi
if [ "$mode" = device ] && [ -n "${BUZIOS_DEVICE_ID:-}" ]; then
  xcrun devicectl device install app --device "$BUZIOS_DEVICE_ID" "$app"
fi
