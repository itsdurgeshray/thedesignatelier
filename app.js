/* The Design Atelier · scroll drives the walk; details below it */
const root = document.documentElement;
const MOTION = root.classList.contains('motion');
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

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
  const scenes = [
    { src: 'media/portal/facade.webp', srcM: 'media/portal/facade-m.webp', hole: meta.facade },
    { src: 'media/portal/court.webp', srcM: 'media/portal/court-m.webp', hole: meta.court },
    { src: 'media/portal/mandap.webp', srcM: 'media/portal/mandap-m.webp', hole: meta.mandap },
    { src: 'media/portal/night.webp', srcM: 'media/portal/night-m.webp', hole: null }
  ];
  let got = 0, shown = 0; const need = scenes.length + 2;
  const tick = () => got++;
  const counter = setInterval(() => {
    const target = Math.round(got / need * 100);
    shown = Math.min(target, shown + Math.max(1, Math.round((target - shown) * .2)));
    count.textContent = shown; line.style.transform = `scaleX(${shown / 100})`;
  }, 40);
  document.fonts?.ready.then(tick);

  const { createPortal, TIMELINE } = await import('./portal.js');
  const { createWorld, SEG } = await import('./world.js');
  const tickWorld = createWorld({ mobile, meta });
  const walk = $('#film');
  const portal = createPortal($('#walk-canvas'), {
    scenes, mobile, onAsset: tick,
    doors: { src: 'media/portal/doors.webp', box: meta.doorsBox },
    sky: $('.walk-sky'), title: $('.walk-title')
  });
  addEventListener('resize', () => portal.resize());

  const lenis = new Lenis({ lerp: .075, wheelMultiplier: .85, smoothWheel: true, syncTouch: true, syncTouchLerp: .08, touchMultiplier: 1.25 });
  lenis.stop();
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href'); const t = id === '#top' ? 0 : $(id);
    if (t === null) return; e.preventDefault(); lenis.scrollTo(t, { duration: 2.4, easing: x => 1 - Math.pow(1 - x, 4) });
  }));

  const holds = $$('[data-hold]').map(el => ({ el, i: +el.dataset.hold }));
  const segTexts = $$('[data-seg]').map(el => ({ el, seg: el.dataset.seg }));
  const SEGTXT = { 'making-0': ['making', .14, .37], 'making-1': ['making', .41, .58], 'making-2': ['making', .6, .8], 'making-3': ['making', .83, 1.0], 'map': ['map', .42, .93] };
  const holdSegs = TIMELINE.filter(t => t.kind === 'hold');
  const topEl = $('.top'), contactEl = $('.gate-foot');
  const walkLen = () => walk.offsetHeight - innerHeight;
  const footGate = makeFootGate(meta);
  let P = 0, last = performance.now();

  function loop(t) {
    const dt = Math.min(.05, (t - last) / 1000); last = t;
    lenis.raf(t);
    const y = scrollY;
    const target = clamp((y - walk.offsetTop) / walkLen());
    P += (target - P) * (1 - Math.exp(-dt * 6));
    if (Math.abs(target - P) < 1e-5) P = target;
    const inWalk = y < walk.offsetTop + walk.offsetHeight;

    if (inWalk) {
      const Pw = clamp(P / SEG.walk[1]);
      const st = portal.frame(Pw, dt);
      tickWorld(P, dt);
      // words appear only while the camera rests in a scene, never during a passage
      holds.forEach(({ el, i }) => {
        const h = holdSegs[i];
        const fadeIn = i === 0 ? 1 : smooth(h.a - .005, h.a + .025, Pw);
        const fadeOut = i === 0 ? 1 - smooth(.035, .07, Pw) : (i === 3 ? 1 - smooth(SEG.walk[1] - .006, SEG.walk[1] + .004, P) : 1 - smooth(h.b - .03, h.b - .002, Pw));
        const v = fadeIn * fadeOut;
        el.style.opacity = v; el.style.visibility = v > .01 ? 'visible' : 'hidden';
        el.style.transform = `translate3d(0, ${(1 - v) * 18}px, 0)`;
      });
      segTexts.forEach(({ el, seg }) => {
        const [name, a, b] = SEGTXT[seg]; const [s0, s1] = SEG[name]; const q = clamp((P - s0) / (s1 - s0));
        const v = P < s0 ? 0 : smooth(a, a + .05, q) * (b > 1 ? 1 : 1 - smooth(b - .05, b, q));
        el.style.opacity = v; el.style.visibility = v > .01 ? 'visible' : 'hidden'; el.style.transform = `translate3d(0, ${(1 - v) * 18}px, 0)`;
      });
      const q = n => clamp((P - SEG[n][0]) / (SEG[n][1] - SEG[n][0]));
      const dark = P < SEG.walk[1] ? (st.k === 3 || (st.k === 2 && st.zooming && st.p > .7)) : P < SEG.making[1] ? q('making') < .07 : P < SEG.gallery[1] ? true : P < SEG.letter[1] ? (q('letter') < .2 || q('letter') > .9) : P < SEG.rise[1] ? (q('rise') < .1 || q('rise') > .7) : q('map') < .9;
      topEl.classList.toggle('on-night', dark);
    } else {
      topEl.classList.remove('on-night');
    }
    topEl.classList.toggle('on-image', inWalk);
    footGate(y);
    root.classList.toggle('scrolled', y > 40);
    requestAnimationFrame(loop);
  }
  portal.frame(0, 0);
  requestAnimationFrame(loop);

  await Promise.race([new Promise(r => { const k = setInterval(() => { if (got >= need) { clearInterval(k); r(); } }, 80); }), new Promise(r => setTimeout(r, 9000))]);
  await new Promise(r => setTimeout(r, 700));
  clearInterval(counter); count.textContent = 100; line.style.transform = 'scaleX(1)';
  await new Promise(r => setTimeout(r, 300));
  root.classList.add('ready');
  lenis.scrollTo(0, { immediate: true, force: true });
  setTimeout(() => { $('.loader')?.remove(); lenis.start(); }, 1100);

  window.__tda = { lenis, jump: q => lenis.scrollTo(walk.offsetTop + walkLen() * q, { immediate: true, force: true }) };
}

