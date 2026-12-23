// El códice navegable (maqueta D): todos los artículos escritos, en un libro con capítulos y páginas que se pasan.
// window.CODICE.pintar(vista, {lang, recorte, orla, ir}) arma la vista; los datos salen de codice.json / codice_en.json.
window.CODICE = (() => {
  const SITIO = 'https://malditobill.github.io/un-paseo-por-cormyr/', ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX']
  const TONO = ['#6b3fa0', '#7b1f2e', '#2f6a55', '#8a6a1c', '#35548f', '#7a3b78', '#a0622a', '#4c6b2c', '#4a4458']
  const TX = {
    es: { tit: 'Códice de Cormyr', sub: 'Pasá las páginas, saltá de capítulo con los señaladores o abrilo en cualquier parte.', caps: 'Capítulos', cont: 'En este capítulo', art: (n) => `${n} artículos`, leer: 'Leer el artículo', atlas: 'Ver en el atlas', azar: 'Al azar', lista: 'Ver como lista', folio: 'Página', de: 'de', ant: 'Página anterior', sig: 'Página siguiente', hojear: 'Hojear el códice', volver: '← Volver a la lista', gral: 'General', sigue: 'sigue',
      d: ['La Corona, las leyes, el ejército y el dinero.', 'Del pacto con los elfos a la regencia.', 'Ciudades, pueblos, bosques, castillos y caminos.', 'La sangre, los títulos y los rencores.', 'Órdenes, gremios, costers y conjuras.', 'Quienes mueven el reino en 1374 DR.', 'Los dioses, sus templos y sus fieles.', 'Lo que acecha y lo que se codicia.', 'Herramientas para la mesa.'] },
    en: { tit: 'Codex of Cormyr', sub: 'Turn the pages, jump between chapters with the bookmarks, or open it anywhere.', caps: 'Chapters', cont: 'In this chapter', art: (n) => `${n} articles`, leer: 'Read the article', atlas: 'See it in the atlas', azar: 'At random', lista: 'View as a list', folio: 'Page', de: 'of', ant: 'Previous page', sig: 'Next page', hojear: 'Leaf through the codex', volver: '← Back to the list', gral: 'General', sigue: 'continued',
      d: ['The Crown, the laws, the army and the coin.', 'From the pact with the elves to the regency.', 'Cities, towns, forests, castles and roads.', 'Blood, titles and grudges.', 'Orders, guilds, costers and plots.', 'Those who move the realm in 1374 DR.', 'The gods, their temples and their faithful.', 'What lurks and what is coveted.', 'Tools for the table.'] },
  }
  const esc = (s) => C.esc(s), datos = {}
  const POR = 14 // renglones por página
  let pags = [], caps = [], n = 0, sel = null, V, O, L, vuela = null, puesto = false

  function armar(D) {
    pags = [{ t: 'tapa' }]; caps = D.map((c, i) => ({ t: c.t, i, n: c.s.reduce((a, s) => a + s[1].length, 0) }))
    D.forEach((c, i) => {
      caps[i].p = pags.length; const ini = { t: 'cap', c: i, secs: [] }; pags.push(ini)
      let ren = []
      const corta = () => { if (ren.length) pags.push({ t: 'lista', c: i, r: ren }); ren = [] }
      for (const [s, arts] of c.s) {
        const nom = s.replace(/^(Establecimientos|Establishments|Bestiario|Bestiary) · /, '')
        if (s) { if (ren.length > POR - 3) corta(); ini.secs.push([s, pags.length, arts.length]); ren.push({ h: nom }) }
        else ini.secs.push([L.gral, pags.length, arts.length])
        for (const a of arts) { if (ren.length >= POR) { corta(); if (s) ren.push({ h: nom + ' (' + L.sigue + ')' }) } ren.push({ a, s }) }
      }
      corta()
    })
  }
  const capDe = (k) => pags[k].t === 'tapa' ? -1 : pags[k].c
  const primero = (k, s) => pags[k].t === 'lista' ? pags[k].r.find((x) => x.a && (!s || x.s === s)) || pags[k].r.find((x) => x.a) : null
  const cab = (k) => `<div class="cab-pag">${pags[k].t === 'tapa' ? esc(L.tit) : ROM[pags[k].c] + ' · ' + esc(caps[pags[k].c].t)}</div>`
  const boton = (t, extra, at) => `<li><button ${at}>${esc(t)}<small>${esc(extra)}</small></button></li>`

  function izq(k) {
    const p = pags[k]; let h
    if (p.t === 'tapa') h = `<div class="portadilla"><img src="img/blason/escudo-chico.webp" alt="" width="320" height="373"><h2>${esc(L.tit)}</h2>${O.orla}<p>${esc(L.sub)}</p></div>`
    else if (p.t === 'cap') h = `<div class="portadilla"><div class="rn">${ROM[p.c]}</div><h2>${esc(caps[p.c].t)}</h2>${O.orla}<p>${esc(L.d[p.c])}</p><p>${esc(L.art(caps[p.c].n))}</p></div>`
    else h = `<ul class="reng">${p.r.map((x, i) => x.h ? `<li><h2>${esc(x.h)}</h2></li>` : `<li><button data-e="${i}" aria-current="${!!sel && sel.a[1] === x.a[1]}">${esc(x.a[0])}<small></small></button></li>`).join('')}</ul>`
    return (p.t === 'lista' ? cab(k) : '') + h + `<div class="num-pag">${k * 2 + 1}</div>`
  }
  function der(k, s = sel) {
    const p = pags[k]; let h
    if (p.t === 'tapa') h = `<div class="cab-pag">${esc(L.caps)}</div><ul class="reng">${caps.map((c) => boton(ROM[c.i] + '. ' + c.t, L.art(c.n), `data-p="${c.p}"`)).join('')}</ul>`
    else if (p.t === 'cap') h = `<div class="cab-pag">${esc(L.cont)}</div><ul class="reng">${p.secs.map(([s, q, m]) => boton(s, m, `data-p="${q}" data-s="${esc(s)}"`)).join('')}</ul>`
    else if (s) {
      const [t, u, r] = s.a, id = C.SLUG[u], lugar = C.D.world.places.find((x) => x.n === t && x.u)
      h = `<button class="cerrar-hoja" data-volver>${esc(L.volver)}</button><div class="entrada"><span class="k">${esc(s.s || caps[p.c].t)}</span><h2>${esc(t)}</h2>${O.orla}${lugar ? `<div class="mapita" aria-hidden="true">${O.recorte(lugar.u, 1500, 620)}</div>` : ''}<p>${esc(r)}</p>
        <div class="acc">${id ? `<a class="btn p" href="#${id}">${esc(L.leer)}</a>` : `<a class="btn p" href="${SITIO}${(O.lang === 'en' ? 'en/' : '') + u.split('/').map(encodeURIComponent).join('/')}" target="_blank" rel="noopener">${esc(L.leer)} ↗</a>`}${lugar ? `<button class="btn" data-atlas="${esc(lugar.u)}">${esc(L.atlas)}</button>` : ''}</div></div>`
    }
    return (h || '') + `<div class="num-pag">${k * 2 + 2}</div>`
  }
  const $ = (s) => V.querySelector(s)
  function marco() {
    const c = capDe(n)
    V.querySelectorAll('.senal button').forEach((b, i) => { b.classList.toggle('pas', i < c); b.setAttribute('aria-current', i === c); if (i === c && innerWidth <= 900) b.parentNode.scrollTo({ left: b.offsetLeft - 60, behavior: 'smooth' }) })
    $('#hoj').value = n; $('#fol').innerHTML = `<span class="lg">${L.folio} </span>${n * 2 + 1} ${L.de} ${pags.length * 2}`
    $('[data-ant]').disabled = n === 0; $('[data-sig]').disabled = n === pags.length - 1
    try { localStorage.setItem('codice-' + O.lang, n) } catch {}
    if (document.documentElement.dataset.ruta === 'codice' || /^#codice/.test(location.hash)) C.estado('#codice-' + (n * 2 + 1)) // la página abierta se puede compartir
  }
  function poner() { $('.pag.izq').innerHTML = izq(n); $('.pag.der').innerHTML = der(n) }
  function ir(k, sinVuelo, sec, quieta) {
    k = Math.max(0, Math.min(pags.length - 1, k)); if (k === n) return
    if (vuela) { vuela.cancel(); fin() }
    const ade = k > n, viejaI = $('.pag.izq').innerHTML, viejaD = $('.pag.der').innerHTML
    n = k; sel = primero(n, sec); $('.codice').classList.toggle('lee', false); marco()
    if (sinVuelo || C.calm.matches || innerWidth <= 900) { poner(); return }
    const v = document.createElement('div'); v.className = 'vuelo ' + (ade ? 'ade' : 'atr'); v.setAttribute('aria-hidden', 'true'); v.inert = true
    v.innerHTML = ade ? `<div class="pag der">${viejaD}</div><div class="pag izq rev">${izq(n)}</div>` : `<div class="pag izq">${viejaI}</div><div class="pag der rev">${der(n)}</div>`
    if (ade) $('.pag.der').innerHTML = der(n); else $('.pag.izq').innerHTML = izq(n)
    $('.libro').append(v)
    vuela = v.animate([{ transform: 'rotateY(0deg)' }, { transform: `rotateY(${ade ? -180 : 180}deg)` }], { duration: 720, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'forwards' })
    vuela.onfinish = fin
    if (quieta) { vuela.pause(); vuela.effect.updateTiming({ easing: 'linear' }); return }
    setTimeout(() => { if (v.isConnected) fin() }, 1100) // si la pestaña está oculta la animación no avanza
  }
  function fin() { vuela = null; V.querySelectorAll('.vuelo').forEach((x) => x.remove()); if ($('.libro')) poner() }
  function elegir(i, lee) {
    sel = pags[n].r[i]; V.querySelectorAll('.pag.izq [data-e]').forEach((b) => b.setAttribute('aria-current', +b.dataset.e === i))
    $('.pag.der').innerHTML = der(n); if (lee) $('.codice').classList.add('lee')
  }
  const enCodice = () => document.documentElement.dataset.ruta === 'codice' && !document.querySelector('dialog[open]')
  function escuchar() {
    if (puesto) return; puesto = true
    document.addEventListener('keydown', (e) => {
      if (!enCodice() || e.ctrlKey || e.metaKey || e.altKey || e.target.matches('input')) return
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); ir(n + 1) }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); ir(n - 1) }
      else if (e.key === 'Escape') $('.codice').classList.remove('lee')
      else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && pags[n].t === 'lista') {
        const bs = [...V.querySelectorAll('.pag.izq [data-e]')], i = bs.findIndex((b) => b.getAttribute('aria-current') === 'true'), b = bs[i + (e.key === 'ArrowDown' ? 1 : -1)]
        e.preventDefault(); if (b) { elegir(+b.dataset.e); b.focus() }
      }
    })
  }
  async function pintar(vista, op) {
    V = vista; O = op; L = TX[op.lang]
    V.innerHTML = '<section class="codice"></section>'
    const f = op.lang === 'en' ? 'codice_en.json' : 'codice.json'
    const D = datos[f] || (datos[f] = await fetch(f).then((r) => r.json()))
    if (!$('.codice')) return
    armar(D); vuela = null
    let g = 0; try { g = +localStorage.getItem('codice-' + op.lang) || 0 } catch {}
    if (/^\d+$/.test(op.pagina)) g = (op.pagina - 1) >> 1
    else if (op.pagina) { const i = D.findIndex((c) => c.s[0][1][0][1].split('/')[0] === op.pagina); if (i >= 0) g = caps[i].p }
    n = Math.max(0, Math.min(g, pags.length - 1)); sel = primero(n)
    $('.codice').innerHTML = `<h1 style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)">${esc(L.tit)}</h1>
      <div class="libro"><nav class="senal" aria-label="${esc(L.caps)}">${caps.map((c) => `<button data-p="${c.p}" style="--i:${c.i};--tono:${TONO[c.i]}" aria-label="${esc(c.t)}">${ROM[c.i]}<span>${esc(c.t)}</span></button>`).join('')}</nav><div class="pag izq"></div><div class="pag der" aria-live="polite"></div><div class="asa izq" aria-hidden="true"></div><div class="asa der" aria-hidden="true"></div></div>
      <div class="hojear"><button class="btn" data-ant aria-label="${esc(L.ant)}">←</button><input type="range" id="hoj" min="0" max="${pags.length - 1}" aria-label="${esc(L.hojear)}"><output id="fol"></output><button class="btn" data-sig aria-label="${esc(L.sig)}">→</button><button class="btn" data-azar aria-label="${esc(L.azar)}">✦ <span class="lg">${esc(L.azar)}</span></button><a href="#explorar">${esc(L.lista)}</a></div>`
    poner(); marco(); escuchar()
    const R = $('.codice')
    R.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return
      if (b.dataset.p) ir(+b.dataset.p, false, b.dataset.s); else if (b.dataset.e) elegir(+b.dataset.e, true)
      else if ('ant' in b.dataset) ir(n - 1); else if ('sig' in b.dataset) ir(n + 1); else if ('volver' in b.dataset) R.classList.remove('lee')
      else if (b.dataset.atlas) O.atlas(b.dataset.atlas)
      else if ('azar' in b.dataset) {
        const ls = pags.map((p, i) => p.t === 'lista' && i !== n ? i : -1).filter((i) => i > 0); ir(ls[Math.floor(Math.random() * ls.length)])
        const as = pags[n].r.map((x, i) => x.a ? i : -1).filter((i) => i >= 0); const j = as[Math.floor(Math.random() * as.length)]
        if (vuela) { sel = pags[n].r[j]; $('.libro>.pag.der').innerHTML = der(n) } else elegir(j, true)
      }
    })
    $('#hoj').addEventListener('input', (e) => ir(+e.target.value, true))
    // agarrar la hoja por el borde y darla vuelta con el mouse o el dedo
    let arr = null
    const lib = $('.libro')
    lib.addEventListener('pointerdown', (e) => { const a = e.target.closest('.asa'); if (!a || e.button) return; if (vuela) { vuela.cancel(); fin() }; arr = { x: e.clientX, l: a.classList.contains('der') ? 1 : -1, w: lib.offsetWidth * .85, p: 0 }; a.setPointerCapture(e.pointerId); e.preventDefault() })
    lib.addEventListener('pointermove', (e) => {
      if (!arr) return; const d = (arr.x - e.clientX) * arr.l
      if (!arr.va) { if (d < 6 || C.calm.matches || innerWidth <= 900 || !pags[n + arr.l]) return; arr.va = [n, sel]; ir(n + arr.l, false, undefined, true) }
      arr.p = Math.max(0, Math.min(.98, d / arr.w)); if (vuela) vuela.currentTime = arr.p * 720
    })
    const suelta = (e) => {
      if (!arr) return; const a = arr; arr = null
      if (!a.va) { if (e.type === 'pointerup') ir(n + a.l); return }
      const v = vuela; if (!v) return
      const fin2 = () => { if (vuela === v) { v.onfinish = null; if (vuelve) { [n, sel] = a.va; marco() } fin() } }, vuelve = a.p < .28 || e.type === 'pointercancel'
      v.onfinish = fin2; if (vuelve) v.reverse(); else v.play(); setTimeout(fin2, 900)
    }
    lib.addEventListener('pointerup', suelta); lib.addEventListener('pointercancel', suelta)
    let x0 = null, y0 = 0
    $('.libro').addEventListener('touchstart', (e) => { if (e.target.closest('.senal,.asa')) return; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY }, { passive: true })
    $('.libro').addEventListener('touchend', (e) => { if (x0 === null) return; const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null; if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) { if (R.classList.contains('lee')) { if (dx > 0) R.classList.remove('lee') } else ir(n + (dx < 0 ? 1 : -1)) } }, { passive: true })
  }
  return { pintar }
})()
