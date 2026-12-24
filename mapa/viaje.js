// Grilla hexagonal de viaje (2026-12-21): botón que la prende y apaga, tabla de jornadas y medidor de distancias.
// Se dibuja en SVG sobre cualquier fondo. Por ahora sólo la carga la vista previa (scripts/web/mapa_previa.py).
// Escala: mapa de Faerûn de FRCS 3e, 480 millas en su barra; ver scripts/web/mapa_escala.py y docs/mapa/escala.md.
// Movimiento: SRD 3.5, Arms and Equipment Guide, libros de los Reinos y estimaciones; detalle en docs/mapa/escala.md.
// Medidor por camino (2026-12-21): ruta más corta sobre la red de caminos y terreno de cada tramo (viaje_datos.json,
// de scripts/web/mapa_viaje_datos.py). Terreno: tabla «Terrain and Overland Movement» del SRD 3.5.
const VIAJE_SRC = (document.currentScript && document.currentScript.src) || ""
const VIAJE_RAIZ = VIAJE_SRC.replace(/(codice\/)?mapa\/viaje\.js.*$/, "") // raíz del sitio: el atlas del códice carga su copia desde codice/mapa/
window.MAPA_VIAJE = {
  iniciar(ctx, EN) {
    const { map, lienzo, el, W, H, Z, lugares, marcas } = ctx
    const PX_MILLA = 10.9, KM = 1.609, HEX = 24 // un hexágono = una jornada a pie por camino (24 millas)
    const t = (es, en) => (EN ? en : es)
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c])
    const num = (v, d = 0) => v.toLocaleString(EN ? "en-US" : "es-AR", { maximumFractionDigits: d, minimumFractionDigits: 0 })
    const dist = (mi) => (EN ? num(mi) + " mi" : num(mi * KM) + " km")
    // Cada medio: nombre, millas por jornada de 8 horas (mínimo y máximo), por dónde va y nota. Cuentas y fuentes en docs/mapa/escala.md.
    // va: tierra = rinde según el terreno; camino = sólo por camino; aire = no depende del terreno; suelto = la fuente no dice el terreno.
    const kg = (lb) => (EN ? num(lb) + " lb" : num(lb * 0.4536) + " kg")
    const vuelo = (mi) => t(`Jinete y equipo hasta ${kg(300)}; con más peso, ${dist(mi)} por día.`, `Rider and gear up to ${kg(300)}; with more weight, ${dist(mi)} a day.`)
    const GRUPOS = [
      [t("Regla 3.5", "3.5 rules"), [
        { n: t("A pie", "On foot"), v: [24, 24], va: "tierra" },
        { n: t("A pie, con carga", "On foot, laden"), v: [16, 16], va: "tierra", nota: t("Velocidad 20.", "Speed 20.") },
        { n: t("Carreta", "Wagon"), v: [28, 28], va: "tierra", tiro: true, nota: t("Dos caballos pesados, aun con carga completa: velocidad 35 (Arms and Equipment Guide, 3e).", "Two heavy horses, even fully loaded: speed 35 (Arms and Equipment Guide, 3e).") },
        { n: t("Diligencia", "Stagecoach"), v: [40, 40], va: "tierra", tiro: true, nota: t("Cuatro caballos pesados, sin cambiarlos en el día: velocidad 50 (Arms and Equipment Guide, 3e).", "Four heavy horses, not changed during the day: speed 50 (Arms and Equipment Guide, 3e).") },
        { n: t("Caballo ligero", "Light horse"), v: [48, 48], va: "tierra", montura: true },
        { n: t("Caballo pesado", "Heavy horse"), v: [40, 40], va: "tierra", montura: true },
        { n: t("Hipogrifo", "Hippogriff"), v: [80, 80], va: "aire", montura: true, nota: t("La montura aérea de los Dragones Púrpura. ", "The Purple Dragons' flying mount. ") + vuelo(56) },
        { n: t("Grifo", "Griffon"), v: [64, 64], va: "aire", montura: true, nota: t("Raro como montura: en Cormyr son salvajes y peligrosos. ", "Rare as a mount: in Cormyr they are wild and dangerous. ") + vuelo(44) },
      ]],
      ["", [
        { n: t("Ejército", "Army"), v: [5, 5], va: "suelto", nota: t("Lo que Alusair calcula como máximo para el ejército de Azoun. Fuera de Cormyr (novela Crusade).", "Alusair's guess at the most Azoun's army could do. Outside Cormyr (the novel Crusade).") },
      ]],
    ]
    const MODOS = GRUPOS.flatMap(([g, l]) => l.map((m) => ({ ...m, g })))
    const rango = ([a, b], k = 1) => (a === b ? dist(a * k) : dist(a * k).replace(/ .*/, "") + "–" + dist(b * k))
    let modo = 0
    const TERRENOS = [[t("Camino", "Road"), 1], [t("Llano", "Plains"), 0.75], [t("Bosque, colina, pantano o montaña", "Forest, hills, swamp or mountains"), 0.5]]

    const NS = "http://www.w3.org/2000/svg"
    const nuevo = (tag, a, padre) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (padre) padre.append(e); return e }
    const pane = map.createPane("viaje") // sobre el dibujo y debajo de caminos, íconos y nombres
    pane.style.zIndex = 350
    pane.style.pointerEvents = "none"
    const svg = nuevo("svg", { viewBox: `0 0 ${W} ${H}`, class: "mapa-hex" })
    const a = HEX * PX_MILLA, r = a / Math.sqrt(3), dy = r * 1.5 // ancho entre lados paralelos, radio y paso vertical
    const c = lugares.find((l) => l.n === "Suzail") || { x: W / 2, y: H / 2 } // un hexágono centrado en la capital
    let d = ""
    const f = (v) => v.toFixed(1)
    for (let j = -Math.ceil(c.y / dy) - 1; c.y + j * dy < H + r; j++) {
      const x0 = c.x + (j & 1 ? a / 2 : 0), y = c.y + j * dy
      for (let i = -Math.ceil(x0 / a) - 1; x0 + i * a < W + a; i++) {
        const x = x0 + i * a // tres lados por hexágono: los otros tres los pone el vecino
        d += `M${f(x - a / 2)} ${f(y + r / 2)}V${f(y - r / 2)}L${f(x)} ${f(y - r)}L${f(x + a / 2)} ${f(y - r / 2)}`
      }
    }
    nuevo("path", { d, class: "hex-halo" }, svg)
    nuevo("path", { d, class: "hex-linea" }, svg)
    const lim = L.latLngBounds(map.unproject([0, H], Z), map.unproject([W, 0], Z))
    const capa = L.svgOverlay(svg, lim, { pane: "viaje", interactive: false })

    // ---------------------------------------------------------------- panel
    const celdas = (m) => m.va === "tierra" ? TERRENOS.map((q) => `<td>${rango(m.v, q[1])}</td>`).join("")
      : m.va === "camino" ? `<td>${rango(m.v)}</td><td>—</td><td>—</td>`
      : `<td colspan="3">${rango(m.v)} ${m.va === "aire" ? t("en vuelo", "flying") : t("(terreno sin dato)", "(terrain not given)")}</td>`
    const Panel = L.Control.extend({
      onAdd() {
        const p = L.DomUtil.create("div", "mapa-viaje")
        p.innerHTML = `<details${lienzo.clientWidth > 700 ? " open" : ""}><summary><i class="hex-ic"></i>${t("1 hexágono", "1 hex")} = ${dist(HEX)}</summary>` +
          `<p>${t("Una jornada (8 horas) a pie por camino.", "One day (8 hours) on foot by road.")}</p>` +
          `<p class="hex-medidas">${t(`Medido entre lados opuestos: ${dist(HEX)}. De vértice a vértice, ${dist(HEX * 2 / Math.sqrt(3))}; cada lado, ${dist(HEX / Math.sqrt(3))}. Un hexágono está centrado en Suzail. El tamaño es lo que camina en un día alguien de velocidad 30 por camino (SRD 3.5: 3 millas por hora, 8 horas).`,
            `Measured between opposite sides: ${dist(HEX)}. Corner to corner, ${dist(HEX * 2 / Math.sqrt(3))}; each side, ${dist(HEX / Math.sqrt(3))}. One hex is centred on Suzail. The size is how far someone with speed 30 walks in a day by road (SRD 3.5: 3 miles an hour, 8 hours).`)}</p>` +
          `<div class="viaje-tabla" tabindex="0"><table><caption>${t("Por día", "Per day")}</caption><tr><td></td>${TERRENOS.map((q) => `<th scope="col">${q[0]}</th>`).join("")}</tr>` +
          GRUPOS.map(([g, l]) => (g ? `<tr><th class="grupo" colspan="4">${g}</th></tr>` : `<tr><td class="sep" colspan="4"></td></tr>`) + l.map((m) => `<tr><th scope="row">${m.n}</th>${celdas(m)}</tr>` + (m.nota ? `<tr class="nt"><td colspan="4">${m.nota}</td></tr>` : "")).join("")).join("") + "</table>" +
          `<p class="nota">${t("«Llano» y lo que sigue es sin camino. Un camino de colina, pantano o montaña rinde tres cuartos.", "“Plains” and the rest are off-road. A road through hills, swamp or mountains counts as three quarters.")}</p></div></details>` +
          '<div class="viaje-medidor">' +
          `<button type="button" class="mapa-boton" data-a="medir">${t("Medir distancia", "Measure distance")}</button>` +
          `<button type="button" class="mapa-boton" data-a="terminar">${t("Terminar", "Finish")}</button>` +
          `<button type="button" class="mapa-boton" data-a="atras">${t("Deshacer último", "Undo last")}</button>` +
          `<button type="button" class="mapa-boton" data-a="borrar">${t("Borrar todo", "Clear all")}</button>` +
          '<div class="viaje-res" role="status"></div></div>'
        L.DomEvent.disableClickPropagation(p)
        L.DomEvent.disableScrollPropagation(p)
        L.DomEvent.on(p, "click", L.DomEvent.stopPropagation) // ningún clic del panel llega al mapa
        p.querySelectorAll("[data-a]").forEach((b) => b.addEventListener("click", () => accion[b.dataset.a]()))
        return p
      },
    })
    const panel = new Panel({ position: "topleft" })

    // ---------------------------------------------------------------- regla de escala (abajo a la izquierda, sigue al zoom)
    const Regla = L.Control.extend({ onAdd() { const d = L.DomUtil.create("div", "viaje-regla"); d.setAttribute("aria-hidden", "true"); return d } })
    const regla = new Regla({ position: "bottomleft" }).addTo(map)
    const ajustarRegla = () => {
      const pxUnidad = 2 ** (map.getZoom() - Z) * PX_MILLA * (EN ? 1 : 1 / KM) // px de pantalla por km (o milla)
      const tope = Math.min(150, lienzo.clientWidth * 0.3) / pxUnidad
      let v = 1
      for (const m of [1, 2, 5, 10, 20, 50, 100, 200, 500]) if (m <= tope) v = m
      const w = Math.round(v * pxUnidad)
      regla.getContainer().innerHTML = `<div class="regla-barra" style="width:${w}px"><i></i><i></i></div><span>0</span><span style="left:${w}px">${num(v)} ${EN ? "mi" : "km"}</span>`
    }
    map.on("zoom zoomend resize", ajustarRegla)
    ajustarRegla()

    // ---------------------------------------------------------------- red de caminos y terreno
    const TER = { ".": t("llano", "plains"), b: t("bosque", "forest"), c: t("colinas", "hills"), m: t("montaña", "mountains"), p: t("pantano", "swamp"), r: t("páramo", "moor"), d: t("desierto", "desert"), a: t("agua", "water") }
    // lo que rinde cada terreno (SRD 3.5): por camino o sendero / sin camino. El agua no se cruza a pie: no entra en el tiempo.
    const X_CAMINO = { ".": 1, b: 1, c: 0.75, m: 0.75, p: 0.75, r: 1, d: 0.5, a: 1 }
    const X_CAMPO = { ".": 0.75, b: 0.5, c: 0.5, m: 0.5, p: 0.5, r: 0.75, d: 0.5, a: 0 }
    const UMBRAL = 4 * PX_MILLA // un punto a más de 4 millas de todo camino no se engancha a la red
    let red = null, cargando = null
    const cargarRed = () => cargando || (cargando = fetch(VIAJE_SRC.replace(/viaje\.js(\?.*)?$/, "viaje_datos.json$1"))
      .then((r) => r.json()).then((d) => {
        const T = d.terreno, celdas = new Uint8Array(T.w * T.h)
        let k = 0
        for (const [, c, n] of T.rle.matchAll(/(\D)(\d*)/g)) { celdas.fill(c.charCodeAt(0), k, k + (+n || 1)); k += +n || 1 }
        const aristas = d.aristas.map(([a, b, q]) => {
          const P = []
          for (let i = 0; i < q.length; i += 2) P.push([q[i], q[i + 1]])
          const acum = [0]
          for (let i = 1; i < P.length; i++) acum.push(acum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]))
          return { a, b, P, acum, largo: acum[acum.length - 1] }
        })
        const ady = d.nodos.map(() => [])
        aristas.forEach((e, i) => { ady[e.a].push(i); ady[e.b].push(i) })
        const rios = (d.rios || []).map(([n, q]) => { const P = []; for (let i = 0; i < q.length; i += 2) P.push([q[i], q[i + 1]]); return { n, P } })
        red = { T, celdas, aristas, ady, rios, n: d.nodos.length }
        pintar()
      }).catch(() => { red = false }))
    const terrenoEn = (x, y) => {
      const T = red.T, i = Math.floor(x / T.celda), j = Math.floor(y / T.celda)
      return i < 0 || j < 0 || i >= T.w || j >= T.h ? "." : String.fromCharCode(red.celdas[j * T.w + i])
    }
    const largo = (P) => P.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - P[i - 1][0], q[1] - P[i - 1][1]) : 0), 0)
    // millas por terreno a lo largo de una polilínea (muestras cada 3 px)
    const porTerreno = (P) => {
      const r = {}
      for (let i = 1; i < P.length; i++) {
        const [x0, y0] = P[i - 1], [x1, y1] = P[i], l = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(l / 3))
        for (let k = 0; k < n; k++) { const f = (k + 0.5) / n, c = terrenoEn(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f); r[c] = (r[c] || 0) + l / n / PX_MILLA }
      }
      return r
    }
    // ---------------------------------------------------------------- clima del viaje (módulo web/clima: mismo tiempo que muestra la wiki)
    let CL = null, cargandoCL = null
    const cargarClima = () => cargandoCL || (cargandoCL = new Promise((ok, mal) => {
      if (window.CormyrClima) return ok(window.CormyrClima)
      window.CLIMA_SIN_CABECERA = true // en el mapa no va el recuadro fijo de la cabecera
      const sc = document.createElement("script")
      sc.src = VIAJE_RAIZ + "clima/clima.js"
      sc.onload = () => (window.CormyrClima ? ok(window.CormyrClima) : mal())
      sc.onerror = mal
      document.head.appendChild(sc)
    }).then((C) => C.cargar().then(() => { CL = C; pintar() })).catch(() => { CL = false; pintar() }))
    const MESES_H = [["Hammer", "enero", "January"], ["Alturiak", "febrero", "February"], ["Ches", "marzo", "March"], ["Tarsakh", "abril", "April"], ["Mirtul", "mayo", "May"], ["Kythorn", "junio", "June"],
      ["Flamerule", "julio", "July"], ["Eleasias", "agosto", "August"], ["Eleint", "septiembre", "September"], ["Marpenoth", "octubre", "October"], ["Uktar", "noviembre", "November"], ["Nightal", "diciembre", "December"]]
    // terreno del mapa → perfil de clima
    const PERFIL = { ".": "llanura", b: "bosque", c: "colinas", m: "montaña", p: "pantano", r: "paramo", d: "paramo", a: "lago" }
    const NIEVE = ["nieve", "aguanieve", "granizo", "tormenta de nieve", "ventisca"]
    const POCA_VIS = ["niebla", "tormenta de nieve", "tormenta eléctrica", "ventisca", "vendaval", "tornado"]
    const ICONO = { despejado: "☀︎", "nubes sueltas": "⛅︎", cubierto: "☁︎", tormentoso: "☈" }
    const ICONO_P = { lluvia: "☂︎", nieve: "❄︎", aguanieve: "❄︎", granizo: "☂︎", niebla: "≋", "tormenta de nieve": "❄︎", "tormenta eléctrica": "☈", ventisca: "❄︎", vendaval: "≈", tornado: "☈" }
    const P_EN = { lluvia: "rain", nieve: "snow", aguanieve: "sleet", granizo: "hail", niebla: "fog", "tormenta de nieve": "snowstorm", "tormenta eléctrica": "thunderstorm", ventisca: "blizzard", vendaval: "windstorm", tornado: "tornado",
      despejado: "clear", "nubes sueltas": "scattered clouds", cubierto: "overcast", tormentoso: "stormy" }
    const grados = (v) => `${v < 0 ? "−" : ""}${Math.abs(v)} °C`
    const fechaTxt = (f) => (EN ? (f.festivo ? f.festivo : `${MESES_H[f.mes][0]} ${f.dia}`) + ` (${new Date(f.anio + 652, 0, f.n).toLocaleDateString("en-US", { month: "long", day: "numeric" })})` : CL.nombreFecha(f, true))
    // cuánto rinde el día con ese tiempo (SRD 3.5): suelo nevado cuesta el doble (nieve espesa de ventisca, el cuádruple);
    // poca visibilidad (niebla, tormentas) cuesta el doble mientras dura; en vuelo, el vendaval y el tornado derriban a una montura Grande
    const rinde = (c, ayer, J, aire) => {
      const nevado = NIEVE.includes(c.precip) || (ayer && NIEVE.includes(ayer.precip) && c.max <= 2)
      const suelo = aire ? 1 : c.precip === "ventisca" ? 0.25 : nevado ? 0.5 : 1
      let a = POCA_VIS.includes(c.precip) && !/noche|madrugada/.test(c.momento || "") ? Math.min(c.horas, J) : 0
      if (!a && c.detalle.some((x) => /niebla|neblina/.test(x))) a = 2 // niebla de las primeras horas
      const enEsas = aire && ["vendaval", "tornado", "ventisca"].includes(c.precip) ? 0 : 0.5
      return { x: (suelo * (J - a + a * enEsas)) / J, nevado: !aire && nevado, vis: a > 0 }
    }
    // la ruta en pasos cortos: millas, terreno, lo que rinde, tramo, dónde está y si va por camino (también los usa el cuaderno de viaje)
    const pasosDe = (TR, m) => {
      const aire = m.va === "aire", pasos = []
      TR.forEach((tr, k) => {
        const partes = aire ? [{ P: [[puntos[k].x, puntos[k].y], [puntos[k + 1].x, puntos[k + 1].y]], camino: true }] : tr.partes
        for (const x of partes) {
          if (!aire && !x.camino && m.va !== "suelto") { const n = sinPuente(x.P).length; if (n) pasos.push({ horas: n, k, px: x.P[0][0], py: x.P[0][1] }) }
          for (let i = 1; i < x.P.length; i++) {
          const [x0, y0] = x.P[i - 1], [x1, y1] = x.P[i], l = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(l / 6))
          for (let j = 0; j < n; j++) {
            const px = x0 + (x1 - x0) * (j + 0.5) / n, py = y0 + (y1 - y0) * (j + 0.5) / n, c = terrenoEn(px, py)
            const xt = aire || m.va === "suelto" ? 1 : x.camino ? X_CAMINO[c] : X_CAMPO[c]
            if (xt > 0) pasos.push({ mi: l / n / PX_MILLA, c, x: xt, k, px, py, cam: !aire && x.camino })
          }
          }
        }
      })
      return pasos
    }
    // recorre la ruta hora por hora de marcha: cada día con su fecha, su tiempo (según el terreno donde amanece) y lo que rinde
    const climaViaje = (TR, m, vel, J) => {
      const f0 = salida ? CL.fechaDe(CL.hoy().anio, CL.ordinal(CL.hoy().anio, salida.mes, salida.dia)) : CL.hoy()
      const aire = m.va === "aire", pasos = pasosDe(TR, m)
      const dias = []
      const delDia = (d, c) => {
        if (!dias[d]) {
          const f = CL.mover(f0, d), pf = PERFIL[c] || "llanura", cl = CL.clima(f, pf, null)
          dias[d] = { f, cl, pf, ...rinde(cl, CL.clima(CL.mover(f0, d - 1), pf, null), J, aire), tramos: new Set() }
        }
        return dias[d]
      }
      let d = 0, h = 0
      for (const s of pasos) {
        if (s.horas) { // vadear: horas fijas, el tiempo no las cambia
          let r = s.horas
          while (r > 1e-9 && d < 400) { if (dias[d]) dias[d].tramos.add(s.k); const u = Math.min(r, J - h); h += u; r -= u; if (h >= J - 1e-9 && r > 1e-9) { d++; h = 0 } }
          continue
        }
        let resto = s.mi
        while (resto > 1e-9 && d < 400) {
          const D = delDia(d, s.c)
          D.tramos.add(s.k)
          const v = (vel / 8) * s.x * D.x // millas por hora
          if (v <= 0) { d++; h = 0; continue }
          if (h + resto / v <= J) { h += resto / v; resto = 0 } else { resto -= (J - h) * v; d++; h = 0 }
        }
      }
      if (h < 1e-6 && d > 0) { d--; h = J }
      return { f0, dias, d, h, fin: CL.mover(f0, d) }
    }
    // ficha de un lugar: el tiempo de hoy ahí (perfil del almanaque si el lugar lo tiene; si no, el del terreno)
    window.MAPA_VIAJE.climaFicha = (el, f) => {
      el.innerHTML = `<span class="nota">${t("Cargando el clima…", "Loading the weather…")}</span>`
      Promise.all([cargarClima(), cargarRed()]).then(() => {
        if (!el.isConnected) return
        if (!CL) { el.remove(); return }
        CL.cargar().then((D) => {
          const pf = D.lugares[f.n] || D.regiones[f.n] || (red ? PERFIL[terrenoEn(f.x, f.y)] : "llanura") || "llanura"
          const hoy = CL.hoy(), c = CL.clima(hoy, pf, f.n), ef = CL.efectos(c)
          const txt = EN ? `${P_EN[c.precip] || P_EN[c.cielo]}` : CL.frase(c).toLowerCase()
          el.innerHTML = `<span class="titulo">${t("Hoy", "Today")}, ${fechaTxt(hoy)}</span>` +
            `<span class="linea"><span class="viaje-ic">${ICONO_P[c.precip] || ICONO[c.cielo] || ""}</span> <b>${grados(c.max)}</b> / ${grados(c.min)}, ${txt}${c.viento >= 2 ? `; ${t("viento", "wind")} ${EN ? "" : c.vientoNombre}` : ""}</span>` +
            (ef.length && !/^Ataques a distancia normales/.test(ef[0]) && !EN ? `<span class="efecto">${ef[0].replace(/<[^>]+>/g, "").split(":")[0]}</span>` : "")
        })
      })
    }
    // punto → lugar más cercano de la red: tramo, distancia a lo largo del tramo y distancia al camino
    // candidatos: el punto más cercano de cada tramo, los ENGANCHES más cercanos (el más cercano no siempre sirve)
    const ENGANCHES = 4
    const enganchar = (p) => {
      const c = red.aristas.map((e, ie) => {
        let mejor = { d: Infinity }
        for (let i = 1; i < e.P.length; i++) {
          const [x0, y0] = e.P[i - 1], [x1, y1] = e.P[i], dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy
          const f = l2 ? Math.max(0, Math.min(1, ((p.x - x0) * dx + (p.y - y0) * dy) / l2)) : 0
          const d = Math.hypot(x0 + dx * f - p.x, y0 + dy * f - p.y)
          if (d < mejor.d) mejor = { d, e: ie, s: e.acum[i - 1] + Math.sqrt(l2) * f, x: x0 + dx * f, y: y0 + dy * f }
        }
        return mejor
      }).sort((a, b) => a.d - b.d)
      const out = [] // en lugares distintos: varios tramos cortos suelen juntarse en el mismo cruce
      for (const k of c) if (out.length < ENGANCHES && !out.some((o) => Math.hypot(o.x - k.x, o.y - k.y) < 80)) out.push(k)
      return out
    }
    // trozo de un tramo entre dos distancias a lo largo (en cualquier sentido)
    const trozo = (e, s0, s1) => {
      const at = (s) => { let i = 1; while (i < e.P.length - 1 && e.acum[i] < s) i++; const f = (s - e.acum[i - 1]) / (e.acum[i] - e.acum[i - 1] || 1); return [e.P[i - 1][0] + (e.P[i][0] - e.P[i - 1][0]) * f, e.P[i - 1][1] + (e.P[i][1] - e.P[i - 1][1]) * f] }
      const lo = Math.min(s0, s1), hi = Math.max(s0, s1), out = [at(lo)]
      e.P.forEach((q, i) => { if (e.acum[i] > lo && e.acum[i] < hi) out.push(q) })
      out.push(at(hi))
      return s0 <= s1 ? out : out.reverse()
    }
    // ruta más corta por camino entre dos puntos (Dijkstra); null si alguno queda lejos de la red o no se unen
    const porCamino = (A, B) => {
      const ea = red.aristas[A.e], eb = red.aristas[B.e]
      const dist = new Float64Array(red.n).fill(Infinity), prev = new Int32Array(red.n).fill(-1), hecho = new Uint8Array(red.n)
      dist[ea.a] = A.s; dist[ea.b] = ea.largo - A.s
      for (;;) {
        let u = -1
        for (let i = 0; i < red.n; i++) if (!hecho[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i
        if (u < 0) break
        hecho[u] = 1
        for (const ie of red.ady[u]) {
          const e = red.aristas[ie], v = e.a === u ? e.b : e.a
          if (dist[u] + e.largo < dist[v]) { dist[v] = dist[u] + e.largo; prev[v] = ie }
        }
      }
      const fa = dist[eb.a] + B.s, fb = dist[eb.b] + eb.largo - B.s
      const directo = A.e === B.e ? Math.abs(A.s - B.s) : Infinity
      if (Math.min(fa, fb, directo) === Infinity) return null
      let P
      if (directo <= Math.min(fa, fb)) P = trozo(ea, A.s, B.s)
      else {
        let v = fa <= fb ? eb.a : eb.b
        const fin = trozo(eb, v === eb.a ? 0 : eb.largo, B.s), medio = []
        while (prev[v] >= 0) {
          const e = red.aristas[prev[v]], u = e.a === v ? e.b : e.a
          medio.unshift(...trozo(e, u === e.a ? 0 : e.largo, u === e.a ? e.largo : 0).slice(1))
          v = u
        }
        P = [...trozo(ea, A.s, v === ea.a ? 0 : ea.largo), ...medio, ...fin.slice(1)]
      }
      return P // de la proyección de p sobre la red a la de q
    }
    // cada tramo del medidor: por camino (con lo que haga falta a campo traviesa para llegar al camino y salir de él)
    // o derecho en línea recta; se elige lo más rápido según el terreno. Con «A campo traviesa» tildado, siempre recto.
    let campo = false, forzada = false, extra = 2 // marcha forzada: horas de más por día (SRD 3.5, Forced March)
    let reglasAbiertas = false, climaAbierto = false
    let vadear = false // vadear los ríos en vez de desviarse a un puente o vado conocido
    let conClima = true, salida = null // salida: {mes, dia} de Harptos; null = hoy
    const coste = (partes) => partes.reduce((s, x) => s + Object.entries(porTerreno(x.P)).reduce((a, [c, v]) =>
      a + (x.camino ? v / X_CAMINO[c] : X_CAMPO[c] ? v / X_CAMPO[c] : v * 50), 0) + (x.camino || !red ? 0 : sinPuente(x.P).length * 3), 0) // el agua sin camino casi no se cruza; cada río vadeado, una hora (3 millas a pie)
    // cruces de ríos de una polilínea (para los trozos a campo traviesa)
    const corta = (a, b, c, d) => {
      const r = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0])
      if (!r) return false
      const u = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / r, v = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / r
      return u >= 0 && u <= 1 && v >= 0 && v <= 1
    }
    // puentes y vados con nombre (de las fichas de lugares); x, y = donde el camino o el lugar toca el río en el mapa
    const CRUCES = [
      { n: "Stag Skull Bridge", v: "p", x: 5232, y: 1622, rio: "Thunder River", es: "Viejo puente de piedra en Thunderstone. Una guardia permanente de Purple Dragons frena a los monstruos que persiguen a quienes salen del Hullack Forest; de noche arde un farol a cada lado del extremo norte.", en: "An old stone bridge at Thunderstone. A standing guard of Purple Dragons stops the monsters chasing those who flee the Hullack Forest; at night a lantern burns at each side of the north end." },
      { n: "Yeoman Bridge", v: "p", x: 4276, y: 1678, rio: "Sword River", es: "Puente de piedra de dos tramos apoyado en un islote rocoso, con los escudos de familias ennoblecidas por servicio militar. Lleva el Immer Trail; sólo el tramo norte sigue techado.", en: "A two-span stone bridge resting on a rocky islet, carved with the shields of families ennobled for military service. It carries the Immer Trail; only the north span is still roofed." },
      { n: "Masoner's Bridge", v: "p", x: 4525, y: 1361, rio: "Immerflow", es: "Puente del East Way, poco al norte de Sunset Hill.", en: "A bridge on the East Way, a short way north of Sunset Hill." },
      { n: "Calantar's Bridge", v: "p", x: 3836, y: 2336, rio: "Starwater", es: "Puente del camino que sube al norte desde Suzail. En la guerra contra los ghazneths, Azoun IV decidió hacerles frente aquí.", en: "A bridge on the road north from Suzail. In the war against the ghazneths, Azoun IV chose to make his stand here." },
      { n: t("Puente de Eveningstar", "Eveningstar bridge"), v: "p", x: 3578, y: 1452, rio: "Starwater", es: "Ancho puente de piedra del High Road, donde se le junta el Starwater Road. En las tardes de verano los maestros de caravana pescan desde él.", en: "A broad stone bridge on the High Road, where the Starwater Road joins it. On summer evenings caravan masters fish from it." },
      { n: t("Puente de Knightswood", "Knightswood bridge"), v: "p", x: 3837, y: 1802, rio: "Starwater", es: "Puente de madera en arco, en pleno King's Forest, junto al aserradero.", en: "A wooden arched bridge deep in the King's Forest, beside the sawmill." },
      { n: t("Vado de Mouth o' Gargoyles", "Mouth o' Gargoyles ford"), v: "v", x: 3751, y: 1924, rio: "Starwater", es: "Por aquí el Starwater Road cruza el río por un vado. La aldea entera está tocada por la magia salvaje.", en: "Here the Starwater Road fords the river. The whole village is touched by wild magic." },
      { n: t("Puente y vados de Wheloon", "Wheloon bridge and fords"), v: "p", x: 4655, y: 2308, rio: "Wyvernflow", es: "Puente sobre el Wyvernflow, que se tiene por punto estratégico. En los vados de Wheloon, en 900 DR, la Gloria de Cormyr venció a las huestes de los Señores Brujos.", en: "A bridge over the Wyvernflow, held to be a strategic point. At the fords of Wheloon, in 900 DR, the Glory of Cormyr defeated the hosts of the Witch Lords." },
      { n: "Bridge of Fallen Men", v: "p", x: 2393, y: 3118, rio: "The Tun", es: "Puente del camino que sube al norte hacia las estribaciones de los Storm Horns.", en: "A bridge on the road that climbs north into the foothills of the Storm Horns." },
    ]
    const puentes = L.layerGroup()
    for (const c of CRUCES) L.marker(map.unproject([c.x, c.y], Z), { keyboard: false, zIndexOffset: 3000, title: c.n,
      icon: L.divIcon({ className: "viaje-cruce" + (c.v === "v" ? " vado" : ""), html: c.v === "v" ? "≈" : "⌒", iconSize: [18, 18] }) })
      .bindPopup(`<b>${esc(c.n)}</b><small>${c.v === "v" ? t("Vado", "Ford") : t("Puente", "Bridge")} ${t("sobre el", "over the")} ${esc(c.rio)}</small><p>${esc(t(c.es, c.en))}</p>`, { className: "viaje-cruce-pop", maxWidth: 260 })
      .addTo(puentes)
    const cerca = (P, x, y, r) => { // ¿la polilínea pasa a menos de r px del punto?
      for (let i = 1; i < P.length; i++) {
        const [x0, y0] = P[i - 1], [x1, y1] = P[i], dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy
        const f = l2 ? Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / l2)) : 0
        if (Math.hypot(x0 + dx * f - x, y0 + dy * f - y) < r) return true
      }
      return false
    }
    // dónde corta una polilínea a cada río: [{ri, x, y}]
    const cortes = (P) => {
      const out = []
      red.rios.forEach((rio, ri) => {
        for (let i = 1; i < P.length; i++) for (let k = 1; k < rio.P.length; k++) {
          const [a, b] = [P[i - 1], P[i]], [c, d] = [rio.P[k - 1], rio.P[k]]
          if (!corta(a, b, c, d)) continue
          const den = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]), u = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / den
          out.push({ ri, x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u })
        }
      })
      return out
    }
    // el cruce con nombre más cercano sobre ese mismo río
    const rioDe = (c) => { if (c.ri === undefined) { let m = 20; c.ri = -1; red.rios.forEach((r, i) => { if (cerca(r.P, c.x, c.y, m)) { m = 0; c.ri = i } }) } return c.ri }
    const conocido = (k) => { let m = null, dm = Infinity; for (const c of CRUCES) if (rioDe(c) === k.ri) { const d = Math.hypot(c.x - k.x, c.y - k.y); if (d < dm) { dm = d; m = c } } return m && { c: m, mi: dm / PX_MILLA } }
    // cortes de río que no caen en un puente o vado conocido: hay que vadear o nadar
    const enPuente = (k) => CRUCES.some((c) => Math.hypot(c.x - k.x, c.y - k.y) < 14)
    const sinPuente = (P) => cortes(P).filter((k) => !enPuente(k))
    const vadea = () => vadear && !MODOS[modo].tiro // una carreta o una diligencia no vadean
    // trozo a campo traviesa que corta un río con cruce conocido: se desvía a cruzar por ahí, si el rodeo no pasa del doble
    const puentear = (x) => {
      if (x.camino || !red || vadea() || MODOS[modo].va === "aire") return [x]
      let P = x.P
      const L0 = largo(P), usados = []
      for (let it = 0; it < 4; it++) {
        let hecho = false
        for (const k of sinPuente(P)) {
          const q = conocido(k)
          if (!q) continue
          let i = 1
          for (; i < P.length; i++) if (cerca([P[i - 1], P[i]], k.x, k.y, 1.5)) break
          const N = [...P.slice(0, i), [q.c.x, q.c.y], ...P.slice(i)]
          if (largo(N) <= 2 * L0) { P = N; usados.push(q.c.n); hecho = true; break }
        }
        if (!hecho) break
      }
      return [usados.length ? { ...x, P, puentes: usados } : x]
    }
    const cruces = (P) => {
      const out = []
      for (const rio of red.rios) {
        let n = 0
        for (let i = 1; i < P.length; i++) for (let k = 1; k < rio.P.length; k++) if (corta(P[i - 1], P[i], rio.P[k - 1], rio.P[k])) n++
        for (let k = 0; k < n; k++) out.push(rio.n)
      }
      return out
    }
    const tramos = () => puntos.slice(1).map((q, i) => {
      const p = puntos[i], recto = [[p.x, p.y], [q.x, q.y]], mr = largo(recto) / PX_MILLA
      let partes = [{ P: recto, camino: false }].flatMap(puentear)
      if (!campo && red) {
        let mejor = coste(partes)
        const EA = enganchar(p), EB = enganchar(q)
        for (const A of EA) for (const B of EB) {
          const R = porCamino(A, B)
          if (!R) continue
          const con = [[[p.x, p.y], R[0]], R, [R[R.length - 1], [q.x, q.y]]].map((P, k) => ({ P, camino: k === 1 })).filter((x) => largo(x.P) > 0.5).flatMap(puentear)
          const k = coste(con)
          if (k < mejor) { mejor = k; partes = con }
        }
      }
      const fuera = partes.filter((x) => !x.camino).reduce((s, x) => s + largo(x.P), 0)
      return { partes, P: partes.flatMap((x) => x.P), mi: partes.reduce((s, x) => s + largo(x.P), 0) / PX_MILLA, recto: mr,
        camino: partes.some((x) => x.camino), aCampo: !campo && red && fuera > UMBRAL, todoRecto: !partes.some((x) => x.camino) }
    })

    // ---------------------------------------------------------------- medidor: cada clic agrega un punto y suma un tramo
    const IMAN = 8 // px de pantalla: distancia a la que un clic se pega a un lugar (o el radio de su ícono, si es mayor)
    let puntos = [], midiendo = false, ultimo = { x: -99, y: -99, t: 0 }
    const linea = L.layerGroup()
    const nom = (i) => puntos[i].n || `${t("punto", "point")} ${i + 1}`
    const pintar = () => {
      linea.clearLayers()
      const ll = puntos.map((p) => map.unproject([p.x, p.y], Z))
      const TR = tramos()
      for (const tr of TR) for (const x of tr.partes) { // por camino: línea llena que sigue el camino; a campo traviesa: punteada
        const q = x.P.map(([a, b]) => map.unproject([a, b], Z))
        L.polyline(q, { color: "#fcfaf6", weight: 6, opacity: 0.9, interactive: false }).addTo(linea)
        L.polyline(q, { color: "#8a1f2d", weight: x.camino ? 3 : 2.5, dashArray: x.camino ? null : "7 5", interactive: false }).addTo(linea)
      }
      ll.forEach((q, i) => L.marker(q, { interactive: false, keyboard: false, zIndexOffset: 5000,
        icon: L.divIcon({ className: "viaje-punto" + (puntos[i].n ? " en-lugar" : ""), html: String(i + 1), iconSize: [18, 18] }) }).addTo(linea))
      const p = panel.getContainer()
      if (!p) return
      const ver = (a, si) => (p.querySelector(`[data-a="${a}"]`).hidden = !si)
      p.querySelector('[data-a="medir"]').textContent = puntos.length ? t("Seguir midiendo", "Keep measuring") : t("Medir distancia", "Measure distance")
      ver("medir", !midiendo); ver("terminar", midiendo); ver("atras", puntos.length); ver("borrar", puntos.length)
      const res = p.querySelector(".viaje-res")
      if (!puntos.length) {
        res.innerHTML = midiendo ? `<p>${t("Hacé clic en el mapa: cada clic agrega un punto y suma un tramo. Cerca de un lugar, el punto se pega a él.", "Click the map: each click adds a point and a leg. Near a place, the point snaps to it.")}</p>` : ""
        return
      }
      const mi = TR.reduce((s, x) => s + x.mi, 0), recto = TR.reduce((s, x) => s + x.recto, 0)
      const vuelaL = MODOS[modo].va === "aire"
      const m = MODOS[modo]
      // terreno: millas por terreno, por camino y a campo traviesa
      const tc = {}, tl = {}
      const rios = [], porPuente = new Set(), cercanos = new Map()
      if (red) for (const tr of TR) for (const x of tr.partes) {
        for (const [c, v] of Object.entries(porTerreno(x.P))) { const o = x.camino ? tc : tl; o[c] = (o[c] || 0) + v }
        if (!x.camino) {
          if (MODOS[modo].va !== "aire") for (const k of sinPuente(x.P)) rios.push(red.rios[k.ri].n)
          for (const n of x.puentes || []) porPuente.add(n)
          if (MODOS[modo].va !== "aire") for (const c of CRUCES) if (cerca(x.P, c.x, c.y, 14)) porPuente.add(c.n)
          if (MODOS[modo].va !== "aire") for (const k of sinPuente(x.P)) { const q = conocido(k); if (q && (!cercanos.has(q.c.n) || cercanos.get(q.c.n).mi > q.mi)) cercanos.set(q.c.n, q) }
        } else if (MODOS[modo].va !== "aire") for (const c of CRUCES) if (cerca(x.P, c.x, c.y, 14)) porPuente.add(c.n)
      }
      const agua = tl.a || 0
      // jornadas «de referencia» (rinde 1) equivalentes al recorrido, según el medio
      let equiv = m.va === "aire" ? recto : m.va === "suelto" || !red ? mi
        : Object.entries(tc).reduce((s, [c, v]) => s + v / X_CAMINO[c], 0) + (m.va === "camino" ? 0 : Object.entries(tl).reduce((s, [c, v]) => s + (X_CAMPO[c] ? v / X_CAMPO[c] : 0), 0))
      const nVados = m.va === "aire" ? 0 : rios.length
      if (m.va !== "aire" && m.va !== "suelto") equiv += (nVados * m.v[0]) / 8 // una hora por río vadeado
      const sinCamino = m.va === "camino" && TR.some((x) => x.aCampo || x.todoRecto)
      const forz = forzada && m.va !== "suelto", JORNADA = 8 + (forz ? extra : 0)
      const dh = (jornadas) => { // «5 días y 1 hora»: jornadas de 8 horas de marcha (más las de la marcha forzada)
        let h = Math.round(jornadas * 8), d = Math.floor(h / JORNADA)
        h -= d * JORNADA
        if (!d && !h) return t("menos de 1 hora", "under 1 hour")
        const D = d ? `${d} ${d === 1 ? t("día", "day") : t("días", "days")}` : "", H = h ? `${h} ${h === 1 ? t("hora", "hour") : t("horas", "hours")}` : ""
        return D && H ? D + t(" y ", " and ") + H : D || H
      }
      const dhCV = (cv) => { // días enteros de marcha y horas del último
        const d = cv.d, h = Math.round(cv.h), dd = h >= JORNADA ? d + 1 : d, hh = h >= JORNADA ? 0 : h
        const D = dd ? `${dd} ${dd === 1 ? t("día", "day") : t("días", "days")}` : "", H = hh ? `${hh} ${hh === 1 ? t("hora", "hour") : t("horas", "hours")}` : ""
        return D && H ? D + t(" y ", " and ") + H : D || H || t("menos de 1 hora", "under 1 hour")
      }
      const dia = () => {
        const [a, b] = [dh(equiv / m.v[1]), dh(equiv / m.v[0])]
        return a === b ? a : t(`entre ${a} y ${b}`, `between ${a} and ${b}`)
      }
      // clima: cada día del viaje con su tiempo; el tiempo total pasa a contarlo
      const CV = conClima && CL && puntos.length > 1 && !sinCamino && (red || m.va === "aire") ? climaViaje(TR, m, m.v[0], JORNADA) : null
      const icDia = (D) => ICONO_P[D.cl.precip] || ICONO[D.cl.cielo] || ""
      const icTramo = (k) => { // días del tramo con el mismo tiempo seguidos, juntos: «❄︎3 ☁︎2»
        if (!CV) return ""
        const g = []
        for (const D of CV.dias) if (D && D.tramos.has(k)) { const i = icDia(D); if (g.length && g[g.length - 1][0] === i) g[g.length - 1][1]++; else g.push([i, 1]) }
        return `<span class="viaje-ic tramo-ic" title="${t("Tiempo en este tramo, día por día", "Weather on this leg, day by day")}">${g.map(([i, n]) => i + (n > 1 ? `<sub>${n}</sub>` : "")).join(" ")}</span>`
      }
      const filas = puntos.map((_, i) => `<li><span><button type="button" class="viaje-quitar" data-i="${i}" title="${t("Quitar este punto", "Remove this point")}" aria-label="${t("Quitar", "Remove")} ${esc(nom(i))}">−</button>${esc(nom(i))}</span>${i ? `<span>+ ${dist(vuelaL ? TR[i - 1].recto : TR[i - 1].mi)}${!vuelaL && TR[i - 1].aCampo ? ` <i class="sin-camino">${TR[i - 1].todoRecto ? t("a campo", "cross-country") : t("parte a campo", "partly cross-country")}</i>` : ""}${icTramo(i - 1)}</span>` : ""}</li>`).join("")
      const ds = (m.va === "aire" ? t("de vuelo", "flying") : t("de marcha", "of travel")) + (forz ? t(` (días de ${JORNADA} horas)`, ` (${JORNADA}-hour days)`) : "")
      // pruebas de la marcha forzada y de orientación (SRD 3.5)
      const cds = Array.from({ length: extra }, (_, k) => 10 + 2 * k).join(", ")
      const pruebas = []
      if (forz) {
        pruebas.push(t(`<b>Marcha forzada</b>: cada día, una prueba de Constitución por hora de más (CD ${cds}). Si falla, 1d6 de daño no letal y queda <i>fatigado</i>: no puede correr ni cargar, −2 a Fuerza y Destreza. Si ya estaba fatigado, queda <i>exhausto</i>: mitad de velocidad, −6 a Fuerza y Destreza. Se puede marchar hasta caer inconsciente. La fatiga se va con 8 horas de descanso completo; el agotamiento pasa a fatiga con 1 hora.`,
          `<b>Forced march</b>: each day, one Constitution check per extra hour (DC ${cds}). On a failure, 1d6 nonlethal damage and the character is <i>fatigued</i>: can't run or charge, −2 Strength and Dexterity. If already fatigued, <i>exhausted</i>: half speed, −6 Strength and Dexterity. It's possible to march into unconsciousness. Fatigue goes after 8 hours of complete rest; exhaustion becomes fatigue after 1 hour.`))
        if (m.montura) pruebas.push(t("<b>Montura</b>: falla sola todas las pruebas, el daño es letal y también queda fatigada.", "<b>Mount</b>: automatically fails every check, the damage is lethal, and it becomes fatigued too."))
        if (m.tiro) pruebas.push(t("<b>Caballos de tiro</b>: el SRD no dice cómo les afecta la marcha forzada; para las monturas, fallan solas y el daño es letal.", "<b>Draft horses</b>: the SRD doesn't say how a forced march affects them; mounts fail automatically and take lethal damage."))
      }
      if (m.va !== "aire" && red) { // fuera de camino en terreno difícil: quien guía tira Supervivencia por hora
        const hs = (c) => Math.ceil(((tl[c] || 0) / (m.v[0] * X_CAMPO[c])) * 8)
        const cd = [["b", t("bosque", "forest"), "15"], ["m", t("montaña", "mountains"), t("8 con mapa, 12 sin mapa", "8 with a map, 12 without")], ["c", t("colinas", "hills"), t("6 con mapa, 10 sin mapa", "6 with a map, 10 without")], ["r", t("páramo", "moor"), t("6 con mapa, 10 sin mapa", "6 with a map, 10 without")]]
          .filter(([c]) => hs(c) > 0).map(([c, n, v]) => `${n} CD ${v} (${t("unas", "about")} ${hs(c)} ${hs(c) === 1 ? t("hora", "hour") : t("horas", "hours")})`)
        if (rios.length) {
          const prim = CV ? CV.dias.some((D) => D && D.cl.est === "primavera") : false
          pruebas.push(t(`<b>Vadear un río</b> (${rios.length}): Natación CD 10 si es manso, 15 si es rápido, 20 en rápidos (sin elegir 10); los ríos anchos y lentos cuentan como agua quieta. La armadura resta el doble y con carga pesada se hunde. Quien falla por 5 o más se hunde o es arrastrado río abajo. Más de una hora en el agua: Natación CD 20 o 1d6 de daño no letal. Las monturas tiran su propia Natación; una carreta no cruza sin puente. Se cuenta una hora por río; el SRD no da cifra.${prim ? " <b>Primavera:</b> con la crecida, cada CD sube un escalón (manso pasa a rápido) y los vados pueden desaparecer por días." : ""}`,
            `<b>Fording a river</b> (${rios.length}): Swim DC 10 if calm, 15 if fast, 20 in rapids (no taking 10); wide, slow rivers count as still water. Armor penalty counts double, and a heavy load sinks. Failing by 5 or more means going under or being swept downstream. Over an hour in the water: Swim DC 20 or 1d6 nonlethal damage. Mounts make their own Swim checks; a wagon can't cross without a bridge. One hour is counted per river; the SRD gives no figure.${prim ? " <b>Spring:</b> in flood, each DC goes one step up (calm becomes fast) and fords may vanish for days." : ""}`))
        }
        if (cd.length) pruebas.push(t(`<b>No perderse</b> fuera de camino: quien guía tira Supervivencia una vez por hora en ${cd.join("; ")}. Con poca visibilidad (niebla, lluvia fuerte, de noche), CD 12; vale la CD más alta. +2 con 5 rangos en Conocimiento (geografía) o (local) de la zona. Por camino, río o costa no hay riesgo.`,
          `<b>Not getting lost</b> off-road: the guide makes a Survival check every hour in ${cd.join("; ")}. Poor visibility (fog, heavy rain, night), DC 12; use the highest DC. +2 with 5 ranks in Knowledge (geography) or (local) for the area. Following a road, river or shoreline, there's no risk.`))
      }
      if (CV) {
        const ds_ = CV.dias.filter(Boolean), lis = (xs) => xs.map((D) => fechaTxt(D.f)).join(", ")
        const frio = ds_.filter((D) => D.cl.min < 4), calor = ds_.filter((D) => D.cl.max > 32), vis = ds_.filter((D) => D.vis), nev = ds_.filter((D) => D.nevado)
        if (frio.length) pruebas.push(t(`<b>Frío</b> (${frio.length} de ${ds_.length} días bajan de 4 °C${frio.some((D) => D.cl.min < -18) ? ", alguno de −18 °C" : ""}): sin ropa de invierno, Fortaleza CD 15 cada hora (+1 por cada tirada anterior) o 1d6 de daño no letal${frio.some((D) => D.cl.min < -18) ? "; bajo −18 °C, cada 10 minutos, y con ropa de invierno una vez por hora" : ""}. Supervivencia CD 15 da +2 a esas salvaciones.`,
          `<b>Cold</b> (${frio.length} of ${ds_.length} days drop below 40 °F): without winter clothing, Fortitude DC 15 every hour (+1 per previous check) or 1d6 nonlethal damage. Survival DC 15 gives +2 on those saves.`))
        if (calor.length) pruebas.push(t(`<b>Calor</b> (${calor.length} días pasan de 32 °C): Fortaleza CD 15 cada hora (+1 por cada tirada anterior) o 1d4 de daño no letal; −4 con ropa gruesa o armadura.`, `<b>Heat</b> (${calor.length} days above 90 °F): Fortitude DC 15 every hour (+1 per previous check) or 1d4 nonlethal damage; −4 in heavy clothing or armor.`))
        if (vis.length && m.va !== "aire") pruebas.push(t(`<b>Poca visibilidad</b>, el ${lis(vis)}: avanza a la mitad mientras dura; fuera de camino, Supervivencia CD 12 por hora para no perderse.`, `<b>Poor visibility</b> on ${lis(vis)}: half speed while it lasts; off-road, Survival DC 12 every hour not to get lost.`))
        if (nev.length) pruebas.push(t(`<b>Nieve en el suelo</b>, el ${lis(nev)}: cada casilla cuesta el doble (nieve espesa de ventisca, el cuádruple).`, `<b>Snow on the ground</b> on ${lis(nev)}: each square costs double (heavy blizzard snow, quadruple).`))
      }
      const desglose = (o) => Object.entries(o).filter(([c, v]) => c !== "a" && v * (EN ? 1 : KM) >= 0.5).sort((x, y) => y[1] - x[1]).map(([c, v]) => `${dist(v)} ${t("de", "of")} ${TER[c]}`).join(", ")
      let o = -1
      const lista = GRUPOS.map(([g, l]) => { const op = l.map((x) => `<option value="${++o}"${o === modo ? " selected" : ""}>${x.n}</option>`).join(""); return g ? `<optgroup label="${g}">${op}</optgroup>` : op }).join("")
      const hayCamino = TR.some((x) => x.camino)
      const tiempo = sinCamino ? (campo ? t("Este medio va sólo por camino: destildá «A campo traviesa».", "This means of travel only goes by road: untick “Cross-country”.") : t("Este medio va sólo por camino, y algún tramo no tiene.", "This means of travel only goes by road, and some leg has none."))
        : `${m.va === "aire" ? t("En vuelo, en línea recta", "Flying, in a straight line") : m.va === "suelto" ? t("En marcha (la fuente no da el terreno)", "On the march (the source gives no terrain)") : t("Tiempo", "Time")}: <b>${CV ? dhCV(CV) : dia()} ${ds}</b>` +
          (CV ? `<br><span class="viaje-llega">${t("con el clima; sin clima", "with the weather; without it")}, ${dia()}. ${t("Llega el", "Arrives on")} ${fechaTxt(CV.fin)}.</span>` : "")
      const vuela = m.va === "aire"
      const terr = vuela ? `<p class="nota">${t("En vuelo no cuentan los caminos ni el terreno.", "Flying, roads and terrain don't count.")}</p>` : !red ? (red === false ? `<p class="nota">${t("No se pudo cargar la red de caminos: todo en línea recta y sin terreno.", "The road network could not be loaded: everything straight, with no terrain.")}</p>` : `<p class="nota">${t("Cargando caminos y terreno…", "Loading roads and terrain…")}</p>`)
        : (Object.keys(tc).length ? `<p class="terreno"><b>${t("Por camino", "By road")}:</b> ${desglose(tc)}</p>` : "") +
          (Object.keys(tl).filter((c) => c !== "a").length ? `<p class="terreno"><b>${t("A campo traviesa", "Cross-country")}:</b> ${desglose(tl)}</p>` : "") +
          (agua * (EN ? 1 : KM) >= 0.5 ? `<p class="terreno aviso">${t(`Cruza ${dist(agua)} de agua: a pie o a caballo no se puede, y no entra en el tiempo.`, `Crosses ${dist(agua)} of water: impassable on foot or horseback, and left out of the time.`)}</p>` : "") +
          (rios.length ? `<p class="terreno aviso">${(() => { const nom = [...new Set(rios.filter(Boolean))]; const n = rios.length
            const cc = [...cercanos.values()].map((q) => `${esc(q.c.n)} (${t("a", "")} ${dist(q.mi)}${EN ? " away" : ""})`.replace("( ", "("))
            return (vadea() ? t(`Vadea ${n === 1 ? "un río" : n + " ríos"}${nom.length ? " (" + nom.join(", ") + ")" : ""}: ver las pruebas en «Ver reglas».`, `Fords ${n === 1 ? "a river" : n + " rivers"}${nom.length ? " (" + nom.join(", ") + ")" : ""}: see the checks under “See rules”.`)
              : t(`Cruza ${n === 1 ? "un río" : n + " ríos"} sin puente ni vado conocido${nom.length ? " (" + nom.join(", ") + ")" : ""}: hay que vadear o nadar.`, `Crosses ${n === 1 ? "a river" : n + " rivers"} with no known bridge or ford${nom.length ? " (" + nom.join(", ") + ")" : ""}: wading or swimming is needed.`)) +
              (cc.length ? t(` Cruce conocido más cercano: ${cc.join("; ")}.`, ` Nearest known crossing: ${cc.join("; ")}.`) : "") })()}</p>` : "") +
          (vadear && m.tiro ? `<p class="nota">${t("Una carreta o una diligencia no vadean: van por los puentes.", "A wagon or stagecoach can't ford: it takes the bridges.")}</p>` : "") +
          (porPuente.size ? `<p class="terreno">${t("Pasa por", "Crosses at")}: ${[...porPuente].map(esc).join(", ")}.</p>` : "")
      res.innerHTML = `<ol>${filas}</ol>` +
        `<label class="viaje-campo"><input type="checkbox"${campo ? " checked" : ""}> ${t("A campo traviesa (en línea recta)", "Cross-country (straight line)")}</label>` +
        (MODOS[modo].va !== "aire" ? `<label class="viaje-campo"><input type="checkbox" data-v="si"${vadear ? " checked" : ""}> ${t("Vadear los ríos (sin desviarse a un puente)", "Ford rivers (no detour to a bridge)")}</label>` : "") +
        `<div class="viaje-forzada"><label class="viaje-campo"><input type="checkbox" data-f="si"${forzada ? " checked" : ""}> ${t("Marcha forzada", "Forced march")}</label>` +
        (forzada ? `<select data-f="h" aria-label="${t("Horas de más por día", "Extra hours per day")}">${[1, 2, 3, 4].map((h) => `<option value="${h}"${h === extra ? " selected" : ""}>+${h} ${h === 1 ? t("hora", "hour") : t("horas", "hours")}</option>`).join("")}</select>` : "") + "</div>" +
        `<div class="viaje-forzada"><label class="viaje-campo"><input type="checkbox" data-c="si"${conClima ? " checked" : ""}> ${t("Clima, saliendo el", "Weather, leaving on")}</label>` +
        (conClima ? (() => { const f = salida || (CL ? CL.hoy() : null), mes = f ? (f.festivo ? (salida ? salida.mes : 0) : f.mes) : 0, dd = f && f.dia ? f.dia : 1
          return `<input type="number" data-c="dia" min="1" max="30" value="${dd}" aria-label="${t("Día", "Day")}"><select data-c="mes" aria-label="${t("Mes", "Month")}">${MESES_H.map(([h, es, en], i) => `<option value="${i}"${i === mes ? " selected" : ""}>${h} (${t(es, en)})</option>`).join("")}</select>` })() : "") + "</div>" +
        (conClima && CL === false ? `<p class="nota">${t("No se pudo cargar el clima.", "The weather could not be loaded.")}</p>` : "") +
        (puntos.length < 2 ? `<p>${t("Marcá el próximo punto.", "Mark the next point.")}</p>` :
        `<p class="total"><b>Total: ${dist(vuela ? recto : mi)}</b>${hayCamino && !vuela ? ` <span class="recto">(${t("en línea recta", "straight line")}: ${dist(recto)})</span>` : ""}</p>` + terr +
        `<select class="viaje-modo" aria-label="${t("Medio de viaje", "Means of travel")}">${lista}</select>` +
        `<p>${tiempo}</p>` +
        (CL && !sinCamino && (red || vuela) ? `<p class="viaje-cuaderno"><a href="${VIAJE_RAIZ}para-el-dm/cuaderno-de-viaje" target="_blank" data-cuaderno="si" style="display:inline-block;padding:6px 12px;border:1px solid #3d3265;border-radius:4px;color:inherit;font-weight:700;text-decoration:none">${t("Llevar al cuaderno de viaje", "Take to the travel notebook (in Spanish)")}</a></p>` : "") + (forzada && m.va === "suelto" ? `<p class="nota">${t("La marcha forzada no se aplica al ejército: la cifra es de la fuente.", "Forced march doesn't apply to the army: the figure comes from the source.")}</p>` : "") +
        (CV ? `<details class="viaje-dias"${climaAbierto ? " open" : ""}><summary>${t("Clima día por día", "Weather day by day")} <span class="cuantas">(${CV.dias.filter(Boolean).length})</span></summary><ol class="viaje-dias-lista">` +
          CV.dias.map((D, i) => D ? `<li><b>${fechaTxt(D.f)}</b> <span class="viaje-ic">${icDia(D)}</span> ${grados(D.cl.max)} / ${grados(D.cl.min)}, ${EN ? (P_EN[D.cl.precip] || P_EN[D.cl.cielo]) : CL.frase(D.cl).toLowerCase()}` +
            `${D.x < 0.99 ? ` · <span class="aviso">${t("rinde", "progress")} ${Math.round(D.x * 100)} %</span>` : ""}<span class="tramo"> · ${t("tramo", "leg")} ${[...D.tramos].map((k) => `${k + 1}–${k + 2}`).join(", ")}</span></li>` : "").join("") +
          `</ol><p class="nota">${t("El tiempo de cada día sale del almanaque de la wiki, para el terreno donde amanece el grupo. Nieve en el suelo, el doble de costo; ventisca, el cuádruple; niebla y tormentas, el doble mientras duran (SRD 3.5). La lluvia no frena.", "Each day's weather comes from the wiki's almanac, for the terrain where the party wakes up. Snow on the ground doubles the cost; a blizzard quadruples it; fog and storms double it while they last (SRD 3.5). Rain doesn't slow travel.")}</p></details>` : "") +
        `<details class="viaje-reglas"${reglasAbiertas ? " open" : ""}><summary>${t("Ver reglas", "See rules")}${pruebas.length ? ` <span class="cuantas">(${pruebas.length} ${pruebas.length === 1 ? t("prueba", "check") : t("pruebas", "checks")})</span>` : ""}</summary>` +
        (pruebas.length ? `<ul class="viaje-pruebas">${pruebas.map((x) => `<li>${x}</li>`).join("")}</ul>` : "") +
        `<p class="origen">${m.g ? `<b>${m.g}.</b> ` : ""}${m.nota || ""}</p>` +
        `<p class="nota">${t("Terreno: tabla del SRD 3.5. Camino de colina, montaña o pantano rinde tres cuartos; de desierto, la mitad. Sin camino: llano y páramo tres cuartos, el resto la mitad.", "Terrain: SRD 3.5 table. A road through hills, mountains or swamp counts three quarters; through desert, half. Off-road: plains and moor three quarters, the rest half.")}</p>` +
        `<p class="nota">${t("Cada tramo va por camino o derecho, lo que sea más rápido; para llegar al camino o salir de él, a campo traviesa (línea punteada). «A campo» y «parte a campo» marcan los tramos con más de 6 km fuera de camino.", "Each leg goes by road or straight, whichever is faster; getting to or off the road is cross-country (dotted line). “Cross-country” and “partly cross-country” mark legs with over 4 miles off-road.")}</p></details>`)
      const sel = res.querySelector("select.viaje-modo")
      if (sel) sel.addEventListener("change", () => { modo = +sel.value; pintar(); panel.getContainer().querySelector(".viaje-res select.viaje-modo").focus() })
      res.querySelector(".viaje-campo input").addEventListener("change", (e) => { campo = e.target.checked; pintar() })
      const cv_ = res.querySelector('[data-v="si"]')
      if (cv_) cv_.addEventListener("change", (e) => { vadear = e.target.checked; pintar() })
      res.querySelector('[data-f="si"]').addEventListener("change", (e) => { forzada = e.target.checked; pintar() })
      const hf = res.querySelector('[data-f="h"]')
      if (hf) hf.addEventListener("change", () => { extra = +hf.value; pintar() })
      res.querySelector('[data-c="si"]').addEventListener("change", (e) => { conClima = e.target.checked; if (conClima) cargarClima(); pintar() })
      const cd_ = res.querySelector('[data-c="dia"]'), cm_ = res.querySelector('[data-c="mes"]')
      const fijar = () => { salida = { mes: +cm_.value, dia: Math.max(1, Math.min(30, Math.round(+cd_.value) || 1)) }; pintar() }
      if (cd_) { cd_.addEventListener("change", fijar); cm_.addEventListener("change", fijar) }
      // cuaderno de viaje (web/encuentros/cuaderno.js): se lleva la ruta en pasos, el medio y la fecha de salida
      const cu = res.querySelector("[data-cuaderno]")
      if (cu) cu.addEventListener("click", (e) => {
        const f0 = salida ? CL.fechaDe(CL.hoy().anio, CL.ordinal(CL.hoy().anio, salida.mes, salida.dia)) : CL.hoy(), n3 = (v) => Math.round(v * 1000) / 1000
        try {
          localStorage.setItem("cormyr-viaje-nuevo", JSON.stringify({
            puntos: puntos.map((q, i) => ({ n: nom(i), x: Math.round(q.x), y: Math.round(q.y) })), medio: { n: m.n, va: m.va, vel: m.v[0] }, jornada: JORNADA,
            salida: { anio: f0.anio, n: f0.n }, millas: n3(vuela ? recto : mi),
            // [x, y, millas, terreno, rinde, tramo, por camino] · vado: [x, y, 0, "v", horas, tramo, 0]
            pasos: pasosDe(TR, m).map((s) => s.horas ? [Math.round(s.px), Math.round(s.py), 0, "v", s.horas, s.k, 0] : [Math.round(s.px), Math.round(s.py), Math.round(s.mi * 1e5) / 1e5, s.c, s.x, s.k, s.cam ? 1 : 0]),
          }))
        } catch { e.preventDefault(); cu.parentNode.insertAdjacentHTML("beforeend", ` <span class="aviso">${t("El navegador no dejó guardar el viaje.", "The browser refused to store the trip.")}</span>`) }
      })
      const dd_ = res.querySelector(".viaje-dias")
      if (dd_) dd_.addEventListener("toggle", () => (climaAbierto = dd_.open))
      const dr = res.querySelector(".viaje-reglas")
      if (dr) dr.addEventListener("toggle", () => (reglasAbiertas = dr.open))
      res.querySelectorAll(".viaje-quitar").forEach((b) => b.addEventListener("click", () => { puntos.splice(+b.dataset.i, 1); pintar() }))
      const ol = res.querySelector("ol")
      ol.scrollTop = ol.scrollHeight
    }
    const medir = (on) => {
      midiendo = on
      lienzo.classList.toggle("midiendo", on)
      map.doubleClickZoom[on ? "disable" : "enable"]()
      // un temblor de la mano al apretar no cuenta como arrastre
      if (map.dragging._draggable) map.dragging._draggable.options.clickTolerance = on ? 8 : 3
      if (on) panel.getContainer().querySelector("details").open = false
      marcarIman(null)
      pintar()
    }
    const accion = {
      medir: () => { cargarRed(); cargarClima(); medir(true) },
      terminar: () => medir(false),
      atras: () => { puntos.pop(); pintar() },
      borrar: () => { puntos = []; pintar() },
    }
    // Punto de la pantalla → px del mapa, por el lugar que ocupa la grilla en ese instante: vale también durante el zoom.
    const enMapa = (e) => { const q = svg.getBoundingClientRect(); return { x: ((e.clientX - q.x) / q.width) * W, y: ((e.clientY - q.y) / q.height) * H, k: q.width / W } }
    const cercano = (p) => {
      let mejor = null, min = Infinity
      for (const { l, m } of marcas) {
        const ic = m.getElement()
        if (!ic || /^(region|region2|paraje)$/.test(l.t) || getComputedStyle(ic).display === "none") continue
        const q = Math.hypot(l.x - p.x, l.y - p.y) * p.k
        if (q <= Math.max(IMAN, ic.offsetWidth / 2) && q < min) { min = q; mejor = { l, ic } }
      }
      return mejor
    }
    let imantado = null
    const marcarIman = (ic) => {
      if (ic === imantado) return
      if (imantado) imantado.classList.remove("viaje-iman")
      if (ic) ic.classList.add("viaje-iman")
      imantado = ic
    }
    lienzo.addEventListener("mousemove", (e) => { if (midiendo) marcarIman(e.target.closest(".leaflet-control") ? null : cercano(enMapa(e))?.ic || null) })
    map.on("zoomend", () => { if (puntos.length) pintar() }) // lo marcado en medio de un zoom se acomoda al terminar
    map.on("click", (ev) => {
      if (!midiendo) return
      const e = ev.originalEvent, ahora = Date.now()
      const repetido = ahora - ultimo.t < 450 && Math.hypot(e.clientX - ultimo.x, e.clientY - ultimo.y) < 6 // doble clic = un punto
      ultimo = { x: e.clientX, y: e.clientY, t: ahora }
      if (repetido) return
      const p = enMapa(e)
      if (p.x < 0 || p.y < 0 || p.x > W || p.y > H) return // fuera del dibujo
      const c = cercano(p)
      puntos.push(c ? { x: c.l.x, y: c.l.y, n: c.l.n } : { x: p.x, y: p.y })
      pintar()
    })

    // ---------------------------------------------------------------- botón
    const b = document.createElement("button")
    b.type = "button"
    b.className = "mapa-boton mapa-grilla"
    b.setAttribute("aria-pressed", "false")
    b.title = t("Grilla hexagonal con las jornadas de viaje", "Hex grid showing days of travel")
    b.textContent = t("Grilla de viaje", "Travel grid")
    el.querySelector(".mapa-todo").before(b)
    b.addEventListener("click", () => {
      const on = b.getAttribute("aria-pressed") !== "true"
      b.setAttribute("aria-pressed", on)
      if (on) {
        capa.addTo(map); puentes.addTo(map); linea.addTo(map); panel.addTo(map)
        pintar()
      } else {
        puntos = []
        medir(false)
        capa.remove(); puentes.remove(); linea.remove(); panel.remove()
      }
    })
  },
}
