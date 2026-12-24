/* Shared takeoff-simulator interface. The Cessna page (cessna-sim.js) and the airliner page (fleet.js) both build their
   controls, SAFE / CAUTION / UNSAFE lamps, readout cards, result card and animation loop with these functions, so the two
   stay identical. Each page only supplies its own numbers, wording and aircraft drawing. */
const SimUI = {
  /* Unit helpers: every weight and distance can be shown in both unit systems. The numbers behind them never change. */
  LB: 0.45359237, FT: 3.28084,
  kg(lb) { return lb * this.LB; }, lb(kg) { return kg / this.LB; }, ft(m) { return m * this.FT; },
  num(n) { return Math.round(n).toLocaleString('en-US'); },
  alt: t => `<small class="alt">${t}</small>`,
  /* Display units. 'metric' shows kg and m first, 'imperial' shows lbs and ft first; the other unit always sits beside it. */
  units: (() => { try { return localStorage.getItem('units') === 'imperial' ? 'imperial' : 'metric'; } catch (e) { return 'metric'; } })(),
  isMetric() { return this.units === 'metric'; },
  wu() { return this.isMetric() ? 'kg' : 'lbs'; },
  setUnits(to) {
    const from = this.units; if (to === from) return; this.units = to;
    try { localStorage.setItem('units', to); } catch (e) {}
    document.querySelectorAll('.units-sw button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.u === to)));
    window.dispatchEvent(new CustomEvent('units-change', { detail: { from, to } }));
  },
  /* weight given in kg -> { n, u, main, alt }; d / dAlt = decimals for the main and the other unit */
  W(kg, d = 0, dAlt = 0) {
    const lb = kg / this.LB, m = this.isMetric(), a = m ? [kg, 'kg', d] : [lb, 'lbs', d], b = m ? [lb, 'lbs', dAlt] : [kg, 'kg', dAlt];
    const s = x => x[0].toLocaleString('en-US', { minimumFractionDigits: x[2], maximumFractionDigits: x[2] });
    return { n: s(a), u: a[1], main: `${s(a)} ${a[1]}`, alt: `${s(b)} ${b[1]}` };
  },
  Wl(lb, d = 0, dAlt = 0) { return this.W(lb * this.LB, d, dAlt); },          // weight given in lbs
  D(m, d = 0) {                                                                // distance or height given in metres
    const ft = m * this.FT, mt = this.isMetric(), s = (x, u) => `${x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })} ${u}`;
    return mt ? { main: s(m, 'm'), alt: s(ft, 'ft'), n: s(m, 'm').split(' ')[0], u: 'm', au: 'ft' } : { main: s(ft, 'ft'), alt: s(m, 'm'), n: s(ft, 'ft').split(' ')[0], u: 'ft', au: 'm' };
  },
  /* typed box value (in the current unit) <-> internal kg / lbs */
  inKg(v) { return this.isMetric() ? v : v * this.LB; }, outKg(kg) { return this.isMetric() ? kg : kg / this.LB; },
  inLb(v) { return this.isMetric() ? v / this.LB : v; }, outLb(lb) { return this.isMetric() ? lb * this.LB : lb; },
  /* Units switch, one per page, both kept in step. */
  switchHTML() { const m = this.isMetric(); return `<div class="fl-seg units-sw" role="group" aria-label="Units"><button type="button" data-u="metric" aria-pressed="${m}">kg &middot; m</button><button type="button" data-u="imperial" aria-pressed="${!m}">lbs &middot; ft</button></div>`; },
  /* Control row and verdict lamps. p is the id prefix; rwys is [{id, label}]. */
  controls(p, rwys) {
    return `<div class="fl-ctl">
        <div class="fl-conditions">
        <label class="fl-field fl-runway"><span class="fl-field-label">Runway</span><select id="${p}-rwy">${rwys.map(r => `<option value="${r.id}">${r.label}</option>`).join('')}</select></label>
        <label class="fl-field"><span class="fl-field-label">Temp</span><span class="fl-field-value"><input type="number" class="cd cd-t" min="-20" max="50" step="1" value="30" inputmode="numeric" aria-label="Outside air temperature, degrees Celsius"><span>&deg;C</span></span></label>
        <label class="fl-field"><span class="fl-field-label">Elevation</span><span class="fl-field-value"><input type="number" class="cd cd-e" min="0" max="9000" step="100" value="21" inputmode="numeric" aria-label="Airport elevation, feet"><span>ft</span></span></label>
        <div class="fl-field fl-units"><span class="fl-field-label">Units</span>${SimUI.switchHTML()}</div>
        <div class="fl-field fl-time"><span class="fl-field-label">Time of day</span><div id="${p}-tod" class="fl-seg fl-tod" role="group" aria-label="Time of day"><button type="button" data-t="day" aria-pressed="true">Day</button><button type="button" data-t="afternoon" aria-pressed="false">Afternoon</button><button type="button" data-t="night" aria-pressed="false">Night</button></div></div>
        </div>
      </div>
      <div class="fl-verdict-row">
        <div class="fl-verdict" id="${p}-verdict">
          <div class="fl-lamps" role="status" aria-live="polite"><span class="fl-lamp s" data-l="SAFE">SAFE</span><span class="fl-lamp c" data-l="CAUTION">CAUTION</span><span class="fl-lamp u" data-l="UNSAFE">UNSAFE</span></div>
          <div class="fl-vtext"><b id="${p}-vhead"></b><ul id="${p}-vlist"></ul></div>
        </div>
        <div class="fl-actions"><div class="fl-go"><button type="button" class="fl-start" id="${p}-start">Start takeoff</button><button type="button" class="fl-reset" id="${p}-reset">Reset</button></div></div>
      </div>`;
  },
  /* Readout cards and the result card that sit under the picture. */
  result(p) {
    return `<div class="fl-hud" id="${p}-hud"></div><div class="chk" id="${p}-out"><div class="chk-top"><span class="k">Takeoff result</span><span class="chk-badge ok" id="${p}-outb">READY</span></div><b id="${p}-outh"></b><span class="eq" id="${p}-outt"></span></div>`;
  },
  chip: (k, v, hit) => `<div class="fl-h${hit ? ' hit' : ''}"><span>${k}</span><b>${v}</b></div>`,
  hud(p, html) { document.getElementById(p + '-hud').innerHTML = html; },
  outcome(p, cls, badge, head, text) {
    const g = id => document.getElementById(p + '-' + id);
    g('out').className = 'chk ' + cls; const b = g('outb'); b.className = 'chk-badge ' + cls; b.textContent = badge; g('outh').textContent = head; g('outt').textContent = text;
  },
  /* e: { status, bad[], warn[] }; okLine is shown when there is nothing to flag. */
  verdict(p, e, okLine) {
    const g = id => document.getElementById(p + '-' + id), v = g('verdict');
    v.className = 'fl-verdict ' + e.status.toLowerCase();
    v.querySelectorAll('.fl-lamp').forEach(l => l.classList.toggle('on', l.dataset.l === e.status));
    g('vhead').textContent = e.status === 'SAFE' ? 'Within limits for takeoff' : e.status === 'CAUTION' ? 'Takeoff possible, check the margins' : 'Takeoff not safe with this load';
    const items = e.bad.concat(e.warn);
    g('vlist').innerHTML = items.length ? items.map(t => `<li>${t}</li>`).join('') : `<li>${okLine}</li>`;
  },
  /* End-of-run banner drawn inside the 2D picture (1000 x 540 units). cls: ok | warn | bad. Returns SVG markup. */
  endBanner(cls, badge, head) {
    const col = { ok: '#1FA45A', warn: '#E0A21A', bad: '#C23A2E' }[cls] || '#1FA45A', W = 520, X = 240, Y = 26, H = 68;
    const title = cls === 'ok' && /NORMAL/.test(badge) ? 'TAKEOFF SUCCESSFUL' : cls === 'warn' && /AIRBORNE|MARGINAL/.test(badge) ? 'AIRBORNE WITH WARNINGS' : badge;
    const ico = cls === 'ok' ? '<path d="M-9 1 L-3 8 L10 -8" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'
      : cls === 'warn' ? '<path d="M0 -10 V3 M0 9 V10" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>'
      : '<path d="M-8 -8 L8 8 M8 -8 L-8 8" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>';
    const clip = t => t.length > 70 ? t.slice(0, 68) + '\u2026' : t;
    return `<g class="end-banner" role="status"><rect x="${X}" y="${Y}" width="${W}" height="${H}" rx="8" fill="#0F172A" fill-opacity=".92" stroke="${col}" stroke-width="2"/>` +
      `<rect x="${X}" y="${Y}" width="8" height="${H}" rx="3" fill="${col}"/><circle cx="${X + 44}" cy="${Y + H / 2}" r="19" fill="${col}"/><g transform="translate(${X + 44} ${Y + H / 2})">${ico}</g>` +
      `<text x="${X + 76}" y="${Y + 30}" font-family="Archivo, Segoe UI, sans-serif" font-weight="800" font-size="19" letter-spacing="1.5" fill="#fff">${title}</text>` +
      `<text x="${X + 76}" y="${Y + 52}" font-family="Segoe UI, sans-serif" font-size="13" fill="#CBD5E1">${clip(head).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text></g>`;
  },
  /* Plays recorded frames. o: { frames, speed, draw(fr), hud(fr), done(lastFrame), alive() }. */
  loop(o) {
    const F = o.frames, lerp = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, v: a.v + (b.v - a.v) * k, h: a.h + (b.h - a.h) * k, pitch: a.pitch + (b.pitch - a.pitch) * k, phase: a.phase, tail: a.tail, t: a.t });
    let t0 = null, id = 0, dead = false;
    const finish = () => { dead = true; o.done(F[F.length - 1]); };
    const step = ts => {
      if (dead) return; if (o.alive && !o.alive()) { dead = true; return; }
      if (t0 === null) t0 = ts;
      const fi = Math.max(0, (ts - t0) / 1000 * o.speed / 0.05), i = Math.floor(fi);
      if (i >= F.length - 1) return finish();
      const fr = lerp(F[i], F[i + 1], fi - i); o.draw(fr); o.hud(fr); id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return { stop() { dead = true; cancelAnimationFrame(id); }, finish };
  }
};

document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.units-sw [data-u]'); if (b) SimUI.setUnits(b.dataset.u); });