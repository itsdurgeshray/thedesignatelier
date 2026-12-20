/* The Design Atelier · life inside the walk's photographs.
   Drawn on a canvas over the portal, always in each scene's own coordinates, so everything
   travels with the camera through the doorways and is clipped by them.
   aisle  (scene 1): the couple on the runner, rose petals falling at different depths
   mandap (scene 2): the havan fire, its glow and rising embers */

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const noise = (x) => { const i = Math.floor(x), f = x - i, h = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }; return h(i) + (h(i + 1) - h(i)) * f * f * (3 - 2 * f); };

/* where things sit, in normalised scene coordinates */
const COUPLE = { u: .6, v: .955, h: .5, depth: .5 };          // narrow screens see only the middle of the photo: see createFx          // feet on the runner, close to the camera
const FIRE = { u: .503, v: .78, w: .052, h: .085 };

export function createFx(canvas, mobile) {
  const ctx = canvas.getContext('2d');
  if (mobile) Object.assign(COUPLE, { u: .53, v: .95, h: .42 });
  const couple = new Image(); couple.decoding = 'async'; couple.src = 'media/portal/pk-walk.webp';
  let W = 1, H = 1, d = 1, t = 0;
  const resize = () => { d = Math.min(devicePixelRatio, 1.5); W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = W * d; canvas.height = H * d; };
  resize(); addEventListener('resize', resize);

  const rnd = (a, b) => a + Math.random() * (b - a);
  const petal = () => ({ u: rnd(0, 1), v: rnd(-.2, 1), z: rnd(.25, 1.25), sp: rnd(.035, .07), sw: rnd(.6, 1.6), ph: rnd(0, 6.28), rs: rnd(-2, 2), hue: Math.random() });
  const petals = Array.from({ length: mobile ? 34 : 70 }, petal);
  const embers = Array.from({ length: mobile ? 18 : 34 }, () => ({ u: rnd(-.5, .5), v: rnd(0, 1), sp: rnd(.25, .6), dr: rnd(-.3, .3), z: rnd(.6, 1.5), life: rnd(0, 1) }));

  /* a scene rect (x, y, w, h in css px, rw = its width at rest); depth > 0 pushes a point toward
     the camera, so it grows and slides faster than the photograph as the camera flies in */
  const at = (r, u, v, depth = 0) => {
    const s = r.w / r.rw, f = s > 1 ? 1 + (s - 1) * depth : 1;
    const bx = r.x + u * r.w, by = r.y + v * r.h;
    return { x: W / 2 + (bx - W / 2) * f, y: H / 2 + (by - H / 2) * f, k: r.w * f };
  };
  const clipTo = r => { if (r.clip) { ctx.beginPath(); ctx.rect(r.clip[0], r.clip[1], r.clip[2] - r.clip[0], r.clip[3] - r.clip[1]); ctx.clip(); } };

  function aisle(r, Pw) {
    const s = r.w / r.rw;
    // the couple: here only once the gate has opened, gone before the camera reaches the arch
    const show = smooth(.1, .2, Pw) * (1 - smooth(.47, .53, Pw));
    if (show > 0 && couple.complete && couple.naturalWidth) {
      const p = at(r, COUPLE.u, COUPLE.v, COUPLE.depth);
      const h = COUPLE.h * r.h * (p.k / r.w), w = h * couple.naturalWidth / couple.naturalHeight;
      const sway = Math.sin(t * 1.6) * h * .002;
      ctx.save(); clipTo(r);
      ctx.globalAlpha = show * r.a;
      if (r.b < .99) ctx.filter = `brightness(${r.b.toFixed(3)})`;
      // a soft contact shadow, then the two of them
      const g = ctx.createRadialGradient(p.x, p.y - h * .01, 0, p.x, p.y - h * .01, w * .55);
      g.addColorStop(0, 'rgba(70,48,30,.38)'); g.addColorStop(1, 'rgba(70,48,30,0)');
      ctx.fillStyle = g; ctx.save(); ctx.translate(p.x, p.y - h * .01); ctx.scale(1, .16); ctx.translate(-p.x, -(p.y - h * .01)); ctx.fillRect(p.x - w, p.y - h * .2, w * 2, h * .4); ctx.restore();
      ctx.drawImage(couple, p.x - w / 2, p.y - h + sway, w, h);
      ctx.restore();
    }
    // petals, near and far
    const pa = smooth(.12, .2, Pw) * (1 - smooth(.6, .66, Pw));
    if (pa <= 0) return;
    ctx.save(); clipTo(r);
    petals.forEach(q => {
      q.v += q.sp * q.z * .016 * (t ? 1 : 0); q.ph += .016 * q.sw;
      if (q.v > 1.05) { q.v = -.08; q.u = rnd(0, 1); }
      const u = q.u + Math.sin(q.ph) * .02 * q.z;
      const p = at(r, u, q.v, q.z * .8);
      const size = (r.h * .0085) * q.z * (p.k / r.w);
      if (p.x < -40 || p.x > W + 40 || p.y < -40 || p.y > H + 40) return;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(q.ph * q.rs); ctx.scale(1, Math.abs(Math.cos(q.ph * 1.3)) * .7 + .3);
      ctx.globalAlpha = pa * r.a * (q.z > 1.2 ? .75 : .95) * (r.b < .99 ? r.b : 1);
      ctx.fillStyle = q.hue > .55 ? '#f3c9c6' : q.hue > .2 ? '#e9a7a9' : '#fbe9df';
      if (q.z > 1.1) ctx.filter = 'blur(1px)';
      ctx.beginPath(); ctx.ellipse(0, 0, size, size * .66, 0, 0, 6.283); ctx.fill();
      ctx.filter = 'none';
      ctx.restore();
    });
    ctx.restore();
  }

  function mandap(r, Pw) {
    const show = smooth(.5, .58, Pw);
    if (show <= 0) return;
    const p = at(r, FIRE.u, FIRE.v, 0), sc = p.k / r.w;
    const fw = FIRE.w * r.w * sc, fh = FIRE.h * r.h * sc;
    ctx.save(); clipTo(r);
    ctx.globalCompositeOperation = 'lighter';
    const fl = .82 + .18 * noise(t * 7.3) + .08 * Math.sin(t * 23);
    const a = show * r.a * (r.b < .99 ? r.b : 1);
    // warm light breathing across the courtyard floor and the seats
    const glow = ctx.createRadialGradient(p.x, p.y - fh * .3, 0, p.x, p.y - fh * .3, fw * 6.5);
    glow.addColorStop(0, `rgba(255,150,60,${.32 * fl * a})`); glow.addColorStop(.4, `rgba(255,120,40,${.1 * fl * a})`); glow.addColorStop(1, 'rgba(255,110,30,0)');
    ctx.fillStyle = glow; ctx.fillRect(p.x - fw * 7, p.y - fw * 7, fw * 14, fw * 14);
    // tongues of flame
    for (let i = 0; i < 9; i++) {
      const o = (i / 8 - .5) * fw * .8, n = noise(t * (3 + i * .37) + i * 9.1);
      const hh = fh * (.55 + .6 * n) * (1 - Math.abs(o) / fw * .9);
      const lean = (noise(t * 1.7 + i) - .5) * fw * .35;
      const x = p.x + o, y = p.y;
      const g = ctx.createLinearGradient(x, y, x + lean, y - hh);
      g.addColorStop(0, `rgba(255,190,90,${.55 * a})`); g.addColorStop(.45, `rgba(255,120,30,${.42 * a})`); g.addColorStop(1, 'rgba(200,50,10,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x - fw * .12, y);
      ctx.quadraticCurveTo(x - fw * .1 + lean * .4, y - hh * .55, x + lean, y - hh);
      ctx.quadraticCurveTo(x + fw * .1 + lean * .4, y - hh * .55, x + fw * .12, y);
      ctx.closePath(); ctx.fill();
    }
    // embers rise, drift, and fade; the near ones slide faster as the camera moves
    embers.forEach(e => {
      e.life += .016 * e.sp; if (e.life > 1) { e.life = 0; e.u = rnd(-.5, .5); e.dr = rnd(-.3, .3); }
      const q = at(r, FIRE.u + (e.u * FIRE.w + e.dr * e.life * .05), FIRE.v - FIRE.h * (.3 + e.life * 3.2), e.z * .3);
      const al = Math.sin(e.life * Math.PI) * a * (.5 + .5 * noise(t * 9 + e.u * 40));
      ctx.fillStyle = `rgba(255,${150 + 60 * (1 - e.life) | 0},80,${al})`;
      ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(.6, 1.6 * sc * e.z), 0, 6.283); ctx.fill();
    });
    ctx.restore();
  }

  return (vis, Pw, dt) => {
    t += dt;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!vis || Pw >= 1) return;
    vis.forEach(r => { if (r.i === 1) aisle(r, Pw); else if (r.i === 2) mandap(r, Pw); });
  };
}
