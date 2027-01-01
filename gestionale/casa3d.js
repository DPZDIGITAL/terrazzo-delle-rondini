// Modellino 3D della casa: le finestre si accendono quando la stanza è occupata. Forma, misure e dintorni seguono la casa vera, dalle foto dall'alto e dal satellite.
const Casa3D = (() => {
  const calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let T, stelle, scena, cam, rend, tela, mondo, suolo, sole, cielo, pronto, box, etichette = {}, dati = {}, giro = 2.28, vel = 0, preso = null, quando = 0, nascita = 0, visibile = true, attivo = false, ombre = 0;
  const luci = {}, uccelli = [], nuvole = [], pezzi = [], auto = [], dondola = [];
  const C = { muro: 0xf3e7a2, legno: 0x8a5a3c, vetro: 0x2d5a57, luce: 0xffcf7d, base: 0xece4d2, scuro: 0x0b4f4d, bianco: 0xffffff };
  const mat = (c, o = {}) => new T.MeshLambertMaterial({ color: c, ...o });
  const liscio = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const metti = (m, x, y, z, padre = suolo, ombra = true) => { m.position.set(x, y, z); m.castShadow = ombra; m.receiveShadow = true; padre.add(m); return m; };
  const nasce = (g, dopo) => { pezzi.push([g, dopo]); g.scale.setScalar(calmo ? 1 : .001); return g; };
  const scatola = (l, h, p, c, x, y, z, padre) => metti(new T.Mesh(new T.BoxGeometry(l, h, p), typeof c === 'number' ? mat(c) : c), x, y, z, padre);

  // Tutto in metri, misurato sulla foto satellitare: x corre lungo il colmo del tetto, z verso la pergola, y=0 è il cortile. Il terrazzo guarda verso x negative.
  const R = 21.6, K = .38, tronca = (x, z) => x * x + z * z < (R - .8) ** 2;
  const TERRAZZO = [[-12.8, -11.3], [1.7, -12.7], [5.8, -12], [7, -6.7], [0, -6.7], [0, -3], [-2.6, -3], [-2.8, 1.8], [-7.8, 1.8], [-11.4, -4.8]], PIANO = 3.15;
  function alt(x, z) {
    const est = 3.5 * liscio(9, 14, x), mosso = .22 * Math.sin(x * .55 + 1) * Math.cos(z * .5) * liscio(11, 15, Math.abs(z) > 13 || x < -12 ? 16 : Math.abs(x));
    return 3 * (1 - liscio(-10.5, 3.5, z - est)) - liscio(17, 24, z) + mosso * (1 - liscio(-11.5, -13, z));
  }
  const tela2d = (l, h, f) => { const c = document.createElement('canvas'); c.width = l; c.height = h; f(c.getContext('2d'), l, h); const t = new T.CanvasTexture(c); t.anisotropy = 4; return t; };
  const ripeti = (t, x = 1, y = x) => { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(x, y); return t; };
  let caso0 = 7; const caso = () => (caso0 = caso0 * 16807 % 2147483647) / 2147483647;

  function terreno() {
    const na = 120, nr = 56, v = [], uv = [], idx = [];
    for (let i = 0; i <= nr; i++) for (let j = 0; j < na; j++) { const r = R * i / nr, a = j / na * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; v.push(x, alt(x, z), z); uv.push((x + R) / (2 * R), 1 - (z + R) / (2 * R)); }
    for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = i * na + j, b = i * na + (j + 1) % na, d = a + na, e = b + na; idx.push(a, b, d, b, e, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const pianta = tela2d(1024, 1024, (c, L) => {
      const s = L / (2 * R), p = (pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach(([x, z]) => c.lineTo((x + R) * s, (z + R) * s)); c.fill(); }, via = (pts, l, col) => { c.strokeStyle = col; c.lineWidth = l * s; c.lineJoin = 'round'; c.beginPath(); pts.forEach(([x, z]) => c.lineTo((x + R) * s, (z + R) * s)); c.stroke(); };
      c.fillStyle = '#9fb487'; c.fillRect(0, 0, L, L);
      for (let i = 0; i < 2600; i++) { c.fillStyle = ['#8fa678', '#adbf94', '#b7b88f'][i % 3]; c.globalAlpha = .35; c.beginPath(); c.arc(caso() * L, caso() * L, 2 + caso() * 9, 0, 7); c.fill(); } c.globalAlpha = 1;
      p([[-22, -22], [22, -22], [22, -18.4], [0, -18.2], [-14, -17], [-22, -14.4]], '#c3b08d');                       // vigna
      via([[-26, -10.6], [-14, -14.4], [0, -15.6], [12, -15.9], [26, -15.9]], 3.6, '#c9c6bd');                          // strada
      p([[-17.6, -12.6], [-12.6, -14], [-12.8, -10.4], [-11.4, -4.8], [-7.8, 1.8], [0, 1.8], [0, 5], [14, 5], [18, 4], [22, 4], [22, 11], [14, 13.5], [7.5, 13], [6.6, 17], [-3.2, 19], [-6.4, 14.5], [-17.6, -6]], '#d0ccc1'); // vialetto e cortile
      p([[13.5, 1.5], [17.5, 1.5], [22, 4], [22, 11], [14, 13], [12, 10]], '#cdb9a6');
      c.strokeStyle = '#bdb4a2'; c.lineWidth = 2; for (const q of [[-14, -6, -3, 13], [-9, 4, -1, 6]]) { c.beginPath(); c.moveTo((q[0] + R) * s, (q[1] + R) * s); c.lineTo((q[2] + R) * s, (q[3] + R) * s); c.stroke(); }
    });
    metti(new T.Mesh(g, new T.MeshLambertMaterial({ map: pianta })), 0, 0, 0, suolo, false);
    const b = [], bi = [], bn = 120; for (let j = 0; j <= bn; j++) { const a = j / bn * Math.PI * 2, x = Math.cos(a) * R, z = Math.sin(a) * R; b.push(x, alt(x, z), z, x, -1.3, z); if (j < bn) { const k = j * 2; bi.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
    const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(b, 3)); bg.setIndex(bi); bg.computeVertexNormals();
    metti(new T.Mesh(bg, mat(C.base, { side: T.DoubleSide })), 0, 0, 0, suolo, false);
    metti(new T.Mesh(new T.CylinderGeometry(R + .8, R + 1.2, .8, 72), mat(C.base)), 0, -1.6, 0, suolo, false);
  }
  // Molti pezzi uguali in un colpo solo: [x, y, z, scala x, y, z, rotazione y, inclinazione]
  function copie(geo, m, lista, padre = suolo, ombra = true) {
    const o = new T.InstancedMesh(geo, m, lista.length), d = new T.Object3D();
    lista.forEach(([x, y, z, sx = 1, sy = sx, sz = sx, ry = 0, rx = 0], i) => { d.position.set(x, y, z); d.rotation.set(rx, ry, 0, 'YXZ'); d.scale.set(sx, sy, sz); d.updateMatrix(); o.setMatrixAt(i, d.matrix); });
    o.castShadow = ombra; o.receiveShadow = true; o.frustumCulled = false; padre.add(o); return o;
  }
  const lungo = (pts, f) => { for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [c, d] = pts[i]; f(a, b, c, d, Math.hypot(c - a, d - b), Math.atan2(-(d - b), c - a)); } };
  // Spigolo estruso: profilo [z, y] portato lungo x, da x0 a x1
  function profilo(pts, x0, x1, m, padre) {
    const s = new T.Shape(pts.map(([z, y]) => new T.Vector2(-z, y))), g = new T.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false }); g.rotateY(Math.PI / 2);
    return metti(new T.Mesh(g, m), x0, 0, 0, padre);
  }
  // Telo o falda fra quattro angoli a b c d, con la pancia che fa il tessuto
  function telo(a, b, c, d, pancia, m, padre, n = 1) {
    const v = [], uv = [], idx = [], la = Math.hypot(...a.map((q, i) => q - b[i])), ld = Math.hypot(...a.map((q, i) => q - d[i]));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const s = j / n, t = i / n; for (let k = 0; k < 3; k++) v.push((a[k] * (1 - s) + b[k] * s) * (1 - t) + (d[k] * (1 - s) + c[k] * s) * t - (k === 1 ? pancia * 4 * t * (1 - t) : 0)); uv.push(s * la, t * ld); }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const p = i * (n + 1) + j; idx.push(p, p + n + 1, p + 1, p + 1, p + n + 1, p + n + 2); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
    return metti(new T.Mesh(g, m), 0, 0, 0, padre);
  }
  function casa() {
    const g = nasce(new T.Group(), .25), e = new T.Group(); g.position.set(6, 0, 0); e.position.set(-6, 0, 0); g.add(e); suolo.add(g);
    for (const k of ['nido', 'volo', 'cucina']) luci[k] = mat(C.vetro, { emissive: C.luce, emissiveIntensity: 0 });
    const muro = mat(C.muro), bianco = mat(C.bianco), legno = mat(C.legno), colmo = 8.4, y = z => colmo - .4 * Math.abs(z);
    const coppi = mat(0xffffff, { map: ripeti(tela2d(128, 128, (c, L) => { c.fillStyle = '#cf8a68'; c.fillRect(0, 0, L, L); for (let i = 0; i < 4; i++) { const q = c.createLinearGradient(i * 32, 0, i * 32 + 32, 0); q.addColorStop(0, '#a9644a'); q.addColorStop(.35, '#dd9c79'); q.addColorStop(1, '#b8704f'); c.fillStyle = q; c.fillRect(i * 32, 0, 32, L); } c.fillStyle = 'rgba(110,55,38,.45)'; for (let i = 0; i < 3; i++) c.fillRect(0, i * 42.7, L, 5); }), .9, .9), side: T.DoubleSide });
    const falda = (x0, x1, z0, y0, z1, y1) => { profilo([[z0, y0], [z1, y1], [z1, y1 - .22], [z0, y0 - .22]], x0, x1, bianco, e); return telo([x0, y0 + .03, z0], [x1, y0 + .03, z0], [x1, y1 + .03, z1], [x0, y1 + .03, z1], 0, coppi, e); };
    // corpo della casa: due metà sfalsate sotto lo stesso colmo
    profilo([[-6.7, 0], [-6.7, y(6.7) - .1], [0, colmo - .1], [5.4, y(5.4) - .1], [5.4, 0]], 0, 6.4, muro, e).userData.casa = true; profilo([[-5, 0], [-5, y(5) - .1], [0, colmo - .1], [7.4, y(7.4) - .1], [7.4, 0]], 6.4, 13, muro, e);
    falda(-.35, 6.6, 0, colmo, -7.2, y(7.2)); falda(6.6, 13.35, 0, colmo, -5.5, y(5.5)); falda(-.35, 6.1, 0, colmo, 5.9, y(5.9)); falda(6.1, 13.35, 0, colmo, 7.9, y(7.9));
    const c = metti(new T.Mesh(new T.CylinderGeometry(.16, .16, 13.7, 8), mat(0xc07a59)), 6.5, colmo + .05, 0, e); c.rotation.z = Math.PI / 2;
    // tettoie basse sul cortile e pensilina
    falda(-.1, 5.7, 5.4, 3.7, 8.5, 2.7); falda(5.9, 13, 7.4, 4.5, 9.9, 3.6); for (const x of [.2, 5.3]) scatola(.5, 2.6, .5, muro, x, 1.3, 8, e); profilo([[7.4, 0], [7.4, 4.3], [9.5, 3.5], [9.5, 0]], 6.2, 12.8, muro, e);
    telo([5.8, 3.4, 9.9], [12.6, 3.4, 9.9], [12.6, 2.9, 13], [5.8, 2.9, 13], 0, mat(0x93a9a8, { transparent: true, opacity: .8, side: T.DoubleSide }), e); for (const x of [5.9, 9.2, 12.5]) scatola(.1, 2.9, .1, bianco, x, 1.45, 12.9, e);
    // vano sul terrazzo con la porta
    profilo([[-6.7, 3], [-6.7, 5.1], [-9.6, 4.3], [-9.6, 3]], 5.4, 6.9, muro, e); falda(5.3, 7.1, -6.7, 5.35, -9.9, 4.5); scatola(1, 2.1, .1, legno, 3.4, PIANO + 1.05, -6.74, e);
    // pannelli solari
    const sol = mat(0xffffff, { map: tela2d(256, 192, (k, L, H) => { k.fillStyle = '#26333c'; k.fillRect(0, 0, L, H); k.strokeStyle = '#46565f'; k.lineWidth = 1; for (let i = 0; i < L; i += 10.7) { k.beginPath(); k.moveTo(i, 0); k.lineTo(i, H); k.stroke(); } for (let i = 0; i < H; i += 10.7) { k.beginPath(); k.moveTo(0, i); k.lineTo(L, i); k.stroke(); } k.strokeStyle = '#dfe6e6'; k.lineWidth = 3; for (let i = 0; i <= 4; i++) { k.beginPath(); k.moveTo(i * 64, 0); k.lineTo(i * 64, H); k.stroke(); } for (let i = 0; i <= 3; i++) { k.beginPath(); k.moveTo(0, i * 64); k.lineTo(L, i * 64); k.stroke(); } }), side: T.DoubleSide });
    const pan = telo([.3, y(.7) + .16, .7], [5.5, y(.7) + .16, .7], [5.5, y(5.1) + .16, 5.1], [.3, y(5.1) + .16, 5.1], 0, sol, e), pu = pan.geometry.attributes.uv; for (let i = 0; i < 4; i++) pu.setXY(i, i % 2, i < 2 ? 1 : 0);
    // comignoli, antenna e parabola
    for (const [x, z, h] of [[1, -6, 2], [12.4, -4.6, 2.3]]) { scatola(.75, h, .75, bianco, x, y(z) + h / 2 - .3, z, e); scatola(.95, .12, .95, bianco, x, y(z) + h - .3, z, e); scatola(.6, .25, .6, mat(0x8b8f8c), x, y(z) + h - .1, z, e); scatola(.95, .1, .95, bianco, x, y(z) + h + .08, z, e); }
    const gr = mat(0xb9c1c0); scatola(.07, 2.2, .07, gr, .3, colmo + 1.1, 0, e); scatola(.05, .05, 1.5, gr, .3, colmo + 2.1, 0, e); for (const q of [-.6, -.3, 0, .3, .6]) scatola(.7, .03, .03, gr, .3, colmo + 2.1, q, e);
    const pa = metti(new T.Mesh(new T.SphereGeometry(.55, 16, 8, 0, Math.PI * 2, 0, .9), mat(0xd9dcd8, { side: T.DoubleSide })), .25, colmo + 1, .35, e); pa.rotation.set(1.9, 0, .5);
    // finestre: persiane di legno, vetro acceso se la stanza è occupata
    const fin = (k, x, h, z, ry, l = .95, a = 1.5) => { const f = new T.Group(); f.position.set(x, h, z); f.rotation.y = ry; e.add(f); const v = scatola(l, a, .1, luci[k], 0, a / 2, 0, f); for (const s of [-1, 1]) scatola(l / 2, a + .1, .1, legno, s * (l * .75 + .04), a / 2, .05, f).userData.stanza = k; scatola(l + .2, .1, .22, bianco, 0, -.05, .05, f); v.userData.stanza = k; };
    fin('nido', 0, 4.35, -3.5, -Math.PI / 2); fin('volo', 0, 4.35, -1, -Math.PI / 2); fin('cucina', 0, .9, 3.6, -Math.PI / 2, 1.1); fin('cucina', 13, 4, 1, Math.PI / 2); fin('cucina', 13, 4, 4.5, Math.PI / 2); fin('cucina', 3, 4.1, 5.4, 0, .8, 1.1); scatola(1.1, 2.1, .1, legno, 2.8, 1.05, 5.45, e);
    for (const [x, h, z] of [[-.25, PIANO + .4, -4.9], [-.25, 2.6, 4.9]]) scatola(.4, .75, .95, bianco, x, h, z, e);
  }
  function terrazzo() {
    const g = nasce(new T.Group(), .05), bianco = mat(C.bianco); suolo.add(g);
    const s = new T.Shape(TERRAZZO.map(([x, z]) => new T.Vector2(x, -z))), q = new T.ExtrudeGeometry(s, { depth: PIANO, bevelEnabled: false }); q.rotateX(-Math.PI / 2);
    const verde = mat(0xffffff, { map: ripeti(tela2d(64, 64, c => { c.fillStyle = '#7fae92'; c.fillRect(0, 0, 64, 64); c.strokeStyle = '#739f85'; c.lineWidth = 2; c.strokeRect(0, 0, 64, 64); }), .8) });
    metti(new T.Mesh(q, [verde, mat(C.muro)]), 0, 0, 0, g); lungo([[0, -6.9], [1.6, -12.5]], (a, b, c, d, l, r) => { scatola(l, .06, .22, 0xe9e6dc, (a + c) / 2, PIANO + .02, (b + d) / 2, g).rotation.y = r; });
    // ringhiera bianca verso il cortile e il vialetto
    const aste = []; for (const giro of [[[0, -3], [-2.6, -3], [-2.8, 1.75], [-7.8, 1.75], [-11.4, -4.8]]]) lungo(giro, (a, b, c, d, l, r) => { for (const h of [.16, 1]) scatola(l + .06, .07, .07, bianco, (a + c) / 2, PIANO + h, (b + d) / 2, g, false).rotation.y = r; for (let t = 0; t <= l; t += .24) aste.push([a + (c - a) * t / l, PIANO + .55, b + (d - b) * t / l]); });
    copie(new T.BoxGeometry(.045, .9, .045), bianco, aste, g);
    // recinzione verde verso la strada
    const rete = mat(0x3f6d5e, { transparent: true, opacity: .88, side: T.DoubleSide }); lungo([[-11.5, -5], [-12.8, -11.2], [1.7, -12.6], [5.8, -11.9], [6.9, -9.9]], (a, b, c, d, l, r) => { scatola(l, 1.35, .06, rete, (a + c) / 2, PIANO + .65, (b + d) / 2, g).rotation.y = r; });
    // lettini, tavolo con le sedie, vasi
    const vivo = nasce(new T.Group(), 1); vivo.position.set(0, PIANO, 0); g.add(vivo); const acq = mat(0x4fb0a0), vaso = new T.CylinderGeometry(.32, .2, .6, 10), pianta = new T.IcosahedronGeometry(.38, 1);
    for (const z of [-4.5, -5.6]) { scatola(1.3, .08, .62, acq, -2.2, .38, z, vivo); const t = scatola(.75, .08, .62, acq, -1.28, .58, z, vivo); t.rotation.z = .6; for (const x of [-2.7, -1.6]) scatola(.06, .36, .55, bianco, x, .18, z, vivo); }
    const sedia = (x, z, r) => { const o = new T.Group(); o.position.set(x, 0, z); o.rotation.y = r; vivo.add(o); scatola(.5, .42, .5, bianco, 0, .21, 0, o); scatola(.5, .5, .08, bianco, 0, .65, -.22, o); };
    for (const [x, z] of [[1.8, -8.6], [4, -10.2]]) { scatola(1.5, .08, .95, bianco, x, .74, z, vivo); for (const a of [-.55, .55]) scatola(.08, .74, .7, bianco, x + a, .37, z, vivo); sedia(x - 1.15, z, Math.PI / 2); sedia(x + 1.15, z, -Math.PI / 2); } sedia(4, -11.1, 0);
    for (const [x, z] of [[-3.3, 1.2], [-7.5, 1.2], [-10.7, -4.8], [-3, -2.5]]) { metti(new T.Mesh(vaso, bianco), x, .3, z, vivo); metti(new T.Mesh(pianta, mat(0xa98b62)), x, .8, z, vivo); }
    for (const [x, z] of [[-6, -11], [-9.5, -10.7]]) scatola(.75, .7, .45, bianco, x, .35, z, vivo);
    // vela crema e telo ombreggiante verso il cortile
    const crema = mat(0xf0deb4, { side: T.DoubleSide }), ombra = mat(0x3c5650, { side: T.DoubleSide, transparent: true, opacity: .9 });
    telo([-7.8, 2.9, 1.9], [-3.1, 2.9, 1.9], [-5.8, 2.3, 5.6], [-5.8, 2.3, 5.6], .25, crema, g, 8); scatola(.1, 2.3, .1, bianco, -5.8, 1.15, 5.7, g);
    telo([-2.5, 2.9, -2.8], [-.05, 2.9, -2.8], [-.05, 2.8, 1.5], [-2.6, 2.8, 1.5], .5, ombra, g, 8);
    // pergola bianca e tre teli sul posto auto
    const p = nasce(new T.Group(), .8); p.position.set(1.6, 0, 15); p.rotation.y = .2; suolo.add(p); const travi = [];
    for (const z of [-1.9, 0, 1.9]) scatola(10.8, .14, .12, bianco, 0, 2.75, z, p); for (let x = -5.3; x <= 5.31; x += 1.06) travi.push([x, 2.88, 0]); copie(new T.BoxGeometry(.12, .12, 4.2), bianco, travi, p);
    for (const x of [-5.2, -1.75, 1.75, 5.2]) for (const z of [-1.85, 1.85]) scatola(.13, 2.75, .13, bianco, x, 1.37, z, p); telo([-5.4, 2.84, -2], [5.4, 2.84, -2], [5.4, 2.84, 2], [-5.4, 2.84, 2], 0, mat(0x54736a, { side: T.DoubleSide, transparent: true, opacity: .72 }), p);
    for (const x of [.1, 2, 3.9]) telo([x, 2.65, 8.5], [x + 1.6, 2.65, 8.5], [x + 1.3, 2.8, 13 - x * .15], [x - .3, 2.8, 13.2 - x * .15], .6, ombra, p.parent, 8);
  }
  function giardino() {
    const bianco = mat(C.bianco), a = alt, tronchi = [], ulivi = [], querce = [], oro = [], siepe = [], vite = [], pali = [], cespi = [];
    luci.globi = mat(0xffffff, { emissive: C.luce, emissiveIntensity: 0 });
    // lampioncini a sfera: lungo la strada, il vialetto e i pilastri del cancello
    const lampada = (x, z, h, b) => { b ??= a(x, z); scatola(.09, h, .09, bianco, x, b + h / 2, z, suolo); metti(new T.Mesh(new T.SphereGeometry(.28, 14, 10), luci.globi), x, b + h + .2, z, suolo, false); };
    for (const [x, z] of [[-9.5, -11.6], [-3.5, -12.1], [1.6, -12.4]]) lampada(x, z, 2, PIANO); for (const [x, z] of [[-14.4, 1.2], [-11.4, 6.2], [-8.3, 11.4]]) lampada(x, z, 2.1); lampada(13.8, -11.8, 1.8);
    for (const [x, z] of [[-13.4, -11.5], [-17.7, -8.9]]) { const b = a(x, z); scatola(.6, 2, .6, bianco, x, b + .9, z, suolo); metti(new T.Mesh(new T.SphereGeometry(.28, 14, 10), luci.globi), x, b + 2.15, z, suolo, false); }
    const ferro = mat(0x5a6663), ferri = []; lungo([[-13.7, -11.3], [-17.4, -9.1]], (x, z, c, d, l, r) => { const b = Math.max(a(x, z), a(c, d)); for (const h of [.25, 1.25]) scatola(l, .07, .07, ferro, (x + c) / 2, b + h, (z + d) / 2, suolo).rotation.y = r; for (let t = 0; t <= l; t += .2) ferri.push([x + (c - x) * t / l, b + .78 + .18 * Math.sin(t / l * Math.PI), z + (d - z) * t / l]); }); copie(new T.BoxGeometry(.04, 1.1, .04), ferro, ferri);
    // siepe lungo la strada, filari della vigna, prato
    for (let x = 6.8; x < 17; x += .55) { const z = -12.9 + .5 * Math.sin(x * .25); if (tronca(x, z)) siepe.push([x, a(x, z) + .55, z, .62, .72 + caso() * .12, .62, caso() * 3]); } copie(new T.IcosahedronGeometry(1, 1), mat(0x6f9a5b), siepe);
    for (const z of [-19, -20.2]) for (let x = -9; x < 9; x += .7) if (tronca(x, z)) vite.push([x, a(x, z) + .65, z, .42, .5 + caso() * .2, .3, caso() * 3]); copie(new T.IcosahedronGeometry(1, 0), mat(0x8da35f), vite); vite.forEach(([x, , z], i) => { if (!(i % 3)) pali.push([x, a(x, z) + .6, z]); }); copie(new T.BoxGeometry(.07, 1.3, .07), mat(0xa08e74), pali);
    // alberi: uliveto a ovest, bosco in basso dietro la pergola
    const pianta = (x, z, s, dove) => { if (!tronca(x, z)) return; const y = a(x, z); tronchi.push([x, y + s * .5, z, s * .16, s, s * .16]); dove.push([x, y + s * 1.35, z, s * .95, s * .8, s * .95, caso() * 3]); dove.push([x + s * .5, y + s * 1.1, z + s * .3, s * .6, s * .55, s * .6, caso() * 3]); dove.push([x - s * .5, y + s * 1.2, z - s * .25, s * .65, s * .6, s * .65, caso() * 3]); };
    for (const [x, z] of [[-19.3, -2.5], [-18.6, 2.2], [-15.8, 5.8], [-17.3, 9.6], [-13.8, 14.2], [-10.2, 15.6], [-9.6, 18.3]]) pianta(x, z, 1.5 + caso() * .5, ulivi);
    for (const [x, z] of [[-5.6, 19.8], [7.6, 18.9], [9.8, 16.2], [12.8, 15.9], [16, 13.2]]) pianta(x, z, 1.8 + caso() * .7, ulivi);
    for (const [x, z] of [[2.2, 20.2], [10.8, 18], [14.6, 14.9], [18, 10.8]]) pianta(x, z, 2.5 + caso() * .6, querce); pianta(-2.2, 20.4, 2.2, oro); pianta(18.6, 7.4, 1.7, oro);
    const foglia = new T.IcosahedronGeometry(1, 1); copie(new T.CylinderGeometry(.8, 1, 1, 6), mat(0x8c7a64), tronchi); copie(foglia, mat(0x9db39a), ulivi); copie(foglia, mat(0x6d9170), querce); copie(foglia, mat(0xd6a45c), oro);
    // il grande abete fra la casa e la strada
    const ab = nasce(new T.Group(), .9); ab.position.set(13.6, a(13.6, -9.2), -9.2); suolo.add(ab); metti(new T.Mesh(new T.CylinderGeometry(.16, .28, 3, 8), mat(0x86715c)), 0, 1.5, 0, ab); for (let i = 0; i < 5; i++) metti(new T.Mesh(new T.ConeGeometry(2.5 - i * .43, 2.3, 9), mat(i % 2 ? 0x4f7a68 : 0x45705f)), 0, 3 + i * 1.3, 0, ab); dondola.push([ab, 'vento', 1]);
    // yucca sul prato e cortiletto piastrellato
    const yu = nasce(new T.Group(), 1); yu.position.set(-13.3, a(-13.3, 7.2), 7.2); suolo.add(yu); const fo = []; for (let i = 0; i < 60; i++) fo.push([0, 1, 0, 1, 1, 1, i * 2.4, .25 + (i % 12) * .12]); const lama = new T.ConeGeometry(.11, 1.7, 4); lama.translate(0, .85, 0); copie(lama, mat(0x86a862), fo, yu); metti(new T.Mesh(new T.CylinderGeometry(.16, .22, 1.1, 7), mat(0x94806a)), 0, .55, 0, yu); dondola.push([yu, 'vento', 3]);
    const pa = a(15, -4.5); scatola(3.8, .5, 5, 0xddd9cf, 15, pa + .05, -3.6, suolo); for (const [x, z] of [[18.4, -7.5], [18.6, -2], [9, -9.5], [10.8, -7.6]]) cespi.push([x, a(x, z) + .3, z, .7, .5, .7]); copie(foglia, mat(0x86a86f), cespi);
    // un'auto per ogni gruppo in casa
    for (let i = 0; i < 2; i++) { const c = new T.Group(); c.position.set(i ? 2.9 : -1.4, 0, i ? 14.2 : 14.6); c.rotation.y = .2 + Math.PI / 2; suolo.add(c); scatola(4, .7, 1.75, i ? 0xf4f4f0 : 0x9fb4b8, 0, .65, 0, c); scatola(2.1, .6, 1.5, C.vetro, -.15, 1.25, 0, c); for (const q of [-1.25, 1.25]) for (const w of [-.85, .85]) { const r = metti(new T.Mesh(new T.CylinderGeometry(.34, .34, .2, 14), mat(0x35504d)), q, .34, w, c); r.rotation.x = Math.PI / 2; } auto.push(c); }
  }
  function rondini() {
    const tri = p => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; }, m = new T.MeshBasicMaterial({ color: C.scuro, side: T.DoubleSide });
    for (let i = 0; i < 6; i++) {
      const g = new T.Group(), corpo = new T.Mesh(new T.SphereGeometry(.09, 8, 6), m); corpo.scale.set(.9, .8, 2.6); g.add(corpo);
      g.add(new T.Mesh(tri([-.05, 0, -.15, 0, 0, -.15, -.15, 0, -.62, .05, 0, -.15, 0, 0, -.15, .15, 0, -.62]), m));
      const ali = [-1, 1].map(s => { const a = new T.Mesh(tri([0, 0, .14, 0, 0, -.1, s * .42, .02, .1, 0, 0, -.1, s * .42, .02, .1, s * .4, .02, -.08, s * .42, .02, .1, s * .4, .02, -.08, s * .98, 0, -.36]), m); g.add(a); return a; });
      g.scale.setScalar(.56 + (i % 3) * .1); scena.add(g); uccelli.push({ g, ali, r: 4.2 + i * .75, y: 4.9 + (i * 1.7) % 1.5, v: (.34 + (i % 3) * .07) * (i % 2 ? -1 : 1), f: i * 1.9 });
    }
    for (let i = 0; i < 3; i++) { const g = new T.Group(); [[0, 0, .62], [.6, -.08, .46], [-.62, -.1, .42], [.15, .24, .42]].forEach(([x, y, r]) => { const s = new T.Mesh(new T.SphereGeometry(r, 14, 10), mat(0xffffff, { emissive: 0x9fb0aa, emissiveIntensity: .35 })); s.position.set(x, y, 0); g.add(s); }); g.scale.set(1.15, .7, .8); scena.add(g); nuvole.push({ g, y: 4.5 + i * .35, z: -4 - i, f: i * 7 }); }
  }
  // Di notte, cioè con il tema scuro: stelle e luna sopra la casa
  function notte() {
    const p = []; let s = 11; const caso = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 70; i++) p.push(caso() * 24 - 12, 3.2 + caso() * 4.6, -5 - caso() * 4);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); stelle = new T.Group();
    stelle.add(new T.Points(g, new T.PointsMaterial({ color: 0xfff3d0, size: 2.2, sizeAttenuation: false, transparent: true })));
    const l = new T.Mesh(new T.SphereGeometry(.62, 24, 18), new T.MeshBasicMaterial({ color: 0xfff0c9 })); l.position.set(5, 3.9, -5); stelle.add(l); scena.add(stelle);
  }
  const buio = () => document.documentElement.dataset.theme === 'dark';
  function luceGiorno() { const n = buio(); sole.color.setHex(n ? 0xaecbe0 : 0xfff1d6); sole.intensity = n ? .3 : .56; cielo.intensity = n ? .4 : .64; stelle.visible = n; luci.globi.emissiveIntensity = n ? 1 : 0; luci.globi.color.setHex(n ? 0x332a18 : 0xffffff); ombre = 2; }

  function prepara() {
    if (pronto != null) return pronto; T = window.THREE; if (!T) return false;
    try { rend = new T.WebGLRenderer({ antialias: true, alpha: true }); } catch { return pronto = false; }
    tela = rend.domElement; tela.setAttribute('role', 'img'); tela.setAttribute('aria-label', 'Modellino 3D della casa con il terrazzo, si gira trascinando'); rend.setPixelRatio(Math.min(devicePixelRatio, 2)); rend.shadowMap.enabled = true; rend.shadowMap.type = T.PCFSoftShadowMap; rend.shadowMap.autoUpdate = false;
    scena = new T.Scene(); cam = new T.PerspectiveCamera(27, 1, 1, 80); mondo = new T.Group(); scena.add(mondo);
    cielo = new T.HemisphereLight(0xffffff, 0xb4c0ac, .64); scena.add(cielo); sole = new T.DirectionalLight(0xfff1d6, .56); sole.position.set(4, 13, 9.5); sole.castShadow = true; sole.shadow.mapSize.set(1536, 1536); Object.assign(sole.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 34 }); sole.shadow.bias = -.0012; sole.shadow.normalBias = .03; scena.add(sole);
    suolo = new T.Group(); suolo.scale.setScalar(K); suolo.position.y = -.55; mondo.add(suolo); terreno(); terrazzo(); casa(); giardino(); rondini(); notte(); luceGiorno();
    new MutationObserver(() => { luceGiorno(); avvia(); }).observe(document.documentElement, { attributeFilter: ['data-theme'] });
    let mosso = 0;
    tela.addEventListener('pointerdown', ev => { preso = ev.clientX; mosso = 0; tela.setPointerCapture(ev.pointerId); });
    tela.addEventListener('pointermove', ev => { if (preso == null) return; const d = ev.clientX - preso; preso = ev.clientX; mosso += Math.abs(d); vel = d * .006; giro += vel; avvia(); });
    const fine = () => { preso = null; }; tela.addEventListener('pointercancel', fine);
    tela.addEventListener('pointerup', ev => { fine(); if (mosso > 6) return; const r = tela.getBoundingClientRect(), rc = new T.Raycaster(); rc.setFromCamera({ x: (ev.clientX - r.left) / r.width * 2 - 1, y: 1 - (ev.clientY - r.top) / r.height * 2 }, cam); const o = rc.intersectObjects(mondo.children, true)[0]; const k = o?.object.userData.casa ? (suolo.worldToLocal(o.point).z < -2.2 ? 'nido' : 'volo') : o?.object.userData.stanza; if (k) etichette[k]?.click(); });
    new ResizeObserver(misura).observe(tela); new IntersectionObserver(([x]) => { visibile = x.isIntersecting; if (visibile) avvia(); }).observe(tela);
    document.addEventListener('visibilitychange', avvia);
    return pronto = true;
  }
  function misura() {
    if (!box?.isConnected) return; const l = box.clientWidth, h = box.clientHeight; if (!l || !h) return;
    rend.setSize(l, h, false); cam.aspect = l / h; const d = Math.max(29, 36.5 / Math.min(cam.aspect, 1.2)); cam.position.set(0, d * .6, d * .81); cam.lookAt(0, -.15, 0); cam.updateProjectionMatrix(); avvia();
  }
  const molla = x => { const t = Math.min(1, Math.max(0, x)) - 1; return t * t * (2.5 * t + 1.5) + 1; };
  function passo(ora) {
    attivo = false; if (!box?.isConnected) return; const t = ora / 1000, dt = Math.min(.05, t - quando); quando = t; if (!nascita) nascita = t;
    const eta = t - nascita, nasceAncora = eta < 2.6 && !calmo;
    for (const [g, d] of pezzi) g.scale.setScalar(calmo ? 1 : Math.max(.001, molla((eta - d) / .75)));
    if (preso == null) { giro += vel; vel *= .94; } mondo.rotation.y = giro + (calmo ? 0 : Math.sin(t * .22) * .16);
    for (const k of ['nido', 'volo', 'cucina']) { const m = luci[k], a = k === 'cucina' ? (dati.nido || dati.volo ? .75 : 0) : dati[k] ? 1 : 0; m.emissiveIntensity += (a - m.emissiveIntensity) * (calmo ? 1 : Math.min(1, dt * 3)); }
    const f = calmo ? 0 : t;
    for (const [o, , k] of dondola) o.rotation.z = Math.sin(f * 1.3 + k) * .016;
    for (const u of uccelli) { const a = f * u.v + u.f, s = Math.sign(u.v); u.g.position.set(Math.cos(a) * u.r, u.y + Math.sin(f * .8 + u.f) * .5, Math.sin(a) * u.r * .72 - .6); u.g.rotation.set(0, Math.atan2(-Math.sin(a) * s * u.r, Math.cos(a) * s * u.r * .72), 0); u.g.rotateZ(-s * .38); const p = Math.sin(f * 9 + u.f) * (Math.sin(f * .7 + u.f) > -.2 ? .62 : .12) + .12; u.ali[0].rotation.z = -p; u.ali[1].rotation.z = p; }
    stelle.children[0].material.opacity = .72 + .28 * Math.sin(f * 1.7);
    for (const n of nuvole) { n.g.position.set((f * .16 + n.f) % 20 - 10, n.y, n.z); const b = Math.min(1, (10 - Math.abs(n.g.position.x)) / 3); n.g.scale.set(1.15 * b, .7 * b, .8 * b); }
    if (nasceAncora || ombre > 0) { rend.shadowMap.needsUpdate = true; if (!nasceAncora) ombre--; }
    rend.render(scena, cam);
    const p = [['nido', -4.6], ['volo', 3]].filter(([k]) => etichette[k]).map(([k, z]) => { const q = new T.Vector3(.5, 13.5, z).applyMatrix4(suolo.matrixWorld).project(cam); return { el: etichette[k], x: (q.x + 1) / 2 * box.clientWidth, y: (1 - q.y) / 2 * box.clientHeight }; });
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
