-- Vuelta atrás del endurecimiento previo al RC 1.0 (202612050001, migración 29). NO es una migración: si hace falta,
-- se copia a migrations/ (y a supabase/migrations/) con el siguiente número libre y se aplica con `npx -y
-- @insforge/cli db migrations up <archivo>`, igual que las otras vueltas atrás de esta carpeta. Antes, un respaldo
-- verificado (`npm run backup:verified`). Si se deshacen 27, 28 y 29, esta va PRIMERO, después
-- simulated-payment-guard.sql y por último account-deletion.sql.
--
-- Qué hace: devuelve cada función que 29 redefine a su definición inmediatamente anterior, copiada sin cambios del
-- archivo de migración que la definió por última vez (en el ensayo, mismo md5 que antes de aplicar 29), con los
-- mismos permisos:
--   * connectical_cancel_reservation               -> 202611140010_traveler_privacy.sql
--   * connectical_create_quote                     -> 202611160006_catalog_commerce.sql
--   * connectical_delete_my_account                -> 202612040001_account_deletion.sql (la de la migración 27)
--   * connectical_admin_review_provider_application -> 202611150001_provider_onboarding.sql
--   * connectical_offer_media_moderation_guard     -> 202611160005_offer_media_moderation.sql
--   * connectical_create_reservation_hold          -> 202611150002_admin_operations.sql
-- y borra connectical_admin_settle_refund(uuid, text), connectical_account_deletion_in_progress(uuid) y la tabla
-- connectical_account_deletion_marks, que creó 29.
--
-- Qué NO hace, a propósito:
--   * NO borra la columna connectical_reservations.refund_settled_at ni su permiso de lectura: guarda qué reembolsos
--     dio por cerrados la administración (dato de operación, igual que la vuelta atrás de 28 conserva
--     payment_simulated). Sin 29 nadie la escribe ni la lee y admite nulos, así que no estorba. Si 29 se vuelve a
--     aplicar con otro número, su `add column if not exists` la reutiliza con los datos. Borrarla es pérdida de datos
--     y requiere decisión expresa:
--       alter table public.connectical_reservations drop column refund_settled_at;
--   * NO borra los eventos 'refund_settled' de connectical_reservation_events ni las filas de auditoría: son historial.
--
-- Efectos de deshacer 29 que hay que conocer:
--   * La retención (connectical_create_reservation_hold) vuelve a NO comprobar el modo de pago. Con 28 aplicada y sin
--     marca de entorno (producción), una retención vuelve a reservar cupo aunque el pago simulado se rechace después
--     (simulated_payments_disabled): la plaza queda retenida hasta que caduca la retención y la libera el barrido de
--     retenciones. No se cobra ni se confirma nada, pero el cupo se ve ocupado durante la retención. La app
--     (connectical_payment_mode() = 'unavailable') ya no intenta retener, así que solo afecta a llamadas directas.
--   * Una reserva confirmada vuelve a poder cancelarla el turista o el proveedor después de empezar el servicio.
--   * La promoción vuelve a aplicarse con la del día de entrada a toda la estancia (quote_version anterior).
--   * La eliminación de cuenta vuelve a la de 27: un reembolso parcial o nulo decidido por la administración vuelve a
--     bloquearla (refund_settled_at se ignora), un pago simulado vuelve a contar como dinero por devolver, y
--     desaparecen el bloqueo de pagos pendientes, el orden de bloqueos contra interbloqueos y la relectura del
--     proveedor ('account_state_changed').
--   * La aprobación de solicitudes de proveedor deja de tomar el bloqueo consultivo de la cuenta.
--   * El guardián de fotos vuelve a rechazar (permission_denied) que la eliminación de quien fue administrador pase
--     moderated_by a su lápida: esa cuenta no podrá eliminarse.
--
-- Ensayada el 06-12-2026 sobre una restauración aislada del respaldo verificado de buziosflow
-- (20261206_020802_snapshot), aplicada como project_admin: docs/procedimiento-produccion-migraciones-27-29.md.

-- Igual que en 202611140010.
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

