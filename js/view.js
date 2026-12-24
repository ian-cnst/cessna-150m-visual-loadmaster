/* All rendering: SVG side profile, telemetry, manifest and CG chart. */
const $ = id => document.getElementById(id);
const fmt = (n, d = 0) => n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const NAVY = '#0F2FA8', INK = '#0C1536', INK2 = '#46506F', LINE = '#B9C6F0', OK = '#127A3A', BAD = '#C4271C';
const GROUND = 450;
const IN_TO_M = 0.0254, LB_TO_KG = 0.45359237, GAL_TO_L = 3.785411784;
const tag = (n, a = {}, inner = '') => `<${n} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ')}>${inner}</${n}>`;
const text = (x, y, s, a = {}) => tag('text', Object.assign({ x, y, 'font-size': 11, fill: INK2, 'text-anchor': 'middle' }, a), s);
const line = (x1, y1, x2, y2, a = {}) => tag('line', Object.assign({ x1, y1, x2, y2, stroke: INK2, 'stroke-width': 1 }, a));

/* Unit helpers (internal state stays in lbs / in / lb·in). */
const lenUnit = () => SimUI.isMetric() ? 'm' : 'in';
const momUnit = () => SimUI.isMetric() ? 'kg·m' : 'lb·in';
const outLen = inches => SimUI.isMetric() ? inches * IN_TO_M : inches;
const outMom = lbIn => SimUI.isMetric() ? lbIn * LB_TO_KG * IN_TO_M : lbIn;
const fmtLen = (inches, d) => `${fmt(outLen(inches), d !== undefined ? d : (SimUI.isMetric() ? 3 : 2))} ${lenUnit()}`;
const fmtMom = (lbIn, d) => fmt(outMom(lbIn), d !== undefined ? d : (SimUI.isMetric() ? 1 : 0));

/* Simple line icons (original, 24 x 24 grid). */
const ICONS = {
  crew: '<circle cx="12" cy="10" r="3.5"/><path d="M6.5 10a5.5 5.5 0 0 1 11 0"/><path d="M5 21c0-3.8 3.1-6 7-6s7 2.2 7 6"/><path d="M17.5 10v2.5l-2.5 1"/>',
  pax: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
  cargo: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5l9 4.5 9-4.5"/><path d="M12 12v9"/>',
  fuel: '<path d="M12 3s6 6.2 6 10.5A6 6 0 0 1 6 13.5C6 9.2 12 3 12 3z"/>'
};
const ICON_OF = { crew: 'crew', pax: 'pax', fwd: 'cargo', aft: 'cargo', fuel: 'fuel' };
const icon = (k, attrs = 'class="ico"') => `<svg ${attrs} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k]}</svg>`;

/* Grow a number box to fit what is typed (monospace, so characters have equal width). */
const fit = el => { el.style.width = `calc(${Math.min(Math.max(el.value.length, 4), 14) + 1}ch + 44px)`; };

