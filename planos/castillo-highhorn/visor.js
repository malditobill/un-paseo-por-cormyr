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
const ve = h => { if (DM && h.startsWith('#salir')) rompe(false); va(h); }, va = h => h === '#salir' ? avisa('salir') : h === '#salir-reino' ? avisa('salir', 'reino') : MARCO ? location.replace(h) : location.hash = h;   // en el marco no se llena el historial del lector
if (MARCO) addEventListener('click', e => { const a = e.target.closest?.('a[href^="#"]'); if (a && !e.defaultPrevented) { e.preventDefault(); ve(a.getAttribute('href')); } });
const URLS = {};
// inglés (W.en): textos propios del visor y medidas en pies
const EN = !!W.en, _ = (es, en) => EN ? en : es, PIE = .3048;
const altura = n => EN ? `${String(Math.round(n / PIE)).replace('-', '−')} ft.` : `${String(n).replace('.', ',').replace('-', '−')} m`;
const area = n => EN ? `${Number((n / PIE / PIE).toPrecision(2)).toLocaleString('en-US')} sq. ft.` : `${n} m²`;
// los rótulos dibujados se cambian al cargar el plano: hay un solo juego de planos para los dos idiomas
const conRotulos = async (i, ruta) => { const t = await (await fetch(src(ruta))).text(), k = t.lastIndexOf('<g class="t">'); i.src = URLS['en:' + ruta] ||= URL.createObjectURL(new Blob([t.slice(0, k) + '<g class="t">' + W.rotulos[ruta] + '</g></g></svg>'], {type: 'image/svg+xml'})); };

/* ---------- dirección ---------- */
const lugar = () => {
  const p = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('/').filter(Boolean), L = {p};
  const c = W.ciudades[p[0]]; if (!c) return L; L.ciudad = p[0];
  const f = abierta(c.fortalezas?.[p[1]]); if (!f) return L; L.fort = p[1]; L.f = f;
  L.piso = 'techos';
  if (p[2] === 'piso' && f.conjunto.niveles.some(n => n.id === p[3])) { L.piso = p[3]; return L; }
  if (p[2] === 'tema' && f.temas[p[3]]) { L.tema = p[3]; return L; }
  const e = f.edificios[p[2]]; if (!e) return L; L.ed = p[2]; L.e = e;
  if (!e.planos) { L.piso = f.conjunto.niveles.some(n => n.id === 'pb') ? 'pb' : 'techos'; return L; }
  L.piso = e.planos.niveles.find(n => n.id === p[3]) ? p[3] : encima(f, p[2], p[3]) || (e.planos.niveles.some(n => n.id === 'pb') ? 'pb' : e.planos.entra || e.planos.niveles[0].id);
  if (e.salas[p[4]] && L.piso === p[3]) L.sala = p[4];
  return L;
};
// una parte del conjunto puede ser una sala de otro edificio (va: [edificio, piso, sala])
const irA = (L, k) => dir(L, ...(L.f.edificios[k].va || [k]));
const base = L => `#/${L.ciudad}/${L.fort}`, dir = (L, ...x) => [base(L), ...x].join('/');

/* ---------- modo DM ----------
   Una fortaleza puede traer un bloque «dm» con lo que solo se ve al romper el lacre: partes, salas, pisos y temas. Arranca siempre
   apagado y no se guarda: dura lo que dure abierto el visor, y salir al mapa de afuera lo apaga. Apagado, nada de la página lo cuenta ni lo nombra. */
let DM = false; const abiertas = new Map();
const suma = (n, x) => x ? {...n, ...x, salas: [...(x.salas || n.salas), ...(x.mas || [])]} : n;
function abierta(f) {
  if (!DM || !f?.dm) return f;
  if (!abiertas.has(f)) {
    const d = f.dm, eds = {...f.edificios}, por = (ns, id) => ns?.find(n => n.id === id);
    for (const [k, x] of Object.entries(d.edificios || {})) { const e = eds[k], ns = x.planos?.niveles; if (!e) { eds[k] = x; continue; }
      const pisos = e.planos.niveles.flatMap(n => [...(ns || []).filter(m => m.bajo === n.id), suma(n, por(ns, n.id))]);
      eds[k] = {...e, ...x, salas: {...e.salas, ...x.salas}, niveles: {...e.niveles, ...x.niveles}, planos: {...e.planos, niveles: pisos}}; }
    abiertas.set(f, {...f, ...(d.cifras && {cifras: d.cifras}), edificios: eds, temas: {...f.temas, ...d.temas}, conjunto: {...f.conjunto, niveles: f.conjunto.niveles.map(n => suma(n, por(d.conjunto?.niveles, n.id)))}});
  }
  return abiertas.get(f);
}
// un enlace a un piso secreto con el modo apagado cae en el piso que tiene encima
const encima = (f, e, n) => !DM && f?.dm?.edificios?.[e]?.planos?.niveles.find(x => x.id === n)?.bajo;
// y la dirección queda en lo que de verdad se ve
function corrige() {
  if (!L.f?.dm || L.p.length < 3) return;
  const q = L.tema ? dir(L, 'tema', L.tema) : L.ed ? dir(L, L.ed, ...(L.e.planos && L.p[3] ? [L.piso, ...(L.sala ? [L.sala] : [])] : [])) : L.p[2] === 'piso' && L.p[3] === L.piso ? dir(L, 'piso', L.piso) : base(L);
  if (q !== '#/' + L.p.join('/')) history.replaceState(null, '', q);
}
let lacre = null;
// en el artículo, el sitio pone encima el botón «Recorrer el plano»: mientras esté, el lacre no se ve
const caja = MARCO ? window.frameElement?.closest('.plano-fortaleza') : null, tapado = () => { const v = caja?.querySelector('.pf-velo'); return !!v && parent.getComputedStyle(v).display !== 'none'; };
if (caja) new MutationObserver(() => lacre && sella()).observe(caja, {attributes: true, attributeFilter: ['class']});
const rueda = c => !!c && c.scrollHeight > c.clientHeight + 1;      // la lista de pisos, cuando no entra entera
function sella() {
  if (!L.f?.dm) { if (lacre) lacre.hidden = true; return; }
  if (!lacre) {
    lacre = document.createElement('button'); lacre.type = 'button'; lacre.className = 'lacre'; lacre.innerHTML = `<span>${_('Secretos para el DM', 'DM secrets')}</span><i aria-hidden="true"></i>`;
    lacre.title = _('Secretos para el DM', 'DM secrets'); lacre.onclick = () => rompe(!DM); mesa.append(lacre);
  }
  lacre.hidden = tapado(); lacre.setAttribute('aria-pressed', DM);
}
// encender o apagar: la cámara no se mueve; cambian el dibujo, las zonas y la ficha
function rompe(si) {
  DM = si; sella();
  const cambia = () => {
    if (DM !== si) return;
    const nombre = $('h1', panel)?.textContent, alto = panel.scrollTop; L = lugar(); corrige(); if (MARCO) avisa('ruta', decodeURIComponent(location.hash));
    if (tema && !L.f.temas[tema]) tema = null;
    if (claveDe(L) !== actual.clave) { if (!si) { viva++; actual.el.remove(); actual = null; capaM.innerHTML = ''; puestas = []; } return ir(); }      // parado dentro de una parte secreta: sale de golpe, sin fundido
    corta(); pon(actual, cam); pone_pisos(actual); actual.el.classList.toggle('recien', !si);      // al apagar, sin fundido: nada secreto queda a medio borrar
    arma(); marcas(true); regla(); migas(); hoja();
    if ($('h1', panel).textContent === nombre) panel.scrollTop = alto;
    if (actual.t === 'e') setTimeout(() => actual.t === 'e' && L.e?.planos?.niveles.forEach(n => piso(actual, n.svg, n.caja)), 400);
  };
  if (!si) return cambia();
  // al encender se espera el dibujo nuevo, para que el plano no parpadee
  const M = lugar(); if (claveDe(M) !== actual.clave) return cambia();
  Promise.all(pone_pisos(actual, M).map(i => i.complete && i.naturalWidth ? 0 : new Promise(ok => { i.addEventListener('load', ok, {once: true}); setTimeout(ok, 2500); }))).then(cambia);
}
const pone_pisos = (E, l = L) => E.t === 'e' || E.t === 'f' ? [nivelDe(l).svg, nivelDe(l).capa].filter(Boolean).map(r => piso(E, r, nivelDe(l).caja)) : [];

