/* El artículo se abre sobre el atlas (pedido del usuario, 2026-12-27). Tocar «Leer el artículo» en un mapa abre la página en
   un panel encima; el mapa no se descarga: al cerrar sigue en el mismo punto, con el mismo zoom, la ruta medida y el nivel.
   La página del panel es la de siempre, en un iframe llamado «sobre-mapa» (tema.js le pone data-sobre y sobre.css le saca
   la barra). Los enlaces de adentro siguen en el panel. El botón «atrás» del navegador vuelve al artículo anterior y, desde
   el primero, al mapa: el iframe nunca suma pasos por su cuenta (location.replace), los lleva la pila de acá.
   Con Ctrl, Mayúsculas o el botón del medio, el enlace se abre como siempre. */
(() => {
  const R = document.documentElement, EN = R.lang === 'en', _ = (es, en) => (EN ? en : es)
  const comun = (e) => e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey
  const enlace = (e) => { const a = e.target.closest?.('a[href]'); return a && !a.hasAttribute('download') && a.origin === location.origin ? a : null }

  /* ---------- la página que está adentro del panel ---------- */
  if (R.dataset.sobre) {
    const P = parent.SOBRE
    addEventListener('click', (e) => {
      const a = enlace(e); if (!a || !comun(e) || e.defaultPrevented) return
      const u = new URL(a.href)
      if (a.target === '_blank') return
      e.preventDefault()
      if (u.pathname === location.pathname && u.hash) { document.getElementById(decodeURIComponent(u.hash.slice(1)))?.scrollIntoView({ behavior: 'smooth' }); return }
      if (/\.(?!html$)[a-z]{2,5}$/i.test(u.pathname)) open(u.href, '_blank')
      else P.ir(u.href)
    })
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]')) P.cerrar() })
    return
  }

  /* ---------- la página del mapa ---------- */
  const PORTADA = R.dataset.ruta !== 'articulo'      // el atlas vive en la portada (#atlas) y app.js cambia data-ruta al andar
  let caja = null, marco, pila = [], n = 0, origen = null
  const ruta = (h) => decodeURIComponent(new URL(h, location.href).pathname)
  function arma() {
    caja = document.createElement('dialog'); caja.className = 'sobre'; caja.setAttribute('aria-label', _('Artículo', 'Article'))
    caja.innerHTML = `<div class="sobre-cab"><button type="button" class="btn p sobre-x"></button><button type="button" class="btn sobre-atras" hidden>${_('Artículo anterior', 'Previous article')}</button><span class="sp"></span><a class="btn sobre-ent">${_('Página completa', 'Full page')}</a></div><div class="sobre-hoja"></div>`
    document.body.append(caja)
    caja.querySelector('.sobre-x').onclick = cerrar
    caja.querySelector('.sobre-atras').onclick = () => history.back()
    caja.addEventListener('keydown', (e) => { if (e.key === 'Escape') e.stopPropagation() })   // que el mapa no salga además de la pantalla completa
    caja.addEventListener('cancel', (e) => { e.preventDefault(); cerrar() })
    caja.addEventListener('click', (e) => { if (e.target === caja) cerrar() })
  }
  function pinta(h) {
    caja.classList.add('cargando')
    caja.querySelector('.sobre-ent').href = h
    caja.querySelector('.sobre-atras').hidden = n < 2
    if (marco) marco.contentWindow.location.replace(h)
    else {
      marco = document.createElement('iframe'); marco.name = 'sobre-mapa'; marco.title = _('Artículo', 'Article'); marco.src = h
      marco.onload = () => { caja.classList.remove('cargando'); try { marco.title = marco.contentDocument.title } catch {} }
      caja.querySelector('.sobre-hoja').append(marco)
    }
  }
  const paso = (h) => { pila.length = n; pila.push(h); n++; history.pushState({ ...history.state, sobre: n }, '') }
  function abre(h, desde) {
    if (!caja) arma()
    origen = desde; pila = []; n = 0
    caja.querySelector('.sobre-x').textContent = PORTADA ? _('← Volver al atlas', '← Back to the atlas') : _('← Volver al mapa', '← Back to the map')
    paso(h); pinta(h); caja.showModal()
  }
  function quita() {
    n = 0; pila = []; marco?.remove(); marco = null; caja.close()
    if (origen?.isConnected) origen.focus({ preventScroll: true })
  }
  function cerrar() { if (n) history.go(-n) }        // el cierre lo hace popstate: así el historial queda como estaba
  function ir(h) {
    const u = new URL(h), at = /^#atlas(?:-(.+))?$/.exec(u.hash), portada = new URL(PORTADA ? location.pathname : h, location.href).pathname === u.pathname
    // «Ver en el atlas» del artículo que se abrió: el mapa ya está ahí abajo
    if (at && PORTADA && portada && (!at[1] || ruta(pila[0]).split('/').pop() === decodeURIComponent(at[1]))) return cerrar()
    if (u.hash && /^#(inicio|codice|explorar|atlas)/.test(u.hash) || PORTADA && portada) {
      const k = n; addEventListener('popstate', () => setTimeout(() => { location.href = u.href }), { once: true }); history.go(-k); return
    }
    paso(u.href); pinta(u.href)
  }
  window.SOBRE = { ir, cerrar }
  if (history.state?.sobre) { const { sobre, ...s } = history.state; history.replaceState(s, '') }   // se recargó con el panel abierto
  addEventListener('popstate', () => {
    const k = history.state?.sobre || 0
    if (!caja?.open) return
    if (!k) quita(); else if (k <= pila.length && k !== n) { n = k; pinta(pila[k - 1]) }
  })
  document.addEventListener('click', (e) => {
    const a = enlace(e)
    if (!a || !comun(e) || a.target === '_blank' || a.dataset.nivel || !a.matches('.internal') || !a.closest('.mapa-reino,.plano-ciudad,.plano-fortaleza,.nv')) return
    if (ruta(a.href) === decodeURIComponent(location.pathname)) return
    e.preventDefault(); e.stopPropagation(); abre(a.href, a)
  }, true)

  /* ---------- volver con «atrás» desde una página completa: el atlas abre donde estaba ---------- */
  const K = 'cormyr-atlas-vista'
  let volvio = performance.getEntriesByType('navigation')[0]?.type === 'back_forward'
  document.addEventListener('mapa-listo', (e) => {
    const el = e.target, m = el._ctx?.map; if (!m || !PORTADA) return
    if (volvio) try {
      const g = JSON.parse(sessionStorage.getItem(K))
      if (g && g.h === location.href) { el.dispatchEvent(new Event('mapa-ubicado')); m.setView([g.a, g.b], g.z, { animate: false }) }
    } catch {}
    volvio = false
    m.on('moveend', () => { const c = m.getCenter(); try { sessionStorage.setItem(K, JSON.stringify({ h: location.href, a: c.lat, b: c.lng, z: m.getZoom() })) } catch {} })
  }, true)
})()
