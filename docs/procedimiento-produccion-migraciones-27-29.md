# Procedimiento: migraciones 27, 28 y 29 en producción (buziosflow)

Para la persona que aplique las migraciones. No contiene secretos. Cada paso dice qué debe salir; si no coincide,
**detenerse**, no improvisar y avisar. Nada de esto se ha ejecutado en buziosflow (sigue con 26 migraciones): el
ensayo se hizo sobre una copia restaurada y aislada (ver «Evidencia del ensayo»).

| N.º | Archivo InsForge (`migrations/`) | Fuente (`supabase/migrations/`) | Qué hace |
| --- | --- | --- | --- |
| 27 | `20261204000001_account-deletion.sql` | `202612040001_account_deletion.sql` | RPC `connectical_delete_my_account` (eliminar la propia cuenta, exigido por App Store y Google Play); `connectical_ensure_profile` responde `authentication_required` a un token cuyo usuario ya no existe; país por defecto `ZZ` en vez de `CL` inventado |
| 28 | `20261204000002_simulated-payment-guard.sql` | `202612040002_simulated_payment_guard.sql` | Pagos simulados con dos llaves (interruptor **y** marca de entorno `lab`/`staging`); columna `connectical_reservations.payment_simulated`; `connectical_payment_mode()` pública para que la app no retenga cupo si no se puede pagar |
| 29 | `20261205000001_rc-hardening.sql` | `202612050001_rc_hardening.sql` | Endurecimiento del RC 1.0: cancelación de reservas empezadas o con check-in solo por la administración; promoción noche a noche; eliminación de cuenta más robusta (reembolso dado por cerrado con `connectical_admin_settle_refund` y columna `refund_settled_at`, pagos pendientes, orden de bloqueos, relectura del proveedor, exadministradores que moderaron fotos); retención (`hold`) rechazada sin modo de pago. La marca de «eliminación en curso» es la tabla `connectical_account_deletion_marks` (fila por transacción), **no** `set_config`, que el validador de InsForge prohíbe |

Se aplican **en este orden y una cada vez**: 27, 28, 29.

## 1. Precondiciones (todas obligatorias)

- [ ] **Autorización expresa y por escrito** del responsable del producto para aplicar 27, 28 y 29 en buziosflow,
      con fecha. buziosflow es producción: sin autorización no se ejecuta nada de la sección 2.
- [ ] **Ventana de mantenimiento** acordada y anunciada al equipo (20 minutos bastan; el ensayo aplicó cada migración
      en menos de 1 segundo). Durante la ventana nadie despliega funciones, cambia configuración ni usa el panel.
      A 06-12-2026 la base tiene 0 usuarios y 0 reservas; si en el momento de aplicar hay usuarios reales, avisarles.
- [ ] **Repositorio** en `work/rc-1.0` (o en `main` cuando se fusione) con los seis archivos SQL sin cambios
      respecto al ensayo (sección 6). Anotar el SHA.
- [ ] **Respaldo verificado justo antes** (paso 2.2). El cupo de respaldos de plataforma está lleno (1/1,
      `post-migraciones-15`): no crear ni borrar respaldos de plataforma; el respaldo es el volcado verificado local.
- [ ] Mac con espacio: `df -g /` ≥ 8 GB libres (el respaldo restaura una copia en Docker).
- [ ] Los seis archivos pasaron el validador de SQL de InsForge 2.3.5 **y** se aplicaron en el laboratorio InsForge
      real (`npm run lab:up`, `db migrations up`), no solo con `psql` (ver sección 7).

## 2. Comandos, uno cada vez y en este orden

### 2.1 Destino y estado previo (solo lectura)

```sh
npx -y @insforge/cli current                 # Project: buziosflow (bfab79dc-…), ykfv5j3m.us-east.insforge.app
npm run check:insforge-migrations            # PASS migrations/ matches supabase/migrations (29 files, InsForge naming)
npx -y @insforge/cli db migrations list      # 26 filas; la última, 20261117000005 provider-profiles
npm run check:remote-schema
```

`check:remote-schema` debe decir: `Applied: 26 of 29 migrations`, `Pending (not applied): 20261204000001
20261204000002 20261205000001`, `PASS verify_migrations.sql`, `PASS reconcile_inventory.sql: no drift` y, en el
inventario, **solo** estas 28 líneas (todas de 27, 28 y 29), seguidas de «Schema differs as expected while
migrations are pending»:

```
< column connectical_account_deletion_marks.created_at timestamp with time zone null=NO
< column connectical_account_deletion_marks.txid bigint null=NO
< column connectical_account_deletion_marks.user_id uuid null=NO
< column connectical_reservations.payment_simulated boolean null=NO
< column connectical_reservations.refund_settled_at timestamp with time zone null=YES
< function connectical_account_deletion_in_progress(p_user_id uuid) definer=true md5=5a9e9731cb6f6343d6777efef1914efb
< function connectical_admin_review_provider_application(...) definer=true md5=fc5164eef76b2c7b0da73acfb364b702
> function connectical_admin_review_provider_application(...) definer=true md5=da1b6be863deeb1a2c10df61c2baa5ca
< function connectical_admin_settle_refund(p_reservation_id uuid, p_note text) definer=true md5=03119ed869f8f4bf32b1ffb67cba171b
< function connectical_cancel_reservation(...) definer=true md5=0a3da9cc0c35001aaa307b1b88933a11
< function connectical_create_quote(...) definer=true md5=b6b1e561b80d3598369d3c7299ad2dd2
< function connectical_create_reservation_hold(...) definer=true md5=0559a052002e47a511da157a3e313a42
< function connectical_create_traveler_profile() definer=true md5=d8927481496d525f27b53f93bb5dd77a
< function connectical_delete_my_account(p_confirmation text) definer=true md5=f1863cfe1116c1d4c700a0b81552f4db
< function connectical_ensure_profile() definer=true md5=44c1de4ebceaa54a451da63af38ee75b
> function connectical_cancel_reservation(...) definer=true md5=1e876b456145d8196cd847076de11de9
> function connectical_create_quote(...) definer=true md5=70304d3d0c3b4a2528300318286f4521
> function connectical_create_reservation_hold(...) definer=true md5=10f9f99e57e4940d024494542a467d76
> function connectical_create_traveler_profile() definer=true md5=45ed282f43e75143847762c488aa5e5d
> function connectical_ensure_profile() definer=true md5=2db8cfc413db859179cb95ee171f3fa7
< function connectical_offer_media_moderation_guard() definer=false md5=22990c115ebe6e4cc3be8ae248d77b88
> function connectical_offer_media_moderation_guard() definer=false md5=aa017723992b74204304a985cda4ba3f
< function connectical_payment_mode() definer=true md5=d02a04966ca038408b6ed05b6251241c
< function connectical_simulate_payment(...) definer=true md5=488306b8c080e167a144afb0bdaff75a
< function connectical_simulated_payments_allowed() definer=true md5=2c15aef7399208d475654fa39ae2b8e9
> function connectical_simulate_payment(...) definer=true md5=2aa8f57fc5c9c34b0d38fd0c432eff65
< index connectical_account_deletion_marks.connectical_account_deletion_marks_pkey USING btree (txid)
< table connectical_account_deletion_marks rls=true
```

(`(...)` abrevia la lista de argumentos que el script imprime completa.) Cualquier otra diferencia significa que
producción cambió desde el ensayo: detenerse.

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
- `check:remote-schema`: `Applied: 27 of 29`, pendientes `20261204000002 20261205000001`, verificación y
  conciliación `PASS`. En el inventario desaparecen las líneas de `connectical_create_traveler_profile` y
  `connectical_ensure_profile`; `connectical_delete_my_account` pasa a salir como `<` md5 `f1863cfe…` (la de 29) y
  `>` md5 `372d2199…` (la de 27). El resto, igual que en 2.1.

### 2.4 Migración 28

```sh
npx -y @insforge/cli db migrations up 20261204000002_simulated-payment-guard.sql
npm run check:remote-schema
```

- `Applied: 28 of 29`, pendiente solo `20261205000001`, verificación y conciliación `PASS`. Desaparecen además
  `payment_simulated`, `connectical_payment_mode`, `connectical_simulated_payments_allowed` y las dos líneas de
  `connectical_simulate_payment`: quedan solo las líneas de 29 (tabla de marcas, `refund_settled_at`,
  `account_deletion_in_progress`, `admin_settle_refund` y los pares de `admin_review_provider_application`,
  `cancel_reservation`, `create_quote`, `create_reservation_hold`, `delete_my_account` y
  `offer_media_moderation_guard`).