/* ---------- escenas ---------- */
let L = {}, cam = null, actual = null, viva = 0, fantasma = false, tema = null, meta = null;
const claveDe = L => L.ed && L.e.planos ? `e/${L.ciudad}/${L.fort}/${L.ed}` : L.fort ? `f/${L.ciudad}/${L.fort}` : L.ciudad ? `c/${L.ciudad}` : 'r';
const escenas = {};
function escena(clave, L) {
  if (escenas[clave]) return escenas[clave];
  const t = clave[0], el = document.createElement('div'); el.className = 'escena' + (t === 'e' && L.e.planos.entra ? ' hojas' : '');
  const caja = t === 'r' ? W.reino.caja : t === 'c' ? W.ciudades[L.ciudad].caja : t === 'f' ? L.f.conjunto.caja : L.e.planos.caja;
  const [x0, y0, x1, y1] = caja, w = x1 - x0, h = y1 - y0, B = 2400 / w;
  const E = escenas[clave] = {clave, t, el, hojas: t === 'e' && !!L.e.planos.entra, caja, B, w, h, ang: 0, pisos: {}};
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
  E.el.style.opacity = op; if (E.t === 'e') E.svg.style.setProperty('--k', E.hojas ? k : 1);
}
function encuadre(E, [x0, y0, x1, y1], aire = .06) {
  const [vw, vh] = vista(), izq = E.t === 'e' ? (movil() ? 112 : 205) : E.t === 'f' && !movil() ? 150 : 0, lib = Math.max(120, vw - izq);
  if (E.hojas && movil()) { const w = x1 - x0, h = y1 - y0, an = 142, al = 14 + 36 * L.e.planos.niveles.length, za = Math.min((vw - an) / w, vh / h), zb = Math.min(vw / w, (vh - al) / h), ab = zb > za, z = Math.max(za, zb) * (1 - aire * 2); return {x: (x0 + x1) / 2 - (ab ? 0 : an / 2 / z), y: (y0 + y1) / 2 - (ab ? al / 2 / z : 0), z, a: 0}; }
  const z = Math[E.t === 'r' ? 'max' : 'min'](lib / (x1 - x0), vh / (y1 - y0)) * (1 - aire * 2);
  return {x: (x0 + x1) / 2 - izq / 2 / z, y: (y0 + y1) / 2, z, a: 0};
}
const minimo = E => encuadre(E, E.caja, 0).z * .7, maximo = E => Math.max(minimo(E) * 14, E.t === 'r' ? 0 : (E.hojas ? 240 : 60) * (E.t === 'c' ? .12 : 1));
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
      const sel = s.id === (E.t === 'f' ? L.ed : L.sala), href = E.t === 'f' ? irA(L, s.id) : dir(L, L.ed, L.piso, s.id);
      h.push(`<a href="${href}" aria-label="${esc(f.n)}" class="${sel ? 'sel ' : ''}${f.secreto ? 'secreto ' : ''}${toca ? 'tema' : ''}" ${sel ? 'aria-current="true"' : ''}><title>${esc(f.n)}</title><path class="halo" d="${s.d}"/><path fill-rule="evenodd" d="${s.d}"/></a>`);
      if (E.t === 'f') pone(...f.punto || s.centro, f.num, f.n, href, 'solo' + (f.secreto ? ' secreto' : '') + (toca ? ' tema' : ''));
    }
    for (const s of N.saltos || []) { const e = L.f.edificios[s.va[0]], n = s.va[2] ? e.salas[s.va[2]].n : s.va[1] ? e.niveles[s.va[1]].n : e.n; h.push(`<a href="${dir(L, ...s.va)}" aria-label="${esc(n)}" class="secreto"><title>${esc(n)}</title><path class="halo" d="${s.d}"/><path fill-rule="evenodd" d="${s.d}"/></a>`); }
    E.svg.innerHTML = h.join('');
  }
  const ac = $('.activo'); ac.hidden = !(E.t === 'e' && tema); if (tema) { ac.textContent = L.f?.temas[tema].nombre; ac.setAttribute('aria-label', _('Dejar de marcar: ', 'Stop marking: ') + ac.textContent); ac.title = _('Dejar de marcar este tema', 'Stop marking this theme'); }
  $('.corte').innerHTML = E.t === 'f' ? [['techos', _('Desde arriba', 'From above')], ['alto', _('Piso alto', 'Upper floor')], ['pb', _('Planta baja', 'Ground floor')]].filter(([k]) => L.f.conjunto.niveles.some(n => n.id === k)).map(([k, n]) => `<a class="${k === 'pb' ? 'suelo' : ''}" href="${k === 'techos' ? base(L) : dir(L, 'piso', k)}" ${k === L.piso ? 'aria-current="true"' : ''}>${n}</a>`).join('') : E.t === 'e' ? [...L.e.planos.niveles].reverse().map(n => { const i = L.e.niveles[n.id], T = tema && Object.values(L.e.salas).some(s => s.nivel === n.id && s.temas?.includes(tema));
    return `<a href="${dir(L, L.ed, n.id)}" class="${i.cota < 0 ? 'bajo ' : ''}${i.cota === 0 ? 'suelo ' : ''}${T ? 'tema' : ''}" ${n.id === L.piso ? 'aria-current="true"' : ''}>${esc(i.n)}${i.cota == null ? '' : ` <small>${i.cota > 0 ? '+' : ''}${altura(i.cota)}</small>`}</a>`; }).join('') : '';
  const pisos = $('.corte'), este = $('.corte [aria-current]'); if (este && rueda(pisos)) pisos.scrollTop = este.offsetTop - pisos.clientHeight / 2;
  leyenda();
  const gh = $('.fantasma'), i = E.t === 'e' && !L.e.planos.entra ? L.e.planos.niveles.findIndex(n => n.id === L.piso) : 0;
  gh.hidden = !(E.t === 'e' && i > 0); gh.setAttribute('aria-pressed', fantasma);
  for (const [r, im] of Object.entries(E.pisos)) { const top = r === nivelDe(L).svg || r === nivelDe(L).capa, bajo = E.t === 'e' && fantasma && i > 0 && r === L.e.planos.niveles[i - 1].svg;
    im.style.opacity = top ? 1 : bajo ? .45 : 0; im.style.visibility = top || bajo ? 'visible' : 'hidden'; im.style.zIndex = bajo ? 2 : ''; im.style.mixBlendMode = bajo ? 'multiply' : ''; }
  E.svg.style.zIndex = 3;
}
function regla() {
  const E = actual, r = $('.regla'), u = E.t === 'r' ? 0 : 1; r.hidden = !u;
  $('.rosa').hidden = E.t === 'r' || !!nivelDe(L)?.sinnorte; $('.rosa svg').style.transform = `rotate(${-(E.giro || 0)}deg)`;
  if (u) { const e = cam.z * (EN ? PIE : 1), m = [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1].find(m => m * e <= (movil() ? 76 : 150)) || 1; r.innerHTML = `${m} ${_('m', 'ft.')}<i style="width:${m * e}px"></i>`; }
}

