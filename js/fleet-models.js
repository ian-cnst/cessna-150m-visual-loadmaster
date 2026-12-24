/* Airliner 3D models (Three.js), built to each aircraft's real dimensions. Units are metres. The nose is at x = 0 and the tail at
   x = length, so an x position is the same number as a fuselage arm in fleet-data.js. +Y is up, +Z is the port (left) side.
   FleetModels.build(id) returns { group, spec, props[], ctrY(x), top(x) }. */
const FleetModels = (() => {
  const T = THREE, TAU = Math.PI * 2;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  /* ------------------------------------------------------------------ dimensions */
  const SPEC = {
    b777: {
      L: 73.9, R: 3.1, hr: 1.0, n: 2.1, cy: 5.15, noseL: 10.8, tailL: 20.5, up: 3.0, tailR: 0.05, droop: 0.5,
      wing: { x: 26.0, y: 3.85, semi: 32.4, sweep: 35.5, dih: 5.5, t: 0.105, sec: [[0, 12.4], [11.4, 6.6], [30.5, 2.1], [32.4, 1.0, 64]], fair: [14.5, 2.4, 3.3] },
      htail: { x: 60.8, semi: 10.9, sweep: 37, dih: 6, t: 0.085, sec: [[0, 8.4], [10.9, 2.3]] },
      fin: { x: 56.2, h: 9.4, sweep: 42, t: 0.09, sec: [[0, 11.6], [9.4, 3.3]] },
      eng: [{ y: 10.4, z: 2.8, D: 3.45, L: 7.4, dx: -4.2 }], engCore: 0.62,
      gear: { nose: { x: 8.9, wheels: 2, r: 0.57, w: 0.3 }, main: [{ x: 40.1, y: 5.5, wheels: 6, r: 0.7, w: 0.42 }, { x: 40.1, y: -5.5, wheels: 6, r: 0.7, w: 0.42 }] },
      deck: [0.2, 0.18], doors: [0.034, 0.255, 0.5, 0.835], windows: [0.088, 0.815, 0.52]
    },
    a380: {
      L: 72.7, R: 3.57, hr: 1.17, n: 2.25, cy: 6.45, noseL: 11.5, tailL: 21.5, up: 3.4, tailR: 0.06, droop: 0.9,
      wing: { x: 27.8, y: 4.7, semi: 39.9, sweep: 33.5, dih: 5.2, t: 0.105, sec: [[0, 16.2], [14.5, 10.4], [28, 5.0], [39.0, 2.0], [39.9, 1.5, 70]], fair: [17.5, 2.7, 4.0] },
      htail: { x: 60.2, semi: 15.2, sweep: 40, dih: 5, t: 0.09, sec: [[0, 9.6], [15.2, 2.6]] },
      fin: { x: 53.5, h: 14.0, sweep: 44, t: 0.09, sec: [[0, 14.6], [14.0, 4.0]] },
      eng: [{ y: 12.0, z: 2.5, D: 3.4, L: 7.6, dx: -5.0 }, { y: 25.6, z: 3.6, D: 3.4, L: 7.6, dx: -3.8 }], engCore: 0.6,
      gear: { nose: { x: 8.9, wheels: 2, r: 0.57, w: 0.3 }, main: [{ x: 41.0, y: 6.2, wheels: 4, r: 0.7, w: 0.42 }, { x: 41.0, y: -6.2, wheels: 4, r: 0.7, w: 0.42 }, { x: 44.0, y: 2.0, wheels: 6, r: 0.7, w: 0.42 }, { x: 44.0, y: -2.0, wheels: 6, r: 0.7, w: 0.42 }] },
      deck: [0.2, 0.18], doors: [0.04, 0.17, 0.27, 0.46, 0.7, 0.84], windows: [0.085, 0.82, 0.42], upper: [0.1, 0.77]
    },
    a320: {
      L: 37.57, R: 1.975, hr: 1.0, n: 2.1, cy: 3.55, noseL: 5.4, tailL: 11.6, up: 1.95, tailR: 0.05, droop: 0.28,
      wing: { x: 11.6, y: 2.75, semi: 17.0, sweep: 27.5, dih: 5.2, t: 0.115, sec: [[0, 6.3], [5.9, 3.7], [16.0, 1.55], [16.9, 1.0, 36]], fair: [7.4, 1.4, 1.9] },
      htail: { x: 32.3, semi: 6.2, sweep: 34, dih: 5, t: 0.09, sec: [[0, 4.1], [6.2, 1.25]] },
      fin: { x: 29.4, h: 5.9, sweep: 37, t: 0.09, sec: [[0, 6.6], [5.9, 1.95]] },
      eng: [{ y: 5.75, z: 1.55, D: 2.1, L: 4.3, dx: -2.6 }], engCore: 0.66,
      gear: { nose: { x: 4.7, wheels: 2, r: 0.38, w: 0.2 }, main: [{ x: 17.35, y: 3.85, wheels: 2, r: 0.57, w: 0.3 }, { x: 17.35, y: -3.85, wheels: 2, r: 0.57, w: 0.3 }] },
      deck: [0.2, 0.18], doors: [0.045, 0.325, 0.62, 0.90], windows: [0.1, 0.86, 0.52]
    },
    atr72: {
      L: 27.17, R: 1.435, hr: 1.0, n: 2.1, cy: 2.65, noseL: 3.6, tailL: 8.8, up: 1.35, tailR: 0.05, droop: 0.12,
      wing: { x: 10.6, y: 3.55, semi: 13.5, sweep: 2.5, dih: 1.0, t: 0.15, sec: [[0, 2.65], [4.5, 2.35], [12.9, 1.45], [13.5, 1.0, 10]], fair: [4.0, 0.9, 1.4], high: true },
      htail: { x: 22.0, semi: 4.6, sweep: 7, dih: 0, t: 0.1, sec: [[0, 2.4], [4.6, 1.25]], tee: true },
      fin: { x: 19.4, h: 4.55, sweep: 33, t: 0.1, sec: [[0, 5.2], [4.55, 2.4]] },
      eng: [{ y: 4.05, z: 3.25, D: 1.05, L: 6.2, dx: -2.3, prop: true }], engCore: 1,
      gear: { nose: { x: 2.9, wheels: 2, r: 0.3, w: 0.16 }, main: [{ x: 11.9, y: 4.05, wheels: 2, r: 0.38, w: 0.2, nac: true }, { x: 11.9, y: -4.05, wheels: 2, r: 0.38, w: 0.2, nac: true }] },
      deck: [0.2, 0.18], doors: [0.07, 0.8], windows: [0.14, 0.76, 0.52]
    }
  };

  /* ------------------------------------------------------------------ fuselage */
  function ctrY(s, x) {
    let y = s.cy;
    if (x < s.noseL) { const t = 1 - x / s.noseL; y -= s.droop * t * t; }
    const u = (x - (s.L - s.tailL)) / s.tailL; if (u > 0) y += s.up * Math.pow(u, 2.1);
    return y;
  }
  function radScale(s, x) {
    if (x < s.noseL) { const t = x / s.noseL; return Math.pow(1 - Math.pow(1 - t, 2.4), 0.62); }
    const u = (x - (s.L - s.tailL)) / s.tailL; if (u > 0) return 1 - (1 - s.tailR) * Math.pow(u, 1.55);
    return 1;
  }
  function fuselageGeo(s) {
    const NX = 140, NR = 56, pos = [], uv = [], idx = [], e = 2 / s.n;
    for (let i = 0; i <= NX; i++) {
      const t = i / NX, x = s.L * (t < 0.5 ? 0.5 * Math.pow(2 * t, 1.3) : 1 - 0.5 * Math.pow(2 * (1 - t), 1.3));
      const sc = Math.max(radScale(s, x), 0.0015), cy = ctrY(s, x);
      for (let j = 0; j <= NR; j++) {
        const p = j / NR * TAU, c = Math.cos(p), sn = Math.sin(p);
        pos.push(x, cy + Math.sign(c) * Math.pow(Math.abs(c), e) * s.R * s.hr * sc, Math.sign(sn) * Math.pow(Math.abs(sn), e) * s.R * sc);
        uv.push(x / s.L, j / NR);
      }
    }
    for (let i = 0; i < NX; i++) for (let j = 0; j < NR; j++) {
      const a = i * (NR + 1) + j, b = a + NR + 1; idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }

  /* ------------------------------------------------------------------ lofted surfaces (wings, tail) */
  function foil(t, n = 22) {
    const up = [], lo = [];
    for (let i = 0; i <= n; i++) {
      const u = Math.pow(i / n, 1.6), y = 5 * t * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1015 * u ** 4);
      up.push([u, y * 0.78 + 0.0]); lo.push([u, -y * 0.92]);
    }
    return up.reverse().concat(lo.slice(1));        // trailing edge (upper) -> leading edge -> trailing edge (lower)
  }
  /* secs: [{ z (span), x (leading edge), y (height of the chord line), c (chord), t }] */
  function loft(secs, cap = true) {
    const pos = [], uv = [], idx = [], F = foil(secs[0].t), M = F.length;
    secs.forEach((q, i) => F.forEach((f, k) => { pos.push(q.x + f[0] * q.c, q.y + f[1] * q.c, q.z); uv.push(k / (M - 1), i / (secs.length - 1)); }));
    for (let i = 0; i < secs.length - 1; i++) for (let k = 0; k < M - 1; k++) { const a = i * M + k, b = a + M; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    if (cap) { const last = (secs.length - 1) * M, base = pos.length / 3, q = secs[secs.length - 1]; pos.push(q.x + 0.4 * q.c, q.y, q.z); uv.push(0.5, 1); for (let k = 0; k < M - 1; k++) idx.push(last + k, last + k + 1, base); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  /* build the sections of a swept wing from [span, chord, optional leading-edge sweep for that segment, optional height offset] */
  function planform(w, x0, y0, side) {
    const secs = []; let xle = x0, y = y0, prev = null;
    w.sec.forEach((q, i) => {
      if (prev) { const sw = (q[2] !== undefined ? q[2] : w.sweep) * Math.PI / 180, dz = q[0] - prev[0]; xle += Math.tan(sw) * dz; y += Math.tan(w.dih * Math.PI / 180) * dz; if (q[3]) y += q[3]; }
      secs.push({ z: side * q[0], x: xle, y, c: q[1], t: w.t }); prev = q;
    });
    return secs;
  }

  /* ------------------------------------------------------------------ textures */
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function tex(c, aniso) { const t = new T.CanvasTexture(c); t.anisotropy = aniso || 8; t.encoding = T.sRGBEncoding; t.flipY = false; return t; }
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const poly = (g, pts, fill) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fillStyle = fill; g.fill(); };

  const TW = 4096, TH = 1024;
  /* One fuselage side (port); the starboard copy is the same art turned half a turn, so text reads correctly from both sides. */
  function windowsRow(g, s, cyc, y, x0, x1, step, w, h, col) {
    g.fillStyle = col; const pxm = TW / s.L;
    for (let x = x0 * s.L; x < x1 * s.L; x += step) { g.beginPath(); g.ellipse(x * pxm, y, w * pxm / 2, h, 0, 0, TAU); g.fill(); }
  }
  function doorsArt(g, s, cyc, y, col) {
    const pxm = TW / s.L; g.strokeStyle = col; g.lineWidth = 3;
    (s.doors || []).forEach(d => { const x = d * s.L * pxm, w = 1.0 * pxm, h = 62; rr(g, x - w / 2, y - h * 0.55, w, h * 1.05, 10); g.stroke(); });
  }
  function cockpit(g, s, y, col) {
    const pxm = TW / s.L; g.fillStyle = col;
    const x = 0.036 * s.L * pxm; const k = s.R / 3.1;
    [[0, 0.5, 0.62, 0.2], [0.62 * 70 / 70, 0, 0, 0]].length;
    poly(g, [[x, y - 74 * k], [x + 1.2 * pxm * k, y - 74 * k], [x + 1.1 * pxm * k, y - 24 * k], [x + 0.05 * pxm * k, y - 24 * k]], col);
    poly(g, [[x + 1.32 * pxm * k, y - 74 * k], [x + 2.2 * pxm * k, y - 74 * k], [x + 2.2 * pxm * k, y - 24 * k], [x + 1.22 * pxm * k, y - 24 * k]], col);
    poly(g, [[x + 2.34 * pxm * k, y - 74 * k], [x + 3.0 * pxm * k, y - 70 * k], [x + 3.0 * pxm * k, y - 36 * k], [x + 2.34 * pxm * k, y - 26 * k]], col);
  }
  /* Port art is drawn at y = 256. Starboard: shapes are mirrored across the centre line (y -> 1024 - y) and text is turned half a turn
     about its own centre, so it reads correctly from outside on both sides. */
  function text(g, str, x, y, font, col, ls) {
    g.font = font; g.fillStyle = col; g.textBaseline = 'middle'; g.letterSpacing = ls || '0px';
    if (!g.starboard) { g.fillText(str, x, y); return; }
    const w = g.measureText(str).width; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.translate(x + w / 2, 1024 - y); g.rotate(Math.PI); g.fillText(str, -w / 2, 0); g.restore();
  }

  /* airline colours come from fleet-data.js, the same source as the 2D scene, so both views always agree */
  const COL = id => { const d = window.Fleet && Fleet.FLEET && Fleet.FLEET[id]; return Object.assign({ body: '#F4F4F2', tail: '#F4F4F2', accent: '#C8102E', gold: '#B58E3F', text: '#222222' }, d && d.colors); };
  const NAME = id => { const d = window.Fleet && Fleet.FLEET && Fleet.FLEET[id]; return d ? d.airline : id; };
  const NAMEFONT = '800 %PXpx Archivo, "Segoe UI", Arial, sans-serif';
  const bar = (g, s, y, offD, thD, col) => { const D = 2 * s.R * (TW / s.L); g.fillStyle = col; g.fillRect(0.1 * TW, y + offD * D - thD * D / 2, 0.87 * TW, thD * D); };
  const ART = {
    b777(g, s, c, side) {
      // same as the 2D scene: white body, the airline name in its text colour, a red and a gold stripe below the windows
      const y = c, k = COL('b777');
      windowsRow(g, s, c, y - 52, 0.088, 0.815, 0.51, 0.24, 15, '#1D2733');
      text(g, NAME('b777'), 0.15 * TW, y - 3, NAMEFONT.replace('%PX', 196), k.text, '-2px');
      bar(g, s, y, 0.2, 0.035, k.accent); bar(g, s, y, 0.275, 0.02, k.gold);
      doorsArt(g, s, c, y, '#9AA3AF'); cockpit(g, s, y, '#202A36');
    },
    a320(g, s, c, side) {
      const pxm = TW / s.L, y = c;
      windowsRow(g, s, c, y - 40, 0.1, 0.86, 0.5, 0.26, 12, '#27435A');
      text(g, NAME('a320'), 0.145 * TW, y - 6, NAMEFONT.replace('%PX', 184), COL('a320').text, '-2px');
      doorsArt(g, s, c, y, '#9AA3AF'); cockpit(g, s, y, '#3A5568');
      // dark-blue tail sweep: from the belly at the rear door up onto the fin
      poly(g, [[0.84 * TW, y + 95], [0.9 * TW, y - 48], [0.935 * TW, y - 190], [TW, y - 215], [TW, y + 95]], COL('a320').tail);
    },
    a380(g, s, c, side) {
      const y = c, k = COL('a380');
      windowsRow(g, s, c, y - 34, 0.085, 0.82, 0.5, 0.26, 12, '#52483A');
      windowsRow(g, s, c, y - 150, 0.12, 0.77, 0.5, 0.26, 11, '#52483A');
      text(g, NAME('a380'), 0.5 * TW, y - 46, NAMEFONT.replace('%PX', 176), k.text, '6px');
      bar(g, s, y, 0.36, 0.03, k.accent);
      doorsArt(g, s, c, y, '#B7AFA0'); cockpit(g, s, y, '#3B3428');
    },
    atr72(g, s, c, side) {
      const pxm = TW / s.L, y = c;
      // yellow lower fuselage sweeping up to the teal tail; blue "cebu pacific" title
      g.save(); g.beginPath(); g.moveTo(0, y + 20); g.bezierCurveTo(0.35 * TW, y + 48, 0.62 * TW, y + 78, 0.84 * TW, y + 6); g.lineTo(TW, y - 175); g.lineTo(TW, 1024); g.lineTo(0, 1024); g.closePath(); g.fillStyle = COL('atr72').tail; g.fill(); g.restore();
      windowsRow(g, s, c, y - 26, 0.14, 0.76, 0.52, 0.22, 12, '#27435A');
      text(g, NAME('atr72').toLowerCase(), 0.33 * TW, y - 62, NAMEFONT.replace('%PX', 176), COL('atr72').text, '-2px');
      doorsArt(g, s, c, y, '#9AA3AF'); cockpit(g, s, y, '#2A3A4A');
    }
  };
  function fuselageTexture(id, s) {
    const cv = canvas(TW, TH), g = cv.getContext('2d');
    const C = { b777: [COL(id).body, '#C9CED6'], a320: [COL(id).body, '#C3C8D0'], a380: [COL(id).body, '#CFC8B8'], atr72: [COL(id).body, COL(id).body] }[id];
    g.fillStyle = C[0]; g.fillRect(0, 0, TW, TH);
    // belly shading around the bottom (v = 0.5)
    const gr = g.createLinearGradient(0, 330, 0, 700); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.42, C[1] + '00'); gr.addColorStop(0.58, C[1]); gr.addColorStop(1, C[1]);
    if (id !== 'atr72') { g.fillStyle = gr; g.fillRect(0, 330, TW, 372); }
    // side art: port at v = 0.25 (y = 256); starboard is the same art turned half a turn, centred on v = 0.75 (y = 768)
    g.starboard = false; g.save(); ART[id](g, s, 256, 1); g.restore();
    g.starboard = true; g.save(); g.setTransform(1, 0, 0, -1, 0, 1024); ART[id](g, s, 256, -1); g.restore(); g.starboard = false;
    // panel lines (hairlines, every 3.4 m) and a subtle top shadow
    g.strokeStyle = 'rgba(80,90,105,.16)'; g.lineWidth = 2; const pxm = TW / s.L; for (let x = 4; x < s.L; x += 3.4) { g.beginPath(); g.moveTo(x * pxm, 0); g.lineTo(x * pxm, TH); g.stroke(); }
    return tex(cv, 16);
  }

  /* fin art: u runs from the leading edge to the trailing edge, v from the root to the tip */
  function finTexture(id) {
    const W = 512, H = 512, cv = canvas(W, H), g = cv.getContext('2d'), k = COL(id);
    g.fillStyle = k.tail; g.fillRect(0, 0, W, H);
    return tex(cv, 8);
  }
  /* faint control-surface lines on a wing (u chordwise, v spanwise) */
  function wingTexture(light) {
    const cv = canvas(512, 512), g = cv.getContext('2d'); g.fillStyle = light; g.fillRect(0, 0, 512, 512);
    const seg = (u0, v0, u1, v1) => { g.beginPath(); g.moveTo(u0 * 512, v0 * 512); g.lineTo(u1 * 512, v1 * 512); g.stroke(); };
    // u runs trailing edge (top) -> leading edge -> trailing edge (bottom): draw every line on both surfaces
    [false, true].forEach(low => {
      const U = u => low ? 1 - u : u;
      g.strokeStyle = 'rgba(55,65,80,.5)'; g.lineWidth = 2;
      seg(U(0.09), 0.04, U(0.09), 0.96); seg(U(0.27), 0.05, U(0.27), 0.54); seg(U(0.27), 0.6, U(0.27), 0.93);   // trailing-edge hinge, flap, aileron
      seg(U(0.455), 0.04, U(0.455), 0.96);                                                                   // slat line
      g.strokeStyle = 'rgba(55,65,80,.3)'; g.lineWidth = 1.4;
      for (let v = 0.06; v < 0.96; v += 0.085) seg(U(0.0), v, U(0.27), v);
      for (let v = 0.06; v < 0.96; v += 0.07) seg(U(0.455), v, U(0.5), v);
      g.fillStyle = 'rgba(40,50,62,.14)'; g.fillRect(U(0.27) * 512 - (low ? 0 : 0), 0.55 * 512, 0, 0);
    });
    return tex(cv, 8);
  }

  /* ------------------------------------------------------------------ engines, gear, props */
  const M = {};
  function mats(id, s) {
    if (M[id]) return M[id];
    const body = new T.MeshStandardMaterial({ map: fuselageTexture(id, s), roughness: 0.34, metalness: 0.06, side: T.DoubleSide, transparent: true, depthWrite: false });
    ghostSkin(body, s, COL(id).body);
    const wl = { b777: '#EEF0F2', a320: '#EDEFF2', a380: '#EBE6DA', atr72: '#F1F2F0' }[id];
    const wing = new T.MeshStandardMaterial({ map: wingTexture(wl), roughness: 0.45, metalness: 0.05, side: T.DoubleSide });
    const fin = new T.MeshStandardMaterial({ map: finTexture(id), roughness: 0.38, metalness: 0.04, side: T.DoubleSide });
    const plain = id === 'a380' ? '#EFEBE0' : '#F3F4F6';
    return M[id] = {
      body, wing, fin,
      stab: new T.MeshStandardMaterial({ color: plain, roughness: 0.42, side: T.DoubleSide }),
      nac: new T.MeshStandardMaterial({ color: id === 'atr72' ? '#F5F6F4' : '#F2F3F5', roughness: 0.3, metalness: 0.12, side: T.DoubleSide }),
      dark: new T.MeshStandardMaterial({ color: '#1B2027', roughness: 0.7, metalness: 0.2, side: T.DoubleSide }),
      metal: new T.MeshStandardMaterial({ color: '#8E97A3', roughness: 0.35, metalness: 0.75 }),
      chrome: new T.MeshStandardMaterial({ color: '#C7CDD6', roughness: 0.25, metalness: 0.85 }),
      tyre: new T.MeshStandardMaterial({ color: '#16191D', roughness: 0.9 }),
      hub: new T.MeshStandardMaterial({ color: '#B9C0C9', roughness: 0.4, metalness: 0.6 }),
      fair: new T.MeshStandardMaterial({ color: id === 'a380' ? '#CFC9BB' : '#D3D7DD', roughness: 0.5 }),
      glass: new T.MeshStandardMaterial({ color: '#10161E', roughness: 0.12, metalness: 0.5 })
    };
  }
  /* The fuselage skin between the flight deck and the aft holds is part see-through, so the cabin structure shows inside the aircraft with correct
     depth while the aircraft body (plain panels, livery, rim) stays readable. The nose and tail cone stay solid. The livery (name, stripes, windows,
     doors) is held at a medium density so it never hides the payload, which is drawn on top by the 3D view like the Cessna's. */
  function ghostSkin(mat, s, bodyHex) {
    const L = s.L, u = { uGhost: { value: new T.Vector4(0.03 * L, 0.062 * L, 0.835 * L, 0.915 * L) }, uAlpha: { value: 0.2 }, uBody: { value: new T.Color(bodyHex).convertSRGBToLinear() } };
    mat.userData.ghost = u;
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'varying float vGx;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGx = position.x;');
      sh.fragmentShader = 'varying float vGx; uniform vec4 uGhost; uniform float uAlpha; uniform vec3 uBody;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', '#include <map_fragment>\n float paintMk = length(diffuseColor.rgb - uBody); if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.80, 0.83, 0.88);')
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
          float gz = smoothstep(uGhost.x, uGhost.y, vGx) * (1.0 - smoothstep(uGhost.z, uGhost.w, vGx));
          float fr = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.2);
          float ga = gl_FrontFacing ? clamp(uAlpha + fr * 0.4, 0.0, 1.0) : 0.3;
          if (gl_FrontFacing) ga = max(ga, smoothstep(0.03, 0.2, paintMk) * 0.62);
          gl_FragColor.a = mix(1.0, ga, gz);`);
    };
    mat.customProgramCacheKey = () => 'ghostSkin2';
  }
  function nacelle(e, m, atr) {
    const g = new T.Group(), D = e.D, L = e.L, r = D / 2;
    if (atr) {
      // slim turboprop nacelle: intake chin below the spinner, long tapering cowl, exhaust stack
      const pts = []; const prof = [[0, 0.0], [0.04, 0.4], [0.12, 0.7], [0.3, 0.92], [0.55, 1.0], [0.78, 0.82], [0.93, 0.5], [1, 0.26]];
      prof.forEach(p => pts.push(new T.Vector2(p[1] * r * 0.92, p[0] * L)));
      const geo = new T.LatheGeometry(pts, 32); geo.rotateZ(-Math.PI / 2); const mesh = new T.Mesh(geo, m.nac); mesh.scale.set(1, 1.12, 1); g.add(mesh);
      const sp = new T.Mesh(new T.SphereGeometry(r * 0.3, 20, 14, 0, TAU, 0, Math.PI / 2), m.chrome); sp.rotation.z = Math.PI / 2; sp.position.x = -0.16; sp.scale.set(1.3, 1, 1); g.add(sp);
      const chin = new T.Mesh(new T.BoxGeometry(L * 0.3, r * 0.5, r * 1.05), m.nac); chin.position.set(L * 0.17, -r * 0.75, 0); g.add(chin);
      return g;
    }
    // turbofan: inlet lip, fan face, bulging cowl, tapering aft cowl, then the core nozzle and plug
    const prof = [[0, 0.84], [0.025, 0.94], [0.2, 1.0], [0.46, 0.97], [0.62, 0.8], [0.78, 0.6], [0.9, 0.5], [1, 0.46]];
    const out = prof.map(p => new T.Vector2(p[1] * r, p[0] * L));
    const geo = new T.LatheGeometry(out, 44); geo.rotateZ(-Math.PI / 2);
    g.add(new T.Mesh(geo, m.nac));
    // inner intake wall, fan disc and spinner
    const inner = new T.Mesh(new T.CylinderGeometry(r * 0.83, r * 0.78, L * 0.2, 40, 1, true), m.dark); inner.rotation.z = Math.PI / 2; inner.position.x = L * 0.1; g.add(inner);
    const fan = new T.Mesh(new T.CircleGeometry(r * 0.8, 40), m.dark); fan.rotation.y = -Math.PI / 2; fan.position.x = L * 0.2; g.add(fan);
    for (let k = 0; k < 18; k++) { const b = new T.Mesh(new T.BoxGeometry(0.03, r * 0.62, r * 0.12), m.metal); b.position.x = L * 0.205; b.rotation.x = k / 18 * TAU; b.translateY(r * 0.42); b.rotateZ(0.0); g.add(b); }
    const cone = new T.Mesh(new T.ConeGeometry(r * 0.2, r * 0.45, 24), m.chrome); cone.rotation.z = Math.PI / 2; cone.position.x = L * 0.2 - r * 0.2; g.add(cone);
    const nozzle = new T.Mesh(new T.CylinderGeometry(r * e.core * 0.62, r * e.core * 0.5, L * 0.3, 32, 1, true), m.metal); nozzle.rotation.z = Math.PI / 2; nozzle.position.x = L * 0.98; g.add(nozzle);
    const plug = new T.Mesh(new T.ConeGeometry(r * 0.3, L * 0.26, 24), m.metal); plug.rotation.z = -Math.PI / 2; plug.position.x = L * 1.04; g.add(plug);
    return g;
  }
  function wheelSet(n, r, w, m) {
    const g = new T.Group();
    for (let i = 0; i < n; i++) {
      const t = new T.Mesh(new T.CylinderGeometry(r, r, w, 32), m.tyre); t.rotation.x = Math.PI / 2;
      const h = new T.Mesh(new T.CylinderGeometry(r * 0.55, r * 0.55, w * 1.04, 24), m.hub); h.rotation.x = Math.PI / 2; t.add(h); g.add(t); g.userData.wheels = (g.userData.wheels || []); g.userData.wheels.push(t);
    }
    return g;
  }
  function strut(a, b, r, mat) {
    const d = new T.Vector3().subVectors(b, a), len = d.length(), m = new T.Mesh(new T.CylinderGeometry(r, r, len, 14), mat);
    m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); return m;
  }
  function mainGear(spec, belly, m) {
    const g = new T.Group(), n = spec.wheels, r = spec.r, w = spec.w;
    const axle = r, top = belly;
    // oleo, bogie beam and wheels in rows of two (or one for 4-wheel / 6-wheel bogies)
    g.add(strut(new T.Vector3(0, top, 0), new T.Vector3(0, axle + 0.55, 0), 0.13 * (r / 0.7), m.chrome));
    g.add(strut(new T.Vector3(0, top - 0.2, 0.0), new T.Vector3(0, axle + 0.9, 0.0), 0.2 * (r / 0.7), m.metal));
    const rows = n >= 4 ? n / 2 : 1, wl = rows * 2 * r * 1.12, pairsZ = n === 2 ? 1 : 2;
    const beam = new T.Mesh(new T.BoxGeometry(rows === 1 ? 0.24 : rows * 2 * r * 1.05, 0.2 * (r / 0.7), 0.26 * (r / 0.7)), m.metal); beam.position.set(0, axle + 0.38, 0); g.add(beam);
    const pivot = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.9, 12), m.chrome); pivot.rotation.x = Math.PI / 2; pivot.position.set(0, axle + 0.4, 0); g.add(pivot);
    const gap = w * 1.25;
    for (let i = 0; i < rows; i++) for (let k = 0; k < (n === 2 ? 2 : 2); k++) {
      const x = rows === 1 ? 0 : (i - (rows - 1) / 2) * 2 * r * 1.12, z = (k - 0.5) * (w + gap * 0.45);
      const t = new T.Mesh(new T.CylinderGeometry(r, r, w, 36), m.tyre); t.rotation.x = Math.PI / 2; t.position.set(x, axle, z); g.add(t);
      const h = new T.Mesh(new T.CylinderGeometry(r * 0.58, r * 0.58, w * 1.06, 26), m.hub); h.rotation.x = Math.PI / 2; h.position.set(x, axle, z); g.add(h);
      const cap = new T.Mesh(new T.CylinderGeometry(r * 0.25, r * 0.25, w * 1.12, 16), m.metal); cap.rotation.x = Math.PI / 2; cap.position.set(x, axle, z); g.add(cap);
    }
    // the axle runs through each wheel pair
    for (let i = 0; i < rows; i++) { const x = rows === 1 ? 0 : (i - (rows - 1) / 2) * 2 * r * 1.12; const ax = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, w * 2.6, 10), m.metal); ax.rotation.x = Math.PI / 2; ax.position.set(x, axle, 0); g.add(ax); }
    return g;
  }
  function noseGear(spec, belly, m) {
    const g = new T.Group(), r = spec.r, w = spec.w;
    g.add(strut(new T.Vector3(0, belly, 0), new T.Vector3(0, r + 0.25, 0), 0.07 * (r / 0.5 + 0.4), m.chrome));
    g.add(strut(new T.Vector3(0, belly - 0.1, 0), new T.Vector3(0, r + 0.9, 0), 0.11 * (r / 0.5 + 0.4), m.metal));
    for (let k = 0; k < 2; k++) {
      const z = (k - 0.5) * (w * 1.5), t = new T.Mesh(new T.CylinderGeometry(r, r, w, 30), m.tyre); t.rotation.x = Math.PI / 2; t.position.set(0, r, z); g.add(t);
      const h = new T.Mesh(new T.CylinderGeometry(r * 0.55, r * 0.55, w * 1.06, 22), m.hub); h.rotation.x = Math.PI / 2; h.position.set(0, r, z); g.add(h);
    }
    const ax = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, w * 3.3, 8), m.metal); ax.rotation.x = Math.PI / 2; ax.position.set(0, r, 0); g.add(ax);
    // taxi light and a small door
    const door = new T.Mesh(new T.BoxGeometry(r * 1.6, 0.04, r * 1.2), m.fair); door.position.set(-r * 0.9, belly - 0.02, 0); g.add(door);
    return g;
  }
  function propeller(e, m) {
    const g = new T.Group(), blades = 6, R = e.propR || 1.97, hub = new T.Mesh(new T.SphereGeometry(0.2, 20, 14, 0, TAU, 0, Math.PI / 2), m.chrome);
    hub.rotation.z = Math.PI / 2; hub.scale.set(1.9, 1.15, 1.15); g.add(hub);
    const disc = new T.Group();
    for (let k = 0; k < blades; k++) {
      const sh = new T.Shape(); sh.moveTo(0, -0.08); sh.bezierCurveTo(0.3 * R, -0.24, 0.65 * R, -0.3, R, -0.11); sh.lineTo(R, 0.05); sh.bezierCurveTo(0.7 * R, 0.14, 0.3 * R, 0.14, 0, 0.09); sh.closePath();
      const bl = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.025, bevelEnabled: false }), m.dark); bl.rotation.set(0, Math.PI / 2, 0); bl.rotation.order = 'XYZ';
      const piv = new T.Group(); piv.rotation.x = k / blades * TAU; bl.rotation.x = Math.PI / 2; bl.rotation.z = 0.35; bl.rotation.y = 0; bl.position.set(0, 0, 0);
      const arm = new T.Group(); arm.add(bl); bl.rotation.set(0, 0, 0); arm.rotation.set(0, 0, Math.PI / 2); bl.rotation.set(Math.PI / 2 + 0.32, 0, 0); piv.add(arm); disc.add(piv);
      const tip = new T.Mesh(new T.BoxGeometry(0.03, 0.24, 0.08), m.fair); tip.position.set(0, R - 0.1, 0); const tg = new T.Group(); tg.rotation.x = k / blades * TAU; tg.add(tip); disc.add(tg);
    }
    g.add(disc); g.userData.spin = disc; return g;
  }

  /* ------------------------------------------------------------------ assemble */
  function build(id) {
    const s = SPEC[id], m = mats(id, s), grp = new T.Group(), props = [];
    const fus = new T.Mesh(fuselageGeo(s), m.body); fus.castShadow = true; grp.add(fus);
    const top = x => ctrY(s, x) + s.R * s.hr * radScale(s, x), bot = x => ctrY(s, x) - s.R * s.hr * radScale(s, x);

    // radome tip and tail cone cap
    const nose = new T.Mesh(new T.SphereGeometry(s.R * 0.09, 14, 10), m.dark); nose.position.set(0.03, ctrY(s, 0) + 0.02, 0); grp.add(nose);
    const apu = new T.Mesh(new T.ConeGeometry(s.R * 0.14, s.R * 0.55, 18), m.metal); apu.rotation.z = -Math.PI / 2; apu.position.set(s.L + s.R * 0.2, ctrY(s, s.L), 0); grp.add(apu);

    // wings
    const w = s.wing;
    [1, -1].forEach(sd => {
      const secs = planform(w, w.x, w.y + (w.high ? 0 : 0), sd), wm = new T.Mesh(loft(secs), m.wing); wm.castShadow = true; grp.add(wm);
      // leading edge slat line and wingtip lights
      const tip = secs[secs.length - 1], lg = new T.Mesh(new T.SphereGeometry(0.1, 8, 6), new T.MeshBasicMaterial({ color: sd > 0 ? 0xff2a2a : 0x22dd55 })); lg.position.set(tip.x + tip.c * 0.3, tip.y + 0.05, tip.z); grp.add(lg);
      // flap-track fairings under the trailing edge
      for (let k = 1; k < secs.length - 2; k++) { const q = secs[k], f = new T.Mesh(new T.SphereGeometry(0.2, 10, 8), m.fair); f.scale.set(q.c * 0.5 / 0.2 * 0.5, 0.5, 0.9); f.position.set(q.x + q.c * 0.78, q.y - w.t * q.c * 0.5, q.z + sd * 0.8); grp.add(f); }
      // winglet / tip device
      if (id === 'a320') {
        const t = secs[secs.length - 1], W2 = [{ z: t.z, x: t.x + 0.02, y: t.y, c: 1.05, t: 0.1 }, { z: t.z + sd * 0.16, x: t.x + 0.55, y: t.y + 1.2, c: 0.8, t: 0.09 }, { z: t.z + sd * 0.3, x: t.x + 1.25, y: t.y + 2.15, c: 0.42, t: 0.08 }];
        const sk = new T.Mesh(loft(W2), m.stab); grp.add(sk);
      }
      if (id === 'a380') {
        const t = secs[secs.length - 1], W2 = [{ z: t.z, x: t.x, y: t.y, c: t.c, t: 0.08 }, { z: t.z + sd * 0.1, x: t.x + 0.7, y: t.y + 2.1, c: t.c * 0.55, t: 0.07 }, { z: t.z + sd * 0.15, x: t.x + 1.5, y: t.y + 3.3, c: t.c * 0.3, t: 0.06 }];
        grp.add(new T.Mesh(loft(W2), m.stab));
      }
    });
    // belly fairing at the wing root
    const f = w.fair, fair = new T.Mesh(new T.SphereGeometry(1, 28, 18), m.fair); fair.scale.set(f[0] / 2, f[1], f[2]); fair.position.set(w.x + f[0] * 0.5, w.y - 0.35 * f[1] - (w.high ? -0.2 : 0.1), 0); if (!w.high) grp.add(fair);
    if (w.high) { const hf = new T.Mesh(new T.SphereGeometry(1, 28, 14), m.body); hf.scale.set(2.5, 0.48, 1.45); hf.position.set(w.x + 1.9, s.cy + s.R * 0.88, 0); grp.add(hf); }

    // horizontal tail and fin
    const h = s.htail, hx = h.x, hy = h.tee ? top(s.fin.x + 4.2) + s.fin.h - 0.6 : ctrY(s, hx + 3) + 0.1;
    [1, -1].forEach(sd => { const secs = planform(h, hx, hy, sd), mm = new T.Mesh(loft(secs), m.stab); mm.castShadow = true; grp.add(mm); });
    if (h.tee) { /* centre box joining the two halves on top of the fin */ const bx = new T.Mesh(new T.BoxGeometry(h.sec[0][1] * 0.7, 0.28, 0.9), m.stab); bx.position.set(hx + h.sec[0][1] * 0.35, hy, 0); grp.add(bx); }
    const fn = s.fin, fy0 = top(fn.x + 3) - 0.55, fsecs = [];
    let xle = fn.x; fn.sec.forEach((q, i) => { if (i) xle += Math.tan(fn.sweep * Math.PI / 180) * (q[0] - fn.sec[i - 1][0]); fsecs.push({ z: q[0], x: xle, y: 0, c: q[1], t: fn.t }); });
    const fg = loft(fsecs); fg.applyMatrix4(new T.Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1));
    // flip texture coordinates so v runs root -> tip along +Y and u leading -> trailing edge
    const fin = new T.Mesh(fg, m.fin); fin.position.y = fy0; fin.castShadow = true; grp.add(fin);
    // dorsal fillet + tail light
    const tl = new T.Mesh(new T.SphereGeometry(0.1, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff })); tl.position.set(s.L + 0.1, ctrY(s, s.L), 0); grp.add(tl);

    // engines
    s.eng.forEach((e, ei) => [1, -1].forEach(sd => {
      const wsec = planform(w, w.x, w.y, sd), yy = e.y; let le = w.x, yv = w.y, pv = null;
      for (let k = 1; k < w.sec.length; k++) { const a = w.sec[k - 1], b = w.sec[k]; if (yy <= b[0] + 1e-6) { const t = (yy - a[0]) / (b[0] - a[0]), sw = (b[2] !== undefined ? b[2] : w.sweep) * Math.PI / 180; le = wsec[k - 1].x + Math.tan(sw) * (yy - a[0]); yv = wsec[k - 1].y + Math.tan(w.dih * Math.PI / 180) * (yy - a[0]); break; } }
      const ng = nacelle(Object.assign({ core: s.engCore }, e), m, e.prop); ng.position.set(le + e.dx, e.z, sd * yy); grp.add(ng);
      ng.traverse(o => { if (o.isMesh) o.castShadow = true; });
      // pylon from the nacelle up to the wing
      const py = new T.Mesh(new T.BoxGeometry(e.L * 0.66, Math.max(0.2, yv - w.t * 0.5 * 4 - (e.z + e.D * 0.42)) + 0.35, 0.22), m.nac);
      const topN = e.z + e.D * 0.46, hgt = Math.max(0.3, yv - 0.05 - topN); py.geometry = new T.BoxGeometry(e.L * 0.62, hgt, 0.22); py.position.set(le + e.dx + e.L * 0.5, topN + hgt / 2, sd * yy); if (!e.prop) grp.add(py);
      if (e.prop) {
        const pr = propeller(Object.assign({ propR: 1.97 }, e), m); pr.position.set(le + e.dx - 0.35, e.z, sd * yy); grp.add(pr); props.push(pr.userData.spin);
        // wing-mounted nacelle joins the wing from below
        const jn = new T.Mesh(new T.SphereGeometry(1, 24, 16), m.nac); jn.scale.set(e.L * 0.36, 0.5, 0.46); jn.position.set(le + e.dx + e.L * 0.54, e.z + 0.32, sd * yy); grp.add(jn);
        const gb = new T.Mesh(new T.SphereGeometry(1, 24, 16), m.nac); gb.scale.set(1.55, 0.72, 0.62); gb.position.set(le + e.dx + e.L * 0.76, e.z - 0.34, sd * yy); grp.add(gb);
      }
    }));

    // landing gear (down, on the ground)
    const gr = s.gear, bellyAt = x => bot(x) + 0.12;
    const ng = noseGear(gr.nose, bellyAt(gr.nose.x), m); ng.position.x = gr.nose.x; grp.add(ng);
    gr.main.forEach(q => { const mg = mainGear(q, q.nac ? 3.05 : bellyAt(q.x) + (id === 'b777' || id === 'a380' ? 0.35 : 0.2), m); mg.position.set(q.x, 0, q.y); grp.add(mg); });

    grp.traverse(o => { if (o.isMesh && o.material && o.material.map) o.material.map.needsUpdate = true; });
    return { group: grp, spec: s, props, ctrY: x => ctrY(s, x), top, bot, noseGear: ng };
  }
  /* wing leading-edge x, chord-line height and chord at a span station (0 = root), for the fuel tanks in the 3D load view */
  function wingAt(id, z) {
    const w = SPEC[id].wing, q = planform(w, w.x, w.y, 1);
    for (let i = 1; i < q.length; i++) if (z <= q[i].z + 1e-6) { const t = clamp((z - q[i - 1].z) / (q[i].z - q[i - 1].z), 0, 1), f = k => q[i - 1][k] + (q[i][k] - q[i - 1][k]) * t; return { x: f('x'), y: f('y'), c: f('c'), t: w.t }; }
    const l = q[q.length - 1]; return { x: l.x, y: l.y, c: l.c, t: w.t };
  }
  return { build, SPEC, wingAt, ctrY, radScale };
})();