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
-- Se niega (sin tocar nada) si la cuenta es de administración, si tiene reservas en curso como turista o si su
-- negocio tiene reservas en curso. «En curso»: retenida o pendiente de pago sin vencer, o confirmada y con salida
-- desde hoy en Búzios. Una cuenta de proveedor sin reservas en curso cierra su negocio: ofertas despublicadas y
-- proveedor pausado (queda en el historial con su nombre comercial, que no es un dato personal).

create or replace function public.connectical_delete_my_account(p_confirmation text)
returns boolean
language plpgsql security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_tombstone uuid := gen_random_uuid();
  v_role text;
  v_provider_id uuid;
  v_fk record;
begin
  if v_uid is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if upper(btrim(coalesce(p_confirmation, ''))) not in ('ELIMINAR', 'EXCLUIR', 'DELETE') then
    raise exception 'account_deletion_not_confirmed' using errcode = '22023';
  end if;

  -- Serializa dos peticiones de la misma cuenta y bloquea el perfil durante las comprobaciones.
  perform pg_advisory_xact_lock(hashtextextended('connectical_delete_account:' || v_uid::text, 0));
  select role into v_role from public.connectical_profiles where user_id = v_uid for update;
  if v_role = 'admin' then raise exception 'admin_cannot_delete_account' using errcode = '42501'; end if;

  if exists (
    select 1 from public.connectical_reservations r
    where r.traveler_user_id = v_uid
      and ((r.status in ('held', 'pending_payment') and (r.hold_expires_at is null or r.hold_expires_at > now()))
        or (r.status = 'confirmed' and r.service_date + r.nights >= public.connectical_today()))
  ) then
    raise exception 'account_has_active_reservations' using errcode = '55000';
  end if;

  select id into v_provider_id from public.connectical_providers where owner_user_id = v_uid for update;
  if v_provider_id is not null then
    -- Las ofertas se bloquean como al reservar, para que no entre una reserva entre la comprobación y el cierre.
    perform public.connectical_lock_offer(o.id) from public.connectical_offers o where o.provider_id = v_provider_id;
    if exists (
      select 1 from public.connectical_reservations r
      where r.provider_id = v_provider_id
        and ((r.status in ('held', 'pending_payment') and (r.hold_expires_at is null or r.hold_expires_at > now()))
          or (r.status = 'confirmed' and r.service_date + r.nights >= public.connectical_today()))
    ) then
      raise exception 'provider_has_active_reservations' using errcode = '55000';
    end if;
    update public.connectical_offers set published = false where provider_id = v_provider_id and published;
    update public.connectical_providers set active = false where id = v_provider_id and active;
  end if;

  insert into auth.users (id, email, password, email_verified, profile, metadata)
  values (v_tombstone, 'deleted+' || v_tombstone::text || '@deleted.invalid', null, false, '{}'::jsonb, '{}'::jsonb);

  -- Todas las columnas de public.* que referencian auth.users, incluidas las que se añadan en el futuro.
  for v_fk in
    select c.conrelid::regclass as tbl, a.attname as col
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where c.contype = 'f' and c.confrelid = 'auth.users'::regclass and n.nspname = 'public'
      and array_length(c.conkey, 1) = 1
  loop
    execute format('update %s set %I = $1 where %I = $2', v_fk.tbl, v_fk.col, v_fk.col) using v_tombstone, v_uid;
  end loop;

  update public.connectical_profiles set display_name = 'Cuenta eliminada' where user_id = v_tombstone;
  update public.connectical_provider_applications
    set contact_name = 'Cuenta eliminada', contact_phone = '00000000', contact_email = 'deleted@deleted.invalid'
    where applicant_user_id = v_tombstone;
  delete from auth.email_otps
    where lower(email) = (select lower(email) from auth.users where id = v_uid);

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