/* ---------- la hoja ---------- */
const sabido = s => s?.length ? `<section class="sabe"><h2>${_('Lo que se sabe', 'What is known')}</h2><ul>${s.map(t => `<li>${esc(t)}</li>`).join('')}</ul></section>` : '';
const gente = (f, ids) => ids?.length ? `<h2>${_('Quién puede estar', 'Who may be here')}</h2><ul class="gente">${ids.map(i => { const g = f.gente[i]; return `<li>${g.img ? `<img src="${src(g.img)}" alt="" width="58" height="72">` : ''}<div>${g.wiki ? `<a href="${W.wiki}${encodeURI(g.wiki)}">${esc(g.n)}</a>` : `<b>${esc(g.n)}</b>`}<small>${esc(g.que)}</small></div></li>`; }).join('')}</ul>` : '';
const temas = L => `<h2>${_('Recorrer por tema', 'Explore by theme')}</h2><div class="temas">${Object.entries(L.f.temas).map(([k, t]) => `<a class="btn" href="${dir(L, 'tema', k)}" ${L.tema === k ? 'aria-current="true"' : ''}>${esc(t.nombre)}</a>`).join('')}</div>`;
const MUEBLES = {cama: ['cama', 'camas'], litera: ['litera doble', 'literas dobles'], cama_doble: ['cama grande', 'camas grandes'], mesa_larga: ['mesa larga', 'mesas largas'], mesa: ['mesa', 'mesas'], banco: ['banco', 'bancos'], escritorio: ['escritorio', 'escritorios'], mostrador: ['mostrador', 'mostradores'], tablero: ['mesa de mapas', 'mesas de mapas'], armero: ['armero', 'armeros'], escudos: ['panoplia', 'panoplias'], maniqui: ['armadura en su soporte', 'armaduras en su soporte'], monturas: ['caballete de monturas', 'caballetes de monturas'], dardos: ['estante de dardos', 'estantes de dardos'], espringal: ['espringal', 'espringales'], heno: ['parva de heno', 'parvas de heno'], saco: ['pila de sacos', 'pilas de sacos'], tonel: ['tonel', 'toneles'], barril: ['barril', 'barriles'], caja: ['cajón', 'cajones'], arcon: ['arcón', 'arcones'], libros: ['estante de libros', 'estantes de libros'], armario: ['armario', 'armarios'], estante: ['estante', 'estantes'], hogar: ['hogar', 'hogares'], horno: ['horno', 'hornos'], fragua: ['fragua', 'fraguas'], yunque: ['yunque', 'yunques'], pesebre: ['pesebre', 'pesebres'], carro: ['carro', 'carros'], cepo: ['cepo', 'cepos'], argollas: ['juego de argollas', 'juegos de argollas'], brasero: ['brasero', 'braseros'], torno: ['torno', 'tornos'], cubo: ['cubo', 'cubos'], tina: ['tina', 'tinas'], sillon: ['sillón', 'sillones'], atril: ['atril', 'atriles'], lampara: ['lámpara', 'lámparas'], banco_piedra: ['banco de piedra', 'bancos de piedra'], carbon: ['pila de carbón', 'pilas de carbón'], lingotes: ['pila de hierro', 'pilas de hierro'], lena: ['pila de leña', 'pilas de leña']};
if (EN) Object.assign(MUEBLES, {cama: ['bed', 'beds'], litera: ['double bunk', 'double bunks'], cama_doble: ['large bed', 'large beds'], mesa_larga: ['long table', 'long tables'], mesa: ['table', 'tables'], banco: ['bench', 'benches'], escritorio: ['desk', 'desks'], mostrador: ['counter', 'counters'], tablero: ['map table', 'map tables'], armero: ['weapon rack', 'weapon racks'], escudos: ['shield display', 'shield displays'], maniqui: ['suit of armor on a stand', 'suits of armor on stands'], monturas: ['saddle rack', 'saddle racks'], dardos: ['bolt rack', 'bolt racks'], espringal: ['espringale', 'espringales'], heno: ['haystack', 'haystacks'], saco: ['pile of sacks', 'piles of sacks'], tonel: ['cask', 'casks'], barril: ['barrel', 'barrels'], caja: ['crate', 'crates'], arcon: ['chest', 'chests'], libros: ['bookshelf', 'bookshelves'], armario: ['cabinet', 'cabinets'], estante: ['shelf', 'shelves'], hogar: ['hearth', 'hearths'], horno: ['oven', 'ovens'], fragua: ['forge', 'forges'], yunque: ['anvil', 'anvils'], pesebre: ['stall', 'stalls'], carro: ['wagon', 'wagons'], cepo: ['set of stocks', 'sets of stocks'], argollas: ['set of wall rings', 'sets of wall rings'], brasero: ['brazier', 'braziers'], torno: ['windlass', 'windlasses'], cubo: ['bucket', 'buckets'], tina: ['tub', 'tubs'], sillon: ['armchair', 'armchairs'], atril: ['lectern', 'lecterns'], lampara: ['lamp', 'lamps'], banco_piedra: ['stone bench', 'stone benches'], carbon: ['pile of coal', 'piles of coal'], lingotes: ['pile of iron', 'piles of iron'], lena: ['woodpile', 'woodpiles']});
/* leyenda: los símbolos del plano que se está viendo. El dibujo de cada uno lo escribe leyenda.py */
/*SIMBOLOS*/const SIMBOLOS = {"muro": "<path d=\"M1 9H39V21H1Z\" fill=\"#d5ccda\" stroke-width=\"1.6\"/><path d=\"M1 15H39M20 9V15\" stroke=\"#75698a\" stroke-width=\".9\"/>", "puerta": "<path d=\"M1 9H11V21H1Z\" fill=\"#d5ccda\" stroke-width=\"1.6\"/><path d=\"M1 15H11M6 9V15\" stroke=\"#75698a\" stroke-width=\".9\"/><path d=\"M29 9H39V21H29Z\" fill=\"#d5ccda\" stroke-width=\"1.6\"/><path d=\"M29 15H39M34 9V15\" stroke=\"#75698a\" stroke-width=\".9\"/><path d=\"M11 13H29V17H11Z\" fill=\"#d9b466\" stroke-width=\"1.3\"/>", "ventana": "<path d=\"M1 9H11V21H1Z\" fill=\"#d5ccda\" stroke-width=\"1.6\"/><path d=\"M1 15H11M6 9V15\" stroke=\"#75698a\" stroke-width=\".9\"/><path d=\"M29 9H39V21H29Z\" fill=\"#d5ccda\" stroke-width=\"1.6\"/><path d=\"M29 15H39M34 9V15\" stroke=\"#75698a\" stroke-width=\".9\"/><path d=\"M11 13H29V17H11Z\" fill=\"#b7c8dc\" stroke-width=\"1.3\"/>", "aspillera": "<path d=\"M1 6H18.6V13L11 24H1ZM39 6H21.4V13L29 24H39Z\" fill=\"#d5ccda\" stroke-width=\"1.6\"/>", "reja": "<path d=\"M1 9H9V21H1Z\" fill=\"#d5ccda\" stroke-width=\"1.6\"/><path d=\"M1 15H9M5 9V15\" stroke=\"#75698a\" stroke-width=\".9\"/><path d=\"M31 9H39V21H31Z\" fill=\"#d5ccda\" stroke-width=\"1.6\"/><path d=\"M31 15H39M35 9V15\" stroke=\"#75698a\" stroke-width=\".9\"/><path d=\"M9 15H31\" stroke-width=\"1.2\"/><path d=\"M12 15H31\" stroke=\"#262040\" stroke-width=\"4\" stroke-dasharray=\"1.6 3.4\"/>", "escalera": "<path d=\"M6 5H34V25H6Z\" fill=\"#fdf9ef\" stroke-width=\"1.4\"/><path d=\"M10 5V25M14 5V25M18 5V25M22 5V25M26 5V25M30 5V25\" stroke-width=\"1\"/>", "caracol": "<circle cx=\"20\" cy=\"15\" r=\"13\" fill=\"#d8d0ce\" stroke-width=\"1.4\"/><path d=\"M20 15L33.0 15.0M20 15L32.0 20.0M20 15L29.2 24.2M20 15L25.0 27.0M20 15L20.0 28.0M20 15L15.0 27.0M20 15L10.8 24.2M20 15L8.0 20.0M20 15L7.0 15.0M20 15L8.0 10.0M20 15L10.8 5.8M20 15L15.0 3.0M20 15L20.0 2.0M20 15L25.0 3.0M20 15L29.2 5.8M20 15L32.0 10.0\" stroke-width=\".9\"/><circle cx=\"20\" cy=\"15\" r=\"2.6\" fill=\"#262040\"/>", "tejado": "<path d=\"M4 5H36V25H4Z\" fill=\"#94394f\" stroke-width=\"1.4\"/><path d=\"M4 15H36M10 5V15M17 5V15M24 5V15M31 5V15M10 15V25M17 15V25M24 15V25M31 15V25\" stroke=\"#5e2030\" stroke-width=\".9\"/>", "torre": "<circle cx=\"20\" cy=\"15\" r=\"13\" fill=\"#efe7ea\" stroke-width=\"1.6\"/><circle cx=\"20\" cy=\"15\" r=\"9\" fill=\"none\" stroke-width=\"1\"/>", "numero": "<circle cx=\"20\" cy=\"15\" r=\"12\" fill=\"#59308a\" stroke=\"#d9b56c\" stroke-width=\"1.5\"/><text x=\"20\" y=\"20\" text-anchor=\"middle\" font-family=\"Cinzel,Georgia,serif\" font-weight=\"700\" font-size=\"14\" fill=\"#fff\" stroke=\"none\">1</text>", "cama": "<path d=\"M26.4 1.6L26.4 28.4L13.6 28.4L13.6 1.6Z\" fill=\"#ffffff\" stroke-width=\"1.2\"/><path d=\"M24.8 2.9L24.8 8.3L15.2 8.3L15.2 2.9Z\" fill=\"#ffffff\" stroke-width=\"1.2\"/>", "litera": "<path d=\"M25.2 1.6L25.2 23.5L14.8 23.5L14.8 1.6Z\" fill=\"#ffffff\" stroke-width=\"1.2\"/><path d=\"M23.9 2.7L23.9 7.1L16.1 7.1L16.1 2.7Z\" fill=\"#ffffff\" stroke-width=\"1.2\"/><path d=\"M14.9 9.8L25.1 9.8\" fill=\"none\" stroke-width=\"0.98\"/><path d=\"M24.4 24L24.4 28.4L15.6 28.4L15.6 24Z\" fill=\"#d9b466\" stroke-width=\"1.2\"/>", "cama_doble": "<path d=\"M31.5 1.6L31.5 28.4L8.5 28.4L8.5 1.6Z\" fill=\"#a996c6\" stroke-width=\"1.2\"/><path d=\"M19 2.9L19 8L10.4 8L10.4 2.9Z\" fill=\"#ffffff\" stroke-width=\"1.2\"/><path d=\"M29.6 2.9L29.6 8L21 8L21 2.9Z\" fill=\"#ffffff\" stroke-width=\"1.2\"/><path d=\"M8.5 11.2L31.5 11.2\" fill=\"none\" stroke-width=\"0.98\"/>", "arcon": "<path d=\"M37.4 5.4L37.4 24.6L2.6 24.6L2.6 5.4Z\" fill=\"#d9b466\" stroke-width=\"1.2\"/><path d=\"M2.6 20L37.4 20\" fill=\"none\" stroke-width=\"0.98\"/>", "armario": "<path d=\"M37.4 6.3L37.4 17.4L2.6 17.4L2.6 6.3Z\" fill=\"#d9b466\" stroke-width=\"1.2\"/><path d=\"M20 6.3L20 17.4\" fill=\"none\" stroke-width=\"0.98\"/><path d=\"M2.6 17.4L11.3 23.7\" fill=\"none\" stroke-width=\"0.98\"/><path d=\"M37.4 17.4L28.7 23.7\" fill=\"none\" stroke-width=\"0.98\"/>", "estante": "<path d=\"M37.4 10.6L37.4 19.4L2.6 19.4L2.6 10.6Z\" fill=\"#ecd49a\" stroke-width=\"1.2\"/><path d=\"M11.3 10.6L11.3 19.4\" fill=\"none\" stroke-width=\"0.98\"/><path d=\"M20 10.6L20 19.4\" fill=\"none\" stroke-width=\"0.98\"/><path d=\"M28.7 10.6L28.7 19.4\" fill=\"none\" stroke-width=\"0.98\"/>", "libros": "<path d=\"M37.4 10.6L37.4 19.4L2.6 19.4L2.6 10.6Z\" fill=\"#d9b466\" stroke-width=\"1.2\"/><path d=\"M6.4 12.4L6.4 18L4 18L4 12.4Z\" fill=\"#a996c6\" stroke-width=\"0.7\"/><path d=\"M9.4 12.4L9.4 18L6.9 18L6.9 12.4Z\" fill=\"#ffffff\" stroke-width=\"0.7\"/><path d=\"M12.3 12.4L12.3 18L9.9 18L9.9 12.4Z\" fill=\"#b9c591\" stroke-width=\"0.7\"/><path d=\"M15.3 12.4L15.3 18L12.9 18L12.9 12.4Z\" fill=\"#ecd49a\" stroke-width=\"0.7\"/><path d=\"M18.3 12.4L18.3 18L15.8 18L15.8 12.4Z\" fill=\"#a996c6\" stroke-width=\"0.7\"/><path d=\"M21.2 12.4L21.2 18L18.8 18L18.8 12.4Z\" fill=\"#ffffff\" stroke-width=\"0.7\"/><path d=\"M24.2 12.4L24.2 18L21.7 18L21.7 12.4Z\" fill=\"#b9c591\" stroke-width=\"0.7\"/><path d=\"M27.1 12.4L27.1 18L24.7 18L24.7 12.4Z\" fill=\"#ecd49a\" stroke-width=\"0.7\"/><path d=\"M30.1 12.4L30.1 18L27.7 18L27.7 12.4Z\" fill=\"#a996c6\" stroke-width=\"0.7\"/><path d=\"M33.1 12.4L33.1 18L30.6 18L30.6 12.4Z\" fill=\"#ffffff\" stroke-width=\"0.7\"/><path d=\"M36 12.4L36 18L33.6 18L33.6 12.4Z\" fill=\"#b9c591\" stroke-width=\"0.7\"/>", "armero": "<path d=\"M37.4 8.5L37.4 14.6L2.6 14.6L2.6 8.5Z\" fill=\"#d9b466\" stroke-width=\"1.2\"/><path d=\"M6.1 9.3L6.1 21.5\" fill=\"none\" stroke-width=\"1.5\"/><path d=\"M11.3 9.3L11.3 21.5\" fill=\"none\" stroke-width=\"1.5\"/><path d=\"M16.5 9.3L16.5 21.5\" fill=\"none\" stroke-width=\"1.5\"/><path d=\"M21.7 9.3L21.7 21.5\" fill=\"none\" stroke-width=\"1.5\"/><path d=\"M27 9.3L27 21.5\" fill=\"none\" stroke-width=\"1.5\"/><path d=\"M32.2 9.3L32.2 21.5\" fill=\"none\" stroke-width=\"1.5\"/>", "escudos": "<path d=\"M18.1 15L17.5 12L15.8 9.5L13.3 7.9L10.3 7.3L7.4 7.9L4.9 9.5L3.2 12L2.6 15L3.2 18L4.9 20.5L7.4 22.1L10.3 22.7L13.3 22.1L15.8 20.5L17.5 18Z\" fill=\"#a996c6\" stroke-width=\"1.2\"/><path d=\"M12.5 15L12.4 14.2L11.9 13.4L11.2 13L10.3 12.8L9.5 13L8.8 13.4L8.3 14.2L8.1 15L8.3 15.8L8.8 16.6L9.5 17L10.3 17.2L11.2 17L11.9 16.6L12.4 15.8Z\" fill=\"#a3a4b6\" stroke-width=\"0.75\"/><path d=\"M37.4 15L36.8 12L35.1 9.5L32.6 7.9L29.7 7.3L26.7 7.9L24.2 9.5L22.5 12L21.9 15L22.5 18L24.2 20.5L26.7 22.1L29.7 22.7L32.6 22.1L35.1 20.5L36.8 18Z\" fill=\"#a996c6\" stroke-width=\"1.2\"/><path d=\"M31.9 15L31.7 14.2L31.2 13.4L30.5 13L29.7 12.8L28.8 13L28.1 13.4L27.6 14.2L27.5 15L27.6 15.8L28.1 16.6L28.8 17L29.7 17.2L30.5 17L31.2 16.6L31.7 15.8Z\" fill=\"#a3a4b6\" stroke-width=\"0.75\"/>", "maniqui": "<path d=\"M33.4 15L33.2 12.9L32.4 9.9L31.4 8L29.5 5.5L27.9 4.2L25.1 2.6L22.1 1.8L20 1.6L17.9 1.8L14.9 2.6L13 3.6L10.5 5.5L9.2 7.1L7.6 9.9L7 11.9L6.6 15L6.8 17.1L7.6 20.1L8.6 22L10.5 24.5L12.1 25.8L14.9 27.4L17.9 28.2L20 28.4L23.1 28L25.1 27.4L27 26.4L29.5 24.5L30.8 22.9L32.4 20.1L33 18.1Z\" fill=\"#a3a4b6\" stroke-width=\"1.2\"/><path d=\"M25.6 15L25.2 12.8L24 11L22.2 9.8L20 9.4L17.8 9.8L16 11L14.8 12.8L14.4 15L14.8 17.2L16 19L17.8 20.2L20 20.6L22.2 20.2L24 19L25.2 17.2Z\" fill=\"#ffffff\" stroke-width=\"0.9\"/>", "dardos": "<path d=\"M37.4 7.2L37.4 22.8L2.6 22.8L2.6 7.2Z\" fill=\"#ecd49a\" stroke-width=\"1.2\"/><path d=\"M4.7 9.8L35.3 9.8\" fill=\"none\" stroke-width=\"1.4\"/><path d=\"M4.7 13.3L35.3 13.3\" fill=\"none\" stroke-width=\"1.4\"/><path d=\"M4.7 16.7L35.3 16.7\" fill=\"none\" stroke-width=\"1.4\"/><path d=\"M4.7 20.2L35.3 20.2\" fill=\"none\" stroke-width=\"1.4\"/>", "mesa": "<path d=\"M27.4 15L26.9 12.2L25.3 9.7L22.8 8.1L20 7.6L17.2 8.1L14.7 9.7L13.1 12.2L12.6 15L13.1 17.8L14.7 20.3L17.2 21.9L20 22.4L22.8 21.9L25.3 20.3L26.9 17.8Z\" fill=\"#d9b466\" stroke-width=\"1.2\"/><path d=\"M33.4 15L33.2 14.1L32.7 13.2L31.9 12.7L30.9 12.5L30 12.7L29.2 13.2L28.6 14.1L28.4 15L28.6 15.9L29.2 16.8L30 17.3L30.9 17.5L31.9 17.3L32.7 16.8L33.2 15.9Z\" fill=\"#ffffff\" stroke-width=\"0.98\"/><path d=\"M22.5 25.9L22.3 25L21.8 24.2L20.9 23.6L20 23.4L19.1 23.6L18.2 24.2L17.7 25L17.5 25.9L17.7 26.9L18.2 27.7L19.1 28.2L20 28.4L20.9 28.2L21.8 27.7L22.3 26.9Z\" fill=\"#ffffff\" stroke-width=\"0.98\"/><path d=\"M11.6 15L11.4 14.1L10.8 13.2L10 12.7L9.1 12.5L8.1 12.7L7.3 13.2L6.8 14.1L6.6 15L6.8 15.9L7.3 16.8L8.1 17.3L9.1 17.5L10 17.3L10.8 16.8L11.4 15.9Z\" fill=\"#ffffff\" stroke-width=\"0.98\"/><path d=\"M22.5 4.1L22.3 3.1L21.8 2.3L20.9 1.8L20 1.6L19.1 1.8L18.2 2.3L17.7 3.1L17.5 4.1L17.7 5L18.2 5.8L19.1 6.4L20 6.6L20.9 6.4L21.8 5.8L22.3 5Z\" fill=\"#ffffff\" stroke-width=\"0.98\"/>", "mesa_larga": "<path d=\"M37.4 4.8L37.4 8.9L2.6 8.9L2.6 4.8Z\" fill=\"#ecd49a\" stroke-width=\"1.2\"/><path d=\"M37.4 10.1L37.4 19.9L2.6 19.9L2.6 10.1Z\" fill=\"#d9b466\" stroke-width=\"1.2\"/><path d=\"M37.4 21.1L37.4 25.2L2.6 25.2L2.6 21.1Z\" fill=\"#ecd49a\" stroke-width=\"1.2\"/>", "tablero": "<path d=\"M37.4 5.7L37.4 24.3L2.6 24.3L2.6 5.7Z\" fill=\"#d9b466\" stroke-width=\"1.2\"/><path d=\"M34.5 8L34.5 22L5.5 22L5.5 8Z\" fill=\"#ffffff\" stroke-width=\"0.9\"/><path d=\"M8.4 11.3L16.1 16.9L24.4 13.1L31.6 17.8\" fill=\"none\" stroke-width=\"0.98\"/><path d=\"M24.8 17.2L24.5 16.6L23.9 16.3L23.2 16.6L22.9 17.2L23.2 17.9L23.9 18.2L24.5 17.9Z\" fill=\"#c8692f\" stroke-width=\"0.7\"/>", "escritorio": "<path d=\"M25.4 1.6L25.4 11.2L14.6 11.2L14.6 1.6Z\" fill=\"#ffffff\" stroke-width=\"1.2\"/><path d=\"M36.1 13.4L36.1 28.4L3.9 28.4L3.9 13.4Z\" fill=\"#d9b466\" stroke-width=\"1.2\"/><path d=\"M22.1 16L22.1 24.1L12.5 24.1L12.5 16Z\" fill=\"#ffffff\" stroke-width=\"0.75\"/>", "atril": "<path d=\"M37.4 2.6L37.4 27.4L2.6 27.4L2.6 2.6Z\" fill=\"#d9b466\" stroke-width=\"1.2\"/><path d=\"M32.4 6.5L32.4 22.5L7.6 22.5L7.6 6.5Z\" fill=\"#ffffff\" stroke-width=\"0.75\"/>", "banco": "<path d=\"M37.4 11.3L37.4 18.7L2.6 18.7L2.6 11.3Z\" fill=\"#ecd49a\" stroke-width=\"1.2\"/>", "banco_piedra": "<path d=\"M37.4 9.8L37.4 20.2L2.6 20.2L2.6 9.8Z\" fill=\"#d9cfc6\" stroke-width=\"1.2\"/>", "mostrador": "<path d=\"M37.4 10.9L37.4 19.1L2.6 19.1L2.6 10.9Z\" fill=\"#d9b466\" stroke-width=\"1.2\"/><path d=\"M2.6 17.3L37.4 17.3\" fill=\"none\" stroke-width=\"0.98\"/>", "sillon": "<path d=\"M33.4 1.6L33.4 28.4L6.6 28.4L6.6 1.6Z\" fill=\"#a996c6\" stroke-width=\"1.2\"/><path d=\"M33.4 1.6L33.4 9L6.6 9L6.6 1.6Z\" fill=\"#d9b466\" stroke-width=\"1.2\"/>", "hogar": "<path d=\"M37.4 8.5L37.4 21.5L2.6 21.5L2.6 8.5Z\" fill=\"#d9cfc6\" stroke-width=\"1.5\"/><path d=\"M32.3 10.6L32.3 21.5L7.7 21.5L7.7 10.6Z\" fill=\"#ffffff\" stroke-width=\"1.2\"/><path d=\"M24.6 15.7L24.3 14.5L23.3 13.4L21.8 12.7L20 12.5L18.2 12.7L16.7 13.4L15.7 14.5L15.4 15.7L15.7 17L16.7 18L18.2 18.7L20 19L21.8 18.7L23.3 18L24.3 17Z\" fill=\"#c8692f\" stroke-width=\"0.75\"/>", "horno": "<path d=\"M32.5 14.1L32.4 12.2L31.6 9.3L30.7 7.6L28.9 5.3L27.4 4L24.8 2.6L22 1.8L20 1.6L18 1.8L15.2 2.6L13.4 3.5L11.1 5.3L9.9 6.8L8.4 9.3L7.8 11.2L7.5 14.1L7.6 16.1L8.4 18.9L9.9 21.5L11.1 23L12.6 24.3L15.2 25.7L17.1 26.3L20 26.7L22.9 26.3L24.8 25.7L27.4 24.3L28.9 23L30.1 21.5L31.6 18.9L32.2 17.1Z\" fill=\"#d9cfc6\" stroke-width=\"1.5\"/><path d=\"M28 13L27.4 10L25.6 7.4L23.1 5.6L20 5L16.9 5.6L14.4 7.4L12.6 10L12 13L12.6 16.1L14.4 18.6L16.9 20.4L20 21L23.1 20.4L25.6 18.6L27.4 16.1Z\" fill=\"#c8692f\" stroke-width=\"1\"/><path d=\"M24 21.6L24 28.4L16 28.4L16 21.6Z\" fill=\"#d9cfc6\" stroke-width=\"1.2\"/>", "brasero": "<path d=\"M33.4 15L33 11.9L32.4 9.9L31.4 8L29.5 5.5L27 3.6L25.1 2.6L22.1 1.8L20 1.6L17.9 1.8L14.9 2.6L13 3.6L10.5 5.5L9.2 7.1L7.6 9.9L7 11.9L6.6 15L6.8 17.1L7.6 20.1L8.6 22L10.5 24.5L12.1 25.8L14.9 27.4L16.9 28L20 28.4L23.1 28L25.1 27.4L27.9 25.8L29.5 24.5L30.8 22.9L32.4 20.1L33 18.1Z\" fill=\"#a3a4b6\" stroke-width=\"1.2\"/><path d=\"M27.7 15L27.1 12.1L25.4 9.6L22.9 7.9L20 7.3L17.1 7.9L14.6 9.6L12.9 12.1L12.3 15L12.9 17.9L14.6 20.4L17.1 22.1L20 22.7L22.9 22.1L25.4 20.4L27.1 17.9Z\" fill=\"#c8692f\" stroke-width=\"0.75\"/>", "lampara": "<path d=\"M33.4 15L33.2 12.9L32.4 9.9L30.8 7.1L29.5 5.5L27.9 4.2L25.1 2.6L22.1 1.8L20 1.6L17.9 1.8L14.9 2.6L13 3.6L10.5 5.5L9.2 7.1L7.6 9.9L7 11.9L6.6 15L6.8 17.1L7.6 20.1L8.6 22L10.5 24.5L13 26.4L14.9 27.4L16.9 28L20 28.4L23.1 28L25.1 27.4L27.9 25.8L29.5 24.5L30.8 22.9L32.4 20.1L33 18.1Z\" fill=\"#c8692f\" stroke-width=\"0.9\"/>", "tina": "<path d=\"M33.4 15L33.2 12.9L32.4 9.9L30.8 7.1L29.5 5.5L27.9 4.2L25.1 2.6L22.1 1.8L20 1.6L17.9 1.8L14.9 2.6L13 3.6L10.5 5.5L9.2 7.1L7.6 9.9L7 11.9L6.6 15L6.8 17.1L7.6 20.1L8.6 22L10.5 24.5L13 26.4L14.9 27.4L16.9 28L20 28.4L23.1 28L25.1 27.4L27.9 25.8L29.5 24.5L30.8 22.9L32.4 20.1L33 18.1Z\" fill=\"#d9b466\" stroke-width=\"1.2\"/><path d=\"M30.3 15L30.1 13.4L29.5 11.1L28.3 9L27.3 7.7L26 6.7L23.9 5.5L21.6 4.9L20 4.7L18.4 4.9L16.1 5.5L14.6 6.2L12.7 7.7L11.7 9L10.5 11.1L10 12.6L9.7 15L9.9 16.6L10.5 18.9L11.7 21L12.7 22.3L14 23.3L16.1 24.5L17.6 25L20 25.3L22.4 25L23.9 24.5L25.4 23.8L27.3 22.3L28.3 21L29.5 18.9L30 17.4Z\" fill=\"#b7c8dc\" stroke-width=\"0.9\"/>", "cubo": "<path d=\"M33.4 15L33.2 12.9L32.4 9.9L31.4 8L29.5 5.5L27.9 4.2L25.1 2.6L22.1 1.8L20 1.6L17.9 1.8L14.9 2.6L13 3.6L10.5 5.5L9.2 7.1L7.6 9.9L7 11.9L6.6 15L6.8 17.1L7.6 20.1L9.2 22.9L10.5 24.5L12.1 25.8L14.9 27.4L16.9 28L20 28.4L23.1 28L25.1 27.4L27 26.4L29.5 24.5L30.8 22.9L32.4 20.1L33 18.1Z\" fill=\"#ecd49a\" stroke-width=\"0.9\"/>", "lena": "<path d=\"M9.2 11.7L8.9 10.4L8.2 9.4L7.2 8.6L5.9 8.4L4.6 8.6L3.6 9.4L2.8 10.4L2.6 11.7L2.8 13L3.6 14L4.6 14.7L5.9 15L7.2 14.7L8.2 14L8.9 13Z\" fill=\"#ecd49a\" stroke-width=\"0.75\"/><path d=\"M16.3 11.7L16 10.4L15.3 9.4L14.2 8.6L12.9 8.4L11.7 8.6L10.6 9.4L9.9 10.4L9.6 11.7L9.9 13L10.6 14L11.7 14.7L12.9 15L14.2 14.7L15.3 14L16 13Z\" fill=\"#ecd49a\" stroke-width=\"0.75\"/><path d=\"M23.3 11.7L23.1 10.4L22.3 9.4L21.3 8.6L20 8.4L18.7 8.6L17.7 9.4L16.9 10.4L16.7 11.7L16.9 13L17.7 14L18.7 14.7L20 15L21.3 14.7L22.3 14L23.1 13Z\" fill=\"#ecd49a\" stroke-width=\"0.75\"/><path d=\"M30.4 11.7L30.1 10.4L29.4 9.4L28.3 8.6L27.1 8.4L25.8 8.6L24.7 9.4L24 10.4L23.7 11.7L24 13L24.7 14L25.8 14.7L27.1 15L28.3 14.7L29.4 14L30.1 13Z\" fill=\"#ecd49a\" stroke-width=\"0.75\"/><path d=\"M37.4 11.7L37.2 10.4L36.4 9.4L35.4 8.6L34.1 8.4L32.8 8.6L31.8 9.4L31.1 10.4L30.8 11.7L31.1 13L31.8 14L32.8 14.7L34.1 15L35.4 14.7L36.4 14L37.2 13Z\" fill=\"#ecd49a\" stroke-width=\"0.75\"/><path d=\"M9.2 18.3L8.9 17L8.2 16L7.2 15.3L5.9 15L4.6 15.3L3.6 16L2.8 17L2.6 18.3L2.8 19.6L3.6 20.6L4.6 21.4L5.9 21.6L7.2 21.4L8.2 20.6L8.9 19.6Z\" fill=\"#ecd49a\" stroke-width=\"0.75\"/><path d=\"M16.3 18.3L16 17L15.3 16L14.2 15.3L12.9 15L11.7 15.3L10.6 16L9.9 17L9.6 18.3L9.9 19.6L10.6 20.6L11.7 21.4L12.9 21.6L14.2 21.4L15.3 20.6L16 19.6Z\" fill=\"#ecd49a\" stroke-width=\"0.75\"/><path d=\"M23.3 18.3L23.1 17L22.3 16L21.3 15.3L20 15L18.7 15.3L17.7 16L16.9 17L16.7 18.3L16.9 19.6L17.7 20.6L18.7 21.4L20 21.6L21.3 21.4L22.3 20.6L23.1 19.6Z\" fill=\"#ecd49a\" stroke-width=\"0.75\"/><path d=\"M30.4 18.3L30.1 17L29.4 16L28.3 15.3L27.1 15L25.8 15.3L24.7 16L24 17L23.7 18.3L24 19.6L24.7 20.6L25.8 21.4L27.1 21.6L28.3 21.4L29.4 20.6L30.1 19.6Z\" fill=\"#ecd49a\" stroke-width=\"0.75\"/><path d=\"M37.4 18.3L37.2 17L36.4 16L35.4 15.3L34.1 15L32.8 15.3L31.8 16L31.1 17L30.8 18.3L31.1 19.6L31.8 20.6L32.8 21.4L34.1 21.6L35.4 21.4L36.4 20.6L37.2 19.6Z\" fill=\"#ecd49a\" stroke-width=\"0.75\"/>", "fragua": "<path d=\"M28.7 7.4L28.7 22.6L2.6 22.6L2.6 7.4Z\" fill=\"#d9cfc6\" stroke-width=\"1.5\"/><path d=\"M21.1 11.2L21.1 18.8L10.2 18.8L10.2 11.2Z\" fill=\"#c8692f\" stroke-width=\"1.2\"/><path d=\"M37.4 10.6L37.4 19.4L29.8 19.4L29.8 10.6Z\" fill=\"#d9b466\" stroke-width=\"1.2\"/>", "yunque": "<path d=\"M31.7 15L31.6 12.9L30.7 9.9L29.2 7.1L27.8 5.5L26.2 4.2L23.5 2.6L20.4 1.8L18.3 1.6L16.2 1.8L13.2 2.6L11.3 3.6L8.9 5.5L7.5 7.1L6 9.9L5.1 12.9L4.9 15L5.1 17.1L6 20.1L7.5 22.9L8.9 24.5L10.5 25.8L13.2 27.4L15.2 28L18.3 28.4L21.5 28L23.5 27.4L25.3 26.4L27.8 24.5L29.2 22.9L30.7 20.1L31.3 18.1Z\" fill=\"#ecd49a\" stroke-width=\"1.2\"/><path d=\"M28.4 10L28.4 20L3.3 20L3.3 10Z\" fill=\"#a3a4b6\" stroke-width=\"1.2\"/><path d=\"M28.4 15L36.7 15\" fill=\"none\" stroke-width=\"2\"/>", "carbon": "<path d=\"M37.4 15L37.1 12.7L36.1 10.6L34.5 8.6L32.3 6.8L29.7 5.3L26.7 4.3L23.4 3.6L20 3.4L16.6 3.6L13.3 4.3L10.3 5.3L7.7 6.8L5.5 8.6L3.9 10.6L2.9 12.7L2.6 15L2.9 17.3L3.9 19.4L5.5 21.4L7.7 23.2L10.3 24.7L13.3 25.7L16.6 26.4L20 26.6L23.4 26.4L26.7 25.7L29.7 24.7L32.3 23.2L34.5 21.4L36.1 19.4L37.1 17.3Z\" fill=\"#a3a4b6\" stroke-width=\"1.4\"/><path d=\"M17.1 15L16.9 13.9L16.2 12.9L15.3 12.3L14.2 12.1L13.1 12.3L12.1 12.9L11.5 13.9L11.3 15L11.5 16.1L12.1 17.1L13.1 17.7L14.2 17.9L15.3 17.7L16.2 17.1L16.9 16.1Z\" fill=\"#5a5560\" stroke-width=\"0.75\"/><path d=\"M29 12.1L28.8 10.9L28.1 9.8L27 9.1L25.8 8.9L24.6 9.1L23.5 9.8L22.9 10.9L22.6 12.1L22.9 13.3L23.5 14.4L24.6 15L25.8 15.3L27 15L28.1 14.4L28.8 13.3Z\" fill=\"#5a5560\" stroke-width=\"0.75\"/>", "lingotes": "<path d=\"M37.4 5.9L37.4 11.1L2.6 11.1L2.6 5.9Z\" fill=\"#a3a4b6\" stroke-width=\"0.9\"/><path d=\"M37.4 12.4L37.4 17.6L2.6 17.6L2.6 12.4Z\" fill=\"#a3a4b6\" stroke-width=\"0.9\"/><path d=\"M37.4 18.9L37.4 24.1L2.6 24.1L2.6 18.9Z\" fill=\"#a3a4b6\" stroke-width=\"0.9\"/>", "barril": "<path d=\"M33.4 15L33.2 12.9L32.4 9.9L31.4 8L29.5 5.5L27.9 4.2L25.1 2.6L22.1 1.8L20 1.6L16.9 2L14.9 2.6L13 3.6L10.5 5.5L9.2 7.1L7.6 9.9L7 11.9L6.6 15L7 18.1L7.6 20.1L8.6 22L10.5 24.5L13 26.4L14.9 27.4L16.9 28L20 28.4L22.1 28.2L25.1 27.4L27 26.4L29.5 24.5L30.8 22.9L32.4 20.1L33 18.1Z\" fill=\"#ecd49a\" stroke-width=\"1.2\"/><path d=\"M28 15L27.4 11.9L25.7 9.3L23.1 7.6L20 7L16.9 7.6L14.3 9.3L12.6 11.9L12 15L12.6 18.1L14.3 20.7L16.9 22.4L20 23L23.1 22.4L25.7 20.7L27.4 18.1Z\" fill=\"none\" stroke-width=\"0.75\"/>", "tonel": "<path d=\"M29.3 1.6L29.3 28.4L10.7 28.4L10.7 1.6Z\" fill=\"#ecd49a\" stroke-width=\"1.2\"/><path d=\"M10.7 7.8L29.3 7.8\" fill=\"none\" stroke-width=\"0.98\"/><path d=\"M10.7 22.2L29.3 22.2\" fill=\"none\" stroke-width=\"0.98\"/>", "caja": "<path d=\"M34.9 1.6L34.9 28.4L5.1 28.4L5.1 1.6Z\" fill=\"#ecd49a\" stroke-width=\"1.2\"/><path d=\"M5.1 1.6L34.9 28.4\" fill=\"none\" stroke-width=\"0.98\"/><path d=\"M34.9 1.6L5.1 28.4\" fill=\"none\" stroke-width=\"0.98\"/>", "saco": "<path d=\"M31.4 15L31.2 12.4L30.5 9.9L29.5 7.6L28 5.5L26.3 3.9L24.4 2.6L22.2 1.9L20 1.6L17.8 1.9L15.6 2.6L13.7 3.9L12 5.5L10.5 7.6L9.5 9.9L8.8 12.4L8.6 15L8.8 17.6L9.5 20.1L10.5 22.4L12 24.5L13.7 26.1L15.6 27.4L17.8 28.1L20 28.4L22.2 28.1L24.4 27.4L26.3 26.1L28 24.5L29.5 22.4L30.5 20.1L31.2 17.6Z\" fill=\"#e3cf7c\" stroke-width=\"1\"/><path d=\"M15.4 8.5L24.6 8.5\" fill=\"none\" stroke-width=\"0.98\"/>", "heno": "<path d=\"M33.4 1.6L6.6 1.6L5.1 1.9L4.1 2.5L2.9 4.1L2.6 5.6L2.6 24.4L2.9 25.9L3.5 26.9L4.7 27.9L6.6 28.4L33.4 28.4L34.9 28.1L35.9 27.5L36.9 26.3L37.4 24.8L37.4 5.2L36.9 3.7L35.9 2.5L34.9 1.9Z\" fill=\"#e3cf7c\" stroke-width=\"1.4\"/><path d=\"M11.3 11L20 15\" fill=\"none\" stroke-width=\"0.98\"/><path d=\"M20 19.8L28.7 16.3\" fill=\"none\" stroke-width=\"0.98\"/>", "pesebre": "<path d=\"M25.1 2L25.1 6.1L14.9 6.1L14.9 2Z\" fill=\"#e3cf7c\" stroke-width=\"0.9\"/><path d=\"M14.4 1.6L14.4 28.4\" fill=\"none\" stroke-width=\"1.7\"/><path d=\"M25.6 1.6L25.6 28.4\" fill=\"none\" stroke-width=\"1.7\"/><path d=\"M22.8 18.1L22.5 15.1L21.6 12.7L20.4 11.5L19.4 11.6L18.6 12.4L17.9 13.8L17.4 16.1L17.2 18.1L17.4 20.7L17.9 22.5L18.6 23.8L19.4 24.6L20 24.8L20.6 24.6L21.8 23.2L22.5 21.2Z\" fill=\"#d9b466\" stroke-width=\"0.9\"/><path d=\"M21.3 10.5L20.8 7.8L20.4 7.1L19.7 7L19 8.3L18.7 10.5L19 12.8L19.7 14L20.4 14L20.8 13.3Z\" fill=\"#d9b466\" stroke-width=\"0.9\"/><path d=\"M21.2 7L20.6 5.2L20.1 4.8L19.6 5L19 5.8L18.8 7L19 8.2L19.6 8.9L20.1 9.1L20.6 8.7Z\" fill=\"#d9b466\" stroke-width=\"0.9\"/><path d=\"M20 24.4L20.5 27.5\" fill=\"none\" stroke-width=\"1.5\"/>", "monturas": "<path d=\"M2.6 15L37.4 15\" fill=\"none\" stroke-width=\"1.8\"/><path d=\"M12.6 15L12.2 12.7L11.5 11.3L10.4 10.3L8.7 9.8L7 10.3L5.9 11.3L5 13.3L4.8 15L5 16.7L5.9 18.7L7.4 19.9L8.7 20.2L10.4 19.7L11.5 18.7L12.2 17.3Z\" fill=\"#d9b466\" stroke-width=\"1\"/><path d=\"M24.8 15L24.4 12.7L23.6 11.3L22.6 10.3L20.9 9.8L19.2 10.3L18.1 11.3L17.2 13.3L17 15L17.3 17.3L18.1 18.7L19.6 19.9L20.9 20.2L22.2 19.9L23.6 18.7L24.6 16.7Z\" fill=\"#d9b466\" stroke-width=\"1\"/>", "carro": "<path d=\"M25.4 1.6L25.4 18.8L14.6 18.8L14.6 1.6Z\" fill=\"#ecd49a\" stroke-width=\"1.5\"/><path d=\"M14.6 5.9L25.4 5.9\" fill=\"none\" stroke-width=\"0.98\"/><path d=\"M14.6 10.2L25.4 10.2\" fill=\"none\" stroke-width=\"0.98\"/><path d=\"M14.6 14.5L25.4 14.5\" fill=\"none\" stroke-width=\"0.98\"/><path d=\"M14.4 11.8L14.4 17.7L13 17.7L13 11.8Z\" fill=\"#d9b466\" stroke-width=\"1.2\"/><path d=\"M27 11.8L27 17.7L25.6 17.7L25.6 11.8Z\" fill=\"#d9b466\" stroke-width=\"1.2\"/><path d=\"M14.4 2.7L14.4 8L13 8L13 2.7Z\" fill=\"#d9b466\" stroke-width=\"1.2\"/><path d=\"M27 2.7L27 8L25.6 8L25.6 2.7Z\" fill=\"#d9b466\" stroke-width=\"1.2\"/><path d=\"M18.4 18.8L18.4 28.4\" fill=\"none\" stroke-width=\"1.7\"/><path d=\"M21.6 18.8L21.6 28.4\" fill=\"none\" stroke-width=\"1.7\"/>", "argollas": "<path d=\"M10.2 8.2L9.9 6.7L9.1 5.5L7.9 4.7L6.4 4.4L4.9 4.7L3.7 5.5L2.9 6.7L2.6 8.2L2.9 9.7L3.7 10.9L4.9 11.7L6.4 12L7.9 11.7L9.1 10.9L9.9 9.7Z\" fill=\"none\" stroke-width=\"1.5\"/><path d=\"M6.4 12L9.7 25.6\" fill=\"none\" stroke-width=\"1.5\"/><path d=\"M37.4 8.2L37.1 6.7L36.3 5.5L35.1 4.7L33.6 4.4L32.1 4.7L30.9 5.5L30.1 6.7L29.8 8.2L30.1 9.7L30.9 10.9L32.1 11.7L33.6 12L35.1 11.7L36.3 10.9L37.1 9.7Z\" fill=\"none\" stroke-width=\"1.5\"/><path d=\"M33.6 12L36.9 25.6\" fill=\"none\" stroke-width=\"1.5\"/>", "cepo": "<path d=\"M37.4 4.7L37.4 11.2L2.6 11.2L2.6 4.7Z\" fill=\"#d9b466\" stroke-width=\"1.4\"/><path d=\"M13.5 7.9L13.3 7.1L12.8 6.4L12.1 5.9L11.3 5.8L10.5 5.9L9.8 6.4L9.3 7.1L9.1 7.9L9.3 8.8L9.8 9.5L10.5 9.9L11.3 10.1L12.1 9.9L12.8 9.5L13.3 8.8Z\" fill=\"#262040\" stroke-width=\"0.7\"/><path d=\"M22.2 7.9L22 7.1L21.5 6.4L20.8 5.9L20 5.8L19.2 5.9L18.5 6.4L18 7.1L17.8 7.9L18 8.8L18.5 9.5L19.2 9.9L20 10.1L20.8 9.9L21.5 9.5L22 8.8Z\" fill=\"#262040\" stroke-width=\"0.7\"/><path d=\"M30.9 7.9L30.7 7.1L30.2 6.4L29.5 5.9L28.7 5.8L27.9 5.9L27.2 6.4L26.7 7.1L26.5 7.9L26.7 8.8L27.2 9.5L27.9 9.9L28.7 10.1L29.5 9.9L30.2 9.5L30.7 8.8Z\" fill=\"#262040\" stroke-width=\"0.7\"/><path d=\"M33.1 17.7L33.1 25.3L6.9 25.3L6.9 17.7Z\" fill=\"#ecd49a\" stroke-width=\"1.2\"/>", "torno": "<path d=\"M36.7 13.5L36.7 16.5L3.3 16.5L3.3 13.5Z\" fill=\"#d9b466\" stroke-width=\"1.2\"/><path d=\"M12.1 15L11.8 13.4L10.9 12.1L9.6 11.2L8 10.9L6.4 11.2L5.1 12.1L4.2 13.4L3.9 15L4.2 16.6L5.1 17.9L6.4 18.8L8 19.1L9.6 18.8L10.9 17.9L11.8 16.6Z\" fill=\"#ffffff\" stroke-width=\"1.2\"/><path d=\"M2.6 15L13.4 15\" fill=\"none\" stroke-width=\"1.5\"/><path d=\"M36.1 15L35.8 13.4L34.9 12.1L33.6 11.2L32 10.9L30.4 11.2L29.1 12.1L28.2 13.4L27.9 15L28.2 16.6L29.1 17.9L30.4 18.8L32 19.1L33.6 18.8L34.9 17.9L35.8 16.6Z\" fill=\"#ffffff\" stroke-width=\"1.2\"/><path d=\"M26.6 15L37.4 15\" fill=\"none\" stroke-width=\"1.5\"/>", "espringal": "<path d=\"M24.7 1.6L24.7 23.7L15.3 23.7L15.3 1.6Z\" fill=\"#d9b466\" stroke-width=\"1.4\"/><path d=\"M6.6 19.7L20 22.1L33.4 19.7\" fill=\"none\" stroke-width=\"2\"/><path d=\"M6.6 19.7L20 7.9L33.4 19.7\" fill=\"none\" stroke-width=\"0.98\"/><path d=\"M20 3.2L20 28.4\" fill=\"none\" stroke-width=\"1.7\"/>"};/*FIN*/
const OBRA = {muro: _('Muro', 'Wall'), puerta: _('Puerta', 'Door'), ventana: _('Ventana', 'Window'), aspillera: _('Aspillera', 'Arrow slit'), reja: _('Reja o rastrillo', 'Bars or portcullis'), escalera: _('Escalera', 'Stairs'), caracol: _('Escalera de caracol', 'Spiral stair'),
  tejado: _('Tejado', 'Roof'), torre: _('Torre', 'Tower'), numero: _('Parte con ficha: tócala', 'Part with a card: tap it')};
