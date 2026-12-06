#!/bin/sh
set -eu

container="${CONNECTICAL_TEST_CONTAINER:-connectical-reservation-it-$$}"
owns_container=1
if [ -n "${CONNECTICAL_TEST_CONTAINER:-}" ]; then owns_container=0; fi
migrations="$PWD/supabase/migrations"
workdir="$(mktemp -d "${TMPDIR:-/tmp}/connectical-reservation-it.XXXXXX")"
container_pid=''
cleanup() {
  if [ "$owns_container" -eq 1 ]; then docker rm -f -v "$container" >/dev/null 2>&1 || true; fi
  if [ -n "$container_pid" ]; then wait "$container_pid" >/dev/null 2>&1 || true; fi
  rm -rf "$workdir"
}
trap cleanup EXIT INT TERM

if [ "$owns_container" -eq 1 ] && docker container inspect "$container" >/dev/null 2>&1; then
  echo "Refusing to reuse existing container: $container" >&2
  exit 1
fi

if [ "$owns_container" -eq 1 ]; then
  docker run --name "$container" \
    -e POSTGRES_PASSWORD=connectical_local_test_only \
    -v "$migrations:/tmp/connectical-migrations:ro" \
    postgres:17 >"$workdir/postgres.log" 2>&1 &
  container_pid=$!
fi

# The image's init phase runs a temporary socket-only server and then restarts it.
# Probing over TCP waits for the final server instead of that temporary one.
wait_for_postgres() {
  attempt=0
  until docker exec "$container" psql -qAt -h 127.0.0.1 -U postgres -d postgres -c 'select 1' >/dev/null 2>&1; do
    attempt=$((attempt + 1))
    if [ "$attempt" -gt 150 ]; then return 1; fi
    sleep 0.2
  done
}

wait_for_postgres || { echo "Disposable PostgreSQL did not become ready" >&2; exit 1; }

docker exec -i "$container" psql -v ON_ERROR_STOP=1 -U postgres -d postgres <<'SQL'
create role anon nologin;
create role authenticated nologin;
create role integration_session login;
grant authenticated to integration_session;
create schema auth;
-- Columnas de auth.users en InsForge (leídas de buziosflow).
create table auth.users (id uuid primary key, email text, password text, email_verified boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), profile jsonb, metadata jsonb, is_project_admin boolean not null default false, is_anonymous boolean not null default false);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to authenticated;
grant execute on function auth.uid() to anon, authenticated;
-- Códigos de verificación por correo de InsForge; connectical_delete_my_account borra los de la cuenta.
create table auth.email_otps (id uuid primary key default gen_random_uuid(), email text not null, created_at timestamptz not null default now());
SQL
docker exec -i "$container" psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres < "$PWD/supabase/harness/insforge_storage.sql" >/dev/null

# Apply every migration in filename order, exactly as an operator would.
for migration_file in $(docker exec "$container" sh -c 'ls /tmp/connectical-migrations/*.sql' | sort); do
  docker exec -i "$container" psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres -f "$migration_file" >/dev/null 2>"$workdir/migration.err" || {
    cat "$workdir/migration.err" >&2
    echo "Migration failed: $migration_file" >&2
    exit 1
  }
done
# Base de pruebas: marca explícita de entorno, sin la cual los pagos simulados se rechazan (202612040002).
docker exec "$container" psql -q -U postgres -d postgres -c "insert into public.connectical_settings (key, value) values ('environment', '\"lab\"');" >/dev/null

docker exec -i "$container" psql -v ON_ERROR_STOP=1 -U postgres -d postgres <<'SQL'
insert into auth.users (id, email_verified, profile) values
  ('10000000-0000-4000-8000-000000000001', true, '{"name":"Traveler A","country":"CL"}'),
  ('10000000-0000-4000-8000-000000000002', true, '{"name":"Traveler B","country":"BR"}'),
  ('20000000-0000-4000-8000-000000000001', true, '{"name":"Lab Provider","country":"BR"}'),
  ('30000000-0000-4000-8000-000000000001', true, '{"name":"Lab Admin","country":"CL"}');
SQL

# Sin trigger en auth.users (InsForge no lo permite): cada usuario crea su perfil al iniciar sesión.
for signed_in in 10000000-0000-4000-8000-000000000001 10000000-0000-4000-8000-000000000002 \
  20000000-0000-4000-8000-000000000001 30000000-0000-4000-8000-000000000001; do
  docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
    -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','$signed_in',false);" \
    -c "select public.connectical_ensure_profile();" >/dev/null
done
traveler_profiles=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "select count(*) from public.connectical_profiles where role='traveler';" | tail -1)
[ "$traveler_profiles" = '4' ] || { echo "New Auth users were not provisioned as travelers" >&2; exit 1; }
echo "PASS ensure_profile creates traveler-only profiles named from auth.users.profile"

docker exec -i "$container" psql -v ON_ERROR_STOP=1 -U postgres -d postgres <<'SQL'
update public.connectical_profiles set role = 'provider'
  where user_id = '20000000-0000-4000-8000-000000000001';
update public.connectical_profiles set role = 'admin'
  where user_id = '30000000-0000-4000-8000-000000000001';
insert into public.connectical_providers (id, owner_user_id, name, country_code, commission_rate_bps)
values ('40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'Pousada laboratorio', 'BR', 1000);
insert into public.connectical_offers (id, provider_id, category, title, base_price_cents, price_mode, published)
values ('50000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'pousadas', 'Quarto laboratorio', 32000, 'night', true);
insert into public.connectical_inventory (offer_id, service_date, total_units)
values ('50000000-0000-4000-8000-000000000001', current_date + 30, 1);
SQL

if docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false); update public.connectical_profiles set role='admin' where user_id='10000000-0000-4000-8000-000000000001';" >/dev/null 2>&1; then
  echo "Traveler self-promotion was not rejected" >&2
  exit 1
fi
echo "PASS authenticated traveler cannot promote their own role"

large_quote=$(docker exec -i "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres <<'SQL'
insert into public.connectical_offers (id, provider_id, category, title, base_price_cents, price_mode, published)
values ('51000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'pousadas', 'Large lab price', 4000000, 'night', true);
set session authorization integration_session;
set role authenticated;
-- The admin sees the commission; travelers get it redacted (checked further down).
set request.jwt.claim.sub = '30000000-0000-4000-8000-000000000001';
select subtotal_cents||'|'||service_fee_cents||'|'||provider_commission_cents
from public.connectical_create_quote('51000000-0000-4000-8000-000000000001', current_date + 35, 1, 1, 600);
SQL
)
[ "$large_quote" = '4000000|240000|400000' ] || { echo "Large quote arithmetic mismatch: $large_quote" >&2; exit 1; }
echo "PASS numeric quote arithmetic avoids intermediate integer overflow"

docker exec -i "$container" psql -v ON_ERROR_STOP=1 -U postgres -d postgres <<'SQL'
insert into public.connectical_offers (id, provider_id, category, title, base_price_cents, price_mode, published)
values ('51000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000001', 'pousadas', 'Overflow lab price', 2147483647, 'night', true);
SQL
if docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false); select public.connectical_create_quote('51000000-0000-4000-8000-000000000002',current_date + 35,2,1,600);" >/dev/null 2>&1; then
  echo "Out-of-range quote amount was not rejected" >&2
  exit 1
fi
echo "PASS quote amount above integer storage range is rejected"

provider_offer=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',false); select (public.connectical_provider_upsert_offer(null,'pousadas','Provider managed lab offer',12000,'night',true)).id;" | tail -1)
docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',false); select (public.connectical_provider_publish_inventory('$provider_offer',current_date + 31,1)).offer_id;" >/dev/null
updated_offer=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',false); select (public.connectical_provider_upsert_offer('$provider_offer','pousadas','Edited provider lab offer',14500,'night',true)).base_price_cents;" | tail -1)
[ "$updated_offer" = '14500' ] || { echo "Provider could not update owned offer price: $updated_offer" >&2; exit 1; }
if docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false); select public.connectical_provider_upsert_offer('50000000-0000-4000-8000-000000000001','pousadas','Unauthorized',1,'night',true);" >/dev/null 2>&1; then
  echo "Unauthorized traveler offer mutation was not rejected" >&2
  exit 1
fi
echo "PASS provider can manage owned offer/inventory; traveler cannot mutate offers"

if docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false); select public.connectical_create_quote('50000000-0000-4000-8000-000000000001',current_date + 30,1,1,0);" >/dev/null 2>&1; then
  echo "Unsupported service fee bypass was not rejected" >&2
  exit 1
fi
echo "PASS database enforces supported service fee rates"

quote_4pct=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "set session authorization integration_session; set role authenticated; set request.jwt.claim.sub='10000000-0000-4000-8000-000000000001'; select q.service_fee_rate_bps||'|'||q.service_fee_cents||'|'||q.traveler_total_cents from public.connectical_create_quote('50000000-0000-4000-8000-000000000001',current_date + 30,1,1,400) q;" | tail -1)
quote_8pct=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "set session authorization integration_session; set role authenticated; set request.jwt.claim.sub='10000000-0000-4000-8000-000000000001'; select q.service_fee_rate_bps||'|'||q.service_fee_cents||'|'||q.traveler_total_cents from public.connectical_create_quote('50000000-0000-4000-8000-000000000001',current_date + 30,1,1,800) q;" | tail -1)
[ "$quote_4pct" = '400|1280|33280' ] || { echo "4% BRL quote mismatch: $quote_4pct" >&2; exit 1; }
[ "$quote_8pct" = '800|2560|34560' ] || { echo "8% BRL quote mismatch: $quote_8pct" >&2; exit 1; }
echo "PASS 4% and 8% rates produce the expected frozen BRL quote values"

quote_a=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false); select (public.connectical_create_quote('50000000-0000-4000-8000-000000000001', current_date + 30, 1, 1, 600)).id;" | tail -1)
quote_b=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false); select (public.connectical_create_quote('50000000-0000-4000-8000-000000000001', current_date + 30, 1, 1, 600)).id;" | tail -1)

hold() {
  user_id="$1"
  quote_id="$2"
  output="$3"
  key="$4"
  docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
    -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','$user_id',false); select (public.connectical_create_reservation_hold('$quote_id','$key')).id;" >"$output" 2>&1
}

hold '10000000-0000-4000-8000-000000000001' "$quote_a" "$workdir/hold-a" '60000000-0000-4000-8000-000000000001' &
pid_a=$!
hold '10000000-0000-4000-8000-000000000002' "$quote_b" "$workdir/hold-b" '60000000-0000-4000-8000-000000000002' &
pid_b=$!
result_a=0
result_b=0
wait "$pid_a" || result_a=$?
wait "$pid_b" || result_b=$?

if [ "$result_a" -eq 0 ] && [ "$result_b" -ne 0 ]; then
  winner='10000000-0000-4000-8000-000000000001'
  other_traveler='10000000-0000-4000-8000-000000000002'
  quote_winner="$quote_a"
  winner_key='60000000-0000-4000-8000-000000000001'
  reservation_id=$(grep -Eo '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}' "$workdir/hold-a" | tail -1)
elif [ "$result_b" -eq 0 ] && [ "$result_a" -ne 0 ]; then
  winner='10000000-0000-4000-8000-000000000002'
  other_traveler='10000000-0000-4000-8000-000000000001'
  quote_winner="$quote_b"
  winner_key='60000000-0000-4000-8000-000000000002'
  reservation_id=$(grep -Eo '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}' "$workdir/hold-b" | tail -1)
else
  echo "Expected exactly one hold to win; postgres outcomes were unexpected" >&2
  exit 1
fi

[ -n "$reservation_id" ] || { echo "Winning hold did not return a reservation id" >&2; exit 1; }
echo "PASS concurrent shared inventory: one hold accepted, one rejected"

payment_result=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','$winner',false); select (public.connectical_simulate_payment('$reservation_id','approved','card','LAB-CARD')).status;" | tail -1)
[ "$payment_result" = 'confirmed' ] || { echo "Payment did not confirm reservation" >&2; exit 1; }
echo "PASS simulated card payment and frozen BRL quote"

docker exec "$container" psql -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "update public.connectical_quotes set expires_at = now() - interval '1 minute' where id = '$quote_winner';" >/dev/null
retry_id=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','$winner',false); select (public.connectical_create_reservation_hold('$quote_winner','$winner_key')).id;" | tail -1)
[ "$retry_id" = "$reservation_id" ] || { echo "Idempotent retry did not return the existing reservation" >&2; exit 1; }
echo "PASS idempotent retry recovers an existing hold after quote expiry"

provider_view=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',false); select count(*) from public.connectical_reservations where id='$reservation_id';" | tail -1)
provider_inventory=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',false); select held_units||'|'||sold_units from public.connectical_inventory where offer_id='50000000-0000-4000-8000-000000000001' and service_date=current_date + 30;" | tail -1)
traveler_owner_view=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','$winner',false); select count(*) from public.connectical_reservations where id='$reservation_id';" | tail -1)
admin_view=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','30000000-0000-4000-8000-000000000001',false); select amount_cents||'|'||service_fee_rate_bps||'|'||service_fee_cents||'|'||provider_commission_cents from public.connectical_list_reservations() where id='$reservation_id';" | tail -1)
admin_event_view=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','30000000-0000-4000-8000-000000000001',false); select count(*) from public.connectical_reservation_events where reservation_id='$reservation_id';" | tail -1)
traveler_b_view=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','$other_traveler',false); select count(*) from public.connectical_reservations where id='$reservation_id';" | tail -1)
[ "$provider_view" = '1' ] || { echo "Provider could not see its reservation from a separate session" >&2; exit 1; }
[ "$provider_inventory" = '0|1' ] || { echo "Provider could not verify shared inventory counters: $provider_inventory" >&2; exit 1; }
[ "$traveler_owner_view" = '1' ] || { echo "Traveler could not see their own reservation" >&2; exit 1; }
[ "$traveler_b_view" = '0' ] || { echo "Reservation leaked to another traveler" >&2; exit 1; }
[ "$admin_view" = '33920|600|1920|3200' ] || { echo "Admin BRL fee/commission snapshot mismatch: $admin_view" >&2; exit 1; }
[ "$admin_event_view" -ge 2 ] || { echo "Admin could not read reservation history: $admin_event_view" >&2; exit 1; }
echo "PASS traveler own-row visibility, provider/inventory visibility, isolation, admin totals, commissions and history"

docker restart "$container" >/dev/null
wait_for_postgres || { echo "PostgreSQL restart failed" >&2; exit 1; }
persisted=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "select status||'|'||amount_cents from public.connectical_reservations where id='$reservation_id';" | tail -1)
[ "$persisted" = 'confirmed|33920' ] || { echo "Reservation was not recovered after database restart" >&2; exit 1; }
echo "PASS persistence after PostgreSQL service restart"

cancelled=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','$winner',false); select (public.connectical_cancel_reservation('$reservation_id','integration_test')).status;" | tail -1)
inventory=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "select held_units||'|'||sold_units from public.connectical_inventory where offer_id='50000000-0000-4000-8000-000000000001';" | tail -1)
events=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "select count(*) from public.connectical_reservation_events where reservation_id='$reservation_id';" | tail -1)
[ "$cancelled" = 'cancelled' ] || { echo "Reservation cancellation failed" >&2; exit 1; }
[ "$inventory" = '0|0' ] || { echo "Inventory was not released after cancellation: $inventory" >&2; exit 1; }
[ "$events" -ge 3 ] || { echo "Reservation event history was incomplete" >&2; exit 1; }
echo "PASS cancellation, inventory release and lifecycle audit"

if docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','$other_traveler',false); select public.connectical_cancel_reservation('$reservation_id','unauthorized');" >/dev/null 2>&1; then
  echo "Unauthorized traveler cancellation was not rejected" >&2
  exit 1
fi
echo "PASS unauthorized traveler cannot cancel another user's reservation"

quote_expiring=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','$winner',false); select (public.connectical_create_quote('50000000-0000-4000-8000-000000000001', current_date + 30, 1, 1, 600)).id;" | tail -1)
expired_hold=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','$winner',false); select (public.connectical_create_reservation_hold('$quote_expiring','60000000-0000-4000-8000-000000000003')).id;" | tail -1)
docker exec "$container" psql -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "update public.connectical_reservations set hold_expires_at = now() - interval '1 second' where id = '$expired_hold';" >/dev/null
expired_count=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','$other_traveler',false); select public.connectical_expire_holds();" | tail -1)
 [ "$expired_count" = '1' ] || { echo "Expiration sweep did not expire exactly one hold: $expired_count" >&2; exit 1; }
quote_after_expiry=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','$other_traveler',false); select (public.connectical_create_quote('50000000-0000-4000-8000-000000000001', current_date + 30, 1, 1, 600)).id;" | tail -1)
replacement_hold=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','$other_traveler',false); select (public.connectical_create_reservation_hold('$quote_after_expiry','60000000-0000-4000-8000-000000000004')).id;" | tail -1)
expiry_state=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "select (select status from public.connectical_reservations where id='$expired_hold')||'|'||(select held_units from public.connectical_inventory where offer_id='50000000-0000-4000-8000-000000000001')||'|'||(select status from public.connectical_reservations where id='$replacement_hold');" | tail -1)
[ "$expiry_state" = 'expired|1|held' ] || { echo "Expired hold did not release and reassign inventory: $expiry_state" >&2; exit 1; }
echo "PASS hold expiration reclaims inventory for the next traveler"

# Runs SQL as an authenticated user and prints the last row; fails when psql fails.
as_user() {
  as_user_out=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
    -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','$1',false);" -c "$2") || return 1
  printf '%s\n' "$as_user_out" | tail -1
}
traveler_a='10000000-0000-4000-8000-000000000001'
traveler_b='10000000-0000-4000-8000-000000000002'
pousada='50000000-0000-4000-8000-000000000001'
docker exec "$container" psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres -c "
insert into public.connectical_inventory (offer_id, service_date, total_units) values
  ('$pousada', current_date + 40, 1), ('$pousada', current_date + 41, 1), ('$pousada', current_date + 42, 1);"

stay_quote=$(as_user "$traveler_a" "select (public.connectical_create_quote('$pousada', current_date + 40, 1, 2, 600)).id;")
stay_id=$(as_user "$traveler_a" "select (public.connectical_create_reservation_hold('$stay_quote','70000000-0000-4000-8000-000000000001')).id;")
stay_nights=$(as_user "$traveler_a" "select nights from public.connectical_reservations where id='$stay_id';")
[ "$stay_nights" = '2' ] || { echo "Multi-night hold did not persist its nights: $stay_nights" >&2; exit 1; }
overlap_quote=$(as_user "$traveler_b" "select (public.connectical_create_quote('$pousada', current_date + 41, 1, 1, 600)).id;")
if as_user "$traveler_b" "select public.connectical_create_reservation_hold('$overlap_quote','70000000-0000-4000-8000-000000000002');" >/dev/null 2>&1; then
  echo "Overlapping stay on the second night was not rejected" >&2
  exit 1
fi
after_quote=$(as_user "$traveler_b" "select (public.connectical_create_quote('$pousada', current_date + 42, 1, 1, 600)).id;")
as_user "$traveler_b" "select (public.connectical_create_reservation_hold('$after_quote','70000000-0000-4000-8000-000000000003')).id;" >/dev/null
stay_counters() {
  docker exec "$container" psql -qAt -U postgres -d postgres -c "
    select string_agg(held_units||'/'||sold_units, ',' order by service_date) from public.connectical_inventory
    where offer_id='$pousada' and service_date between current_date + 40 and current_date + 42;" | tail -1
}
[ "$(stay_counters)" = '1/0,1/0,1/0' ] || { echo "Multi-night hold counters mismatch: $(stay_counters)" >&2; exit 1; }
echo "PASS multi-night hold reserves every night and blocks overlapping stays"

as_user "$traveler_a" "select (public.connectical_simulate_payment('$stay_id','approved','pix','LAB-PIX')).status;" >/dev/null
[ "$(stay_counters)" = '0/1,0/1,1/0' ] || { echo "Multi-night payment counters mismatch: $(stay_counters)" >&2; exit 1; }
as_user "$traveler_a" "select (public.connectical_cancel_reservation('$stay_id','integration_test')).status;" >/dev/null
[ "$(stay_counters)" = '0/0,0/0,1/0' ] || { echo "Multi-night cancellation counters mismatch: $(stay_counters)" >&2; exit 1; }
echo "PASS multi-night payment and cancellation move every night together"

