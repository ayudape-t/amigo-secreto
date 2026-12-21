-- 1) El límite de precio es un MÍNIMO, no un máximo (corrección del dueño). Los grupos existentes conservan su valor.
-- 2) Parejas que no se pueden tocar entre sí: quien organiza las marca antes del sorteo; el sorteo las respeta en ambos sentidos.

alter table public.grupos rename column precio_max to precio_min;

create table if not exists public.exclusiones (
  grupo_id uuid not null references public.grupos(id) on delete cascade,
  a uuid not null references public.participantes(id) on delete cascade,
  b uuid not null references public.participantes(id) on delete cascade,
  primary key (grupo_id, a, b),
  check (a < b)
);
alter table public.exclusiones enable row level security;
revoke all on table public.exclusiones from anon, authenticated;

drop function if exists public.crear_grupo(text, text, date, numeric);
create function public.crear_grupo(p_nombre text, p_mi_nombre text, p_fecha date, p_precio_min numeric)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare v_nombre text := public.as_nombre(p_nombre, 60); v_yo text := public.as_nombre(p_mi_nombre, 40);
        v_inv text; v_cod text := public.as_codigo(8); v_g uuid;
begin
  if v_nombre = '' or v_yo = '' or (p_precio_min is not null and (p_precio_min < 1 or p_precio_min > 100000)) then
    return jsonb_build_object('estado', 'datos_invalidos');
  end if;
  loop
    v_inv := lower(public.as_codigo(10));
    exit when not exists (select 1 from public.grupos where invitacion = v_inv);
  end loop;
  insert into public.grupos (nombre, fecha, precio_min, invitacion) values (v_nombre, p_fecha, round(p_precio_min, 2), v_inv)
    returning id into v_g;
  insert into public.participantes (grupo_id, nombre, codigo_hash, es_org)
    values (v_g, v_yo, extensions.crypt(v_cod, extensions.gen_salt('bf')), true);
  return jsonb_build_object('estado', 'ok', 'invitacion', v_inv, 'codigo', v_cod);
end $$;

create or replace function public.ver_grupo(p_invitacion text)
returns jsonb language plpgsql stable security definer set search_path to ''
as $$
declare g public.grupos;
begin
  select * into g from public.grupos where invitacion = lower(trim(coalesce(p_invitacion, '')));
  if g.id is null then return jsonb_build_object('estado', 'no_existe'); end if;
  return jsonb_build_object('estado', 'ok',
    'grupo', jsonb_build_object('nombre', g.nombre, 'fecha', g.fecha, 'precio_min', g.precio_min, 'sorteado', g.sorteado),
    'participantes', coalesce((select jsonb_agg(p.nombre order by p.creado_en) from public.participantes p where p.grupo_id = g.id), '[]'::jsonb));
end $$;

create or replace function public.entrar(p_invitacion text, p_codigo text)
returns jsonb language plpgsql stable security definer set search_path to ''
as $$
declare yo public.participantes := public.as_participante(p_invitacion, p_codigo); g public.grupos; a public.participantes;
begin
  if yo.id is null then return jsonb_build_object('estado', 'codigo_incorrecto'); end if;
  select * into g from public.grupos where id = yo.grupo_id;
  if yo.regala_a is not null then select * into a from public.participantes where id = yo.regala_a; end if;
  return jsonb_build_object('estado', 'ok',
    'yo', jsonb_build_object('id', yo.id, 'nombre', yo.nombre, 'es_org', yo.es_org, 'deseos', yo.deseos),
    'grupo', jsonb_build_object('nombre', g.nombre, 'fecha', g.fecha, 'precio_min', g.precio_min, 'sorteado', g.sorteado),
    'participantes', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'nombre', p.nombre, 'es_org', p.es_org,
        'tiene_lista', jsonb_array_length(p.deseos) > 0) order by p.creado_en)
      from public.participantes p where p.grupo_id = g.id), '[]'::jsonb),
    -- las parejas solo las ve quien organiza
    'exclusiones', case when yo.es_org then coalesce((select jsonb_agg(jsonb_build_array(e.a, e.b) order by e.a, e.b)
      from public.exclusiones e where e.grupo_id = g.id), '[]'::jsonb) else '[]'::jsonb end,
    'asignado', case when a.id is null then null else jsonb_build_object('nombre', a.nombre, 'deseos', a.deseos) end);