let leyendaVer = false;
function leyenda() {
  const c = $('.leyenda'), t = actual?.t, hay = t === 'f' || t === 'e'; $('#refs').hidden = !hay; $('#refs').setAttribute('aria-expanded', hay && leyendaVer); c.hidden = !(hay && leyendaVer); if (c.hidden) return;
  const alto = t === 'f' && L.piso === 'techos', mm = new Set(alto ? [] : nivelDe(L).salas.flatMap(s => Object.keys(s.muebles || {})));
  const obra = alto ? ['tejado', 'torre', 'numero'] : ['muro', 'puerta', L.fort === 'ciudadela' ? 'aspillera' : 'ventana', 'reja', 'escalera', 'caracol'];
  const ul = xs => `<ul>${xs.map(([k, n]) => `<li><svg viewBox="0 0 40 30" width="40" height="30" fill="none" stroke="#262040" stroke-linejoin="round" aria-hidden="true">${SIMBOLOS[k]}</svg>${esc(n[0].toUpperCase() + n.slice(1))}</li>`).join('')}</ul>`;
  const muebles = Object.keys(SIMBOLOS).filter(k => mm.has(k)).map(k => [k, MUEBLES[k][0]]);
  c.querySelector('div').innerHTML = ul(obra.map(k => [k, OBRA[k]])) + (muebles.length ? `<h3>${_('En este piso', 'On this floor')}</h3>` + ul(muebles) : '');
}
const verLeyenda = si => { leyendaVer = si; leyenda(); if (MARCO) avisa(si ? 'refs' : 'sin-refs'); $(si ? '.leyenda button' : '#refs').focus({preventScroll: true}); };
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
  else if (!L.ed) h = `<h1 tabindex="-1">${esc(L.f.nombre)}</h1><p class="sub">${esc(L.f.lema)}. ${esc(L.f.donde)}.</p><p>${esc(L.f.resumen)}</p>${MARCO === 'articulo' ? '' : `<p><a href="${W.wiki}${encodeURI(L.f.wiki)}">${esc(L.f.articulo || _('Leer el artículo de la Ciudadela', 'Read the article on the Citadel'))}</a></p>`}<ul class="cifras">${L.f.cifras.map(([a, b]) => `<li><b>${esc(a)}</b>${esc(b)}</li>`).join('')}</ul><p class="recon">${_('Cifras reconstruidas: no están documentadas.', 'Reconstructed figures: they are not documented.')}</p>${temas(L)}<h2>${esc(L.f.partes || _('Los edificios', 'The buildings'))}</h2><ul class="lista">${Object.entries(L.f.edificios).sort((a, b) => a[1].num - b[1].num).map(([k, e]) => fila(irA(L, k), e.n, e.que, '', e.num)).join('')}</ul>${sabido(L.f.sabido)}<h2>${_('Lo que pasó aquí', 'What happened here')}</h2><table class="tabla hist">${L.f.historia.map(([a, t]) => `<tr><th scope="row"><b>${esc(a)}</b><br>${esc(t)}</th></tr>`).join('')}</table><p class="aviso">${esc(L.f.aviso)}</p><p class="legal" lang="en">${W.legal}</p>`;
  else if (!L.sala) { const e = L.e, ns = e.planos ? [...e.planos.niveles].reverse() : [];
    h = `<h1 tabindex="-1">${esc(e.n)}</h1><p class="sub">${esc(e.que)}</p><p class="recon">${e.recon ? esc(e.recon) : _('Edificio, medidas y salas: reconstrucción, sin documentar.', 'Building, measurements and rooms: a reconstruction, not documented.')}</p><p>${esc(e.texto)}</p>${e.guarda ? `<dl><div><dt>${_('Qué hay', 'What is here')}</dt><dd>${esc(lista(e.guarda))}</dd></div></dl>` : ''}${ns.filter(n => n.salas.length).map(n => `<h2>${esc(e.niveles[n.id].n)}</h2><ul class="lista">${n.salas.filter(s => ficha(L, n.id, s.id)).map(s => fila(dir(L, L.ed, n.id, s.id), ficha(L, n.id, s.id).n, '', ficha(L, n.id, s.id).punto ? '' : area(s.m2))).join('')}</ul>`).join('')}${sabido(e.sabido)}`; }
  else { const s = L.e.salas[L.sala], z = nivelDe(L).salas.find(x => x.id === L.sala), o = orden(L), i = o.findIndex(([n, k]) => n === L.piso && k === L.sala);
    const mm = Object.entries(z.muebles || {}).filter(([k]) => MUEBLES[k]).map(([k, n]) => `${n} ${MUEBLES[k][n > 1 ? 1 : 0]}`), v = [o[i - 1], o[i + 1]];
    h = `<h1 tabindex="-1">${esc(s.n)}</h1><p class="sub">${esc(L.e.niveles[L.piso].n.replace(/^[A-D]\. /, ''))}${L.e.niveles[L.piso].cota === null ? '.' : `, ${L.e.niveles[L.piso].cota ? _('a ', 'at ') + altura(L.e.niveles[L.piso].cota) : _('a nivel del patio', 'at courtyard level')}${EN && L.e.niveles[L.piso].cota ? '' : '.'}`} ${s.punto ? '' : area(z.m2)}</p><p class="recon">${s.recon ? esc(s.recon) : _('Uso, gente, objetos y medidas: reconstrucción, sin documentar.', 'Use, people, objects and measurements: a reconstruction, not documented.')}</p><dl><div><dt>${_('Para qué se usa', 'What it is for')}</dt><dd>${esc(s.uso)}</dd></div><div><dt>${_('Quiénes', 'Who')}</dt><dd>${esc(s.quienes)}</dd></div>${s.guarda ? `<div><dt>${_('Qué guarda', 'What it holds')}</dt><dd><ul>${s.guarda.map(g => `<li>${esc(g)}</li>`).join('')}</ul></dd></div>` : ''}${mm.length ? `<div><dt>${_('Qué se ve en el plano', 'What the plan shows')}</dt><dd>${esc(lista(mm))}.</dd></div>` : ''}</dl>${sabido(s.sabido)}${gente(L.f, s.pnj)}${s.temas ? `<h2>${_('Seguir por tema', 'Follow a theme')}</h2><div class="temas">${s.temas.map(t => `<a class="btn" href="${dir(L, 'tema', t)}">${esc(L.f.temas[t].nombre)}</a>`).join('')}</div>` : ''}<nav class="sigue" aria-label="${_('Salas vecinas', 'Neighboring rooms')}">${v.map((x, j) => x ? `<a href="${dir(L, L.ed, ...x)}"><small>${j ? _('Siguiente', 'Next') : _('Anterior', 'Previous')}</small>${esc(ficha(L, ...x).n)}</a>` : '<span></span>').join('')}</nav>`; }
  panel.innerHTML = h; panel.scrollTop = 0; if (MARCO) for (const a of panel.querySelectorAll('a[href]:not([href^="#"]):not([target])')) a.target = '_top';
}
const ficha = (L, n, s) => { const f = L.e.salas[s]; return f && f.nivel === n ? f : null; };
function migas() {
  const p = [[W.reino.n, MARCO ? '#salir-reino' : '#/']]; if (L.ciudad) p.push([W.ciudades[L.ciudad].n, MARCO ? '#salir' : `#/${L.ciudad}`]); if (L.fort) p.push([L.f.nombre, base(L)]);
  if (L.tema) p.push([L.f.temas[L.tema].nombre]); if (L.ed) p.push([L.e.n, dir(L, L.ed)]); if (L.sala) p.push([L.e.salas[L.sala].n]);
  $('.miga ol').innerHTML = p.map(([t, h], i) => `<li>${i < p.length - 1 ? `<a href="${h}">${esc(t)}</a>` : `<span aria-current="page">${esc(t)}</span>`}</li>`).join('');
  const m = $('.miga'); m.scrollLeft = m.scrollWidth; document.title = p.at(-1)[0] + _(' · Un paseo por Cormyr', ' · A Walk Through Cormyr');
}

