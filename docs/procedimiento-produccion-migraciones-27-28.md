# Procedimiento: migraciones 27 y 28 en producción (buziosflow)

Para la persona que aplique las migraciones. No contiene secretos. Cada paso dice qué debe salir; si no coincide,
**detenerse**, no improvisar y avisar. Nada de esto se ha ejecutado en buziosflow: el ensayo se hizo sobre una
copia restaurada y aislada (ver «Evidencia del ensayo»).

| N.º | Archivo InsForge (`migrations/`) | Fuente (`supabase/migrations/`) | Qué hace |
| --- | --- | --- | --- |
| 27 | `20261204000001_account-deletion.sql` | `202612040001_account_deletion.sql` | RPC `connectical_delete_my_account` (eliminar la propia cuenta, exigido por App Store y Google Play); `connectical_ensure_profile` responde `authentication_required` a un token cuyo usuario ya no existe; país por defecto `ZZ` en vez de `CL` inventado |
| 28 | `20261204000002_simulated-payment-guard.sql` | `202612040002_simulated_payment_guard.sql` | Pagos simulados con dos llaves (interruptor **y** marca de entorno `lab`/`staging`); columna `connectical_reservations.payment_simulated`; `connectical_payment_mode()` pública para que la app no retenga cupo si no se puede pagar |

## 1. Precondiciones (todas obligatorias)

- [ ] **Autorización expresa y por escrito** del responsable del producto para aplicar 27 y 28 en buziosflow, con
      fecha. buziosflow es producción: sin autorización no se ejecuta nada de la sección 2.
- [ ] **Ventana de mantenimiento** acordada y anunciada al equipo (15 minutos bastan; el ensayo aplicó cada migración
      en menos de 1 segundo). Durante la ventana nadie despliega funciones, cambia configuración ni usa el panel.
      A 06-12-2026 la base tiene 0 usuarios y 0 reservas, así que no hay sesiones que interrumpir; si en el momento
      de aplicar hay usuarios reales, avisarles igualmente.
- [ ] **Repositorio** en `work/rc-1.0` (o en `main` cuando se fusione) con estos archivos sin cambios respecto al
      ensayo. Anotar el SHA.
- [ ] **Respaldo verificado justo antes** (paso 2.2). El cupo de respaldos de plataforma está lleno (1/1,
      `post-migraciones-15`): no crear ni borrar respaldos de plataforma; el respaldo es el volcado verificado local.
- [ ] Mac con espacio: `df -g /` ≥ 8 GB libres (el respaldo restaura una copia en Docker).

## 2. Comandos, uno cada vez y en este orden

### 2.1 Destino y estado previo (solo lectura)

```sh
npx -y @insforge/cli current                 # Project: buziosflow (bfab79dc-…), ykfv5j3m.us-east.insforge.app
npm run check:insforge-migrations            # PASS migrations/ matches supabase/migrations (28 files, InsForge naming)
npx -y @insforge/cli db migrations list      # 26 filas; la última, 20261117000005 provider-profiles
npm run check:remote-schema
```

`check:remote-schema` debe decir: `Applied: 26 of 28 migrations`, `Pending (not applied): 20261204000001
20261204000002`, `PASS verify_migrations.sql`, `PASS reconcile_inventory.sql: no drift` y, en el inventario,
**solo** estas diferencias (todas de 27 y 28), seguidas de «Schema differs as expected while migrations are pending»:

```
< column connectical_reservations.payment_simulated boolean null=NO
< function connectical_create_traveler_profile() definer=true md5=d8927481496d525f27b53f93bb5dd77a
< function connectical_delete_my_account(p_confirmation text) definer=true md5=372d2199716a6b17eee5b6ba1817a60a
< function connectical_ensure_profile() definer=true md5=44c1de4ebceaa54a451da63af38ee75b
< function connectical_payment_mode() definer=true md5=d02a04966ca038408b6ed05b6251241c
< function connectical_simulate_payment(...) definer=true md5=488306b8c080e167a144afb0bdaff75a
< function connectical_simulated_payments_allowed() definer=true md5=2c15aef7399208d475654fa39ae2b8e9
> function connectical_create_traveler_profile() definer=true md5=45ed282f43e75143847762c488aa5e5d
> function connectical_ensure_profile() definer=true md5=2db8cfc413db859179cb95ee171f3fa7
> function connectical_simulate_payment(...) definer=true md5=2aa8f57fc5c9c34b0d38fd0c432eff65
```

