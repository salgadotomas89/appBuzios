# Comprobaciones compartidas por scripts/demo/build-android-apk.sh y scripts/demo/build-ios.sh (se carga con «.»).
# Variante «Búzios Flow DEMO»: datos ficticios, sin red ni pagos, compilada SIN credenciales de InsForge.

repo=$(cd "$(dirname "$0")/../.." && pwd)
lab="$HOME/LaboratorioBuziosFlow"
demo_env="$lab/app-demo.env"
out_dir="$HOME/Documents/BUZIOS-FLOW-1.0-RELEASE-CANDIDATE/demo"
# Auditoría del Mac (06-12-2026): Android necesita 2–4 GB e iOS 5–8 GB; nunca por debajo de 10 GB libres.
min_free_gb=${DEMO_MIN_FREE_GB:-15}

# Mac compartido con otro proyecto: no compilar con la pausa activa ni con poco disco.
demo_preflight() {
  if [ -e "$HOME/Proyecto/lab-e32/PAUSA-COMPILACIONES" ]; then
    echo "Pausa de compilaciones activa (~/Proyecto/lab-e32/PAUSA-COMPILACIONES): no se compila" >&2; exit 3
  fi
  free=$(df -g / | awk 'NR==2 {print $4}')
  if [ "$free" -lt "$min_free_gb" ]; then
    echo "Solo ${free} GB libres (<${min_free_gb}): no se compila" >&2; exit 3
  fi
  if [ ! -f "$repo/node_modules/react-native/package.json" ]; then
    echo "Faltan node_modules en $repo: ejecuta npm ci" >&2; exit 1
  fi
  # Archivo de entorno vacío: aunque algún módulo importe @env, el bundle no lleva URL ni clave.
  mkdir -p "$lab"
  (umask 077; printf 'INSFORGE_URL=\nINSFORGE_ANON_KEY=\n' > "$demo_env")
  mkdir -p "$out_dir"
}

# Falla si el bundle contiene la URL de buziosflow, un dominio de InsForge o algo con forma de clave (JWT).
# También busca el valor literal de la clave anónima del .env del repositorio principal, sin imprimirlo.
demo_scan_bundle() {
  bundle=$1
  [ -s "$bundle" ] || { echo "No hay bundle que revisar: $bundle" >&2; exit 1; }
  found=$(strings "$bundle" | grep -E -c 'ykfv5j3m|insforge\.app|eyJ[A-Za-z0-9_-]{10,}\.' || true)
  for env_file in "$repo/.env" "$repo/../../../.env"; do
    [ -f "$env_file" ] || continue
    key=$(awk -F= '$1=="INSFORGE_ANON_KEY"{sub(/^[^=]*=/,""); print}' "$env_file")
    if [ -n "$key" ] && strings "$bundle" | grep -F -q -- "$key"; then found=$((found + 1)); fi
  done
  if [ "$found" -ne 0 ]; then
    echo "ERROR: el bundle de la demo contiene la URL de buziosflow o una clave ($found coincidencias). No se distribuye." >&2
    exit 1
  fi
  echo "Bundle limpio: sin ykfv5j3m, sin dominios insforge.app y sin claves"
}

# Copia el artefacto a la carpeta de entrega y registra su SHA-256.
demo_publish() {
  src=$1; name=$2
  cp "$src" "$out_dir/$name"
  (cd "$out_dir" && shasum -a 256 "$name" | tee -a SHA256SUMS.txt)
}
