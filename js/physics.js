/* Pure weight and balance math (no DOM). */
const Physics = {
  /* Forward CG limit at a given weight: straight line between points, held flat outside them. */
  fwdLimit(ac, w) {
    if (!ac.fwdPoints) return ac.fwdLimit;
    const [[w1, c1], [w2, c2]] = ac.fwdPoints;
    return c1 + (c2 - c1) * Math.min(1, Math.max(0, (w - w1) / (w2 - w1)));
  },
  /* Names of any baggage placard limits exceeded. */
  placards(ac, loads) {
    const p = ac.placard, out = [];
    if (!p) return out;
    if (loads.fwd > p.fwd) out.push('AREA 1');
    if (loads.aft > p.aft) out.push('AREA 2');
    if (loads.fwd + loads.aft > p.combined) out.push('COMBINED');
    if (loads.fuel > p.fuel) out.push('FUEL CAPACITY');
    return out;
  },
  compute(ac, loads) {
    const items = ZONES.map(z => ({ id: z.id, weight: loads[z.id], moment: loads[z.id] * ac.arms[z.id] }));
    const weight = ac.bew + items.reduce((s, i) => s + i.weight, 0);
    const moment = ac.bew * ac.bewCg + items.reduce((s, i) => s + i.moment, 0);
    const cg = moment / weight, eps = 1e-6, fwd = this.fwdLimit(ac, weight);
    return {
      fwd, items, weight, moment, cg, available: ac.mtow - weight,
      overweight: weight > ac.mtow + eps,
      cgState: cg < fwd - eps ? 'fwd' : cg > ac.aftLimit + eps ? 'aft' : 'ok'
    };
  },
  /* Degrees, positive = nose up. Visual cue only, exaggerated for clarity.
     Neutral point is the middle of the CG envelope. */
  pitch(ac, cg, fwd = ac.fwdLimit) {
    const g = ac.geo;
    const strike = Math.atan((g.tail[1]) / (g.tail[0] - ac.gear)) * 180 / Math.PI;
    const mid = (fwd + ac.aftLimit) / 2, half = (ac.aftLimit - fwd) / 2;
    if (cg >= ac.gear) return { deg: strike, strike: true };
    if (cg > ac.aftLimit + 1e-6) {
      const f = (cg - ac.aftLimit) / (ac.gear - ac.aftLimit);
      return { deg: 3 + (strike - 3) * (0.35 + 0.65 * f), strike: false };
    }
    const r = (cg - mid) / half;
    return { deg: r < -1 ? Math.max(-4.5, -3 + (r + 1) * 3) : r * 3, strike: false };
  }
};
if (typeof module !== 'undefined') module.exports = Physics;
