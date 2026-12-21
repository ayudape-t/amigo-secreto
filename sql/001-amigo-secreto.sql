-- Amigo secreto: grupos, participantes con código, listas de deseos y sorteo secreto.
-- Las tablas no se leen directo: todo pasa por funciones security definer (la clave pública solo puede llamarlas).

create table if not exists public.grupos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(nombre) between 1 and 60),
  fecha date,
  precio_max numeric check (precio_max is null or (precio_max >= 1 and precio_max <= 100000)),
  invitacion text not null unique,
  sorteado boolean not null default false,
  creado_en timestamptz not null default now()
);
create table if not exists public.participantes (
  id uuid primary key default gen_random_uuid(),
  grupo_id uuid not null references public.grupos(id) on delete cascade,
  nombre text not null check (char_length(nombre) between 1 and 40),
  codigo_hash text not null,
  es_org boolean not null default false,
  deseos jsonb not null default '[]'::jsonb,
  regala_a uuid references public.participantes(id) on delete set null,
  creado_en timestamptz not null default now()
);
create unique index if not exists participantes_nombre_unico on public.participantes (grupo_id, lower(nombre));
create index if not exists participantes_grupo on public.participantes (grupo_id);
alter table public.grupos enable row level security;
alter table public.participantes enable row level security;
revoke all on table public.grupos, public.participantes from anon, authenticated;

-- ===== Funciones internas (sin permiso para la clave pública) =====
create or replace function public.as_codigo(p_len int)
returns text language sql volatile set search_path to ''
as $$
  -- 32 letras y números sin los que se confunden (0/O, 1/I); 256 es múltiplo de 32, así que no hay sesgo
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + (get_byte(extensions.gen_random_bytes(1), 0) % 32), 1), '')
  from generate_series(1, p_len);
$$;

create or replace function public.as_nombre(p text, p_max int)
returns text language sql immutable set search_path to ''
as $$ select left(regexp_replace(trim(coalesce(p, '')), '\s+', ' ', 'g'), p_max); $$;

create or replace function public.as_participante(p_invitacion text, p_codigo text)
returns public.participantes language sql stable security definer set search_path to ''
as $$
  select pa.* from public.participantes pa join public.grupos g on g.id = pa.grupo_id
  where g.invitacion = lower(trim(coalesce(p_invitacion, '')))
    and pa.codigo_hash = extensions.crypt(upper(regexp_replace(coalesce(p_codigo, ''), '[^A-Za-z0-9]', '', 'g')), pa.codigo_hash)
  limit 1;
$$;

create or replace function public.as_limpiar_deseos(p jsonb)
returns jsonb language sql immutable set search_path to ''
as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'texto', left(trim(d->>'texto'), 120),
      'precio', case when (d->>'precio') ~ '^\d{1,6}(\.\d{1,2})?$' and (d->>'precio')::numeric <= 100000 then (d->>'precio')::numeric end,
      'link', case when left(trim(d->>'link'), 8) = 'https://' and char_length(trim(d->>'link')) <= 300 then trim(d->>'link') end
    )) order by o), '[]'::jsonb)
  from jsonb_array_elements(case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end) with ordinality as e(d, o)
  where jsonb_typeof(d) = 'object' and coalesce(trim(d->>'texto'), '') <> '' and o <= 10;
$$;

revoke all on function public.as_codigo(int), public.as_nombre(text, int), public.as_participante(text, text),
  public.as_limpiar_deseos(jsonb) from public, anon, authenticated;

-- ===== Funciones públicas =====
create or replace function public.crear_grupo(p_nombre text, p_mi_nombre text, p_fecha date, p_precio_max numeric)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare v_nombre text := public.as_nombre(p_nombre, 60); v_yo text := public.as_nombre(p_mi_nombre, 40);
        v_inv text; v_cod text := public.as_codigo(8); v_g uuid;
begin
  if v_nombre = '' or v_yo = '' or (p_precio_max is not null and (p_precio_max < 1 or p_precio_max > 100000)) then
    return jsonb_build_object('estado', 'datos_invalidos');
  end if;
  loop
    v_inv := lower(public.as_codigo(10));
    exit when not exists (select 1 from public.grupos where invitacion = v_inv);
  end loop;
  insert into public.grupos (nombre, fecha, precio_max, invitacion) values (v_nombre, p_fecha, round(p_precio_max, 2), v_inv)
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
    'grupo', jsonb_build_object('nombre', g.nombre, 'fecha', g.fecha, 'precio_max', g.precio_max, 'sorteado', g.sorteado),
    'participantes', coalesce((select jsonb_agg(p.nombre order by p.creado_en) from public.participantes p where p.grupo_id = g.id), '[]'::jsonb));
end $$;