gap_quote=$(as_user "$traveler_a" "select (public.connectical_create_quote('$pousada', current_date + 41, 1, 3, 600)).id;")
if as_user "$traveler_a" "select public.connectical_create_reservation_hold('$gap_quote','70000000-0000-4000-8000-000000000004');" >/dev/null 2>"$workdir/gap.err"; then
  echo "Stay with unpublished nights was not rejected" >&2
  exit 1
fi
grep -q 'inventory_not_found' "$workdir/gap.err" || { echo "Unexpected error for unpublished nights" >&2; cat "$workdir/gap.err" >&2; exit 1; }
echo "PASS stay with unpublished nights is rejected"

if as_user "$traveler_a" "select public.connectical_create_quote('$pousada', public.connectical_today() - 1, 1, 1, 600);" >/dev/null 2>&1; then
  echo "Quote for a past service date was not rejected" >&2
  exit 1
fi
if as_user '20000000-0000-4000-8000-000000000001' "select public.connectical_provider_publish_inventory('$pousada', public.connectical_today() - 1, 3);" >/dev/null 2>&1; then
  echo "Inventory for a past service date was not rejected" >&2
  exit 1
fi
echo "PASS past service dates are rejected for quotes and inventory"

docker exec "$container" psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres -c "
insert into public.connectical_offers (id, provider_id, category, title, base_price_cents, price_mode, published)
values ('52000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'barcos', 'Boat lab ticket', 15000, 'person', true);"
if as_user "$traveler_a" "select public.connectical_create_quote('52000000-0000-4000-8000-000000000001', current_date + 40, 2, 2, 600);" >/dev/null 2>&1; then
  echo "Multi-night quote for a per-person offer was not rejected" >&2
  exit 1
fi
echo "PASS non-night offers only accept a single service date"

for helper in "connectical_adjust_stay_inventory('$pousada', current_date + 42, 1, -1, 0)" \
  "connectical_expire_offer_holds('$pousada')" "connectical_lock_offer('$pousada')"; do
  if as_user "$traveler_a" "select public.$helper;" >/dev/null 2>&1; then
    echo "Internal helper is executable by authenticated users: $helper" >&2
    exit 1
  fi
done
echo "PASS internal inventory helpers are not executable by authenticated users"
if as_user '20000000-0000-4000-8000-000000000001' "select public.connectical_provider_upsert_offer(null,'pousadas',repeat('x',121),1000,'night',true);" >/dev/null 2>&1; then
  echo "Offer title longer than 120 characters was not rejected" >&2
  exit 1
fi
echo "PASS offer titles are limited to 120 characters"

docker exec "$container" psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "update public.connectical_providers set active = false where id = '40000000-0000-4000-8000-000000000001';"
if as_user '20000000-0000-4000-8000-000000000001' "select public.connectical_provider_publish_inventory('$pousada', current_date + 50, 2);" >/dev/null 2>&1; then
  echo "Paused provider could still publish inventory" >&2
  exit 1
fi
echo "PASS paused provider cannot publish inventory"
privileges=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres -c "
  select string_agg(p.proname || '=' || has_function_privilege('authenticated', p.oid, 'execute'), ',' order by p.proname)
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('connectical_adjust_stay_inventory', 'connectical_expire_offer_holds',
    'connectical_lock_offer', 'connectical_create_traveler_profile', 'connectical_create_quote');" | tail -1)
expected='connectical_adjust_stay_inventory=false,connectical_create_quote=true,connectical_create_traveler_profile=false,connectical_expire_offer_holds=false,connectical_lock_offer=false'
[ "$privileges" = "$expected" ] || { echo "Unexpected EXECUTE privileges: $privileges" >&2; exit 1; }
echo "PASS EXECUTE privileges match the provisioning checklist"
# Traveler B still holds the night at current_date + 42 from the multi-night checks.
if as_user "$traveler_a" "select public.connectical_system_expire_holds();" >/dev/null 2>&1; then
  echo "System hold sweep is executable by authenticated users" >&2
  exit 1
fi
docker exec "$container" psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "update public.connectical_reservations set hold_expires_at = now() - interval '1 second' where status = 'held' and offer_id = '$pousada' and service_date = current_date + 42;"
swept=$(docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres -c "select public.connectical_system_expire_holds();" | tail -1)
[ "$swept" -ge 1 ] || { echo "System sweep expired nothing: $swept" >&2; exit 1; }
null_actor=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select count(*) from public.connectical_reservation_events where event_type = 'hold_expired' and actor_user_id is null;" | tail -1)
[ "$null_actor" -ge 1 ] || { echo "System sweep did not log hold_expired events" >&2; exit 1; }
[ "$(stay_counters)" = '0/0,0/0,0/0' ] || { echo "System sweep left held units: $(stay_counters)" >&2; exit 1; }
echo "PASS system hold sweep releases inventory and is not executable by app users"

# Concurrency: parallel sessions race for the last unit. Each session sleeps until the
# same instant before calling the hold RPC, so the calls genuinely overlap.
race_offer='53000000-0000-4000-8000-000000000001'
docker exec -i "$container" psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres <<SQL
update public.connectical_providers set active = true where id = '40000000-0000-4000-8000-000000000001';
insert into auth.users (id) select ('11000000-0000-4000-8000-00000000000' || g)::uuid from generate_series(1, 8) g;
insert into public.connectical_offers (id, provider_id, category, title, base_price_cents, price_mode, published)
values ('$race_offer', '40000000-0000-4000-8000-000000000001', 'pousadas', 'Race lab room', 20000, 'night', true);
insert into public.connectical_inventory (offer_id, service_date, total_units)
select '$race_offer', current_date + d, 1 from generate_series(60, 62) d;
SQL
race_start=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select extract(epoch from clock_timestamp() + interval '4 seconds');" | tail -1)
race_pids=''
for g in 1 2 3 4 5 6 7 8; do
  racer="11000000-0000-4000-8000-00000000000$g"
  # Odd racers want nights 60-61, even racers 61-62: every pair overlaps on night 61.
  start_day=$((60 + (g + 1) % 2))
  race_quote=$(as_user "$racer" "select (public.connectical_create_quote('$race_offer', current_date + $start_day, 1, 2, 600)).id;")
  (
    if docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
      -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','$racer',false);" \
      -c "select pg_sleep(greatest(0, $race_start - extract(epoch from clock_timestamp())));" \
      -c "select 'started=' || extract(epoch from clock_timestamp());" \
      -c "select (public.connectical_create_reservation_hold('$race_quote', gen_random_uuid())).id;" >"$workdir/race-log.$g" 2>&1; then
      echo ok >"$workdir/race.$g"
    else
      echo fail >"$workdir/race.$g"
    fi
  ) &
  race_pids="$race_pids $!"
done
for pid in $race_pids; do wait "$pid"; done
race_spread=$(cat "$workdir"/race-log.* | sed -n 's/^started=//p' | sort -n | awk 'NR==1{min=$1} {max=$1} END{print (NR==8 && max-min < 1) ? "ok" : NR " " max-min}')
[ "$race_spread" = 'ok' ] || { echo "Racers did not overlap in time: $race_spread" >&2; exit 1; }
race_wins=$(cat "$workdir"/race.* | grep -c '^ok$' || true)
[ "$race_wins" = '1' ] || { echo "Expected exactly one concurrent hold to win, got $race_wins" >&2; exit 1; }
race_counters=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "
  select string_agg(held_units || '/' || sold_units, ',' order by service_date)
  from public.connectical_inventory where offer_id = '$race_offer';" | tail -1)
case "$race_counters" in
  '1/0,1/0,0/0'|'0/0,1/0,1/0') ;;
  *) echo "Concurrent holds left inconsistent counters: $race_counters" >&2; exit 1 ;;
esac
race_rows=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select count(*) from public.connectical_reservations where offer_id = '$race_offer';" | tail -1)
[ "$race_rows" = '1' ] || { echo "Concurrent holds created $race_rows reservations" >&2; exit 1; }
echo "PASS 8 concurrent overlapping holds produce exactly one reservation and no oversell"

# Double submit: the same quote and idempotency key sent twice at once returns one reservation.
dup_user='11000000-0000-4000-8000-000000000001'
docker exec "$container" psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres -c "
insert into public.connectical_inventory (offer_id, service_date, total_units)
select '$race_offer', current_date + d, 5 from generate_series(70, 71) d;"
dup_quote=$(as_user "$dup_user" "select (public.connectical_create_quote('$race_offer', current_date + 70, 1, 2, 600)).id;")
dup_key=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select gen_random_uuid();" | tail -1)
dup_start=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select extract(epoch from clock_timestamp() + interval '3 seconds');" | tail -1)
dup_pids=''
for n in 1 2 3; do
  (
    docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
      -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','$dup_user',false);" \
      -c "select pg_sleep(greatest(0, $dup_start - extract(epoch from clock_timestamp())));" \
      -c "select (public.connectical_create_reservation_hold('$dup_quote', '$dup_key')).id;" 2>/dev/null | tail -1 >"$workdir/dup.$n"
  ) &
  dup_pids="$dup_pids $!"
done
for pid in $dup_pids; do wait "$pid"; done
# Every one of the three calls must return the reservation: a failed call leaves its file empty.
dup_returned=$(cat "$workdir"/dup.* | grep -Ec '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' || true)
[ "$dup_returned" = '3' ] || { echo "Only $dup_returned of 3 duplicate submits returned the reservation" >&2; exit 1; }
dup_ids=$(sort -u "$workdir"/dup.* | grep -c . || true)
dup_rows=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select count(*) from public.connectical_reservations where quote_id = '$dup_quote';" | tail -1)
dup_held=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "
  select string_agg(held_units::text, ',' order by service_date) from public.connectical_inventory
  where offer_id = '$race_offer' and service_date >= current_date + 70;" | tail -1)
[ "$dup_ids" = '1' ] && [ "$dup_rows" = '1' ] && [ "$dup_held" = '1,1' ] || {
  echo "Double submit was not idempotent: ids=$dup_ids rows=$dup_rows held=$dup_held" >&2; exit 1; }
echo "PASS simultaneous double submit with one idempotency key holds inventory once"

# Refund ledger: admin-only, bounded by what was charged, idempotent, and a full refund
# requires cancelling first. No commercial policy is computed by the database.
admin_user='30000000-0000-4000-8000-000000000001'
refund_id=$(sort -u "$workdir"/dup.* | grep . | head -1)
refund_amount=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select amount_cents from public.connectical_reservations where id = '$refund_id';" | tail -1)
if as_user "$admin_user" "select public.connectical_admin_record_refund('$refund_id', 100, 'before payment', gen_random_uuid());" >/dev/null 2>&1; then
  echo "Refund before an approved payment was not rejected" >&2; exit 1
fi
as_user "$dup_user" "select (public.connectical_simulate_payment('$refund_id','approved','card','LAB-REFUND')).status;" >/dev/null
if as_user "$dup_user" "select public.connectical_admin_record_refund('$refund_id', 100, 'self refund', gen_random_uuid());" >/dev/null 2>&1; then
  echo "Traveler could record their own refund" >&2; exit 1
fi
if as_user '20000000-0000-4000-8000-000000000001' "select public.connectical_admin_record_refund('$refund_id', 100, 'provider refund', gen_random_uuid());" >/dev/null 2>&1; then
  echo "Provider could record a refund" >&2; exit 1
fi
if as_user "$traveler_a" "insert into public.connectical_refunds (reservation_id, idempotency_key, amount_cents, reason) values ('$refund_id', gen_random_uuid(), 1, 'direct');" >/dev/null 2>&1; then
  echo "Authenticated user could insert refunds directly" >&2; exit 1
fi
partial_key=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select gen_random_uuid();" | tail -1)
partial=$(as_user "$admin_user" "select r.status || '|' || r.refund_cents from public.connectical_admin_record_refund('$refund_id', 5000, 'Goodwill partial', '$partial_key') r;")
[ "$partial" = 'confirmed|5000' ] || { echo "Partial refund mismatch: $partial" >&2; exit 1; }
retry=$(as_user "$admin_user" "select r.refund_cents from public.connectical_admin_record_refund('$refund_id', 5000, 'Goodwill partial', '$partial_key') r;")
[ "$retry" = '5000' ] || { echo "Refund retry was not idempotent: $retry" >&2; exit 1; }
if as_user "$admin_user" "select public.connectical_admin_record_refund('$refund_id', 4000, 'Changed amount', '$partial_key');" >/dev/null 2>&1; then
  echo "Reused refund key with a different amount was not rejected" >&2; exit 1
fi
if as_user "$admin_user" "select public.connectical_admin_record_refund('$refund_id', 5000, 'Changed reason', '$partial_key');" >/dev/null 2>&1; then
  echo "Reused refund key with a different reason was not rejected" >&2; exit 1
fi
remaining=$((refund_amount - 5000))
if as_user "$admin_user" "select public.connectical_admin_record_refund('$refund_id', $remaining, 'Full while confirmed', gen_random_uuid());" >/dev/null 2>&1; then
  echo "Full refund of a confirmed reservation was not rejected" >&2; exit 1
fi
if as_user "$admin_user" "select public.connectical_admin_record_refund('$refund_id', $((remaining + 1)), 'Too much', gen_random_uuid());" >/dev/null 2>&1; then
  echo "Refund above the charged amount was not rejected" >&2; exit 1
fi
as_user "$dup_user" "select (public.connectical_cancel_reservation('$refund_id', 'Traveler cancelled')).status;" >/dev/null
full=$(as_user "$admin_user" "select r.status || '|' || r.refund_cents from public.connectical_admin_record_refund('$refund_id', $remaining, 'Remaining balance', gen_random_uuid()) r;")
[ "$full" = "refunded|$refund_amount" ] || { echo "Full refund after cancellation mismatch: $full" >&2; exit 1; }
if as_user "$admin_user" "select public.connectical_admin_record_refund('$refund_id', 1, 'After full refund', gen_random_uuid());" >/dev/null 2>&1; then
  echo "Refund after a full refund was not rejected" >&2; exit 1
fi
ledger=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "
  select count(*) || '|' || sum(amount_cents) from public.connectical_refunds where reservation_id = '$refund_id';" | tail -1)
[ "$ledger" = "2|$refund_amount" ] || { echo "Refund ledger mismatch: $ledger" >&2; exit 1; }
traveler_view=$(as_user "$dup_user" "select count(*) from public.connectical_refunds where reservation_id = '$refund_id';")
other_view=$(as_user "$traveler_b" "select count(*) from public.connectical_refunds where reservation_id = '$refund_id';")
[ "$traveler_view" = '2' ] && [ "$other_view" = '0' ] || {
  echo "Refund visibility mismatch: owner=$traveler_view other=$other_view" >&2; exit 1; }
refund_anon=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "
  select has_function_privilege('anon', 'public.connectical_admin_record_refund(uuid,integer,text,uuid)', 'execute')
    || '|' || has_table_privilege('authenticated', 'public.connectical_refunds', 'insert');" | tail -1)
[ "$refund_anon" = 'false|false' ] || { echo "Refund privileges too broad: $refund_anon" >&2; exit 1; }
echo "PASS admin refunds are bounded, idempotent, need cancellation for the full amount and are private"

# BRL rounding parity: __tests__/pricingParity.test.ts checks the app against the same fixture.
parity_cases=$(tr -d '\n' < "$PWD/__tests__/fixtures/quote-parity.json")
docker exec -i "$container" psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres -v cases="$parity_cases" <<'SQL'
create table public.lab_quote_parity as
  select row_number() over () as n, c.*
  from jsonb_to_recordset(:'cases'::jsonb) as c(
    "basePriceCents" integer, quantity integer, nights integer, "serviceFeeRateBps" integer,
    "commissionRateBps" integer, "subtotalCents" integer, "serviceFeeCents" integer,
    "travelerTotalCents" integer, "providerCommissionCents" integer);
