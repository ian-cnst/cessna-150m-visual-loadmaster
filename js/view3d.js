/* Procedural Three.js 3D inspection view wired to Physics.compute() and Physics.pitch().
   Everything is modelled in real inches (1 world unit = 20 in): X = (station - main gear) / 20,
   Y = height above ground / 20, Z = inches left of the centreline / 20 (pilot's seat is +Z).
   The airplane pivots about the main-gear ground contact, so the 3D zones, stations and CG
   line up with the 2D profile. */
const View3D = (() => {
  const U = 20;            // inches per world unit
  const ENV_K = U / 39.3701;
  const PIN_STRIPE = false;  // thin navy line under the red cheat line
  const REF_Y = 0.9;       // height of the CG envelope rails (under the belly)
  const RUNWAY_D = 60 * ENV_K;
  const RULER_Z = 12.2;    // station ruler offset from the centreline
  const TARGET = { x: 2.0, y: 2.3, z: 0 };
  const PRESETS = {
    side: { yaw: 0,   elev: 5,  dist: 27 },
    iso:  { yaw: -34, elev: 18, dist: 31 },
    rear: { yaw: 142, elev: 16, dist: 31 },
    top:  { yaw: 0,   elev: 80, dist: 37 }
  };
  const MIN_CAM_DIST = 14, MAX_CAM_DIST = 52;

  /* Payload zones as boxes in inches: station range, height range, lateral range (+Z = left seat). */
  const ZONE_BOXES = {
    crew: [{ s0: 26, s1: 52, y0: 26, y1: 64, z0: 1,   z1: 19 }],
    pax:  [{ s0: 26, s1: 52, y0: 26, y1: 64, z0: -19, z1: -1 }],
    fwd:  [{ s0: 53, s1: 76, y0: 26, y1: 66, z0: -16, z1: 16 }],
    aft:  [{ s0: 77, s1: 98, y0: 27, y1: 58, z0: -13, z1: 13 }],
    fuel: [{ s0: 24, s1: 62, y0: 82, y1: 88, z0: 22,  z1: 100 }, { s0: 24, s1: 62, y0: 82, y1: 88, z0: -100, z1: -22 }]
  };
  const ZONE_ANCHOR = { crew: [39, 70, 10], pax: [39, 70, -10], fwd: [64, 70, 0], aft: [88, 62, 0], fuel: [43, 95, 0] };

  /* Fuselage cross-sections: [station, top height, bottom height, half width, superellipse exponent]. */
  const KEYS = [
    [-44, 57.5, 38.5, 11.5, 2], [-36, 60, 37, 13, 2.2], [-20, 63, 30, 17, 2.3], [0, 64.5, 24.5, 18.5, 2.4],
    [9, 65.5, 24, 19.5, 2.6], [23, 81, 24, 19.5, 3], [67, 81, 24, 19.5, 3], [93, 64, 24.5, 17, 2.8],
    [104, 62, 27, 15, 2.5], [140, 59, 33, 11, 2.2], [180, 56, 39, 8, 2.1], [206, 54.5, 42, 5.5, 2], [232, 53, 47, 2.6, 2]
  ];
  const prof = sta => {
    let i = 0;
    while (i < KEYS.length - 2 && sta > KEYS[i + 1][0]) i++;
    const a = KEYS[i], b = KEYS[i + 1];
    const t = Math.min(1, Math.max(0, (sta - a[0]) / (b[0] - a[0])));
    const m = k => a[k] + (b[k] - a[k]) * t;
    return { top: m(1), bot: m(2), hw: m(3), e: m(4) };
  };

  let renderer, scene, inner, innerFrame, camera, envGroup, hemiLight, fillLight, todKey = null, rulerGroup, airframe, noseWheelGrp, keyLight;
  let cgAnchor, cgPlane, cgFrame, plumbLine, groundReticle;
  let envBars = [], fwdCaps = [], fwdCrossBar;
  let zones = {};          // id -> { boxes:[{mesh,wire}], fills:[mesh], figure, anchor }
  let hitMeshes = [];
  let raycaster, pointer;
  let labelLayer, cgEl, datumEl, pivotEl, tickEls = [], zoneCardEls = {};
  let yawDeg = -34, elevDeg = 18, camDist = 31;
  let curPitchRad = 0, targetPitchRad = 0, curSquat = 0, targetSquat = 0, curCgX = 0, targetCgX = 0;
  let curCgSta = 32.53, curCgOk = true, rafId = null, LK = 1, showZones = true, zoneBtn = null;
  let dragging = false, moved = false, startX = 0, startY = 0, startYaw = 0, startElev = 0;
  let dragZoneFrom = null, hoverZoneId = null;
  let initialized = false, lastAc = null, lastLoads = null;
  const tmpVec = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;

  const staX = (ac, sta) => (sta - ac.gear) / U;
  const pt = (ac, sta, h, z = 0) => new THREE.Vector3(staX(ac, sta), h / U, z / U);
  const srgb = tex => {
    if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    else if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    return tex;
  };
  const shadowed = o => { o.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; };

  function disposeTree(o) {
    o.traverse(c => {
      if (c.geometry) c.geometry.dispose();
      const mats = c.material ? (Array.isArray(c.material) ? c.material : [c.material]) : [];
      mats.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
    });
  }

  /* ---------- tabs, camera, sizing ---------- */
  function setTab(mode) {
    const is3d = mode === '3d';
    const tab2d = $('tab2d'), tab3d = $('tab3d'), view2d = $('view2d'), view3d = $('view3d'), hint = $('visHint');
    if (!tab2d || !tab3d) return;
    tab2d.setAttribute('aria-selected', String(!is3d));
    tab3d.setAttribute('aria-selected', String(is3d));
    view2d.hidden = is3d;
    view3d.hidden = !is3d;
    const zoom2d = $('zoom2d');
    if (zoom2d) zoom2d.hidden = is3d;
    if (hint) {
      hint.textContent = is3d
        ? 'Drag a block onto a 3D zone (or tap a block then tap a 3D zone) to load weight, or drag one loaded 3D zone onto another to move its weight. Drag to orbit (one finger on a phone), use the Zoom controls, scroll or pinch to zoom. On a touch screen, press and hold a loaded zone to move its weight.'
        : 'Type a weight for each block, then drag a block onto a zone, or tap a block and then tap a zone. Drag a loaded zone onto another zone to move all of its weight, or use Move payload below the manifest for a partial amount.';
    }
    if (is3d) {
      if (!initialized && lastAc) init(lastAc);
      resize();
      if (lastAc && lastLoads) update(lastAc, lastLoads);
    }
  }

  function updateCamera() {
    if (!camera) return;
    const yaw = THREE.MathUtils.degToRad(yawDeg), elev = THREE.MathUtils.degToRad(elevDeg);
    const fit = Math.max(1, 1.5 / camera.aspect);           // back off on tall / narrow stages
    const d = camDist * fit;
    camera.position.set(
      TARGET.x + Math.sin(yaw) * Math.cos(elev) * d,
      TARGET.y + Math.sin(elev) * d,
      TARGET.z + Math.cos(yaw) * Math.cos(elev) * d
    );
    camera.lookAt(TARGET.x, TARGET.y, TARGET.z);
    camera.updateMatrixWorld(true);                          // labels project with this matrix, so refresh it first
    if (rulerGroup) rulerGroup.position.z = camera.position.z >= 0 ? RULER_Z : -RULER_Z;
    updateLabels();
  }

  function zoomBy(direction) {
    if (!camera || !direction) return;
    camDist = Math.max(MIN_CAM_DIST, Math.min(MAX_CAM_DIST, camDist * (direction > 0 ? 0.87 : 1 / 0.87)));
    updateCamera();
    render();
  }

  function resetCamera() {
    const p = PRESETS.iso;
    yawDeg = p.yaw;
    elevDeg = p.elev;
    camDist = p.dist;
    document.querySelectorAll('#view3d [data-cam]').forEach(b => b.classList.toggle('active', b.dataset.cam === 'iso'));
    syncOrbitUI();
    updateCamera();
    render();
  }

  function resize() {
    const stage = $('stage3d');
    if (!renderer || !camera || !stage || stage.clientWidth === 0) return;
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    updateCamera();
    render();
  }

  function render() {
    if (!renderer || !scene || !camera) return;
    renderer.clear();
    renderer.render(scene, camera);
    if (inner && innerFrame) { renderer.clearDepth(); renderer.render(inner, camera); }   // people, baggage and fuel draw on top of the skin
  }

  function scheduleAnim() {
    if (rafId !== null) return;
    const step = () => {
      const dP = targetPitchRad - curPitchRad, dS = targetSquat - curSquat, dC = targetCgX - curCgX;
      if (Math.abs(dP) < 1e-4 && Math.abs(dS) < 1e-4 && Math.abs(dC) < 1e-4) {
        curPitchRad = targetPitchRad; curSquat = targetSquat; curCgX = targetCgX;
        applyTransforms(); render(); rafId = null; return;
      }
      curPitchRad += dP * 0.2; curSquat += dS * 0.2; curCgX += dC * 0.22;
      applyTransforms(); render();
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
  }

  function applyTransforms() {
    if (!airframe) return;
    airframe.rotation.z = curPitchRad;
    if (innerFrame) innerFrame.rotation.z = curPitchRad;
    if (noseWheelGrp) noseWheelGrp.position.y = -curSquat;
    if (cgAnchor) cgAnchor.position.x = curCgX;
    if (cgAnchor && plumbLine && groundReticle && tmpVec) {
      airframe.updateMatrixWorld(true);
      cgAnchor.getWorldPosition(tmpVec);
      const dropH = Math.max(0.05, tmpVec.y - 0.015);
      plumbLine.scale.y = dropH;
      plumbLine.position.set(tmpVec.x, 0.015 + dropH / 2, 0);
      groundReticle.position.set(tmpVec.x, 0.014, 0);
    }
    updateLabels();
  }

  /* ---------- picking and loading ---------- */
  /* A zone is picked by its weight card first (what the person aims at), then by the 3D box behind the pointer.
     With the boxes hidden nothing can be picked, so nothing can be dropped. */
  function hitTestZone(clientX, clientY) {
    const canvas = $('canvas3d');
    if (!showZones || !raycaster || !camera || !canvas) return null;
    for (const id of Object.keys(zoneCardEls)) {
      const card = zoneCardEls[id];
      if (!card || card.hidden) continue;
      const r = card.getBoundingClientRect(), pad = 3;
      if (clientX >= r.left - pad && clientX <= r.right + pad && clientY >= r.top - pad && clientY <= r.bottom + pad) return id;
    }
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(hitMeshes, false);
    return hits.length ? hits[0].object.userData.zoneId : null;
  }

  function setHoverZone(zoneId, clientX, clientY, actionPrefix = '') {
    hoverZoneId = zoneId;
    if (lastAc && lastLoads) refreshZoneVisuals(lastAc, lastLoads, zoneId, dragZoneFrom);
    render();
    const tip = $('tip3d'), canvas = $('canvas3d');
    if (!tip || !canvas) return;
    if (zoneId && lastAc && lastLoads) {
      const rect = canvas.getBoundingClientRect();
      const zMeta = ZONES.find(z => z.id === zoneId);
      const wt = lastLoads[zoneId] || 0;
      const prefix = actionPrefix ? `${actionPrefix} → ` : '';
      tip.hidden = false;
      tip.textContent = `${prefix}${zMeta ? zMeta.name : zoneId} · Arm ${fmt(lastAc.arms[zoneId], 1)} in · ${fmt(wt)} lbs`;
      tip.style.left = `${Math.min(rect.width - 210, Math.max(8, clientX - rect.left + 12))}px`;
      tip.style.top = `${Math.max(8, clientY - rect.top - 30)}px`;
    } else hideTip();
  }

  function pushInput(input, value) {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }
  const currentLoad = (id, input) => (lastLoads && typeof lastLoads[id] === 'number') ? lastLoads[id] : (parseFloat(input && input.value) || 0);

  function commitZoneDelta(zoneId, delta) {
    if (!zoneId || !delta || delta <= 0) return;
    const input = document.querySelector(`[data-input="${zoneId}"]`);
    if (input) pushInput(input, +(currentLoad(zoneId, input) + delta).toFixed(1));
  }

  function transferZoneWeight(fromId, toId) {
    if (!fromId || !toId || fromId === toId) return;
    const fromInput = document.querySelector(`[data-input="${fromId}"]`);
    const toInput = document.querySelector(`[data-input="${toId}"]`);
    if (!fromInput || !toInput) return;
    const wt = currentLoad(fromId, fromInput);
    if (wt <= 0) return;
    const toCur = currentLoad(toId, toInput);
    pushInput(fromInput, 0);
    pushInput(toInput, +(toCur + wt).toFixed(1));
  }

  function getSelectedBlockWeight() {
    const activeBtn = document.querySelector('[data-block][aria-pressed="true"]');
    if (!activeBtn) return 0;
    const w = View.blockWeight(+activeBtn.dataset.block);
    return w > 0 ? w : 0;
  }

  /* ---------- screen-space labels ---------- */
  function projectToStage(wx, wy, wz, w, h) {
    tmpVec.set(wx, wy, wz).project(camera);
    if (tmpVec.z > 1) return null;
    return { x: (tmpVec.x * 0.5 + 0.5) * w, y: (-tmpVec.y * 0.5 + 0.5) * h };
  }

  function placeBadge(el, p, w, h, offsetY = 0) {
    if (!el) return;
    if (!p || p.x < -30 || p.x > w + 30 || p.y < 8 || p.y > h - 4) { el.hidden = true; return; }
    el.hidden = false;
    const cx = Math.max(66, Math.min(w - 66, p.x)), cy = Math.max(38, Math.min(h - 14, p.y + offsetY));
    el.style.transform = `translate(-50%, -50%) translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px)`;
  }

  function updateLabels() {
    const stage = $('stage3d');
    if (!labelLayer || !camera || !lastAc || !stage || stage.clientWidth === 0 || !tmpVec) return;
    const w = stage.clientWidth, h = stage.clientHeight;
    const frontSign = camera.position.z >= 0 ? 1 : -1;
    const isTop = elevDeg > 52;
    if (airframe) airframe.updateMatrixWorld(true);

    if (cgAnchor && cgEl) {
      tmpVec.set(0, 4.6, isTop ? -frontSign * 2.4 : 0);
      cgAnchor.localToWorld(tmpVec);
      tmpVec.project(camera);
      const p = tmpVec.z <= 1 ? { x: (tmpVec.x * 0.5 + 0.5) * w, y: (-tmpVec.y * 0.5 + 0.5) * h } : null;
      cgEl.textContent = `CG ${fmt(curCgSta, 2)} in`;
      cgEl.className = `lbl3d lbl3d-cg ${curCgOk ? 'ok' : 'bad'}`;
      placeBadge(cgEl, p, w, h, -10);
    }

    // zone cards: project, then nudge apart so they never sit on top of each other
    if (airframe) {
      const shown = [];
      // cards shrink as the camera pulls back so they stay clear of the aircraft: full size when close,
      // name + weight only (smaller) when zoomed out
      const cs = Math.max(0.52, Math.min(1, 26 / camDist));
      const compact = cs < 0.86;
      Object.keys(zones).forEach(id => {
        const card = zoneCardEls[id];
        if (!card) return;
        tmpVec.copy(zones[id].anchor).applyMatrix4(airframe.matrixWorld).project(camera);
        const sx = (tmpVec.x * 0.5 + 0.5) * w, sy = (-tmpVec.y * 0.5 + 0.5) * h;
        if (!showZones || tmpVec.z > 1 || sx < 24 || sx > w - 24 || sy < 36 || sy > h - 42) { card.hidden = true; return; }
        card.hidden = false;
        const armEl = card.querySelector('.z3-arm'); if (armEl) armEl.style.display = compact ? 'none' : '';
        shown.push({ card, sx, sy, cw: (card.offsetWidth || 90) * cs, ch: (card.offsetHeight || 44) * cs });
      });
      shown.sort((a, b) => a.sy - b.sy);
      for (let pass = 0; pass < 4; pass++) {
        for (let i = 0; i < shown.length; i++) for (let j = i + 1; j < shown.length; j++) {
          const a = shown[i], b = shown[j];
          if (Math.abs(a.sx - b.sx) < (a.cw + b.cw) / 2 && Math.abs(a.sy - b.sy) < (a.ch + b.ch) / 2) {
            b.sy = a.sy + (a.ch + b.ch) / 2 + 2;
          }
        }
      }
      if (cs < 0.72 && shown.length > 1) {
        // zoomed far out the aircraft is tiny: lay the cards out in one tidy row above it instead of on top of it
        shown.sort((p, q) => p.sx - q.sx);
        const gap = 4, total = shown.reduce((t, c) => t + c.cw + gap, -gap);
        const midX = shown.reduce((t, c) => t + c.sx, 0) / shown.length;
        const topY = Math.min(...shown.map(c => c.sy)) - 40;
        let x = Math.max(8, Math.min(w - 8 - total, midX - total / 2));
        const rowY = Math.max(70, topY);
        shown.forEach(c => { c.sx = x + c.cw / 2; c.sy = rowY; x += c.cw + gap; });
      }
      shown.forEach(s => {
        const y = Math.min(h - 44, s.sy);
        s.card.style.transform = `translate(-50%, -50%) translate(${s.sx.toFixed(1)}px, ${y.toFixed(1)}px) scale(${cs.toFixed(3)})`;
      });
    }

    let lastTickX = -999;
    tickEls.forEach(item => {
      const p = projectToStage(item.x, 0.02, frontSign * (RULER_Z + 0.35), w, h);
      if (!p || p.x < 24 || p.x > w - 24 || p.y < 36 || p.y > h - 34 || Math.abs(p.x - lastTickX) < 36) { item.el.hidden = true; return; }
      lastTickX = p.x;
      item.el.hidden = false;
      item.el.style.transform = `translate(-50%, -50%) translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
    });

    const badgeZ = frontSign * (RUNWAY_D / 2 + 0.3);
    const pivotPt = projectToStage(0, 0.24, badgeZ, w, h);
    const datumPt = projectToStage(staX(lastAc, 0), 0.05, badgeZ, w, h);
    let datumExtraY = 12;
    if (datumPt && pivotPt && Math.abs(datumPt.x - pivotPt.x) < 135 && Math.abs(datumPt.y - pivotPt.y) < 28) datumExtraY = -30;
    placeBadge(pivotEl, pivotPt, w, h, 14);
    placeBadge(datumEl, datumPt, w, h, datumExtraY);
  }

  /* ---------- textures ---------- */
  function makeSkyTexture() {
    const c = document.createElement('canvas');
    c.width = 16; c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#7DB9E2'); g.addColorStop(0.55, '#BFDDF0'); g.addColorStop(1, '#E4F1F9');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 16, 256);
    return srgb(new THREE.CanvasTexture(c));
  }

  /* Paint the fuselage skin per texel: cheat line, windows, belly. Each texel is traced back to its
     (station, height) on the lofted hull so the artwork follows the real shape. */
  const LO = [[-36, 41], [0, 40], [90, 41], [228, 49]], HI = [[-36, 50], [0, 50], [90, 49], [228, 53]];
  const lerpLine = (L, s) => {
    let i = 0;
    while (i < L.length - 2 && s > L[i + 1][0]) i++;
    const t = Math.min(1, Math.max(0, (s - L[i][0]) / (L[i + 1][0] - L[i][0])));
    return L[i][1] + (L[i + 1][1] - L[i][1]) * t;
  };

  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const band = (x, a, b, e) => sm(a - e, a + e, x) * (1 - sm(b - e, b + e, x));
  function makeFuselageTexture(staMin, staSpan) {
    const W = 2048, H = 512;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(W, H), d = img.data;
    const RED = [200, 32, 43], NAVY = [15, 76, 129], GLASS = [30, 44, 66], LINE = [140, 150, 164], BELLY = [205, 211, 219];
    for (let x = 0; x < W; x++) {
      const sta = staMin + (x + 0.5) / W * staSpan;
      const pr = prof(sta), mid = (pr.top + pr.bot) / 2, rad = (pr.top - pr.bot) / 2;
      const lo = lerpLine(LO, sta), hi = lerpLine(HI, sta);
      const fade = 1 - sm(212, 222, sta);
      for (let r = 0; r < H; r++) {
        const th = (1 - (r + 0.5) / H) * Math.PI * 2;
        const sn = Math.sin(th), cth = Math.cos(th), fl = sm(0.25, 0.4, Math.abs(cth));
        const hgt = mid + rad * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / pr.e);
        const col = [248, 250, 252];
        const mix = (t, k) => { col[0] += (t[0] - col[0]) * k; col[1] += (t[1] - col[1]) * k; col[2] += (t[2] - col[2]) * k; };
        mix(BELLY, 1 - sm(-0.75, -0.55, sn));
        if (PIN_STRIPE) mix(NAVY, band(hgt, lo - 3.4, lo - 1, 0.35) * fade);
        mix(RED, band(hgt, lo, hi, 0.45) * fade);
        mix(RED, 1 - sm(-38, -35, sta));                                                   // nose bowl
        // door outline and lower sill
        const edge = Math.max(
          (1 - sm(0, 0.45, Math.abs(sta - 31))) * band(hgt, 29, 64, 0.3),
          (1 - sm(0, 0.45, Math.abs(sta - 66.5))) * band(hgt, 29, 64, 0.3),
          (1 - sm(0, 0.35, Math.abs(hgt - 30))) * band(sta, 31, 66.5, 0.3));
        mix(LINE, edge * fl * 0.85);
        // glass with a light reflection toward the top edge
        const gl = [GLASS[0] + 26 * sm(66, 80, hgt), GLASS[1] + 30 * sm(66, 80, hgt), GLASS[2] + 34 * sm(66, 80, hgt)];
        mix(gl, band(sta, 9, 23.5, 0.6) * sm(65.5, 67, hgt) * sm(0, 0.12, sn));           // windshield
        mix(gl, band(sta, 35, 62, 0.5) * band(hgt, 64.5, 79, 0.5) * fl);                  // door window
        mix(gl, band(sta, 68, 92, 0.6) * sm(64.5, 66, hgt) * (1 - sm(pr.top - 2.5, pr.top - 1.5, hgt)) * fl); // rear window
        const k = (r * W + x) * 4;
        d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2]; d[k + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = srgb(new THREE.CanvasTexture(c));
    tex.anisotropy = 8;
    return tex;
  }

  /* ---------- geometry builders ---------- */
  function buildFuselage(ac, material) {
    const staMin = KEYS[0][0], staMax = KEYS[KEYS.length - 1][0], span = staMax - staMin;
    const segs = 48, stride = segs + 1, N = 110;
    const pos = [], uvs = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const sta = staMin + span * i / N, pr = prof(sta), mid = (pr.top + pr.bot) / 2, rad = (pr.top - pr.bot) / 2;
      for (let j = 0; j <= segs; j++) {
        const th = j / segs * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
        pos.push(staX(ac, sta), (mid + rad * Math.sign(s) * Math.pow(Math.abs(s), 2 / pr.e)) / U, pr.hw * Math.sign(c) * Math.pow(Math.abs(c), 2 / pr.e) / U);
        uvs.push(i / N, j / segs);
      }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < segs; j++) {
      const a = i * stride + j, b = a + 1, c = a + stride, e = c + 1;
      idx.push(a, c, b, b, c, e);
    }
    const f = pr => (pr.top + pr.bot) / 2 / U;
    const nose = pos.length / 3; pos.push(staX(ac, staMin), f(prof(staMin)), 0); uvs.push(0, 0.25);
    for (let j = 0; j < segs; j++) idx.push(nose, j + 1, j);
    const last = N * stride, tail = pos.length / 3; pos.push(staX(ac, staMax), f(prof(staMax)), 0); uvs.push(1, 0.25);
    for (let j = 0; j < segs; j++) idx.push(tail, last + j, last + j + 1);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, material);
  }

  /* NACA-style section: returns points around the profile with camber (chord units) and thickness (unit-t) parts. */
  const nacaT = x => 5 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
  const nacaC = (x, camber) => { const p = 0.4; return !camber ? 0 : (x < p ? camber / (p * p) * (2 * p * x - x * x) : camber / ((1 - p) ** 2) * ((1 - 2 * p) + 2 * p * x - x * x)); };
  function foilPoints(n, camber) {
    const xs = [];
    for (let i = 0; i <= n; i++) xs.push(0.5 * (1 - Math.cos(Math.PI * i / n)));
    const yt = nacaT, yc = x => nacaC(x, camber);
    const out = [];
    for (let i = n; i >= 0; i--) out.push({ x: xs[i], c: yc(xs[i]), t: yt(xs[i]) });
    for (let i = 1; i <= n; i++) out.push({ x: xs[i], c: yc(xs[i]), t: -yt(xs[i]) });
    return out;
  }

  /* Interpolated section of a half-span list at spanwise inches z. */
  function secAt(list, z) {
    z = Math.abs(z);
    let i = 0;
    while (i < list.length - 2 && z > list[i + 1].z) i++;
    const a = list[i], b = list[i + 1], t = b.z === a.z ? 0 : Math.min(1, Math.max(0, (z - a.z) / (b.z - a.z)));
    const m = k => a[k] + (b[k] - a[k]) * t;
    return { le: m('le'), chord: m('chord'), y: m('y'), thick: m('thick') };
  }
  /* Thin dark line along a control-surface hinge (and its end ribs), top and bottom skin. */
  function hingeLines(ac, list, camber, xf, z0, z1, mat) {
    const verts = [];
    const at = (z, x, face) => { const sc = secAt(list, z); return pt(ac, sc.le + sc.chord * x, sc.y + sc.chord * (nacaC(x, camber) + face * sc.thick * nacaT(x)) + face * 0.12, z); };
    [1, -1].forEach(side => [1, -1].forEach(face => {
      for (let z = z0; z < z1; z += 8) {
        const za = z, zb = Math.min(z1, z + 8);
        verts.push(at(side * za, xf, face), at(side * zb, xf, face));
      }
      [z0, z1].forEach(z => verts.push(at(side * z, xf, face), at(side * z, 0.97, face)));
    }));
    return new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(verts), mat);
  }

  /* Lofts a lifting surface through spanwise sections {z, le, chord, y, thick, col}; z in inches. */
  function buildSurface(ac, secs, foil, mat) {
    const M = foil.length, pos = [], col = [], idx = [];
    const white = new THREE.Color(0xF8FAFC), red = new THREE.Color(0xC8202B);
    secs.forEach(sc => {
      const cc = sc.red ? red : white;
      foil.forEach(f => {
        pos.push(staX(ac, sc.le + sc.chord * f.x), (sc.y + sc.chord * (f.c + sc.thick * f.t)) / U, sc.z / U);
        col.push(cc.r, cc.g, cc.b);
      });
    });
    for (let s = 0; s < secs.length - 1; s++) for (let k = 0; k < M; k++) {
      const a = s * M + k, b = s * M + (k + 1) % M, c = a + M, d = b + M;
      idx.push(a, c, b, b, c, d);
    }
    [[0, false], [secs.length - 1, true]].forEach(([s, flip]) => {
      const cIdx = pos.length / 3;
      let cx = 0, cy = 0, cz = 0;
      for (let k = 0; k < M; k++) { cx += pos[(s * M + k) * 3]; cy += pos[(s * M + k) * 3 + 1]; cz += pos[(s * M + k) * 3 + 2]; }
      pos.push(cx / M, cy / M, cz / M);
      const cc = secs[s].red ? red : white; col.push(cc.r, cc.g, cc.b);
      for (let k = 0; k < M; k++) { const a = s * M + k, b = s * M + (k + 1) % M; idx.push(...(flip ? [cIdx, a, b] : [cIdx, b, a])); }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, mat);
  }

  /* Cylinder between two world points. */
  function limb(a, b, r, mat, r2) {
    const dir = new THREE.Vector3().subVectors(b, a), len = dir.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r2 === undefined ? r : r2, r, len, 12), mat);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return m;
  }

  function makeWheel(r, width, mats) {
    const g = new THREE.Group(), R = r / U, Wd = width / U;
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(R, R, Wd, 28), mats.tire);
    tire.rotation.x = Math.PI / 2; g.add(tire);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.55, R * 0.55, Wd * 1.04, 20), mats.hub);
    hub.rotation.x = Math.PI / 2; g.add(hub);
    const pantGeo = new THREE.SphereGeometry(R * 1.05, 24, 16);
    pantGeo.scale(1.7, 0.85, 0.58);
    const pant = new THREE.Mesh(pantGeo, mats.white);
    pant.position.set(R * 0.12, R * 0.3, 0); g.add(pant);
    const trimGeo = new THREE.SphereGeometry(R * 1.06, 24, 8);
    trimGeo.scale(1.71, 0.15, 0.59);
    const trim = new THREE.Mesh(trimGeo, mats.red);
    trim.position.set(R * 0.12, R * 0.3, 0); g.add(trim);
    return shadowed(g);
  }

  /* ---------- payload models (inches -> world) ---------- */
  const ZONE_COL = { crew: 0x2563EB, pax: 0x0D9488, fwd: 0xB45309, aft: 0xEA580C, fuel: 0x0891B2 };
  const I3 = (x, y, z) => new THREE.Vector3(x / U, y / U, z / U);
  const stdMat = (color, o) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.7, metalness: 0 }, o || {}));
  const bx = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w / U, h / U, d / U), mat);
  const cyl = (r1, r2, h, mat, seg) => new THREE.Mesh(new THREE.CylinderGeometry(r1 / U, r2 / U, h / U, seg || 18), mat);
  const sph = (r, mat, sx, sy, sz) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r / U, 18, 14), mat); m.scale.set(sx || 1, sy || 1, sz || 1); return m; };
  const put = (o, x, y, z) => { o.position.copy(I3(x, y, z)); return o; };
  const limbI = (a, b, r, mat) => limb(I3(a[0], a[1], a[2]), I3(b[0], b[1], b[2]), r / U, mat);
  const ring = (R, t, mat, arc, rotY) => { const m = new THREE.Mesh(new THREE.TorusGeometry(R / U, t / U, 8, 28, arc || Math.PI * 2), mat); if (rotY) m.rotation.y = Math.PI / 2; return m; };

  /* See-through mode: remembers each material's own opacity so it can be restored. */
  function ghost(obj, on, a) {
    if (obj.userData.ghostOn === on) return;
    obj.userData.ghostOn = on;
    obj.traverse(c => {
      const ms = c.material ? (Array.isArray(c.material) ? c.material : [c.material]) : [];
      ms.forEach(m => {
        if (!m.userData.orig) m.userData.orig = { t: m.transparent, o: m.opacity, w: m.depthWrite };
        const o = m.userData.orig;
        m.transparent = on || o.t; m.opacity = on ? o.o * a : o.o; m.depthWrite = on ? false : o.w; m.needsUpdate = true;
      });
    });
  }

  /* Rounded box (inches) built from an extruded rounded rectangle. */
  function rbox(w, h, d, r, mat) {
    const bv = Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01) * 0.6, rr = Math.max(0.05, r - bv);
    const hw = w / 2 - bv, hh = h / 2 - bv, s = new THREE.Shape();
    s.moveTo(-hw + rr, -hh); s.lineTo(hw - rr, -hh); s.quadraticCurveTo(hw, -hh, hw, -hh + rr); s.lineTo(hw, hh - rr);
    s.quadraticCurveTo(hw, hh, hw - rr, hh); s.lineTo(-hw + rr, hh); s.quadraticCurveTo(-hw, hh, -hw, hh - rr);
    s.lineTo(-hw, -hh + rr); s.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
    const depth = Math.max(0.01, d - 2 * bv);
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelSegments: 3, curveSegments: 6 });
    g.translate(0, 0, -depth / 2); g.scale(1 / U, 1 / U, 1 / U);
    return new THREE.Mesh(g, mat);
  }

  /* Seated person in the left or right seat. Origin = hip on the seat cushion; nose is -X. */
  function makePerson(o, ac, zIn) {
    const g = new THREE.Group();
    const shirt = stdMat(o.shirt), pants = stdMat(o.pants), skin = stdMat(o.skin, { roughness: 0.6 }), hair = stdMat(o.hair, { roughness: 0.9 });
    const shoe = stdMat(o.shoe, { roughness: 0.5 }), dark = stdMat(0x0B0F14, { roughness: 0.35, metalness: 0.3 }), seatM = stdMat(0x3F4652, { roughness: 0.85 });
    const sleeve = o.long ? shirt : skin;

    g.add(put(rbox(16, 3.5, 16, 1.2, seatM), -1, -1.8, 0));
    const back = rbox(3.5, 22, 16, 1.2, seatM); put(back, 7.5, 11, 0); back.rotation.z = -0.2; g.add(back);
    g.add(put(rbox(9, 6, 14.5, 2, pants), 0, 3.2, 0), put(bx(10, 4.6, 10, seatM), 0, -5, 0));
    g.add(put(bx(1.2, 1.4, 15.5, stdMat(0x1F2937)), -2.4, 7.2, 0));                      // lap belt
    [-1, 1].forEach(sd => {
      const z = sd * 4.6;
      g.add(limbI([0, 3.2, z], [-14, 6.2, z], 3.1, pants), limbI([-14, 6.2, z], [-18.5, -2.4, z], 2.5, pants));
      g.add(put(rbox(9, 3.4, 5, 1.2, shoe), -21, -4.6, z));
    });

    const t = new THREE.Group(); t.rotation.z = -0.12; g.add(t);                            // torso leans with the seat back
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(8 / U, 6.8 / U, 20 / U, 22), shirt); torso.scale.set(0.58, 1, 1.05); t.add(put(torso, 0, 16, 0));
    [-1, 1].forEach(sd => t.add(put(sph(3.3, shirt), 0, 24.2, sd * 8.4)));
    t.add(put(cyl(2.1, 2.3, 3.2, skin), 0, 27.2, 0));
    t.add(put(sph(4.5, skin, 1, 1.12, 0.86), 0, 32.2, 0));
    t.add(put(sph(0.9, skin), -4.5, 31.4, 0));                                                // nose
    const cap = new THREE.Mesh(new THREE.SphereGeometry(4.7 / U, 18, 12, 0, Math.PI * 2, 0, o.cover), hair); cap.scale.set(1, 1.12, 0.9); t.add(put(cap, 0.4, 32.5, 0));

    if (o.pilot) {
      t.add(put(bx(3.2, 0.6, 3.6, stdMat(0xD4AF37, { metalness: 0.6, roughness: 0.35 })), 0, 25.7, 6.6), put(bx(3.2, 0.6, 3.6, stdMat(0xD4AF37, { metalness: 0.6, roughness: 0.35 })), 0, 25.7, -6.6));
      t.add(put(bx(0.7, 9, 1.9, stdMat(0x1E3A8A)), -4.8, 19.5, 0));                          // tie
      t.add(put(bx(1.1, 1.5, 7.2, dark), -4.1, 33.3, 0));                                     // sunglasses
      const band = ring(4.9, 0.5, dark, Math.PI, true); t.add(put(band, 0.2, 32.6, 0));       // headset
      [-1, 1].forEach(sd => { const cup = cyl(2.5, 2.5, 2, dark, 16); cup.rotation.x = Math.PI / 2; t.add(put(cup, 0.2, 32.3, sd * 4.9)); });
      t.add(limbI([0, 31.5, -5.3], [-4.2, 29.6, -2.8], 0.3, dark), put(sph(0.9, dark), -4.4, 29.5, -2.6));
    } else {
      [-1, 1].forEach(sd => t.add(put(sph(0.5, dark), -4.2, 33.1, sd * 1.9)));                // eyes
      t.add(put(sph(4.3, hair, 0.8, 1.35, 0.98), 2.7, 29.2, 0));                              // long hair
      t.add(put(bx(1.2, 6, 10.5, stdMat(0x0B5C70)), -4.8, 10.5, 0));                          // hoodie pocket
      t.add(put(sph(3.3, shirt, 1, 0.8, 1.7), 3.2, 26.4, 0));                                 // hood
    }

    const S = [2.9, 24, 8.4], E = [-3.5, 12.5, 9.7], H = o.pilot ? [-16, 17.5, 5.2] : [-10.5, 7.8, 6.2];
    [-1, 1].forEach(sd => {
      g.add(limbI([S[0], S[1], sd * S[2]], [E[0], E[1], sd * E[2]], 2.7, shirt), limbI([E[0], E[1], sd * E[2]], [H[0], H[1], sd * H[2]], 2.1, sleeve));
      g.add(put(sph(2.1, skin), H[0], H[1], sd * H[2]));
    });
    // control yoke
    g.add(limbI([-27, 20, 0], [-14.5, 16.8, 0], 1, stdMat(0x111827)));
    g.add(put(ring(5.2, 0.8, stdMat(0x111827), Math.PI * 2, true), -14.5, 17.2, 0));

    g.position.copy(pt(ac, 40, 31, zIn));
    g.visible = false;
    return g;
  }

  /* Baggage: a few recognizable items per area; more of them appear as the load nears the placard. */
  function makeCargo(ac, id, b) {
    const grp = new THREE.Group(), mats = [], items = [];
    grp.position.copy(pt(ac, (b.s0 + b.s1) / 2, 27.5, 0));
    const M = (c, o) => { const m = stdMat(c, o); mats.push(m); return m; };
    const item = (obj, x, y, z) => { put(obj, x, y, z); obj.visible = false; grp.add(obj); items.push(obj); };
    const handle = (m, y, w) => { const h = ring(w || 3.2, 0.45, m, Math.PI, true); h.position.copy(I3(0, y, 0)); return h; };
    if (id === 'fwd') {
      const duf = new THREE.Group(), dm = M(0x556B2F, { roughness: 0.95 }), blk = M(0x1F2937, { roughness: 0.8 });
      const body = cyl(6.5, 6.5, 20, dm, 24); body.rotation.x = Math.PI / 2; duf.add(body);
      [-10, 10].forEach(z => { const c = cyl(6.6, 6.6, 0.6, blk, 24); c.rotation.x = Math.PI / 2; duf.add(put(c, 0, 0, z)); });
      [-4.5, 4.5].forEach(z => duf.add(put(ring(6.7, 0.55, blk), 0, 0, z)));
      duf.add(handle(blk, 6.6, 4));
      item(duf, 4, 6.5, -6);
      const sc = new THREE.Group(), sm = M(0x9F1239, { roughness: 0.4, metalness: 0.1 });
      sc.add(rbox(8, 24, 12, 1.4, sm));
      [-2.6, 2.6].forEach(z => sc.add(put(bx(0.4, 22, 0.8, M(0x6B0F29)), -4.2, 0, z)));
      sc.add(put(bx(1, 1.2, 5, blk), 0, 12.8, 0));
      [-4.5, 4.5].forEach(z => { const w = cyl(1.3, 1.3, 1.4, blk, 12); w.rotation.x = Math.PI / 2; sc.add(put(w, 3, -12.3, z)); });
      item(sc, -5, 13.5, 10);
      const bp = new THREE.Group(), bm = M(0x1E40AF, { roughness: 0.85 });
      bp.add(rbox(7, 13, 11, 2.5, bm), put(rbox(2, 6, 8, 1, M(0x1D4ED8)), -4, -2.5, 0), put(bx(0.8, 10, 1.2, blk), -3.6, 0, 3), put(bx(0.8, 10, 1.2, blk), -3.6, 0, -3), handle(blk, 6.6, 2.4));
      item(bp, 4, 19.8, -6);
      const tb = new THREE.Group();
      tb.add(rbox(7, 8, 14, 2, M(0xEA580C, { roughness: 0.6 })), put(bx(0.6, 1, 8, blk), 0, 4.3, 0));
      item(tb, -9, 4, -4);
    } else {
      const bxm = M(0xC69C6D, { roughness: 0.95 }), kb = new THREE.Group();
      kb.add(rbox(12, 11, 13, 0.6, bxm), put(bx(12.2, 0.3, 2.4, M(0xE8D8B8)), 0, 5.6, 0), put(bx(0.3, 11, 2.4, M(0xE8D8B8)), -6.1, 0, 0));
      item(kb, 0, 5.5, -6);
      const tote = new THREE.Group(), tm = M(0x2563EB, { roughness: 0.8 });
      tote.add(rbox(9, 8, 11, 2.5, tm), put(handle(M(0x1E3A8A), 4, 3.8), 0, 4, 0));
      item(tote, 0, 4, 7);
      const roll = cyl(3.4, 3.4, 13, M(0x6B7280, { roughness: 0.95 }), 20); roll.rotation.x = Math.PI / 2;
      item(roll, 0, 14.4, -6);
      const kit = new THREE.Group(), km = M(0xDC2626, { roughness: 0.5 }), wh = M(0xF8FAFC);
      kit.add(rbox(6, 4, 9, 1, km), put(bx(0.3, 3, 1, wh), 0, 0, 0).translateY(2.1 / U), put(bx(0.3, 1, 3, wh), 0, 0, 0).translateY(2.1 / U));
      item(kit, -7.5, 2, 7);
    }
    return { grp, items, mats };
  }

  /* Wing tank: translucent aluminium shell with baffles and a liquid level that rises with the fuel load. */
  function makeTank(ac, b) {
    const grp = new THREE.Group();
    const w = b.s1 - b.s0, h = b.y1 - b.y0, d = b.z1 - b.z0;
    grp.position.copy(pt(ac, (b.s0 + b.s1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2));
    const shell = rbox(w, h, d, 1.5, stdMat(0xCBD5E1, { metalness: 0.6, roughness: 0.3, transparent: true, opacity: 0.22, depthWrite: false }));
    grp.add(shell, new THREE.LineSegments(new THREE.EdgesGeometry(shell.geometry, 25), new THREE.LineBasicMaterial({ color: 0x94A3B8 })));
    [0.25, 0.5, 0.75].forEach(f => grp.add(put(bx(w - 2, h - 1.2, 0.3, stdMat(0x94A3B8, { metalness: 0.5, transparent: true, opacity: 0.45 })), 0, 0, (f - 0.5) * d)));
    const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0);
    const liquid = new THREE.Mesh(g, stdMat(0x3B82F6, { roughness: 0.15, emissive: 0x1E3A8A, transparent: true, opacity: 0.88 }));
    liquid.userData = { fp: [(w - 2) / U, (d - 2) / U], full: (h - 1.6) / U };
    liquid.position.y = -(h - 1.6) / 2 / U;
    liquid.visible = false;
    grp.add(liquid);
    return { grp, shell: grp, liquid };
  }

  function makeZone(ac, id, boxes, color) {
    const zone = { boxes: [], fills: [], shells: [], cargo: null, figure: null, base: color, anchor: pt(ac, ...ZONE_ANCHOR[id]) };
    boxes.forEach(b => {
      const w = (b.s1 - b.s0) / U, h = (b.y1 - b.y0) / U, dz = (b.z1 - b.z0) / U;
      const cx = staX(ac, (b.s0 + b.s1) / 2), cy = (b.y0 + b.y1) / 2 / U, cz = (b.z0 + b.z1) / 2 / U;
      const geo = new THREE.BoxGeometry(w, h, dz);
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.12, depthWrite: false, depthTest: false }));
      mesh.position.set(cx, cy, cz);
      mesh.renderOrder = 10;
      mesh.userData = { zoneId: id };
      const wire = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.8, depthTest: false }));
      wire.renderOrder = 11;
      mesh.add(wire);
      zone.boxes.push({ mesh, wire });
      hitMeshes.push(mesh);
      airframe.add(mesh);
      if (id === 'fuel') {
        const tank = makeTank(ac, b);
        innerFrame.add(tank.grp);
        zone.fills.push(tank.liquid); zone.shells.push(tank.shell);
      }
    });
    if (id === 'fwd' || id === 'aft') { zone.cargo = makeCargo(ac, id, boxes[0]); innerFrame.add(zone.cargo.grp); }
    if (id === 'crew') zone.figure = makePerson({ shirt: 0xF8FAFC, pants: 0x1E293B, skin: 0xE0AC8B, hair: 0x2B1B12, shoe: 0x0B0F14, pilot: true, cover: 1.4 }, ac, 10);
    if (id === 'pax') zone.figure = makePerson({ shirt: 0x0E7490, pants: 0x3B5B8C, skin: 0xD9A57B, hair: 0x6B4423, shoe: 0xF1F5F9, long: true, cover: 1.75 }, ac, -10);
    if (zone.figure) innerFrame.add(zone.figure);
    return zone;
  }

  /* ---------- scene ---------- */
  function buildEnvironment(ac) {
    if (envGroup) { scene.remove(envGroup); disposeTree(envGroup); }
    envGroup = new THREE.Group();
    const g = ac.geo, HALF = RUNWAY_D / 2;
    todKey = (window.FleetScene && FleetScene.tod) || 'day';
    const world = Env3D.build(THREE, { tod: todKey, k: ENV_K, rw: HALF });
    envGroup.add(world.group); applyTod(world);

    const flat = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); envGroup.add(m); return m; };

    flat(new THREE.PlaneGeometry(0.1, RUNWAY_D), new THREE.MeshBasicMaterial({ color: 0x38BDF8 }), staX(ac, 0), 0.004, 0);
    flat(new THREE.PlaneGeometry(0.11, RUNWAY_D), new THREE.MeshBasicMaterial({ color: 0xFACC15 }), 0, 0.004, 0);

    const wedgeShape = new THREE.Shape();
    wedgeShape.moveTo(-0.28, 0); wedgeShape.lineTo(0.28, 0); wedgeShape.lineTo(0, 0.38); wedgeShape.closePath();
    const wedgeGeo = new THREE.ExtrudeGeometry(wedgeShape, { depth: 0.2, bevelEnabled: false });
    const wedgeMat = new THREE.MeshStandardMaterial({ color: 0x0F4C81, roughness: 0.4 });
    const wedgeEdge = new THREE.LineBasicMaterial({ color: 0xFACC15 });
    [-HALF + 0.15, HALF - 0.35].forEach(wz => {
      const wedge = new THREE.Mesh(wedgeGeo, wedgeMat);
      wedge.position.set(0, 0.005, wz);
      wedge.add(new THREE.LineSegments(new THREE.EdgesGeometry(wedgeGeo), wedgeEdge));
      envGroup.add(wedge);
    });

    rulerGroup = new THREE.Group();
    rulerGroup.position.z = RULER_Z;
    const xStart = staX(ac, g.range[0]), xEnd = staX(ac, g.range[1]);
    const rulerMat = new THREE.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.9 });
    const axis = new THREE.Mesh(new THREE.PlaneGeometry(xEnd - xStart, 0.05), rulerMat);
    axis.rotation.x = -Math.PI / 2; axis.position.set((xStart + xEnd) / 2, 0.004, 0); rulerGroup.add(axis);
    for (let v = Math.ceil(g.range[0] / g.tick) * g.tick; v <= g.range[1]; v += g.tick) {
      const tick = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.3), rulerMat);
      tick.rotation.x = -Math.PI / 2; tick.position.set(staX(ac, v), 0.004, 0); rulerGroup.add(tick);
    }
    envGroup.add(rulerGroup);

    plumbLine = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 8), new THREE.MeshBasicMaterial({ color: 0x15803D, transparent: true, opacity: 0.85 }));
    envGroup.add(plumbLine);
    groundReticle = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.2, 24), new THREE.MeshBasicMaterial({ color: 0x15803D, side: THREE.DoubleSide }));
    groundReticle.rotation.x = -Math.PI / 2; groundReticle.position.y = 0.006; envGroup.add(groundReticle);
    scene.add(envGroup);
  }

  /* sky, fog and light colours follow the shared time of day (the same switch as the 2D scene) */
  function applyTod(world) {
    if (!scene || !world) return;
    if (scene.background && scene.background.dispose) scene.background.dispose();
    scene.background = world.bg;
    scene.fog = new THREE.Fog(world.fog, 160 * ENV_K, 3600 * ENV_K);
    if (hemiLight) { hemiLight.color.setHex(world.hemi[0]); hemiLight.groundColor.setHex(world.hemi[1]); hemiLight.intensity = world.hemi[2] * LK; }
    if (keyLight) { keyLight.color.setHex(world.sun[0]); keyLight.intensity = world.sun[1] * LK * (world.night ? 1 : 1.05); keyLight.position.set(...world.sun[2]); keyLight.target.position.set(0, 0, 0); }
    if (fillLight) { fillLight.color.setHex(world.fill[0]); fillLight.intensity = world.fill[1] * LK; }
  }
  window.addEventListener('tod-change', () => { if (initialized && lastAc && ((window.FleetScene && FleetScene.tod) || 'day') !== todKey) { buildEnvironment(lastAc); applyTransforms(); render(); } });

  function buildAircraft3D(ac) {
    if (airframe) { scene.remove(airframe); disposeTree(airframe); }
    if (innerFrame) { inner.remove(innerFrame); disposeTree(innerFrame); }
    innerFrame = new THREE.Group(); inner.add(innerFrame);
    zones = {}; hitMeshes = []; envBars = []; fwdCaps = [];
    airframe = new THREE.Group();

    const mats = {
      white: new THREE.MeshStandardMaterial({ color: 0xF8FAFC, roughness: 0.3, metalness: 0.06 }),
      red: new THREE.MeshStandardMaterial({ color: 0xC8202B, roughness: 0.32, metalness: 0.08 }),
      metal: new THREE.MeshStandardMaterial({ color: 0xCBD5E1, roughness: 0.3, metalness: 0.62 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x1F2937, roughness: 0.55 }),
      tire: new THREE.MeshStandardMaterial({ color: 0x15191F, roughness: 0.85 }),
      hub: new THREE.MeshStandardMaterial({ color: 0xD1D5DB, roughness: 0.4, metalness: 0.5 }),
      skin: new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.04 }),
      surf: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.04, side: THREE.DoubleSide }),
      seat: new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65 })
    };
    const staMin = KEYS[0][0], staSpan = KEYS[KEYS.length - 1][0] - staMin;
    mats.skin.map = makeFuselageTexture(staMin, staSpan);

    airframe.add(shadowed(buildFuselage(ac, mats.skin)));

    // propeller: spinner, two tapered blades and a faint disc
    const hubX = staX(ac, -43), hubY = 47 / U;
    const spin = new THREE.LatheGeometry([[0, 0.58], [0.1, 0.55], [0.2, 0.46], [0.3, 0.3], [0.33, 0.12], [0.33, 0]].map(([r, y]) => new THREE.Vector2(r, y)), 28);
    spin.rotateZ(Math.PI / 2);
    const spinner = new THREE.Mesh(spin, mats.metal); spinner.position.set(hubX, hubY, 0); airframe.add(spinner);
    const bs = new THREE.Shape();
    [[-1.3, 0.5], [-2.5, 9], [-2.2, 22], [-1.4, 32.5], [0, 34.5], [1.4, 32.5], [2.2, 22], [2.5, 9], [1.3, 0.5]]
      .forEach(([x, y], i) => i ? bs.lineTo(x / U, y / U) : bs.moveTo(x / U, y / U));
    const bladeGeo = new THREE.ExtrudeGeometry(bs, { depth: 0.026, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.012, bevelSegments: 2 });
    bladeGeo.rotateY(Math.PI / 2); bladeGeo.translate(-0.013, 0, 0);
    const prop = new THREE.Group();
    const propMat = new THREE.MeshStandardMaterial({ color: 0x252B32, roughness: 0.36, metalness: 0.24 });
    const b1 = new THREE.Mesh(bladeGeo, propMat), b2 = new THREE.Mesh(bladeGeo, propMat); b2.rotation.x = Math.PI;
    const tip = new THREE.Shape();
    [[-1.7, 29], [-1.4, 32.5], [0, 34.5], [1.4, 32.5], [1.7, 29]].forEach(([x, y], i) => i ? tip.lineTo(x / U, y / U) : tip.moveTo(x / U, y / U));
    const tipGeo = new THREE.ExtrudeGeometry(tip, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.008, bevelSegments: 2 });
    tipGeo.rotateY(Math.PI / 2); tipGeo.translate(-0.015, 0, 0);
    const yellow = new THREE.MeshStandardMaterial({ color: 0xEAB308, roughness: 0.36, metalness: 0.08 });
    const t1 = new THREE.Mesh(tipGeo, yellow), t2 = new THREE.Mesh(tipGeo, yellow); t2.rotation.x = Math.PI;
    prop.add(b1, b2, t1, t2); prop.position.set(hubX - 0.02, hubY, 0); prop.rotation.x = 0.55; airframe.add(shadowed(prop));
    const disc = new THREE.Mesh(new THREE.CircleGeometry(34.5 / U, 40), new THREE.MeshBasicMaterial({ color: 0x64748B, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false }));
    disc.rotation.y = Math.PI / 2; disc.position.set(hubX - 0.02, hubY, 0); airframe.add(disc);

    const mouth = new THREE.Mesh(new THREE.CircleGeometry(1, 36), mats.dark);
    mouth.scale.set(11.2 / U, 9.2 / U, 1); mouth.rotation.y = -Math.PI / 2; mouth.position.set(staX(ac, -44.15), 48 / U, 0);
    airframe.add(mouth);

    // Engine-cowl seams and the small, recessed intake and exhaust outlets.
    const bodySidePoint = (sta, height, side) => {
      const p = prof(sta), mid = (p.top + p.bot) / 2, rad = (p.top - p.bot) / 2;
      const q = Math.min(1, Math.abs(height - mid) / rad);
      const z = p.hw * Math.pow(Math.max(0, 1 - Math.pow(q, p.e)), 1 / p.e) + 0.16;
      return pt(ac, sta, height, side * z);
    };
    const seamMat = new THREE.LineBasicMaterial({ color: 0x8994A2, transparent: true, opacity: 0.65 });
    [-1, 1].forEach(side => {
      const panel = [[-34, 42], [-28.5, 42], [-28.5, 54], [-34, 54]]
        .map(([sta, height]) => bodySidePoint(sta, height, side));
      airframe.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(panel), seamMat));

      const exhaustSta = -28, exhaustHeight = 42.5, p = prof(exhaustSta);
      const mid = (p.top + p.bot) / 2, rad = (p.top - p.bot) / 2;
      const q = Math.min(1, Math.abs(exhaustHeight - mid) / rad);
      const skinZ = p.hw * Math.pow(Math.max(0, 1 - Math.pow(q, p.e)), 1 / p.e) / U;
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.14, 18, 1, true), mats.metal);
      exhaust.rotation.x = Math.PI / 2;
      exhaust.position.set(staX(ac, exhaustSta), exhaustHeight / U, side * (skinZ + 0.045));
      airframe.add(exhaust);
      const outlet = new THREE.Mesh(new THREE.CircleGeometry(0.047, 18), mats.dark);
      outlet.rotation.y = side < 0 ? Math.PI : 0;
      outlet.position.set(staX(ac, exhaustSta), exhaustHeight / U, side * (skinZ + 0.12));
      airframe.add(outlet);
      const lip = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.012, 8, 18), mats.metal);
      lip.rotation.y = side < 0 ? Math.PI : 0;
      lip.position.set(staX(ac, exhaustSta), exhaustHeight / U, side * (skinZ + 0.12));
      airframe.add(lip);
    });
    const intake = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), mats.dark);
    intake.scale.set(0.17, 0.035, 0.2);
    intake.position.set(staX(ac, -36), 38.7 / U, 0);
    airframe.add(intake);
    const intakeLip = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 8, 24), mats.metal);
    intakeLip.rotation.x = Math.PI / 2;
    intakeLip.scale.set(1, 0.72, 1);
    intakeLip.position.set(staX(ac, -36), 38.65 / U, 0);
    airframe.add(intakeLip);

    // instrument panel and seats
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.55, 1.7), mats.dark); panel.position.set(staX(ac, 14), 59 / U, 0); airframe.add(panel);
    [10, -10].forEach(zi => {
      const cush = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.18, 0.8), mats.seat); cush.position.set(staX(ac, 38), 28 / U, zi / U);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.0, 0.8), mats.seat); back.position.set(staX(ac, 49), 36 / U, zi / U); back.rotation.z = -0.15;
      airframe.add(cush, back);
    });

    // wing (cambered, tapered, dihedral, red tips) and wing struts
    const wsecs = [];
    [[0, 19, 65, 84, 0.12], [60, 19.3, 65, 84, 0.12], [120, 19.8, 64, 84, 0.115], [170, 20.6, 57, 84, 0.1], [181, 21, 53, 84, 0.095]].forEach(([z, le, ch, y, th]) => wsecs.push({ z, le, chord: ch, y: y + Math.max(0, z - 24) * 0.034, thick: th }));
    [[181, 21, 53, 84, 0.095], [186, 21.4, 50, 84, 0.09], [190, 21.9, 44, 84, 0.085], [193, 22.5, 34, 84, 0.08], [195, 23.4, 20, 84, 0.07], [196, 24.4, 6, 84, 0.05]]
      .forEach(([z, le, ch, y, th]) => wsecs.push({ z, le, chord: ch, y: y + Math.max(0, z - 24) * 0.034, thick: th, red: true }));
    const half = wsecs.slice(), full = [];
    for (let i = half.length - 1; i >= 0; i--) full.push(Object.assign({}, half[i], { z: -half[i].z }));
    half.forEach((s, i) => { if (i > 0 || true) full.push(s); });
    airframe.add(shadowed(buildSurface(ac, full, foilPoints(18, 0.02), mats.surf)));
    const hinge = new THREE.LineBasicMaterial({ color: 0x6B7280 });
    airframe.add(hingeLines(ac, half, 0.02, 0.70, 24, 96, hinge), hingeLines(ac, half, 0.02, 0.76, 102, 176, hinge));
    [1, -1].forEach(side => {
      const z = side * 52, section = secAt(half, Math.abs(z)), chordPos = 0.22;
      const station = section.le + section.chord * chordPos;
      const height = section.y + section.chord * (nacaC(chordPos, 0.02) + section.thick * nacaT(chordPos));
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.018, 20), mats.metal);
      cap.position.set(staX(ac, station), height / U + 0.012, z / U);
      airframe.add(cap);
      const center = new THREE.Mesh(new THREE.CircleGeometry(0.035, 16), mats.dark);
      center.rotation.x = -Math.PI / 2;
      center.position.set(staX(ac, station), height / U + 0.023, z / U);
      airframe.add(center);
    });
    [1, -1].forEach(side => {
      airframe.add(shadowed(limb(pt(ac, 35, 33, side * 17), pt(ac, 46, 85.6, side * 100), 0.075, mats.metal)));
      const fit = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), mats.metal); fit.scale.set(1.6, 0.7, 1.1); fit.position.copy(pt(ac, 46, 83.2, side * 100)); airframe.add(fit);
      const nav = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), new THREE.MeshBasicMaterial({ color: side > 0 ? 0xEF4444 : 0x22C55E }));
      nav.position.copy(pt(ac, 22, 90, side * 196)); airframe.add(nav);
    });

    // tail: fin + rudder (extruded outline), red cap, tapered stabilizer
    const P2 = (s, h) => new THREE.Vector2(staX(ac, s), h / U);
    const fin = new THREE.Shape();
    const a = P2(158, 57); fin.moveTo(a.x, a.y);
    const c1 = P2(174, 59), c2 = P2(180, 63), e1 = P2(187, 71);
    fin.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, e1.x, e1.y);
    [[211, 100], [233, 100], [228, 76], [237, 48], [224, 46]].forEach(([s, h]) => { const p = P2(s, h); fin.lineTo(p.x, p.y); });
    const finMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(fin, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 }), mats.white);
    finMesh.position.z = -0.1; airframe.add(shadowed(finMesh));
    const cap = new THREE.Shape();
    [[205.5, 93], [231.5, 93], [233, 100], [211, 100]].forEach(([s, h], i) => { const p = P2(s, h); i ? cap.lineTo(p.x, p.y) : cap.moveTo(p.x, p.y); });
    const capMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(cap, { depth: 0.34, bevelEnabled: false }), mats.red);
    capMesh.position.z = -0.17; airframe.add(capMesh);

    const ssecs = [[0, 176, 60, 0.1, false], [40, 182, 52, 0.09, false], [57, 189, 40, 0.085, false], [57, 189, 40, 0.085, true], [60, 191, 32, 0.08, true], [61.5, 193, 18, 0.07, true], [62, 194.5, 8, 0.05, true]]
      .map(([z, le, ch, th, red]) => ({ z, le, chord: ch, y: 52, thick: th, red }));
    const sfull = [];
    for (let i = ssecs.length - 1; i >= 1; i--) sfull.push(Object.assign({}, ssecs[i], { z: -ssecs[i].z }));
    ssecs.forEach(s => sfull.push(s));
    airframe.add(shadowed(buildSurface(ac, sfull, foilPoints(14, 0), mats.surf)));
    airframe.add(hingeLines(ac, ssecs.slice(0, 4), 0, 0.62, 3, 56, hinge));
    // rudder hinge, beacon, tail light and antenna
    [0.135, -0.135].forEach(zz => { const l = limb(pt(ac, 219, 98), pt(ac, 225, 56), 0.012, mats.dark); l.position.z = zz; airframe.add(l); });
    const light = (sta, h, col) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: col })); m.position.copy(pt(ac, sta, h)); airframe.add(m); };
    light(222, 101.5, 0xEF4444); light(236, 66, 0xF8FAFC);
    airframe.add(limb(pt(ac, 72, 81), pt(ac, 79, 95), 0.018, mats.dark));
    airframe.add(limb(pt(ac, 219, 46), pt(ac, 222, 38), 0.05, mats.dark));

    // main gear: spring-steel legs, wheels in fairings
    [1, -1].forEach(side => {
      airframe.add(shadowed(limb(pt(ac, 44, 28, side * 14), pt(ac, ac.gear, ac.geo.wheel + 1, side * 38), 0.09, mats.metal, 0.07)));
      const wheel = makeWheel(ac.geo.wheel, 6, mats);
      wheel.position.copy(pt(ac, ac.gear, ac.geo.wheel, side * 40)); airframe.add(wheel);
    });

    // nose gear: fixed upper tube, wheel + piston compress when the nose drops
    const ng = ac.geo.noseGear, nr = ac.geo.noseWheel;
    airframe.add(shadowed(limb(pt(ac, ng, 40), pt(ac, ng, 26), 0.1, mats.metal)));
    noseWheelGrp = new THREE.Group();
    noseWheelGrp.add(shadowed(limb(pt(ac, ng, 28), pt(ac, ng, nr), 0.065, mats.metal)));
    const nw = makeWheel(nr, 5, mats); nw.position.copy(pt(ac, ng, nr)); noseWheelGrp.add(nw);
    airframe.add(noseWheelGrp);

    // payload zones
    Object.keys(ZONE_BOXES).forEach(id => { zones[id] = makeZone(ac, id, ZONE_BOXES[id], ZONE_COL[id]); });

    // CG envelope rails, limit caps and cross bars
    const xFwd = staX(ac, ac.fwdLimit), xAft = staX(ac, ac.aftLimit), railZ = 1.1;
    airframe.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([pt(ac, -42, 0).setY(REF_Y), pt(ac, 248, 0).setY(REF_Y)]),
      Object.assign(new THREE.LineDashedMaterial({ color: 0x0F4C81, dashSize: 0.24, gapSize: 0.12 }), {})));
    airframe.children[airframe.children.length - 1].computeLineDistances();
    [-railZ, railZ].forEach(zp => {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 12), new THREE.MeshBasicMaterial({ color: 0x15803D }));
      bar.rotation.z = Math.PI / 2; bar.scale.y = Math.max(0.02, xAft - xFwd); bar.position.set((xFwd + xAft) / 2, REF_Y, zp);
      airframe.add(bar); envBars.push(bar);
      const fCap = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.32, 0.04), new THREE.MeshBasicMaterial({ color: 0xB91C1C }));
      fCap.position.set(xFwd, REF_Y, zp);
      const aCap = fCap.clone(); aCap.position.set(xAft, REF_Y, zp);
      airframe.add(fCap, aCap); fwdCaps.push(fCap);
      [ac.arms.crew, ac.arms.fwd, ac.arms.aft].forEach(arm => {
        const pin = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 12), new THREE.MeshBasicMaterial({ color: 0x0F4C81 }));
        pin.position.set(staX(ac, arm), REF_Y, zp); airframe.add(pin);
      });
    });
    fwdCrossBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, railZ * 2, 8), new THREE.MeshBasicMaterial({ color: 0xB91C1C, transparent: true, opacity: 0.7 }));
    fwdCrossBar.rotation.x = Math.PI / 2; fwdCrossBar.position.set(xFwd, REF_Y, 0);
    const aftCross = fwdCrossBar.clone(); aftCross.position.set(xAft, REF_Y, 0);
    airframe.add(fwdCrossBar, aftCross);

    // live CG slice
    curCgX = targetCgX = staX(ac, ac.bewCg); curCgSta = ac.bewCg;
    cgAnchor = new THREE.Group(); cgAnchor.position.set(curCgX, REF_Y, 0);
    const sliceH = 5.15, sliceGeo = new THREE.PlaneGeometry(2.4, sliceH);
    cgPlane = new THREE.Mesh(sliceGeo, new THREE.MeshBasicMaterial({ color: 0x15803D, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false }));
    cgPlane.rotation.y = Math.PI / 2; cgPlane.position.y = sliceH / 2 - 0.75; cgAnchor.add(cgPlane);
    cgFrame = new THREE.LineSegments(new THREE.EdgesGeometry(sliceGeo), new THREE.LineBasicMaterial({ color: 0x15803D }));
    cgFrame.rotation.y = Math.PI / 2; cgFrame.position.y = sliceH / 2 - 0.75; cgAnchor.add(cgFrame);
    [-railZ, railZ].forEach(zp => {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 16), new THREE.MeshBasicMaterial({ color: 0x15803D }));
      orb.position.set(0, 0, zp); orb.userData.isCgTint = true; cgAnchor.add(orb);
    });
    // the CG itself, drawn inside the cabin (the rails and dots under the belly are only the measuring scale)
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 16), new THREE.MeshBasicMaterial({ color: 0x15803D, depthTest: false, transparent: true, opacity: 0.95 }));
    ball.position.set(0, 38 / U - REF_Y, 0); ball.renderOrder = 12; ball.userData.isCgTint = true; cgAnchor.add(ball);
    airframe.add(cgAnchor);
    scene.add(airframe);
  }

  function buildOverlayLabels(ac) {
    const stage = $('stage3d');
    if (!stage) return;
    if (labelLayer) labelLayer.remove();
    labelLayer = document.createElement('div');
    labelLayer.className = 'labels3d';
    labelLayer.setAttribute('aria-hidden', 'true');
    cgEl = document.createElement('span'); cgEl.className = 'lbl3d lbl3d-cg ok';
    datumEl = document.createElement('span'); datumEl.className = 'lbl3d lbl3d-datum'; datumEl.textContent = 'DATUM STA 0.0';
    pivotEl = document.createElement('span'); pivotEl.className = 'lbl3d lbl3d-pivot'; pivotEl.textContent = `MAIN GEAR PIVOT STA ${fmt(ac.gear, 1)}`;
    labelLayer.append(cgEl, datumEl, pivotEl);
    zoneCardEls = {};
    ZONES.forEach(z => {
      const card = document.createElement('div');
      card.className = 'zone3d-card';
      card.innerHTML = `<div class="z3-name">${ac.geo.labels[z.id] || z.name}</div><div class="z3-arm">ARM ${fmt(ac.arms[z.id], 1)} in</div><div class="z3-wt" data-z3wt="${z.id}">0 lbs</div>`;
      labelLayer.appendChild(card);
      zoneCardEls[z.id] = card;
    });
    tickEls = [];
    const g = ac.geo;
    for (let v = Math.ceil(g.range[0] / g.tick) * g.tick; v <= g.range[1]; v += g.tick) {
      const el = document.createElement('span');
      el.className = 'tick3d'; el.textContent = String(v);
      labelLayer.appendChild(el);
      tickEls.push({ sta: v, x: staX(ac, v), el });
    }
    stage.appendChild(labelLayer);
  }

  function syncOrbitUI() {
    const r = Math.round(yawDeg);
    if ($('orbitSlider')) $('orbitSlider').value = r;
    if ($('orbitVal')) $('orbitVal').textContent = `${r}°`;
  }
  function syncZoneBtn() {
    if (!zoneBtn) return;
    zoneBtn.textContent = showZones ? 'Hide payload boxes' : 'Show payload boxes';
    zoneBtn.title = 'Hides the zone boxes and weight cards and makes the people, baggage and fuel see-through. Dropping is off while hidden.';
    zoneBtn.setAttribute('aria-pressed', String(!showZones));
  }
  function hideTip() { if ($('tip3d')) $('tip3d').hidden = true; }

  function init(ac) {
    lastAc = ac;
    const stage = $('stage3d'), canvas = $('canvas3d');
    if (!stage || !canvas) return;
    if (typeof THREE === 'undefined') { stage.innerHTML = '<p class="offline3d">3D renderer unavailable offline — switch to <b>2D Profile</b>.</p>'; return; }

    if (!initialized) {
      try {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
      } catch (err) {
        stage.innerHTML = '<p class="offline3d">3D is not supported on this device — switch to <b>2D Profile</b>.</p>';
        return;
      }
      scene = new THREE.Scene();
      inner = new THREE.Scene();
      scene.background = makeSkyTexture();
      scene.fog = new THREE.Fog(0xCFE4F2, 140, 3400);
      camera = new THREE.PerspectiveCamera(35, 16 / 9, 0.1, 7000);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      const rev = parseInt(THREE.REVISION, 10) || 160;
      LK = rev >= 155 ? 1 : 1 / Math.PI;                         // older Three.js multiplies light intensity by PI
      if (rev < 152 && THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.autoClear = false;
      canvas.style.touchAction = 'none';

      hemiLight = new THREE.HemisphereLight(0xF4F8FC, 0xD2D6CE, 1.2 * LK); scene.add(hemiLight);
      keyLight = new THREE.DirectionalLight(0xFFFFFF, 1.1 * LK);
      keyLight.position.set(-10, 24, 14);
      keyLight.target.position.set(2, 0, 0);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.near = 4; keyLight.shadow.camera.far = 60;
      const d = 17;
      Object.assign(keyLight.shadow.camera, { left: -d, right: d, top: d, bottom: -d });
      keyLight.shadow.bias = -0.0008;
      scene.add(keyLight, keyLight.target);
      const fill = new THREE.DirectionalLight(0xBAE6FD, 0.3 * LK); fill.position.set(12, 9, -12); scene.add(fill); fillLight = fill;
      inner.add(new THREE.HemisphereLight(0xF4F8FC, 0xB4BBB2, 1.0 * LK));
      const iKey = new THREE.DirectionalLight(0xFFFFFF, 1.0 * LK); iKey.position.set(-10, 24, 14); inner.add(iKey);
      const iFill = new THREE.DirectionalLight(0xDDE8F5, 0.45 * LK); iFill.position.set(12, 9, -12); inner.add(iFill);

      raycaster = new THREE.Raycaster();
      pointer = new THREE.Vector2();

      /* Pointer handling. Mouse: drag orbits, wheel zooms. Touch: one finger orbits (left/right = turn,
         up/down = tilt), two fingers pinch to zoom and drag to turn/tilt. To move a loaded zone's weight on
         a touch screen, press and hold on it for a moment, then drag to the other zone. */
      const ptrs = new Map();
      let pinchD = 0, pinchDist = camDist, pinchMidX = 0, pinchMidY = 0, holdTimer = null;
      const cancelHold = () => { if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; } };
      const beginOrbit = (x, y) => { startX = x; startY = y; startYaw = yawDeg; startElev = elevDeg; };
      const orbitTo = (x, y) => {
        yawDeg = ((startYaw - (x - startX) * 0.45 + 540) % 360) - 180;
        elevDeg = Math.max(4, Math.min(84, startElev + (y - startY) * 0.35));
        syncOrbitUI(); updateCamera(); render();
      };
      const twoFingers = () => { const [a, b] = [...ptrs.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; };

      canvas.addEventListener('pointerdown', e => {
        ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
        if (ptrs.size >= 2) {                       // second finger: switch to pinch / two-finger orbit
          cancelHold(); dragZoneFrom = null; dragging = false; moved = true; setHoverZone(null);
          const t = twoFingers(); pinchD = t.d; pinchDist = camDist; pinchMidX = t.mx; pinchMidY = t.my;
          startYaw = yawDeg; startElev = elevDeg;
          return;
        }
        moved = false;
        const hitZone = hitTestZone(e.clientX, e.clientY);
        const selWt = getSelectedBlockWeight();
        const zoneWt = (hitZone && lastLoads) ? (lastLoads[hitZone] || 0) : 0;
        const canMove = hitZone && selWt === 0 && zoneWt > 0;
        dragZoneFrom = null; dragging = true; beginOrbit(e.clientX, e.clientY);
        if (canMove && e.pointerType !== 'touch') {
          dragZoneFrom = hitZone; dragging = false;
          setHoverZone(hitZone, e.clientX, e.clientY, `Move ${fmt(zoneWt)} lbs`);
        } else if (canMove) {                        // touch: long-press picks the weight up
          holdTimer = setTimeout(() => {
            holdTimer = null;
            if (moved || ptrs.size !== 1) return;
            dragZoneFrom = hitZone; dragging = false;
            if (navigator.vibrate) { try { navigator.vibrate(15); } catch (_) {} }
            setHoverZone(hitZone, startX, startY, `Move ${fmt(zoneWt)} lbs: drag to another zone`);
          }, 380);
        }
      });

      canvas.addEventListener('pointermove', e => {
        if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (ptrs.size >= 2) {
          const t = twoFingers();
          camDist = Math.max(MIN_CAM_DIST, Math.min(MAX_CAM_DIST, pinchDist * pinchD / t.d));
          yawDeg = ((startYaw - (t.mx - pinchMidX) * 0.45 + 540) % 360) - 180;
          elevDeg = Math.max(4, Math.min(84, startElev + (t.my - pinchMidY) * 0.35));
          syncOrbitUI(); updateCamera(); render();
          return;
        }
        if (Math.hypot(e.clientX - startX, e.clientY - startY) > (e.pointerType === 'touch' ? 8 : 5)) { moved = true; if (!dragZoneFrom) cancelHold(); }
        if (dragZoneFrom) {
          const targetId = hitTestZone(e.clientX, e.clientY);
          setHoverZone(targetId, e.clientX, e.clientY, `Move ${fmt(lastLoads ? (lastLoads[dragZoneFrom] || 0) : 0)} lbs`);
          return;
        }
        if (dragging) { if (moved) orbitTo(e.clientX, e.clientY); return; }
        if (e.pointerType === 'touch') return;
        const hitId = hitTestZone(e.clientX, e.clientY);
        const selWt = getSelectedBlockWeight();
        setHoverZone(hitId, e.clientX, e.clientY, selWt > 0 ? `Tap to add +${fmt(selWt)} lbs` : '');
      });

      const endPointer = e => {
        const wasPinch = ptrs.size >= 2;
        ptrs.delete(e.pointerId); cancelHold();
        if (wasPinch) {                              // one finger left: carry on orbiting from where it is
          pinchD = 0; dragging = ptrs.size === 1; moved = true;
          const r = [...ptrs.values()][0]; if (r) beginOrbit(r.x, r.y);
          return;
        }
        if (dragZoneFrom) {
          const targetId = hitTestZone(e.clientX, e.clientY);
          if (moved && targetId && targetId !== dragZoneFrom) transferZoneWeight(dragZoneFrom, targetId);
          dragZoneFrom = null; setHoverZone(null);
          return;
        }
        const wasTap = dragging && !moved;
        dragging = false;
        if (wasTap) {
          const hitId = hitTestZone(e.clientX, e.clientY);
          const selWt = getSelectedBlockWeight();
          if (hitId && selWt > 0) { commitZoneDelta(hitId, selWt); setHoverZone(hitId, e.clientX, e.clientY, `Added +${fmt(selWt)} lbs`); }
        }
      };
      canvas.addEventListener('pointerup', endPointer);
      canvas.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); cancelHold(); dragging = false; dragZoneFrom = null; pinchD = 0; setHoverZone(null); });
      canvas.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch' && !dragging && !dragZoneFrom) setHoverZone(null); });

      // scroll-wheel zoom, double-click / double-tap to reset the view
      canvas.addEventListener('wheel', e => {
        e.preventDefault();
        camDist = Math.max(MIN_CAM_DIST, Math.min(MAX_CAM_DIST, camDist * Math.exp(e.deltaY * 0.0012)));
        updateCamera(); render();
      }, { passive: false });
      canvas.addEventListener('dblclick', resetCamera);
      let lastTap = 0;
      canvas.addEventListener('pointerup', e => {
        if (e.pointerType !== 'touch' || moved) return;
        const now = Date.now();
        if (now - lastTap < 320 && !getSelectedBlockWeight()) { resetCamera(); lastTap = 0; } else lastTap = now;
      });

      /* Dragging a block from the tray: the tray's own drag code only knows the 2D zones, so the 3D view
         follows the same pointer here and loads the zone whose card or box is under it on release. */
      let trayDrag = null;
      const over3d = e => { const r = canvas.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
      document.addEventListener('pointerdown', e => {
        const blk = e.target.closest && e.target.closest('[data-block]');
        trayDrag = blk ? { idx: +blk.dataset.block, x: e.clientX, y: e.clientY, moved: false } : null;
      });
      document.addEventListener('pointermove', e => {
        if (!trayDrag) return;
        if (Math.hypot(e.clientX - trayDrag.x, e.clientY - trayDrag.y) > 6) trayDrag.moved = true;
        if (!trayDrag.moved || $('view3d').hidden) return;
        const id = over3d(e) ? hitTestZone(e.clientX, e.clientY) : null;
        setHoverZone(id, e.clientX, e.clientY, id ? `Drop +${fmt(View.blockWeight(trayDrag.idx))} lbs` : '');
      });
      document.addEventListener('pointerup', e => {
        const t = trayDrag; trayDrag = null;
        if (!t || !t.moved || $('view3d').hidden || !over3d(e)) return;
        const id = hitTestZone(e.clientX, e.clientY), wt = View.blockWeight(t.idx);
        if (id && wt > 0) commitZoneDelta(id, wt);
        setHoverZone(null);
      });
      document.addEventListener('pointercancel', () => { trayDrag = null; });

      canvas.addEventListener('dragover', e => {
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
        const hitId = hitTestZone(e.clientX, e.clientY);
        setHoverZone(hitId, e.clientX, e.clientY, hitId ? 'Drop to load' : '');
      });
      canvas.addEventListener('dragleave', () => setHoverZone(null));
      canvas.addEventListener('drop', e => {
        e.preventDefault();
        const hitId = hitTestZone(e.clientX, e.clientY);
        if (!hitId) { setHoverZone(null); return; }
        let delta = 0;
        const rawBlock = e.dataTransfer ? e.dataTransfer.getData('text/block') : '';
        const rawPlain = e.dataTransfer ? e.dataTransfer.getData('text/plain') : '';
        if (rawBlock !== '' && !Number.isNaN(+rawBlock)) delta = View.blockWeight(+rawBlock);
        else if (rawPlain !== '' && !Number.isNaN(+rawPlain)) {
          const idx = +rawPlain;
          delta = document.querySelector(`[data-bw="${idx}"]`) ? View.blockWeight(idx) : idx;
        } else delta = getSelectedBlockWeight();
        if (delta > 0) commitZoneDelta(hitId, delta);
        setHoverZone(null);
      });

      const slider = $('orbitSlider');
      if (slider) slider.addEventListener('input', () => { yawDeg = +slider.value; syncOrbitUI(); updateCamera(); render(); });
      document.querySelectorAll('[data-cam]').forEach(btn => btn.addEventListener('click', () => {
        const p = PRESETS[btn.dataset.cam];
        if (!p) return;
        yawDeg = p.yaw; elevDeg = p.elev; camDist = p.dist;
        document.querySelectorAll('[data-cam]').forEach(b => b.classList.toggle('active', b === btn));
        syncOrbitUI(); updateCamera(); render();
      }));
      if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => resize()).observe(stage);
      initialized = true;
    }

    if (!zoneBtn) {
      zoneBtn = document.createElement('button');
      zoneBtn.type = 'button';
      zoneBtn.style.cssText = 'position:absolute;top:10px;right:10px;z-index:5;padding:6px 12px;font:600 12px/1.2 inherit;font-family:inherit;color:#0F4C81;background:#fff;border:1px solid #CBD5E1;border-radius:8px;cursor:pointer;min-height:32px';
      zoneBtn.addEventListener('click', () => {
        showZones = !showZones;
        syncZoneBtn();
        if (lastAc && lastLoads) refreshZoneVisuals(lastAc, lastLoads, hoverZoneId, dragZoneFrom);
        render();
      });
      stage.appendChild(zoneBtn);
      syncZoneBtn();
    }
    Env3D.todBar($('tray'), $('tab3d'));
    buildEnvironment(ac);
    buildAircraft3D(ac);
    buildOverlayLabels(ac);
    syncOrbitUI();
    updateCamera();
    applyTransforms();
    resize();
  }

  /* ---------- live state ---------- */
  function refreshZoneVisuals(ac, loads, hlA = null, hlB = null) {
    const placards = Physics.placards(ac, loads), bad = new Set();
    if (placards.includes('AREA 1') || placards.includes('COMBINED')) bad.add('fwd');
    if (placards.includes('AREA 2') || placards.includes('COMBINED')) bad.add('aft');
    if (placards.includes('FUEL CAPACITY')) bad.add('fuel');
    const cap = { fwd: ac.placard.fwd || 120, aft: ac.placard.aft || 40, fuel: ac.placard.fuel || 135 };

    Object.keys(zones).forEach(id => {
      const z = zones[id], card = zoneCardEls[id], wt = loads[id] || 0;
      const isOver = bad.has(id), isActive = id === hlA || id === hlB;
      const col = isActive ? 0x0284C7 : (isOver ? 0xB91C1C : z.base);
      z.boxes.forEach(({ mesh, wire }) => {
        mesh.material.color.setHex(col);
        wire.material.color.setHex(isActive ? 0x38BDF8 : col);
        mesh.material.opacity = isActive ? 0.34 : (wt > 0 ? 0.2 : 0.1);
        wire.material.opacity = isActive ? 1 : (wt > 0 ? 0.95 : 0.6);
        // hidden boxes stay clickable; they only show while hovered or dragged over
        if (!showZones && !isActive) mesh.material.opacity = 0;
        wire.visible = showZones || isActive;
      });
      if (z.figure) { z.figure.visible = wt > 0; ghost(z.figure, !showZones, 0.78); }
      if (z.fills.length) {   // fuel level
        const ratio = Math.min(1, wt / cap.fuel);
        z.fills.forEach(f => {
          const u = f.userData;
          f.visible = wt > 0; ghost(f, !showZones, 0.7);
          f.scale.set(u.fp[0], Math.max(0.01, u.full * ratio), u.fp[1]);
          f.material.color.setHex(isOver ? 0xDC2626 : 0x3B82F6);
          f.material.emissive.setHex(isOver ? 0x7F1D1D : 0x1E3A8A);
        });
        z.shells.forEach(sh => { sh.visible = true; ghost(sh, !showZones, 0.7); });
      }
      if (z.cargo) {          // baggage: more items as the load approaches the placard
        const ratio = wt / cap[id], n = wt <= 0 ? 0 : Math.min(z.cargo.items.length, Math.max(1, Math.ceil(ratio * 4 - 1e-9)));
        z.cargo.items.forEach((it, i) => { it.visible = i < n; ghost(it, !showZones, 0.72); });
        z.cargo.mats.forEach(m => m.emissive.setHex(isOver ? 0x7F1D1D : 0x000000));
      }
      if (card) {
        const wtEl = card.querySelector(`[data-z3wt="${id}"]`);
        if (wtEl) wtEl.textContent = `${fmt(wt)} lbs`;
        card.classList.toggle('loaded', wt > 0);
        if (!showZones) card.hidden = true;
        card.classList.toggle('active', isActive);
        card.classList.toggle('over', isOver);
      }
    });
  }

  function update(ac, loads) {
    lastAc = ac;
    lastLoads = Object.assign({}, loads);
    if (!initialized || !airframe) return;
    const r = Physics.compute(ac, loads), p = Physics.pitch(ac, r.cg, r.fwd);

    targetPitchRad = -THREE.MathUtils.degToRad(p.deg);
    targetSquat = p.deg < 0 ? (staX(ac, ac.gear) - staX(ac, ac.geo.noseGear)) * Math.tan(THREE.MathUtils.degToRad(p.deg)) : 0;
    targetCgX = staX(ac, r.cg);
    curCgSta = r.cg;
    curCgOk = r.cgState === 'ok';

    const cgHex = curCgOk ? 0x15803D : 0xB91C1C;
    [cgPlane, cgFrame, plumbLine, groundReticle].forEach(o => { if (o) o.material.color.setHex(cgHex); });
    if (cgAnchor) cgAnchor.children.forEach(ch => { if (ch.userData && ch.userData.isCgTint) ch.material.color.setHex(cgHex); });

    const xFwd = staX(ac, r.fwd), xAft = staX(ac, ac.aftLimit), span = Math.max(0.02, xAft - xFwd);
    envBars.forEach(bar => { bar.scale.y = span; bar.position.x = (xFwd + xAft) / 2; });
    fwdCaps.forEach(c => { c.position.x = xFwd; });
    if (fwdCrossBar) fwdCrossBar.position.x = xFwd;

    refreshZoneVisuals(ac, loads, hoverZoneId, dragZoneFrom);

    const att = Math.abs(p.deg) < 0.05 ? 'LEVEL' : p.deg > 0 ? 'NOSE UP' : 'NOSE DOWN';
    if ($('hud3dCg')) { $('hud3dCg').textContent = `CG ${fmt(r.cg, 2)} in`; $('hud3dCg').className = `hud3d-item ${curCgOk ? 'ok-txt' : 'bad-txt'}`; }
    if ($('hud3dWt')) { $('hud3dWt').textContent = `${fmt(r.weight)} / ${fmt(ac.mtow)} lbs`; $('hud3dWt').className = `hud3d-item ${r.overweight ? 'bad-txt' : ''}`; }
    if ($('hud3dPitch')) $('hud3dPitch').textContent = `${p.deg >= 0 ? '+' : '-'}${Math.abs(p.deg).toFixed(1)} deg ${att}`;

    updateLabels();
    scheduleAnim();
  }

  document.addEventListener('DOMContentLoaded', () => {
    const t2 = $('tab2d'), t3 = $('tab3d');
    if (t2) t2.addEventListener('click', () => setTab('2d'));
    if (t3) t3.addEventListener('click', () => setTab('3d'));
    const zoomControls = document.querySelector('#view3d .zoom3d');
    if (zoomControls) zoomControls.addEventListener('click', e => {
      const button = e.target.closest('[data-zoom3d]');
      if (!button) return;
      if (button.dataset.zoom3d === 'fit') resetCamera();
      else zoomBy(Number(button.dataset.zoom3d));
    });
  });

  return { init, update, setTab, resize };
})();