/* The Design Atelier · the world after the walk, one camera, one stage, one timeline.
   making  : the night washes back to paper; an ink drawing becomes the mandap, built and dressed
   gallery : the camera dollies back through an open arch of the palace loggia and walks the weddings hung there
   letter  : the last bay holds the founders' letter on an easel; the camera leans in to read it
   rise    : the camera whips up into the sky and climbs through the clouds, broadcast style
   map     : still climbing, the earth opens out from Udaipur to every destination */
import * as THREE from 'three';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => t * t * (3 - 2 * t);
const ease2 = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const smooth = (a, b, v) => ease(clamp((v - a) / (b - a)));
const lerp = (a, b, t) => a + (b - a) * t;
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
/* write a style only when it changes: no needless style recalculation, frame after frame */
const sty = (el, k, v) => { const c = el._s || (el._s = {}); if (c[k] !== v) { c[k] = v; el.style[k] = v; } };

/* lengths in viewport heights; the film's height in styles.css is their sum + 100vh */
const LEN = { walk: 972, making: 520, gallery: 820, letter: 300, rise: 60, map: 170 };
export const SEG = (() => { const tot = Object.values(LEN).reduce((a, b) => a + b); let a = 0; const s = {}; for (const k in LEN) { s[k] = [a / tot, (a + LEN[k]) / tot]; a += LEN[k]; } s.map[1] = 1.0001; return s; })();
const local = (P, [a, b]) => clamp((P - a) / (b - a));
const at = (seg, q) => SEG[seg][0] + (SEG[seg][1] - SEG[seg][0]) * q;

/* ---------------- making: paper, ink, structure, flowers ---------------- */
function createMaking(canvas, mobile, lite) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25, Math.sqrt(4e6 / (innerWidth * innerHeight * 1.69))));          // the canvas is 130% of the screen
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const L = new THREE.TextureLoader();
  const T = n => { const t = L.load(`media/portal/${n}${lite ? '-m' : ''}.webp`); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return t; };
  const U = {
    tNight: { value: T('night') }, tInk: { value: T('build-ink') }, tFrame: { value: T('build-frame') }, tHalf: { value: T('build-half') }, tDone: { value: T('build-done') },
    uFrame: { value: 1.6 }, uZoom: { value: 1 }, uWash: { value: 0 }, uInk: { value: 0 }, uDev: { value: 0 }, uInkOut: { value: 0 }, uHalf: { value: 0 }, uDone: { value: 0 }, uWarm: { value: 0 }, uTime: { value: 0 }
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `precision highp float; varying vec2 vUv;
      uniform sampler2D tNight, tInk, tFrame, tHalf, tDone;
      uniform float uFrame, uZoom, uWash, uInk, uDev, uInkOut, uHalf, uDone, uWarm, uTime;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 4; i++){ v += a * n(p); p *= 2.03; a *= .5; } return v; }
      void main(){
        float asp = 16. / 9.;
        vec2 s = asp > uFrame ? vec2(uFrame / asp, 1.) : vec2(1., asp / uFrame);
        vec2 uvN = .5 + (vUv - .5) * s / 1.03;
        vec2 uv = vec2(.5, .48) + (vUv - vec2(.5, .48)) * s / uZoom;
        vec3 night = texture2D(tNight, uvN).rgb;
        float g = fbm(uv * vec2(6., 3.4));
        float dc = length((uv - vec2(.5, .5)) * vec2(1.78, 1.));
        // 1. the night washes back to a sheet of paper, from the mandap outward
        float rag = fbm(uv * vec2(38., 22.)) * .07;
        float wash = 1. - smoothstep(uWash * 1.5 - .035, uWash * 1.5, dc * .9 + g * .3 + rag);
        vec3 paper = vec3(.955, .93, .88) * (1. - .05 * fbm(uv * vec2(90., 50.))) * (1. - .08 * dc);
        vec3 c = mix(night, paper, wash);
        c *= 1. - .22 * smoothstep(.0, .5, wash) * smoothstep(1., .5, wash) * vec3(.6, .8, 1.);
        // 2. the drawing: ink finds the mandap first, then the courtyard around it
        float ink = smoothstep(.22, .85, texture2D(tInk, uv).r) * .82;
        float order = dc * .8 + g * .28 + h(floor(uv * 160.)) * .03;
        float drawn = 1. - smoothstep(uInk * 1.2 - .05, uInk * 1.2, order);
        // 3. the structure rises out of the drawing, from the ground up
        float dev = 1. - smoothstep(uDev * 1.3 - .16, uDev * 1.3, (1. - uv.y) * .2 + uv.y * .7 + g * .35);
        vec3 photo = texture2D(tFrame, uv).rgb;
        // 4. flowers and fabric arrive piece by piece; unchanged stone stays still
        photo = mix(photo, texture2D(tHalf, uv).rgb, smoothstep(g * .8 + .02, g * .8 + .16, uHalf * 1.05));
        photo = mix(photo, texture2D(tDone, uv).rgb, smoothstep(g * .8 + .02, g * .8 + .16, uDone * 1.05));
        c = mix(c, photo, dev);
        float a = ink * drawn * (1. - uInkOut * .92) * (.85 + .15 * (1. - dev));
        c *= mix(vec3(1.), vec3(.42, .33, .24), a);
        c *= mix(vec3(1.), vec3(1.045, 1., .93), uWarm);
        c += (h(vUv * 900. + uTime) - .5) * .016;
        gl_FragColor = vec4(c, 1.);
      }`
  });
  const scene = new THREE.Scene(); scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const resize = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w) return; renderer.setSize(w, h, false); U.uFrame.value = w / h; };
  resize(); addEventListener('resize', resize);
  let t = 0;
  return (m, dt) => {
    t += dt; U.uTime.value = t;
    U.uWash.value = smooth(.0, .13, m);
    U.uInk.value = smooth(.03, .32, m);
    U.uDev.value = smooth(.38, .54, m);
    U.uInkOut.value = smooth(.5, .62, m);
    U.uHalf.value = smooth(.58, .69, m);
    U.uDone.value = smooth(.68, .8, m);
    U.uWarm.value = smooth(.8, .96, m);
    U.uZoom.value = 1 + .07 * ease(m);
    renderer.render(scene, cam);
  };
}