insert into auth.users (id)
  select ('12000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid from public.lab_quote_parity;
insert into public.connectical_providers (id, owner_user_id, name, country_code, commission_rate_bps)
  select ('41000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
         ('12000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
         'Parity provider ' || n, 'BR', "commissionRateBps"
  from public.lab_quote_parity;
insert into public.connectical_offers (id, provider_id, category, title, base_price_cents, price_mode, published)
  select ('54000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
         ('41000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
         'pousadas', 'Parity offer ' || n, "basePriceCents", 'night', true
  from public.lab_quote_parity;
grant select on public.lab_quote_parity to authenticated;
SQL
# Run as the admin, who receives the commission that travelers do not.
parity=$(as_user "$admin_user" "
  select count(*) || '|' || coalesce(string_agg(c.n::text, ',') filter (where
    (q.subtotal_cents, q.service_fee_cents, q.traveler_total_cents, q.provider_commission_cents)
    is distinct from (c.\"subtotalCents\", c.\"serviceFeeCents\", c.\"travelerTotalCents\", c.\"providerCommissionCents\")), '')
  from public.lab_quote_parity c
  cross join lateral public.connectical_create_quote(
    ('54000000-0000-4000-8000-' || lpad(c.n::text, 12, '0'))::uuid, current_date + 35,
    c.quantity, c.nights, c.\"serviceFeeRateBps\") q;")
expected_parity="$(grep -c '"basePriceCents"' "$PWD/__tests__/fixtures/quote-parity.json")|"
[ "$parity" = "$expected_parity" ] || { echo "SQL quotes diverge from the parity fixture (count|mismatched cases): $parity" >&2; exit 1; }
echo "PASS SQL quotes match the shared BRL rounding fixture used by the app tests"

# Búzios calendar day: the app's fixed UTC-3 (buziosIsoDate) must agree with PostgreSQL tzdata.
date_cases=$(tr -d '\n' < "$PWD/__tests__/fixtures/buzios-dates.json")
date_sql="select count(*) || '|' || coalesce(string_agg(c.instant, ',') filter (
    where (c.instant::timestamptz at time zone 'America/Sao_Paulo')::date <> c.\"buziosDate\"::date), '')
  || '|' || (public.connectical_today() = (now() at time zone 'America/Sao_Paulo')::date)
  from jsonb_to_recordset(:'cases'::jsonb) as c(instant text, \"buziosDate\" text);"
date_mismatch=$(printf '%s\n' "$date_sql" | docker exec -i "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres -v cases="$date_cases" | tail -1)
expected_dates="$(grep -c '"instant"' "$PWD/__tests__/fixtures/buzios-dates.json")||true"
[ "$date_mismatch" = "$expected_dates" ] || { echo "Búzios date mismatch (count|instants|today): $date_mismatch" >&2; exit 1; }
echo "PASS app and PostgreSQL agree on the Búzios calendar day around midnight"

# Simulated payment outcomes: pending keeps the hold, a retry can approve or reject it, other
# travelers cannot pay it, and an elapsed hold cannot be paid.
pay_offer='55000000-0000-4000-8000-000000000001'
docker exec "$container" psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres -c "
insert into public.connectical_offers (id, provider_id, category, title, base_price_cents, price_mode, published)
values ('$pay_offer', '40000000-0000-4000-8000-000000000001', 'barcos', 'Payment lab boat', 9000, 'person', true);
insert into public.connectical_inventory (offer_id, service_date, total_units) values ('$pay_offer', current_date + 80, 3);"
pay_counters() {
  docker exec "$container" psql -qAt -U postgres -d postgres -c "select held_units || '/' || sold_units from public.connectical_inventory where offer_id = '$pay_offer';" | tail -1
}
pay_hold() {
  pay_quote=$(as_user "$traveler_a" "select (public.connectical_create_quote('$pay_offer', current_date + 80, 1, 1, 600)).id;")
  as_user "$traveler_a" "select (public.connectical_create_reservation_hold('$pay_quote', gen_random_uuid())).id;"
}
pending_id=$(pay_hold)
pending=$(as_user "$traveler_a" "select r.status || '|' || r.payment_status from public.connectical_simulate_payment('$pending_id','pending','pix','LAB-P') r;")
[ "$pending" = 'pending_payment|pending' ] && [ "$(pay_counters)" = '1/0' ] || { echo "Pending payment mismatch: $pending $(pay_counters)" >&2; exit 1; }
if as_user "$traveler_b" "select public.connectical_simulate_payment('$pending_id','approved','card','LAB-X');" >/dev/null 2>&1; then
  echo "Another traveler could pay the reservation" >&2; exit 1
fi
approved=$(as_user "$traveler_a" "select r.status from public.connectical_simulate_payment('$pending_id','approved','pix','LAB-P2') r;")
[ "$approved" = 'confirmed' ] && [ "$(pay_counters)" = '0/1' ] || { echo "Approve after pending mismatch: $approved $(pay_counters)" >&2; exit 1; }
rejected_id=$(pay_hold)
as_user "$traveler_a" "select public.connectical_simulate_payment('$rejected_id','pending','card','LAB-R');" >/dev/null
rejected=$(as_user "$traveler_a" "select r.status || '|' || r.payment_status from public.connectical_simulate_payment('$rejected_id','rejected','card','LAB-R2') r;")
[ "$rejected" = 'cancelled|rejected' ] && [ "$(pay_counters)" = '0/1' ] || { echo "Reject after pending mismatch: $rejected $(pay_counters)" >&2; exit 1; }
if as_user "$admin_user" "select public.connectical_admin_record_refund('$rejected_id', 100, 'Rejected payment', gen_random_uuid());" >/dev/null 2>&1; then
  echo "Refund of a rejected payment was not rejected" >&2; exit 1
fi
late_id=$(pay_hold)
docker exec "$container" psql -q -U postgres -d postgres -c "update public.connectical_reservations set hold_expires_at = now() - interval '1 second' where id = '$late_id';"
if as_user "$traveler_a" "select public.connectical_simulate_payment('$late_id','approved','card','LAB-L');" >/dev/null 2>&1; then
  echo "Elapsed hold could still be paid" >&2; exit 1
fi
if as_user "$traveler_a" "select public.connectical_simulate_payment('$late_id','refund_now','card','LAB-L');" >/dev/null 2>&1; then
  echo "Unknown payment outcome was accepted" >&2; exit 1
fi
echo "PASS simulated payment outcomes: pending, approve or reject after pending, ownership and expiry"

# Operations tools: atomic range publishing and admin pause/resume of a provider.
provider_user='20000000-0000-4000-8000-000000000001'
lab_provider='40000000-0000-4000-8000-000000000001'
range_offer='56000000-0000-4000-8000-000000000001'
docker exec "$container" psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres -c "
insert into public.connectical_offers (id, provider_id, category, title, base_price_cents, price_mode, published)
values ('$range_offer', '$lab_provider', 'pousadas', 'Range lab room', 25000, 'night', true);"
range_count=$(as_user "$provider_user" "select public.connectical_provider_publish_inventory_range('$range_offer', current_date + 90, 5, 2);")
range_rows=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select count(*) || '|' || min(total_units) || '|' || max(total_units) from public.connectical_inventory where offer_id = '$range_offer';" | tail -1)
[ "$range_count" = '5' ] && [ "$range_rows" = '5|2|2' ] || { echo "Range publish mismatch: $range_count $range_rows" >&2; exit 1; }
# The payment-lab boat has one unit sold at current_date + 80: a range lowering it to 0 must fail whole.
if as_user "$provider_user" "select public.connectical_provider_publish_inventory_range('$pay_offer', current_date + 78, 5, 0);" >/dev/null 2>&1; then
  echo "Range publish below committed units was not rejected" >&2; exit 1
fi
partial_rows=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select count(*) from public.connectical_inventory where offer_id = '$pay_offer' and service_date in (current_date + 78, current_date + 79);" | tail -1)
[ "$partial_rows" = '0' ] || { echo "Failed range publish left $partial_rows partial rows" >&2; exit 1; }
for bad in "'$range_offer', current_date + 90, 91, 1" "'$range_offer', current_date + 90, 0, 1" "'$range_offer', public.connectical_today() - 1, 3, 1"; do
  if as_user "$provider_user" "select public.connectical_provider_publish_inventory_range($bad);" >/dev/null 2>&1; then
    echo "Invalid range publish was accepted: $bad" >&2; exit 1
  fi
done
if as_user "$traveler_a" "select public.connectical_provider_publish_inventory_range('$range_offer', current_date + 90, 2, 9);" >/dev/null 2>&1; then
  echo "Traveler could publish a range" >&2; exit 1
fi
echo "PASS providers publish a date range atomically with the single-date rules"

for actor in "$traveler_a" "$provider_user"; do
  if as_user "$actor" "select public.connectical_admin_set_provider_active('$lab_provider', false);" >/dev/null 2>&1; then
    echo "Non-admin could pause a provider" >&2; exit 1
  fi
done
paused=$(as_user "$admin_user" "select (public.connectical_admin_set_provider_active('$lab_provider', false)).active;")
[ "$paused" = 'f' ] || { echo "Admin pause failed: $paused" >&2; exit 1; }
if as_user "$provider_user" "select public.connectical_provider_publish_inventory_range('$range_offer', current_date + 100, 2, 1);" >/dev/null 2>&1; then
  echo "Paused provider could publish a range" >&2; exit 1
fi
if as_user "$traveler_a" "select public.connectical_create_quote('$range_offer', current_date + 90, 1, 2, 600);" >/dev/null 2>&1; then
  echo "Traveler could quote a paused provider" >&2; exit 1
fi
if as_user "$admin_user" "select public.connectical_admin_set_provider_active(gen_random_uuid(), true);" >/dev/null 2>&1; then
  echo "Unknown provider was not rejected" >&2; exit 1
fi
resumed=$(as_user "$admin_user" "select (public.connectical_admin_set_provider_active('$lab_provider', true)).active;")
quote_ok=$(as_user "$traveler_a" "select (public.connectical_create_quote('$range_offer', current_date + 90, 1, 2, 600)).subtotal_cents;")
[ "$resumed" = 't' ] && [ "$quote_ok" = '50000' ] || { echo "Admin resume mismatch: $resumed $quote_ok" >&2; exit 1; }
echo "PASS only admins pause or resume providers, and pausing blocks quotes and publishing"

# Internal Auth ids: travelers and providers never read who acted, nor the provider the traveler's id.
leak_reservation=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "
  select id from public.connectical_reservations where provider_id = '$lab_provider' and status = 'confirmed' order by created_at limit 1;" | tail -1)
leak_traveler=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select traveler_user_id from public.connectical_reservations where id = '$leak_reservation';" | tail -1)
for probe in \
  "$leak_traveler|select actor_user_id from public.connectical_reservation_events limit 1" \
  "$provider_user|select actor_user_id from public.connectical_reservation_events limit 1" \
  "$provider_user|select traveler_user_id from public.connectical_reservations limit 1" \
  "$provider_user|select * from public.connectical_reservations limit 1" \
  "$leak_traveler|select actor_user_id from public.connectical_refunds limit 1" \
  "$leak_traveler|select idempotency_key from public.connectical_refunds limit 1" \
  "$admin_user|select actor_user_id from public.connectical_reservation_events limit 1"; do
  probe_user=${probe%%|*}; probe_sql=${probe#*|}
  if as_user "$probe_user" "$probe_sql" >/dev/null 2>&1; then
    echo "Internal id readable by $probe_user: $probe_sql" >&2; exit 1
  fi
done
owner_events=$(as_user "$leak_traveler" "select count(id) from public.connectical_reservation_events where reservation_id = '$leak_reservation';")
provider_events=$(as_user "$provider_user" "select count(id) from public.connectical_reservation_events where reservation_id = '$leak_reservation';")
stranger_events=$(as_user "$traveler_b" "select count(id) from public.connectical_reservation_events where reservation_id = '$leak_reservation';")
[ "$owner_events" -ge 2 ] && [ "$provider_events" = "$owner_events" ] && [ "$stranger_events" = '0' ] || {
  echo "Event visibility changed: owner=$owner_events provider=$provider_events stranger=$stranger_events" >&2; exit 1; }
audit_actors=$(as_user "$admin_user" "select count(*) filter (where actor_user_id is not null) from public.connectical_admin_list_reservation_events('$leak_reservation');")
[ "$audit_actors" -ge 1 ] || { echo "Admin audit lost the actor ids: $audit_actors" >&2; exit 1; }
for actor in "$leak_traveler" "$provider_user"; do
  if as_user "$actor" "select public.connectical_admin_list_reservation_events(null, 10);" >/dev/null 2>&1; then
    echo "Non-admin could read the audit with actor ids" >&2; exit 1
  fi
done
cancel_as_provider=$(as_user "$provider_user" "select coalesce(r.traveler_user_id::text, 'hidden') || '|' || coalesce(r.idempotency_key::text, 'hidden') || '|' || r.status from public.connectical_cancel_reservation('$leak_reservation', 'provider_cancelled') r;")
[ "$cancel_as_provider" = 'hidden|hidden|cancelled' ] || { echo "Provider cancel returned traveler ids: $cancel_as_provider" >&2; exit 1; }
echo "PASS internal Auth ids stay out of traveler and provider reads; admins audit them through an RPC"

# Edge cases: several rooms, cancel racing a new hold, rolled-back transactions, expiry mid-flow,
# and a stay across New Year.
racer() { printf '11000000-0000-4000-8000-00000000000%s' "$1"; }
sync_hold() {
  # $1 user, $2 quote, $3 start epoch, $4 output file
  docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
    -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','$1',false);" \
    -c "select pg_sleep(greatest(0, $3 - extract(epoch from clock_timestamp())));" \
    -c "select (public.connectical_create_reservation_hold('$2', gen_random_uuid())).id;" >"$4" 2>&1 && echo ok >>"$4" || echo fail >>"$4"
}
multi_offer='57000000-0000-4000-8000-000000000001'
docker exec "$container" psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres -c "
insert into public.connectical_offers (id, provider_id, category, title, base_price_cents, price_mode, published)
values ('$multi_offer', '$lab_provider', 'pousadas', 'Three rooms lab', 18000, 'night', true);
insert into public.connectical_inventory (offer_id, service_date, total_units) values ('$multi_offer', current_date + 120, 3);"
multi_start=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select extract(epoch from clock_timestamp() + interval '4 seconds');" | tail -1)
multi_pids=''
for g in 1 2 3 4; do
  multi_quote=$(as_user "$(racer $g)" "select (public.connectical_create_quote('$multi_offer', current_date + 120, 2, 1, 600)).id;")
  sync_hold "$(racer $g)" "$multi_quote" "$multi_start" "$workdir/multi.$g" &
  multi_pids="$multi_pids $!"
done
for pid in $multi_pids; do wait "$pid"; done
multi_wins=$(tail -qn1 "$workdir"/multi.* | grep -c '^ok$' || true)
[ "$multi_wins" = '1' ] || { echo "Two-room requests on three rooms: expected 1 winner, got $multi_wins" >&2; exit 1; }
single_quote=$(as_user "$(racer 5)" "select (public.connectical_create_quote('$multi_offer', current_date + 120, 1, 1, 600)).id;")
as_user "$(racer 5)" "select (public.connectical_create_reservation_hold('$single_quote', gen_random_uuid())).id;" >/dev/null
multi_counters=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select held_units || '/' || total_units from public.connectical_inventory where offer_id = '$multi_offer';" | tail -1)
[ "$multi_counters" = '3/3' ] || { echo "Multi-room counters mismatch: $multi_counters" >&2; exit 1; }
echo "PASS concurrent multi-room requests never exceed capacity and the remaining room is still bookable"

edge_offer='58000000-0000-4000-8000-000000000001'
docker exec "$container" psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres -c "
insert into public.connectical_offers (id, provider_id, category, title, base_price_cents, price_mode, published)
values ('$edge_offer', '$lab_provider', 'pousadas', 'Edge lab room', 21000, 'night', true);
insert into public.connectical_inventory (offer_id, service_date, total_units) values ('$edge_offer', current_date + 130, 1);"
first_quote=$(as_user "$(racer 1)" "select (public.connectical_create_quote('$edge_offer', current_date + 130, 1, 1, 600)).id;")
first_id=$(as_user "$(racer 1)" "select (public.connectical_create_reservation_hold('$first_quote', gen_random_uuid())).id;")
as_user "$(racer 1)" "select public.connectical_simulate_payment('$first_id','approved','card','LAB-EDGE');" >/dev/null
second_quote=$(as_user "$(racer 2)" "select (public.connectical_create_quote('$edge_offer', current_date + 130, 1, 1, 600)).id;")
edge_start=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select extract(epoch from clock_timestamp() + interval '3 seconds');" | tail -1)
(
  docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
    -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','$(racer 1)',false);" \
    -c "select pg_sleep(greatest(0, $edge_start - extract(epoch from clock_timestamp())));" \
    -c "select (public.connectical_cancel_reservation('$first_id', 'traveler_request')).status;" >"$workdir/edge.cancel" 2>&1
) &
cancel_pid=$!
sync_hold "$(racer 2)" "$second_quote" "$edge_start" "$workdir/edge.hold" &
hold_pid=$!
wait "$cancel_pid"; wait "$hold_pid"
grep -q '^cancelled$' "$workdir/edge.cancel" || { echo "Cancel racing a hold did not cancel" >&2; cat "$workdir/edge.cancel" >&2; exit 1; }
edge_counters=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select held_units || '/' || sold_units from public.connectical_inventory where offer_id = '$edge_offer';" | tail -1)
case "$(tail -n1 "$workdir/edge.hold")|$edge_counters" in
  'ok|1/0'|'fail|0/0') ;;
  *) echo "Cancel racing a hold left inconsistent state: $(tail -n1 "$workdir/edge.hold") $edge_counters" >&2; exit 1 ;;
esac
echo "PASS a cancellation racing a new hold leaves the room either freed or re-held, never both"

docker exec "$container" psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres -c "
insert into public.connectical_inventory (offer_id, service_date, total_units) values ('$edge_offer', current_date + 131, 1);"
rollback_quote=$(as_user "$(racer 3)" "select (public.connectical_create_quote('$edge_offer', current_date + 131, 1, 1, 600)).id;")
docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','$(racer 3)',false);" \
  -c "begin; select (public.connectical_create_reservation_hold('$rollback_quote', gen_random_uuid())).id; rollback;" >/dev/null
rollback_state=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "
  select (select count(*) from public.connectical_reservations where quote_id = '$rollback_quote') || '|' ||
         (select held_units from public.connectical_inventory where offer_id = '$edge_offer' and service_date = current_date + 131);" | tail -1)
[ "$rollback_state" = '0|0' ] || { echo "Rolled-back hold left residue: $rollback_state" >&2; exit 1; }
retry_after_rollback=$(as_user "$(racer 3)" "select (public.connectical_create_reservation_hold('$rollback_quote', gen_random_uuid())).status;")
[ "$retry_after_rollback" = 'held' ] || { echo "Quote unusable after a rolled-back hold: $retry_after_rollback" >&2; exit 1; }
echo "PASS an interrupted transaction leaves no reservation or held unit and the quote stays usable"

docker exec "$container" psql -q -U postgres -d postgres -c "update public.connectical_reservations set hold_expires_at = now() - interval '1 second' where quote_id = '$rollback_quote';"
late_quote=$(as_user "$(racer 4)" "select (public.connectical_create_quote('$edge_offer', current_date + 131, 1, 1, 600)).id;")
late_hold=$(as_user "$(racer 4)" "select (public.connectical_create_reservation_hold('$late_quote', gen_random_uuid())).status;")
expired_state=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select status from public.connectical_reservations where quote_id = '$rollback_quote';" | tail -1)
[ "$late_hold" = 'held' ] && [ "$expired_state" = 'expired' ] || { echo "Elapsed hold blocked the last room: $late_hold $expired_state" >&2; exit 1; }
echo "PASS a hold that elapses mid-flow releases the last room to the next traveler"

ny_offer='59000000-0000-4000-8000-000000000001'
docker exec "$container" psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres -c "
insert into public.connectical_offers (id, provider_id, category, title, base_price_cents, price_mode, published)
values ('$ny_offer', '$lab_provider', 'pousadas', 'New Year lab room', 50000, 'night', true);"
ny_from="make_date(extract(year from current_date)::int + 1, 12, 30)"
as_user "$provider_user" "select public.connectical_provider_publish_inventory_range('$ny_offer', $ny_from, 4, 1);" >/dev/null
ny_quote=$(as_user "$(racer 5)" "select (public.connectical_create_quote('$ny_offer', $ny_from, 1, 4, 600)).id;")
ny_hold=$(as_user "$(racer 5)" "select r.status || '|' || r.nights || '|' || r.amount_cents from public.connectical_create_reservation_hold('$ny_quote', gen_random_uuid()) r;")
ny_dates=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select string_agg(to_char(service_date, 'MM-DD') || ':' || held_units, ',' order by service_date) from public.connectical_inventory where offer_id = '$ny_offer';" | tail -1)
[ "$ny_hold" = 'held|4|212000' ] && [ "$ny_dates" = '12-30:1,12-31:1,01-01:1,01-02:1' ] || { echo "New Year stay mismatch: $ny_hold $ny_dates" >&2; exit 1; }
ny_overlap=$(as_user "$(racer 6)" "select (public.connectical_create_quote('$ny_offer', $ny_from + 2, 1, 1, 600)).id;")
if as_user "$(racer 6)" "select public.connectical_create_reservation_hold('$ny_overlap', gen_random_uuid());" >/dev/null 2>&1; then
  echo "New Year's Day was double booked" >&2; exit 1
fi
echo "PASS a four-night stay across New Year holds each night and blocks overlaps"

reconcile=$(docker exec -i "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres < "$PWD/supabase/checks/reconcile_inventory.sql")
[ -z "$reconcile" ] || { echo "Inventory does not reconcile with reservations:" >&2; echo "$reconcile" >&2; exit 1; }
echo "PASS every inventory counter reconciles with the reservations covering that night"

# Scheduled sweep: overlap guard, per-offer failure isolation, recovery, health and privileges.
sweep_offer_ok='5a000000-0000-4000-8000-000000000001'
sweep_offer_bad='5a000000-0000-4000-8000-000000000002'
docker exec "$container" psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres -c "
insert into public.connectical_offers (id, provider_id, category, title, base_price_cents, price_mode, published) values
  ('$sweep_offer_ok', '$lab_provider', 'barcos', 'Sweep ok boat', 9000, 'person', true),
  ('$sweep_offer_bad', '$lab_provider', 'barcos', 'Sweep drift boat', 9000, 'person', true);
insert into public.connectical_inventory (offer_id, service_date, total_units) values
  ('$sweep_offer_ok', current_date + 140, 2), ('$sweep_offer_bad', current_date + 140, 2);"
for sweep_offer in "$sweep_offer_ok" "$sweep_offer_bad"; do
  sweep_quote=$(as_user "$(racer 7)" "select (public.connectical_create_quote('$sweep_offer', current_date + 140, 1, 1, 600)).id;")
  as_user "$(racer 7)" "select public.connectical_create_reservation_hold('$sweep_quote', gen_random_uuid());" >/dev/null
done
docker exec "$container" psql -q -U postgres -d postgres -c "
update public.connectical_reservations set hold_expires_at = now() - interval '1 second'
  where offer_id in ('$sweep_offer_ok', '$sweep_offer_bad');
update public.connectical_inventory set held_units = 0 where offer_id = '$sweep_offer_bad';"
for actor in "$traveler_a" "$admin_user"; do
  if as_user "$actor" "select public.connectical_system_run_hold_sweep();" >/dev/null 2>&1; then
    echo "App role could run the scheduled sweep" >&2; exit 1
  fi
done
# Hold the sweep lock in one session while a second run starts: the second must skip.
(
  docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
    -c "begin; select pg_advisory_xact_lock(hashtextextended('connectical-hold-sweep', 0)); select pg_sleep(3); commit;" >/dev/null
) &
lock_pid=$!
sleep 1
skipped=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select (public.connectical_system_run_hold_sweep()).status;" | tail -1)
wait "$lock_pid"
[ "$skipped" = 'skipped' ] || { echo "Overlapping sweep did not skip: $skipped" >&2; exit 1; }
partial=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "
  select r.status || '|' || (r.expired_count >= 1) || '|' || jsonb_array_length(r.failed_offers) || '|' || (r.failed_offers->0->>'offer_id')
  from public.connectical_system_run_hold_sweep() r;" | tail -1)
# Earlier checks left other elapsed holds behind, so only "at least one expired" is asserted here.
[ "$partial" = "partial|true|1|$sweep_offer_bad" ] || { echo "Sweep did not isolate the failing offer: $partial" >&2; exit 1; }
ok_state=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "
  select (select status from public.connectical_reservations where offer_id = '$sweep_offer_ok') || '|' ||
         (select held_units from public.connectical_inventory where offer_id = '$sweep_offer_ok');" | tail -1)
[ "$ok_state" = 'expired|0' ] || { echo "Healthy offer was not swept: $ok_state" >&2; exit 1; }
stale_health=$(as_user "$admin_user" "select h.last_status || '|' || h.overdue_holds || '|' || h.partial_runs_last_hour from public.connectical_admin_sweep_health() h;")
[ "$stale_health" = 'partial|1|1' ] || { echo "Sweep health did not report the partial run: $stale_health" >&2; exit 1; }
# Recovery: fix the drift and the next run succeeds and releases the remaining hold.
docker exec "$container" psql -q -U postgres -d postgres -c "update public.connectical_inventory set held_units = 1 where offer_id = '$sweep_offer_bad';"
recovered=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select r.status || '|' || r.expired_count from public.connectical_system_run_hold_sweep() r;" | tail -1)
healthy=$(as_user "$admin_user" "select h.last_status || '|' || h.overdue_holds || '|' || h.stale from public.connectical_admin_sweep_health() h;")
[ "$recovered" = 'succeeded|1' ] && [ "$healthy" = 'succeeded|0|false' ] || { echo "Sweep recovery mismatch: $recovered $healthy" >&2; exit 1; }
idle=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select r.status || '|' || r.expired_count from public.connectical_system_run_hold_sweep() r;" | tail -1)
[ "$idle" = 'succeeded|0' ] || { echo "Idle sweep mismatch: $idle" >&2; exit 1; }
if as_user "$traveler_a" "select public.connectical_admin_sweep_health();" >/dev/null 2>&1; then
  echo "Traveler could read sweep health" >&2; exit 1
fi
if as_user "$admin_user" "select count(*) from public.connectical_sweep_runs;" >/dev/null 2>&1; then
  echo "Sweep run log is readable through the API" >&2; exit 1
fi
sweep_reconcile=$(docker exec -i "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres < "$PWD/supabase/checks/reconcile_inventory.sql")
[ -z "$sweep_reconcile" ] || { echo "Inventory does not reconcile after sweeps: $sweep_reconcile" >&2; exit 1; }
echo "PASS scheduled sweep skips overlaps, isolates failing offers, recovers and reports health to admins only"

# Retention of the sweep log: idle runs after 30 days, productive or partial runs after 180 days.
docker exec "$container" psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres -c "
insert into public.connectical_sweep_runs (started_at, finished_at, status, expired_count) values
  (now() - interval '31 days', now() - interval '31 days', 'succeeded', 0),
  (now() - interval '31 days', now() - interval '31 days', 'skipped', 0),
  (now() - interval '29 days', now() - interval '29 days', 'succeeded', 0),
  (now() - interval '90 days', now() - interval '90 days', 'succeeded', 3),
  (now() - interval '90 days', now() - interval '90 days', 'partial', 0),
  (now() - interval '181 days', now() - interval '181 days', 'partial', 2);"
retention_run=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select r.status from public.connectical_system_run_hold_sweep() r;" | tail -1)
kept=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "
  select string_agg(extract(day from now() - started_at)::int || ':' || status || ':' || expired_count, ',' order by started_at)
  from public.connectical_sweep_runs where started_at < now() - interval '1 day';" | tail -1)
[ "$retention_run" = 'succeeded' ] && [ "$kept" = '90:succeeded:3,90:partial:0,29:succeeded:0' ] || {
  echo "Sweep log retention mismatch: $retention_run $kept" >&2; exit 1; }
if as_user "$admin_user" "select public.connectical_prune_sweep_runs();" >/dev/null 2>&1; then
  echo "App role could prune the sweep log" >&2; exit 1
fi
echo "PASS sweep log keeps idle runs 30 days and productive or partial runs 180 days, pruned by the sweep itself"

# Commercial terms: experiences category, admin-only product commission, frozen quotes, B2B privacy.
vip_offer=$(as_user "$provider_user" "select (public.connectical_provider_upsert_offer(null, 'experiencias', 'Private lab tour', 50000, 'group', true)).id;")
as_user "$provider_user" "select public.connectical_provider_publish_inventory('$vip_offer', current_date + 150, 2);" >/dev/null
base_quote=$(as_user "$traveler_a" "select q.id || '|' || coalesce(q.provider_commission_rate_bps::text, 'hidden') || '|' || coalesce(q.provider_commission_cents::text, 'hidden') from public.connectical_create_quote('$vip_offer', current_date + 150, 1, 1, 600) q;")
[ "${base_quote#*|}" = 'hidden|hidden' ] || { echo "Traveler received the commission in a quote: $base_quote" >&2; exit 1; }
stored_quote() { docker exec "$container" psql -qAt -U postgres -d postgres -c "select provider_commission_rate_bps || '|' || provider_commission_cents from public.connectical_quotes where id = '$1';" | tail -1; }
[ "$(stored_quote "${base_quote%%|*}")" = '1000|5000' ] || { echo "Experience quote did not use the provider rate: $(stored_quote "${base_quote%%|*}")" >&2; exit 1; }
for actor in "$traveler_a" "$provider_user"; do
  if as_user "$actor" "select public.connectical_admin_set_offer_commission('$vip_offer', 0);" >/dev/null 2>&1; then
    echo "Non-admin could set a product commission" >&2; exit 1
  fi
  if as_user "$actor" "select public.connectical_admin_set_provider_commission('$lab_provider', 0);" >/dev/null 2>&1; then
    echo "Non-admin could set a provider commission" >&2; exit 1
  fi
  if as_user "$actor" "select commission_rate_bps from public.connectical_offers limit 1;" >/dev/null 2>&1; then
    echo "Product commission readable by $actor" >&2; exit 1
  fi
done
for bad in 10001 -1; do
  if as_user "$admin_user" "select public.connectical_admin_set_offer_commission('$vip_offer', $bad);" >/dev/null 2>&1; then
    echo "Invalid commission rate accepted: $bad" >&2; exit 1
  fi
done
as_user "$admin_user" "select public.connectical_admin_set_offer_commission('$vip_offer', 2000);" >/dev/null
vip_quote_id=$(as_user "$traveler_a" "select (public.connectical_create_quote('$vip_offer', current_date + 150, 1, 1, 600)).id;")
vip_quote=$(stored_quote "$vip_quote_id")
frozen=$(stored_quote "${base_quote%%|*}")
[ "$vip_quote" = '2000|10000' ] && [ "$frozen" = '1000|5000' ] || { echo "Product commission not applied or earlier quote changed: $vip_quote $frozen" >&2; exit 1; }
provider_view_rate=$(as_user "$provider_user" "select coalesce((public.connectical_provider_upsert_offer('$vip_offer', 'experiencias', 'Private lab tour', 50000, 'group', true)).commission_rate_bps::text, 'hidden');")
[ "$provider_view_rate" = 'hidden' ] || { echo "Provider received the product commission: $provider_view_rate" >&2; exit 1; }
terms=$(as_user "$admin_user" "select t.effective_rate_bps || '|' || t.reference_status || '|' || t.outside_reference from public.connectical_admin_list_commission_terms() t where t.offer_id = '$vip_offer';")
[ "$terms" = '2000|reference|false' ] || { echo "Commission terms mismatch: $terms" >&2; exit 1; }
as_user "$admin_user" "select public.connectical_admin_set_offer_commission('$vip_offer', null);" >/dev/null
outside=$(as_user "$admin_user" "select t.effective_rate_bps || '|' || t.outside_reference from public.connectical_admin_list_commission_terms() t where t.offer_id = '$vip_offer';")
[ "$outside" = '1000|true' ] || { echo "Out-of-reference rate not flagged: $outside" >&2; exit 1; }
provider_rate=$(as_user "$admin_user" "select (public.connectical_admin_set_provider_commission('$lab_provider', 1200)).commission_rate_bps;")
as_user "$admin_user" "select public.connectical_admin_set_provider_commission('$lab_provider', 1000);" >/dev/null
[ "$provider_rate" = '1200' ] || { echo "Admin could not set the provider rate: $provider_rate" >&2; exit 1; }
if as_user "$admin_user" "select count(*) from public.connectical_commission_references;" >/dev/null 2>&1; then
  echo "Commission references readable through the API" >&2; exit 1
fi
echo "PASS experiences category, admin-only product commissions frozen per quote and never returned to travelers"

# Gateway webhooks: idempotent ingestion, exact BRL amount, no double confirmation, late payments.
pg_offer='5b000000-0000-4000-8000-000000000001'
docker exec "$container" psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres -c "
insert into public.connectical_offers (id, provider_id, category, title, base_price_cents, price_mode, published)
values ('$pg_offer', '$lab_provider', 'noche', 'Webhook lab club', 12000, 'ticket', true);
insert into public.connectical_inventory (offer_id, service_date, total_units) values ('$pg_offer', current_date + 160, 5);"
webhook_hold() {
  wq=$(as_user "$(racer 8)" "select (public.connectical_create_quote('$pg_offer', current_date + 160, 1, 1, 600)).id;")
  as_user "$(racer 8)" "select r.id || '|' || r.amount_cents from public.connectical_create_reservation_hold('$wq', gen_random_uuid()) r;"
}
ingest() {
  docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres -c "
    select e.outcome || '|' || e.needs_review from public.connectical_system_ingest_payment_event($1) e;" | tail -1
}
pg_counters() { docker exec "$container" psql -qAt -U postgres -d postgres -c "select held_units || '/' || sold_units from public.connectical_inventory where offer_id = '$pg_offer';" | tail -1; }
if as_user "$admin_user" "select public.connectical_system_ingest_payment_event('lab', 'x', gen_random_uuid(), 'payment_approved', 1, 'BRL');" >/dev/null 2>&1; then
  echo "App role could ingest gateway events" >&2; exit 1
fi
w1=$(webhook_hold); w1_id=${w1%%|*}; w1_amount=${w1#*|}
[ "$(ingest "'lab', 'evt-1', '$w1_id', 'payment_approved', $w1_amount, 'BRL', 'pix', 'LAB-W1'")" = 'applied_confirmed|false' ] || { echo "Matching webhook was not applied" >&2; exit 1; }
[ "$(ingest "'lab', 'evt-1', '$w1_id', 'payment_approved', $w1_amount, 'BRL', 'pix', 'LAB-W1'")" = 'applied_confirmed|false' ] || { echo "Webhook retry changed the outcome" >&2; exit 1; }
[ "$(pg_counters)" = '0/1' ] || { echo "Webhook retry touched inventory twice: $(pg_counters)" >&2; exit 1; }
[ "$(ingest "'lab', 'evt-2', '$w1_id', 'payment_approved', $w1_amount, 'BRL', 'card', 'LAB-W1B'")" = 'possible_double_charge|true' ] || { echo "Second charge was not flagged" >&2; exit 1; }
w2=$(webhook_hold); w2_id=${w2%%|*}; w2_amount=${w2#*|}
[ "$(ingest "'lab', 'evt-3', '$w2_id', 'payment_approved', $((w2_amount - 1)), 'BRL'")" = 'amount_mismatch|true' ] || { echo "Amount mismatch was applied" >&2; exit 1; }
[ "$(ingest "'lab', 'evt-4', '$w2_id', 'payment_approved', $w2_amount, 'USD'")" = 'currency_mismatch|true' ] || { echo "Non-BRL event was applied" >&2; exit 1; }
[ "$(ingest "'lab', 'evt-5', '$w2_id', 'payment_pending', 0, 'BRL', 'pix'")" = 'applied_pending|false' ] || { echo "Pending webhook not applied" >&2; exit 1; }
[ "$(ingest "'lab', 'evt-6', '$w2_id', 'payment_rejected', 0, 'BRL', 'pix'")" = 'applied_rejected|false' ] || { echo "Rejected webhook not applied" >&2; exit 1; }
w3=$(webhook_hold); w3_id=${w3%%|*}; w3_amount=${w3#*|}
docker exec "$container" psql -q -U postgres -d postgres -c "update public.connectical_reservations set hold_expires_at = now() - interval '1 second' where id = '$w3_id';"
[ "$(ingest "'lab', 'evt-7', '$w3_id', 'payment_approved', $w3_amount, 'BRL'")" = 'paid_without_reservation|true' ] || { echo "Late payment revived an elapsed hold" >&2; exit 1; }
[ "$(ingest "'lab', 'evt-8', gen_random_uuid(), 'payment_approved', 100, 'BRL'")" = 'unknown_reservation|true' ] || { echo "Unknown reservation event not flagged" >&2; exit 1; }
w4=$(webhook_hold); w4_id=${w4%%|*}; w4_amount=${w4#*|}
wh_start=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select extract(epoch from clock_timestamp() + interval '3 seconds');" | tail -1)
wh_pids=''
for n in 1 2 3; do
  (
    docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
      -c "select pg_sleep(greatest(0, $wh_start - extract(epoch from clock_timestamp())));" \
      -c "select (public.connectical_system_ingest_payment_event('lab', 'evt-race', '$w4_id', 'payment_approved', $w4_amount, 'BRL')).outcome;" 2>&1 | tail -1 >"$workdir/wh.$n"
  ) &
  wh_pids="$wh_pids $!"
done
for pid in $wh_pids; do wait "$pid"; done
wh_outcomes=$(sort -u "$workdir"/wh.* | tr '\n' ' ')
wh_rows=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select count(*) from public.connectical_payment_events where event_id = 'evt-race';" | tail -1)
[ "$wh_outcomes" = 'applied_confirmed ' ] && [ "$wh_rows" = '1' ] || { echo "Concurrent webhook retries: outcomes=$wh_outcomes rows=$wh_rows" >&2; exit 1; }
reviews=$(as_user "$admin_user" "select string_agg(outcome, ',' order by id) from public.connectical_admin_list_payment_reviews() where gateway = 'lab';")
[ "$reviews" = 'possible_double_charge,amount_mismatch,currency_mismatch,paid_without_reservation,unknown_reservation' ] || { echo "Admin review list mismatch: $reviews" >&2; exit 1; }
if as_user "$traveler_a" "select public.connectical_admin_list_payment_reviews();" >/dev/null 2>&1; then
  echo "Traveler could list payment reviews" >&2; exit 1
fi
wh_reconcile=$(docker exec -i "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres < "$PWD/supabase/checks/reconcile_inventory.sql")
[ -z "$wh_reconcile" ] || { echo "Inventory does not reconcile after webhooks: $wh_reconcile" >&2; exit 1; }
echo "PASS gateway events apply once, need the exact BRL amount, flag double charges and late payments"

# Offer details and per-booking quantity limits.
boat_offer=$(as_user "$provider_user" "select (public.connectical_provider_upsert_offer(null, 'barcos', 'Details lab schooner', 9000, 'person', true)).id;")
as_user "$provider_user" "select public.connectical_provider_publish_inventory('$boat_offer', current_date + 170, 40);" >/dev/null
for actor in "$traveler_a" "$(racer 1)"; do
  if as_user "$actor" "select public.connectical_provider_set_offer_details('$boat_offer', 'x', '', '', '', 1, null);" >/dev/null 2>&1; then
    echo "Non-owner could edit offer details" >&2; exit 1
  fi
done
for bad in "repeat('x', 2001), '', '', '', 1, null" "'ok', '', '', '', 5, 2" "'ok', '', '', '', 0, null" "'ok', repeat('x', 161), '', '', 1, null"; do
  if as_user "$provider_user" "select public.connectical_provider_set_offer_details('$boat_offer', $bad);" >/dev/null 2>&1; then
    echo "Invalid offer details accepted: $bad" >&2; exit 1
  fi
done
as_user "$provider_user" "select public.connectical_provider_set_offer_details('$boat_offer', '  Passeio de escuna de 4 horas.  ', 'Praia dos Ossos', 'Cais da Praia dos Ossos', 'Saída 10:00', 2, 12);" >/dev/null
details=$(as_user "$traveler_a" "select description || '|' || location || '|' || meeting_point || '|' || schedule || '|' || min_quantity || '|' || max_quantity from public.connectical_offers where id = '$boat_offer';")
[ "$details" = 'Passeio de escuna de 4 horas.|Praia dos Ossos|Cais da Praia dos Ossos|Saída 10:00|2|12' ] || { echo "Offer details mismatch: $details" >&2; exit 1; }
for qty in 1 13; do
  if as_user "$traveler_a" "select public.connectical_create_quote('$boat_offer', current_date + 170, $qty, 1, 600);" >/dev/null 2>&1; then
    echo "Quantity $qty outside 2-12 was accepted" >&2; exit 1
  fi
done
in_range=$(as_user "$traveler_a" "select (public.connectical_create_quote('$boat_offer', current_date + 170, 12, 1, 600)).subtotal_cents;")
[ "$in_range" = '108000' ] || { echo "Quantity at the limit mismatch: $in_range" >&2; exit 1; }
echo "PASS providers describe their offers and quotes respect per-booking quantity limits"

# Traveler privacy and server-side payment switch (migration 202611140010).
priv_offer='5c000000-0000-4000-8000-000000000001'
docker exec "$container" psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres -c "
insert into public.connectical_offers (id, provider_id, category, title, base_price_cents, price_mode, published)
values ('$priv_offer', '$lab_provider', 'barcos', 'Privacy lab boat', 10000, 'person', true);
insert into public.connectical_inventory (offer_id, service_date, total_units) values ('$priv_offer', current_date + 180, 9);"
priv_quote=$(as_user "$traveler_a" "select (public.connectical_create_quote('$priv_offer', current_date + 180, 1, 1, 600)).id;")
priv_hold=$(as_user "$traveler_a" "select r.id || '|' || coalesce(r.provider_commission_cents::text, 'hidden') from public.connectical_create_reservation_hold('$priv_quote', gen_random_uuid()) r;")
priv_id=${priv_hold%%|*}
[ "${priv_hold#*|}" = 'hidden' ] || { echo "Hold returned the commission to the traveler: $priv_hold" >&2; exit 1; }
for probe in \
  "$provider_user|select traveler_user_id from public.connectical_quotes limit 1" \
  "$provider_user|select provider_commission_cents from public.connectical_quotes limit 1" \
  "$traveler_a|select provider_commission_cents from public.connectical_reservations limit 1" \
  "$traveler_a|select * from public.connectical_quotes limit 1" \
  "$admin_user|select value from public.connectical_settings limit 1"; do
  probe_user=${probe%%|*}; probe_sql=${probe#*|}
  if as_user "$probe_user" "$probe_sql" >/dev/null 2>&1; then
    echo "Readable but should not be, as $probe_user: $probe_sql" >&2; exit 1
  fi
done
seen_by() { as_user "$1" "select coalesce(provider_commission_cents::text, 'hidden') || '|' || coalesce(traveler_user_id::text, 'hidden') from public.connectical_list_reservations() where id = '$priv_id';"; }
[ "$(seen_by "$traveler_a")" = "hidden|$traveler_a" ] || { echo "Traveler view of own reservation: $(seen_by "$traveler_a")" >&2; exit 1; }
[ "$(seen_by "$provider_user")" = '1000|hidden' ] || { echo "Provider view of reservation: $(seen_by "$provider_user")" >&2; exit 1; }
[ "$(seen_by "$admin_user")" = "1000|$traveler_a" ] || { echo "Admin view of reservation: $(seen_by "$admin_user")" >&2; exit 1; }
other_count=$(as_user "$traveler_b" "select count(*) from public.connectical_list_reservations() where id = '$priv_id';")
[ "$other_count" = '0' ] || { echo "Other traveler sees the reservation: $other_count" >&2; exit 1; }
docker exec "$container" psql -q -U postgres -d postgres -c "update public.connectical_settings set value = 'false' where key = 'simulated_payments_enabled';"
if as_user "$traveler_a" "select public.connectical_simulate_payment('$priv_id','approved','card','LAB-OFF');" >/dev/null 2>&1; then
  echo "Simulated payment ran with the switch off" >&2; exit 1
fi
docker exec "$container" psql -q -U postgres -d postgres -c "delete from public.connectical_settings where key = 'simulated_payments_enabled';"
if as_user "$traveler_a" "select public.connectical_simulate_payment('$priv_id','approved','card','LAB-OFF');" >/dev/null 2>&1; then
  echo "Simulated payment ran with the switch missing" >&2; exit 1
fi
docker exec "$container" psql -q -U postgres -d postgres -c "insert into public.connectical_settings (key, value) values ('simulated_payments_enabled', 'true');"
# Con el interruptor encendido, sin marca de entorno (o marcada como producción) la base es producción: rechazo.
for env_sql in "delete from public.connectical_settings where key = 'environment';" \
               "insert into public.connectical_settings (key, value) values ('environment', '\"production\"');" \
               "update public.connectical_settings set value = '\"LAB\"' where key = 'environment';"; do
  docker exec "$container" psql -q -U postgres -d postgres -c "$env_sql" >/dev/null
  if as_user "$traveler_a" "select public.connectical_simulate_payment('$priv_id','approved','card','LAB-PROD');" >/dev/null 2>&1; then
    echo "Simulated payment ran without a lab/staging environment marker ($env_sql)" >&2; exit 1
  fi
  [ "$(as_user "$traveler_a" "select public.connectical_payment_mode();")" = 'unavailable' ] || { echo "Payment mode is not unavailable in production" >&2; exit 1; }
done
[ "$(as_user "$traveler_a" "select status from public.connectical_list_reservations() where id = '$priv_id';")" = 'held' ] || { echo "A rejected simulated payment changed the reservation" >&2; exit 1; }
docker exec "$container" psql -q -U postgres -d postgres -c "update public.connectical_settings set value = '\"lab\"' where key = 'environment';" >/dev/null
[ "$(as_user "$traveler_a" "select public.connectical_payment_mode();")" = 'simulated' ] || { echo "Payment mode is not simulated in the lab" >&2; exit 1; }
if as_user "$traveler_a" "select value from public.connectical_settings;" >/dev/null 2>&1 || \
   as_user "$traveler_a" "update public.connectical_settings set value = '\"lab\"' where key = 'environment';" >/dev/null 2>&1 || \
   as_user "$traveler_a" "select public.connectical_simulated_payments_allowed();" >/dev/null 2>&1; then
  echo "A traveler can read or change the payment environment" >&2; exit 1
fi
paid=$(as_user "$traveler_a" "select r.status || '|' || coalesce(r.provider_commission_cents::text, 'hidden') from public.connectical_simulate_payment('$priv_id','approved','card','LAB-ON') r;")
[ "$paid" = 'confirmed|hidden' ] || { echo "Simulated payment with the switch on: $paid" >&2; exit 1; }
[ "$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select payment_simulated from public.connectical_reservations where id = '$priv_id';" | tail -1)" = 't' ] || { echo "Simulated confirmation not marked" >&2; exit 1; }
echo "PASS simulated payments need the switch and a lab/staging marker, are marked, and travelers cannot read or flip either"
# A late rejection of an earlier attempt must not cancel a newer attempt.
stale_quote=$(as_user "$traveler_a" "select (public.connectical_create_quote('$priv_offer', current_date + 180, 1, 1, 600)).id;")
stale_id=$(as_user "$traveler_a" "select (public.connectical_create_reservation_hold('$stale_quote', gen_random_uuid())).id;")
ingest_priv() { docker exec "$container" psql -qAt -U postgres -d postgres -c "select (public.connectical_system_ingest_payment_event($1)).outcome;" | tail -1; }
[ "$(ingest_priv "'lab', 'st-1', '$stale_id', 'payment_pending', 0, 'BRL', 'card', 'ATTEMPT-1'")" = 'applied_pending' ] || { echo "First attempt not pending" >&2; exit 1; }
[ "$(ingest_priv "'lab', 'st-2', '$stale_id', 'payment_pending', 0, 'BRL', 'pix', 'ATTEMPT-2'")" = 'applied_pending' ] || { echo "Second attempt not pending" >&2; exit 1; }
[ "$(ingest_priv "'lab', 'st-3', '$stale_id', 'payment_rejected', 0, 'BRL', 'card', 'ATTEMPT-1'")" = 'ignored_stale_attempt' ] || { echo "Stale rejection was applied" >&2; exit 1; }
[ "$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select status from public.connectical_reservations where id = '$stale_id';" | tail -1)" = 'pending_payment' ] || { echo "Stale rejection cancelled the hold" >&2; exit 1; }
[ "$(ingest_priv "'lab', 'st-4', '$stale_id', 'payment_rejected', 0, 'BRL', 'pix', 'ATTEMPT-2'")" = 'applied_rejected' ] || { echo "Current rejection not applied" >&2; exit 1; }
priv_reconcile=$(docker exec -i "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres < "$PWD/supabase/checks/reconcile_inventory.sql")
[ -z "$priv_reconcile" ] || { echo "Inventory does not reconcile after privacy checks: $priv_reconcile" >&2; exit 1; }
echo "PASS travelers never receive commissions, providers never traveler ids, and simulated payments obey a server switch"

# Provider onboarding: an application grants nothing until an admin approves it with an explicit rate.
applicant='13000000-0000-4000-8000-000000000001'
docker exec "$container" psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres -c "insert into auth.users (id) values ('$applicant');"
as_user "$applicant" "select public.connectical_ensure_profile();" >/dev/null
apply_sql="select public.connectical_submit_provider_application('Pousada Solicitante', 'pousadas', 'Ana Souza', '+55 22 99999-0000', 'ana@example.com', 'Geribá', 'Seis quartos com vista')"
for bad in "'P', 'pousadas', 'Ana', '+55 22 99999-0000', 'ana@example.com', 'Geribá', ''" \
  "'Pousada', 'hotel', 'Ana', '+55 22 99999-0000', 'ana@example.com', 'Geribá', ''" \
  "'Pousada', 'pousadas', 'Ana', 'call me', 'ana@example.com', 'Geribá', ''" \
  "'Pousada', 'pousadas', 'Ana', '+55 22 99999-0000', 'not-an-email', 'Geribá', ''"; do
  if as_user "$applicant" "select public.connectical_submit_provider_application($bad);" >/dev/null 2>&1; then
    echo "Invalid provider application accepted: $bad" >&2; exit 1
  fi
done
application_id=$(as_user "$applicant" "$apply_sql;")
if as_user "$applicant" "$apply_sql;" >/dev/null 2>&1; then echo "Second pending application accepted" >&2; exit 1; fi
if as_user "$provider_user" "$apply_sql;" >/dev/null 2>&1; then echo "Existing provider could apply again" >&2; exit 1; fi
still_traveler=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select role from public.connectical_profiles where user_id = '$applicant';" | tail -1)
[ "$still_traveler" = 'traveler' ] || { echo "Submitting an application changed the role: $still_traveler" >&2; exit 1; }
for actor in "$applicant" "$provider_user" "$traveler_a"; do
  for admin_call in "connectical_admin_review_provider_application('$application_id', 'approved', '', 1000)" \
    "connectical_admin_list_provider_applications('pending')"; do
    if as_user "$actor" "select public.$admin_call;" >/dev/null 2>&1; then
      echo "Non-admin ran $admin_call" >&2; exit 1
    fi
  done
done
if as_user "$admin_user" "select public.connectical_admin_review_provider_application('$application_id', 'approved', '', null);" >/dev/null 2>&1; then
  echo "Approval without an explicit commission was accepted" >&2; exit 1
fi
pending_seen=$(as_user "$admin_user" "select count(*) from public.connectical_admin_list_provider_applications('pending') where id = '$application_id';")
[ "$pending_seen" = '1' ] || { echo "Admin does not see the pending application" >&2; exit 1; }
approved=$(as_user "$admin_user" "select a.status || '|' || (a.provider_id is not null) from public.connectical_admin_review_provider_application('$application_id', 'approved', 'Documentos revisados', 1000) a;")
new_role=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select p.role || '|' || pr.commission_rate_bps || '|' || pr.active from public.connectical_profiles p join public.connectical_providers pr on pr.owner_user_id = p.user_id where p.user_id = '$applicant';" | tail -1)
[ "$approved" = 'approved|true' ] && [ "$new_role" = 'provider|1000|true' ] || { echo "Approval mismatch: $approved $new_role" >&2; exit 1; }
if as_user "$admin_user" "select public.connectical_admin_review_provider_application('$application_id', 'rejected', 'again', null);" >/dev/null 2>&1; then
  echo "A reviewed application was reviewed again" >&2; exit 1
fi
mine=$(as_user "$applicant" "select status || '|' || review_note from public.connectical_my_provider_application();")
[ "$mine" = 'approved|Documentos revisados' ] || { echo "Applicant view mismatch: $mine" >&2; exit 1; }
new_offer=$(as_user "$applicant" "select (public.connectical_provider_upsert_offer(null, 'pousadas', 'Quarto aprovado', 30000, 'night', true)).id;")
[ -n "$new_offer" ] || { echo "Approved provider could not publish" >&2; exit 1; }
rejected_user='13000000-0000-4000-8000-000000000002'
docker exec "$container" psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres -c "insert into auth.users (id) values ('$rejected_user');"
as_user "$rejected_user" "select public.connectical_ensure_profile();" >/dev/null
second_app=$(as_user "$rejected_user" "$apply_sql;")
if as_user "$admin_user" "select public.connectical_admin_review_provider_application('$second_app', 'rejected', '  ', null);" >/dev/null 2>&1; then
  echo "Rejection without a reason was accepted" >&2; exit 1
fi
as_user "$admin_user" "select public.connectical_admin_review_provider_application('$second_app', 'rejected', 'Falta alvará de funcionamento', null);" >/dev/null
rejected_view=$(as_user "$rejected_user" "select status || '|' || review_note from public.connectical_my_provider_application();")
rejected_role=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select role from public.connectical_profiles where user_id = '$rejected_user';" | tail -1)
[ "$rejected_view" = 'rejected|Falta alvará de funcionamento' ] && [ "$rejected_role" = 'traveler' ] || { echo "Rejection mismatch: $rejected_view $rejected_role" >&2; exit 1; }
if as_user "$rejected_user" "select * from public.connectical_provider_applications;" >/dev/null 2>&1; then
  echo "Applications table readable through the API" >&2; exit 1
fi
echo "PASS provider applications grant nothing until an admin approves them with an explicit commission"

# Admin operations: moderation, audit log, incidents, users, KPIs and content-only campaigns.
mod_offer="$new_offer"
as_user "$applicant" "select public.connectical_provider_publish_inventory('$mod_offer', current_date + 190, 2);" >/dev/null
if as_user "$applicant" "select public.connectical_admin_set_offer_moderation('$mod_offer', 'suspended', 'x');" >/dev/null 2>&1; then
  echo "Provider could moderate offers" >&2; exit 1
fi
if as_user "$admin_user" "select public.connectical_admin_set_offer_moderation('$mod_offer', 'suspended', '');" >/dev/null 2>&1; then
  echo "Suspension without a reason was accepted" >&2; exit 1
fi
pre_suspension_quote=$(as_user "$traveler_a" "select (public.connectical_create_quote('$mod_offer', current_date + 190, 1, 1, 600)).id;")
as_user "$admin_user" "select public.connectical_admin_set_offer_moderation('$mod_offer', 'suspended', 'Fotos não autorizadas');" >/dev/null
if as_user "$traveler_a" "select public.connectical_create_reservation_hold('$pre_suspension_quote', gen_random_uuid());" >/dev/null 2>&1; then
  echo "A quote issued before the suspension could still hold the offer" >&2; exit 1
fi
hidden=$(as_user "$traveler_a" "select count(*) from public.connectical_offers where id = '$mod_offer';")
hidden_inventory=$(as_user "$traveler_a" "select count(*) from public.connectical_inventory where offer_id = '$mod_offer';")
owner_sees=$(as_user "$applicant" "select moderation_status from public.connectical_offers where id = '$mod_offer';")
[ "$hidden" = '0' ] && [ "$hidden_inventory" = '0' ] && [ "$owner_sees" = 'suspended' ] || { echo "Suspended offer visibility: $hidden $hidden_inventory $owner_sees" >&2; exit 1; }
if as_user "$traveler_a" "select public.connectical_create_quote('$mod_offer', current_date + 190, 1, 1, 600);" >/dev/null 2>&1; then
  echo "Suspended offer could be quoted" >&2; exit 1
fi
as_user "$applicant" "select public.connectical_provider_upsert_offer('$mod_offer', 'pousadas', 'Quarto editado', 30000, 'night', true);" >/dev/null
[ "$(as_user "$applicant" "select moderation_status from public.connectical_offers where id = '$mod_offer';")" = 'suspended' ] || { echo "Provider edit lifted a suspension" >&2; exit 1; }
as_user "$admin_user" "select public.connectical_admin_set_offer_moderation('$mod_offer', 'approved', '');" >/dev/null
as_user "$traveler_a" "select public.connectical_create_quote('$mod_offer', current_date + 190, 1, 1, 600);" >/dev/null
docker exec "$container" psql -q -U postgres -d postgres -c "update public.connectical_settings set value = 'true' where key = 'offer_moderation_required';"
pending_offer=$(as_user "$applicant" "select (public.connectical_provider_upsert_offer(null, 'pousadas', 'Quarto novo', 31000, 'night', true)).moderation_status;")
docker exec "$container" psql -q -U postgres -d postgres -c "update public.connectical_settings set value = 'false' where key = 'offer_moderation_required';"
[ "$pending_offer" = 'pending' ] || { echo "Required moderation did not hold the new offer: $pending_offer" >&2; exit 1; }
audit=$(as_user "$admin_user" "select string_agg(distinct action, ',' order by action) from public.connectical_admin_list_audit_log(1000) where actor_user_id = '$admin_user';")
case "$audit" in
  *application_approved*application_rejected*offer_terms_changed*provider_created*role_changed*) ;;
  *) echo "Audit log is missing admin actions: $audit" >&2; exit 1 ;;
esac
incident_res=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select id from public.connectical_reservations where traveler_user_id = '$traveler_a' limit 1;" | tail -1)
if as_user "$traveler_b" "select public.connectical_report_incident('$incident_res', 'service', 'Not my reservation at all');" >/dev/null 2>&1; then
  echo "Traveler could report on someone else's reservation" >&2; exit 1
fi
if as_user "$traveler_a" "select public.connectical_report_incident('$incident_res', 'service', 'short');" >/dev/null 2>&1; then
  echo "Too-short incident accepted" >&2; exit 1
fi
incident=$(as_user "$traveler_a" "select public.connectical_report_incident('$incident_res', 'service', 'O barco saiu 40 minutos atrasado.');")
for actor in "$traveler_a" "$provider_user"; do
  for admin_call in "connectical_admin_update_incident('$incident', 'resolved', 'x')" "connectical_admin_list_incidents(null)" \
    "connectical_admin_list_users(null)" "connectical_admin_kpis(current_date - 1, current_date + 1)" \
    "connectical_admin_list_audit_log(10)" "connectical_admin_list_offers_for_moderation()" \
    "connectical_admin_save_campaign(null, 'Promo', '', null, current_date, current_date + 5, 'active')" "connectical_admin_list_campaigns()"; do
    if as_user "$actor" "select public.$admin_call;" >/dev/null 2>&1; then
      echo "Non-admin ran $admin_call" >&2; exit 1
    fi
  done
done
as_user "$admin_user" "select public.connectical_admin_update_incident('$incident', 'resolved', 'Reembolso parcial em análise');" >/dev/null
my_incident=$(as_user "$traveler_a" "select status || '|' || admin_note from public.connectical_my_incidents() where id = '$incident';")
[ "$my_incident" = 'resolved|Reembolso parcial em análise' ] || { echo "Incident follow-up mismatch: $my_incident" >&2; exit 1; }
users=$(as_user "$admin_user" "select count(*) filter (where role = 'admin') || '|' || count(*) filter (where role = 'provider' and user_id = '$applicant') from public.connectical_admin_list_users(null);")
[ "$users" = '1|1' ] || { echo "Admin user list mismatch: $users" >&2; exit 1; }
kpis=$(as_user "$admin_user" "select concat_ws('|', k.quotes, k.reservations, k.confirmed, k.cancelled, k.expired, k.refunded, k.confirmed_gross_cents, k.service_fee_cents, k.commission_cents, k.refunded_cents, k.quote_to_confirmed_bps) from public.connectical_admin_kpis(current_date - 1, current_date + 1) k;")
# Recalculado aparte por estado, directamente sobre las tablas (todo lo de la prueba cae en el periodo).
expected_kpis=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "
  with r as (select * from public.connectical_reservations), q as (select count(*) as n from public.connectical_quotes)
  select concat_ws('|', (select n from q), (select count(*) from r),
    (select count(*) from r where status = 'confirmed'), (select count(*) from r where status = 'cancelled'),
    (select count(*) from r where status = 'expired'), (select count(*) from r where status = 'refunded'),
    (select coalesce(sum(amount_cents), 0) from r where status = 'confirmed'),
    (select coalesce(sum(service_fee_cents), 0) from r where status = 'confirmed'),
    (select coalesce(sum(provider_commission_cents), 0) from r where status = 'confirmed'),
    (select coalesce(sum(refund_cents), 0) from r),
    (select (count(*) filter (where status = 'confirmed') * 10000 / (select n from q)) from r));" | tail -1)
[ "$kpis" = "$expected_kpis" ] || { echo "KPI mismatch: got $kpis expected $expected_kpis" >&2; exit 1; }
if as_user "$admin_user" "select public.connectical_admin_kpis(current_date, current_date - 1);" >/dev/null 2>&1; then
  echo "Inverted KPI period accepted" >&2; exit 1
fi
as_user "$admin_user" "select public.connectical_admin_save_campaign(null, 'Verão em Búzios', 'Passeios ao pôr do sol', 'barcos', current_date - 1, current_date + 10, 'active');" >/dev/null
as_user "$admin_user" "select public.connectical_admin_save_campaign(null, 'Rascunho', '', null, current_date, current_date + 1, 'draft');" >/dev/null
if as_user "$admin_user" "select public.connectical_admin_save_campaign(null, 'Fim antes', '', null, current_date, current_date - 1, 'active');" >/dev/null 2>&1; then
  echo "Campaign ending before it starts was accepted" >&2; exit 1
fi
visible=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "set role anon; select string_agg(title, ',') from public.connectical_active_campaigns();" | tail -1)
[ "$visible" = 'Verão em Búzios' ] || { echo "Active campaigns for anon mismatch: $visible" >&2; exit 1; }
echo "PASS moderation, audit log, incidents, users, KPIs and campaigns are admin-only and behave as specified"

# Offer photos: metadata only, owner-or-admin writes, key bound to the offer, public only when visible.
media_key="offers/$mod_offer/$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select gen_random_uuid();" | tail -1).jpg"
add_media() { as_user "$1" "select public.connectical_add_offer_media('$mod_offer', '$2', '$3', $4, $5, $6, '$7');"; }
# Archivo escrito en el bucket como lo deja la función offer-media con la clave de API: uploaded_by nulo.
docker exec "$container" psql -q -U postgres -d postgres -c "insert into storage.buckets (name, public) values ('offer-media', false) on conflict do nothing;"
gateway_put() { docker exec "$container" psql -q -U postgres -d postgres -c "insert into storage.objects (bucket, key, size, mime_type, uploaded_by) values ('offer-media', '$1', $3, '$2', ${4:-null});"; }
# Sin bucket configurado no se registran fotos; la URL la construye el servidor con la base configurada.
if add_media "$applicant" "$media_key" image/jpeg 2000 1200 900 'Quarto' >/dev/null 2>&1; then
  echo "Offer media accepted without a configured storage base URL" >&2; exit 1
fi
docker exec "$container" psql -q -U postgres -d postgres -c "insert into public.connectical_settings (key, value) values ('media_public_base_url', '\"https://cdn.example/media/\"');"
for actor in "$traveler_a" "$provider_user"; do
  if add_media "$actor" "$media_key" image/jpeg 2000 1200 900 'Quarto' >/dev/null 2>&1; then
    echo "Non-owner could add offer media" >&2; exit 1
  fi
done
other_key="offers/$range_offer/$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select gen_random_uuid();" | tail -1).jpg"
for bad in "$other_key|image/jpeg|2000|1200|900|Quarto" "$media_key|image/gif|2000|1200|900|Quarto" \
  "$media_key|image/jpeg|6000000|1200|900|Quarto" "$media_key|image/jpeg|2000|300|900|Quarto" "$media_key|image/jpeg|2000|1200|900| "; do
  IFS='|' read -r bkey btype bsize bw bh balt <<EOF
$bad
EOF
  if add_media "$applicant" "$bkey" "$btype" "$bsize" "$bw" "$bh" "$balt" >/dev/null 2>&1; then
    echo "Invalid offer media accepted: $bad" >&2; exit 1
  fi
done
# Solo archivos que escribió la función: ni sin archivo, ni subido por el usuario, ni con tamaño o tipo distintos.
if add_media "$applicant" "$media_key" image/jpeg 2000 1200 900 'Sin archivo' >/dev/null 2>&1; then
  echo "Offer media accepted without a stored file" >&2; exit 1
fi
direct_key="offers/$mod_offer/$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select gen_random_uuid();" | tail -1).jpg"
gateway_put "$direct_key" image/jpeg 2000 "'$applicant'"
if add_media "$applicant" "$direct_key" image/jpeg 2000 1200 900 'Subida directa' >/dev/null 2>&1; then
  echo "Offer media accepted for a file the user uploaded directly to the bucket" >&2; exit 1
fi
gateway_put "$media_key" image/jpeg 2000
for bad in "image/jpeg|1999" "image/png|2000"; do
  if add_media "$applicant" "$media_key" "${bad%|*}" "${bad#*|}" 1200 900 'Declarada distinta' >/dev/null 2>&1; then
    echo "Offer media accepted with a size or type different from the stored file: $bad" >&2; exit 1
  fi
done
media_id=$(add_media "$applicant" "$media_key" image/jpeg 2000 1200 900 'Quarto com vista para o mar')
if add_media "$applicant" "$media_key" image/jpeg 2000 1200 900 'Duplicada' >/dev/null 2>&1; then
  echo "Duplicate storage key accepted" >&2; exit 1
fi
# Moderación (202611160005): la foto nueva espera revisión; la oferta sigue publicada y reservable mientras tanto.
anon_media() { docker exec "$container" psql -qAt -U postgres -d postgres -c "set role anon; select count(*) from public.connectical_offer_media where offer_id = '$mod_offer';" | tail -1; }
[ "$(anon_media)" = 0 ] || { echo "A pending photo is public" >&2; exit 1; }
[ "$(as_user "$applicant" "select moderation_status from public.connectical_offer_media where id = '$media_id';")" = pending ] || {
  echo "The provider cannot see the pending status of its photo" >&2; exit 1; }
[ "$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select published::text || moderation_status from public.connectical_offers where id = '$mod_offer';" | tail -1)" = trueapproved ] || {
  echo "A pending photo changed the offer's publication" >&2; exit 1; }
for actor in "$applicant" "$traveler_a"; do
  if as_user "$actor" "select public.connectical_admin_set_media_moderation('$media_id', 'approved', '');" >/dev/null 2>&1; then
    echo "A non-admin approved a photo" >&2; exit 1
  fi
  if as_user "$actor" "select * from public.connectical_admin_list_media_reviews('pending');" >/dev/null 2>&1; then
    echo "A non-admin read the photo review queue" >&2; exit 1
  fi
done
if as_user "$applicant" "update public.connectical_offer_media set moderation_status = 'approved' where id = '$media_id';" >/dev/null 2>&1; then
  echo "The provider updated the moderation status directly" >&2; exit 1
fi
# Defensa en profundidad: aunque una sesión de proveedor pudiera escribir la tabla, el trigger no le deja aprobar.
if docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres -c "select set_config('request.jwt.claim.sub','$applicant',false); update public.connectical_offer_media set moderation_status = 'approved' where id = '$media_id';" >/dev/null 2>&1; then
  echo "The moderation guard let a provider session approve its photo" >&2; exit 1
fi
if docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres -c "select set_config('request.jwt.claim.sub','$applicant',false); insert into public.connectical_offer_media (offer_id, storage_key, url, content_type, byte_size, width, height, alt_text, moderation_status) values ('$mod_offer', 'offers/$mod_offer/' || gen_random_uuid() || '.jpg', 'https://cdn.example/x', 'image/jpeg', 10, 800, 800, 'Auto', 'approved') returning moderation_status;" | grep -q approved; then
  echo "A session inserted a photo already approved" >&2; exit 1
fi
docker exec "$container" psql -q -U postgres -d postgres -c "delete from public.connectical_offer_media where alt_text = 'Auto';"
queue=$(as_user "$admin_user" "select string_agg(alt_text || ':' || provider_name, ',') from public.connectical_admin_list_media_reviews('pending');")
case "$queue" in *"Quarto com vista para o mar:"*) ;; *) echo "The pending photo is not in the review queue: $queue" >&2; exit 1 ;; esac
if as_user "$admin_user" "select public.connectical_admin_set_media_moderation('$media_id', 'rejected', ' ');" >/dev/null 2>&1; then
  echo "A rejection without a reason was accepted" >&2; exit 1
fi
as_user "$admin_user" "select public.connectical_admin_set_media_moderation('$media_id', 'approved', '');" >/dev/null
public_media=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "set role anon; select alt_text || '|' || url || '|' || moderation_status from public.connectical_offer_media where offer_id = '$mod_offer';" | tail -1)
[ "$public_media" = "Quarto com vista para o mar|https://cdn.example/media/$media_key|approved" ] || { echo "Visible offer photo mismatch for anon: $public_media" >&2; exit 1; }
if docker exec "$container" psql -qAt -U postgres -d postgres -c "set role anon; select moderated_by from public.connectical_offer_media limit 1;" >/dev/null 2>&1; then
  echo "The reviewer is readable by anon" >&2; exit 1
fi
# Cambiar el contenido de una foto aprobada la devuelve a revisión.
docker exec "$container" psql -q -U postgres -d postgres -c "update public.connectical_offer_media set alt_text = 'Quarto renovado' where id = '$media_id';"
[ "$(anon_media)" = 0 ] || { echo "A changed photo stayed public without review" >&2; exit 1; }
as_user "$admin_user" "select public.connectical_admin_set_media_moderation('$media_id', 'approved', 'Conferida');" >/dev/null
docker exec "$container" psql -q -U postgres -d postgres -c "update public.connectical_offer_media set alt_text = 'Quarto com vista para o mar' where id = '$media_id';"
as_user "$admin_user" "select public.connectical_admin_set_media_moderation('$media_id', 'approved', '');" >/dev/null
reject_key="offers/$mod_offer/$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select gen_random_uuid();" | tail -1).jpg"
gateway_put "$reject_key" image/jpeg 2000
rejected_id=$(add_media "$applicant" "$reject_key" image/jpeg 2000 1200 900 'Foto com pessoas')
as_user "$admin_user" "select public.connectical_admin_set_media_moderation('$rejected_id', 'rejected', 'Mostra rostos sem autorização');" >/dev/null
[ "$(anon_media)" = 1 ] || { echo "A rejected photo is public" >&2; exit 1; }
[ "$(as_user "$applicant" "select moderation_status || '|' || moderation_note from public.connectical_offer_media where id = '$rejected_id';")" = 'rejected|Mostra rostos sem autorização' ] || {
  echo "The provider does not see why its photo was rejected" >&2; exit 1; }
audit=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select string_agg(action || ':' || (actor_user_id = '$admin_user')::text || ':' || (details->>'from') || '>' || (details->>'to'), ',' order by id) from public.connectical_admin_audit_log where target_table = 'connectical_offer_media';" | tail -1)
[ "$audit" = 'media_approved:true:pending>approved,media_approved:true:pending>approved,media_approved:true:pending>approved,media_rejected:true:pending>rejected' ] || {
  echo "Photo moderation not audited as expected: $audit" >&2; exit 1; }
as_user "$applicant" "select public.connectical_remove_offer_media('$rejected_id');" >/dev/null
if docker exec "$container" psql -qAt -U postgres -d postgres -c "set role anon; select storage_key from public.connectical_offer_media limit 1;" >/dev/null 2>&1; then
  echo "Storage keys readable by anon" >&2; exit 1
fi
as_user "$admin_user" "select public.connectical_admin_set_offer_moderation('$mod_offer', 'suspended', 'Revisão de fotos');" >/dev/null
hidden_media=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "set role anon; select count(*) from public.connectical_offer_media where offer_id = '$mod_offer';" | tail -1)
as_user "$admin_user" "select public.connectical_admin_set_offer_moderation('$mod_offer', 'approved', '');" >/dev/null
[ "$hidden_media" = '0' ] || { echo "Photos of a suspended offer stayed public" >&2; exit 1; }
for i in 2 3 4 5 6 7 8 9 10; do
  k="offers/$mod_offer/$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select gen_random_uuid();" | tail -1).png"
  gateway_put "$k" image/png 3000
  add_media "$applicant" "$k" image/png 3000 1000 1000 "Foto $i" >/dev/null
done
k="offers/$mod_offer/$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select gen_random_uuid();" | tail -1).png"
gateway_put "$k" image/png 3000
if add_media "$applicant" "$k" image/png 3000 1000 1000 'Foto 11' >/dev/null 2>&1; then
  echo "Eleventh photo accepted" >&2; exit 1
fi
if as_user "$provider_user" "select public.connectical_remove_offer_media('$media_id');" >/dev/null 2>&1; then
  echo "Non-owner could remove offer media" >&2; exit 1
fi
removed_key=$(as_user "$applicant" "select public.connectical_remove_offer_media('$media_id');")
[ "$removed_key" = "$media_key" ] || { echo "Removal did not return the storage key: $removed_key" >&2; exit 1; }
# 30 fotos por usuario y hora: tiene 9 en esta oferta; con 20 más en otra llega a 29. Dos registros simultáneos en
# ofertas distintas (la primera transacción sigue abierta cuando llega la segunda): solo entra uno.
docker exec "$container" psql -q -U postgres -d postgres -c "insert into public.connectical_offer_media (offer_id, storage_key, url, content_type, byte_size, width, height, alt_text, created_by) select '$range_offer', 'offers/$range_offer/' || gen_random_uuid() || '.png', 'https://cdn.example/x', 'image/png', 3000, 1000, 1000, 'Lote', '$applicant' from generate_series(1, 20);"
second_offer=$(as_user "$applicant" "select (public.connectical_provider_upsert_offer(null, 'pousadas', 'Segundo quarto', 30000, 'night', true)).id;")
k1="offers/$mod_offer/$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select gen_random_uuid();" | tail -1).png"
k2="offers/$second_offer/$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select gen_random_uuid();" | tail -1).png"
gateway_put "$k1" image/png 3000
gateway_put "$k2" image/png 3000
docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','$applicant',false);" \
  -c "begin; select public.connectical_add_offer_media('$mod_offer', '$k1', 'image/png', 3000, 1000, 1000, 'Foto 30'); select pg_sleep(2); commit;" \
  >"$workdir/media-race-a" 2>&1 &
race_a=$!
sleep 0.7
race_b=$(as_user "$applicant" "select public.connectical_add_offer_media('$second_offer', '$k2', 'image/png', 3000, 1000, 1000, 'Foto 31');" 2>&1 || true)
wait "$race_a" || { echo "First concurrent photo failed: $(cat "$workdir/media-race-a")" >&2; exit 1; }
case "$race_b" in *media_rate_limited*) ;; *) echo "Concurrent photo got past the hourly limit: $race_b" >&2; exit 1 ;; esac
[ "$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select count(*) from public.connectical_offer_media where created_by = '$applicant';" | tail -1)" = 30 ] || {
  echo "Hourly photo limit exceeded under concurrency" >&2; exit 1; }