/* ---------- ir ---------- */
function ir(primera) {
  const antes = L; L = lugar(); if (MARCO && !L.fort) { history.replaceState(null, '', W.inicio); L = lugar(); } corrige(); if (MARCO) avisa('ruta', decodeURIComponent(location.hash)); if (L.tema) tema = L.tema; else if (!L.ed) tema = null;
  const E = escena(claveDe(L), L), cambia = E !== actual;
  pone_pisos(E); sella();
  const quieroSala = L.sala || (E.t === 'f' && L.ed);
  let c = null;
  meta = () => { const quieroSala = L.sala || (E.t === 'f' && L.ed);      // la sala pudo desaparecer al apagar el modo DM
  if (quieroSala) { let c; const s = nivelDe(L).salas.find(s => s.id === quieroSala), [a, b, x, y] = s.caja, m = Math.max(s.vista ? (s.vista - Math.max(x - a, y - b)) / 2 : 3, (x - a) * .22, (y - b) * .22); c = encuadre(E, [a - m, b - m, x + m, y + m], .02); c.z = Math.min(c.z, maximo(E)); return c; }
  return encuadre(E, E.t === 'c' ? W.ciudades[L.ciudad].foco : nivelDe(L)?.foco || E.caja, E.t === 'r' || E.t === 'c' ? -.0 : .03);
  };
  c = meta(); if (!(quieroSala || cambia || antes.sala || (antes.ed || '') !== (L.ed || '') || String(nivelDe(L)?.foco || '') !== String(antes.f && nivelDe(antes)?.foco || ''))) c = null;
  E.el.classList.toggle('recien', cambia);      // al entrar, el piso ya está puesto; el fundido es solo entre pisos
  if (cambia) { capaM.innerHTML = ''; puestas = []; pasar(E, c); } else if (c) volar(c);
  if (fantasma && E.t === 'e') { const i = L.e.planos.niveles.findIndex(n => n.id === L.piso); if (i > 0) piso(E, L.e.planos.niveles[i - 1].svg); }
  arma(); marcas(!cambia && !c || quieto() || !!primera); migas(); hoja();
  if (!primera) { $('h1', panel).focus({preventScroll: true}); }
  if (E.t === 'e') setTimeout(() => L.e?.planos?.niveles.forEach(n => piso(E, n.svg, n.caja)), 900);   // el resto de los pisos, con calma
}
addEventListener('hashchange', () => ir());
// al volver desde el plano de la ciudad: otra vez el edificio entero
if (MARCO) addEventListener('message', e => { if (e.origin !== location.origin || e.data?.fortaleza !== 'encuadra' || !actual) return; freno = performance.now() + 500; tapa = freno + 700; if (DM) rompe(false); corta(); if (location.hash !== W.inicio) ve(W.inicio); cam = meta(); pon(actual, cam); marcas(true); regla(); });
addEventListener('resize', () => { if (!actual) return; viva++; dejaSolo(actual); cam = meta(); pon(actual, cam); marcas(true); regla(); });

