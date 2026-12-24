/* State and event wiring. */
(() => {
  let key = 'c150', ac = AIRCRAFT[key], loads = load(0, 0, 0, 0, 0);
  const name = id => ZONES.find(z => z.id === id).name;
  let msgTimer;
  const say = s => {
    clearTimeout(msgTimer);
    msgTimer = null;
    $('msg').textContent = s;
  };
  const render = () => View.update(ac, loads);

  /* Single entry point for changing a zone: any non-negative weight is accepted; limits are flagged, not enforced. */
  function set(id, v) {
    v = Number.isFinite(v) ? v : 0;
    say('');
    loads[id] = Math.max(0, v); render();
  }
  function transfer(from, to, lbs = loads[from]) {
    if (from === to) return;
    if (from === 'fuel' || to === 'fuel') return say('Fuel cannot be exchanged with payload zones.');
    const n = Math.max(0, Math.min(lbs || 0, loads[from]));
    loads[from] -= n; loads[to] += n; render();
    say(n < lbs ? `Moved ${SimUI.Wl(n).main}. Limited by the weight available in ${name(from)}.` : `Moved ${SimUI.Wl(n).main} from ${name(from)} to${name(to)}.`);
  }
  const ui = Interaction.init({
    weight: id => loads[id],
    transferLabel: id => `Move ${SimUI.Wl(loads[id]).main}`, transfer, addBlock(i, id) { const [kind, label] = ac.blocks[i], lbs = View.blockWeight(i); if (!(lbs > 0)) return say('Type a weight in the box beside this block first, then drag or tap the block.'); if ((kind === 'fuel') !== (id === 'fuel')) return say(`${label} block cannot be loaded into ${name(id)}.`); set(id, loads[id] + lbs); }, focusZone(id) { say(`${name(id)} selected. Enter a weight in the Load Manifest.`); document.querySelector(`[data-input="${id}"]`).focus(); }
  });

  const SAMPLE = { bew: ac.bew, bewCg: ac.bewCg };

  $('tray').addEventListener('input', () => View.blockLabels(ac));
  document.addEventListener('input', e => { if (e.target.matches('input[type=number]') && !e.target.dataset.input && typeof fit === 'function') fit(e.target); });

  function select(k) {
    key = k; ac = AIRCRAFT[k]; Object.assign(ac, SAMPLE); loads = load(0, 0, 0, 0, 0);
    View.buildScene(ac); View.buildPanels(ac); ui.disarm(); say(''); render();
  }
  document.querySelector('.tests').addEventListener('click', e => {
    const t = e.target.dataset.test; if (!t) return;
    Object.assign(ac, SAMPLE);
    const isTest2 = t === '2';
    const isTest4 = t === 'fwd';
    if (isTest4) Object.assign(ac, ac.fwdEmpty);
    const TEST_KEYS = { 1: 'nominal', 2: 'fwd', 3: 'aft', over: 'over' };
    const preset = isTest2
      ? load(170, 0, 0, 0, 60)
      : (ac.tests[TEST_KEYS[t]] || ac.tests[t]);
    loads = t === 'reset' ? load(0, 0, 0, 0, 0) : { ...preset };
    say(t === 'reset'
      ? 'Payload and fuel cleared. Handbook empty weight restored.'
      : isTest4
        ? 'Test 4 uses a hypothetical basic empty weight of 1,150 lbs at 30.00 in. It is not Cessna 150M data. Reset restores the handbook values.'
        : `Loaded: ${e.target.textContent}`); render(); }); $('rows').addEventListener('input', e => { const id = e.target.dataset.input; if (id) set(id, SimUI.inLb(parseFloat(e.target.value))); }); $('rows').addEventListener('focusout', e => { const id = e.target.dataset.input; if (id) e.target.value = +SimUI.outLb(loads[id]).toFixed(1); }); $('rows').addEventListener('input', e => { const id = e.target.dataset.slider; if (id) set(id, +e.target.value); }); $('move').addEventListener('submit', e => { e.preventDefault(); transfer($('from').value, $('to').value, SimUI.inLb(+$('moveAmt').value)); }); /* Units switch: relabel and convert the typed boxes, then redraw. Loads are always held in pounds. */ const unitLabels = () => { const u = SimUI.wu(), word = SimUI.isMetric() ? 'kilograms' : 'pounds'; document.querySelectorAll('[data-bw]').forEach(i => { i.placeholder = u; i.setAttribute('aria-label', `${ac.blocks[+i.dataset.bw][1]} block weight in ${word}`); }); document.querySelectorAll('[data-input]').forEach(i => i.setAttribute('aria-label', `${name(i.dataset.input)} weight in ${word}`)); $('wLabel').textContent = `Weight (${u})`; $('moveUnit').textContent = u;
  };
  window.addEventListener('units-change', e => {
    const k = e.detail.to === 'metric' ? 0.45359237 : 1 / 0.45359237;
    document.querySelectorAll('[data-bw], #moveAmt').forEach(i => { const v = parseFloat(i.value); if (v > 0) i.value = +(v * k).toFixed(1); });
    unitLabels(); View.blockLabels(ac); render();
  });

  function initStatusToggle(selector, storageKey) {
    const sec = document.querySelector(selector);
    if (!sec || sec.querySelector('.status-toggle')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'status-toggle';
    btn.setAttribute('aria-expanded', 'true');
    btn.setAttribute('aria-label', 'Hide aircraft status banners');
    btn.innerHTML = '<span>Aircraft status</span><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 15 6-6 6 6"/></svg>';
    const mobile = window.matchMedia('(max-width: 700px)');
    let savedCollapsed = false;
    try { savedCollapsed = localStorage.getItem(storageKey) === '1'; } catch (e) {}

    const setCollapsed = (collapsed, persist = false) => {
      savedCollapsed = collapsed;
      const isCollapsed = mobile.matches && collapsed;
      sec.classList.toggle('is-collapsed', isCollapsed);
      btn.setAttribute('aria-expanded', String(!isCollapsed));
      btn.setAttribute('aria-label', isCollapsed ? 'Show aircraft status banners' : 'Hide aircraft status banners');
      if (persist) {
        try { localStorage.setItem(storageKey, collapsed ? '1' : '0'); } catch (e) {}
      }
    };

    setCollapsed(savedCollapsed);
    mobile.addEventListener('change', () => setCollapsed(savedCollapsed));
    btn.addEventListener('click', () => setCollapsed(!sec.classList.contains('is-collapsed'), true));
    sec.prepend(btn);
  }

  select(key);
  unitLabels();
  initStatusToggle('#bay .status', 'statusCollapsedC150');
})();