echo "PASS offer photos: owner-only metadata, only files written by the gateway, key bound to the offer, limits, visibility and removal key"

# Catalog and commerce (202611160006): categories as data, offer promotions, per-category commission with its source.
for cat in restaurantes actividades; do
  cat_offer=$(as_user "$provider_user" "select (public.connectical_provider_upsert_offer(null, '$cat', 'Lab $cat', 10000, 'person', true)).id;")
  [ -n "$cat_offer" ] || { echo "Provider could not publish in category $cat" >&2; exit 1; }
done
if as_user "$provider_user" "select public.connectical_provider_upsert_offer(null, 'casino', 'Unknown category', 10000, 'person', true);" >/dev/null 2>&1; then
  echo "Unknown category accepted" >&2; exit 1
fi
anon_categories=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "set role anon; select string_agg(id, ',' order by sort_order) from public.connectical_categories;" | tail -1)
[ "$anon_categories" = 'pousadas,barcos,noche,buggy,experiencias,restaurantes,actividades' ] || { echo "Categories not readable in order: $anon_categories" >&2; exit 1; }

promo_offer=$(as_user "$provider_user" "select (public.connectical_provider_upsert_offer(null, 'restaurantes', 'Lab dinner', 20000, 'person', true)).id;")
save_promo() { as_user "$1" "select (public.connectical_provider_save_promotion($2)).id;"; }
if save_promo "$traveler_a" "null, '$promo_offer', 2500, current_date + 160, current_date + 165, 'Lab', true" >/dev/null 2>&1; then
  echo "A non-owner created a promotion" >&2; exit 1