/* ---------- mano, rueda y teclado ---------- */
const dedos = new Map(); let movido = false, d0 = 0;
const corta = () => { if (actual) { viva++; dejaSolo(actual); cam.a = 0; } };
// al alejarse más allá del encuadre se vuelve al nivel de arriba: de la sala al piso, del edificio a la fortaleza, a la ciudad y al reino
let freno = 0, tapa = 0;
function sale(z) {
  const E = actual, todo = encuadre(E, E.hojas && nivelDe(L)?.foco || E.caja, 0).z, dentro = L.sala || (E.t === 'f' && L.ed);
  if (z > (dentro ? Math.min(todo * .95, meta().z * .85) : todo * .72) || E.t === 'r') return false;
  const a = L.sala ? dir(L, L.ed, L.piso) : L.ed ? (tema ? dir(L, 'tema', tema) : base(L)) : L.fort ? (MARCO ? '#salir' : `#/${L.ciudad}`) : '#/';
  freno = performance.now() + 900; tapa = freno + 900; ve(a); return true;
}
function zoom(k, px, py) { if (performance.now() < freno) return true; if (k < 1 && sale(cam.z * k)) return true; const E = actual, [vw, vh] = vista(), z = Math.min(maximo(E), Math.max(minimo(E), cam.z * k)); px ??= vw / 2; py ??= vh / 2;
  cam = {...cam, x: cam.x + (px - vw / 2) * (1 / cam.z - 1 / z), y: cam.y + (py - vh / 2) * (1 / cam.z - 1 / z), z}; tope(); }
