/* Aircraft presets. Lengths in inches aft of datum, heights in inches above ground, weights in lbs.
   Training values: see README for which figures are supplied and which are assumed. */
const ZONES = [
  { id: 'crew', name: 'Crew' }, { id: 'pax', name: 'Passenger (PAX)' },
  { id: 'fwd', name: 'Forward Cargo' }, { id: 'aft', name: 'Aft Cargo' }, { id: 'fuel', name: 'Fuel' }
];
/* Draggable blocks carry whatever weight the user types; no preset sizes. [kind, label] */
const BASE_BLOCKS = [['crew', 'Crew'], ['pax', 'PAX'], ['cargo', 'Cargo'], ['fuel', 'Fuel']];
const load = (crew, pax, fwd, aft, fuel) => ({ crew, pax, fwd, aft, fuel });

const AIRCRAFT = {
  c150: {
    name: 'Cessna 150M (1977)', type: 'Single-engine piston, standard tanks',
    bew: 1125, bewCg: 36600 / 1125, mtow: 1600, fwdLimit: 31.5, aftLimit: 37.5, gear: 47.1,
    fwdPoints: [[1280, 31.5], [1600, 32.9]],
    arms: load(39, 39, 64, 84, 42),
    placard: { fwd: 120, aft: 40, combined: 120, fuel: 135 },
    notes: { crew: 'Pilot seat', pax: 'Passenger seat', fwd: 'Baggage Area 1, placard 120 lbs', aft: 'Baggage Area 2, placard 40 lbs', fuel: '22.5 US gal usable' },
    blocks: BASE_BLOCKS,
    fwdEmpty: { bew: 1150, bewCg: 30 },
    tests: {
      nominal: load(170, 170, 0, 0, 135),
      partial: load(170, 0, 0, 0, 60),
      fwd: load(170, 0, 0, 0, 0),
      aft: load(120, 0, 0, 150, 30),
      over: load(200, 200, 130, 50, 135)
    },
    geo: {
      range: [-60, 245], tick: 20, noseGear: -10.8, wheel: 10, noseWheel: 8, tail: [219, 40], axis: 34,
      wing: { h: 87 },
      /* loading zones drawn on the airplane: [x0, y0, x1, y1] in station / height inches. Both seats share station 39, so they are drawn stacked. */
      zones: { crew: [24, 26, 50, 51], pax: [24, 53, 50, 77], fwd: [52, 28, 75, 70], aft: [76, 28, 98, 60], fuel: [19, 80, 84, 98] },
      labels: { crew: 'CREW', pax: 'PAX', fwd: 'FWD CARGO', aft: 'AFT CARGO', fuel: 'FUEL' }
    }
  }
};