- Desde aquí producción ya rechaza los pagos simulados (sección 4).

### 2.5 Migración 29

```sh
npx -y @insforge/cli db migrations up 20261205000001_rc-hardening.sql
npm run check:remote-schema
```

Si `up` responde `Changing SQL session configuration is not allowed.` (o cualquier otro 403 del validador), el
archivo no es el ensayado: detenerse; no se ha aplicado nada.

## 3. Comprobaciones posteriores (solo lectura)

- [ ] `npm run check:remote-schema` → **`Applied: 29 of 29 migrations`**, sin pendientes, `PASS
      verify_migrations.sql` (19 comprobaciones), `PASS reconcile_inventory.sql: no drift` y **`PASS schema inventory
      matches (420 lines)`**, es decir, idéntico a `supabase/checks/expected_schema_inventory.txt`.
- [ ] `npx -y @insforge/cli db migrations list` → 29 filas, las tres últimas `20261204000001 account-deletion`,
      `20261204000002 simulated-payment-guard` y `20261205000001 rc-hardening`.
- [ ] `npx -y @insforge/cli db query "select public.connectical_payment_mode()"` → `unavailable`.
- [ ] `npx -y @insforge/cli db query "select count(*) from public.connectical_settings where key = 'environment'"` → `0`.
- [ ] `npx -y @insforge/cli db query "select count(*) from public.connectical_account_deletion_marks"` → `0` (la
      tabla solo tiene filas durante una eliminación en curso).
- [ ] `npx -y @insforge/cli db query "select count(*) filter (where payment_simulated) from public.connectical_reservations"`
      → `0` (el 06-12-2026 no había reservas; si las hay, este número son reservas confirmadas **sin cobro real**).
- [ ] En la app de producción (cuenta de prueba del equipo): al intentar reservar aparece «Los pagos todavía no están
      disponibles en la app. No se reservó ninguna plaza ni se cobró nada.» y no queda ninguna retención.

Anotar en este documento la hora (UTC), el SHA, la carpeta del respaldo y la salida de `check:remote-schema`.

## 4. Nota crucial: tras 28 y 29, producción rechaza retenciones y pagos simulados

**Es el comportamiento buscado, no una avería, y es lo previsto hasta que exista una pasarela de pago real.** Desde
28, `connectical_simulate_payment` exige dos llaves: `simulated_payments_enabled = true` (en buziosflow está en
`true` desde 202611140010) **y** una fila `environment` con valor `lab` o `staging`. Ninguna migración crea esa fila
y buziosflow no la tiene, así que buziosflow se considera producción: `connectical_payment_mode()` responde
`unavailable`, la app no retiene cupo, cualquier llamada directa a `connectical_simulate_payment` recibe
`simulated_payments_disabled` y, desde 29, también `connectical_create_reservation_hold` (un cliente antiguo o
manipulado no bloquea cupo que nadie puede pagar).

Consecuencias:

- Hasta que se integre una pasarela real (propuesta: Asaas, `docs/pagos/comparativa-pasarelas-brasil.md`), **en
  producción no se puede completar ninguna reserva**. Es una decisión comercial ya asumida: nadie puede confirmar
  reservas sin pagar.
- **No crear la fila `environment` en buziosflow** para «arreglarlo». Hacerlo reabre la confirmación de reservas sin
  pago a cualquier turista. Los pagos simulados son solo para el laboratorio (`npm run lab:up`) y un futuro staging.
- `simulated_payments_enabled` puede quedarse como está: sin la marca de entorno no tiene efecto. Apagarlo es una
  segunda barrera opcional.

## 5. Vuelta atrás

Solo si algo falla **después** de aplicar (si `up` falla, la transacción ya se deshizo sola). Orden: **primero 29,
después 28 y por último 27** (se puede parar tras deshacer solo 29, o 29 y 28). InsForge no tiene «down»: cada vuelta
atrás se aplica como una migración **nueva**, con un número mayor que el último aplicado (el backend rechaza
versiones iguales o menores), y queda en el historial.

