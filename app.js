/* Amigo secreto. Todo pasa por funciones de Supabase: la clave publicable solo puede llamarlas, no leer tablas. */
{
const API = 'https://ytppcvcxlyxcilkyqyyx.supabase.co/rest/v1/rpc/';
const KEY = 'sb_publishable_UYobHRZGioSe641y1dYCvw__EBLTw-p';
const app = document.getElementById('app');
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ERRORES = {
  datos_invalidos: 'Revisa los datos: falta algo o el precio no es válido.',
  no_existe: 'Ese grupo no existe. Revisa el enlace que te mandaron.',
  cerrado: 'El sorteo ya se hizo: ya no se puede unir nadie más.',
  lleno: 'El grupo ya tiene 50 personas.',
  nombre_repetido: 'Ya hay alguien con ese nombre en el grupo. Agrega tu apellido o un apodo.',
  codigo_incorrecto: 'Ese código no es de este grupo. Revísalo.',
  sin_permiso: 'Solo quien organiza puede hacer eso.',
  ya_sorteado: 'El sorteo ya se hizo.',
  pocos: 'Se necesitan al menos 3 personas para sortear.',
  no_puedes: 'No puedes quitarte a ti.'
};
async function rpc(fn, args) {
  let r;
  try { r = await fetch(API + fn, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args) }); }
  catch (e) { throw new Error('Sin conexión. Revisa tu internet e inténtalo de nuevo.'); }
  if (!r.ok) throw new Error('Hubo un problema con el servidor. Inténtalo de nuevo en un momento.');
  const d = await r.json();
  if (d.estado !== 'ok') throw Object.assign(new Error(ERRORES[d.estado] || 'No se pudo completar.'), { estado: d.estado });
  return d;
}

// Este celular recuerda el código de cada grupo y la lista de grupos (comodidad: si falla, se vuelve a entrar con el código)
const memoria = {
  codigo: inv => { try { return localStorage.getItem('as-' + inv) || ''; } catch (e) { return ''; } },
  guardar: (inv, c) => { try { localStorage.setItem('as-' + inv, c); } catch (e) {} },
  olvidar: inv => { try { localStorage.removeItem('as-' + inv); } catch (e) {} },
  grupos: () => { try { return JSON.parse(localStorage.getItem('as-grupos')) || []; } catch (e) { return []; } },
  recordar(inv, nombre) {
    const g = memoria.grupos().filter(x => x.inv !== inv);
    g.unshift({ inv, nombre });
    try { localStorage.setItem('as-grupos', JSON.stringify(g.slice(0, 10))); } catch (e) {}
  }
};

const fmtCodigo = c => c.slice(0, 4) + '-' + c.slice(4);
const soles = n => 'S/ ' + Number(n).toLocaleString('es-PE', { maximumFractionDigits: 2 });
const fmtFecha = f => new Date(f + 'T12:00:00').toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' });
const enlace = inv => location.origin + location.pathname + '#/g/' + inv;
const waLink = (inv, g) => 'https://wa.me/?text=' + encodeURIComponent(`¡Te invito a nuestro amigo secreto «${g.nombre}»! 🎁 Entra, escribe tu lista de deseos y espera el sorteo: ${enlace(inv)}`);
const datos = g => `<div class="datos">${g.fecha ? `<span class="chip">📅 ${esc(fmtFecha(g.fecha))}</span>` : ''}<span class="chip">${g.precio_max ? '💰 Máximo ' + esc(soles(g.precio_max)) : 'Sin precio máximo'}</span></div>`;
const listaDeseos = (arr, vacio) => arr.length ? arr.map(d => `<div class="deseo"><b>${esc(d.texto)}</b>${d.precio != null ? `<small>Aprox. ${esc(soles(d.precio))}</small>` : ''}${/^https:\/\//.test(d.link || '') ? `<a href="${esc(d.link)}" target="_blank" rel="noopener nofollow">Ver link</a>` : ''}</div>`).join('') : `<p class="nota">${esc(vacio)}</p>`;
const REGALO = `<svg viewBox="0 0 140 140" role="img" aria-label="Caja de regalo">
  <ellipse cx="70" cy="128" rx="50" ry="7" fill="#000" opacity=".18"/>
  <rect x="22" y="58" width="96" height="66" rx="8" fill="#fff"/><rect x="22" y="58" width="96" height="16" fill="#f4dfe2"/>
  <rect x="14" y="42" width="112" height="24" rx="6" fill="#ffe08a"/><rect x="14" y="58" width="112" height="8" fill="#f2b705" opacity=".6"/>
  <rect x="61" y="42" width="18" height="82" fill="#0b6e4f"/>
  <path d="M70 42c-8-20-36-24-34-8 2 12 24 10 34 8zM70 42c8-20 36-24 34-8-2 12-24 10-34 8z" fill="#0b6e4f"/>
  <circle cx="70" cy="40" r="7" fill="#085a40"/>
  <circle cx="34" cy="22" r="3" fill="#ffe08a"/><circle cx="114" cy="16" r="2.5" fill="#fff"/><circle cx="122" cy="36" r="2" fill="#ffe08a"/>
</svg>`;
let nuevoCodigo = '';   // el código recién creado se muestra arriba, destacado, la primera vez

