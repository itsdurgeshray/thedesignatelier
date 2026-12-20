/* The Design Atelier · life inside the walk's photographs.
   Drawn on a canvas over the portal, always in each scene's own coordinates, so everything travels
   with the camera through the doorways and is clipped by them. Things nearer the camera than the
   photograph (depth > 0) grow and slide faster as the camera flies in: that is the parallax.
   aisle  (scene 1): Kriti & Pulkit walking out of the pavilion, rose petals falling at every depth
   mandap (scene 2): Deepika & Ranveer on the divans either side of the havan's real fire */

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const noise = x => { const i = Math.floor(x), f = x - i, h = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }; return h(i) + (h(i + 1) - h(i)) * f * f * (3 - 2 * f); };

export function createFx(canvas, glowCanvas, mobile) {
  const ctx = canvas.getContext('2d');
  const gctx = glowCanvas.getContext('2d');          // light only: this canvas is screen-blended onto the photo
  const img = src => { const i = new Image(); i.decoding = 'async'; i.src = src; return i; };
  const vid = src => { const v = document.createElement('video'); Object.assign(v, { src, muted: true, loop: true, playsInline: true, preload: 'auto' }); v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); return v; };
  const PK = { im: img('media/portal/pk-walk.webp'), u: mobile ? .5 : .47, v: .795, h: .27 };
  // Ranveer and Deepika on the two near divans, facing each other across the fire; the divans' front
  // cushions are drawn back over their laps, where the photograph ends
  const SEAT = [{ im: img('media/portal/dr-ranveer.webp'), u: .257, v: .812, h: .205 }, { im: img('media/portal/dr-deepika.webp'), u: .742, v: .812, h: .205 }];
  const FRONT = img(`media/portal/mandap-front${mobile ? '-m' : ''}.webp`);
  const FIRE = { u: .503, base: .80, w: .072, vid: vid('media/fx/havan.mp4') };
  const ok = i => i.complete && i.naturalWidth;
  const live = v => v.readyState >= 2;
  let W = 1, H = 1, d = 1, t = 0, playing = false;
  const resize = () => { d = Math.min(devicePixelRatio, 1.5); W = canvas.clientWidth; H = canvas.clientHeight; [canvas, glowCanvas].forEach(c => { c.width = W * d; c.height = H * d; }); };
  resize(); addEventListener('resize', resize);
  const play = on => { if (on === playing) return; playing = on; on ? FIRE.vid.play().catch(() => {}) : FIRE.vid.pause(); };

  const rnd = (a, b) => a + Math.random() * (b - a);
  const petals = Array.from({ length: mobile ? 30 : 64 }, () => ({ u: rnd(0, 1), v: rnd(-.2, 1), z: rnd(.2, 1.2), sp: rnd(.03, .065), sw: rnd(.6, 1.6), ph: rnd(0, 6.28), rs: rnd(-2, 2), hue: Math.random() }));

  /* a scene rect (x, y, w, h in css px; rw = its width at rest). depth > 0: nearer than the photo */
  const at = (r, u, v, depth = 0) => {
    const s = r.w / r.rw, f = s > 1 ? 1 + (s - 1) * depth : 1;
    const bx = r.x + u * r.w, by = r.y + v * r.h;
    return { x: W / 2 + (bx - W / 2) * f, y: H / 2 + (by - H / 2) * f, k: r.w * f, s };
  };
  const clipTo = (r, c = ctx) => { if (r.clip) { c.beginPath(); c.rect(r.clip[0], r.clip[1], r.clip[2] - r.clip[0], r.clip[3] - r.clip[1]); c.clip(); } };
  const dim = r => (r.b < .99 ? `brightness(${r.b.toFixed(3)})` : 'none');

  /* a person cut from a photograph: a cast shadow from their own silhouette, then them */
  function person(P, x, y, w, h, shadow, r, a) {
    ctx.globalAlpha = a * shadow.a;
    ctx.filter = `brightness(0) blur(${Math.max(2, h * shadow.blur).toFixed(1)}px)`;
    ctx.save(); ctx.translate(x, y); ctx.transform(1, 0, shadow.skew, -shadow.len, 0, 0);
    ctx.drawImage(P.im, -w / 2, -h, w, h); ctx.restore();
    ctx.filter = dim(r); ctx.globalAlpha = a;
    ctx.drawImage(P.im, x - w / 2, y - h, w, h);
    ctx.filter = 'none'; ctx.globalAlpha = 1;
  }

  function aisle(r, Pw) {
    // Kriti & Pulkit stand on the runner, part of the photograph: they move with it, and fade as the camera nears the arch
    const near = r.w / r.rw;
    const show = smooth(.1, .2, Pw) * (1 - smooth(1.12, 1.45, near));
    if (show > 0 && ok(PK.im)) {
      const p = at(r, PK.u, PK.v, 0);
      const h = PK.h * r.h, w = h * PK.im.naturalWidth / PK.im.naturalHeight;
      ctx.save(); clipTo(r);
      // the low sun is behind them: their shadows reach towards the camera
      person(PK, p.x, p.y, w, h, { a: .2, blur: .012, len: .34, skew: .1 }, r, show * r.a);
      ctx.restore();
    }
    // petals, near and far
    const pa = smooth(.12, .2, Pw) * (1 - smooth(.6, .66, Pw));
    if (pa <= 0) return;
    ctx.save(); clipTo(r);
    petals.forEach(q => {
      q.v += q.sp * q.z * .016; q.ph += .016 * q.sw;
      if (q.v > 1.05) { q.v = -.08; q.u = rnd(0, 1); }
      const p = at(r, q.u + Math.sin(q.ph) * .02 * q.z, q.v, q.z * .8);
      if (p.x < -40 || p.x > W + 40 || p.y < -40 || p.y > H + 40) return;
      const size = r.h * .0075 * q.z * (p.k / r.w);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(q.ph * q.rs); ctx.scale(1, Math.abs(Math.cos(q.ph * 1.3)) * .7 + .3);
      ctx.globalAlpha = pa * r.a * (q.z > 1 ? .8 : .95) * Math.min(1, r.b);
      const g = ctx.createRadialGradient(-size * .3, -size * .2, 0, 0, 0, size);
      const c = q.hue > .55 ? [243, 201, 198] : q.hue > .2 ? [233, 167, 169] : [251, 233, 223];
      g.addColorStop(0, `rgb(${c.map(v => Math.min(255, v + 14)).join(',')})`); g.addColorStop(1, `rgb(${c.map(v => v - 22).join(',')})`);
      ctx.fillStyle = g;
      if (q.z > .95) ctx.filter = 'blur(1px)';
      ctx.beginPath(); ctx.ellipse(0, 0, size, size * .66, 0, 0, 6.283); ctx.fill();
      ctx.filter = 'none';
      ctx.restore();
    });
    ctx.restore();
  }

  function mandap(r, Pw) {
    const show = smooth(.48, .56, Pw);
    if (show <= 0) return;
    const a = show * r.a;
    ctx.save(); clipTo(r);
    // the havan: real flames on black, screened onto the painted fire, and their warm light
    const f = at(r, FIRE.u, FIRE.base, .05), fw = FIRE.w * r.w * (f.k / r.w), fh = fw * 1.5;
    const flick = .85 + .15 * noise(t * 6.1), lum = a * Math.min(1, r.b) * (1 - smooth(.76, .82, Pw));
    // first quiet the painted flames, so the real ones burn against shadow rather than over paint
    if (live(FIRE.vid) && lum > 0) {
      const core = ctx.createRadialGradient(f.x, f.y - fh * .3, 0, f.x, f.y - fh * .3, fh * .42);
      core.addColorStop(0, `rgba(48,20,8,${.72 * lum})`); core.addColorStop(.7, `rgba(48,20,8,${.35 * lum})`); core.addColorStop(1, 'rgba(48,20,8,0)');
      ctx.save(); ctx.translate(f.x, f.y - fh * .3); ctx.scale(.62, 1); ctx.translate(-f.x, -(f.y - fh * .3));
      ctx.fillStyle = core; ctx.fillRect(f.x - fh, f.y - fh, fh * 2, fh * 1.4); ctx.restore();
    }
    gctx.save(); clipTo(r, gctx);
    const glow = gctx.createRadialGradient(f.x, f.y - fh * .35, 0, f.x, f.y - fh * .35, fw * 4.5);
    glow.addColorStop(0, `rgba(255,140,60,${.3 * flick * lum})`); glow.addColorStop(.5, `rgba(255,110,40,${.08 * flick * lum})`); glow.addColorStop(1, 'rgba(0,0,0,0)');
    gctx.fillStyle = glow; gctx.fillRect(f.x - fw * 5, f.y - fw * 5, fw * 10, fw * 10);
    gctx.globalCompositeOperation = 'lighter';
    if (live(FIRE.vid)) { gctx.globalAlpha = lum; gctx.drawImage(FIRE.vid, f.x - fw / 2, f.y - fh * .97, fw, fh); }
    gctx.restore();
    // Ranveer and Deepika on the divans, part of the photograph like the fire they face
    const seat = a * (1 - smooth(1.12, 1.45, r.w / r.rw));
    if (seat > 0 && SEAT.every(q => ok(q.im)) && ok(FRONT)) {
      ctx.filter = dim(r); ctx.globalAlpha = seat;
      SEAT.forEach(q => { const p = at(r, q.u, q.v, 0), h = q.h * r.h, w = h * q.im.naturalWidth / q.im.naturalHeight; ctx.drawImage(q.im, p.x - w / 2, p.y - h, w, h); });
      ctx.drawImage(FRONT, r.x, r.y, r.w, r.h);
      ctx.filter = 'none'; ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  return (vis, Pw, dt) => {
    t += dt;
    [ctx, gctx].forEach(c => { c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; });
    const mandapOn = !!vis && Pw < 1 && vis.some(r => r.i === 2) && Pw > .44;
    play(mandapOn);
    if (!vis || Pw >= 1) return;
    vis.forEach(r => { if (r.i === 1) aisle(r, Pw); else if (r.i === 2) mandap(r, Pw); });
  };
}
