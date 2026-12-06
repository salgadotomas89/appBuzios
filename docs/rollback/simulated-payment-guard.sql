-- Vuelta atrás de las dos llaves de los pagos simulados (202612040002). NO es una migración: si hace falta, se copia
-- a migrations/ (y a supabase/migrations/) con el siguiente número libre y se aplica con `npx -y @insforge/cli db
-- migrations up <archivo>`, igual que las otras vueltas atrás de esta carpeta. Antes, un respaldo verificado
-- (`npm run backup:verified`). Si se deshacen 27 y 28, esta va PRIMERO y account-deletion.sql después.
--
-- Qué hace:
--   1. Apaga el interruptor simulated_payments_enabled en toda base SIN marca de entorno 'lab' o 'staging'
--      (producción, buziosflow incluida). La función anterior solo miraba el interruptor, que 202611140010 dejó
--      encendido en todas las bases: sin este paso, deshacer 28 volvería a abrir en producción la confirmación de
--      reservas sin pagar. En el laboratorio y en staging (con la marca) el interruptor no se toca.
--   2. Devuelve connectical_simulate_payment a su versión de 202611140010 (una sola llave, sin marcar
--      payment_simulated), con los mismos permisos.
--   3. Quita connectical_payment_mode() y connectical_simulated_payments_allowed(). La app tolera que
--      connectical_payment_mode no exista (getPaymentMode responde 'unknown' y decide el servidor al pagar, que con
--      el interruptor apagado responde simulated_payments_disabled).
--
-- Qué NO hace, a propósito:
--   * NO borra la columna connectical_reservations.payment_simulated: guarda qué reservas se confirmaron sin cobro
--     real (no deben contarse como ingresos). Sin la función nueva nadie la escribe y su valor por defecto es false,
--     así que no estorba. Si se vuelve a aplicar 202612040002 con otro número, su UPDATE vuelve a marcar desde los
--     eventos 'payment_*' con proveedor 'simulated' también los pagos simulados hechos mientras estuvo deshecha.
--     Borrarla es pérdida de datos y requiere decisión expresa:
--       alter table public.connectical_reservations drop column payment_simulated;
--   * NO borra la fila 'environment' de connectical_settings si alguien la creó: es configuración de esa base.
--   * NO vuelve a encender el interruptor en producción. Volver a permitir pagos simulados allí es una decisión
--     expresa (un UPDATE con `db query`), nunca un efecto de la vuelta atrás.
--
-- Ensayada el 06-12-2026 sobre una restauración aislada del respaldo verificado de buziosflow
-- (20261206_020802_snapshot), aplicada como project_admin: docs/procedimiento-produccion-migraciones-27-28.md.

update public.connectical_settings set value = 'false'::jsonb, updated_at = now()
where key = 'simulated_payments_enabled'
  and coalesce((select s.value #>> '{}' from public.connectical_settings s where s.key = 'environment'), 'production')
      not in ('lab', 'staging');

-- Igual que en 202611140010.
create or replace function public.connectical_simulate_payment(
  p_reservation_id uuid,
  p_outcome text,
  p_method text,
  p_reference text default null
)
returns public.connectical_reservations
language plpgsql security definer
set search_path = public, auth
as $$
declare
  v_reservation public.connectical_reservations;
begin
  if auth.uid() is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if p_outcome not in ('approved', 'rejected', 'pending', 'requires_action') then
    raise exception 'invalid_payment_outcome' using errcode = '22023';
  end if;
  if p_method not in ('card', 'pix') then
    raise exception 'invalid_payment_method' using errcode = '22023';
  end if;
  -- Interruptor en la base de datos: sin la fila o con false no hay pagos simulados.
  if not coalesce((select (value #>> '{}')::boolean from public.connectical_settings
                   where key = 'simulated_payments_enabled'), false) then
    raise exception 'simulated_payments_disabled' using errcode = '42501';
  end if;
  select * into v_reservation from public.connectical_reservations
    where id = p_reservation_id and traveler_user_id = auth.uid();
  if not found then raise exception 'reservation_not_found' using errcode = 'P0002'; end if;
  perform public.connectical_lock_offer(v_reservation.offer_id);
  select * into v_reservation from public.connectical_reservations
    where id = p_reservation_id and traveler_user_id = auth.uid() for update;
  if not found then raise exception 'reservation_not_found' using errcode = 'P0002'; end if;
  if v_reservation.status in ('confirmed', 'cancelled', 'expired', 'refunded') then return public.connectical_redact_reservation(v_reservation); end if;
  if v_reservation.status not in ('held', 'pending_payment') or v_reservation.hold_expires_at <= now() then
    raise exception 'hold_expired' using errcode = 'P0001';
  end if;

  if p_outcome = 'approved' then
    perform public.connectical_adjust_stay_inventory(
      v_reservation.offer_id, v_reservation.service_date, v_reservation.nights,
      -v_reservation.quantity, v_reservation.quantity);
    update public.connectical_reservations set status = 'confirmed', payment_status = p_outcome,
      payment_method = p_method,
      payment_reference = p_reference, hold_expires_at = null, updated_at = now()
      where id = p_reservation_id returning * into v_reservation;
  elsif p_outcome = 'rejected' then
    perform public.connectical_adjust_stay_inventory(
      v_reservation.offer_id, v_reservation.service_date, v_reservation.nights,
      -v_reservation.quantity, 0);
    update public.connectical_reservations set status = 'cancelled', payment_status = p_outcome,
      payment_method = p_method,
      payment_reference = p_reference, hold_expires_at = null, updated_at = now()
      where id = p_reservation_id returning * into v_reservation;
  else
    update public.connectical_reservations set status = 'pending_payment', payment_status = p_outcome,
      payment_method = p_method,
      payment_reference = p_reference, updated_at = now()
      where id = p_reservation_id returning * into v_reservation;
  end if;
  insert into public.connectical_reservation_events (reservation_id, actor_user_id, event_type, details)
    values (v_reservation.id, auth.uid(), 'payment_' || p_outcome,
      jsonb_build_object('provider', 'simulated', 'reference', p_reference));
  return public.connectical_redact_reservation(v_reservation);
end;
$$;

revoke all on function public.connectical_simulate_payment(uuid, text, text, text) from public, anon;
grant execute on function public.connectical_simulate_payment(uuid, text, text, text) to authenticated;

drop function if exists public.connectical_payment_mode();
drop function if exists public.connectical_simulated_payments_allowed();