function errorTarjeta(m) {
  app.innerHTML = `<section class="tarjeta"><p class="msg">${esc(m)}</p><a class="boton sec" href="#/">Ir al inicio</a></section>`;
}
async function conBoton(boton, msg, tarea) {   // desactiva el botón mientras trabaja y muestra el error si algo falla
  boton.disabled = true; msg.textContent = '';
  try { await tarea(); } catch (e) { msg.textContent = e.message; } finally { boton.disabled = false; }
}

// ===== Inicio: crear un grupo =====
function inicio() {
  const mios = memoria.grupos();
  app.innerHTML = `
  <section class="portada">
    <div><h1>Tu amigo secreto, sin papelitos</h1>
      <p>Crea el grupo y comparte el enlace. Cada uno escribe su lista de deseos y el sorteo es secreto, incluso para quien organiza.</p></div>
    ${REGALO}
  </section>
  ${mios.length ? `<section class="tarjeta"><h3>Tus grupos</h3><ul class="lista">${mios.map(g => `<li><a href="#/g/${esc(g.inv)}">${esc(g.nombre)}</a><span class="chip">Entrar</span></li>`).join('')}</ul></section>` : ''}
  <form class="tarjeta" id="f-crear" novalidate>
    <h2>Crear un grupo</h2>
    <label>Nombre del grupo<input id="c-nombre" maxlength="60" placeholder="Navidad familia 2026" required></label>
    <label>Tu nombre<input id="c-yo" maxlength="40" placeholder="Así te verán los demás" required autocomplete="given-name"></label>
    <div class="fila2">
      <label>Fecha del intercambio<input id="c-fecha" type="date"></label>
      <label>Precio máximo (S/)<input id="c-precio" type="number" min="1" max="100000" step="1" inputmode="numeric" placeholder="Opcional"></label>
    </div>
    <p class="msg" id="c-msg" role="alert"></p>
    <button type="submit">Crear grupo</button>
  </form>`;
  $('f-crear').addEventListener('submit', e => {
    e.preventDefault();
    const nombre = $('c-nombre').value.trim(), yo = $('c-yo').value.trim(), precio = $('c-precio').value;
    if (!nombre || !yo) { $('c-msg').textContent = 'Escribe el nombre del grupo y tu nombre.'; return; }
    conBoton(e.target.querySelector('button'), $('c-msg'), async () => {
      const r = await rpc('crear_grupo', { p_nombre: nombre, p_mi_nombre: yo, p_fecha: $('c-fecha').value || null, p_precio_max: precio ? Number(precio) : null });
      memoria.guardar(r.invitacion, r.codigo); memoria.recordar(r.invitacion, nombre);
      nuevoCodigo = r.codigo;
      location.hash = '#/g/' + r.invitacion;
    });
  });
}

// ===== Grupo sin código: unirse o entrar =====
async function verGrupo(inv) {
  const cod = memoria.codigo(inv);
  if (cod) return panel(inv, cod);
  app.innerHTML = '<p class="cargando">Cargando el grupo…</p>';
  let r;
  try { r = await rpc('ver_grupo', { p_invitacion: inv }); } catch (e) { return errorTarjeta(e.message); }
  const g = r.grupo;
  app.innerHTML = `
  <section class="tarjeta">
    <span class="etq">Te invitaron a</span><h2>${esc(g.nombre)}</h2>${datos(g)}
    <span class="etq">Ya están (${r.participantes.length})</span>
    <p>${r.participantes.map(esc).join(', ')}</p>
  </section>
  ${g.sorteado ? '<section class="tarjeta"><p><b>El sorteo ya se hizo.</b> Si eres parte del grupo, entra con tu código.</p></section>' : `
  <form class="tarjeta" id="f-unir" novalidate>
    <h3>Unirme al grupo</h3>
    <label>Tu nombre<input id="u-nombre" maxlength="40" required autocomplete="given-name" placeholder="Como te conocen en el grupo"></label>
    <p class="msg" id="u-msg" role="alert"></p>
    <button type="submit">Unirme</button>
  </form>`}
  <form class="tarjeta" id="f-codigo" novalidate>
    <h3>Ya tengo mi código</h3>
    <label>Código<input id="e-cod" maxlength="9" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABCD-2345"></label>
    <p class="msg" id="e-msg" role="alert"></p>
    <button type="submit" class="sec">Entrar</button>
  </form>`;
  $('f-unir')?.addEventListener('submit', e => {
    e.preventDefault();
    const nombre = $('u-nombre').value.trim();
    if (!nombre) { $('u-msg').textContent = 'Escribe tu nombre.'; return; }
    conBoton(e.target.querySelector('button'), $('u-msg'), async () => {
      const u = await rpc('unirse', { p_invitacion: inv, p_nombre: nombre });
      memoria.guardar(inv, u.codigo); memoria.recordar(inv, g.nombre);
      nuevoCodigo = u.codigo;
      panel(inv, u.codigo);
    });
  });
  $('f-codigo').addEventListener('submit', e => {
    e.preventDefault();
    const c = $('e-cod').value.replace(/[^a-z0-9]/gi, '').toUpperCase();
    if (c.length !== 8) { $('e-msg').textContent = 'El código tiene 8 letras y números.'; return; }
    conBoton(e.target.querySelector('button'), $('e-msg'), async () => {
      await rpc('entrar', { p_invitacion: inv, p_codigo: c });
      memoria.guardar(inv, c);
      panel(inv, c);
    });
  });
}