end $$;

create or replace function public.agregar_exclusion(p_invitacion text, p_codigo text, p_a uuid, p_b uuid)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare yo public.participantes := public.as_participante(p_invitacion, p_codigo);
begin
  if yo.id is null then return jsonb_build_object('estado', 'codigo_incorrecto'); end if;
  if not yo.es_org then return jsonb_build_object('estado', 'sin_permiso'); end if;
  if (select sorteado from public.grupos where id = yo.grupo_id) then return jsonb_build_object('estado', 'ya_sorteado'); end if;
  if p_a is null or p_b is null or p_a = p_b then return jsonb_build_object('estado', 'misma_persona'); end if;
  if (select count(*) from public.participantes where grupo_id = yo.grupo_id and id in (p_a, p_b)) <> 2 then
    return jsonb_build_object('estado', 'no_existe');
  end if;
  insert into public.exclusiones (grupo_id, a, b) values (yo.grupo_id, least(p_a, p_b), greatest(p_a, p_b)) on conflict do nothing;
  return jsonb_build_object('estado', 'ok');
end $$;

create or replace function public.quitar_exclusion(p_invitacion text, p_codigo text, p_a uuid, p_b uuid)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare yo public.participantes := public.as_participante(p_invitacion, p_codigo);
begin
  if yo.id is null then return jsonb_build_object('estado', 'codigo_incorrecto'); end if;
  if not yo.es_org then return jsonb_build_object('estado', 'sin_permiso'); end if;
  if (select sorteado from public.grupos where id = yo.grupo_id) then return jsonb_build_object('estado', 'ya_sorteado'); end if;
  delete from public.exclusiones where grupo_id = yo.grupo_id and a = least(p_a, p_b) and b = greatest(p_a, p_b);
  return jsonb_build_object('estado', 'ok');
end $$;

create or replace function public.sortear(p_invitacion text, p_codigo text)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare yo public.participantes := public.as_participante(p_invitacion, p_codigo); g public.grupos;
        ids uuid[]; ex text[]; n int; j int; valido boolean; intento int := 0;
begin
  if yo.id is null then return jsonb_build_object('estado', 'codigo_incorrecto'); end if;
  if not yo.es_org then return jsonb_build_object('estado', 'sin_permiso'); end if;
  select * into g from public.grupos where id = yo.grupo_id for update;
  if g.sorteado then return jsonb_build_object('estado', 'ya_sorteado'); end if;
  select array_agg(id order by random()) into ids from public.participantes where grupo_id = g.id;
  n := coalesce(array_length(ids, 1), 0);
  if n < 3 then return jsonb_build_object('estado', 'pocos'); end if;
  ex := array(select e.a::text || e.b::text from public.exclusiones e where e.grupo_id = g.id);
  -- un solo círculo: cada uno regala al siguiente (el último al primero). Se baraja hasta que ninguna pareja prohibida quede junta.
  loop
    valido := true;
    for i in 1..n loop
      j := case when i = n then 1 else i + 1 end;
      if least(ids[i], ids[j])::text || greatest(ids[i], ids[j])::text = any(ex) then valido := false; exit; end if;
    end loop;
    exit when valido;
    intento := intento + 1;
    if intento >= 3000 then return jsonb_build_object('estado', 'imposible'); end if;
    ids := array(select x from unnest(ids) x order by random());
  end loop;
  for i in 1..n loop
    update public.participantes set regala_a = ids[case when i = n then 1 else i + 1 end] where id = ids[i];
  end loop;
  update public.grupos set sorteado = true where id = g.id;
  return jsonb_build_object('estado', 'ok');
end $$;

revoke all on function public.crear_grupo(text, text, date, numeric), public.agregar_exclusion(text, text, uuid, uuid),
  public.quitar_exclusion(text, text, uuid, uuid) from public, anon, authenticated;
grant execute on function public.crear_grupo(text, text, date, numeric), public.agregar_exclusion(text, text, uuid, uuid),
  public.quitar_exclusion(text, text, uuid, uuid) to anon, authenticated;
