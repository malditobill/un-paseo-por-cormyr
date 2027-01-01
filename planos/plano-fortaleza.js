/* Planos de edificios por dentro (2026-12-24, pedido del usuario: la Ciudadela tiene que ser parte del mapa y de su artículo,
   no una web aparte). Los edificios están en planos/fortalezas.json; cada uno es un visor (planos/<id>/) que entra en un marco:
   - en su artículo: <div class="plano-fortaleza" data-id="arabel-ciudadela">, lo pone scripts/web/planos.py. Los títulos del
     artículo que figuran en «rutas» llevan un botón que mueve el plano hasta esa sala;
   - en el plano de la ciudad: se abre encima, en el mismo marco, con el enlace de la marca o al seguir acercándose, y
     al alejarse se vuelve a la ciudad;
   - encima del mapa del reino, si el edificio está suelto («reino» en lugar de «ciudad»): lo monta planos/niveles.js.
   No modifica plano-ciudad.js: usa el mapa que ese archivo deja en el elemento (_mapa). */
(function () {
  "use strict"
  const yo = document.currentScript && document.currentScript.src
  if (!yo) return
  const RAIZ = yo.replace(/planos\/plano-fortaleza\.js.*$/, ""), V = (yo.match(/[?&]v=([^&]+)/) || [])[1] || "", v = V ? "?v=" + V : ""
  const slug = (r) => r.toLowerCase().replace(/&/g, "-and-").replace(/ /g, "-").split("/").map(encodeURIComponent).join("/")
  let datos = null
  const lee = () => (datos = datos || fetch(RAIZ + "planos/fortalezas.json" + v).then((r) => r.json()))
  const hace = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild }
  function estilos() {
    if (document.getElementById("plano-fortaleza-css")) return
    const l = document.createElement("link"); l.id = "plano-fortaleza-css"; l.rel = "stylesheet"; l.href = RAIZ + "planos/plano-fortaleza.css" + v
    document.head.appendChild(l)
  }

  // en las páginas en inglés: los datos de «en» y la página en.html del visor
  const EN = document.documentElement.lang === "en" || /\/en\/$/.test(RAIZ), _ = (es, en) => (EN ? en : es)
  const propio = (F) => EN && F.en ? { ...F, ...F.en, ciudad: { ...F.ciudad, ...F.en.ciudad } } : F
  // el visor, en un marco: sigue el tema del sitio
  const marcos = new Set()
  const oscuro = () => document.documentElement.dataset.theme === "dark"
  const tine = (f) => { try { f.contentDocument.documentElement.dataset.theme = oscuro() ? "dark" : "light" } catch (e) {} }
  new MutationObserver(() => marcos.forEach(tine)).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] })
  function visor(id, F, modo, hash) {
    const f = document.createElement("iframe")
    f.title = _("Plano de ", "Plan of ") + F.nombre.replace(/^(La|The) /, (x) => x.toLowerCase()); f.src = `${RAIZ}planos/${id}/${_("index", "en")}.html?marco=${modo}${V ? "&v=" + V : ""}${hash || F.inicio}`
    f.addEventListener("load", () => tine(f)); marcos.add(f)
    return f
  }
  addEventListener("message", (e) => {
    if (e.origin !== location.origin || !e.data || !e.data.fortaleza) return
    for (const f of marcos) if (f.contentWindow === e.source) f.dispatchEvent(new CustomEvent(e.data.fortaleza, { detail: e.data.hash }))
  })
  // la rueda y el dedo mueven la página hasta que se toca el plano
  const pantalla = (el, si) => { el.classList.toggle("pf-full", si); document.documentElement.classList.toggle("pf-sin-scroll", si) }

  /* ---------- en el artículo del edificio ---------- */
  function articulo(el, F) {
    const id = el.dataset.id, C = F.ciudad, capa = el.hasAttribute("data-capa"), pide = decodeURIComponent(location.hash), enlace = !capa && (pide + "/").startsWith(F.inicio + "/") ? pide : ""   // puede haber dos planos en el artículo: cada uno atiende lo suyo
    const atras = capa ? `<button type="button" class="pf-boton pf-atras">${_("Volver al mapa de Cormyr", "Back to the map of Cormyr")}</button>`
      : F.reino ? `<a class="pf-ciudad" href="${RAIZ + (EN ? "en/" : "")}#atlas-${slug(F.articulo).split("/").pop()}">${_("Ver en el plano de Cormyr", "See on the map of Cormyr")}</a>`
      : `<a class="pf-ciudad" href="${RAIZ + (EN ? "en/" : "") + slug(C.articulo)}#plano-de-la-ciudad">${_("Ver en el plano de ", "See on the plan of ")}${C.nombre}</a>`
    el.innerHTML = `<div class="pf-barra">${atras}<button type="button" class="pf-boton">${_("Pantalla completa", "Full screen")}</button></div>
      <div class="pf-marco"><button type="button" class="pf-velo"><span>${_("Recorrer el plano", "Explore the plan")}</span></button></div><p class="pf-nota">${F.nota}</p>`
    const marco = el.querySelector(".pf-marco"), velo = el.querySelector(".pf-velo"), boton = el.querySelector(".pf-boton:not(.pf-atras)")
    let f = null
    const abre = (hash) => {
      if (f) { if (hash) f.contentWindow.location.replace(f.src.split("#")[0] + hash); return }
      f = visor(id, F, capa ? "plano" : "articulo", hash); marco.prepend(f)
      if (!capa) f.addEventListener("ruta", (e) => history.replaceState(history.state, "", e.detail === F.inicio ? location.pathname + location.search : e.detail))
      // alejarse más allá del edificio sube a la ciudad (planos/niveles.js); Escape solo sale de pantalla completa
      f.addEventListener("salir", (e) => el._subir ? el._subir(e.detail) : completa(false))
      f.addEventListener("escape", () => completa(false))
      f.addEventListener("refs", () => el.classList.add("pf-refs")); f.addEventListener("sin-refs", () => el.classList.remove("pf-refs"))
    }
    const activa = (si) => { el.classList.toggle("pf-activo", si); if (si) { abre(); f.focus() } }
    const completa = (si) => { pantalla(el, si); boton.textContent = si ? _("Salir de pantalla completa", "Exit full screen") : _("Pantalla completa", "Full screen"); boton.setAttribute("aria-pressed", si); activa(si || el.matches(":hover")) }
    velo.addEventListener("click", () => matchMedia("(max-width:700px)").matches ? completa(true) : activa(true))
    boton.addEventListener("click", () => completa(!el.classList.contains("pf-full")))
    el._completa = (si) => { if (si !== el.classList.contains("pf-full")) completa(si) }
    el._volver = () => { activa(true); f.contentWindow.postMessage({ fortaleza: "encuadra" }, location.origin) }
    marco.addEventListener("mouseleave", () => { if (!el.classList.contains("pf-full")) activa(false) })
    addEventListener("keydown", (e) => { if (e.key === "Escape" && el.classList.contains("pf-full")) completa(false) })
    if (capa) {
      el.querySelector(".pf-atras").addEventListener("click", () => el._subir()); abre()
      return new Promise((ok) => { f.addEventListener("load", ok, { once: true }); setTimeout(ok, 25000) })
    }
    const lleva = (hash, ya) => { abre(hash); el.scrollIntoView({ behavior: ya || matchMedia("(prefers-reduced-motion:reduce)").matches ? "instant" : "smooth", block: "center" }) }
    new IntersectionObserver((x, o) => { if (x.some((y) => y.isIntersecting)) { o.disconnect(); abre(enlace) } }, { rootMargin: "400px" }).observe(el)
    if (enlace) { abre(enlace); const va = () => setTimeout(() => lleva("", true), 60); document.readyState === "complete" ? va() : addEventListener("load", va, { once: true }) }
    // la lista de salas del artículo: cada una lleva a su lugar, y al imprimir se despliegan todas
    for (const a of (el.closest("article") || document).querySelectorAll("a[data-sala]")) if (!a.dataset.fort || a.dataset.fort === id) a.addEventListener("click", (e) => { e.preventDefault(); lleva(F.inicio + "/" + a.dataset.sala) })
    let cerradas = []
    addEventListener("beforeprint", () => { cerradas = [...document.querySelectorAll(".salas-lista details:not([open])")]; cerradas.forEach((d) => (d.open = true)) })
    addEventListener("afterprint", () => { cerradas.forEach((d) => (d.open = false)); cerradas = [] })
    // un botón debajo de cada título que tiene su lugar en el plano
    for (const h of (el.closest("article") || document).querySelectorAll("h2")) {
      const r = F.rutas[h.textContent.replace(/#$/, "").trim()]; if (!r) continue
      const b = hace(`<button type="button" class="pf-ver">${_(`Ver ${r[1]} en el plano`, `See ${r[1]} on the plan`)}</button>`)
      b.addEventListener("click", () => lleva(F.inicio + "/" + r[0])); h.after(b)
    }
  }

  /* ---------- en el plano de la ciudad ---------- */
  function ciudad(el, id, F) {
    const mapa = el._mapa, marco = el.querySelector(".pc-marco"), lienzo = el.querySelector(".pc-lienzo"), C = F.ciudad
    const [mx, my] = C.marca, punto = [-my, mx], pxm = 3                       // el plano de la ciudad va a 3 px por metro (pies_por_px)
    const ancho = () => C.metros * pxm * 2 ** mapa.getZoom(), LLENA = .6, claro = () => Math.min(lienzo.clientWidth, lienzo.clientHeight * 1.6), limite = () => Math.min(2, Math.log2(claro() * LLENA / (C.metros * pxm)))
    let capa = null, tapa = 0, amplio = false, elegido = false      // elegido: el lector tocó el edificio, así que acercarse es ir hacia él
    const vuelta = () => { mapa.setView(punto, Math.max(mapa.getMinZoom(), limite() - .7), { animate: false }); mapa.closePopup(); elegido = false }
    const cierra = () => {
      if (!capa) return
      document.documentElement.classList.remove("pf-sin-scroll"); el.classList.remove("pc-dentro"); const c = capa; capa = null; tapa = performance.now() + 900; marcos.delete(c.querySelector("iframe"))
      if (amplio) { amplio = false; el._completa(false) }
      mapa.invalidateSize({ animate: false })
      vuelta()
      c.classList.remove("ver"); setTimeout(() => c.remove(), 320); lienzo.focus({ preventScroll: true })
    }
    const abre = () => {
      if (capa) return
      mapa.closePopup()
      if (el._entrar && el._entrar(id)) return      // en el artículo del edificio, su propio plano ya está puesto
      // en un recuadro bajo (plano chico de un local, «Dónde queda») el visor no entra: se abre a pantalla completa
      if (lienzo.clientHeight < 380 && !el.classList.contains("pc-full") && !matchMedia("(max-width:700px)").matches) { amplio = true; el._completa(true) }
      capa = hace(`<div class="pf-capa"><button type="button" class="pf-volver">${_("Volver a ", "Back to ")}${C.nombre}</button></div>`)
      const f = visor(id, F, "plano"), c = capa; c.prepend(f); marco.append(c); el.classList.add("pc-dentro")      // lo del plano de la ciudad se aparta
      if (matchMedia("(max-width:700px)").matches) document.documentElement.classList.add("pf-sin-scroll")
      f.addEventListener("salir", (e) => { cierra(); if (e.detail === "reino" && el._subir) el._subir() }); c.querySelector("button").addEventListener("click", cierra)
      f.addEventListener("load", () => { c.classList.add("ver"); f.focus({ preventScroll: true }) })
    }
    // el enlace de la marca abre el edificio aquí mismo
    el.addEventListener("click", (e) => { const a = e.target.closest(`a.pc-pag[href*="planos/${id}/"]`); if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); abre() } }, true)
    // seguir acercándose cuando ya llena el marco es entrar
    const cerca = (p) => { const m = mapa.latLngToContainerPoint(punto); 
      return elegido ? m.x > 0 && m.y > 0 && m.x < lienzo.clientWidth && m.y < lienzo.clientHeight : Math.hypot(p[0] - m.x, p[1] - m.y) < ancho() * .45 }
    const entra = (p) => { if (!capa && performance.now() > tapa && ancho() >= Math.min(claro() * LLENA, C.metros * pxm * 4) - 1 && cerca(p)) { abre(); return true } }
    // tocar el edificio (la marca o el dibujo, aunque de lejos no se vean los números) lo elige
    mapa.on("popupopen", (e) => { const s = e.popup._source, l = s && s._l; elegido = !!(l && l.pag && l.pag.includes(`planos/${id}/`)) })
    mapa.on("click", (e) => { const m = mapa.latLngToContainerPoint(punto); elegido = Math.hypot(e.containerPoint.x - m.x, e.containerPoint.y - m.y) < Math.max(22, ancho() * .5) })
    marco.addEventListener("wheel", (e) => { if (capa || performance.now() < tapa) { e.preventDefault(); e.stopPropagation(); return }
      if (e.deltaY >= 0 || !mapa.scrollWheelZoom.enabled()) return
      const r = lienzo.getBoundingClientRect(); if (entra([e.clientX - r.left, e.clientY - r.top])) { e.preventDefault(); e.stopPropagation() } }, { capture: true, passive: false })
    let dedos = false
    lienzo.addEventListener("touchstart", (e) => { if (e.touches.length > 1) dedos = mapa.getZoom() }, { passive: true })
    mapa.on("zoomend", () => { if (dedos !== false) { const mas = mapa.getZoom() > dedos; dedos = false; if (mas) entra([lienzo.clientWidth / 2, lienzo.clientHeight / 2]) } })
    el._fortalezas = Object.assign(el._fortalezas || {}, { [id]: { abre, cierra, entra, vuelta, punto: () => mapa.latLngToContainerPoint(punto) } })
  }

  function iniciar() {
    const arts = [...document.querySelectorAll(".plano-fortaleza[data-id]:not([data-listo])")], pls = [...document.querySelectorAll(".plano-ciudad[data-ciudad]")].filter((el) => !el.closest(".popover"))
    if (!arts.length && !pls.length) return
    lee().then((T) => {
      for (const el of arts) if (T[el.dataset.id] && !el.dataset.listo) { el.dataset.listo = "1"; estilos(); articulo(el, propio(T[el.dataset.id])) }
      // «fuera»: no ocupa lugar en la ciudad (la World Serpent), así que no se engancha a su plano
      for (const el of pls) for (const [id, F] of Object.entries(T)) if (!F.reino && F.ciudad.plano === el.dataset.ciudad && !F.fuera && !(el.dataset.fort || "").split(" ").includes(id)) {
        el.dataset.fort = `${el.dataset.fort || ""} ${id}`.trim(); estilos()
        let hecho = false      // varios avisos del observador pueden llegar juntos: se engancha una sola vez
        const va = () => { if (hecho) return true; if (el._mapa) { hecho = true; ciudad(el, id, propio(F)); return true } }
        if (!va()) { const o = new MutationObserver(() => setTimeout(() => { if (va()) o.disconnect() })); o.observe(el, { childList: true, subtree: true }) }
      }
    }).catch(() => arts.forEach((el) => { el.textContent = _("No se pudo cargar el plano.", "The plan could not be loaded.") }))
  }
  const montar = (el) => lee().then((T) => { el.classList.add("plano-fortaleza"); el.dataset.listo = "1"; estilos(); return articulo(el, propio(T[el.dataset.id])) })
  window.PLANO_FORTALEZA = { iniciar, montar, datos: lee }
  document.addEventListener("nav", iniciar)
  if (document.readyState !== "loading") iniciar(); else document.addEventListener("DOMContentLoaded", iniciar)
})()