fi
promo_id=$(save_promo "$provider_user" "null, '$promo_offer', 2500, current_date + 160, current_date + 165, 'Semana gastronómica', true")
for bad in "null, '$promo_offer', 2000, current_date + 165, current_date + 170, 'Overlap', true" \
           "null, '$promo_offer', 50, current_date + 200, current_date + 201, 'Too small', true" \
           "null, '$promo_offer', 9500, current_date + 200, current_date + 201, 'Too large', true" \
           "null, '$promo_offer', 1000, current_date - 10, current_date - 5, 'Already over', true" \
           "null, '$promo_offer', 1000, current_date + 210, current_date + 205, 'Reversed', true"; do
  if save_promo "$provider_user" "$bad" >/dev/null 2>&1; then echo "Invalid promotion accepted: $bad" >&2; exit 1; fi
done
traveler_promo_quote=$(as_user "$traveler_a" "select q.id || '|' || q.list_subtotal_cents || '|' || q.discount_cents || '|' || q.subtotal_cents || '|' || q.traveler_total_cents || '|' || coalesce(q.provider_commission_source, 'hidden') || '|' || (q.promotion_id = '$promo_id') from public.connectical_create_quote('$promo_offer', current_date + 162, 2, 1, 600) q;")
[ "${traveler_promo_quote#*|}" = '40000|10000|30000|31800|hidden|true' ] || { echo "Promotion quote mismatch: $traveler_promo_quote" >&2; exit 1; }
promo_quote_id=${traveler_promo_quote%%|*}
commission_of() { docker exec "$container" psql -qAt -U postgres -d postgres -c "select provider_commission_rate_bps || '|' || provider_commission_cents || '|' || provider_commission_source from public.connectical_quotes where id = '$1';" | tail -1; }
[ "$(commission_of "$promo_quote_id")" = '1000|3000|provider' ] || { echo "Commission not on discounted subtotal: $(commission_of "$promo_quote_id")" >&2; exit 1; }
outside_promo=$(as_user "$traveler_a" "select q.discount_cents || '|' || q.subtotal_cents || '|' || (q.promotion_id is null) from public.connectical_create_quote('$promo_offer', current_date + 170, 2, 1, 600) q;")
[ "$outside_promo" = '0|40000|true' ] || { echo "Promotion applied outside its dates: $outside_promo" >&2; exit 1; }
if as_user "$traveler_a" "select provider_commission_source from public.connectical_quotes limit 1;" >/dev/null 2>&1; then
  echo "Traveler can read the commission source" >&2; exit 1
