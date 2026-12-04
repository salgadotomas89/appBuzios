-- Eliminación de la propia cuenta desde la app (App Store 5.1.1(v), política de Google Play, LGPD art. 18 VI).
--
-- InsForge no guarda sesiones: los tokens son JWT y /api/auth/refresh solo comprueba que el usuario siga en
-- auth.users. Anonimizar la fila no revocaría nada, así que se borra. Las reservas, cotizaciones, reembolsos,
-- eventos, incidencias y el proveedor la referencian sin cascada y deben conservarse (obligaciones legales y
-- fiscales): antes de borrar, todas las referencias de public.* pasan a una «lápida» propia de esa cuenta, un
-- usuario sin contraseña, con correo no enrutable (@deleted.invalid, RFC 2606) y perfil «Cuenta eliminada». La
-- lápida no puede iniciar sesión ni renovar tokens (nunca tuvo uno); el token de acceso que siguiera vivo
-- (15 minutos como máximo) apunta a un uuid sin perfil ni datos, y connectical_ensure_profile (que la app llama al
-- abrir o restaurar la sesión) responde authentication_required: otro dispositivo de esa cuenta cierra la sesión.
--
-- Se niega (sin tocar nada) si la cuenta es de administración o si ella o su negocio tienen asuntos abiertos:
--   * reservas en curso: retenidas o pendientes de pago sin vencer, o confirmadas con salida desde hoy en Búzios;
--   * dinero por devolver: una reserva cobrada y cancelada sin reembolso completo, o un cobro que la pasarela marcó
--     para revisión (doble cobro, importe distinto, pago tardío) en los últimos 180 días;
--   * incidencias abiertas o en curso, presentadas por la cuenta o sobre reservas de su negocio.
-- Eliminar en esos casos dejaría a la administración sin forma de contactar a quien se debe dinero o servicio.
--
-- Al eliminar:
--   * la fila de auth.users se bloquea al principio: una reserva que otro dispositivo intente crear a la vez espera y
--     falla al desaparecer el usuario; una segunda llamada con un token aún vivo recibe authentication_required;
--   * un proveedor cierra su negocio: ofertas despublicadas, proveedor pausado, publicaciones pendientes rechazadas y
--     sin enlaces, descripción pública y barrio borrados. El nombre comercial se conserva en el historial (registros
--     fiscales de comisiones);
--   * las solicitudes de proveedor pendientes se rechazan y todas pierden contacto, ubicación y descripción;
--   * los textos libres de la persona se sustituyen: descripción de sus incidencias y motivos de sus cancelaciones;
--   * el registro de auditoría guarda solo la lápida, nunca el uuid anterior.
-- Las fotos de ofertas quedan ocultas al despublicar; sus archivos se borran desde la administración (el
-- almacenamiento no es accesible desde SQL).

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

-- Igual que en 202611110001, salvo que un token cuyo usuario ya no existe (cuenta eliminada) recibe
-- authentication_required en vez de un rol nulo, para que la app cierre esa sesión.
create or replace function public.connectical_ensure_profile()
returns text
language plpgsql security definer
set search_path = public, auth
as $$
declare
  v_role text;
begin
  if auth.uid() is null or not exists (select 1 from auth.users where id = auth.uid()) then
    raise exception 'authentication_required' using errcode = '28000';
  end if;
  perform public.connectical_create_traveler_profile();
  select role into v_role from public.connectical_profiles where user_id = auth.uid();
  return v_role;
end;
$$;

revoke all on function public.connectical_ensure_profile() from public, anon;
grant execute on function public.connectical_ensure_profile() to authenticated;

-- La app no pregunta el país: el perfil guardaba «CL» (Chile) inventado. Ahora «ZZ» (código ISO 3166 de uso
-- privado, aquí «desconocido»), que la consola muestra como «—». No cambia perfiles existentes.
create or replace function public.connectical_create_traveler_profile()
returns void
language plpgsql security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.connectical_profiles (user_id, display_name, country_code, role)
  select u.id,
         left(coalesce(nullif(btrim(u.profile ->> 'name'), ''), 'Traveler'), 120),
         coalesce(nullif(upper(btrim(u.profile ->> 'country')), ''), 'ZZ'),
         'traveler'
  from auth.users u
  where u.id = auth.uid()
  on conflict (user_id) do nothing;
end;
$$;

revoke all on function public.connectical_create_traveler_profile() from public, anon, authenticated;
