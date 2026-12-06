-- Endurecimiento previo al RC 1.0 (dos auditorías independientes). Aplicar después de 202612040002.
--
-- 202612040001 y 202612040002 se están ensayando tal cual: esta migración no las edita, redefine aquí las funciones
-- afectadas con su cuerpo completo (copiado de la última definición) y los cambios marcados.
--
--   1. connectical_cancel_reservation: una reserva confirmada ya no la cancela el turista ni el proveedor una vez
--      empezado el servicio (fecha de Búzios >= service_date) o hecho el check-in. La administración sí puede.
--   2. connectical_create_quote: la promoción se aplica noche a noche (la vigente cada día), no la del día de entrada a
--      toda la estancia. Se redondea una sola vez sobre el descuento total, como antes. Como mucho una promoción por
--      noche aunque haya solapes (la de inicio más reciente). quote_version 'connectical-brl-v3-promo-nightly'.
--   3. connectical_delete_my_account:
--      a. un reembolso parcial o nulo decidido por la administración ya no bloquea para siempre: la administración lo
--         da por cerrado (connectical_admin_settle_refund, columna refund_settled_at). Las reservas con pago simulado
--         no cuentan como dinero por devolver;
--      b. un pago pendiente o que requiere acción en los últimos 7 días bloquea (la pasarela aún puede aprobarlo);
--      c. orden de bloqueos igual que al reservar (ofertas antes que filas), y el proveedor FOR NO KEY UPDATE, que no
--         choca con el bloqueo de clave foránea de una inserción: evita el interbloqueo con una reserva simultánea;
--      d. el bucle dinámico salta columnas generadas y comprueba al final que ninguna columna uuid conserva el id;
--      e. tras bloquear auth.users vuelve a leer el proveedor: si cambió desde la primera lectura (alguien lo creó
--         entretanto), aborta con 'account_state_changed' (40001, se puede reintentar);
--      f. connectical_admin_review_provider_application toma el mismo bloqueo consultivo de cuenta que la eliminación,
--         así que una aprobación y una eliminación de la misma persona se ejecutan una tras otra;
--      g. el guardián de moderación de fotos deja que la eliminación pase moderated_by de quien fue administrador a su
--         lápida (antes fallaba con permission_denied).
--   4. connectical_create_reservation_hold: sin modo de pago (connectical_payment_mode() = 'unavailable', es decir,
--      producción sin pasarela) no se retiene cupo. El laboratorio y las pruebas marcan environment = 'lab' y
--      encienden el interruptor, así que siguen reservando.

-- 1. Cancelación ---------------------------------------------------------------------------------------------

-- Igual que en 202611140010, salvo la regla de servicio empezado para quien no es administrador.
create or replace function public.connectical_cancel_reservation(p_reservation_id uuid, p_reason text)
returns public.connectical_reservations
language plpgsql security definer
set search_path = public, auth
as $$
declare
  v_reservation public.connectical_reservations;
  v_is_traveler boolean;
begin
  if auth.uid() is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  select * into v_reservation from public.connectical_reservations
    where id = p_reservation_id;
  if not found then raise exception 'reservation_not_found' using errcode = 'P0002'; end if;
  v_is_traveler := v_reservation.traveler_user_id = auth.uid();
  if not v_is_traveler
     and not exists (select 1 from public.connectical_providers p
       where p.id = v_reservation.provider_id and p.owner_user_id = auth.uid())
     and not public.connectical_is_admin() then
    raise exception 'permission_denied' using errcode = '42501';
  end if;
  perform public.connectical_lock_offer(v_reservation.offer_id);
  select * into v_reservation from public.connectical_reservations
    where id = p_reservation_id for update;
  -- Nuevo: con el servicio empezado (día de Búzios) o el check-in hecho, solo la administración cancela; el turista o
  -- el proveedor abren una incidencia.
  if v_reservation.status = 'confirmed'
     and (public.connectical_today() >= v_reservation.service_date or v_reservation.checked_in_at is not null)
     and not public.connectical_is_admin() then
    raise exception 'reservation_already_started' using errcode = '55000';
  end if;
  if v_reservation.status in ('held', 'pending_payment') then
    perform public.connectical_adjust_stay_inventory(
      v_reservation.offer_id, v_reservation.service_date, v_reservation.nights,
      -v_reservation.quantity, 0);
  elsif v_reservation.status = 'confirmed' then
    perform public.connectical_adjust_stay_inventory(
      v_reservation.offer_id, v_reservation.service_date, v_reservation.nights,
      0, -v_reservation.quantity);
  end if;
  if v_reservation.status in ('held', 'pending_payment', 'confirmed') then
    update public.connectical_reservations set status = 'cancelled', hold_expires_at = null,
      updated_at = now() where id = p_reservation_id returning * into v_reservation;
    insert into public.connectical_reservation_events (reservation_id, actor_user_id, event_type, details)
      values (v_reservation.id, auth.uid(), 'reservation_cancelled', jsonb_build_object('reason', p_reason));
  end if;
  return public.connectical_redact_reservation(v_reservation);