// ===== Mi panel: lo que me tocó, mi lista, participantes y sorteo =====
let deseos = [];
async function panel(inv, cod) {
  app.innerHTML = '<p class="cargando">Cargando…</p>';
  let r;
  try { r = await rpc('entrar', { p_invitacion: inv, p_codigo: cod }); }
  catch (e) {
    if (e.estado === 'codigo_incorrecto') { memoria.olvidar(inv); return verGrupo(inv); }
    return errorTarjeta(e.message);
  }
  const g = r.grupo, yo = r.yo, n = r.participantes.length, destacado = nuevoCodigo === cod;
  memoria.recordar(inv, g.nombre);
  deseos = yo.deseos.map(d => ({ ...d }));
  const tarjetaCodigo = `<section class="tarjeta"><h3>${destacado ? '¡Listo! Este es tu código' : 'Tu código'}</h3>
    <div class="codigo">${esc(fmtCodigo(cod))}</div>
    <p class="nota">Anótalo o toma captura: con él entras desde otro celular. Este celular ya lo recuerda.</p></section>`;
  app.innerHTML = `
  ${r.asignado ? `<section class="tarjeta toco"><span class="etq">🎁 Te tocó regalarle a</span><h2>${esc(r.asignado.nombre)}</h2>${datos(g)}
    <span class="etq">Su lista de deseos</span>${listaDeseos(r.asignado.deseos, 'Todavía no escribió su lista. Vuelve a mirar más tarde.')}</section>` : ''}
  ${destacado ? tarjetaCodigo : ''}
  <section class="tarjeta">
    <span class="etq">Grupo</span><h2>${esc(g.nombre)}</h2>${datos(g)}
    ${g.sorteado ? '' : `<p class="nota">Todavía no se hace el sorteo. ${yo.es_org ? 'Tú lo haces cuando estén todos.' : 'Lo hace quien organiza cuando estén todos.'}</p>`}
  </section>
  <section class="tarjeta">
    <h3>Mi lista de deseos</h3>
    <p class="nota">Hasta 10 ideas, para que quien te toque sepa qué regalarte${g.precio_max ? ` (máximo ${esc(soles(g.precio_max))})` : ''}.</p>
    <div class="editor" id="editor"></div>
    <div class="acciones"><button type="button" class="sec" id="agregar">+ Agregar deseo</button><button type="button" id="guardar">Guardar mi lista</button></div>
    <p class="msg" id="d-msg" role="status"></p>
  </section>
  <section class="tarjeta">
    <h3>Participantes (${n})</h3>
    <ul class="lista">${r.participantes.map(p => `<li><span>${esc(p.nombre)}${p.id === yo.id ? ' (tú)' : ''}${p.es_org ? ' · organiza' : ''}</span>
      <span class="datos"><span class="chip ${p.tiene_lista ? 'si' : ''}" ${p.id === yo.id ? 'id="mi-chip"' : ''}>${p.tiene_lista ? '✓ Con lista' : 'Sin lista'}</span>${yo.es_org && !g.sorteado && p.id !== yo.id ? `<button type="button" class="peligro" data-quitar="${esc(p.id)}">Quitar</button>` : ''}</span></li>`).join('')}</ul>
    ${g.sorteado ? '' : `<a class="boton wa" target="_blank" rel="noopener" href="${esc(waLink(inv, g))}">Invitar por WhatsApp</a>
      <p class="nota">O comparte este enlace: <b>${esc(enlace(inv))}</b></p>`}
    ${yo.es_org && !g.sorteado ? `<button type="button" id="sortear" ${n < 3 ? 'disabled' : ''}>Sortear (${n} ${n === 1 ? 'persona' : 'personas'})</button>${n < 3 ? '<p class="nota">Se necesitan al menos 3 personas.</p>' : ''}` : ''}
    <button type="button" class="sec" id="actualizar">Actualizar</button>
    <p class="msg" id="p-msg" role="alert"></p>
  </section>
  ${destacado ? '' : tarjetaCodigo}
  <button type="button" class="sec" id="salir">Salir de este grupo en este celular</button>`;
  nuevoCodigo = '';
  pintarEditor();

  $('editor').addEventListener('input', e => {
    const i = e.target.dataset.i, k = e.target.dataset.k;
    if (i != null) { deseos[i][k] = e.target.value; $('d-msg').textContent = ''; }
  });
  $('editor').addEventListener('click', e => {
    const b = e.target.closest('[data-borrar]');
    if (b) { deseos.splice(+b.dataset.borrar, 1); pintarEditor(); }
  });
  $('agregar').addEventListener('click', () => {
    if (deseos.length >= 10) { $('d-msg').textContent = 'Máximo 10 deseos.'; return; }
    deseos.push({ texto: '' }); pintarEditor();
    $('editor').querySelector(`[data-i="${deseos.length - 1}"][data-k="texto"]`).focus();
  });
  $('guardar').addEventListener('click', e => conBoton(e.target, $('d-msg'), async () => {
    const malos = deseos.filter(d => d.link && !/^https:\/\//.test(d.link.trim())).length;
    const envio = deseos.map(d => ({ texto: d.texto, precio: d.precio === '' || d.precio == null ? null : String(d.precio), link: d.link || null }));
    const s = await rpc('guardar_deseos', { p_invitacion: inv, p_codigo: cod, p_deseos: envio });
    deseos = s.deseos.map(d => ({ ...d })); pintarEditor();
    $('mi-chip').className = 'chip' + (deseos.length ? ' si' : ''); $('mi-chip').textContent = deseos.length ? '✓ Con lista' : 'Sin lista';
    $('d-msg').innerHTML = `<span class="ok">Lista guardada ✓</span>${malos ? ' · Los links deben empezar con https://; quitamos los que no.' : ''}`;
  }));
  app.querySelectorAll('[data-quitar]').forEach(b => b.addEventListener('click', () => {
    if (!b.dataset.seguro) { b.dataset.seguro = '1'; b.textContent = '¿Seguro?'; return; }
    conBoton(b, $('p-msg'), async () => { await rpc('quitar_participante', { p_invitacion: inv, p_codigo: cod, p_id: b.dataset.quitar }); panel(inv, cod); });
  }));
  $('sortear')?.addEventListener('click', e => {
    const b = e.currentTarget;
    if (!b.dataset.seguro) { b.dataset.seguro = '1'; b.textContent = '¿Sortear ya? Después nadie más podrá unirse'; return; }
    conBoton(b, $('p-msg'), async () => { await rpc('sortear', { p_invitacion: inv, p_codigo: cod }); panel(inv, cod); });
  });
  $('actualizar').addEventListener('click', () => panel(inv, cod));
  $('salir').addEventListener('click', e => {
    const b = e.currentTarget;
    if (!b.dataset.seguro) { b.dataset.seguro = '1'; b.textContent = `¿Seguro? Para volver necesitarás tu código ${fmtCodigo(cod)}`; return; }
    memoria.olvidar(inv); location.hash = '#/';
  });
}
function pintarEditor() {
  $('editor').innerHTML = deseos.length ? deseos.map((d, i) => `<div class="item">
    <input aria-label="Deseo ${i + 1}" maxlength="120" data-i="${i}" data-k="texto" value="${esc(d.texto)}" placeholder="Ej. Audífonos inalámbricos">
    <input aria-label="Precio aproximado del deseo ${i + 1}, en soles" type="number" min="0" step="1" inputmode="numeric" data-i="${i}" data-k="precio" value="${esc(d.precio)}" placeholder="S/">
    <button type="button" aria-label="Quitar deseo ${i + 1}" data-borrar="${i}">✕</button>
    <input class="link" aria-label="Link del deseo ${i + 1} (opcional)" type="url" maxlength="300" data-i="${i}" data-k="link" value="${esc(d.link)}" placeholder="Link (opcional): https://…">
  </div>`).join('') : '<p class="nota">Todavía no tienes deseos. Agrega el primero.</p>';
}

function ruta() {
  const m = location.hash.match(/^#\/g\/([a-z0-9]{10})$/i);
  if (m) verGrupo(m[1].toLowerCase()); else inicio();
  scrollTo(0, 0);
}
addEventListener('hashchange', ruta);
ruta();
}
