// Núcleo compartido de las maquetas: datos, rutas por hash, transiciones, vistas previas, notas, búsqueda y mapa.
// Maqueta D: el contenido sale tal cual del sitio publicado (7 artículos completos + resúmenes), en castellano y en inglés.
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

  const cache = {}
  const getJ = (f) => cache[f] || (cache[f] = fetch(f).then((r) => { if (!r.ok) throw new Error(f); return r.json() }))
  async function load(lang = 'es') {
    const en = lang === 'en'
    const [es, a, w, t, tes] = await Promise.all(['content.json', en ? 'content_en.json' : 'content.json', 'world.json', en ? 'titles_en.json' : 'titles.json', 'titles.json'].map(getJ))
    for (const k of Object.keys(D)) delete D[k]
    for (const o of [SEC, SLUG]) for (const k of Object.keys(o)) delete o[k]
    Object.assign(SEC, en ? SEC_EN : SEC_ES); Object.assign(SLUG, a.slugs); Object.assign(SLUG_ES, es.slugs)
    const arts = {}
    for (const id of es.order) {
      const src = a.articles[id] || es.articles[id], x = JSON.parse(JSON.stringify(src))
      x.fallback = en && !a.articles[id]
      x.modulos = es.articles[id].modulos
      x.lead = x.lead.replace(/^\s*<div>|<\/div>\s*$/g, '').replace(/<p>\s*<\/p>/g, '').trim()
      arts[id] = x
    }
    Object.assign(D, { lang, articles: arts, order: es.order, peek: { ...es.peek, ...a.peek }, world: w,
      titles: t.map(([t, s]) => ({ t, s, n: norm(t), sec: SEC[s.split('/')[0]] || '' })), titlesES: tes })
    for (const c of w.cats) c.n = tes.filter(([, s]) => s.split('/')[0] === c.u).length
    for (const p of w.places) if (p.u && !D.peek[p.u]) D.peek[p.u] = { t: p.n, s: p.r }
    return D
  }

  // ---- rutas: #suzail, #caladnei … (solo #nombre, como pide el visor)
  let onRoute = () => {}, idx = 0, alto = 0
  const SITIO = 'https://malditobill.github.io/un-paseo-por-cormyr/'
  const sitio = (s) => SITIO + (D.lang === 'en' && D.titles.some((x) => x.s === s) ? 'en/' : '') + s.split('/').map(encodeURIComponent).join('/')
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
  function peekHTML(el, art) {
    const L = PK[D.lang || 'es']
    if (el.matches('.fnr')) {
      const n = art && art.notes[el.dataset.fn]
      return `<b class="peek-k">${L.nota} ${esc(el.dataset.fn)}</b><div>${n || ''}</div>`
    }
    if (el.dataset.go) { const a = D.articles[el.dataset.go]; return `<b class="peek-k">${esc(a.kind)}</b><b class="peek-t">${esc(a.title)}</b><p>${esc(strip(a.lead).slice(0, 220))}…</p>` }
    const p = D.peek[el.dataset.peek]
    if (!p) return `<b class="peek-t">${esc(el.textContent)}</b><p class="peek-x">${L.falta}</p>`
    return `<b class="peek-k">${esc(SEC[el.dataset.peek.split('/')[0]] || SEC_ES[el.dataset.peek.split('/')[0]] || '')}</b><b class="peek-t">${esc(p.t)}</b><p>${esc(p.s)}</p><p class="peek-x">${L.solo}</p>`
  }
  const strip = (h) => String(h || '').replace(/<sup>.*?<\/sup>/g, '').replace(/<span class="tt-caja">.*?<\/span><\/span>/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
  function bindPeeks(root, getArt) {
    if (!tip.isConnected) document.body.append(tip)
    const sel = '[data-peek],[data-go],.fnr'
    root.addEventListener('pointerover', (e) => { const el = e.target.closest(sel); if (el && !el.hasAttribute('data-direct') && e.pointerType === 'mouse' && el !== tipFor) show(el, peekHTML(el, getArt())) })
    root.addEventListener('pointerout', (e) => { const el = e.target.closest(sel); if (el && e.pointerType === 'mouse' && !el.contains(e.relatedTarget)) hide() })
    root.addEventListener('focusin', (e) => { const el = e.target.closest(sel); if (el && !el.hasAttribute('data-direct')) show(el, peekHTML(el, getArt())) })
    root.addEventListener('focusout', hide)
    root.addEventListener('click', (e) => {
      const el = e.target.closest(sel); if (!el) return
      // enlace al sitio: con mouse o teclado se abre; con el dedo, el primer toque muestra el resumen y el segundo abre
      if (el.dataset.peek && el.target === '_blank' && (tipFor === el || e.pointerType !== 'touch')) { hide(); return }
      e.preventDefault()
      if (el.dataset.go && (el.hasAttribute('data-direct') || tipFor === el || matchMedia('(hover:hover)').matches)) { hide(); go(el.dataset.go); return }
      if (tipFor === el) hide(); else show(el, peekHTML(el, getArt()))
    })
    tab(root)
    addEventListener('scroll', hide, { passive: true, capture: true })
  }
  const tab = (root) => { root.querySelectorAll('a[data-peek]').forEach((a) => { if (/^(old-axe|helmlands)$/.test(a.dataset.peek)) return /* sin página en el sitio */; if (!a.getAttribute('href') || a.getAttribute('href')[0] === '#') { a.href = sitio(a.dataset.peek); a.target = '_blank'; a.rel = 'noopener' } }); return tab0(root) }
  const tab0 = (root) => root.querySelectorAll('[data-peek],[data-go],.fnr').forEach((el) => { if (!el.hasAttribute('tabindex') && !/^(A|BUTTON)$/.test(el.tagName) || (el.tagName === 'A' && !el.hasAttribute('href'))) el.tabIndex = 0 })
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); if (e.key === 'Enter' && e.target.matches?.('[data-peek],[data-go],.fnr') && e.target.tagName !== 'BUTTON' && !e.target.hasAttribute('href')) e.target.click() })
  document.addEventListener('pointerdown', (e) => { if (!tip.hidden && !tip.contains(e.target) && !e.target.closest('[data-peek],[data-go],.fnr')) hide() })

  // ---- búsqueda en los títulos reales del sitio (790 en castellano, 786 en inglés)
  function search(q, n = 8) {
    q = norm(q.trim()); if (!q) return []
    const out = []
    for (const x of D.titles) {
      const i = x.n.indexOf(q); if (i < 0) continue
      out.push({ ...x, r: (i === 0 ? 0 : x.n[i - 1] === ' ' ? 1 : 2) + x.t.length / 200 + (SLUG[x.s] ? -1 : 0), id: SLUG[x.s] })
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
      const k = SLUG_ES[p.u] ? ' full' : '', f = focus && p.u === focus ? ' focus' : ''
      return `<g class="pl pl-${p.t}${k}${f}" data-i="${W.places.indexOf(p)}" transform="translate(${p.x} ${p.y})" tabindex="${area ? -1 : 0}" role="button" aria-label="${esc(p.n)}">` +
        (area ? '' : p.t === 'capital' ? `<path class="mk" d="M0 ${-s}L${s * .3} ${-s * .3} ${s} 0 ${s * .3} ${s * .3} 0 ${s} ${-s * .3} ${s * .3} ${-s} 0 ${-s * .3} ${-s * .3}Z"/>` : p.t === 'castillo' ? `<rect class="mk" x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}" transform="rotate(45)"/>` : `<circle class="mk" r="${s / 2}"/>`) +
        (labels ? `<text class="lb" y="${area ? 0 : s / 2 + L * .95}" font-size="${L}">${esc(p.n)}</text>` : '') + '</g>'
    }).join('')
    return `<svg class="${cls}" ${id ? `id="${id}"` : ''} viewBox="0 0 ${W.w} ${W.h}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Mapa del reino de Cormyr"><image class="fondo-pluma c" href="img/mapa-claro.webp" width="${W.w}" height="${W.h}"/><g class="trazos">${paths}</g><g class="lugares">${pts}</g></svg>`
  }
  const place = (u) => D.world.places.find((p) => p.u === u)

  return { get alto() { return alto }, sitio, estado, nombrar, D, tab, hide, show, load, start, go, transition, bindPeeks, search, mapSVG, place, esc, strip, norm, SLUG, SLUG_ES, SEC, SEC_ES, calm }
})()