Cualquier otra diferencia significa que producción cambió desde el ensayo: detenerse.

### 2.2 Respaldo verificado (solo lectura sobre buziosflow)

`~/RespaldosBuziosFlow` es de solo lectura a propósito: se abre justo antes y se cierra justo después.

```sh
chmod u+w ~/RespaldosBuziosFlow
npm run backup:verified
chmod u-w ~/RespaldosBuziosFlow
```

Debe terminar con `PASS restore matches the tenant (… fingerprint lines, 74 tables)` y `Backup in
~/RespaldosBuziosFlow/<fecha>_snapshot`. Anotar la carpeta. Si dice `FAIL`, no seguir.

### 2.3 Migración 27

```sh
npx -y @insforge/cli db migrations up 20261204000001_account-deletion.sql
npm run check:remote-schema
```

- `up` imprime el archivo aplicado. Si falla, la transacción se deshace entera: no seguir, guardar el error.
- `check:remote-schema`: `Applied: 27 of 28`, pendiente solo `20261204000002`, verificación y conciliación `PASS`,
  y en el inventario solo las líneas de 28 (`payment_simulated`, `connectical_payment_mode`,
  `connectical_simulate_payment` con dos md5 distintos y `connectical_simulated_payments_allowed`).

### 2.4 Migración 28

```sh
npx -y @insforge/cli db migrations up 20261204000002_simulated-payment-guard.sql
npm run check:remote-schema
```

## 3. Comprobaciones posteriores (solo lectura)

- [ ] `npm run check:remote-schema` → **`Applied: 28 of 28 migrations`**, sin pendientes, `PASS
      verify_migrations.sql` (18 comprobaciones), `PASS reconcile_inventory.sql: no drift` y **`PASS schema inventory
      matches (412 lines)`**, es decir, idéntico a `supabase/checks/expected_schema_inventory.txt`.
- [ ] `npx -y @insforge/cli db migrations list` → 28 filas, las dos últimas `20261204000001 account-deletion` y
      `20261204000002 simulated-payment-guard`.
- [ ] `npx -y @insforge/cli db query "select public.connectical_payment_mode()"` → `unavailable`.
- [ ] `npx -y @insforge/cli db query "select count(*) from public.connectical_settings where key = 'environment'"` → `0`.
- [ ] `npx -y @insforge/cli db query "select count(*) filter (where payment_simulated) from public.connectical_reservations"`
      → `0` (el 06-12-2026 no había reservas; si las hay, este número son reservas confirmadas **sin cobro real**).
- [ ] En la app de producción (cuenta de prueba del equipo): al intentar reservar aparece «Los pagos todavía no están
      disponibles en la app. No se reservó ninguna plaza ni se cobró nada.» y no queda ninguna retención.

Anotar en este documento la hora, el SHA, la carpeta del respaldo y la salida de `check:remote-schema`.

## 4. Nota crucial: tras 28, producción rechaza los pagos simulados

**Es el comportamiento buscado, no una avería.** Desde 28, `connectical_simulate_payment` exige dos llaves:
`simulated_payments_enabled = true` (en buziosflow está en `true` desde 202611140010) **y** una fila
`environment` con valor `lab` o `staging`. La migración no crea esa fila y buziosflow no la tiene, así que buziosflow
se considera producción: `connectical_payment_mode()` responde `unavailable`, la app no retiene cupo y cualquier
llamada directa a `connectical_simulate_payment` recibe `simulated_payments_disabled`.

Consecuencias:

- Hasta que se integre una pasarela real (propuesta: Asaas, `docs/pagos/comparativa-pasarelas-brasil.md`), **en
  producción no se puede completar ninguna reserva**. Es una decisión comercial ya asumida: nadie puede confirmar
  reservas sin pagar.
- **No crear la fila `environment` en buziosflow** para «arreglarlo». Hacerlo reabre la confirmación de reservas sin
  pago a cualquier turista. Los pagos simulados son solo para el laboratorio (`npm run lab:up`) y un futuro staging.
