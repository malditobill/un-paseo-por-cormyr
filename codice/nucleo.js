// Núcleo del sitio: datos, rutas por hash, transiciones, vistas previas, notas, búsqueda y mapa.
// Los artículos son páginas propias (scripts/web/codice_sitio.py); acá están los datos comunes y la navegación.
window.C = (() => {
  const D = {}
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
  const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const SEC_ES = { 'geografía': 'Geografía', 'casas-nobles': 'Casas nobles', 'personajes': 'Personajes', 'organizaciones': 'Organizaciones', 'religión': 'Religión', 'historia': 'Historia', 'criaturas-y-objetos': 'Criaturas y objetos', 'el-reino': 'El reino', 'para-el-dm': 'Para el DM' }
  const SEC_EN = { 'geography': 'Geography', 'noble-houses': 'Noble houses', 'characters': 'Characters', 'organizations': 'Organizations', 'religion': 'Religion', 'history': 'History', 'creatures-and-items': 'Creatures and items', 'the-realm': 'The realm', 'how-to-read-this-chronicle': 'About', 'map-of-the-realm': 'About', 'ogl-license': 'About', 'sources': 'About' }
  const SEC = {}, SLUG = {}, SLUG_ES = {}
  const PK = { es: { nota: 'Nota', falta: 'Se abre en el sitio, en otra pestaña.', solo: 'Se abre en el sitio, en otra pestaña ↗' }, en: { nota: 'Note', falta: 'Opens on the site, in a new tab.', solo: 'Opens on the site, in a new tab ↗' } }
  const W0 = {}

  const yo = document.currentScript.src, BASE = yo.replace(/nucleo\.js.*$/, ''), V = (yo.match(/\?v=([\w-]+)/) || [])[1] || '', RAIZ = BASE.replace(/codice\/$/, '')
  const cache = {}
  const getJ = (f) => cache[f] || (cache[f] = fetch(BASE + f + '?v=' + V).then((r) => { if (!r.ok) throw new Error(f); return r.json() }))
  let listo = null
  const load = (lang = 'es') => listo || (listo = (async () => {
    const en = lang === 'en' ? '_en' : ''
    const [c, w, p] = await Promise.all(['codice' + en + '.json', 'world' + en + '.json', 'portada' + en + '.json'].map(getJ))
    Object.assign(SEC, en ? SEC_EN : SEC_ES)
    const titles = [], peek = {}
    c.forEach((cap, i) => { let k = 0; for (const [sec, arts] of cap.s) for (const [t, s, r] of arts) { k++; titles.push({ t, s, n: norm(t), sec: cap.t }); peek[s] = { t, s: r, k: sec ? sec.split(' · ').pop() : cap.t } } if (w.cats[i]) w.cats[i].n = k })
    titles.sort((a, b) => a.n < b.n ? -1 : 1)
    for (const q of w.places) if (q.u && !peek[q.u]) peek[q.u] = { t: q.n, s: q.r, k: '' }
    return Object.assign(D, { lang, articles: {}, peek, world: w, portada: p, titles })
  })())

  // ---- rutas: #suzail, #caladnei … (solo #nombre, como pide el visor)
  let onRoute = () => {}, idx = 0, alto = 0
  const sitio = (s) => RAIZ + (document.documentElement.lang === 'en' ? 'en/' : '') + s.split('/').map(encodeURIComponent).join('/')
  const estado = (h) => { try { history.replaceState({ i: idx }, '', h) } catch {} } // cambia la dirección sin sumar un paso atrás
  const alturas = {}
  function route() { return onRoute(decodeURIComponent(location.hash.slice(1)) || 'inicio') }
  function start(fn) {
    onRoute = fn
    try { history.scrollRestoration = 'manual' } catch {}
    idx = history.state?.i ?? 0; estado(location.hash || '#inicio')
    addEventListener('scroll', () => { alturas[idx] = scrollY }, { passive: true })
    addEventListener('hashchange', () => {
      const i = history.state?.i, atras = i != null && i < idx
      if (i == null) { idx++; estado(location.hash); alto = 0 } else { idx = i; alto = alturas[i] || 0 } // al volver, el lector sigue donde estaba
      transition(route, atras ? 'atr' : 'ade')
    })
    route()
  }
  let actual = null
  // elementos compartidos entre vistas: la tarjeta tocada se convierte en el artículo
  const sinNombres = () => document.querySelectorAll('[data-vtn]').forEach((e) => { e.style.viewTransitionName = ''; e.removeAttribute('data-vtn') })
  function nombrar(caja) {
    sinNombres(); if (!caja) return
    for (const [q, n] of [['h2,h3,b', 'titulo'], ['.lienzo,.mapita', 'lugar']]) { const e = caja.querySelector(q); if (e) { e.style.viewTransitionName = n; e.dataset.vtn = '' } }
  }
  function transition(fn, type) {
    if (!document.startViewTransition || calm.matches || document.hidden) { fn(); return }
    if (type) document.documentElement.dataset.vt = type
    let hecho = false; const una = () => { if (!hecho) { hecho = true; return fn() } }
    const vt = document.startViewTransition(una)
    setTimeout(() => { if (!hecho) { vt.skipTransition(); una() } }, 400) // si el navegador no llega a animar, la vista cambia igual
    actual = vt; vt.ready.catch(() => {})
    vt.finished.catch(() => {}).finally(() => { if (actual === vt) { delete document.documentElement.dataset.vt; sinNombres() } })
  }
  const go = (id) => { if (decodeURIComponent(location.hash.slice(1)) === id) { alto = 0; route() } else location.hash = id }

  // ---- vista previa flotante (enlaces internos y notas al pie)
  const tip = document.createElement('div')
  tip.className = 'peek'; tip.setAttribute('role', 'tooltip'); tip.hidden = true
  let tipFor = null
  function show(el, html) {
    if (!html) return hide()
    tip.innerHTML = html; tip.hidden = false; tipFor = el
    const r = el.getBoundingClientRect(), w = Math.min(340, innerWidth - 24)
    tip.style.width = w + 'px'
    let x = Math.max(12, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 12))
    const below = r.bottom + 10 + tip.offsetHeight < innerHeight
    tip.style.left = x + 'px'
    tip.style.top = (below ? r.bottom + 10 : r.top - tip.offsetHeight - 10) + 'px'
    tip.dataset.side = below ? 'b' : 't'
  }
  const hide = () => { tip.hidden = true; tipFor = null }
  // qué mide cada valoración (resumen de «Cómo se valoran los locales»)
  const VAL = {
    es: { calidad: ['Lo que el local da por lo que es, sin mirar cuánto cuesta.', 'pulgas, caldo aguado o una hoja que se quiebra al primer golpe', 'lo mejor del reino, digno de la mesa de un noble'],
      fama: ['Cuánto se conoce el lugar y quién lo frecuenta.', 'lo conocen apenas los vecinos de la calle', 'su nombre corre de Suzail a Arabel y hay que reservar con días de anticipación'],
      discrecion: ['Qué tan bien guarda los secretos de quien entra.', 'lo que se dice en la mesa se repite en el mercado a la mañana siguiente', 'lo que pasa adentro no sale nunca'],
      precio: ['Cuánto cuesta.', 'precios de barrio pobre, pagados en cobre', 'tarifas para nobles y mercaderes ricos, en oro y sin regatear'],
      peligro: ['Qué tan probable es salir robado, estafado, golpeado o emboscado.', 'un lugar seguro, donde la guardia pasa seguido', 'un lugar mortal, que conviene evitar'],
      de: 'de', est: 'Medida de oídas: se juzga por lo que se cuenta del local.' },
    en: { calidad: ['What the place gives for what it is, whatever the cost.', 'fleas, watery broth, or a blade that snaps at the first blow', "the best in the realm, worthy of a noble's table"],
      fama: ['How well known the place is and who frequents it.', 'only the neighbors on the street know it', 'its name runs from Suzail to Arabel, and one must ask days ahead to get a place'],
      discrecion: ['How well the place keeps the secrets of those who enter.', 'whatever is said at the table is repeated in the market the next morning', 'what happens inside never leaves'],
      precio: ['What it costs.', 'poor-quarter prices, paid in copper', 'rates for nobles and rich merchants, in gold and without haggling'],
      peligro: ['How likely one is to be robbed, cheated, beaten, or ambushed.', 'a safe place, where the watch passes often', 'a deadly place, best avoided'],
      de: 'of', est: 'A measure by hearsay: judged by what is told of the place.' }
  }
  function valHTML(el) {
    const V = VAL[document.documentElement.lang] || VAL.es, ic = [...el.querySelectorAll('.vi')], k = ic.length && [...ic[0].classList].find((c) => c.startsWith('vi-')).slice(3), v = V[k]
    if (!v) return ''
    const n = ic.filter((i) => !i.classList.contains('off')).length, i1 = `<i class="vi vi-${k}"></i>`
    return `<b class="peek-t">${esc(el.querySelector('.val-n').textContent)} · ${n} ${V.de} 5</b><div class="peek-ic">${ic.map((i) => i.outerHTML).join('')}</div><p>${v[0]}</p><p class="peek-v"><span>1 ${i1}</span><span>${v[1]}</span><span>5 ${i1}</span><span>${v[2]}</span></p>${el.querySelector('.val-est') ? `<p class="peek-x">◦ ${V.est}</p>` : ''}`
  }
  function peekHTML(el, art) {
    if (el.matches('.val')) return valHTML(el)
    const L = PK[document.documentElement.lang] || PK.es
    if (el.matches('.fnr')) {
      const li = document.querySelector(`.marg li[data-n="${el.dataset.fn}"]`), n = li ? li.querySelector('div').innerHTML : ''
      return `<b class="peek-k">${L.nota} ${esc(el.dataset.fn)}</b><div>${n || ''}</div>`
    }
    const p = D.peek && D.peek[el.dataset.peek || el.dataset.slug]
    return p ? `<b class="peek-k">${esc(p.k)}</b><b class="peek-t">${esc(p.t)}</b><p>${esc(p.s)}</p>` : ''
  }
  const strip = (h) => String(h || '').replace(/<sup>.*?<\/sup>/g, '').replace(/<span class="tt-caja">.*?<\/span><\/span>/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
  function bindPeeks(root) {
    if (!tip.isConnected) document.body.append(tip)
    const sel = '[data-peek],.texto a[data-slug],.marg a[data-slug],.fnr,.val'
    root.querySelectorAll('.val').forEach((v) => { v.setAttribute('aria-label', v.title); v.removeAttribute('title'); v.tabIndex = 0; v.setAttribute('role', 'img') })
    root.addEventListener('pointerover', (e) => { const el = e.target.closest(sel); if (el && !el.hasAttribute('data-direct') && e.pointerType === 'mouse' && el !== tipFor) show(el, peekHTML(el)) })
    root.addEventListener('pointerout', (e) => { const el = e.target.closest(sel); if (el && e.pointerType === 'mouse' && !el.contains(e.relatedTarget)) hide() })
    root.addEventListener('focusin', (e) => { const el = e.target.closest(sel); if (el && !el.hasAttribute('data-direct')) show(el, peekHTML(el)) })
    root.addEventListener('focusout', hide)
    root.addEventListener('click', (e) => {
      const el = e.target.closest(sel); if (!el) return
      // con mouse o teclado el enlace se sigue; con el dedo, dentro del texto, el primer toque muestra el resumen y el segundo abre
      if (el.matches('.val')) { if (e.pointerType === 'touch') show(el, peekHTML(el)); return }
      if (!el.matches('.fnr') && (e.pointerType !== 'touch' || tipFor === el || !el.closest('.texto p,.texto li') || !peekHTML(el))) { hide(); return }
      e.preventDefault()
      if (tipFor === el) hide(); else show(el, peekHTML(el))
    })
    tab(root)
    addEventListener('scroll', hide, { passive: true, capture: true })
  }
  const tab = () => {}
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); })
  document.addEventListener('pointerdown', (e) => { if (!tip.hidden && !tip.contains(e.target) && !e.target.closest('[data-peek],[data-slug],.fnr,.val')) hide() })

  // ---- búsqueda en los títulos reales del sitio (790 en castellano, 786 en inglés)
  function search(q, n = 8) {
    q = norm(q.trim()); if (!q) return []
    const out = []
    for (const x of D.titles) {
      const i = x.n.indexOf(q); if (i < 0) continue
      out.push({ ...x, r: (i === 0 ? 0 : x.n[i - 1] === ' ' ? 1 : 2) + x.t.length / 200 })
    }
    return out.sort((a, b) => a.r - b.r).slice(0, n)
  }

  // ---- mapa propio en SVG, desde los trazos y lugares del repo (sin la imagen de base)
  const SIZE = { capital: 46, ciudad: 34, arrasada: 30, extranjera: 26, pueblo: 24, castillo: 22, aldea: 18, caserio: 14, ruina: 18, sitio: 16 }
  const LABEL = { capital: 64, ciudad: 52, arrasada: 44, extranjera: 40, pueblo: 38, castillo: 34, region: 74, region2: 52, vecino: 60, paraje: 34, aldea: 30, sitio: 28, ruina: 28, caserio: 26 }
  function mapSVG({ cls = 'mapa', focus, minor = true, labels = true, id = '' } = {}) {
    const W = D.world
    const ord = { zona: 0, frontera: 1, rio: 2, sendero: 3, 'camino-secundario': 4, 'camino-principal': 5 }
    const paths = W.paths.slice().sort((a, b) => ord[a.c] - ord[b.c]).map((p) => `<path class="t-${p.c}" d="${p.d}"><title>${esc(p.n)}</title></path>`).join('')
    const keep = (p) => minor || ['capital', 'ciudad', 'arrasada', 'region', 'vecino', 'extranjera', 'pueblo'].includes(p.t)
    const pts = W.places.filter(keep).map((p, i) => {
      const s = SIZE[p.t], L = LABEL[p.t] || 28, area = !s
      const k = '', f = focus && p.u === focus ? ' focus' : ''
      return `<g class="pl pl-${p.t}${k}${f}" data-i="${W.places.indexOf(p)}" transform="translate(${p.x} ${p.y})" tabindex="${area ? -1 : 0}" role="button" aria-label="${esc(p.n)}">` +
        (area ? '' : p.t === 'capital' ? `<path class="mk" d="M0 ${-s}L${s * .3} ${-s * .3} ${s} 0 ${s * .3} ${s * .3} 0 ${s} ${-s * .3} ${s * .3} ${-s} 0 ${-s * .3} ${-s * .3}Z"/>` : p.t === 'castillo' ? `<rect class="mk" x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}" transform="rotate(45)"/>` : `<circle class="mk" r="${s / 2}"/>`) +
        (labels ? `<text class="lb" y="${area ? 0 : s / 2 + L * .95}" font-size="${L}">${esc(p.n)}</text>` : '') + '</g>'
    }).join('')
    return `<svg class="${cls}" ${id ? `id="${id}"` : ''} viewBox="0 0 ${W.w} ${W.h}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Mapa del reino de Cormyr"><image class="fondo-pluma c" href="${BASE}img/mapa-claro.webp" width="${W.w}" height="${W.h}"/><g class="trazos">${paths}</g><g class="lugares">${pts}</g></svg>`
  }
  const place = (u) => D.world.places.find((p) => p.u === u)

  return { get alto() { return alto }, BASE, V, RAIZ, sitio, estado, nombrar, D, tab, hide, show, load, start, go, transition, bindPeeks, search, mapSVG, place, esc, strip, norm, SLUG, SLUG_ES, SEC, SEC_ES, calm }
})()
