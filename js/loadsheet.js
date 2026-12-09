/* Standalone Printable / Exportable Load Sheet Receipt module. */
const LoadSheet = (() => {
  const ZONE_NAMES = {
    crew: 'Crew',
    pax: 'Passenger (PAX)',
    fwd: 'Forward Cargo',
    aft: 'Aft Cargo',
    fuel: 'Fuel'
  };

  let lastState = null;
  let lastTimestamp = '';
  let initialized = false;
  let stateGetter = null;

  const fmtNum = (n, d = 1) => {
    try {
      if (typeof fmt === 'function') return fmt(n, d);
    } catch (_) {}
    return Number(n || 0).toLocaleString(undefined, {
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

  function injectStyles() {
    if (document.getElementById('loadSheetStyle')) return;
    const style = document.createElement('style');
    style.id = 'loadSheetStyle';
    style.textContent = `
      .panel.analysis .checks-footer {
        display: flex; justify-content: flex-start; margin-top: 10px;
      }
      .panel.analysis .checks-footer .ls-open-btn,
      #openLoadSheetBtn.ls-open-btn {
        display: inline-flex; align-items: center; gap: 6px;
        padding: 7px 14px; border-radius: 7px;
        border: 1px solid #0f4c81;
        background-color: #0f4c81;
        background-image: none;
        color: #ffffff;
        font-family: inherit; font-weight: 600; font-size: 12.5px;
        line-height: 1.2; cursor: pointer; white-space: nowrap;
        -webkit-appearance: none; appearance: none;
      }
      .panel.analysis .checks-footer .ls-open-btn:hover,
      #openLoadSheetBtn.ls-open-btn:hover {
        background-color: #0b3961;
        border-color: #0b3961;
        color: #ffffff;
      }

      #loadSheetModal[hidden],
      .ls-backdrop[hidden] {
        display: none !important;
      }
      .ls-backdrop {
        position: fixed; top: 0; right: 0; bottom: 0; left: 0;
        width: 100vw; height: 100vh;
        background: rgba(15, 23, 42, 0.72);
        display: grid; place-items: center;
        padding: 20px; z-index: 9999; overflow: auto;
      }
      .ls-sheet {
        position: relative; width: 100%; max-width: 800px; max-height: 92vh; overflow: auto;
        background: #ffffff; color: #111827; border-radius: 12px; padding: 24px 28px;
        font-family: "IBM Plex Sans", system-ui, -apple-system, sans-serif;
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
              <p class="ls-kicker">DISPATCH &amp; MASS / BALANCE RECORD — AMT 7A-07</p>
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
                <th class="num">Weight (lbs)</th>
                <th class="num">Arm (in)</th>
                <th class="num">Moment (lb-in)</th>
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

  function init({ getState } = {}) {
    injectStyles();
    injectModal();
    if (typeof getState === 'function') {
      stateGetter = getState;
    }
    if (initialized) return;
    initialized = true;

    document.addEventListener('click', e => {
      const btn = e.target.closest('#openLoadSheetBtn, .ls-open-btn, [data-open-load-sheet]');
      if (!btn) return;
      e.preventDefault();
      const snapshot = typeof stateGetter === 'function' ? stateGetter() : null;
      if (snapshot && snapshot.ac && snapshot.loads) {
        open(snapshot.ac, snapshot.loads);
      } else if (typeof AIRCRAFT !== 'undefined' && typeof load === 'function') {
        open(AIRCRAFT.c150, load(0, 0, 0, 0, 0));
      }
    });
  }

  function buildSnapshot(ac, loads) {
    const r = Physics.compute(ac, loads);
    const p = Physics.pitch(ac, r.cg, r.fwd);
    const overPlacards = Physics.placards(ac, loads);
    const isWithinLimits = !r.overweight && r.cgState === 'ok' && overPlacards.length === 0;

    const payloadWeight = r.items.reduce((sum, item) => sum + item.weight, 0);
    const payloadMoment = r.items.reduce((sum, item) => sum + item.moment, 0);
    const bewMoment = ac.bew * ac.bewCg;
    const fuelGal = (loads.fuel || 0) / 6;

    const weightDelta = ac.mtow - r.weight;
    const fwdMargin = r.cg - r.fwd;
    const aftMargin = ac.aftLimit - r.cg;

    const reasons = [];
    if (r.overweight) reasons.push(`Over MTOW by ${fmtNum(r.weight - ac.mtow, 1)} lbs`);
    if (r.cgState === 'fwd') reasons.push(`Forward of CG limit by ${fmtNum(Math.abs(fwdMargin), 2)} in`);
    if (r.cgState === 'aft') reasons.push(`Aft of CG limit by ${fmtNum(Math.abs(aftMargin), 2)} in`);
    if (overPlacards.length) reasons.push(`Placard exceeded: ${overPlacards.join(', ')}`);

    const statusMessage = isWithinLimits
      ? `All limits satisfied (${fmtNum(weightDelta, 1)} lbs remaining to MTOW; CG margins ${fwdMargin >= 0 ? '+' : ''}${fmtNum(fwdMargin, 2)} in FWD / ${aftMargin >= 0 ? '+' : ''}${fmtNum(aftMargin, 2)} in AFT).`
      : reasons.join(' | ');

    const rows = [
      {
        name: Math.abs(ac.bew - 1125) > 1e-9 ? 'Basic Empty Weight (Hypothetical)' : 'Basic Empty Weight (BEW)',
        weight: ac.bew,
        arm: ac.bewCg,
        moment: bewMoment,
        calcText: `${fmtNum(ac.bew, 1)} * ${fmtNum(ac.bewCg, 2)} = ${fmtNum(bewMoment, 1)}`
      },
      ...r.items.map(item => ({
        name: ZONE_NAMES[item.id] || item.id,
        weight: item.weight,
        arm: ac.arms[item.id],
        moment: item.moment,
        calcText: `${fmtNum(item.weight, 1)} * ${fmtNum(ac.arms[item.id], 2)} = ${fmtNum(item.moment, 1)}`
      }))
    ];

    const steps = [
      {
        label: 'Payload Weight',
        expr: r.items.map(i => `${fmtNum(i.weight, 1)} (${ZONE_NAMES[i.id] || i.id})`).join(' + '),
        result: `${fmtNum(payloadWeight, 1)} lbs`
      },
      {
        label: 'Total Takeoff Weight',
        expr: `BEW (${fmtNum(ac.bew, 1)} lbs) + Payload (${fmtNum(payloadWeight, 1)} lbs) vs. MTOW ${fmtNum(ac.mtow, 1)} lbs`,
        result: `${fmtNum(r.weight, 1)} lbs (${r.overweight ? `Over by ${fmtNum(r.weight - ac.mtow, 1)}` : `${fmtNum(weightDelta, 1)} left`})`
      },
      {
        label: 'BEW & Payload Moments',
        expr: `BEW: ${fmtNum(ac.bew, 1)} * ${fmtNum(ac.bewCg, 2)} = ${fmtNum(bewMoment, 1)} lb-in; Payload = ${fmtNum(payloadMoment, 1)} lb-in`,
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
        expr: `FWD ${fmtNum(r.fwd, 2)} in to AFT ${fmtNum(ac.aftLimit, 2)} in (Margins: ${fwdMargin >= 0 ? '+' : ''}${fmtNum(fwdMargin, 2)} / ${aftMargin >= 0 ? '+' : ''}${fmtNum(aftMargin, 2)} in)`,
        result: r.cgState === 'ok' ? 'IN ENVELOPE' : 'OUT OF LIMITS'
      },
      {
        label: 'Fuel Equivalent',
        expr: `${fmtNum(loads.fuel || 0, 1)} lbs / 6 lbs/gal (Placard max: ${ac.placard ? `${fmtNum(ac.placard.fuel, 1)} lbs / ${fmtNum((ac.placard.fuel || 0) / 6, 1)} gal` : 'N/A'})`,
        result: `${fmtNum(fuelGal, 1)} US gal`
      },
      {
        label: 'Placard & Ground Pitch',
        expr: `${overPlacards.length ? `Placard exceedance: ${overPlacards.join(', ')}` : 'All station placards within limits'} | Pitch ${p.deg >= 0 ? '+' : ''}${p.deg.toFixed(1)} deg`,
        result: p.strike ? 'TAIL STRIKE' : isWithinLimits ? 'NOMINAL' : 'CHECK LIMITS'
      }
    ];

    return {
      ac,
      loads: { ...loads },
      r,
      p,
      payloadWeight,
      payloadMoment,
      bewMoment,
      fuelGal,
      weightDelta,
      fwdMargin,
      aftMargin,
      overPlacards,
      isWithinLimits,
      statusMessage,
      rows,
      steps
    };
  }

  function open(ac, loads) {
    injectStyles();
    injectModal();
    try {
      lastState = buildSnapshot(ac, loads);
      lastTimestamp = new Date().toLocaleString();

      const { ac: a, r, isWithinLimits, statusMessage, rows, steps } = lastState;

      document.getElementById('lsMeta').textContent =
        `${a.name} (${a.type}) | Datum: STA 0.0 (Fwd Face of Firewall) | Generated: ${lastTimestamp}`;

      const stamp = document.getElementById('lsStamp');
      stamp.textContent = isWithinLimits ? 'PASS — IN LIMITS' : 'EXCEEDED — OUT OF LIMITS';
      stamp.className = `ls-stamp ${isWithinLimits ? 'ls-pass' : 'ls-fail'}`;

      document.getElementById('lsSummary').innerHTML = `
        <div class="ls-card">
          <span>Total / Takeoff Weight</span>
          <strong>${fmtNum(r.weight, 1)} lbs</strong>
        </div>
        <div class="ls-card">
          <span>Max Gross Weight (MTOW)</span>
          <strong>${fmtNum(a.mtow, 1)} lbs</strong>
        </div>
        <div class="ls-card">
          <span>Calculated CG</span>
          <strong>${fmtNum(r.cg, 2)} in</strong>
        </div>
        <div class="ls-card">
          <span>CG Envelope (at Wt)</span>
          <strong>${fmtNum(r.fwd, 2)} – ${fmtNum(a.aftLimit, 2)} in</strong>
        </div>
      `;

      document.getElementById('lsRows').innerHTML = rows.map(row => `
        <tr>
          <td>${escapeHtml(row.name)}</td>
          <td class="num">${fmtNum(row.weight, 1)}</td>
          <td class="num">${fmtNum(row.arm, 2)}</td>
          <td class="num">${fmtNum(row.moment, 1)}</td>
          <td class="num formula-col">${escapeHtml(row.calcText)}</td>
        </tr>
      `).join('');

      document.getElementById('lsFoot').innerHTML = `
        <tr>
          <td>TOTAL</td>
          <td class="num">${fmtNum(r.weight, 1)} lbs</td>
          <td class="num">CG ${fmtNum(r.cg, 2)} in</td>
          <td class="num">${fmtNum(r.moment, 1)}</td>
          <td class="num formula-col">${fmtNum(r.moment, 1)} / ${fmtNum(r.weight, 1)} = ${fmtNum(r.cg, 2)} in</td>
        </tr>
      `;

      document.getElementById('lsCalcSteps').innerHTML = steps.map((step, idx) => `
        <tr>
          <td class="ls-step-num">${idx + 1}</td>
          <td class="ls-step-expr"><strong>${escapeHtml(step.label)}:</strong> ${escapeHtml(step.expr)}</td>
          <td class="ls-step-res">${escapeHtml(step.result)}</td>
        </tr>
      `).join('');

      document.getElementById('lsNotes').textContent =
        `Status Note: ${statusMessage} | Retain load sheet record per AMT 7A-07 practice.`;
    } catch (err) {
      console.error('LoadSheet render error:', err);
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
    const dateSlug = localDateStamp();
    document.title = `load-sheet-${dateSlug}`;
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
    const { ac, r, isWithinLimits, statusMessage, rows, steps } = lastState;
    const computedBy = document.getElementById('lsComputedBy')?.value.trim() || '—';
    const lmcNote = document.getElementById('lsLmcNote')?.value.trim() || 'None';

    return [
      '============================================================',
      'AIRCRAFT LOAD SHEET & MASS/BALANCE COMPUTATION (AMT 7A-07)',
      '============================================================',
      `Aircraft: ${ac.name} (${ac.type})`,
      'Datum: STA 0.0 (Forward Face of Firewall)',
      `Generated: ${lastTimestamp}`,
      `Result: ${isWithinLimits ? 'PASS — IN LIMITS' : 'EXCEEDED — OUT OF LIMITS'}`,
      `Summary: ${statusMessage}`,
      '',
      '--- STATION WEIGHT & MOMENT TABLE ---',
      ...rows.map(row =>
        `• ${row.name}: Weight = ${fmtNum(row.weight, 1)} lbs | Arm = ${fmtNum(row.arm, 2)} in | Moment = ${fmtNum(row.moment, 1)} lb-in [${row.calcText} lb-in]`
      ),
      '',
      '--- DETAILED STEP-BY-STEP CALCULATIONS ---',
      ...steps.map((s, idx) => `${idx + 1}. [${s.label}] ${s.expr} => ${s.result}`),
      '',
      '--- SIGN-OFF & DISPATCH RECORD ---',
      `Computed / Checked By: ${computedBy}`,
      `Last-Minute Changes (LMC): ${lmcNote}`,
      `Final Totals: Weight = ${fmtNum(r.weight, 1)} lbs | Moment = ${fmtNum(r.moment, 1)} lb-in | CG = ${fmtNum(r.cg, 2)} in`
    ].join('\n');
  }

  function buildCsv() {
    const { ac, r, payloadWeight, payloadMoment, fwdMargin, aftMargin, weightDelta, fuelGal, isWithinLimits, rows, steps } = lastState;
    const lines = [
      'Station / Item,Weight (lbs),Arm (in),Moment (lb-in),Formula / Calculation',
      ...rows.map(row =>
        [csvCell(row.name), row.weight.toFixed(1), row.arm.toFixed(2), row.moment.toFixed(1), csvCell(row.calcText)].join(',')
      ),
      [csvCell('PAYLOAD SUBTOTAL'), payloadWeight.toFixed(1), '', payloadMoment.toFixed(1), csvCell('Sum of Crew, PAX, Fwd/Aft Cargo, Fuel')].join(','),
      [csvCell('TOTAL / CG'), r.weight.toFixed(1), r.cg.toFixed(2), r.moment.toFixed(1), csvCell(`CG = ${r.moment.toFixed(1)} / ${r.weight.toFixed(1)}`)].join(','),
      '',
      'Step,Computation / Formula,Result / Check',
      ...steps.map((s, idx) => [idx + 1, csvCell(`${s.label}: ${s.expr}`), csvCell(s.result)].join(',')),
      '',
      'Metric,Value,Formula / Reference',
      [csvCell('Max Gross Weight (MTOW)'), ac.mtow.toFixed(1), csvCell('POH Limit')].join(','),
      [csvCell('Useful Load Remaining / Overrun'), weightDelta.toFixed(1), csvCell(`${ac.mtow.toFixed(1)} - ${r.weight.toFixed(1)}`)].join(','),
      [csvCell('Forward CG Limit @ Weight'), r.fwd.toFixed(2), csvCell('Interpolated FWD Envelope')].join(','),
      [csvCell('Aft CG Limit'), ac.aftLimit.toFixed(2), csvCell('POH Aft Limit')].join(','),
      [csvCell('FWD CG Margin (in)'), fwdMargin.toFixed(2), csvCell(`${r.cg.toFixed(2)} - ${r.fwd.toFixed(2)}`)].join(','),
      [csvCell('AFT CG Margin (in)'), aftMargin.toFixed(2), csvCell(`${ac.aftLimit.toFixed(2)} - ${r.cg.toFixed(2)}`)].join(','),
      [csvCell('Fuel Volume (US gal)'), fuelGal.toFixed(1), csvCell(`${(lastState.loads.fuel || 0).toFixed(1)} lbs / 6 lbs/gal`)].join(','),
      [csvCell('Envelope Status'), isWithinLimits ? 'PASS' : 'EXCEEDED', csvCell(lastState.statusMessage)].join(',')
    ];
    return lines.join('\n');
  }

  async function copySummary() {
    if (!lastState) return;
    await navigator.clipboard.writeText(buildPlainText());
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
    downloadFile(buildPlainText(), `load-sheet-${localDateStamp()}.txt`, 'text/plain;charset=utf-8');
  }

  function exportCsv() {
    if (!lastState) return;
    downloadFile(buildCsv(), `load-sheet-${localDateStamp()}.csv`, 'text/csv;charset=utf-8');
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