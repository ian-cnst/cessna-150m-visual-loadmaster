  /* Pointer-based drag and drop (mouse, touch, pen) with tap and keyboard fallback. */
  const Interaction = {
    init(api) {
      let drag = null, armed = null, suppress = false;
      const zoneAt = (x, y) => { const el = document.elementFromPoint(x, y); return el && el.closest('[data-zone]'); };
      const clearOver = () => document.querySelectorAll('.over').forEach(e => e.classList.remove('over'));
      const arm = i => {
        armed = i;
        document.querySelectorAll('[data-block]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.block === i)));
      };
      const finish = () => { if (drag && drag.ghost) drag.ghost.remove(); drag = null; clearOver(); };

      document.addEventListener('pointerdown', e => {
        suppress = false;
        if (e.button > 0) return;
        const block = e.target.closest('[data-block]'), zone = e.target.closest('.zone');
        if (!block && !zone && armed !== null) arm(null);
        if (block) drag = { block: +block.dataset.block, x: e.clientX, y: e.clientY, label: block.textContent };
        else if (zone && api.weight(zone.dataset.zone) > 0) drag = { from: zone.dataset.zone, x: e.clientX, y: e.clientY, label: api.transferLabel(zone.dataset.zone) };
      });
      document.addEventListener('pointermove', e => {
        if (!drag) return;
        if (!drag.ghost) {
          if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
          drag.ghost = Object.assign(document.createElement('div'), { className: 'ghost', textContent: drag.label });
          document.body.appendChild(drag.ghost);
        }
        drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
        clearOver(); const z = zoneAt(e.clientX, e.clientY); if (z) z.classList.add('over');
      });
      document.addEventListener('pointerup', e => {
        if (drag && drag.ghost) {
          suppress = true;
          const z = zoneAt(e.clientX, e.clientY);
          if (z) drag.from ? api.transfer(drag.from, z.dataset.zone) : api.addBlock(drag.block, z.dataset.zone);
        }
        finish();
      });
      document.addEventListener('pointercancel', finish);

      const choose = zoneId => { if (armed === null) api.focusZone(zoneId); else api.addBlock(armed, zoneId); };
      document.addEventListener('click', e => {
        if (suppress) { suppress = false; return; }
        const block = e.target.closest('[data-block]'), zone = e.target.closest('.zone');
        if (block) arm(armed === +block.dataset.block ? null : +block.dataset.block);
        else if (zone) choose(zone.dataset.zone);
        else if (armed !== null) arm(null);
      });
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape') { arm(null); finish(); }
        const zone = e.target.closest && e.target.closest('.zone');
        if (zone && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); choose(zone.dataset.zone); }
      });
      return { disarm: () => arm(null) };
    }
  };