/* The Design Atelier · scenes below the walk
   exhibition pan · sketch to reality · map zoom-out · the letter · the invitation */
import * as THREE from 'three';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => t * t * (3 - 2 * t);
const smooth = (a, b, v) => ease(clamp((v - a) / (b - a)));
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const progressOf = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / (el.offsetHeight - innerHeight)); };
const visible = el => { const r = el.getBoundingClientRect(); return r.bottom > -50 && r.top < innerHeight + 50; };

/* ---------- 1 · the exhibition: a camera pans along a lit gallery wall ---------- */
function exhibition() {
  const sec = $('.expo'), wall = $('#expoWall'), intro = $('.expo-intro');
  const exhibits = $$('.exhibit', wall);
  let x = 0, vx = 0, cur = -1;
  return () => {
    if (!visible(sec)) return;
    const p = progressOf(sec);
    const travel = wall.scrollWidth - innerWidth;
    const target = -travel * smooth(.04, .98, p);
    vx = target - x; x += vx * .14;
    const tilt = clamp(vx * -.012, -4, 4);
    wall.style.transform = `translate3d(${x}px,0,0) rotateY(${tilt}deg)`;
    intro.style.opacity = 1 - smooth(.02, .1, p);
    // the exhibit nearest the centre is lit, the others rest in shadow
    let best = 0, bd = 1e9;
    exhibits.forEach((ex, i) => {
      const r = ex.getBoundingClientRect(); const d = Math.abs(r.left + r.width / 2 - innerWidth / 2);
      if (d < bd) { bd = d; best = i; }
      const f = clamp(1 - d / (innerWidth * .7));
      ex.style.opacity = .45 + .55 * f;
      ex.style.transform = `translateZ(${f * 40}px)`;
    });
  };
}

