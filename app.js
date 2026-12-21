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
  no_puedes: 'No puedes quitarte a ti.',
  misma_persona: 'Elige dos personas distintas.',
  imposible: 'Con esas parejas no se puede sortear. Quita alguna e intenta de nuevo.'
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

// Este celular recuerda códigos, grupos y qué tutoriales ya vio (comodidad: si falla, todo sigue funcionando)
const leer = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const escribir = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
const memoria = {
  codigo: inv => leer('as-' + inv) || '',
  guardar: (inv, c) => escribir('as-' + inv, c),
  olvidar: inv => { escribir('as-' + inv, null); escribir('as-grupos', JSON.stringify(memoria.grupos().filter(x => x.inv !== inv))); },
  grupos: () => { try { return JSON.parse(leer('as-grupos')) || []; } catch (e) { return []; } },
  recordar(inv, nombre) {
    const g = memoria.grupos().filter(x => x.inv !== inv);
    g.unshift({ inv, nombre });
    escribir('as-grupos', JSON.stringify(g.slice(0, 10)));
  }
};

const fmtCodigo = c => c.slice(0, 4) + '-' + c.slice(4);
const soles = n => 'S/ ' + Number(n).toLocaleString('es-PE', { maximumFractionDigits: 2 });
const fmtFecha = f => new Date(f + 'T12:00:00').toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' });
const enlace = inv => location.origin + location.pathname + '#/g/' + inv;
const waLink = (inv, g) => 'https://wa.me/?text=' + encodeURIComponent(`¡Te invito a nuestro amigo secreto «${g.nombre}»! 🎁 Entra, escribe tu lista de deseos y espera el sorteo: ${enlace(inv)}`);
const datos = g => `<div class="datos">${g.fecha ? `<span class="chip">${esc(fmtFecha(g.fecha))}</span>` : ''}<span class="chip">${g.precio_min ? 'Mínimo ' + esc(soles(g.precio_min)) : 'Sin precio mínimo'}</span></div>`;

// ===== Dibujos (propios, estilo Navidad vintage) =====
const LAZO = `<svg class="lazo" viewBox="0 0 140 120" aria-hidden="true"><defs><linearGradient id="terciopelo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c8323f"/><stop offset=".55" stop-color="#8e1b2b"/><stop offset="1" stop-color="#4d0812"/></linearGradient></defs>
  <path d="M70 46C48 10 8 6 10 34c2 24 36 24 60 12z" fill="url(#terciopelo)"/><path d="M70 46c22-36 62-40 60-12-2 24-36 24-60 12z" fill="url(#terciopelo)"/>
  <path d="M26 26c12-6 28 2 38 14M114 26c-12-6-28 2-38 14" stroke="#e86a78" stroke-width="2.5" fill="none" opacity=".45"/>
  <path d="M64 52C56 72 44 94 34 112l14-3 7 9c8-20 13-40 15-62z" fill="#7a0f1f"/><path d="M76 52c8 20 20 42 30 60l-14-3-7 9c-8-20-13-40-15-62z" fill="#6e0d1c"/>
  <ellipse cx="70" cy="48" rx="11" ry="10" fill="#8e1b2b"/><ellipse cx="67" cy="45" rx="4" ry="3" fill="#e86a78" opacity=".45"/>
  <path d="M96 74c6-10 18-12 26-6-8 2-14 8-16 16-4-2-8-6-10-10z" fill="#2f4a32"/><path d="M98 86c10-4 20 0 24 8-8-1-15 2-20 8-2-4-4-10-4-16z" fill="#3c5c3f"/>
  <circle cx="98" cy="82" r="5" fill="#b3122e"/><circle cx="106" cy="86" r="4.5" fill="#c8323f"/><circle cx="101" cy="91" r="4" fill="#a3192e"/></svg>`;
