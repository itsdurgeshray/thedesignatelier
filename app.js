/* The Design Atelier · scroll drives the walk; details below it */
const root = document.documentElement;
const MOTION = root.classList.contains('motion');
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/* write a style only when it changes: no needless style recalculation, frame after frame */
const sty = (el, k, v) => { const c = el._s || (el._s = {}); if (c[k] !== v) { c[k] = v; el.style[k] = v; } };

setupForm();

if (!MOTION) {
  $('.loader')?.remove();
  root.classList.add('ready');
} else {
  start();
}

async function start() {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  scrollTo(0, 0);
  const count = $('#count'), line = $('.loader-line i');
  const meta = await fetch('media/portal/portal.json').then(r => r.json());
  const mobile = innerWidth < 761;
  // a tall phone shows only the middle third of each 16:9 scene, so phones with the memory for it get the full-size images
  const lite = mobile && ((navigator.deviceMemory || 4) < 4 || devicePixelRatio < 2);
  const scenes = [
    { src: 'media/portal/facade.webp', srcM: lite ? 'media/portal/facade-m.webp' : 'media/portal/facade.webp', hole: meta.facade },
    { src: 'media/portal/court.webp', srcM: lite ? 'media/portal/court-m.webp' : 'media/portal/court.webp', hole: meta.court },
    { src: 'media/portal/mandap.webp', srcM: lite ? 'media/portal/mandap-m.webp' : 'media/portal/mandap.webp', hole: meta.mandap },
    { src: 'media/portal/night.webp', srcM: lite ? 'media/portal/night-m.webp' : 'media/portal/night.webp', hole: null }
  ];
  let got = 0, shown = 0; const need = scenes.length + 2;
  const tick = () => got++;
  const counter = setInterval(() => {
    const target = Math.round(got / need * 100);
    shown = Math.min(target, shown + Math.max(1, Math.round((target - shown) * .2)));
    count.textContent = shown; sty(line, 'transform', `scaleX(${shown / 100})`);
  }, 40);
  // the letter's hand is fetched up front, while the loader shows, so it is ready long before the letter
  Promise.all([document.fonts?.ready, document.fonts?.load('40px "Ms Madi"'), document.fonts?.load('40px Machille')]).then(tick, tick);

  const { createPortal, TIMELINE } = await import('./portal.js');
  const { createWorld, SEG } = await import('./world.js');
  const { createFx } = await import('./fx.js');
  const drawFx = createFx($('#fx-canvas'), $('#glow-canvas'), mobile);
  const tickWorld = createWorld({ mobile, lite, meta });
  const walk = $('#film');
  const portal = createPortal($('#walk-canvas'), {
    scenes, mobile, onAsset: tick,
    doors: { src: 'media/portal/doors.webp', box: meta.doorsBox },
    sky: $('.walk-sky'), title: $('.walk-title')
  });
  addEventListener('resize', () => portal.resize());

  const lenis = new Lenis({ lerp: .075, wheelMultiplier: .85, smoothWheel: true, syncTouch: true, syncTouchLerp: .08, touchMultiplier: 1.25 });
  lenis.stop();
  // chapters inside the film are places on its timeline, not elements
  const CHAPTER = { '#making': () => SEG.making[0] + (SEG.making[1] - SEG.making[0]) * .2, '#weddings': () => SEG.gallery[0] + (SEG.gallery[1] - SEG.gallery[0]) * .42, '#destinations': () => SEG.map[0] + .002 };
  const sheet = $('#sheet'), menuBtn = $('.menu-btn');
  const setMenu = open => {
    menuBtn.setAttribute('aria-expanded', String(open)); menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    root.classList.toggle('menu-open', open);
    if (open) { sheet.hidden = false; requestAnimationFrame(() => sheet.classList.add('on')); lenis.stop(); sheet.querySelector('a').focus({ preventScroll: true }); }
    else { sheet.classList.remove('on'); setTimeout(() => { if (!sheet.classList.contains('on')) sheet.hidden = true; }, 500); if (!locked) lenis.start(); menuBtn.focus({ preventScroll: true }); }
  };
  menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
  addEventListener('keydown', e => { if (e.key === 'Escape' && sheet.classList.contains('on')) setMenu(false); });
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href');
    const t = id === '#top' ? 0 : CHAPTER[id] ? walkTop + walkLen() * CHAPTER[id]() : $(id);
    if (t === null) return; e.preventDefault();
    if (sheet.classList.contains('on')) setMenu(false);
    navigating = true; lenis.start(); lenis.scrollTo(t, { duration: 2.4, easing: x => 1 - Math.pow(1 - x, 4), onComplete: () => { navigating = false; } });
  }));

  const holds = $$('[data-hold]').map(el => ({ el, i: +el.dataset.hold }));
  const segTexts = $$('[data-seg]').map(el => ({ el, seg: el.dataset.seg }));
  const SEGTXT = { 'making-0': ['making', .14, .37], 'making-1': ['making', .41, .58], 'making-2': ['making', .6, .8], 'making-3': ['making', .83, 1.0], 'map': ['map', -.06, .93] };
  const holdSegs = TIMELINE.filter(t => t.kind === 'hold');
  const topEl = $('.top'), contactEl = $('.gate-foot');
  // the film's position is measured when the layout changes, never inside a frame (that would force a layout every frame)
  let walkTop = 0, walkH = 1, vh = innerHeight;
  const measure = () => { walkTop = walk.offsetTop; walkH = walk.offsetHeight; vh = innerHeight; };
  measure(); addEventListener('resize', measure); new ResizeObserver(measure).observe(document.body);
  const walkLen = () => walkH - vh;
  let P = 0, last = performance.now(), locked = false, navigating = false;

  function loop(t) {
    const dt = Math.min(.1, (t - last) / 1000); last = t;
    lenis.raf(t);
    const y = scrollY;
    const target = clamp((y - walkTop) / walkLen());
    P += (target - P) * (1 - Math.exp(-dt * 6));
    if (Math.abs(target - P) < 1e-5) P = target;
    const inWalk = y < walkTop + walkH;

    if (inWalk) {
      const Pw = clamp(P / SEG.walk[1]);
      const st = portal.frame(Pw, dt);
      drawFx(P < SEG.walk[1] + .002 ? st.vis : null, Pw, dt);
      const ws = tickWorld(P, dt, navigating);
      if (ws.lock && !locked) { locked = true; lenis.stop(); }
      if (ws.land !== null) { P = ws.land; lenis.scrollTo(walkTop + walkLen() * ws.land, { immediate: true, force: true }); locked = false; lenis.start(); }
      // words appear only while the camera rests in a scene, never during a passage
      holds.forEach(({ el, i }) => {
        const h = holdSegs[i];
        const fadeIn = i === 0 ? 1 : smooth(h.a - .005, h.a + .025, Pw);
        const fadeOut = i === 0 ? 1 - smooth(.035, .07, Pw) : (i === 3 ? 1 - smooth(SEG.walk[1] - .006, SEG.walk[1] + .004, P) : 1 - smooth(h.b - .03, h.b - .002, Pw));
        const v = fadeIn * fadeOut;
        sty(el, 'opacity', v); sty(el, 'visibility', v > .01 ? 'visible' : 'hidden');
        sty(el, 'transform', `translate3d(0, ${(1 - v) * 18}px, 0)`);
      });
      segTexts.forEach(({ el, seg }) => {
        const [name, a, b] = SEGTXT[seg]; const [s0, s1] = SEG[name]; const q = clamp((P - s0) / (s1 - s0));
        const v = P < s0 ? 0 : smooth(a, a + .05, q) * (b > 1 ? 1 : 1 - smooth(b - .05, b, q));
        sty(el, 'opacity', v); sty(el, 'visibility', v > .01 ? 'visible' : 'hidden'); sty(el, 'transform', `translate3d(0, ${(1 - v) * 18}px, 0)`);
      });
      const q = n => clamp((P - SEG[n][0]) / (SEG[n][1] - SEG[n][0]));
      const dark = P < SEG.walk[1] ? (st.k === 3 || (st.k === 2 && st.zooming && st.p > .7)) : P < SEG.making[1] ? q('making') < .07 : P < SEG.gallery[1] ? true : P < SEG.letter[1] ? (q('letter') < .2 || q('letter') > .9) : P < SEG.rise[1] ? (q('rise') < .1 || q('rise') > .7) : q('map') < .9;
      topEl.classList.toggle('on-night', dark);
    } else {
      topEl.classList.remove('on-night');
    }
    topEl.classList.toggle('on-image', inWalk);
    root.classList.toggle('scrolled', y > 40);
    requestAnimationFrame(loop);
  }
  portal.frame(0, 0);
  requestAnimationFrame(loop);

  await Promise.race([new Promise(r => { const k = setInterval(() => { if (got >= need) { clearInterval(k); r(); } }, 80); }), new Promise(r => setTimeout(r, 9000))]);
  await new Promise(r => setTimeout(r, 700));
  clearInterval(counter); count.textContent = 100; sty(line, 'transform', 'scaleX(1)');
  await new Promise(r => setTimeout(r, 300));
  root.classList.add('ready');
  lenis.scrollTo(0, { immediate: true, force: true });
  setTimeout(() => { $('.loader')?.remove(); lenis.start(); }, 1100);

  window.__tda = { lenis, jump: q => lenis.scrollTo(walk.offsetTop + walkLen() * q, { immediate: true, force: true }) };
}

