// Modellino 3D della casa: le finestre si accendono quando la stanza è occupata. Forma e dintorni sono di fantasia.
const Casa3D = (() => {
  const calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let T, stelle, scena, cam, rend, tela, mondo, acqua, sole, cielo, pronto, box, etichette = {}, dati = {}, giro = -.42, vel = 0, preso = null, quando = 0, nascita = 0, visibile = true, attivo = false, ombre = 0;
  const luci = {}, uccelli = [], nuvole = [], pezzi = [], auto = [], dondola = [];
  const C = { muro: 0xf6f0e2, tetto: 0xb99488, legno: 0x5d8378, vetro: 0x2d5a57, luce: 0xffcf7d, erba: 0x9dbb9f, erba2: 0x7da38b, sabbia: 0xeadfc4, mare: 0x5f9f9b, base: 0xece4d2, scuro: 0x0b4f4d, cip: 0x3f7263, bianco: 0xffffff };
  const mat = (c, o = {}) => new T.MeshLambertMaterial({ color: c, ...o });
  const liscio = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const gob = (x, z, cx, cz, r) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / r);
  function alt(x, z) {
    const s = 1 - liscio(2.6, 5.6, z + Math.sin(x * .9) * .35 + x * .16), colli = 1.5 * gob(x, z, -5.6, -4.4, 6) + 1.1 * gob(x, z, 4.6, -5.4, 5) + .5 * gob(x, z, 0, -7, 6);
    return -.75 + s * 2.05 + colli * s;
  }
  const metti = (m, x, y, z, padre = mondo, ombra = true) => { m.position.set(x, y, z); m.castShadow = ombra; m.receiveShadow = true; padre.add(m); return m; };
  const nasce = (g, dopo) => { pezzi.push([g, dopo]); g.scale.setScalar(calmo ? 1 : .001); return g; };
  const scatola = (l, h, p, c, x, y, z, padre) => metti(new T.Mesh(new T.BoxGeometry(l, h, p), typeof c === 'number' ? mat(c) : c), x, y, z, padre);

  function terreno() {
    const R = 8, na = 132, nr = 64, v = [], col = [], idx = [], c = new T.Color();
    const tinta = h => c.setHex(h < .12 ? C.sabbia : h < 1.5 ? C.erba : C.erba2);
    for (let i = 0; i <= nr; i++) for (let j = 0; j < na; j++) { const r = R * i / nr, a = j / na * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r, y = alt(x, z); v.push(x, y, z); tinta(y); col.push(c.r, c.g, c.b); }
    for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = i * na + j, b = i * na + (j + 1) % na, d = a + na, e = b + na; idx.push(a, b, d, b, e, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    metti(new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true })), 0, 0, 0);
    // bordo del modellino
    const b = [], bi = []; for (let j = 0; j <= na; j++) { const a = j / na * Math.PI * 2, x = Math.cos(a) * R, z = Math.sin(a) * R; b.push(x, Math.max(alt(x, z), -.06), z, x, -1.1, z); if (j < na) { const k = j * 2; bi.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
    const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(b, 3)); bg.setIndex(bi); bg.computeVertexNormals();
    metti(new T.Mesh(bg, mat(C.base, { side: T.DoubleSide })), 0, 0, 0, mondo, false);
    metti(new T.Mesh(new T.CylinderGeometry(8.35, 8.5, .3, 72), mat(C.base)), 0, -1.2, 0, mondo, false);
    acqua = metti(new T.Mesh(new T.CircleGeometry(R - .02, 64, 0, Math.PI * 2), mat(C.mare, { transparent: true, opacity: .93 })), 0, -.05, 0, mondo, false); acqua.rotation.x = -Math.PI / 2;
    // onde: strisce chiare che vanno e vengono
    for (let k = 0; k < 5; k++) { const o = metti(new T.Mesh(new T.PlaneGeometry(1.5 + k % 3 * .5, .06), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55 })), -3.6 + k * 1.75, -.03, 5.6 + (k % 2) * .75, mondo, false); o.rotation.x = -Math.PI / 2; dondola.push([o, 'onda', k * 1.3]); }
  }
  function tetto(l, p, h, x, y, z, padre) {
    const s = new T.Shape(); s.moveTo(-p / 2, 0); s.lineTo(0, h); s.lineTo(p / 2, 0); s.closePath();
    const g = new T.ExtrudeGeometry(s, { depth: l, bevelEnabled: false }); g.translate(0, 0, -l / 2); g.rotateY(Math.PI / 2);
    return metti(new T.Mesh(g, mat(C.tetto)), x, y, z, padre);
  }
  function arco(l, h, m, x, y, z, ry, padre) {
    const s = new T.Shape(), r = l / 2; s.moveTo(-r, 0); s.lineTo(-r, h - r); s.absarc(0, h - r, r, Math.PI, 0, true); s.lineTo(r, 0);
    const o = metti(new T.Mesh(new T.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false }), m), x, y, z, padre, false); o.rotation.y = ry; return o;
  }
  const finestra = (m, x, y, z, padre, ry = 0) => {
    arco(.42, .66, m, x, y, z, ry, padre);
    if (!ry) for (const s of [-1, 1]) scatola(.15, .6, .05, C.legno, x + s * .32, y + .3, z + .03, padre);
  };
  function casa() {
    const g = nasce(new T.Group(), .25); g.position.y = 1.28; const esterno = new T.Group(); esterno.scale.setScalar(1.32); esterno.position.y = -.41; esterno.add(g); mondo.add(esterno);
    for (const k of ['nido', 'volo', 'cucina']) luci[k] = mat(C.vetro, { emissive: C.luce, emissiveIntensity: 0 });
    scatola(5.5, 1.25, 3.3, C.muro, 0, .62, 0, g); scatola(5.7, .1, 3.5, C.base, 0, 1.28, 0, g);
    const st = (k, l, h, p, x, z, dopo) => { const s = nasce(new T.Group(), dopo); s.position.set(x, 1.33, z); g.add(s); const m = scatola(l, h, p, C.muro, 0, h / 2, 0, s); m.userData.stanza = k; tetto(l + .3, p + .4, .75, 0, h, 0, s).userData.stanza = k; return s; };
    const n = st('nido', 2.5, 1.2, 2.1, -1.4, -.5, .7); finestra(luci.nido, -.6, .3, 1.05, n); finestra(luci.nido, .6, .3, 1.05, n); finestra(luci.nido, -1.27, .3, 0, n, -Math.PI / 2);
    const w = st('volo', 1.8, 1.05, 1.9, 1.75, -.6, .9); finestra(luci.volo, 0, .25, .95, w); finestra(luci.volo, .92, .25, 0, w, Math.PI / 2);
    arco(.62, 1, mat(C.legno), 0, 0, 1.65, 0, g); for (const x of [-1.9, -1, 1.1, 2]) finestra(luci.cucina, x, .3, 1.65, g);
    // terrazzo: ringhiera, ombrellone, tavolo, sdraio
    const r = mat(0xffffff), pal = new T.CylinderGeometry(.025, .025, .34, 6);
    for (let x = -2.7; x <= 2.71; x += .27) metti(new T.Mesh(pal, r), x, 1.5, 1.6, g, false);
    for (let z = .7; z <= 1.6; z += .3) for (const x of [-2.72, 2.72]) metti(new T.Mesh(pal, r), x, 1.5, z, g, false);
    scatola(5.5, .05, .07, r, 0, 1.69, 1.6, g); for (const x of [-2.72, 2.72]) scatola(.07, .05, 1, r, x, 1.69, 1.12, g);
    const t = nasce(new T.Group(), 1.2); t.position.set(.25, 1.33, .75); g.add(t);
    metti(new T.Mesh(new T.CylinderGeometry(.28, .28, .04, 18), r), 0, .32, 0, t); metti(new T.Mesh(new T.CylinderGeometry(.025, .025, 1.05, 6), r), 0, .52, 0, t); metti(new T.Mesh(new T.ConeGeometry(.72, .28, 10), mat(C.scuro)), 0, 1.1, 0, t);
    for (const x of [-1.6, -1]) { const s = nasce(new T.Group(), 1.35); s.position.set(x, 1.4, 1.05); g.add(s); scatola(.3, .06, .55, r, 0, .05, .1, s); const sch = scatola(.3, .06, .36, r, 0, .16, -.28, s); sch.rotation.x = .7; }
  }
  function verde() {
    const cip = (x, z, h, d) => { const g = nasce(new T.Group(), d); g.position.set(x, alt(x, z) - .05, z); mondo.add(g); const c = metti(new T.Mesh(new T.SphereGeometry(.3, 12, 10), mat(C.cip)), 0, h / 2 + .12, 0, g); c.scale.set(1, h / .6, 1); dondola.push([g, 'vento', x]); };
    [[-4.7, -1.6, 2.2], [-5.3, -.4, 1.7], [-4.2, -3.2, 2.6], [4.6, -2.7, 2.4], [5.4, -1.8, 1.8], [2.6, -4.6, 2.2]].forEach(([x, z, h], i) => cip(x, z, h, .5 + i * .12));
    [[6.5, -.5], [6, 2], [-5.9, 1], [-5, 2.2], [-6.6, -1.6], [.6, -5], [-1.9, -5]].forEach(([x, z], i) => { const g = nasce(new T.Group(), .7 + i * .1); g.position.set(x, alt(x, z), z); mondo.add(g); metti(new T.Mesh(new T.CylinderGeometry(.06, .09, .5, 6), mat(0x9b8f78)), 0, .25, 0, g); metti(new T.Mesh(new T.IcosahedronGeometry(.48, 1), mat(0x8fae93, { flatShading: true })), 0, .8, 0, g); dondola.push([g, 'vento', x]); });
    // ombrelloni in spiaggia e barca a vela
    [[-3, 3.9], [-1.7, 3.8], [-.4, 3.7]].forEach(([x, z], i) => { const g = nasce(new T.Group(), 1.2 + i * .12); g.position.set(x, alt(x, z), z); mondo.add(g); metti(new T.Mesh(new T.CylinderGeometry(.02, .02, .6, 5), mat(0xffffff)), 0, .3, 0, g); metti(new T.Mesh(new T.ConeGeometry(.36, .16, 8), mat(i % 2 ? 0xffffff : C.legno)), 0, .62, 0, g); });
    const b = nasce(new T.Group(), 1.5); b.position.set(3.4, 0, 5.7); mondo.add(b); const sc = metti(new T.Mesh(new T.SphereGeometry(.42, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(0xffffff, { side: T.DoubleSide })), 0, .14, 0, b); sc.scale.set(1.2, .6, .5);
    const ve = new T.Shape(); ve.moveTo(0, 0); ve.lineTo(.55, 0); ve.lineTo(0, 1.05); const v = metti(new T.Mesh(new T.ShapeGeometry(ve), mat(0xffffff, { side: T.DoubleSide })), .03, .2, 0, b); v.rotation.y = -.35; dondola.push([b, 'barca', 0]);
    // auto nel parcheggio, una per ogni gruppo in casa
    for (let i = 0; i < 2; i++) { const x = 4.75, z = .1 + i * 1, a = new T.Group(); a.position.set(x, alt(x, z) + .02, z); mondo.add(a); scatola(1.05, .24, .52, i ? 0xffffff : 0x8fb3a8, 0, .22, 0, a); scatola(.56, .22, .46, C.vetro, -.04, .43, 0, a); for (const q of [-.32, .32]) for (const w of [-.25, .25]) { const r = metti(new T.Mesh(new T.CylinderGeometry(.11, .11, .07, 12), mat(0x35504d)), q, .11, w, a); r.rotation.x = Math.PI / 2; } auto.push(a); }
  }
  function rondini() {
    const tri = p => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; }, m = new T.MeshBasicMaterial({ color: C.scuro, side: T.DoubleSide });
    for (let i = 0; i < 6; i++) {
      const g = new T.Group(), corpo = new T.Mesh(new T.SphereGeometry(.09, 8, 6), m); corpo.scale.set(.9, .8, 2.6); g.add(corpo);
      g.add(new T.Mesh(tri([-.05, 0, -.15, 0, 0, -.15, -.15, 0, -.62, .05, 0, -.15, 0, 0, -.15, .15, 0, -.62]), m));
      const ali = [-1, 1].map(s => { const a = new T.Mesh(tri([0, 0, .14, 0, 0, -.1, s * .42, .02, .1, 0, 0, -.1, s * .42, .02, .1, s * .4, .02, -.08, s * .42, .02, .1, s * .4, .02, -.08, s * .98, 0, -.36]), m); g.add(a); return a; });
      g.scale.setScalar(.75 + (i % 3) * .14); scena.add(g); uccelli.push({ g, ali, r: 4.2 + i * .75, y: 4.7 + (i * 1.7) % 1.7, v: (.34 + (i % 3) * .07) * (i % 2 ? -1 : 1), f: i * 1.9 });
    }
    for (let i = 0; i < 3; i++) { const g = new T.Group(); [[0, 0, .62], [.6, -.08, .46], [-.62, -.1, .42], [.15, .24, .42]].forEach(([x, y, r]) => { const s = new T.Mesh(new T.SphereGeometry(r, 14, 10), mat(0xffffff, { emissive: 0x9fb0aa, emissiveIntensity: .35 })); s.position.set(x, y, 0); g.add(s); }); g.scale.set(1.15, .7, .8); scena.add(g); nuvole.push({ g, y: 5.3 + i * .4, z: -4 - i, f: i * 7 }); }
  }
  // Di notte, cioè con il tema scuro: stelle e luna sopra la casa
  function notte() {
    const p = []; let s = 11; const caso = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 70; i++) p.push(caso() * 24 - 12, 3.2 + caso() * 4.6, -5 - caso() * 4);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); stelle = new T.Group();
    stelle.add(new T.Points(g, new T.PointsMaterial({ color: 0xfff3d0, size: 2.2, sizeAttenuation: false, transparent: true })));
    const l = new T.Mesh(new T.SphereGeometry(.62, 24, 18), new T.MeshBasicMaterial({ color: 0xfff0c9 })); l.position.set(4.4, 5.1, -5); stelle.add(l); scena.add(stelle);
  }
  const buio = () => document.documentElement.dataset.theme === 'dark';
  function luceGiorno() { const n = buio(); sole.color.setHex(n ? 0xaecbe0 : 0xfff1d6); sole.intensity = n ? .3 : .56; cielo.intensity = n ? .4 : .64; stelle.visible = n; ombre = 2; }

  function prepara() {
    if (pronto != null) return pronto; T = window.THREE; if (!T) return false;
    try { rend = new T.WebGLRenderer({ antialias: true, alpha: true }); } catch { return pronto = false; }
    tela = rend.domElement; tela.setAttribute('role', 'img'); tela.setAttribute('aria-label', 'Modellino 3D della casa sul mare, si gira trascinando'); rend.setPixelRatio(Math.min(devicePixelRatio, 2)); rend.shadowMap.enabled = true; rend.shadowMap.type = T.PCFSoftShadowMap; rend.shadowMap.autoUpdate = false;
    scena = new T.Scene(); cam = new T.PerspectiveCamera(27, 1, 1, 80); mondo = new T.Group(); scena.add(mondo);
    cielo = new T.HemisphereLight(0xffffff, 0xb4c0ac, .64); scena.add(cielo); sole = new T.DirectionalLight(0xfff1d6, .56); sole.position.set(-7, 13, 9); sole.castShadow = true; sole.shadow.mapSize.set(1536, 1536); Object.assign(sole.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 34 }); sole.shadow.bias = -.0012; sole.shadow.normalBias = .03; scena.add(sole);
    terreno(); casa(); verde(); rondini(); notte(); luceGiorno();
    new MutationObserver(() => { luceGiorno(); avvia(); }).observe(document.documentElement, { attributeFilter: ['data-theme'] });
    let mosso = 0;
    tela.addEventListener('pointerdown', ev => { preso = ev.clientX; mosso = 0; tela.setPointerCapture(ev.pointerId); });
    tela.addEventListener('pointermove', ev => { if (preso == null) return; const d = ev.clientX - preso; preso = ev.clientX; mosso += Math.abs(d); vel = d * .006; giro += vel; avvia(); });
    const fine = () => { preso = null; }; tela.addEventListener('pointercancel', fine);
    tela.addEventListener('pointerup', ev => { fine(); if (mosso > 6) return; const r = tela.getBoundingClientRect(), rc = new T.Raycaster(); rc.setFromCamera({ x: (ev.clientX - r.left) / r.width * 2 - 1, y: 1 - (ev.clientY - r.top) / r.height * 2 }, cam); const o = rc.intersectObjects(mondo.children, true)[0]; if (o?.object.userData.stanza) etichette[o.object.userData.stanza]?.click(); });
    new ResizeObserver(misura).observe(tela); new IntersectionObserver(([x]) => { visibile = x.isIntersecting; if (visibile) avvia(); }).observe(tela);
    document.addEventListener('visibilitychange', avvia);
    return pronto = true;
  }
  function misura() {
    if (!box?.isConnected) return; const l = box.clientWidth, h = box.clientHeight; if (!l || !h) return;
    rend.setSize(l, h, false); cam.aspect = l / h; const d = Math.max(32, 38 / Math.min(cam.aspect, 1.2)); cam.position.set(0, d * .46, d * .9); cam.lookAt(0, 1.05, 0); cam.updateProjectionMatrix(); avvia();
  }
  const molla = x => { const t = Math.min(1, Math.max(0, x)) - 1; return t * t * (2.5 * t + 1.5) + 1; };
  function passo(ora) {
    attivo = false; if (!box?.isConnected) return; const t = ora / 1000, dt = Math.min(.05, t - quando); quando = t; if (!nascita) nascita = t;
    const eta = t - nascita, nasceAncora = eta < 2.6 && !calmo;
    for (const [g, d] of pezzi) g.scale.setScalar(calmo ? 1 : Math.max(.001, molla((eta - d) / .75)));
    if (preso == null) { giro += vel; vel *= .94; } mondo.rotation.y = giro + (calmo ? 0 : Math.sin(t * .22) * .16);
    for (const k in luci) { const m = luci[k], a = k === 'cucina' ? (dati.nido || dati.volo ? .75 : 0) : dati[k] ? 1 : 0; m.emissiveIntensity += (a - m.emissiveIntensity) * (calmo ? 1 : Math.min(1, dt * 3)); }
    const f = calmo ? 0 : t;
    for (const [o, tipo, k] of dondola) { if (tipo === 'vento') o.rotation.z = Math.sin(f * 1.3 + k) * .022; else if (tipo === 'barca') { o.position.y = Math.sin(f * 1.1) * .05; o.rotation.z = Math.sin(f * .9) * .06; o.position.x = 3.4 + Math.sin(f * .16) * .7; } else { o.material.opacity = .28 + .3 * Math.sin(f * .9 + k); o.position.z += Math.sin(f * .9 + k) * .0015; } }
    for (const u of uccelli) { const a = f * u.v + u.f, s = Math.sign(u.v); u.g.position.set(Math.cos(a) * u.r, u.y + Math.sin(f * .8 + u.f) * .5, Math.sin(a) * u.r * .72 - .6); u.g.rotation.set(0, Math.atan2(-Math.sin(a) * s * u.r, Math.cos(a) * s * u.r * .72), 0); u.g.rotateZ(-s * .38); const p = Math.sin(f * 9 + u.f) * (Math.sin(f * .7 + u.f) > -.2 ? .62 : .12) + .12; u.ali[0].rotation.z = -p; u.ali[1].rotation.z = p; }
    stelle.children[0].material.opacity = .72 + .28 * Math.sin(f * 1.7);
    for (const n of nuvole) { n.g.position.set((f * .16 + n.f) % 20 - 10, n.y, n.z); const b = Math.min(1, (10 - Math.abs(n.g.position.x)) / 3); n.g.scale.set(1.15 * b, .7 * b, .8 * b); }
    if (nasceAncora || ombre > 0) { rend.shadowMap.needsUpdate = true; if (!nasceAncora) ombre--; }
    rend.render(scena, cam);
    const p = [['nido', -1.85, 5.7], ['volo', 2.3, 5.45]].filter(([k]) => etichette[k]).map(([k, x, y]) => { const q = new T.Vector3(x, y, -.7).applyMatrix4(mondo.matrixWorld).project(cam); return { el: etichette[k], x: (q.x + 1) / 2 * box.clientWidth, y: (1 - q.y) / 2 * box.clientHeight }; });
    // le due targhe non si coprono mai, anche con la casa di profilo
    if (p.length === 2) { const serve = (p[0].el.offsetWidth + p[1].el.offsetWidth) / 2 + 8, d = p[1].x - p[0].x, manca = serve - Math.abs(d); if (manca > 0) { const lato = Math.max(-1, Math.min(1, d / 30)); if (Math.abs(lato) < 1) { p[0].y -= 21 * (1 - Math.abs(lato)); p[1].y += 21 * (1 - Math.abs(lato)); } p[0].x -= lato * manca / 2; p[1].x += lato * manca / 2; } }
    for (const q of p) { const m = q.el.offsetWidth / 2 + 6; q.el.style.transform = `translate(${Math.min(box.clientWidth - m, Math.max(m, q.x)).toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-50%)`; }
    if (!calmo || Math.abs(vel) > .0004 || ombre > 0) avvia();
  }
  function avvia() { if (!attivo && visibile && !document.hidden && box?.isConnected) { attivo = true; requestAnimationFrame(passo); } }
  return {
    monta(el, d) {
      if (!prepara()) return false; const cambia = JSON.stringify(d) !== JSON.stringify(dati); dati = d; box = el; el.prepend(tela);
      etichette = { nido: el.querySelector('[data-st=nido]'), volo: el.querySelector('[data-st=volo]') };
      const n = d.nido && d.volo && d.nido !== d.volo ? 2 : d.nido || d.volo ? 1 : 0; auto.forEach((a, i) => a.visible = i < n); if (cambia) ombre = 2; el.classList.add('viva'); misura(); return true;
    }
  };
})();