const ACEBO = `<svg class="acebo" viewBox="0 0 60 44" aria-hidden="true"><path d="M30 24C20 6 4 6 2 16c8 0 10 6 8 12 8-6 14-4 20-4z" fill="#2f4a32"/><path d="M30 24c10-18 26-18 28-8-8 0-10 6-8 12-8-6-14-4-20-4z" fill="#3c5c3f"/><circle cx="26" cy="26" r="5" fill="#b3122e"/><circle cx="34" cy="27" r="5" fill="#c8323f"/><circle cx="30" cy="33" r="4.5" fill="#a3192e"/></svg>`;
const ESTRELLA = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.6 6.9L22 9.3l-5.8 4.6 2 7.1L12 17l-6.2 4 2-7.1L2 9.3l7.4-.4z" fill="#f3c9ce" opacity=".9"/></svg>`;
const CORAZON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 7.9 3.6 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.4 0 5.6 3.4 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" fill="currentColor"/></svg>`;
const FLECHA = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const EQUIS = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
const ICONOS = {
  lazo: `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 20C16 6 2 6 4 16c1 8 12 8 20 4zM24 20c8-14 22-14 20-4-1 8-12 8-20 4z" fill="#8e1b2b"/><path d="M22 22l-8 22 5-2 3 4 4-24zM26 22l8 22-5-2-3 4-4-24z" fill="#6e0d1c"/><circle cx="24" cy="21" r="4.5" fill="#a3192e"/></svg>`,
  sobre: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="4" y="12" width="40" height="28" rx="3" fill="#a3192e"/><path d="M4 14l20 15 20-15" fill="none" stroke="#6e0d1c" stroke-width="2.5"/><circle cx="24" cy="29" r="6" fill="#d9b25f"/></svg>`,
  etiqueta: `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M14 8h22l6 6v28H14l-6-6V14z" fill="#f1e1c3" stroke="#b8893a" stroke-width="2"/><circle cx="20" cy="16" r="3" fill="#fffaf0" stroke="#b8893a" stroke-width="1.5"/><path d="M18 26h16M18 32h12" stroke="#8e1b2b" stroke-width="2.5" stroke-linecap="round"/></svg>`,
  esfera: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="19" y="4" width="10" height="6" rx="1.5" fill="#d9b25f"/><circle cx="24" cy="28" r="16" fill="#8e1b2b"/><path d="M24 16v24M14 22l20 12M34 22 14 34" stroke="#f3d9a0" stroke-width="1.6"/></svg>`
};

// ===== Nieve =====
const reducir = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const espera = ms => new Promise(r => setTimeout(r, ms));
// Estallido de confeti dorado, rojo y verde desde un elemento (se borra solo al terminar)
const COLORES = ['#d9b25f', '#f3d9a0', '#c8323f', '#a3192e', '#3f7a4a', '#fffaf0'];
function chispas(origen, n = 28, fuerza = 1) {
  if (reducir() || !origen) return;
  const r = origen.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const capa = document.createElement('div'); capa.className = 'chispas'; capa.setAttribute('aria-hidden', 'true');
  document.body.append(capa);
  let vivas = n;
  for (let i = 0; i < n; i++) {
    const c = document.createElement('i');
    c.className = 'chispa ' + ['circulo', 'estrella', 'tira'][i % 3];
    c.style.cssText = `left:${x}px;top:${y}px;background:${COLORES[i % COLORES.length]}`;
    capa.append(c);
    const ang = Math.random() * Math.PI * 2, dist = (50 + Math.random() * 110) * fuerza;
    const dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist - 40 * fuerza, giro = (Math.random() - .5) * 720;
    c.animate([
      { transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 },
      { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) rotate(${giro / 2}deg)`, opacity: 1, offset: .55 },
      { transform: `translate(calc(-50% + ${dx * 1.15}px),calc(-50% + ${dy + 90}px)) rotate(${giro}deg) scale(.6)`, opacity: 0 }
    ], { duration: 900 + Math.random() * 600, easing: 'cubic-bezier(.16,1,.3,1)' }).onfinish = () => { if (--vivas === 0) capa.remove(); };
  }
}
// Guirnalda de luces bajo la cabecera: un foco por cada ~46 px de ancho
function luces() {
  const caja = document.querySelector('.luces'), n = Math.max(6, Math.round(caja.clientWidth / 46));
  if (caja.children.length !== n) caja.innerHTML = Array.from({ length: n }, (_, k) => `<span class="tramo" style="--k:${k}"><i></i></span>`).join('');
}
// Las animaciones que se repiten se pausan cuando su zona no está en pantalla
const vigia = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('dormido', !e.isIntersecting))) : null;
const vigilar = el => el && vigia?.observe(el);
// Momento del sorteo: los nombres se barajan, entran al sobre y se estampa el sello
async function animarSorteo(nombres, tarea) {
  const capa = document.createElement('div'); capa.className = 'sorteo-capa'; capa.setAttribute('role', 'status');
  capa.innerHTML = `<div class="nieve" aria-hidden="true"></div>
    <div class="mezcla" aria-hidden="true">${nombres.slice(0, 12).map((n, k) => {
      const v = () => Math.round((Math.random() - .5) * 220) + 'px', w = () => Math.round((Math.random() - .5) * 150) + 'px', g = () => Math.round((Math.random() - .5) * 40) + 'deg';
      return `<span class="etiqueta-nombre" style="--k:${k};--x0:${v()};--y0:${w()};--r0:${g()};--x1:${v()};--y1:${w()};--r1:${g()};--x2:${v()};--y2:${w()}">${esc(n)}</span>`;
    }).join('')}</div>
    <div class="sorteo-sello" aria-hidden="true">${ESTRELLA}</div>
    <p class="sorteo-txt">Mezclando los nombres…</p>`;
  document.body.append(capa); nieve(capa.querySelector('.nieve'), 18);
  try { await Promise.all([tarea(), espera(reducir() ? 700 : 2300)]); }
  catch (e) { capa.remove(); throw e; }
  capa.classList.add('listo');
  capa.querySelector('.sorteo-txt').innerHTML = '<span class="guion">¡Sorteo hecho!</span>Cada uno ya puede abrir su sobre.';
  chispas(capa.querySelector('.sorteo-sello'), 60, 1.6);
  await espera(reducir() ? 900 : 1700);
  capa.classList.add('saliendo'); await espera(300); capa.remove();
}