function tope() { const E = actual, [a, b, c, d] = E.caja; cam.x = Math.min(c, Math.max(a, cam.x)); cam.y = Math.min(d, Math.max(b, cam.y)); pon(E, cam); marcas(true); regla(); }
mesa.addEventListener('pointerdown', e => { if (e.target.closest('.corte,.lado,.abajo,.leyenda,.lacre')) return; if (!dedos.size) { corta(); movido = false; d0 = 0; } dedos.set(e.pointerId, [e.clientX, e.clientY]); });
addEventListener('pointermove', e => { const p = dedos.get(e.pointerId); if (!p) return; const n = [e.clientX, e.clientY];
  if (dedos.size === 1) { d0 += Math.hypot(n[0] - p[0], n[1] - p[1]); if (d0 > 6) { movido = true; mesa.classList.add('arrastra'); } if (movido) { cam.x -= (n[0] - p[0]) / cam.z; cam.y -= (n[1] - p[1]) / cam.z; tope(); } }
  else { movido = true; const o = [...dedos].find(([k]) => k !== e.pointerId)[1], r = mesa.getBoundingClientRect(); if (zoom(Math.hypot(n[0] - o[0], n[1] - o[1]) / Math.max(1, Math.hypot(p[0] - o[0], p[1] - o[1])), (n[0] + o[0]) / 2 - r.left, (n[1] + o[1]) / 2 - r.top)) { dedos.clear(); return; } cam.x -= (n[0] - p[0]) / 2 / cam.z; cam.y -= (n[1] - p[1]) / 2 / cam.z; tope(); }
  dedos.set(e.pointerId, n); });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { dedos.delete(e.pointerId); if (!dedos.size) mesa.classList.remove('arrastra'); });
