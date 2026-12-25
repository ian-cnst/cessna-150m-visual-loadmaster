/* Airliner mode: load manifest, live SAFE / CAUTION / UNSAFE status, telemetry and the takeoff simulation.
   Additive module: it never touches the Cessna code. Model and data live in fleet-data.js, physics in sim.js. */
(() => {
  'use strict';
  const { FLEET, RUNWAYS, PAX_KG, evaluate, preset, pct, fmt } = Fleet;
  const $ = id => document.getElementById(id);
  const f1 = n => (+n).toFixed(1), f2 = n => (+n).toFixed(2);
  const KT = TakeoffSim.KT, SPEEDUP = 4, WS = 3, GROUND = 450;
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  const plane = FleetArt.plane;
  const Wk = (kg, d = 0) => SimUI.W(kg, d, d), wk = z => z.kind === 'pax' ? 'pax' : SimUI.wu();

  /* ---------- State ---------- */
  const S = { ac: null, mode: 'c150', loads: {}, rwy: RUNWAYS[0], tod: 'day', ev: null, running: false };
  let profileZoom = 100;
  const saved = {};
  const notes = {};
  let noteT = 0;
  function note(t) {
    clearTimeout(noteT);
    noteT = 0;
    const el = $('fl-loaded');
    if (el) el.textContent = t;
  }
  const cessnaName = () => cessna.name;
  let cessna = { name: '' }, built = false, loopH = null;

  function initStatusToggle(selector, storageKey) {
    const sec = document.querySelector(selector);
    if (!sec || sec.querySelector('.status-toggle')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'status-toggle';
    btn.setAttribute('aria-expanded', 'true');
    btn.setAttribute('aria-label', 'Hide aircraft status banners');
    btn.innerHTML = `<span>Aircraft status</span><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 15 6-6 6 6"/></svg>`;
    const mobile = window.matchMedia('(max-width: 700px)');
    let savedCollapsed = false;
    try { savedCollapsed = localStorage.getItem(storageKey) === '1'; } catch (e) {}
    const applyState = (collapsed, persist = false) => {
      savedCollapsed = collapsed;
      const isCollapsed = mobile.matches && collapsed;
      sec.classList.toggle('is-collapsed', isCollapsed);
      btn.setAttribute('aria-expanded', String(!isCollapsed));
      btn.setAttribute('aria-label', isCollapsed ? 'Show aircraft status banners' : 'Hide aircraft status banners');
      if (persist) {
        try { localStorage.setItem(storageKey, collapsed ? '1' : '0'); } catch (e) {}
      }
    };
    applyState(savedCollapsed);
    mobile.addEventListener('change', () => applyState(savedCollapsed));
    btn.addEventListener('click', () => applyState(!sec.classList.contains('is-collapsed'), true));
    sec.prepend(btn);
  }

  /* ---------- Markup (same structure as the Cessna page: bar, status, visual, manifest, analysis) ---------- */
  function build() {
    const tabs = Object.values(FLEET).map(a => `<button type="button" role="tab" data-ac="${a.id}" aria-selected="false"><b>${a.short}</b><small>${a.airline}</small></button>`).join('');
    const bay = $('bay');
    bay.insertAdjacentHTML('beforebegin', `<section class="ftabs-wrap" aria-label="Aircraft type"><div class="ftabs" role="tablist"><span class="lbl">Aircraft</span><button type="button" role="tab" data-ac="c150" aria-selected="true"><b>Cessna 150M</b><small>Light trainer</small></button>${tabs}</div></section>`);
    bay.insertAdjacentHTML('afterend', `
<div id="fleet" hidden>
  <section class="bar" aria-label="Load presets"><div class="tests" id="fl-presets">
    <span class="lbl">Load Presets</span>
    <button type="button" data-p="typical"><b>Preset 1:</b> Typical Load</button>
    <button type="button" data-p="over"><b>Preset 2:</b> Overweight</button>
    <button type="button" data-p="aft"><b>Preset 3:</b> Aft-Heavy (Tail Down)</button>
    <button type="button" data-p="fwd"><b>Preset 4:</b> Forward-Heavy</button>
    <button type="button" class="reset" data-p="reset">Clear All Loads</button>
  </div></section>
  <main>
    <section class="status" aria-live="polite">
      <div class="ann ok" id="fl-aw">WITHIN ALLOWABLE WEIGHT</div>
      <div class="ann ok" id="fl-ac">WITHIN CG LIMITS</div>
      <div class="ann ok" id="fl-ab">WITHIN LOAD LIMITS</div>
      <div class="ann ok" id="fl-at">TAKEOFF NORMAL</div>
    </section>

    <section class="panel visual">
      <h2>
        <span>Side Profile and Load Stations</span>
        <span class="vis-head-right"><span id="fl-pitch" class="mono"></span><span class="view-tabs" role="tablist" aria-label="Aircraft visualization mode"><button type="button" role="tab" id="fl-tab2d" aria-selected="true">2D Profile</button><button type="button" role="tab" id="fl-tab3d" aria-selected="false">3D Inspection</button></span></span>
      </h2>
      <div class="tray" id="fl-tray">${ZoneBox.tray([['pax', 'Passengers', 'pax', 'pax'], ['cargo', 'Cargo', SimUI.wu(), 'cargo'], ['fuel', 'Fuel', SimUI.wu(), 'fuel']], { btn: 'data-fblock', box: 'data-fbw' }, SimUI.wu(), b => 'amount in ' + (b[2] === 'pax' ? 'passengers' : SimUI.isMetric() ? 'kilograms' : 'pounds'))}</div>
      <p class="hint"><span id="fl-hint">Type an amount for each block, then drag a block onto a matching zone, or tap a block and then tap a zone. Drag a loaded zone onto another zone of the same kind to move all of its load. The Load Manifest sliders still work.</span> <span id="fl-msg" role="status"></span></p>
      <div id="fl-loaded" role="status"></div>
      <div id="fl-view2d">

      ${SimUI.controls('fl', RUNWAYS.map(r => ({ id: r.id, label: `${r.name} &middot; ${fmt(r.len)} m` })))}
      <div class="fl-stage"><svg id="fl-sim" viewBox="0 0 1000 540" role="img" aria-label="Aircraft side profile, load stations and takeoff simulation at NAIA Terminal 3"></svg></div>
      <div class="zoom2d" id="fl-zoom2d" role="group" aria-label="2D profile zoom">
        <span>Zoom</span>
        <button type="button" data-z="-1" aria-label="Zoom out">&minus;</button>
        <button type="button" data-z="1" aria-label="Zoom in">+</button>
        <button type="button" data-z="0">Fit</button>
      </div>
      ${SimUI.result('fl')}
      </div>
      <div class="view3d" id="fl-view3d" hidden>
        <div class="stage3d" id="fl3-stage">
          <canvas id="fl3-canvas" aria-label="Interactive 3D aircraft weight and balance model"></canvas>
          <div class="hud3d">
            <span class="hud3d-item" id="fl3-cg">CG</span>
            <span class="hud3d-item" id="fl3-wt">0 kg</span>
            <span class="hud3d-item" id="fl3-pitch">LEVEL</span>
          </div>
          <div class="tip3d" id="fl3-tip" hidden></div>
          <div class="legend3d">
            <span><i class="swatch-zone"></i>Loaded Zone</span>
            <span><i class="swatch-cg"></i>Current CG</span>
            <span><i class="swatch-env"></i>CG Limits</span>
          </div>
        </div>
        <div class="ctrl3d">
          <label class="orbit-lbl" for="fl3-orbit">
            <span>Orbit Angle</span>
            <input type="range" id="fl3-orbit" min="-180" max="180" value="-34" step="1">
            <span class="mono" id="fl3-orbit-val">-34&deg;</span>
          </label>
          <div class="cam-presets" id="fl3-cams" role="group" aria-label="3D camera angles">
            <button type="button" data-cam="side">Port Side</button>
            <button type="button" data-cam="iso" class="active">3/4 View</button>
            <button type="button" data-cam="rear">3/4 Aft</button>
            <button type="button" data-cam="top">Top</button>
          </div>
          <div class="zoom3d" id="fl3-zoom" role="group" aria-label="3D camera zoom">
            <span>Zoom</span>
            <button type="button" data-zoom3d="-1" aria-label="Zoom out">&minus;</button>
            <button type="button" data-zoom3d="1" aria-label="Zoom in">+</button>
            <button type="button" data-zoom3d="fit">Fit</button>
          </div>
        </div>
      </div>
    </section>

    <section class="panel manifest fl-manifest">
      <h2>Load Manifest</h2>
      <table>
        <thead><tr><th>Zone</th><th>Arm (m)</th><th>Load</th><th>Moment (kg&middot;m)</th></tr></thead>
        <tbody id="fl-rows"></tbody>
        <tfoot id="fl-totals"></tfoot>
      </table>
    </section>

    <section class="panel analysis" id="fl-tele">
      <h2><span>Live Telemetry and CG Envelope</span><span class="sub-formula" id="fl-tsub"></span></h2>
      <div id="fl-stats" class="stats" aria-label="Key telemetry summary"></div>
      <div class="analysis-grid">
        <div class="analysis-left">
          <div class="analysis-block"><h3 class="sub"><span>Weight &amp; Moment Breakdown</span><span class="sub-formula">Moment = Weight &times; Arm</span></h3><div class="wb-wrap"><div id="fl-wb" class="calc"></div></div></div>
          <div class="analysis-block"><h3 class="sub"><span>Limit &amp; Safety Checks</span><span class="sub-formula">Training model</span></h3><div id="fl-checks" class="checks"></div><div class="checks-footer"><button type="button" id="fl-ls-btn" class="ls-open-btn" data-fleet>Load Sheet Receipt</button></div></div>
        </div>
        <div class="analysis-right">
          <h3 class="sub"><span>CG Envelope</span><span class="legend"><span><i class="swatch-env"></i>Envelope</span><span><i class="dot-bew"></i>OEW</span><span><i class="dot-cg"></i>Take-off CG</span></span></h3>
          <div class="chart-wrap"><svg id="fl-chart" viewBox="0 0 520 400" role="img" aria-label="CG envelope chart"></svg></div>
        </div>
      </div>
    </section>
  </main>
</div>`);
    initStatusToggle('#fleet .status', 'statusCollapsedFleet');
  }

  /* ---------- Rendering ---------- */
  const SHORT = { pf: 'Cabin fwd', pm: 'Cabin mid', pa: 'Cabin aft', cf: 'Fwd hold', ca: 'Aft hold', cb: 'Bulk hold', fuel: 'Fuel' };
  const badge = (cls, t) => `<span class="chk-badge ${cls}">${t}</span>`;
  const sign = n => (n >= 0 ? '+' : '&minus;') + Math.abs(n).toFixed(1);

  function buildRows() {
    const a = S.ac;
    $('fl-rows').innerHTML = a.zones.map(z => `<tr data-fz="${z.id}"><td><div class="manifest-zone">${icon(z.kind)}<span class="manifest-zone-copy"><b class="zn">${z.name}</b><small>${z.kind === 'pax' ? `Up to ${z.max} passengers at ${Wk(PAX_KG).main}` : z.kind === 'cargo' ? `Up to ${Wk(z.max).main}${z.vol ? ` (${z.vol} m&sup3; at 160 kg/m&sup3;)` : ''}` : `Up to ${Wk(z.max).main} (${fmt(z.max / 0.785)} L)`}</small></span></div></td>
      <td class="num">${f1(z.arm)}</td>
      <td><div class="wctl"><input type="range" min="0" max="${z.max}" step="${z.kind === 'pax' ? 1 : z.kind === 'fuel' ? 100 : 10}" value="0" data-fs="${z.id}" aria-label="${z.name} load slider, ${z.unit === 'pax' ? 'passengers' : 'kilograms'}">
      <input type="number" min="0" step="any" inputmode="decimal" data-fi="${z.id}" aria-label="${z.name} load in ${z.kind === 'pax' ? 'passengers' : SimUI.isMetric() ? 'kilograms' : 'pounds'}"><span class="fl-u">${wk(z)}</span></div></td>
      <td class="num" data-fm="${z.id}"></td></tr>`).join('');
  }

  const NAVY = '#0F2FA8', INK = '#0C1536', INK2 = '#46506F', OKC = '#127A3A', BADC = '#C4271C';
  const tx = (x, y, t, o = '') => `<text x="${f1(x)}" y="${f1(y)}" text-anchor="middle" ${o}>${t}</text>`;
  function renderOverlay(e) {
    const a = S.ac, p = a.__p, ps = SC.ps, D = p.D, hc = p.hc, top = p.top;
    const xp = arm => (p.L - arm - p.pivot) * ps, yp = m => -m * ps;
    const NAMES = { pf: 'CABIN FWD', pm: 'CABIN MID', pa: 'CABIN AFT', cf: 'FWD HOLD', ca: 'AFT HOLD', cb: 'BULK HOLD', fuel: 'FUEL' };
    const val = z => { const L = S.loads[z.id] || 0; return z.kind === 'pax' ? `${L} pax` : `${Wk(L).main} \u00B7 ${Wk(L).alt}`; };
    const box = (z, x, y, w, h, small) => {
      const L = S.loads[z.id] || 0, over = L > z.max;
      return ZoneBox.svg({ cls: `fzc${L > 0 ? ' loaded' : ''}${over ? ' bad' : ''}`, attrs: { 'data-fzone': z.id, tabindex: 0, role: 'button', 'aria-label': `${NAMES[z.id]}: ${val(z)}` },
        x, y, w, h, icon: z.kind, label: NAMES[z.id], arm: `ARM ${f1(z.arm)} m`, wt: val(z), wtSize: z.kind === 'pax' ? 11.5 : 9, wtFill: over ? BADC : NAVY, ty: y + 3, dy: [22, 34, 47], small });
    };
    let out = '', dots = '';
    const pax = a.zones.filter(z => z.kind === 'pax'), gap = (pax[1].arm - pax[0].arm + pax[2].arm - pax[1].arm) / 2;
    const bw = gap * ps - 6, bh = Math.max(58, .74 * D * ps);
    pax.forEach(z => { out += box(z, xp(z.arm) - bw / 2, yp(hc) - bh / 2, bw, bh, bw < 110); dots += `<circle cx="${f1(xp(z.arm))}" cy="${f1(yp(hc - .46 * D))}" r="3" fill="${NAVY}" stroke="#fff"/>`; });
    const CW = 118, CH = 58, r1 = yp(top) - 22 - CH, rowsY = [r1, r1 - CH - 12];
    const fin = a.__p.C.fin, finL = (p.L - fin.rootLE * p.L - p.pivot) * ps - 40, finR = (p.L - fin.rootTE * p.L - p.pivot) * ps + 40, finTopY = yp(top + fin.H) - 22 - CH;
    const placed = [];
    a.zones.filter(z => z.kind !== 'pax').sort((u, v) => v.arm - u.arm).forEach(z => {
      const cx = xp(z.arm); let rows = rowsY;
      if (cx + CW / 2 > finL && cx - CW / 2 < finR) rows = [finTopY];
      let y = rows[rows.length - 1];
      for (const ry of rows) if (!placed.some(q => q.y === ry && Math.abs(q.cx - cx) < CW + 6)) { y = ry; break; }
      placed.push({ cx, y });
      const dy = z.kind === 'fuel' ? (a.id === 'atr72' ? yp(top - .3) : yp(p.wy + .06 * D)) : yp(p.bel + .2 * D);
      out += `<path d="M${f1(cx)} ${f1(y + CH)} L${f1(cx)} ${f1(dy)}" stroke="${NAVY}" stroke-width="1" stroke-dasharray="3 3" opacity=".4"/>`;
      out += box(z, cx - CW / 2, y, CW, CH, true);
      dots += `<circle cx="${f1(cx)}" cy="${f1(dy)}" r="3" fill="${NAVY}" stroke="#fff"/>`;
    });
    const ay = yp(p.bel + .1 * D), ax = pc => xp(a.lemac + pc / 100 * a.mac);
    const cgx = ax(e.cg), cc = e.cgOut || e.tailSit ? BADC : OKC;
    out += dots + `<path d="M${f1(ax(e.fwd))} ${f1(ay)} H${f1(ax(a.aft))}" stroke="${OKC}" stroke-width="3.5"/>` +
      [e.fwd, a.aft].map(v => `<path d="M${f1(ax(v))} ${f1(ay - 5)} v10" stroke="${BADC}" stroke-width="1.75"/>`).join('') +
      `<path d="M${f1(cgx)} ${f1(ay + 3)} l-7 12 h14 Z" fill="${cc}" stroke="#fff" stroke-width="1.25"/>`;
    out += `<g pointer-events="none"><rect x="${f1(cgx - 118)}" y="${f1(ay + 16)}" width="236" height="18" rx="3" fill="#fff" stroke="${cc}" stroke-width="1.5"/>` +
      tx(cgx, ay + 28, `CG ${f1(e.cg)}% MAC \u00B7 limits ${f1(e.fwd)} to ${a.aft}%`, `font-size="11" font-weight="700" fill="${cc}" class="num"`) + '</g>';
    $('fs-cards').innerHTML = out;
    $('fl-pitch').textContent = e.tailSit ? 'TAIL SITTING' : `${e.pitch >= 0 ? 'TAIL DOWN' : 'NOSE DOWN'} ${Math.abs(e.pitch).toFixed(1)}\u00B0`;
  }

  function renderManifest(e) {
    const a = S.ac;
    a.zones.forEach(z => {
      const r = e.rows.find(q => q.id === z.id) || { over: false, mom: 0 };
      const sl = document.querySelector(`[data-fs="${z.id}"]`), nu = document.querySelector(`[data-fi="${z.id}"]`);
      if (sl) { sl.value = Math.min(S.loads[z.id] || 0, z.max); sl.style.setProperty('--pct', `${Math.min(100, (S.loads[z.id] || 0) / z.max * 100)}%`); sl.classList.toggle('past', !!r.over); }
      if (nu && document.activeElement !== nu) nu.value = +(z.kind === 'pax' ? (S.loads[z.id] || 0) : SimUI.outKg(S.loads[z.id] || 0)).toFixed(1);
      const fm = document.querySelector(`[data-fm="${z.id}"]`); if (fm) fm.textContent = fmt(r.mom);
    });
    const arm = a.oewArm;
    $('fl-totals').innerHTML = `<tr><td><b>Operating empty weight</b></td><td></td><td class="num tot-wt">${Wk(a.oew).main}${SimUI.alt(Wk(a.oew).alt)}</td><td class="num">${fmt(a.oew * arm)}</td></tr>` +
      `<tr><td><b>Take-off weight</b> &middot; CG ${f1(e.cg)}% MAC</td><td></td><td class="num tot-wt">${Wk(e.tow).main}${SimUI.alt(Wk(e.tow).alt)}</td><td class="num">${fmt(e.mom)}</td></tr>`;
  }

  function renderTelemetry(e) {
    const a = S.ac, R = S.rwy.len, sim = e.sim;
    const wBad = e.wOver, cgBad = e.cgOut || e.tailSit;
    $('fl-tsub').textContent = `${a.name} \u00B7 ${a.airline}`;
    $('fl-stats').innerHTML =
      `<div class="stat${wBad ? ' bad' : ''}"><span class="k">Take-off Weight</span><b>${Wk(e.tow).n}<small>${SimUI.wu()}</small></b><span class="eq">MTOW ${Wk(a.mtow).main} (${Math.round(e.tow / a.mtow * 100)}%) &middot; ${Wk(e.tow).alt}</span></div>` +
      `<div class="stat${e.zOver ? ' bad' : ''}"><span class="k">Zero-Fuel Weight</span><b>${Wk(e.zfw).n}<small>${SimUI.wu()}</small></b><span class="eq">MZFW ${Wk(a.mzfw).main} &middot; ${Wk(e.zfw).alt}</span></div>` +
      `<div class="stat${cgBad ? ' bad' : ' ok'}"><span class="k">Centre of Gravity</span><b>${f1(e.cg)}<small>% MAC</small></b><span class="eq">Limits ${f1(e.fwd)} to ${a.aft}% MAC &middot; ${f1(e.cgArm)} m from nose</span></div>` +
      `<div class="stat${e.nose < 1.5 ? ' bad' : ''}"><span class="k">Nose Gear Load</span><b>${f1(e.nose)}<small>%</small></b><span class="eq">${e.nose <= 0 ? 'Aircraft sits on its tail' : 'Share of weight on the nose gear'}</span></div>`;
    let body = `<tr class="bew"><th>Operating empty weight</th><td>${Wk(a.oew).n}${SimUI.alt(Wk(a.oew).alt)}</td><td>${f1(a.oewArm)}</td><td>${fmt(a.oew * a.oewArm)}</td></tr>`;
    e.rows.filter(r => r.kind !== 'fuel').forEach(r => { body += `<tr class="${r.kg ? '' : 'zero'}"><th>${r.name}${r.kind === 'pax' ? ` <small>(${r.v} pax)</small>` : ''}</th><td>${Wk(r.kg).n}${SimUI.alt(Wk(r.kg).alt)}</td><td>${f1(r.arm)}</td><td>${fmt(r.mom)}</td></tr>`; });
    const fr = e.rows.find(r => r.kind === 'fuel') || { kg: e.fuel || 0, arm: 0, mom: 0 };
    $('fl-wb').innerHTML = `<table class="wb"><thead><tr><th>Item</th><th>Weight<small>${SimUI.wu()}</small></th><th>Arm<small>m</small></th><th>Moment<small>kg&middot;m</small></th></tr></thead><tbody>${body}` +
      `<tr class="bew"><th>Zero-fuel weight</th><td>${Wk(e.zfw).n}${SimUI.alt(Wk(e.zfw).alt)}</td><td colspan="2"></td></tr>` +
      `<tr class="${fr.kg ? '' : 'zero'}"><th>Fuel</th><td>${Wk(fr.kg).n}${SimUI.alt(Wk(fr.kg).alt)}</td><td>${f1(fr.arm)}</td><td>${fmt(fr.mom)}</td></tr></tbody>` +
      `<tfoot><tr class="${wBad ? 'bad' : ''}"><th>Take-off weight</th><td>${Wk(e.tow).n}${SimUI.alt(Wk(e.tow).alt)}</td><td>${f1(e.cgArm)}</td><td>${fmt(e.mom)}</td></tr></tfoot></table>`;
    const chk = (cls, k, bd, v, eq) => `<div class="chk ${cls}"><div class="chk-top"><span class="k">${k}</span>${badge(cls, bd)}</div><b>${v}</b><span class="eq">${eq}</span></div>`;
    const tCls = sim.code === 'ok' ? (sim.tofl / R >= .85 ? 'warn' : 'ok') : 'bad';
    const tTxt = { ok: 'PASS', overrun: 'OVERRUN', norotate: 'NO ROTATION', late: 'TOO LATE', tailstrike: 'TAIL STRIKE', crash: 'CRASH' }[sim.code];
    $('fl-checks').innerHTML =
      chk(wBad ? 'bad' : 'ok', 'Max Take-Off Weight', wBad ? 'EXCEEDED' : 'PASS', `${Wk(e.tow).main} / ${Wk(a.mtow).main}`, wBad ? `Over MTOW by ${Wk(e.tow - a.mtow).main} (${Wk(e.tow - a.mtow).alt})` : `${Wk(a.mtow - e.tow).main} remaining (${Wk(a.mtow - e.tow).alt})`) +
      chk(e.zOver ? 'bad' : 'ok', 'Max Zero-Fuel Weight', e.zOver ? 'EXCEEDED' : 'PASS', `${Wk(e.zfw).main} / ${Wk(a.mzfw).main}`, e.zOver ? `Over MZFW by ${Wk(e.zfw - a.mzfw).main} (${Wk(e.zfw - a.mzfw).alt})` : `${Wk(a.mzfw - e.zfw).main} remaining (${Wk(a.mzfw - e.zfw).alt})`) +
      chk(cgBad ? 'bad' : e.cgNear ? 'warn' : 'ok', 'CG Envelope Range', cgBad ? 'EXCEEDED' : e.cgNear ? 'NEAR LIMIT' : 'PASS', `${f1(e.fwd)} &le; ${f1(e.cg)} &le; ${a.aft}% MAC`, e.tailSit ? 'CG is behind the main gear' : e.cg > a.aft ? `${f1(e.cg - a.aft)} points aft of the limit` : e.cg < e.fwd ? `${f1(e.fwd - e.cg)} points forward of the limit` : `${f1(Math.min(e.cg - e.fwd, a.aft - e.cg))} points from the nearest limit`) +
      chk(e.over.length ? 'bad' : 'ok', 'Seat and Hold Limits', e.over.length ? 'EXCEEDED' : 'PASS', e.over.length ? `Exceeded: ${e.over.join(', ')}` : 'Within all limits', `${e.pax} of ${a.seats} seats, ${Wk(e.cargoKg).main} (${Wk(e.cargoKg).alt}) cargo`) +
      chk(tCls, `Take-off on ${S.rwy.id}`, tTxt, sim.tofl ? `${SimUI.D(sim.tofl).main} of ${SimUI.D(R).main}` : `Runway ${SimUI.D(R).main}`, sim.code === 'ok' ? `${SimUI.D(sim.tofl).alt} of ${SimUI.D(R).alt}; uses ${Math.round(sim.tofl / R * 100)}% of the runway; VR ${Math.round(sim.sp.vr * KT)} kt` : 'See the takeoff simulation') +
      chk(e.tailSit ? 'bad' : e.pitch > a.tailAngle * .5 ? 'warn' : 'ok', 'Ground Attitude', e.tailSit ? 'TAIL SIT' : e.pitch > a.tailAngle * .5 ? 'TAIL LOW' : 'NOMINAL', `${e.pitch >= 0 ? 'Tail down ' : 'Nose down '}${Math.abs(e.pitch).toFixed(1)}\u00B0`, `Tail clears the ground up to ${a.tailAngle}\u00B0 of rotation`);
    renderChart(e);
  }

  function renderChart(e) {
    const a = S.ac, W = 520, H = 400, m = { l: 84, r: 16, t: 18, b: 46 };
    const x0 = Math.floor(Math.min(a.fwd[0] - 6, e.cg - 4, e.zfwCg - 4) / 5) * 5, x1 = Math.ceil(Math.max(a.aft + 6, e.cg + 4, e.zfwCg + 4) / 5) * 5;
    const wLo = Math.floor(a.oew * .9 / 1000) * 1000, wHi = Math.ceil(Math.max(a.mtow * 1.08, e.tow * 1.03) / 1000) * 1000;
    const X = v => m.l + (v - x0) / (x1 - x0) * (W - m.l - m.r), Y = w => H - m.b - (w - wLo) / (wHi - wLo) * (H - m.t - m.b);
    const pts = [[a.fwd[0], wLo], [a.fwd[0], a.oew], [a.fwd[1], a.mtow], [a.aft, a.mtow], [a.aft, wLo]].map(p => `${f1(X(p[0]))},${f1(Y(p[1]))}`).join(' ');
    let xt = '', yt = '';
    const xs = (x1 - x0) > 40 ? 10 : 5;
    for (let v = Math.ceil(x0 / xs) * xs; v <= x1; v += xs) xt += `<path d="M${f1(X(v))} ${H - m.b} v5" class="ft"/><text x="${f1(X(v))}" y="${H - m.b + 18}" text-anchor="middle" class="fl-t">${v}</text>`;
    const ws = Math.pow(10, Math.floor(Math.log10((wHi - wLo) / 5))) * ((wHi - wLo) / 5 / Math.pow(10, Math.floor(Math.log10((wHi - wLo) / 5))) > 3 ? 5 : 2);
    for (let v = Math.ceil(wLo / ws) * ws; v <= wHi; v += ws) yt += `<path d="M${m.l} ${f1(Y(v))} H${W - m.r}" class="fgrid"/><text x="${m.l - 8}" y="${f1(Y(v)) + 4}" text-anchor="end" class="fl-t">${fmt(v)}</text>`;
    const st = e.status.toLowerCase();
    $('fl-chart').innerHTML = `${yt}${xt}<polygon points="${pts}" class="fenv2"/>` +
      `<path d="M${m.l} ${f1(Y(a.mtow))} H${W - m.r}" class="fdash"/><text x="${W - m.r - 4}" y="${f1(Y(a.mtow)) - 5}" text-anchor="end" class="fl-t s">MTOW ${fmt(a.mtow)}</text>` +
      `<path d="M${m.l} ${f1(Y(a.mzfw))} H${W - m.r}" class="fdash"/><text x="${W - m.r - 4}" y="${f1(Y(a.mzfw)) - 5}" text-anchor="end" class="fl-t s">MZFW ${fmt(a.mzfw)}</text>` +
      `<path d="M${f1(X(e.zfwCg))} ${f1(Y(e.zfw))} L${f1(X(e.cg))} ${f1(Y(e.tow))}" class="fpath"/>` +
      `<circle cx="${f1(X(pct(a, a.oewArm)))}" cy="${f1(Y(a.oew))}" r="5" class="fbew"/>` +
      `<rect x="${f1(X(e.zfwCg) - 4.5)}" y="${f1(Y(e.zfw) - 4.5)}" width="9" height="9" class="fzfw"/>` +
      `<circle cx="${f1(X(e.cg))}" cy="${f1(Y(e.tow))}" r="7" class="fdot ${st}"/>` +
      `<text x="${(m.l + W - m.r) / 2}" y="${H - 6}" text-anchor="middle" class="fl-t b">CG, % MAC</text><text transform="translate(12 ${(H - m.b + m.t) / 2}) rotate(-90)" text-anchor="middle" class="fl-t b">Weight, kg</text>`;
  }

  function renderStatus(e) {
    const a = S.ac, R = S.rwy.len, ann = (id, cls, t) => { const el = $(id); el.className = 'ann ' + cls; el.textContent = t; };
    ann('fl-aw', e.wOver || e.zOver ? 'bad' : 'ok', e.wOver ? 'OVER MAX TAKE-OFF WEIGHT' : e.zOver ? 'OVER MAX ZERO-FUEL WEIGHT' : 'WITHIN ALLOWABLE WEIGHT');
    ann('fl-ac', e.cgOut || e.tailSit ? 'bad' : e.cgNear ? 'warn' : 'ok', e.tailSit ? 'CG BEHIND MAIN GEAR' : e.cg > a.aft ? 'CG AFT OF LIMIT' : e.cg < e.fwd ? 'CG FORWARD OF LIMIT' : e.cgNear ? 'CG NEAR A LIMIT' : 'WITHIN CG LIMITS');
    ann('fl-ab', e.over.length ? 'bad' : 'ok', e.over.length ? 'LOAD LIMIT EXCEEDED' : 'WITHIN SEAT & HOLD CAPS');
    const code = e.sim.code;
    ann('fl-at', code === 'ok' ? (e.sim.tofl / R >= .85 ? 'warn' : 'ok') : 'bad', { ok: e.sim.tofl / R >= .85 ? 'TAKEOFF RUN LONG' : 'TAKEOFF NORMAL', overrun: 'RUNWAY OVERRUN', norotate: 'CANNOT ROTATE', late: 'AIRBORNE TOO LATE', tailstrike: 'TAIL STRIKE', crash: 'CRASH AFTER LIFT-OFF' }[code]);
    SimUI.verdict('fl', e, `Weight ${Math.round(e.tow / a.mtow * 100)}% of MTOW, CG ${f1(e.cg)}% MAC inside ${f1(e.fwd)} to ${a.aft}%, takeoff uses ${Math.round(e.sim.tofl / R * 100)}% of the runway.`);
  }

  /* ---------- Takeoff scene ---------- */
  const TOD = {
    day: { sky: ['#6FB1E0', '#A3CFEC', '#D8EAF5'], sun: ['#FFF6C8', 140, 130, 22], hz: '#EAF3F8', hill: '#B9D0DF', far: '#9FBFD6', far2: '#8FB1CA', bld: '#7EA3C0', cloud: '#FFFFFF', cloudO: .8,
      term: '#D3D9E1', term2: '#B7C0CC', roof: '#8C97A8', glass: '#5C86B8', text: '#27324A', grass: '#6E9A5B', grass2: '#7AA865', apron: '#9AA3B0', asph: ['#46536A', '#2F3A4D'], lit: false },
    afternoon: { sky: ['#5A78AE', '#E58E64', '#F8CF98'], sun: ['#FFE2A0', 800, 330, 28], hz: '#FBE0BC', hill: '#B58581', far: '#B98672', far2: '#A67562', bld: '#936A5D', cloud: '#FFD7AE', cloudO: .7,
      term: '#DCC6B0', term2: '#C4A78F', roof: '#8F7266', glass: '#B7704E', text: '#4B2E22', grass: '#7C8A4D', grass2: '#8A9757', apron: '#A89684', asph: ['#4B4756', '#322F3D'], lit: false },
    night: { sky: ['#030615', '#101D45', '#27397A'], sun: ['#E8EEFF', 830, 120, 15], hz: '#34487F', hill: '#0E1838', far: '#142048', far2: '#0E1838', bld: '#0B1330', cloud: '#2E4078', cloudO: .45,
      term: '#2B3550', term2: '#222B44', roof: '#161C30', glass: '#F7D774', text: '#CFD8F0', grass: '#16301F', grass2: '#1B3926', apron: '#2A3140', asph: ['#1F2837', '#141B28'], lit: true }
  };

  function worldMarkup(t, R, pre = 'fs-') {
    const W = m => (m * WS).toFixed(1), T = TOD[t], G = GROUND, end = R + 1400;
    let o = `<rect x="${W(-1800)}" y="${G}" width="${W(1800 - 80)}" height="25" fill="${T.grass}"/><rect x="${W(R)}" y="${G}" width="${W(end - R + 1800)}" height="25" fill="${T.grass}"/>`;
    for (let d = R; d < end + 1800; d += 160) o += `<rect x="${W(d)}" y="${G}" width="${W(80)}" height="25" fill="${T.grass2}" opacity=".55"/>`;
    o += `<rect x="${W(-560)}" y="${G}" width="${W(480)}" height="25" fill="${T.apron}"/><path d="M${W(-560)} ${G + 12} H${W(-80)}" stroke="#E7C646" stroke-width="1.6" stroke-dasharray="${W(30)} ${W(14)}" opacity=".85"/>`;
    for (let k = 0; k < 4; k++) { const ky = G + 5 + k * 4.5; o += `<rect x="${W(8)}" y="${ky}" width="14" height="2.2" fill="#F3F6FF" opacity=".85"/><rect x="${(R * WS - 22).toFixed(1)}" y="${ky}" width="14" height="2.2" fill="#F3F6FF" opacity=".85"/>`; }
    [[300, 3.6], [450, 3], [600, 2.4]].forEach(([d, h]) => { if (d < R - 300) o += `<rect x="${W(d)}" y="${G + 5}" width="${W(30)}" height="${h}" fill="#F3F6FF" opacity=".8"/><rect x="${W(d)}" y="${G + 15}" width="${W(30)}" height="${h}" fill="#F3F6FF" opacity=".8"/>`; });
    o += `<rect x="${W(380)}" y="${G + 8}" width="${W(140)}" height="2.5" fill="#0B1220" opacity=".16"/><rect x="${W(400)}" y="${G + 16}" width="${W(110)}" height="2.5" fill="#0B1220" opacity=".16"/>`;
    o += `<path d="M${W(40)} ${G + 13} H${W(R - 40)}" stroke="#F3F6FF" stroke-width="2" stroke-dasharray="${W(24)} ${W(16)}" opacity=".7"/>`;
    for (let d = 20; d < R; d += 100) {
      o += `<rect x="${(d * WS - 2.5).toFixed(1)}" y="${G - 2}" width="5" height="2" fill="#0F172A"/><path d="M${W(d)} ${G - 2} v-3.5" stroke="#0F172A" stroke-width="1.5"/><circle cx="${W(d)}" cy="${G - 6.5}" r="2.4" fill="#FDE047" stroke="#0F172A" stroke-width=".8"/>`;
      if (T.lit) o += `<circle cx="${W(d)}" cy="${G - 6.5}" r="7" fill="#FFE9A6" opacity=".28"/>`;
    }
    o += `<rect x="${W(R)}" y="${G - 4}" width="5" height="29" fill="#D9483B"/>`;
    for (let d = R + 320; d < end; d += 70) { const rr = 10 + (d % 5); o += `<rect x="${(d * WS - 2).toFixed(1)}" y="${G - 14}" width="4" height="14" fill="#3F2F25"/><circle cx="${W(d)}" cy="${G - 24}" r="${rr}" fill="${t === 'night' ? '#0E2216' : '#3E7A45'}"/><circle cx="${(d * WS - 3).toFixed(1)}" cy="${(G - 27).toFixed(1)}" r="${(rr * .55).toFixed(1)}" fill="${t === 'night' ? '#14301F' : '#55935A'}" opacity=".7"/>`; }
    const tx0 = -430, tw = 350, th = 62, bx = wx(tx0), bw = wx(tw);
    function wx(m) { return m * WS; }
    o += `<rect x="${bx.toFixed(1)}" y="${G - th}" width="${bw.toFixed(1)}" height="${th}" fill="${T.term}"/><rect x="${bx.toFixed(1)}" y="${G - 14}" width="${bw.toFixed(1)}" height="14" fill="${T.term2}"/>`;
    o += `<path d="M${(bx - 6).toFixed(1)} ${G - th} H${(bx + bw + 6).toFixed(1)} l-5 -8 H${(bx + 5).toFixed(1)} z" fill="${T.roof}"/>`;
    const nWin = 20, ww = (bw - 16) / nWin;
    for (let i = 0; i < nWin; i++) o += `<rect x="${(bx + 8 + i * ww).toFixed(1)}" y="${G - th + 14}" width="${(ww - 4).toFixed(1)}" height="${T.lit ? 24 : 20}" fill="${T.glass}" opacity="${T.lit ? 1 : .88}"/>`;
    for (let i = 0; i <= 4; i++) o += `<rect x="${(bx + 4 + i * (bw - 8) / 4 - 1.5).toFixed(1)}" y="${G - th}" width="3" height="${th}" fill="${T.term2}" opacity=".7"/>`;
    [-300, -190].forEach(d => { o += `<rect x="${wx(d).toFixed(1)}" y="${G - 30}" width="${wx(42).toFixed(1)}" height="7" fill="${T.roof}"/><rect x="${(wx(d) + wx(42) - 4).toFixed(1)}" y="${G - 30}" width="4" height="30" fill="${T.roof}"/>`; });
    o += `<text x="${(bx + bw / 2).toFixed(1)}" y="${G - th + 9}" text-anchor="middle" font-family="Archivo, Segoe UI, sans-serif" font-weight="800" font-size="9" letter-spacing="2.5" fill="${T.text}">NAIA TERMINAL 3</text>`;
    const tw0 = wx(200);
    o += `<path d="M${(tw0 - 7).toFixed(1)} ${G} L${(tw0 - 4).toFixed(1)} ${G - 108} H${(tw0 + 4).toFixed(1)} L${(tw0 + 7).toFixed(1)} ${G} z" fill="${T.term}"/><path d="M${(tw0 - 20).toFixed(1)} ${G - 118} H${(tw0 + 20).toFixed(1)} l-4 -18 H${(tw0 - 16).toFixed(1)} z" fill="${T.glass}"/><rect x="${(tw0 - 23).toFixed(1)}" y="${G - 122}" width="46" height="6" rx="2" fill="${T.roof}"/><path d="M${tw0.toFixed(1)} ${G - 122} v-14" stroke="${T.roof}" stroke-width="1.5"/>`;
    if (T.lit) { o += `<circle cx="${tw0.toFixed(1)}" cy="${G - 138}" r="3" fill="#FF6A5A"/><circle cx="${tw0.toFixed(1)}" cy="${G - 138}" r="8" fill="#FF6A5A" opacity=".25"/>`; }
    let r = `<path d="M${W(-1800)} 505 H${W(end + 1800)}" stroke="#fff"/>`;
    const lab = R > 1200 ? 500 : 100;
    for (let d = -1500; d <= end + 1500; d += 100) if (d >= -1500) r += `<path d="M${W(d)} ${d % lab === 0 ? 498 : 501} V510" stroke="#fff"/>` + (d % lab === 0 && d >= 0 && d <= R + 1000 ? `<text x="${W(d)}" y="523" text-anchor="middle" font-size="11" fill="#fff" class="num">${fmt(d)}</text>` : '');
    o += `<g id="${pre}wr" style="display:none">${r}<text x="${W(0)}" y="489" text-anchor="middle" font-size="10" font-weight="700" fill="#FDE047">START</text><text x="${W(R)}" y="489" text-anchor="middle" font-size="10" font-weight="700" fill="#FDE047">RUNWAY END</text></g>`;
    return o;
  }

  function skyMarkup(t, gid = 'skg', flip) {
    const T = TOD[t], sx = flip ? 1000 - T.sun[1] : T.sun[1], sy = T.sun[2], sr = T.sun[3];
    let o = `<defs><linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${GROUND}"><stop offset="0" stop-color="${T.sky[0]}"/><stop offset=".62" stop-color="${T.sky[1]}"/><stop offset="1" stop-color="${T.sky[2]}"/></linearGradient>` +
      `<radialGradient id="${gid}s"><stop offset="0" stop-color="${T.sun[0]}" stop-opacity="${t === 'night' ? .35 : .85}"/><stop offset=".35" stop-color="${T.sun[0]}" stop-opacity="${t === 'night' ? .14 : .32}"/><stop offset="1" stop-color="${T.sun[0]}" stop-opacity="0"/></radialGradient></defs>` +
      `<rect width="1000" height="540" fill="url(#${gid})"/>`;
    if (t === 'night') for (let i = 0; i < 60; i++) o += `<circle cx="${(i * 197) % 1000}" cy="${(i * 83) % 330 + 8}" r="${i % 5 ? .8 : 1.4}" fill="#fff" opacity="${.3 + (i % 4) * .16}"/>`;
    o += `<circle cx="${sx}" cy="${sy}" r="${sr * 5.5}" fill="url(#${gid}s)"/><circle cx="${sx}" cy="${sy}" r="${sr}" fill="${T.sun[0]}"/>`;
    return o;
  }

  function farTile(t) {
    const T = TOD[t], G = GROUND; let o = '';
    [[70, 120, 1], [250, 70, .8], [430, 150, 1.1], [560, 96, .7]].forEach(([x, y, s]) => {
      o += `<g opacity="${T.cloudO}" fill="${T.cloud}"><ellipse cx="${x}" cy="${y}" rx="${46 * s}" ry="${9 * s}"/><ellipse cx="${x - 24 * s}" cy="${y + 3 * s}" rx="${28 * s}" ry="${7 * s}"/><ellipse cx="${x + 26 * s}" cy="${y + 4 * s}" rx="${30 * s}" ry="${6 * s}"/><ellipse cx="${x + 4 * s}" cy="${y - 7 * s}" rx="${24 * s}" ry="${8 * s}"/></g>`;
    });
    o += `<path d="M0 ${G} V${G - 44} C60 ${G - 62} 110 ${G - 70} 170 ${G - 52} S 270 ${G - 30} 330 ${G - 54} S 450 ${G - 78} 520 ${G - 50} S 580 ${G - 40} 600 ${G - 44} V${G} z" fill="${T.hill}"/>`;
    [26, 40, 22, 52, 30, 44, 24, 36, 56, 28, 42, 20].forEach((h, i) => { o += `<rect x="${i * 50 + 6}" y="${G - h}" width="30" height="${h}" fill="${T.far2}" opacity=".7"/>`; });
    [38, 62, 30, 84, 46, 70, 34, 56, 92, 40, 66, 28].forEach((h, i) => {
      const x = i * 50; o += `<rect x="${x}" y="${G - h}" width="38" height="${h}" fill="${i % 2 ? T.far : T.bld}"/>`;
      const rows = Math.floor((h - 8) / 9);
      for (let j = 0; j < rows; j++) for (let k = 0; k < 3; k++) {
        if (t === 'night') { if ((i * 7 + j * 3 + k * 5) % 3) o += `<rect x="${x + 5 + k * 11}" y="${G - 10 - j * 9}" width="5" height="4" fill="#F7D774" opacity="${.5 + ((i + j + k) % 3) * .18}"/>`; }
        else o += `<rect x="${x + 5 + k * 11}" y="${G - 10 - j * 9}" width="5" height="4" fill="#fff" opacity=".13"/>`;
      }
      if (i % 4 === 3) o += `<path d="M${x + 19} ${G - h} v-9" stroke="${T.bld}" stroke-width="1.4"/>`;
    });
    return o;
  }

  function highClouds(t) {
    const T = TOD[t]; let o = '';
    [[90, -40, 1.1], [260, -150, .9], [420, -90, 1.2], [540, -220, .8], [160, -260, 1], [350, -10, .7]].forEach(([x, y, s]) => {
      o += `<g opacity="${T.cloudO * .9}" fill="${T.cloud}"><ellipse cx="${x}" cy="${y}" rx="${50 * s}" ry="${10 * s}"/><ellipse cx="${x - 28 * s}" cy="${y + 3 * s}" rx="${30 * s}" ry="${8 * s}"/><ellipse cx="${x + 30 * s}" cy="${y + 4 * s}" rx="${32 * s}" ry="${7 * s}"/><ellipse cx="${x + 4 * s}" cy="${y - 8 * s}" rx="${26 * s}" ry="${9 * s}"/></g>`;
    });
    return o;
  }

  function sceneBase(t, R, pre, flip, statics = '') {
    const G = GROUND, T = TOD[t]; let tiles = '', hi = ''; for (let i = 0; i < 4; i++) { tiles += `<g transform="translate(${i * 600} 0)">${farTile(t)}</g>`; hi += `<g transform="translate(${i * 600} 0)">${highClouds(t)}</g>`; }
    return skyMarkup(t, pre + 'sky', flip) + `<g id="${pre}hc">${hi}</g><g id="${pre}far">${tiles}</g>` +
      `<defs><linearGradient id="${pre}hz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${T.hz}" stop-opacity="0"/><stop offset="1" stop-color="${T.hz}" stop-opacity=".75"/></linearGradient>` +
      `<linearGradient id="${pre}as" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${T.asph[0]}"/><stop offset="1" stop-color="${T.asph[1]}"/></linearGradient></defs>` +
      `<rect id="${pre}hzr" y="${G - 78}" width="1000" height="78" fill="url(#${pre}hz)"/>` +
      `<g id="${pre}gnd"><rect y="${G}" width="1000" height="90" fill="#1E293B"/><rect y="${G}" width="1000" height="25" fill="url(#${pre}as)"/><rect y="${G + 25}" width="1000" height="5" fill="#4D8B3E"/>` +
      `<g id="${pre}world">${worldMarkup(t, R, pre)}</g><path d="M0 ${G + 2} H1000 M0 ${G + 23.5} H1000" stroke="#F3F6FF" stroke-width="1.2" opacity=".85" id="${pre}edge"/>` +
      `<g id="${pre}static">${statics}</g><text id="${pre}runlbl" x="700" y="537" text-anchor="middle" font-size="11" fill="#fff" style="display:none">RUNWAY DISTANCE (m)</text><path d="M0 ${G} H1000" stroke="${INK}" stroke-width="1.5"/></g>`;
  }

  function baseFrame(pre, fr, PIVX, idle) {
    const shift = Math.max(0, fr.h * 5 - 160), q = id => document.getElementById(pre + id);
    q('world').setAttribute('transform', `translate(${(PIVX - fr.x * WS).toFixed(1)} 0)`);
    q('gnd').setAttribute('transform', `translate(0 ${shift.toFixed(1)})`);
    const fade = Math.max(0, 1 - shift / 260), sx = -(fr.x * WS * .05) % 600;
    q('far').setAttribute('transform', `translate(${sx.toFixed(1)} ${shift.toFixed(1)})`); q('far').style.opacity = fade.toFixed(3);
    q('hzr').setAttribute('transform', `translate(0 ${shift.toFixed(1)})`); q('hzr').style.opacity = fade.toFixed(3);
    q('hc').setAttribute('transform', `translate(${(sx * 1.6 % 600).toFixed(1)} ${(shift * .55).toFixed(1)})`);
    q('static').style.display = idle ? '' : 'none'; q('wr').style.display = idle ? 'none' : ''; q('runlbl').style.display = idle ? 'none' : '';
    return { lift: Math.min(fr.h * 5, 160), shift };
  }
  window.FleetScene = { TOD, skyMarkup, farTile, sceneBase, baseFrame, WS, tod: 'day' };
  const SC = { p: null, ps: 1, left: 0, PIVX: 0 };
  function buildSim() {
    const a = S.ac, p = a.__p, t = S.tod, R = S.rwy.len, G = GROUND, T = TOD[t];
    SC.p = p; SC.ps = Math.min(800 / p.L, 255 / p.Htot); SC.left = (1000 - p.L * SC.ps) / 2; SC.PIVX = SC.left + p.pivot * SC.ps;
    const sx = arm => SC.left + (p.L - arm) * SC.ps;
    const nose = p.nose || { x: p.L, y: p.hc };
    const beamGradId = `fl-beam-${a.id}-${t}`;
    const lights = T.lit
      ? `<defs><linearGradient id="${beamGradId}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFF3C4" stop-opacity=".24"/><stop offset="1" stop-color="#FFF3C4" stop-opacity="0"/></linearGradient></defs>` +
        `<path d="M${f2(nose.x)} ${f2(-nose.y)} L${f2(nose.x + 90)} ${f2(-nose.y + 8)} L${f2(nose.x + 90)} ${f2(-nose.y - 26)} Z" fill="url(#${beamGradId})"/>`
      : '';
    const tick = a.length > 50 ? 10 : 5;
    let ruler = `<path d="M${f1(SC.left)} 505 H${f1(sx(0))}" stroke="#fff"/>`;
    for (let v = 0; v <= p.L; v += tick) ruler += `<path d="M${f1(sx(v))} 500 V510" stroke="#fff"/><text x="${f1(sx(v))}" y="523" text-anchor="middle" font-size="11" fill="#fff" class="num">${v}</text>`;
    const stat = `<path d="M${f1(sx(0))} 8 V505" stroke="${t === 'night' ? '#8FA6FF' : NAVY}" stroke-width="1.5" stroke-dasharray="7 4"/><text x="${f1(sx(0)) - 6}" y="18" text-anchor="end" font-size="11" font-weight="600" fill="${t === 'night' ? '#E6ECFF' : INK}">DATUM STA 0.0 (NOSE)</text>` + ruler +
      `<text x="700" y="537" text-anchor="middle" font-size="11" fill="#fff">FUSELAGE STATION (m from nose)</text>` +
      `<path d="M${f1(SC.PIVX)} ${G + 4} l-12 19 h24 Z" fill="${NAVY}" stroke="#fff" stroke-width="1.2"/><text x="${f1(SC.PIVX)}" y="${G + 39}" text-anchor="middle" font-size="11" font-weight="600" fill="#fff">MAIN GEAR PIVOT STA ${f1(p.mArm)} m</text>`;
    $('fl-sim').innerHTML = sceneBase(t, R, 'fs-', true, stat) +
      `<g id="fs-plane"><g id="fs-body" transform="scale(${SC.ps.toFixed(3)}) translate(${(-p.pivot).toFixed(2)} 0)">${p.svg}${lights}<g id="fs-sparks"></g></g><g id="fs-cards"></g></g>` +
      `<g id="fs-fx"></g>`;
    const stg = document.querySelector('.fl-stage'); stg.scrollLeft = Math.max(0, stg.scrollWidth * (SC.PIVX / 1000) - stg.clientWidth / 2);
    drawFrame({ x: 0, h: 0, pitch: S.ev ? S.ev.pitch : 0, v: 0, phase: 'idle', tail: false, t: 0 });
  }

  function drawFrame(fr) {
    const p = SC.p, idle = fr.phase === 'idle', { lift } = baseFrame('fs-', fr, SC.PIVX, idle);
    let pitch = fr.pitch;
    if (S.ev && fr.phase === 'roll') pitch += Math.max(0, S.ev.pitch) * Math.max(0, 1 - Math.pow(fr.v / (S.run ? S.run.sp.vr : 70), 2));
    else if (S.ev && idle) pitch = S.ev.pitch;
    $('fs-plane').setAttribute('transform', `translate(${SC.PIVX.toFixed(1)} ${(GROUND - lift).toFixed(1)}) rotate(${(-pitch).toFixed(2)})`);
    $('fs-cards').style.pointerEvents = idle ? 'auto' : 'none'; $('fs-cards').style.opacity = idle ? 1 : 0;
    $('fs-sparks').innerHTML = fr.tail && fr.h < 1.5 ? Array.from({ length: 7 }, () => `<path d="M${(.2 + Math.random() * .6).toFixed(2)} ${(-p.yTail + .1).toFixed(2)} l${(-(1 + Math.random() * 2.6)).toFixed(2)} ${(Math.random() * 1.1 - .2).toFixed(2)}" stroke="#FFB938" stroke-width=".22"/>`).join('') : '';
    $('fs-fx').innerHTML = fr.phase === 'crash' ? Array.from({ length: 9 }, (_, i) => `<circle cx="${(SC.PIVX - 70 + i * 18 + Math.random() * 12).toFixed(0)}" cy="${(GROUND - 8 - Math.random() * 34).toFixed(0)}" r="${(8 + Math.random() * 14).toFixed(0)}" fill="${i % 3 ? '#E8782A' : '#3A3A3A'}" opacity=".6"/>`).join('') : (fr.phase === 'overrun' || fr.phase === 'abort') && fr.v > 1 ? Array.from({ length: 6 }, (_, i) => `<circle cx="${(SC.PIVX - 60 + i * 26 + Math.random() * 10).toFixed(0)}" cy="${(GROUND - 4 - Math.random() * 18).toFixed(0)}" r="${(6 + Math.random() * 9).toFixed(0)}" fill="#C9B98F" opacity=".45"/>`).join('') : '';
  }

  const hudSet = (fr, run) => {
    const R = S.rwy.len, sp = run ? run.sp : null, kt = v => Math.round(v * KT);
    const chip = SimUI.chip;
    SimUI.hud('fl',
      chip('Speed', `${kt(fr.v)} <small>kt</small>`) + chip('Distance', `${SimUI.D(fr.x).n} <small>${SimUI.D(fr.x).u} &middot; ${SimUI.D(fr.x).alt}</small>`) +
      chip(fr.x > R ? 'Past runway end' : 'Runway left', `${SimUI.D(Math.abs(R - fr.x)).n} <small>${SimUI.D(Math.abs(R - fr.x)).u} &middot; ${SimUI.D(Math.abs(R - fr.x)).alt}</small>`) + chip('Height', `${SimUI.D(fr.h).n} <small>${SimUI.D(fr.h).u} &middot; ${SimUI.D(fr.h).alt}</small>`) +
      chip('V1', sp ? kt(sp.v1) : '&ndash;', sp && fr.v >= sp.v1) + chip('VR', sp ? kt(sp.vr) : '&ndash;', sp && fr.v >= sp.vr) + chip('V2', sp ? kt(sp.v2) : '&ndash;', sp && fr.h >= 10.7) + chip('Pitch', `${f1(fr.pitch)}<small>\u00B0</small>`));
  };

  function outcome(e, run) {
    const a = S.ac, R = S.rwy.len, c = run ? run.code : 'ready';
    const DD = x => `${SimUI.D(x).main} (${SimUI.D(x).alt})`, WK = kg => `${Wk(kg).main} (${Wk(kg).alt})`;
    let cls = 'ok', b = 'NORMAL', h = '', t = '';
    if (e.tailSit) { cls = 'bad'; b = 'TAIL SIT'; h = 'The aircraft tips onto its tail'; t = `CG ${f1(e.cg)}% MAC is behind the main gear, so the aircraft cannot take off. Move load forward.`; }
    else if (c === 'ready') { cls = e.status === 'SAFE' ? 'ok' : e.status === 'CAUTION' ? 'warn' : 'bad'; b = 'READY'; h = 'Press Start takeoff'; t = `${e.status}: ${e.bad.concat(e.warn)[0] || 'loaded within limits'}.`; }
    else if (c === 'ok') {
      const over = e.wOver; cls = over || run.tofl / R >= .85 ? 'warn' : 'ok'; b = over ? 'AIRBORNE, OVERWEIGHT' : 'NORMAL TAKEOFF';
      h = `Lift-off after ${DD(run.lof)}, 35 ft at ${DD(run.tofl)}`;
      t = `${Math.round(run.tofl / R * 100)}% of the ${DD(R)} runway used. Initial climb gradient ${(run.grad * 100).toFixed(1)}%.` + (over ? ` The load is ${WK(e.tow - a.mtow)} over MTOW, so this is not an approved departure and the margins are thin.` : '') + (e.cgOut ? ' CG is outside the envelope.' : '');
    }
    else if (c === 'overrun') { cls = 'bad'; b = 'RUNWAY OVERRUN'; h = `Ran ${DD(run.overrunBy)} past the end of Runway ${S.rwy.id}`; t = `${WK(e.tow)} needs a longer run than ${DD(R)} to reach lift-off speed (${Math.round(run.sp.vlof * KT)} kt).` + (e.wOver ? ' Overweight loads need more speed and more runway.' : ' Choose a longer runway or reduce weight.'); }
    else if (c === 'norotate') { cls = 'bad'; b = 'CANNOT ROTATE'; h = 'Nose-heavy: the aircraft will not lift its nose'; t = `CG ${f1(e.cg)}% MAC is ${f1(run.def)} points forward of the ${f1(e.fwd)}% limit. The elevator cannot rotate the aircraft and it runs off the end.`; }
    else if (c === 'late') { cls = 'bad'; b = 'CRASH BEYOND RUNWAY'; h = 'Lifted off too late and hit obstacles past the runway end'; t = `The aircraft was still low when the ${fmt(R)} m runway ended.`; }
    else if (c === 'crash') { cls = 'bad'; b = 'CRASH'; h = 'The aircraft lifts off, cannot climb, stalls and crashes'; t = (e.wOver ? `${fmt(e.tow - a.mtow)} kg over MTOW leaves no climb margin. ` : '') + (e.cgOut ? `CG ${f1(e.cg)}% MAC is outside the envelope, so the aircraft is uncontrollable in pitch. ` : '') + (e.over.length || e.zOver ? 'A load limit is exceeded. ' : '') + 'Do not take off in this condition.'; }
    else if (c === 'tailstrike') { cls = 'bad'; b = 'TAIL STRIKE'; h = 'The tail hit the runway and the takeoff was abandoned'; t = `CG ${f1(e.cg)}% MAC is behind the ${a.aft}% limit. The aircraft over-rotates past ${a.tailAngle}\u00B0, the tail scrapes the runway and the aircraft cannot fly.`; }
    SimUI.outcome('fl', cls, b, h, t);
  }

  function clearEnd() { const n = $('fs-end'); if (n) n.remove(); }
  function showEnd(e, run) {
    clearEnd(); const o = $('fl-out'); if (!o) return;
    const cls = o.className.replace('chk', '').trim().split(/\s+/)[0] || 'ok', badge = $('fl-outb').textContent, head = $('fl-outh').textContent;
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.id = 'fs-end'; g.innerHTML = SimUI.endBanner(cls, badge, head); $('fl-sim').appendChild(g);
  }
  function stopSim() { clearEnd(); if (loopH) loopH.stop(); loopH = null; S.running = false; S.run = null; const s = $('fl-start'); if (s) { s.disabled = false; s.textContent = 'Start takeoff'; } }
  function resetSim() { stopSim(); if (!S.ac) return; drawFrame({ x: 0, h: 0, pitch: S.ev.pitch, v: 0, phase: 'idle', tail: false, t: 0 }); hudSet({ x: 0, v: 0, h: 0, pitch: S.ev.pitch }, null); outcome(S.ev, null); }

  function startSim() {
    const e = S.ev, a = S.ac, R = S.rwy.len;
    stopSim();
    const blocked = (b, h, t) => { SimUI.outcome('fl', 'bad', b, h, t); showEnd(); };
    if (!a.zones.some(z => z.kind !== 'fuel' && (S.loads[z.id] || 0) > 0)) return blocked('NO PAYLOAD', 'Add passengers or cargo before takeoff', 'The aircraft has nothing on board to carry. Drag a payload block onto a zone or type an amount first.');
    if (!a.zones.some(z => z.kind === 'fuel' && (S.loads[z.id] || 0) > 0)) return blocked('NO FUEL', 'Add fuel before takeoff', 'The engines will not run without fuel on board.');
    if (e.tailSit) { outcome(e, null); drawFrame({ x: 0, h: 0, pitch: e.pitch, v: 0, phase: 'idle', tail: true, t: 0 }); $('fl-outb').textContent = 'TAIL SIT'; $('fl-out').className = 'chk bad'; $('fl-outb').className = 'chk-badge bad'; showEnd(); return; }
    const run = TakeoffSim.run(a, { mass: e.tow, mtow: a.mtow, doom: e.zfw > a.mzfw * 1.02 || e.over.length > 0, cgPct: e.cg, fwdLim: e.fwd, aftLim: e.aft, rwy: R, frames: true });
    SimUI.outcome('fl', 'warn', 'RUNNING', 'Takeoff in progress', '');
    S.run = run; S.running = true; $('fl-start').disabled = true; $('fl-start').textContent = 'Running';
    loopH = SimUI.loop({ frames: run.frames, speed: SPEEDUP, draw: drawFrame, hud: fr => hudSet(fr, run), alive: () => S.running,
      done: l => { drawFrame(l); hudSet(l, run); outcome(e, run); showEnd(e, run); S.running = false; $('fl-start').disabled = false; $('fl-start').textContent = 'Run again'; loopH = null; } });
    if (reduce) loopH.finish();
  }

  const HINT2 = 'Type an amount for each block, then drag a block onto a matching zone, or tap a block and then tap a zone. Drag a loaded zone onto another zone of the same kind to move all of its load. The Load Manifest sliders still work. On phones, zoom in and swipe horizontally to pan.';
  const HINT3 = 'Drag a block onto a 3D zone (or tap a block then tap a 3D zone) to load it, or drag one loaded 3D zone onto another to move its load. Drag to orbit (one finger on a phone), use the Zoom controls, scroll or pinch to zoom. On a touch screen, press and hold a loaded zone to move its load.';

  /* ---------- Orchestration ---------- */
  function render() {
    const a = S.ac; if (!a) return;
    const e = S.ev = evaluate(a, S.loads, S.rwy.len);
    renderStatus(e); renderOverlay(e); renderManifest(e); renderTelemetry(e);
    if (typeof View3DFleet !== 'undefined') View3DFleet.update(a, e, S.loads, (z, n) => z.kind === 'pax' ? `${fmt(n)} pax` : Wk(n).main);
    if (S.running) stopSim();
    resetSim();
  }

  function select(id) {
    stopSim();
    S.mode = id; const bay = $('bay'), fl = $('fleet');
    profileZoom = 100;
    $('fl-sim').style.width = '100%';
    document.querySelector('.fl-stage').scrollLeft = 0;
    document.querySelectorAll('.ftabs [data-ac]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.ac === id)));
    const links = { bay: document.querySelector('.nav nav a[data-orig="#bay"]'), tele: document.querySelector('.nav nav a[data-orig="#tele"]'), go: document.querySelector('.go') };
    if (id === 'c150') {
      note('');
      bay.hidden = false; fl.hidden = true; $('activeName').textContent = cessna.name; $('activeName').scrollLeft = 0;
      links.bay.setAttribute('href', '#bay'); links.tele.setAttribute('href', '#tele'); links.go.setAttribute('href', '#bay');
      $('footSpec').innerHTML = cessna.foot;
      setTimeout(() => window.dispatchEvent(new Event('resize')), 30);
      return;
    }
    const a = FLEET[id]; S.ac = a;
    if (!a.__p) a.__p = plane(a, a.id);
    bay.hidden = true; fl.hidden = false;
    $('activeName').textContent = `${a.name} (${a.airline})`; $('activeName').scrollLeft = 0;
    links.bay.setAttribute('href', '#fleet'); links.tele.setAttribute('href', '#fl-tele'); links.go.setAttribute('href', '#fleet');
    $('footSpec').innerHTML = `<li>${a.name}</li><li>${a.airline}</li>`;
    if (!saved[id]) saved[id] = Object.fromEntries(a.zones.map(z => [z.id, 0]));
    S.loads = { ...saved[id] };
    note(notes[id] || '');
    buildRows();
    S.ev = evaluate(a, S.loads, S.rwy.len); buildSim(); render();
    if (typeof View3DFleet !== 'undefined' && !$('fl-view3d').hidden) View3DFleet.setTab(true);
  }

  function initDrop() {
    let drag = null, armed = null, suppress = false, msgT = 0;
    const zone = id => S.ac.zones.find(z => z.id === id), amount = k => { const v = parseFloat(document.querySelector(`[data-fbw="${k}"]`).value); return k === 'pax' ? v : SimUI.inKg(v); };
    const shown = (z, n) => z.kind === 'pax' ? `${fmt(n)} pax` : Wk(n).main;
    const say = t => { const m = $('fl-msg'); m.textContent = t; clearTimeout(msgT); msgT = setTimeout(() => { m.textContent = ''; }, 4000); };
    const zoneAt = (x, y) => { const el = document.elementFromPoint(x, y); return el && el.closest && el.closest('.fzc'); };
    const clearOver = () => document.querySelectorAll('.fzc.over').forEach(e => e.classList.remove('over'));
    const arm = k => { armed = k; document.querySelectorAll('[data-fblock]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.fblock === k))); };
    const finish = () => { if (drag && drag.ghost) drag.ghost.remove(); drag = null; clearOver(); };
    const WHERE = { pax: 'a cabin zone', cargo: 'a hold', fuel: 'the fuel tanks' };
    function addBlock(kind, id) {
      const z = zone(id); if (!z) return;
      if (z.kind !== kind) return say(`${{ pax: 'Passengers', cargo: 'Cargo', fuel: 'Fuel' }[kind]} can only go in ${WHERE[kind]}.`);
      const n = amount(kind); if (!(n > 0)) { document.querySelector(`[data-fbw="${kind}"]`).focus(); return say('Type an amount in the block first.'); }
      const cur = S.loads[id] || 0, nv = Math.min(z.max, Math.round((cur + n) * 10) / 10);
      if (nv !== cur) { notes[S.ac.id] = ''; note(''); }
      S.loads[id] = nv; saved[S.ac.id] = { ...S.loads }; say(nv < cur + n ? `${z.name} is full at ${shown(z, z.max)}.` : `Added ${shown(z, n)} to ${z.name}.`); render();
    }
    function transfer(from, to) {
      const a = zone(from), b = zone(to); if (!a || !b || from === to) return;
      if (a.kind !== b.kind) return say(`${a.name} can only move to ${WHERE[a.kind]}.`);
      const mv = Math.min(S.loads[from] || 0, b.max - (S.loads[to] || 0)); if (mv <= 0) return say(`${b.name} is full.`);
      S.loads[from] = Math.round(((S.loads[from] || 0) - mv) * 10) / 10; S.loads[to] = Math.round(((S.loads[to] || 0) + mv) * 10) / 10; saved[S.ac.id] = { ...S.loads }; notes[S.ac.id] = ''; note(''); say(`Moved ${shown(a, mv)} to ${b.name}.`); render();
    }
    const live = () => $('fleet') && $('fleet').offsetParent && !S.running;
    document.addEventListener('pointerdown', e => {
      suppress = false; if (e.button > 0 || !live()) return;
      const blk = e.target.closest('[data-fblock]'), z = e.target.closest('.fzc');
      if (!blk && !z && armed !== null && !(e.target.closest && e.target.closest('#fl3-stage'))) arm(null);
      if (blk) drag = { kind: blk.dataset.fblock, x: e.clientX, y: e.clientY, label: blk.textContent };
      else if (z && (S.loads[z.dataset.fzone] || 0) > 0) { const zz = zone(z.dataset.fzone); drag = { from: z.dataset.fzone, x: e.clientX, y: e.clientY, label: `Move ${fmt(S.loads[z.dataset.fzone])} ${zz.unit}` }; }
    });
    document.addEventListener('pointermove', e => {
      if (!drag) return;
      if (!drag.ghost) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return; drag.ghost = Object.assign(document.createElement('div'), { className: 'ghost', textContent: drag.label }); document.body.appendChild(drag.ghost); }
      drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px'; clearOver(); const z = zoneAt(e.clientX, e.clientY); if (z) z.classList.add('over');
    });
    document.addEventListener('pointerup', e => {
      if (drag && drag.ghost) { suppress = true; const z = zoneAt(e.clientX, e.clientY); if (z) drag.from ? transfer(drag.from, z.dataset.fzone) : addBlock(drag.kind, z.dataset.fzone); }
      finish();
    });
    document.addEventListener('pointercancel', finish);
    document.addEventListener('click', e => {
      if (!live()) return; if (suppress) { suppress = false; return; }
      const blk = e.target.closest('[data-fblock]'), z = e.target.closest('.fzc');
      if (blk) arm(armed === blk.dataset.fblock ? null : blk.dataset.fblock);
      else if (z) { if (armed) addBlock(armed, z.dataset.fzone); else { const row = document.querySelector(`#fl-rows [data-fz="${z.dataset.fzone}"] input`); if (row) row.focus(); } }
      else if (armed !== null && !(e.target.closest && e.target.closest('#fl3-stage'))) arm(null);
    });
    window.__fleetLoad = { armed: () => armed, amount: k => { const v = amount(k); return v > 0 ? v : 0; }, add: (k, id) => { if (live()) addBlock(k, id); }, transfer: (a, b) => { if (live()) transfer(a, b); } };
    document.addEventListener('keydown', e => {
      if (!live()) return; if (e.key === 'Escape') { arm(null); finish(); }
      const z = e.target.closest && e.target.closest('.fzc'); if (z && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); armed ? addBlock(armed, z.dataset.fzone) : null; }
    });
  }

  function init() {
    cessna = { name: $('activeName').textContent, foot: $('footSpec').innerHTML };
    document.querySelectorAll('.nav nav a').forEach(l => l.dataset.orig = l.getAttribute('href'));
    build();
    if (typeof LoadSheet !== 'undefined') {
      LoadSheet.init({
        getState: () => {
          const fl = $('fleet');
          if (!fl || fl.hidden || !S.ac) return null;
          return {
            ac: S.ac,
            loads: { ...S.loads },
            meta: { rwyLen: S.rwy && S.rwy.len, rwyId: S.rwy && S.rwy.id, mode: 'fleet' }
          };
        }
      });
    }
    $('fl-ls-btn').addEventListener('click', () => {
      if (typeof LoadSheet !== 'undefined' && S.ac) {
        LoadSheet.open(S.ac, S.loads, { rwyLen: S.rwy && S.rwy.len, rwyId: S.rwy && S.rwy.id, mode: 'fleet' });
      }
    });
    document.querySelector('.ftabs').addEventListener('click', e => { const b = e.target.closest('[data-ac]'); if (b && b.dataset.ac !== S.mode) select(b.dataset.ac); });
    $('fl-zoom2d').addEventListener('click', e => {
      const button = e.target.closest('[data-z]'); if (!button) return;
      const direction = Number(button.dataset.z);
      profileZoom = direction === 0 ? 100 : Math.max(100, Math.min(300, profileZoom + direction * 50));
      const stage = document.querySelector('.fl-stage'), svg = $('fl-sim');
      svg.style.width = `${profileZoom}%`;
      if (profileZoom === 100) stage.scrollLeft = 0;
      else {
        const maxScroll = stage.scrollWidth - stage.clientWidth;
        const center = stage.scrollWidth * (SC.PIVX / 1000) - stage.clientWidth / 2;
        stage.scrollLeft = Math.max(0, Math.min(maxScroll, center));
      }
    });
    $('fl-presets').addEventListener('click', e => {
      const b = e.target.closest('[data-p]'); if (!b) return;
      const a = S.ac;
      const nextLoads = preset(a, b.dataset.p);
      saved[a.id] = { ...nextLoads };
      S.loads = { ...nextLoads };
      const msg = b.dataset.p === 'reset' ? 'Payload and fuel cleared. Handbook empty weight restored.' : `Loaded: ${b.textContent.trim()}`;
      notes[a.id] = b.dataset.p === 'reset' ? '' : msg;
      note(msg);
      render();
    });
    const rows = $('fl-rows');
    rows.addEventListener('input', e => {
      const id = e.target.dataset.fs || e.target.dataset.fi; if (!id) return;
      let v = parseFloat(e.target.value); const zz = S.ac.zones.find(q => q.id === id); if (e.target.dataset.fi && zz && zz.kind !== 'pax') v = SimUI.inKg(v);
      S.loads[id] = Number.isFinite(v) ? Math.max(0, v) : 0; saved[S.ac.id] = { ...S.loads }; notes[S.ac.id] = ''; note(''); render();
    });
    rows.addEventListener('focusout', e => { const id = e.target.dataset.fi; if (id) { const zz = S.ac.zones.find(q => q.id === id); e.target.value = +(zz && zz.kind !== 'pax' ? SimUI.outKg(S.loads[id] || 0) : (S.loads[id] || 0)).toFixed(1); } });
    window.addEventListener('units-change', ev => {
      if (!S.ac) return;
      const k = ev.detail.to === 'metric' ? SimUI.LB : 1 / SimUI.LB, word = SimUI.isMetric() ? 'kilograms' : 'pounds';
      ['cargo', 'fuel'].forEach(q => { const i = document.querySelector(`[data-fbw="${q}"]`); const v = parseFloat(i.value); if (v > 0) i.value = +(v * k).toFixed(1); i.placeholder = SimUI.wu(); i.setAttribute('aria-label', `${{ cargo: 'Cargo', fuel: 'Fuel' }[q]} block amount in ${word}`); });
      buildRows(); render();
    });
    document.addEventListener('change', ev => {
      const el = ev.target; if (!el.classList || !el.classList.contains('cd')) return;
      const t = el.classList.contains('cd-t'), lim = t ? [-20, 50] : [0, 9000];
      const v = Math.max(lim[0], Math.min(lim[1], Number(el.value) || 0));
      TakeoffSim.cond[t ? 'temp' : 'elev'] = v;
      document.querySelectorAll(t ? '.cd-t' : '.cd-e').forEach(x => { x.value = v; });
      window.dispatchEvent(new Event('cond-change'));
    });
    window.addEventListener('cond-change', () => { if ($('fleet') && $('fleet').offsetParent) { stopSim(); buildSim(); render(); } });
    $('fl-rwy').addEventListener('change', e => { const r = RUNWAYS.find(q => q.id === e.target.value); if (r) { S.rwy = r; buildSim(); render(); } });
    $('fl-tod').addEventListener('click', e => {
      const b = e.target.closest('[data-t]'); if (!b) return; FleetScene.tod = b.dataset.t; window.dispatchEvent(new Event('tod-change'));
    });
    window.addEventListener('tod-change', () => {
      S.tod = FleetScene.tod;
      document.querySelectorAll('.fl-tod button').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.t === S.tod)));
      if ($('fleet') && $('fleet').offsetParent) { stopSim(); buildSim(); render(); }
    });
    const setView = v3 => { $('fl-view2d').hidden = v3; $('fl-view3d').hidden = !v3; $('fl-tab2d').setAttribute('aria-selected', String(!v3)); $('fl-tab3d').setAttribute('aria-selected', String(v3)); if (v3) stopSim(); $('fl-hint').textContent = v3 ? HINT3 : HINT2; if (typeof View3DFleet !== 'undefined') View3DFleet.setTab(v3); };
    $('fl-tab2d').addEventListener('click', () => setView(false)); $('fl-tab3d').addEventListener('click', () => setView(true));
    initDrop();
    $('fl-start').addEventListener('click', startSim);
    $('fl-reset').addEventListener('click', resetSim);
  }

  window.__fleetState = () => (S.ac
    ? {
        ac: S.ac,
        loads: { ...S.loads },
        meta: { rwyLen: S.rwy && S.rwy.len, rwyId: S.rwy && S.rwy.id, mode: 'fleet' }
      }
    : null);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();