- `simulated_payments_enabled` puede quedarse como está: sin la marca de entorno no tiene efecto. Apagarlo es una
  segunda barrera opcional.

## 5. Vuelta atrás

Solo si algo falla **después** de aplicar (si `up` falla, la transacción ya se deshizo sola). Orden: **primero 28,
después 27**. InsForge no tiene «down»: cada vuelta atrás se aplica como una migración **nueva**, con el siguiente
número libre, y queda en el historial.

1. Autorización, ventana y respaldo verificado (2.2), igual que al aplicar.
2. Copiar las vueltas atrás como migraciones nuevas en `supabase/migrations/` (fecha del día y número libre), generar
   `migrations/` y confirmar en git:

   ```sh
   cp docs/rollback/simulated-payment-guard.sql supabase/migrations/<AAAAMMDD>0001_simulated_payment_guard_rollback.sql
   cp docs/rollback/account-deletion.sql        supabase/migrations/<AAAAMMDD>0002_account_deletion_rollback.sql
   sh scripts/sync-insforge-migrations.sh && npm run check:insforge-migrations
   ```

3. Aplicar una cada vez y comprobar:

   ```sh
   npx -y @insforge/cli db migrations up <AAAAMMDD>000001_simulated-payment-guard-rollback.sql
   npm run check:remote-schema
   npx -y @insforge/cli db migrations up <AAAAMMDD>000002_account-deletion-rollback.sql
   npm run check:remote-schema
   ```

   `check:remote-schema` debe dar `Applied: 30 of 30`, verificación y conciliación `PASS`. El inventario **diferirá**
   de `expected_schema_inventory.txt` (que describe el estado con 28) y saldrá `FAIL schema differs with no pending
   migrations`: es lo esperado mientras no se regenere con `sh scripts/check-schema-inventory.sh --update`. Frente al
   estado anterior a 27 (inventario de `main` en `ebd0475`) solo deben quedar estas dos líneas, intencionadas:
   - `column connectical_reservations.payment_simulated boolean null=NO`: se conserva el dato de qué reservas se
     confirmaron sin cobro real;
   - `function connectical_create_traveler_profile() … md5=d8927481…`: el país por defecto sigue siendo `ZZ`
     (no se vuelve al `CL` inventado).

Qué hace cada vuelta atrás:

- `docs/rollback/simulated-payment-guard.sql`: **apaga `simulated_payments_enabled` en toda base sin marca
  `lab`/`staging`** (sin esto, deshacer 28 reabriría en producción los pagos sin cobro, porque la función anterior
  solo mira el interruptor), devuelve `connectical_simulate_payment` exactamente a su versión de 202611140010 (mismo
  md5 en el ensayo) y borra `connectical_payment_mode` y `connectical_simulated_payments_allowed`. La app tolera que
  `connectical_payment_mode` no exista. **Conserva la columna `payment_simulated`** y sus datos; borrarla es una
  decisión aparte (la sentencia está comentada en el archivo).
- `docs/rollback/account-deletion.sql`: borra la RPC de eliminación y devuelve `connectical_ensure_profile` a su
  versión de 202611110001. **No** deshace eliminaciones ya hechas: las lápidas (`deleted+…@deleted.invalid`)
  sostienen el historial y no se borran. Sin la RPC, el botón «Eliminar mi cuenta» de la app falla: Apple y Google
  exigen la eliminación en la app, así que esta vuelta atrás debe ser temporal.

Volver a aplicar después de una vuelta atrás: `db migrations up` rechaza versiones ya aplicadas, así que 27 y 28 se
copian otra vez con números nuevos (mismo contenido) y se aplican en orden. Ensayado: el inventario vuelve a ser
idéntico al esperado. Ojo: tras la vuelta atrás de 28 el interruptor quedó apagado, y con 28 reaplicada sigue
apagado (más seguro todavía).

## 6. Evidencia del ensayo (06-12-2026, UTC)

