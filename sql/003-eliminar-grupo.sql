-- Quien organiza puede eliminar el grupo para todos (participantes y parejas se borran en cascada).
create or replace function public.eliminar_grupo(p_invitacion text, p_codigo text)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare yo public.participantes := public.as_participante(p_invitacion, p_codigo);
begin
  if yo.id is null then return jsonb_build_object('estado', 'codigo_incorrecto'); end if;
  if not yo.es_org then return jsonb_build_object('estado', 'sin_permiso'); end if;
  delete from public.grupos where id = yo.grupo_id;
  return jsonb_build_object('estado', 'ok');
end $$;
revoke all on function public.eliminar_grupo(text, text) from public, anon, authenticated;
grant execute on function public.eliminar_grupo(text, text) to anon, authenticated;
