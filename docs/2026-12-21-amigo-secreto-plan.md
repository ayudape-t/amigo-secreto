# Amigo secreto — Plan de trabajo

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Página de amigo secreto con grupos, listas de deseos propias, precio máximo opcional y sorteo secreto, que cualquiera abre sin cuenta.

**Architecture:**
- Supabase (proyecto `amigo-secreto`): tablas con RLS y sin políticas. Siete funciones `SECURITY DEFINER` son la única puerta.
- Página estática (`index.html` + `app.js` + `estilos.css`) que llama esas funciones con la clave publicable.
- Se publica con GitHub Pages desde el repo `amigo-secreto`.

**Tech Stack:** Postgres/plpgsql, pgcrypto (`extensions.crypt`), supabase-js 2.x por CDN con versión fija, HTML/CSS/JS sin framework.

**Spec:** `docs/2026-12-21-amigo-secreto-design.md`

## Global Constraints
- **Funciones:** `security definer`, `set search_path to ''`, nombres calificados. Devuelven `jsonb` con `estado` (`ok` o un código de error).
- **Permisos:** `revoke all … from public, anon, authenticated` y `grant execute … to anon, authenticated` solo en las 7 funciones públicas.
- **Tablas:** RLS activado, sin políticas, `revoke all` a `anon` y `authenticated`.
- **Códigos:** 8 caracteres de `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, guardados como `extensions.crypt(codigo, extensions.gen_salt('bf'))`.
- **Invitación:** slug de 10 caracteres del mismo alfabeto, en minúsculas.
- **Límites:**
  - nombre de grupo hasta 60 caracteres; nombre de persona hasta 40;
  - hasta 50 personas por grupo;
  - hasta 10 deseos, cada uno con texto de hasta 120 caracteres, precio entre 0 y 100000 y link `https://` de hasta 300;
  - precio máximo del grupo entre 1 y 100000, o null.
- **Sorteo:** con 3 personas como mínimo. Se barajan y cada uno regala al siguiente; el último, al primero.
- **Front-end:**
  - todo texto de la base se pone con `textContent` o escapado;
  - los links se muestran solo si empiezan con `https://`;
  - textos de 13 px o más; funciona a 360 px de ancho.

## Review Focus
1. **Dos personas con el mismo nombre en un grupo:** `unirse` devuelve `nombre_repetido`, sin importar mayúsculas. Prueba en la Tarea 1.
2. **Unirse o editar después del sorteo:** `unirse` devuelve `cerrado`, pero `guardar_deseos` sigue permitido. Prueba en la Tarea 1.
3. **Un participante que no es organizador intenta sortear o quitar a alguien:** devuelve `sin_permiso`. Prueba en la Tarea 1.
4. **Leer el sorteo con la clave pública** (`select` directo sobre las tablas como `anon`): falla por permisos. Prueba en la Tarea 1.
5. **Deseo con link `javascript:` o con HTML en el texto:** el link no se guarda y el HTML se muestra como texto. Prueba en la Tarea 1 (base) y revisión a mano en la Tarea 2.

---

### Task 1: Base de datos y funciones

**Files:**
- Create: `sql/001-amigo-secreto.sql`
- Create: `sql/pruebas/001-amigo-secreto.prueba.sql`

