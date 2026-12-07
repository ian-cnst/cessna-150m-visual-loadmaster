/* State and event wiring. */
(() => {
  let key = 'c150', ac = AIRCRAFT[key], loads = load(0, 0, 0, 0, 0);
  const name = id => ZONES.find(z => z.id === id).name;
  let msgTimer;
  const say = (s, ms = 10000) => {
    clearTimeout(msgTimer);
    $('msg').textContent = s;
    if (s && ms > 0) msgTimer = setTimeout(() => { $('msg').textContent = ''; }, ms);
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
    say(n < lbs ? `Moved ${fmt(n)} lbs. Limited by the weight available in ${name(from)}.` : `Moved ${fmt(n)} lbs from ${name(from)} to ${name(to)}.`);
  }
  const ui = Interaction.init({
    weight: id => loads[id],
    transferLabel: id => `Move ${fmt(loads[id])} lbs`,
    transfer,
    addBlock(i, id) {
      const [kind, label] = ac.blocks[i], lbs = View.blockWeight(i);
      if (!(lbs > 0)) return say('Type a weight in the box beside this block first, then drag or tap the block.');
      if ((kind === 'fuel') !== (id === 'fuel')) return say(`${label} block cannot be loaded into ${name(id)}.`);
      set(id, loads[id] + lbs);
    },
    focusZone(id) { say(`${name(id)} selected. Enter a weight in the Load Manifest.`); document.querySelector(`[data-input="${id}"]`).focus(); }
  });

  const SAMPLE = { bew: ac.bew, bewCg: ac.bewCg };

  $('tray').addEventListener('input', () => View.blockLabels(ac));
  document.addEventListener('input', e => { if (e.target.matches('input[type=number]')) fit(e.target); });

  function select(k) {
    key = k; ac = AIRCRAFT[k]; Object.assign(ac, SAMPLE); loads = load(0, 0, 0, 0, 0);
    View.buildScene(ac); View.buildPanels(ac); ui.disarm(); say(''); render();
  }
  document.querySelector('.tests').addEventListener('click', e => {
    const t = e.target.dataset.test; if (!t) return;
    Object.assign(ac, SAMPLE);
    if (t === 'fwd') Object.assign(ac, ac.fwdEmpty);
    // preset buttons are numbered 1-3; accept either numbered or named keys in data.js
    const TEST_KEYS = { 1: 'nominal', 2: 'aft', 3: 'over' };
    const preset = ac.tests[t] || ac.tests[TEST_KEYS[t]];
    loads = t === 'reset' ? load(0, 0, 0, 0, 0) : { ...preset };
    say(t === 'reset' ? 'Payload and fuel cleared. Handbook empty weight restored.' : t === 'fwd'
      ? 'Test 4 uses a hypothetical basic empty weight of 1,150 lbs at 30.00 in. It is not Cessna 150M data. Reset restores the handbook values.'
      : `Loaded: ${e.target.textContent}`);
    render();
  });
  $('rows').addEventListener('input', e => { const id = e.target.dataset.input; if (id) set(id, parseFloat(e.target.value)); });
  $('rows').addEventListener('focusout', e => { const id = e.target.dataset.input; if (id) e.target.value = +loads[id].toFixed(1); });
  $('rows').addEventListener('click', e => {
    const b = e.target.closest('[data-step]'); if (!b) return;
    const id = b.closest('tr').dataset.zone, d = +b.dataset.step;
    const step = 10;
    set(id, d ? loads[id] + d * step : 0);
  });
  $('fuelRange').addEventListener('input', e => set('fuel', +e.target.value));
  $('fuelNum').addEventListener('input', e => set('fuel', parseFloat(e.target.value)));
  $('fuelNum').addEventListener('blur', e => { e.target.value = +loads.fuel.toFixed(1); });
  $('move').addEventListener('submit', e => { e.preventDefault(); transfer($('from').value, $('to').value, +$('moveAmt').value); });
  select(key);
})();