function nieve(caja, n) {
  caja.innerHTML = Array.from({ length: n }, () => {
    const t = 8 + Math.random() * 10;
    return `<span class="copo" style="left:${Math.random() * 100}%;font-size:${7 + Math.random() * 9}px;animation-duration:${t}s;animation-delay:${-Math.random() * t}s;--deriva:${-20 + Math.random() * 40}px">${Math.random() < .7 ? '❄' : '✦'}</span>`;
  }).join('');
}
nieve(document.querySelector('.cabecera .nieve'), 14);

// ===== Burbujitas del tutorial =====
const TOURS = {
  inicio: [['c-nombre', '¡Hola! Empieza aquí: escribe el nombre del grupo y, abajo, el tuyo.'],
           ['c-precio', 'Si quieren, pongan un precio mínimo para los regalos. Es opcional.'],
           ['crear', 'Toca aquí y listo: te damos tu código y el enlace para invitar a los demás.']],
  panel: [['estampilla', 'Este es tu código secreto. Anótalo o tómale captura: con él entras desde otro celular.'],
          ['agregar', 'Escribe tu lista de deseos, con precio y link si quieres. Así quien te toque sabe qué regalarte.'],
          ['invitar', 'Invita a los demás por WhatsApp con este botón.'],
          ['sortear', 'Cuando estén todos, toca Sortear. Nadie verá el sorteo completo, ni siquiera tú.']],
  sobre: [['sobre', '¡Ya se hizo el sorteo! Toca el sobre para descubrir a quién le regalas.']]
};
let tour = null;
function tutorial(clave, forzar) {
  if (!forzar && leer('as-tour-' + clave)) return;
  const pasos = TOURS[clave].filter(([id]) => $(id));
  if (!pasos.length) return;
  escribir('as-tour-' + clave, '1');
  cerrarTour();
  tour = { pasos, i: 0 };
  document.body.insertAdjacentHTML('beforeend', `<div class="tour-fondo" id="tour-fondo"></div><div class="tour-aro" id="tour-aro"></div>
    <div class="burbuja" id="burbuja" role="dialog" aria-modal="true" aria-labelledby="tour-txt"><h4>¡Mira!</h4><p id="tour-txt"></p>
    <div class="tour-pie"><span class="puntos" id="tour-puntos"></span><span class="tour-botones"><button type="button" class="sec chico" id="tour-saltar">Saltar</button><button type="button" class="chico" id="tour-sig">Siguiente</button></span></div></div>`);
  $('tour-saltar').addEventListener('click', cerrarTour);
  $('tour-sig').addEventListener('click', siguientePaso);
  $('tour-fondo').addEventListener('click', siguientePaso);
  mostrarPaso();
  $('tour-sig').focus();
}
function mostrarPaso() {
  const [id, txt] = tour.pasos[tour.i], t = $(id);
  if (!t) return siguientePaso();
  t.scrollIntoView({ block: 'center' });
  const r = t.getBoundingClientRect(), aro = $('tour-aro'), b = $('burbuja');
  Object.assign(aro.style, { left: r.left + scrollX - 6 + 'px', top: r.top + scrollY - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px' });
  $('tour-txt').textContent = txt;
  $('tour-puntos').innerHTML = tour.pasos.map((_, k) => `<span class="${k === tour.i ? 'on' : ''}"></span>`).join('');
  $('tour-sig').textContent = tour.i === tour.pasos.length - 1 ? '¡Entendido!' : 'Siguiente';
  b.classList.remove('arriba', 'abajo');
  b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';   // vuelve a reproducir el "pop"
  const w = b.offsetWidth, h = b.offsetHeight, abajo = innerHeight - r.bottom > h + 30 || r.top < h + 30;
  const left = Math.min(Math.max(16, r.left + r.width / 2 - w / 2), innerWidth - w - 16);
  b.style.left = left + scrollX + 'px';
  b.style.top = (abajo ? r.bottom + scrollY + 18 : r.top + scrollY - h - 18) + 'px';
  b.classList.add(abajo ? 'abajo' : 'arriba');
  b.style.setProperty('--flecha', Math.min(Math.max(18, r.left + r.width / 2 - left - 12), w - 40) + 'px');
}
function siguientePaso() { if (!tour) return; tour.i++; tour.i < tour.pasos.length ? mostrarPaso() : cerrarTour(); }
function cerrarTour() { ['tour-fondo', 'tour-aro', 'burbuja'].forEach(id => $(id)?.remove()); tour = null; }
addEventListener('resize', () => tour && mostrarPaso());
addEventListener('keydown', e => { if (tour && e.key === 'Escape') cerrarTour(); });
$('ayuda').addEventListener('click', () => {
  if ($('crear')) return tutorial('inicio', true);
  if ($('estampilla')) return tutorial($('sobre') && !$('sobre').classList.contains('abierto') ? 'sobre' : 'panel', true);
  $('como')?.scrollIntoView({ block: 'start' });
});

let nuevoCodigo = '';   // el código recién creado se muestra arriba, destacado, la primera vez
function errorTarjeta(m) {
  app.innerHTML = `<section class="tarjeta"><p class="msg">${esc(m)}</p><a class="boton sec" href="#/">Ir al inicio</a></section>`;
}
async function conBoton(boton, msg, tarea) {   // desactiva el botón mientras trabaja y muestra el error si algo falla
  boton.disabled = true; msg.textContent = '';
  try { await tarea(); } catch (e) { msg.textContent = e.message; } finally { boton.disabled = false; }
}
const comoFunciona = `<section class="tarjeta" id="como" style="--i:2">${ACEBO}<h2>¿Cómo funciona?</h2>
  <div class="pasos">
    ${[['lazo', 'Crea el grupo', 'Ponle nombre, fecha y, si quieren, un precio mínimo.'],
       ['sobre', 'Invita por WhatsApp', 'Cada uno entra con el enlace y recibe su código secreto.'],
       ['etiqueta', 'Escribe tu lista', 'Ideas con precio y link, para que acierten con tu regalo.'],
       ['esfera', 'Sorteo secreto', 'Cada uno abre su sobre y ve solo a quién le regala.']]
      .map(([ic, t, p], k) => `<div class="paso" style="--i:${k + 3}"><span class="sello-num">${k + 1}</span>${ICONOS[ic]}<b>${t}</b><p>${p}</p></div>`).join('')}
  </div></section>`;

// ===== Inicio: crear un grupo =====
function inicio() {
  const mios = memoria.grupos();
  app.innerHTML = `
  <section class="portada"><div class="nieve" aria-hidden="true"></div>
    <div><h1><span class="guion">Tu amigo secreto</span>sin papelitos</h1>
      <p>Crea el grupo, comparte el enlace y cada uno escribe su lista de deseos. El sorteo es secreto, incluso para quien organiza.</p></div>
    ${LAZO}
  </section>
  ${mios.length ? `<section class="tarjeta" id="tus-grupos" style="--i:0"><h3>Tus grupos</h3><ul class="lista grupos">${mios.map((g, k) => `<li style="--k:${k}">
      <a class="grupo-link" href="#/g/${esc(g.inv)}"><span class="adorno">${ICONOS.esfera}</span><b>${esc(g.nombre)}</b><span class="chip entrar">Entrar ${FLECHA}</span></a>
      <button type="button" class="quitar-lista" data-olvidar="${esc(g.inv)}" aria-label="Quitar ${esc(g.nombre)} de tus grupos">${EQUIS}</button></li>`).join('')}</ul>
    <p class="nota">Quitarlo de aquí solo lo borra de este celular. Para eliminarlo para todos, entra al grupo.</p></section>` : ''}
  <form class="tarjeta" id="f-crear" novalidate style="--i:1">${ACEBO}
    <h2>Crear un grupo</h2>
    <label>Nombre del grupo<input id="c-nombre" maxlength="60" placeholder="Navidad familia 2026" required></label>
    <label>Tu nombre<input id="c-yo" maxlength="40" placeholder="Así te verán los demás" required autocomplete="given-name"></label>
    <div class="fila2">
      <label>Fecha del intercambio<input id="c-fecha" type="date"></label>
      <label>Precio mínimo (S/)<input id="c-precio" type="number" min="1" max="100000" step="1" inputmode="numeric" placeholder="Opcional"></label>
    </div>
    <p class="msg" id="c-msg" role="alert"></p>
    <button type="submit" id="crear">Crear grupo</button>
  </form>
  ${comoFunciona}`;
  nieve(app.querySelector('.portada .nieve'), 16); vigilar(app.querySelector('.portada'));
  app.querySelectorAll('[data-olvidar]').forEach(b => b.addEventListener('click', async () => {
    if (!b.classList.contains('seguro')) { b.classList.add('seguro'); b.textContent = '¿Quitar?'; b.setAttribute('aria-label', 'Toca otra vez para quitarlo de tus grupos'); return; }
    memoria.olvidar(b.dataset.olvidar);
    const li = b.closest('li'); li.classList.add('sale'); await espera(reducir() ? 0 : 320); li.remove();
    if (!memoria.grupos().length) $('tus-grupos')?.remove();
  }));
  $('f-crear').addEventListener('submit', e => {
    e.preventDefault();
    const nombre = $('c-nombre').value.trim(), yo = $('c-yo').value.trim(), precio = $('c-precio').value;
    if (!nombre || !yo) { $('c-msg').textContent = 'Escribe el nombre del grupo y tu nombre.'; return; }
    conBoton($('crear'), $('c-msg'), async () => {
      const r = await rpc('crear_grupo', { p_nombre: nombre, p_mi_nombre: yo, p_fecha: $('c-fecha').value || null, p_precio_min: precio ? Number(precio) : null });
      memoria.guardar(r.invitacion, r.codigo); memoria.recordar(r.invitacion, nombre);
      nuevoCodigo = r.codigo; chispas($('crear'), 40, 1.3);
      location.hash = '#/g/' + r.invitacion;
    });
  });
  setTimeout(() => tutorial('inicio'), 900);
}

// ===== Grupo sin código: unirse o entrar =====
async function verGrupo(inv) {
  const cod = memoria.codigo(inv);
  if (cod) return panel(inv, cod);
  app.innerHTML = '<p class="cargando">Cargando el grupo…</p>';
  let r;
  try { r = await rpc('ver_grupo', { p_invitacion: inv }); } catch (e) { if (e.estado === 'no_existe') memoria.olvidar(inv); return errorTarjeta(e.message); }
  const g = r.grupo;
  app.innerHTML = `
  <section class="tarjeta" style="--i:0">${ACEBO}
    <span class="etq">Te invitaron a</span><h2>${esc(g.nombre)}</h2>${datos(g)}
    <span class="etq">Ya están (${r.participantes.length})</span>
    <p>${r.participantes.map(esc).join(', ')}</p>
  </section>
  ${g.sorteado ? '<section class="tarjeta" style="--i:1"><p><b>El sorteo ya se hizo.</b> Si eres parte del grupo, entra con tu código.</p></section>' : `
  <form class="tarjeta" id="f-unir" novalidate style="--i:1">
    <h3>Unirme al grupo</h3>
    <label>Tu nombre<input id="u-nombre" maxlength="40" required autocomplete="given-name" placeholder="Como te conocen en el grupo"></label>
    <p class="msg" id="u-msg" role="alert"></p>
    <button type="submit">Unirme</button>
  </form>`}
  <form class="tarjeta" id="f-codigo" novalidate style="--i:2">
    <h3>Ya tengo mi código</h3>
    <label>Código<input id="e-cod" maxlength="9" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABCD-2345"></label>
    <p class="msg" id="e-msg" role="alert"></p>
    <button type="submit" class="sec">Entrar</button>
  </form>
  ${comoFunciona}`;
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

// ===== Mi panel: el sobre, mi código, mi lista, participantes y sorteo =====
let deseos = [], estado = null, vivo = null;

// La lista de la persona que me tocó: tarjetas con presupuesto, link y ♥ privado para marcar mi elección
const claveElegido = inv => 'as-elegido-' + inv;
function htmlRegalo(inv, a, g, antes) {
  const elegido = leer(claveElegido(inv)), n = a.deseos.length;
  const tarjetas = a.deseos.map((d, k) => {
    const bajo = g.precio_min && d.precio != null && Number(d.precio) < Number(g.precio_min);
    const presupuesto = g.precio_min && d.precio != null ? `<span class="chip ${bajo ? 'pasa' : 'si'}">${bajo ? 'Menos del mínimo' : 'Cumple el mínimo'}</span>` : '';
    const mio = elegido === d.texto, nuevo = antes && !antes.has(d.texto);
    return `<article class="deseo-card${mio ? ' elegido' : ''}${nuevo ? ' nuevo' : ''}" style="--k:${k}">
      ${mio ? '<span class="cinta">Mi elección</span>' : ''}
      <div class="deseo-top"><b>${esc(d.texto)}</b><button type="button" class="corazon" data-elegir="${esc(d.texto)}" aria-pressed="${mio}" aria-label="${mio ? 'Quitar como mi elección' : 'Marcar como el regalo que elijo'}">${CORAZON}</button></div>
      ${d.precio != null || presupuesto ? `<div class="datos">${d.precio != null ? `<span class="chip">Aprox. ${esc(soles(d.precio))}</span>` : ''}${presupuesto}</div>` : ''}
      ${/^https:\/\//.test(d.link || '') ? `<a class="boton sec chico" href="${esc(d.link)}" target="_blank" rel="noopener nofollow">Ver dónde comprarlo</a>` : ''}
    </article>`;
  }).join('');
  return `<div class="regalo-cab"><h3>La lista de <span class="guion">${esc(a.nombre)}</span></h3><span class="en-vivo"><i></i>En vivo</span></div>
    <p class="nota">${n ? `${n} ${n === 1 ? 'idea' : 'ideas'}` : 'Sin ideas todavía'}${g.precio_min ? ` · Mínimo ${esc(soles(g.precio_min))}` : ''}${g.fecha ? ` · ${esc(fmtFecha(g.fecha))}` : ''}</p>
    ${n ? `<div class="deseos-otro">${tarjetas}</div><p class="nota">Lo que marcas con ♥ solo lo ves tú, en este celular.</p>`
        : `<div class="vacio-vivo">${ICONOS.etiqueta}<p><b>${esc(a.nombre)} todavía no escribe su lista.</b><br>Apenas la escriba, aparecerá aquí sola. No hace falta recargar.</p></div>`}`;
}
function conectarRegalo(inv) {
  $('regalo').querySelectorAll('[data-elegir]').forEach(b => b.addEventListener('click', () => {
    const elige = leer(claveElegido(inv)) !== b.dataset.elegir;
    escribir(claveElegido(inv), elige ? b.dataset.elegir : null);
    $('regalo').innerHTML = htmlRegalo(inv, estado.asignado, estado.grupo); $('regalo').classList.add('ya'); conectarRegalo(inv);
    if (elige) chispas($('regalo').querySelector('.corazon[aria-pressed="true"]'), 14, .6);
  }));
}
function htmlSobre(inv, r) {
  return `<section class="tarjeta" id="tarjeta-sobre" style="--i:0">${ACEBO}<h2>Tu misión navideña</h2>
    <div class="sobre-zona" id="sobre-zona"><div class="sobre" id="sobre" role="button" tabindex="0" aria-label="Abrir el sobre para ver a quién le regalas">
      <div class="sobre-fondo"></div>
      <div class="carta"><span class="etq">Te tocó regalarle a</span><span class="nombre">${esc(r.asignado.nombre)}</span></div>
      <div class="sobre-frente"></div><div class="solapa"></div><div class="sello">${ESTRELLA}</div>
    </div></div>
    <p class="toca" id="toca">Toca el sobre para abrirlo</p>
    <div id="regalo" class="regalo" hidden>${htmlRegalo(inv, r.asignado, r.grupo)}</div>
  </section>`;
}
function conectarSobre(inv) {
  const sobre = $('sobre');
  const abrir = e => {
    if (e && !sobre.classList.contains('abierto')) setTimeout(() => chispas(sobre, 44, 1.4), 450);
    sobre.classList.add('abierto'); $('sobre-zona').classList.add('abierto');
    $('regalo').hidden = false; $('toca').hidden = true; sobre.setAttribute('aria-label', 'Sobre abierto');
    escribir('as-abierto-' + inv, '1'); cerrarTour();
  };
  if (leer('as-abierto-' + inv)) abrir();
  sobre.addEventListener('click', abrir);
  sobre.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(e); } });
  conectarRegalo(inv);
}
const htmlInfo = r => `<span class="etq">Grupo</span><h2>${esc(r.grupo.nombre)}</h2>${datos(r.grupo)}
  ${r.grupo.sorteado ? '' : `<p class="nota">Todavía no se hace el sorteo. ${r.yo.es_org ? 'Tú lo haces cuando estén todos.' : 'Lo hace quien organiza cuando estén todos: el sobre aparecerá aquí solo.'}</p>`}`;