fi
anon_promos=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "set role anon; select count(*) || '|' || min(percent_off_bps) from public.connectical_list_active_promotions() where offer_id = '$promo_offer';" | tail -1)
[ "$anon_promos" = '1|2500' ] || { echo "Active promotion not listed for visitors: $anon_promos" >&2; exit 1; }
if as_user "$traveler_a" "select count(*) from public.connectical_offer_promotions;" >/dev/null 2>&1; then
  echo "Promotions table readable directly" >&2; exit 1
fi

for actor in "$traveler_a" "$provider_user"; do
  if as_user "$actor" "select public.connectical_admin_set_provider_category_rate('$lab_provider', 'restaurantes', 0);" >/dev/null 2>&1; then
    echo "Non-admin set a category commission" >&2; exit 1
  fi
done
if as_user "$admin_user" "select public.connectical_admin_set_provider_category_rate('$lab_provider', 'casino', 1500);" >/dev/null 2>&1; then
  echo "Category commission accepted for an unknown category" >&2; exit 1
fi
as_user "$admin_user" "select public.connectical_admin_set_provider_category_rate('$lab_provider', 'restaurantes', 1500);" >/dev/null
category_quote=$(as_user "$traveler_a" "select (public.connectical_create_quote('$promo_offer', current_date + 162, 2, 1, 600)).id;")
[ "$(commission_of "$category_quote")" = '1500|4500|provider_category' ] || { echo "Category commission not applied: $(commission_of "$category_quote")" >&2; exit 1; }
[ "$(commission_of "$promo_quote_id")" = '1000|3000|provider' ] || { echo "Earlier quote changed after a category rate: $(commission_of "$promo_quote_id")" >&2; exit 1; }
other_category=$(as_user "$traveler_a" "select (public.connectical_create_quote('$vip_offer', current_date + 150, 1, 1, 600)).id;")
[ "$(commission_of "$other_category")" = '1000|5000|provider' ] || { echo "Category rate leaked to another category: $(commission_of "$other_category")" >&2; exit 1; }
as_user "$admin_user" "select public.connectical_admin_set_offer_commission('$promo_offer', 2000);" >/dev/null
offer_quote=$(as_user "$traveler_a" "select (public.connectical_create_quote('$promo_offer', current_date + 162, 2, 1, 600)).id;")
[ "$(commission_of "$offer_quote")" = '2000|6000|offer' ] || { echo "Product commission did not win over the category: $(commission_of "$offer_quote")" >&2; exit 1; }
as_user "$admin_user" "select public.connectical_admin_set_offer_commission('$promo_offer', null);" >/dev/null
as_user "$admin_user" "select public.connectical_admin_set_provider_category_rate('$lab_provider', 'restaurantes', null);" >/dev/null
rates_left=$(as_user "$admin_user" "select count(*) from public.connectical_admin_list_provider_category_rates('$lab_provider');")
[ "$rates_left" = '0' ] || { echo "Category rate not removed: $rates_left" >&2; exit 1; }

save_promo "$provider_user" "'$promo_id', '$promo_offer', 2500, current_date + 160, current_date + 165, 'Semana gastronómica', false" >/dev/null
after_off=$(as_user "$traveler_a" "select (public.connectical_create_quote('$promo_offer', current_date + 162, 2, 1, 600)).discount_cents;")
[ "$after_off" = '0' ] || { echo "Deactivated promotion still applied: $after_off" >&2; exit 1; }
audit_actions=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select count(*) filter (where action = 'promotion_saved') || '|' || count(*) filter (where action = 'category_rate_set') from public.connectical_admin_audit_log;" | tail -1)
[ "$audit_actions" = '2|2' ] || { echo "Commerce changes not audited: $audit_actions" >&2; exit 1; }
echo "PASS categories as data, dated promotions on discounted subtotals and three-level commission traced per quote"

# Vouchers (202611170001): code on confirmation, visible to the traveler only, single check-in within the dates.
bz_today=$(as_user "$traveler_b" "select public.connectical_today();")
tour=$(as_user "$provider_user" "select (public.connectical_provider_upsert_offer(null, 'actividades', 'Lab trail', 9000, 'person', true)).id;")
for offset in 0 20; do
  as_user "$provider_user" "select public.connectical_provider_publish_inventory('$tour', date '$bz_today' + $offset, 5);" >/dev/null
done
book_tour() {
  quote=$(as_user "$traveler_b" "select (public.connectical_create_quote('$tour', date '$bz_today' + $1, 2, 1, 600)).id;")
  hold=$(as_user "$traveler_b" "select (public.connectical_create_reservation_hold('$quote', gen_random_uuid())).id;")
  if [ "$2" = 'pay' ]; then as_user "$traveler_b" "select public.connectical_simulate_payment('$hold','approved','pix','LAB-VOUCHER');" >/dev/null; fi
  printf '%s' "$hold"
}
today_res=$(book_tour 0 pay)
later_res=$(book_tour 20 pay)
held_res=$(book_tour 0 hold)
code=$(as_user "$traveler_b" "select voucher_code from public.connectical_list_reservations() where id = '$today_res';")
printf '%s' "$code" | grep -Eq '^BZ-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$' || { echo "Voucher code missing or malformed: $code" >&2; exit 1; }
held_code=$(as_user "$traveler_b" "select coalesce(voucher_code, 'none') from public.connectical_list_reservations() where id = '$held_res';")
[ "$held_code" = 'none' ] || { echo "Unpaid hold got a voucher: $held_code" >&2; exit 1; }
provider_code=$(as_user "$provider_user" "select coalesce(voucher_code, 'hidden') from public.connectical_list_reservations() where id = '$today_res';")
[ "$provider_code" = 'hidden' ] || { echo "Provider can read the voucher code: $provider_code" >&2; exit 1; }
other_code=$(as_user "$traveler_a" "select count(*) from public.connectical_list_reservations() where voucher_code is not null and id = '$today_res';")
[ "$other_code" = '0' ] || { echo "Another traveler sees the voucher" >&2; exit 1; }
if as_user "$traveler_b" "select public.connectical_provider_check_in('$code');" >/dev/null 2>&1; then
  echo "A traveler could check in" >&2; exit 1