/* ---------- 2 · the making: a pencil sketch becomes the real wedding ---------- */
function making(mobile) {
  const sec = $('.making'), canvas = $('#making-canvas'), steps = $$('.step');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const L = new THREE.TextureLoader();
  const tex = src => { const t = L.load(src); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return t; };
  const U = { tS: { value: tex('media/portal/sketch.webp') }, tP: { value: tex('media/portal/sketch-photo.webp') }, uP: { value: 0 }, uAsp: { value: 1.5 }, uFrame: { value: 1 }, uTime: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D tS, tP; uniform float uP, uAsp, uFrame, uTime;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++){ v += a * n(p); p *= 2.03; a *= .5; } return v; }
      void main(){
        vec2 uv = vUv;
        vec2 s = uAsp > uFrame ? vec2(uFrame / uAsp, 1.) : vec2(1., uAsp / uFrame);
        float zoom = 1. + uP * .07;
        vec2 iuv = .5 + (uv - .5) * s / zoom;
        vec3 paper = vec3(.953, .925, .875);
        vec3 sk = texture2D(tS, iuv).rgb, ph = texture2D(tP, iuv).rgb;
        float g = fbm(iuv * vec2(6., 4.));
        // Listen to Imagine: the pencil draws itself across the page
        float draw = smoothstep(uv.x * .8 + g * .35 - .05, uv.x * .8 + g * .35 + .05, uP * 2.6);
        vec3 c = mix(paper, sk, draw);
        // Imagine: a wash of watercolour sinks into the drawing
        float wash = smoothstep(.3, .5, uP) * .45;
        vec3 wc = mix(vec3(dot(ph, vec3(.33))), ph, .55);
        c = mix(c, c * mix(vec3(1.), wc * 1.25, wash), 1.);
        // Craft to Orchestrate: the real flowers bloom through the drawing, outward from the centre
        float grow = smoothstep(.5, .9, uP);
        float d = length((iuv - vec2(.5, .62)) * vec2(1.4, 1.)) + g * .55;
        float reveal = smoothstep(grow * 1.6 - .06, grow * 1.6 + .02, d);
        c = mix(ph, c, reveal);
        c += (h(uv * 900. + uTime) - .5) * .02;
        gl_FragColor = vec4(c, 1.);
      }`
  });
  const scene = new THREE.Scene(); scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const resize = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w) return; renderer.setSize(w, h, false); U.uFrame.value = w / h; };
  resize(); addEventListener('resize', resize);
  let p = 0, t = 0;
  return dt => {
    if (!visible(sec)) return;
    t += dt; U.uTime.value = t;
    const target = progressOf(sec);
    p += (target - p) * .12; U.uP.value = p;
    const si = Math.min(3, Math.floor(p * 4.2));
    steps.forEach((s, i) => s.classList.toggle('on', i === si));
    renderer.render(scene, cam);
  };
}

/* ---------- 3 · the map: a fast zoom out from Delhi to the world ---------- */
function map() {
  const sec = $('.map'), canvas = $('#map-canvas'), ctx = canvas.getContext('2d');
  const places = [
    // name, lon, lat, appears at, home, label side
    ['New Delhi', 77.21, 28.61, 0, 1, 'r'], ['Dehradun', 78.03, 30.32, .08, 0, 'tr'], ['Jaipur', 75.79, 26.91, .14, 0, 'l'], ['Udaipur', 73.71, 24.58, .2, 0, 'l'],
    ['Goa', 73.83, 15.49, .3, 0, 'l'], ['Dubai', 55.27, 25.2, .5, 0, 'tr'], ['Abu Dhabi', 54.37, 24.45, .55, 0, 'bl'], ['Phuket', 98.39, 7.88, .62, 0, 'r'], ['Hong Kong', 114.17, 22.32, .7, 0, 'r']
  ];
  let lands = null, india = null;
  fetch('vendor/countries-50m.json').then(r => r.json()).then(topo => {
    const fc = topojson.feature(topo, topo.objects.countries);
    const proj = ([lon, lat]) => [lon * Math.PI / 180, Math.log(Math.tan(Math.PI / 4 + Math.max(-85, Math.min(85, lat)) * Math.PI / 360))];
    lands = fc.features.map(f => {
      const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
      const rings = polys.flatMap(p => p.map(r => r.map(proj)));
      let x0 = 9, y0 = 9, x1 = -9, y1 = -9;
      rings.forEach(r => r.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }));
      return { id: f.id, rings, box: [x0, y0, x1, y1] };
    });
    india = lands.find(l => l.id === '356');
  });
  const P = ([lon, lat]) => [lon * Math.PI / 180, Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))];
  const resize = () => { const d = Math.min(devicePixelRatio, 2); canvas.width = canvas.clientWidth * d; canvas.height = canvas.clientHeight * d; };
  resize(); addEventListener('resize', resize);
  let p = 0, t = 0;
  return dt => {
    if (!visible(sec) || !lands) return;
    t += dt;
    p += (progressOf(sec) - p) * .1;
    const d = Math.min(devicePixelRatio, 2), W = canvas.width, H = canvas.height;
    // zoom: from the streets of Delhi to the whole sweep from the Gulf to Hong Kong, sped up in the middle
    const z = smooth(.04, .9, p);
    const scale = Math.exp(Math.log(W * 4.2) + (Math.log(W * (innerWidth > 760 ? .6 : .72)) - Math.log(W * 4.2)) * z);
    const [cx0, cy0] = P([77.21, 27.4]), [cx1, cy1] = P([85, 19]);
    const cx = cx0 + (cx1 - cx0) * ease(z), cy = cy0 + (cy1 - cy0) * ease(z);
    const ox = W * .5, oy = H * .4;
    const X = x => ox + (x - cx) * scale, Y = y => oy - (y - cy) * scale;
    ctx.clearRect(0, 0, W, H);
    // graticule
    ctx.strokeStyle = 'rgba(154,122,72,.12)'; ctx.lineWidth = d;
    for (let lon = -180; lon <= 180; lon += 10) { const x = X(lon * Math.PI / 180); if (x > -10 && x < W + 10) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); } }
    for (let lat = -80; lat <= 80; lat += 10) { const y = Y(P([0, lat])[1]); if (y > -10 && y < H + 10) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); } }
    // land
    const vx0 = cx - ox / scale, vx1 = cx + (W - ox) / scale, vy1 = cy + oy / scale, vy0 = cy - (H - oy) / scale;
    lands.forEach(l => {
      const b = l.box; if (b[2] < vx0 || b[0] > vx1 || b[3] < vy0 || b[1] > vy1) return;
      ctx.beginPath();
      l.rings.forEach(r => { r.forEach(([x, y], i) => i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))); ctx.closePath(); });
      ctx.fillStyle = l === india ? '#e8d3b5' : '#e3d8c6'; ctx.fill();
      ctx.strokeStyle = l === india ? 'rgba(154,122,72,.85)' : 'rgba(154,122,72,.4)'; ctx.lineWidth = (l === india ? 1.4 : .8) * d; ctx.stroke();
    });
    // routes and pins, each appearing as the zoom reaches it
    const [hx, hy] = P([77.21, 28.61]);
    places.forEach(([name, lon, lat, at, home, side]) => {
      const a = smooth(at, at + .08, z);
      if (a <= 0 && !home) return;
      const [px, py] = P([lon, lat]); const sx = X(px), sy = Y(py);
      if (!home) {
        const mx = (X(hx) + sx) / 2, my = (Y(hy) + sy) / 2 - Math.hypot(sx - X(hx), sy - Y(hy)) * .28;
        ctx.strokeStyle = `rgba(154,122,72,${.7 * a})`; ctx.lineWidth = 1.2 * d; ctx.setLineDash([4 * d, 5 * d]);
        ctx.beginPath(); ctx.moveTo(X(hx), Y(hy)); ctx.quadraticCurveTo(mx, my, X(hx) + (sx - X(hx)) * 1, Y(hy) + (sy - Y(hy)) * 1); ctx.stroke(); ctx.setLineDash([]);
      }
      const r = (home ? 6 : 4.2) * d, pulse = (t * .8 + at * 3) % 1;
      ctx.fillStyle = `rgba(154,122,72,${(1 - pulse) * .35 * (home ? 1 : a)})`; ctx.beginPath(); ctx.arc(sx, sy, r + pulse * 16 * d, 0, 7); ctx.fill();
      ctx.fillStyle = home ? '#1d1916' : `rgba(154,122,72,${a})`; ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.fill();
      const fs = (home ? 26 : 19) * d * (1 - z * .15);
      ctx.font = `${fs}px Machille, Georgia, serif`;
      const off = r + 9 * d, L = side.includes('l');
      const lx = sx + (L ? -off : off), ly = sy + (side.includes('t') ? -fs * .55 : side.includes('b') ? fs * .7 : 0);
      ctx.textAlign = L ? 'right' : 'left'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 5 * d; ctx.strokeStyle = 'rgba(242,235,223,.85)'; ctx.strokeText(name, lx, ly);
      ctx.fillStyle = `rgba(29,25,22,${home ? 1 : a})`; ctx.fillText(name, lx, ly);
    });
  };
}

/* ---------- 4 · the letter: the camera tilts from eye level down onto the table ---------- */
function letter() {
  const sec = $('.letter'), table = $('#table'), lines = $$('.hw');
  let p = 0;
  return () => {
    if (!visible(sec)) return;
    p += (progressOf(sec) - p) * .1;
    const tilt = 72 * (1 - smooth(.0, .55, p));
    const lift = 1 - smooth(.0, .55, p);
    const sc = 1.32 - .32 * smooth(0, .55, p);
    table.style.transform = `translate(-50%,-50%) translateY(${lift * 26}vh) rotateX(${tilt}deg) scale(${sc})`;
    lines.forEach((l, i) => l.classList.toggle('on', p > .55 + i * .075));
  };
}

/* ---------- 5 · the invitation rises and settles ---------- */
function invitation() {
  const card = $('.inv-face'), sec = $('.invite');
  let mx = 0, my = 0;
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; }, { passive: true });
  return () => {
    if (!visible(sec)) return;
    const r = sec.getBoundingClientRect();
    const a = clamp(1 - (r.top + 120) / innerHeight);
    card.style.transform = `translateY(${(1 - ease(a)) * 120}px) rotateX(${(1 - ease(a)) * 24 + my * -3}deg) rotateY(${mx * 4}deg)`;
    card.style.opacity = .3 + .7 * ease(a);
  };
}

export function createScenes({ mobile }) {
  const fns = [exhibition(), making(mobile), map(), letter(), invitation()];
  return dt => fns.forEach(f => f(dt));
}
