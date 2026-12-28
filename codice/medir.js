/* Visitas e interacciones con GoatCounter (2026-12-28). Solo se carga si scripts/web/codice_sitio.py tiene el código del sitio
   en GOATCOUNTER. No usa cookies ni manda lo que el lector escribe en el buscador: solo qué se usó. Cada interacción se cuenta
   una vez por página cargada, para medir uso y no cantidad de clics.
   Para no contar las visitas propias: abrir una vez <sitio>/fuentes#toggle-goatcounter en cada navegador. */
(() => {
  const R = document.documentElement, yo = document.currentScript, L = R.lang === 'en' ? 'en' : 'es', cola = [], ya = new Set()
  // el artículo abierto sobre el mapa va en un iframe propio: también es una lectura
  window.goatcounter = { endpoint: yo.dataset.medir, no_events: true, allow_frame: !!R.dataset.sobre, allow_local: yo.dataset.local === '1' }
  const manda = (x) => { try { window.goatcounter.count(x) } catch {} }
  const s = document.createElement('script'); s.async = true; s.src = 'https://gc.zgo.at/count.js'
  s.onload = () => { cola.splice(0).forEach(manda); cola.lista = true }
  document.head.append(s)
  const evento = (path, title) => {
    if (ya.has(path)) return; ya.add(path)
    const x = { path: path + '-' + L, title: title + ' (' + L + ')', event: true }
    cola.lista ? manda(x) : cola.push(x)
  }

  // la portada cambia de vista sin cargar otra página (app.js: data-ruta)
  const VISTAS = { codice: 'Códice abierto', explorar: 'Explorar', atlas: 'Atlas del reino' }
  const vista = () => { const v = R.dataset.ruta; if (VISTAS[v]) evento('vista-' + v, VISTAS[v]) }
  if (R.dataset.ruta !== 'articulo') { new MutationObserver(vista).observe(R, { attributeFilter: ['data-ruta'] }); vista() }

  // en captura: se entera aunque el componente corte la propagación
  addEventListener('click', (e) => {
    const en = (q) => e.target.closest?.(q); let b
    if (en('#bLang')) return evento('cambio-idioma', 'Cambio de idioma')
    if (en('[data-abre=buscar]')) return evento('buscador', 'Buscador abierto')
    if (en('[data-abre=indice]')) return evento('indice', 'Índice abierto')
    if (en('#dBuscar a')) return evento('buscador-resultado', 'Resultado del buscador elegido')
    if (en('.mapa-grilla')) return evento('mapa-grilla-viaje', 'Grilla de viaje del mapa')
    if ((b = en('.encuentros button[data-a]'))) return b.dataset.a !== 'limpiar' && evento('encuentros-' + b.dataset.a, 'Generador de encuentros: ' + b.dataset.a)
    if (en('.clima button')) return evento('clima', 'Clima y calendario')
    if (en('.sellado > :first-child')) return evento('secreto-dm', 'Secreto para el DM abierto')
    if ((b = en('a[href^="http"]')) && b.origin !== location.origin) return evento('salida-' + b.hostname, 'Enlace externo: ' + b.hostname)
  }, true)
  addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') evento('buscador', 'Buscador abierto') }, true)
  addEventListener('change', (e) => { if (e.target.closest?.('.clima')) evento('clima', 'Clima y calendario') }, true)
  addEventListener('pointerdown', (e) => {
    if (e.target.closest?.('.plano-ciudad,.plano-fortaleza')) evento('plano', 'Plano de ciudad o edificio usado')
    else if (e.target.closest?.('.mapa-reino')) evento('mapa', 'Mapa del reino usado')
  }, true)
})()
