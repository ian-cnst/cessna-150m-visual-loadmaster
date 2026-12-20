/* Takeoff simulation: a simplified 1-D model (thrust, drag, rolling friction, lift-off speed from weight).
   An approximation for teaching, calibrated to each type's takeoff field length at MTOW. Not certified performance data. */
(function (g) {
  'use strict';
  const G = 9.81, RHO0 = 1.225, KT = 1.943844, FT35 = 10.7;
  /* Operating conditions: airport elevation (ft) and outside air temperature (C). ISA sea level (0 ft, 15 C) is the calibration point. */
  const cond = { elev: 21, temp: 30 };       // NAIA: 21 ft, a warm Manila day
  function density(elevFt, tempC) {
    const hm = elevFt * 0.3048, p = 101325 * Math.pow(1 - 2.25577e-5 * hm, 5.25588);
    return p / (287.05 * (tempC + 273.15));
  }

  function thrust(a, v, sig) {
    const s = a.sim;
    if (s.power) return Math.min(s.tStat * s.tk, s.tk * s.eta * s.power / Math.max(v, 1)) * Math.pow(sig, 0.9);   // piston/turboprop power falls with density
    return s.t0 * s.tk * (1 - 0.0021 * v) * Math.pow(sig, 0.8);                                                  // turbofan thrust falls with density
  }

  /* Reference speeds for a mass (m/s). VR = 1.14 x stall speed in takeoff configuration. */
  function speeds(a, mass, rho) {
    const vs = Math.sqrt(2 * mass * G / ((rho || RHO0) * a.sim.S * a.sim.clmax)), vr = 1.14 * vs;
    return { vs, vr, v1: vr - 1.5, v2: vr + 5.1 };
  }

  /* p: { mass, cgPct, fwdLim, aftLim, rwy (m), frames (bool) } */
  function run(a, p) {
    const s = a.sim, m = p.mass, R = p.rwy, dt = 0.05, rho = p.rho || density(cond.elev, cond.temp), sig = rho / RHO0, sp = speeds(a, m, rho);
    const obs = s.obs || FT35, hEnd = s.hEnd || 90, gain = s.exGain || 1;   // obstacle height, last frame height, CG sensitivity
    const def = gain * Math.max(0, p.fwdLim - p.cgPct), ex = gain * Math.max(0, p.cgPct - p.aftLim);
    const noRotate = def > 3;                                   // elevator cannot rotate the nose
    let doom = !!p.doom || (p.mtow && m > p.mtow * 1.02) || ex > 0;     // overloaded or CG aft of the limit: cannot sustain a climb
    const vrot = sp.vr * (1 + 0.05 * def), vlof = vrot * 1.04;
    const pitchRate = 3 * (1 + 0.5 * ex), pitchMax = noRotate ? 1.5 : 7 + 1.2 * ex;
    const tailStrikeRoll = !noRotate && pitchMax >= a.tailAngle;
    let airT = 0, lateCrash = false, t = 0, x = 0, v = 0, h = 0, pitch = 0, phase = 'roll', gamma = 0, lof = null, tofl = null, tail = false, stopped = false;
    const frames = [];
    let overrunAt = null, grad = null;
    const push = () => { if (p.frames) frames.push({ t, x, v, h, pitch, phase, tail }); };
    push();
    while (t < 180) {
      if (phase === 'roll') {
        const f = Math.min(1, (v / vlof) ** 2);
        const acc = (thrust(a, v, sig) - 0.5 * rho * v * v * s.S * s.cdg - 0.02 * m * G * (1 - f)) / m;
        v += acc * dt; x += v * dt;
        if (v >= vrot) pitch = Math.min(pitch + pitchRate * dt, tailStrikeRoll ? a.tailAngle : pitchMax);
        if (tailStrikeRoll && pitch >= a.tailAngle) { tail = true; phase = 'abort'; }      // tail drags: takeoff is abandoned
        else if (v >= vlof && pitch >= (tailStrikeRoll ? a.tailAngle : 5.5)) { phase = 'air'; lof = x; }
        else if (x > R) { phase = 'overrun'; overrunAt = x; }
      } else if (phase === 'air' && doom) {                        // lifts off, cannot climb, stalls and hits the ground
        airT += dt; const up = airT < 2.5;
        gamma = up ? 0.05 : -0.12 - 0.02 * (airT - 2.5);
        v = Math.max(v - (up ? 0.8 : 3) * dt, 0);
        pitch += ((up ? 9 : 18) - pitch) * Math.min(1, 1.5 * dt);
        h += v * Math.sin(gamma) * dt; x += v * Math.cos(gamma) * dt;
        if (h <= 0 && airT > 0.5) { h = 0; phase = 'crash'; t += dt; push(); break; }
      } else if (phase === 'air') {
        const tt = thrust(a, v, sig), da = 0.5 * rho * v * v * s.S * (s.cda || s.cdg * 0.75);
        gamma = Math.max(-0.02, Math.min(0.22, (tt - da) / (m * G)));
        if (grad === null) grad = gamma;
        airT += dt;
        if (gamma < 0.004 && airT > 2 && h < obs) { doom = true; airT = 2.5; }      // no excess power to climb (hot, high or heavy): settles back and crashes
        v = Math.min(v + 1.5 * dt, sp.v2 + 3);
        h += v * Math.sin(gamma) * dt; x += v * Math.cos(gamma) * dt;
        pitch += ((gamma * 57.3 + 5) - pitch) * Math.min(1, 2 * dt);
        if (tofl === null && h >= obs) tofl = x;
        if (tofl === null && x > R + 25 && h < obs) { phase = 'crash'; lateCrash = true; v *= 0.3; t += dt; push(); break; }   // hits obstacles beyond the runway end
        if ((h >= hEnd || airT > 12) && p.frames) { t += dt; push(); break; }      // end the animation once clear of the ground
        if (h >= obs && !p.frames && t > 0) { t += dt; break; }
      } else {                                                  // overrun or abandoned takeoff: braking
        if (phase === 'abort' && x > R && overrunAt === null) overrunAt = x;
        v = Math.max(0, v - (phase === 'abort' ? 5 : 3.2) * dt); x += v * dt; pitch = Math.max(0, pitch - 6 * dt);
        if (v <= 0.2) { stopped = true; t += dt; push(); break; }
      }
      t += dt; push();
    }
    let code = 'ok';
    if (phase === 'crash') code = lateCrash ? 'late' : 'crash';
    else if (phase === 'overrun') code = noRotate ? 'norotate' : 'overrun';
    else if (tail) code = 'tailstrike';
    else if (tofl !== null && tofl > R) code = 'late';
    return { code, frames, lof, tofl, overrunBy: overrunAt === null ? 0 : x - R, grad, sp: { vr: vrot, v1: sp.v1, v2: sp.v2, vs: sp.vs, vlof }, def, ex, doom, time: t };
  }

  g.TakeoffSim = { run, speeds, KT, cond, density };
  if (typeof module !== 'undefined') module.exports = g.TakeoffSim;
})(typeof window !== 'undefined' ? window : globalThis);