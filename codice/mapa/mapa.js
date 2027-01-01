// Mapa interactivo del reino (2026-11-23). Se carga en todas las páginas (lo inyecta scripts/web/mapa.py),
// pero solo trabaja donde hay un <div id="mapa-reino">. Leaflet (BSD-2) se carga recién ahí.
// Funciona con la navegación sin recarga de Quartz: escucha el evento "nav".
(function () {
  const BASE = document.currentScript.src.replace(/mapa\.js(\?.*)?$/, "") // …/mapa/
  const V = (document.currentScript.src.match(/\?v=([\w-]+)/) || [])[1] || ""
  const conV = (u) => (V ? u + "?v=" + V : u)
  const SITIO = BASE.replace(/codice\/mapa\/$/, "")
  // Versión inglesa (2026-12-09): las páginas bajo en/ usan lugares-en.json (resúmenes y enlaces en inglés,
  // lo arma scripts/traduccion/mapa_en.py) y los textos de la interfaz traducidos. Los nombres ya están en inglés.
  let EN = document.documentElement.lang === "en"
  const TR = {
    "Región mayor": "Major region", "Región": "Region", "Región menor": "Minor region", "Paraje": "Locale",
    "Capital del reino": "Capital of the realm", "Ciudad": "City", "Pueblo (más de 900 habitantes)": "Town (over 900 people)",
    "Aldea (400 a 900)": "Village (400 to 900)", "Caserío (menos de 400)": "Hamlet (under 400)",
    "Castillo o fortaleza": "Castle or fortress", "Ruina": "Ruin", "Ciudad arrasada": "Razed city",
    "Templo o monasterio": "Temple or monastery", "Lugar notable": "Notable site", "Ciudad de otro reino": "Foreign city",
    "Vecino del reino": "Neighbor of the realm",
    "Ciudades": "Cities", "Pueblos y aldeas": "Towns and villages", "Castillos, ruinas y otros lugares": "Castles, ruins and other sites",
    "Regiones y parajes": "Regions and locales", "Fuera del reino": "Beyond the realm",
    "Asentamientos": "Settlements", "Otros lugares": "Other sites", "Nombres": "Names",
    "Caminos, fronteras y zonas": "Roads, borders and areas", "Referencias": "Legend",
    "Caminos principales": "Main roads", "Caminos secundarios": "Secondary roads", "Senderos": "Trails",
    "Fronteras": "Borders", "Zonas": "Areas", "Ríos": "Rivers",
    "Camino": "Road", "Camino principal": "Main road", "Camino secundario": "Secondary road", "Frontera": "Border",
    "Río": "River", "Sendero": "Trail", "Zona": "Area", "Reino de Cormyr": "Kingdom of Cormyr",
    "Buscar un lugar…": "Find a place…", "Buscar un lugar": "Find a place", "Dibujo": "Drawing", "Sepia": "Sepia",
    "Intensidad del dibujo": "Drawing intensity", "Tono sepia del dibujo": "Sepia tone of the drawing",
    "Ver todos los lugares y nombres a cualquier zoom, a escala del mapa": "Show every place and name at any zoom, to the map's scale",
    "Mostrar todo": "Show all", "Pantalla completa": "Full screen", "Salir de pantalla completa": "Exit full screen",
    "Cerrar": "Close", "Leer el artículo →": "Read the article →", "Ver plano de la ciudad →": "See the city map →", "Ver por dentro →": "See inside →",
    "No se pudo cargar el mapa.": "The map could not be loaded.",
  }
  const tx = (t) => (EN && TR[t]) || t
  const Z = 5
  // fondo a pluma (mapa_pluma.py)
  // «Mostrar todo»: zoom al que íconos, nombres y líneas tienen su tamaño de estilo. Fuera de ese zoom crecen y
  // achican con el mapa, como en una lámina impresa; 3,6 iguala la proporción de letras y símbolos del mapa de 1479.
  const ZREF = 3.6
  // Vista normal: las líneas tienen su grosor de estilo desde este zoom; de más lejos adelgazan con el mapa
  // (a la vista inicial, ~2,4, quedan a ~0,4), con un piso para que no desaparezcan.
  const ZLINEA = 3.75
  let W = 6144, H = 4096 // se reemplazan con las medidas de lugares.json
  const TIPOS = { region: tx("Región mayor"), region2: tx("Región menor"), paraje: tx("Paraje") } // el resto, desde iconos.js
  // Estilos de fábrica por tipo de lugar; web/mapa/estilos.json (editor) los reemplaza.
  // zoom = nivel de zoom (escala) desde el que aparece; el mapa completo en la columna de la web se ve a ~2,3.
  const H0 = { contorno: true, contornoColor: "#faf7ee", contornoAncho: 2, rot: 0, espaciado: 0.02, cursiva: false, mayus: false, fuente: "Cormorant SC" }
  const ESTILOS_BASE = {
    capital: { ...H0, icono: "capital", tam: 38, tamTexto: 23, peso: 700, color: "#3d3265", zoom: 0, posicion: "abajo" },
    ciudad: { ...H0, icono: "ciudad", tam: 30, tamTexto: 21, peso: 700, color: "#3d3265", zoom: 0, posicion: "derecha" },
    arrasada: { ...H0, icono: "arrasada", tam: 30, tamTexto: 21, peso: 700, color: "#3d3265", zoom: 0, posicion: "derecha" },
    pueblo: { ...H0, icono: "pueblo", tam: 20, tamTexto: 18, peso: 600, color: "#262040", zoom: 3, posicion: "derecha" },
    aldea: { ...H0, icono: "aldea", tam: 15, tamTexto: 17, peso: 600, color: "#262040", zoom: 3.25, posicion: "derecha" },
    caserio: { ...H0, icono: "caserio", tam: 11, tamTexto: 16, peso: 500, color: "#262040", zoom: 3.75, posicion: "derecha" },
    castillo: { ...H0, icono: "castillo", tam: 24, tamTexto: 17, peso: 600, color: "#262040", zoom: 3.25, posicion: "derecha" },
    ruina: { ...H0, icono: "ruina", tam: 24, tamTexto: 17, peso: 600, color: "#262040", zoom: 3.5, posicion: "derecha" },
    templo: { ...H0, icono: "templo", tam: 22, tamTexto: 17, peso: 600, color: "#262040", zoom: 3.5, posicion: "derecha" },
    sitio: { ...H0, icono: "sitio", tam: 18, tamTexto: 17, peso: 600, color: "#262040", zoom: 3.5, posicion: "derecha" },
    extranjera: { ...H0, icono: "extranjera", tam: 20, tamTexto: 17, peso: 500, cursiva: true, color: "#5d5574", zoom: 2.75, posicion: "derecha" },
    vecino: { ...H0, icono: "vecino", tam: 20, tamTexto: 17, peso: 500, cursiva: true, color: "#5d5574", zoom: 2.75, posicion: "derecha" },
    region: { ...H0, icono: "", tam: 0, tamTexto: 22, peso: 700, mayus: true, espaciado: 0.14, color: "#5b2a6e", zoom: 0, posicion: "centro" },
    region2: { ...H0, icono: "", tam: 0, tamTexto: 16, peso: 600, mayus: true, espaciado: 0.1, color: "#5b2a6e", zoom: 2.5, posicion: "centro" },
    paraje: { ...H0, icono: "", tam: 0, tamTexto: 17, peso: 600, cursiva: true, espaciado: 0.04, color: "#4a3f78", zoom: 3.5, posicion: "centro" },
  }
  // tipografías del desplegable: [nombre, consulta de Google Fonts]
  const FUENTES = [
    ["Cormorant SC", "Cormorant+SC:wght@400;500;600;700"],
    ["Cormorant Garamond", "Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400;1,600"],
    ["EB Garamond", "EB+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,600"],
    ["Cinzel", "Cinzel:wght@400;500;600;700"],
    ["Cinzel Decorative", "Cinzel+Decorative:wght@400;700"],
    ["IM Fell English", "IM+Fell+English:ital@0;1"],
    ["IM Fell English SC", "IM+Fell+English+SC"],
    ["IM Fell DW Pica", "IM+Fell+DW+Pica:ital@0;1"],
    ["Uncial Antiqua", "Uncial+Antiqua"],
    ["MedievalSharp", "MedievalSharp"],
    ["Pirata One", "Pirata+One"],
  ]
  // sin caché propia: la navegación sin recarga de Quartz borra el <link>, así que se repone si falta
  function cargarFuentes(lista) {
    const q = [...new Set(lista)].filter(Boolean).map((f) => (FUENTES.find((x) => x[0] === f) || [])[1]).filter(Boolean)
    if (!q.length) return
    const href = "https://fonts.googleapis.com/css2?" + q.map((x) => "family=" + x).join("&") + "&display=swap"
    if ([...document.querySelectorAll('link[rel="stylesheet"]')].some((l) => l.href === href || l.getAttribute("href") === href)) return
    const k = document.createElement("link")
    k.rel = "stylesheet"
    k.href = href
    document.head.appendChild(k)
  }
  const CAPAS = [
    ["Ciudades", ["capital", "ciudad", "arrasada"]],
    ["Pueblos y aldeas", ["pueblo", "aldea", "caserio"]],
    ["Castillos, ruinas y otros lugares", ["castillo", "ruina", "templo", "sitio"]],
    ["Regiones y parajes", ["region", "region2", "paraje"]],
    ["Fuera del reino", ["vecino", "extranjera"]],
  ]
  let leaflet = null

  function cargar(tag, attrs) {
    return new Promise((ok, mal) => {
      const e = document.createElement(tag)
      Object.assign(e, attrs)
      e.onload = ok
      e.onerror = mal
      document.head.appendChild(e)
    })
  }
  // Las hojas de estilo se revisan en cada armado: la navegación sin recarga de Quartz rehace el <head>
  // y borra los <link> agregados acá (los scripts, una vez ejecutados, siguen vivos).
  function reponerEstilos() {
    const hrefs = [conV(BASE + "leaflet/leaflet.css"), conV(BASE + "mapa.css")]
    const presentes = new Set([...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => l.getAttribute("href")))
    return Promise.all(hrefs.filter((h) => !presentes.has(h)).map((h) => cargar("link", { rel: "stylesheet", href: h })))
  }
  function cargarLeaflet() {
    if (!leaflet) {
      leaflet = Promise.all([
        // una sola copia de Leaflet en la página: el plano de ciudad la comparte (planos/niveles.js)
        window.L ? null : (window.LEAFLET_CARGA = window.LEAFLET_CARGA || cargar("script", { src: conV(BASE + "leaflet/leaflet.js") })),
        cargar("script", { src: conV(BASE + "iconos.js") }),
        cargar("script", { src: conV(BASE + "trazos.js") }),
        cargar("script", { src: conV(BASE + "viaje.js") }), // grilla de viaje y medidor (fuente/viaje.js)
      ])
    }
    return Promise.all([leaflet, reponerEstilos()])
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c])

  function armar(el, datos, trazos, estilos) {
    const lugares = Array.isArray(datos) ? datos : datos.lugares
    if (!Array.isArray(datos)) { W = datos.w; H = datos.h }
    el.innerHTML = ""
    const lienzo = document.createElement("div")
    lienzo.className = "mapa-lienzo"
    const barra = document.createElement("div")
    barra.className = "mapa-barra"
    barra.innerHTML =
      `<input type="search" class="mapa-buscar" placeholder="${tx("Buscar un lugar…")}" list="mapa-lista" aria-label="${tx("Buscar un lugar")}">` +
      '<datalist id="mapa-lista">' + lugares.map((l) => `<option value="${esc(l.n)}">`).join("") + "</datalist>" +
      '<div class="mapa-ajustes">' +
      `<label>${tx("Dibujo")} <input type="range" min="20" max="100" step="5" data-k="op" aria-label="${tx("Intensidad del dibujo")}"><output></output></label>` +
      `<label>${tx("Sepia")} <input type="range" min="0" max="100" step="5" data-k="sep" aria-label="${tx("Tono sepia del dibujo")}"><output></output></label></div>` +
      `<button type="button" class="mapa-boton mapa-todo" aria-pressed="false" title="${tx("Ver todos los lugares y nombres a cualquier zoom, a escala del mapa")}">${tx("Mostrar todo")}</button>` +
      `<button type="button" class="mapa-boton mapa-completa" aria-pressed="false">${tx("Pantalla completa")}</button>`
    el.append(barra, lienzo)

    // Editor (dirección terminada en #editar): mover lugares y dibujar caminos, fronteras y zonas.
    // Solo en la copia local (localhost), servida por scripts/web/mapa_editor.py; en el sitio publicado no se activa.
    // #mover queda como modo simple de copiar y pegar posiciones.
    const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || window.MAPA_EDITOR_SERVIDOR === 1
    const EDITAR = LOCAL && location.hash === "#editar"
    const MOVER = LOCAL && (location.hash === "#mover" || EDITAR)
    const movidos = new Map()
    let panel = null
    if (MOVER && !EDITAR) {
      panel = document.createElement("div")
      panel.className = "mapa-mover"
      panel.innerHTML =
        "<p><b>Modo mover.</b> Arrastrá cada lugar a su posición correcta (se ven todos, a cualquier zoom). " +
        "Cuando termines, copiá los cambios y pegáselos a Claude.</p>" +
        '<textarea readonly rows="6" aria-label="Posiciones nuevas" placeholder="Todavía no moviste nada."></textarea>' +
        '<div class="mapa-mover-botones"><button type="button" class="mover-copiar">Copiar cambios</button>' +
        '<span class="mover-estado" role="status"></span></div>'
      el.append(panel)
      panel.querySelector(".mover-copiar").addEventListener("click", () => {
        const ta = panel.querySelector("textarea"), est = panel.querySelector(".mover-estado")
        const ok = () => (est.textContent = `Copiado: ${movidos.size} lugar(es).`)
        const mal = () => { ta.select(); est.textContent = "Seleccioné el texto: cópialo con Ctrl+C." }
        try { navigator.clipboard.writeText(ta.value).then(ok, mal) } catch (e) { mal() }
      })
    }
    const mostrarMovidos = () => {
      panel.querySelector("textarea").value = [...movidos].map(([n, [x, y]]) => `${n}\t${x}\t${y}`).join("\n")
      panel.querySelector(".mover-estado").textContent = `${movidos.size} lugar(es) movido(s).`
    }

    let verTodo = false // editor: todo visible, tamaños normales
    let escalaMapa = false // botón «Mostrar todo»: todo visible y a escala del mapa
    const kObj = () => (escalaMapa ? 2 ** (map.getZoom() - ZREF) : 1)
    const capaTrazos = { alternarZona() {} } // se completa más abajo, cuando se dibujan los trazos
    const map = L.map(lienzo, { crs: L.CRS.Simple, zoomSnap: 0, zoomDelta: 0.5, wheelPxPerZoomLevel: 120, attributionControl: false })
    const lim = L.latLngBounds(map.unproject([0, H], Z), map.unproject([W, 0], Z))
    // una sola lámina en vez de cuadrados; la misma en claro y en oscuro (pedido del usuario, 2026-12-27)
    const lamina = () => BASE + "fondo-claro.webp"
    const capaFondo = L.imageOverlay(lamina(), lim, { pane: "tilePane" }).addTo(map)
    map.fitBounds(lim)
    map.setMinZoom(map.getZoom())
    map.setMaxZoom(Z + 1.5)
    map.setMaxBounds(lim.pad(0))
    // vista inicial (pedido del usuario, 2026-12-05): el corazón del reino, de los Stonelands al Dragonmere y de los
    // Stormhorns a los Thunder Peaks (en píxeles del mapa); se puede alejar hasta ver el mapa entero
    // sin animación: al terminar pisaría la vista de quien ubique el mapa mientras tanto (niveles.js, MAPA_FOCO)
    if (!EDITAR) map.fitBounds(L.latLngBounds(map.unproject([2004, 3319], Z), map.unproject([6096, 583], Z)), { animate: false })
    // si cambia el tamaño del marco (p. ej. «ancho completo»), el zoom mínimo se recalcula; si estaba en la vista
    // completa, se vuelve a encuadrar el mapa entero
    let usado = false // hasta que se toca el mapa, un cambio de tamaño rehace el encuadre inicial
    for (const ev of ["pointerdown", "wheel", "keydown", "mapa-ubicado"]) el.addEventListener(ev, () => (usado = true), { capture: true, passive: true })
    if (!EDITAR) map.on("resize", () => {
      const enVistaCompleta = map.getZoom() - map.getMinZoom() < 0.05
      map.setMinZoom(0)
      // sin animación: la de Leaflet termina después y pisaría la vista de quien ubique el mapa mientras tanto
      const lejos = map.getBoundsZoom(lim)
      if (map.getZoom() < lejos) map.setView(map.getCenter(), lejos, { animate: false })
      map.setMinZoom(lejos)
      if (!usado) map.fitBounds(L.latLngBounds(map.unproject([2004, 3319], Z), map.unproject([6096, 583], Z)), { animate: false })
      else if (enVistaCompleta) map.fitBounds(lim, { animate: false })
      else map.panInsideBounds(lim, { animate: false })
    })

    const grupos = {}, porNombre = {}
    const control = L.control.layers(null, null, { collapsed: true, position: "topright" })
    for (const [titulo0, tipos] of CAPAS) {
      const titulo = tx(titulo0)
      const g = L.layerGroup().addTo(map)
      tipos.forEach((t) => (grupos[t] = g))
      control.addOverlay(g, titulo)
    }
    control.addTo(map)

    const ICONOS = window.MAPA_ICONOS || {}
    for (const k in ICONOS) TIPOS[k] = tx(ICONOS[k][1])
    // Estilos por tipo (web/mapa/estilos.json sobre los de fábrica) y ajustes por lugar (rot, dx, dy).
    const E = {}
    for (const t in ESTILOS_BASE) E[t] = Object.assign({ nombre: TIPOS[t] || t }, ESTILOS_BASE[t], (estilos || {})[t] || {})
    for (const t in E) TIPOS[t] = tx(E[t].nombre)
    const estiloCss = document.createElement("style")
    el.appendChild(estiloCss)
    cargarFuentes(EDITAR ? FUENTES.map((f) => f[0]) : Object.values(E).map((e) => e.fuente))
    const POS = {
      derecha: ["calc(100% + 4px)", "50%", "translate(0,-50%)", "left center"],
      izquierda: ["-4px", "50%", "translate(-100%,-50%)", "right center"],
      abajo: ["50%", "calc(100% + 2px)", "translate(-50%,0)", "center top"],
      arriba: ["50%", "-2px", "translate(-50%,-100%)", "center bottom"],
      centro: ["50%", "50%", "translate(-50%,-50%)", "center"],
    }
    // contorno en em: acompaña el tamaño de la letra (también cuando «Mostrar todo» la escala)
    const halo = (e, mult = 1) => {
      if (!e.contorno) return "none"
      const fs = +e.tamTexto || 16, w = ((+e.contornoAncho || 2) * mult) / fs, c = e.contornoColor || "#faf7ee", out = []
      for (let a = 0; a < 360; a += 30) out.push(`${(Math.cos((a * Math.PI) / 180) * w).toFixed(4)}em ${(Math.sin((a * Math.PI) / 180) * w).toFixed(4)}em 0 ${c}`)
      for (const q of [1.3, 2.2, 2.2, 3.2]) out.push(`0 0 ${(w * q).toFixed(4)}em ${c}`) // halo difuso: aclara la tinta
      return out.join(",")
    }
    const aplicarCss = () => {
      let css = ""
      for (const t in E) {
        const e = E[t], p = POS[e.posicion] || POS.derecha
        css += `.lugar-${t} .et{font-family:"${e.fuente}",Georgia,serif;--fs:${e.tamTexto}px;font-size:calc(var(--fs) * var(--k, 1));` +
          `font-weight:${e.peso};font-style:${e.cursiva ? "italic" : "normal"};text-transform:${e.mayus ? "uppercase" : "none"};` +
          `letter-spacing:${e.espaciado}em;color:${e.color};text-shadow:${halo(e)};left:${p[0]};top:${p[1]};transform-origin:${p[3]}}` +
          `.mapa-lienzo.lejos .lugar-${t} .et{font-size:calc(var(--fs)*.62)!important}` +
          `.mapa-lienzo.todo .lugar-${t} .et{text-shadow:${halo(e, 1.7)}}` + // «Mostrar todo»: contorno más firme
          `.mapa-lienzo.oz-${t} .lugar-${t}{display:none}\n`
      }
      estiloCss.textContent = css
    }
    // transformación del nombre: posición del tipo + corrimiento y giro propios (y giro del tipo)
    const etTransform = (l) => {
      const e = E[l.t] || {}, p = POS[e.posicion] || POS.derecha
      const k = kObj()
      return `${p[2]} translate(${(l.dx || 0) * k}px,${(l.dy || 0) * k}px) rotate(${(+e.rot || 0) + (+l.rot || 0)}deg)`
    }
    const crearIcono = (l) => {
      const e = E[l.t] || {}, ic = e.icono && ICONOS[e.icono]
      const s = ic ? (+e.tam || ic[0]) * kObj() : 0
      return L.divIcon({
        className: `lugar lugar-${l.t}`,
        html: `${ic ? `<span class="pt">${ic[2]}</span>` : ""}<span class="et" style="transform:${etTransform(l)}">${esc(l.n)}</span>`,
        iconSize: [s, s],
        iconAnchor: [s / 2, s / 2],
      })
    }
    // Ficha del lugar: tarjeta fija abajo a la derecha (en celulares, franja abajo). No tapa lo que se toca.
    const FichaCtl = L.Control.extend({
      onAdd() {
        const d = L.DomUtil.create("div", "mapa-ficha")
        d.hidden = true
        L.DomEvent.disableClickPropagation(d)
        L.DomEvent.disableScrollPropagation(d)
        return d
      },
    })
    const fichaCtl = new FichaCtl({ position: "bottomright" }).addTo(map)
    let elegida = null
    function cerrarFicha() {
      const d = fichaCtl.getContainer()
      d.hidden = true
      if (elegida && elegida.getElement()) elegida.getElement().classList.remove("mapa-elegido")
      elegida = null
      delete el.dataset.elegido
    }
    // las ciudades con plano salen de web/planos.tsv (planos/niveles.js)
    const suelto = (n) => !!(window.NIVELES && window.NIVELES.sueltoDe && window.NIVELES.sueltoDe(n))   // un castillo sin ciudad, con plano por dentro
    const conPlano = (n) => !!(window.NIVELES && window.NIVELES.ciudadDe(n))
    function mostrarFicha(f, marca) {
      const d = fichaCtl.getContainer()
      if (elegida && elegida.getElement()) elegida.getElement().classList.remove("mapa-elegido")
      elegida = marca
      marca ? (el.dataset.elegido = f.n) : delete el.dataset.elegido
      if (marca && marca.getElement()) marca.getElement().classList.add("mapa-elegido")
      d.innerHTML = `<button type="button" class="mapa-ficha-cerrar" aria-label="${tx("Cerrar")}">×</button>` +
        `<b>${esc(f.n)}</b>${f.tipo ? `<small>${esc(f.tipo)}</small>` : ""}` +
        (f.r ? `<p>${esc(f.r)}</p>` : "") +
        (f.u ? `<a href="${SITIO}${encodeURI(f.u)}" class="internal">${tx("Leer el artículo →")}</a>` : "") +
        (f.u && conPlano(f.n) ? `<br><a href="${SITIO}${encodeURI(f.u)}#plano-de-la-ciudad" class="internal" data-nivel="${esc(f.n)}">${tx("Ver plano de la ciudad →")}</a>` : "") +
        (f.u && suelto(f.n) ? `<br><a href="${SITIO}${encodeURI(f.u)}#plano-por-dentro" class="internal" data-nivel="${esc(f.n)}">${tx("Ver por dentro →")}</a>` : "")
      d.querySelector(".mapa-ficha-cerrar").addEventListener("click", cerrarFicha)
      // clima de hoy en el lugar (lo arma viaje.js con el módulo de clima de la wiki)
      if (f.x != null && window.MAPA_VIAJE && window.MAPA_VIAJE.climaFicha) {
        const c = document.createElement("div")
        c.className = "mapa-ficha-clima"
        d.insertBefore(c, d.querySelector("a.internal"))
        window.MAPA_VIAJE.climaFicha(c, f)
      }
      d.hidden = false
    }
    map.on("click", cerrarFicha)
    const marcas = []
    const agregarMarca = (l) => {
      const m = L.marker(map.unproject([l.x, l.y], Z), { icon: crearIcono(l), title: l.n, riseOnHover: true, draggable: MOVER })
      if (MOVER) {
        m.on("dragend", () => {
          const p = map.project(m.getLatLng(), Z)
          l.x = Math.round(p.x); l.y = Math.round(p.y)
          movidos.set(l.n, [l.x, l.y])
          if (panel) mostrarMovidos()
          if (EDITAR) document.dispatchEvent(new CustomEvent("mapa-movido", { detail: { n: l.n, x: l.x, y: l.y } }))
        })
      }
      if (EDITAR) {
        m.on("click", () => document.dispatchEvent(new CustomEvent("mapa-lugar-elegido", { detail: l })))
      } else {
        m.on("click", () => mostrarFicha({ n: l.n, tipo: TIPOS[l.t], r: l.r, u: l.u, x: l.x, y: l.y }, m))
      }
      m.addTo(grupos[l.t] || grupos.pueblo)
      porNombre[l.n.toLowerCase()] = m
      marcas.push({ l, m })
      if (l.t === "region" || l.t === "region2" || l.t === "paraje") m.on("click", () => capaTrazos.alternarZona(l.n))
      return m
    }
    lugares.forEach(agregarMarca)
    aplicarCss()
    const aplicarEstilos = () => {
      for (const t in E) TIPOS[t] = tx(E[t].nombre)
      aplicarCss()
      marcas.forEach(({ l, m }) => m.setIcon(crearIcono(l)))
      zonas()
    }
    const moverNombre = (l) => {
      const x = marcas.find((k) => k.l === l)
      const et = x && x.m.getElement() && x.m.getElement().querySelector(".et")
      if (et) et.style.transform = etTransform(l)
    }

    // Caminos, fronteras y zonas (web/mapa/trazos.json): un solo SVG en píxeles del mapa base.
    const T = window.MAPA_TRAZOS
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg")
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`)
    svg.classList.add("mapa-trazos")
    L.svgOverlay(svg, lim, { interactive: false, pane: "overlayPane" }).addTo(map)
    const datosTrazos = trazos || { capas: [], trazos: [] }
    const zonaActiva = new Set(), capasOcultas = new Set()
    const pintar = () => {
      cargarFuentes(datosTrazos.trazos.map((t) => t.rotulo && t.rotulo.activo && t.rotulo.fuente).filter(Boolean))
      T.dibujar(svg, datosTrazos, { editar: EDITAR, escala: 2 ** ((escalaMapa ? ZREF : map.getZoom()) - Z), zoom: map.getZoom(),
        todo: verTodo || escalaMapa, kLinea: escalaMapa ? kObj() : Math.min(1, Math.max(0.3, 2 ** (map.getZoom() - ZLINEA))) })
      capasOcultas.forEach((id) => svg.querySelectorAll(`.capa[data-capa="${id}"]`).forEach((g) => (g.style.display = "none")))
      svg.querySelectorAll(".trazo-zona").forEach((g) => g.classList.toggle("activa", zonaActiva.has(g.dataset.nombre)))
      // nombres de regiones con zona: en granate
      lienzo.querySelectorAll(".lugar-region, .lugar-region2, .lugar-paraje").forEach((e) =>
        e.classList.toggle("con-zona", datosTrazos.trazos.some((t) => t.tipo === "zona" && t.nombre === e.title)))
    }
    capaTrazos.alternarZona = (nombre) => {
      if (!datosTrazos.trazos.some((t) => t.tipo === "zona" && t.nombre === nombre)) return
      zonaActiva.has(nombre) ? zonaActiva.delete(nombre) : zonaActiva.add(nombre)
      pintar()
    }
    capaTrazos.datos = datosTrazos
    capaTrazos.pintar = pintar
    pintar()
    if (!EDITAR) map.on("zoomend", pintar) // el editor ya redibuja en cada zoom
    // tocar un camino o una frontera abre su ficha
    svg.addEventListener("click", (e) => {
      if (EDITAR) return
      const g = e.target.closest(".trazo")
      if (!g) return
      const t = datosTrazos.trazos.find((x) => x.id === g.dataset.id)
      if (!t || (!t.nombre && !t.desc)) return
      L.DomEvent.stop(e)
      mostrarFicha({ n: tx(t.nombre || ""), tipo: tx(T.TIPO_TXT[t.clase || t.tipo]), r: t.desc, u: t.u && EN ? null : t.u }, null)
      if (t.tipo === "zona") capaTrazos.alternarZona(t.nombre)
    })

    // Qué se ve según el acercamiento: de lejos, regiones y ciudades; de cerca, todo.
    // Visibilidad por escala real del mapa (nivel de zoom de Leaflet), no por el tamaño de la ventana:
    // así el editor muestra exactamente lo que se ve en la web al mismo zoom. «Mostrar todo» es solo del editor.
    function zonas() {
      const z = map.getZoom()
      for (const t in E) lienzo.classList.toggle("oz-" + t, !verTodo && !escalaMapa && z < (+E[t].zoom || 0))
      lienzo.classList.toggle("lejos", !escalaMapa && z < 1.75) // mapa chico (pantallas angostas): letras menores
      lienzo.classList.toggle("todo", escalaMapa)
      lienzo.style.setProperty("--k", kObj())
    }
    map.on("zoomend", zonas)
    // con «Mostrar todo», cada cambio de zoom rehace los íconos a la escala nueva
    const reescalar = () => {
      marcas.forEach(({ m, l }) => {
        m.setIcon(crearIcono(l))
        if (m === elegida && m.getElement()) m.getElement().classList.add("mapa-elegido")
      })
    }
    map.on("zoomend", () => { if (escalaMapa) reescalar() })
    zonas()

    // Referencias: un recuadro en la barra derecha (pantallas anchas) y, en pantallas angostas, dentro del mapa.
    // Tocar una referencia muestra u oculta ese tipo de lugar.
    const presentes = new Set(lugares.map((l) => l.t))
    const ORDEN = [
      ["Asentamientos", ["capital", "ciudad", "arrasada", "pueblo", "aldea", "caserio"]],
      ["Otros lugares", ["castillo", "ruina", "templo", "sitio", "vecino", "extranjera"]],
      ["Nombres", ["region", "region2", "paraje"]],
    ]
    const muestra = (t) => ICONOS[t]
      ? `<span class="ref-ic">${ICONOS[t][2]}</span>`
      : `<span class="ref-ic ref-txt ref-${t}">${t === "region" ? "AB" : t === "region2" ? "ab" : "Ab"}</span>`
    let refHtml = `<h3 class="ref-titulo">${tx("Referencias")}</h3>`
    for (const [g, ts] of ORDEN) {
      const usados = ts.filter((t) => presentes.has(t))
      if (!usados.length) continue
      refHtml += `<p class="ref-grupo">${tx(g)}</p><ul>` + usados.map((t) =>
        `<li><button type="button" data-tipo="${t}" aria-pressed="true">${muestra(t)}<span>${esc(TIPOS[t] || t)}</span></button></li>`).join("") + "</ul>"
    }
    const capasUsadas = datosTrazos.capas.filter((c) => c.visible !== false && datosTrazos.trazos.some((t) => t.capa === c.id))
    if (capasUsadas.length) {
      refHtml += `<p class="ref-grupo">${tx("Caminos, fronteras y zonas")}</p><ul>` + capasUsadas.map((c) => {
        const ej = datosTrazos.trazos.find((t) => t.capa === c.id)
        return `<li><button type="button" data-capa="${esc(c.id)}" aria-pressed="true">${T.muestra(ej, datosTrazos)}<span>${esc(tx(c.nombre))}</span></button></li>`
      }).join("") + "</ul>"
    }
    const alternar = (t) => {
      const oculto = lienzo.classList.toggle("sin-" + t)
      document.querySelectorAll(`.mapa-ref button[data-tipo="${t}"]`).forEach((b) => b.setAttribute("aria-pressed", String(!oculto)))
    }
    const alternarCapa = (id) => {
      const oculto = !capasOcultas.has(id)
      oculto ? capasOcultas.add(id) : capasOcultas.delete(id)
      pintar()
      document.querySelectorAll(`.mapa-ref button[data-capa="${id}"]`).forEach((b) => b.setAttribute("aria-pressed", String(!oculto)))
    }
    const conectar = (raiz) => {
      raiz.querySelectorAll("button[data-tipo]").forEach((b) => b.addEventListener("click", () => alternar(b.dataset.tipo)))
      raiz.querySelectorAll("button[data-capa]").forEach((b) => b.addEventListener("click", () => alternarCapa(b.dataset.capa)))
    }
    const barraDer = document.querySelector(".sidebar.right")
    if (barraDer) {
      barraDer.querySelector(".mapa-referencias")?.remove()
      const caja = document.createElement("div")
      caja.className = "mapa-referencias mapa-ref"
      // la lista va envuelta: scrollea por dentro del marco y el título queda fijo
      caja.innerHTML = refHtml.replace("</h3>", '</h3><div class="ref-lista">') + "</div>"
      const toc = barraDer.querySelector(".toc")
      toc ? toc.after(caja) : barraDer.appendChild(caja)
      conectar(caja)
    }
    const RefControl = L.Control.extend({
      onAdd() {
        const d = L.DomUtil.create("details", "mapa-ref mapa-ref-control")
        d.innerHTML = `<summary>${tx("Referencias")}</summary>` + refHtml.replace(/<h3[^>]*>.*?<\/h3>/, "")
        L.DomEvent.disableClickPropagation(d)
        L.DomEvent.disableScrollPropagation(d)
        conectar(d)
        return d
      },
    })
    new RefControl({ position: "bottomleft" }).addTo(map)

    const buscar = barra.querySelector(".mapa-buscar")
    buscar.addEventListener("change", () => {
      const m = porNombre[buscar.value.trim().toLowerCase()]
      if (!m) return
      map.flyTo(m.getLatLng(), Math.max(map.getZoom(), map.getMinZoom() + 1.5))
      map.once("moveend", () => m.fire("click"))
    })
    // Dos reguladores del dibujo de fondo (cuánto se ve y cuánto sepia), en la barra y siempre disponibles.
    // Guardan un juego de valores para la vista normal y otro para «Mostrar todo»; el navegador los recuerda.
    const AJ = "mapa-dibujo"
    let aj = { normal: { op: 100, sep: 0 }, todo: { op: 60, sep: 40 } }
    try { const g = JSON.parse(localStorage.getItem(AJ) || "{}"); if (g.normal) Object.assign(aj.normal, g.normal); if (g.todo) Object.assign(aj.todo, g.todo) } catch (e) {}
    const ajuste = barra.querySelector(".mapa-ajustes")
    const aplicarAj = () => {
      const v = aj[escalaMapa ? "todo" : "normal"]
      lienzo.style.setProperty("--dibujo-op", v.op / 100)
      lienzo.style.setProperty("--dibujo-sep", v.sep / 100)
      ajuste.querySelectorAll("input").forEach((i) => { i.value = v[i.dataset.k]; i.nextElementSibling.textContent = v[i.dataset.k] + "%" })
    }
    ajuste.querySelectorAll("input").forEach((i) => i.addEventListener("input", () => {
      aj[escalaMapa ? "todo" : "normal"][i.dataset.k] = +i.value
      aplicarAj()
      try { localStorage.setItem(AJ, JSON.stringify(aj)) } catch (e) {}
    }))
    aplicarAj()
    const todo = barra.querySelector(".mapa-todo")
    todo.addEventListener("click", () => {
      escalaMapa = !escalaMapa
      todo.setAttribute("aria-pressed", escalaMapa)
      aplicarAj()
      zonas(); reescalar(); pintar()
    })
    const completa = barra.querySelector(".mapa-completa")
    completa.addEventListener("click", () => {
      const on = el.classList.toggle("pantalla-completa")
      completa.setAttribute("aria-pressed", on)
      completa.textContent = tx(on ? "Salir de pantalla completa" : "Pantalla completa")
      setTimeout(() => map.invalidateSize(), 50)
    })
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && el.classList.contains("pantalla-completa") && !EDITAR) completa.click()
    })
    return { map, svg, lienzo, el, W, H, Z, datos: datosTrazos, lugares, pintar, porNombre, EDITAR, E, aplicarEstilos, moverNombre, marcas, ICONOS, FUENTES, POS, agregarMarca, crearIcono,
      verTodo: (v) => { if (v === undefined) return verTodo; verTodo = !!v; zonas(); pintar() } }
  }

  const lugares0 = (d) => (Array.isArray(d) ? d : d.lugares)
  async function iniciar() {
    const el = document.getElementById("mapa-reino")
    if (!el || el.dataset.listo) return
    el.dataset.listo = "1"
    try {
      await cargarLeaflet()
      const datos = await fetch(conV(BASE + (EN ? "lugares-en.json" : "lugares.json"))).then((r) => r.json())
      const opc = (n) => fetch(conV(BASE + n)).then((r) => (r.ok ? r.json() : null)).catch(() => null)
      const [trazos, estilos] = await Promise.all([opc("trazos.json"), opc("estilos.json")])
      const ctx = armar(el, datos, trazos, estilos)
      if (!ctx.EDITAR) window.MAPA_VIAJE.iniciar(ctx, EN)
      el._ctx = ctx
      el.dispatchEvent(new Event("mapa-listo"))
      // continuidad con los planos de ciudad (planos/niveles.js); si no están, el mapa queda solo
      if (!ctx.EDITAR) {
        if (window.NIVELES) window.NIVELES.iniciar()
        else cargar("script", { src: conV(SITIO + "planos/niveles.js") }).catch(() => {})
      }
      const foco = window.MAPA_FOCO && lugares0(datos).find((l) => l.n === window.MAPA_FOCO); window.MAPA_FOCO = ""
      if (foco) setTimeout(() => { el.dispatchEvent(new Event("pointerdown")); ctx.map.invalidateSize({ animate: false }); ctx.map.setView(ctx.map.unproject([foco.x, foco.y], ctx.Z), 4, { animate: false }); const mk = ctx.porNombre[foco.n.toLowerCase()]; if (mk) mk.fire("click") }, 900)
      if (ctx.EDITAR) {
        await cargar("script", { src: BASE + "editor.js?t=" + Date.now() })
        window.MAPA_EDITOR.iniciar(ctx)
      }
    } catch (e) {
      el.textContent = tx("No se pudo cargar el mapa.")
      delete el.dataset.listo
    }
  }
  window.MAPA_INICIAR = iniciar
  // seguro: si algo saca del <head> los estilos del mapa mientras hay un mapa en pantalla, se reponen
  new MutationObserver(() => {
    if (leaflet && document.querySelector(".mapa-lienzo")) reponerEstilos()
  }).observe(document.head, { childList: true })
  if (document.readyState !== "loading") iniciar()
  else document.addEventListener("DOMContentLoaded", iniciar)
})()
