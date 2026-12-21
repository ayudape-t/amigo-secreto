-- Se corre como: begin; <002-minimo-y-parejas.sql>; <este archivo>; rollback;
do $$
declare r jsonb; inv text; org text; c_ana text; c_beto text; c_carla text;
        id_org uuid; id_ana uuid; id_beto uuid; id_carla uuid; g uuid; malos int;
begin
  -- precio mínimo
  r := public.crear_grupo('PRUEBA parejas', 'Org', null, 30);
  inv := r->>'invitacion'; org := r->>'codigo';
  assert (select precio_min from public.grupos where invitacion = inv) = 30, 'guarda el mínimo';
  assert public.ver_grupo(inv)->'grupo'->>'precio_min' = '30.00', 'ver_grupo devuelve precio_min';
  assert public.crear_grupo('x', 'y', null, 0)->>'estado' = 'datos_invalidos', 'mínimo 0 no vale';

  c_ana := public.unirse(inv, 'Ana')->>'codigo';
  c_beto := public.unirse(inv, 'Beto')->>'codigo';
  c_carla := public.unirse(inv, 'Carla')->>'codigo';
  select id into g from public.grupos where invitacion = inv;
  select id into id_org from public.participantes where grupo_id = g and nombre = 'Org';
  select id into id_ana from public.participantes where grupo_id = g and nombre = 'Ana';
  select id into id_beto from public.participantes where grupo_id = g and nombre = 'Beto';
  select id into id_carla from public.participantes where grupo_id = g and nombre = 'Carla';

  -- permisos y validación
  assert public.agregar_exclusion(inv, c_ana, id_ana, id_beto)->>'estado' = 'sin_permiso', 'solo quien organiza';
  assert public.agregar_exclusion(inv, org, id_ana, id_ana)->>'estado' = 'misma_persona', 'no consigo mismo';
  assert public.agregar_exclusion(inv, org, id_ana, gen_random_uuid())->>'estado' = 'no_existe', 'ambos del grupo';

  -- parejas: Ana-Beto y Carla-Org (en cualquier orden, sin duplicar)
  assert public.agregar_exclusion(inv, org, id_beto, id_ana)->>'estado' = 'ok';
  assert public.agregar_exclusion(inv, org, id_ana, id_beto)->>'estado' = 'ok';
  assert public.agregar_exclusion(inv, org, id_carla, id_org)->>'estado' = 'ok';
  assert (select count(*) from public.exclusiones where grupo_id = g) = 2, 'sin duplicados';
  assert jsonb_array_length(public.entrar(inv, org)->'exclusiones') = 2, 'quien organiza ve las parejas';
  assert jsonb_array_length(public.entrar(inv, c_ana)->'exclusiones') = 0, 'los demás no ven las parejas';

  -- el sorteo respeta las parejas en ambos sentidos (se repite 40 veces)
  for k in 1..40 loop
    update public.participantes set regala_a = null where grupo_id = g;
    update public.grupos set sorteado = false where id = g;
    assert public.sortear(inv, org)->>'estado' = 'ok', 'sortea';
    select count(*) into malos from public.participantes p
      where p.grupo_id = g and (p.regala_a = p.id
        or exists (select 1 from public.exclusiones e where e.a = least(p.id, p.regala_a) and e.b = greatest(p.id, p.regala_a)));
    assert malos = 0, 'nadie se saca a sí mismo ni a su pareja';
    assert (select count(distinct regala_a) from public.participantes where grupo_id = g) = 4, 'todos reciben';
  end loop;
  assert public.agregar_exclusion(inv, org, id_ana, id_carla)->>'estado' = 'ya_sorteado', 'no se cambian tras el sorteo';

  -- 3 personas con una pareja: imposible (en un círculo de 3 todos son vecinos)
  r := public.crear_grupo('PRUEBA imposible', 'Org', null, null);
  inv := r->>'invitacion'; org := r->>'codigo';
  c_ana := public.unirse(inv, 'Ana')->>'codigo';
  perform public.unirse(inv, 'Beto');
  select id into g from public.grupos where invitacion = inv;
  select id into id_ana from public.participantes where grupo_id = g and nombre = 'Ana';
  select id into id_beto from public.participantes where grupo_id = g and nombre = 'Beto';
  perform public.agregar_exclusion(inv, org, id_ana, id_beto);
  assert public.sortear(inv, org)->>'estado' = 'imposible', 'avisa que no se puede';
  assert not (select sorteado from public.grupos where id = g), 'no queda sorteado';

  -- quitar pareja y quitar participante
  assert public.quitar_exclusion(inv, org, id_beto, id_ana)->>'estado' = 'ok';
  assert (select count(*) from public.exclusiones where grupo_id = g) = 0, 'se quita en cualquier orden';
  perform public.agregar_exclusion(inv, org, id_ana, id_beto);
  perform public.quitar_participante(inv, org, id_beto);
  assert (select count(*) from public.exclusiones where grupo_id = g) = 0, 'se borra con el participante';

  -- anon no lee la tabla
  assert not has_table_privilege('anon', 'public.exclusiones', 'select'), 'anon no lee exclusiones';
  assert not has_function_privilege('anon', 'public.as_participante(text, text)', 'execute'), 'helpers cerrados';
  raise notice 'TODO OK';
end $$;