function htmlParticipantes(inv, r) {
  const g = r.grupo, yo = r.yo, n = r.participantes.length;
  return `<h3>Participantes (${n})</h3>
    <ul class="lista">${r.participantes.map(p => `<li data-id="${esc(p.id)}"><span>${esc(p.nombre)}${p.id === yo.id ? ' (tú)' : ''}${p.es_org ? ' · organiza' : ''}</span>
      <span class="datos"><span class="chip ${p.tiene_lista ? 'si' : ''}" ${p.id === yo.id ? 'id="mi-chip"' : ''}>${p.tiene_lista ? '✓ Con lista' : 'Sin lista'}</span>${yo.es_org && !g.sorteado && p.id !== yo.id ? `<button type="button" class="peligro" data-quitar="${esc(p.id)}">Quitar</button>` : ''}</span></li>`).join('')}</ul>
    ${g.sorteado ? '' : `<a class="boton wa" id="invitar" target="_blank" rel="noopener" href="${esc(waLink(inv, g))}">Invitar por WhatsApp</a>
      <p class="nota">O comparte este enlace: <b>${esc(enlace(inv))}</b></p>`}
    ${yo.es_org && !g.sorteado && n >= 2 ? htmlParejas(r) : ''}
    ${yo.es_org && !g.sorteado ? `<button type="button" id="sortear" ${n < 3 ? 'disabled' : ''}>Sortear (${n} ${n === 1 ? 'persona' : 'personas'})</button>${n < 3 ? '<p class="nota">Se necesitan al menos 3 personas.</p>' : ''}` : ''}
    <p class="msg" id="p-msg" role="alert"></p>`;
}
function htmlParejas(r) {
  const nombre = id => esc(r.participantes.find(p => p.id === id)?.nombre || '?');
  const ops = r.participantes.map(p => `<option value="${esc(p.id)}">${esc(p.nombre)}</option>`).join('');
  return `<div class="parejas"><h3>Parejas que no se pueden tocar</h3>
    <p class="nota">Por ejemplo, novios o hermanos: el sorteo hará que no se regalen entre ellos.</p>
    ${r.exclusiones.length ? `<ul class="lista">${r.exclusiones.map(([a, b]) => `<li data-par="${esc(a)},${esc(b)}"><span>${nombre(a)} <span aria-hidden="true">↔</span><span class="sr"> y </span> ${nombre(b)}</span>
      <button type="button" class="peligro" data-sinpareja="${esc(a)},${esc(b)}" aria-label="Quitar la pareja ${nombre(a)} y ${nombre(b)}">Quitar</button></li>`).join('')}</ul>` : ''}
    <div class="fila-pareja"><select id="x-a" aria-label="Primera persona de la pareja">${ops}</select><span aria-hidden="true">y</span>
      <select id="x-b" aria-label="Segunda persona de la pareja">${ops}</select>
      <button type="button" class="sec" id="x-agregar">Agregar pareja</button></div></div>`;
}
async function repintarParticipantes(inv, cod) {
  const antes = new Set(estado.exclusiones.map(String));
  estado = await rpc('entrar', { p_invitacion: inv, p_codigo: cod });
  $('tarjeta-part').innerHTML = htmlParticipantes(inv, estado); conectarParticipantes(inv, cod);
  estado.exclusiones.filter(x => !antes.has(String(x))).forEach(x => $('tarjeta-part').querySelector(`[data-par="${x}"]`)?.classList.add('entra'));
}
function conectarParticipantes(inv, cod) {
  const xb = $('x-b');
  if (xb && xb.options.length > 1) xb.selectedIndex = 1;
  $('x-agregar')?.addEventListener('click', e => conBoton(e.currentTarget, $('p-msg'), async () => {
    await rpc('agregar_exclusion', { p_invitacion: inv, p_codigo: cod, p_a: $('x-a').value, p_b: $('x-b').value });
    await repintarParticipantes(inv, cod);
  }));
  $('tarjeta-part').querySelectorAll('[data-sinpareja]').forEach(b => b.addEventListener('click', () => conBoton(b, $('p-msg'), async () => {
    const [a, c] = b.dataset.sinpareja.split(',');
    await rpc('quitar_exclusion', { p_invitacion: inv, p_codigo: cod, p_a: a, p_b: c });
    await repintarParticipantes(inv, cod);
  })));
  $('tarjeta-part').querySelectorAll('[data-quitar]').forEach(b => b.addEventListener('click', () => {
    if (!b.dataset.seguro) { b.dataset.seguro = '1'; b.textContent = '¿Seguro?'; return; }
    conBoton(b, $('p-msg'), async () => { await rpc('quitar_participante', { p_invitacion: inv, p_codigo: cod, p_id: b.dataset.quitar }); panel(inv, cod); });
  }));
  $('sortear')?.addEventListener('click', e => {
    const b = e.currentTarget;
    if (!b.dataset.seguro) { b.dataset.seguro = '1'; b.textContent = '¿Sortear ya? Después nadie más podrá unirse'; return; }
    conBoton(b, $('p-msg'), async () => {
      await animarSorteo(estado.participantes.map(p => p.nombre), () => rpc('sortear', { p_invitacion: inv, p_codigo: cod }));
      panel(inv, cod);
    });
  });
}

