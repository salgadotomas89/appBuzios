-- Pagos simulados imposibles en producción por defecto.
--
-- Hasta ahora bastaba un interruptor (connectical_settings.simulated_payments_enabled), que 202611140010 dejó
-- encendido en todas las bases. Olvidar apagarlo antes de abrir al público permitiría a cualquier turista confirmar
-- reservas sin pagar. Desde esta migración hacen falta DOS llaves, las dos en la base de datos (ningún cliente puede
-- leerlas ni cambiarlas: la tabla no tiene permisos para anon ni authenticated):
--   1. simulated_payments_enabled = true (como antes), y
--   2. environment = 'lab' o 'staging': una marca explícita de entorno de pruebas. Esta migración NO la crea; sin la
--      fila, la base se considera producción y connectical_simulate_payment responde simulated_payments_disabled.
-- El laboratorio y las pruebas la crean al montar la base. En buziosflow, al aplicar esta migración los pagos
-- simulados dejan de funcionar salvo que alguien con SQL marque a propósito la base como 'staging'.
--
-- Además, toda reserva que pasa por el pago simulado queda marcada (payment_simulated), también las anteriores
-- (desde su evento 'payment_*' con proveedor 'simulated'), para que nunca se confundan con ingresos reales y para
-- comprobar antes del lanzamiento que no hay ninguna confirmada así.

alter table public.connectical_reservations
  add column if not exists payment_simulated boolean not null default false;

update public.connectical_reservations r set payment_simulated = true
where not r.payment_simulated and exists (
  select 1 from public.connectical_reservation_events e
  where e.reservation_id = r.id and e.event_type like 'payment\_%' and e.details ->> 'provider' = 'simulated');

create or replace function public.connectical_simulated_payments_allowed()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select coalesce((select (value #>> '{}')::boolean from public.connectical_settings
                   where key = 'simulated_payments_enabled'), false)
     and coalesce((select value #>> '{}' from public.connectical_settings where key = 'environment'), 'production')
         in ('lab', 'staging');
$$;
revoke all on function public.connectical_simulated_payments_allowed() from public, anon, authenticated;

-- Igual que en 202611140010, con las dos llaves y la marca payment_simulated.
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
  if not public.connectical_simulated_payments_allowed() then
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
      payment_method = p_method, payment_simulated = true,
      payment_reference = p_reference, hold_expires_at = null, updated_at = now()
      where id = p_reservation_id returning * into v_reservation;
  elsif p_outcome = 'rejected' then
    perform public.connectical_adjust_stay_inventory(
      v_reservation.offer_id, v_reservation.service_date, v_reservation.nights,
      -v_reservation.quantity, 0);
    update public.connectical_reservations set status = 'cancelled', payment_status = p_outcome,
      payment_method = p_method, payment_simulated = true,
      payment_reference = p_reference, hold_expires_at = null, updated_at = now()
      where id = p_reservation_id returning * into v_reservation;
  else
    update public.connectical_reservations set status = 'pending_payment', payment_status = p_outcome,
      payment_method = p_method, payment_simulated = true,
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

-- Para que la app no retenga cupo si no se puede pagar: dice qué modo de pago acepta este servidor, sin revelar
-- la configuración. 'simulated' solo en lab/staging con el interruptor; 'unavailable' en cualquier otro caso
-- (hasta que exista una pasarela real, que añadirá su propio modo).
create or replace function public.connectical_payment_mode()
returns text
language sql stable security definer
set search_path = public
as $$
  select case when public.connectical_simulated_payments_allowed() then 'simulated' else 'unavailable' end;
$$;
revoke all on function public.connectical_payment_mode() from public;
grant execute on function public.connectical_payment_mode() to anon, authenticated;
