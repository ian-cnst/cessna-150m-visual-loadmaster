/* Cessna 150M takeoff mode. Added on top of the existing view: it wraps View.update to learn the current load,
   adds a control row, SAFE/CAUTION/UNSAFE lamps, a HUD and a result card to the 2D panel, and animates the takeoff
   over the same #scene svg. The Cessna faces left, so it takes off to the left while the runway scrolls right.
   Simplified training model, calibrated to the handbook ground roll and 50 ft distance at 1,600 lb. */
(function () {
  'use strict';
  if (typeof View === 'undefined' || typeof TakeoffSim === 'undefined' || typeof AIRCRAFT === 'undefined') { console.warn('cessna-sim: missing', typeof View, typeof TakeoffSim, typeof AIRCRAFT, '(js/sim.js must load before js/cessna-sim.js)'); return; }
  const KT = TakeoffSim.KT, LB = 0.45359237, MAC = 57.6, WS = 3, SPEEDUP = 3;
  const RWYS = [{ id: '06/24', name: 'NAIA 06/24', len: 3737 }, { id: '13/31', name: 'NAIA 13/31', len: 2258 }, { id: 'STRIP', name: 'Short grass strip', len: 450 }];
  const SIM = { S: 14.9, clmax: 1.6, cdg: .06, cda: .11, power: 74600, eta: .68, tStat: 1400, tk: 1.12, obs: 15.24, hEnd: 40, exGain: 3 };
  const f1 = n => n.toFixed(1), kt = v => Math.round(v * KT);
  const svgNS = 'http://www.w3.org/2000/svg';
  const S = { ac: null, loads: null, rwy: RWYS[0], ev: null, run: null, raf: 0, running: false, loop: null };
  let wrap;

  function evaluate(ac, loads) {
    const r = Physics.compute(ac, loads), pl = Physics.placards(ac, loads), p = Physics.pitch(ac, r.cg, r.fwd);
    const model = Object.assign({}, ac, { sim: SIM, tailAngle: p.strike ? p.deg : Math.atan(ac.geo.tail[1] / (ac.geo.tail[0] - ac.gear)) * 180 / Math.PI });
    const tail = Math.atan(ac.geo.tail[1] / (ac.geo.tail[0] - ac.gear)) * 180 / Math.PI; model.tailAngle = tail;
    const sim = TakeoffSim.run(model, { mass: r.weight * LB, mtow: ac.mtow * LB, doom: pl.length > 0, cgPct: r.cg / MAC * 100, fwdLim: r.fwd / MAC * 100, aftLim: ac.aftLimit / MAC * 100, rwy: S.rwy.len, frames: false });
    const bad = [], warn = [];
    if (r.overweight) bad.push(`Over maximum takeoff weight by ${SimUI.Wl(r.weight - ac.mtow).main} (${SimUI.Wl(r.weight - ac.mtow).alt})`);
    if (r.cgState === 'fwd') bad.push(`CG ${r.cg.toFixed(2)} in is forward of the ${r.fwd.toFixed(2)} in limit`);
    if (r.cgState === 'aft') bad.push(`CG ${r.cg.toFixed(2)} in is aft of the ${ac.aftLimit} in limit`);
    if (pl.length) bad.push(`Placard exceeded: ${pl.join(', ')}`);
    if (sim.code === 'overrun') bad.push(`Needs more than the ${SimUI.D(S.rwy.len).main} runway to lift off`);
    if (sim.code === 'late') bad.push('Airborne too late: hits obstacles beyond the runway end');
    if (sim.code === 'crash') bad.push('Cannot sustain a climb: lifts off, stalls and crashes');
    if (sim.code === 'norotate') bad.push('Nose-heavy: the elevator cannot rotate the aircraft');
    if (sim.code === 'tailstrike') bad.push('Tail strike on rotation: takeoff abandoned');
    if (loads.fuel <= 0) warn.push('No fuel on board');
    if (sim.code === 'ok' && !sim.tofl) warn.push('Hot and high: the climb is marginal and may not clear a 50 ft obstacle');
    if (sim.code === 'ok' && sim.tofl / S.rwy.len >= .85) warn.push(`Takeoff uses ${Math.round(sim.tofl / S.rwy.len * 100)}% of the runway`);
    if (r.cgState === 'ok' && (r.cg - r.fwd < .9 || ac.aftLimit - r.cg < .9)) warn.push('CG is within 0.9 in of a limit');
    const status = bad.length ? 'UNSAFE' : warn.length ? 'CAUTION' : 'SAFE';
    return { r, p, sim, bad, warn, status, model, tail };
  }

  /* ---------- UI ---------- */
  function build() {
    const vis = document.querySelector('.panel.visual'); if (!vis || document.getElementById('cx')) return;
    wrap = document.createElement('div'); wrap.id = 'cx'; wrap.className = 'cx';
    wrap.innerHTML = SimUI.controls('cx', RWYS.map(r => ({ id: r.id, label: `${r.name} &middot; ${r.len.toLocaleString('en-US')} m` })));
    const out = document.createElement('div'); out.id = 'cx-after'; out.innerHTML = SimUI.result('cx');
    const v2 = document.getElementById('view2d');
    v2.before(wrap); v2.after(out);
    document.getElementById('cx-rwy').addEventListener('change', e => { S.rwy = RWYS.find(r => r.id === e.target.value); refresh(); });
    wrap.querySelector('.fl-tod').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b || !window.FleetScene) return; FleetScene.tod = b.dataset.t; window.dispatchEvent(new Event('tod-change')); });
    document.getElementById('cx-start').addEventListener('click', start);
    document.getElementById('cx-reset').addEventListener('click', () => { stop(); refresh(); });
    // the controls only make sense on the 2D tab
    const sync = () => { const h = v2.hasAttribute('hidden') || v2.style.display === 'none'; wrap.hidden = out.hidden = h; };
    new MutationObserver(sync).observe(v2, { attributes: true, attributeFilter: ['hidden', 'style'] }); sync();
  }

  const $ = id => document.getElementById(id);
  function hud(fr, run) {
    const R = S.rwy.len, sp = run ? run.sp : null, c = SimUI.chip;
    SimUI.hud('cx', c('Speed', `${kt(fr.v)} <small>kt</small>`) + c('Distance', `${SimUI.D(fr.x).n} <small>${SimUI.D(fr.x).u} &middot; ${SimUI.D(fr.x).alt}</small>`) +
      c(fr.x > R ? 'Past runway end' : 'Runway left', `${SimUI.D(Math.abs(R - fr.x)).n} <small>${SimUI.D(Math.abs(R - fr.x)).u} &middot; ${SimUI.D(Math.abs(R - fr.x)).alt}</small>`) + c('Height', `${SimUI.D(fr.h).n} <small>${SimUI.D(fr.h).u} &middot; ${SimUI.D(fr.h).alt}</small>`) +
      c('Stall Vs', sp ? kt(sp.vs) : '&ndash;') + c('Rotate VR', sp ? kt(sp.vr) : '&ndash;', sp && fr.v >= sp.vr) + c('Lift-off', sp ? kt(sp.vlof) : '&ndash;', sp && fr.h > 0) + c('Pitch', `${f1(fr.pitch)}<small>\u00B0</small>`));
  }
  function outcome(e, run) {
    const R = S.rwy.len, c = run ? run.code : 'ready', m = n => Math.round(n).toLocaleString('en-US'), ft = n => Math.round(n * 3.281).toLocaleString('en-US');
    const DD = x => `${SimUI.D(x).main} (${SimUI.D(x).alt})`, WW = lb => `${SimUI.Wl(lb).main} (${SimUI.Wl(lb).alt})`;
    let cls = 'ok', b = 'NORMAL', h = '', t = '';
    if (c === 'ready') { cls = e.status === 'SAFE' ? 'ok' : e.status === 'CAUTION' ? 'warn' : 'bad'; b = 'READY'; h = 'Press Start takeoff'; t = `${e.status}: ${e.bad.concat(e.warn)[0] || 'loaded within limits'}.`; }
    else if (c === 'ok' && !run.tofl) { cls = 'warn'; b = 'MARGINAL CLIMB'; h = `Lifted off after ${DD(run.lof)} but climbs very slowly`; t = 'Density altitude is high, so engine power and wing lift are reduced. Reduce weight, wait for cooler air or use a longer runway.'; }
    else if (c === 'ok') { cls = e.r.overweight || run.tofl / R >= .85 ? 'warn' : 'ok'; b = e.r.overweight ? 'AIRBORNE, OVERWEIGHT' : 'NORMAL TAKEOFF'; h = `Ground roll ${DD(run.lof)}, 50 ft at ${DD(run.tofl)}`; t = `${Math.round(run.tofl / R * 100)}% of the ${DD(R)} runway used.` + (e.r.overweight ? ' The load is over MTOW, so this is not an approved departure.' : '') + (e.r.cgState !== 'ok' ? ' CG is outside the envelope.' : ''); }
    else if (c === 'overrun') { cls = 'bad'; b = 'RUNWAY OVERRUN'; h = `Ran ${DD(run.overrunBy)} past the end of the runway`; t = `${WW(e.r.weight)} needs more than ${DD(R)} to reach lift-off speed (${kt(run.sp.vlof)} kt). Reduce weight or use a longer runway.`; }
    else if (c === 'norotate') { cls = 'bad'; b = 'CANNOT ROTATE'; h = 'Nose-heavy: the aircraft will not lift its nose'; t = `CG ${e.r.cg.toFixed(2)} in is forward of the ${e.r.fwd.toFixed(2)} in limit. The elevator cannot rotate the aircraft.`; }
    else if (c === 'late') { cls = 'bad'; b = 'CRASH BEYOND RUNWAY'; h = 'Lifted off too late and hit obstacles past the runway end'; t = `The aircraft was still low when the ${DD(R)} runway ended.`; }
    else if (c === 'crash') { cls = 'bad'; b = 'CRASH'; h = 'The aircraft lifts off, cannot climb, stalls and crashes'; t = (e.r.overweight ? `${WW(e.r.weight - S.ac.mtow)} over MTOW leaves no climb margin. ` : '') + (e.r.cgState !== 'ok' ? `CG ${e.r.cg.toFixed(2)} in is outside the envelope, so the aircraft is uncontrollable in pitch. ` : '') + 'Do not take off in this condition.'; }
    else if (c === 'tailstrike') { cls = 'bad'; b = 'TAIL STRIKE'; h = 'The tail hit the runway and the takeoff was abandoned'; t = `CG ${e.r.cg.toFixed(2)} in is aft of the ${S.ac.aftLimit} in limit. The aircraft over-rotates past ${f1(e.tail)}\u00B0, the tail scrapes the runway and it cannot fly.`; }
    SimUI.outcome('cx', cls, b, h, t);
  }
  function verdict(e) {
    SimUI.verdict('cx', e, `Weight ${Math.round(e.r.weight / S.ac.mtow * 100)}% of MTOW, CG ${e.r.cg.toFixed(2)} in (${(e.r.cg / MAC * 100).toFixed(1)}% MAC) inside ${e.r.fwd.toFixed(2)} to ${S.ac.aftLimit} in, takeoff uses ${Math.round(e.sim.tofl / S.rwy.len * 100)}% of the runway.`);
  }

  /* ---------- scene ---------- */
  const T = () => FleetScene.TOD[FleetScene.tod];
  /* Idle and running both use the airliner scene (FleetScene.sceneBase). The Cessna page's own sky, runway and lights are hidden. */
  function backdrop() {
    const sc = $('scene'); if (!sc || !window.FleetScene || !S.ac) return;
    const tod = FleetScene.tod; sc.classList.toggle('cx-night', tod === 'night');
    document.querySelectorAll('.fl-tod button').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.t === tod)));
    let bg = $('cx-bg'); const sig = tod + '|' + S.rwy.len;
    if (bg && bg.dataset.sig === sig) return; if (bg) bg.remove();
    for (const n of [...sc.children]) {
      if (n.id === 'airframe') break;
      const t = n.tagName, g = k => n.getAttribute(k);
      const hide = t === 'rect' ? ((+g('y') === 0 && +g('height') === GROUND) || (+g('y') >= GROUND - 4 && +g('y') <= GROUND + 30))
        : t === 'path' ? g('fill') === '#9EC3DC'
        : t === 'line' ? (+g('y1') >= GROUND - 8 && +g('y1') <= GROUND + 26)
        : t === 'circle' ? +g('cy') < GROUND
        : t === 'text' ? /RUNWAY \/ HORIZON/.test(n.textContent) : false;
      if (hide) n.classList.add('cx-orig');
    }
    bg = document.createElementNS(svgNS, 'g'); bg.id = 'cx-bg'; bg.dataset.sig = sig;
    bg.innerHTML = `<g transform="translate(1000 0) scale(-1 1)">${FleetScene.sceneBase(tod, S.rwy.len, 'cb-', true)}</g>`;
    const first = sc.querySelector('defs'); if (first) first.after(bg); else sc.prepend(bg);
    FleetScene.baseFrame('cb-', { x: 0, h: 0 }, 1000 - px(), true);
  }
  window.addEventListener('tod-change', () => { if (wrap && wrap.offsetParent) { stop(); backdrop(); refresh(); } });
  const px = () => View.map(S.ac).X(S.ac.gear);
  /* The takeoff scene is the airliner scene (FleetScene.sceneBase), drawn un-mirrored inside the mirrored svg. */
  function frameDraw(fr) {
    const ac = S.ac, g = ac.geo, scene = $('scene'), air = $('airframe'), P = px(), Pm = 1000 - P;
    let ov = $('cx-world'); if (!ov) { ov = document.createElementNS(svgNS, 'g'); ov.id = 'cx-world'; air.parentNode.insertBefore(ov, air); }
    let sp = $('cx-sparks'); if (!sp) { sp = document.createElementNS(svgNS, 'g'); sp.id = 'cx-sparks'; air.appendChild(sp); }
    scene.classList.add('cx-run');
    [...scene.children].forEach((n, i, a) => {
      const t = n.tagName;
      if (t === 'text' && /MAIN GEAR/.test(n.textContent)) { n.classList.add('cx-gp'); if (a[i - 1]) a[i - 1].classList.add('cx-gp'); }
      // the station ruler and datum line would sit on top of the runway-distance ruler while rolling
      else if (t === 'text' && (/FUSELAGE STATION|DATUM STA/.test(n.textContent) || n.classList.contains('num'))) n.classList.add('cx-gp');
      else if (t === 'line' && [8, 500, 505].includes(+n.getAttribute('y1'))) n.classList.add('cx-gp');
    });
    if (!$('cw-fx')) ov.innerHTML = '<g id="cw-fx"></g>';
    backdrop();
    const { lift } = FleetScene.baseFrame('cb-', fr, Pm, false);
    let pitch = fr.pitch; if (fr.phase === 'roll' && S.ev) pitch += S.ev.p.deg * Math.max(0, 1 - Math.pow(fr.v / (S.run ? S.run.sp.vr : 25), 2));
    air.style.transform = `translate(0px, ${(-lift).toFixed(1)}px) rotate(${pitch.toFixed(2)}deg)`;
    const { X, Y } = View.map(ac), tx = X(g.tail[0]), ty = Y(g.tail[1]);
    $('cw-fx').innerHTML = fr.phase === 'crash' ? Array.from({ length: 10 }, (_, i) => `<circle cx="${(P - 90 + i * 20 + Math.random() * 12).toFixed(0)}" cy="${(GROUND - 8 - Math.random() * 36).toFixed(0)}" r="${(8 + Math.random() * 14).toFixed(0)}" fill="${i % 3 ? '#E8782A' : '#3A3A3A'}" opacity=".6"/>`).join('') : '';
    sp.innerHTML = fr.tail && fr.h < 1.5 ? Array.from({ length: 7 }, () => `<path d="M${tx.toFixed(1)} ${ty.toFixed(1)} l${(6 + Math.random() * 16).toFixed(1)} ${(Math.random() * 8 - 2).toFixed(1)}" stroke="#FFB938" stroke-width="1.8"/>`).join('') : '';
  }
  function clearEnd() { const n = $('cx-end'); if (n) n.remove(); }
  /* Drawn in screen coordinates inside the mirrored svg, like the backdrop. */
  function showEnd() {
    clearEnd(); const sc = $('scene'); if (!sc) return;
    const cls = $('cx-out').className.replace('chk', '').trim().split(/\s+/)[0] || 'ok';
    const g = document.createElementNS(svgNS, 'g'); g.id = 'cx-end'; g.innerHTML = `<g transform="translate(1000 0) scale(-1 1)">${SimUI.endBanner(cls, $('cx-outb').textContent, $('cx-outh').textContent)}</g>`; sc.appendChild(g);
  }
  function restore() {
    clearEnd();
    const sc = $('scene'); if (!sc) return;
    sc.classList.remove('cx-run'); const ov = $('cx-world'); if (ov) ov.innerHTML = ''; const sp = $('cx-sparks'); if (sp) sp.innerHTML = '';
    if ($('cb-world') && S.ac) FleetScene.baseFrame('cb-', { x: 0, h: 0 }, 1000 - px(), true);
  }

  /* ---------- run ---------- */
  function stop() { if (S.loop) S.loop.stop(); S.loop = null; S.running = false; S.run = null; const b = $('cx-start'); if (b) { b.disabled = false; b.textContent = 'Start takeoff'; } restore(); }
  function refresh() {
    if (!S.ac) return; S.ev = evaluate(S.ac, S.loads); backdrop(); restore();
    $('airframe').style.transform = `rotate(${S.ev.p.deg}deg)`;
    verdict(S.ev); outcome(S.ev, null); hud({ x: 0, v: 0, h: 0, pitch: S.ev.p.deg }, null);
  }
  function start() {
    stop(); const e = S.ev = evaluate(S.ac, S.loads);
    if ((S.loads.crew || 0) + (S.loads.pax || 0) + (S.loads.fwd || 0) + (S.loads.aft || 0) <= 0) { outcome(e, null); $('cx-outb').textContent = 'NO PAYLOAD'; $('cx-outb').className = 'chk-badge bad'; $('cx-out').className = 'chk bad'; $('cx-outh').textContent = 'Add a pilot, passengers or baggage before takeoff'; $('cx-outt').textContent = 'The aircraft has nothing on board to carry. Drag a payload block onto a zone or type an amount first.'; showEnd(); return; }
    if (S.loads.fuel <= 0) { outcome(e, null); $('cx-outb').textContent = 'NO FUEL'; $('cx-outb').className = 'chk-badge bad'; $('cx-out').className = 'chk bad'; $('cx-outh').textContent = 'Add fuel before takeoff'; $('cx-outt').textContent = 'The engine will not run without fuel on board.'; showEnd(); return; }
    if (e.r.cg >= S.ac.gear) { outcome(e, null); $('cx-outb').textContent = 'TAIL SIT'; $('cx-outb').className = 'chk-badge bad'; $('cx-out').className = 'chk bad'; $('cx-outh').textContent = 'The aircraft tips onto its tail'; $('cx-outt').textContent = 'CG is behind the main gear. Move load forward.'; showEnd(); return; }
    const run = TakeoffSim.run(e.model, { mass: e.r.weight * LB, mtow: S.ac.mtow * LB, doom: Physics.placards(S.ac, S.loads).length > 0, cgPct: e.r.cg / MAC * 100, fwdLim: e.r.fwd / MAC * 100, aftLim: S.ac.aftLimit / MAC * 100, rwy: S.rwy.len, frames: true });
    S.run = run; S.running = true; $('cx-start').disabled = true; $('cx-start').textContent = 'Rolling...';
    const done = l => { frameDraw(l); hud(l, run); outcome(e, run); showEnd(); S.running = false; $('cx-start').disabled = false; $('cx-start').textContent = 'Run again'; S.loop = null; };
    S.loop = SimUI.loop({ frames: run.frames, speed: SPEEDUP, draw: frameDraw, hud: fr => hud(fr, run), alive: () => { if (!S.running) return false; if (!$('cx').offsetParent) { stop(); return false; } return true; }, done });
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) S.loop.finish();
  }

  /* ---------- hook ---------- */
  const orig = View.update.bind(View);
  View.update = function (ac, loads) {
    orig(ac, loads);
    if (ac !== AIRCRAFT.c150 || !wrap) { S.ac = ac; S.loads = loads; return; }
    const was = S.running; if (was) stop();
    S.ac = ac; S.loads = loads; backdrop(); refresh();
  };
  window.addEventListener('units-change', () => { if (wrap && S.ac && !S.running) refresh(); });
  window.addEventListener('cond-change', () => { if (wrap && wrap.offsetParent) { stop(); refresh(); } });
  build();
  if (window.FleetScene) backdrop();
  S.ac = AIRCRAFT.c150;
  // First paint: app.js already rendered once before this file loaded, so evaluate with an empty load.
  S.loads = { crew: 0, pax: 0, fwd: 0, aft: 0, fuel: 0 };
  const act = Object.keys(AIRCRAFT).length ? AIRCRAFT.c150 : null;
  if (act && wrap) { S.ev = evaluate(act, S.loads); verdict(S.ev); outcome(S.ev, null); hud({ x: 0, v: 0, h: 0, pitch: S.ev.p.deg }, null); }
  if (act && wrap) { S.ac = act; backdrop(); }
  window.CessnaSim = { evaluate, start, stop, state: S };
})();