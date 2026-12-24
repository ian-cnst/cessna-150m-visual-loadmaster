/* Shared 3D backdrop for the Cessna and airliner inspection views: the same world as the 2D takeoff scene (time-of-day sky, hills,
   city skyline, terminal with jet bridges, control tower, grass). Env3D.build(THREE, { tod, k, rw }) returns
   { group, bg, fog, hemi, sun, fill }. `k` is world units per metre (Cessna view 1 unit = 20 in, so k = 1.97; airliners are in metres, k = 1).
   The runway is at y = 0, along X, centred on z = 0 (rw = its half width in world units); everything else is laid out around it. */
const Env3D = (() => {
  const HUES = {
    day: { hemi: [0xDDEBFA, 0x9AA88C, 1.05], sun: [0xFFF6E0, 1.05, [-30, 60, 40]], fill: [0xBAD8FF, 0.3], fog: 0xDCEBF5, win: 0x7EA3C0, lit: false },
    afternoon: { hemi: [0xFFD9B8, 0x8B7A6B, 0.95], sun: [0xFFC48A, 1.0, [-90, 26, 45]], fill: [0xFFAA7A, 0.22], fog: 0xF4D3AE, win: 0xB7704E, lit: false },
    night: { hemi: [0x5A6CA8, 0x1A2238, 0.62], sun: [0x9FB4FF, 0.42, [-40, 60, 40]], fill: [0x6B7FD0, 0.18], fog: 0x1A2750, win: 0xF7D774, lit: true }
  };
  const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  function gradTex(T, stops, h = 256) {
    const c = document.createElement('canvas'); c.width = 8; c.height = h; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, h);
    stops.forEach((s, i) => gr.addColorStop(i / (stops.length - 1), s)); g.fillStyle = gr; g.fillRect(0, 0, 8, h);
    const t = new T.CanvasTexture(c); if (T.sRGBEncoding) t.encoding = T.sRGBEncoding; return t;
  }
  /* facade: grid of windows; night lights a random share of them */
  function facade(T, base, win, lit, seed, cols = 6, rows = 14) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'), r = mulberry(seed);
    g.fillStyle = base; g.fillRect(0, 0, 128, 256);
    const cw = 128 / cols, ch = 256 / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const on = lit ? r() < 0.55 : true; g.fillStyle = lit ? (on ? win : 'rgba(10,16,40,.8)') : win; g.globalAlpha = lit ? 1 : 0.55 + r() * 0.3;
      g.fillRect(i * cw + cw * 0.2, j * ch + ch * 0.22, cw * 0.6, ch * 0.5);
    }
    g.globalAlpha = 1; const t = new T.CanvasTexture(c); if (T.sRGBEncoding) t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
  }
  function cloudTex(T, col) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d'); g.fillStyle = col;
    [[70, 58, 40], [110, 44, 46], [150, 52, 42], [190, 60, 32], [40, 66, 26], [130, 66, 40]].forEach(b => { const rg = g.createRadialGradient(b[0], b[1], 2, b[0], b[1], b[2]); rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.beginPath(); g.arc(b[0], b[1], b[2], 0, 6.3); g.fill(); });
    const t = new T.CanvasTexture(c); if (T.sRGBEncoding) t.encoding = T.sRGBEncoding; return t;
  }

  function build(T, o) {
    const tk = o.tod in HUES ? o.tod : 'day', H = HUES[tk], TD = (window.FleetScene && FleetScene.TOD[tk]) || null, k = o.k || 1, night = H.lit;
    const rnd = mulberry(7), grp = new T.Group();
    const col = (a, d) => (TD && TD[a]) || d;
    const M = (c, x) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.95, metalness: 0 }, x || {}));
    const B = c => new T.MeshBasicMaterial({ color: c });
    const RW = (o.rw || 15 * k) + 1 * k;                  // runway half width in world units (the aircraft sits in the middle)

    // ground: grass everywhere, concrete apron on the terminal side
    const turf = new T.Mesh(new T.PlaneGeometry(3000 * k, 3000 * k), M(col('grass', '#6E9A5B'))); turf.rotation.x = -Math.PI / 2; turf.position.y = -0.03 * k; turf.receiveShadow = true; grp.add(turf);
    const strip = new T.Mesh(new T.PlaneGeometry(3000 * k, 60 * k), M(col('grass2', '#7AA865'))); strip.rotation.x = -Math.PI / 2; strip.position.set(0, -0.02 * k, 0); strip.receiveShadow = true; grp.add(strip);
    const apron = new T.Mesh(new T.PlaneGeometry(520 * k, 200 * k), M(col('apron', '#9AA3B0'), { roughness: 0.9 })); apron.rotation.x = -Math.PI / 2; apron.position.set(30 * k, -0.01 * k, -(RW + 190 * k)); apron.receiveShadow = true; grp.add(apron);
    const taxi = new T.Mesh(new T.PlaneGeometry(520 * k, 1.1 * k), B(0xF2C230)); taxi.rotation.x = -Math.PI / 2; taxi.position.set(30 * k, 0.004 * k, -(RW + 40 * k)); grp.add(taxi);

    // terminal along the apron, jet bridges, tower
    const tz = -(RW + 330 * k), tw = 240 * k, th = 15 * k, td = 44 * k;
    const termMat = [M(col('term2', '#B7C0CC')), M(col('term2', '#B7C0CC')), M(col('roof', '#8C97A8')), M(col('term', '#D3D9E1')), M(col('term', '#D3D9E1')), M(col('term', '#D3D9E1'))];
    const term = new T.Mesh(new T.BoxGeometry(tw, th, td), termMat); term.position.set(30 * k, th / 2, tz); term.castShadow = true; term.receiveShadow = true; grp.add(term);
    const glassTex = facade(T, night ? '#16213C' : '#46618A', night ? '#F7D774' : '#9CC6EE', night, 11, 40, 4); glassTex.wrapS = glassTex.wrapT = T.RepeatWrapping;
    const glass = new T.Mesh(new T.PlaneGeometry(tw * 0.98, th * 0.62), new T.MeshBasicMaterial({ map: glassTex })); glass.position.set(30 * k, th * 0.5, tz + td / 2 + 0.05 * k); grp.add(glass);
    const rim = new T.Mesh(new T.BoxGeometry(tw * 1.02, 1.4 * k, td * 1.04), M(col('roof', '#8C97A8'))); rim.position.set(30 * k, th + 0.2 * k, tz); grp.add(rim);
    for (let i = 0; i < 7; i++) {                                                   // jet bridges
      const x = (-100 + i * 43) * k, br = new T.Mesh(new T.BoxGeometry(3 * k, 3 * k, 52 * k), M(0xC9CED6, { roughness: 0.6 })); br.position.set(x, 5.2 * k, tz + td / 2 + 26 * k); br.castShadow = true; grp.add(br);
      const hd = new T.Mesh(new T.BoxGeometry(6 * k, 4.2 * k, 5 * k), M(0xB4BBC6)); hd.position.set(x, 5.2 * k, tz + td / 2 + 52 * k); grp.add(hd);
    }
    const tx = 190 * k, tower = new T.Group();                                       // control tower
    const shaft = new T.Mesh(new T.CylinderGeometry(3.2 * k, 4.6 * k, 62 * k, 20), M(0xCDD3DB, { roughness: 0.7 })); shaft.position.y = 31 * k; shaft.castShadow = true;
    const cab = new T.Mesh(new T.CylinderGeometry(8 * k, 5.4 * k, 8 * k, 20), M(night ? 0x1E2A44 : 0x5C86B8, { roughness: 0.2, metalness: 0.2, emissive: night ? 0xF7D774 : 0x000000, emissiveIntensity: night ? 0.55 : 0 })); cab.position.y = 66 * k;
    const cap = new T.Mesh(new T.CylinderGeometry(8.6 * k, 8.6 * k, 1.5 * k, 20), M(0x8C97A8)); cap.position.y = 71 * k;
    const mast = new T.Mesh(new T.CylinderGeometry(0.2 * k, 0.2 * k, 12 * k, 6), M(0x6B7280)); mast.position.y = 77 * k;
    const bec = new T.Mesh(new T.SphereGeometry(0.8 * k, 10, 8), B(0xFF3B30)); bec.position.y = 83.5 * k;
    tower.add(shaft, cab, cap, mast, bec); tower.position.set(tx, 0, tz + 10 * k); grp.add(tower);

    // city skyline in a wide ring (denser behind the terminal), plus hills
    const rows = [[1000 * k, 60, 0.75], [1400 * k, 90, 0.75]], baseCol = col('bld', '#7EA3C0'), winCol = night ? '#F7D774' : '#BFD9EE';
    const tex = [0, 1, 2, 3].map(i => facade(T, '#' + new T.Color(baseCol).getHexString(), winCol, night, 20 + i));
    rows.forEach(([R, n, hs], ri) => {
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2 + rnd() * 0.05, w = (22 + rnd() * 38) * k * 2, hgt = (40 + rnd() * 150) * k * hs * (Math.cos(a - Math.PI * 1.5) > 0.2 ? 1.4 : 1), d = w * (0.7 + rnd() * 0.6);
        const m = new T.MeshStandardMaterial({ map: tex[(rnd() * 4) | 0].clone(), roughness: 0.9, emissive: night ? 0x302410 : 0x000000, emissiveMap: null, color: ri ? 0xBFCADA : 0xFFFFFF }); m.map.needsUpdate = true; m.map.repeat.set(Math.max(1, Math.round(w / (14 * k))) / 6, Math.max(1, Math.round(hgt / (24 * k))) / 8); m.map.wrapS = m.map.wrapT = T.RepeatWrapping;
        const b = new T.Mesh(new T.BoxGeometry(w, hgt, d), m); b.position.set(Math.cos(a) * R, hgt / 2, Math.sin(a) * R); b.rotation.y = -a; grp.add(b);
      }
    });
    const hillMat = M(col('hill', '#B9D0DF'), { roughness: 1, fog: true }), hill2 = M(col('far', '#9FBFD6'), { roughness: 1 });
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * Math.PI * 2 + rnd() * 0.2, R = (1700 + rnd() * 250) * k, s = (240 + rnd() * 260) * k, h = new T.Mesh(new T.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), i % 2 ? hillMat : hill2);
      h.scale.set(s * 1.6, s * (0.34 + rnd() * 0.3), s); h.position.set(Math.cos(a) * R, -2 * k, Math.sin(a) * R); h.rotation.y = -a; grp.add(h);
    }
    // soft clouds on the sky dome
    const ct = cloudTex(T, night ? 'rgba(60,80,150,.55)' : tk === 'afternoon' ? 'rgba(255,215,175,.85)' : 'rgba(255,255,255,.85)');
    for (let i = 0; i < 16; i++) {
      const a = rnd() * Math.PI * 2, R = (1500 + rnd() * 200) * k, s = new T.Sprite(new T.SpriteMaterial({ map: ct, transparent: true, depthWrite: false, fog: false, opacity: night ? 0.5 : 0.95 }));
      s.position.set(Math.cos(a) * R, (170 + rnd() * 200) * k, Math.sin(a) * R); s.scale.set((420 + rnd() * 300) * k, (150 + rnd() * 90) * k, 1); grp.add(s);
    }
    // sun / moon disc
    const sp = H.sun[2], sd = new T.Mesh(new T.CircleGeometry(night ? 34 * k : 46 * k, 32), new T.MeshBasicMaterial({ color: night ? 0xE8EEFF : tk === 'afternoon' ? 0xFFE2A0 : 0xFFF6C8, fog: false }));
    const dir = new T.Vector3(sp[0], sp[1], sp[2]).normalize(); sd.position.copy(dir).multiplyScalar(1700 * k); sd.lookAt(0, 0, 0); grp.add(sd);
    if (night) {                                                                     // stars
      const P = []; for (let i = 0; i < 260; i++) { const a = rnd() * Math.PI * 2, e = 0.12 + rnd() * 1.3, R = 1750 * k; P.push(Math.cos(a) * Math.cos(e) * R, Math.sin(e) * R, Math.sin(a) * Math.cos(e) * R); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); grp.add(new T.Points(g, new T.PointsMaterial({ color: 0xDDE6FF, size: 2.2 * k, sizeAttenuation: false, fog: false })));
    }
    const sky = TD ? TD.sky : ['#6FB1E0', '#A3CFEC', '#D8EAF5'];
    return {
      group: grp, bg: gradTex(T, [sky[0], sky[1], sky[2], '#' + new T.Color(H.fog).getHexString()]), fog: H.fog, night,
      hemi: H.hemi, sun: H.sun, fill: H.fill
    };
  }
  /* edge lights, centre dashes and threshold stripes of the runway itself, for any aircraft scale */
  function runwayMarks(T, k, night, len) {
    const g = new T.Group(), HALF = 14 * k, white = new T.MeshBasicMaterial({ color: night ? 0xB7C0D8 : 0xF4F6FA }), soft = new T.MeshBasicMaterial({ color: night ? 0xB7C0D8 : 0xF4F6FA, transparent: true, opacity: 0.85 });
    const flat = (w, h, x, z, m) => { const p = new T.Mesh(new T.PlaneGeometry(w, h), m || white); p.rotation.x = -Math.PI / 2; p.position.set(x, 0.004 * k, z); g.add(p); };
    [-HALF + 0.5 * k, HALF - 0.5 * k].forEach(z => flat(len, 0.22 * k, 0, z));
    for (let x = -len / 2 + 20 * k; x < len / 2; x += 5 * k * 2.2) flat(2.6 * k * 2.2, 0.2 * k * 1.5, x, 0, soft);
    [-1, 1].forEach(sx => { for (let z = -HALF + 2 * k; z <= HALF - 1.9 * k; z += 1.5 * k) flat(2.4 * k * 2, 0.6 * k, sx * (len / 2 - 12 * k), z, soft); });
    const lens = new T.MeshBasicMaterial({ color: night ? 0xFFE27A : 0xFDE047 });
    for (let x = -len / 2 + 10 * k; x <= len / 2; x += 9 * k * 2) [-HALF - 0.6 * k, HALF + 0.6 * k].forEach(z => { const l = new T.Mesh(new T.SphereGeometry((night ? 0.2 : 0.12) * k, 8, 6), lens); l.position.set(x, 0.16 * k, z); g.add(l); });
    return g;
  }
  const preset = tk => HUES[tk] || HUES.day;
  /* Time of day control that sits at the end of the payload tray (beside Passengers, Cargo and Fuel). It is shown only while the 3D tab is
     open, because the 2D view has its own time-of-day control. Shared by the Cessna and the airliner views so they match. */
  function todBar(tray, tabBtn) {
    if (!tray || tray.querySelector('.tray-tod') || tray.dataset.todBar) return; tray.dataset.todBar = '1';
    const cur = (window.FleetScene && FleetScene.tod) || 'day', row = document.createElement('div'), seg = document.createElement('div');
    row.className = 'tray-tod-row'; seg.className = 'fl-seg fl-tod tray-tod'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Time of day');
    seg.innerHTML = [['day', 'Day'], ['afternoon', 'Afternoon'], ['night', 'Night']].map(([k, n]) => `<button type="button" data-t="${k}" aria-pressed="${k === cur}">${n}</button>`).join('');
    seg.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b || !window.FleetScene) return; FleetScene.tod = b.dataset.t; window.dispatchEvent(new Event('tod-change')); });
    window.addEventListener('tod-change', () => { const t = (window.FleetScene && FleetScene.tod) || 'day'; seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.t === t))); });
    const sync = () => { const on = !!(tabBtn && tabBtn.getAttribute('aria-selected') === 'true'); row.hidden = !on; seg.hidden = !on; seg.style.display = on ? '' : 'none'; };
    if (tabBtn && typeof MutationObserver !== 'undefined') new MutationObserver(sync).observe(tabBtn, { attributes: true, attributeFilter: ['aria-selected'] });
    sync(); row.appendChild(seg); tray.appendChild(row);
    if (typeof MutationObserver !== 'undefined') new MutationObserver(() => { if (row.parentNode !== tray) tray.appendChild(row); }).observe(tray, { childList: true });   // the tray is rebuilt on unit changes
  }
  return { build, runwayMarks, preset, todBar };
})();