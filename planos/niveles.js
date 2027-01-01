/* Un solo mapa: reino ↔ ciudad ↔ edificio (2026-12-24, regla del usuario: «en los mapas debería haber una continuidad»).
   Alejarse más allá de un nivel muestra el de arriba, centrado en el lugar del que se sale; acercarse sobre un lugar con
   plano entra en él. Vale desde el atlas, el artículo de una ciudad y el de un edificio, siempre en el mismo recuadro.
   Cada nivel es el mapa que ya existía (mapa.js, plano-ciudad.js, plano-fortaleza.js); este archivo los apila y pasa de uno
   a otro. Los datos salen de planos/niveles.json (web/planos.tsv) y planos/fortalezas.json: aquí no hay nombres de lugares.
   También se enganchan el plano chico del artículo de un local y el recuadro «Dónde queda» (una imagen fija que, al tocarla,
   se vuelve el mapa del reino, con el lugar del artículo señalado). Vale igual en español y en inglés.
   Cómo se conecta un plano nuevo: docs/sesiones/mapa.md, «Conectar un plano nuevo». */
(function () {
  "use strict"
  if (window.NIVELES) return
  const yo = document.currentScript && document.currentScript.src
  if (!yo) return
  const EN = document.documentElement.lang === "en", _ = (es, en) => (EN ? en : es)
  const RAIZ = yo.replace(/planos\/niveles\.js.*$/, ""), V = (yo.match(/[?&]v=([^&]+)/) || [])[1] || "", v = V ? "?v=" + V : ""
  const quieto = () => matchMedia("(prefers-reduced-motion:reduce)").matches
  const pon = (tag, attrs) => new Promise((ok, mal) => { const e = document.createElement(tag); Object.assign(e, attrs); e.onload = ok; e.onerror = () => { e.remove(); mal(new Error("no carga " + (attrs.src || attrs.href))) }; document.head.append(e) })
  const lee = (u) => fetch(RAIZ + u + v).then((r) => { if (!r.ok) throw new Error(u); return r.json() })
  const guiones = {}
  const guion = (nombre, src) => window[nombre] ? Promise.resolve() : (guiones[nombre] = guiones[nombre] || pon("script", { src: RAIZ + src + v }).catch((e) => { delete guiones[nombre]; throw e }))
  let CIUDADES = null, EDIFICIOS = null
  let pedido = null
  // los datos se piden recién cuando hacen falta: «Dónde queda» está en muchos artículos y casi nunca se toca
  const datos = () => pedido || (pedido = Promise.all([lee("planos/niveles.json"), lee("planos/fortalezas.json").catch(() => ({}))])
    .then(([n, f]) => { CIUDADES = n.ciudades; EDIFICIOS = f }).catch((e) => { pedido = null; throw e }))
  const estilos = () => { if (!document.getElementById("niveles-css")) pon("link", { id: "niveles-css", rel: "stylesheet", href: RAIZ + "planos/niveles.css" + v }).catch(() => {}) }

  // un edificio cuelga de su ciudad («ciudad.plano») o, si está suelto, del reino («reino»: su nombre en el mapa del reino)
  const suelto = (c) => !!(EDIFICIOS[c] && EDIFICIOS[c].reino)
  const madre = (c) => suelto(c) ? "reino" : EDIFICIOS[c].ciudad.plano
  const enReino = (c) => CIUDADES[c] ? CIUDADES[c].nombre : suelto(c) ? EDIFICIOS[c].reino : ""      // el lugar del reino donde está
  const bajables = () => [...Object.keys(CIUDADES), ...Object.keys(EDIFICIOS).filter(suelto)]

  const ORDEN = { recorte: 0, reino: 0, ciudad: 1, edificio: 2 }
  const anfitriones = new WeakMap()

  /* ---------- los tres niveles, con la misma forma ---------- */
  function reino(el) {
    const ctx = el._ctx, m = ctx.map, marco = el.querySelector(".mapa-lienzo")
    const lugar = (c) => ctx.lugares.find((l) => l.n === enReino(c))
    const punto = (c) => { const l = lugar(c); return l && m.latLngToContainerPoint(m.unproject([l.x, l.y], ctx.Z)) }
    return { tipo: "reino", clave: "reino", el, marco, mapa: m, punto,
      llena: () => el.classList.contains("pantalla-completa"),
      completa(si) { if (si !== this.llena()) { el.querySelector(".mapa-completa").click(); m.invalidateSize({ animate: false }) } },
      activa(si) { si ? m.scrollWheelZoom.enable() : m.scrollWheelZoom.disable() },
      desde(c) { const l = lugar(c); if (!l) return; el.dispatchEvent(new Event("mapa-ubicado")); m.setView(m.unproject([l.x, l.y], ctx.Z), m.getMaxZoom() - 1.75, { animate: false }) },
      // el mismo encuadre que tenía la imagen fija
      ubica(u) { const l = ctx.lugares.find((l) => l.u === u || l.u === "en/" + u); if (!l) return; el.dispatchEvent(new Event("mapa-ubicado"))
        const q = (x, y) => m.unproject([x, y], ctx.Z); m.fitBounds([q(l.x - 700, l.y - 350), q(l.x + 700, l.y + 350)], { animate: false }); this.senala(l.n) },
      // el lugar del artículo queda señalado, aunque de lejos su nombre no se muestre
      senala(n) { for (const x of el.querySelectorAll(".nv-aqui")) x.classList.remove("nv-aqui")
        const k = n && ctx.porNombre[n.toLowerCase()], e = k && k.getElement(); if (e) e.classList.add("nv-aqui") },
      // la ciudad o el edificio suelto al que se está apuntando: lo que está bajo el puntero o lo que se tocó, si sigue a la vista; entre varios, el tocado y si no el más cercano
      destino(p) {
        if (marco.classList.contains("midiendo")) return
        const w = marco.clientWidth, h = marco.clientHeight, cerca = Math.max(60, Math.min(w, h) * .2)
        let cual, d0 = cerca
        for (const c of bajables()) { const q = punto(c); if (!q) continue
          if (el.dataset.elegido === enReino(c) && q.x > 0 && q.y > 0 && q.x < w && q.y < h) return c
          const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < d0) { d0 = d; cual = c } }
        return cual
      } }
  }
  // «Dónde queda»: la imagen fija del artículo. No es un nivel: es la puerta del mapa del reino
  function recorte(el) {
    return { tipo: "recorte", clave: "recorte", el, marco: el, lugar: el.dataset.recorte, llena: () => false, completa() {}, activa() {} }
  }
  function ciudad(el) {
    const id = el.dataset.ciudad, m = el._mapa
    return { tipo: "ciudad", clave: id, el, marco: el.querySelector(".pc-marco"), mapa: m,
      punto: (e) => el._fortalezas && el._fortalezas[e] && el._fortalezas[e].punto(),
      llena: () => el.classList.contains("pc-full"),
      completa(si) { el._completa(si); m.invalidateSize({ animate: false }) },
      activa: (si) => el._activo(si),
      desde(e) { const f = el._fortalezas && el._fortalezas[e]; f ? f.vuelta() : el._encuadrar() },
      entero: () => el._encuadrar(true) }
  }
  function edificio(el) {
    return { tipo: "edificio", clave: el.dataset.id, el, get marco() { return el.querySelector(".pf-marco") || el },
      llena: () => el.classList.contains("pf-full"), completa: (si) => el._completa(si), activa() {}, entero: () => el._volver() }
  }

  /* ---------- un recuadro con sus niveles ---------- */
  function anfitrion(el, tipo) {
    if (anfitriones.has(el)) return anfitriones.get(el)
    estilos()
    const caja = document.createElement("div"); caja.className = "nv"
    el.before(caja); caja.append(el)
    const voz = document.createElement("p"); voz.className = "nv-voz"; voz.setAttribute("role", "status"); caja.append(voz)
    const chica = tipo === "recorte" || el.hasAttribute("data-foco")
    if (chica) caja.classList.add("nv-chica")      // recuadro bajo: de la barra quedan la guía y la pantalla completa
    const H = { caja, voz, nativo: tipo, niveles: {}, actual: null, yendo: false, tapa: 0, tope: 0, rastro: [], suma: 0, ultima: 0 }
    anfitriones.set(el, H)
    // mientras se pasa de nivel, y un momento después, la rueda no hace nada: un mismo envión no salta dos niveles
    caja.addEventListener("wheel", (e) => {
      const ya = performance.now()
      if (!H.yendo && ya >= H.tapa) return
      if (!H.yendo) H.tapa = Math.min(H.tope, Math.max(H.tapa, ya + 140))
      e.preventDefault(); e.stopImmediatePropagation()
    }, { capture: true, passive: false })
    // en un artículo, el mapa del reino suelta la rueda al salir del recuadro, como los planos
    if (tipo !== "reino") caja.addEventListener("mouseleave", () => { const N = H.actual; if (N && N.tipo === "reino" && !N.llena()) N.activa(false) })
    return H
  }
  const padre = (H, N) => N.tipo === "edificio" ? madre(N.clave) : "reino"

  let REINO = null                                   // hay un solo mapa del reino por página: va al recuadro que lo pide
  async function muda(H) {
    const N = REINO, D = N.H
    delete D.niveles.reino
    if (D.actual === N) {                            // el recuadro que lo tenía vuelve a su propio mapa
      if (N.llena()) N.completa(false)
      const P = D.propio; P.el.style.visibility = ""; P.el.inert = false
      D.actual = P; recorrido(D, P); guias(D); puerta(D)
    }
    N.senala()
    N.el.style.visibility = "hidden"; N.el.inert = true
    H.caja.append(N.el); N.H = H; H.niveles.reino = N; N.activa(false)
    return N
  }
  async function nivel(H, clave) {
    if (H.niveles[clave]) return H.niveles[clave]
    if (clave === "reino" && REINO) return muda(H)
    const el = document.createElement("div"); let N
    el.classList.add("nv-capa"); el.style.visibility = "hidden"; el.inert = true
    try {
      if (clave === "reino") {
        if (document.getElementById("mapa-reino")) throw new Error("ya hay un mapa del reino en la página")
        el.id = "mapa-reino"; el.classList.add("mapa-reino"); H.caja.append(el)
        const listo = new Promise((ok, mal) => { el.addEventListener("mapa-listo", ok, { once: true }); setTimeout(() => mal(new Error("el mapa del reino no respondió")), 25000) })
        if (window.MAPA_INICIAR) window.MAPA_INICIAR()
        else await guion("MAPA_INICIAR", "codice/mapa/mapa.js").catch(() => guion("MAPA_INICIAR", "mapa/mapa.js"))
        await listo
        N = reino(el)
      } else if (suelto(clave)) {                    // un edificio suelto se abre directo sobre el mapa del reino
        el.dataset.id = clave; el.dataset.capa = "1"; H.caja.append(el)
        await guion("PLANO_FORTALEZA", "planos/plano-fortaleza.js")
        await window.PLANO_FORTALEZA.montar(el)
        el._subir = () => sube(H)
        N = edificio(el)
      } else {
        el.classList.add("plano-ciudad"); el.dataset.ciudad = clave
        if (H.nativo === "reino") el.dataset.libre = "1"
        await Promise.all([guion("PLANO_CIUDAD", "planos/plano-ciudad.js"), guion("PLANO_FORTALEZA", "planos/plano-fortaleza.js")])
        el.dataset.listo = el.dataset.enlaces = "1"; H.caja.append(el)
        await window.PLANO_CIUDAD.montar(el)
        await window.PLANO_FORTALEZA.datos().catch(() => {})
        window.PLANO_FORTALEZA.iniciar(); await new Promise((r) => setTimeout(r))
        N = ciudad(el); N.entero()                  // ya en su encuadre de entrada: las teselas se van cargando
      }
    } catch (e) { el.remove(); throw e }
    if (H.nativo === "edificio" && N.tipo === "ciudad") el._entrar = (id) => { if (!H.niveles[id]) return false; pasa(H, id); return true }
    if (clave === "reino") REINO = N
    H.niveles[clave] = N; conecta(H, N)
    return N
  }

  /* ---------- pasar de un nivel a otro ---------- */
  // del reino a la ciudad: un solo zoom. Los dos mapas crecen juntos, a la misma escala y sobre el mismo punto, desde el
  // tope del reino hasta el plano entero. Devuelve false si no se puede empalmar (ciudad fuera de la vista o reino muy lejos)
  const MILLA = 10.9                                 // px por milla del mapa del reino en su zoom Z (docs/mapa/escala.md)
  async function empalma(H, A, B, p) {
    const a = A.marco.getBoundingClientRect(), b = B.marco.getBoundingClientRect(), ctx = A.el._ctx
    if (!p || p.x < 0 || p.y < 0 || p.x > a.width || p.y > a.height || !B.el._pxMilla) return false
    const k = B.el._pxMilla * 2 ** B.mapa.getZoom() / (MILLA * 2 ** (A.mapa.getZoom() - ctx.Z))
    if (!(k > 1.2 && k < 48)) return false
    // el plano entra dibujado, no en blanco
    await Promise.race([Promise.all([...B.marco.querySelectorAll("img.leaflet-tile")].map((i) => i.decode().catch(() => {}))), new Promise((r) => setTimeout(r, 700))])
    const dx = a.left + A.marco.clientLeft - b.left - B.marco.clientLeft, dy = a.top + A.marco.clientTop - b.top - B.marco.clientTop
    const q = { x: B.marco.clientWidth / 2 - dx, y: B.marco.clientHeight / 2 - dy }      // dónde termina la ciudad, en px del marco del reino
    const pr = A.mapa.getPane("mapPane"), pc = B.mapa.getPane("mapPane"), fr = [], fc = [], N = 40
    for (let i = 0; i <= N; i++) {
      const t = i / N, u = t * t * (3 - 2 * t), s = k ** u, x = p.x + (q.x - p.x) * u, y = p.y + (q.y - p.y) * u
      fr.push({ translate: `${x - s * p.x}px ${y - s * p.y}px`, scale: String(s) })
      fc.push({ translate: `${x + dx - s / k * (q.x + dx)}px ${y + dy - s / k * (q.y + dy)}px`, scale: String(s / k) })
    }
    const T = { duration: 1000, fill: "both" }, X = [], va = (e, f) => { if (e) X.push(e.animate(f, T)) }
    H.caja.classList.add("nv-pasa"); B.el.classList.add("nv-arriba")
    pr.style.transformOrigin = pc.style.transformOrigin = "0 0"
    va(pr, fr); va(pc, fc)
    va(pc, [{ opacity: 0 }, { opacity: 1, offset: .35 }, { opacity: 1 }])
    // nombres y marcas del reino: se van antes de agrandarse; el papel del plano llega al final
    for (const n of ["markerPane", "tooltipPane", "popupPane"]) va(A.mapa.getPane(n), [{ opacity: 1 }, { opacity: 0, offset: .25 }, { opacity: 0 }])
    for (const c of [B.marco, B.marco.querySelector(".pc-lienzo")]) { const f = getComputedStyle(c).backgroundColor; va(c, [{ backgroundColor: "transparent" }, { backgroundColor: "transparent", offset: .7 }, { backgroundColor: f }]) }
    for (const c of B.el.querySelectorAll(".leaflet-control-container, .pc-velo")) va(c, [{ opacity: 0 }, { opacity: 0, offset: .6 }, { opacity: 1 }])
    for (const c of A.el.children) if (!c.contains(A.marco)) va(c, [{ opacity: 1 }, { opacity: 0, offset: .4 }, { opacity: 0 }])
    for (const c of B.el.children) if (!c.contains(B.marco)) va(c, [{ opacity: 0 }, { opacity: 0, offset: .4 }, { opacity: 1 }])
    await Promise.race([Promise.all(X.map((x) => x.finished)).catch(() => {}), new Promise((r) => setTimeout(r, 1400))])
    A.el.style.visibility = "hidden"; X.forEach((x) => x.cancel())
    pr.style.transformOrigin = pc.style.transformOrigin = ""
    B.el.classList.remove("nv-arriba"); H.caja.classList.remove("nv-pasa")
    return true
  }
  async function pasa(H, clave) {
    const A = H.actual
    if (H.yendo || !A || A.clave === clave) return
    H.yendo = true; H.suma = 0
    const cartel = setTimeout(() => H.caja.classList.add("nv-carga"), 250)
    let B
    try { await datos(); B = await trae(H, clave) } catch (e) {
      H.yendo = false; H.tapa = H.tope = performance.now() + 600; H.voz.textContent = _("No se pudo cargar el mapa.", "The map could not be loaded."); console.warn(e); return
    } finally { clearTimeout(cartel); H.caja.classList.remove("nv-carga") }
    if (!H.caja.isConnected) { H.yendo = false; return }
    const entra = ORDEN[B.tipo] > ORDEN[A.tipo], llena = A.llena(), arriba = entra ? B : A
    // de un edificio al reino: se centra en la ciudad de ese edificio
    const sale = !entra && (A.tipo === "edificio" && B.tipo === "reino" && !suelto(A.clave) ? madre(A.clave) : A.clave)
    H.actual = B; recorrido(H, B); guias(H)      // antes de ubicar la vista: la guía puede cambiarle el alto al mapa
    B.el.style.visibility = ""; B.el.inert = false
    // un edificio suelto no entra en un recuadro bajo ni en el celular: va a pantalla completa, y al salir el mapa vuelve a su recuadro
    const amplia = entra && !llena && suelto(clave) && (H.caja.clientHeight < 380 || matchMedia("(max-width:700px)").matches)
    if (amplia || (llena && !(H.amplio && !entra))) B.completa(true)
    H.amplio = amplia
    if (B.mapa) B.mapa.invalidateSize({ animate: false })
    if (A.tipo === "recorte") B.ubica(A.lugar); else entra ? B.entero() : B.desde(sale)
    const p = entra ? A.punto && A.punto(A.tipo === "reino" && B.tipo === "edificio" && !suelto(clave) ? madre(clave) : clave) : A.tipo !== "recorte" && B.punto(sale)
    const w = arriba.marco.clientWidth || 1, h = arriba.marco.clientHeight || 1
    const eje = p ? `${Math.min(100, Math.max(0, p.x / w * 100))}% ${Math.min(100, Math.max(0, p.y / h * 100))}%` : "50% 50%"
    if (A.tipo === "recorte") { if (!quieto()) B.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 }) }
    else if (!quieto() && !document.hidden && !(A.tipo === "reino" && B.tipo === "ciudad" && await empalma(H, A, B, p))) {
      H.caja.classList.add("nv-pasa"); arriba.el.classList.add("nv-arriba"); arriba.marco.style.transformOrigin = eje
      const chico = { transform: "scale(.1)", opacity: 0 }, medio = { transform: "scale(.42)", opacity: 1, offset: entra ? .45 : .55 }, grande = { transform: "none", opacity: 1 }
      const x = arriba.marco.animate(entra ? [chico, medio, grande] : [grande, medio, chico], { duration: entra ? 620 : 520, easing: "cubic-bezier(.4,0,.2,1)", fill: "both" })
      for (const b of arriba.el.children) if (!b.contains(arriba.marco)) b.animate(entra ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], { duration: 420 })
      await Promise.race([x.finished.catch(() => {}), new Promise((r) => setTimeout(r, 900))])      // si la pestaña se duerme, igual termina
      A.el.style.visibility = "hidden"; x.cancel(); arriba.marco.style.transformOrigin = ""
      arriba.el.classList.remove("nv-arriba"); H.caja.classList.remove("nv-pasa")
    }
    A.el.style.visibility = "hidden"; A.el.inert = true
    if (llena) A.completa(false)
    if (A.tipo !== "edificio") A.activa(false)
    B.activa(true)
    if (B.tipo !== "edificio") B.mapa.getContainer().focus({ preventScroll: true })
    botones(H, B); puerta(H)
    H.voz.textContent = nombre(B.clave)
    H.recien = entra && B.tipo === "ciudad"
    H.yendo = false; H.tapa = performance.now() + 450; H.tope = H.tapa + 900
  }
  const sube = (H, hasta) => { const N = H.actual; if (N && ORDEN[N.tipo]) pasa(H, hasta || padre(H, N)) }

  /* ---------- la guía: Cormyr › Arabel › La Ciudadela ---------- */
  const nombre = (c) => c === "reino" ? "Cormyr" : CIUDADES[c] ? CIUDADES[c].nombre : (EN && EDIFICIOS[c].en || EDIFICIOS[c]).nombre
  function recorrido(H, N) {
    const r = !ORDEN[N.tipo] ? ["reino"] : N.tipo === "ciudad" ? ["reino", N.clave] : suelto(N.clave) ? ["reino", N.clave] : ["reino", madre(N.clave), N.clave]
    // lo ya visitado más abajo queda a mano para volver
    if (!r.every((x, i) => H.rastro[i] === undefined || H.rastro[i] === x) || r.length >= H.rastro.length) H.rastro = r
  }
  function guias(H) {
    for (const N of Object.values(H.niveles)) {
      if (N.tipo === "edificio" || N.tipo === "recorte") continue           // el visor del edificio trae la suya
      let barra = N.el.querySelector(".mapa-barra, .pc-herr")      // en la barra: sobre el dibujo taparía lugares
      if (!barra) {                                 // el plano chico no tiene barra: la guía va arriba del recuadro
        barra = H.caja.previousElementSibling
        if (!barra || !barra.classList.contains("nv-renglon")) { barra = document.createElement("div"); barra.className = "nv-renglon"; H.caja.before(barra) }
      }
      let g = barra.querySelector(".nv-guia")
      if (!g) {
        g = document.createElement("nav"); g.className = "nv-guia"; g.setAttribute("aria-label", _("Dónde estás", "Where you are"))
        g.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) baja(H, b.dataset.c) })
        barra.append(g)
      }
      g.hidden = H.rastro.length < 2
      const aqui = H.actual.clave
      g.innerHTML = "<ol>" + H.rastro.map((c) => `<li>${c === aqui ? `<span aria-current="page"></span>` : `<button type="button" data-c="${c}"></button>`}</li>`).join("") + "</ol>"
      g.querySelectorAll("li").forEach((li, i) => { li.firstChild.textContent = nombre(H.rastro[i]) })
    }
  }
  // «Dónde queda»: el botón que vuelve viva la imagen; vuelve a verse si el mapa del reino se fue a otro recuadro
  function puerta(H) {
    if (H.nativo !== "recorte") return
    let b = H.puerta
    if (!b) {
      b = H.puerta = document.createElement("button"); b.type = "button"; b.className = "nv-puerta"
      b.innerHTML = `<span>${_("Toca el mapa para explorarlo", "Tap the map to explore it")}</span>`
      b.addEventListener("click", () => pasa(H, "reino")); H.caja.append(b)
    }
    b.hidden = H.actual.tipo !== "recorte"
  }
  function baja(H, c) {
    const N = H.actual
    if (EDIFICIOS[c] && !suelto(c) && !H.niveles[c]) {            // el edificio se abre encima del plano de su ciudad
      const suya = madre(c), abre = () => { const f = H.actual.el._fortalezas; if (H.actual.clave === suya && f && f[c]) f[c].abre() }
      return N.clave === suya ? abre() : pasa(H, suya).then(abre)
    }
    pasa(H, c)
  }

  /* ---------- rueda, botones, pellizco y teclado ---------- */
  const CERCA = .03
  // ¿a dónde lleva seguir en ese sentido? «entra» y «sale» solo cuentan con el nivel ya en su tope
  function sigue(N, mas, p) {
    const z = N.mapa.getZoom()
    if (N.tipo === "reino") return mas && z >= N.mapa.getMaxZoom() - CERCA ? N.destino(p) : null
    if (!mas) return z <= N.mapa.getMinZoom() + CERCA ? "reino" : null
  }
  function botones(H, N) {
    if (!N.mapa) return
    const w = N.marco.clientWidth / 2, h = N.marco.clientHeight / 2
    for (const [cl, mas] of [["in", true], ["out", false]]) {
      const b = N.marco.querySelector(".leaflet-control-zoom-" + cl)
      if (b && b.classList.contains("leaflet-disabled") && sigue(N, mas, { x: w, y: h })) { b.classList.remove("leaflet-disabled"); b.setAttribute("aria-disabled", "false") }
    }
  }
  function conecta(H, N) {
    N.H = H                                         // el mapa del reino puede mudarse de recuadro: siempre se mira N.H
    if (N.tipo === "edificio") return
    const M = N.marco, m = N.mapa, centro = () => ({ x: M.clientWidth / 2, y: M.clientHeight / 2 })
    const lugar = (x, y) => { const r = M.getBoundingClientRect(); return { x: x - r.left, y: y - r.top } }
    const va = (mas, p) => {
      if (N.H.yendo || N.H.actual !== N) return false
      if (N.tipo === "ciudad" && mas) return Object.values(N.el._fortalezas || {}).some((f) => f.entra([p.x, p.y]))
      const c = sigue(N, mas, p); if (!c) return false
      pasa(N.H, c); return true
    }
    N.el._subir = () => sube(N.H, "reino")            // desde el visor de un edificio abierto encima: «Cormyr»
    // rueda: en el tope hace falta un tirón más para cambiar de nivel, así no rebota
    M.addEventListener("wheel", (e) => {
      if (N.H.yendo || N.H.actual !== N || !m.scrollWheelZoom.enabled() || m._animatingZoom) return
      if (e.target.closest && e.target.closest(".leaflet-control, .mapa-viaje")) return
      const mas = e.deltaY < 0; if (N.tipo === "ciudad" && mas) return      // lo resuelve plano-fortaleza.js
      const p = lugar(e.clientX, e.clientY), c = e.deltaY && sigue(N, mas, p)
      if (!c) { N.H.suma = 0; return }
      const ya = performance.now(); if (ya - N.H.ultima > 700 && !N.H.recien) N.H.suma = 0
      N.H.ultima = ya; N.H.suma += Math.abs(e.deltaY) * (e.deltaMode ? 33 : 1)
      e.preventDefault(); e.stopPropagation()
      // recién entrado, el plano ya está en su tope lejano: el primer paso de rueda hacia afuera no alcanza para salir
      if (N.H.suma >= (N.H.recien ? 160 : 60)) pasa(N.H, c)
    }, { capture: true, passive: false })
    M.addEventListener("click", (e) => {
      const b = e.target.closest(".leaflet-control-zoom-in, .leaflet-control-zoom-out")
      if (b && va(b.classList.contains("leaflet-control-zoom-in"), centro())) { e.preventDefault(); e.stopPropagation(); return }
      // «Ver plano de la ciudad», en la ficha de un lugar del reino: se abre aquí mismo
      const a = e.target.closest("a[data-nivel]"), c = a && planoDe(a.dataset.nivel)
      if (c && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); pasa(N.H, c) }
    }, true)
    M.addEventListener("dblclick", (e) => { if (!e.target.closest(".leaflet-control") && va(true, lugar(e.clientX, e.clientY))) { e.preventDefault(); e.stopPropagation() } }, true)
    M.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return
      const mas = e.key === "+" || e.key === "=" ? true : e.key === "-" || e.key === "_" ? false : null
      if (mas !== null && va(mas, centro())) { e.preventDefault(); e.stopPropagation() }
    }, true)
    // pellizco: cuenta lo que pidieron los dedos, aunque el mapa ya esté en su tope
    let g = null
    const dos = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
    M.addEventListener("touchstart", (e) => { if (e.touches.length === 2) g = { d: dos(e.touches), z: m.getZoom(), pide: m.getZoom(), p: lugar((e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2) } }, { passive: true, capture: true })
    M.addEventListener("touchmove", (e) => { if (g && e.touches.length === 2) g.pide = g.z + Math.log2(dos(e.touches) / g.d) }, { passive: true, capture: true })
    M.addEventListener("touchend", (e) => {
      if (!g || e.touches.length > 1) return
      const { pide, p } = g; g = null
      if (N.mapa.touchZoom && !N.mapa.touchZoom.enabled()) return
      const mas = pide > m.getMaxZoom() + .2, menos = pide < m.getMinZoom() - .2, fin = N.tipo === "reino" ? mas : menos
      if (fin && !N.H.yendo && N.H.actual === N) { const c = N.tipo === "reino" ? N.destino(p) : "reino"; if (c) setTimeout(() => pasa(N.H, c), 60) }
    }, { passive: true, capture: true })
    if (N.tipo === "reino" && N.H.nativo !== "reino") M.addEventListener("pointerdown", () => N.activa(true), true)
    // cerca del borde se va trayendo el nivel que sigue
    m.on("zoomend moveend", () => {
      if (N.H.actual !== N || N.H.yendo) return
      botones(N.H, N)
      if (m.getZoom() > m.getMinZoom() + .1) N.H.recien = false
      if (N.tipo === "ciudad" && m.scrollWheelZoom.enabled() && m.getZoom() < m.getMinZoom() + .3 && N.H.nativo !== "reino") trae(N.H, "reino")
      if (N.tipo === "reino" && m.getZoom() > m.getMaxZoom() - .8) { const c = N.destino(centro()); if (c) trae(N.H, c) }
    })
  }
  const trayendo = new WeakMap()
  function trae(H, c) {                              // una sola carga por nivel, aunque se pida antes de que termine
    if (H.niveles[c]) return Promise.resolve(H.niveles[c])
    const T = trayendo.get(H) || {}; trayendo.set(H, T)
    return (T[c] = T[c] || nivel(H, c).finally(() => delete T[c]))
  }
  const planoDe = (n) => CIUDADES && bajables().find((c) => enReino(c) === n)
  const ciudadDe = (n) => CIUDADES && Object.keys(CIUDADES).find((c) => CIUDADES[c].nombre === n)

  /* ---------- engancharse a los mapas de la página ---------- */
  const espera = (el, listo) => new Promise((ok) => { if (listo()) return ok(); const o = new MutationObserver(() => setTimeout(() => { if (listo()) { o.disconnect(); ok() } })); o.observe(el, { childList: true, subtree: true, attributes: true }) })
  function engancha(el, tipo, listo, forma) {
    if (el.closest(".nv")) return
    const H = anfitrion(el, tipo)
    if (tipo === "recorte") { H.actual = H.propio = forma(el); H.niveles.recorte = H.actual; H.rastro = ["reino"]; puerta(H); return }
    Promise.all([datos(), espera(el, listo)]).then(() => {
      if (tipo === "ciudad" && !CIUDADES[el.dataset.ciudad]) return
      const N = forma(el); H.niveles[N.clave] = N; H.actual = H.propio = N; if (tipo === "reino") REINO = N
      conecta(H, N); recorrido(H, N); guias(H); botones(H, N)
      if (tipo === "edificio") {
        const c = madre(N.clave)
        el._subir = (que) => sube(H, que === "reino" ? "reino" : c)
      }
    }).catch(() => {})
  }
  function iniciar() {
    for (const el of document.querySelectorAll(".loc .lienzo[data-recorte]")) engancha(el, "recorte", null, recorte)
    for (const el of document.querySelectorAll(".plano-ciudad[data-ciudad]")) if (!el.closest(".popover")) engancha(el, "ciudad", () => el._mapa, ciudad)
    for (const el of document.querySelectorAll(".plano-fortaleza[data-id]")) engancha(el, "edificio", () => el._volver, edificio)
    const r = document.getElementById("mapa-reino")
    if (r && r._ctx) engancha(r, "reino", () => r._ctx, reino)
  }
  window.NIVELES = { iniciar, ciudadDe, sueltoDe: (n) => { const c = planoDe(n); return c && suelto(c) ? c : undefined } }
  document.addEventListener("nav", iniciar)
  if (document.readyState !== "loading") iniciar(); else document.addEventListener("DOMContentLoaded", iniciar)
})()