mesa.addEventListener('click', e => { if (movido && !e.target.closest('.corte,.lado,.abajo,.leyenda,.lacre')) { e.preventDefault(); e.stopPropagation(); } }, true);
mesa.addEventListener('dragstart', e => e.preventDefault());
mesa.addEventListener('wheel', e => { if (e.target.closest('.leyenda') || rueda(e.target.closest('.corte'))) return; e.preventDefault(); const ya = performance.now(); if (ya < freno) { if (freno < tapa) freno = Math.min(tapa, Math.max(freno, ya + 160)); return; } corta(); const r = mesa.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0016)), e.clientX - r.left, e.clientY - r.top); }, {passive: false});
const cerca = k => { if (performance.now() < freno) return; corta(); const a = cam; if (zoom(k)) return; const b = cam; cam = a; volar(b, 200); };
$('#mas').onclick = () => cerca(1.6); $('#menos').onclick = () => cerca(1 / 1.6);
$('#todo').onclick = () => { corta(); volar(encuadre(actual, actual.t === 'c' ? W.ciudades[L.ciudad].foco : nivelDe(L)?.foco || actual.caja, .03)); };
$('#refs').onclick = () => verLeyenda(!leyendaVer); $('.leyenda button').onclick = () => verLeyenda(false);
$('.activo').onclick = () => { tema = null; arma(); marcas(true); };
$('.fantasma').onclick = () => { fantasma = !fantasma; const i = L.e.planos.niveles.findIndex(n => n.id === L.piso); if (i > 0) piso(actual, L.e.planos.niveles[i - 1].svg); arma(); marcas(true); };
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape' && leyendaVer && !$('.leyenda').hidden) return verLeyenda(false);
  if (e.key === 'Escape' && MARCO === 'articulo' && !L.ed && !L.tema) return avisa('escape');
  if (e.key === 'Escape' && L.ciudad) { const a = [...document.querySelectorAll('.miga a')].at(-1); if (a) ve(a.getAttribute('href')); else if (MARCO) avisa('salir'); }
  if (actual.t === 'e' && (e.key === 'PageUp' || e.key === 'PageDown') && !e.target.closest('.panel')) { e.preventDefault(); const ns = L.e.planos.niveles, i = ns.findIndex(n => n.id === L.piso) + (e.key === 'PageUp' ? 1 : -1); if (ns[i]) ve(dir(L, L.ed, ns[i].id)); }
  if (e.key === '+') cerca(1.6); if (e.key === '-') cerca(1 / 1.6); });
const pinta = () => { const o = document.documentElement.dataset.theme === 'dark'; $('#bTema').textContent = o ? _('Claro', 'Light') : _('Oscuro', 'Dark'); $('#bTema').setAttribute('aria-label', o ? _('Pasar al tema claro', 'Switch to the light theme') : _('Pasar al tema oscuro', 'Switch to the dark theme')); };
$('#bTema').onclick = () => { const n = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = n; try { localStorage.tema = n === 'dark' ? 'oscuro' : 'claro'; } catch {} pinta(); };
if (!location.hash && W.inicio) history.replaceState(null, '', W.inicio);
pinta(); ir(true);
})();