fi
check_in() { as_user "$1" "select (r->>'status') || '|' || coalesce(r->'reservation'->>'id', '-') || '|' || coalesce(r->'reservation'->>'voucher_code', 'hidden') from public.connectical_provider_check_in('$2') r;"; }
loose=$(printf '%s' "$code" | tr -d '-' | tr 'A-Z' 'a-z')
[ "$(check_in "$provider_user" " $loose ")" = "checked_in|$today_res|hidden" ] || { echo "Check-in with a loosely typed code failed: $(check_in "$provider_user" "$loose")" >&2; exit 1; }
[ "$(check_in "$provider_user" "$code")" = "already_checked_in|$today_res|hidden" ] || { echo "Voucher accepted twice" >&2; exit 1; }
checked=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select (checked_in_at is not null) || '|' || (checked_in_by = '$provider_user') || '|' || (select count(*) from public.connectical_reservation_events where reservation_id = '$today_res' and event_type = 'checked_in') from public.connectical_reservations where id = '$today_res';" | tail -1)
[ "$checked" = 'true|true|1' ] || { echo "Check-in not recorded: $checked" >&2; exit 1; }
later_code=$(as_user "$traveler_b" "select voucher_code from public.connectical_list_reservations() where id = '$later_res';")
[ "$(check_in "$provider_user" "$later_code")" = "outside_dates|$later_res|hidden" ] || { echo "Check-in allowed outside the service dates" >&2; exit 1; }
as_user "$traveler_b" "select public.connectical_cancel_reservation('$later_res', 'traveler_request');" >/dev/null
[ "$(check_in "$admin_user" "$later_code")" = "not_confirmed|$later_res|$later_code" ] || { echo "Cancelled voucher not rejected (or admin view wrong): $(check_in "$admin_user" "$later_code")" >&2; exit 1; }
[ "$(check_in "$provider_user" 'BZ-2222-2222')" = 'not_found|-|hidden' ] || { echo "Unknown voucher not reported" >&2; exit 1; }
if as_user "$provider_user" "select count(*) from public.connectical_voucher_attempts;" >/dev/null 2>&1; then
  echo "Voucher attempts readable through the API" >&2; exit 1
fi
i=0; while [ $i -lt 19 ]; do check_in "$provider_user" 'nonsense' >/dev/null; i=$((i + 1)); done
[ "$(check_in "$provider_user" "$code")" = 'too_many_attempts|-|hidden' ] || { echo "Voucher guessing not rate limited" >&2; exit 1; }
docker exec "$container" psql -q -U postgres -d postgres -c "delete from public.connectical_voucher_attempts;"
echo "PASS vouchers: issued on confirmation, traveler-only, single check-in within the dates, guessing limited"

# Provider statistics (202611170002): own offers only, BRL totals that reconcile, no traveler data.
stats_row() { as_user "$provider_user" "select s.quotes||'|'||s.reservations||'|'||s.confirmed||'|'||s.cancelled||'|'||s.units_sold||'|'||s.gross_cents||'|'||s.service_fee_cents||'|'||s.commission_cents||'|'||s.net_cents||'|'||s.discount_cents||'|'||s.checked_in||'|'||s.upcoming_7d from public.connectical_provider_stats($1) s where s.offer_id = '$tour';"; }
period="date '$bz_today' - 1, date '$bz_today' + 1"
[ "$(stats_row "$period")" = '3|3|1|1|2|19080|1080|1800|16200|0|1|1' ] || { echo "Provider stats mismatch: $(stats_row "$period")" >&2; exit 1; }
[ "$(stats_row "date '$bz_today' + 2, date '$bz_today' + 3")" = '0|0|0|0|0|0|0|0|0|0|0|1' ] || { echo "Stats ignore the period: $(stats_row "date '$bz_today' + 2, date '$bz_today' + 3")" >&2; exit 1; }
own_offers=$(as_user "$provider_user" "select count(*) = (select count(*) from public.connectical_offers o join public.connectical_providers p on p.id = o.provider_id where p.owner_user_id = auth.uid()) from public.connectical_provider_stats($period);")
[ "$own_offers" = 't' ] || { echo "Provider stats do not list exactly the own offers" >&2; exit 1; }
stats_total=$(as_user "$provider_user" "select sum(gross_cents) = (select coalesce(sum(amount_cents), 0) from public.connectical_list_reservations() r where r.status = 'confirmed' and (r.created_at at time zone 'America/Sao_Paulo')::date between date '$bz_today' - 1 and date '$bz_today' + 1) from public.connectical_provider_stats($period);")
[ "$stats_total" = 't' ] || { echo "Provider stats total does not reconcile with the reservation list" >&2; exit 1; }
for actor in "$traveler_a" "$admin_user"; do
  if as_user "$actor" "select count(*) from public.connectical_provider_stats($period);" >/dev/null 2>&1; then
    echo "Non-provider read provider stats: $actor" >&2; exit 1
  fi
done
if as_user "$provider_user" "select count(*) from public.connectical_provider_stats(date '$bz_today', date '$bz_today' - 1);" >/dev/null 2>&1; then
  echo "Reversed stats period accepted" >&2; exit 1
fi
echo "PASS provider statistics cover only own offers, follow the period and reconcile with reservations"

# Offer posts and stories (202611170003): own offers, official permalinks only, moderated, public feed.
save_post() { as_user "$1" "select (public.connectical_provider_save_post($2)).id;"; }
feed_count() { docker exec "$container" psql -qAt -U postgres -d postgres -c "set role anon; select count(*) from public.connectical_list_feed() where offer_id = '$tour';" | tail -1; }
if save_post "$traveler_a" "null, '$tour', 'post', 'Not mine', null" >/dev/null 2>&1; then echo "A traveler published a post" >&2; exit 1; fi
for bad_link in "https://instagram.com/p/AbCdEf123/?igsh=tracking" "http://instagram.com/p/AbCdEf123/" \
                "https://evil.example/instagram.com/p/AbCdEf123/" "https://www.tiktok.com/@lab/photo/12345678901" "javascript:alert(1)"; do
  if save_post "$provider_user" "null, '$tour', 'post', 'Bad link', '$bad_link'" >/dev/null 2>&1; then
    echo "Unsupported link accepted: $bad_link" >&2; exit 1
  fi
done
if save_post "$provider_user" "null, '$tour', 'reel', 'Bad kind', null" >/dev/null 2>&1; then echo "Unknown post kind accepted" >&2; exit 1; fi
post_ig=$(save_post "$provider_user" "null, '$tour', 'post', 'Trilha ao nascer do sol', 'https://www.instagram.com/reel/AbCdEf123/'")
story_tt=$(save_post "$provider_user" "null, '$tour', 'story', 'Vagas hoje!', 'https://www.tiktok.com/@buzios.lab/video/7312345678901234567'")
post_txt=$(save_post "$provider_user" "null, '$tour', 'post', 'Sem link', '  '")
platforms=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select string_agg(coalesce(link_platform, 'none'), ',' order by created_at) from public.connectical_offer_posts where offer_id = '$tour';" | tail -1)
[ "$platforms" = 'instagram,tiktok,none' ] || { echo "Platforms not derived: $platforms" >&2; exit 1; }
[ "$(feed_count)" = '0' ] || { echo "Pending posts are public" >&2; exit 1; }
if as_user "$provider_user" "select public.connectical_admin_moderate_post('$post_ig', 'approved', '');" >/dev/null 2>&1; then
  echo "Provider approved their own post" >&2; exit 1
fi
if as_user "$admin_user" "select public.connectical_admin_moderate_post('$post_txt', 'rejected', '');" >/dev/null 2>&1; then
  echo "Rejection without a reason accepted" >&2; exit 1
fi
pending=$(as_user "$admin_user" "select count(*) from public.connectical_admin_list_posts('pending') where offer_id = '$tour';")
[ "$pending" = '3' ] || { echo "Moderation queue mismatch: $pending" >&2; exit 1; }
as_user "$admin_user" "select public.connectical_admin_moderate_post('$post_ig', 'approved', '');" >/dev/null
as_user "$admin_user" "select public.connectical_admin_moderate_post('$story_tt', 'approved', '');" >/dev/null
as_user "$admin_user" "select public.connectical_admin_moderate_post('$post_txt', 'rejected', 'Texto sem informação útil');" >/dev/null
[ "$(feed_count)" = '2' ] || { echo "Approved posts missing from the feed: $(feed_count)" >&2; exit 1; }
own_view=$(as_user "$provider_user" "select status || '|' || moderation_note from public.connectical_provider_list_posts() where id = '$post_txt';")
[ "$own_view" = 'rejected|Texto sem informação útil' ] || { echo "Provider does not see the rejection reason: $own_view" >&2; exit 1; }
story_until=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select visible_until between now() + interval '23 hours' and now() + interval '25 hours' from public.connectical_offer_posts where id = '$story_tt';" | tail -1)
[ "$story_until" = 't' ] || { echo "Story is not limited to 24 hours" >&2; exit 1; }
docker exec "$container" psql -q -U postgres -d postgres -c "update public.connectical_offer_posts set visible_until = now() - interval '1 minute' where id = '$story_tt';"
[ "$(feed_count)" = '1' ] || { echo "Expired story still in the feed" >&2; exit 1; }
save_post "$provider_user" "'$post_ig', '$tour', 'post', 'Trilha editada', 'https://instagram.com/p/AbCdEf123'" >/dev/null
[ "$(feed_count)" = '0' ] || { echo "Edited post stayed public without review" >&2; exit 1; }
as_user "$admin_user" "select public.connectical_admin_moderate_post('$post_ig', 'approved', '');" >/dev/null
as_user "$admin_user" "select public.connectical_admin_set_offer_moderation('$tour', 'suspended', 'Lab check');" >/dev/null
[ "$(feed_count)" = '0' ] || { echo "Posts of a suspended offer are public" >&2; exit 1; }
as_user "$admin_user" "select public.connectical_admin_set_offer_moderation('$tour', 'approved', '');" >/dev/null
if as_user "$traveler_a" "select count(*) from public.connectical_offer_posts;" >/dev/null 2>&1; then echo "Posts table readable directly" >&2; exit 1; fi
if as_user "$traveler_a" "select public.connectical_provider_delete_post('$post_ig');" >/dev/null 2>&1; then echo "A traveler deleted a post" >&2; exit 1; fi
i=0; while [ $i -lt 7 ]; do save_post "$provider_user" "null, '$tour', 'story', 'Story $i', null" >/dev/null; i=$((i + 1)); done
if save_post "$provider_user" "null, '$tour', 'story', 'One too many', null" >/dev/null 2>&1; then echo "Daily post limit not enforced" >&2; exit 1; fi
as_user "$provider_user" "select public.connectical_provider_delete_post('$post_ig');" >/dev/null
[ "$(feed_count)" = '0' ] || { echo "Deleted post still public" >&2; exit 1; }
audit_posts=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select count(*) from public.connectical_admin_audit_log where target_table = 'connectical_offer_posts';" | tail -1)
[ "$audit_posts" = '4' ] || { echo "Post moderation not audited: $audit_posts" >&2; exit 1; }
echo "PASS offer posts: own offers, official permalinks only, moderated before public, 24-hour stories, daily limit"

# Admin KPIs by category (202611170004): per-category sales, effective rate and commission level used.
cat_period="date '$bz_today' - 1, date '$bz_today' + 1"
activities=$(as_user "$admin_user" "select k.confirmed||'|'||k.gross_cents||'|'||k.service_fee_cents||'|'||k.commission_cents||'|'||k.discount_cents||'|'||k.effective_rate_bps||'|'||k.source_offer||'|'||k.source_provider_category||'|'||k.source_provider||'|'||k.source_unknown from public.connectical_admin_category_kpis($cat_period) k where k.category = 'actividades';")
[ "$activities" = '1|19080|1080|1800|0|1000|0|0|1|0' ] || { echo "Category KPIs mismatch: $activities" >&2; exit 1; }
categories_listed=$(as_user "$admin_user" "select count(*) from public.connectical_admin_category_kpis($cat_period);")
[ "$categories_listed" = '7' ] || { echo "Category KPIs do not list every category: $categories_listed" >&2; exit 1; }
reconciled=$(as_user "$admin_user" "select (select sum(gross_cents) from public.connectical_admin_category_kpis($cat_period)) = (select confirmed_gross_cents from public.connectical_admin_kpis($cat_period));")
[ "$reconciled" = 't' ] || { echo "Category KPIs do not add up to the global KPIs" >&2; exit 1; }
for actor in "$traveler_a" "$provider_user"; do
  if as_user "$actor" "select count(*) from public.connectical_admin_category_kpis($cat_period);" >/dev/null 2>&1; then
    echo "Non-admin read category KPIs: $actor" >&2; exit 1
  fi
done
echo "PASS admin category KPIs add up to the global KPIs and trace which commission level applied"

# Provider public profiles (202611170005): owner-only edits, public read of active providers with visible offers.
saved_profile=$(as_user "$provider_user" "select public_description||'|'||neighborhood||'|'||array_to_string(languages, ',') from public.connectical_provider_update_profile('  Pousada familiar com café da manhã  ', ' Geribá ', array['pt','en','pt']);")
[ "$saved_profile" = 'Pousada familiar com café da manhã|Geribá|en,pt' ] || { echo "Profile not saved as expected: $saved_profile" >&2; exit 1; }
for bad in "repeat('x', 501), '', null" "'', '', array['fr']"; do
  if as_user "$provider_user" "select public.connectical_provider_update_profile($bad);" >/dev/null 2>&1; then
    echo "Invalid profile accepted: $bad" >&2; exit 1
  fi
done
if as_user "$traveler_a" "select public.connectical_provider_update_profile('x', '', null);" >/dev/null 2>&1; then
  echo "A traveler edited a provider profile" >&2; exit 1
fi
anon_profile=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "set role anon; select name||'|'||neighborhood||'|'||array_to_string(languages, ',') from public.connectical_list_provider_profiles(array['$lab_provider']::uuid[]);" | tail -1)
[ "$anon_profile" = 'Pousada laboratorio|Geribá|en,pt' ] || { echo "Public profile not readable: $anon_profile" >&2; exit 1; }
leak=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "select count(*) from information_schema.routines r join information_schema.parameters p on p.specific_name = r.specific_name where r.routine_name = 'connectical_list_provider_profiles' and p.parameter_name in ('commission_rate_bps', 'owner_user_id', 'country_code');" | tail -1)
[ "$leak" = '0' ] || { echo "Public profile exposes private provider fields" >&2; exit 1; }
as_user "$admin_user" "select public.connectical_admin_set_provider_active('$lab_provider', false);" >/dev/null 2>&1 || \
  docker exec "$container" psql -q -U postgres -d postgres -c "update public.connectical_providers set active = false where id = '$lab_provider';"
paused=$(docker exec "$container" psql -qAt -U postgres -d postgres -c "set role anon; select count(*) from public.connectical_list_provider_profiles(array['$lab_provider']::uuid[]);" | tail -1)
docker exec "$container" psql -q -U postgres -d postgres -c "update public.connectical_providers set active = true where id = '$lab_provider';"
[ "$paused" = '0' ] || { echo "Paused provider profile still public" >&2; exit 1; }
echo "PASS provider profiles: owner-only edits, validated languages, public only for active providers with visible offers"

# RC hardening (202612050001). Usuarios, proveedor y ofertas propios para no depender del estado anterior.
rc_sql() { docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres -c "$1" | tail -1; }
# Código de error SQL de una llamada que debe fallar (vacío si no falló).
rc_err() { as_user "$1" "$2" 2>&1 >/dev/null | sed -n 's/.*ERROR: *\([a-z_]*\).*/\1/p' | head -1; }
rc_traveler='e1000000-0000-4000-8000-000000000001'
rc_owner='e1000000-0000-4000-8000-000000000002'
rc_refund_user='e1000000-0000-4000-8000-000000000003'
rc_sim_user='e1000000-0000-4000-8000-000000000004'
rc_pending_user='e1000000-0000-4000-8000-000000000005'
rc_provider='e4000000-0000-4000-8000-000000000001'
rc_tour='e5000000-0000-4000-8000-000000000001'
rc_room='e5000000-0000-4000-8000-000000000002'
rc_sql "insert into auth.users (id, email) values ('$rc_traveler', 'rc1@example.com'), ('$rc_owner', 'rc2@example.com'), ('$rc_refund_user', 'rc3@example.com'), ('$rc_sim_user', 'rc4@example.com'), ('$rc_pending_user', 'rc5@example.com');" >/dev/null
for rc_user in "$rc_traveler" "$rc_owner" "$rc_refund_user" "$rc_sim_user" "$rc_pending_user"; do
  as_user "$rc_user" "select public.connectical_ensure_profile();" >/dev/null
done
rc_today=$(as_user "$rc_traveler" "select public.connectical_today();")
docker exec -i "$container" psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres >/dev/null <<SQL
update public.connectical_profiles set role = 'provider' where user_id = '$rc_owner';
insert into public.connectical_providers (id, owner_user_id, name, country_code, commission_rate_bps)
  values ('$rc_provider', '$rc_owner', 'RC lab', 'BR', 1000);
insert into public.connectical_offers (id, provider_id, category, title, base_price_cents, price_mode, published) values
  ('$rc_tour', '$rc_provider', 'actividades', 'RC tour', 10000, 'person', true),
  ('$rc_room', '$rc_provider', 'pousadas', 'RC room', 10001, 'night', true);
insert into public.connectical_inventory (offer_id, service_date, total_units)
  select '$rc_tour', date '$rc_today' + d, 5 from generate_series(0, 12) d;
SQL
rc_book() { # usuario, días desde hoy, approved|pending|hold
  rc_q=$(as_user "$1" "select (public.connectical_create_quote('$rc_tour', date '$rc_today' + $2, 1, 1, 600)).id;")
  rc_h=$(as_user "$1" "select (public.connectical_create_reservation_hold('$rc_q', gen_random_uuid())).id;")
  if [ "$3" != 'hold' ]; then as_user "$1" "select public.connectical_simulate_payment('$rc_h', '$3', 'pix', 'LAB-RC');" >/dev/null; fi
  printf '%s' "$rc_h"
}

# 1. Cancelación con el servicio empezado o el check-in hecho: solo la administración.
rc_started=$(rc_book "$rc_traveler" 0 approved)
[ "$(rc_err "$rc_traveler" "select public.connectical_cancel_reservation('$rc_started', 'late');")" = 'reservation_already_started' ] || { echo "Traveler cancelled a reservation whose service already started" >&2; exit 1; }
[ "$(rc_err "$rc_owner" "select public.connectical_cancel_reservation('$rc_started', 'late');")" = 'reservation_already_started' ] || { echo "Provider cancelled a reservation whose service already started" >&2; exit 1; }
rc_checked=$(rc_book "$rc_traveler" 5 approved)
rc_sql "update public.connectical_reservations set checked_in_at = now(), checked_in_by = '$rc_owner' where id = '$rc_checked';" >/dev/null
[ "$(rc_err "$rc_traveler" "select public.connectical_cancel_reservation('$rc_checked', 'late');")" = 'reservation_already_started' ] || { echo "Traveler cancelled a checked-in reservation" >&2; exit 1; }
[ "$(rc_sql "select status from public.connectical_reservations where id in ('$rc_started', '$rc_checked') group by status;")" = 'confirmed' ] || { echo "A refused cancellation changed the reservation" >&2; exit 1; }
[ "$(as_user "$admin_user" "select (public.connectical_cancel_reservation('$rc_started', 'admin decision')).status;")" = 'cancelled' ] || { echo "Admin could not cancel a started reservation" >&2; exit 1; }
rc_future=$(rc_book "$rc_traveler" 6 approved)
[ "$(as_user "$rc_traveler" "select (public.connectical_cancel_reservation('$rc_future', 'change of plans')).status;")" = 'cancelled' ] || { echo "Traveler could not cancel a future reservation" >&2; exit 1; }
echo "PASS travelers and providers cannot cancel after the service starts or after check-in; admins can"

# 2. Promoción noche a noche: solo las noches cubiertas, redondeo único sobre el total, la primera como referencia.
rc_promo=$(as_user "$rc_owner" "select (public.connectical_provider_save_promotion(null, '$rc_room', 2500, date '$rc_today' + 20, date '$rc_today' + 21, 'Fim de semana', true)).id;")
rc_promo2=$(as_user "$rc_owner" "select (public.connectical_provider_save_promotion(null, '$rc_room', 1000, date '$rc_today' + 22, date '$rc_today' + 23, 'Semana', true)).id;")
rc_quote_row() { as_user "$rc_traveler" "select q.list_subtotal_cents || '|' || q.discount_cents || '|' || q.subtotal_cents || '|' || (q.traveler_total_cents = q.subtotal_cents + q.service_fee_cents) || '|' || coalesce((q.promotion_id = '$rc_promo')::text, 'none') || '|' || q.quote_version from public.connectical_create_quote('$rc_room', date '$rc_today' + $1, 1, $2, 600) q;"; }
# Entra el último día sin promoción: 3 noches, solo la tercera con 25 %.
[ "$(rc_quote_row 18 3)" = '30003|2500|27503|true|true|connectical-brl-v3-promo-nightly' ] || { echo "Stay entering a promotion: $(rc_quote_row 18 3)" >&2; exit 1; }
# Sale después del fin de la primera: noches 20 y 21 al 25 % (2 x 2500,25 = 5000,5 -> 5001), 22 y 23 al 10 %.
[ "$(rc_quote_row 20 4)" = '40004|7001|33003|true|true|connectical-brl-v3-promo-nightly' ] || { echo "Stay straddling two promotions: $(rc_quote_row 20 4)" >&2; exit 1; }
# Solo la noche 21 al 25 % y las 22-23 al 10 %; la noche 24 sin descuento.
[ "$(rc_quote_row 21 4)" = '40004|4500|35504|true|true|connectical-brl-v3-promo-nightly' ] || { echo "Stay straddling the promotion end: $(rc_quote_row 21 4)" >&2; exit 1; }
# Cruza el fin de la segunda promoción: solo la noche 23 al 10 % (referencia: la segunda, no la primera).
[ "$(rc_quote_row 23 2)" = '20002|1000|19002|true|false|connectical-brl-v3-promo-nightly' ] || { echo "Stay straddling the second promotion end: $(rc_quote_row 23 2)" >&2; exit 1; }
[ "$(rc_quote_row 24 2)" = '20002|0|20002|true|none|connectical-brl-v1' ] || { echo "Stay after the promotions was discounted: $(rc_quote_row 24 2)" >&2; exit 1; }
[ -n "$rc_promo2" ] || { echo "Second promotion not saved" >&2; exit 1; }
echo "PASS multi-night promotions discount only the nights they cover, rounded once on the total"

