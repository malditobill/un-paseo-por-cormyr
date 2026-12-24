/* Un solo mapa: reino ↔ ciudad ↔ edificio (2026-12-24, regla del usuario: «en los mapas debería haber una continuidad»).
   Alejarse más allá de un nivel muestra el de arriba, centrado en el lugar del que se sale; acercarse sobre un lugar con
   plano entra en él. Vale desde el atlas, el artículo de una ciudad y el de un edificio, siempre en el mismo recuadro.
   Cada nivel es el mapa que ya existía (mapa.js, plano-ciudad.js, plano-fortaleza.js); este archivo los apila y pasa de uno
   a otro. Los datos salen de planos/niveles.json (web/planos.tsv) y planos/fortalezas.json: aquí no hay nombres de lugares.
   Solo en castellano: en inglés no hay planos de ciudad. */
(function () {
  "use strict"
  if (window.NIVELES) return
  const yo = document.currentScript && document.currentScript.src
  if (!yo || document.documentElement.lang === "en") return
  const RAIZ = yo.replace(/planos\/niveles\.js.*$/, ""), V = (yo.match(/[?&]v=([^&]+)/) || [])[1] || "", v = V ? "?v=" + V : ""
  const quieto = () => matchMedia("(prefers-reduced-motion:reduce)").matches
  const pon = (tag, attrs) => new Promise((ok, mal) => { const e = document.createElement(tag); Object.assign(e, attrs); e.onload = ok; e.onerror = () => { e.remove(); mal(new Error("no carga " + (attrs.src || attrs.href))) }; document.head.append(e) })
  const lee = (u) => fetch(RAIZ + u + v).then((r) => { if (!r.ok) throw new Error(u); return r.json() })
  const guiones = {}
  const guion = (nombre, src) => window[nombre] ? Promise.resolve() : (guiones[nombre] = guiones[nombre] || pon("script", { src: RAIZ + src + v }).catch((e) => { delete guiones[nombre]; throw e }))
  let CIUDADES = null, EDIFICIOS = null
  const datos = Promise.all([lee("planos/niveles.json"), lee("planos/fortalezas.json").catch(() => ({}))]).then(([n, f]) => { CIUDADES = n.ciudades; EDIFICIOS = f })
  datos.catch(() => {})
  const estilos = () => { if (!document.getElementById("niveles-css")) pon("link", { id: "niveles-css", rel: "stylesheet", href: RAIZ + "planos/niveles.css" + v }).catch(() => {}) }

  const ORDEN = { reino: 0, ciudad: 1, edificio: 2 }
  const anfitriones = new WeakMap()

  /* ---------- los tres niveles, con la misma forma ---------- */
  function reino(el) {
    const ctx = el._ctx, m = ctx.map, marco = el.querySelector(".mapa-lienzo")
    const lugar = (c) => ctx.lugares.find((l) => l.n === CIUDADES[c].nombre)
    const punto = (c) => { const l = lugar(c); return l && m.latLngToContainerPoint(m.unproject([l.x, l.y], ctx.Z)) }
    return { tipo: "reino", clave: "reino", el, marco, mapa: m, punto,
      llena: () => el.classList.contains("pantalla-completa"),
      completa(si) { if (si !== this.llena()) { el.querySelector(".mapa-completa").click(); m.invalidateSize({ animate: false }) } },
      activa(si) { si ? m.scrollWheelZoom.enable() : m.scrollWheelZoom.disable() },
      desde(c) { const l = lugar(c); if (!l) return; el.dispatchEvent(new Event("mapa-ubicado")); m.setView(m.unproject([l.x, l.y], ctx.Z), m.getMaxZoom() - 1.75, { animate: false }) },
      // la ciudad a la que se está apuntando: la que está bajo el puntero o la que se tocó, si sigue a la vista
      destino(p) {
        if (marco.classList.contains("midiendo")) return
        const w = marco.clientWidth, h = marco.clientHeight, cerca = Math.max(60, Math.min(w, h) * .2)
        return Object.keys(CIUDADES).find((c) => { const q = punto(c); if (!q) return false
          return Math.hypot(q.x - p.x, q.y - p.y) < cerca || (el.dataset.elegido === CIUDADES[c].nombre && q.x > 0 && q.y > 0 && q.x < w && q.y < h) })
      } }
  }
  function ciudad(el) {
    const id = el.dataset.ciudad, m = el._mapa
    return { tipo: "ciudad", clave: id, el, marco: el.querySelector(".pc-marco"), mapa: m,
      punto: (e) => el._fortalezas && el._fortalezas[e] && el._fortalezas[e].punto(),
      llena: () => el.classList.contains("pc-full"),
      completa(si) { el._completa(si); m.invalidateSize({ animate: false }) },
      activa: (si) => el._activo(si),
      desde(e) { const f = el._fortalezas && el._fortalezas[e]; f ? f.vuelta() : el._encuadrar() },
      entero: () => el._encuadrar() }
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
  const padre = (H, N) => N.tipo === "edificio" ? EDIFICIOS[N.clave].ciudad.plano : "reino"

  async function nivel(H, clave) {
    if (H.niveles[clave]) return H.niveles[clave]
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
      } else {
        el.classList.add("plano-ciudad"); el.dataset.ciudad = clave
        if (H.nativo === "reino") el.dataset.libre = "1"
        await Promise.all([guion("PLANO_CIUDAD", "planos/plano-ciudad.js"), guion("PLANO_FORTALEZA", "planos/plano-fortaleza.js")])
        el.dataset.listo = el.dataset.enlaces = "1"; H.caja.append(el)
        await window.PLANO_CIUDAD.montar(el)
        await window.PLANO_FORTALEZA.datos().catch(() => {})
        window.PLANO_FORTALEZA.iniciar(); await new Promise((r) => setTimeout(r))
        N = ciudad(el)
      }
    } catch (e) { el.remove(); throw e }
    if (H.nativo === "edificio" && N.tipo === "ciudad") el._entrar = (id) => { if (!H.niveles[id]) return false; pasa(H, id); return true }
    H.niveles[clave] = N; conecta(H, N)
    return N
  }

  /* ---------- pasar de un nivel a otro ---------- */
  async function pasa(H, clave) {
    const A = H.actual
    if (H.yendo || !A || A.clave === clave) return
    H.yendo = true; H.suma = 0
    const cartel = setTimeout(() => H.caja.classList.add("nv-carga"), 250)
    let B
    try { await datos; B = await trae(H, clave) } catch (e) {
      H.yendo = false; H.tapa = H.tope = performance.now() + 600; H.voz.textContent = "No se pudo cargar el mapa."; console.warn(e); return
    } finally { clearTimeout(cartel); H.caja.classList.remove("nv-carga") }
    if (!H.caja.isConnected) { H.yendo = false; return }
    const entra = ORDEN[B.tipo] > ORDEN[A.tipo], llena = A.llena(), arriba = entra ? B : A
    // de un edificio al reino: se centra en la ciudad de ese edificio
    const sale = !entra && (A.tipo === "edificio" && B.tipo === "reino" ? padre(H, A) : A.clave)
    H.actual = B; recorrido(H, B); guias(H)      // antes de ubicar la vista: la guía puede cambiarle el alto al mapa
    B.el.style.visibility = ""; B.el.inert = false
    if (llena) B.completa(true)
    if (B.mapa) B.mapa.invalidateSize({ animate: false })
    entra ? B.entero() : B.desde(sale)
    const p = entra ? A.punto && A.punto(A.tipo === "reino" && B.tipo === "edificio" ? padre(H, B) : clave) : B.punto(sale)
    const w = arriba.marco.clientWidth || 1, h = arriba.marco.clientHeight || 1
    const eje = p ? `${Math.min(100, Math.max(0, p.x / w * 100))}% ${Math.min(100, Math.max(0, p.y / h * 100))}%` : "50% 50%"
    if (!quieto() && !document.hidden) {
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
    botones(H, B)
    H.voz.textContent = nombre(B.clave)
    H.yendo = false; H.tapa = performance.now() + 450; H.tope = H.tapa + 900
  }
  const sube = (H, hasta) => { const N = H.actual; if (N && N.tipo !== "reino") pasa(H, hasta || padre(H, N)) }

  /* ---------- la guía: Cormyr › Arabel › La Ciudadela ---------- */
  const nombre = (c) => c === "reino" ? "Cormyr" : CIUDADES[c] ? CIUDADES[c].nombre : EDIFICIOS[c].nombre
  function recorrido(H, N) {
    const r = N.tipo === "reino" ? ["reino"] : N.tipo === "ciudad" ? ["reino", N.clave] : ["reino", EDIFICIOS[N.clave].ciudad.plano, N.clave]
    // lo ya visitado más abajo queda a mano para volver
    if (!r.every((x, i) => H.rastro[i] === undefined || H.rastro[i] === x) || r.length >= H.rastro.length) H.rastro = r
  }
  function guias(H) {
    for (const N of Object.values(H.niveles)) {
      if (N.tipo === "edificio") continue           // el visor del edificio trae la suya
      const barra = N.el.querySelector(".mapa-barra, .pc-herr")      // en la barra: sobre el dibujo taparía lugares
      let g = barra.querySelector(".nv-guia")
      if (!g) {
        g = document.createElement("nav"); g.className = "nv-guia"; g.setAttribute("aria-label", "Dónde estás")
        g.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) baja(H, b.dataset.c) })
        barra.append(g)
      }
      g.hidden = H.rastro.length < 2
      const aqui = H.actual.clave
      g.innerHTML = "<ol>" + H.rastro.map((c) => `<li>${c === aqui ? `<span aria-current="page"></span>` : `<button type="button" data-c="${c}"></button>`}</li>`).join("") + "</ol>"
      g.querySelectorAll("li").forEach((li, i) => { li.firstChild.textContent = nombre(H.rastro[i]) })
    }
  }
  function baja(H, c) {
    const N = H.actual
    if (EDIFICIOS[c] && !H.niveles[c]) {            // el edificio se abre encima del plano de su ciudad
      const madre = EDIFICIOS[c].ciudad.plano, abre = () => { const f = H.actual.el._fortalezas; if (H.actual.clave === madre && f && f[c]) f[c].abre() }
      return N.clave === madre ? abre() : pasa(H, madre).then(abre)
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
    if (N.tipo === "edificio") return
    const M = N.marco, m = N.mapa, centro = () => ({ x: M.clientWidth / 2, y: M.clientHeight / 2 })
    const lugar = (x, y) => { const r = M.getBoundingClientRect(); return { x: x - r.left, y: y - r.top } }
    const va = (mas, p) => {
      if (H.yendo || H.actual !== N) return false
      if (N.tipo === "ciudad" && mas) return Object.values(N.el._fortalezas || {}).some((f) => f.entra([p.x, p.y]))
      const c = sigue(N, mas, p); if (!c) return false
      pasa(H, c); return true
    }
    N.el._subir = () => sube(H, "reino")            // desde el visor de un edificio abierto encima: «Cormyr»
    // rueda: en el tope hace falta un tirón más para cambiar de nivel, así no rebota
    M.addEventListener("wheel", (e) => {
      if (H.yendo || H.actual !== N || !m.scrollWheelZoom.enabled() || m._animatingZoom) return
      if (e.target.closest && e.target.closest(".leaflet-control, .mapa-viaje")) return
      const mas = e.deltaY < 0; if (N.tipo === "ciudad" && mas) return      // lo resuelve plano-fortaleza.js
      const p = lugar(e.clientX, e.clientY), c = e.deltaY && sigue(N, mas, p)
      if (!c) { H.suma = 0; return }
      const ya = performance.now(); if (ya - H.ultima > 700) H.suma = 0
      H.ultima = ya; H.suma += Math.abs(e.deltaY) * (e.deltaMode ? 33 : 1)
      e.preventDefault(); e.stopPropagation()
      if (H.suma >= 60) pasa(H, c)
    }, { capture: true, passive: false })
    M.addEventListener("click", (e) => {
      const b = e.target.closest(".leaflet-control-zoom-in, .leaflet-control-zoom-out")
      if (b && va(b.classList.contains("leaflet-control-zoom-in"), centro())) { e.preventDefault(); e.stopPropagation(); return }
      // «Ver plano de la ciudad», en la ficha de un lugar del reino: se abre aquí mismo
      const a = e.target.closest("a[data-nivel]"), c = a && ciudadDe(a.dataset.nivel)
      if (c && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); pasa(H, c) }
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
      if (fin && !H.yendo && H.actual === N) { const c = N.tipo === "reino" ? N.destino(p) : "reino"; if (c) setTimeout(() => pasa(H, c), 60) }
    }, { passive: true, capture: true })
    if (N.tipo === "reino" && H.nativo !== "reino") M.addEventListener("pointerdown", () => N.activa(true), true)
    // cerca del borde se va trayendo el nivel que sigue
    m.on("zoomend moveend", () => {
      if (H.actual !== N || H.yendo) return
      botones(H, N)
      if (N.tipo === "ciudad" && m.scrollWheelZoom.enabled() && m.getZoom() < m.getMinZoom() + .3 && H.nativo !== "reino") trae(H, "reino")
      if (N.tipo === "reino" && m.getZoom() > m.getMaxZoom() - .8) { const c = N.destino(centro()); if (c) trae(H, c) }
    })
  }
  const trayendo = new WeakMap()
  function trae(H, c) {                              // una sola carga por nivel, aunque se pida antes de que termine
    if (H.niveles[c]) return Promise.resolve(H.niveles[c])
    const T = trayendo.get(H) || {}; trayendo.set(H, T)
    return (T[c] = T[c] || nivel(H, c).finally(() => delete T[c]))
  }
  const ciudadDe = (n) => CIUDADES && Object.keys(CIUDADES).find((c) => CIUDADES[c].nombre === n)

  /* ---------- engancharse a los mapas de la página ---------- */
  const espera = (el, listo) => new Promise((ok) => { if (listo()) return ok(); const o = new MutationObserver(() => setTimeout(() => { if (listo()) { o.disconnect(); ok() } })); o.observe(el, { childList: true, subtree: true, attributes: true }) })
  function engancha(el, tipo, listo, forma) {
    if (el.closest(".nv")) return
    const H = anfitrion(el, tipo)
    Promise.all([datos, espera(el, listo)]).then(() => {
      const N = forma(el); H.niveles[N.clave] = N; H.actual = N; conecta(H, N); recorrido(H, N); guias(H); botones(H, N)
      if (tipo === "edificio") {
        const c = EDIFICIOS[N.clave].ciudad.plano
        el._subir = (que) => sube(H, que === "reino" ? "reino" : c)
      }
    }).catch(() => {})
  }
  function iniciar() {
    for (const el of document.querySelectorAll(".plano-ciudad[data-ciudad]:not([data-foco])")) if (!el.closest(".popover")) engancha(el, "ciudad", () => el._mapa, ciudad)
    for (const el of document.querySelectorAll(".plano-fortaleza[data-id]")) engancha(el, "edificio", () => el._volver, edificio)
    const r = document.getElementById("mapa-reino")
    if (r && r._ctx) engancha(r, "reino", () => r._ctx, reino)
  }
  window.NIVELES = { iniciar, ciudadDe }
  document.addEventListener("nav", iniciar)
  if (document.readyState !== "loading") iniciar(); else document.addEventListener("DOMContentLoaded", iniciar)
})()
