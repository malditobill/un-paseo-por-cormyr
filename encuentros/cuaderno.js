// Cuaderno de viaje (2026-12-23): recibe la ruta que se midió en el Atlas (localStorage «cormyr-viaje-nuevo», web/mapa/viaje.js),
// la recorre hora por hora con el clima del almanaque y tira los encuentros de cada día. Lo carga encuentros.js donde hay
// <div class="encuentros" data-modo="cuaderno">. Usa la regla y las tablas de encuentros.js (window.CormyrEncuentros),
// el clima de clima.js y las zonas del mapa de zonas.json (scripts/encuentros/zonas.py).
(function () {
  const E = window.CormyrEncuentros, KM = 1.609344
  const NUEVO = "cormyr-viaje-nuevo", GUARDADOS = "cormyr-viajes"
  let CL = null, Z = null, G = null // clima, zonas y sus grillas desplegadas
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c])
  const num = (v, a, b, def) => (Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : def)
  const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`

  // ── mapa: región y tránsito de cada punto ──
  const abrir = (s) => { let o = ""; for (const m of s.matchAll(/(\D)(\d*)/g)) o += m[1].repeat(+m[2] || 1); return o }
  const celda = (x, y) => Math.min(Z.h - 1, Math.max(0, Math.floor(y / Z.celda))) * Z.w + Math.min(Z.w - 1, Math.max(0, Math.floor(x / Z.celda)))
  const TER_GEN = { ".": "llanura", b: "bosque", c: "colina", m: "montana", p: "pantano", r: "colina", d: "llanura", a: "llanura" }
  const TER = { ".": "llano", b: "bosque", c: "colinas", m: "montaña", p: "pantano", r: "páramo", d: "desierto", a: "agua" }
  const PERFIL = { ".": "llanura", b: "bosque", c: "colinas", m: "montaña", p: "pantano", r: "paramo", d: "paramo", a: "lago" }
  function zona(p) { // p: {x, y, c, cam}
    const i = celda(p.x, p.y), r = Z.region[G.region[i]]
    return { region: r ? r[0] : "", sector: r ? r[1] : "", trato: p.cam && G.principal[i] === "P" ? "t" : G.trato[i] }
  }
  const RUMBO = ["este", "sudeste", "sur", "sudoeste", "oeste", "noroeste", "norte", "nordeste"]
  function cerca(p) { // población más cercana: {n, km, txt}
    let m = null, d0 = Infinity
    for (const q of Z.poblados) { const d = Math.hypot(q[1] - p.x, q[2] - p.y); if (d < d0) { d0 = d; m = q } }
    const km = (d0 / Z.milla) * KM, r = RUMBO[Math.round(((Math.atan2(p.y - m[2], p.x - m[1]) * 180) / Math.PI + 360) / 45) % 8]
    return { n: m[0], km, txt: km < 1.5 ? `en ${m[0]}` : `a ${Math.round(km)} km al ${r} de ${m[0]}` }
  }

  // ── cuánto rinde el día con ese tiempo (SRD 3.5): igual que en el Atlas (viaje.js, «rinde») ──
  const NIEVE = ["nieve", "aguanieve", "granizo", "tormenta de nieve", "ventisca"]
  const POCA_VIS = ["niebla", "tormenta de nieve", "tormenta eléctrica", "ventisca", "vendaval", "tornado"]
  function rinde(c, ayer, J, aire) {
    const nevado = NIEVE.includes(c.precip) || (ayer && NIEVE.includes(ayer.precip) && c.max <= 2)
    const suelo = aire ? 1 : c.precip === "ventisca" ? 0.25 : nevado ? 0.5 : 1
    let a = POCA_VIS.includes(c.precip) && !/noche|madrugada/.test(c.momento || "") ? Math.min(c.horas, J) : 0
    if (!a && c.detalle.some((x) => /niebla|neblina/.test(x))) a = 2
    const enEsas = aire && ["vendaval", "tornado", "ventisca"].includes(c.precip) ? 0 : 0.5
    return (suelo * (J - a + a * enEsas)) / J
  }
  // escenas que no contradicen el tiempo de esa hora
  const MOMENTO = { "de madrugada": 2, "por la mañana": 9, "al mediodía": 12, "por la tarde": 16, "al anochecer": 19, "de noche": 22 }
  function cielo(cl, h) {
    const o = new Set(), noche = h >= 20 || h < 6
    const ini = MOMENTO[cl.momento], cae = cl.precip && (ini == null || (h - ini + 24) % 24 < Math.max(cl.horas, 1))
    if (cae) ({ lluvia: ["lluvia", "llovizna"], granizo: ["tormenta"], niebla: ["niebla"], "tormenta eléctrica": ["tormenta"], vendaval: ["viento"], tornado: ["viento"], ventisca: ["nieve", "viento"] }[cl.precip] || ["nieve"]).forEach((x) => o.add(x))
    else {
      if (cl.detalle.some((x) => /niebla|neblina/.test(x)) && h >= 5 && h < 10) o.add("niebla")
      else o.add(cl.cielo === "cubierto" || cl.cielo === "tormentoso" ? "nublado" : "despejado")
      if (cl.viento >= 2) o.add("viento")
      if (cl.min <= 0 && (noche || h < 10)) o.add("helada")
      if (cl.max > 32 && !noche) o.add("calor")
    }
    return [...o]
  }

  // ── recorrido: qué hace el grupo en cada una de las 24 horas de cada día, desde las 8 ──
  const estado = (v, d) => (v.dias[d] = v.dias[d] || { enc: [], calma: [] })
  function recorrer(v) {
    const R = v.ruta, aire = R.medio.va === "aire", J = R.jornada, vel = R.medio.vel * (v.op.ritmo ? 0.5 : 1)
    const f0 = CL.fechaDe(R.salida.anio, R.salida.n), P = R.pasos, dias = []
    let i = 0, resto = P[0][3] === "v" ? P[0][4] : P[0][2], pos = null
    const en = (s) => ({ x: s[0], y: s[1], c: s[3] === "v" ? (pos ? pos.c : ".") : s[3], cam: !!s[6], k: s[5] })
    pos = en(P[0])
    for (let d = 0; i < P.length && d < 200; d++) {
      const est = estado(v, d), f = CL.mover(f0, d), pf = PERFIL[pos.c] || "llanura"
      const cl = CL.clima(f, pf, null), x = rinde(cl, CL.clima(CL.mover(f0, d - 1), pf, null), J, aire)
      const parada = est.quieto ? J : Math.min(J, est.demora || 0), D = { d, f, cl, rinde: x, horas: [], de: pos, mi: 0, ter: {}, marcha: 0, vados: 0 }
      for (let h = 0; h < J && i < P.length; h++) {
        const hora = { h: 8 + h, ...pos, k: P[i][5], anda: h >= parada }
        D.horas.push(hora)
        if (!hora.anda) continue
        let t = 1, movio = false
        while (t > 1e-9 && i < P.length) {
          const s = P[i], q = en(s)
          let u
          if (s[3] === "v") { u = Math.min(t, resto); resto -= u; if (u > 0) D.vados++ }
          else {
            const vh = (vel / 8) * s[4] * x
            if (vh <= 0) { t = 0; break }
            u = Math.min(t, resto / vh); const a = u * vh; resto -= a; D.mi += a; D.ter[s[3]] = (D.ter[s[3]] || 0) + a
          }
          t -= u; D.marcha += u; pos = q
          if (!movio) { Object.assign(hora, q); movio = true }
          if (resto <= 1e-9) { i++; if (i < P.length) resto = P[i][3] === "v" ? P[i][4] : P[i][2] }
        }
      }
      D.llega = i >= P.length; D.a = pos
      if (!D.llega) {
        const c = cerca(pos), n = est.noche || v.op.noche
        D.pob = c; D.noche = n === "auto" ? (c.km <= 3 ? "posada" : "vista") : n
        if (D.noche !== "posada") for (let h = J; h < 24; h++) D.horas.push({ h: 8 + h, ...pos, anda: false })
      } else D.noche = null
      dias.push(D)
    }
    return dias
  }

  // ── tiradas de un día ──
  function contexto(v, D, q) {
    const z = zona(q), hh = q.h % 24, datos = E.datos(), R = datos.regiones[z.region], s = R && R.sectores.find((x) => x.id === z.sector)
    const lago = R && R.master
    return {
      lugar: "", master: lago ? R.master : null, horas: lago ? R.horas : 1, region: z.region, sector: s && s.tabla, sectorId: s && s.id, fuera: !R,
      estacion: D.cl.est, terreno: (s && s.terreno) || TER_GEN[q.c] || "llanura", contexto: q.cam ? "camino" : "campo", hora: hh >= 20 || hh < 6 ? "noche" : "dia",
      trato: z.trato, acampado: !q.anda, cielo: cielo(D.cl, hh),
      ng: Math.max(1, v.op.nivel + (v.op.pjs >= 6 ? 1 : v.op.pjs <= 3 ? -1 : 0)),
    }
  }
  const modoDe = (v, D, q) => (q.anda ? v.op.ritmo : D.noche === "escondidos" ? 2 : 1)
  // una parada de día en un poblado (o con noche de posada) no tira: están adentro
  const bajoTecho = (D, q) => !q.anda && D.noche === "posada"
  const guarda = (q, ctx, res) => ({ h: q.h, donde: cerca(q).txt, region: ctx.region, anda: q.anda, cam: q.cam, x: q.x, y: q.y, c: q.c, k: q.k, res })
  function tirarDia(v, D) {
    const est = estado(v, D.d)
    est.enc = est.enc.filter((e) => e.fijo); est.calma = []; est.tirado = true
    const lago = new Set()
    for (const q of D.horas) {
      if (bajoTecho(D, q)) continue
      const ctx = contexto(v, D, q)
      if (ctx.master) { const m = q.h < 20 ? 0 : 1; if (lago.has(m)) continue; lago.add(m) } // en el Dragonmere, una cada 12 horas
      else if ((q.h - 8) % v.op.cada) continue
      const k = E.chequeo(ctx, modoDe(v, D, q))
      if (k.si) est.enc.push(guarda(q, ctx, E.encuentro(ctx, [k.txt])))
      else est.calma.push([q.h % 24, k.x, k.p, ctx.master ? 1 : 0])
    }
    est.enc.sort((a, b) => a.h - b.h)
  }

  // ── guardado ──
  function leer() { try { const s = JSON.parse(localStorage.getItem(GUARDADOS)) || {}; return { viajes: Array.isArray(s.viajes) ? s.viajes : [], abierto: s.abierto || null } } catch { return { viajes: [], abierto: null } } }
  const OP = { nivel: 5, pjs: 4, ritmo: 0, noche: "auto", cada: 1 }
  const NOCHES = { auto: "en el poblado si hay uno a menos de 3 km; si no, a la vista", vista: "acampan a la vista", escondidos: "acampan escondidos, sin fuego", posada: "duermen bajo techo, sin tirada" }
  function valido(o) { // normaliza un viaje de afuera (del Atlas o de un archivo); null si no sirve
    const R = o && o.ruta
    if (!R || !Array.isArray(R.pasos) || !R.pasos.length || !Array.isArray(R.puntos) || !R.medio || !R.salida) return null
    const pasos = R.pasos.slice(0, 20000).map((s) => (Array.isArray(s) && (s[3] === "v" || TER[s[3]]) && +s[4] > 0 && [0, 1, 2].every((j) => Number.isFinite(+s[j])) ? [+s[0], +s[1], Math.max(0, +s[2]), s[3], +s[4], +s[5] || 0, s[6] ? 1 : 0] : null))
    if (pasos.some((s) => !s)) return null
    const op = { ...OP, ...(o.op || {}) }
    return {
      id: String(o.id || Date.now().toString(36)), nombre: String(o.nombre || "Viaje").slice(0, 120),
      ruta: { pasos, puntos: R.puntos.slice(0, 200).map((q) => ({ n: String(q.n || "").slice(0, 80), x: +q.x || 0, y: +q.y || 0 })), millas: num(R.millas, 0, 1e5, 0), jornada: num(R.jornada, 1, 16, 8),
        medio: { n: String(R.medio.n || "").slice(0, 60), va: String(R.medio.va), vel: num(R.medio.vel, 1, 500, 24) }, salida: { anio: Math.round(num(R.salida.anio, 1, 9999, 1374)), n: Math.round(num(R.salida.n, 1, 365, 1)) } },
      op: { nivel: num(op.nivel, 1, 20, 5), pjs: num(op.pjs, 1, 12, 4), ritmo: op.ritmo ? 1 : 0, noche: NOCHES[op.noche] ? op.noche : "auto", cada: +op.cada === 4 ? 4 : 1 },
      dias: (Array.isArray(o.dias) ? o.dias : []).slice(0, 200).map((d) => (d ? {
        quieto: !!d.quieto, demora: num(d.demora, 0, 16, 0), noche: NOCHES[d.noche] ? d.noche : "", notas: String(d.notas || "").slice(0, 20000), tirado: !!d.tirado,
        calma: (d.calma || []).filter(Array.isArray).map((x) => x.map(Number)), enc: (d.enc || []).filter((e) => e && e.res && Array.isArray(e.res.lineas)).map((e) => ({ ...e, h: num(e.h, 8, 31, 8) })),
      } : null)),
    }
  }
  // las tarjetas pueden venir de un archivo ajeno: solo texto, enlaces y formato
  function limpio(html) {
    const doc = new DOMParser().parseFromString(html, "text/html")
    doc.querySelectorAll("script,style,iframe,object,embed,form,input,button,textarea,select,link,meta,base,img,svg,math,video,audio,template").forEach((e) => e.remove())
    doc.body.querySelectorAll("*").forEach((e) => [...e.attributes].forEach((a) => {
      if (!["class", "href", "open", "colspan", "rowspan", "title"].includes(a.name) || (a.name === "href" && !/^(https?:|\.|\/|#|[^:]*$)/i.test(a.value.trim()))) e.removeAttribute(a.name)
    }))
    return doc.body.innerHTML
  }

  // ── presentación ──
  const ICONO = { despejado: "☀︎", "nubes sueltas": "⛅︎", cubierto: "☁︎", tormentoso: "☈" }
  const ICONO_P = { lluvia: "☂︎", nieve: "❄︎", aguanieve: "❄︎", granizo: "☂︎", niebla: "≋", "tormenta de nieve": "❄︎", "tormenta eléctrica": "☈", ventisca: "❄︎", vendaval: "≈", tornado: "☈" }
  const grados = (t) => `${t < 0 ? "−" : ""}${Math.abs(t)} °C`
  const clima = (cl) => { const s = CL.frase(cl); return `${grados(cl.max)} / ${grados(cl.min)}, ${s[0].toLowerCase()}${s.slice(1)}` }
  const horaTxt = (h) => `${h % 24} h${h >= 24 ? " (ya de madrugada)" : ""}`
  const lista = (o) => Object.entries(o).filter(([, v]) => v * KM >= 0.5).sort((a, b) => b[1] - a[1]).map(([c, v]) => `${Math.round(v * KM)} km de ${TER[c]}`).join(", ")
  const horasTxt = (h) => (h < 0.75 ? "menos de una hora" : plural(Math.round(h), "hora", "horas"))
  function resumenDia(v, D) {
    const est = estado(v, D.d), tr = {}
    for (const q of D.horas) if (!bajoTecho(D, q)) {
      const z = zona(q), lago = z.region === "Dragonmere", m = modoDe(v, D, q), t = E.TRATO[z.trato]
      const k = lago ? "Dragonmere, 40 % cada 12 h" : `zona ${t.n}, ${q.anda ? E.COMO[m] : m === 2 ? "escondidos" : "a la vista"}, ${t.p[m]} %`
      tr[k] = (tr[k] || 0) + 1
    }
    const regs = [...new Set(D.horas.filter((q) => q.anda).map((q) => zona(q).region || "fuera del reino"))]
    const punto = (p) => { const c = cerca(p).txt; return c.startsWith("en ") ? c.slice(3) : "un punto " + c } // «Hilp» o «un punto a 7 km al oeste de Hilp»
    const fin = D.llega ? v.ruta.puntos[v.ruta.puntos.length - 1].n : punto(D.a)
    const tramo = est.quieto ? `Día de parada, ${cerca(D.de).txt}.`
      : `${Math.round(D.mi * KM)} km en ${horasTxt(D.marcha)} de marcha, desde ${punto(D.de)} hasta ${fin}.${est.demora ? ` Antes de salir pierden ${plural(est.demora, "hora", "horas")}.` : ""}`
    return { tramo, regs, ter: lista(D.ter), tr: Object.entries(tr).map(([k, n]) => `${plural(n, "hora", "horas")} en ${k}`).join("; ") }
  }
  const nocheTxt = (D) => (D.llega ? "Llegan a destino." : D.noche === "posada" ? (D.pob.km <= 3 ? `Pasan la noche ${D.pob.txt}, bajo techo.` : `Pasan la noche bajo techo, ${D.pob.txt}.`) : `${D.noche === "escondidos" ? "Acampan escondidos, sin fuego," : "Acampan a la vista,"} ${D.pob.txt}.`)
  const deEnc = (e) => `${horaTxt(e.h)}, ${e.donde || ""}`

  function textoPlano(v, dias) {
    const T = (h) => { const t = document.createElement("div"); t.innerHTML = limpio(h); t.querySelectorAll("details").forEach((x) => x.remove()); return t.textContent.replace(/\s+/g, " ").trim() }
    const o = [v.nombre, cabecera(v, dias), ""]
    for (const D of dias) {
      const est = estado(v, D.d), r = resumenDia(v, D)
      o.push(`Día ${D.d + 1}. ${CL.nombreFecha(D.f, true)}`, `Clima: ${clima(D.cl)}. ${CL.efectoCorto ? CL.efectoCorto(D.cl) : ""}`.trim(), r.tramo, nocheTxt(D))
      for (const e of est.enc) o.push(`- ${deEnc(e)}: ${e.res.titulo}`, ...(e.res.escena ? ["  " + T(e.res.escena)] : []), ...e.res.lineas.filter(Boolean).map((l) => "  " + T(l)).filter((l) => l.trim()))
      if (est.tirado && !est.enc.length) o.push("Sin encuentros.")
      if (est.notas) o.push("Notas: " + est.notas)
      o.push("")
    }
    return o.join("\n")
  }
  const cabecera = (v, dias) => {
    const u = dias[dias.length - 1], n = dias.reduce((a, D) => a + estado(v, D.d).enc.length, 0), t = dias.filter((D) => estado(v, D.d).tirado).length
    return `${v.ruta.puntos.map((q) => q.n).join(" → ")}. ${Math.round(v.ruta.millas * KM)} km, ${v.ruta.medio.n.toLowerCase()}. Sale el ${CL.nombreFecha(dias[0].f, true)} y ${u.llega ? "llega" : "sigue en viaje"} el ${CL.nombreFecha(u.f, true)}: ${plural(dias.length, "día", "días")}.` +
      (t ? ` ${plural(n, "encuentro", "encuentros")}${t < dias.length ? ` en ${plural(t, "día tirado", "días tirados")}` : ""}.` : "")
  }
  const nombreArchivo = (v) => v.nombre.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "viaje"
  function imprimir(v, dias) {
    const f = document.createElement("iframe")
    f.style.cssText = "position:fixed;width:0;height:0;border:0;right:0;bottom:0"
    document.body.append(f)
    const dd = dias.map((D) => {
      const est = estado(v, D.d), r = resumenDia(v, D)
      return `<section><h2>Día ${D.d + 1}. ${esc(CL.nombreFecha(D.f, true))}</h2><p>${esc(clima(D.cl))}.</p><p>${esc(r.tramo)} ${esc(nocheTxt(D))}</p>` +
        est.enc.map((e) => limpio(E.tarjeta(e.res, esc(deEnc(e))))).join("") + (est.tirado && !est.enc.length ? "<p>Sin encuentros.</p>" : "") + (est.notas ? `<p class="n"><b>Notas.</b> ${esc(est.notas).replace(/\n/g, "<br>")}</p>` : "") + `</section>`
    }).join("")
    const doc = f.contentDocument
    doc.open()
    doc.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(v.nombre)}</title><style>body{font:11pt/1.45 Georgia,serif;color:#111}h1{font-size:18pt;margin:0 0 4pt}h2{font-size:13pt;margin:14pt 0 4pt;border-bottom:1px solid #999;break-after:avoid}p{margin:3pt 0}a{color:inherit;text-decoration:none}
      .enc-tarjeta{border:1px solid #999;padding:5pt 8pt;margin:6pt 0;break-inside:avoid}.enc-cab{font-size:9pt;color:#444;display:flex;justify-content:space-between}.enc-titulo{font-weight:700}.enc-escena{font-style:italic}.enc-tiradas,.enc-hojas,.enc-pend{display:none}.enc-fuente{font-size:8pt;color:#555}</style></head><body><h1>${esc(v.nombre)}</h1><p>${esc(cabecera(v, dias))}</p>${dd}</body></html>`)
    doc.close()
    f.contentWindow.addEventListener("afterprint", () => f.remove())
    setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print() }, 80)
  }

  function montar(div) {
    const S = leer()
    let v = null, dias = [], aviso = "", deshacer = null
    const nuevo = (() => { try { const x = JSON.parse(localStorage.getItem(NUEVO)); localStorage.removeItem(NUEVO); return x } catch { return null } })()
    const guardar = () => {
      S.abierto = v ? v.id : null
      try { localStorage.setItem(GUARDADOS, JSON.stringify(S)) } catch { aviso = "No entra más en la memoria del navegador: guarda este viaje como archivo y borra alguno de la lista." }
    }
    const abrirViaje = (x) => { v = x || null; deshacer = null; dias = v ? recorrer(v) : [] }
    const sumar = (x) => { S.viajes.unshift(x); abrirViaje(x); guardar() }
    const usados = (n) => { let k = n, i = 2; while (S.viajes.some((x) => x.nombre === k)) k = `${n} (${i++})`; return k }
    if (nuevo) {
      const P = nuevo.puntos || [], x = valido({ ruta: nuevo, op: S.viajes[0] ? { nivel: S.viajes[0].op.nivel, pjs: S.viajes[0].op.pjs } : {}, nombre: P.length ? `${P[0].n} a ${P[P.length - 1].n}` : "Viaje" })
      if (x) { x.nombre = usados(x.nombre); sumar(x) } else aviso = "La ruta del Atlas no se pudo leer."
    } else abrirViaje(S.viajes.find((x) => x.id === S.abierto) || S.viajes[0])

    // cambia algo que mueve el recorrido desde el día d: se borran los encuentros sin fijar de ahí en adelante
    const recordar = (que) => (deshacer = { que, id: v.id, txt: JSON.stringify({ op: v.op, dias: v.dias, salida: v.ruta.salida }) })
    function mover(d, f, que) {
      recordar(que); f()
      let n = 0
      v.dias.forEach((x, i) => { if (x && i >= d) { n += x.enc.filter((e) => !e.fijo).length; x.enc = x.enc.filter((e) => e.fijo); x.calma = []; x.tirado = false } })
      dias = recorrer(v)
      aviso = que + (n ? ` ${plural(n, "encuentro sin fijar se borró", "encuentros sin fijar se borraron")}, porque el grupo ya no pasa por ahí a esa hora.` : "")
    }
    const op = (o, s) => Object.entries(o).map(([k, t]) => `<option value="${k}"${String(k) === String(s) ? " selected" : ""}>${t}</option>`).join("")
    const MES = Array.from({ length: 12 }, (_, m) => { const f = CL.fechaDe(1373, CL.ordinal(1373, m, 1)); return CL.nombreFecha(f, true).replace(/^1 de /, "").replace(/\(\d+ de /, "(") })

    function dia(D) {
      const est = estado(v, D.d), r = resumenDia(v, D), J = v.ruta.jornada
      const dem = Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7].filter((h) => h < J).map((h) => [h, h ? plural(h, "hora", "horas") : "ninguna"]))
      const ef = CL.efectos(D.cl).filter((x) => !/^Ataques a distancia normales/.test(x))
      return `<section class="cua-dia" data-d="${D.d}" aria-label="Día ${D.d + 1}">
        <header><h3>Día ${D.d + 1}</h3><span>${esc(CL.nombreFecha(D.f, true))}</span><span class="cua-clima"><i aria-hidden="true">${ICONO_P[D.cl.precip] || ICONO[D.cl.cielo] || ""}</i> ${esc(clima(D.cl))}</span></header>
        <p>${esc(r.tramo)} ${esc(nocheTxt(D))}</p>
        <p class="cua-dato">${esc([r.regs.join(", "), r.ter, D.vados ? "vadea un río" : "", D.rinde < 0.99 ? `el tiempo deja el avance en ${Math.round(D.rinde * 100)} %` : ""].filter(Boolean).join(" · "))}</p>
        <p class="cua-dato">${r.tr ? `Tiradas: ${esc(r.tr)}.` : "Sin tiradas."}</p>
        ${ef.length ? `<details class="enc-hojas"><summary>Efectos del clima</summary><ul>${ef.map((x) => `<li>${x}</li>`).join("")}</ul></details>` : ""}
        <div class="enc-fila">
          <button type="button" data-a="tirar">${est.tirado ? "Volver a tirar el día" : "Tirar este día"}</button>
          <button type="button" class="enc-sec" data-a="agregar">Agregar un encuentro</button>
          ${est.quieto ? `<button type="button" class="enc-sec" data-a="seguir">Quitar esta parada</button>` : `<label>Demora <select data-dia="demora">${op(dem, est.demora || 0)}</select></label><button type="button" class="enc-sec" data-a="parar">Parar un día aquí</button>`}
          ${D.llega ? "" : `<label>Noche <select data-dia="noche">${op({ "": "como el resto del viaje", vista: NOCHES.vista, escondidos: NOCHES.escondidos, posada: NOCHES.posada }, est.noche || "")}</select></label>`}
        </div>
        <div class="cua-encs">${est.enc.map((e, i) => `<div class="cua-enc${e.fijo ? " fijo" : ""}" data-i="${i}">${limpio(E.tarjeta(e.res, esc(deEnc(e)) + (e.region ? "" : ", fuera del reino")).replace('class="enc-tiradas" open', 'class="enc-tiradas"'))}<div class="cua-acc"><button type="button" data-a="fijar" aria-pressed="${!!e.fijo}">${e.fijo ? "Fijado" : "Fijar"}</button><button type="button" data-a="otro">Cambiar por otro</button><button type="button" data-a="quitar">Quitar</button></div></div>`).join("")}</div>
        ${est.tirado && !est.enc.length ? `<p class="cua-nada">Sin encuentros.</p>` : ""}
        ${est.calma.length ? `<details class="enc-tiradas"><summary>Horas sin encuentro (${est.calma.length})</summary><p>${est.calma.map(([h, x, p, l]) => `${h} h: ${x === 100 ? "00" : String(x).padStart(2, "0")} ${l ? "(lago, hace falta 61–00)" : "contra " + p}`).join(" · ")}</p></details>` : ""}
        <label class="cua-notas">Notas <textarea data-dia="notas" rows="${Math.min(12, Math.max(2, (est.notas || "").split("\n").length))}">${esc(est.notas || "")}</textarea></label>
      </section>`
    }
    function pintar() {
      const f = v && CL.fechaDe(v.ruta.salida.anio, v.ruta.salida.n)
      div.innerHTML = `<div class="enc-panel">
        <div class="enc-fila">
          ${S.viajes.length ? `<label>Viaje <select data-v="abrir">${op(Object.fromEntries(S.viajes.map((x) => ["_" + x.id, esc(x.nombre)])), v && "_" + v.id)}</select></label>` : ""}
          <a class="cua-boton" href="${E.RAIZ}mapa-del-reino">Medir un viaje en el Atlas</a>
          <button type="button" class="enc-sec" data-a="importar">Abrir un archivo</button><input type="file" accept=".json,application/json" hidden>
        </div>
        ${v ? `<div class="enc-fila"><label class="cua-nombre">Nombre <input data-v="nombre" maxlength="120" value="${esc(v.nombre)}"></label>
          <label>Sale el <input type="number" data-v="dia" min="1" max="30" value="${f.dia || 1}"></label><label>Mes <select data-v="mes">${op(MES, f.mes ?? 0)}</select></label><label>Año <input type="number" data-v="anio" min="1300" max="1500" value="${f.anio}"></label>
          <label>Nivel del grupo <input type="number" data-op="nivel" min="1" max="20" value="${v.op.nivel}"></label><label>Personajes <input type="number" data-op="pjs" min="1" max="12" value="${v.op.pjs}"></label></div>
        <div class="enc-fila"><label>Marcha <select data-op="ritmo">${op({ 0: "normal", 1: "con cuidado, a media velocidad" }, v.op.ritmo)}</select></label>
          <label>Noches <select data-op="noche">${op(NOCHES, v.op.noche)}</select></label>
          <label>Una tirada cada <select data-op="cada">${op({ 1: "hora (regla del libro)", 4: "4 horas (regla de la casa, menos encuentros)" }, v.op.cada)}</select></label></div>
        <p class="cua-resumen">${esc(cabecera(v, dias))}</p>
        <div class="enc-fila"><button type="button" data-a="todo">${dias.some((D) => estado(v, D.d).tirado) ? "Volver a tirar todo el viaje" : "Tirar todo el viaje"}</button>
          <button type="button" class="enc-sec" data-a="archivo">Guardar como archivo</button><button type="button" class="enc-sec" data-a="copiar">Copiar como texto</button><button type="button" class="enc-sec" data-a="imprimir">Imprimir o PDF</button><button type="button" class="enc-sec" data-a="borrar">Borrar este viaje</button></div>` :
          `<p>Todavía no hay ningún viaje. En el Atlas, usa «Medir distancia», marca la ruta y pulsa «Llevar al cuaderno de viaje».</p>`}
        <p class="cua-aviso" role="status">${esc(aviso)}${deshacer ? ` <button type="button" data-a="deshacer">Deshacer</button>` : ""}</p>
        ${E.REGLA.replace("</details>", `<p><b>En el cuaderno</b> la zona sale del mapa, y esa clasificación es de esta wiki. Un camino principal es muy transitado. Es civilizado lo que queda a menos de 29 km de una ciudad grande o de 10 km de una población (<i>Forgotten Realms Campaign Set</i>, 1987, <i>DM's Sourcebook</i>, p. 14). Los Stonelands, los pantanos y el Anauroch son desolados. El resto es frontera.</p>
          <p>El grupo sale a las 8. El clima de cada día es el del almanaque, y el avance es el del Atlas. Lo que aparece sale de la región por donde pasa a esa hora; fuera del reino se usa la tabla general del terreno. Quien viaja volando usa las mismas tablas, que están pensadas para tierra.</p></details>`)}
      </div>${v ? dias.map(dia).join("") : ""}`
    }
    const hecho = (foco) => { guardar(); pintar(); if (foco) div.querySelector(foco)?.focus({ preventScroll: true }) }

    div.addEventListener("change", (e) => {
      const t = e.target, sec = t.closest("[data-d]"), d = sec ? +sec.dataset.d : 0
      aviso = ""
      if (t.type === "file") {
        const f = t.files[0]
        if (!f) return
        return f.text().then((x) => { const o = valido(JSON.parse(x).viaje); if (!o) throw 0; o.id = Date.now().toString(36); o.nombre = usados(o.nombre); sumar(o); aviso = "Viaje abierto." }).catch(() => (aviso = "Ese archivo no es un viaje de este cuaderno.")).then(pintar)
      }
      if (t.dataset.v === "abrir") { abrirViaje(S.viajes.find((x) => "_" + x.id === t.value)); return hecho('[data-v="abrir"]') }
      if (t.dataset.v === "nombre") { v.nombre = t.value.trim().slice(0, 120) || "Viaje"; return hecho() }
      if (t.dataset.v) {
        const g = (k) => +div.querySelector(`[data-v="${k}"]`).value, a = Math.round(num(g("anio"), 1300, 1500, 1374))
        mover(0, () => (v.ruta.salida = { anio: a, n: CL.ordinal(a, g("mes"), Math.round(num(g("dia"), 1, 30, 1))) }), "Cambió la fecha de salida.")
        return hecho(`[data-v="${t.dataset.v}"]`)
      }
      if (t.dataset.op) {
        const k = t.dataset.op, x = k === "noche" ? t.value : +t.value
        if (k === "nivel") v.op.nivel = Math.round(num(x, 1, 20, 5))
        else if (k === "pjs") v.op.pjs = Math.round(num(x, 1, 12, 4))
        else if (k === "cada") v.op.cada = x
        else mover(0, () => (v.op[k] = x), k === "ritmo" ? "Cambió la marcha." : "Cambió cómo pasan las noches.")
        if ((k === "nivel" || k === "pjs" || k === "cada") && dias.some((D) => estado(v, D.d).tirado)) aviso = "Vale para lo que tires desde ahora."
        return hecho(`[data-op="${k}"]`)
      }
      if (t.dataset.dia === "notas") { estado(v, d).notas = t.value; return guardar() }
      if (t.dataset.dia === "demora") { mover(d, () => (estado(v, d).demora = +t.value), `Cambió la demora del día ${d + 1}.`); return hecho(`[data-d="${d}"] [data-dia="demora"]`) }
      if (t.dataset.dia === "noche") { // no mueve el recorrido: solo cambia ese día
        recordar(""); const est = estado(v, d), n = est.enc.filter((x) => !x.fijo).length
        est.noche = t.value; est.enc = est.enc.filter((x) => x.fijo); est.calma = []; est.tirado = false; dias = recorrer(v)
        aviso = `Cambió la noche del día ${d + 1}.` + (n ? " Hay que volver a tirar ese día." : ""); return hecho(`[data-d="${d}"] [data-dia="noche"]`)
      }
    })
    div.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-a]")
      if (!b) return
      const a = b.dataset.a, sec = b.closest("[data-d]"), d = sec ? +sec.dataset.d : 0, D = dias[d], est = sec && estado(v, d), i = +(b.closest("[data-i]") || { dataset: {} }).dataset.i
      aviso = ""
      const aca = sec ? `[data-d="${d}"] [data-a="${a}"]` : `[data-a="${a}"]`
      if (a === "importar") return div.querySelector('input[type="file"]').click()
      if (a === "deshacer") { const o = JSON.parse(deshacer.txt); v.op = o.op; v.dias = o.dias; v.ruta.salida = o.salida; deshacer = null; dias = recorrer(v); aviso = "Deshecho."; return hecho() }
      if (a === "todo") { recordar(""); dias.forEach((x) => tirarDia(v, x)); const f = dias.reduce((s, x) => s + estado(v, x.d).enc.filter((y) => y.fijo).length, 0); aviso = "Viaje tirado." + (f ? ` Se ${f === 1 ? "conservó el encuentro fijado" : `conservaron los ${f} encuentros fijados`}.` : ""); return hecho(aca) }
      if (a === "tirar") { recordar(""); tirarDia(v, D); return hecho(aca) }
      if (a === "agregar") { // a una hora de marcha al azar, con la tabla de donde estén
        recordar("")
        const hs = D.horas.filter((q) => q.anda), q = (hs.length ? hs : D.horas)[Math.floor(Math.random() * (hs.length || D.horas.length))]
        const ctx = contexto(v, D, q); est.enc.push({ ...guarda(q, ctx, E.encuentro(ctx, ["Agregado a mano, sin tirada de presencia"])), fijo: true }); est.enc.sort((x, y) => x.h - y.h); return hecho(aca)
      }
      if (a === "fijar") { est.enc[i].fijo = !est.enc[i].fijo; return hecho(`[data-d="${d}"] [data-i="${i}"] [data-a="fijar"]`) }
      if (a === "quitar") { recordar(""); est.enc.splice(i, 1); aviso = "Encuentro quitado."; return hecho(`[data-d="${d}"] [data-a="tirar"]`) }
      if (a === "otro") { recordar(""); const x = est.enc[i], ctx = contexto(v, D, x); est.enc[i] = { ...x, res: E.encuentro(ctx, ["Cambiado por otro, a la misma hora"]) }; return hecho(`[data-d="${d}"] [data-i="${i}"] [data-a="otro"]`) }
      if (a === "parar") { mover(d + 1, () => v.dias.splice(d + 1, 0, { quieto: true, enc: [], calma: [] }), `Se sumó un día de parada después del día ${d + 1}.`); return hecho(aca) }
      if (a === "seguir") { mover(d, () => v.dias.splice(d, 1), "Se quitó la parada."); return hecho() }
      if (a === "borrar") {
        if (!confirm(`¿Borrar «${v.nombre}» de este navegador?`)) return
        S.viajes.splice(S.viajes.indexOf(v), 1); abrirViaje(S.viajes[0]); aviso = "Viaje borrado."; return hecho()
      }
      if (a === "archivo") {
        const u = URL.createObjectURL(new Blob([JSON.stringify({ cuaderno: 1, viaje: v })], { type: "application/json" })), l = document.createElement("a")
        l.href = u; l.download = nombreArchivo(v) + ".json"; l.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); return
      }
      if (a === "copiar") return navigator.clipboard.writeText(textoPlano(v, dias)).then(() => (aviso = "Copiado."), () => (aviso = "El navegador no dejó copiar.")).then(pintar)
      if (a === "imprimir") return imprimir(v, dias)
    })
    pintar()
  }

  const cargarClima = () => new Promise((ok, mal) => {
    if (window.CormyrClima) return ok(window.CormyrClima)
    window.CLIMA_SIN_CABECERA = true
    const s = document.createElement("script")
    s.src = E.RAIZ + "clima/clima.js" + (E.V ? "?v=" + E.V : ""); s.onload = () => (window.CormyrClima ? ok(window.CormyrClima) : mal()); s.onerror = mal
    document.head.append(s)
  }).then((C) => C.cargar().then(() => (CL = C)))
  async function iniciar() {
    const divs = [...document.querySelectorAll('div.encuentros[data-modo="cuaderno"]')].filter((x) => !x.dataset.listo)
    if (!divs.length) return
    divs.forEach((x) => { x.dataset.listo = "1"; x.innerHTML = "<p>Cargando el cuaderno…</p>" })
    try {
      const [z] = await Promise.all([fetch(E.BASE + "zonas.json" + (E.V ? "?v=" + E.V : "")).then((r) => r.json()), E.cargar(), cargarClima()])
      Z = z; G = { region: abrir(z.rle), trato: abrir(z.trato), principal: abrir(z.principal) }
      divs.forEach(montar)
    } catch (e) { console.error(e); divs.forEach((x) => (x.innerHTML = "<p>El cuaderno no se pudo cargar. Prueba a recargar la página.</p>")) }
  }
  // para probar desde la consola
  window.CormyrCuaderno = { recorrer, tirarDia, valido, zona }
  document.addEventListener("nav", iniciar)
  iniciar()
})()
