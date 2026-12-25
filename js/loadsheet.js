/* Standalone Printable / Exportable Load Sheet Receipt module (Cessna 150M + Fleet). */
const LoadSheet = (() => {
  const ZONE_NAMES = {
    crew: 'Crew',
    pax: 'Passenger (PAX)',
    fwd: 'Forward Cargo',
    aft: 'Aft Cargo',
    fuel: 'Fuel',
    pf: 'Cabin Fwd',
    pm: 'Cabin Mid',
    pa: 'Cabin Aft',
    cf: 'Fwd Hold',
    ca: 'Aft Hold',
    cb: 'Bulk Hold'
  };

  let lastState = null;
  let lastTimestamp = '';
  let initialized = false;
  let stateGetter = null;

  const num = (v, fallback = 0) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  };

  const fmtNum = (n, d = 1) => {
    const val = Number(n);
    if (!Number.isFinite(val)) return '0';
    try {
      if (typeof fmt === 'function' && d === 0) return fmt(val);
    } catch (_) {}
    return val.toLocaleString(undefined, {
      minimumFractionDigits: d,
      maximumFractionDigits: d
    });
  };

  function localDateStamp(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function fileSlug(ac) {
    const raw = (ac && (ac.id || ac.short || ac.name)) || 'aircraft';
    return String(raw).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  function normalizeZones(zones) {
    if (Array.isArray(zones)) return zones;
    if (zones && typeof zones === 'object') {
      return Object.entries(zones).map(([id, z]) => ({ id, ...(z || {}) }));
    }
    return [];
  }

  function isFleetMode(ac, meta = {}) {
    if (meta && meta.mode === 'fleet') return true;
    if (!ac) return false;
    if (ac.mode === 'fleet' || ac.category === 'fleet') return true;
    const oew = Number(ac.oew);
    const hasZones = Array.isArray(ac.zones) || (ac.zones && typeof ac.zones === 'object');
    return Number.isFinite(oew) && hasZones;
  }

  function injectStyles() {
    if (document.getElementById('loadSheetStyle')) return;
    const style = document.createElement('style');
    style.id = 'loadSheetStyle';
    style.textContent = `
      .panel.analysis .checks-footer,
      #fleet .checks-footer {
        display: flex;
        justify-content: flex-start;
        margin-top: 10px;
      }

      button.ls-open-btn,
      #openLoadSheetBtn.ls-open-btn,
      #flOpenLoadSheetBtn.ls-open-btn,
      .panel.analysis .checks-footer .ls-open-btn,
      #fleet .checks-footer .ls-open-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 8px 14px;
        border-radius: 7px;
        border: 1px solid #0f4c81;
        background: #0f4c81 none;
        color: #ffffff;
        font-family: "Archivo", system-ui, -apple-system, sans-serif;
        font-size: 12.5px;
        font-weight: 600;
        line-height: 1.2;
        letter-spacing: 0.01em;
        text-decoration: none;
        text-shadow: none;
        box-shadow: none;
        cursor: pointer;
        white-space: nowrap;
        -webkit-appearance: none;
        appearance: none;
        transition: background-color 0.15s ease, border-color 0.15s ease, transform 0.1s ease;
      }

      button.ls-open-btn::before,
      button.ls-open-btn::after,
      #openLoadSheetBtn.ls-open-btn::before,
      #openLoadSheetBtn.ls-open-btn::after,
      #flOpenLoadSheetBtn.ls-open-btn::before,
      #flOpenLoadSheetBtn.ls-open-btn::after {
        content: none;
        display: none;
      }

      button.ls-open-btn:hover,
      #openLoadSheetBtn.ls-open-btn:hover,
      #flOpenLoadSheetBtn.ls-open-btn:hover {
        background: #0b3961 none;
        border-color: #0b3961;
        color: #ffffff;
        box-shadow: none;
      }

      button.ls-open-btn:active,
      #openLoadSheetBtn.ls-open-btn:active,
      #flOpenLoadSheetBtn.ls-open-btn:active {
        transform: translateY(1px);
        box-shadow: none;
      }

      button.ls-open-btn:focus-visible,
      #openLoadSheetBtn.ls-open-btn:focus-visible,
      #flOpenLoadSheetBtn.ls-open-btn:focus-visible {
        outline: 2px solid #38bdf8;
        outline-offset: 2px;
      }

      [data-theme="dark"] button.ls-open-btn,
      [data-theme="dark"] #openLoadSheetBtn.ls-open-btn,
      [data-theme="dark"] #flOpenLoadSheetBtn.ls-open-btn {
        background: #1d6fa5 none;
        border-color: #3898d8;
        color: #f8fafc;
      }

      [data-theme="dark"] button.ls-open-btn:hover,
      [data-theme="dark"] #openLoadSheetBtn.ls-open-btn:hover,
      [data-theme="dark"] #flOpenLoadSheetBtn.ls-open-btn:hover {
        background: #155885 none;
        border-color: #60b5eb;
      }

      #loadSheetModal[hidden],
      .ls-backdrop[hidden] {
        display: none !important;
      }
      .ls-backdrop {
        position: fixed; inset: 0;
        width: 100vw; height: 100vh;
        background: rgba(15, 23, 42, 0.72);
        display: grid; place-items: center;
        padding: 20px; z-index: 9999; overflow: auto;
      }
      .ls-sheet {
        position: relative; width: 100%; max-width: 820px; max-height: 92vh; overflow: auto;
        background: #ffffff; color: #111827; border-radius: 12px; padding: 24px 28px;
        font-family: "Archivo", system-ui, -apple-system, sans-serif;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35);
      }
      .ls-header {
        display: flex; justify-content: space-between; align-items: flex-start; gap: 18px;
        border-bottom: 2px solid #111827; padding-bottom: 14px;
      }
      .ls-kicker {
        font-size: 11px; letter-spacing: 0.08em; font-weight: 700;
        color: #4b5563; margin: 0 0 4px;
      }
      .ls-sheet h2 { margin: 0; font-size: 20px; color: #111827; }
      .ls-meta { margin: 4px 0 0; font-size: 12.5px; color: #374151; }
      .ls-stamp {
        border: 3px solid; border-radius: 8px; padding: 6px 14px;
        margin: 4px 8px 0 0; flex-shrink: 0;
        font-weight: 800; font-size: 13px; letter-spacing: 0.05em;
        transform: rotate(-1.5deg); transform-origin: center;
        white-space: nowrap;
      }
      .ls-pass { color: #15803d; border-color: #15803d; background: #f0fdf4; }
      .ls-warn { color: #b45309; border-color: #b45309; background: #fffbeb; }
      .ls-fail { color: #b91c1c; border-color: #b91c1c; background: #fef2f2; }

      .ls-summary-grid {
        display: grid; grid-template-columns: repeat(auto-fit, minmax(155px, 1fr));
        gap: 10px; margin: 14px 0;
      }
      .ls-card {
        border: 1px solid #e5e7eb; border-radius: 8px; padding: 9px 12px; background: #f9fafb;
      }
      .ls-card span { display: block; font-size: 11px; color: #6b7280; margin-bottom: 2px; }
      .ls-card strong { font-size: 15px; font-variant-numeric: tabular-nums; color: #111827; }

      .ls-table { width: 100%; border-collapse: collapse; font-size: 12.5px; margin-bottom: 14px; }
      .ls-table th, .ls-table td {
        border-bottom: 1px solid #e5e7eb; padding: 6px 6px; text-align: left;
      }
      .ls-table th { background: #f3f4f6; font-weight: 700; color: #111827; }
      .ls-table tr { break-inside: avoid; page-break-inside: avoid; }
      .ls-table .num { text-align: right; font-variant-numeric: tabular-nums; }
      .ls-table .formula-col { font-size: 11.5px; color: #4b5563; font-variant-numeric: tabular-nums; }
      .ls-table tfoot td {
        font-weight: 700; border-top: 2px solid #111827; border-bottom: none; background: #f9fafb;
      }

      .ls-calc-box {
        background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;
        padding: 10px 12px; margin-bottom: 12px;
      }
      .ls-calc-box h3 {
        margin: 0 0 8px; font-size: 11.5px; text-transform: uppercase;
        letter-spacing: 0.06em; color: #0f4c81;
      }
      .ls-step-table {
        width: 100%; border-collapse: collapse; font-size: 11.5px;
        background: #ffffff; border: 1px solid #e5e7eb; border-radius: 6px;
      }
      .ls-step-table th, .ls-step-table td {
        border-bottom: 1px solid #e5e7eb; padding: 5px 7px; text-align: left; vertical-align: top;
      }
      .ls-step-table th { background: #f1f5f9; font-weight: 700; color: #1e293b; }
      .ls-step-table tr { break-inside: avoid; page-break-inside: avoid; }
      .ls-step-table tr:last-child td { border-bottom: none; }
      .ls-step-num { width: 38px; font-weight: 700; color: #475569; text-align: center; }
      .ls-step-expr { font-variant-numeric: tabular-nums; color: #111827; }
      .ls-step-res { font-weight: 600; color: #0f4c81; white-space: nowrap; text-align: right; font-variant-numeric: tabular-nums; }

      .ls-signoff {
        display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 12px; margin-top: 10px;
      }
      .ls-field label {
        display: block; font-size: 11px; font-weight: 600; color: #4b5563; margin-bottom: 3px;
      }
      .ls-field input {
        width: 100%; box-sizing: border-box; padding: 6px 9px;
        border: 1px solid #d1d5db; border-radius: 6px; font-size: 12px; color: #111827;
      }
      .ls-notes {
        margin-top: 10px; font-size: 11.5px; color: #4b5563;
        border-top: 1px dashed #d1d5db; padding-top: 8px;
      }
      .ls-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
      .ls-actions button {
        padding: 8px 14px; border-radius: 8px; border: 1px solid #d1d5db;
        background: #ffffff; color: #111827; cursor: pointer; font-size: 13px; font-weight: 600;
      }
      .ls-actions button:hover { background: #f3f4f6; }
      .ls-actions button.primary {
        background: #111827; color: #ffffff; border-color: #111827;
      }
      .ls-actions button.primary:hover { background: #1f2937; }

      body.ls-printing > :not(#loadSheetModal) {
        display: none !important;
      }

      @media print {
        @page { size: portrait; margin: 12mm; }
        html, body {
          margin: 0 !important; padding: 0 !important;
          background: #ffffff !important; height: auto !important; overflow: visible !important;
        }
        body > :not(#loadSheetModal) {
          display: none !important;
        }
        .ls-backdrop {
          position: static !important; width: auto !important; height: auto !important;
          min-height: 0 !important; background: transparent !important;
          padding: 0 !important; display: block !important; overflow: visible !important;
        }
        .ls-sheet {
          position: static !important; max-height: none !important; max-width: 100% !important;
          overflow: visible !important; box-shadow: none !important;
          border-radius: 0 !important; padding: 4px 8px !important;
        }
        .ls-stamp {
          transform: none !important; margin: 0 !important;
        }
        .ls-step-res { white-space: normal; }
        .ls-field input {
          border: none; border-bottom: 1px solid #6b7280; border-radius: 0; padding: 2px 0;
        }
        .no-print { display: none !important; }
      }
    `;
    document.head.appendChild(style);
  }

  function injectModal() {
    if (document.getElementById('loadSheetModal')) return;
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div id="loadSheetModal" class="ls-backdrop" hidden>
        <div class="ls-sheet" id="printableLoadSheet" role="dialog" aria-modal="true" aria-labelledby="lsTitle">
          <div class="ls-header">
            <div>
              <p class="ls-kicker" id="lsKicker">DISPATCH &amp; MASS / BALANCE RECORD</p>
              <h2 id="lsTitle">AIRCRAFT LOAD SHEET</h2>
              <p id="lsMeta" class="ls-meta"></p>
            </div>
            <div id="lsStamp" class="ls-stamp ls-pass">PASS — IN LIMITS</div>
          </div>

          <div class="ls-summary-grid" id="lsSummary"></div>

          <table class="ls-table">
            <thead>
              <tr>
                <th>Station / Item</th>
                <th class="num" id="lsColW">Weight</th>
                <th class="num" id="lsColA">Arm</th>
                <th class="num" id="lsColM">Moment</th>
                <th class="num">Calculation</th>
              </tr>
            </thead>
            <tbody id="lsRows"></tbody>
            <tfoot id="lsFoot"></tfoot>
          </table>

          <div class="ls-calc-box">
            <h3>Step-by-Step Mass &amp; Balance Computations</h3>
            <table class="ls-step-table">
              <thead>
                <tr>
                  <th>Step</th>
                  <th>Computation / Formula</th>
                  <th style="text-align:right;">Result / Check</th>
                </tr>
              </thead>
              <tbody id="lsCalcSteps"></tbody>
            </table>
          </div>

          <div class="ls-signoff">
            <div class="ls-field">
              <label for="lsComputedBy">Computed / Checked By</label>
              <input id="lsComputedBy" type="text" placeholder="Name / Student ID or License" />
            </div>
            <div class="ls-field">
              <label for="lsLmcNote">Last-Minute Changes (LMC)</label>
              <input id="lsLmcNote" type="text" placeholder="None / Fuel or baggage adjustment" />
            </div>
          </div>

          <div class="ls-notes" id="lsNotes"></div>

          <div class="ls-actions no-print">
            <button type="button" class="primary" id="lsPdfBtn">Export PDF / Print</button>
            <button type="button" id="lsCopyBtn">Copy Detailed Summary</button>
            <button type="button" id="lsTxtBtn">Export .TXT</button>
            <button type="button" id="lsCsvBtn">Export .CSV</button>
            <button type="button" id="lsCloseBtn">Close</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(wrap.firstElementChild);

    document.getElementById('lsPdfBtn').addEventListener('click', exportPdf);
    document.getElementById('lsCopyBtn').addEventListener('click', copySummary);
    document.getElementById('lsTxtBtn').addEventListener('click', exportTxt);
    document.getElementById('lsCsvBtn').addEventListener('click', exportCsv);
    document.getElementById('lsCloseBtn').addEventListener('click', close);
    document.getElementById('loadSheetModal').addEventListener('click', e => {
      if (e.target.id === 'loadSheetModal') close();
    });
    document.addEventListener('keydown', e => {
      const modal = document.getElementById('loadSheetModal');
      if (e.key === 'Escape' && modal && !modal.hidden) close();
    });
  }

  function isFleetVisible() {
    const fl = document.getElementById('fleet');
    return Boolean(fl && !fl.hidden);
  }

  function init({ getState } = {}) {
    injectStyles();
    injectModal();
    if (typeof getState === 'function') {
      stateGetter = getState;
    }
    if (initialized) return;
    initialized = true;

    document.addEventListener('click', e => {
      const btn = e.target.closest('#openLoadSheetBtn, #flOpenLoadSheetBtn, .ls-open-btn, [data-open-load-sheet]');
      if (!btn) return;
      e.preventDefault();
      const snapshot = typeof stateGetter === 'function' ? stateGetter() : null;
      if (snapshot && snapshot.ac && snapshot.loads) {
        open(snapshot.ac, snapshot.loads, snapshot.meta || {});
      } else if (isFleetVisible()) {
        openErrorState(
          'Fleet state unavailable',
          'Could not read the active airliner state from the Fleet module. No Cessna 150M fallback was used.'
        );
      } else if (
        typeof CessnaSim !== 'undefined' &&
        CessnaSim.state &&
        CessnaSim.state.ac &&
        CessnaSim.state.loads
      ) {
        const state = CessnaSim.state;
        open(state.ac, { ...state.loads }, {
          mode: 'cessna',
          rwyLen: state.rwy && state.rwy.len,
          rwyId: state.rwy && state.rwy.id
        });
      } else {
        openErrorState(
          'Cessna state unavailable',
          'Could not read the active Cessna load. No empty-aircraft fallback was used.'
        );
      }
    });
  }

  function openErrorState(title, message) {
    injectStyles();
    injectModal();
    lastState = null;
    lastTimestamp = new Date().toLocaleString();

    document.getElementById('lsKicker').textContent = 'LOAD SHEET ERROR';
    document.getElementById('lsMeta').textContent = `${title} | Generated: ${lastTimestamp}`;

    const stamp = document.getElementById('lsStamp');
    stamp.textContent = 'ERROR — NO DATA';
    stamp.className = 'ls-stamp ls-fail';

    document.getElementById('lsSummary').innerHTML = '';
    document.getElementById('lsRows').innerHTML = '';
    document.getElementById('lsFoot').innerHTML = '';
    document.getElementById('lsCalcSteps').innerHTML = '';
    document.getElementById('lsNotes').textContent = message;

    const modal = document.getElementById('loadSheetModal');
    if (modal) modal.hidden = false;
  }

  function buildFleetSnapshot(ac, loads = {}, meta = {}) {
    const oew = num(ac.oew);
    const oewArm = num(ac.oewArm);
    const mtow = num(ac.mtow);
    const mzfw = num(ac.mzfw);
    const lemac = num(ac.lemac);
    const mac = num(ac.mac);
    const zones = normalizeZones(ac.zones);

    const rwyLen = num(meta.rwyLen, 3698);
    const rwyId = meta.rwyId || '06/24';
    const ev = (typeof Fleet !== 'undefined' && typeof Fleet.evaluate === 'function')
      ? Fleet.evaluate(ac, loads, rwyLen)
      : null;

    const oewMoment = oew * oewArm;
    const rows = [
      {
        name: 'Operating Empty Weight (OEW)',
        weight: oew,
        arm: oewArm,
        moment: oewMoment,
        calcText: `${fmtNum(oew, 0)} * ${fmtNum(oewArm, 2)} = ${fmtNum(oewMoment, 0)}`
      }
    ];

    const zoneRows = ev && Array.isArray(ev.rows) ? ev.rows : [];
    const paxMass = (typeof Fleet !== 'undefined' && num(Fleet.PAX_KG, 84)) || 84;
    const fuelDensity = (typeof Fleet !== 'undefined' && num(Fleet.FUEL_KG_PER_L, 0.785)) || 0.785;

    let payloadWeight = 0;
    let payloadMoment = 0;
    let fuelKg = 0;

    for (const z of zones) {
      const er = zoneRows.find(q => q.id === z.id);
      const raw = num(loads[z.id], 0);
      const kg = er ? num(er.kg) : (z.kind === 'pax' ? raw * paxMass : raw);
      const arm = num(z.arm);
      const mom = er ? num(er.mom) : kg * arm;
      if (z.id === 'fuel' || z.kind === 'fuel') fuelKg += kg;
      payloadWeight += kg;
      payloadMoment += mom;
      rows.push({
        name: (z.name || ZONE_NAMES[z.id] || z.id) + (z.kind === 'pax' ? ` (${fmtNum(raw, 0)} pax)` : ''),
        weight: kg,
        arm,
        moment: mom,
        calcText: `${fmtNum(kg, 0)} * ${fmtNum(arm, 2)} = ${fmtNum(mom, 0)}`
      });
    }

    if (!fuelKg && num(loads.fuel, 0) > 0) {
      fuelKg = num(loads.fuel, 0);
    }

    const tow = ev ? num(ev.tow, oew + payloadWeight) : oew + payloadWeight;
    const zfw = ev ? num(ev.zfw, tow - fuelKg) : tow - fuelKg;
    const totalMom = ev ? num(ev.mom, oewMoment + payloadMoment) : oewMoment + payloadMoment;
    const cgPct = ev ? num(ev.cg, 0) : 0;
    const fwdPct = ev ? num(ev.fwd, Array.isArray(ac.fwd) ? ac.fwd[0] : ac.fwd) : 0;
    const aftPct = ev ? num(ev.aft, ac.aft) : 0;
    const cgArm = ev ? num(ev.cgArm, tow ? totalMom / tow : 0) : (tow ? totalMom / tow : 0);
    const overZones = ev && Array.isArray(ev.over) ? ev.over : [];
    const wOver = ev ? Boolean(ev.wOver) : (mtow > 0 && tow > mtow);
    const zOver = ev ? Boolean(ev.zOver) : (mzfw > 0 && zfw > mzfw);
    const cgOut = ev ? Boolean(ev.cgOut) : false;
    const tailSit = ev ? Boolean(ev.tailSit) : false;
    const sim = ev && ev.sim ? ev.sim : null;

    const isPass = !wOver && !zOver && !cgOut && !tailSit && overZones.length === 0 && (!sim || sim.code === 'ok');
    const isWarn = isPass && Boolean((ev && ev.cgNear) || (sim && rwyLen > 0 && sim.tofl / rwyLen >= 0.85));

    const reasons = [];
    if (wOver) reasons.push(`Over MTOW by ${fmtNum(tow - mtow, 0)} kg`);
    if (zOver) reasons.push(`Over MZFW by ${fmtNum(zfw - mzfw, 0)} kg`);
    if (tailSit) reasons.push('CG behind main gear (tail sit)');
    else if (cgOut) reasons.push(`CG ${fmtNum(cgPct, 1)}% MAC outside ${fmtNum(fwdPct, 1)}–${fmtNum(aftPct, 1)}%`);
    if (overZones.length) reasons.push(`Zone limits exceeded: ${overZones.join(', ')}`);
    if (sim && sim.code !== 'ok') reasons.push(`Takeoff: ${String(sim.code).toUpperCase()}`);

    const statusMessage = isPass
      ? `Within MTOW (${fmtNum(mtow - tow, 0)} kg margin), MZFW (${fmtNum(mzfw - zfw, 0)} kg margin), and CG limits.`
      : reasons.join(' | ');

    const fuelL = fuelDensity > 0 ? fuelKg / fuelDensity : 0;

    const steps = [
      {
        label: 'Payload Mass',
        expr: `Sum of cabin, cargo holds, and fuel = ${fmtNum(payloadWeight, 0)} kg`,
        result: `${fmtNum(payloadWeight, 0)} kg`
      },
      {
        label: 'Zero-Fuel Weight (ZFW)',
        expr: `OEW (${fmtNum(oew, 0)}) + Payload excl. Fuel vs. MZFW ${fmtNum(mzfw, 0)} kg`,
        result: `${fmtNum(zfw, 0)} kg (${zOver ? 'EXCEEDED' : 'OK'})`
      },
      {
        label: 'Take-Off Weight (TOW)',
        expr: `ZFW (${fmtNum(zfw, 0)}) + Fuel (${fmtNum(fuelKg, 0)}) vs. MTOW ${fmtNum(mtow, 0)} kg`,
        result: `${fmtNum(tow, 0)} kg (${wOver ? 'EXCEEDED' : 'OK'})`
      },
      {
        label: 'Total Moment',
        expr: `OEW Moment + Zone Moments (Datum: STA 0.0 nose)`,
        result: `${fmtNum(totalMom, 0)} kg·m`
      },
      {
        label: 'CG Arm & % MAC',
        expr: `CG Arm = ${fmtNum(cgArm, 2)} m; LEMAC ${fmtNum(lemac, 2)} m, MAC ${fmtNum(mac, 2)} m`,
        result: `${fmtNum(cgPct, 1)}% MAC`
      },
      {
        label: 'CG Envelope @ Weight',
        expr: `Limits ${fmtNum(fwdPct, 1)}% to ${fmtNum(aftPct, 1)}% MAC`,
        result: cgOut || tailSit ? 'OUT OF LIMITS' : 'IN ENVELOPE'
      },
      {
        label: 'Fuel Volume',
        expr: `${fmtNum(fuelKg, 0)} kg / ${fuelDensity} kg/L`,
        result: `${fmtNum(fuelL, 0)} L`
      },
      {
        label: `Takeoff Run (${rwyId})`,
        expr: sim ? `TOFL ${fmtNum(sim.tofl, 0)} m of ${fmtNum(rwyLen, 0)} m (VR ${Math.round(num(sim.sp && sim.sp.vr) * 1.94384)} kt)` : `Runway ${fmtNum(rwyLen, 0)} m`,
        result: sim && sim.code ? String(sim.code).toUpperCase() : 'READY'
      }
    ];

    return {
      mode: 'fleet',
      ac,
      loads: { ...loads },
      units: { w: 'kg', a: 'm', m: 'kg·m' },
      weightDec: 0,
      momentDec: 0,
      kicker: 'FLEET DISPATCH & MASS / BALANCE RECORD',
      datumLabel: 'Datum: STA 0.0 (Nose)',
      totalWeight: tow,
      mtow,
      cgDisplay: `${fmtNum(cgPct, 1)}% MAC`,
      envelopeDisplay: `${fmtNum(fwdPct, 1)} – ${fmtNum(aftPct, 1)}% MAC`,
      totalMoment: totalMom,
      footArmLabel: `CG ${fmtNum(cgArm, 2)} m`,
      footCalc: `${fmtNum(totalMom, 0)} / ${fmtNum(tow, 0)} -> ${fmtNum(cgPct, 1)}% MAC`,
      stampClass: isPass ? (isWarn ? 'ls-warn' : 'ls-pass') : 'ls-fail',
      stampText: isPass ? (isWarn ? 'CAUTION — NEAR LIMIT' : 'PASS — IN LIMITS') : 'EXCEEDED — OUT OF LIMITS',
      isWithinLimits: isPass,
      statusMessage,
      rows,
      steps,
      csvSummary: [
        ['Max Take-Off Weight (kg)', mtow.toFixed(1), 'EASA / Model Limit'],
        ['Max Zero-Fuel Weight (kg)', mzfw.toFixed(1), 'EASA / Model Limit'],
        ['Zero-Fuel Weight (kg)', zfw.toFixed(1), zOver ? 'EXCEEDED' : 'OK'],
        ['CG (% MAC)', cgPct.toFixed(2), `${fwdPct.toFixed(2)} to ${aftPct.toFixed(2)}`],
        ['CG Arm (m)', cgArm.toFixed(2), 'Moment / TOW'],
        ['Fuel Volume (L)', fuelL.toFixed(1), `${fuelKg.toFixed(1)} kg / ${fuelDensity}`],
        ['Status', isPass ? 'PASS' : 'EXCEEDED', statusMessage]
      ]
    };
  }

  function buildCessnaSnapshot(ac, loads = {}) {
    if (typeof Physics === 'undefined' || typeof Physics.compute !== 'function') {
      throw new Error('Physics module is unavailable for Cessna load sheet.');
    }

    const r = Physics.compute(ac, loads);
    const p = Physics.pitch(ac, r.cg, r.fwd);
    const overPlacards = Physics.placards(ac, loads);
    const isWithinLimits = !r.overweight && r.cgState === 'ok' && overPlacards.length === 0;

    const bew = num(ac.bew);
    const bewCg = num(ac.bewCg);
    const mtow = num(ac.mtow);
    const aftLimit = num(ac.aftLimit);
    const payloadWeight = r.items.reduce((sum, item) => sum + num(item.weight), 0);
    const payloadMoment = r.items.reduce((sum, item) => sum + num(item.moment), 0);
    const bewMoment = bew * bewCg;
    const fuelLbs = num(loads.fuel, 0);
    const fuelGal = fuelLbs / 6;

    const weightDelta = mtow - r.weight;
    const fwdMargin = r.cg - r.fwd;
    const aftMargin = aftLimit - r.cg;

    const reasons = [];
    if (r.overweight) reasons.push(`Over MTOW by ${fmtNum(r.weight - mtow, 1)} lbs`);
    if (r.cgState === 'fwd') reasons.push(`Forward of CG limit by ${fmtNum(Math.abs(fwdMargin), 2)} in`);
    if (r.cgState === 'aft') reasons.push(`Aft of CG limit by ${fmtNum(Math.abs(aftMargin), 2)} in`);
    if (overPlacards.length) reasons.push(`Placard exceeded: ${overPlacards.join(', ')}`);

    const statusMessage = isWithinLimits
      ? `All limits satisfied (${fmtNum(weightDelta, 1)} lbs remaining to MTOW; CG margins ${fwdMargin >= 0 ? '+' : ''}${fmtNum(fwdMargin, 2)} in FWD / ${aftMargin >= 0 ? '+' : ''}${fmtNum(aftMargin, 2)} in AFT).`
      : reasons.join(' | ');

    const rows = [
      {
        name: Math.abs(bew - 1125) > 1e-9 ? 'Basic Empty Weight (Hypothetical)' : 'Basic Empty Weight (BEW)',
        weight: bew,
        arm: bewCg,
        moment: bewMoment,
        calcText: `${fmtNum(bew, 1)} * ${fmtNum(bewCg, 2)} = ${fmtNum(bewMoment, 1)}`
      },
      ...r.items.map(item => ({
        name: ZONE_NAMES[item.id] || item.id,
        weight: num(item.weight),
        arm: num(ac.arms && ac.arms[item.id]),
        moment: num(item.moment),
        calcText: `${fmtNum(item.weight, 1)} * ${fmtNum(ac.arms && ac.arms[item.id], 2)} = ${fmtNum(item.moment, 1)}`
      }))
    ];

    const steps = [
      {
        label: 'Payload Weight',
        expr: r.items.map(i => `${fmtNum(i.weight, 1)} (${ZONE_NAMES[i.id] || i.id})`).join(' + ') || '0.0',
        result: `${fmtNum(payloadWeight, 1)} lbs`
      },
      {
        label: 'Total Takeoff Weight',
        expr: `BEW (${fmtNum(bew, 1)} lbs) + Payload (${fmtNum(payloadWeight, 1)} lbs) vs. MTOW ${fmtNum(mtow, 1)} lbs`,
        result: `${fmtNum(r.weight, 1)} lbs (${r.overweight ? `Over by ${fmtNum(r.weight - mtow, 1)}` : `${fmtNum(weightDelta, 1)} left`})`
      },
      {
        label: 'BEW & Payload Moments',
        expr: `BEW: ${fmtNum(bew, 1)} * ${fmtNum(bewCg, 2)} = ${fmtNum(bewMoment, 1)} lb-in; Payload = ${fmtNum(payloadMoment, 1)} lb-in`,
        result: `${fmtNum(bewMoment, 1)} / ${fmtNum(payloadMoment, 1)} lb-in`
      },
      {
        label: 'Total Moment',
        expr: `${fmtNum(bewMoment, 1)} + ${fmtNum(payloadMoment, 1)}`,
        result: `${fmtNum(r.moment, 1)} lb-in`
      },
      {
        label: 'Center of Gravity (CG)',
        expr: `Total Moment (${fmtNum(r.moment, 1)} lb-in) / Total Weight (${fmtNum(r.weight, 1)} lbs)`,
        result: `${fmtNum(r.cg, 2)} in`
      },
      {
        label: 'CG Envelope @ Weight',
        expr: `FWD ${fmtNum(r.fwd, 2)} in to AFT ${fmtNum(aftLimit, 2)} in (Margins: ${fwdMargin >= 0 ? '+' : ''}${fmtNum(fwdMargin, 2)} / ${aftMargin >= 0 ? '+' : ''}${fmtNum(aftMargin, 2)} in)`,
        result: r.cgState === 'ok' ? 'IN ENVELOPE' : 'OUT OF LIMITS'
      },
      {
        label: 'Fuel Equivalent',
        expr: `${fmtNum(fuelLbs, 1)} lbs / 6 lbs/gal`,
        result: `${fmtNum(fuelGal, 1)} US gal`
      },
      {
        label: 'Placard & Ground Pitch',
        expr: `${overPlacards.length ? `Placard exceedance: ${overPlacards.join(', ')}` : 'All station placards within limits'} | Pitch ${p.deg >= 0 ? '+' : ''}${num(p.deg).toFixed(1)} deg`,
        result: p.strike ? 'TAIL STRIKE' : isWithinLimits ? 'NOMINAL' : 'CHECK LIMITS'
      }
    ];

    return {
      mode: 'cessna',
      ac,
      loads: { ...loads },
      units: { w: 'lbs', a: 'in', m: 'lb-in' },
      weightDec: 1,
      momentDec: 1,
      kicker: 'DISPATCH & MASS / BALANCE RECORD — AMT 7A-07',
      datumLabel: 'Datum: STA 0.0 (Fwd Face of Firewall)',
      totalWeight: r.weight,
      mtow,
      cgDisplay: `${fmtNum(r.cg, 2)} in`,
      envelopeDisplay: `${fmtNum(r.fwd, 2)} – ${fmtNum(aftLimit, 2)} in`,
      totalMoment: r.moment,
      footArmLabel: `CG ${fmtNum(r.cg, 2)} in`,
      footCalc: `${fmtNum(r.moment, 1)} / ${fmtNum(r.weight, 1)} = ${fmtNum(r.cg, 2)} in`,
      stampClass: isWithinLimits ? 'ls-pass' : 'ls-fail',
      stampText: isWithinLimits ? 'PASS — IN LIMITS' : 'EXCEEDED — OUT OF LIMITS',
      isWithinLimits,
      statusMessage,
      rows,
      steps,
      csvSummary: [
        ['Max Gross Weight (MTOW)', mtow.toFixed(1), 'POH Limit'],
        ['Useful Load Remaining / Overrun', weightDelta.toFixed(1), `${mtow.toFixed(1)} - ${num(r.weight).toFixed(1)}`],
        ['Forward CG Limit @ Weight', num(r.fwd).toFixed(2), 'Interpolated FWD Envelope'],
        ['Aft CG Limit', aftLimit.toFixed(2), 'POH Aft Limit'],
        ['FWD CG Margin (in)', fwdMargin.toFixed(2), `${num(r.cg).toFixed(2)} - ${num(r.fwd).toFixed(2)}`],
        ['AFT CG Margin (in)', aftMargin.toFixed(2), `${aftLimit.toFixed(2)} - ${num(r.cg).toFixed(2)}`],
        ['Fuel Volume (US gal)', fuelGal.toFixed(1), `${fuelLbs.toFixed(1)} lbs / 6 lbs/gal`],
        ['Envelope Status', isWithinLimits ? 'PASS' : 'EXCEEDED', statusMessage]
      ]
    };
  }

  function open(ac, loads = {}, meta = {}) {
    injectStyles();
    injectModal();
    try {
      if (!ac) {
        openErrorState('Missing aircraft', 'No aircraft snapshot was passed to LoadSheet.open().');
        return;
      }

      const useFleet = isFleetMode(ac, meta);
      lastState = useFleet
        ? buildFleetSnapshot(ac, loads, meta)
        : buildCessnaSnapshot(ac, loads);
      lastTimestamp = new Date().toLocaleString();

      const s = lastState;
      const wDec = s.weightDec;
      const mDec = s.momentDec;

      document.getElementById('lsKicker').textContent = s.kicker;
      document.getElementById('lsMeta').textContent =
        `${s.ac.name || 'Aircraft'}${s.ac.airline ? ` (${s.ac.airline})` : s.ac.type ? ` (${s.ac.type})` : ''} | ${s.datumLabel} | Generated: ${lastTimestamp}`;

      document.getElementById('lsColW').textContent = `Weight (${s.units.w})`;
      document.getElementById('lsColA').textContent = `Arm (${s.units.a})`;
      document.getElementById('lsColM').textContent = `Moment (${s.units.m})`;

      const stamp = document.getElementById('lsStamp');
      stamp.textContent = s.stampText;
      stamp.className = `ls-stamp ${s.stampClass}`;

      document.getElementById('lsSummary').innerHTML = `
        <div class="ls-card"><span>Total / Takeoff Weight</span><strong>${fmtNum(s.totalWeight, wDec)} ${s.units.w}</strong></div>
        <div class="ls-card"><span>Max Gross Weight (MTOW)</span><strong>${fmtNum(s.mtow, wDec)} ${s.units.w}</strong></div>
        <div class="ls-card"><span>Calculated CG</span><strong>${s.cgDisplay}</strong></div>
        <div class="ls-card"><span>CG Envelope (at Wt)</span><strong>${s.envelopeDisplay}</strong></div>
      `;

      document.getElementById('lsRows').innerHTML = s.rows.map(row => `
        <tr>
          <td>${escapeHtml(row.name)}</td>
          <td class="num">${fmtNum(row.weight, wDec)}</td>
          <td class="num">${fmtNum(row.arm, 2)}</td>
          <td class="num">${fmtNum(row.moment, mDec)}</td>
          <td class="num formula-col">${escapeHtml(row.calcText)}</td>
        </tr>
      `).join('');

      document.getElementById('lsFoot').innerHTML = `
        <tr>
          <td>TOTAL</td>
          <td class="num">${fmtNum(s.totalWeight, wDec)} ${s.units.w}</td>
          <td class="num">${escapeHtml(s.footArmLabel)}</td>
          <td class="num">${fmtNum(s.totalMoment, mDec)}</td>
          <td class="num formula-col">${escapeHtml(s.footCalc)}</td>
        </tr>
      `;

      document.getElementById('lsCalcSteps').innerHTML = s.steps.map((step, idx) => `
        <tr>
          <td class="ls-step-num">${idx + 1}</td>
          <td class="ls-step-expr"><strong>${escapeHtml(step.label)}:</strong> ${escapeHtml(step.expr)}</td>
          <td class="ls-step-res">${escapeHtml(step.result)}</td>
        </tr>
      `).join('');

      document.getElementById('lsNotes').textContent =
        `Status Note: ${s.statusMessage}${s.mode === 'fleet' ? ' | Training estimate; not certified dispatch data.' : ' | Retain load sheet record per AMT 7A-07 practice.'}`;
    } catch (err) {
      console.error('LoadSheet render error:', err);
      openErrorState(
        (ac && ac.name) || 'Load Sheet Render Error',
        `Unable to build receipt accurately: ${err && err.message ? err.message : String(err)}`
      );
      return;
    }

    const modal = document.getElementById('loadSheetModal');
    if (modal) modal.hidden = false;
  }

  function close() {
    const modal = document.getElementById('loadSheetModal');
    if (modal) modal.hidden = true;
  }

  function exportPdf() {
    if (!lastState) return;
    const prevTitle = document.title;
    document.title = `load-sheet-${fileSlug(lastState.ac)}-${localDateStamp()}`;
    document.body.classList.add('ls-printing');

    let cleaned = false;
    const restore = () => {
      if (cleaned) return;
      cleaned = true;
      document.body.classList.remove('ls-printing');
      document.title = prevTitle;
      window.removeEventListener('afterprint', restore);
    };
    window.addEventListener('afterprint', restore);
    window.print();
    setTimeout(restore, 1000);
  }

  function buildPlainText() {
    const s = lastState;
    const computedBy = document.getElementById('lsComputedBy')?.value.trim() || '—';
    const lmcNote = document.getElementById('lsLmcNote')?.value.trim() || 'None';
    const wDec = s.weightDec;
    const mDec = s.momentDec;

    return [
      '============================================================',
      `AIRCRAFT LOAD SHEET — ${String(s.ac.name || 'AIRCRAFT').toUpperCase()}`,
      '============================================================',
      `${s.datumLabel} | Generated: ${lastTimestamp}`,
      `Result: ${s.stampText}`,
      `Summary: ${s.statusMessage}`,
      '',
      '--- STATION WEIGHT & MOMENT TABLE ---',
      ...s.rows.map(row =>
        `• ${row.name}: Weight = ${fmtNum(row.weight, wDec)} ${s.units.w} | Arm = ${fmtNum(row.arm, 2)} ${s.units.a} | Moment = ${fmtNum(row.moment, mDec)} ${s.units.m} [${row.calcText}]`
      ),
      '',
      '--- DETAILED STEP-BY-STEP CALCULATIONS ---',
      ...s.steps.map((step, idx) => `${idx + 1}. [${step.label}] ${step.expr} => ${step.result}`),
      '',
      '--- SIGN-OFF & DISPATCH RECORD ---',
      `Computed / Checked By: ${computedBy}`,
      `Last-Minute Changes (LMC): ${lmcNote}`,
      `Final Totals: Weight = ${fmtNum(s.totalWeight, wDec)} ${s.units.w} | Moment = ${fmtNum(s.totalMoment, mDec)} ${s.units.m} | CG = ${s.cgDisplay}`
    ].join('\n');
  }

  function buildCsv() {
    const s = lastState;
    const wDec = s.weightDec;
    const mDec = s.momentDec;
    const lines = [
      `Station / Item,Weight (${s.units.w}),Arm (${s.units.a}),Moment (${s.units.m}),Formula / Calculation`,
      ...s.rows.map(row =>
        [csvCell(row.name), num(row.weight).toFixed(wDec), num(row.arm).toFixed(2), num(row.moment).toFixed(mDec), csvCell(row.calcText)].join(',')
      ),
      [csvCell('TOTAL / CG'), num(s.totalWeight).toFixed(wDec), csvCell(s.footArmLabel), num(s.totalMoment).toFixed(mDec), csvCell(s.footCalc)].join(','),
      '',
      'Step,Computation / Formula,Result / Check',
      ...s.steps.map((step, idx) => [idx + 1, csvCell(`${step.label}: ${step.expr}`), csvCell(step.result)].join(',')),
      '',
      'Metric,Value,Formula / Reference',
      ...s.csvSummary.map(([k, v, ref]) => [csvCell(k), csvCell(v), csvCell(ref)].join(','))
    ];
    return lines.join('\n');
  }

  async function copySummary() {
    if (!lastState) return;
    const text = buildPlainText();
    try {
      await navigator.clipboard.writeText(text);
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    alert('Detailed load sheet summary copied to clipboard.');
  }

  function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportTxt() {
    if (!lastState) return;
    downloadFile(buildPlainText(), `load-sheet-${fileSlug(lastState.ac)}-${localDateStamp()}.txt`, 'text/plain;charset=utf-8');
  }

  function exportCsv() {
    if (!lastState) return;
    downloadFile(buildCsv(), `load-sheet-${fileSlug(lastState.ac)}-${localDateStamp()}.csv`, 'text/csv;charset=utf-8');
  }

  function csvCell(v) {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  function escapeHtml(v) {
    return String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  return { init, open, close, exportPdf, exportTxt, exportCsv };
})();