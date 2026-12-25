/* Hero sky: aircraft cycle through the takeoff loop. Decorative; reuses the existing aircraft artwork. */
(() => {
  const sky = document.getElementById('sky');
  if (!sky || typeof AIRCRAFT === 'undefined' || typeof Fleet === 'undefined' || typeof FleetArt === 'undefined') return;
  const G = GROUND, planeWidth = 640, left = 80;
  const grad = (id, a, b) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  let dash = '';
  for (let x = -40; x < 2400; x += 120) dash += `<rect x="${x}" y="${G + 38}" width="64" height="4" fill="#fff" opacity=".7"/>`;
  sky.innerHTML =
    `<defs>${grad('hskin', '#FFFFFF', '#C9D4F5')}${grad('hglass', '#5B6FA8', '#101A4A')}</defs>` +
    `<g class="trail" fill="none" stroke-linecap="round"><path d="M1000 140 C 1400 120 1800 190 2300 90" stroke-opacity=".18" stroke-width="3"/><path d="M1100 175 C 1500 150 1900 225 2400 130" stroke-opacity=".1" stroke-width="2"/><path d="M1700 330 C 2000 310 2300 350 2600 300" stroke-opacity=".12" stroke-width="2"/></g>` +
    `<rect x="0" y="${G + 6}" width="2400" height="200" class="rw"/>` +
    dash +
    `<g class="fly"></g>`;

  const fly = sky.querySelector('.fly');
  const aircraft = [
    { id: 'c150', draw() {
      const ac = AIRCRAFT.c150, { s, X, Y } = View.map(ac), px = X(ac.gear);
      const svg = drawAircraft(ac, X, Y, s).replace(/url\(#skin\)/g, 'url(#hskin)').replace(/url\(#glass\)/g, 'url(#hglass)').replace(/#C8202B/gi, '#D9483B');
      return { svg: `<g transform="translate(${2 * px} 0) scale(-1 1)">${svg}</g>`, pivot: px };
    } },
    ...Object.values(Fleet.FLEET).map(ac => ({
      id: ac.id,
      draw() {
        const model = FleetArt.plane(ac, `hero-${ac.id}`);
        return {
          svg: `<g transform="translate(${left} ${G})">${model.svg}</g>`,
          pivot: left + model.pivot
        };
      }
    }))
  ];
  let index = 0;
  const show = () => {
    const model = aircraft[index].draw();
    fly.dataset.aircraft = aircraft[index].id;
    fly.innerHTML = `<g class="hero-aircraft">${model.svg}</g>`;
    const art = fly.firstElementChild, bounds = art.getBBox(), scale = planeWidth / bounds.width;
    const tx = left - bounds.x * scale, ty = G - (bounds.y + bounds.height) * scale;
    art.setAttribute('transform', `translate(${tx} ${ty}) scale(${scale})`);
    fly.style.transformOrigin = `${tx + model.pivot * scale}px ${G}px`;
  };
  const next = () => { index = (index + 1) % aircraft.length; show(); };
  show();

  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    if (getComputedStyle(fly).animationName === 'none') window.setInterval(next, 11000);
    else fly.addEventListener('animationiteration', next);
  }
})();

/* Panels slide in once as they enter the viewport. */
(() => {
  document.documentElement.classList.add('js');
  const els = document.querySelectorAll('.status, .panel');
  els.forEach(el => el.classList.add('reveal'));
  if (!('IntersectionObserver' in window)) return els.forEach(el => el.classList.add('in'));
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .05 });
  els.forEach(el => io.observe(el));
})();


/* Light / dark theme toggle. The saved choice (or the system setting) is applied before first paint by a tiny script in <head>. */
(() => {
  const btn = document.getElementById('themeBtn'), root = document.documentElement;
  if (!btn) return;
  const sync = () => {
    const dark = root.dataset.theme === 'dark';
    btn.setAttribute('aria-pressed', dark);
    btn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    btn.title = btn.getAttribute('aria-label');
  };
  btn.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch (e) {}
    sync();
  });
  sync();
})();