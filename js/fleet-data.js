/* Airliner data and weight & balance model (kg, % MAC).
   Maximum weights, fuel capacity and hold volumes come from the public manufacturer documents (Boeing 777 ACAP,
   Airbus A380 and A320 ACAP, ATR 72-600 fact sheet). Those documents do not publish the mean aerodynamic chord position,
   CG limits, zone arms or the 777 / A380 operating empty weight, so those values are simplified training estimates. */
(function (g) {
  'use strict';
  const PAX_KG = 84, CARGO_KG_M3 = 160, FUEL_PCT = 36, FUEL_KG_L = 0.785;

  const FLEET = {
    b777: {
      id: 'b777', name: 'Boeing 777-300ER', short: '777-300ER', airline: 'Emirates', ref: 'EASA TCDS IM.A.003 and Boeing 777 ACAP (D6-58329-2 Rev G)',
      colors: { body: '#F4F4F2', tail: '#F4F4F2', accent: '#C8102E', gold: '#B58E3F', engine: '#B9BEC6', text: '#9C7A2E' },
      mtow: 351534, mzfw: 237682, mlw: 251290, oew: 167800, oewNote: 'typical, not in the ACAP', fuelMax: 145570,
      mac: 7.08, oewPct: 27, fwd: [20, 25], aft: 36, gearPct: 48, wheelbase: 31.2, tailAngle: 9.5, length: 73.9, span: 64.8,
      seats: 421, seatNote: '35 Business + 386 Economy (Emirates 77W, approximate)',
      zones: [
        { id: 'pf', name: 'Cabin Forward', kind: 'pax', arm: 20, max: 130 },
        { id: 'pm', name: 'Cabin Middle', kind: 'pax', arm: 36, max: 160 },
        { id: 'pa', name: 'Cabin Aft', kind: 'pax', arm: 52, max: 131 },
        { id: 'cf', name: 'Forward Hold', kind: 'cargo', arm: 24, vol: 94.0 },
        { id: 'ca', name: 'Aft Hold', kind: 'cargo', arm: 46, vol: 70.5 },
        { id: 'cb', name: 'Bulk Hold', kind: 'cargo', arm: 58, vol: 17.0 }
      ],
      presets: {
        typical: { pf: .85, pm: .85, pa: .85, cf: .6, ca: .5, cb: .4, fuel: .55 },
        over: { pf: 1, pm: 1, pa: 1, cf: .8, ca: .5, cb: .4, fuel: 1 },
        aft: { pf: .3, pm: .6, pa: 1, cf: .2, ca: .8, cb: 1, fuel: .3 },
        fwd: { pf: 1, pm: .9, pa: .5, cf: 1, ca: 0, cb: 0, fuel: .4 }
      },
      sim: { S: 436.8, clmax: 2.2, cdg: 0.09, t0: 1026e3, tk: 0.706 }
    },
    a380: {
      id: 'a380', name: 'Airbus A380-800', short: 'A380-800', airline: 'Etihad', ref: 'EASA TCDS EASA.A.110 and Airbus A380 Aircraft Characteristics',
      colors: { body: '#EAE5D8', tail: '#D6D0C2', accent: '#B08D57', gold: '#B08D57', engine: '#BDBFC2', text: '#A57F2E' },
      mtow: 560000, mzfw: 361000, mlw: 386000, oew: 277000, oewNote: 'typical, not in the ACAP', fuelMax: 253983,
      mac: 12.36, oewPct: 31, fwd: [25, 31], aft: 38, gearPct: 50, wheelbase: 31.9, tailAngle: 9.6, length: 72.7, span: 79.8,
      seats: 484, seatNote: '9 First + 70 Business + 405 Economy (Etihad, approximate)',
      zones: [
        { id: 'pf', name: 'Cabin Forward', kind: 'pax', arm: 20, max: 140 },
        { id: 'pm', name: 'Cabin Middle', kind: 'pax', arm: 36, max: 190 },
        { id: 'pa', name: 'Cabin Aft', kind: 'pax', arm: 54, max: 154 },
        { id: 'cf', name: 'Forward Hold', kind: 'cargo', arm: 24, vol: 89.4 },
        { id: 'ca', name: 'Aft Hold', kind: 'cargo', arm: 50, vol: 71.5 },
        { id: 'cb', name: 'Bulk Hold', kind: 'cargo', arm: 57, vol: 14.3 }
      ],
      presets: {
        typical: { pf: .85, pm: .85, pa: .85, cf: .6, ca: .5, cb: .4, fuel: .55 },
        over: { pf: 1, pm: 1, pa: 1, cf: .8, ca: .6, cb: .5, fuel: 1 },
        aft: { pf: 0, pm: .2, pa: 1, cf: 0, ca: 1, cb: 1, fuel: .12 },
        fwd: { pf: 1, pm: .5, pa: 0, cf: 1, ca: 0, cb: 0, fuel: .15 }
      },
      sim: { S: 845, clmax: 2.2, cdg: 0.09, t0: 1244e3, tk: 0.813 }
    },
    a320: {
      id: 'a320', name: 'Airbus A320-200', short: 'A320-200', airline: 'Lufthansa', ref: 'EASA TCDS EASA.A.064 and Airbus A320 Aircraft Characteristics',
      colors: { body: '#F5F6F8', tail: '#0C1C5B', accent: '#F5B800', gold: '#F5B800', engine: '#B7BCC6', text: '#0C1C5B' },
      mtow: 77000, mzfw: 62500, mlw: 66000, oew: 41244, oewNote: 'Airbus ACAP figure', fuelMax: 19004,
      mac: 4.1935, lemacFix: 16.31, oewPct: 25, fwd: [17, 25], aft: 40, gearPct: 46, wheelbase: 12.64, tailAngle: 11.7, length: 37.6, span: 34.1,
      seats: 170, seatNote: '8 Business + 162 Economy (Lufthansa, approximate)',
      zones: [
        { id: 'pf', name: 'Cabin Forward', kind: 'pax', arm: 9, max: 50 },
        { id: 'pm', name: 'Cabin Middle', kind: 'pax', arm: 17, max: 60 },
        { id: 'pa', name: 'Cabin Aft', kind: 'pax', arm: 26, max: 60 },
        { id: 'cf', name: 'Forward Hold', kind: 'cargo', arm: 10.5, vol: 13.28 },
        { id: 'ca', name: 'Aft Hold', kind: 'cargo', arm: 25.5, vol: 18.26 },
        { id: 'cb', name: 'Bulk Hold', kind: 'cargo', arm: 29, vol: 5.88 }
      ],
      presets: {
        typical: { pf: .85, pm: .85, pa: .85, cf: .6, ca: .5, cb: .4, fuel: .55 },
        over: { pf: 1, pm: 1, pa: 1, cf: 1, ca: 1, cb: 1, fuel: 1 },
        aft: { pf: .4, pm: .8, pa: 1, cf: .3, ca: .6, cb: .8, fuel: .4 },
        fwd: { pf: 1, pm: .9, pa: .6, cf: 1, ca: 0, cb: 0, fuel: .4 }
      },
      sim: { S: 122.6, clmax: 2.3, cdg: 0.09, t0: 240e3, tk: 0.635 }
    },
    atr72: {
      id: 'atr72', name: 'ATR 72-600', short: 'ATR 72-600', airline: 'Cebu Pacific', ref: 'ATR 72-600 Fact Sheet',
      colors: { body: '#F7F7F4', tail: '#F6D21B', accent: '#F6D21B', gold: '#F6D21B', engine: '#B7BCC6', text: '#1E6F8F' },
      mtow: 23000, mzfw: 21000, mlw: 22350, oew: 13750, oewNote: 'MZFW 21,000 minus max payload 7,250 kg', fuelMax: 5000,
      mac: 2.05, oewPct: 26, fwd: [18, 22], aft: 36, gearPct: 47, wheelbase: 10.1, tailAngle: 11, length: 27.2, span: 27.1,
      seats: 78, seatNote: '78 Economy seats, 2-2 layout (Cebu Pacific)',
      zones: [
        { id: 'pf', name: 'Cabin Forward', kind: 'pax', arm: 8, max: 26 },
        { id: 'pm', name: 'Cabin Middle', kind: 'pax', arm: 13, max: 26 },
        { id: 'pa', name: 'Cabin Aft', kind: 'pax', arm: 19, max: 26 },
        { id: 'cf', name: 'Forward Hold', kind: 'cargo', arm: 3.5, maxKg: 350 },
        { id: 'ca', name: 'Aft Hold', kind: 'cargo', arm: 22.5, maxKg: 1000 }
      ],
      presets: {
        typical: { pf: .8, pm: .8, pa: .8, cf: .6, ca: .3, fuel: .4 },
        over: { pf: 1, pm: 1, pa: 1, cf: .8, ca: .3, fuel: 1 },
        aft: { pf: .7, pm: 1, pa: 1, cf: .4, ca: .4, fuel: .4 },
        fwd: { pf: 1, pm: 1, pa: .6, cf: 1, ca: .1, fuel: .6 }
      },
      sim: { S: 61, clmax: 2.6, cdg: 0.09, power: 3690e3, eta: 0.78, tStat: 70e3, tk: 0.63 }
    }
  };

  const RUNWAYS = [
    { id: '06/24', name: 'Runway 06/24', len: 3737 },
    { id: '13/31', name: 'Runway 13/31', len: 2258 }
  ];

  /* Derived values, filled once per aircraft. */
  Object.values(FLEET).forEach(a => {
    const seats = a.zones.filter(z => z.kind === 'pax');
    const tot = seats.reduce((s, z) => s + z.max, 0);
    const centroid = seats.reduce((s, z) => s + z.max * z.arm, 0) / tot;
    a.lemac = a.lemacFix || centroid - 0.30 * a.mac;                          // cabin centroid sits at 30% MAC
    a.zones.forEach(z => {
      if (z.kind === 'cargo') z.max = z.maxKg || Math.round(z.vol * CARGO_KG_M3 / 10) * 10;
      z.unit = z.kind === 'pax' ? 'pax' : 'kg';
      z.icon = z.kind;
    });
    a.zones.push({ id: 'fuel', name: 'Fuel', kind: 'fuel', icon: 'fuel', arm: a.lemac + FUEL_PCT / 100 * a.mac, max: a.fuelMax, unit: 'kg' });
    a.oewArm = a.lemac + a.oewPct / 100 * a.mac;
  });

  const pct = (a, arm) => (arm - a.lemac) / a.mac * 100;
  const fwdLimit = (a, w) => a.fwd[0] + (a.fwd[1] - a.fwd[0]) * Math.max(0, Math.min(1, (w - a.oew) / (a.mtow - a.oew)));

  /* loads: { pf, pm, pa (passengers), cf, ca, cb (kg), fuel (kg) } */
  function evaluate(a, L, rwyLen, simOnly) {
    const z = id => a.zones.find(q => q.id === id);
    let paxKg = 0, cargoKg = 0, pax = 0, mom = a.oew * a.oewArm, zmom = mom, zw = a.oew;
    const rows = [];
    a.zones.forEach(q => {
      const v = L[q.id] || 0, kg = q.kind === 'pax' ? v * PAX_KG : v;
      if (q.kind === 'pax') { paxKg += kg; pax += v; } else if (q.kind === 'cargo') cargoKg += kg;
      mom += kg * q.arm;
      if (q.kind !== 'fuel') { zmom += kg * q.arm; zw += kg; }
      rows.push({ id: q.id, name: q.name, kind: q.kind, arm: q.arm, v, kg, mom: kg * q.arm, max: q.max, over: v > q.max + 1e-9 });
    });
    const zfw = a.oew + paxKg + cargoKg, fuel = L.fuel || 0, tow = zfw + fuel;
    const cg = pct(a, mom / tow), zfwCg = pct(a, zmom / zfw);
    const fwd = fwdLimit(a, tow), aft = a.aft;
    const nose = (a.gearPct - cg) / 100 * a.mac / a.wheelbase * 100;
    const base = a.aft - 10, tip = a.gearPct;
    const t = Math.max(0, Math.min(1, (cg - base) / (tip - base)));
    const pitch = cg >= base ? a.tailAngle * Math.pow(t, 1.5) : -1.5 * Math.min(1, (base - cg) / 12);
    const tailSit = cg >= tip;
    const doom = zfw > a.mzfw * 1.02 || rows.some(r => r.over);
    const sim = rwyLen ? g.TakeoffSim.run(a, { mass: tow, mtow: a.mtow, doom, cgPct: cg, fwdLim: fwd, aftLim: aft, rwy: rwyLen, frames: false }) : null;
    const over = rows.filter(r => r.over).map(r => r.name);
    const e = { zfw, tow, fuel, paxKg, cargoKg, pax, cg, zfwCg, fwd, aft, nose, pitch, tailSit, rows, over, sim, mom, cgArm: mom / tow, rwyLen,
      wOver: tow > a.mtow, zOver: zfw > a.mzfw, cgOut: cg < fwd || cg > aft, cgNear: Math.min(cg - fwd, aft - cg) < 1.5 };
    const bad = [], warn = [];
    if (tailSit) bad.push('CG behind the main gear: the aircraft sits on its tail');
    if (e.wOver) bad.push(`Take-off weight is ${fmt(tow - a.mtow)} kg over MTOW`);
    if (e.zOver) bad.push(`Zero-fuel weight is ${fmt(zfw - a.mzfw)} kg over MZFW`);
    if (over.length) bad.push(`Over capacity: ${over.join(', ')}`);
    if (e.cgOut && !tailSit) bad.push(cg > aft ? `CG ${cg.toFixed(1)}% MAC is aft of the ${aft}% limit` : `CG ${cg.toFixed(1)}% MAC is forward of the ${fwd.toFixed(1)}% limit`);
    if (sim) {
      const R = rwyLen;
      if (sim.code === 'overrun') bad.push(`Needs more than the ${fmt(R)} m runway: overruns by ${fmt(sim.overrunBy)} m`);
      if (sim.code === 'norotate') bad.push('Too nose-heavy to rotate: the aircraft cannot lift its nose');
      if (sim.code === 'late') bad.push('Airborne too late: the aircraft hits obstacles beyond the runway end');
      if (sim.code === 'crash') bad.push('Cannot sustain a climb: the aircraft lifts off, stalls and crashes');
      if (sim.code === 'tailstrike') bad.push('Tail strike on rotation: the takeoff is abandoned');
      if (sim.code === 'ok' && !sim.tofl) warn.push('Hot and high: the climb is marginal');
      if (sim.code === 'ok' && sim.tofl && sim.tofl / R >= 0.85) warn.push(`Take-off uses ${Math.round(sim.tofl / R * 100)}% of the runway`);
    }
    if (!bad.length && e.cgNear) warn.push('CG is within 1.5% MAC of a limit');
    if (!bad.length && fuel <= 0) warn.push('No fuel loaded');
    e.bad = bad; e.warn = warn; e.status = bad.length ? 'UNSAFE' : warn.length ? 'CAUTION' : 'SAFE';
    return e;
  }

  const fmt = n => Math.round(n).toLocaleString('en-US');

  /* Presets are fractions of each zone's capacity (tuned per aircraft so each one gives its intended result). */
  function preset(a, name) {
    const L = {}, P = a.presets[name] || {};
    a.zones.forEach(q => { const f = P[q.id] || 0; L[q.id] = q.kind === 'pax' ? Math.round(q.max * f) : Math.round(q.max * f / 10) * 10; });
    return L;
  }

  g.Fleet = { FLEET, RUNWAYS, PAX_KG, CARGO_KG_M3, FUEL_KG_L, evaluate, preset, pct, fwdLimit, fmt };
  if (typeof module !== 'undefined') module.exports = g.Fleet;
})(typeof window !== 'undefined' ? window : globalThis);