# Solapes insertados por SQL (save_promotion los rechaza): cada noche toma una sola promoción, la de inicio más reciente.
# Noche 21: la de 50 % que empieza el 21 sustituye a la de 25 % (no se suman); 20 al 25 %, 22-23 al 10 %:
# 2500,25 + 5000,5 + 2 x 1000,1 = 9500,95 -> 9501.
rc_overlap=$(rc_sql "insert into public.connectical_offer_promotions (offer_id, percent_off_bps, starts_on, ends_on, label, active) values ('$rc_room', 5000, date '$rc_today' + 21, date '$rc_today' + 21, 'Solape', true) returning id;")
[ "$(rc_quote_row 20 4)" = '40004|9501|30503|true|true|connectical-brl-v3-promo-nightly' ] || { echo "Overlapping promotions: $(rc_quote_row 20 4)" >&2; exit 1; }
# Mismo inicio que la primera (empate): una sola por noche, desempate por id; nunca 25 % + 90 %.
rc_tie=$(rc_sql "insert into public.connectical_offer_promotions (offer_id, percent_off_bps, starts_on, ends_on, label, active) values ('$rc_room', 9000, date '$rc_today' + 20, date '$rc_today' + 20, 'Empate', true) returning id;")
rc_tie_discount=$(as_user "$rc_traveler" "select discount_cents from public.connectical_create_quote('$rc_room', date '$rc_today' + 20, 1, 1, 600);")
case "$rc_tie_discount" in 2500|9001) ;; *) echo "Tied promotions stacked: $rc_tie_discount" >&2; exit 1 ;; esac
rc_sql "delete from public.connectical_offer_promotions where id in ('$rc_overlap', '$rc_tie');" >/dev/null
echo "PASS overlapping active promotions never stack: one per night, latest start wins; quote_version connectical-brl-v3-promo-nightly"

# 3a. Reembolso cerrado por la administración: desbloquea la eliminación; nadie más puede cerrarlo.
rc_q=$(as_user "$rc_refund_user" "select (public.connectical_create_quote('$rc_tour', date '$rc_today' + 8, 1, 1, 600)).id;")
rc_paid=$(as_user "$rc_refund_user" "select r.id || '|' || r.amount_cents from public.connectical_create_reservation_hold('$rc_q', gen_random_uuid()) r;")
rc_paid_id=${rc_paid%%|*}
[ "$(rc_sql "select (public.connectical_system_ingest_payment_event('lab', 'evt-rc-refund', '$rc_paid_id', 'payment_approved', ${rc_paid#*|}, 'BRL', 'pix', 'GW-RC')).outcome;")" = 'applied_confirmed' ] || { echo "Gateway payment not applied" >&2; exit 1; }
[ "$(rc_err "$admin_user" "select public.connectical_admin_settle_refund('$rc_paid_id', 'Sem reembolso');")" = 'refund_settle_not_allowed' ] || { echo "A confirmed reservation was settled" >&2; exit 1; }
as_user "$rc_refund_user" "select public.connectical_cancel_reservation('$rc_paid_id', 'Desisti');" >/dev/null
[ "$(rc_err "$rc_refund_user" "select public.connectical_delete_my_account('ELIMINAR');")" = 'account_has_pending_refunds' ] || { echo "Deletion allowed with an unrefunded paid cancellation" >&2; exit 1; }
as_user "$admin_user" "select public.connectical_admin_record_refund('$rc_paid_id', 1000, 'Reembolso parcial pela política', gen_random_uuid());" >/dev/null
[ "$(rc_err "$rc_refund_user" "select public.connectical_delete_my_account('ELIMINAR');")" = 'account_has_pending_refunds' ] || { echo "Deletion allowed after a partial refund that was not settled" >&2; exit 1; }
for rc_user in "$rc_refund_user" "$rc_owner"; do
  [ "$(rc_err "$rc_user" "select public.connectical_admin_settle_refund('$rc_paid_id', 'Encerrado');")" = 'permission_denied' ] || { echo "A non-admin settled a refund" >&2; exit 1; }
done
[ "$(rc_err "$admin_user" "select public.connectical_admin_settle_refund('$rc_paid_id', '   ');")" = 'invalid_refund_input' ] || { echo "Settlement without a note accepted" >&2; exit 1; }
rc_settled=$(as_user "$admin_user" "select refund_settled_at from public.connectical_admin_settle_refund('$rc_paid_id', 'Política: 1 dia antes, 10%');")
[ -n "$rc_settled" ] || { echo "Refund not settled" >&2; exit 1; }
[ "$(as_user "$admin_user" "select refund_settled_at from public.connectical_admin_settle_refund('$rc_paid_id', 'Outra nota');")" = "$rc_settled" ] || { echo "Repeated settlement changed the record" >&2; exit 1; }
[ "$(rc_sql "select (select count(*) from public.connectical_admin_audit_log where action = 'refund_settled' and target_id = '$rc_paid_id') || '|' || (select count(*) from public.connectical_reservation_events where reservation_id = '$rc_paid_id' and event_type = 'refund_settled');")" = '1|1' ] || { echo "Settlement not audited exactly once" >&2; exit 1; }
[ "$(as_user "$rc_refund_user" "select refund_settled_at is not null from public.connectical_list_reservations() where id = '$rc_paid_id';")" = 't' ] || { echo "Traveler cannot see the settlement" >&2; exit 1; }
# 3d. Una columna uuid generada no rompe el bucle de la lápida (se recalcula sola) y la comprobación final pasa.
rc_sql "create table public.rc_lab_generated (owner uuid, owner_copy uuid generated always as (owner) stored); insert into public.rc_lab_generated (owner) values ('$rc_refund_user');" >/dev/null
[ "$(as_user "$rc_refund_user" "select public.connectical_delete_my_account('ELIMINAR');")" = 't' ] || { echo "Deletion still blocked after the refund was settled" >&2; exit 1; }
[ "$(rc_sql "select (select count(*) from auth.users where id = '$rc_refund_user') || '|' || (select count(*) from public.rc_lab_generated where owner = owner_copy and owner <> '$rc_refund_user') || '|' || (select (traveler_user_id <> '$rc_refund_user') from public.connectical_reservations where id = '$rc_paid_id');")" = '0|1|true' ] || { echo "Deleted account left references behind" >&2; exit 1; }
rc_sql "drop table public.rc_lab_generated;" >/dev/null
# Un pago simulado cancelado sin reembolso no es dinero por devolver.
rc_sim=$(rc_book "$rc_sim_user" 9 approved)
as_user "$rc_sim_user" "select public.connectical_cancel_reservation('$rc_sim', 'Desisti');" >/dev/null
[ "$(as_user "$rc_sim_user" "select public.connectical_delete_my_account('DELETE');")" = 't' ] || { echo "A simulated payment blocked the deletion as a pending refund" >&2; exit 1; }
echo "PASS settle_refund is admin-only, idempotent and audited, unblocks deletion; simulated payments and generated uuid columns do not block it"

# 3b. Un pago pendiente de los últimos 7 días bloquea la eliminación aunque la reserva ya no esté activa.
rc_pending=$(rc_book "$rc_pending_user" 10 pending)
as_user "$rc_pending_user" "select public.connectical_cancel_reservation('$rc_pending', 'Desisti');" >/dev/null
[ "$(rc_err "$rc_pending_user" "select public.connectical_delete_my_account('ELIMINAR');")" = 'account_has_pending_payments' ] || { echo "Deletion allowed with a recent pending payment" >&2; exit 1; }
[ "$(rc_err "$rc_owner" "select public.connectical_delete_my_account('ELIMINAR');")" = 'provider_has_active_reservations' ] || { echo "Provider deletion not refused with active reservations" >&2; exit 1; }
rc_sql "update public.connectical_reservations set updated_at = now() - interval '8 days' where id = '$rc_pending';" >/dev/null
[ "$(as_user "$rc_pending_user" "select public.connectical_delete_my_account('ELIMINAR');")" = 't' ] || { echo "An old pending payment still blocks the deletion" >&2; exit 1; }
echo "PASS a pending payment from the last 7 days blocks account deletion"

# 4. Sin modo de pago (producción sin pasarela) no se retiene cupo.
rc_q=$(as_user "$rc_traveler" "select (public.connectical_create_quote('$rc_tour', date '$rc_today' + 11, 1, 1, 600)).id;")
rc_sql "update public.connectical_settings set value = '\"production\"' where key = 'environment';" >/dev/null
[ "$(as_user "$rc_traveler" "select public.connectical_payment_mode();")" = 'unavailable' ] || { echo "Payment mode not unavailable" >&2; exit 1; }
[ "$(rc_err "$rc_traveler" "select public.connectical_create_reservation_hold('$rc_q', gen_random_uuid());")" = 'simulated_payments_disabled' ] || { echo "Hold accepted without a payment path" >&2; exit 1; }
[ "$(rc_sql "select held_units from public.connectical_inventory where offer_id = '$rc_tour' and service_date = date '$rc_today' + 11;")" = '0' ] || { echo "Refused hold kept inventory" >&2; exit 1; }
rc_sql "update public.connectical_settings set value = '\"lab\"' where key = 'environment';" >/dev/null
[ "$(as_user "$rc_traveler" "select (public.connectical_create_reservation_hold('$rc_q', gen_random_uuid())).status;")" = 'held' ] || { echo "Hold refused in the lab" >&2; exit 1; }
echo "PASS reservation holds are refused when the server has no payment mode"

# 3c. El proveedor cierra su cuenta cuando la administración atiende sus reservas (bloqueos en el orden nuevo).
for rc_id in $(rc_sql "select string_agg(id::text, ' ') from public.connectical_reservations where provider_id = '$rc_provider' and status in ('held', 'pending_payment', 'confirmed');"); do
  as_user "$admin_user" "select public.connectical_cancel_reservation('$rc_id', 'Fechamento do negócio');" >/dev/null
done
[ "$(as_user "$rc_owner" "select public.connectical_delete_my_account('ELIMINAR');")" = 't' ] || { echo "Provider deletion failed" >&2; exit 1; }
[ "$(rc_sql "select (not p.active) || '|' || (select count(*) from public.connectical_offers where provider_id = p.id and published) from public.connectical_providers p where p.id = '$rc_provider';")" = 'true|0' ] || { echo "Deleted provider left the business open" >&2; exit 1; }
echo "PASS a provider deletes the account once admins handle its reservations: business closed, offers unpublished"

# 3e/3f. Proveedor aprobado antes de eliminar: la eliminación lo trata como proveedor y lo cierra entero.
rc_applicant='e1000000-0000-4000-8000-000000000006'
rc_racer='e1000000-0000-4000-8000-000000000007'
rc_late_applicant='e1000000-0000-4000-8000-000000000008'
rc_sql "insert into auth.users (id, email) values ('$rc_applicant', 'rc6@example.com'), ('$rc_racer', 'rc7@example.com'), ('$rc_late_applicant', 'rc8@example.com');" >/dev/null
for rc_user in "$rc_applicant" "$rc_racer" "$rc_late_applicant"; do
  as_user "$rc_user" "select public.connectical_ensure_profile();" >/dev/null
done
rc_apply="select public.connectical_submit_provider_application('Pousada RC', 'pousadas', 'Rita Costa', '+55 22 98888-0000', 'rita@example.com', 'Centro', '')"
rc_app=$(as_user "$rc_applicant" "$rc_apply;")
rc_new_provider=$(as_user "$admin_user" "select provider_id from public.connectical_admin_review_provider_application('$rc_app', 'approved', 'ok', 1000);")
rc_sql "insert into public.connectical_offers (provider_id, category, title, base_price_cents, price_mode, published) values ('$rc_new_provider', 'pousadas', 'RC nova', 10000, 'night', true);" >/dev/null
[ "$(as_user "$rc_applicant" "select public.connectical_delete_my_account('ELIMINAR');")" = 't' ] || { echo "Deletion of a freshly approved provider failed" >&2; exit 1; }
[ "$(rc_sql "select (not p.active) || '|' || (p.owner_user_id <> '$rc_applicant') || '|' || (select count(*) from public.connectical_offers where provider_id = p.id and published) from public.connectical_providers p where p.id = '$rc_new_provider';")" = 'true|true|0' ] || { echo "Approved provider left active after deletion" >&2; exit 1; }
# La solicitud pendiente queda rechazada al eliminar; aprobarla después no crea un proveedor de la lápida.
rc_late_app=$(as_user "$rc_late_applicant" "$rc_apply;")
[ "$(as_user "$rc_late_applicant" "select public.connectical_delete_my_account('ELIMINAR');")" = 't' ] || { echo "Deletion with a pending application failed" >&2; exit 1; }
[ "$(rc_err "$admin_user" "select public.connectical_admin_review_provider_application('$rc_late_app', 'approved', 'ok', 1000);")" = 'application_already_reviewed' ] || { echo "Application of a deleted account approved" >&2; exit 1; }
# Carrera real: otra transacción crea el proveedor después de la primera lectura y antes del bloqueo de auth.users
# (su inserción retiene FOR KEY SHARE sobre la fila). Al confirmar, la eliminación lo ve al releer y aborta.
docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres -c "begin; insert into public.connectical_providers (owner_user_id, name, country_code, commission_rate_bps) values ('$rc_racer', 'RC carrera', 'BR', 1000); select 'rc-race', pg_sleep(3); commit;" >"$workdir/race.out" 2>&1 &
rc_race_pid=$!
rc_wait=0
until [ "$(rc_sql "select count(*) from pg_stat_activity where state = 'active' and wait_event = 'PgSleep' and query like '%rc-race%' and pid <> pg_backend_pid();")" = '1' ]; do
  rc_wait=$((rc_wait + 1)); [ "$rc_wait" -le 100 ] || { echo "Race session did not start" >&2; exit 1; }; sleep 0.05
done
rc_race_err=$(rc_err "$rc_racer" "select public.connectical_delete_my_account('ELIMINAR');")
wait "$rc_race_pid" || { cat "$workdir/race.out" >&2; echo "Race session failed" >&2; exit 1; }
[ "$rc_race_err" = 'account_state_changed' ] || { echo "Deletion did not notice the provider created meanwhile: $rc_race_err" >&2; exit 1; }
[ "$(rc_sql "select (select count(*) from auth.users where id = '$rc_racer') || '|' || (select count(*) from public.connectical_providers where owner_user_id = '$rc_racer' and active);")" = '1|1' ] || { echo "Aborted deletion changed the account" >&2; exit 1; }
echo "PASS deletion closes a provider approved before it, rejects pending applications and aborts if a provider appears meanwhile"

# 3g. Quien fue administrador y moderó fotos puede eliminar su cuenta; moderated_by pasa a la lápida.
rc_former_admin='e1000000-0000-4000-8000-000000000009'
rc_sql "insert into auth.users (id, email) values ('$rc_former_admin', 'rc9@example.com');" >/dev/null
as_user "$rc_former_admin" "select public.connectical_ensure_profile();" >/dev/null
rc_media=$(rc_sql "insert into public.connectical_offer_media (offer_id, storage_key, url, content_type, byte_size, width, height, alt_text) values ('$rc_tour', 'offers/$rc_tour/rc-moderated.jpg', 'https://cdn.example/media/offers/$rc_tour/rc-moderated.jpg', 'image/jpeg', 2000, 1200, 900, 'Passeio') returning id;")
rc_sql "update public.connectical_profiles set role = 'admin' where user_id = '$rc_former_admin';" >/dev/null
as_user "$rc_former_admin" "select public.connectical_admin_set_media_moderation('$rc_media', 'approved', '');" >/dev/null
rc_sql "update public.connectical_profiles set role = 'traveler' where user_id = '$rc_former_admin';" >/dev/null
[ "$(rc_sql "select moderated_by from public.connectical_offer_media where id = '$rc_media';")" = "$rc_former_admin" ] || { echo "Photo not moderated by the admin" >&2; exit 1; }
# Un cliente no puede poner la marca de eliminación ni consultarla, y sin ella el guardián sigue cerrado aunque la
# sesión sea la del moderador y el destino una lápida.
rc_fake_tomb='e1000000-0000-4000-8000-0000000000aa'
rc_sql "insert into auth.users (id, email) values ('$rc_fake_tomb', 'deleted+$rc_fake_tomb@deleted.invalid');" >/dev/null
if docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','$rc_former_admin',false); insert into public.connectical_account_deletion_marks (txid, user_id) values (txid_current(), '$rc_former_admin');" >/dev/null 2>&1; then
  echo "A client wrote the account deletion mark" >&2; exit 1
fi
if docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres -c "set session authorization integration_session; set role authenticated; select set_config('request.jwt.claim.sub','$rc_former_admin',false); select public.connectical_account_deletion_in_progress('$rc_former_admin');" >/dev/null 2>&1; then
  echo "A client called the account deletion probe" >&2; exit 1
fi
if docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres -c "select set_config('request.jwt.claim.sub','$rc_former_admin',false); update public.connectical_offer_media set moderated_by = '$rc_fake_tomb' where id = '$rc_media';" >/dev/null 2>&1; then
  echo "The former moderator moved moderated_by without an account deletion in progress" >&2; exit 1
fi
rc_sql "delete from auth.users where id = '$rc_fake_tomb';" >/dev/null
[ "$(as_user "$rc_former_admin" "select public.connectical_delete_my_account('ELIMINAR');")" = 't' ] || { echo "A former admin who moderated photos could not delete the account" >&2; exit 1; }
[ "$(rc_sql "select m.moderation_status || '|' || (u.email = 'deleted+' || u.id::text || '@deleted.invalid') from public.connectical_offer_media m join auth.users u on u.id = m.moderated_by where m.id = '$rc_media';")" = 'approved|true' ] || { echo "Moderation record not moved to the tombstone" >&2; exit 1; }
echo "PASS a former admin who moderated photos can delete the account; the guard still refuses other sessions"

# Anonymous catalog: visitors without a session read published, visible offers and their inventory.
anon_read() { docker exec "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres -c "set role anon; $1" 2>&1 | tail -1; }
anon_offers=$(anon_read "select count(*) from public.connectical_offers;")
anon_inventory=$(anon_read "select count(*) from public.connectical_inventory;")
anon_suspended=$(anon_read "select count(*) from public.connectical_offers where moderation_status <> 'approved' or not published;")
case "$anon_offers|$anon_inventory" in
  *ERROR*|0\|*|*\|0) echo "Anonymous catalog read failed: offers=$anon_offers inventory=$anon_inventory" >&2; exit 1 ;;
esac
[ "$anon_suspended" = '0' ] || { echo "Anonymous visitors see hidden offers: $anon_suspended" >&2; exit 1; }
echo "PASS visitors without a session read published offers and inventory, never hidden ones"

# The read-only checklist operators paste into the trial tenant must pass here too.
verify_failed=$(docker exec -i "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  < "$PWD/supabase/checks/verify_migrations.sql" | grep -v '|t$' || true)
verify_rows=$(docker exec -i "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d postgres \
  < "$PWD/supabase/checks/verify_migrations.sql" | grep -c '|t$' || true)
[ -z "$verify_failed" ] && [ "$verify_rows" -ge 10 ] || { echo "verify_migrations.sql failed: $verify_failed ($verify_rows ok)" >&2; exit 1; }
echo "PASS supabase/checks/verify_migrations.sql reports every invariant as ok"
echo "Shared PostgreSQL integration test passed"