async function panel(inv, cod) {
  cerrarTour(); detenerVivo();
  app.innerHTML = '<p class="cargando">Cargando…</p>';
  let r;
  try { r = await rpc('entrar', { p_invitacion: inv, p_codigo: cod }); }
  catch (e) {
    if (e.estado === 'codigo_incorrecto') { memoria.olvidar(inv); return verGrupo(inv); }
    return errorTarjeta(e.message);
  }
  estado = r;
  const g = r.grupo, yo = r.yo, destacado = nuevoCodigo === cod;
  memoria.recordar(inv, g.nombre);
  deseos = yo.deseos.map(d => ({ ...d }));
  const tarjetaCodigo = i => `<section class="tarjeta" style="--i:${i}"><h3>${destacado ? '¡Listo! Este es tu código' : 'Tu código secreto'}</h3>
    <div class="estampilla" id="estampilla"><div class="estampilla-in"><small>AMIGO SECRETO · CORREO DE NAVIDAD</small>
      <div class="codigo">${esc(fmtCodigo(cod))}</div><small>${esc(yo.nombre.toUpperCase())}</small></div>
      <span class="valor">${g.precio_min ? esc(soles(g.precio_min)) : '✶'}</span></div>
    <p class="nota">Anótalo o tómale captura: con él entras desde otro celular. Este celular ya lo recuerda.</p></section>`;
  app.innerHTML = `
  ${r.asignado ? htmlSobre(inv, r) : ''}
  ${destacado ? tarjetaCodigo(1) : ''}
  <section class="tarjeta" id="tarjeta-info" style="--i:2">${htmlInfo(r)}</section>
  <section class="tarjeta" style="--i:3">
    <h3>Mi lista de deseos</h3>
    <p class="nota">Hasta 10 ideas, para que quien te toque sepa qué regalarte${g.precio_min ? ` (mínimo ${esc(soles(g.precio_min))})` : ''}.</p>
    <div class="editor" id="editor"></div>
    <div class="acciones"><button type="button" class="sec" id="agregar">+ Agregar deseo</button><button type="button" id="guardar">Guardar mi lista</button></div>
    <p class="msg" id="d-msg" role="status"></p>
  </section>
  <section class="tarjeta" id="tarjeta-part" style="--i:4">${htmlParticipantes(inv, r)}</section>
  ${destacado ? '' : tarjetaCodigo(5)}
  <button type="button" class="sec" id="salir">Salir de este grupo en este celular</button>
  ${yo.es_org ? `<button type="button" class="peligro ancho" id="eliminar">Eliminar el grupo para todos</button><p class="msg" id="x-msg" role="alert"></p>` : ''}`;
  nuevoCodigo = '';
  pintarEditor();
  if (r.asignado) conectarSobre(inv);
  conectarParticipantes(inv, cod);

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
    deseos.push({ texto: '' }); pintarEditor(); $('editor').lastElementChild.classList.add('entra');
    $('editor').querySelector(`[data-i="${deseos.length - 1}"][data-k="texto"]`).focus();
  });
  $('guardar').addEventListener('click', e => conBoton(e.target, $('d-msg'), async () => {
    const malos = deseos.filter(d => d.link && !/^https:\/\//.test(d.link.trim())).length;
    const envio = deseos.map(d => ({ texto: d.texto, precio: d.precio === '' || d.precio == null ? null : String(d.precio), link: d.link || null }));
    const s = await rpc('guardar_deseos', { p_invitacion: inv, p_codigo: cod, p_deseos: envio });
    deseos = s.deseos.map(d => ({ ...d })); pintarEditor();
    $('mi-chip').className = 'chip salta' + (deseos.length ? ' si' : ''); $('mi-chip').textContent = deseos.length ? '✓ Con lista' : 'Sin lista';
    chispas(e.target, 18, .8);
    $('d-msg').innerHTML = `<span class="ok">Lista guardada ✓</span>${malos ? ' · Los links deben empezar con https://; quitamos los que no.' : ''}`;
  }));
  $('salir').addEventListener('click', e => {
    const b = e.currentTarget;
    if (!b.dataset.seguro) { b.dataset.seguro = '1'; b.textContent = `¿Seguro? Para volver necesitarás tu código ${fmtCodigo(cod)}`; return; }
    memoria.olvidar(inv); location.hash = '#/';
  });
  $('eliminar')?.addEventListener('click', e => {
    const b = e.currentTarget;
    if (!b.dataset.seguro) { b.dataset.seguro = '1'; b.textContent = `¿Eliminar «${g.nombre}»? Se borra para todos y no se puede deshacer`; return; }
    conBoton(b, $('x-msg'), async () => {
      await rpc('eliminar_grupo', { p_invitacion: inv, p_codigo: cod });
      detenerVivo(); memoria.olvidar(inv);
      app.classList.add('adios'); await espera(reducir() ? 150 : 520); app.classList.remove('adios'); app.innerHTML = '';
      location.hash = '#/'; avisoVivo(`Eliminaste «${g.nombre}»`);
    });
  });
  iniciarVivo(inv, cod);
  setTimeout(() => { const s = $('sobre'); if (s && !s.classList.contains('abierto')) tutorial('sobre'); else tutorial('panel'); }, 900);
}