create or replace function public.unirse(p_invitacion text, p_nombre text)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare g public.grupos; v_nombre text := public.as_nombre(p_nombre, 40); v_cod text := public.as_codigo(8);
begin
  select * into g from public.grupos where invitacion = lower(trim(coalesce(p_invitacion, ''))) for update;
  if g.id is null then return jsonb_build_object('estado', 'no_existe'); end if;
  if g.sorteado then return jsonb_build_object('estado', 'cerrado'); end if;
  if v_nombre = '' then return jsonb_build_object('estado', 'datos_invalidos'); end if;
  if (select count(*) from public.participantes where grupo_id = g.id) >= 50 then return jsonb_build_object('estado', 'lleno'); end if;
  if exists (select 1 from public.participantes where grupo_id = g.id and lower(nombre) = lower(v_nombre)) then
    return jsonb_build_object('estado', 'nombre_repetido');
  end if;
  insert into public.participantes (grupo_id, nombre, codigo_hash) values (g.id, v_nombre, extensions.crypt(v_cod, extensions.gen_salt('bf')));
  return jsonb_build_object('estado', 'ok', 'codigo', v_cod);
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
    'grupo', jsonb_build_object('nombre', g.nombre, 'fecha', g.fecha, 'precio_max', g.precio_max, 'sorteado', g.sorteado),
    'participantes', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'nombre', p.nombre, 'es_org', p.es_org,
        'tiene_lista', jsonb_array_length(p.deseos) > 0) order by p.creado_en)
      from public.participantes p where p.grupo_id = g.id), '[]'::jsonb),
    'asignado', case when a.id is null then null else jsonb_build_object('nombre', a.nombre, 'deseos', a.deseos) end);
end $$;

create or replace function public.guardar_deseos(p_invitacion text, p_codigo text, p_deseos jsonb)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare yo public.participantes := public.as_participante(p_invitacion, p_codigo); v jsonb := public.as_limpiar_deseos(p_deseos);
begin
  if yo.id is null then return jsonb_build_object('estado', 'codigo_incorrecto'); end if;
  update public.participantes set deseos = v where id = yo.id;
  return jsonb_build_object('estado', 'ok', 'deseos', v);
end $$;

create or replace function public.quitar_participante(p_invitacion text, p_codigo text, p_id uuid)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare yo public.participantes := public.as_participante(p_invitacion, p_codigo); n int;
begin
  if yo.id is null then return jsonb_build_object('estado', 'codigo_incorrecto'); end if;
  if not yo.es_org then return jsonb_build_object('estado', 'sin_permiso'); end if;
  if (select sorteado from public.grupos where id = yo.grupo_id) then return jsonb_build_object('estado', 'ya_sorteado'); end if;
  if p_id = yo.id then return jsonb_build_object('estado', 'no_puedes'); end if;
  delete from public.participantes where id = p_id and grupo_id = yo.grupo_id;
  get diagnostics n = row_count;
  return jsonb_build_object('estado', case when n = 1 then 'ok' else 'no_existe' end);
end $$;

create or replace function public.sortear(p_invitacion text, p_codigo text)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare yo public.participantes := public.as_participante(p_invitacion, p_codigo); g public.grupos;
begin
  if yo.id is null then return jsonb_build_object('estado', 'codigo_incorrecto'); end if;
  if not yo.es_org then return jsonb_build_object('estado', 'sin_permiso'); end if;
  select * into g from public.grupos where id = yo.grupo_id for update;
  if g.sorteado then return jsonb_build_object('estado', 'ya_sorteado'); end if;
  if (select count(*) from public.participantes where grupo_id = g.id) < 3 then return jsonb_build_object('estado', 'pocos'); end if;
  -- se barajan y cada uno regala al siguiente (el último al primero): un solo círculo, nadie se saca a sí mismo
  with o as materialized (
    select id, row_number() over (order by random()) as rn, count(*) over () as n
    from public.participantes where grupo_id = g.id)
  update public.participantes p set regala_a = o2.id
  from o o1 join o o2 on o2.rn = (o1.rn % o1.n) + 1
  where p.id = o1.id;
  update public.grupos set sorteado = true where id = g.id;
  return jsonb_build_object('estado', 'ok');
end $$;

revoke all on function public.crear_grupo(text, text, date, numeric), public.ver_grupo(text), public.unirse(text, text),
  public.entrar(text, text), public.guardar_deseos(text, text, jsonb), public.quitar_participante(text, text, uuid),
  public.sortear(text, text) from public, anon, authenticated;
grant execute on function public.crear_grupo(text, text, date, numeric), public.ver_grupo(text), public.unirse(text, text),
  public.entrar(text, text), public.guardar_deseos(text, text, jsonb), public.quitar_participante(text, text, uuid),
  public.sortear(text, text) to anon, authenticated;