Ensayo sobre una copia real de producción, sin tocar buziosflow salvo la lectura del respaldo. Rama `work/rc-1.0`
en `df02abe`. Contenedor propio `bf-rehearsal-2728-agent` (imagen `buziosflow-restore-pg15:local`, PostgreSQL 15
con pgvector, pg_cron y http), red Docker `--internal` sin salida, `cron.launch_active_jobs=off`, 1 GB de memoria;
borrado al terminar. Cada archivo se aplicó como lo hace el backend de InsForge en `db migrations up`: una
transacción, `SET LOCAL search_path TO public`, `SET LOCAL ROLE project_admin` (rol sin superusuario, con
`BYPASSRLS`, dueño de los objetos de `public`, como en el tenant) y registro en `system.custom_migrations`.

| Hora (UTC) | Paso | Resultado |
| --- | --- | --- |
| 02:08:09 | `npm run backup:verified` (snapshot `00000004-0005E0C0-1`) | **PASS** 1677 líneas de huella, 74 tablas, 0 diferencias. `~/RespaldosBuziosFlow/20261206_020802_snapshot` |
| 02:12:36 | Restauración del ensayo desde ese volcado | **PASS** huella idéntica a la remota (1677 líneas). Producción: 26 migraciones, 0 usuarios, 0 reservas, `simulated_payments_enabled = true`, sin `environment` |
| 02:12:36 | Inventario base (antes de 27) | **PASS** idéntico al esperado de `main` `ebd0475` (408 líneas); verificación y conciliación `PASS` |
| 02:15:26 | 27 como `project_admin` | **PASS** verificación 18/18, conciliación 0 filas; inventario = esperado salvo exactamente los objetos de 28 |
| 02:15:26 | 28 como `project_admin` | **PASS** verificación 18/18, conciliación 0 filas, **inventario idéntico** a `expected_schema_inventory.txt` (412 líneas) |
| 02:15:32 | Prueba funcional (dentro de una transacción deshecha) | **PASS** anónimo: modo `unavailable`; pago simulado sin marca: `simulated_payments_disabled`; con `staging` + interruptor: `confirmed` y `payment_simulated = true`; eliminación rechazada con reserva activa (turista y proveedor); confirmación incorrecta rechazada; eliminación correcta con el esquema `auth` real de InsForge: usuario borrado, 1 lápida sin contraseña con perfil «Cuenta eliminada», auditoría `account_deleted` sin el uuid anterior; el token del usuario borrado recibe `authentication_required` |
| 02:15:37 | Vuelta atrás de 28 (`simulated-payment-guard.sql`) | **PASS** verificación y conciliación; `connectical_simulate_payment` vuelve al md5 anterior (`2aa8f57f…`); única diferencia la columna conservada; interruptor `false` |
| 02:15:37 | Vuelta atrás de 27 (`account-deletion.sql`) | **PASS** verificación y conciliación; frente al inventario base solo las dos diferencias intencionadas (`payment_simulated`, `create_traveler_profile` con `ZZ`) |
| ≈02:15:45 | Prueba tras las vueltas atrás | **PASS** sin funciones de 27/28; pago simulado rechazado (`simulated_payments_disabled`): producción no se reabre |
| 02:15:56–57 | 27 y 28 otra vez, como migraciones nuevas | **PASS** verificación 18/18, conciliación 0 filas, inventario idéntico al esperado (412 líneas) |
| 02:16:06 | Prueba funcional otra vez | **PASS** mismos resultados que a las 02:15:32 |

Límites del ensayo: la imagen no trae `insforge_pg_utils` (irrelevante: 27 y 28 no crean políticas de `storage`);
el backend divide cada archivo en sentencias y el ensayo lo ejecutó entero en la misma transacción (las 26 anteriores,
con el mismo estilo, se aplicaron así en el tenant); no se probó la recarga de caché de PostgREST, que InsForge hace
al aplicar.

## 7. Observaciones para quien autoriza

- 27 escribe en `auth.users` al ejecutarse (crea la lápida y borra el usuario) y en `auth.email_otps`, con los
  permisos que `project_admin` tiene en el tenant (comprobados en la copia). La guía de InsForge desaconseja tocar
  objetos de `auth` desde migraciones; aquí la migración no los altera, solo una RPC escribe filas. Las lápidas
  aparecerán en la lista de usuarios del panel de InsForge con correo `deleted+<uuid>@deleted.invalid`.
- Tras 28, el inventario esperado ya incluye 27 y 28: si se decide aplicar solo 27, `check:remote-schema` mostrará
  28 como pendiente y la diferencia esperada sin fallar.