/* ---------------- the gallery: an arcade of the palace ---------------- */
const EXHIBITS = [
  { bay: 'bay', img: 'media/pk-closeup.webp', no: 'No. 01', name: 'Kriti Kharbanda & Pulkit Samrat', line: 'ITC Grand Bharat, March 2024. A mandap with a roof of glass.' },
  { bay: 'bay-wide', img: 'media/dr-konkani.webp', no: 'No. 02', name: 'Deepika Padukone & Ranveer Singh', line: 'The Konkani ceremony, Lake Como, November 2018.' },
  { bay: 'bay', img: 'media/s3-a.webp', no: 'No. 03', name: 'Crimson & gold, after dark', line: 'A domed mandap lit like a jewel box.' },
  { bay: 'bay-wide', img: 'media/hero-mandap.webp', no: 'No. 04', name: 'The pergola of petals', line: 'A garden ceremony beneath crystal.' },
  { bay: 'bay', img: 'media/rajasthan.webp', no: 'No. 05', name: 'Under the pink arches', line: 'A palace in Rajasthan, dressed in roses.' },
  { bay: 'bay-wide', img: 'media/sangeet.webp', no: 'No. 06', name: 'The sangeet', line: 'Light, music and the families on stage.' },
  { bay: 'bay', img: 'media/s2-a.webp', no: 'No. 07', name: 'An ivory afternoon', line: 'A palette kept almost entirely to white.' }
];
const LEAD = 2;                                   // blank bays before the open arch
const OPEN = LEAD, FIRST = LEAD + 1, LETTER = FIRST + EXHIBITS.length;
function createGallery(meta, mobile, lite) {
  const strip = $('#galStrip');
  const sfx = mobile ? '-m' : '';
  const ratio = meta.baySize[0] / meta.baySize[1];
  const bays = [...Array(LEAD).fill({ bay: 'bay-plain', blank: true }), { bay: 'bay-open', blank: true }, ...EXHIBITS, { bay: 'bay-letter', blank: true }, { bay: 'bay-night', blank: true }, { bay: 'bay-night', blank: true }];
  bays.forEach(ex => {
    const el = document.createElement('div'); el.className = 'bay'; el.style.aspectRatio = String(ratio);
    const hb = meta[ex.bay];
    const box = hb && { left: hb[0] * 100 - .8 + '%', top: hb[1] * 100 - .6 + '%', width: (hb[2] - hb[0]) * 100 + 1.6 + '%', height: (hb[3] - hb[1]) * 100 + 1.2 + '%' };
    if (ex.img) { const im = document.createElement('img'); im.className = 'pic'; im.dataset.src = ex.img; im.alt = ''; im.decoding = 'async'; Object.assign(im.style, box); el.append(im); }
    if (ex.velvet) { const v = document.createElement('div'); v.className = 'velvet'; Object.assign(v.style, box); const b = document.createElement('b'); b.textContent = ex.velvet[0]; v.append(b); ex.velvet.slice(1).forEach(t => { const sp = document.createElement('span'); sp.textContent = t; v.append(sp); }); el.append(v); }
    const wall = document.createElement('img'); wall.className = 'wall'; wall.dataset.src = `media/portal/${ex.bay}${lite || /plain|night/.test(ex.bay) ? '-m' : ''}.webp`;   wall.alt = ''; wall.decoding = 'async'; el.append(wall);   // the walls the camera studies are full size
    strip.append(el);
  });
  // the arcade's images are fetched only once the hero has what it needs
  // the walls the camera lingers on (the open arch, the letter) are fetched first
  const load = () => $$('img[data-src]', strip).sort((a, b) => (/open|letter/.test(b.dataset.src) ? 1 : 0) - (/open|letter/.test(a.dataset.src) ? 1 : 0)).forEach(i => { i.src = i.dataset.src; i.removeAttribute('data-src'); });
  return { strip, ratio, load };
}