function setupReveals() {
  $$('.sec-head, .statement > *, .celeb-side > *, .rows li, .names li, .press-list li, .contact-copy > *, .form, .places-note').forEach(el => el.setAttribute('data-up', ''));
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
  $$('[data-up]').forEach(el => io.observe(el));
}

function setupPeek() {
  if (!matchMedia('(hover:hover) and (pointer:fine)').matches) return;
  const peek = $('.peek'), img = peek.querySelector('img');
  let x = 0, y = 0, px = 0, py = 0, on = false;
  addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; }, { passive: true });
  $$('[data-reveal] li').forEach(li => {
    li.addEventListener('pointerenter', () => { img.src = li.dataset.img; peek.classList.add('on'); on = true; });
    li.addEventListener('pointerleave', () => { peek.classList.remove('on'); on = false; });
  });
  const step = () => { px += (x - px) * .12; py += (y - py) * .12; const r = (x - px) * .04; sty(peek, 'transform', `translate(${px}px, ${py}px) translate(-50%,-50%) rotate(${r}deg) scale(${on ? 1 : .92})`); requestAnimationFrame(step); };
  step();
}

function setupForm() {
  const form = $('#consult'), msg = $('#formMsg');
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone.replace('Calcutta', 'Kolkata');
  $('#tz').textContent = `Your time zone: ${tz.replace(/_/g, ' ')}. We'll schedule around it.`;
  form.addEventListener('submit', e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    if (!d.name.trim()) { msg.textContent = 'Please tell us your name.'; msg.className = 'form-msg err'; $('#f-name').focus(); return; }
    const text = [
      "Hello, I'd like a private consultation with The Design Atelier.",
      `Name: ${d.name.trim()}`,
      d.country && `Living in: ${d.country.trim()}`,
      d.season && `Wedding season: ${d.season}`,
      d.guests && `Guests: ${d.guests}`,
      `Please reach me by: ${d.via}`,
      d.contact && `At: ${d.contact.trim()}`,
      `My time zone: ${tz}`,
      d.note && `Notes: ${d.note.trim()}`
    ].filter(Boolean).join('\n');
    const win = window.open('https://wa.me/919311957998?text=' + encodeURIComponent(text), '_blank', 'noopener');
    msg.className = 'form-msg';
    msg.textContent = win
      ? 'Your note is ready in WhatsApp. Press send there and a planner will reply within a day.'
      : 'Your browser blocked the WhatsApp window. Please message +91 93119 57998 or write to thedesignsatelier@gmail.com.';
  });
}
