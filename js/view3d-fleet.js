/* 3D inspection view for the airliners. It works exactly like the Cessna one in view3d.js (same stage, cards, tooltip, HUD, orbit slider, presets,
   drag and drop of payload blocks, moving a zone's load, CG slice with envelope rails and plumb line, station ruler) and only the aircraft changes:
   models come from FleetModels (real dimensions, metres; nose at x = 0 so an x position is the same number as a fuselage arm in fleet-data.js).
   The airplane pivots about the main gear, so the 3D zones, arms and CG line up with the 2D profile. The backdrop is the shared Env3D world
   (the same sky, skyline, terminal and tower as the 2D scene). fleet.js calls View3DFleet.update(ac, e, loads, fmtW) after every load change
   and exposes window.__fleetLoad for loading, moving and arming blocks. */
const View3DFleet = (() => {
  const $ = id => document.getElementById(id), T = THREE, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const RW = 60, HALF = RW / 2, REF_Y = 1.3;
  const PRESETS = { side: { yaw: 0, elev: 4, d: 1.05 }, iso: { yaw: -34, elev: 11, d: 1.2 }, rear: { yaw: 142, elev: 10, d: 1.2 }, top: { yaw: 0, elev: 80, d: 1.25 } };
  const ZCOL = { pax: 0x0D9488, cargo: 0xB45309, cargo2: 0xEA580C, fuel: 0x0891B2 };
  const NAMES = { pf: 'CABIN FWD', pm: 'CABIN MID', pa: 'CABIN AFT', cf: 'FWD HOLD', ca: 'AFT HOLD', cb: 'BULK HOLD', fuel: 'FUEL' };
  const n0 = n => Math.round(n).toLocaleString('en-US');

  let renderer, scene, inner, camera, hemi, sun, fill, ihemi, isun, envGroup, todKey = null, initialized = false;
  let ent = null, entries = {}, lastAc = null, lastE = null, lastLoads = null, lastFmt = (z, n) => String(n), zoneBtn = null;
  let yawDeg = -34, elevDeg = 11, dist = 100, showZones = true, raf = null, dragging = false, moved = false, startX = 0, startY = 0, startYaw = 0, startElev = 0, dragFrom = null, hoverId = null;
  let curPitch = 0, tgtPitch = 0, curCg = 0, tgtCg = 0, labelLayer, cgEl, datumEl, pivotEl, cards = {}, ticks = [], raycaster, pointer;
  const tmp = new T.Vector3(), reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const API = () => window.__fleetLoad;

  /* ---------------- helpers ---------------- */
  function dispose(o) { o.traverse(c => { if (c.geometry) c.geometry.dispose(); const m = c.material ? (Array.isArray(c.material) ? c.material : [c.material]) : []; m.forEach(x => { if (x.map) x.map.dispose(); x.dispose(); }); }); }
  function prism(st) {                                       // stations { x0, x1, y0, y1, z } joined in order
    const P = [], I = [], n = st.length;
    st.forEach(q => P.push(q.x0, q.y1, q.z, q.x1, q.y1, q.z, q.x1, q.y0, q.z, q.x0, q.y0, q.z));
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4, c = a + 4, d = b + 4; I.push(a, b, c, b, d, c); }
    I.push(0, 1, 2, 0, 2, 3); const e = (n - 1) * 4; I.push(e, e + 2, e + 1, e, e + 3, e + 2);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I);
    const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
  }
  const box = (x0, x1, y0, y1, hz) => [{ x0, x1, y0, y1, z: -hz }, { x0, x1, y0, y1, z: hz }];
  const fillOf = (st, f) => st.map(q => { const dx = (q.x1 - q.x0) * 0.06, h = q.y1 - q.y0; return { x0: q.x0 + dx, x1: q.x1 - dx, y0: q.y0 + h * 0.05, y1: q.y0 + h * 0.05 + h * 0.9 * f, z: q.z * 0.92 }; });

  const CEIL = { a320: 2.15, atr72: 1.85, b777: 2.35, a380: 2.4 };
  const flightDeck = s => ({ seatX: 0.085 * s.L, bulkX: 0.085 * s.L + 0.7 * s.R, half: Math.min(1.1, s.R * 0.55) });
  /* where each zone sits on the aircraft (cabin on the main deck, holds under the floor, tanks in the wings) */
  function layout(ac, mod) {
    const s = mod.spec, id = ac.id, R = s.R, hr = s.hr, out = {};
    const pax = ac.zones.filter(z => z.kind === 'pax').sort((a, b) => a.arm - b.arm), cargo = ac.zones.filter(z => z.kind === 'cargo').sort((a, b) => a.arm - b.arm);
    const fd = flightDeck(s), c0 = fd.bulkX + 1.3 * R + 0.4, c1 = s.windows[1] * s.L + 0.6, cyc = mod.ctrY(s.L * 0.45);
    pax.forEach((z, i) => {
      const x0 = i ? (pax[i - 1].arm + z.arm) / 2 + 0.15 : c0, x1 = i < pax.length - 1 ? (z.arm + pax[i + 1].arm) / 2 - 0.15 : c1, cy = cyc, half = R * (id === 'atr72' ? 0.74 : 0.8);
      const ux0 = Math.max(x0, 0.19 * s.L), ux1 = Math.min(x1, 0.76 * s.L), up = id === 'a380' && ux1 - ux0 > 4 ? { x0: ux0, x1: ux1, floor: cy + 2.0, half: 2.55 } : null;
      out[z.id] = { kind: 'pax', st: box(x0, x1, cy - 0.1 * R * hr, cy + 0.62 * R * hr * (id === 'a380' ? 0.7 : 1), half), floor: cy - 0.1 * R * hr, half, upper: up, anchor: [(x0 + x1) / 2, cy + 0.66 * R * hr, 0] };
    });
    cargo.forEach((z, i) => {
      const gap = Math.min(i ? z.arm - cargo[i - 1].arm : 1e9, i < cargo.length - 1 ? cargo[i + 1].arm - z.arm : 1e9), len = Math.min(s.L * (z.id === 'cb' ? 0.055 : 0.105), gap * 0.84), cy = mod.ctrY(z.arm);
      const lvl = id === 'atr72' ? [cy - 0.18 * R, cy + 0.5 * R] : [cy - 0.9 * R * hr, cy - 0.5 * R * hr], hz = R * (id === 'atr72' ? 0.6 : 0.62);
      out[z.id] = { kind: 'cargo', alt: i % 2, st: box(z.arm - len / 2, z.arm + len / 2, lvl[0], lvl[1], hz), anchor: [z.arm, lvl[0] - 0.2, 0] };
    });
    ac.zones.filter(z => z.kind === 'fuel').forEach(z => {
      const semi = s.wing.semi, zs = [0.15, 0.3, 0.45, 0.6, 0.72].map(f => f * semi), mk = sd => zs.map(zz => { const w = mod.wingAt(zz); return { x0: w.x + 0.2 * w.c, x1: w.x + 0.62 * w.c, y0: w.y - 0.42 * w.t * w.c, y1: w.y + 0.42 * w.t * w.c, z: sd * zz }; });
      const A = mk(1), B = mk(-1), cx = [...A, ...B].reduce((t, q) => t + (q.x0 + q.x1) / 2, 0) / (zs.length * 2), dx = z.arm - cx;
      [A, B].forEach(a => a.forEach(q => { q.x0 += dx; q.x1 += dx; }));
      const mid = A[2]; out[z.id] = { kind: 'fuel', parts: [A, B], st: A, anchor: [(mid.x0 + mid.x1) / 2, mid.y1 + 0.5, mid.z * 0.55] };
    });
    return out;
  }

  /* ---------------- seats and seated passengers (same build as the Cessna's seated people, merged into instanced meshes) ---------------- */
  const LAYOUT = { a320: [3, 3], atr72: [2, 2], b777: [3, 4, 3], a380: [3, 4, 3] };
  let KIT = null;
  function merge(list) {
    const P = [], N = [];
    list.forEach(([g, m]) => { const q = g.index ? g.toNonIndexed() : g.clone(); q.applyMatrix4(m); q.computeVertexNormals(); P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); });
    const out = new T.BufferGeometry(); out.setAttribute('position', new T.Float32BufferAttribute(P, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return out;
  }
  const M4 = (x, y, z, rz = 0, sx = 1, sy = 1, sz = 1) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, 0, rz)), new T.Vector3(sx, sy, sz));
  const bx = (w, h, d, x, y, z, rz) => [new T.BoxGeometry(w, h, d), M4(x, y, z, rz || 0)];
  const sp = (r, x, y, z, sx = 1, sy = 1, sz = 1) => [new T.SphereGeometry(r, 10, 8), M4(x, y, z, 0, sx, sy, sz)];
  function limb(a, b, r) { const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), len = d.length(), g = new T.CylinderGeometry(r, r * 0.85, len, 8), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); return [g, new T.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), q, new T.Vector3(1, 1, 1))]; }
  function kit() {
    if (KIT) return KIT;       // origin = floor under the seat, nose is -X; the person sits facing the nose
    const seat = merge([bx(0.46, 0.09, 0.46, 0, 0.45, 0), bx(0.08, 0.56, 0.46, 0.25, 0.74, 0, -0.1), bx(0.07, 0.16, 0.3, 0.28, 1.1, 0, -0.1), bx(0.06, 0.4, 0.38, 0.02, 0.22, 0), bx(0.06, 0.04, 0.5, -0.02, 0.58, 0)]);
    const shirt = merge([[new T.CylinderGeometry(0.15, 0.17, 0.5, 10), M4(0.13, 0.86, 0, -0.08, 0.62, 1, 1.35)], sp(0.07, 0.12, 1.1, 0.2), sp(0.07, 0.12, 1.1, -0.2), limb([0.12, 1.08, 0.21], [0.0, 0.84, 0.23], 0.045), limb([0.12, 1.08, -0.21], [0.0, 0.84, -0.23], 0.045)]);
    const skin = merge([sp(0.115, 0.1, 1.27, 0, 0.95, 1.1, 0.9), [new T.CylinderGeometry(0.04, 0.045, 0.08, 8), M4(0.11, 1.15, 0)], limb([0.0, 0.84, 0.23], [-0.2, 0.7, 0.16], 0.038), limb([0.0, 0.84, -0.23], [-0.2, 0.7, -0.16], 0.038), sp(0.045, -0.22, 0.69, 0.15), sp(0.045, -0.22, 0.69, -0.15)]);
    const hair = merge([[new T.SphereGeometry(0.12, 10, 8, 0, Math.PI * 2, 0, 1.9), M4(0.115, 1.29, 0, 0, 1, 1.05, 0.96)]]);
    const pants = merge([limb([0.02, 0.53, 0.11], [-0.4, 0.55, 0.11], 0.075), limb([0.02, 0.53, -0.11], [-0.4, 0.55, -0.11], 0.075), limb([-0.4, 0.55, 0.11], [-0.43, 0.1, 0.11], 0.06), limb([-0.4, 0.55, -0.11], [-0.43, 0.1, -0.11], 0.06)]);
    const shoes = merge([bx(0.22, 0.07, 0.1, -0.5, 0.035, 0.11), bx(0.22, 0.07, 0.1, -0.5, 0.035, -0.11)]);
    return KIT = { seat, shirt, skin, hair, pants, shoes };
  }
  function deck(P, zmax, groups, crew) {
    const k = kit(), g = new T.Group(), cols = groups.reduce((a, b) => a + b, 0), aisles = groups.length - 1;
    const x0 = P.x0, x1 = P.x1, floor = P.floor, usable = P.half * 2 * 0.92, aisleW = 0.5, seatW = Math.min(0.52, (usable - aisles * aisleW) / cols);
    const rows = Math.ceil(zmax / cols), pitch = (x1 - x0) / rows, sc = clamp(pitch / 0.86, 0.55, 1.15), total = cols * seatW + aisles * aisleW;
    const slots = []; for (let i = 0; i < rows * cols; i++) {
      const row = Math.floor(i / cols), c = i % cols; let off = 0, gi = 0, rem = c; while (rem >= groups[gi]) { rem -= groups[gi]; gi++; off += aisleW; }
      slots.push([x0 + (row + 0.5) * pitch, floor, -total / 2 + c * seatW + seatW / 2 + off]);
    }
    const mk = (geo, mat, n) => { const im = new T.InstancedMesh(geo, mat, n); im.frustumCulled = false; return im; }, std = (c, r = 0.7) => new T.MeshStandardMaterial({ color: c, roughness: r }), W = new T.MeshStandardMaterial({ roughness: 0.7 });
    const n = Math.min(zmax, slots.length), seats = mk(k.seat, std(0x3B4A63, 0.85), n), shirt = mk(k.shirt, W, n), skin = mk(k.skin, W, n), hair = mk(k.hair, W, n), pants = mk(k.pants, std(0x2B3340, 0.85), n), shoes = mk(k.shoes, std(0x111111, 0.5), n);
    const m = new T.Matrix4(), col = new T.Color(); let r = 5; const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
    const shirts = [0x0E7490, 0x1D4ED8, 0xBE185D, 0x15803D, 0xB45309, 0x7C3AED, 0x475569, 0xDC2626, 0xF1F5F9, 0x111827], skins = [0xF1C7A0, 0xD9A57B, 0xB98160, 0x8D5A3B, 0x6B4226], hairs = [0x1C1917, 0x3F2A1D, 0x7A5230, 0xC8A468, 0x6B7280, 0x0F0F10];
    for (let i = 0; i < n; i++) {
      const p = slots[i]; m.compose(new T.Vector3(p[0], p[1], p[2]), new T.Quaternion(), new T.Vector3(sc, 1, 1));
      [seats, shirt, skin, hair, pants, shoes].forEach(im => im.setMatrixAt(i, m));
      shirt.setColorAt(i, col.setHex(crew ? 0xF8FAFC : shirts[(rnd() * shirts.length) | 0])); skin.setColorAt(i, col.setHex(skins[(rnd() * skins.length) | 0])); hair.setColorAt(i, col.setHex(hairs[(rnd() * hairs.length) | 0]));
    }
    [shirt, skin, hair].forEach(im => { if (im.instanceColor) im.instanceColor.needsUpdate = true; });
    const people = [shirt, skin, hair, pants, shoes]; people.forEach(im => { im.count = crew ? n : 0; im.castShadow = false; }); g.add(seats, ...people);
    const aisleZ = []; { let zc = -total / 2; groups.forEach((gs, gi) => { zc += gs * seatW; if (gi < aisles) { aisleZ.push(zc + aisleW / 2); zc += aisleW; } }); }
    g.userData = { set: c => people.forEach(im => { im.count = Math.min(c, n); }), seatCount: n, aisleZ, aisleW, total }; return g;
  }

  function cabin(lay, zmax, id, crew) {
    const q = lay.st[0], main = { x0: q.x0, x1: q.x1, floor: lay.floor, half: lay.half };
    if (!lay.upper) return deck(main, zmax, crew ? [1, 1] : LAYOUT[id], crew);
    const zm = Math.round(zmax * 0.62), a = deck(main, zm, LAYOUT[id]), u = deck(lay.upper, zmax - zm, [2, 4, 2]), g = new T.Group(); g.add(a, u);
    g.userData = Object.assign({}, a.userData, { set: c => { const m = Math.round(c * 0.62); a.userData.set(m); u.userData.set(c - m); }, seatCount: a.userData.seatCount + u.userData.seatCount, upper: u.userData });
    return g;
  }
  function bags(lay, id) {
    const q = lay.st[0], x0 = q.x0, x1 = q.x1, y0 = q.y0 + 0.05, h = q.y1 - q.y0, hz = Math.abs(q.z) * 0.88, g = new T.Group();
    const cols = id === 'atr72' ? 2 : 3, rows = Math.max(2, Math.round((x1 - x0) / 0.8)), layers = 2, cap = rows * cols * layers;
    const geo = new T.BoxGeometry(1, 1, 1), mat = new T.MeshStandardMaterial({ roughness: 0.6 }), im = new T.InstancedMesh(geo, mat, cap); im.frustumCulled = false; const m4 = new T.Matrix4(), c = new T.Color();
    const pal = [0x1F2937, 0x7F1D1D, 0x1E3A8A, 0x065F46, 0x92400E, 0x4B5563, 0xB91C1C, 0x0F766E]; let r = 11; const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
    let k = 0;
    for (let l = 0; l < layers; l++) for (let rw = 0; rw < rows; rw++) for (let cl = 0; cl < cols; cl++, k++) {
      const w = (x1 - x0) / rows * 0.82, d = hz * 2 / cols * 0.84, hh = h / layers * (0.62 + rnd() * 0.28);
      m4.makeScale(w, hh, d); m4.setPosition(x1 - (rw + 0.5) * (x1 - x0) / rows, y0 + l * h / layers + hh / 2, -hz + (cl + 0.5) * hz * 2 / cols);
      im.setMatrixAt(k, m4); im.setColorAt(k, c.setHex(pal[(rnd() * pal.length) | 0]));
    }
    // empty container slots stay visible as faint boxes with edges; the load fills them with solid baggage
    const eg = new T.BoxGeometry(1, 1, 1), ed = new T.EdgesGeometry(eg), ep = [], gm = new T.InstancedMesh(eg, new T.MeshBasicMaterial({ color: 0xCBD5E1, transparent: true, opacity: 0.1, depthWrite: false }), cap), mm = new T.Matrix4(); gm.frustumCulled = false;
    for (let i = 0; i < cap; i++) { im.getMatrixAt(i, mm); gm.setMatrixAt(i, mm); const v = new T.Vector3(); for (let q = 0; q < ed.attributes.position.count; q++) { v.fromBufferAttribute(ed.attributes.position, q).applyMatrix4(mm); ep.push(v.x, v.y, v.z); } }
    const wf = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(ep, 3)), new T.LineBasicMaterial({ color: 0x94A3B8, transparent: true, opacity: 0.7 }));
    im.count = 0; g.add(im, gm, wf); g.userData = { set: n => { im.count = n; }, cap }; return g;
  }

  /* ---------------- interior: flight deck behind its own bulkhead, entry galleys, floor, aisles, overhead bins ---------------- */
  function interior(ac, mod, lay, zones) {
    const s = mod.spec, id = ac.id, R = s.R, hr = s.hr, g = new T.Group(), fd = flightDeck(s), floor = mod.ctrY(s.L * 0.45) - 0.1 * R * hr, H = CEIL[id];
    const std = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.8 }, o || {})), emi = c => new T.MeshStandardMaterial({ color: 0x111111, emissive: c, emissiveIntensity: 1.2 });
    const add = (w, h, d, x, y, z, mat, rz) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); if (rz) m.rotation.z = rz; g.add(m); return m; };
    const carpet = std(0x39424F, { roughness: 0.95 }), aisle = std(0x5B6677, { roughness: 0.9 }), panel = std(0xD7DCE4), steel = std(0xA9B3C2, { metalness: 0.5, roughness: 0.4 }), dark = std(0x1B2230, { roughness: 0.5 });
    const paxZ = ac.zones.filter(z => z.kind === 'pax'), cx0 = zones[paxZ[0].id].lay.st[0].x0, cx1 = zones[paxZ[paxZ.length - 1].id].lay.st[0].x1, half = zones[paxZ[0].id].lay.half;
    // ---- passenger cabin
    add(cx1 - fd.bulkX, 0.05, half * 2.02, (cx1 + fd.bulkX) / 2, floor - 0.025, 0, carpet);
    const first = zones[paxZ[0].id].extra.userData; first.aisleZ.forEach(az => add(cx1 - cx0, 0.012, first.aisleW * 0.8, (cx0 + cx1) / 2, floor + 0.008, az, aisle));
    const binLen = 1.7, binGap = 0.08, bw = id === 'atr72' ? 0.42 : 0.55;
    for (let x = cx0 + 0.2; x + binLen < cx1; x += binLen + binGap) {
      [-1, 1].forEach(sd => add(binLen, 0.34, bw, x + binLen / 2, floor + H - 0.3, sd * (half - bw / 2 - 0.02), panel));
      if (id === 'b777' || id === 'a380') add(binLen, 0.3, 1.0, x + binLen / 2, floor + H - 0.22, 0, panel);
    }
    add(cx1 - cx0, 0.03, 0.12, (cx0 + cx1) / 2, floor + H - 0.05, 0, emi(0xFFF3D0));                            // ceiling light strip
    // ---- entry area between the flight deck and the first row: galley on the left, lavatory on the right (two of each on the widebodies)
    const ent0 = fd.bulkX + 0.15, ent1 = cx0 - 0.2, wide = id === 'b777' || id === 'a380';
    [-1, 1].forEach(sd => { const w = ent1 - ent0; add(Math.min(1.3, w), H - 0.2, 0.9, ent0 + Math.min(1.3, w) / 2, floor + (H - 0.2) / 2, sd * (half - 0.5), sd < 0 ? steel : panel); if (wide) add(Math.min(1.3, w), H - 0.2, 0.9, ent1 - Math.min(1.3, w) / 2, floor + (H - 0.2) / 2, sd * (half - 0.5), sd < 0 ? panel : steel); });
    add(ent1 - ent0, 0.05, 0.9, (ent0 + ent1) / 2, floor + 0.9, 0, steel);                                          // service counter
    // aft galley and lavatories
    const a1 = cx1 + 0.1; [-1, 1].forEach(sd => add(1.2, H - 0.25, 0.9, cx1 - 0.55, floor + (H - 0.25) / 2, sd * (half - 0.5), sd < 0 ? steel : panel));
    // ---- A380 upper deck: floor slab, aisle strips, bins and a light strip
    const U = zones[paxZ[0].id].lay.upper;
    if (U) {
      const ux1 = Math.max(...paxZ.map(z => zones[z.id].lay.upper ? zones[z.id].lay.upper.x1 : 0)), ux0 = U.x0, uh = U.half, ud = zones[paxZ[0].id].extra.userData.upper;
      add(ux1 - ux0, 0.1, uh * 2.06, (ux0 + ux1) / 2, U.floor - 0.05, 0, carpet);
      ud.aisleZ.forEach(az => add(ux1 - ux0, 0.012, ud.aisleW * 0.8, (ux0 + ux1) / 2, U.floor + 0.008, az, aisle));
      for (let x = ux0 + 0.2; x + binLen < ux1; x += binLen + binGap) [-1, 1].forEach(sd => add(binLen, 0.3, 0.46, x + binLen / 2, U.floor + 1.72, sd * (uh - 0.26), panel));
      add(ux1 - ux0, 0.03, 0.12, (ux0 + ux1) / 2, U.floor + 1.88, 0, emi(0xFFF3D0));
      add(1.2, 1.7, 0.9, ux0 + 0.7, U.floor + 0.85, -(uh - 0.5), steel); add(1.2, 1.7, 0.9, ux1 - 0.7, U.floor + 0.85, uh - 0.5, panel);
    }
    // ---- flight deck
    const fh = fd.half, fx = fd.seatX, top = floor + H - 0.1;
    add(fd.bulkX - 0.6, 0.05, fh * 2, (fd.bulkX + 0.6) / 2, floor - 0.025, 0, carpet);
    add(0.08, H - 0.1, fh * 2, fd.bulkX, floor + (H - 0.1) / 2, 0, std(0x8A95A6));                                    // cockpit door bulkhead
    add(0.04, 1.75, 0.8, fd.bulkX - 0.05, floor + 0.9, 0, std(0xB4BDCB));                                            // the door itself
    add(0.06, 0.06, 0.1, fd.bulkX - 0.09, floor + 0.95, 0.28, steel);
    const gx = fx - 0.95;                                                                                             // glareshield and main panel
    add(0.5, 0.55, fh * 2 - 0.1, gx, floor + 0.92, 0, dark, -0.35); add(0.45, 0.06, fh * 2 - 0.1, gx + 0.02, floor + 1.25, 0, std(0x0A0E16));
    [-1, 1].forEach(sd => { const sc = add(0.05, 0.3, 0.42, gx - 0.02, floor + 0.96, sd * 0.46, emi(0x2DD4BF), -0.35); sc.rotation.z = -0.35; [-0.2, 0.2].forEach(o => { const m = add(0.05, 0.22, 0.2, gx - 0.0, floor + 0.99, sd * 0.46 + o * 0, emi(0x60A5FA), -0.35); m.visible = false; }); });
    add(0.05, 0.28, 0.5, gx - 0.02, floor + 0.98, 0, emi(0x34D399), -0.35);                                           // centre screen
    add(0.9, 0.34, 0.26, fx - 0.2, floor + 0.2, 0, std(0x2A3140)); add(0.3, 0.05, 0.22, fx - 0.45, floor + 0.4, 0, std(0x111827));   // pedestal
    add(0.8, 0.12, fh * 1.2, fx - 0.2, top - 0.05, 0, std(0x2A3140));                                                // overhead panel
    [-1, 1].forEach(sd => {                                                                                           // controls: sidesticks (Airbus), yokes (Boeing, ATR)
      if (id === 'a320' || id === 'a380') { add(0.05, 0.22, 0.05, fx - 0.5, floor + 0.78, sd * (fh - 0.12), dark, 0.25); add(0.09, 0.05, 0.07, fx - 0.52, floor + 0.9, sd * (fh - 0.12), dark); }
      else { const st = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 0.55, 8), dark); st.rotation.z = 1.2; st.position.set(fx - 0.6, floor + 0.8, sd * 0.45); g.add(st); const w = new T.Mesh(new T.TorusGeometry(0.15, 0.02, 8, 18), dark); w.rotation.y = Math.PI / 2; w.position.set(fx - 0.78, floor + 0.88, sd * 0.45); g.add(w); }
    });
    g.userData.crew = crewPair(fx, floor, Math.min(0.55, fh * 0.5));
    return g;
  }
  function crewPair(x, floor, zoff) {
    const k = kit(), g = new T.Group(), std = (c, r = 0.7) => new T.MeshStandardMaterial({ color: c, roughness: r }), W = new T.MeshStandardMaterial({ roughness: 0.7 }), n = 2;
    const mk = (geo, mat) => { const im = new T.InstancedMesh(geo, mat, n); im.frustumCulled = false; return im; }, seats = mk(k.seat, std(0x1F2937, 0.85), n), shirt = mk(k.shirt, W, n), skin = mk(k.skin, W, n), hair = mk(k.hair, W, n), pants = mk(k.pants, std(0x111A33, 0.85), n), shoes = mk(k.shoes, std(0x0B0B0B, 0.5), n);
    const m = new T.Matrix4(), col = new T.Color(), sk = [0xD9A57B, 0xF1C7A0], hr = [0x1C1917, 0x3F2A1D];
    [-1, 1].forEach((sd, i) => { m.compose(new T.Vector3(x, floor, sd * zoff), new T.Quaternion(), new T.Vector3(1.08, 1.08, 1.08)); [seats, shirt, skin, hair, pants, shoes].forEach(im => im.setMatrixAt(i, m)); shirt.setColorAt(i, col.setHex(0xF8FAFC)); skin.setColorAt(i, col.setHex(sk[i])); hair.setColorAt(i, col.setHex(hr[i])); });
    g.add(seats, shirt, skin, hair, pants, shoes);
    // epaulettes: the captain (left seat) has four bars, the first officer three
    const bar = std(0xD4AF37, 0.35); [[-1, 4], [1, 3]].forEach(([sd, nb]) => { for (let q = 0; q < nb; q++) { const b = new T.Mesh(new T.BoxGeometry(0.02, 0.012, 0.09), bar); b.position.set(x + 0.12, floor + 1.14 + 0.0, sd * zoff + (sd * 0.2) + (q - nb / 2) * 0.0); b.position.y = 1.12 + floor + q * 0.016; g.add(b); } });
    return g;
  }
  /* ---------------- per-aircraft build ---------------- */
  function buildAircraft(ac) {
    if (entries[ac.id]) return entries[ac.id];
    const mod = FleetModels.build(ac.id); mod.wingAt = z => FleetModels.wingAt(ac.id, z); mod.group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const s = mod.spec, gx = s.gear.main[0].x, xo = s.L * 0.5, R = s.R, hr = s.hr;
    const pivot = new T.Group(), air = new T.Group(), ipivot = new T.Group(), iair = new T.Group(); pivot.position.x = ipivot.position.x = gx - xo; air.position.x = iair.position.x = -gx;
    pivot.add(air); ipivot.add(iair); air.add(mod.group);
    const lay = layout(ac, mod), zones = {}, hit = [];
    ac.zones.forEach(z => {
      const l = lay[z.id], parts = l.parts || [l.st], col = l.kind === 'cargo' ? (l.alt ? ZCOL.cargo2 : ZCOL.cargo) : ZCOL[l.kind], zn = { id: z.id, kind: l.kind, base: col, lay: l, boxes: [], fills: [], extra: null, anchor: new T.Vector3(...l.anchor) };
      parts.forEach(st => {
        const g = prism(st), mesh = new T.Mesh(g, new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.12, depthWrite: false, depthTest: false })); mesh.renderOrder = 10; mesh.userData = { zoneId: z.id };
        const wire = new T.LineSegments(new T.EdgesGeometry(g), new T.LineBasicMaterial({ color: col, transparent: true, opacity: 0.8, depthTest: false })); wire.renderOrder = 11; mesh.add(wire);
        zn.boxes.push({ mesh, wire }); hit.push(mesh); air.add(mesh);
        if (l.kind === 'fuel') {                                             // wing tank: translucent shell + liquid
          const liq = new T.Mesh(new T.BufferGeometry(), new T.MeshStandardMaterial({ color: 0x3B82F6, roughness: 0.15, emissive: 0x1E3A8A, transparent: true, opacity: 0.88 })); liq.visible = false;
          iair.add(liq); zn.fills.push({ liq, st });
        }
      });
      if (l.kind === 'pax') { zn.extra = cabin(l, z.max, ac.id); iair.add(zn.extra); }
      if (l.kind === 'cargo') { zn.extra = bags(l, ac.id); iair.add(zn.extra); }
      zones[z.id] = zn;
    });
    const intr = interior(ac, mod, lay, zones); air.add(intr); iair.add(intr.userData.crew);   // cabin structure stays inside the skin; the crew show through it like the Cessna's
    // CG envelope rails under the belly, limit caps and cross bars, live CG slice and plumb line (same parts as the Cessna view)
    const rails = [], caps = [], railZ = Math.min(4, s.R * 0.9), mk = (c, o) => new T.MeshBasicMaterial(Object.assign({ color: c }, o || {}));
    const dash = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(-4, REF_Y, 0), new T.Vector3(s.L + 4, REF_Y, 0)]), new T.LineDashedMaterial({ color: 0x0F4C81, dashSize: 1.0, gapSize: 0.5 })); dash.computeLineDistances(); air.add(dash);
    [-railZ, railZ].forEach(zp => {
      const bar = new T.Mesh(new T.CylinderGeometry(0.12, 0.12, 1, 12), mk(0x15803D)); bar.rotation.z = Math.PI / 2; bar.position.set(0, REF_Y, zp); air.add(bar); rails.push(bar);
      const cap = new T.Mesh(new T.BoxGeometry(0.12, 0.9, 0.12), mk(0xB91C1C)), cap2 = cap.clone(); cap.position.set(0, REF_Y, zp); cap2.position.set(0, REF_Y, zp); air.add(cap, cap2); caps.push([cap, cap2]);
      ac.zones.forEach(z => { const pin = new T.Mesh(new T.SphereGeometry(0.2, 12, 10), mk(0x0F4C81)); pin.position.set(z.arm, REF_Y, zp); air.add(pin); });
    });
    const cross = [new T.Mesh(new T.CylinderGeometry(0.06, 0.06, railZ * 2, 8), mk(0xB91C1C, { transparent: true, opacity: 0.7 })), null]; cross[0].rotation.x = Math.PI / 2; cross[1] = cross[0].clone(); air.add(cross[0], cross[1]);
    const cgA = new T.Group(), sliceH = s.cy + s.R * s.hr + 0.8 - REF_Y, sliceW = s.R * 2.6, sg = new T.PlaneGeometry(sliceW, sliceH);
    const plane = new T.Mesh(sg, mk(0x15803D, { transparent: true, opacity: 0.13, side: T.DoubleSide, depthWrite: false })); plane.rotation.y = Math.PI / 2; plane.position.y = sliceH / 2 - 0.4;
    const frame = new T.LineSegments(new T.EdgesGeometry(sg), new T.LineBasicMaterial({ color: 0x15803D })); frame.rotation.y = Math.PI / 2; frame.position.y = plane.position.y; cgA.add(plane, frame);
    [-railZ, railZ].forEach(zp => { const orb = new T.Mesh(new T.SphereGeometry(0.34, 16, 14), mk(0x15803D)); orb.position.set(0, 0, zp); orb.userData.tint = 1; cgA.add(orb); });
    const ball = new T.Mesh(new T.SphereGeometry(0.55, 20, 16), mk(0x15803D, { depthTest: false, transparent: true, opacity: 0.95 })); ball.position.set(0, mod.ctrY(s.L * 0.45) - REF_Y, 0); ball.renderOrder = 12; ball.userData.tint = 1; cgA.add(ball);
    cgA.position.y = REF_Y; air.add(cgA);
    const plumb = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 1, 8), mk(0x15803D, { transparent: true, opacity: 0.85 })), ret = new T.Mesh(new T.RingGeometry(0.4, 0.8, 28), mk(0x15803D, { side: T.DoubleSide })); ret.rotation.x = -Math.PI / 2;
    const rig = new T.Group(); rig.add(pivot); scene.add(rig); const irig = new T.Group(); irig.add(ipivot); inner.add(irig); rig.add(plumb, ret);
    rig.position.x = irig.position.x = 0; rig.visible = irig.visible = false;
    return entries[ac.id] = { ac, mod, rig, irig, pivot, ipivot, air, iair, zones, hit, rails, caps, cross, cgA, plumb, ret, gx, xo, L: s.L };
  }

  /* ---------------- environment ---------------- */
  function asphalt() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#3B4656'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { const v = 40 + Math.random() * 40; g.fillStyle = `rgba(${v},${v + 6},${v + 14},${0.25 + Math.random() * 0.3})`; g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 2); }
    const t = new T.CanvasTexture(c); if (T.sRGBEncoding) t.encoding = T.sRGBEncoding; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(120, 12); return t;
  }
  function buildEnv() {
    if (envGroup) { scene.remove(envGroup); dispose(envGroup); }
    envGroup = new T.Group(); todKey = (window.FleetScene && FleetScene.tod) || 'day';
    const world = Env3D.build(T, { tod: todKey, k: 1, rw: HALF }); envGroup.add(world.group);
    const rw = new T.Mesh(new T.PlaneGeometry(1500, RW), new T.MeshStandardMaterial({ map: asphalt(), roughness: 0.9 })); rw.rotation.x = -Math.PI / 2; rw.receiveShadow = true; envGroup.add(rw);
    envGroup.add(Env3D.runwayMarks(T, HALF / 14, world.night, 1400));
    scene.add(envGroup);
    if (scene.background && scene.background.dispose) scene.background.dispose();
    scene.background = world.bg; scene.fog = new T.Fog(world.fog, 260, 2400);
    const day = world.hemi[2] / 1.05;
    hemi.color.setHex(world.hemi[0]); hemi.groundColor.setHex(world.hemi[1]); hemi.intensity = 0.62 * day;
    sun.color.setHex(world.sun[0]); sun.intensity = 1.2 * (world.sun[1] / 1.05); fill.color.setHex(world.fill[0]); fill.intensity = world.fill[1] * 1.3;
    ihemi.color.copy(hemi.color); ihemi.groundColor.copy(hemi.groundColor); ihemi.intensity = hemi.intensity * 1.1; isun.color.copy(sun.color); isun.intensity = sun.intensity * 0.9;
  }

  /* ---------------- camera, sizing, rendering ---------------- */
  function updateCamera() {
    if (!camera || !ent) return;
    const yaw = T.MathUtils.degToRad(yawDeg), el = T.MathUtils.degToRad(elevDeg), fit = Math.max(1, 1.5 / camera.aspect), d = dist * fit, ty = ent.mod.spec.cy * 0.95 + 1;
    camera.position.set(Math.sin(yaw) * Math.cos(el) * d, ty + Math.sin(el) * d, Math.cos(yaw) * Math.cos(el) * d); camera.lookAt(0, ty, 0); camera.updateMatrixWorld(true);
    if (ent.ruler) ent.ruler.position.z = camera.position.z >= 0 ? HALF + 8 : -(HALF + 8);
    updateLabels();
  }
  function resize() { const st = $('fl3-stage'); if (!renderer || !camera || !st || !st.clientWidth) return; renderer.setSize(st.clientWidth, st.clientHeight, false); camera.aspect = st.clientWidth / st.clientHeight; camera.updateProjectionMatrix(); updateCamera(); render(); }
  function render() { if (!renderer || !scene || !camera) return; renderer.clear(); renderer.render(scene, camera); if (ent) { renderer.clearDepth(); renderer.render(inner, camera); } }
  function syncOrbit() { const r = Math.round(yawDeg); if ($('fl3-orbit')) $('fl3-orbit').value = r; if ($('fl3-orbit-val')) $('fl3-orbit-val').textContent = r + '\u00B0'; }
  function applyTransforms() {
    if (!ent) return;
    ent.pivot.rotation.z = ent.ipivot.rotation.z = curPitch; ent.cgA.position.x = curCg;
    // nose down: the main gear stays on the ground and the nose strut compresses by exactly the height the rotation would have pushed the wheel below the runway
    const ng = ent.mod.noseGear, lever = ent.gx - ent.mod.spec.gear.nose.x; if (ng) ng.position.y = curPitch > 0 ? Math.min(lever * Math.tan(curPitch), ent.mod.spec.gear.nose.r * 1.6) : 0;
    ent.pivot.updateMatrixWorld(true); ent.cgA.getWorldPosition(tmp);
    const h = Math.max(0.1, tmp.y - 0.03); ent.plumb.scale.y = h; ent.plumb.position.set(tmp.x, 0.03 + h / 2, 0); ent.ret.position.set(tmp.x, 0.05, 0);
    updateLabels();
  }
  function anim() {
    if (raf !== null) return;
    const step = () => {
      const dp = tgtPitch - curPitch, dc = tgtCg - curCg;
      if (reduce || (Math.abs(dp) < 1e-4 && Math.abs(dc) < 1e-3)) { curPitch = tgtPitch; curCg = tgtCg; applyTransforms(); render(); raf = null; return; }
      curPitch += dp * 0.2; curCg += dc * 0.22; applyTransforms(); render(); raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  /* ---------------- labels (same cards as the Cessna view) ---------------- */
  function buildLabels() {
    const st = $('fl3-stage'); if (!st || !ent) return; if (labelLayer) labelLayer.remove();
    const ac = ent.ac; labelLayer = document.createElement('div'); labelLayer.className = 'labels3d'; labelLayer.setAttribute('aria-hidden', 'true');
    cgEl = document.createElement('span'); cgEl.className = 'lbl3d lbl3d-cg ok'; datumEl = document.createElement('span'); datumEl.className = 'lbl3d lbl3d-datum'; datumEl.textContent = 'DATUM (NOSE) 0.0 m';
    pivotEl = document.createElement('span'); pivotEl.className = 'lbl3d lbl3d-pivot'; pivotEl.textContent = `MAIN GEAR PIVOT ${ent.gx.toFixed(1)} m`; labelLayer.append(cgEl, datumEl, pivotEl);
    cards = {}; ac.zones.forEach(z => {
      const c = document.createElement('div'); c.className = 'zone3d-card'; c.innerHTML = `<div class="z3-name">${NAMES[z.id] || z.name.toUpperCase()}</div><div class="z3-arm">ARM ${z.arm.toFixed(1)} m</div><div class="z3-wt" data-z3wt="${z.id}">0</div>`; labelLayer.appendChild(c); cards[z.id] = c;
    });
    ticks = []; for (let v = 0; v <= ent.L + 0.01; v += 10) { const el = document.createElement('span'); el.className = 'tick3d'; el.textContent = String(v); labelLayer.appendChild(el); ticks.push({ x: v - ent.xo, el }); }
    st.appendChild(labelLayer);
  }
  function proj(x, y, z, w, h) { tmp.set(x, y, z).project(camera); return tmp.z > 1 ? null : { x: (tmp.x * 0.5 + 0.5) * w, y: (-tmp.y * 0.5 + 0.5) * h }; }
  function badge(el, p, w, h, oy = 0) { if (!el) return; if (!p || p.x < -30 || p.x > w + 30 || p.y < 8 || p.y > h - 4) { el.hidden = true; return; } el.hidden = false; el.style.transform = `translate(-50%, -50%) translate(${clamp(p.x, 66, w - 66).toFixed(1)}px, ${clamp(p.y + oy, 38, h - 14).toFixed(1)}px)`; }
  function updateLabels() {
    const st = $('fl3-stage'); if (!labelLayer || !camera || !ent || !st || !st.clientWidth) return; const w = st.clientWidth, h = st.clientHeight, fs = camera.position.z >= 0 ? 1 : -1, top = elevDeg > 52;
    ent.pivot.updateMatrixWorld(true);
    if (cgEl) { tmp.set(0, ent.mod.spec.cy + ent.mod.spec.R * ent.mod.spec.hr + 3, top ? -fs * 4 : 0); ent.cgA.localToWorld(tmp); tmp.project(camera); const p = tmp.z <= 1 ? { x: (tmp.x * 0.5 + 0.5) * w, y: (-tmp.y * 0.5 + 0.5) * h } : null; cgEl.textContent = `CG ${lastE ? lastE.cg.toFixed(1) : '--'}% MAC`; cgEl.className = `lbl3d lbl3d-cg ${lastE && lastE.cgOut ? 'bad' : 'ok'}`; badge(cgEl, p, w, h, -10); }
    const shown = [], cs = clamp(95 / dist, 0.56, 1), compact = cs < 0.86;
    ent.ac.zones.forEach(z => {
      const c = cards[z.id]; if (!c) return; const zn = ent.zones[z.id];
      tmp.copy(zn.anchor).applyMatrix4(ent.air.matrixWorld).project(camera); const sx = (tmp.x * 0.5 + 0.5) * w, sy = (-tmp.y * 0.5 + 0.5) * h;
      if (!showZones || tmp.z > 1 || sx < 24 || sx > w - 24 || sy < 36 || sy > h - 42) { c.hidden = true; return; }
      c.hidden = false; const a = c.querySelector('.z3-arm'); if (a) a.style.display = compact ? 'none' : ''; shown.push({ c, sx, sy, cw: (c.offsetWidth || 90) * cs, ch: (c.offsetHeight || 44) * cs });
    });
    // keep every card on screen and apart from the others: push overlapping pairs apart along the shorter overlap, re-clamping each pass
    const gapPx = 4, xl = c => c.cw / 2 + 6, yt = c => 46 + c.ch / 2, yb = c => h - 48 - c.ch / 2;
    if (cs < 0.72 && shown.length > 1) { shown.sort((p, q) => p.sx - q.sx); const tot = shown.reduce((t, c) => t + c.cw + gapPx, -gapPx), mid = shown.reduce((t, c) => t + c.sx, 0) / shown.length, ty = Math.max(70, Math.min(...shown.map(c => c.sy)) - 40); let x = Math.max(8, Math.min(w - 8 - tot, mid - tot / 2)); shown.forEach(c => { c.sx = x + c.cw / 2; c.sy = ty; x += c.cw + gapPx; }); }
    else {
      shown.sort((p, q) => p.sy - q.sy || p.sx - q.sx);
      for (let it = 0; it < 60; it++) {
        let moved = false;
        for (let i = 0; i < shown.length; i++) for (let j = i + 1; j < shown.length; j++) {
          const a = shown[i], b = shown[j], dx = b.sx - a.sx, dy = b.sy - a.sy, ox = (a.cw + b.cw) / 2 + gapPx - Math.abs(dx), oy = (a.ch + b.ch) / 2 + gapPx - Math.abs(dy);
          if (ox > 0 && oy > 0) {
            moved = true;
            if (oy <= ox * 0.9) { const d = (dy >= 0 ? 1 : -1) * oy / 2 * 1.02; a.sy -= d; b.sy += d; } else { const d = (dx >= 0 ? 1 : -1) * ox / 2 * 1.02; a.sx -= d; b.sx += d; }
          }
        }
        shown.forEach(c => { c.sx = clamp(c.sx, xl(c), Math.max(xl(c), w - xl(c))); c.sy = clamp(c.sy, yt(c), Math.max(yt(c), yb(c))); });
        if (!moved) break;
      }
    }
    shown.forEach(s => { s.c.style.transform = `translate(-50%, -50%) translate(${s.sx.toFixed(1)}px, ${s.sy.toFixed(1)}px) scale(${cs.toFixed(3)})`; });
    let last = -999; ticks.forEach(t => { const p = proj(t.x, 0.05, fs * (HALF + 8.5), w, h); if (!p || p.x < 24 || p.x > w - 24 || p.y < 36 || p.y > h - 34 || Math.abs(p.x - last) < 36) { t.el.hidden = true; return; } last = p.x; t.el.hidden = false; t.el.style.transform = `translate(-50%, -50%) translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`; });
    const bz = fs * (HALF + 0.8), pv = proj(ent.gx - ent.xo, 0.3, bz, w, h), dm = proj(-ent.xo, 0.1, bz, w, h);
    badge(pivotEl, pv, w, h, 14); badge(datumEl, dm, w, h, dm && pv && Math.abs(dm.x - pv.x) < 135 && Math.abs(dm.y - pv.y) < 28 ? -30 : 12);
  }

  /* ---------------- picking and loading ---------------- */
  function hitZone(cx, cy) {
    const cv = $('fl3-canvas'); if (!showZones || !raycaster || !cv || !ent) return null;
    for (const id of Object.keys(cards)) { const c = cards[id]; if (!c || c.hidden) continue; const r = c.getBoundingClientRect(); if (cx >= r.left - 3 && cx <= r.right + 3 && cy >= r.top - 3 && cy <= r.bottom + 3) return id; }
    const r = cv.getBoundingClientRect(); if (!r.width) return null;
    pointer.x = ((cx - r.left) / r.width) * 2 - 1; pointer.y = -((cy - r.top) / r.height) * 2 + 1; raycaster.setFromCamera(pointer, camera);
    const hs = raycaster.intersectObjects(ent.hit, false); return hs.length ? hs[0].object.userData.zoneId : null;
  }
  function armedKind() { const a = API(); return a ? a.armed() : null; }
  function armedAmt() { const a = API(), k = armedKind(); return a && k ? a.amount(k) : 0; }
  function tipFor(id, cx, cy, prefix) {
    hoverId = id; refresh(lastAc, lastE, lastLoads, id, dragFrom); render();
    const tip = $('fl3-tip'), cv = $('fl3-canvas'); if (!tip || !cv) return;
    if (id && lastAc && lastLoads) { const r = cv.getBoundingClientRect(), z = lastAc.zones.find(q => q.id === id); tip.hidden = false; tip.textContent = `${prefix ? prefix + ' \u2192 ' : ''}${z.name} \u00B7 Arm ${z.arm.toFixed(1)} m \u00B7 ${lastFmt(z, lastLoads[id] || 0)}`; tip.style.left = `${Math.min(r.width - 230, Math.max(8, cx - r.left + 12))}px`; tip.style.top = `${Math.max(8, cy - r.top - 30)}px`; } else tip.hidden = true;
  }

  function wire(cv, st) {
    const ptrs = new Map(); let pinchD = 0, pinchDist = dist, pmx = 0, pmy = 0, hold = null;
    const cd = v => clamp(v, ent ? ent.L * 0.35 : 20, ent ? ent.L * 2.6 : 200), cancelHold = () => { if (hold) { clearTimeout(hold); hold = null; } };
    const begin = (x, y) => { startX = x; startY = y; startYaw = yawDeg; startElev = elevDeg; };
    const orbit = (x, y) => { yawDeg = ((startYaw - (x - startX) * 0.45 + 540) % 360) - 180; elevDeg = clamp(startElev + (y - startY) * 0.35, 3, 84); syncOrbit(); updateCamera(); render(); };
    const two = () => { const [a, b] = [...ptrs.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; };
    cv.addEventListener('pointerdown', e => {
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { cv.setPointerCapture(e.pointerId); } catch (_) {}
      if (ptrs.size >= 2) { cancelHold(); dragFrom = null; dragging = false; moved = true; tipFor(null); const t = two(); pinchD = t.d; pinchDist = dist; pmx = t.mx; pmy = t.my; startYaw = yawDeg; startElev = elevDeg; return; }
      moved = false; const id = hitZone(e.clientX, e.clientY), sel = armedAmt(), wt = id && lastLoads ? lastLoads[id] || 0 : 0, can = id && !sel && wt > 0;
      dragFrom = null; dragging = true; begin(e.clientX, e.clientY);
      const z = id && lastAc.zones.find(q => q.id === id);
      if (can && e.pointerType !== 'touch') { dragFrom = id; dragging = false; tipFor(id, e.clientX, e.clientY, `Move ${lastFmt(z, wt)}`); }
      else if (can) hold = setTimeout(() => { hold = null; if (moved || ptrs.size !== 1) return; dragFrom = id; dragging = false; if (navigator.vibrate) { try { navigator.vibrate(15); } catch (_) {} } tipFor(id, startX, startY, `Move ${lastFmt(z, wt)}: drag to another zone`); }, 380);
    });
    cv.addEventListener('pointermove', e => {
      if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptrs.size >= 2) { const t = two(); dist = cd(pinchDist * pinchD / t.d); yawDeg = ((startYaw - (t.mx - pmx) * 0.45 + 540) % 360) - 180; elevDeg = clamp(startElev + (t.my - pmy) * 0.35, 3, 84); syncOrbit(); updateCamera(); render(); return; }
      if (Math.hypot(e.clientX - startX, e.clientY - startY) > (e.pointerType === 'touch' ? 8 : 5)) { moved = true; if (!dragFrom) cancelHold(); }
      if (dragFrom) { const id = hitZone(e.clientX, e.clientY), z = lastAc.zones.find(q => q.id === dragFrom); tipFor(id, e.clientX, e.clientY, `Move ${lastFmt(z, lastLoads[dragFrom] || 0)}`); return; }
      if (dragging) { if (moved) orbit(e.clientX, e.clientY); return; }
      if (e.pointerType === 'touch') return;
      const id = hitZone(e.clientX, e.clientY), a = armedAmt(); tipFor(id, e.clientX, e.clientY, a > 0 && id ? `Tap to add +${lastFmt(lastAc.zones.find(q => q.id === id), a)}` : '');
    });
    const end = e => {
      const wasPinch = ptrs.size >= 2; ptrs.delete(e.pointerId); cancelHold();
      if (wasPinch) { pinchD = 0; dragging = ptrs.size === 1; moved = true; const r = [...ptrs.values()][0]; if (r) begin(r.x, r.y); return; }
      if (dragFrom) { const id = hitZone(e.clientX, e.clientY); if (moved && id && id !== dragFrom && API()) API().transfer(dragFrom, id); dragFrom = null; tipFor(null); return; }
      const tap = dragging && !moved; dragging = false;
      if (tap) { const id = hitZone(e.clientX, e.clientY), k = armedKind(); if (id && k && API()) { API().add(k, id); tipFor(id, e.clientX, e.clientY, 'Added'); } }
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); cancelHold(); dragging = false; dragFrom = null; pinchD = 0; tipFor(null); });
    cv.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch' && !dragging && !dragFrom) tipFor(null); });
    cv.addEventListener('wheel', e => { e.preventDefault(); dist = cd(dist * Math.exp(e.deltaY * 0.0012)); updateCamera(); render(); }, { passive: false });
    const reset = () => go('iso'); cv.addEventListener('dblclick', reset);
    // dragging a block out of the tray: the tray's own code only knows the 2D zones, so the 3D view follows the same pointer
    let td = null; const over = e => { const r = cv.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
    document.addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('[data-fblock]'); td = b ? { k: b.dataset.fblock, x: e.clientX, y: e.clientY, moved: false } : null; });
    document.addEventListener('pointermove', e => { if (!td) return; if (Math.hypot(e.clientX - td.x, e.clientY - td.y) > 6) td.moved = true; if (!td.moved || $('fl-view3d').hidden) return; const id = over(e) ? hitZone(e.clientX, e.clientY) : null, a = API(); tipFor(id, e.clientX, e.clientY, id && a ? `Drop +${lastFmt(lastAc.zones.find(q => q.id === id), a.amount(td.k))}` : ''); });
    document.addEventListener('pointerup', e => { const t = td; td = null; if (!t || !t.moved || $('fl-view3d').hidden || !over(e)) return; const id = hitZone(e.clientX, e.clientY); if (id && API()) API().add(t.k, id); tipFor(null); });
    document.addEventListener('pointercancel', () => { td = null; });
    $('fl3-orbit').addEventListener('input', ev => { yawDeg = +ev.target.value; syncOrbit(); updateCamera(); render(); });
    document.querySelectorAll('#fl3-cams [data-cam]').forEach(b => b.addEventListener('click', () => go(b.dataset.cam)));
    document.querySelectorAll('#fl3-zoom [data-zoom3d]').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.zoom3d === 'fit') go('iso');
      else zoomBy(Number(b.dataset.zoom3d));
    }));
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => resize()).observe(st);
  }
  function go(name) {
    const p = PRESETS[name]; if (!p || !ent) return;
    yawDeg = p.yaw; elevDeg = p.elev; dist = ent.L * p.d;
    document.querySelectorAll('#fl3-cams [data-cam]').forEach(b => b.classList.toggle('active', b.dataset.cam === name));
    syncOrbit(); updateCamera(); render();
  }
  function zoomBy(direction) {
    if (!camera || !ent || !direction) return;
    dist = clamp(dist * (direction > 0 ? 0.87 : 1 / 0.87), ent.L * 0.35, ent.L * 2.6);
    updateCamera();
    render();
  }

  /* ---------------- init and live state ---------------- */
  function init(ac) {
    lastAc = ac; const st = $('fl3-stage'), cv = $('fl3-canvas'); if (!st || !cv) return;
    if (!initialized) {
      try { renderer = new T.WebGLRenderer({ canvas: cv, antialias: true }); } catch (err) { st.innerHTML = '<p class="offline3d">3D is not supported on this device \u2014 switch to <b>2D Profile</b>.</p>'; return; }
      scene = new T.Scene(); inner = new T.Scene(); camera = new T.PerspectiveCamera(35, 16 / 9, 0.5, 7000);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); if (T.sRGBEncoding) renderer.outputEncoding = T.sRGBEncoding;
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.autoClear = false; cv.style.touchAction = 'none';
      hemi = new T.HemisphereLight(0xffffff, 0x666666, 0.6); sun = new T.DirectionalLight(0xffffff, 1.2); sun.position.set(-60, 95, 70); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.08;
      Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 1, far: 420 }); fill = new T.DirectionalLight(0xBAE6FD, 0.3); fill.position.set(60, 40, -60); scene.add(hemi, sun, sun.target, fill);
      ihemi = new T.HemisphereLight(0xffffff, 0x666666, 0.7); isun = new T.DirectionalLight(0xffffff, 1.0); isun.position.set(-60, 95, 70); inner.add(ihemi, isun);
      raycaster = new T.Raycaster(); pointer = new T.Vector2(); wire(cv, st); initialized = true;
      window.addEventListener('tod-change', () => { if (initialized && ((window.FleetScene && FleetScene.tod) || 'day') !== todKey) { buildEnv(); render(); } });
    }
    if (!zoneBtn) {
      zoneBtn = document.createElement('button'); zoneBtn.type = 'button'; zoneBtn.style.cssText = 'position:absolute;top:10px;right:10px;z-index:5;padding:6px 12px;font:600 12px/1.2 inherit;font-family:inherit;color:#0F4C81;background:#fff;border:1px solid #CBD5E1;border-radius:8px;cursor:pointer;min-height:32px';
      zoneBtn.addEventListener('click', () => { showZones = !showZones; syncZoneBtn(); refresh(lastAc, lastE, lastLoads, hoverId, dragFrom); render(); }); st.appendChild(zoneBtn); syncZoneBtn();
    }
    Env3D.todBar($('fl-tray'), $('fl-tab3d'));
    if (!envGroup) buildEnv();
    useAircraft(ac);
  }
  function syncZoneBtn() { if (!zoneBtn) return; zoneBtn.textContent = showZones ? 'Hide payload boxes' : 'Show payload boxes'; zoneBtn.setAttribute('aria-pressed', String(!showZones)); }
  function useAircraft(ac) {
    const en = buildAircraft(ac); if (ent && ent !== en) ent.rig.visible = ent.irig.visible = false;
    const changed = ent !== en; ent = en; en.rig.visible = en.irig.visible = true; if (!en.ruler) { en.ruler = new T.Group(); const mat = new T.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.9 }), ax = new T.Mesh(new T.PlaneGeometry(en.L, 0.3), mat); ax.rotation.x = -Math.PI / 2; ax.position.set(en.L / 2 - en.xo, 0.05, 0); en.ruler.add(ax); for (let v = 0; v <= en.L; v += 10) { const t = new T.Mesh(new T.PlaneGeometry(0.28, 1.6), mat); t.rotation.x = -Math.PI / 2; t.position.set(v - en.xo, 0.05, 0); en.ruler.add(t); } en.rig.add(en.ruler); }
    sun.target.position.set(0, 0, 0); isun.target && isun.target.position.set(0, 0, 0);
    if (changed) { curPitch = tgtPitch = 0; curCg = tgtCg = lastE ? lastE.cgArm : ac.oewArm; buildLabels(); const p = PRESETS.iso; dist = en.L * p.d; yawDeg = p.yaw; elevDeg = p.elev; syncOrbit(); }
    updateCamera(); applyTransforms(); resize();
  }

  function refresh(ac, e, loads, hlA = null, hlB = null) {
    if (!ent || !ac || !loads) return;
    ac.zones.forEach(z => {
      const zn = ent.zones[z.id], card = cards[z.id], wt = loads[z.id] || 0, f = clamp(wt / z.max, 0, 1), over = wt > z.max + 1e-6, act = z.id === hlA || z.id === hlB, col = act ? 0x0284C7 : over ? 0xB91C1C : zn.base;
      zn.boxes.forEach(({ mesh, wire }) => { mesh.material.color.setHex(col); wire.material.color.setHex(act ? 0x38BDF8 : col); mesh.material.opacity = act ? 0.34 : wt > 0 ? 0.2 : 0.1; wire.material.opacity = act ? 1 : wt > 0 ? 0.95 : 0.6; if (!showZones && !act) mesh.material.opacity = 0; wire.visible = showZones || act; });
      if (zn.kind === 'pax' && zn.extra) { zn.extra.userData.set(Math.min(Math.round(wt), z.max)); zn.extra.visible = true; }
      if (zn.kind === 'cargo' && zn.extra) { const n = wt <= 0 ? 0 : Math.min(zn.extra.userData.cap, Math.max(1, Math.ceil(f * zn.extra.userData.cap))); zn.extra.userData.set(n); zn.extra.visible = true; zn.extra.children[0].material.emissive.setHex(over ? 0x7F1D1D : 0x000000); }
      zn.fills.forEach(fl => { fl.liq.visible = wt > 0; if (wt > 0) { fl.liq.geometry.dispose(); fl.liq.geometry = prism(fillOf(fl.st, f)); fl.liq.material.color.setHex(over ? 0xDC2626 : 0x3B82F6); fl.liq.material.emissive.setHex(over ? 0x7F1D1D : 0x1E3A8A); } });
      if (card) { const w = card.querySelector(`[data-z3wt="${z.id}"]`); if (w) w.textContent = lastFmt(z, wt); card.classList.toggle('loaded', wt > 0); if (!showZones) card.hidden = true; card.classList.toggle('active', act); card.classList.toggle('over', over); }
    });
  }

  function update(ac, e, loads, fmtW) {
    lastAc = ac; lastE = e; lastLoads = Object.assign({}, loads); if (fmtW) lastFmt = fmtW;
    if (!initialized) return;
    if (!ent || ent.ac.id !== ac.id) useAircraft(ac);
    const s = ent.mod.spec;
    tgtPitch = -T.MathUtils.degToRad(e.pitch); tgtCg = e.cgArm;   // the CG slice lives in the aircraft frame, where an x position is the arm
    ent.cgA.children.forEach(ch => { if (ch.userData && ch.userData.tint) ch.material.color.setHex(e.cgOut ? 0xB91C1C : 0x15803D); });
    [ent.plumb, ent.ret].forEach(o => o.material.color.setHex(e.cgOut ? 0xB91C1C : 0x15803D)); ent.cgA.children.filter(c => c.isMesh && c.geometry.type === 'PlaneGeometry').forEach(c => c.material.color.setHex(e.cgOut ? 0xB91C1C : 0x15803D)); ent.cgA.children.filter(c => c.isLineSegments).forEach(c => c.material.color.setHex(e.cgOut ? 0xB91C1C : 0x15803D));
    const a0 = ac.lemac + e.fwd / 100 * ac.mac, a1 = ac.lemac + e.aft / 100 * ac.mac;
    ent.rails.forEach(b => { b.scale.y = Math.max(0.05, a1 - a0); b.position.x = (a0 + a1) / 2; }); ent.caps.forEach(c => { c[0].position.x = a0; c[1].position.x = a1; }); ent.cross[0].position.x = a0; ent.cross[1].position.x = a1;
    refresh(ac, e, loads, hoverId, dragFrom);
    const set = (id, t, c) => { const el = $(id); if (el) { el.textContent = t; if (c !== undefined) el.className = `hud3d-item ${c}`; } };
    set('fl3-cg', `CG ${e.cg.toFixed(1)}% MAC`, e.cgOut ? 'bad-txt' : 'ok-txt'); set('fl3-wt', `${lastFmt({ kind: 'tow' }, e.tow)} / ${lastFmt({ kind: 'tow' }, ac.mtow)}`, e.wOver ? 'bad-txt' : '');
    set('fl3-pitch', e.tailSit ? 'TAIL SITTING' : `${e.pitch >= 0 ? 'TAIL DOWN' : 'NOSE DOWN'} ${Math.abs(e.pitch).toFixed(1)} deg`);
    updateLabels(); anim();
  }
  function setTab(on) {
    if (!on) return; if (!initialized && lastAc) init(lastAc); else if (initialized && lastAc && (!ent || ent.ac.id !== lastAc.id)) useAircraft(lastAc);
    resize(); if (lastAc && lastE) update(lastAc, lastE, lastLoads, lastFmt);
  }
  return { init, update, setTab, resize };
})();