end;
$$;

revoke all on function public.connectical_cancel_reservation(uuid, text) from public, anon;
grant execute on function public.connectical_cancel_reservation(uuid, text) to authenticated;

-- 2. Promoción noche a noche ---------------------------------------------------------------------------------

-- Igual que en 202611160006, salvo el descuento: suma, para cada noche d en [service_date, service_date + nights),
-- el porcentaje de la promoción vigente ese día y redondea una vez el total. save_promotion impide los solapes, pero
-- si los hubiera (SQL del operador, datos antiguos) cada noche toma una sola: la de inicio más reciente, como el
-- antiguo «order by starts_on desc limit 1» (y el id para desempatar). promotion_id guarda la promoción de la primera noche con descuento (la que la app muestra al elegir la
-- fecha); si la estancia cruza dos promociones, la segunda no queda referenciada, pero el importe sí la incluye.
-- Una oferta que no es por noche tiene una sola noche: el resultado es el mismo que antes. Con descuento, la versión
-- de cotización pasa a 'connectical-brl-v3-promo-nightly' para distinguir en el historial las cotizaciones noche a
-- noche de las 'connectical-brl-v2-promo' (promoción del día de entrada a toda la estancia).
create or replace function public.connectical_create_quote(
  p_offer_id uuid,
  p_service_date date,
  p_quantity integer,
  p_nights integer,
  p_service_fee_rate_bps integer
)
returns public.connectical_quotes
language plpgsql security definer
set search_path = public, auth
as $$
declare
  v_offer public.connectical_offers;
  v_provider public.connectical_providers;
  v_quote public.connectical_quotes;
  v_rate integer;
  v_source text;
  v_category_rate integer;
  v_promotion_id uuid;
  v_night_list numeric;
  v_list numeric;
  v_discount numeric := 0;
  v_subtotal numeric;
  v_fee numeric;
  v_commission numeric;