1. Autorización, ventana y respaldo verificado (2.2), igual que al aplicar.
2. Copiar las vueltas atrás como migraciones nuevas en `supabase/migrations/` (fecha del día y número libre), generar
   `migrations/` y confirmar en git:

   ```sh
   cp docs/rollback/rc-hardening.sql            supabase/migrations/<AAAAMMDD>0001_rc_hardening_rollback.sql
   cp docs/rollback/simulated-payment-guard.sql supabase/migrations/<AAAAMMDD>0002_simulated_payment_guard_rollback.sql
   cp docs/rollback/account-deletion.sql        supabase/migrations/<AAAAMMDD>0003_account_deletion_rollback.sql
   sh scripts/sync-insforge-migrations.sh && npm run check:insforge-migrations
   ```

3. Aplicar una cada vez y comprobar tras cada una:

   ```sh
   npx -y @insforge/cli db migrations up <AAAAMMDD>000001_rc-hardening-rollback.sql
   npm run check:remote-schema
   npx -y @insforge/cli db migrations up <AAAAMMDD>000002_simulated-payment-guard-rollback.sql
   npm run check:remote-schema
   npx -y @insforge/cli db migrations up <AAAAMMDD>000003_account-deletion-rollback.sql
   npm run check:remote-schema
   ```

   Verificación y conciliación deben dar `PASS` tras cada una. El inventario **diferirá** de
   `expected_schema_inventory.txt` (que describe el estado con 29) y saldrá `FAIL schema differs with no pending
   migrations`: es lo esperado mientras no se regenere con `sh scripts/check-schema-inventory.sh --update`. Lo que
   debe quedar (ensayado):
   - tras deshacer 29: el estado con 28 más **una** línea, `column connectical_reservations.refund_settled_at
     timestamp with time zone null=YES` (se conserva);
   - tras deshacer 28: además, `connectical_simulate_payment` vuelve al md5 `2aa8f57f…` y el interruptor queda en
     `false`; se conserva `payment_simulated`;
   - tras deshacer 27: frente al estado anterior a 27 (inventario de `main` en `ebd0475`) solo estas tres líneas,
     intencionadas: `column connectical_reservations.payment_simulated boolean null=NO`, `column
     connectical_reservations.refund_settled_at timestamp with time zone null=YES` y `function
     connectical_create_traveler_profile() … md5=d8927481…` (país por defecto `ZZ`, no se vuelve al `CL` inventado).

Qué hace cada vuelta atrás:

- `docs/rollback/rc-hardening.sql` (29): devuelve las seis funciones que 29 redefine a su definición anterior
  (mismos md5 que antes de 29 en el ensayo) y borra `connectical_admin_settle_refund`,
  `connectical_account_deletion_in_progress` y la tabla `connectical_account_deletion_marks`. **Conserva
  `refund_settled_at`**. Efectos: la retención vuelve a no mirar el modo de pago (con 28 aplicada, una llamada
  directa retiene cupo hasta que caduca, aunque no se pueda pagar); el turista o el proveedor vuelven a poder cancelar
  reservas empezadas; un exadministrador que moderó fotos no puede eliminar su cuenta. Detalle en el propio archivo.
- `docs/rollback/simulated-payment-guard.sql` (28): **apaga `simulated_payments_enabled` en toda base sin marca
  `lab`/`staging`** (sin esto, deshacer 28 reabriría en producción los pagos sin cobro), devuelve
  `connectical_simulate_payment` a su versión de 202611140010 y borra `connectical_payment_mode` y
  `connectical_simulated_payments_allowed`. La app tolera que `connectical_payment_mode` no exista. **Conserva
  `payment_simulated`**.
- `docs/rollback/account-deletion.sql` (27): borra la RPC de eliminación y devuelve `connectical_ensure_profile` a su
  versión de 202611110001. **No** deshace eliminaciones ya hechas (las lápidas `deleted+…@deleted.invalid` sostienen
  el historial). Sin la RPC, «Eliminar mi cuenta» falla: Apple y Google exigen la eliminación en la app, así que esta
  vuelta atrás debe ser temporal.

Volver a aplicar después de una vuelta atrás: 27, 28 y 29 se copian otra vez con números nuevos (mismo contenido) y
se aplican en orden. Ensayado: el inventario vuelve a ser idéntico al esperado (420 líneas) y el comportamiento es el
mismo. Ojo: tras la vuelta atrás de 28 el interruptor quedó apagado, y con 28 reaplicada sigue apagado (más seguro).

