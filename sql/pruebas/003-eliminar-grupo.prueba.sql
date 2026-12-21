-- Se corre como: begin; <003-eliminar-grupo.sql>; <este archivo>; rollback;
do $$
declare r jsonb; inv text; org text; c_ana text; g uuid; id_ana uuid; id_beto uuid;
begin
  r := public.crear_grupo('PRUEBA eliminar', 'Org', null, null);
  inv := r->>'invitacion'; org := r->>'codigo';
  c_ana := public.unirse(inv, 'Ana')->>'codigo'; perform public.unirse(inv, 'Beto');
  select id into g from public.grupos where invitacion = inv;
  select id into id_ana from public.participantes where grupo_id = g and nombre = 'Ana';
  select id into id_beto from public.participantes where grupo_id = g and nombre = 'Beto';
  perform public.agregar_exclusion(inv, org, id_ana, id_beto);
  assert public.eliminar_grupo(inv, c_ana)->>'estado' = 'sin_permiso', 'solo quien organiza';
  assert public.eliminar_grupo(inv, 'XXXXXXXX')->>'estado' = 'codigo_incorrecto', 'código malo';
  assert exists (select 1 from public.grupos where id = g), 'sigue ahí';
  assert public.eliminar_grupo(inv, org)->>'estado' = 'ok', 'elimina';
  assert not exists (select 1 from public.grupos where id = g), 'grupo borrado';
  assert not exists (select 1 from public.participantes where grupo_id = g), 'participantes borrados';
  assert not exists (select 1 from public.exclusiones where grupo_id = g), 'parejas borradas';
  assert public.ver_grupo(inv)->>'estado' = 'no_existe', 'el enlace ya no abre';
  assert public.entrar(inv, c_ana)->>'estado' = 'codigo_incorrecto', 'los demás ya no entran';
end $$;