begin
  if auth.uid() is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if p_quantity <= 0 or p_nights <= 0 or p_nights > 30 or p_service_fee_rate_bps not in (400, 600, 800) then
    raise exception 'invalid_quote_input' using errcode = '22023';
  end if;
  if p_service_date is null or p_service_date < public.connectical_today() then
    raise exception 'service_date_in_past' using errcode = '22023';
  end if;
  select * into v_offer from public.connectical_offers
    where id = p_offer_id and published = true and moderation_status = 'approved';
  if not found then raise exception 'offer_not_found' using errcode = 'P0002'; end if;
  if v_offer.price_mode <> 'night' and p_nights <> 1 then
    raise exception 'invalid_quote_input' using errcode = '22023';
  end if;
  if p_quantity < v_offer.min_quantity or p_quantity > coalesce(v_offer.max_quantity, p_quantity) then
    raise exception 'quantity_out_of_range' using errcode = '22023';
  end if;
  select * into v_provider from public.connectical_providers
    where id = v_offer.provider_id and active = true;
  if not found then raise exception 'provider_inactive' using errcode = 'P0002'; end if;

  select rate_bps into v_category_rate from public.connectical_provider_category_rates
    where provider_id = v_provider.id and category = v_offer.category;
  if v_offer.commission_rate_bps is not null then
    v_rate := v_offer.commission_rate_bps; v_source := 'offer';
  elsif v_category_rate is not null then
    v_rate := v_category_rate; v_source := 'provider_category';
  else
    v_rate := v_provider.commission_rate_bps; v_source := 'provider';
  end if;

  v_night_list := v_offer.base_price_cents::numeric * p_quantity::numeric;
  v_list := v_night_list * p_nights::numeric;
  -- Nuevo: descuento por noche (la división entre 10000 es exacta en numeric; se redondea solo el total).
  select coalesce(sum(v_night_list * d.percent_off_bps::numeric / 10000), 0),
         (array_agg(d.id order by d.night))[1]
    into v_discount, v_promotion_id
    from (select distinct on (n.night) n.night, p.id, p.percent_off_bps
            from generate_series(0, p_nights - 1) as n(night)
            join public.connectical_offer_promotions p
              on p.offer_id = v_offer.id and p.active and p_service_date + n.night between p.starts_on and p.ends_on
           order by n.night, p.starts_on desc, p.id) d;
  v_discount := round(v_discount);
  v_subtotal := v_list - v_discount;
  v_fee := round(v_subtotal * p_service_fee_rate_bps::numeric / 10000);
  v_commission := round(v_subtotal * v_rate::numeric / 10000);
  if v_list > 2147483647
     or v_fee > 2147483647
     or v_commission > 2147483647
     or v_subtotal + v_fee > 2147483647 then
    raise exception 'quote_amount_out_of_range' using errcode = '22003';
  end if;
  insert into public.connectical_quotes (
    traveler_user_id, offer_id, service_date, quantity, nights,
    subtotal_cents, service_fee_rate_bps, service_fee_cents, traveler_total_cents,
    provider_commission_rate_bps, provider_commission_cents, quote_version,
    list_subtotal_cents, discount_cents, promotion_id, provider_commission_source
  ) values (
    auth.uid(), v_offer.id, p_service_date, p_quantity, p_nights,
    v_subtotal::integer, p_service_fee_rate_bps, v_fee::integer, (v_subtotal + v_fee)::integer,
    v_rate,
    v_commission::integer,
    case when v_promotion_id is null then 'connectical-brl-v1' else 'connectical-brl-v3-promo-nightly' end,
    v_list::integer, v_discount::integer, v_promotion_id, v_source
  ) returning * into v_quote;
  -- Quien cotiza es el turista: la comisión es un acuerdo entre proveedor y plataforma.
  if not public.connectical_is_admin() then
    v_quote.provider_commission_rate_bps := null;
    v_quote.provider_commission_cents := null;
    v_quote.provider_commission_source := null;
  end if;
  return v_quote;
end;
$$;

revoke all on function public.connectical_create_quote(uuid, date, integer, integer, integer) from public, anon;
grant execute on function public.connectical_create_quote(uuid, date, integer, integer, integer) to authenticated;

-- 3a. Reembolso dado por cerrado --------------------------------------------------------------------------------

-- La administración decide cuánto devolver (puede ser parte o nada, según la política); cuando ya no habrá más
-- reembolsos de una reserva cancelada con cobro, la marca. No mueve dinero ni cambia el estado de la reserva.
alter table public.connectical_reservations add column if not exists refund_settled_at timestamptz;

-- Los clientes no leen la tabla directamente (202611140005), pero la columna se concede como las demás de estado.
grant select (refund_settled_at) on public.connectical_reservations to authenticated;

create or replace function public.connectical_admin_settle_refund(p_reservation_id uuid, p_note text)
returns public.connectical_reservations
language plpgsql security definer
set search_path = public, auth
as $$
declare
  v_reservation public.connectical_reservations;
begin
  if auth.uid() is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if not public.connectical_is_admin() then raise exception 'permission_denied' using errcode = '42501'; end if;
  if p_note is null or char_length(btrim(p_note)) not between 1 and 500 then
    raise exception 'invalid_refund_input' using errcode = '22023';
  end if;
  select * into v_reservation from public.connectical_reservations
    where id = p_reservation_id for update;
  if not found then raise exception 'reservation_not_found' using errcode = 'P0002'; end if;
  -- Repetirla no cambia nada (ni la fecha ni la nota originales).
  if v_reservation.refund_settled_at is not null then return v_reservation; end if;
  if v_reservation.status <> 'cancelled' or v_reservation.payment_status is distinct from 'approved' then
    raise exception 'refund_settle_not_allowed' using errcode = 'P0001';
  end if;

  update public.connectical_reservations set refund_settled_at = now(), updated_at = now()
    where id = p_reservation_id returning * into v_reservation;
  insert into public.connectical_reservation_events (reservation_id, actor_user_id, event_type, details)
    values (v_reservation.id, auth.uid(), 'refund_settled', jsonb_build_object(
      'refund_total_cents', v_reservation.refund_cents, 'note', btrim(p_note)));
  insert into public.connectical_admin_audit_log (actor_user_id, action, target_table, target_id, details)
    values (auth.uid(), 'refund_settled', 'connectical_reservations', v_reservation.id::text, jsonb_build_object(
      'amount_cents', v_reservation.amount_cents, 'refund_cents', v_reservation.refund_cents, 'note', btrim(p_note)));
  return v_reservation;
