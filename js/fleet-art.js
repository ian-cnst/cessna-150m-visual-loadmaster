/* Airframe artwork: one side-view drawing per type, built from real dimensions (metres, y up, nose to the right).
   Colours are illustrative livery approximations: airline name text and stylized livery geometry only, no traced logos. */
(function (g) {
  'use strict';

  const f2 = n => Number(n).toFixed(2);
  const P = (x, y) => `${f2(x)} ${f2(-y)}`;

  const CFG = {
    b777: {
      D: 6.2, bel: 2.42, noseTip: -.065, noseStart: .905, noseK: .30, tailTop: .24, tailBot: .30,
      fin: { H: 10.1, rootLE: .245, rootTE: .078, tipLE: .132, tipTE: .092, fillet: .315, cap: .5 },
      stab: { xr: .166, half: 10.7, sweep: 35, cR: 5.8, cT: 2.1, rise: .55, y: .26 },
      wing: { half: 32.4, sweep: 31.6, cR: 13.5, cT: 3.2, rise: 3.3, y: -.34, k: .4 },
      eng: [{ span: .34, off: 3.4, len: 7.4, dia: 3.85, cy: 2.85 }],
      gear: { wr: .7, axles: 3, sp: 1.5, nose: 0, noseArm: 6.5, nr: .55 },
      win: { w: .31, h: .42, s: .64, y: .08, from: .255, to: .845 }, rows: 1,
      doors: [.135, .265, .435, .575, .765, .88], doorH: .31, doorW: .175,
      cockpit: .965, wide: true, fairing: true
    },
    a380: {
      D: 8.0, bel: 2.85, noseTip: -.135, noseStart: .86, noseK: .38, tailTop: .22, tailBot: .30,
      fin: { H: 13.1, rootLE: .255, rootTE: .082, tipLE: .148, tipTE: .102, fillet: .34, cap: .6 },
      stab: { xr: .182, half: 15, sweep: 36, cR: 6.8, cT: 2.6, rise: .78, y: .26 },
      wing: { half: 39.9, sweep: 33.5, cR: 17, cT: 3.6, rise: 4.6, y: -.34, k: .4, winglet: 2.1 },
      eng: [
        { span: .33, off: 3.3, len: 7.5, dia: 3.55, cy: 2.98 },
        { span: .64, off: 3.3, len: 7.5, dia: 3.55, cy: 3.28 }
      ],
      gear: { wr: .72, axles: 3, sp: 1.5, nose: 0, noseArm: 6.8, nr: .6, body: { axles: 2, back: 4.2 } },
      win: { w: .29, h: .39, s: .64, y: -.06, from: .18, to: .845 }, rows: 2,
      row2: { y: .25, from: .24, to: .785 },
      doors: [.125, .215, .36, .495, .615, .745, .845], doorH: .26, doorW: .145,
      doors2: [.215, .36, .495, .615, .745],
      cockpit: .968, wide: true, fairing: true, deck2: true
    },
    a320: {
      D: 4.14, bel: 1.9, noseTip: -.08, noseStart: .91, noseK: .32, tailTop: .26, tailBot: .30,
      fin: { H: 5.9, rootLE: .268, rootTE: .092, tipLE: .148, tipTE: .102, fillet: .335, cap: .3 },
      stab: { xr: .18, half: 6.25, sweep: 29, cR: 3.3, cT: 1.3, rise: .28, y: .27 },
      wing: { half: 17.05, sweep: 25, cR: 6.2, cT: 1.5, rise: 1.9, y: -.33, k: .4, tipFence: 1.35 },
      eng: [{ span: .34, off: 2.65, len: 4.3, dia: 2.04, cy: 1.56 }],
      gear: { wr: .5, axles: 1, sp: 0, nose: 0, noseArm: 4.4, nr: .4 },
      win: { w: .25, h: .34, s: .54, y: .11, from: .305, to: .79 }, rows: 1,
      doors: [.272, .835], exits: [.495, .528], doorH: .38, doorW: .2,
      cockpit: .960, fairing: true
    },
    atr72: {
      D: 2.87, bel: 1.58, noseTip: -.06, noseStart: .915, noseK: .31, tailTop: .30, tailBot: .35,
      fin: { H: 3.7, rootLE: .255, rootTE: .076, tipLE: .165, tipTE: .10, fillet: .335, cap: .2 }, tTail: true,
      stab: { xr: .162, half: 5.9, sweep: 5, cR: 1.85, cT: 1.15, rise: .12, y: 0 },
      wing: { half: 13.5, sweep: 0, cR: 2.35, cT: 1.1, rise: .3, y: .5, k: .3, high: true },
      eng: [{ rel: 'gear', len: 3.7, dia: 1.16, cy: 3.22, prop: true }],
      gear: { wr: .45, axles: 1, sp: 0, nose: 0, noseArm: 3.1, nr: .3, sponson: true },
      win: { w: .22, h: .31, s: .51, y: .15, from: .31, to: .76 }, rows: 1,
      doors: [.275, .795], doorH: .42, doorW: .21,
      cockpit: .928
    },
    c150: {
      D: 1.18, bel: 0.62, noseTip: -.06, noseStart: .86, noseK: .18, tailTop: .25, tailBot: .25,
      fin: { H: 1.55, rootLE: .22, rootTE: .05, tipLE: .14, tipTE: .09, fillet: .28, cap: .14 },
      stab: { xr: .13, half: 1.65, sweep: 12, cR: 0.72, cT: 0.45, rise: .04, y: .1 },
      wing: { half: 5.06, sweep: 0, cR: 1.6, cT: 1.12, rise: .12, y: .46, k: .35, high: true },
      eng: [],
      gear: { wr: .22, axles: 1, sp: 0, nose: 0, noseArm: 1.35, nr: .2, sponson: false },
      win: { w: .18, h: .24, s: .44, y: .12, from: .46, to: .70 }, rows: 1,
      doors: [.58], doorH: .48, doorW: .34,
      cockpit: .76, ga: true
    }
  };

  /* Normalized cockpit glazing polygons [u = x/L, v = (y - hc)/D] ordered TL, TR, BR, BL.
     Calibrated snugly inside each airframe's nose Bezier curve with realistic brow margin. */
  const COCKPIT_PANES = {
    b777: [
      [[.9672, .336], [.9756, .324], [.9878, .212], [.9726, .204]], // Front windshield
      [[.9556, .339], [.9650, .336], [.9702, .204], [.9566, .204]], // Sliding side window
      [[.9442, .326], [.9534, .339], [.9544, .208], [.9488, .236]]  // Aft swept window
    ],
    a380: [
      [[.9708, .191], [.9806, .183], [.9922, .082], [.9764, .072]], // Front windshield
      [[.9584, .193], [.9688, .191], [.9744, .072], [.9592, .072]], // Sliding side window
      [[.9482, .188], [.9564, .193], [.9572, .074], [.9496, .088]]  // Aft faceted window
    ],
    a320: [
      [[.9646, .346], [.9752, .330], [.9868, .214], [.9690, .188]], // Front windshield
      [[.9502, .348], [.9618, .346], [.9662, .188], [.9506, .188]], // Sliding side window
      [[.9376, .336], [.9474, .348], [.9480, .192], [.9386, .216]]  // Aft chamfered window
    ],
    atr72: [
      [[.9268, .370], [.9404, .354], [.9642, .206], [.9396, .188]], // Steep raked windshield
      [[.9086, .374], [.9236, .370], [.9362, .188], [.9102, .186]], // Side window
      [[.8952, .360], [.9054, .374], [.9070, .186], [.8972, .206]]  // Aft side window
    ],
    c150: [
      [[.460, .360], [.556, .390], [.552, .130], [.440, .160]],     // Omni-Vision rear window
      [[.574, .395], [.706, .395], [.692, .100], [.570, .120]],     // Door window
      [[.722, .395], [.790, .388], [.838, .135], [.708, .100]]      // Raked windshield
    ]
  };

  function roundedPoly(pts, r) {
    const n = pts.length;
    let d = '';
    for (let i = 0; i < n; i++) {
      const prev = pts[(i - 1 + n) % n];
      const curr = pts[i];
      const next = pts[(i + 1) % n];
      const v1x = prev[0] - curr[0], v1y = prev[1] - curr[1];
      const v2x = next[0] - curr[0], v2y = next[1] - curr[1];
      const l1 = Math.hypot(v1x, v1y) || 1;
      const l2 = Math.hypot(v2x, v2y) || 1;
      const rad = Math.min(r, l1 * 0.35, l2 * 0.35);
      const p1x = curr[0] + (v1x / l1) * rad, p1y = curr[1] + (v1y / l1) * rad;
      const p2x = curr[0] + (v2x / l2) * rad, p2y = curr[1] + (v2y / l2) * rad;
      d += (i === 0 ? `M${P(p1x, p1y)} ` : `L${P(p1x, p1y)} `) + `Q${P(curr[0], curr[1])} ${P(p2x, p2y)} `;
    }
    return d + 'Z';
  }

  function buildCockpit(panes, L, D, hc, id, r, sw, withWiper = true) {
    const worldPanes = panes.map(poly => poly.map(([u, v]) => [u * L, hc + v * D]));
    const paths = worldPanes.map(poly => roundedPoly(poly, r));

    let xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
    worldPanes.forEach(poly => poly.forEach(([x, y]) => {
      if (x < xMin) xMin = x;
      if (x > xMax) xMax = x;
      if (y < yMin) yMin = y;
      if (y > yMax) yMax = y;
    }));
    const hSpan = yMax - yMin || D * 0.1;
    const wSpan = xMax - xMin || D * 0.2;

    const defs =
      `<linearGradient id="${id('cg')}" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="#0B1322"/>` +
      `<stop offset=".40" stop-color="#1B2C47"/>` +
      `<stop offset=".75" stop-color="#2E4568"/>` +
      `<stop offset="1" stop-color="#141F32"/></linearGradient>` +
      `<linearGradient id="${id('cr')}" x1="0" y1="0" x2=".25" y2="1">` +
      `<stop offset="0" stop-color="#E4F1FF" stop-opacity=".30"/>` +
      `<stop offset=".55" stop-color="#A8C8EE" stop-opacity=".10"/>` +
      `<stop offset="1" stop-color="#A8C8EE" stop-opacity="0"/></linearGradient>` +
      `<clipPath id="${id('ckc')}">${paths.map(d => `<path d="${d}"/>`).join('')}</clipPath>`;

    const bezels = paths.map(d =>
      `<path d="${d}" fill="none" stroke="#4D586B" stroke-width="${f2(sw * 1.8)}" stroke-linejoin="round" opacity=".36"/>`
    ).join('');
    const glass = paths.map(d =>
      `<path d="${d}" fill="url(#${id('cg')})"/>`
    ).join('');

    const sheenYTop = yMax;
    const sheenYBot = yMax - hSpan * 0.44;
    const sheen =
      `<rect x="${f2(xMin - 0.1)}" y="${f2(-sheenYTop)}" width="${f2(wSpan + 0.2)}" height="${f2(sheenYTop - sheenYBot)}" fill="url(#${id('cr')})"/>` +
      `<path d="M${P(xMin + wSpan * 0.18, yMin)} L${P(xMin + wSpan * 0.42, yMax)} L${P(xMin + wSpan * 0.56, yMax)} L${P(xMin + wSpan * 0.30, yMin)} Z" fill="#FFFFFF" opacity=".09"/>` +
      `<rect x="${f2(xMin - 0.1)}" y="${f2(-(yMin + hSpan * 0.18))}" width="${f2(wSpan + 0.2)}" height="${f2(hSpan * 0.22)}" fill="#070D17" opacity=".28"/>`;

    const seals = paths.map(d =>
      `<path d="${d}" fill="none" stroke="#0C1320" stroke-width="${f2(sw)}" stroke-linejoin="round"/>`
    ).join('');

    let wiper = '';
    if (withWiper && worldPanes[0].length >= 4) {
      const [v0, v1, v2, v3] = worldPanes[0];
      const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const bx = mix(v3, v2, 0.34);
      const tx = mix(mix(v3, v2, 0.64), mix(v0, v1, 0.68), 0.38);
      wiper = `<line x1="${f2(bx[0])}" y1="${f2(-bx[1])}" x2="${f2(tx[0])}" y2="${f2(-tx[1])}" stroke="#0A0F18" stroke-width="${f2(sw * 0.72)}" stroke-linecap="round" opacity=".82"/>`;
    }

    return {
      defs,
      html: `${bezels}${glass}<g clip-path="url(#${id('ckc')})">${sheen}</g>${seals}${wiper}`
    };
  }

  function buildCessna150(a, uid) {
    const C = CFG.c150;
    const L = a.length || 7.29;
    const D = C.D, bel = C.bel;
    const hc = bel + D / 2;
    const top = hc + D / 2;
    const col = a.colors || {};
    const m = a.mac || 1.35, lm = a.lemac || 2.15;
    const X = arm => L - arm;
    const mArm = lm + m * ((a.gearPct ?? 18) - 8) / 100;
    const pivot = X(mArm);
    const yTail = hc + .05 * D;
    const yTop = hc + .22 * D;
    const id = n => `${n}${uid}`;
    const accent = col.accent || '#1D4ED8';

    const fus =
      `M${P(0, yTop)} ` +
      `C${P(.05 * L, yTop + .08)} ${P(.14 * L, top - .06)} ${P(.28 * L, top - .04)} ` +
      `L${P(.76 * L, top + .06)} ` +
      `C${P(.88 * L, top + .04)} ${P(.95 * L, hc + .16 * D)} ${P(.98 * L, hc)} ` +
      `L${P(.98 * L, bel + .18 * D)} ` +
      `C${P(.92 * L, bel + .02)} ${P(.78 * L, bel)} ${P(.56 * L, bel)} ` +
      `C${P(.34 * L, bel)} ${P(.16 * L, yTail - .14)} ${P(0, yTail)} Z`;

    const finTop = top + C.fin.H;
    const finD =
      `M${P(.22 * L, top - .04)} ` +
      `C${P(.14 * L, top + .45)} ${P(.08 * L, finTop - .35)} ${P(.07 * L, finTop - .12)} ` +
      `Q${P(.07 * L, finTop)} ${P(.11 * L, finTop)} L${P(.16 * L, finTop - .06)} ` +
      `L${P(.24 * L, hc + .15 * D)} Z`;

    const stab =
      `<path d="M${P(.16 * L, yTail + .06)} L${P(.05 * L, yTail + .24)} L${P(.01 * L, yTail + .16)} L${P(.11 * L, yTail - .04)} Z" fill="url(#${id('wg')})" stroke="#677182" stroke-width=".04"/>`;

    const wingX0 = X(lm + .45 * m);
    const wing =
      `<path d="M${P(wingX0 + .82, top + .24)} L${P(wingX0 - 1.55, top + .24)} L${P(wingX0 - 1.38, top + .02)} L${P(wingX0 + .68, top + .02)} Z" fill="url(#${id('wg')})" stroke="#677182" stroke-width=".045"/>` +
      `<path d="M${P(wingX0 + .22, top + .05)} L${P(pivot + .15, bel + .26)} L${P(pivot - .05, bel + .26)} L${P(wingX0 + .02, top + .05)} Z" fill="#C4CBD6" stroke="#677182" stroke-width=".035"/>`;

    const spinner =
      `<path d="M${P(.98 * L, hc + .22)} C${P(1.035 * L, hc + .12)} ${P(1.035 * L, hc - .12)} ${P(.98 * L, hc - .22)} Z" fill="${accent}" stroke="#3B4352" stroke-width=".03"/>` +
      `<ellipse cx="${f2(1.00 * L)}" cy="${f2(-hc)}" rx=".04" ry=".95" fill="#1E2430" opacity=".28"/>`;

    const cockpitObj = buildCockpit(COCKPIT_PANES.c150, L, D, hc, id, 0.04, 0.024, false);

    const stripe =
      `<path d="M${P(.04 * L, yTail + .02)} C${P(.34 * L, bel + .08)} ${P(.68 * L, bel + .14)} ${P(.97 * L, hc - .08 * D)} ` +
      `L${P(.97 * L, hc - .18 * D)} C${P(.68 * L, bel + .02)} ${P(.34 * L, bel - .04)} ${P(.04 * L, yTail - .08)} Z" fill="${accent}" opacity=".88"/>`;

    const tailLight = `<circle cx="${f2(-0.01)}" cy="${f2(-((yTop + yTail) / 2))}" r=".03" fill="#F2F7FF" stroke="#677182" stroke-width=".015"/>`;

    const gear =
      `<path d="M${P(pivot, bel + .12)} C${P(pivot - .14, bel - .18)} ${P(pivot - .18, .34)} ${P(pivot - .06, .22)} Z" fill="#8D96A6" stroke="#4D5563" stroke-width=".03"/>` +
      `<ellipse cx="${f2(pivot - .04)}" cy="${f2(-.20)}" rx=".26" ry=".15" fill="#F4F6F9" stroke="#5A6373" stroke-width=".03"/>` +
      `<circle cx="${f2(pivot - .04)}" cy="${f2(-.12)}" r=".10" fill="#1E2430"/>` +
      `<path d="M${P(X(C.gear.noseArm), bel + .10)} L${P(X(C.gear.noseArm) - .04, .20)}" stroke="#8D96A6" stroke-width=".08" stroke-linecap="round"/>` +
      `<circle cx="${f2(X(C.gear.noseArm) - .04)}" cy="${f2(-.15)}" r=".15" fill="#1E2430" stroke="#4D5563" stroke-width=".03"/>`;

    const defs =
      '<defs>' +
      `<linearGradient id="${id('bg')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#D4DBE5"/></linearGradient>` +
      `<linearGradient id="${id('wg')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F7F9FC"/><stop offset="1" stop-color="#B8C1CF"/></linearGradient>` +
      `<clipPath id="${id('cp')}"><path d="${fus}"/></clipPath>${cockpitObj.defs}</defs>`;

    const svg =
      defs +
      gear +
      stab +
      tailLight +
      `<path d="${finD}" fill="url(#${id('wg')})" stroke="#677182" stroke-width=".05"/>` +
      `<path d="${fus}" fill="url(#${id('bg')})" stroke="#677182" stroke-width=".055"/>` +
      `<g clip-path="url(#${id('cp')})">${stripe}</g>` +
      cockpitObj.html +
      wing +
      spinner;

    return { svg, pivot, yTail, Htot: finTop + .4, hc, top, D, bel, L, X, rootLE: lm, shift: 0, wy: top + .12, C, mArm, nose: { x: 1.035 * L, y: hc } };
  }

  function plane(a, uid) {
    if (a.id === 'c150') return buildCessna150(a, uid);
    const C = CFG[a.id];
    const L = a.length, D = C.D, bel = C.bel;
    const hc = bel + D / 2;
    const top = hc + D / 2;
    const col = a.colors || {};
    const m = a.mac, lm = a.lemac;
    const X = arm => L - arm;
    const mArm = lm + m * (a.gearPct - 8) / 100;
    const pivot = X(mArm);
    const yTail = pivot * Math.tan(a.tailAngle * Math.PI / 180);
    const yTop = Math.max(yTail + .1 * D, hc + C.tailTop * D * .3);
    const tw = Math.tan(C.wing.sweep * Math.PI / 180);
    const W = C.wing;
    const shift = W.half * tw;
    const rootLE = lm - W.k * shift;
    const wy = hc + W.y * D;
    const id = n => `${n}${uid}`;
    const airlineText = a.airline || '';

    const isEmirates = a.id === 'b777';
    const isEtihad = a.id === 'a380';
    const isLh = a.id === 'a320';
    const isCeb = a.id === 'atr72';

    const bodyTopCol = isEtihad ? '#FAF7EF' : '#FFFFFF';
    const bodyMidCol = isEtihad ? '#F3EFE4' : '#FAFBFD';
    const bodyBotCol = isEtihad ? '#CBC4B6' : '#CFD5DF';
    const finBaseCol = isEtihad ? '#EDE6D6' : isLh ? '#081B4A' : isCeb ? '#F7C600' : '#FAFBFD';

    const ns = C.noseStart;
    const nTipY = hc + C.noseTip * D;
    let fus;
    if (isEtihad) {
      fus =
        `M${P(0, yTop)} ` +
        `C${P(.045 * L, yTop + .05 * D)} ${P(.12 * L, top)} ${P(.22 * L, top)} ` +
        `L${P(ns * L, top)} ` +
        `C${P((ns + .065) * L, top)} ${P((ns + .108) * L, top - .15 * D)} ${P((ns + .126) * L, hc + .16 * D)} ` +
        `C${P((ns + .142) * L, hc + .06 * D)} ${P(L, hc - .01 * D)} ${P(L, nTipY)} ` +
        `C${P(L, nTipY - .20 * D)} ${P((1 - (1 - ns) * .52) * L, bel + .03)} ${P((1 - (1 - ns) * 1.45) * L, bel)} ` +
        `L${P(.38 * L, bel)} ` +
        `C${P(.22 * L, bel)} ${P(.09 * L, yTail + .04 * D)} ${P(0, yTail)} Z`;
    } else if (isCeb) {
      fus =
        `M${P(0, yTop)} ` +
        `C${P(.05 * L, yTop + .08 * D)} ${P(.14 * L, top)} ${P(.24 * L, top)} ` +
        `L${P(ns * L - .025 * L, top)} ` +
        `C${P(ns * L + .018 * L, top)} ${P(ns * L + .045 * L, hc + .26 * D)} ${P(L, nTipY + .03 * D)} ` +
        `C${P(L, nTipY - .17 * D)} ${P(ns * L + .02 * L, bel + .04)} ${P(ns * L - .05 * L, bel)} ` +
        `L${P(.36 * L, bel)} ` +
        `C${P(.22 * L, bel + .02 * D)} ${P(.09 * L, yTail - .04 * D)} ${P(0, yTail)} Z`;
    } else {
      fus =
        `M${P(0, yTop)} ` +
        `C${P(.045 * L, yTop + .05 * D)} ${P(.11 * L, top)} ${P(.22 * L, top)} ` +
        `L${P(ns * L, top)} ` +
        `C${P((ns + (1 - ns) * .58) * L, top)} ${P(L, hc + C.noseK * D)} ${P(L, nTipY)} ` +
        `C${P(L, nTipY - .24 * D)} ${P((1 - (1 - ns) * .54) * L, bel + .02)} ${P((1 - (1 - ns) * 1.55) * L, bel)} ` +
        `L${P(.36 * L, bel)} ` +
        `C${P(.20 * L, bel)} ${P(.08 * L, yTail + .04 * D)} ${P(0, yTail)} Z`;
    }

    const F = C.fin;
    const finTop = top + F.H;
    const yEmbed = hc + .28 * D;
    const rLE = F.rootLE * L, rTE = F.rootTE * L;
    const tLE = F.tipLE * L, tTE = F.tipTE * L;
    const filletX = F.fillet * L;
    const kFil = isCeb ? .18 : .22;
    const leMidX = rLE + (tLE - rLE) * kFil;
    const leMidY = (top - .06) + (finTop - top + .06) * kFil;
    const capDrop = isCeb ? .14 : .22;

    const finD =
      `M${P(filletX, top - .28)} L${P(filletX, top - .02)} ` +
      `C${P(rLE + (filletX - rLE) * .38, top - .01)} ${P(rLE + .004 * L, top + .05 * F.H)} ${P(leMidX, leMidY)} ` +
      `L${P(tLE, finTop - capDrop)} ` +
      `Q${P(tLE - .004 * L, finTop)} ${P(tLE - .012 * L, finTop)} ` +
      `L${P(tTE, finTop - .04)} ` +
      `L${P(rTE, yEmbed)} Z`;

    const finClip = `<clipPath id="${id('fc')}"><path d="${finD}"/></clipPath>`;
    const fusClip = `<clipPath id="${id('cp')}"><path d="${fus}"/></clipPath>`;

    const fxy = (u, v) => {
      const le = rLE + (tLE - rLE) * v;
      const te = rTE + (tTE - rTE) * v;
      return [le + (te - le) * u, (top - .06) + (finTop - top + .06) * v];
    };

    const rudXBot = rTE + (rLE - rTE) * .26;
    const rudXTop = tTE + (tLE - tTE) * .30;
    const finDetails =
      `<path d="M${P(tLE, finTop - capDrop)} L${P(leMidX, leMidY)} ` +
      `C${P(rLE + .004 * L, top + .05 * F.H)} ${P(rLE + (filletX - rLE) * .38, top - .01)} ${P(filletX, top - .02)}" ` +
      `fill="none" stroke="#FFFFFF" stroke-opacity=".6" stroke-width="${f2(.012 * F.H)}"/>` +
      `<path d="M${P(rudXBot, top - .2)} L${P(rudXTop, finTop - .22)}" fill="none" stroke="#000" stroke-opacity="${isLh ? '.32' : '.22'}" stroke-width=".07"/>` +
      `<path d="M${P(tTE, finTop - .04)} L${P(rudXTop, finTop - .22)} L${P(rudXBot, top - .2)} L${P(rTE, yEmbed)} Z" fill="#000" opacity=".06"/>`;

    let tailArt = '', fusArt = '';

    if (isEmirates) {
      const gPts =
        `M${P(...fxy(.06, .66))} C${P(...fxy(.36, .74))} ${P(...fxy(.70, .78))} ${P(...fxy(1.08, .88))} ` +
        `L${P(...fxy(1.08, .66))} C${P(...fxy(.70, .57))} ${P(...fxy(.36, .52))} ${P(...fxy(.06, .47))} Z`;
      const wPts =
        `M${P(...fxy(.06, .48))} C${P(...fxy(.36, .53))} ${P(...fxy(.70, .58))} ${P(...fxy(1.08, .67))} ` +
        `L${P(...fxy(1.08, .47))} C${P(...fxy(.70, .38))} ${P(...fxy(.36, .34))} ${P(...fxy(.06, .30))} Z`;
      const kPts =
        `M${P(...fxy(.04, .31))} C${P(...fxy(.36, .35))} ${P(...fxy(.70, .40))} ${P(...fxy(1.08, .48))} ` +
        `L${P(...fxy(1.08, .28))} C${P(...fxy(.70, .20))} ${P(...fxy(.36, .16))} ${P(...fxy(.02, .13))} Z`;
      const redRibbon =
        `M${P(...fxy(-.05, .64))} ` +
        `C${P(...fxy(.08, .69))} ${P(...fxy(.26, .71))} ${P(...fxy(.42, .68))} ` +
        `C${P(.184 * L, top + .34 * F.H)} ${P(.200 * L, top + .10 * F.H)} ${P(.220 * L, top - .04 * D)} ` +
        `C${P(.244 * L, hc + .10 * D)} ${P(.272 * L, hc - .18 * D)} ${P(.348 * L, bel + .08 * D)} ` +
        `C${P(.278 * L, bel + .07 * D)} ${P(.220 * L, hc - .22 * D)} ${P(.186 * L, hc - .01 * D)} ` +
        `C${P(.164 * L, hc + .18 * D)} ${P(.152 * L, top + .02 * D)} ${P(...fxy(.16, .18))} ` +
        `C${P(...fxy(.09, .30))} ${P(...fxy(.01, .40))} ${P(...fxy(-.05, .45))} Z`;

      tailArt =
        `<path d="${gPts}" fill="#007A33"/>` +
        `<path d="${wPts}" fill="#F8F8F6"/>` +
        `<path d="${kPts}" fill="#17191D"/>` +
        `<path d="${redRibbon}" fill="url(#${id('er')})"/>` +
        `<path d="M${P(...fxy(.06, .66))} C${P(...fxy(.36, .74))} ${P(...fxy(.70, .78))} ${P(...fxy(1.08, .88))}" fill="none" stroke="#FFFFFF" stroke-width=".12" opacity=".45"/>`;
      fusArt =
        `<path d="${redRibbon}" fill="url(#${id('er')})"/>` +
        `<path d="M${P(.220 * L, top - .04 * D)} C${P(.244 * L, hc + .10 * D)} ${P(.272 * L, hc - .18 * D)} ${P(.348 * L, bel + .08 * D)}" fill="none" stroke="#F05A5A" stroke-width=".09" opacity=".32"/>`;
    } else if (isEtihad) {
      const pFin = (u, v) => [
        (rTE + (tTE - rTE) * v) + ((rLE + (tLE - rLE) * v) - (rTE + (tTE - rTE) * v)) * u,
        (top - .08) + (finTop - top + .08) * v
      ];
      const V = {
        t0: pFin(-.08, 1.06), t1: pFin(.32, 1.06), t2: pFin(.72, 1.06), t3: pFin(1.14, 1.06),
        u0: pFin(-.08, .72),  u1: pFin(.24, .75),  u2: pFin(.66, .70),  u3: pFin(1.12, .74),
        m0: pFin(-.08, .44),  m1: pFin(.38, .46),  m2: pFin(.78, .42),  m3: pFin(1.14, .47),
        l0: pFin(-.08, .18),  l1: pFin(.28, .20),  l2: pFin(.68, .15),  l3: pFin(1.16, .18),
        r0: [-.01 * L, top + .06], r1: [.095 * L, top + .06], r2: [.19 * L, top + .06],
        r3: [.275 * L, top + .06], r4: [.345 * L, top + .06], r5: [.415 * L, top + .06],
        a0: [-.01 * L, hc + .24 * D], a1: [.09 * L, hc + .25 * D], a2: [.18 * L, hc + .24 * D],
        a3: [.255 * L, hc + .24 * D], a4: [.32 * L, hc + .25 * D],
        b0: [-.01 * L, hc - .12 * D], b1: [.10 * L, hc - .11 * D], b2: [.195 * L, hc - .12 * D],
        b3: [.28 * L, hc - .14 * D],  b4: [.355 * L, hc - .13 * D],
        c0: [-.01 * L, bel - .25], c1: [.11 * L, bel - .25], c2: [.215 * L, bel - .25],
        c3: [.31 * L, bel - .25],  c4: [.395 * L, bel - .25]
      };
      const tris = [
        ['t0','t1','u0','#C79421'], ['t1','u1','u0','#7B4B1D'], ['t1','t2','u1','#EDE5D3'],
        ['t2','u2','u1','#B8B0A2'], ['t2','t3','u2','#C79421'], ['t3','u3','u2','#8E6225'],
        ['u0','u1','m0','#D8A92C'], ['u1','m1','m0','#5B3114'], ['u1','u2','m1','#F5F1E6'],
        ['u2','m2','m1','#6E3E1A'], ['u2','u3','m2','#C59220'], ['u3','m3','m2','#E2D9C4'],
        ['m0','m1','l0','#EAE2CF'], ['m1','l1','l0','#9D9589'], ['m1','m2','l1','#D4A42B'],
        ['m2','l2','l1','#4D2712'], ['m2','m3','l2','#F2ECE0'], ['m3','l3','m2','#B7831E'],
        ['l0','l1','r0','#B9B2A6'], ['l1','r1','r0','#F5F1E6'], ['l1','l2','r1','#8E6126'],
        ['l2','r2','r1','#C6921F'], ['l2','l3','r2','#EDE5D3'], ['l3','r3','r2','#7D4D1E'],
        ['l3','r4','r3','#C99724'],
        ['r3','r4','a3','#D7A82C'], ['r4','r5','a4','#E5D6AD'],
        ['r0','r1','a0','#9B9387'], ['r1','a1','a0','#EAE2CF'], ['r1','r2','a1','#D9AA2D'],
        ['r2','a2','a1','#C2BCB0'], ['r2','r3','a2','#F6F2E8'], ['r3','a3','a2','#EDE4CE'],
        ['a0','a1','b0','#F4EFE3'], ['a1','b1','b0','#B4ACA0'], ['a1','a2','b1','#5D3316'],
        ['a2','b2','b1','#D4A42B'], ['a2','b3','b2','#EDE5D3'], ['a2','a3','b3','#F5F1E6'],
        ['a3','a4','b3','#EDE4CF'], ['a4','b4','b3','#D8A92C'],
        ['b0','b1','c0','#8F887D'], ['b1','c1','c0','#6A3A18'], ['b1','b2','c1','#C99724'],
        ['b2','c2','c1','#E3BB4D'], ['b2','b3','c2','#B2A99C'], ['b3','c3','c2','#F3ECE0'],
        ['b3','b4','c3','#C4911F'], ['b4','c4','c3','#C99724']
      ];
      const mesh = tris.map(([p1, p2, p3, c]) =>
        `<polygon points="${P(...V[p1])},${P(...V[p2])},${P(...V[p3])}" fill="${c}" stroke="${c}" stroke-width=".11" stroke-linejoin="round"/>`
      ).join('');
      tailArt = mesh;
      fusArt = mesh;
    } else if (isLh) {
      const navy = '#081B4A';
      fusArt =
        `<path d="M${P(-.02 * L, top + 1)} L${P(.212 * L, top + 1)} ` +
        `C${P(.204 * L, hc + .14 * D)} ${P(.224 * L, hc - .14 * D)} ${P(.295 * L, bel - 1)} ` +
        `L${P(-.02 * L, bel - 1)} Z" fill="${navy}"/>` +
        `<path d="M${P(.212 * L, top + 1)} C${P(.204 * L, hc + .14 * D)} ${P(.224 * L, hc - .14 * D)} ${P(.295 * L, bel - 1)}" ` +
        `fill="none" stroke="#FFFFFF" stroke-width=".13" opacity=".85"/>` +
        `<path d="M${P(-.01 * L, top + 1)} L${P(.044 * L, top + 1)} L${P(.024 * L, yTail - .1)} L${P(-.01 * L, yTail - .1)} Z" fill="#E6EAF0"/>` +
        `<path d="M${P(.044 * L, top + .2)} L${P(.024 * L, yTail - .05)}" stroke="#7B8493" stroke-width=".08" fill="none"/>`;

      const [cxFin, cyFin] = fxy(.53, .53);
      const ringR = (finTop - top) * .245;
      const sw = f2((finTop - top) * .022);
      const crane =
        `<path d="M${f2(cxFin - ringR * .68)} ${f2(-cyFin + ringR * .34)} ` +
        `C${f2(cxFin - ringR * .38)} ${f2(-cyFin - ringR * .06)} ${f2(cxFin + ringR * .14)} ${f2(-cyFin - ringR * .42)} ${f2(cxFin + ringR * .72)} ${f2(-cyFin - ringR * .54)} ` +
        `C${f2(cxFin + ringR * .54)} ${f2(-cyFin - ringR * .24)} ${f2(cxFin + ringR * .44)} ${f2(-cyFin - ringR * .02)} ${f2(cxFin + ringR * .60)} ${f2(-cyFin + ringR * .18)} ` +
        `C${f2(cxFin + ringR * .24)} ${f2(-cyFin + ringR * .16)} ${f2(cxFin - ringR * .14)} ${f2(-cyFin + ringR * .28)} ${f2(cxFin - ringR * .52)} ${f2(-cyFin + ringR * .52)} ` +
        `C${f2(cxFin - ringR * .56)} ${f2(-cyFin + ringR * .42)} ${f2(cxFin - ringR * .62)} ${f2(-cyFin + ringR * .38)} ${f2(cxFin - ringR * .68)} ${f2(-cyFin + ringR * .34)} Z ` +
        `M${f2(cxFin - ringR * .16)} ${f2(-cyFin + ringR * .14)} ` +
        `L${f2(cxFin + ringR * .36)} ${f2(-cyFin - ringR * .14)} ` +
        `L${f2(cxFin + ringR * .30)} ${f2(-cyFin + ringR * .02)} Z" fill="#FFFFFF"/>`;
      tailArt =
        `<circle cx="${f2(cxFin)}" cy="${f2(-cyFin)}" r="${f2(ringR)}" fill="none" stroke="#FFFFFF" stroke-width="${sw}"/>` +
        crane;
    } else if (isCeb) {
      const yCol = '#F7C600', yHi = '#FFD41A', teal = '#008C7A', cyan = '#00A8E1';
      const yellowFus =
        `M${P(-.02 * L, top + 1)} L${P(.238 * L, top + 1)} ` +
        `C${P(.266 * L, hc + .05 * D)} ${P(.295 * L, hc - .26 * D)} ${P(.35 * L, hc - .32 * D)} ` +
        `C${P(.46 * L, hc - .35 * D)} ${P(.60 * L, hc - .28 * D)} ${P(.76 * L, hc - .31 * D)} ` +
        `C${P(.86 * L, hc - .33 * D)} ${P(.95 * L, hc - .33 * D)} ${P(1.01 * L, hc - .22 * D)} ` +
        `L${P(1.01 * L, bel - 1)} L${P(-.02 * L, bel - 1)} Z`;
      const cyanTailcone =
        `M${P(-.02 * L, yTail + .16 * D)} ` +
        `C${P(.06 * L, yTail + .04 * D)} ${P(.12 * L, bel + .18 * D)} ${P(.195 * L, bel + .08 * D)} ` +
        `L${P(.195 * L, bel - 1)} L${P(-.02 * L, bel - 1)} Z`;
      const tealArc =
        `M${P(.18 * L, bel + .02)} ` +
        `C${P(.205 * L, hc - .04 * D)} ${P(.235 * L, hc + .28 * D)} ${P(.30 * L, hc + .30 * D)} ` +
        `C${P(.255 * L, hc + .18 * D)} ${P(.232 * L, hc - .08 * D)} ${P(.228 * L, bel + .02)} Z`;
      const tealArc2 =
        `M${P(.13 * L, bel + .05)} ` +
        `C${P(.155 * L, hc - .12 * D)} ${P(.19 * L, hc + .05 * D)} ${P(.24 * L, hc + .18 * D)} ` +
        `C${P(.195 * L, hc - .02 * D)} ${P(.17 * L, hc - .18 * D)} ${P(.155 * L, bel + .05)} Z`;
      const cyanArc =
        `M${P(.03 * L, yTail + .14 * D)} ` +
        `C${P(.09 * L, yTail + .08 * D)} ${P(.14 * L, hc - .16 * D)} ${P(.18 * L, hc + .08 * D)} ` +
        `C${P(.145 * L, hc - .24 * D)} ${P(.09 * L, bel + .16 * D)} ${P(.03 * L, yTail + .04 * D)} Z`;
      const wFin =
        `M${P(...fxy(-.05, .36))} C${P(...fxy(.26, .48))} ${P(...fxy(.64, .60))} ${P(...fxy(1.06, .84))} ` +
        `L${P(...fxy(1.06, .62))} C${P(...fxy(.64, .38))} ${P(...fxy(.26, .28))} ${P(...fxy(-.05, .18))} Z`;
      const cFin =
        `M${P(...fxy(.06, .16))} C${P(...fxy(.34, .22))} ${P(...fxy(.68, .28))} ${P(...fxy(1.06, .42))} ` +
        `L${P(...fxy(1.06, .20))} C${P(...fxy(.68, .08))} ${P(...fxy(.34, .04))} ${P(...fxy(.06, .00))} Z`;

      tailArt =
        `<path d="${wFin}" fill="#FFFFFF" opacity=".96"/>` +
        `<path d="${cFin}" fill="${cyan}" opacity=".9"/>` +
        `<path d="M${P(...fxy(0, .92))} L${P(...fxy(1.05, .92))} L${P(...fxy(1.05, 1.05))} L${P(...fxy(0, 1.05))} Z" fill="${yHi}"/>`;
      fusArt =
        `<path d="${yellowFus}" fill="${yCol}"/>` +
        `<path d="${cyanTailcone}" fill="${cyan}"/>` +
        `<path d="${tealArc}" fill="${teal}"/>` +
        `<path d="${tealArc2}" fill="${teal}" opacity=".85"/>` +
        `<path d="${cyanArc}" fill="${cyan}" opacity=".92"/>`;
    }

    const finArt = tailArt ? `${finClip}<g clip-path="url(#${id('fc')})">${tailArt}</g>` : '';

    const S_ = C.stab;
    const sx0 = S_.xr * L;
    const stw = Math.tan(S_.sweep * Math.PI / 180);
    const ssh = S_.half * stw;
    const stabY = C.tTail ? (finTop - .14) : (hc + S_.y * D);
    const stab = C.tTail
      ? `<path d="M${P(sx0 + .55, stabY + .18)} Q${P(sx0 + 1.05, stabY + .06)} ${P(sx0 + .55, stabY - .18)} ` +
        `L${P(sx0 - S_.cR - .45, stabY - .08)} L${P(sx0 - S_.cR - .45, stabY + .12)} Z" fill="#F7C600" stroke="#A68200" stroke-width=".05"/>` +
        `<path d="M${P(sx0 + .15, stabY + .06)} L${P(sx0 - ssh - .25, stabY + S_.rise)} ` +
        `L${P(sx0 - ssh - S_.cT - .25, stabY + S_.rise - .04)} L${P(sx0 - S_.cR, stabY - .08)} Z" fill="#F4F6F9" stroke="#7B8493" stroke-width=".05"/>`
      : `<ellipse cx="${f2(sx0 - S_.cR * .48)}" cy="${f2(-(stabY - .02))}" rx="${f2(S_.cR * .55)}" ry="${f2(D * .055)}" fill="#4A5260" opacity=".28"/>` +
        `<path d="M${P(sx0, stabY)} L${P(sx0 - ssh, stabY + S_.rise)} L${P(sx0 - ssh - S_.cT, stabY + S_.rise)} L${P(sx0 - S_.cR, stabY - .14)} Z" fill="url(#${id('wg')})" stroke="#6F7887" stroke-width=".06"/>` +
        `<path d="M${P(sx0, stabY)} L${P(sx0 - ssh, stabY + S_.rise)}" stroke="#FFFFFF" stroke-width=".11" opacity=".8" fill="none"/>` +
        `<path d="M${P(sx0 - S_.cR * .78, stabY - .08)} L${P(sx0 - ssh - S_.cT * .72, stabY + S_.rise)}" stroke="#596270" stroke-width=".05" opacity=".55" fill="none"/>`;

    /* Airframe-accurate tailcones & APU exhaust thrusters */
    const tH = Math.max(.26, yTop - yTail);
    const tYm = (yTop + yTail) / 2;
    const tX0 = .003 * L;
    let apu;
    if (isEmirates) {
      // Boeing 777 iconic flattened "beavertail" APU wedge tailcone
      const tTip = -.016 * L;
      const tBand = -.004 * L;
      const eTop = tYm + tH * .24, eBot = tYm - tH * .10;
      apu =
        `<path d="M${P(tX0, yTop - .01)} L${P(tBand, yTop - tH * .12)} L${P(tBand, yTail + tH * .14)} L${P(tX0, yTail + .01)} Z" fill="url(#${id('tc')})" stroke="#5C6574" stroke-width=".05"/>` +
        `<path d="M${P(tBand, yTop - tH * .12)} L${P(tTip, eTop)} L${P(tTip + .0015 * L, eBot)} L${P(tBand, yTail + tH * .14)} Z" fill="url(#${id('th')})" stroke="#4A515E" stroke-width=".05" stroke-linejoin="round"/>` +
        `<path d="M${P(tBand, yTop - tH * .12)} L${P(tBand, yTail + tH * .14)}" stroke="#3B424E" stroke-width=".06" opacity=".6"/>` +
        `<path d="M${P(tTip + .0004 * L, eTop - .03)} L${P(tTip - .0008 * L, eTop - .06)} L${P(tTip + .0005 * L, eBot + .04)} L${P(tTip + .002 * L, eBot + .04)} Z" fill="#1A2029"/>` +
        `<path d="M${P(tBand, yTop - tH * .13)} L${P(tTip, eTop)}" stroke="#FFFFFF" stroke-width=".06" opacity=".55"/>` +
        `<circle cx="${f2(tTip + .0006 * L)}" cy="${f2(-(eTop + .02))}" r="${f2(Math.max(.055, D * .011))}" fill="#F3F7FF" stroke="#687282" stroke-width=".03"/>`;
    } else if (isEtihad) {
      // Airbus A380 sculpted conical metallic APU tailcone
      const tTip = -.019 * L;
      const tBand = -.004 * L;
      const eTop = tYm + tH * .27, eBot = tYm - tH * .26;
      const eMid = (eTop + eBot) / 2, eRy = (eTop - eBot) * .44;
      apu =
        `<path d="M${P(tX0, yTop - .02)} L${P(tBand, yTop - tH * .08)} L${P(tBand, yTail + tH * .09)} L${P(tX0, yTail + .02)} Z" fill="#CFC8B9" stroke="#6A6F78" stroke-width=".055"/>` +
        `<path d="M${P(tBand, yTop - tH * .08)} L${P(tTip, eTop)} L${P(tTip, eBot)} L${P(tBand, yTail + tH * .09)} Z" fill="url(#${id('tc')})" stroke="#4D5563" stroke-width=".055" stroke-linejoin="round"/>` +
        `<path d="M${P(tTip + .0045 * L, eTop + .05)} L${P(tTip, eTop)} L${P(tTip, eBot)} L${P(tTip + .0045 * L, eBot - .05)} Z" fill="url(#${id('th')})" opacity=".72"/>` +
        `<ellipse cx="${f2(tTip)}" cy="${f2(-eMid)}" rx="${f2(Math.max(.12, D * .022))}" ry="${f2(eRy)}" fill="#3C434F" stroke="#262C35" stroke-width=".04"/>` +
        `<ellipse cx="${f2(tTip + .02)}" cy="${f2(-eMid)}" rx="${f2(Math.max(.08, D * .014))}" ry="${f2(eRy * .78)}" fill="#121720"/>` +
        `<path d="M${P(tBand, yTop - tH * .09)} L${P(tTip, eTop)}" stroke="#FFFFFF" stroke-width=".07" opacity=".55"/>` +
        `<circle cx="${f2(tTip + .001 * L)}" cy="${f2(-(eTop + .04))}" r="${f2(Math.max(.06, D * .010))}" fill="#F3F7FF" stroke="#687282" stroke-width=".03"/>`;
    } else if (isLh) {
      // Airbus A320 slightly downturned cylindrical metallic APU exhaust cone with collar ring
      const tTip = -.023 * L;
      const tBand = -.004 * L;
      const eTop = tYm + tH * .25, eBot = tYm - tH * .30;
      const eMid = (eTop + eBot) / 2, eRy = (eTop - eBot) * .45;
      apu =
        `<path d="M${P(tX0, yTop - .02)} L${P(tBand, yTop - tH * .07)} L${P(tBand, yTail + tH * .06)} L${P(tX0, yTail + .02)} Z" fill="url(#${id('tc')})" stroke="#596270" stroke-width=".05"/>` +
        `<path d="M${P(tBand, yTop - tH * .07)} L${P(tTip, eTop)} L${P(tTip, eBot)} L${P(tBand, yTail + tH * .06)} Z" fill="url(#${id('th')})" stroke="#464D59" stroke-width=".05" stroke-linejoin="round"/>` +
        `<path d="M${P(tBand, yTop - tH * .07)} L${P(tBand, yTail + tH * .06)}" stroke="#D8DEE8" stroke-width=".08" opacity=".8"/>` +
        `<path d="M${P(tBand - .0008 * L, yTop - tH * .08)} L${P(tBand - .0008 * L, yTail + tH * .07)}" stroke="#39404D" stroke-width=".045" opacity=".7"/>` +
        `<ellipse cx="${f2(tTip)}" cy="${f2(-eMid)}" rx="${f2(Math.max(.09, D * .026))}" ry="${f2(eRy)}" fill="#464E5C" stroke="#262C36" stroke-width=".035"/>` +
        `<ellipse cx="${f2(tTip + .02)}" cy="${f2(-eMid)}" rx="${f2(Math.max(.055, D * .017))}" ry="${f2(eRy * .74)}" fill="#141922"/>` +
        `<path d="M${P(tBand, yTop - tH * .08)} L${P(tTip, eTop)}" stroke="#FFFFFF" stroke-width=".06" opacity=".52"/>` +
        `<circle cx="${f2(tTip + .001 * L)}" cy="${f2(-(eTop + .03))}" r="${f2(Math.max(.05, D * .012))}" fill="#F3F7FF" stroke="#687282" stroke-width=".025"/>`;
    } else {
      // ATR 72-600 has no tailcone APU (uses Hotel Mode on Engine #2): smooth composite fairing + rear nav light
      const tTip = -.018 * L;
      apu =
        `<path d="M${P(tX0, yTop - .01)} C${P(-.006 * L, yTop - tH * .14)} ${P(-.014 * L, tYm + tH * .16)} ${P(tTip, tYm - tH * .02)} ` +
        `C${P(-.013 * L, tYm - tH * .20)} ${P(-.005 * L, yTail + tH * .06)} ${P(tX0, yTail + .01)} Z" ` +
        `fill="#DDE8F0" stroke="#6E7888" stroke-width=".055" stroke-linejoin="round"/>` +
        `<path d="M${P(tX0 - .001 * L, yTop - .05)} L${P(tX0 - .001 * L, yTail + .05)}" stroke="#7D8798" stroke-width=".04" opacity=".6"/>` +
        `<circle cx="${f2(tTip + .01)}" cy="${f2(-(tYm - tH * .02))}" r="${f2(Math.max(.05, D * .018))}" fill="#F4F8FF" stroke="#687282" stroke-width=".025"/>`;
    }

    let wing;
    if (W.high) {
      const xrW = X(rootLE);
      wing =
        `<path d="M${P(xrW + .95, top - .04)} C${P(xrW + .2, top + .42)} ${P(xrW - W.cR * .5, top + .44)} ${P(xrW - W.cR - 1.35, top - .04)} Z" fill="#F2F4F8" stroke="#8C95A5" stroke-width=".05"/>` +
        `<path d="M${P(xrW + .15, wy + .28)} L${P(xrW - W.cR + .2, wy + .26)} L${P(xrW - W.cR - .15, wy - .12)} L${P(xrW + .45, wy - .1)} Z" fill="#E3E7EE" stroke="#7B8493" stroke-width=".06"/>` +
        `<path d="M${P(xrW + .15, wy + .28)} L${P(xrW - W.cR + .2, wy + .26)}" stroke="#FFFFFF" stroke-width=".09" opacity=".8"/>`;
    } else {
      const xr = X(rootLE);
      const xTipLE = xr - shift;
      const xTipTE = xTipLE - W.cT;
      const yTip = wy + W.rise;
      const xRootTE = xr - W.cR;
      const yRootTE = wy - .12;

      const wpts = [[xr, wy], [xTipLE, yTip], [xTipTE, yTip], [xRootTE, yRootTE]];
      const wingPath = `M${wpts.map(p => P(p[0], p[1])).join(' L')} Z`;

      const rootShadow =
        `<path d="M${P(xr + .35, wy + .18)} L${P(xRootTE + .55, yRootTE + .16)} L${P(xRootTE + .25, yRootTE - .20)} L${P(xr - .25, wy - .22)} Z" fill="#1F2838" opacity=".14"/>`;
      const flapLine =
        `<path d="M${P(xr - W.cR * .66, wy - .08)} L${P(xTipLE - W.cT * .62, yTip - .03)}" stroke="#6A7485" stroke-width=".055" stroke-dasharray=".45 .16" opacity=".68" fill="none"/>`;
      const spoilerLine =
        `<path d="M${P(xr - W.cR * .34, wy + .03)} L${P(xTipLE - W.cT * .32, yTip + .03)}" stroke="#8B95A6" stroke-width=".045" opacity=".55" fill="none"/>`;
      const lowerBevel =
        `<path d="M${P(xRootTE + .08, yRootTE + .02)} L${P(xTipTE + .06, yTip - .02)}" stroke="#5A6373" stroke-width=".08" opacity=".55" fill="none"/>`;
      const leHighlight =
        `<path d="M${P(xr, wy)} L${P(xTipLE, yTip)}" stroke="#FFFFFF" stroke-width=".15" opacity=".9" stroke-linecap="round" fill="none"/>`;

      let winglet = '';
      if (W.tipFence) {
        const tf = W.tipFence;
        winglet =
          `<path d="M${P(xTipLE - .06, yTip + .02)} C${P(xTipLE - .34, yTip + tf * .45)} ${P(xTipLE - .56, yTip + tf * .92)} ${P(xTipLE - .64, yTip + tf)} ` +
          `L${P(xTipLE - 1.34, yTip + tf * .90)} C${P(xTipLE - 1.28, yTip + tf * .45)} ${P(xTipLE - 1.22, yTip + .06)} ${P(xTipTE + .08, yTip + .02)} Z" ` +
          `fill="url(#${id('wg')})" stroke="#6B7586" stroke-width=".06" stroke-linejoin="round"/>` +
          `<path d="M${P(xTipLE - .16, yTip - .02)} L${P(xTipLE - .66, yTip - tf * .40)} L${P(xTipTE + .16, yTip - tf * .34)} L${P(xTipTE + .04, yTip - .02)} Z" ` +
          `fill="#C4CBD6" stroke="#6B7586" stroke-width=".05" stroke-linejoin="round"/>` +
          `<path d="M${P(xTipLE - .06, yTip + .02)} L${P(xTipLE - .64, yTip + tf)}" stroke="#FFFFFF" stroke-width=".09" opacity=".75" fill="none"/>`;
      } else if (W.winglet) {
        const wl = W.winglet;
        winglet =
          `<path d="M${P(xTipLE - .2, yTip)} L${P(xTipLE - .85, yTip + wl)} ` +
          `L${P(xTipLE - 2.1, yTip + wl * .85)} L${P(xTipLE - 1.9, yTip)} Z" fill="#C99624" stroke="#855A18" stroke-width=".05"/>`;
      }

      wing =
        rootShadow +
        `<path d="${wingPath}" fill="url(#${id('wg')})" stroke="#677182" stroke-width=".08" stroke-linejoin="round"/>` +
        `<g clip-path="url(#${id('wc')})">${spoilerLine}${flapLine}${lowerBevel}</g>` +
        leHighlight +
        winglet;
    }

    const wingClipDef = !W.high
      ? `<clipPath id="${id('wc')}"><path d="${[[X(rootLE), wy], [X(rootLE) - shift, wy + W.rise], [X(rootLE) - shift - W.cT, wy + W.rise], [X(rootLE) - W.cR, wy - .12]].map((p, i) => `${i ? 'L' : 'M'}${P(p[0], p[1])}`).join(' ')} Z"/></clipPath>`
      : '';

    const engs = C.eng.map(e => {
      const cy = isLh ? e.cy - .18 : e.cy;
      const inl = e.rel === 'gear' ? (mArm - e.len * .62) : (rootLE + e.span * shift - e.off);
      const x1 = X(inl);
      const x0 = x1 - e.len;
      const r = e.dia / 2;
      const wingBot = wy + W.rise * (e.span || 0) - .08;

      if (e.prop) {
        const nac =
          `M${P(x1, cy + r * .55)} C${P(x1 - .25, cy + r)} ${P(x1 - e.len * .35, cy + r * 1.04)} ${P(x0 + .35, cy + r * .82)} ` +
          `L${P(x0, cy + r * .25)} L${P(x0, cy - r * .35)} L${P(x0 + .6, cy - r * .68)} ` +
          `L${P(x1 - .55, cy - r * .88)} L${P(x1 - .1, cy - r * .48)} Z`;
        // Polished swept turboprop exhaust duct with metallic shading & dark soot aperture
        const propExhaust =
          `<path d="M${P(x0 + .62, cy - r * .10)} L${P(x0 + .06, cy - r * .16)} L${P(x0 - .10, cy - r * .30)} L${P(x0 + .02, cy - r * .48)} L${P(x0 + .68, cy - r * .40)} Z" fill="url(#${id('ex')})" stroke="#3D4450" stroke-width=".045" stroke-linejoin="round"/>` +
          `<ellipse cx="${f2(x0 - .04)}" cy="${f2(-(cy - r * .38))}" rx=".06" ry=".11" fill="#181C24"/>`;
        return (
          `<path d="${nac}" fill="url(#${id('eg')})" stroke="#6E7888" stroke-width=".06"/>` +
          `<path d="M${P(x1 - .2, cy - r * .42)} L${P(x1 - .55, cy - r * .88)} L${P(x0 + .6, cy - r * .68)} L${P(x0 + .4, cy - r * .35)} Z" fill="#F7C600" opacity=".9"/>` +
          `<ellipse cx="${f2(x1 - .18)}" cy="${f2(-(cy - r * .58))}" rx=".14" ry=".18" fill="#1E242E"/>` +
          propExhaust +
          `<path d="M${P(x1, cy + r * .5)} C${P(x1 + .52, cy + r * .32)} ${P(x1 + .84, cy + r * .12)} ${P(x1 + .9, cy)} ` +
          `C${P(x1 + .84, cy - r * .12)} ${P(x1 + .52, cy - r * .32)} ${P(x1, cy - r * .5)} Z" fill="#1F2530"/>` +
          `<ellipse cx="${f2(x1 + .22)}" cy="${f2(-cy)}" rx=".12" ry="1.96" fill="#1A222E" opacity=".18"/>` +
          `<path d="M${P(x1 + .18, cy + .22)} Q${P(x1 + .30, cy + 1.15)} ${P(x1 + .18, cy + 1.92)} Q${P(x1 + .08, cy + 1.15)} ${P(x1 + .14, cy + .22)} Z" fill="#1C222D" opacity=".82"/>` +
          `<path d="M${P(x1 + .18, cy - .22)} Q${P(x1 + .30, cy - 1.15)} ${P(x1 + .18, cy - 1.92)} Q${P(x1 + .08, cy - 1.15)} ${P(x1 + .14, cy - .22)} Z" fill="#1C222D" opacity=".82"/>` +
          `<ellipse cx="${f2(x1 + .22)}" cy="${f2(-cy)}" rx=".05" ry="1.96" fill="#F2F5FA" opacity=".16"/>`
        );
      }

      const pylon =
        `<path d="M${P(x1 - e.len * .14, cy + r * .76)} ` +
        `C${P(x1 - e.len * .12, wingBot + .08)} ${P(x1 - e.len * .04, wingBot + .28)} ${P(x1 - e.len * .02, wingBot + .28)} ` +
        `L${P(x1 - e.len * .68, wingBot + .16)} L${P(x1 - e.len * .84, cy + r * .62)} Z" fill="#AEB5C2" stroke="#6F7887" stroke-width=".05"/>`;
      // Polished turbofan exhaust core, bypass shadow gap, heat-tinted sleeve, and metallic center plug
      const exX = x0 + e.len * .12;
      const exEnd = x0 - e.len * .07;
      const plugTip = x0 - e.len * .22;
      const plug =
        `<path d="M${P(exEnd + .02, cy + r * .23)} L${P(plugTip, cy)} L${P(exEnd + .02, cy - r * .23)} Z" fill="url(#${id('ep')})" stroke="#2F3540" stroke-width=".04" stroke-linejoin="round"/>` +
        `<path d="M${P(exEnd + .02, cy + r * .20)} L${P(plugTip + .06, cy + .01)}" stroke="#D6DCE6" stroke-width=".05" opacity=".45"/>`;
      const core =
        plug +
        `<path d="M${P(exX, cy + r * .46)} L${P(exEnd, cy + r * .31)} L${P(exEnd, cy - r * .31)} L${P(exX, cy - r * .46)} Z" fill="url(#${id('ex')})" stroke="#383E4A" stroke-width=".045" stroke-linejoin="round"/>` +
        `<path d="M${P(exEnd + e.len * .07, cy + r * .39)} L${P(exEnd, cy + r * .31)} L${P(exEnd, cy - r * .31)} L${P(exEnd + e.len * .07, cy - r * .39)} Z" fill="url(#${id('th')})" opacity=".48"/>` +
        `<ellipse cx="${f2(exEnd)}" cy="${f2(-cy)}" rx="${f2(Math.max(.05, r * .07))}" ry="${f2(r * .30)}" fill="#1B2029" stroke="#3F4652" stroke-width=".03"/>` +
        `<path d="M${P(exEnd + .02, cy + r * .23)} L${P(plugTip, cy)} L${P(exEnd + .02, cy - r * .23)} Z" fill="url(#${id('ep')})" stroke="#2F3540" stroke-width=".04" stroke-linejoin="round"/>` +
        `<path d="M${P(exEnd + .02, cy + r * .20)} L${P(plugTip + .06, cy + .01)}" stroke="#D6DCE6" stroke-width=".05" opacity=".45"/>` +
        `<path d="M${P(exX, cy + r * .44)} L${P(exEnd, cy + r * .30)}" stroke="#FFFFFF" stroke-width=".06" opacity=".4"/>` +
        `<path d="M${P(exX - e.len * .01, cy + r * .47)} L${P(exX - e.len * .01, cy - r * .47)}" stroke="#1D222B" stroke-width=".08" opacity=".45"/>`;
      const nac =
        `M${P(x1, cy + r * .9)} C${P(x1 - e.len * .05, cy + r)} ${P(x1 - e.len * .34, cy + r)} ${P(x1 - e.len * .58, cy + r * .88)} ` +
        `L${P(x0 + e.len * .10, cy + r * .50)} L${P(x0 + e.len * .05, cy + r * .34)} ` +
        `L${P(x0 + e.len * .05, cy - r * .34)} L${P(x0 + e.len * .10, cy - r * .50)} ` +
        `L${P(x1 - e.len * .58, cy - r * .88)} C${P(x1 - e.len * .34, cy - r)} ${P(x1 - e.len * .05, cy - r)} ${P(x1, cy - r * .9)} Z`;
      const cSeam = `<path d="M${P(x1 - e.len * .24, cy + r * .94)} L${P(x1 - e.len * .24, cy - r * .94)}" stroke="#7B8493" stroke-width=".05" opacity=".5"/>`;
      const bypassGap = `<ellipse cx="${f2(x0 + e.len * .055)}" cy="${f2(-cy)}" rx="${f2(Math.max(.05, r * .07))}" ry="${f2(r * .39)}" fill="#1B222E" opacity=".7"/>`;
      const lip =
        `<ellipse cx="${f2(x1 - .03)}" cy="${f2(-cy)}" rx="${f2(r * .18)}" ry="${f2(r * .92)}" fill="url(#${id('ch')})" stroke="#687282" stroke-width=".04"/>` +
        `<ellipse cx="${f2(x1 - .08)}" cy="${f2(-cy)}" rx="${f2(r * .13)}" ry="${f2(r * .78)}" fill="#1E2430"/>` +
        `<ellipse cx="${f2(x1 - .07)}" cy="${f2(-cy)}" rx="${f2(r * .05)}" ry="${f2(r * .16)}" fill="#8C96A6"/>`;
      return `${pylon}${core}<path d="${nac}" fill="url(#${id('eg')})" stroke="#687282" stroke-width=".06"/>${bypassGap}${cSeam}${lip}`;
    }).join('');

    const G = C.gear;
    const sink = isEtihad ? .36 : .14;
    const shadowEl = () => '';

    const tire = (x, r, rim = '#7F8897', depth = 0) => {
      const cy = -(r - sink);
      const sx = depth ? -depth * .08 : 0;
      const bolts = [0, 1, 2, 3, 4, 5].map(k => {
        const ang = k * Math.PI / 3;
        const bx = x + sx + Math.cos(ang) * r * .28;
        const by = cy + Math.sin(ang) * r * .28;
        return `<circle cx="${f2(bx)}" cy="${f2(by)}" r="${f2(Math.max(.025, r * .055))}" fill="#2A303B"/>`;
      }).join('');
      return (
        `<circle cx="${f2(x + sx)}" cy="${f2(cy)}" r="${f2(r)}" fill="#151920" stroke="#0C0F14" stroke-width=".04"/>` +
        `<circle cx="${f2(x + sx)}" cy="${f2(cy)}" r="${f2(r * .84)}" fill="none" stroke="#2D3440" stroke-width="${f2(r * .06)}" opacity=".55"/>` +
        `<circle cx="${f2(x + sx)}" cy="${f2(cy)}" r="${f2(r * .60)}" fill="${rim}" stroke="#3F4754" stroke-width=".04"/>` +
        `<circle cx="${f2(x + sx)}" cy="${f2(cy)}" r="${f2(r * .41)}" fill="#B6BECB" stroke="#5A6373" stroke-width=".03"/>` +
        bolts +
        `<circle cx="${f2(x + sx)}" cy="${f2(cy)}" r="${f2(r * .16)}" fill="#2C323D"/>`
      );
    };

    const bogie = (x, n, sp, r, legTop, isWide) => {
      const halfSpan = (n - 1) / 2 * sp;
      const axleY = r - sink;
      const doorS = n > 1
        ? `<path d="M${P(x + r * .36, legTop + .08)} L${P(x + r * .52, axleY + r * .88)} L${P(x + r * .12, axleY + r * .88)} L${P(x + r * .04, legTop + .08)} Z" fill="#C9D0DA" stroke="#626B7A" stroke-width=".05"/>`
        : `<path d="M${P(x + r * .28, legTop + .04)} L${P(x + r * .46, axleY + r * .92)} L${P(x + r * .06, axleY + r * .92)} Z" fill="#C9D0DA" stroke="#626B7A" stroke-width=".045"/>`;
      const brace =
        `<path d="M${P(x, legTop - .22)} L${P(x + r * 1.38, legTop + .12)}" stroke="#5E6776" stroke-width="${f2(r * .19)}" stroke-linecap="round"/>` +
        `<circle cx="${f2(x + r * 1.38)}" cy="${f2(-(legTop + .12))}" r="${f2(r * .11)}" fill="#9BA4B3" stroke="#48505E" stroke-width=".04"/>`;
      const strut =
        `<path d="M${P(x, legTop + .45)} L${P(x, axleY + r * .58)}" stroke="#7E8899" stroke-width="${f2(r * .44)}" stroke-linecap="round"/>` +
        `<path d="M${P(x, axleY + r * .96)} L${P(x, axleY + .18)}" stroke="#E2E8F0" stroke-width="${f2(r * .29)}" stroke-linecap="round"/>` +
        `<path d="M${P(x - r * .14, axleY + r * 1.05)} L${P(x - r * .52, axleY + r * .68)} L${P(x - r * .12, axleY + r * .34)}" fill="none" stroke="#454D5B" stroke-width="${f2(r * .12)}" stroke-linejoin="round"/>`;
      const beam = n > 1
        ? `<rect x="${f2(x - halfSpan - .12)}" y="${f2(-(axleY + .16))}" width="${f2(2 * halfSpan + .24)}" height=".30" rx=".13" fill="#4E5766" stroke="#2F3540" stroke-width=".04"/>`
        : `<circle cx="${f2(x)}" cy="${f2(-axleY)}" r="${f2(r * .22)}" fill="#697282" stroke="#363D4A" stroke-width=".04"/>`;
      let wheels = '';
      for (let i = 0; i < n; i++) {
        const wx = x + (i - (n - 1) / 2) * sp;
        if (isWide) wheels += tire(wx - .10, r, '#5B6370', 1);
        wheels += tire(wx, r, isWide ? '#8892A2' : '#858E9D', 0);
      }
      return shadowEl(x, halfSpan + r * 1.28) + doorS + brace + strut + beam + wheels;
    };

    const nx = X(G.noseArm);
    const nAxleY = G.nr - sink;
    const noseDoor =
      `<path d="M${P(nx + G.nr * .35, bel + .35)} L${P(nx + G.nr * .92, bel - .42)} L${P(nx + G.nr * .35, bel - .52)} Z" fill="#C9D0DA" stroke="#626B7A" stroke-width=".05"/>`;
    let gear =
      shadowEl(nx, G.nr * 1.35) + noseDoor +
      `<path d="M${P(nx, bel + .95)} L${P(nx, nAxleY + G.nr * .45)}" stroke="#7E8899" stroke-width="${f2(G.nr * .36)}" stroke-linecap="round"/>` +
      `<path d="M${P(nx, nAxleY + G.nr * .85)} L${P(nx, nAxleY + .12)}" stroke="#E2E8F0" stroke-width="${f2(G.nr * .22)}" stroke-linecap="round"/>` +
      `<path d="M${P(nx, bel + .16)} L${P(nx - G.nr * 1.18, bel + .42)}" stroke="#5E6776" stroke-width="${f2(G.nr * .15)}" stroke-linecap="round"/>` +
      ((!isCeb && !isLh) ? tire(nx - .10, G.nr, '#5B6370', 1) : '') +
      tire(nx, G.nr, isLh ? '#8A93A2' : '#828B9A', 0);

    if (G.sponson) {
      gear += shadowEl(pivot, G.wr * 1.48) +
        `<path d="M${P(pivot, bel + .35)} L${P(pivot, G.wr - sink + .12)}" stroke="#6F7887" stroke-width=".26" stroke-linecap="round"/>` +
        `<path d="M${P(pivot, G.wr - sink + .48)} L${P(pivot, G.wr - sink + .10)}" stroke="#DCE3EC" stroke-width=".15" stroke-linecap="round"/>` +
        tire(pivot, G.wr, '#8A93A2', 0);
    } else {
      gear += bogie(pivot, G.axles, G.sp, G.wr, bel + .68, isEtihad);
      if (G.body) gear += bogie(pivot - G.body.back, G.body.axles, G.sp, G.wr, bel + .68, isEtihad);
    }

    const mkDoor = (xPos, yBot, dw, dh, onDark = false) => {
      const sc = onDark ? '#E8EDF5' : '#7D8798';
      const fc = onDark ? '#081B4A' : bodyMidCol;
      const op = onDark ? '.92' : '.9';
      return (
        `<rect x="${f2(xPos - dw / 2)}" y="${f2(-(yBot + dh))}" width="${f2(dw)}" height="${f2(dh)}" rx="${f2(Math.min(.2, dw * .22))}" fill="${fc}" stroke="${sc}" stroke-width=".07" opacity="${op}"/>` +
        `<rect x="${f2(xPos - dw * .16)}" y="${f2(-(yBot + dh * .78))}" width="${f2(dw * .32)}" height="${f2(dh * .16)}" rx=".06" fill="${onDark ? '#DCE4F2' : '#2A3346'}"/>` +
        `<line x1="${f2(xPos - dw * .28)}" y1="${f2(-(yBot + dh * .48))}" x2="${f2(xPos - dw * .1)}" y2="${f2(-(yBot + dh * .48))}" stroke="${sc}" stroke-width=".06"/>`
      );
    };
    const mkOverwingExit = (xPos, yBot, dw, dh) => (
      `<rect x="${f2(xPos - dw / 2)}" y="${f2(-(yBot + dh))}" width="${f2(dw)}" height="${f2(dh)}" rx="${f2(Math.min(.18, dw * .26))}" fill="${bodyMidCol}" stroke="#7D8798" stroke-width=".065" opacity=".94"/>` +
      `<rect x="${f2(xPos - dw * .24)}" y="${f2(-(yBot + dh * .72))}" width="${f2(dw * .48)}" height="${f2(dh * .32)}" rx=".07" fill="#2A3346" opacity=".88"/>`
    );
    const doorCentersX = [];
    const doorItems = [];
    C.doors.forEach(f => {
      const dx = (isLh || isCeb) ? f * L : (1 - f) * L;
      doorCentersX.push(dx);
      const yb = hc - (isEtihad ? .14 : isCeb ? .09 : .06) * D;
      doorItems.push(mkDoor(dx, yb, C.doorW * D, C.doorH * D, false));
    });
    if (C.doors2) {
      C.doors2.forEach(f => {
        doorItems.push(mkDoor((1 - f) * L, hc + .17 * D, C.doorW * D * .92, C.doorH * D * .88, false));
      });
    }
    if (C.exits) {
      C.exits.forEach(f => {
        const ex = f * L;
        doorCentersX.push(ex);
        if (isLh) {
          doorItems.push(mkOverwingExit(ex, hc - .02 * D, C.doorW * D * .78, C.doorH * D * .86));
        } else {
          doorItems.push(mkDoor(ex, hc + .01 * D, C.doorW * D * .62, C.doorH * D * .62, false));
        }
      });
    }
    const doors = doorItems.join('');

    const Wn = C.win;
    const drawWinRow = (yWorld, xFromF, xToF, ww, wh, sp, skipXs, skipPad) => {
      let out = '';
      for (let xCur = xFromF * L, xEnd = xToF * L; xCur <= xEnd; xCur += sp) {
        if (!skipXs.some(dx => Math.abs(xCur - dx) < skipPad)) {
          out +=
            `<rect x="${f2(xCur - ww / 2)}" y="${f2(-(yWorld + wh / 2))}" width="${f2(ww)}" height="${f2(wh)}" rx="${f2(ww * .45)}" fill="#253046"/>` +
            `<rect x="${f2(xCur - ww / 2 + ww * .12)}" y="${f2(-(yWorld + wh / 2 - wh * .08))}" width="${f2(ww * .76)}" height="${f2(wh * .36)}" rx="${f2(ww * .3)}" fill="#5B7094" opacity=".55"/>`;
        }
      }
      return out;
    };
    const skipPad = C.doorW * D * (isLh ? .88 : .72);
    let wins = drawWinRow(hc + Wn.y * D, Wn.from, Wn.to, Wn.w, Wn.h, Wn.s, doorCentersX, skipPad);
    if (C.rows === 2) {
      const r2 = C.row2;
      const skip2 = C.doors2.map(f => (1 - f) * L);
      wins += drawWinRow(hc + r2.y * D, r2.from, r2.to, Wn.w * .94, Wn.h * .94, Wn.s, skip2, skipPad * .95);
    }

    const rScale = isEmirates ? .012 : isEtihad ? .012 : isLh ? .014 : .016;
    const cockpitObj = buildCockpit(COCKPIT_PANES[a.id], L, D, hc, id, D * rScale, Math.max(.03, D * .011), true);

    let name;
    if (isEmirates) {
      name = `<text x="${f2(.705 * L)}" y="${f2(-(hc + .22 * D))}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="${f2(D * .34)}" letter-spacing="${f2(D * .005)}" fill="url(#${id('gm')})">${airlineText}</text>`;
    } else if (isEtihad) {
      name = `<text x="${f2(.635 * L)}" y="${f2(-(hc + .04 * D))}" text-anchor="middle" font-family="Archivo, 'Segoe UI', sans-serif" font-weight="700" font-size="${f2(D * .24)}" letter-spacing="${f2(D * .065)}" fill="url(#${id('gm')})">${airlineText.toUpperCase()}</text>`;
    } else if (isLh) {
      name = `<text x="${f2(.725 * L)}" y="${f2(-(hc + .22 * D))}" text-anchor="middle" font-family="Archivo, 'Segoe UI', 'Helvetica Neue', sans-serif" font-weight="800" font-size="${f2(D * .285)}" letter-spacing="${f2(-D * .005)}" fill="#081B4A">${airlineText}</text>`;
    } else {
      name = `<text x="${f2(.585 * L)}" y="${f2(-(hc + .035 * D))}" text-anchor="middle" font-family="Archivo, 'Trebuchet MS', 'Segoe UI', sans-serif" font-weight="800" font-size="${f2(D * .34)}" letter-spacing="${f2(-D * .008)}" fill="#0073B7">${airlineText.toLowerCase()}</text>`;
    }

    let fair = '';
    if (isCeb) {
      fair =
        `<path d="M${P(pivot + 2.35, bel + .08)} C${P(pivot + 1.85, bel - .48)} ${P(pivot - 1.55, bel - .48)} ${P(pivot - 2.35, bel + .18)} ` +
        `C${P(pivot - 1.2, bel + .62)} ${P(pivot + 1.2, bel + .60)} ${P(pivot + 2.35, bel + .08)} Z" fill="#F6C600" stroke="#B69000" stroke-width=".06"/>` +
        `<ellipse cx="${f2(pivot)}" cy="${f2(-(bel - .06))}" rx=".72" ry=".24" fill="#1F242E" opacity=".55"/>`;
    } else if (C.fairing) {
      fair =
        `<path d="M${P(X(lm - .55 * m), bel + .05)} ` +
        `C${P(X(lm - .32 * m), bel - .44)} ${P(X(lm + 1.15 * m), bel - .44)} ${P(X(lm + 1.48 * m), bel + .08)} Z" ` +
        `fill="url(#${id('wg')})" stroke="#8C95A5" stroke-width=".06"/>`;
    }

    /* Radome seam rendered inside fusClip so both ends terminate flush on the fuselage perimeter */
    let seam;
    if (isEtihad) {
      seam = `<path d="M${P(.9962 * L, hc + .076 * D)} C${P(.9985 * L, hc - .03 * D)} ${P(.9945 * L, hc - .20 * D)} ${P(.976 * L, hc - .44 * D)}" stroke="#8C95A5" stroke-width=".055" opacity=".58" fill="none"/>`;
    } else if (isCeb) {
      seam = `<path d="M${P(.9675 * L, hc + .212 * D)} C${P(.9755 * L, hc + .02 * D)} ${P(.972 * L, hc - .16 * D)} ${P(.953 * L, hc - .40 * D)}" stroke="#8C95A5" stroke-width=".045" opacity=".62" fill="none"/>`;
    } else if (isLh) {
      seam = `<path d="M${P(.9908 * L, hc + .218 * D)} C${P(.9938 * L, hc + .02 * D)} ${P(.9905 * L, hc - .18 * D)} ${P(.974 * L, hc - .40 * D)}" stroke="#8C95A5" stroke-width=".05" opacity=".62" fill="none"/>`;
    } else {
      seam = `<path d="M${P(.9905 * L, hc + .228 * D)} C${P(.9935 * L, hc + .02 * D)} ${P(.990 * L, hc - .18 * D)} ${P(.974 * L, hc - .40 * D)}" stroke="#8C95A5" stroke-width=".055" opacity=".62" fill="none"/>`;
    }

    const antCol = isEtihad ? '#E2DAC9' : '#D8DDE6';
    const antennas =
      `<path d="M${P(.72 * L, top)} L${P(.71 * L, top + .34)} L${P(.70 * L, top + .34)} L${P(.70 * L, top)} Z" fill="${antCol}" stroke="#7B8493" stroke-width=".04"/>` +
      `<path d="M${P(.38 * L, top)} L${P(.37 * L, top + .28)} L${P(.36 * L, top + .28)} L${P(.36 * L, top)} Z" fill="${antCol}" stroke="#7B8493" stroke-width=".04"/>` +
      (isLh ? `<path d="M${P(.40 * L, top)} Q${P(.375 * L, top + .24)} ${P(.35 * L, top)} Z" fill="#F2F4F8" stroke="#8C95A5" stroke-width=".05"/>` : '');
    const beacon =
      `<ellipse cx="${f2(.52 * L)}" cy="${f2(-(top + .06))}" rx="${f2(D * .045)}" ry="${f2(D * .02)}" fill="#E5382A"/>` +
      `<ellipse cx="${f2(.49 * L)}" cy="${f2(-(bel - .03))}" rx="${f2(D * .042)}" ry="${f2(D * .018)}" fill="#E5382A"/>`;

    const cylShade = `<path d="${fus}" fill="url(#${id('cs')})"/>`;

    const defs =
      '<defs>' +
      `<linearGradient id="${id('bg')}" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="${bodyTopCol}"/><stop offset=".52" stop-color="${bodyMidCol}"/><stop offset="1" stop-color="${bodyBotCol}"/></linearGradient>` +
      `<linearGradient id="${id('cs')}" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="#FFFFFF" stop-opacity=".22"/><stop offset=".22" stop-color="#FFFFFF" stop-opacity="0"/>` +
      `<stop offset=".72" stop-color="#1E283A" stop-opacity="0"/><stop offset="1" stop-color="#1E283A" stop-opacity=".24"/></linearGradient>` +
      `<linearGradient id="${id('er')}" x1="0" y1="0" x2="1" y2="1">` +
      `<stop offset="0" stop-color="#D71920"/><stop offset=".6" stop-color="#B8101C"/><stop offset="1" stop-color="#8F0B15"/></linearGradient>` +
      `<linearGradient id="${id('gm')}" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="#DFB852"/><stop offset=".55" stop-color="#BD8C24"/><stop offset="1" stop-color="#8E6414"/></linearGradient>` +
      `<linearGradient id="${id('eg')}" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="#FFFFFF"/><stop offset=".55" stop-color="${col.engine || '#FFFFFF'}"/><stop offset="1" stop-color="#9CA4B2"/></linearGradient>` +
      `<linearGradient id="${id('ch')}" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="#FFFFFF"/><stop offset=".35" stop-color="#B9C1CE"/><stop offset=".7" stop-color="#6B7482"/><stop offset="1" stop-color="#DCE2EC"/></linearGradient>` +
      `<linearGradient id="${id('wg')}" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="#F7F9FC"/><stop offset=".48" stop-color="#DDE3EC"/><stop offset="1" stop-color="#A6B0C0"/></linearGradient>` +
      `<linearGradient id="${id('tc')}" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="#F4F6FA"/><stop offset=".38" stop-color="#C6CDD8"/><stop offset=".72" stop-color="#8F98A6"/><stop offset="1" stop-color="#4B5361"/></linearGradient>` +
      `<linearGradient id="${id('th')}" x1="1" y1="0" x2="0" y2="0">` +
      `<stop offset="0" stop-color="#8A92A0"/><stop offset=".48" stop-color="#A4917B"/><stop offset=".80" stop-color="#665E5A"/><stop offset="1" stop-color="#353944"/></linearGradient>` +
      `<linearGradient id="${id('ex')}" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="#BCC4CF"/><stop offset=".36" stop-color="#8C877F"/><stop offset=".70" stop-color="#5E626C"/><stop offset="1" stop-color="#323742"/></linearGradient>` +
      `<linearGradient id="${id('ep')}" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="#A6AEBA"/><stop offset=".48" stop-color="#6E747E"/><stop offset="1" stop-color="#2F343D"/></linearGradient>` +
      `${fusClip}${finClip}${wingClipDef}${cockpitObj.defs}</defs>`;

    const svg =
      defs +
      gear +
      apu +
      `<path d="${finD}" fill="${finBaseCol}"/>` +
      finArt +
      finDetails +
      `<path d="${finD}" fill="none" stroke="#6E7888" stroke-width=".09" stroke-linejoin="round"/>` +
      `<path d="${fus}" fill="url(#${id('bg')})"/>` +
      `<g clip-path="url(#${id('cp')})">${fusArt}${cylShade}${seam}</g>` +
      `<path d="${fus}" fill="none" stroke="#6E7888" stroke-width=".11"/>` +
      antennas + doors + wins + cockpitObj.html + name + fair + beacon + wing + engs + stab;

    const Htot = top + F.H + .8;
    const nameCentre = ({ b777: .705, a380: .635, a320: .725, atr72: .585 })[a.id] * L;
    const liveryName = port => port ? `<g transform="translate(${f2(nameCentre * 2)} 0) scale(-1 1)">${name}</g>` : name;
    const textureSvg = port => {
      const width = 4096, height = Math.round(width * D / L);
      const bodyArt = `<path d="${fus}" fill="url(#${id('bg')})"/>` +
        `<g clip-path="url(#${id('cp')})">${fusArt}${cylShade}${seam}</g>` +
        antennas + doors + wins + cockpitObj.html + liveryName(port);
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 ${f2(-top)} ${f2(L)} ${f2(D)}" preserveAspectRatio="none">${defs}${bodyArt}</svg>`;
    };
    const finMinX = Math.min(F.rootLE, F.rootTE, F.tipLE, F.tipTE, F.fillet) * L;
    const finMaxX = Math.max(F.rootLE, F.rootTE, F.tipLE, F.tipTE, F.fillet) * L;
    const finHeight = F.H + .28, finWidth = finMaxX - finMinX;
    const finTextureSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="${Math.round(1024 * finHeight / finWidth)}" viewBox="${f2(finMinX)} ${f2(-finTop)} ${f2(finWidth)} ${f2(finHeight)}" preserveAspectRatio="none">${defs}<g clip-path="url(#${id('fc')})">${tailArt}</g>${finDetails}</svg>`;
    return { svg, liveryTextureSvg: textureSvg, finTextureSvg, finTextureBounds: { minX: finMinX, maxX: finMaxX, top, height: F.H, rootLE: rLE, rootTE: rTE, tipLE: tLE, tipTE: tTE }, pivot, yTail, Htot, hc, top, D, bel, L, X, rootLE, shift, wy, C, mArm, nose: { x: L, y: nTipY } };
  }

  const U = 20;
  function makeWheel(r, width, mats) {
    const g = new THREE.Group(), R = r / U, Wd = width / U;
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(R, R, Wd, 28), mats.tire);
    tire.rotation.x = Math.PI / 2; g.add(tire);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.62, R * 0.62, Wd * 1.08, 24), mats.hub);
    rim.rotation.x = Math.PI / 2; g.add(rim);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.24, R * 0.24, Wd * 1.14, 16), mats.tire);
    cap.rotation.x = Math.PI / 2; g.add(cap);

    const pantGeo = new THREE.SphereGeometry(R * 1.05, 24, 16);
    pantGeo.scale(1.7, 0.85, 0.52);
    const pant = new THREE.Mesh(pantGeo, mats.white);
    pant.position.set(R * 0.12, R * 0.36, 0); g.add(pant);

    const trimGeo = new THREE.SphereGeometry(R * 1.06, 24, 8);
    trimGeo.scale(1.71, 0.14, 0.54);
    const trim = new THREE.Mesh(trimGeo, mats.red);
    trim.position.set(R * 0.12, R * 0.36, 0); g.add(trim);

    g.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
    return g;
  }

  g.FleetArt = { plane, CFG, makeWheel };
})(window);