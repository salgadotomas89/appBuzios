-- Vuelta atrás de la eliminación de cuenta (202612040001). NO es una migración: si hace falta, se copia a migrations/
-- (y a supabase/migrations/) con el siguiente número libre y se aplica con `npx -y @insforge/cli db migrations up
-- <archivo>`, igual que las otras vueltas atrás de esta carpeta. Antes, un respaldo (docs de respaldo del proyecto).
--
-- Quita la RPC de eliminación y devuelve connectical_ensure_profile a su versión de 202611110001 (un token de un
-- usuario inexistente vuelve a recibir un rol nulo en vez de authentication_required).
--
-- NO deshace eliminaciones ya hechas: las lápidas (auth.users con correo deleted+…@deleted.invalid y perfil
-- «Cuenta eliminada») sostienen el historial de reservas, pagos e incidencias y no deben borrarse.
-- NO devuelve el país por defecto «CL» de connectical_create_traveler_profile: era un dato inventado; se queda «ZZ».
-- Mientras la app publicada tenga el botón «Eliminar mi cuenta», sin esta RPC mostrará un error genérico: Apple y
-- Google exigen la eliminación dentro de la app, así que esta vuelta atrás debe ser temporal.

drop function if exists public.connectical_delete_my_account(text);

create or replace function public.connectical_ensure_profile()
returns text
language plpgsql security definer
set search_path = public, auth
as $$
declare
  v_role text;
begin
  if auth.uid() is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  perform public.connectical_create_traveler_profile();
  select role into v_role from public.connectical_profiles where user_id = auth.uid();
  return v_role;
end;
$$;

revoke all on function public.connectical_ensure_profile() from public, anon;
grant execute on function public.connectical_ensure_profile() to authenticated;