-- Igual que en 202611160006.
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
  v_promotion public.connectical_offer_promotions;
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

  -- Sin solapes por oferta (lo garantiza save_promotion), así que hay como mucho una vigente.
  select * into v_promotion from public.connectical_offer_promotions
    where offer_id = v_offer.id and active and p_service_date between starts_on and ends_on
    order by starts_on desc limit 1;

  v_list := v_offer.base_price_cents::numeric * p_quantity::numeric * p_nights::numeric;
  if v_promotion.id is not null then
    v_discount := round(v_list * v_promotion.percent_off_bps::numeric / 10000);
  end if;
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
    case when v_promotion.id is null then 'connectical-brl-v1' else 'connectical-brl-v2-promo' end,
    v_list::integer, v_discount::integer, v_promotion.id, v_source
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

-- Igual que en 202612040001 (migración 27).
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
begin
  if v_uid is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if upper(btrim(coalesce(p_confirmation, ''))) not in ('ELIMINAR', 'EXCLUIR', 'DELETE') then
    raise exception 'account_deletion_not_confirmed' using errcode = '22023';
  end if;

  -- Serializa dos peticiones de la misma cuenta. El bloqueo de la fila de auth.users choca con el de clave
  -- foránea que toma cualquier inserción que la referencie (una reserva nueva, una incidencia): esas esperan.
  perform pg_advisory_xact_lock(hashtextextended('connectical_delete_account:' || v_uid::text, 0));
  select email into v_email from auth.users where id = v_uid for update;
  if not found then raise exception 'authentication_required' using errcode = '28000'; end if;
  select role into v_role from public.connectical_profiles where user_id = v_uid for update;
  if v_role = 'admin' then raise exception 'admin_cannot_delete_account' using errcode = '42501'; end if;

  select id into v_provider_id from public.connectical_providers where owner_user_id = v_uid for update;
  if v_provider_id is not null then
    -- Las ofertas se bloquean como al reservar (en orden fijo), para que no entre una reserva antes del cierre.
    perform public.connectical_lock_offer(o.id)
      from (select id from public.connectical_offers where provider_id = v_provider_id order by id) o;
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

  if exists (
    select 1 from public.connectical_reservations r
    where (r.traveler_user_id = v_uid or (v_provider_id is not null and r.provider_id = v_provider_id))
      and ((r.status = 'cancelled' and r.payment_status = 'approved' and r.refund_cents < r.amount_cents)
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

  insert into auth.users (id, email, password, email_verified, profile, metadata)
  values (v_tombstone, 'deleted+' || v_tombstone::text || '@deleted.invalid', null, false, '{}'::jsonb, '{}'::jsonb);

  -- Toda columna uuid de las tablas de public.* (con o sin clave foránea, incluidas las futuras) que guarde el uuid
  -- de la cuenta pasa a la lápida. Va al final para cubrir también lo que los disparadores de auditoría acaban de
  -- escribir con auth.uid() como actor. Los uuid son aleatorios: el valor solo puede ser esta cuenta.
  for v_col in
    select n.nspname as sch, t.relname as tbl, a.attname as col
    from pg_attribute a
    join pg_class t on t.oid = a.attrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public' and t.relkind in ('r', 'p') and a.attnum > 0 and not a.attisdropped
      and a.atttypid = 'uuid'::regtype
    order by t.relname, a.attname
  loop
    execute format('update %I.%I set %I = $1 where %I = $2', v_col.sch, v_col.tbl, v_col.col, v_col.col)
      using v_tombstone, v_uid;
  end loop;
  update public.connectical_admin_audit_log set target_id = v_tombstone::text where target_id = v_uid::text;

  delete from auth.users where id = v_uid;

  insert into public.connectical_admin_audit_log (actor_user_id, action, target_table, target_id, details)
  values (null, 'account_deleted', 'auth.users', v_tombstone::text,
          jsonb_build_object('provider_closed', v_provider_id is not null));
  return true;
end;
$$;
revoke all on function public.connectical_delete_my_account(text) from public, anon;
grant execute on function public.connectical_delete_my_account(text) to authenticated;

-- Igual que en 202611150001.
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

-- Igual que en 202611160005.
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

-- Igual que en 202611150002 (sin la comprobación del modo de pago).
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

-- Creada por 202612050001. La columna refund_settled_at se conserva (ver arriba).
drop function if exists public.connectical_admin_settle_refund(uuid, text);

-- Creadas por 202612050001 para la marca de eliminación en curso (la versión restaurada del guardián y de
-- connectical_delete_my_account ya no las usan). La tabla solo tiene filas durante una eliminación en curso.
drop function if exists public.connectical_account_deletion_in_progress(uuid);
drop table if exists public.connectical_account_deletion_marks;