end;
$$;

revoke all on function public.connectical_admin_settle_refund(uuid, text) from public, anon;
grant execute on function public.connectical_admin_settle_refund(uuid, text) to authenticated;

-- 3. Eliminación de la cuenta -----------------------------------------------------------------------------------

-- Marca de «eliminación en curso» por transacción (3g). InsForge rechaza cualquier migración que mencione la función
-- de configuración de sesión de PostgreSQL, así que la marca es una fila con el txid de la transacción: la escribe
-- connectical_delete_my_account, la borra al terminar y, si algo falla, desaparece con el rollback. Ningún cliente
-- puede leerla ni escribirla.
create table if not exists public.connectical_account_deletion_marks (
  txid bigint primary key,
  user_id uuid not null,
  created_at timestamptz not null default now()
);
alter table public.connectical_account_deletion_marks enable row level security;
revoke all on table public.connectical_account_deletion_marks from public, anon, authenticated;

-- ¿Esta transacción está eliminando la cuenta p_user_id? Solo puede ser cierto dentro de connectical_delete_my_account.
create or replace function public.connectical_account_deletion_in_progress(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.connectical_account_deletion_marks
    where txid = txid_current() and user_id = p_user_id
  );
$$;
revoke all on function public.connectical_account_deletion_in_progress(uuid) from public, anon, authenticated;

-- Igual que en 202612040001, con los cambios 3a-3g marcados «Nuevo».
create or replace function public.connectical_delete_my_account(p_confirmation text)
returns boolean
language plpgsql security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_tombstone uuid := gen_random_uuid();
  v_email text;
  v_role text;
  v_provider_id uuid;
  v_col record;
  v_left boolean;