const View = {
  map(ac) {
    const [a, b] = ac.geo.range, s = 700 / (b - a);
    return { s, X: sta => 150 + (sta - a) * s, Y: h => GROUND - h * s };
  },

  buildScene(ac) {
    const g = ac.geo, { s, X, Y } = this.map(ac), px = X(ac.gear), ay = Y(g.axis);
    const grad = (id, stops) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops.map(p => `<stop offset="${p[0]}" stop-color="${p[1]}"/>`).join('')}</linearGradient>`;
    let out = tag('defs', {}, grad('sky', [[0, '#8FC5E6'], [1, '#BFDDF0']]) + grad('skin', [[0, '#FFFFFF'], [.6, '#F3F4F6'], [1, '#C4C9D0']]) + grad('glass', [[0, '#64748B'], [1, '#1F2937']]));
    out += tag('rect', { x: 0, y: 0, width: 1000, height: GROUND, fill: 'url(#sky)' });

    // Distant airfield silhouette on horizon (hangar & ATC tower)
    out += tag('path', {
      d: `M825 ${GROUND} v-14 l26 -8 l26 8 v14 z M894 ${GROUND} v-26 h-4 v-7 h18 v7 h-4 v26 z`,
      fill: '#9EC3DC',
      opacity: 0.72
    });

    // Runway surface directly at GROUND so tires sit cleanly on the asphalt
    out += tag('rect', { x: 0, y: GROUND, width: 1000, height: 90, fill: '#1E293B' });
    out += tag('rect', { x: 0, y: GROUND, width: 1000, height: 25, fill: '#334155' });
    out += tag('rect', { x: 0, y: GROUND + 25, width: 1000, height: 5, fill: '#4D8B3E' });
    out += line(0, GROUND + 2, 1000, GROUND + 2, { stroke: '#F3F6FF', 'stroke-width': 1.2, opacity: 0.85 });
    out += line(0, GROUND + 23.5, 1000, GROUND + 23.5, { stroke: '#F3F6FF', 'stroke-width': 1.2, opacity: 0.85 });

    // Runway threshold piano keys & dashed centerline
    for (let k = 0; k < 4; k++) {
      const ky = GROUND + 5 + k * 4.5;
      out += tag('rect', { x: 10, y: ky, width: 14, height: 2.2, fill: '#F3F6FF', opacity: 0.8 });
      out += tag('rect', { x: 976, y: ky, width: 14, height: 2.2, fill: '#F3F6FF', opacity: 0.8 });
    }
    for (let cx = 44; cx <= 940; cx += 48) {
      out += tag('rect', { x: cx, y: GROUND + 12, width: 22, height: 2, fill: '#F3F6FF', opacity: 0.65 });
    }

    // Elevated runway edge lights mounted above the runway surface
    for (let lx = 60; lx <= 940; lx += 145) {
      out += tag('rect', { x: lx - 2.5, y: GROUND - 2, width: 5, height: 2, fill: '#0F172A' });
      out += line(lx, GROUND - 2, lx, GROUND - 5.5, { stroke: '#0F172A', 'stroke-width': 1.5 });
      out += tag('circle', { cx: lx, cy: GROUND - 6.5, r: 2.4, fill: '#FDE047', stroke: '#0F172A', 'stroke-width': 0.8 });
    }

    out += line(0, GROUND, 1000, GROUND, { stroke: INK, 'stroke-width': 1.5 });
    out += text(990, GROUND - 10, 'RUNWAY / HORIZON REF', { 'text-anchor': 'end', fill: INK, 'font-weight': 600 });
    out += line(X(0), 8, X(0), 505, { stroke: NAVY, 'stroke-width': 1.5, 'stroke-dasharray': '7 4' });
    out += text(X(0) - 6, 18, 'DATUM STA 0.0', { fill: INK, 'text-anchor': 'end', 'font-weight': 600 });
    out += line(X(g.range[0]), 505, X(g.range[1]), 505, { stroke: '#fff' });
    for (let v = Math.ceil(g.range[0] / g.tick) * g.tick; v <= g.range[1]; v += g.tick)
      out += line(X(v), 500, X(v), 510, { stroke: '#fff' }) + text(X(v), 523, SimUI.isMetric() ? fmt(v * IN_TO_M, 2) : v, { class: 'num', 'data-sta': v, fill: '#fff' });
    out += text(700, 537, `FUSELAGE STATION (${lenUnit()})`, { id: 'staAxisLbl', fill: '#fff' });

    let air = drawAircraft(ac, X, Y, s);
    air += line(X(-36), ay, X(200), ay, { stroke: NAVY, 'stroke-dasharray': '10 3 2 3' });

    /* Load stations are boxes on the aircraft at their real positions. They are small, so they use the compact layout
       (icon, name, weight; the arm is in the manifest) and the text is sized to fit inside each box. */
    let zones = '', ticks = '';
    ZONES.forEach(z => {
      const [x0, y0, x1, y1] = g.zones[z.id], x = X(x0), y = Y(y1), W = X(x1) - x, H = Y(y0) - y;
      zones += ZoneBox.svg({ cls: 'zone', attrs: { 'data-zone': z.id, tabindex: 0, role: 'button' }, x, y, w: W, h: H, icon: ICON_OF[z.id], label: g.labels[z.id],
        arm: `ARM ${fmtLen(ac.arms[z.id], SimUI.isMetric() ? 3 : 1)}`, wt: '', wtCls: 'num zw', compact: true, limit: ay - 6 });
      if (z.id !== 'fuel') ticks += tag('circle', { cx: X(ac.arms[z.id]), cy: ay, r: 3, fill: NAVY, stroke: '#fff', 'pointer-events': 'none' });
    });

    /* Render zones first, then sleek CG range bar, station pins, and compact CG pointer on top */
    air += zones + ticks;
    air += line(X(ac.fwdLimit), ay, X(ac.aftLimit), ay, { id: 'envbar', stroke: OK, 'stroke-width': 3.5, 'pointer-events': 'none' });
    [['FWD', ac.fwdLimit], ['AFT', ac.aftLimit]].forEach(l => air += line(X(l[1]), ay - 5, X(l[1]), ay + 5, { id: 'lim' + l[0], stroke: BAD, 'stroke-width': 1.75, 'pointer-events': 'none' }));

    air += tag('g', { id: 'cgptr', 'pointer-events': 'none' },
      tag('path', { id: 'cgmark', d: `M0 ${ay + 3} l-7 12 h14 Z`, fill: OK, stroke: '#fff', 'stroke-width': 1.25 }) +
      tag('rect', { id: 'cgbadge', x: -132, y: ay + 16, width: 264, height: 18, rx: 3, fill: '#fff', stroke: OK, 'stroke-width': 1.5 }) +
      text(0, ay + 28, '', { id: 'cgtext', class: 'num', 'font-size': 11, 'font-weight': 700, fill: OK }));

    out += tag('g', { id: 'airframe', style: `transform-box:view-box;transform-origin:${px}px ${GROUND}px` }, air);
    out += tag('path', { d: `M${px} ${GROUND + 4} l-12 19 h24 Z`, fill: NAVY, stroke: '#fff', 'stroke-width': 1.2 });
    out += text(px, GROUND + 39, `MAIN GEAR PIVOT STA ${fmtLen(ac.gear, SimUI.isMetric() ? 3 : 1)}`, { id: 'pivotLbl', fill: '#fff', 'font-weight': 600 });
    $('scene').innerHTML = out;
    if (typeof View3D !== 'undefined') View3D.init(ac);
  },

  /* Each block carries the weight typed in its own box; its button shows it. */
  blockWeight(i) { return SimUI.inLb(parseFloat(document.querySelector(`[data-bw="${i}"]`).value)); },   // always pounds
  blockLabels(ac) {
    document.querySelectorAll('[data-block]').forEach(b => {
      const w = parseFloat(document.querySelector(`[data-bw="${b.dataset.block}"]`).value);
      b.querySelector('.bl').textContent = ac.blocks[+b.dataset.block][1] + (w > 0 ? ` +${fmt(w, w % 1 ? 1 : 0)} ${SimUI.wu()}` : '');
    });
  },

  buildPanels(ac) {
    const word = SimUI.isMetric() ? 'kilograms' : 'pounds';
    const dL = SimUI.isMetric() ? 3 : 1;
    $('activeName').textContent = `${ac.name} (${ac.type})`;
    $('tray').innerHTML = ZoneBox.tray(ac.blocks.map(b => [b[0], b[1], SimUI.wu()]), { btn: 'data-block', box: 'data-bw' }, SimUI.wu(), () => 'weight in ' + word);
    View.blockLabels(ac);
    const SMAX = Object.assign({
      crew: 300,
      pax: 300,
      fwd: ac.placard ? ac.placard.fwd : 120,
      aft: ac.placard ? ac.placard.aft : 40,
      fuel: ac.placard ? ac.placard.fuel : 135
    }, ac.sliderMax);
    $('rows').innerHTML = ZONES.map(z => `<tr data-zone="${z.id}"><td><div class="manifest-zone">${icon(ICON_OF[z.id])}<span class="manifest-zone-copy"><b class="zn">${z.name}</b><small>${ac.notes[z.id]}${z.id === 'fuel' ? '. <span id="gal"></span>' : ''}</small></span></div></td><td class="num" data-arm="${z.id}">${fmt(outLen(ac.arms[z.id]), dL)}</td>
      <td><div class="wctl"><input type="range" min="0" max="${SMAX[z.id]}" step="1" value="0" data-slider="${z.id}" aria-label="${z.name} weight slider, ${word}">
      <input type="number" min="0" step="any" inputmode="decimal" data-input="${z.id}" aria-label="${z.name} weight in ${word}"></div></td><td class="num" data-moment="${z.id}"></td></tr>`).join('');
    const opts = ZONES.filter(z => z.id !== 'fuel').map(z => `<option value="${z.id}">${z.name}</option>`).join('');
    $('from').innerHTML = $('to').innerHTML = opts; $('to').value = 'aft'; $('from').value = 'fwd';
  },

  update(ac, loads) {
    const r = Physics.compute(ac, loads), p = Physics.pitch(ac, r.cg, r.fwd), { X } = this.map(ac);
    const metric = SimUI.isMetric();
    const dL = metric ? 3 : 2, dArm = metric ? 3 : 1, lU = lenUnit(), mU = momUnit();
    const g = ac.geo;

    $('airframe').style.transform = `rotate(${p.deg}deg)`;
    const squat = p.deg < 0 ? (X(ac.gear) - X(g.noseGear)) * Math.tan(p.deg * Math.PI / 180) : 0;
    $('nosegear').style.transform = `translateY(${squat}px)`;

    // Keep SVG ruler ticks, axis label, and pivot caption synced with active unit
    document.querySelectorAll('#scene [data-sta]').forEach(el => {
      const v = +el.dataset.sta;
      el.textContent = metric ? fmt(v * IN_TO_M, 2) : String(v);
    });
    if ($('staAxisLbl')) $('staAxisLbl').textContent = `FUSELAGE STATION (${lU})`;
    if ($('pivotLbl')) $('pivotLbl').textContent = `MAIN GEAR PIVOT STA ${fmtLen(ac.gear, dArm)}`;

    const cgColor = r.cgState === 'ok' ? OK : BAD;
    $('cgptr').style.transform = `translateX(${Math.max(136, Math.min(864, X(r.cg)))}px)`;
    $('cgmark').setAttribute('fill', cgColor);
    $('cgbadge').setAttribute('stroke', cgColor);
    $('cgtext').setAttribute('fill', cgColor);
    $('cgtext').textContent = `CG ${fmtLen(r.cg, dL)} \u00B7 limits ${fmtLen(r.fwd, dL)} to ${fmtLen(ac.aftLimit, dL)}`;

    const fx = X(r.fwd);
    $('envbar').setAttribute('x1', fx); $('limFWD').setAttribute('x1', fx); $('limFWD').setAttribute('x2', fx);
    const att = Math.abs(p.deg) < .05 ? 'LEVEL' : p.deg > 0 ? 'NOSE UP' : 'NOSE DOWN';
    $('pitch').textContent = `PITCH ATTITUDE ${p.deg >= 0 ? '+' : '-'}${Math.abs(p.deg).toFixed(1)} deg ${att}`;

    const ann = (id, cls, s) => { $(id).className = 'ann ' + cls; $(id).textContent = s; };
    ann('wStatus', r.overweight ? 'bad' : 'ok', r.overweight ? 'EXCEEDS MTOW' : 'WITHIN ALLOWABLE WEIGHT');
    ann('cStatus', r.cgState === 'ok' ? 'ok' : 'bad', { ok: 'WITHIN CG LIMITS', fwd: 'FORWARD CG LIMIT EXCEEDED', aft: 'AFT CG LIMIT EXCEEDED' }[r.cgState]);
    if (p.strike) ann('pStatus', 'bad', 'TAIL STRIKE: CG AFT OF MAIN GEAR');
    else if (r.cgState === 'aft') ann('pStatus', 'warn', 'CAUTION: TAIL-HEAVY INSTABILITY');
    else if (r.cgState === 'fwd') ann('pStatus', 'warn', 'CAUTION: NOSE GEAR OVERLOAD RISK');
    else ann('pStatus', 'ok', 'GROUND ATTITUDE NOMINAL');

    const over = Physics.placards(ac, loads);
    $('bStatus').hidden = !ac.placard;
    if (ac.placard) ann('bStatus', over.length ? 'bad' : 'ok', over.length ? `LOAD LIMIT EXCEEDED: ${over.join(', ')}` : 'WITHIN LOAD LIMITS');

    /* Live Telemetry: unified telemetry strip, W&B table, and 4 distinct rule check cards. */
    const hyp = Math.abs(ac.bew - 1125) > 1e-9;
    if ($('analysisMode')) $('analysisMode').textContent = hyp ? 'Hypothetical BEW Shift (Test 4)' : '1977 Cessna 150M POH Standard';
    const frac = v => Math.abs(v - Math.round(v)) > 1e-6, anyFrac = r.items.some(i => frac(i.weight) || frac(i.moment));
    const d = anyFrac ? 1 : 0, dM = metric ? 1 : d;
    const Wx = (lb, dm = 0, di = 0) => SimUI.Wl(lb, metric ? dm : di, metric ? di : dm);
    const NAMES = { crew: 'Crew', pax: 'Passenger (PAX)', fwd: 'Forward Cargo', aft: 'Aft Cargo', fuel: 'Fuel' };
    const bewMoment = ac.bew * ac.bewCg;
    const cgBad = r.cgState !== 'ok', wBad = r.overweight;
    const cgSub = (ac.lemac != null && ac.mac > 0)
      ? ` &middot; ${fmt((r.cg - ac.lemac) / ac.mac * 100, 1)}% MAC`
      : ` &middot; limits ${fmtLen(r.fwd, dL)}&ndash;${fmtLen(ac.aftLimit, dL)}`;

    if ($('stats')) {
      $('stats').innerHTML =
        `<div class="stat${wBad ? ' bad' : ''}"><span class="k">Total Weight</span><b>${Wx(r.weight, 0, d).n}<small>${SimUI.wu()}</small></b><span class="eq">MTOW ${Wx(ac.mtow).main} &middot; ${Wx(r.weight, 0, d).alt} total</span></div>` +
        `<div class="stat"><span class="k">Total Moment</span><b>${fmtMom(r.moment, dM)}<small>${mU}</small></b><span class="eq">Sum of Weight &times; Arm</span></div>` +
        `<div class="stat${cgBad ? ' bad' : ' ok'}"><span class="k">Center of Gravity</span><b>${fmt(outLen(r.cg), dL)}<small>${lU}</small></b><span class="eq">${fmtMom(r.moment, dM)} &divide; ${Wx(r.weight, 0, d).n}${cgSub}</span></div>` +
        `<div class="stat${wBad ? ' bad' : ''}"><span class="k">Useful Load Remaining</span><b>${Wx(r.available, 0, d).n}<small>${SimUI.wu()}</small></b><span class="eq">${Wx(ac.mtow).main} &minus; ${Wx(r.weight, 0, d).main} &middot; ${Wx(r.available, 0, d).alt}</span></div>`;
    }

    const line1 = (label, w, arm, m, cls = '') => `<tr class="${cls}"><th scope="row">${label}</th><td>${Wx(w, 1, d).n}<small class="alt">${Wx(w, 1, d).alt}</small></td><td>${fmt(outLen(arm), dL)}</td><td>${fmtMom(m, dM)}</td></tr>`;
    const body = line1(hyp ? 'Basic Empty Wt (Hypothetical)' : 'Basic Empty Weight', ac.bew, ac.bewCg, bewMoment, 'bew') +
      r.items.map(i => line1(NAMES[i.id], i.weight, ac.arms[i.id], i.moment, i.weight > 0 ? 'active-row' : 'zero')).join('');
    $('telemetry').innerHTML =
      `<div class="wb-wrap"><table class="wb">
        <thead><tr><th scope="col">Item</th><th scope="col">Weight<small>${SimUI.wu()}</small></th><th scope="col">Arm<small>${lU}</small></th><th scope="col">Moment<small>${mU}</small></th></tr></thead>
        <tbody>${body}</tbody>
        <tfoot><tr class="${wBad ? 'bad' : ''}"><th scope="row">TOTAL</th><td>${Wx(r.weight, 1, d).n}<small class="alt">${Wx(r.weight, 1, d).alt}</small></td><td>${fmt(outLen(r.cg), dL)}</td><td>${fmtMom(r.moment, dM)}</td></tr></tfoot>
      </table></div>${hyp ? `<p class="note">Test 4 uses a hypothetical Basic Empty Weight (${Wx(1150).main} @ ${fmtLen(30, dL)}), not Cessna 150M handbook data.</p>` : ''}`;

    const badge = (cls, txt) => `<span class="chk-badge ${cls}">${txt}</span>`;
    const cgNote = r.cgState === 'ok'
      ? 'Within Normal Category envelope'
      : r.cgState === 'fwd'
        ? `Forward of limit by ${fmtLen(r.fwd - r.cg, dL)}`
        : `Aft of limit by ${fmtLen(r.cg - ac.aftLimit, dL)}`;
    const placardSpecs = ac.placard
      ? `Area 1 &le; ${Wx(ac.placard.fwd).main}, Area 2 &le; ${Wx(ac.placard.aft).main}, Combined &le; ${Wx(ac.placard.combined).main}, Fuel &le; ${Wx(ac.placard.fuel).main}`
      : 'No station placard limits';
    const pCls = p.strike ? 'bad' : (r.cgState === 'fwd' || r.cgState === 'aft') ? 'warn' : 'ok';
    const pBadge = p.strike ? 'CRITICAL' : (r.cgState === 'fwd' || r.cgState === 'aft') ? 'CAUTION' : 'PASS';
    const pNote = p.strike
      ? `Tail strike (CG &ge; gear sta ${fmtLen(ac.gear, dArm)})`
      : r.cgState === 'aft'
        ? 'Tail-heavy pitch instability risk'
        : r.cgState === 'fwd'
          ? 'Nose gear overload risk'
          : `Main gear pivot at sta ${fmtLen(ac.gear, dArm)}`;

    if ($('limits')) {
      $('limits').innerHTML =
        `<div class="chk ${wBad ? 'bad' : 'ok'}"><div class="chk-top"><span class="k">Max Take-Off Weight</span>${badge(wBad ? 'bad' : 'ok', wBad ? 'EXCEEDED' : 'PASS')}</div><b>${Wx(r.weight, 0, d).main} / ${Wx(ac.mtow).main}</b><span class="eq">${wBad ? `Over MTOW by ${Wx(r.weight - ac.mtow, 0, d).main} (${Wx(r.weight - ac.mtow, 0, d).alt})` : `${Wx(r.available, 0, d).main} (${Wx(r.available, 0, d).alt}) useful load remaining`}</span></div>` +
        `<div class="chk ${cgBad ? 'bad' : 'ok'}"><div class="chk-top"><span class="k">CG Envelope Range</span>${badge(cgBad ? 'bad' : 'ok', cgBad ? 'EXCEEDED' : 'PASS')}</div><b>${fmtLen(r.fwd, dL)} &le; ${fmtLen(r.cg, dL)} &le; ${fmtLen(ac.aftLimit, dL)}</b><span class="eq">${cgNote}</span></div>` +
        `<div class="chk ${over.length ? 'bad' : 'ok'}"><div class="chk-top"><span class="k">Station Placard Limits</span>${badge(over.length ? 'bad' : 'ok', over.length ? 'EXCEEDED' : 'PASS')}</div><b>${over.length ? `Exceeded: ${over.join(', ')}` : 'Within All Placards'}</b><span class="eq">${placardSpecs}</span></div>` +
        `<div class="chk ${pCls}"><div class="chk-top"><span class="k">Ground Pitch Attitude</span>${badge(pCls, pBadge)}</div><b>${p.deg >= 0 ? '+' : '&minus;'}${Math.abs(p.deg).toFixed(1)}&deg; (${att})</b><span class="eq">${pNote}</span></div>`;
    }

    r.items.forEach(i => {
      const input = document.querySelector(`[data-input="${i.id}"]`);
      if (input !== document.activeElement) input.value = +SimUI.outLb(i.weight).toFixed(1);
      const sl = document.querySelector(`[data-slider="${i.id}"]`);
      sl.value = i.weight;
      sl.setAttribute('aria-valuetext', Wx(i.weight).main);
      sl.style.setProperty('--pct', `${Math.min(100, i.weight / +sl.max * 100)}%`);
      sl.classList.toggle('past', i.weight > +sl.max);
      const armEl = document.querySelector(`[data-arm="${i.id}"]`);
      if (armEl) armEl.textContent = fmt(outLen(ac.arms[i.id]), dArm);
      document.querySelector(`[data-moment="${i.id}"]`).textContent = fmtMom(i.moment, dM);
      const z = document.querySelector(`.zone[data-zone="${i.id}"]`);
      z.classList.toggle('loaded', i.weight > 0);
      z.querySelector('.zw').textContent = SimUI.Wl(i.weight).main;
      z.setAttribute('aria-label', `${NAMES[i.id]} zone, ${Wx(i.weight).main}`);
    });
    $('totals').innerHTML = `<tr><td><b>Total (incl. BEW)</b><small>Includes ${Wx(ac.bew).main} Basic Empty Weight (empty aircraft)</small></td><td></td><td class="tot-wt"><span class="tot-lbl">Total Weight:</span> ${Wx(r.weight, 0, d).main} <small class="alt">${Wx(r.weight, 0, d).alt}</small></td><td class="num"><span class="tot-lbl">Total Moment:</span> ${fmtMom(r.moment, dM)} ${mU}</td></tr>`;
    const gal = loads.fuel / 6;
    $('gal').textContent = metric
      ? `Now ${fmt(gal * GAL_TO_L, 1)} L (${fmt(gal, 1)} US gal) at 0.72 kg/L.`
      : `Now ${fmt(gal, 1)} gal at 6 lbs/gal.`;
    this.chart(ac, r);
    if (typeof View3D !== 'undefined') View3D.update(ac, loads);
  },

  chart(ac, r) {
    const metric = SimUI.isMetric();
    const tickDec = metric ? 2 : 0, limDec = metric ? 3 : 1, pillDec = metric ? 3 : 2;
    const top = Physics.fwdLimit(ac, ac.mtow), xStep = 2;
    const x0 = Math.floor(Math.min(ac.fwdLimit - 1.5, r.cg - 1) / xStep) * xStep;
    const x1 = Math.ceil(Math.max(ac.aftLimit + 1.5, r.cg + 1) / xStep) * xStep;
    const y0 = Math.floor((ac.bew - 100) / 100) * 100;
    const rawY1 = Math.max(ac.mtow + 150, r.weight + 80);
    const yStep = (rawY1 - y0) > 1600 ? 400 : 200;
    const y1 = Math.ceil(rawY1 / yStep) * yStep;

    const L = 64, R = 498, T = 28, B = 374;
    const X = v => L + (v - x0) / (x1 - x0) * (R - L);
    const Y = v => B - (v - y0) / (y1 - y0) * (B - T);
    let o = tag('rect', { x: L, y: T, width: R - L, height: B - T, fill: '#FAFBFC', stroke: '#B9C6F0' });

    for (let cx = x0; cx <= x1 + 1e-6; cx += xStep) {
      const px = X(cx);
      if (cx > x0 && cx < x1) o += line(px, T, px, B, { stroke: '#DCE4FA', 'stroke-dasharray': '3 3' });
      o += line(px, B, px, B + 5, { stroke: '#6F7FB5' }) + text(px, B + 19, fmt(outLen(cx), tickDec), { class: 'num', fill: INK2 });
    }
    for (let wy = y0; wy <= y1 + 1e-6; wy += yStep) {
      const py = Y(wy);
      if (wy > y0 && wy < y1) o += line(L, py, R, py, { stroke: '#DCE4FA', 'stroke-dasharray': '3 3' });
      o += line(L - 5, py, L, py, { stroke: '#6F7FB5' }) + text(L - 9, py + 4, fmt(SimUI.outLb(wy), 0), { class: 'num', 'text-anchor': 'end', fill: INK2 });
    }

    const env = [[ac.fwdLimit, ac.bew], ...(ac.fwdPoints ? ac.fwdPoints.map(([w, c]) => [c, w]) : [[ac.fwdLimit, ac.mtow]]), [ac.aftLimit, ac.mtow], [ac.aftLimit, ac.bew]];
    o += tag('polygon', { points: env.map(q => `${X(q[0])},${Y(q[1])}`).join(' '), fill: '#DDF3E4', 'fill-opacity': .65, stroke: OK, 'stroke-width': 1.75 });
    o += text((X(top) + X(ac.aftLimit)) / 2, Y(ac.mtow) - 8, `MTOW ${SimUI.Wl(ac.mtow).main}`, { fill: OK, 'font-weight': 600 });
    o += text(X(ac.fwdLimit) - 7, Y((ac.bew + (ac.fwdPoints ? ac.fwdPoints[0][0] : ac.mtow)) / 2) + 4, `FWD ${fmtLen(ac.fwdLimit, limDec)}`, { fill: OK, 'text-anchor': 'end', 'font-weight': 600 });
    o += text(X(ac.aftLimit) + 7, Y((ac.bew + ac.mtow) / 2) + 4, `AFT ${fmtLen(ac.aftLimit, limDec)}`, { fill: OK, 'text-anchor': 'start', 'font-weight': 600 });

    const c = r.overweight || r.cgState !== 'ok' ? BAD : OK, x = X(r.cg), y = Y(r.weight);
    o += line(L, y, R, y, { stroke: c, 'stroke-width': 1.25, 'stroke-dasharray': '4 3', 'stroke-opacity': .7 });
    o += line(x, T, x, B, { stroke: c, 'stroke-width': 1.25, 'stroke-dasharray': '4 3', 'stroke-opacity': .7 });
    /* Allowable forward/aft CG bracket ticks at current weight */
    o += line(X(r.fwd), y - 5, X(r.fwd), y + 5, { stroke: OK, 'stroke-width': 2 });
    o += line(X(ac.aftLimit), y - 5, X(ac.aftLimit), y + 5, { stroke: OK, 'stroke-width': 2 });

    o += tag('circle', { cx: X(ac.bewCg), cy: Y(ac.bew), r: 4.5, fill: '#fff', stroke: NAVY, 'stroke-width': 2 });
    o += tag('circle', { cx: x, cy: y, r: 6.5, fill: c, stroke: '#fff', 'stroke-width': 2 });

    const flip = x > R - 184;
    const bx = Math.max(L + 8, Math.min(R - 176, flip ? x - 180 : x + 12));
    const by = Math.max(T + 8, Math.min(B - 30, y < T + 42 ? y + 12 : y - 28));
    o += tag('rect', { x: bx, y: by, width: 168, height: 22, rx: 4, fill: '#fff', stroke: c, 'stroke-width': 1.25 });
    o += text(bx + 84, by + 15, `${SimUI.Wl(r.weight).main} · ${fmtLen(r.cg, pillDec)}`, { class: 'num pill', fill: c, 'font-weight': 600 });

    o += text((L + R) / 2, 416, `CG POSITION (${lenUnit()} aft of datum)`, { fill: INK2, 'font-weight': 600 });
    o += text(L, 16, `TOTAL WEIGHT (${SimUI.wu()})`, { 'text-anchor': 'start', fill: INK2, 'font-weight': 600 });
    $('chart').innerHTML = o;
  }
};