## 6. Evidencia del ensayo (06-12-2026, UTC)

Ensayo sobre una copia real de producción, sin ninguna operación contra buziosflow. Rama `work/rc-1.0` en `4ee9a8e`
(29 definitiva, la de la tabla de marcas, de `48999d0`). Respaldo `~/RespaldosBuziosFlow/20261206_020802_snapshot`
(snapshot `00000004-0005E0C0-1`, tomado a las 02:08:09; producción sin cambios desde entonces), leído por la entrada
estándar sin copiarlo. Contenedor propio `bf-rehearsal-final-2729` (imagen `buziosflow-restore-pg15:local`,
PostgreSQL 15.20 con pgvector, pg_cron y http), red Docker `--internal` sin salida, `cron.launch_active_jobs=off`,
1 GB de memoria; contenedor y red borrados al terminar (04:17:56). Cada archivo se aplicó como lo hace el backend de
InsForge 2.3.5 en `db migrations up` (`database-migration.service.ts`): una transacción, bloqueo consultivo,
`SET LOCAL search_path TO public`, versión mayor que la última, `SET LOCAL ROLE project_admin` con
`request.jwt.claims = {"role":"project_admin"}`, el archivo entero en una sola consulta, `RESET ROLE` y fila en
`system.custom_migrations`.

| Hora (UTC) | Paso | Resultado |
| --- | --- | --- |
| 04:18:28 (y antes del ensayo) | Validador de SQL de InsForge 2.3.5 (réplica de `checkSqlExecutionGuards` y `parseSQLStatements` de `/app/backend/src/utils/sql-parser.ts`, ejecutada con el `libpg-query` del contenedor del laboratorio) | **PASS** los seis archivos: 27 (8 sentencias), 28 (10), 29 (27), vuelta atrás 29 (20), 28 (6), 27 (4). Controles: un `set_config` y un `SET ROLE` se rechazan; la 29 anterior (`34b6536`) se rechaza con `Changing SQL session configuration is not allowed.` |
| 03:34:29 | Restauración desde el volcado | **PASS** huella idéntica a la remota (1677 líneas). Producción: 26 migraciones, 0 usuarios, 0 reservas, `simulated_payments_enabled = true`, sin `environment` |
| 03:34:59 | Línea base | **PASS** verificación 19/19, conciliación 0 filas, inventario idéntico al de `main` `ebd0475` (408 líneas) |
| 03:35:06 | 27, 28 y 29 como `project_admin`, una cada vez | **PASS** cada una: verificación 19/19 y conciliación 0 filas; diferencias intermedias exactamente las de 2.3 y 2.4; tras 29 **inventario idéntico** a `expected_schema_inventory.txt` (420 líneas) |
| 04:17:12 | Prueba de comportamiento sobre las tablas `auth` reales (transacción deshecha) | **PASS** ver detalle abajo |
| 04:17:22 | Vuelta atrás de 29 | **PASS** verificación y conciliación; = estado con 28 + `refund_settled_at` |
| 04:17:22 | Vuelta atrás de 28 | **PASS** = estado con 27 + `payment_simulated` + `refund_settled_at`; interruptor `false` |
| 04:17:23 | Vuelta atrás de 27 | **PASS** frente a la línea base solo `payment_simulated`, `refund_settled_at` y `create_traveler_profile` (`ZZ`) |
| 04:17:33 | Prueba tras las vueltas atrás | **PASS** ninguna función de 27/28/29, tabla de marcas borrada; pago simulado rechazado (`simulated_payments_disabled`) |
| 04:17:39 | 27, 28 y 29 otra vez, con números nuevos (`20261206000004`–`06`) | **PASS** verificación 19/19, conciliación 0 filas, inventario idéntico (420 líneas) |
| 04:17:49 | Prueba de comportamiento otra vez | **PASS** mismos resultados (el interruptor estaba en `false` tras la vuelta atrás de 28 y la prueba lo encendió dentro de la transacción) |

Detalle de la prueba de comportamiento (cinco usuarios reales en `auth.users`: turista, proveedor, administración,
exadministrador que moderó una foto y un cliente cualquiera; todo deshecho al final, 0 usuarios después):