begin
  if v_uid is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if upper(btrim(coalesce(p_confirmation, ''))) not in ('ELIMINAR', 'EXCLUIR', 'DELETE') then
    raise exception 'account_deletion_not_confirmed' using errcode = '22023';
  end if;

  -- Serializa dos peticiones de la misma cuenta.
  perform pg_advisory_xact_lock(hashtextextended('connectical_delete_account:' || v_uid::text, 0));

  -- Nuevo: primero los bloqueos de oferta (en orden fijo), como hace connectical_create_reservation_hold antes de
  -- insertar una reserva que bloquea por clave foránea al proveedor y al turista. Al revés, una reserva simultánea
  -- y esta eliminación podían esperarse mutuamente.
  select id into v_provider_id from public.connectical_providers where owner_user_id = v_uid;
  if v_provider_id is not null then
    perform public.connectical_lock_offer(o.id)
      from (select id from public.connectical_offers where provider_id = v_provider_id order by id) o;
  end if;

  -- El bloqueo de la fila de auth.users choca con el de clave foránea que toma cualquier inserción que la
  -- referencie (una reserva nueva, una incidencia): esas esperan y fallan al desaparecer el usuario.
  select email into v_email from auth.users where id = v_uid for update;
  if not found then raise exception 'authentication_required' using errcode = '28000'; end if;
  -- Nuevo (3e): la primera lectura del proveedor no tenía bloqueo. Un proveedor creado entretanto (su inserción toma
  -- FOR KEY SHARE sobre esta fila de auth.users, así que aquí ya está confirmado y visible) quedaría activo a nombre
  -- de la lápida si se borrara la cuenta como si fuera solo de turista. Se aborta y la app puede reintentar.
  if (select id from public.connectical_providers where owner_user_id = v_uid) is distinct from v_provider_id then
    raise exception 'account_state_changed' using errcode = '40001';
  end if;
  select role into v_role from public.connectical_profiles where user_id = v_uid for update;
  if v_role = 'admin' then raise exception 'admin_cannot_delete_account' using errcode = '42501'; end if;
  -- Nuevo: FOR NO KEY UPDATE no choca con el bloqueo de clave foránea (FOR KEY SHARE) de una inserción.
  if v_provider_id is not null then
    perform 1 from public.connectical_providers where id = v_provider_id for no key update;
  end if;

  if exists (
    select 1 from public.connectical_reservations r
    where r.traveler_user_id = v_uid
      and ((r.status in ('held', 'pending_payment') and (r.hold_expires_at is null or r.hold_expires_at > now()))
        or (r.status = 'confirmed' and r.service_date + r.nights >= public.connectical_today()))
  ) then
    raise exception 'account_has_active_reservations' using errcode = '55000';
  end if;
  if v_provider_id is not null and exists (
    select 1 from public.connectical_reservations r
    where r.provider_id = v_provider_id
      and ((r.status in ('held', 'pending_payment') and (r.hold_expires_at is null or r.hold_expires_at > now()))
        or (r.status = 'confirmed' and r.service_date + r.nights >= public.connectical_today()))
  ) then
    raise exception 'provider_has_active_reservations' using errcode = '55000';
  end if;

  -- Nuevo: un pago que quedó pendiente o pidiendo acción en los últimos 7 días puede aprobarse aún en la pasarela
  -- aunque la retención ya venciera o se cancelara (cualquier estado).
  if exists (
    select 1 from public.connectical_reservations r
    where (r.traveler_user_id = v_uid or (v_provider_id is not null and r.provider_id = v_provider_id))
      and r.payment_status in ('pending', 'requires_action')
      and r.updated_at > now() - interval '7 days'
  ) then
    raise exception 'account_has_pending_payments' using errcode = '55000';
  end if;

  -- Nuevo: no cuenta un reembolso que la administración dio por cerrado ni un pago simulado (no hubo dinero).
  if exists (
    select 1 from public.connectical_reservations r
    where (r.traveler_user_id = v_uid or (v_provider_id is not null and r.provider_id = v_provider_id))
      and ((r.status = 'cancelled' and r.payment_status = 'approved' and r.refund_cents < r.amount_cents
            and r.refund_settled_at is null and not r.payment_simulated)
        or exists (select 1 from public.connectical_payment_events e
                   where e.reservation_id = r.id and e.needs_review and e.kind = 'payment_approved'
                     and e.received_at > now() - interval '180 days'))
  ) then
    raise exception 'account_has_pending_refunds' using errcode = '55000';
  end if;

  if exists (
    select 1 from public.connectical_incidents i
    where i.status in ('open', 'in_progress')
      and (i.reporter_user_id = v_uid
        or (v_provider_id is not null and i.reservation_id in (
          select r.id from public.connectical_reservations r where r.provider_id = v_provider_id)))
  ) then
    raise exception 'account_has_open_incidents' using errcode = '55000';
  end if;

  if v_provider_id is not null then
    update public.connectical_offers set published = false where provider_id = v_provider_id and published;
    update public.connectical_providers
      set active = false, public_description = '', neighborhood = '', updated_at = now()
      where id = v_provider_id;
    update public.connectical_offer_posts
      set status = case when status = 'pending' then 'rejected' else status end,
          moderation_note = case when status = 'pending' then 'Cuenta eliminada' else moderation_note end,
          link_url = null, link_platform = null, updated_at = now()
      where provider_id = v_provider_id;
  end if;

  update public.connectical_profiles set display_name = 'Cuenta eliminada' where user_id = v_uid;
  update public.connectical_provider_applications
    set status = case when status = 'pending' then 'rejected' else status end,
        review_note = case when status = 'pending' then 'Cuenta eliminada' else review_note end,
        reviewed_at = case when status = 'pending' then now() else reviewed_at end,
        contact_name = 'Cuenta eliminada', contact_phone = '00000000', contact_email = 'deleted@deleted.invalid',
        location = 'Eliminada', description = '', updated_at = now()
    where applicant_user_id = v_uid;
  update public.connectical_incidents
    set description = 'Texto eliminado junto con la cuenta.', updated_at = now()
    where reporter_user_id = v_uid;
  update public.connectical_reservation_events
    set details = jsonb_set(details, '{reason}', '"Texto eliminado junto con la cuenta."'::jsonb)
    where actor_user_id = v_uid and details ? 'reason' and event_type = 'reservation_cancelled';
  delete from auth.email_otps where lower(email) = lower(v_email);

  -- Nuevo (3g): el guardián de moderación de fotos admite que moderated_by pase de esta cuenta a la lápida.
  insert into public.connectical_account_deletion_marks (txid, user_id) values (txid_current(), v_uid)
    on conflict (txid) do update set user_id = excluded.user_id, created_at = now();

  insert into auth.users (id, email, password, email_verified, profile, metadata)
  values (v_tombstone, 'deleted+' || v_tombstone::text || '@deleted.invalid', null, false, '{}'::jsonb, '{}'::jsonb);

  -- Toda columna uuid de las tablas de public.* (con o sin clave foránea, incluidas las futuras) que guarde el uuid
  -- de la cuenta pasa a la lápida. Va al final para cubrir también lo que los disparadores de auditoría acaban de
  -- escribir con auth.uid() como actor. Los uuid son aleatorios: el valor solo puede ser esta cuenta.
  -- Nuevo: sin columnas generadas (no admiten UPDATE; se recalculan solas).
  for v_col in
    select n.nspname as sch, t.relname as tbl, a.attname as col
    from pg_attribute a
    join pg_class t on t.oid = a.attrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public' and t.relkind in ('r', 'p') and a.attnum > 0 and not a.attisdropped
      and a.atttypid = 'uuid'::regtype and a.attgenerated = ''
      -- La marca de esta eliminación tiene que seguir apuntando a la cuenta hasta el final (la consulta el guardián
      -- de fotos durante este mismo bucle) y se borra después.
      and t.relname <> 'connectical_account_deletion_marks'
    order by t.relname, a.attname
  loop
    execute format('update %I.%I set %I = $1 where %I = $2', v_col.sch, v_col.tbl, v_col.col, v_col.col)
      using v_tombstone, v_uid;
  end loop;
  -- Nuevo: comprobación final, incluidas las columnas generadas. Si alguna conserva el uuid (un disparador que lo
  -- reescribe, una columna generada a partir de él), se deshace todo antes de borrar el usuario.
  for v_col in
    select n.nspname as sch, t.relname as tbl, a.attname as col
    from pg_attribute a
    join pg_class t on t.oid = a.attrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public' and t.relkind in ('r', 'p') and a.attnum > 0 and not a.attisdropped
      and a.atttypid = 'uuid'::regtype
      and t.relname <> 'connectical_account_deletion_marks'
  loop
    execute format('select exists (select 1 from %I.%I where %I = $1)', v_col.sch, v_col.tbl, v_col.col)
      into v_left using v_uid;
    if v_left then
      raise exception 'account_deletion_incomplete' using errcode = 'P0001',
        detail = format('%I.%I.%I', v_col.sch, v_col.tbl, v_col.col);
    end if;
  end loop;
  update public.connectical_admin_audit_log set target_id = v_tombstone::text where target_id = v_uid::text;

  delete from auth.users where id = v_uid;
  delete from public.connectical_account_deletion_marks where txid = txid_current();

  insert into public.connectical_admin_audit_log (actor_user_id, action, target_table, target_id, details)
  values (null, 'account_deleted', 'auth.users', v_tombstone::text,
          jsonb_build_object('provider_closed', v_provider_id is not null));
  return true;
