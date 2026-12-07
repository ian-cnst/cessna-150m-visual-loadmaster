/* Original shaded side view of a two-seat Cessna 150, drawn in station/height inches.
   Length, height, wheelbase and propeller size follow the 150M three view; shapes are approximate. */
function drawAircraft(ac, X, Y, s) {
  const g = ac.geo, EDGE = '#374151', RED = '#C8202B';
  const d = str => str.replace(/(-?[\d.]+),(-?[\d.]+)/g, (m, a, b) => `${X(+a)},${Y(+b)}`);
  const path = (str, fill = 'url(#skin)', w = 1.2, stroke = EDGE) => `<path d="${d(str)}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round"/>`;
  const bar = (a, b, w, c) => `<line x1="${X(a[0])}" y1="${Y(a[1])}" x2="${X(b[0])}" y2="${Y(b[1])}" stroke="${c}" stroke-width="${w * s}" stroke-linecap="round"/>`;
  const dot = (sta, h, r, c) => `<circle cx="${X(sta)}" cy="${Y(h)}" r="${r * s}" fill="${c}"/>`;
  const wheel = (sta, r) => dot(sta, r, r, '#171717') + dot(sta, r, r * .52, '#E5E7EB') + dot(sta, r, r * .18, '#6B7280');

  const fairing = (sta, r) => path(`M${sta - 1.8 * r},${r * 1.25} C${sta - 1.7 * r},${r * 2.35} ${sta + .4 * r},${r * 2.3} ${sta + 2.1 * r},${r * 1.1} L${sta + 1.1 * r},${r * .85} L${sta - 1.4 * r},${r * .85} Z`) +
    path(`M${sta - 1.7 * r},${r * 1.35} L${sta + 1.7 * r},${r * 1.3} L${sta + 1.4 * r},${r * 1.08} L${sta - 1.65 * r},${r * 1.08} Z`, RED, 0, 'none');
  const nose = `<g id="nosegear">${bar([g.noseGear, 30], [g.noseGear, g.noseWheel], 2.2, '#9CA3AF')}${wheel(g.noseGear, g.noseWheel)}${fairing(g.noseGear, g.noseWheel)}</g>`;
  let a = nose;
  /* propeller and spinner */
  a += path('M-39.5,81 Q-36,64 -37,47 Q-36,28 -39,12 Q-42,28 -41,47 Q-42,64 -39.5,81 Z', '#4B5563', .8);
  /* fin and rudder */
  a += path('M158,57 C174,59 180,63 187,71 L211,100 L233,100 L228,76 L237,48 L224,46 Z');
  a += path('M205.5,93 L231.5,93 L233,100 L211,100 Z', RED, .8) + path('M224,93 L216,52', 'none', 1) + path('M213,100 Q215,104 218,100 Z', RED, .8);
  /* fuselage */
  a += path('M-36,60 C-22,63 -8,64 9,65 L28,81 C40,83 55,83 67,81 L93,64 L180,56 L232,53 L232,47 L206,42 L104,27 C90,25 80,24 68,24 L4,24 C-14,24 -28,29 -36,37 Z');
  a += path('M-36,60 C-45,58 -50,53 -53,49 C-50,45 -45,40 -36,37 Z', RED);
  /* cowling, cheat line, windows, doors */
  a += path('M0,64 L1,25', 'none', 1) + path('M-31,48 L-13,48 M-31,44 L-15,44', 'none', 1);
  a += path('M-36,50 L0,50 L90,49 L228,53 L228,49 L90,41 L0,40 L-36,41 Z', RED, 0, 'none') + path('M-36,38 L0,36 L90,37 L200,46 L90,35 L0,34 L-33,35 Z', RED, 0, 'none') + path('M-35,56 L0,58 L9,63 L-20,62 Z', RED, 0, 'none');
  a += path('M11,65 L28,79 L34,79 L31,64 Z', 'url(#glass)') + path('M34,64 L37,79 L61,79 Q65,72 66,64 Z', 'url(#glass)') + path('M69,64 L65,79 L68,79 L87,65 Z', 'url(#glass)');
  a += path('M23,63 Q22,64 25,64 L63,64 Q68,64 67,58 L65,33 Q65,29 60,29 L31,28 Q27,28 26,32 Z', 'none', 1);
  a += path('M70,55 L83,54 L83,39 L70,38 Z', 'none', 1) + path('M56,57 L61,57', 'none', 2);
  /* horizontal tail and tail skid */
  a += path('M176,53 Q180,56 190,56 L232,55 L236,52 L232,49 L192,48 Z') + path('M222,55 L223,49', 'none', 1);
  a += bar([219, 45], [221, 40], 1.4, '#4B5563');
  /* wing, strut, main gear */
  a += path('M19,84 C19,92 36,94 50,91 L84,82 L82,80 L30,80 C23,80 19,81 19,84 Z');
  a += path('M22,84 L80,82', 'none', .8) + dot(30, 87, 1.3, '#B91C1C');
  a += bar([35, 31], [42, 80], 3.4, '#4B5563') + bar([35, 31], [42, 80], 2.2, '#E5E7EB');
  a += bar([ac.gear - 4, 27], [ac.gear, g.wheel], 3, '#9CA3AF') + wheel(ac.gear, g.wheel) + fairing(ac.gear, g.wheel);
  return a;
}