**Interfaces (Produces, llamadas por RPC):**
- `crear_grupo(p_nombre text, p_mi_nombre text, p_fecha date, p_precio_max numeric) → {estado, invitacion, codigo}`. El creador queda como participante con `es_org = true`.
- `ver_grupo(p_invitacion text) → {estado, grupo:{nombre, fecha, precio_max, sorteado}, participantes:[nombre]}`
- `unirse(p_invitacion text, p_nombre text) → {estado, codigo}`. Errores: `no_existe`, `cerrado`, `nombre_repetido`, `lleno`, `datos_invalidos`.
- `entrar(p_invitacion text, p_codigo text) → {estado, yo:{id, nombre, es_org, deseos}, grupo:{…}, participantes:[{id, nombre, tiene_lista}], asignado:null|{nombre, deseos}}`. Error: `codigo_incorrecto`.
- `guardar_deseos(p_invitacion text, p_codigo text, p_deseos jsonb) → {estado}`. `p_deseos` es `[{texto, precio?, link?}]`. Los links que no son https se descartan.
- `quitar_participante(p_invitacion text, p_codigo text, p_id uuid) → {estado}`. Solo el organizador, antes del sorteo y no a sí mismo.
- `sortear(p_invitacion text, p_codigo text) → {estado}`. Solo el organizador. Errores: `pocos` (menos de 3) y `ya_sorteado`.
- Tablas: `grupos(id, nombre, fecha, precio_max, invitacion unique, sorteado bool, creado_en)` y `participantes(id, grupo_id, nombre, codigo_hash, es_org, deseos jsonb default '[]', regala_a uuid null, creado_en)`.

- [ ] **Step 1: Write the failing test.** En un bloque `DO` con `assert`, en este orden:
  - crear un grupo con precio máximo 50;
  - unir a Ana y a Beto. Unir a «ana» → `nombre_repetido`;
  - Beto intenta sortear → `sin_permiso`;
  - sortear con 3 personas → `ok`. Después:
    - nadie tiene `regala_a` igual a sí mismo;
    - los 3 `regala_a` son distintos;
    - Ana, con su código, ve `asignado.nombre` distinto de «Ana»;
  - `unirse` después del sorteo → `cerrado`;
  - `guardar_deseos` con `[{"texto":"<b>x</b>","link":"javascript:alert(1)"}]` → `ok`, y queda el texto tal cual pero sin link;
  - `entrar` con un código malo → `codigo_incorrecto`;
  - `set local role anon; select count(*) from public.participantes` → error de permisos (se prueba atrapando la excepción).
- [ ] **Step 2: Run it to see it fail.** `execute_sql`: `begin; <prueba>; rollback;` → ERROR `function public.crear_grupo… does not exist`.
- [ ] **Step 3: Write the migration** (tablas, permisos y las 7 funciones).
- [ ] **Step 4: Run it to see it pass.** `begin; <migración>; <prueba>; rollback;` → sin errores. Después `apply_migration` y `get_advisors` (security) sin alertas nuevas que no sean de las funciones públicas a propósito.
- [ ] **Step 5: Commit**

### Task 2: Página

**Files:**
- Create: `index.html`, `estilos.css`, `app.js`

**Interfaces:**
- Consumes: las 7 funciones de la Tarea 1, la URL del proyecto y la clave publicable.

**Rutas por hash:**
- `#/` → crear un grupo.
- `#/g/<invitacion>` → ver el grupo. Si `localStorage['as-'+invitacion]` tiene un código, entra directo; si no, ofrece «Unirme» o «Ya tengo código».

**Mi panel:**
- mi código, grande, con «Anótalo»;
- el editor de mi lista;
- la lista de participantes con ✓ si ya tienen lista;
- botón de WhatsApp con el enlace de invitación;
- para el organizador: «Quitar» y «Sortear (n personas)»;
- después del sorteo: la tarjeta «Te tocó X» con su lista, el precio máximo y la fecha.

- [ ] **Step 1:** El algoritmo del sorteo vive en la base, así que no hay lógica de JS que valga la pena aislar. `node --check app.js` es la prueba de sintaxis.
- [ ] **Step 2:** Prueba de punta a punta con Playwright contra la base real, si el entorno lo permite:
  - crear un grupo;
  - unir a 2 personas en otras pestañas;
  - sortear;
  - cada uno ve a alguien distinto de sí mismo.
  Si el entorno lo bloquea, se hace a mano en el sitio publicado.
- [ ] **Step 3: Commit**

### Task 3: Publicar

- [ ] Repositorio `amigo-secreto` (público, lo crea el usuario) → push → activar GitHub Pages desde `main` y `/` con `gh api` → abrir la dirección y crear un grupo de prueba.