/* ---------------- the earth: broadcast climb and the map ---------------- */
const PLACES = [
  ['New Delhi', 77.21, 28.61, 0, 'r', 'The atelier'], ['Dehradun', 78.03, 30.32, .12, 't'], ['Jaipur', 75.79, 26.91, .18, 'l'], ['Udaipur', 73.71, 24.58, 0, 'b'],
  ['Goa', 73.83, 15.49, .3, 'l'], ['Dubai', 55.27, 25.2, .46, 't'], ['Abu Dhabi', 54.37, 24.45, .5, 'b'], ['Phuket', 98.39, 7.88, .58, 'r'], ['Hong Kong', 114.17, 22.32, .66, 'r']
];
const HOME = [77.21, 28.61], RISE = [73.683, 24.576];   // the palace we climb from sits on Lake Pichola
function createEarth(canvas, mobile) {
  const ctx = canvas.getContext('2d');
  const img = src => { const i = new Image(); i.decoding = 'async'; i.src = src; return i; };
  const sat = img(`media/portal/sat-palace${mobile ? '-m' : ''}.webp`), cloud = img(`media/portal/clouds${mobile ? '-m' : ''}.webp`);
  let layers = [];
  fetch('media/earth/earth.json').then(r => r.json()).then(m => { layers = ['far', 'mid', 'near', 'lake'].filter(k => m[k]).map(k => ({ im: img(`media/earth/${k}.webp`), box: m[k] })); });
  const dpr = () => Math.min(devicePixelRatio, 1.5, Math.sqrt(3.2e6 / (innerWidth * innerHeight)));
  const resize = () => { const d = dpr(); canvas.width = canvas.clientWidth * d; canvas.height = canvas.clientHeight * d; };
  resize(); addEventListener('resize', resize);
  const CX = .92;                                      // E–W squeeze of the plate carrée at these latitudes
  const FOOT = .016;                                   // the palace photograph spans this many degrees
  const CLOUDS = [[-3.9, .3, 2.1], [-3.2, -.25, .9], [-2.5, .15, 4.0], [-1.8, -.2, 5.6], [-1.1, .1, 1.3], [-.4, -.1, 3.1], [.3, .2, .4], [1.0, -.15, 2.6], [1.6, .1, 4.8]]; // log altitude, drift, rotation
  let t = 0, soft = null;
  const feather = im => { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'destination-in'; const g = x.createRadialGradient(c.width / 2, c.height / 2, c.height * .42, c.width / 2, c.height / 2, c.width * .56); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); return c; };
  const ok = i => i.complete && i.naturalWidth;
  /* Z: log of the view width in degrees. cen: [lon, lat]. pins: 0..1 */
  return (Z, cen, pins, dt) => {
    t += dt;
    const d = dpr(), W = canvas.width, H = canvas.height;
    const V = Math.exp(Z), k = W / V;                                  // px per degree
    const X = lon => W / 2 + (lon - cen[0]) * k * CX, Y = lat => H / 2 - (lat - cen[1]) * k;
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = '#16263d'; ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    // the earth, finest layer last
    layers.forEach(({ im, box: [l0, l1, a0, a1] }) => {
      if (!ok(im)) return;
      const x0 = X(l0), x1 = X(l1), y0 = Y(a1), y1 = Y(a0);
      if (x1 < 0 || x0 > W || y1 < 0 || y0 > H) return;
      ctx.drawImage(im, x0, y0, x1 - x0, y1 - y0);
    });
    // the palace, until the clouds take it
    const palA = 1 - smooth(Math.log(.04), Math.log(.12), Z);
    if (palA > 0 && ok(sat)) {
      const w = FOOT * k * CX, h = w * sat.naturalHeight / sat.naturalWidth;
      if (!soft) soft = feather(sat);
      ctx.globalAlpha = palA; ctx.drawImage(soft, X(RISE[0]) - w / 2, Y(RISE[1]) - h / 2, w, h); ctx.globalAlpha = 1;
    }
    // a clearing in the cloud deck: the palace seen through it, until it closes over
    const ph = FOOT * k * CX / 2;
    const deck = smooth(Math.log(.013), Math.log(.026), Z) * (1 - smooth(Math.log(3.2), Math.log(7), Z));
    const hole = 1 - smooth(Math.log(.05), Math.log(.13), Z);
    if (deck > 0) {
      if (hole > 0) {
        const gr = ctx.createRadialGradient(W / 2, H / 2, ph * .3, W / 2, H / 2, ph * .62);
        gr.addColorStop(0, `rgba(236,239,243,${deck * (1 - hole) * .92})`); gr.addColorStop(1, `rgba(236,239,243,${deck * .92})`);
        ctx.fillStyle = gr;
      } else ctx.fillStyle = `rgba(236,239,243,${deck * .92})`;
      ctx.fillRect(0, 0, W, H);
    }
    // clouds pass the camera as it climbs through them
    if (ok(cloud)) {
      ctx.globalCompositeOperation = 'screen';
      CLOUDS.forEach(([zi, drift, rot], i) => {
        const rel = Z - zi;
        const s = W * 1.4 * Math.exp(-rel * 1.6), sh = s * cloud.naturalHeight / cloud.naturalWidth;
        const a = smooth(-1.5, -.35, rel) * (1 - smooth(.1, .9, rel)) * smooth(W * 1.1, W * 1.9, s);
        if (a <= .005) return;
        ctx.save(); ctx.globalAlpha = a;
        ctx.translate(W / 2 + drift * s * .25 + Math.sin(t * .05 + i) * 4 * d, H / 2 + drift * sh * .18); ctx.rotate(rot);
        ctx.drawImage(cloud, -s / 2, -sh / 2, s, sh);
        ctx.restore();
      });
      ctx.globalCompositeOperation = 'source-over';
    }
    const air = smooth(Math.log(.3), Math.log(6), Z);
    if (air > 0) {
      const gr = ctx.createRadialGradient(W / 2, H * .45, Math.min(W, H) * .3, W / 2, H * .45, Math.max(W, H) * .8);
      gr.addColorStop(0, 'rgba(180,205,235,0)'); gr.addColorStop(1, `rgba(150,180,220,${.28 * air})`);
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    }
    // the destinations
    if (pins > 0) {
      const hx = X(HOME[0]), hy = Y(HOME[1]);
      PLACES.forEach(([name, lon, lat, at0, side, sub]) => {
        const a = name === 'New Delhi' || name === 'Udaipur' ? smooth(0, .12, pins) : smooth(at0, at0 + .12, pins);
        if (a <= 0) return;
        const sx = X(lon), sy = Y(lat);
        if (name !== 'New Delhi') {
          const len = Math.hypot(sx - hx, sy - hy), mx = (hx + sx) / 2, my = (hy + sy) / 2 - len * .22;
          ctx.strokeStyle = `rgba(232,205,150,${.75 * a})`; ctx.lineWidth = 1 * d;
          ctx.setLineDash([len * 1.15 * a, len * 2]); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(mx, my, sx, sy); ctx.stroke(); ctx.setLineDash([]);
        }
        const home = name === 'New Delhi';
        if (home) { const p = (t * .5) % 1; ctx.strokeStyle = `rgba(245,228,190,${(1 - p) * .7 * a})`; ctx.lineWidth = 1 * d; ctx.beginPath(); ctx.arc(sx, sy, (5 + p * 22) * d, 0, 7); ctx.stroke(); }
        ctx.fillStyle = `rgba(255,248,234,${a})`; ctx.beginPath(); ctx.arc(sx, sy, (home ? 3.6 : 2.6) * d, 0, 7); ctx.fill();
        ctx.strokeStyle = `rgba(224,192,128,${a})`; ctx.lineWidth = 1 * d; ctx.beginPath(); ctx.arc(sx, sy, (home ? 7.5 : 5.5) * d, 0, 7); ctx.stroke();
        const fs = (home ? 22 : 17) * d * (mobile ? .9 : 1);
        ctx.font = `${fs}px Machille, Georgia, serif`;
        const off = 12 * d;
        let lx = sx, ly = sy, al = 'left';
        if (side === 'r') lx += off; else if (side === 'l') { lx -= off; al = 'right'; } else if (side === 't') { ly -= off + fs * .5; al = 'center'; } else { ly += off + fs * .5; al = 'center'; }
        ctx.textAlign = al; ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(8,14,26,.75)'; ctx.shadowBlur = 10 * d;
        ctx.fillStyle = `rgba(255,248,234,${a})`; ctx.fillText(name, lx, ly);
        if (sub) { ctx.font = `500 ${9.5 * d}px Geist, system-ui, sans-serif`; ctx.fillStyle = `rgba(236,211,163,${a})`; ctx.fillText(sub.toUpperCase().split('').join(String.fromCharCode(8202)), lx, ly + fs * .95); }
        ctx.shadowBlur = 0;
      });
    }
  };
}