function makeFootGate(meta) {
  const foot = $('.gate-foot'), fac = $('.gf-facade'), inner = $('.gf-inner'), L = $('.gf-leaf.l'), R = $('.gf-leaf.r');
  const [x0, y0, x1, y1] = meta.doorsBox, [hx0, hy0, hx1, hy1] = meta.facade;
  const pct = v => (v * 100).toFixed(3) + '%';
  Object.assign(inner.style, { left: pct(hx0), top: pct(hy0), width: pct(hx1 - hx0), height: pct(hy1 - hy0) });
  const w = (x1 - x0) / 2;
  Object.assign(L.style, { left: pct(x0), top: pct(y0), width: pct(w), height: pct(y1 - y0) });
  Object.assign(R.style, { left: pct(x0 + w), top: pct(y0), width: pct(w), height: pct(y1 - y0) });
  fac.style.perspective = '900px';
  return () => {
    const r = foot.getBoundingClientRect();
    const a = clamp((innerHeight - r.top) / (innerHeight * .9));
    const ang = 82 * (1 - a * a * (3 - 2 * a));
    L.style.transform = `rotateY(${ang}deg)`; R.style.transform = `rotateY(${-ang}deg)`;
  };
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
  const step = () => { px += (x - px) * .12; py += (y - py) * .12; const r = (x - px) * .04; peek.style.transform = `translate(${px}px, ${py}px) translate(-50%,-50%) rotate(${r}deg) scale(${on ? 1 : .92})`; requestAnimationFrame(step); };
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
