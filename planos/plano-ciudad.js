/* Planos de ciudad dentro de los artículos (2026-12-04). Lo agrega scripts/web/planos.py a todas las páginas.
   Busca <div class="plano-ciudad" data-ciudad="arabel" [data-foco="12,13"]> y, recién cuando entra en pantalla,
   carga Leaflet (mapa/leaflet), las teselas y los locales del plano (planos/<ciudad>/).
   - Artículo de la ciudad: plano entero, leyenda plegable por categoría y, al lado de cada enlace del texto a
     un local con marca, un botón que lleva el plano hasta él.
   - Artículo de un local (data-foco): plano chico centrado en sus marcas, resaltadas.
   El plano no atrapa la rueda ni el dedo hasta que se lo toca; botón de pantalla completa.
   Funciona con la navegación sin recarga de Quartz (evento "nav"). */
(function () {
  "use strict"
  const yo = document.currentScript && document.currentScript.src
  if (!yo) return
  const RAIZ = yo.replace(/planos\/plano-ciudad\.js.*$/, "")
  const V = (yo.match(/[?&]v=([^&]+)/) || [])[1] || ""
  // en las páginas en inglés: rótulos en inglés, medidas en pies y los locales de locales-en.json (scripts/web/planos.py ingles)
  const EN = document.documentElement.lang === "en", _ = (es, en) => (EN ? en : es)
  const conV = (u) => u + (V ? (u.includes("?") ? "&" : "?") + "v=" + V : "")

  const P = { perg: "#FCFAF6", tinta: "#262040", viol: "#3D3265", oro: "#B08D3C", oroO: "#8A6A1F",
    oroC: "#D9B56C", marfil: "#F3EAD9", gran: "#6B2A3A" }
  // mismas categorías y colores que el visor de Codex (Arabel - copia/lector.js)
  const CATS = {
    gobierno: [_("Gobierno y guarnición", "Government and garrison"), P.gran, P.tinta, P.perg],
    puerta: [_("Puertas", "Gates"), P.tinta, P.tinta, P.perg],
    templo: [_("Templos y santuarios", "Temples and shrines"), P.viol, P.tinta, P.perg],
    casa: [_("Casas nobles y mercantes", "Noble and merchant houses"), P.oro, P.tinta, P.tinta],
    posada: [_("Posadas", "Inns"), P.oroC, P.tinta, P.tinta],
    pension: [_("Pensiones", "Boarding houses"), P.marfil, P.oroO, P.tinta],
    taberna: [_("Tabernas", "Taverns"), P.perg, P.gran, P.gran],
    comida: [_("Comedores", "Eateries"), P.marfil, P.gran, P.gran],
    festhall: [_("Casas de placer", "Festhalls"), P.perg, P.viol, P.viol],
    tienda: [_("Tiendas y oficios", "Shops and trades"), P.perg, P.tinta, P.tinta],
    servicio: [_("Servicios", "Services"), P.marfil, P.viol, P.viol],
    mercado: [_("Mercados", "Markets"), P.oro, P.oroO, P.perg],
    almacen: [_("Almacenes y corrales", "Warehouses and yards"), P.oroO, P.tinta, P.perg],
    otro: [_("Otros", "Other"), P.perg, P.oroO, P.oroO],
  }
  const esc = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c])

  function cargar(tag, attrs) {
    return new Promise((ok, mal) => {
      const e = document.createElement(tag)
      Object.assign(e, attrs)
      e.onload = ok; e.onerror = mal
      document.head.appendChild(e)
    })
  }
  // Devuelve una promesa: sin los estilos el recuadro mide cero y el mapa se arma en blanco (visto en el sitio real, 2026-12-24)
  function estilos() {
    return Promise.all([["plano-ciudad-leaflet", RAIZ + "mapa/leaflet/leaflet.css"],
      ["plano-ciudad-css", conV(RAIZ + "planos/plano-ciudad.css")]].map(([id, href]) => {
      let l = document.getElementById(id)
      if (!l) {
        l = document.createElement("link")
        l.id = id; l.rel = "stylesheet"; l.href = href
        l._lista = new Promise((ok) => { l.onload = l.onerror = ok; setTimeout(ok, 15000) })
        document.head.appendChild(l)
      }
      return l._lista
    }))
  }
  let leaflet = null
  function cargarLeaflet() {
    if (window.L) return Promise.resolve()
    // una sola copia de Leaflet en la página: la comparte con el mapa del reino
    leaflet = leaflet || (window.L ? Promise.resolve() : (window.LEAFLET_CARGA = window.LEAFLET_CARGA || cargar("script", { src: RAIZ + "mapa/leaflet/leaflet.js" })))
    return leaflet
  }
  const datos = {}
  function cargarCiudad(c) {
    datos[c] = datos[c] || Promise.all([
      fetch(conV(RAIZ + `planos/${c}/plano.json`)).then((r) => r.json()),
      fetch(conV(RAIZ + `planos/${c}/${_("locales", "locales-en")}.json`)).then((r) => r.json()),
      // inmediaciones (scripts/web/plano_fondo.py): opcional
      fetch(conV(RAIZ + `planos/${c}/fondo/fondo.json`)).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([p, l, f]) => { p._fondo = f; if (EN) { p.articulo = l.articulo; l = l.locales } return [p, l] })
    return datos[c]
  }
  // ruta de la página actual, igual que la columna «art» de locales.json
  function paginaActual() {
    try {
      const p = decodeURIComponent(new URL(location.href).pathname)
      const r = decodeURIComponent(new URL(RAIZ).pathname)
      return p.slice(r.length).replace(/\.html$/, "").replace(/\/$/, "")
    } catch (e) { return "" }
  }

  function icono(l, d, sel) {
    const [, f, b, t] = CATS[l.cat] || CATS.otro
    const fs = Math.max(8, Math.round(d * (l.n.length > 2 ? 0.38 : 0.48)))
    return L.divIcon({ className: "pc-ic" + (l.principal ? " pc-pri" : ""), iconSize: [d, d], iconAnchor: [d / 2, d / 2], popupAnchor: [0, -d / 2],
      html: `<div class="pc-marca${sel ? " sel" : ""}" style="width:${d}px;height:${d}px;background:${f};border-color:${b};color:${t};font-size:${fs}px">${esc(l.n)}</div>` })
  }

  function armar(el, plano, locales) {
    const foco = (el.dataset.foco || "").split(",").filter(Boolean)
    const aqui = paginaActual()
    const grande = !foco.length
    el.classList.add(grande ? "pc-grande" : "pc-chico")
    // barra como la del mapa del reino (buscar, reguladores del dibujo, pantalla completa); el plano chico de un
    // local se queda con el botón ⛶
    const barra = grande ? `<div class="pc-herr">
        <input type="search" class="pc-buscar" placeholder="${_("Buscar un local…", "Find a place…")}" aria-label="${_("Buscar un local", "Find a place")}" list="pc-lista-${esc(plano.ciudad)}">
        <datalist id="pc-lista-${esc(plano.ciudad)}">${locales.filter((l) => l.x != null).map((l) => `<option value="${esc(l.n + " · " + l.nombre)}">`).join("")}</datalist>
        <div class="pc-ajustes">
          <label>${_("Dibujo", "Drawing")} <input type="range" min="20" max="100" step="5" data-k="op" aria-label="${_("Intensidad del dibujo", "Drawing intensity")}"><output></output></label>
          <label>Sepia <input type="range" min="0" max="100" step="5" data-k="sep" aria-label="${_("Tono sepia del dibujo", "Sepia tone of the drawing")}"><output></output></label>
        </div>
        <button type="button" class="pc-boton pc-completa" aria-pressed="false">${_("Pantalla completa", "Full screen")}</button>
      </div>` : ""
    // referencias en la barra izquierda: solo en el plano grande y solo en pantalla completa (pedido del usuario,
    // 2026-12-05); por categoría, como la leyenda de abajo del plano
    const refs = grande ? `<aside class="pc-refs" aria-label="${_("Referencias del plano", "Key to the plan")}"><h3>${_("Referencias", "Key")}</h3>` +
      Object.keys(CATS).filter((c) => locales.some((l) => (CATS[l.cat] ? l.cat : "otro") === c)).map((c) => {
        const [et, f, b] = CATS[c]
        const ls = locales.filter((l) => (CATS[l.cat] ? l.cat : "otro") === c)
        return `<div class="pc-grupo"><div class="pc-cat"><span class="pc-punto" style="background:${f};border-color:${b}"></span>${et}</div><ol>` +
          ls.map((l) => `<li><button type="button" data-n="${esc(l.n)}"${l.x == null ? " disabled" : ""}><span class="pc-num">${esc(l.n)}</span>${esc(l.nombre)}</button></li>`).join("") +
          "</ol></div>"
      }).join("") + "</aside>" : ""
    el.innerHTML = barra + `<div class="pc-cuerpo">${refs}<div class="pc-marco"><div class="pc-lienzo"></div>
      <div class="pc-velo" role="button" tabindex="0"><span>${_("Toca el plano para explorarlo", "Tap the plan to explore it")}</span></div>
      ${grande ? "" : `<button class="pc-pantalla" type="button" title="${_("Pantalla completa", "Full screen")}" aria-label="${_("Pantalla completa", "Full screen")}">⛶</button>`}</div></div>`
    const lienzo = el.querySelector(".pc-lienzo")
    const W = plano.ancho, H = plano.alto, lim = [[-H, 0], [0, W]]
    const F = plano._fondo
    const ext = F ? [[-F.encuadre[3], F.encuadre[0]], [-F.encuadre[1], F.encuadre[2]]] : null
    if (F) el.style.setProperty("--pc-ar", `${F.encuadre[2] - F.encuadre[0]} / ${F.encuadre[3] - F.encuadre[1]}`)
    const mapa = L.map(lienzo, { crs: L.CRS.Simple, minZoom: -5, maxZoom: 2, zoomSnap: 0, zoomDelta: 0.5, wheelPxPerZoomLevel: 120,
      attributionControl: false, scrollWheelZoom: false, dragging: false, tap: false, touchZoom: false,
      doubleClickZoom: false, boxZoom: false, keyboard: false })
    L.tileLayer(RAIZ + `planos/${plano.ciudad}/mosaicos/{z}/{x}/{y}.webp?t=${plano.version}`, {
      tileSize: 256, minZoom: -5, maxZoom: 2, minNativeZoom: plano.zmin_nativo ?? -2, maxNativeZoom: plano.zmax_nativo ?? 2, noWrap: true, bounds: lim,
      keepBuffer: 3 }).addTo(mapa)
    // Inmediaciones (pedido del usuario, 2026-12-05): con el zoom más alejado se ve la ilustración entera de la
    // ciudad y sus alrededores (encaja con la muralla del plano); al acercarse, el plano aparece encima y la
    // ilustración queda muy atenuada como fondo, con el interior de la muralla en blanco (fondo.webp). Las teselas
    // se mezclan con «multiply», así su papel deja ver el fondo.
    if (F) {
      const fu = (n) => RAIZ + `planos/${plano.ciudad}/fondo/${n}.webp?t=${F.version}`
      mapa.createPane("pcFondo").style.zIndex = 150
      mapa.createPane("pcVista").style.zIndex = 250
      L.imageOverlay(fu("fondo"), ext, { pane: "pcFondo", interactive: false }).addTo(mapa)
      L.imageOverlay(fu("vista"), ext, { pane: "pcVista", interactive: false }).addTo(mapa)
      lienzo.classList.add("pc-con-fondo")
    }
    // Nombres de los caminos (plano.caminos, en px del plano), con el sistema del mapa del reino (trazos.js):
    // texto sobre el trazo, EB Garamond cursiva, tamaño fijo en pantalla y halo de papel. Pedido del usuario, 2026-12-09.
    if (plano.caminos && plano.caminos.length) {
      const NS = "http://www.w3.org/2000/svg"
      const sv = document.createElementNS(NS, "svg")
      sv.setAttribute("viewBox", `0 0 ${W} ${H}`)
      sv.setAttribute("preserveAspectRatio", "none")
      mapa.createPane("pcCaminos").style.zIndex = 450
      mapa.getPane("pcCaminos").style.pointerEvents = "none"
      L.svgOverlay(sv, lim, { pane: "pcCaminos", interactive: false }).addTo(mapa)
      const rotular = () => {
        if (!Number.isFinite(mapa.getZoom())) return      // todavía sin encuadre: rotula el primer zoomend
        const k = 1 / 2 ** mapa.getZoom(), tam = 14 * k
        sv.innerHTML = plano.caminos.map((c, i) => {
          if (c.calle) {
            const largo = c.largo = c.largo || c.puntos.reduce((s, q, j, a) => s + (j ? Math.hypot(q[0] - a[j - 1][0], q[1] - a[j - 1][1]) : 0), 0)
            const lado = Math.min(c.pos, 100 - c.pos) / 50 * largo
            if (mapa.getZoom() < -1 || lado < c.nombre.length * tam * 0.5) return ""
          }
          const id = `pc-cam-${plano.ciudad}-${i}`
          return `<path id="${id}" d="M${c.puntos.map((q) => q.join(",")).join("L")}" fill="none" stroke="none"/>` +
            `<text font-size="${tam.toFixed(2)}" dy="${(tam * 0.35).toFixed(2)}" font-family="'EB Garamond', Georgia, serif" ` +
            `font-style="italic" font-weight="500" letter-spacing="${(tam * 0.04).toFixed(2)}" fill="#262040" ` +
            `stroke="#fcfaf6" stroke-width="${(3 * k).toFixed(2)}" paint-order="stroke" stroke-linejoin="round">` +
            `<textPath href="#${id}" startOffset="${c.pos ?? 50}%" text-anchor="middle">${esc(c.nombre)}</textPath></text>`
        }).join("")
      }
      rotular()
      mapa.on("zoomend", rotular)
    }
    const marcoLim = L.latLngBounds(ext || lim)
    mapa.setMaxBounds(F ? marcoLim.pad(0.02) : [[-H * 1.15, -W * 0.15], [H * 0.15, W * 1.15]])
    // zoom mínimo: el encuadre entero (la ilustración, o el plano si no hay fondo); se recalcula si cambia el marco
    const zMin = () => mapa.getBoundsZoom(marcoLim)
    mapa.setMinZoom(zMin())
    mapa.on("resize", () => {
      const lejos = mapa.getZoom() - mapa.getMinZoom() < 0.05
      mapa.setMinZoom(-5); mapa.setMinZoom(zMin())
      if (lejos) mapa.fitBounds(marcoLim, { animate: false })
      redibujar(); fundido(mapa.getZoom())
    })
    // fundido ilustración → plano: t = 0 en el zoom más alejado, 1 a partir de un nivel y cuarto más cerca
    const fundido = (z) => {
      const t = F ? Math.min(1, Math.max(0, (z - mapa.getMinZoom() - 0.25) / 1)) : 1
      lienzo.style.setProperty("--pc-t", t)
      // en los dos niveles más alejados se ven solo los lugares principales (campo «principal» de locales.json) y, en el
      // plano chico, la marca del artículo (pedidos del usuario, 2026-12-09 y 2026-12-26)
      lienzo.classList.toggle("pc-lejos", t < 0.5 || z - mapa.getMinZoom() < 2)
    }
    mapa.on("zoomanim", (e) => fundido(e.zoom))
    mapa.on("zoomend", () => fundido(mapa.getZoom()))

    // activar con un toque; la rueda se suelta al salir del plano
    const activo = (si) => {
      if (el.dataset.libre) si = true      // dentro del atlas la rueda ya anda sin tocar el mapa
      el.classList.toggle("pc-activo", si)
      for (const h of [mapa.dragging, mapa.touchZoom, mapa.doubleClickZoom, mapa.boxZoom, mapa.keyboard]) si ? h.enable() : h.disable()
      si ? mapa.scrollWheelZoom.enable() : mapa.scrollWheelZoom.disable()
    }
    const velo = el.querySelector(".pc-velo")
    velo.addEventListener("click", (e) => {
      activo(true)
      // si el toque cayó sobre una marca, se abre en el mismo clic
      const ic = document.elementsFromPoint(e.clientX, e.clientY).map((q) => q.closest(".pc-ic")).find((q) => q && el.contains(q))
      const m = ic && Object.values(marcas).find((q) => q.getElement() === ic)
      if (m) { e.stopPropagation(); m.openPopup() }
    })
    velo.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activo(true) } })
    el.addEventListener("mouseleave", () => { if (!el.classList.contains("pc-full")) activo(false) })

    // pantalla completa (por CSS: anda igual en el celular)
    const bPant = el.querySelector(grande ? ".pc-completa" : ".pc-pantalla")
    const pantalla = (si) => {
      el.classList.toggle("pc-full", si)
      document.documentElement.classList.toggle("pc-sin-scroll", si)
      if (grande) {
        bPant.textContent = si ? _("Salir de pantalla completa", "Exit full screen") : _("Pantalla completa", "Full screen")
        bPant.setAttribute("aria-pressed", si)
      } else {
        bPant.textContent = si ? "✕" : "⛶"
        bPant.title = si ? _("Salir de pantalla completa", "Exit full screen") : _("Pantalla completa", "Full screen")
      }
      activo(si)
      setTimeout(() => mapa.invalidateSize(), 50)
    }
    bPant.addEventListener("click", () => pantalla(!el.classList.contains("pc-full")))
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && el.classList.contains("pc-full")) pantalla(false) })

    // reguladores del dibujo (intensidad y sepia), como en el mapa del reino; el navegador los recuerda
    if (grande) {
      const AJ = "plano-dibujo"
      const aj = { op: 100, sep: 0 }
      try { Object.assign(aj, JSON.parse(localStorage.getItem(AJ) || "{}")) } catch (e) {}
      const ajs = el.querySelectorAll(".pc-ajustes input")
      const aplicarAj = () => {
        lienzo.style.setProperty("--dibujo-op", aj.op / 100)
        lienzo.style.setProperty("--dibujo-sep", aj.sep / 100)
        ajs.forEach((i) => { i.value = aj[i.dataset.k]; i.nextElementSibling.textContent = aj[i.dataset.k] + "%" })
      }
      ajs.forEach((i) => i.addEventListener("input", () => {
        aj[i.dataset.k] = +i.value; aplicarAj()
        try { localStorage.setItem(AJ, JSON.stringify(aj)) } catch (e) {}
      }))
      aplicarAj()
      const buscar = el.querySelector(".pc-buscar")
      buscar.addEventListener("change", () => {
        const v = buscar.value.trim().toLowerCase(); if (!v) return
        const l = locales.find((x) => x.x != null && ((x.n + " · " + x.nombre).toLowerCase() === v || x.nombre.toLowerCase() === v || x.n === v))
          || locales.find((x) => x.x != null && x.nombre.toLowerCase().includes(v))
        if (l) { activo(true); ir(l.n) }
      })
    }

    // escala
    if (plano.pies_por_px) {
      const d = L.DomUtil.create("div", "pc-escala")
      const Esc = L.Control.extend({ options: { position: "bottomleft" }, onAdd: () => d })
      new Esc().addTo(mapa)
      const upd = () => {
        const pxPorM = Math.pow(2, mapa.getZoom()) / (plano.pies_por_px * 0.3048)
        if (EN) {
          const pxPorPie = pxPorM * 0.3048, p = [50, 100, 200, 300, 500, 1000, 2000, 3000].find((x) => x * pxPorPie >= 60) || 3000
          d.innerHTML = `<div class="pc-barra" style="width:${(p * pxPorPie).toFixed(0)}px"></div>${p.toLocaleString("en-US")} ft.`
          return
        }
        const m = [25, 50, 100, 200, 250, 500, 1000].find((x) => x * pxPorM >= 60) || 1000
        d.innerHTML = `<div class="pc-barra" style="width:${(m * pxPorM).toFixed(0)}px"></div>${m} m`
      }
      mapa.on("zoomend", upd); upd()
    }
    const Rosa = L.Control.extend({ options: { position: "topleft" }, onAdd() {
      const d = L.DomUtil.create("div", "pc-rosa"); d.innerHTML = "▲<br>N"; d.title = _("Norte", "North"); return d } })
    new Rosa().addTo(mapa)

    // marcas
    const marcas = {}
    const tam = () => Math.max(14, Math.min(34, Math.round(38 * Math.pow(2, mapa.getZoom()))))
    for (const l of locales) {
      if (l.x == null || l.y == null) continue
      const sel = foco.includes(l.n)
      const m = L.marker([-l.y, l.x], { icon: icono(l, 20, sel), keyboard: false, zIndexOffset: sel ? 1000 : l.principal ? 500 : 0 })
      m.bindPopup(() => {
        const [et] = CATS[l.cat] || CATS.otro
        const enlace = l.art && l.art !== aqui
          ? `<a class="pc-ir internal" href="${RAIZ + l.art.split("/").map(encodeURIComponent).join("/")}">${_("Leer el artículo →", "Read the article →")}</a>` : ""
        // página propia del lugar, fuera del códice (p. ej. la Ciudadela por dentro): sin la navegación interna de Quartz
        const pagina = l.pag
          ? `<a class="pc-ir pc-pag" data-router-ignore href="${RAIZ + l.pag}">${esc(l.pag_t || _("Ver el plano", "See the plan"))} →</a>` : ""
        return `<div class="pc-pop-n">${esc(l.n)} · ${esc(et)}</div><div class="pc-pop-t">${esc(l.nombre)}</div>` +
          `<div class="pc-pop-r">${esc(l.rubro)}</div>${pagina}${enlace}`
      }, { maxWidth: 260 })
      // nombre y rubro al pasar el mouse, sin tener que ir a las referencias
      m.bindTooltip(`<span class="pc-tip-n">${esc(l.nombre)}</span>` + (l.rubro ? `<span class="pc-tip-r">${esc(l.rubro)}</span>` : ""),
        { direction: "top", offset: [0, -9], className: "pc-tip" })
      m._l = l; m._sel = sel
      m.addTo(mapa)
      marcas[l.n] = m
    }
    // «principal» es [dx, dy], en px del plano: del lugar al borde del edificio, hacia donde se corre el número de lejos para no
    // taparlo ([0, 0] = no se corre). Al acercarse vuelve a su sitio. De lejos no bajan de 24 px.
    const corrido = (m, d) => {
      const [dx, dy] = m._l.principal, n = Math.hypot(dx, dy), z = mapa.getZoom()
      if (!n) return [0, 0]
      const k = Math.min(1, Math.max(0, 1 - (z - mapa.getMinZoom()) / 2)), c = (2 ** z * n + d / 2 + 2) * k / n
      return [Math.round(dx * c), Math.round(dy * c)]
    }
    const redibujar = () => {
      const t = tam()
      for (const m of Object.values(marcas)) {
        const p = m._l.principal, d = m._sel ? Math.max(24, Math.round(t * 1.35)) : p ? Math.max(24, t) : t
        const ic = icono(m._l, d, m._sel)
        if (!p) { m.setIcon(ic); continue }
        const [x, y] = corrido(m, d), a = m._corr
        ic.options.popupAnchor = [x, y - d / 2]; ic.options.tooltipAnchor = [x, y]
        m.setIcon(ic)
        const e = m._icon && m._icon.firstElementChild
        if (!e) continue
        e.style.transform = `translate(${x}px,${y}px)`
        if (a && (a[0] !== x || a[1] !== y)) e.animate([{ transform: `translate(${a[0]}px,${a[1]}px)` }, { transform: `translate(${x}px,${y}px)` }], { duration: 200, easing: "ease-out" })
        m._corr = [x, y]
      }
    }
    mapa.on("zoomend", redibujar)

    // La tarjeta de una marca no se come la rueda (2026-12-24): al abrirse corre el mapa y puede quedar debajo del
    // puntero; ahí la rueda bajaba la página y soltaba el plano. Se cierra y el zoom sigue hacia esa marca, mientras
    // el puntero no se mueva.
    let ancla = null
    lienzo.parentElement.addEventListener("wheel", (e) => {
      if (!e.isTrusted || !mapa.scrollWheelZoom.enabled()) return
      const tarj = e.target.closest && e.target.closest(".leaflet-popup")
      if (tarj) {
        const m = Object.values(marcas).find((x) => x.isPopupOpen())
        ancla = m ? { x: e.clientX, y: e.clientY, m } : null
        mapa.closePopup()
      } else if (!ancla || Math.hypot(e.clientX - ancla.x, e.clientY - ancla.y) > 14) { ancla = null; return }
      e.preventDefault(); e.stopImmediatePropagation()
      const r = lienzo.getBoundingClientRect(), q = ancla ? mapa.latLngToContainerPoint(ancla.m.getLatLng()) : { x: e.clientX - r.left, y: e.clientY - r.top }
      lienzo.dispatchEvent(new WheelEvent("wheel", { deltaY: e.deltaY, deltaMode: e.deltaMode, clientX: r.left + q.x, clientY: r.top + q.y, bubbles: true, cancelable: true }))
    }, { capture: true, passive: false })

    // encuadre inicial
    const encuadrar = (todo) => {
    // todo: el plano entero, en su zoom más lejano. Así se entra desde el mapa del reino (niveles.js; pedido del usuario, 2026-12-24)
    if (todo === true) { mapa.fitBounds(marcoLim, { animate: false }); return }
    const enFoco = foco.map((n) => marcas[n]).filter(Boolean)
    if (enFoco.length) {
      const b = L.latLngBounds(enFoco.map((m) => m.getLatLng()))
      mapa.fitBounds(b, { padding: [50, 50], maxZoom: 0, animate: false })
    } else if (!F && Object.keys(marcas).length) {
      // sin ilustración de fondo (plano del Atlas, con campo alrededor): arranca encuadrando la ciudad, es decir
      // las marcas; se puede alejar hasta el plano entero. Cuenta también adónde se corren los números principales, con
      // lugar para su círculo: si no, el de la Ciudadela quedaba cortado contra el borde (2026-12-26)
      const b = L.latLngBounds(Object.values(marcas).map((m) => m.getLatLng()))
      for (const m of Object.values(marcas)) if (m._l.principal) b.extend([-(m._l.y + m._l.principal[1]), m._l.x + m._l.principal[0]])
      mapa.fitBounds(b, { padding: [38, 38], animate: false })
    } else mapa.fitBounds(marcoLim, { animate: false })
    }
    encuadrar()
    redibujar()
    fundido(mapa.getZoom())

    const panel = el.querySelector(".pc-refs")
    const marcarRef = (n) => {
      if (!panel) return
      panel.querySelectorAll("button.activo").forEach((b) => b.classList.remove("activo"))
      const b = panel.querySelector(`button[data-n="${CSS.escape(n)}"]`)
      if (b) { b.classList.add("activo"); if (el.classList.contains("pc-full")) b.scrollIntoView({ block: "nearest" }) }
    }
    if (panel) {
      panel.addEventListener("click", (e) => { const b = e.target.closest("button[data-n]"); if (b) ir(b.dataset.n) })
      for (const m of Object.values(marcas)) m.on("click", () => marcarRef(m._l.n))
    }
    const ir = (n) => {
      const m = marcas[n]; if (!m) return
      for (const f of Object.values(el._fortalezas || {})) f.cierra()      // si hay un edificio abierto encima, se cierra
      marcarRef(n)
      mapa.flyTo(m.getLatLng(), Math.max(mapa.getZoom(), 0.5), { duration: 0.6 })
      setTimeout(() => m.openPopup(), 650)
    }

    if (foco.length && plano.articulo && plano.articulo !== aqui) {
      const a = document.createElement("a")
      a.className = "pc-ciudad internal"
      a.href = RAIZ + plano.articulo.split("/").map(encodeURIComponent).join("/") + "#plano-de-la-ciudad"
      a.textContent = _(`Plano completo de ${plano.nombre} →`, `Full plan of ${plano.nombre} →`)
      el.appendChild(a)
    }
    el._mapa = mapa
    el._ir = ir
    el._activo = activo
    el._encuadrar = encuadrar
    el._pxMilla = 5280 / (plano.pies_por_px || 1.0936)      // px del plano (zoom 0) por milla: para empalmar escalas con el reino
    el._completa = (si) => { if (si !== el.classList.contains("pc-full")) pantalla(si) }
    if (el._pendiente) { ir(el._pendiente); el._pendiente = null }
  }

  // ir a una marca: si el plano todavía no se armó, queda pendiente para cuando se arme
  function irA(el, n) {
    el.scrollIntoView({ behavior: "smooth", block: "center" })
    if (el._ir) setTimeout(() => el._ir(n), 400)
    else el._pendiente = n
  }

  // leyenda y botones del texto: se arman enseguida, sin esperar a Leaflet ni a las teselas
  function enlaces(el, plano, locales) {
    const aqui = paginaActual()
    {
      // leyenda plegable, por categoría, como la clave de un plano impreso
      const usadas = Object.keys(CATS).filter((c) => locales.some((l) => (CATS[l.cat] ? l.cat : "otro") === c))
      const ley = document.createElement("details")
      ley.className = "pc-leyenda"
      ley.innerHTML = `<summary>${_("Referencias del plano", "Key to the plan")} (${locales.length})</summary>` + usadas.map((c) => {
        const [et, f, b] = CATS[c]
        const ls = locales.filter((l) => (CATS[l.cat] ? l.cat : "otro") === c)
        return `<div class="pc-grupo"><div class="pc-cat"><span class="pc-punto" style="background:${f};border-color:${b}"></span>${et}</div><ol>` +
          ls.map((l) => `<li><button type="button" data-n="${esc(l.n)}"${l.x == null ? " disabled" : ""}><span class="pc-num">${esc(l.n)}</span>${esc(l.nombre)}</button></li>`).join("") +
          "</ol></div>"
      }).join("")
      ley.addEventListener("click", (e) => {
        const b = e.target.closest("button[data-n]"); if (!b) return
        irA(el, b.dataset.n)
      })
      ;(el.closest(".nv") || el).after(ley)

      // botón «en el plano» al lado de los enlaces del texto a locales con marca
      const porArt = {}
      for (const l of locales) if (l.art && l.art !== aqui && l.x != null) (porArt[l.art] = porArt[l.art] || []).push(l.n)
      const art = el.closest("article") || document
      for (const a of art.querySelectorAll("a.internal[href]")) {
        if (a.closest(".plano-ciudad, .pc-leyenda, .callout, section[data-footnotes]") || a.nextElementSibling?.classList.contains("pc-ver")) continue
        let ruta
        try { ruta = decodeURIComponent(new URL(a.href).pathname).slice(decodeURIComponent(new URL(RAIZ).pathname).length).replace(/\.html$/, "") } catch (e) { continue }
        const ns = porArt[ruta]; if (!ns) continue
        const b = document.createElement("button")
        b.type = "button"; b.className = "pc-ver"; b.title = _("Ver en el plano", "See on the plan"); b.setAttribute("aria-label", b.title)
        b.textContent = "⌖"
        b.addEventListener("click", () => irA(el, ns[0]))
        a.after(b)
      }
    }
  }

  const arma = (el) => Promise.all([cargarLeaflet(), cargarCiudad(el.dataset.ciudad), estilos()]).then(([, [plano, locales]]) => armar(el, plano, locales))
  // para planos/niveles.js: arma un plano suelto, sin leyenda ni botones en el texto
  window.PLANO_CIUDAD = { montar(el) { el.dataset.listo = el.dataset.enlaces = "1"; return arma(el) } }

  let obs = null
  function iniciar() {
    const els = [...document.querySelectorAll(".plano-ciudad[data-ciudad]")].filter((e) => !e.dataset.listo && !e.closest(".popover"))
    if (!els.length) return
    estilos()
    for (const el of els) if (!el.dataset.foco && !el.dataset.enlaces) {
      el.dataset.enlaces = "1"
      cargarCiudad(el.dataset.ciudad).then(([plano, locales]) => enlaces(el, plano, locales)).catch(() => {})
    }
    obs && obs.disconnect()
    obs = new IntersectionObserver((ents) => {
      for (const ent of ents) {
        if (!ent.isIntersecting) continue
        const el = ent.target
        obs.unobserve(el)
        if (el.dataset.listo) continue
        el.dataset.listo = "1"
        arma(el).catch(() => { el.textContent = _("No se pudo cargar el plano.", "The plan could not be loaded."); delete el.dataset.listo })
      }
    }, { rootMargin: "300px" })
    for (const el of els) obs.observe(el)
  }
  document.addEventListener("nav", iniciar)
  // si Quartz saca del <head> los estilos al navegar, se reponen
  new MutationObserver(() => { if (document.querySelector(".plano-ciudad[data-listo]")) estilos() })
    .observe(document.head, { childList: true })
  if (document.readyState !== "loading") iniciar()
  else document.addEventListener("DOMContentLoaded", iniciar)
})()