// ===== En vivo: cada 12 s (y al volver a la página) se piden novedades y se cambia solo lo que cambió =====
// shortcut: consulta periódica en vez de websockets; si los grupos crecen mucho, pasar a Supabase Realtime con un canal por grupo
const CADA = 12000;
function detenerVivo() { if (vivo) clearTimeout(vivo.t); vivo = null; }
function iniciarVivo(inv, cod) { detenerVivo(); vivo = { inv, cod }; vivo.t = setTimeout(refrescar, CADA); }
async function refrescar() {
  if (!vivo) return;
  const yo = vivo;
  if (!document.hidden) {
    try { const r = await rpc('entrar', { p_invitacion: yo.inv, p_codigo: yo.cod }); if (vivo === yo) aplicar(yo.inv, yo.cod, r); }
    catch (e) { if (e.estado === 'codigo_incorrecto' && vivo === yo) return panel(yo.inv, yo.cod); }
  }
  if (vivo === yo) { clearTimeout(vivo.t); vivo.t = setTimeout(refrescar, CADA); }
}
document.addEventListener('visibilitychange', () => { if (vivo && !document.hidden) { clearTimeout(vivo.t); refrescar(); } });
function aplicar(inv, cod, r) {
  const antes = estado; estado = r;
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  if (!igual(antes.participantes, r.participantes) || !igual(antes.exclusiones, r.exclusiones) || antes.grupo.sorteado !== r.grupo.sorteado) {
    $('tarjeta-part').innerHTML = htmlParticipantes(inv, r); conectarParticipantes(inv, cod);
    $('tarjeta-info').innerHTML = htmlInfo(r);
    const viejos = new Set(antes.participantes.map(p => p.id));
    r.participantes.filter(p => !viejos.has(p.id)).forEach(p => $('tarjeta-part').querySelector(`[data-id="${p.id}"]`)?.classList.add('entra'));
  }
  if (!antes.asignado && r.asignado) {
    app.insertAdjacentHTML('afterbegin', htmlSobre(inv, r)); conectarSobre(inv);
    avisoVivo('¡Se hizo el sorteo! Abre tu sobre 🎁');
    $('tarjeta-sobre').scrollIntoView({ block: 'start', behavior: 'smooth' });
    setTimeout(() => tutorial('sobre'), 800);
  } else if (r.asignado && !igual(antes.asignado.deseos, r.asignado.deseos)) {
    $('regalo').innerHTML = htmlRegalo(inv, r.asignado, r.grupo, new Set(antes.asignado.deseos.map(d => d.texto))); $('regalo').classList.add('ya');
    conectarRegalo(inv);
    avisoVivo(`${r.asignado.nombre} actualizó su lista ✨`);
  }
}
function avisoVivo(texto) {
  $('aviso-vivo')?.remove();
  document.body.insertAdjacentHTML('beforeend', '<div class="aviso-vivo" id="aviso-vivo" role="status"></div>');
  const a = $('aviso-vivo'); a.textContent = texto;
  setTimeout(() => a.remove(), 4200);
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
  cerrarTour(); detenerVivo();
  const m = location.hash.match(/^#\/g\/([a-z0-9]{10})$/i);
  if (m) verGrupo(m[1].toLowerCase()); else inicio();
  scrollTo(0, 0);
}
addEventListener('hashchange', ruta);
luces(); addEventListener('resize', luces);
vigilar(document.querySelector('.cabecera')); vigilar(document.querySelector('.luces'));
ruta();
}