end;
$$;

revoke all on function public.connectical_delete_my_account(text) from public, anon;
grant execute on function public.connectical_delete_my_account(text) to authenticated;

-- 3f. Aprobación de proveedor serializada con la eliminación ------------------------------------------------------

-- Igual que en 202611150001, salvo el bloqueo consultivo de la cuenta solicitante (el mismo que toma
-- connectical_delete_my_account antes de nada). Sin él, una aprobación simultánea podía crear el proveedor después
-- de que la eliminación lo leyera (3e lo detecta y aborta) o interbloquearse con ella (perfil frente a auth.users).
-- Con él, si la eliminación va primero, la solicitud ya está rechazada al seguir ('application_already_reviewed');
-- si va primero la aprobación, la eliminación ve al proveedor y lo cierra.
create or replace function public.connectical_admin_review_provider_application(
  p_application_id uuid,
  p_decision text,
  p_note text,
  p_commission_rate_bps integer default null
)
returns public.connectical_provider_applications
language plpgsql security definer
set search_path = public, auth
as $$
declare
  v_application public.connectical_provider_applications;
  v_provider_id uuid;
  v_applicant uuid;
begin
  if auth.uid() is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if not public.connectical_is_admin() then raise exception 'permission_denied' using errcode = '42501'; end if;
  if p_decision not in ('approved', 'rejected') or char_length(coalesce(p_note, '')) > 500 then
    raise exception 'invalid_review' using errcode = '22023';
  end if;
  if p_decision = 'rejected' and char_length(btrim(coalesce(p_note, ''))) = 0 then
    raise exception 'review_note_required' using errcode = '22023';
  end if;
  if p_decision = 'approved' and (p_commission_rate_bps is null or p_commission_rate_bps not between 0 and 10000) then
    raise exception 'invalid_commission_rate' using errcode = '22023';
  end if;

  -- Nuevo: bloqueo consultivo de la cuenta solicitante antes de bloquear filas, en el mismo orden que la eliminación.
  select applicant_user_id into v_applicant from public.connectical_provider_applications
    where id = p_application_id;
  if not found then raise exception 'application_not_found' using errcode = 'P0002'; end if;
  perform pg_advisory_xact_lock(hashtextextended('connectical_delete_account:' || v_applicant::text, 0));

  select * into v_application from public.connectical_provider_applications
    where id = p_application_id for update;
  if not found then raise exception 'application_not_found' using errcode = 'P0002'; end if;
  if v_application.status <> 'pending' then raise exception 'application_already_reviewed' using errcode = 'P0001'; end if;

  if p_decision = 'approved' then
    -- Solo se convierte un perfil de turista; nunca se toca un administrador.
    update public.connectical_profiles set role = 'provider'
      where user_id = v_application.applicant_user_id and role = 'traveler';
    if not found then raise exception 'application_not_allowed' using errcode = '42501'; end if;
    insert into public.connectical_providers (owner_user_id, name, country_code, commission_rate_bps, active)
      values (v_application.applicant_user_id, v_application.business_name, 'BR', p_commission_rate_bps, true)
      returning id into v_provider_id;
  end if;

  update public.connectical_provider_applications
    set status = p_decision, review_note = btrim(coalesce(p_note, '')), reviewed_by = auth.uid(),
        reviewed_at = now(), provider_id = v_provider_id, updated_at = now()
    where id = p_application_id
    returning * into v_application;
  return v_application;