- Sin marca de entorno: `connectical_payment_mode()` = `unavailable`; retención → `42501 simulated_payments_disabled`;
  pago simulado → `42501 simulated_payments_disabled`.
- Con `environment = 'staging'` e interruptor: modo `simulated`; retención `held`; pago `confirmed` con
  `payment_status = approved` y `payment_simulated = true`.
- Con check-in hecho: cancelación del turista y del proveedor → `55000 reservation_already_started`; la
  administración → `cancelled`.
- `connectical_admin_settle_refund`: turista y proveedor → `42501 permission_denied`; administración → aplicado.
- Cliente (`authenticated`) sobre `connectical_account_deletion_marks`: `select`, `insert` y `delete` → `42501
  permission denied for table`; `connectical_account_deletion_in_progress` → `42501 permission denied for function`
  (también como `anon`).
- Eliminación: confirmación incorrecta → `22023 account_deletion_not_confirmed`; correcta → `true`; el usuario ya no
  está en `auth.users`; su reserva apunta a una lápida sin contraseña (`deleted+…@deleted.invalid`, perfil «Cuenta
  eliminada»); 1 fila `account_deleted` en la auditoría, sin actor y sin el uuid anterior (0 filas de auditoría lo
  contienen); el token del usuario borrado recibe `28000 authentication_required` en `connectical_ensure_profile` y en
  una segunda eliminación; la tabla de marcas queda vacía (0 filas, la reserva cancelada con pago simulado y
  reembolso cerrado no bloquea).
- Exadministrador que moderó una foto: elimina su cuenta (`true`); la foto sigue `approved` con `moderated_by` en su
  lápida; tabla de marcas vacía. Control: sin marca, un no administrador que cambia `moderated_by` recibe `42501
  permission_denied` (el guardián sigue intacto).

Límites del ensayo: la imagen no trae `insforge_pg_utils` (irrelevante: 27–29 no crean políticas de `storage`); el
validador se reprodujo con el código y la biblioteca del contenedor InsForge 2.3.5, pero los archivos no se pasaron
por la API real del laboratorio en este ensayo (hacerlo antes de producción: sección 1); no se probó la recarga de
caché de PostgREST, que InsForge hace al aplicar.

## 7. Lección: el validador de InsForge (2.3.5)

La primera versión de 29 usaba `set_config` para la marca de «eliminación en curso». Pasó todo el ensayo con `psql`,
pero InsForge la habría rechazado: `checkSqlExecutionGuards` busca `\bset_config\b` en el **texto completo** del
archivo (también dentro de cuerpos de función y en comentarios) y responde `403 Changing SQL session configuration is
not allowed.`. Además rechaza `SET ROLE`/`SET SESSION AUTHORIZATION`, `SET search_path` y `SET statement_timeout`
como sentencias (la cláusula `set search_path = …` de una función sí se admite), `RESET ALL`, crear o alterar roles y
bases de datos, y `BEGIN`/`COMMIT` dentro del archivo. Por eso:

- **Ensayar SIEMPRE también en el laboratorio InsForge real** (`npm run lab:up` y `db migrations up` contra él), no
  solo con `psql` sobre una restauración: `psql` no aplica el validador.
- Pasar cada migración y cada vuelta atrás por el validador antes de pedir autorización.
- No escribir esos nombres ni en comentarios de una migración.

## 8. Observaciones para quien autoriza

- 27 y 29 escriben en `auth.users` al ejecutarse la RPC (crean la lápida y borran el usuario) y en
  `auth.email_otps`, con los permisos que `project_admin` tiene en el tenant (comprobados en la copia). La guía de
  InsForge desaconseja tocar objetos de `auth` desde migraciones; aquí las migraciones no los alteran, solo una RPC
  escribe filas. Las lápidas aparecerán en la lista de usuarios del panel con correo `deleted+<uuid>@deleted.invalid`.
- El inventario esperado ya incluye 27, 28 y 29: si se decide aplicar solo una parte, `check:remote-schema` mostrará
  el resto como pendiente y la diferencia esperada sin fallar.
- 29 añade la tabla `connectical_account_deletion_marks` (RLS activada, sin permisos para `anon` ni `authenticated`):
  fuera de una eliminación en curso debe estar vacía.
