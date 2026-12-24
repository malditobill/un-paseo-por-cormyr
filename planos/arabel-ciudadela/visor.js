/* Visor de edificios. Una cámara y una pila de escenas: cada escena dice qué lugar ocupa dentro de la anterior, y bajar de
   una a otra es acercarse a ese lugar mientras la nueva aparece encima. Los pisos de un edificio comparten la misma ventana.
   No sabe nada de la Ciudadela: lee MUNDO (lo arma hacer.py). Dirección: #/ciudad/edificio-principal/edificio/piso/sala */
(() => {
const W = window.MUNDO, $ = (s, r = document) => r.querySelector(s), mesa = $('.mesa'), panel = $('.panel'), F = 100;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const quieto = () => matchMedia('(prefers-reduced-motion:reduce)').matches, movil = () => matchMedia('(max-width:860px)').matches;
const src = r => (window.INCRUSTADO && INCRUSTADO[r]) ? (URLS[r] ||= URL.createObjectURL(new Blob([INCRUSTADO[r].b64 ? Uint8Array.from(atob(INCRUSTADO[r].b64), c => c.charCodeAt(0)) : INCRUSTADO[r].txt], {type: INCRUSTADO[r].tipo}))) : r + (W.v ? '?v=' + W.v : '');
// dentro de un marco (artículo del edificio o plano de la ciudad, plano-fortaleza.js): empieza en el edificio y avisa al de afuera
const MARCO = parent !== window ? new URLSearchParams(location.search).get('marco') || '' : '', avisa = (que, hash) => parent.postMessage({fortaleza: que, hash}, location.origin);
if (MARCO) document.documentElement.classList.add('marco');
const ve = h => h === '#salir' ? avisa('salir') : h === '#salir-reino' ? avisa('salir', 'reino') : MARCO ? location.replace(h) : location.hash = h;   // en el marco no se llena el historial del lector
if (MARCO) addEventListener('click', e => { const a = e.target.closest?.('a[href^="#"]'); if (a && !e.defaultPrevented) { e.preventDefault(); ve(a.getAttribute('href')); } });
const URLS = {};
// inglés (W.en): textos propios del visor y medidas en pies
const EN = !!W.en, _ = (es, en) => EN ? en : es, PIE = .3048;
const SOLO = EN && MARCO === 'articulo';   // el artículo inglés no tiene mapa al que salir: ni guía hacia afuera ni salida al alejarse
const altura = n => EN ? `${String(Math.round(n / PIE)).replace('-', '−')} ft.` : `${String(n).replace('.', ',').replace('-', '−')} m`;
const area = n => EN ? `${Number((n / PIE / PIE).toPrecision(2)).toLocaleString('en-US')} sq. ft.` : `${n} m²`;
// los rótulos dibujados se cambian al cargar el plano: hay un solo juego de planos para los dos idiomas
const conRotulos = async (i, ruta) => { const t = await (await fetch(src(ruta))).text(), k = t.lastIndexOf('<g class="t">'); i.src = URLS['en:' + ruta] ||= URL.createObjectURL(new Blob([t.slice(0, k) + '<g class="t">' + W.rotulos[ruta] + '</g></g></svg>'], {type: 'image/svg+xml'})); };

/* ---------- dirección ---------- */
const lugar = () => {
  const p = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('/').filter(Boolean), L = {p};
  const c = W.ciudades[p[0]]; if (!c) return L; L.ciudad = p[0];
  const f = c.fortalezas?.[p[1]]; if (!f) return L; L.fort = p[1]; L.f = f;
  L.piso = 'techos';
  if (p[2] === 'piso' && f.conjunto.niveles.some(n => n.id === p[3])) { L.piso = p[3]; return L; }
  if (p[2] === 'tema' && f.temas[p[3]]) { L.tema = p[3]; return L; }
  const e = f.edificios[p[2]]; if (!e) return L; L.ed = p[2]; L.e = e;
  if (!e.planos) { L.piso = 'pb'; return L; }
  L.piso = e.planos.niveles.find(n => n.id === p[3]) ? p[3] : e.planos.niveles.some(n => n.id === 'pb') ? 'pb' : e.planos.niveles[0].id;
  if (e.salas[p[4]] && L.piso === p[3]) L.sala = p[4];
  return L;
};
const base = L => `#/${L.ciudad}/${L.fort}`, dir = (L, ...x) => [base(L), ...x].join('/');

/* ---------- escenas ---------- */
let L = {}, cam = null, actual = null, viva = 0, fantasma = false, tema = null, meta = null;
const claveDe = L => L.ed && L.e.planos ? `e/${L.ciudad}/${L.fort}/${L.ed}` : L.fort ? `f/${L.ciudad}/${L.fort}` : L.ciudad ? `c/${L.ciudad}` : 'r';
const escenas = {};
function escena(clave, L) {
  if (escenas[clave]) return escenas[clave];
  const t = clave[0], el = document.createElement('div'); el.className = 'escena';
  const caja = t === 'r' ? W.reino.caja : t === 'c' ? W.ciudades[L.ciudad].caja : t === 'f' ? L.f.conjunto.caja : L.e.planos.caja;
  const [x0, y0, x1, y1] = caja, w = x1 - x0, h = y1 - y0, B = 2400 / w;
  const E = escenas[clave] = {clave, t, el, caja, B, w, h, ang: 0, pisos: {}};
  el.style.cssText = `width:${w * B}px;height:${h * B}px`;
  E.imagen = (ruta, cl, k = caja) => { const i = new Image(); if (W.rotulos?.[ruta]) conRotulos(i, ruta).catch(() => { i.src = src(ruta); }); else i.src = src(ruta); i.alt = ''; i.className = cl; i.style.cssText = `left:${(k[0] - x0) * B}px;top:${(k[1] - y0) * B}px;width:${(k[2] - k[0]) * B}px;height:${(k[3] - k[1]) * B}px`; return i; };
  if (t === 'r' || t === 'c') el.append(E.imagen(t === 'r' ? W.reino.img : W.ciudades[L.ciudad].img, 'foto'));
  // lo que sigue alrededor: cada escena se apoya sobre las de arriba, sin fondo propio
  const lejos = (cl, ...imgs) => { const d = document.createElement('div'); d.className = 'lejos ' + cl; d.append(...imgs); el.prepend(d); return d; }, C = W.ciudades[L.ciudad];
  if (t === 'f') lejos('', E.imagen(C.img, '', C.caja), E.imagen(L.f.alrededor.img, 'cerca', L.f.alrededor.caja));
  E.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  E.svg.setAttribute('class', 'zonas'); E.svg.setAttribute('viewBox', `${x0 * F} ${y0 * F} ${w * F} ${h * F}`);
  E.svg.style.cssText = `left:0;top:0;width:${w * B}px;height:${h * B}px`;
  el.append(E.svg);
  // qué lugar ocupa en la escena de arriba: [centro x, centro y, giro, escala]
  if (t === 'c') { const m = W.ciudades[L.ciudad].marca; E.madre = 'r'; E.marco = [m[0], m[1], 0, W.ciudades[L.ciudad].ancho / w]; }
  if (t === 'f') { E.madre = `c/${L.ciudad}`; E.marco = [(x0 + x1) / 2, (y0 + y1) / 2, 0, 1]; }
  if (t === 'e') { const [a, b, g] = L.e.planos.marco; E.madre = `f/${L.ciudad}/${L.fort}`; E.marco = [a, b, Math.abs(g) < 60 ? g : 0, 1]; E.giro = g;
    // el resto del conjunto, girado para que calce, de fondo
    const T = L.f.conjunto.niveles.at(-1), hx = (x0 + x1) / 2, hy = (y0 + y1) / 2, corre = k => [k[0] - a + hx, k[1] - b + hy, k[2] - a + hx, k[3] - b + hy];
    const i = lejos('mas', E.imagen(C.img, '', corre(C.caja)), E.imagen(L.f.alrededor.img, 'cerca', corre(L.f.alrededor.caja)), E.imagen(T.svg, '', corre(T.caja)));
    i.style.transform = `rotate(${-g}deg)`; }
  return E;
}
const piso = (E, ruta, k) => E.pisos[ruta] ||= (() => { const i = E.imagen(ruta, 'piso', k); i.style.opacity = 0; i.style.visibility = 'hidden'; E.svg.before(i); return i; })();
const nivelDe = L => L.ed && L.e.planos ? L.e.planos.niveles.find(n => n.id === L.piso) : L.f?.conjunto.niveles.find(n => n.id === L.piso);

/* ---------- cámara: centro, px por unidad y giro ---------- */
const vista = () => { const r = mesa.getBoundingClientRect(); return [r.width, r.height]; };
function pon(E, c, op = 1) {
  const [vw, vh] = vista(), k = c.z / E.B;
  E.el.style.transform = `translate(${vw / 2}px,${vh / 2}px) rotate(${c.a || 0}deg) scale(${k}) translate(${-(c.x - E.caja[0]) * E.B}px,${-(c.y - E.caja[1]) * E.B}px)`;
  E.el.style.opacity = op;
}
function encuadre(E, [x0, y0, x1, y1], aire = .06) {
  const [vw, vh] = vista(), izq = E.t === 'e' ? (movil() ? 112 : 205) : E.t === 'f' && !movil() ? 150 : 0, lib = Math.max(120, vw - izq);
  const z = Math[E.t === 'r' ? 'max' : 'min'](lib / (x1 - x0), vh / (y1 - y0)) * (1 - aire * 2);
  return {x: (x0 + x1) / 2 - izq / 2 / z, y: (y0 + y1) / 2, z, a: 0};
}
const minimo = E => encuadre(E, E.caja, 0).z * .7, maximo = E => Math.max(minimo(E) * 14, E.t === 'r' ? 0 : 60 * (E.t === 'c' ? .12 : 1));
const suave = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
// pasa una cámara de la escena hija a la de la madre (mismo lugar en pantalla) y al revés
const aMadre = (H, c) => { const [mx, my, g, s] = H.marco, r = g * Math.PI / 180, hx = (H.caja[0] + H.caja[2]) / 2, hy = (H.caja[1] + H.caja[3]) / 2, dx = (c.x - hx) * s, dy = (c.y - hy) * s;
  return {x: mx + dx * Math.cos(r) - dy * Math.sin(r), y: my + dx * Math.sin(r) + dy * Math.cos(r), z: c.z / s, a: (c.a || 0) - g}; };
const aHija = (H, c) => { const [mx, my, g, s] = H.marco, r = -g * Math.PI / 180, dx = c.x - mx, dy = c.y - my;
  return {x: (H.caja[0] + H.caja[2]) / 2 + (dx * Math.cos(r) - dy * Math.sin(r)) / s, y: (H.caja[1] + H.caja[3]) / 2 + (dx * Math.sin(r) + dy * Math.cos(r)) / s, z: c.z * s, a: (c.a || 0) + g}; };
const entre = (a, b, t) => { const z = a.z * (b.z / a.z) ** t, u = Math.abs(b.z / a.z - 1) < .01 ? t : (1 / a.z - 1 / z) / (1 / a.z - 1 / b.z);
  return {x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z, a: (a.a || 0) + ((b.a || 0) - (a.a || 0)) * t}; };
function anima(ms, cuadro, fin) {
  const yo = ++viva, t0 = performance.now(); let hecho = false;
  const cierra = () => { if (!hecho && yo === viva) { hecho = true; cuadro(1); fin?.(); } };
  if (quieto() || document.hidden || !ms) return cierra();
  setTimeout(cierra, ms + 120);      // si la pestaña frena los cuadros, igual termina
  const paso = t => { if (yo !== viva || hecho) return; const k = Math.min(1, (t - t0) / ms); if (k >= 1) return cierra(); cuadro(suave(k)); requestAnimationFrame(paso); };
  requestAnimationFrame(paso);
}
function dejaSolo(E) { for (const k in escenas) if (escenas[k] !== E) escenas[k].el.remove(); E.el.classList.remove('mueve'); E.el.style.opacity = 1; }
function volar(c, ms = 420) { const a = cam; marcas(false); anima(ms, t => { cam = entre(a, c, t); pon(actual, cam); }, () => { marcas(true); regla(); }); }
function pasar(B, c) {
  const A = actual; actual = B; marcas(false);
  if (!A) { mesa.prepend(B.el); cam = c; pon(B, c); dejaSolo(B); marcas(true); regla(); return; }
  const baja = B.madre === A.clave, sube = A.madre === B.clave;
  for (const k in escenas) if (escenas[k] !== A && escenas[k] !== B) escenas[k].el.remove();
  if (!A.el.isConnected) mesa.prepend(A.el);
  if (sube) A.el.before(B.el); else A.el.after(B.el);
  A.el.classList.add('mueve'); B.el.classList.add('mueve');
  const a0 = cam;
  if (baja) { const de = aHija(B, a0); anima(760, t => { cam = entre(de, c, t); pon(B, cam, Math.min(1, Math.max(0, (t - .3) / .5))); pon(A, aMadre(B, cam)); }, () => { dejaSolo(B); marcas(true); regla(); }); }
  else if (sube) { const de = aMadre(A, a0); anima(660, t => { cam = entre(de, c, t); pon(B, cam); pon(A, aHija(A, cam), Math.max(0, 1 - t / .6)); }, () => { dejaSolo(B); marcas(true); regla(); }); }
  else { cam = c; anima(320, t => { pon(B, c, t); }, () => { dejaSolo(B); marcas(true); regla(); }); }
}

/* ---------- lo que va encima del plano ---------- */
const capaM = $('.marcas');
let puestas = [];
function marcas(ver) {
  capaM.style.opacity = ver ? 1 : 0; if (!ver) return;
  const [vw, vh] = vista();
  for (const [el, x, y] of puestas) { const px = (x - cam.x) * cam.z + vw / 2, py = (y - cam.y) * cam.z + vh / 2; el.style.transform = `translate(${px}px,${py}px)`; el.style.visibility = px < -20 || py < -20 || px > vw + 20 || py > vh + 20 ? 'hidden' : ''; }
}
function arma() {
  const E = actual; capaM.innerHTML = ''; puestas = [];
  const pone = (x, y, n, texto, href, cl = '') => { const a = document.createElement(href ? 'a' : 'div'); a.className = 'marca ' + cl; if (href) { a.href = href; if (cl.includes('solo')) a.setAttribute('aria-label', texto); } a.innerHTML = `<b>${n}</b><span>${esc(texto)}</span>`; capaM.append(a); puestas.push([a, x, y]); };
  if (E.t === 'r') for (const [k, c] of Object.entries(W.ciudades)) pone(...c.marca, c.img ? '★' : '·', c.n + (c.img ? '' : _(' · sin plano todavía', ' · no plan yet')), c.img && `#/${k}`, c.img ? '' : 'falta');
  if (E.t === 'c') { const c = W.ciudades[L.ciudad]; for (const [k, f] of Object.entries(c.fortalezas)) pone(...f.marca, f.num, f.nombre, `#/${L.ciudad}/${k}`); for (const f of c.faltan || []) pone(...f.marca, f.num, f.n + _(' · sin plano todavía', ' · no plan yet'), null, 'falta'); }
  E.svg.innerHTML = '';
  if (E.t === 'c') for (const [k, f] of Object.entries(W.ciudades[L.ciudad].fortalezas)) E.svg.insertAdjacentHTML('beforeend', `<a href="#/${L.ciudad}/${k}" tabindex="-1" aria-hidden="true"><path d="${f.conjunto.niveles[0].salas.map(s => s.d).join('')}"/></a>`);
  if (E.t === 'f' || E.t === 'e') {
    const N = nivelDe(L), T = E.t === 'f' ? L.tema : tema, h = [];
    if (L.sala || (E.t === 'f' && L.ed)) { const s = N.salas.find(s => s.id === (L.sala || L.ed)), [a, b, c, d] = E.caja, m = 4000 * 1; if (s) h.push(`<path class="velo" fill-rule="evenodd" d="M${a * F - m} ${b * F - m}H${c * F + m}V${d * F + m}H${a * F - m}Z${s.d}"/>`); }
    for (const s of N.salas) {
      const f = E.t === 'f' ? L.f.edificios[s.id] : L.e.salas[s.id]; if (!f) continue;
      const toca = T && (E.t === 'f' ? (f.temas || []).includes(T) || Object.values(f.salas || {}).some(x => x.temas?.includes(T)) : f.temas?.includes(T));
      const sel = s.id === (E.t === 'f' ? L.ed : L.sala), href = E.t === 'f' ? dir(L, s.id) : dir(L, L.ed, L.piso, s.id);
      h.push(`<a href="${href}" aria-label="${esc(f.n)}" class="${sel ? 'sel ' : ''}${toca ? 'tema' : ''}" ${sel ? 'aria-current="true"' : ''}><title>${esc(f.n)}</title><path fill-rule="evenodd" d="${s.d}"/></a>`);
      if (E.t === 'f') pone(...f.punto || s.centro, f.num, f.n, href, 'solo' + (toca ? ' tema' : ''));
    }
    E.svg.innerHTML = h.join('');
  }
  const ac = $('.activo'); ac.hidden = !(E.t === 'e' && tema); if (tema) { ac.textContent = L.f?.temas[tema].nombre; ac.setAttribute('aria-label', _('Dejar de marcar: ', 'Stop marking: ') + ac.textContent); ac.title = _('Dejar de marcar este tema', 'Stop marking this theme'); }
  $('.corte').innerHTML = E.t === 'f' ? [['techos', _('Desde arriba', 'From above')], ['alto', _('Piso alto', 'Upper floor')], ['pb', _('Planta baja', 'Ground floor')]].map(([k, n]) => `<a class="${k === 'pb' ? 'suelo' : ''}" href="${k === 'techos' ? base(L) : dir(L, 'piso', k)}" ${k === L.piso ? 'aria-current="true"' : ''}>${n}</a>`).join('') : E.t === 'e' ? [...L.e.planos.niveles].reverse().map(n => { const i = L.e.niveles[n.id], T = tema && Object.values(L.e.salas).some(s => s.nivel === n.id && s.temas?.includes(tema));
    return `<a href="${dir(L, L.ed, n.id)}" class="${i.cota < 0 ? 'bajo ' : ''}${i.cota === 0 ? 'suelo ' : ''}${T ? 'tema' : ''}" ${n.id === L.piso ? 'aria-current="true"' : ''}>${esc(i.n)} <small>${i.cota > 0 ? '+' : ''}${altura(i.cota)}</small></a>`; }).join('') : '';
  const gh = $('.fantasma'), i = E.t === 'e' ? L.e.planos.niveles.findIndex(n => n.id === L.piso) : 0;
  gh.hidden = !(E.t === 'e' && i > 0); gh.setAttribute('aria-pressed', fantasma);
  for (const [r, im] of Object.entries(E.pisos)) { const top = r === nivelDe(L).svg, bajo = E.t === 'e' && fantasma && i > 0 && r === L.e.planos.niveles[i - 1].svg;
    im.style.opacity = top ? 1 : bajo ? .45 : 0; im.style.visibility = top || bajo ? 'visible' : 'hidden'; im.style.zIndex = bajo ? 2 : ''; im.style.mixBlendMode = bajo ? 'multiply' : ''; }
  E.svg.style.zIndex = 3;
}
function regla() {
  const E = actual, r = $('.regla'), u = E.t === 'r' ? 0 : 1; r.hidden = !u;
  $('.rosa').hidden = E.t === 'r' ; $('.rosa svg').style.transform = `rotate(${-(E.giro || 0)}deg)`;
  if (u) { const e = cam.z * (EN ? PIE : 1), m = [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1].find(m => m * e <= (movil() ? 76 : 150)) || 1; r.innerHTML = `${m} ${_('m', 'ft.')}<i style="width:${m * e}px"></i>`; }
}

/* ---------- la hoja ---------- */
const sabido = s => s?.length ? `<section class="sabe"><h2>${_('Lo que se sabe', 'What is known')}</h2><ul>${s.map(t => `<li>${esc(t)}</li>`).join('')}</ul></section>` : '';
const gente = (f, ids) => ids?.length ? `<h2>${_('Quién puede estar', 'Who may be here')}</h2><ul class="gente">${ids.map(i => { const g = f.gente[i]; return `<li>${g.img ? `<img src="${src(g.img)}" alt="" width="58" height="72">` : ''}<div>${g.wiki ? `<a href="${W.wiki}${encodeURI(g.wiki)}">${esc(g.n)}</a>` : `<b>${esc(g.n)}</b>`}<small>${esc(g.que)}</small></div></li>`; }).join('')}</ul>` : '';
const temas = L => `<h2>${_('Recorrer por tema', 'Explore by theme')}</h2><div class="temas">${Object.entries(L.f.temas).map(([k, t]) => `<a class="btn" href="${dir(L, 'tema', k)}" ${L.tema === k ? 'aria-current="true"' : ''}>${esc(t.nombre)}</a>`).join('')}</div>`;
const MUEBLES = {cama: ['cama', 'camas'], litera: ['litera doble', 'literas dobles'], cama_doble: ['cama grande', 'camas grandes'], mesa_larga: ['mesa larga', 'mesas largas'], mesa: ['mesa', 'mesas'], banco: ['banco', 'bancos'], escritorio: ['escritorio', 'escritorios'], mostrador: ['mostrador', 'mostradores'], tablero: ['mesa de mapas', 'mesas de mapas'], armero: ['armero', 'armeros'], escudos: ['panoplia', 'panoplias'], maniqui: ['armadura en su soporte', 'armaduras en su soporte'], monturas: ['caballete de monturas', 'caballetes de monturas'], dardos: ['estante de dardos', 'estantes de dardos'], espringal: ['espringal', 'espringales'], heno: ['parva de heno', 'parvas de heno'], saco: ['pila de sacos', 'pilas de sacos'], tonel: ['tonel', 'toneles'], barril: ['barril', 'barriles'], caja: ['cajón', 'cajones'], arcon: ['arcón', 'arcones'], libros: ['estante de libros', 'estantes de libros'], armario: ['armario', 'armarios'], estante: ['estante', 'estantes'], hogar: ['hogar', 'hogares'], horno: ['horno', 'hornos'], fragua: ['fragua', 'fraguas'], yunque: ['yunque', 'yunques'], pesebre: ['pesebre', 'pesebres'], carro: ['carro', 'carros'], cepo: ['cepo', 'cepos'], argollas: ['juego de argollas', 'juegos de argollas'], brasero: ['brasero', 'braseros'], torno: ['torno', 'tornos'], cubo: ['cubo', 'cubos'], tina: ['tina', 'tinas'], sillon: ['sillón', 'sillones'], atril: ['atril', 'atriles'], lampara: ['lámpara', 'lámparas'], banco_piedra: ['banco de piedra', 'bancos de piedra'], carbon: ['pila de carbón', 'pilas de carbón'], lingotes: ['pila de hierro', 'pilas de hierro'], lena: ['pila de leña', 'pilas de leña']};
if (EN) Object.assign(MUEBLES, {cama: ['bed', 'beds'], litera: ['double bunk', 'double bunks'], cama_doble: ['large bed', 'large beds'], mesa_larga: ['long table', 'long tables'], mesa: ['table', 'tables'], banco: ['bench', 'benches'], escritorio: ['desk', 'desks'], mostrador: ['counter', 'counters'], tablero: ['map table', 'map tables'], armero: ['weapon rack', 'weapon racks'], escudos: ['shield display', 'shield displays'], maniqui: ['suit of armor on a stand', 'suits of armor on stands'], monturas: ['saddle rack', 'saddle racks'], dardos: ['bolt rack', 'bolt racks'], espringal: ['espringale', 'espringales'], heno: ['haystack', 'haystacks'], saco: ['pile of sacks', 'piles of sacks'], tonel: ['cask', 'casks'], barril: ['barrel', 'barrels'], caja: ['crate', 'crates'], arcon: ['chest', 'chests'], libros: ['bookshelf', 'bookshelves'], armario: ['cabinet', 'cabinets'], estante: ['shelf', 'shelves'], hogar: ['hearth', 'hearths'], horno: ['oven', 'ovens'], fragua: ['forge', 'forges'], yunque: ['anvil', 'anvils'], pesebre: ['stall', 'stalls'], carro: ['wagon', 'wagons'], cepo: ['set of stocks', 'sets of stocks'], argollas: ['set of wall rings', 'sets of wall rings'], brasero: ['brazier', 'braziers'], torno: ['windlass', 'windlasses'], cubo: ['bucket', 'buckets'], tina: ['tub', 'tubs'], sillon: ['armchair', 'armchairs'], atril: ['lectern', 'lecterns'], lampara: ['lamp', 'lamps'], banco_piedra: ['stone bench', 'stone benches'], carbon: ['pile of coal', 'piles of coal'], lingotes: ['pile of iron', 'piles of iron'], lena: ['woodpile', 'woodpiles']});
const lista = xs => xs.length > 1 ? xs.slice(0, -1).join(', ') + _(' y ', ' and ') + xs.at(-1) : xs[0] || '';
const fila = (href, t, sub, der, n) => `<li><a href="${href}">${n ? `<span class="num">${n}</span>` : ''}<b>${esc(t)}</b><span class="der">${der || ''}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</a></li>`;
const orden = L => L.e.planos.niveles.flatMap(n => n.salas.filter(s => L.e.salas[s.id + '@' + n.id] || L.e.salas[s.id]).map(s => [n.id, s.id]));
function hoja() {
  let h = '';
  if (!L.ciudad) h = `<h1 tabindex="-1">${esc(W.reino.n)}</h1><p class="sub">${esc(W.reino.que)}</p><p>${esc(W.reino.texto)}</p><h2>${_('Ciudades con plano', 'Cities with a plan')}</h2><ul class="lista">${Object.entries(W.ciudades).filter(([, c]) => c.img).map(([k, c]) => fila('#/' + k, c.n, c.que)).join('')}</ul>`;
  else if (!L.fort) { const c = W.ciudades[L.ciudad]; h = `<h1 tabindex="-1">${esc(c.n)}</h1><p class="sub">${esc(c.que)}</p><p>${esc(c.texto)}</p><h2>${_('Edificios con plano', 'Buildings with a plan')}</h2><ul class="lista">${Object.entries(c.fortalezas).map(([k, f]) => fila(`#/${L.ciudad}/${k}`, f.nombre, f.lema, '', f.num)).join('')}</ul><p><a href="${W.wiki}${encodeURI(c.wiki)}">${_('Leer el artículo de ', 'Read the article on ')}${esc(c.n)}</a></p>`; }
  else if (L.tema) { const t = L.f.temas[L.tema];
    const salas = Object.entries(L.f.edificios).map(([q, e]) => [q, e, Object.entries(e.salas || {}).filter(([, s]) => s.temas?.includes(L.tema))]).filter(x => x[2].length || x[1].temas?.includes(L.tema));
    h = `<h1 tabindex="-1">${esc(t.nombre)}</h1><p class="sub">${esc(L.f.nombre)}${_(' por tema', ' by theme')}</p><p>${esc(t.texto)}</p>${t.tablas.map(b => `<h2>${esc(b.titulo)}</h2><table class="tabla">${b.filas.map(([a, n, d]) => `<tr><th scope="row">${esc(a)}${d ? `<small>${esc(d)}</small>` : ''}</th><td>${esc(n)}</td></tr>`).join('')}</table>`).join('')}<p class="recon">${esc(t.nota || _('Los números de estas tablas son una reconstrucción: no están documentados.', 'The figures in these tables are a reconstruction: they are not documented.'))}</p>${sabido(t.sabido)}${gente(L.f, t.pnj)}<h2>${_('Dónde verlo', 'Where to see it')}</h2><ul class="lista">${salas.map(([q, e, ss]) => ss.length ? ss.map(([k, s]) => fila(dir(L, q, s.nivel, k.split('@')[0]), s.n, `${e.n}, ${e.niveles[s.nivel].n.toLowerCase()}`)).join('') : fila(dir(L, q), e.n, e.que)).join('')}</ul>${temas(L)}`; }
  else if (!L.ed) h = `<h1 tabindex="-1">${esc(L.f.nombre)}</h1><p class="sub">${esc(L.f.lema)}. ${esc(L.f.donde)}.</p><p>${esc(L.f.resumen)}</p>${MARCO === 'articulo' ? '' : `<p><a href="${W.wiki}${encodeURI(L.f.wiki)}">${_('Leer el artículo de la Ciudadela', 'Read the article on the Citadel')}</a></p>`}<ul class="cifras">${L.f.cifras.map(([a, b]) => `<li><b>${esc(a)}</b>${esc(b)}</li>`).join('')}</ul><p class="recon">${_('Cifras reconstruidas: no están documentadas.', 'Reconstructed figures: they are not documented.')}</p>${temas(L)}<h2>${_('Los edificios', 'The buildings')}</h2><ul class="lista">${Object.entries(L.f.edificios).sort((a, b) => a[1].num - b[1].num).map(([k, e]) => fila(dir(L, k), e.n, e.que, '', e.num)).join('')}</ul>${sabido(L.f.sabido)}<h2>${_('Lo que pasó aquí', 'What happened here')}</h2><table class="tabla hist">${L.f.historia.map(([a, t]) => `<tr><th scope="row"><b>${esc(a)}</b><br>${esc(t)}</th></tr>`).join('')}</table><p class="aviso">${esc(L.f.aviso)}</p><p class="legal" lang="en">${W.legal}</p>`;
  else if (!L.sala) { const e = L.e, ns = e.planos ? [...e.planos.niveles].reverse() : [];
    h = `<h1 tabindex="-1">${esc(e.n)}</h1><p class="sub">${esc(e.que)}</p><p class="recon">${_('Edificio, medidas y salas: reconstrucción, sin documentar.', 'Building, measurements and rooms: a reconstruction, not documented.')}</p><p>${esc(e.texto)}</p>${e.guarda ? `<dl><div><dt>${_('Qué hay', 'What is here')}</dt><dd>${esc(lista(e.guarda))}</dd></div></dl>` : ''}${ns.map(n => `<h2>${esc(e.niveles[n.id].n)}</h2><ul class="lista">${n.salas.filter(s => ficha(L, n.id, s.id)).map(s => fila(dir(L, L.ed, n.id, s.id), ficha(L, n.id, s.id).n, '', area(s.m2))).join('')}</ul>`).join('')}${sabido(e.sabido)}`; }
  else { const s = L.e.salas[L.sala], z = nivelDe(L).salas.find(x => x.id === L.sala), o = orden(L), i = o.findIndex(([n, k]) => n === L.piso && k === L.sala);
    const mm = Object.entries(z.muebles || {}).filter(([k]) => MUEBLES[k]).map(([k, n]) => `${n} ${MUEBLES[k][n > 1 ? 1 : 0]}`), v = [o[i - 1], o[i + 1]];
    h = `<h1 tabindex="-1">${esc(s.n)}</h1><p class="sub">${esc(L.e.niveles[L.piso].n)}, ${L.e.niveles[L.piso].cota ? _('a ', 'at ') + altura(L.e.niveles[L.piso].cota) : _('a nivel del patio', 'at courtyard level')}${EN && L.e.niveles[L.piso].cota ? '' : '.'} ${area(z.m2)}</p><p class="recon">${_('Uso, gente, objetos y medidas: reconstrucción, sin documentar.', 'Use, people, objects and measurements: a reconstruction, not documented.')}</p><dl><div><dt>${_('Para qué se usa', 'What it is for')}</dt><dd>${esc(s.uso)}</dd></div><div><dt>${_('Quiénes', 'Who')}</dt><dd>${esc(s.quienes)}</dd></div>${s.guarda ? `<div><dt>${_('Qué guarda', 'What it holds')}</dt><dd><ul>${s.guarda.map(g => `<li>${esc(g)}</li>`).join('')}</ul></dd></div>` : ''}${mm.length ? `<div><dt>${_('Qué se ve en el plano', 'What the plan shows')}</dt><dd>${esc(lista(mm))}.</dd></div>` : ''}</dl>${sabido(s.sabido)}${gente(L.f, s.pnj)}${s.temas ? `<h2>${_('Seguir por tema', 'Follow a theme')}</h2><div class="temas">${s.temas.map(t => `<a class="btn" href="${dir(L, 'tema', t)}">${esc(L.f.temas[t].nombre)}</a>`).join('')}</div>` : ''}<nav class="sigue" aria-label="${_('Salas vecinas', 'Neighboring rooms')}">${v.map((x, j) => x ? `<a href="${dir(L, L.ed, ...x)}"><small>${j ? _('Siguiente', 'Next') : _('Anterior', 'Previous')}</small>${esc(ficha(L, ...x).n)}</a>` : '<span></span>').join('')}</nav>`; }
  panel.innerHTML = h; panel.scrollTop = 0; if (MARCO) for (const a of panel.querySelectorAll('a[href]:not([href^="#"]):not([target])')) a.target = '_top';
}
const ficha = (L, n, s) => { const f = L.e.salas[s]; return f && f.nivel === n ? f : null; };
function migas() {
  const p = SOLO ? [] : [[W.reino.n, MARCO ? '#salir-reino' : '#/']]; if (L.ciudad && !SOLO) p.push([W.ciudades[L.ciudad].n, MARCO ? '#salir' : `#/${L.ciudad}`]); if (L.fort) p.push([L.f.nombre, base(L)]);
  if (L.tema) p.push([L.f.temas[L.tema].nombre]); if (L.ed) p.push([L.e.n, dir(L, L.ed)]); if (L.sala) p.push([L.e.salas[L.sala].n]);
  $('.miga ol').innerHTML = p.map(([t, h], i) => `<li>${i < p.length - 1 ? `<a href="${h}">${esc(t)}</a>` : `<span aria-current="page">${esc(t)}</span>`}</li>`).join('');
  const m = $('.miga'); m.scrollLeft = m.scrollWidth; document.title = p.at(-1)[0] + _(' · Un paseo por Cormyr', ' · A Walk Through Cormyr');
}

/* ---------- ir ---------- */
function ir(primera) {
  const antes = L; L = lugar(); if (MARCO && !L.fort) { history.replaceState(null, '', W.inicio); L = lugar(); } if (MARCO) avisa('ruta', decodeURIComponent(location.hash)); if (L.tema) tema = L.tema; else if (!L.ed) tema = null;
  const E = escena(claveDe(L), L), cambia = E !== actual;
  if (E.t === 'e' || E.t === 'f') piso(E, nivelDe(L).svg, nivelDe(L).caja);
  const quieroSala = L.sala || (E.t === 'f' && L.ed);
  let c = null;
  meta = () => {
  if (quieroSala) { let c; const s = nivelDe(L).salas.find(s => s.id === quieroSala), [a, b, x, y] = s.caja, m = Math.max(3, (x - a) * .22, (y - b) * .22); c = encuadre(E, [a - m, b - m, x + m, y + m], .02); c.z = Math.min(c.z, maximo(E)); return c; }
  return encuadre(E, E.t === 'c' ? W.ciudades[L.ciudad].foco : E.caja, E.t === 'r' || E.t === 'c' ? -.0 : .03);
  };
  c = meta(); if (!(quieroSala || cambia || antes.sala || (antes.ed || '') !== (L.ed || ''))) c = null;
  E.el.classList.toggle('recien', cambia);      // al entrar, el piso ya está puesto; el fundido es solo entre pisos
  if (cambia) { capaM.innerHTML = ''; puestas = []; pasar(E, c); } else if (c) volar(c);
  if (fantasma && E.t === 'e') { const i = L.e.planos.niveles.findIndex(n => n.id === L.piso); if (i > 0) piso(E, L.e.planos.niveles[i - 1].svg); }
  arma(); marcas(!cambia && !c || quieto() || !!primera); migas(); hoja();
  if (!primera) { $('h1', panel).focus({preventScroll: true}); }
  if (E.t === 'e') setTimeout(() => L.e?.planos?.niveles.forEach(n => piso(E, n.svg)), 900);   // el resto de los pisos, con calma
}
addEventListener('hashchange', () => ir());
// al volver desde el plano de la ciudad: otra vez el edificio entero
if (MARCO) addEventListener('message', e => { if (e.origin !== location.origin || e.data?.fortaleza !== 'encuadra' || !actual) return; freno = performance.now() + 500; tapa = freno + 700; corta(); if (location.hash !== W.inicio) ve(W.inicio); cam = meta(); pon(actual, cam); marcas(true); regla(); });
addEventListener('resize', () => { if (!actual) return; viva++; dejaSolo(actual); cam = meta(); pon(actual, cam); marcas(true); regla(); });

/* ---------- mano, rueda y teclado ---------- */
const dedos = new Map(); let movido = false, d0 = 0;
const corta = () => { if (actual) { viva++; dejaSolo(actual); cam.a = 0; } };
// al alejarse más allá del encuadre se vuelve al nivel de arriba: de la sala al piso, del edificio a la fortaleza, a la ciudad y al reino
let freno = 0, tapa = 0;
function sale(z) {
  const E = actual, todo = encuadre(E, E.caja, 0).z, dentro = L.sala || (E.t === 'f' && L.ed);
  if (z > (dentro ? Math.min(todo * .95, meta().z * .85) : todo * .72) || E.t === 'r' || (SOLO && E.t === 'f' && !dentro)) return false;
  const a = L.sala ? dir(L, L.ed, L.piso) : L.ed ? (tema ? dir(L, 'tema', tema) : base(L)) : L.fort ? (MARCO ? '#salir' : `#/${L.ciudad}`) : '#/';
  freno = performance.now() + 900; tapa = freno + 900; ve(a); return true;
}
function zoom(k, px, py) { if (performance.now() < freno) return true; if (k < 1 && sale(cam.z * k)) return true; const E = actual, [vw, vh] = vista(), z = Math.min(maximo(E), Math.max(minimo(E), cam.z * k)); px ??= vw / 2; py ??= vh / 2;
  cam = {...cam, x: cam.x + (px - vw / 2) * (1 / cam.z - 1 / z), y: cam.y + (py - vh / 2) * (1 / cam.z - 1 / z), z}; tope(); }
function tope() { const E = actual, [a, b, c, d] = E.caja; cam.x = Math.min(c, Math.max(a, cam.x)); cam.y = Math.min(d, Math.max(b, cam.y)); pon(E, cam); marcas(true); regla(); }
mesa.addEventListener('pointerdown', e => { if (e.target.closest('.corte,.lado,.abajo')) return; if (!dedos.size) { corta(); movido = false; d0 = 0; } dedos.set(e.pointerId, [e.clientX, e.clientY]); });
addEventListener('pointermove', e => { const p = dedos.get(e.pointerId); if (!p) return; const n = [e.clientX, e.clientY];
  if (dedos.size === 1) { d0 += Math.hypot(n[0] - p[0], n[1] - p[1]); if (d0 > 6) { movido = true; mesa.classList.add('arrastra'); } if (movido) { cam.x -= (n[0] - p[0]) / cam.z; cam.y -= (n[1] - p[1]) / cam.z; tope(); } }
  else { movido = true; const o = [...dedos].find(([k]) => k !== e.pointerId)[1], r = mesa.getBoundingClientRect(); if (zoom(Math.hypot(n[0] - o[0], n[1] - o[1]) / Math.max(1, Math.hypot(p[0] - o[0], p[1] - o[1])), (n[0] + o[0]) / 2 - r.left, (n[1] + o[1]) / 2 - r.top)) { dedos.clear(); return; } cam.x -= (n[0] - p[0]) / 2 / cam.z; cam.y -= (n[1] - p[1]) / 2 / cam.z; tope(); }
  dedos.set(e.pointerId, n); });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { dedos.delete(e.pointerId); if (!dedos.size) mesa.classList.remove('arrastra'); });
mesa.addEventListener('click', e => { if (movido && !e.target.closest('.corte,.lado,.abajo')) { e.preventDefault(); e.stopPropagation(); } }, true);
mesa.addEventListener('dragstart', e => e.preventDefault());
mesa.addEventListener('wheel', e => { e.preventDefault(); const ya = performance.now(); if (ya < freno) { if (freno < tapa) freno = Math.min(tapa, Math.max(freno, ya + 160)); return; } corta(); const r = mesa.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0016)), e.clientX - r.left, e.clientY - r.top); }, {passive: false});
const cerca = k => { if (performance.now() < freno) return; corta(); const a = cam; if (zoom(k)) return; const b = cam; cam = a; volar(b, 200); };
$('#mas').onclick = () => cerca(1.6); $('#menos').onclick = () => cerca(1 / 1.6);
$('#todo').onclick = () => { corta(); volar(encuadre(actual, actual.t === 'c' ? W.ciudades[L.ciudad].foco : actual.caja, .03)); };
$('.activo').onclick = () => { tema = null; arma(); marcas(true); };
$('.fantasma').onclick = () => { fantasma = !fantasma; const i = L.e.planos.niveles.findIndex(n => n.id === L.piso); if (i > 0) piso(actual, L.e.planos.niveles[i - 1].svg); arma(); marcas(true); };
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape' && MARCO === 'articulo' && !L.ed && !L.tema) return avisa('escape');
  if (e.key === 'Escape' && L.ciudad) { const a = [...document.querySelectorAll('.miga a')].at(-1); if (a) ve(a.getAttribute('href')); else if (MARCO) avisa('salir'); }
  if (actual.t === 'e' && (e.key === 'PageUp' || e.key === 'PageDown') && !e.target.closest('.panel')) { e.preventDefault(); const ns = L.e.planos.niveles, i = ns.findIndex(n => n.id === L.piso) + (e.key === 'PageUp' ? 1 : -1); if (ns[i]) ve(dir(L, L.ed, ns[i].id)); }
  if (e.key === '+') cerca(1.6); if (e.key === '-') cerca(1 / 1.6); });
const pinta = () => { const o = document.documentElement.dataset.theme === 'dark'; $('#bTema').textContent = o ? _('Claro', 'Light') : _('Oscuro', 'Dark'); $('#bTema').setAttribute('aria-label', o ? _('Pasar al tema claro', 'Switch to the light theme') : _('Pasar al tema oscuro', 'Switch to the dark theme')); };
$('#bTema').onclick = () => { const n = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = n; try { localStorage.tema = n === 'dark' ? 'oscuro' : 'claro'; } catch {} pinta(); };
if (!location.hash && W.inicio) history.replaceState(null, '', W.inicio);
pinta(); ir(true);
})();