end;
$$;

revoke all on function public.connectical_admin_review_provider_application(uuid, text, text, integer) from public, anon;
grant execute on function public.connectical_admin_review_provider_application(uuid, text, text, integer) to authenticated;

-- 3g. Guardián de moderación de fotos durante la eliminación de la cuenta -----------------------------------------

-- Igual que en 202611160005, salvo la excepción marcada. Quien fue administrador y moderó fotos conserva su uuid en
-- offer_media.moderated_by; el bucle de la lápida lo cambia y, sin la excepción, el guardián lo rechazaba (la sesión
-- ya no es de administración), así que la cuenta no podía eliminarse. La excepción exige a la vez: la marca local de
-- la transacción que pone connectical_delete_my_account con el uuid de la cuenta, que ese uuid sea el de la sesión y
-- el del moderador anterior, que solo cambie moderated_by y que el nuevo valor sea una lápida. Aunque alguien pusiera
-- la marca a mano, solo podría pasar su propia moderación a una lápida.
create or replace function public.connectical_offer_media_moderation_guard()
returns trigger
language plpgsql
set search_path = public, auth
as $$
begin
  if (new.storage_key, new.url, new.content_type, new.byte_size, new.width, new.height, new.alt_text, new.offer_id)
     is distinct from (old.storage_key, old.url, old.content_type, old.byte_size, old.width, old.height, old.alt_text, old.offer_id) then
    new.moderation_status := 'pending';
    new.moderation_note := '';
    new.moderated_by := null;
    new.moderated_at := null;
    return new;
  end if;
  -- Nuevo: la eliminación de la cuenta del moderador pasa moderated_by a su lápida.
  if old.moderated_by is not null
     and new.moderated_by is distinct from old.moderated_by
     and public.connectical_account_deletion_in_progress(old.moderated_by)
     and auth.uid() = old.moderated_by
     and (new.moderation_status, new.moderation_note, new.moderated_at)
         is not distinct from (old.moderation_status, old.moderation_note, old.moderated_at)
     and exists (select 1 from auth.users u
                 where u.id = new.moderated_by and u.email = 'deleted+' || u.id::text || '@deleted.invalid') then
    return new;
  end if;
  -- Sin sesión (SQL del operador o procesos del sistema) se permite; con sesión, solo la administración.
  if (new.moderation_status, new.moderation_note, new.moderated_by, new.moderated_at)
     is distinct from (old.moderation_status, old.moderation_note, old.moderated_by, old.moderated_at)
     and auth.uid() is not null and not public.connectical_is_admin() then
    raise exception 'permission_denied' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.connectical_offer_media_moderation_guard() from public, anon, authenticated;

-- 4. Retención sin modo de pago -----------------------------------------------------------------------------------

