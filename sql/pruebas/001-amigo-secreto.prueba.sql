-- Prueba de sql/001-amigo-secreto.sql. Se corre en un solo envío: begin; <migración>; <esta prueba>; rollback;
do $prueba$
declare
  r jsonb; inv text; c_org text; c_ana text; c_beto text; n int;
begin
  r := public.crear_grupo('Navidad familia', 'Rosa', '2026-12-24', 50);
  assert r->>'estado' = 'ok', 'crear grupo: ' || r::text;
  inv := r->>'invitacion'; c_org := r->>'codigo';
  assert char_length(inv) = 10 and char_length(c_org) = 8, 'largo de invitación y código: ' || r::text;

  r := public.ver_grupo(inv);
  assert (r->'grupo'->>'precio_max')::numeric = 50 and jsonb_array_length(r->'participantes') = 1, 'ver grupo: ' || r::text;

  c_ana := public.unirse(inv, '  Ana ')->>'codigo';
  c_beto := public.unirse(inv, 'Beto')->>'codigo';
  assert c_ana is not null and c_beto is not null, 'unirse';
  assert public.unirse(inv, 'ana')->>'estado' = 'nombre_repetido', 'nombre repetido sin importar mayúsculas';
  assert public.unirse('noexiste00', 'Zoe')->>'estado' = 'no_existe', 'invitación inexistente';

  assert public.sortear(inv, c_beto)->>'estado' = 'sin_permiso', 'solo el organizador sortea';
  assert public.quitar_participante(inv, c_beto, gen_random_uuid())->>'estado' = 'sin_permiso', 'solo el organizador quita';
  assert public.entrar(inv, 'ZZZZZZZZ')->>'estado' = 'codigo_incorrecto', 'código malo';

  r := public.sortear(inv, c_org);
  assert r->>'estado' = 'ok', 'sortear: ' || r::text;
  select count(*) into n from public.participantes p join public.grupos g on g.id = p.grupo_id
    where g.invitacion = inv and (p.regala_a is null or p.regala_a = p.id);
  assert n = 0, 'nadie sin asignar ni consigo mismo';
  select count(distinct p.regala_a) into n from public.participantes p join public.grupos g on g.id = p.grupo_id where g.invitacion = inv;
  assert n = 3, 'cada uno recibe de una sola persona';
  assert public.sortear(inv, c_org)->>'estado' = 'ya_sorteado', 'no se sortea dos veces';

  r := public.entrar(inv, lower(c_ana));
  assert r->>'estado' = 'ok' and r->'asignado'->>'nombre' <> 'Ana', 'Ana ve a otra persona: ' || r::text;
  assert not (r ? 'regala_a') and not (r->'participantes' @> '[{"regala_a":null}]'), 'no se expone regala_a';

  assert public.unirse(inv, 'Carla')->>'estado' = 'cerrado', 'no se une nadie después del sorteo';

  r := public.guardar_deseos(inv, c_ana, '[{"texto":"<b>x</b>","link":"javascript:alert(1)","precio":"45"},{"texto":"Libro","link":"https://ejemplo.pe/libro"},{"texto":"  "}]');
  assert r->>'estado' = 'ok', 'guardar deseos después del sorteo: ' || r::text;
  r := public.entrar(inv, c_ana)->'yo'->'deseos';
  assert jsonb_array_length(r) = 2, 'se descarta el deseo vacío: ' || r::text;
  assert r->0->>'texto' = '<b>x</b>' and not (r->0 ? 'link') and (r->0->>'precio')::numeric = 45, 'link inseguro fuera, texto tal cual: ' || r::text;
  assert r->1->>'link' = 'https://ejemplo.pe/libro', 'link https se guarda';

  assert public.quitar_participante(inv, c_org, gen_random_uuid())->>'estado' = 'ya_sorteado', 'no se quita a nadie después del sorteo';
  assert public.crear_grupo('', 'Rosa', null, null)->>'estado' = 'datos_invalidos', 'grupo sin nombre';
  assert public.crear_grupo('X', 'Rosa', null, 0)->>'estado' = 'datos_invalidos', 'precio máximo 0 no vale';
end $prueba$;

-- Con la clave pública (rol anon) se pueden llamar las funciones, pero no leer las tablas
do $anon$
begin
  set local role anon;
  perform public.ver_grupo('noexiste00');
  begin
    perform count(*) from public.participantes;
    raise exception 'anon pudo leer participantes';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.as_codigo(8);
    raise exception 'anon pudo llamar a una función interna';
  exception when insufficient_privilege then null;
  end;
  reset role;
end $anon$;