/* ---------------- the world after the walk ---------------- */
export function createWorld({ mobile, lite, meta }) {
  const makingCanvas = $('#making-canvas'), walkCanvas = $('#walk-canvas'), earthCanvas = $('#earth-canvas'), fade = $('.stage-fade');
  // everything after the walk is prepared in stages: the opening gets the network and the GPU to itself
  let drawMaking = null, drawEarth = null, galReady = false;
  const stage = (P, all) => {
    if (!drawMaking && (all || P > SEG.walk[1] * .35)) drawMaking = createMaking(makingCanvas, mobile, lite);
    if (!galReady && (all || P > SEG.walk[1] * .7)) { galReady = true; gal.load(); }
    if (!drawEarth && (all || P > SEG.making[1])) drawEarth = createEarth(earthCanvas, mobile);
  };
  setTimeout(() => (window.requestIdleCallback || setTimeout)(() => stage(0, true)), 5000);
  const gal = createGallery(meta, mobile, lite), galEl = $('.gal'), cap = $('#galCap'), capNo = $('#galNo'), capName = $('#galName'), capLine = $('#galLine');
  const letter = $('#letter'), lines = $$('#letter [data-l]'), blur = $('#vblurN');
  let shown = -1, riseT = 0, riseDir = 0, pinT = 0, letT = 0;
  const ho = meta['bay-open'], pb = meta.paper;

  return (P, dt, nav) => {
    stage(P, false);
    const W = innerWidth, H = innerHeight, bw = H * gal.ratio;
    /* the climb plays on its own once it starts: scroll is paused until it lands on the map */
    let lock = false, land = null;
    const go = at('letter', .9);
    if (riseDir === 0) {
      if (nav || P > SEG.map[0] + .01) riseT = P > go ? 1 : 0;          // jumped past: no film
      else if (riseT === 0 && P > go) riseDir = 1;
      else if (riseT === 1 && P < SEG.map[0] - .0004) riseDir = -1;
      if (P < at('letter', .8)) riseT = 0;
    }
    if (riseDir) {
      lock = true;
      riseT = clamp(riseT + riseDir * dt / (riseDir > 0 ? 6.2 : 3));
      if (riseT === 1 || riseT === 0) { land = riseT === 1 ? SEG.map[0] + .0006 : at('letter', .84); riseDir = 0; }
    }
    const m = local(P, SEG.making), g = local(P, SEG.gallery), l = local(P, SEG.letter), r = local(P, SEG.rise), mp = local(P, SEG.map);

    /* ---- making ---- */
    sty(walkCanvas, 'opacity', P < SEG.making[0] + .001 ? 1 : 0);
    const makingOn = P >= SEG.making[0] - .002 && P < SEG.gallery[1];
    if (drawMaking && makingOn && makingCanvas.style.visibility !== 'hidden') drawMaking(m, dt);

    /* ---- gallery camera: focus point (strip px) and zoom ---- */
    const inGal = (P >= SEG.gallery[0] && P < SEG.rise[1]) || (riseT > 0 && riseT < 1);
    sty(galEl, 'visibility', inGal ? 'visible' : 'hidden');
    let fx, fy, z = 1, courtX = 0, courtS = 1;
    if (inGal) {
      // the open arch: its opening fills the screen, then the camera dollies back through it
      const hcx = (OPEN + (ho[0] + ho[2]) / 2) * bw, hw = (ho[2] - ho[0]) * bw, hh = (ho[3] - ho[1]) * H;
      const hcy = (ho[1] + ho[3] * 1.35) / 2.35 * H;           // low in the opening, clear of the cusps
      const z0 = Math.max(W / hw, H / (hh * .78)) * 1.06;
      const back = ease2(smooth(0, .16, g));
      const dolly = (z0 - 1) * back;                             // how far the camera has travelled back
      z = z0 / (1 + dolly);
      // a continuous walk along the wall: every scroll position is a place to stop and look
      const stops = LETTER - OPEN, stepT = ease2(clamp((g - .17) / .8)) * stops;
      const bayX = (OPEN + stepT + .5) * bw;
      fx = lerp(hcx, bayX, back); fy = lerp(hcy, H / 2, back);
      // lean in to the letter
      const lean = ease2(smooth(.0, .3, l));
      if (lean > 0) {
        const px = (LETTER + (pb[0] + pb[2]) / 2) * bw, py = (pb[1] + pb[3]) / 2 * H;
        const zl = Math.min(.9 / (pb[3] - pb[1]), .9 * W / ((pb[2] - pb[0]) * bw));
        fx = lerp(fx, px, lean); fy = lerp(fy, py, lean); z = lerp(z, zl, lean);
      }
      const tx = W / 2 - fx * z, ty = H / 2 - fy * z;
      // size the strip itself rather than scaling it: images are drawn at their real size, sharp at any zoom
      sty(gal.strip, 'height', H * z + 'px'); sty(gal.strip, 'fontSize', H * z / 100 + 'px');
      sty(gal.strip, 'transform', `translate3d(${tx}px,${ty}px,0)`);
      // the courtyard behind the arch: further away, so it shrinks and slides less
      const holeSX = tx + hcx * z, holeSY = ty + hcy * z;
      courtS = 1 / (1 + dolly * .1);
      courtX = (holeSX - W / 2) * .55;
      const courtY = (holeSY - H / 2) * .25 * back;
      // never let the opening show past the courtyard's edge
      const hx0 = Math.max(0, tx + (OPEN + ho[0]) * bw * z), hx1 = Math.min(W, tx + (OPEN + ho[2]) * bw * z), hy0 = Math.max(0, ty + ho[1] * H * z), hy1 = Math.min(H, ty + ho[3] * H * z);
      const cxs = W / 2 + courtX, cys = H / 2 + courtY;
      courtS = Math.max(courtS, 2.04 * Math.max(cxs - hx0, hx1 - cxs) / W, 2.04 * Math.max(cys - hy0, hy1 - cys) / H);
      sty(makingCanvas, 'transform', `translate3d(${courtX}px,${courtY}px,0) scale(${courtS / 1.3})`);
      sty(makingCanvas, 'visibility', tx + (OPEN + 1) * bw * z > -40 ? 'visible' : 'hidden');
      // captions while resting at a wedding
      const k = Math.round(stepT), rest = 1 - Math.abs(stepT - k) * 2, ex = EXHIBITS[k - 1];
      if (ex && k - 1 !== shown) { shown = k - 1; capNo.textContent = ex.no; capName.textContent = ex.name; capLine.textContent = ex.line; }
      const v = ex ? smooth(.16, .2, g) * smooth(.35, .85, rest) * (1 - smooth(.0, .05, l)) : 0;
      sty(cap, 'opacity', v); sty(cap, 'visibility', v > .01 ? 'visible' : 'hidden'); sty(cap, 'transform', `translate3d(0, ${(1 - v) * 14}px, 0)`);
      // the letter, set on the paper the camera is reading
      const lx = tx + (LETTER + pb[0]) * bw * z, ly = ty + pb[1] * H * z, lw = (pb[2] - pb[0]) * bw * z, lh = (pb[3] - pb[1]) * H * z;
      sty(letter, 'cssText', `left:${lx}px;top:${ly}px;width:${lw}px;height:${lh}px;--u:${lw / 100}px;opacity:${smooth(.04, .16, l)}`);
      // the hand starts writing as the camera settles on the paper, a line every third of a second
      letT = l > .06 ? letT + dt : l < .03 ? 0 : letT;
      lines.forEach((el, i) => { const byZoom = smooth(.06 + i * .03, .12 + i * .03, l), s = Math.max(byZoom, smooth(.1 + i * .22, .1 + i * .22 + .5, letT)); sty(el, 'opacity', s); sty(el, 'filter', s < .99 ? `blur(${(1 - s) * 6}px)` : 'none'); sty(el, 'transform', `translateY(${(1 - s) * .5}em)`); });
    } else { sty(cap, 'opacity', 0); sty(cap, 'visibility', 'hidden'); sty(makingCanvas, 'transform', 'scale(.7692)'); sty(makingCanvas, 'visibility', P < SEG.gallery[0] ? 'visible' : 'hidden'); }
    sty(makingCanvas, 'opacity', makingOn ? 1 : 0);

    /* ---- the whip up into the sky ---- */
    const w = smooth(0, .16, riseT);
    const lift = ease2(w), bl = Math.sin(w * Math.PI) * (mobile ? 40 : 70);
    blur.setAttribute('stdDeviation', `0 ${bl.toFixed(1)}`);
    sty(galEl, 'transform', w > 0 ? `translate3d(0,${lift * 125}%,0)` : '');
    sty(galEl, 'filter', bl > .5 ? 'url(#vblur)' : 'none');
    const skyOn = w > 0;
    sty(earthCanvas, 'visibility', skyOn ? 'visible' : 'hidden');
    if (skyOn) {
      sty(earthCanvas, 'transform', w < 1 ? `translate3d(0,${(lift - 1) * 125}%,0)` : '');
      sty(earthCanvas, 'filter', bl > .5 ? 'url(#vblur)' : 'none');
      // one unbroken climb: palace -> clouds -> India -> every destination
      const climb = ease2(smooth(.16, 1, riseT));
      const fin = Math.min(80, 54 * (W / H) / .92);                 // the whole region, kept inside the imagery
      const Z = lerp(Math.log(FOOT0(W, H)), Math.log(fin), climb);
      const cA = mobile ? [79, 18] : [84, 18.5], mz = smooth(.55, 1, climb);
      const cen = [lerp(RISE[0], cA[0], mz), lerp(RISE[1], cA[1], mz)];
      pinT = riseT === 1 ? Math.min(1, pinT + dt / 1.4) : Math.max(0, pinT - dt * 2);
      if (drawEarth) drawEarth(Z, cen, Math.max(smooth(.74, 1, riseT) * .7, pinT), dt);
    }
    if (fade) sty(fade, 'opacity', smooth(.9, 1, mp));
    return { lock, land };
  };
}
/* the palace photo is FOOT degrees wide; start with it covering the screen */
function FOOT0(W, H) { return .016 * Math.min(1, (W / H) / (16 / 9)); }