-- Igual que en 202611150002, salvo que sin modo de pago (producción sin pasarela) no se retiene cupo.
create or replace function public.connectical_create_reservation_hold(
  p_quote_id uuid,
  p_idempotency_key uuid
)
returns public.connectical_reservations
language plpgsql security definer
set search_path = public, auth
as $$
declare
  v_quote public.connectical_quotes;
  v_existing public.connectical_reservations;
  v_reservation public.connectical_reservations;
  v_nights_found integer;
  v_nights_available integer;
begin
  if auth.uid() is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  -- Nuevo: la app ya lo comprueba antes de retener, pero un cliente antiguo o manipulado no debe bloquear cupo que
  -- nadie puede pagar.
  if public.connectical_payment_mode() = 'unavailable' then
    raise exception 'simulated_payments_disabled' using errcode = '42501';
  end if;
  select * into v_quote from public.connectical_quotes
    where id = p_quote_id and traveler_user_id = auth.uid();
  if not found then raise exception 'quote_not_found' using errcode = 'P0002'; end if;
  perform public.connectical_lock_offer(v_quote.offer_id);

  select * into v_existing from public.connectical_reservations
    where traveler_user_id = auth.uid() and idempotency_key = p_idempotency_key;
  if found then
    if v_existing.quote_id <> p_quote_id then
      raise exception 'idempotency_key_reused' using errcode = '23505';
    end if;
    return public.connectical_redact_reservation(v_existing);
  end if;
  if v_quote.expires_at <= now() then raise exception 'quote_expired' using errcode = 'P0001'; end if;
  -- La cotización puede ser anterior a una suspensión, una despublicación o una pausa del proveedor.
  if not exists (select 1 from public.connectical_offers
                 where id = v_quote.offer_id and published and moderation_status = 'approved') then
    raise exception 'offer_not_found' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.connectical_offers o join public.connectical_providers p on p.id = o.provider_id
                 where o.id = v_quote.offer_id and p.active) then
    raise exception 'provider_inactive' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.connectical_reservations where quote_id = p_quote_id) then
    raise exception 'quote_already_reserved' using errcode = '23505';
  end if;
  -- Quotes created by the previous create_quote may still be open while this migration lands.
  if v_quote.nights > 30 or (v_quote.nights <> 1 and not exists (
    select 1 from public.connectical_offers where id = v_quote.offer_id and price_mode = 'night'
  )) then
    raise exception 'invalid_quote_input' using errcode = '22023';
  end if;

  perform public.connectical_expire_offer_holds(v_quote.offer_id);

  select count(*),
         count(*) filter (where total_units - held_units - sold_units >= v_quote.quantity)
    into v_nights_found, v_nights_available
    from public.connectical_inventory
    where offer_id = v_quote.offer_id
      and service_date >= v_quote.service_date
      and service_date < v_quote.service_date + v_quote.nights;
  if v_nights_found < v_quote.nights then
    raise exception 'inventory_not_found' using errcode = 'P0002';
  end if;
  if v_nights_available < v_quote.nights then
    raise exception 'inventory_unavailable' using errcode = 'P0001';
  end if;

  insert into public.connectical_reservations (
    quote_id, idempotency_key, offer_id, provider_id, traveler_user_id,
    service_date, nights, quantity, status, hold_expires_at, amount_cents,
    service_fee_rate_bps, service_fee_cents, provider_commission_rate_bps, provider_commission_cents,
    connectical_margin_cents, quote_version
  ) values (
    v_quote.id, p_idempotency_key, v_quote.offer_id,
    (select provider_id from public.connectical_offers where id = v_quote.offer_id),
    auth.uid(), v_quote.service_date, v_quote.nights, v_quote.quantity, 'held', now() + interval '10 minutes',
    v_quote.traveler_total_cents, v_quote.service_fee_rate_bps, v_quote.service_fee_cents,
    v_quote.provider_commission_rate_bps, v_quote.provider_commission_cents,
    v_quote.service_fee_cents, v_quote.quote_version
  ) returning * into v_reservation;

  perform public.connectical_adjust_stay_inventory(
    v_quote.offer_id, v_quote.service_date, v_quote.nights, v_quote.quantity, 0);
  insert into public.connectical_reservation_events (reservation_id, actor_user_id, event_type)
    values (v_reservation.id, auth.uid(), 'reservation_held');
  return public.connectical_redact_reservation(v_reservation);
end;
$$;

revoke all on function public.connectical_create_reservation_hold(uuid, uuid) from public, anon;
grant execute on function public.connectical_create_reservation_hold(uuid, uuid) to authenticated;
