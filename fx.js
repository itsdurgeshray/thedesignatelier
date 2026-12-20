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
  // the aisle: Kriti & Pulkit walking towards us down its centre, Deepika & Ranveer a few steps behind
  const PK = { im: img('media/portal/pk-walk.webp'), u: .418, v: .885, h: .31, depth: 2.1 };
  const DRW = { im: img('media/portal/dr-walk.webp'), u: .582, v: .79, h: .222, depth: 1.6 };
  // the mandap waits for the next couple: a bride and a groom of light, seated on the divans either side of the fire
  // (a full-frame mask in the mandap's own coordinates; phones see only the centre, the fire)
  const SOULS = mobile ? null : img('media/portal/mandap-souls.webp');
  const FIRE = { u: .503, base: .80, w: .072, vid: vid('media/fx/havan.mp4') };
  const ok = i => i.complete && i.naturalWidth;
  /* the silhouette of a cut-out in shadow colour, for contact shadows that follow the feet and hem exactly */
  const shadeOf = im => { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = 'rgb(46,32,22)'; x.fillRect(0, 0, c.width, c.height); return c; };
  /* ground a figure: the floor darkens where it meets them, and the low sun behind throws a short soft shadow towards us */
  const ground = (q, x, y, w, h, a) => {
    if (!q.shade) q.shade = shadeOf(q.im);
    const foot = y - h * .012;                                              // the soles, just above the cut-out's soft lower edge
    ctx.save(); ctx.globalAlpha = a * .6; ctx.filter = `blur(${Math.max(1, h * .004).toFixed(1)}px)`;
    ctx.translate(x, foot); ctx.scale(1, -.028); ctx.drawImage(q.shade, -w / 2, -h, w, h); ctx.restore();
    ctx.save(); ctx.globalAlpha = a * .2; ctx.filter = `blur(${Math.max(2, h * .014).toFixed(1)}px)`;
    ctx.translate(x, foot); ctx.transform(1, 0, .1, -.13, 0, 0); ctx.drawImage(q.shade, -w / 2, -h, w, h); ctx.restore();
  };
  /* a silhouette filled with warm light, brightest at the heart, fading to a gold edge */
  const lightOf = im => {
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in';
    const g = x.createRadialGradient(c.width / 2, c.height * .42, 0, c.width / 2, c.height * .42, c.height * .7);
    g.addColorStop(0, 'rgba(255,236,196,1)'); g.addColorStop(.55, 'rgba(255,196,112,.9)'); g.addColorStop(1, 'rgba(236,150,64,.7)');
    x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); return c;
  };
  const live = v => v.readyState >= 2;
  let W = 1, H = 1, d = 1, t = 0, playing = false;
  const resize = () => { d = Math.min(devicePixelRatio, 1.5, Math.sqrt(3.2e6 / (innerWidth * innerHeight))); W = canvas.clientWidth; H = canvas.clientHeight; [canvas, glowCanvas].forEach(c => { c.width = W * d; c.height = H * d; }); };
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

  function aisle(r, Pw) {
    // both couples stand on the runner at a fixed place, nearer the camera than the arch. While the aisle is
    // seen through the gate they are simply part of the photograph. Once the camera walks the aisle, they obey
    // real perspective: the photograph is at distance 1, the couples at 1/DEPTH, so as the camera advances
    // they grow faster than everything behind them and spread away from the point it is walking towards,
    // until it passes between them.
    if (smooth(.1, .2, Pw) > 0) {
      const s = r.w / r.rw, walking = !r.clip && s > 1;
      const cx = r.x + .5 * r.w, cy = r.y + .569 * r.h;                   // the arch the camera walks towards
      const travel = walking ? 1 - 1 / s : 0;                             // how far the camera has come, in photo depths
      ctx.save(); clipTo(r); ctx.filter = dim(r);
      [DRW, PK].forEach(q => {
        if (!ok(q.im)) return;
        const near = 1 - travel * q.depth;                                // remaining distance to the couple
        if (near <= .08) return;
        const f = (1 / near) / s;                                         // their growth beyond the photograph's
        const px = r.x + q.u * r.w, py = r.y + q.v * r.h;
        const x = cx + (px - cx) * f, y = cy + (py - cy) * f;
        const h = q.h * r.h * f, w = h * q.im.naturalWidth / q.im.naturalHeight;
        const al = smooth(.1, .2, Pw) * r.a * smooth(.08, .3, near);
        ground(q, x, y, w, h, al); ctx.filter = dim(r);
        ctx.globalAlpha = al; ctx.drawImage(q.im, x - w / 2, y - h, w, h);
      });
      ctx.restore(); ctx.filter = 'none'; ctx.globalAlpha = 1;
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
    // the next couple, in light: seated where the bride and groom will sit, breathing softly
    const seat = a * (1 - smooth(1.12, 1.45, r.w / r.rw)) * Math.min(1, r.b);
    if (seat > 0 && SOULS && ok(SOULS)) {
      if (!SOULS.light) SOULS.light = lightOf(SOULS);
      gctx.save(); clipTo(r, gctx);
      const breathe = .82 + .18 * Math.sin(t * 1.3), bl = r.h * .006;
      gctx.globalAlpha = seat * .8 * breathe; gctx.filter = `blur(${(bl * 2.6).toFixed(1)}px)`; gctx.drawImage(SOULS.light, r.x, r.y, r.w, r.h);
      gctx.globalAlpha = seat * .95 * (breathe + .08 * Math.sin(t * 2.1)); gctx.filter = `blur(${(bl * .3).toFixed(1)}px)`; gctx.drawImage(SOULS.light, r.x, r.y, r.w, r.h);
      gctx.restore();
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
