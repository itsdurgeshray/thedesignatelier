/* The Design Atelier · the portal
   One unbroken walk through four photographs. Each scene has a doorway cut to its exact
   shape; the camera accelerates into it while the next scene, seen through the doorway,
   brightens and settles until it becomes the whole world. Then it happens again. */
import * as THREE from 'three';

const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FS = `precision highp float;
uniform sampler2D map; uniform float uBright, uAlpha, uU0, uU1, uShade, uGrain, uTime; uniform vec4 uClip; uniform float uRes; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 fc = vec2(gl_FragCoord.x, uRes - gl_FragCoord.y);
  if (uClip.z > 0.0 && (fc.x < uClip.x || fc.y < uClip.y || fc.x > uClip.z || fc.y > uClip.w)) discard;
  vec4 c = texture2D(map, vec2(mix(uU0, uU1, vUv.x), vUv.y));
  float shade = 1.0 - uShade * (uU1 > uU0 ? (uU0 < 0.25 ? vUv.x : 1.0 - vUv.x) : 0.0);
  c.rgb *= uBright * shade;
  c.rgb += (h(gl_FragCoord.xy + uTime) - 0.5) * uGrain;
  gl_FragColor = vec4(c.rgb, c.a * uAlpha);
}`;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => t * t * (3 - 2 * t);
const smooth = (a, b, v) => ease(clamp((v - a) / (b - a)));

/* the walk, in scroll progress */
export const TIMELINE = [
  { kind: 'hold', scene: 0, a: 0, b: .08 },
  { kind: 'zoom', scene: 0, a: .08, b: .31 },
  { kind: 'hold', scene: 1, a: .31, b: .41 },
  { kind: 'zoom', scene: 1, a: .41, b: .62 },
  { kind: 'hold', scene: 2, a: .62, b: .72 },
  { kind: 'zoom', scene: 2, a: .72, b: .92 },
  { kind: 'hold', scene: 3, a: .92, b: 1.0001 }
];
const DOOR = [.045, .14];

export function createPortal(canvas, { scenes, doors, sky, title, mobile, onAsset }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(5.5e6 / (innerWidth * innerHeight))));
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(0, 1, 0, 1, -10, 10);
  const loader = new THREE.TextureLoader();
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const load = src => { const t = loader.load(src, () => onAsset && onAsset()); t.colorSpace = THREE.NoColorSpace; t.anisotropy = aniso; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };

  const quad = new THREE.PlaneGeometry(1, 1);
  const mk = (tex, order) => {
    const mat = new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: FS, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { map: { value: tex }, uBright: { value: 1 }, uAlpha: { value: 1 }, uU0: { value: 0 }, uU1: { value: 1 }, uShade: { value: 0 }, uGrain: { value: .018 }, uTime: { value: 0 }, uClip: { value: new THREE.Vector4(0, 0, 0, 0) }, uRes: { value: 1 } }
    });
    const m = new THREE.Mesh(quad, mat); m.renderOrder = order; m.visible = false; scene.add(m);
    return m;
  };
  const S = scenes.map(s => ({ ...s, tex: load(mobile ? s.srcM : s.src) }));
  // three layers are enough: far (k+2), inner (k+1), outer (k); doors sit between inner and outer
  const L = { d3: mk(null, 1), d2: mk(null, 2), inner: mk(null, 3), leafL: mk(null, 4), leafR: mk(null, 4), outer: mk(null, 5) };
  const DEPTH = [null, L.inner, L.d2, L.d3];
  const doorTex = load(doors.src);
  [L.leafL, L.leafR].forEach(m => (m.material.uniforms.map.value = doorTex));

  let W = 1, H = 1, time = 0;
  function resize() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
    renderer.setSize(W, H, false);
    cam.right = W; cam.bottom = H; cam.updateProjectionMatrix();
  }

  // where a scene sits at rest (display pixels)
  function rest(i) {
    if (i === 0) {
      const fw = Math.max(W, H * (W < 761 ? .62 : .74) * 16 / 9), fh = fw * 9 / 16;
      // on wide screens let the steps run off the bottom, so the sky above the roofline stays open
      const lift = W < 761 ? 0 : fh * .13;                       // the steps run off the bottom: room for the sky and the title
      return { x: (W - fw) / 2, y: H - fh + lift, w: fw, h: fh };
    }
    const fw = Math.max(W, H * 16 / 9), fh = fw * 9 / 16;
    return { x: (W - fw) / 2, y: (H - fh) / 2, w: fw, h: fh };
  }
  const holeOf = (i, r) => { const b = S[i].hole; return { cx: r.x + (b[0] + b[2]) / 2 * r.w, cy: r.y + (b[1] + b[3]) / 2 * r.h, w: (b[2] - b[0]) * r.w, h: (b[3] - b[1]) * r.h }; };
  const place = (m, x, y, w, h) => { m.position.set(x + w / 2, y + h / 2, 0); m.scale.set(w, -h, 1); m.visible = true; };

  function frame(P, dt) {
    time += dt;
    const seg = TIMELINE.find(t => P >= t.a && P < t.b) || TIMELINE[TIMELINE.length - 1];
    const local = clamp((P - seg.a) / (seg.b - seg.a));
    const k = seg.scene;
    const zooming = seg.kind === 'zoom';
    const p = zooming ? local : 0;
    const s0 = zooming ? 1.03 : 1 + .03 * ease(local);

    // outer scene: accelerate into its doorway, drifting the doorway to the centre of view
    let R = rest(k);
    // narrow screens see only the middle of the mandap: pan across it, to each divan and back, while the camera rests
    if (k === 2 && !zooming && W < 761) { const off = R.w * .25; R = { ...R, x: R.x + off * Math.sin(local * Math.PI * 2) }; }   // .25: centres each divan
    const hole = S[k].hole ? holeOf(k, R) : { cx: W / 2, cy: H / 2, w: W, h: H };
    const sEnd = Math.max(W / hole.w, H / hole.h) * 1.7;
    const s = s0 * (1 + (sEnd / s0 - 1) * Math.pow(p, 2.3));
    const e1 = ease(Math.min(1, p * 1.6));
    const ax = hole.cx + (W / 2 - hole.cx) * e1, ay = hole.cy + (H / 2 - hole.cy) * e1;
    const mapX = X => ax + (X - hole.cx) * s, mapY = Y => ay + (Y - hole.cy) * s;
    const dpr = renderer.getPixelRatio();
    const box = (cx, cy, w, h) => new THREE.Vector4((cx - w / 2) * dpr, (cy - h / 2) * dpr, (cx + w / 2) * dpr, (cy + h / 2) * dpr);
    const outerHole = S[k].hole ? box(ax, ay, hole.w * s, hole.h * s) : new THREE.Vector4(0, 0, 0, 0);
    Object.values(L).forEach(m => (m.material.uniforms.uRes.value = H * dpr));
    const O = L.outer;
    O.material.uniforms.map.value = S[k].tex;
    place(O, mapX(R.x), mapY(R.y), R.w * s, R.h * s);
    const vis = [{ i: k, x: mapX(R.x), y: mapY(R.y), w: R.w * s, h: R.h * s, rw: R.w, clip: null, b: 1, a: 1 - smooth(.93, 1, p) }];
    O.material.uniforms.uAlpha.value = 1 - smooth(.93, 1, p);
    O.material.uniforms.uBright.value = 1;

    // every scene beyond: each one seen through the doorway of the one before, magnified and
    // dimmed, chained to the end; when we arrive, the next one sits exactly at rest
    let prevHole = outerHole, anchorX = ax, anchorY = ay, sc = 1.9 - .9 * ease(p);
    let bright = .5 + .5 * ease(Math.min(1, p * 1.15));
    for (let j = 1; j < DEPTH.length; j++) {
      const m = DEPTH[j], idx = k + j;
      if (idx >= S.length || prevHole.z <= 0) { m.visible = false; continue; }
      const Rj = rest(idx);
      const x = anchorX + (Rj.x - W / 2) * sc, y = anchorY + (Rj.y - H / 2) * sc, w = Rj.w * sc, h = Rj.h * sc;
      m.material.uniforms.map.value = S[idx].tex;
      place(m, x, y, w, h);
      vis.push({ i: idx, x, y, w, h, rw: Rj.w, clip: [prevHole.x / dpr, prevHole.y / dpr, prevHole.z / dpr, prevHole.w / dpr], b: bright, a: 1 });
      m.material.uniforms.uBright.value = bright;
      m.material.uniforms.uAlpha.value = 1;
      m.material.uniforms.uClip.value.copy(prevHole);
      if (j === 1) { L.leafL.material.uniforms.uClip.value.copy(prevHole); L.leafR.material.uniforms.uClip.value.copy(prevHole); }
      if (!S[idx].hole) { for (let q = j + 1; q < DEPTH.length; q++) DEPTH[q].visible = false; break; }
      const hj = holeOf(idx, { x, y, w, h });
      const nb = box(hj.cx, hj.cy, hj.w, hj.h);
      nb.x = Math.max(nb.x, prevHole.x); nb.y = Math.max(nb.y, prevHole.y); nb.z = Math.min(nb.z, prevHole.z); nb.w = Math.min(nb.w, prevHole.w);
      if (nb.z <= nb.x || nb.w <= nb.y) nb.z = 0;
      prevHole = nb; anchorX = hj.cx; anchorY = hj.cy; sc *= 1.9; bright *= .7;
    }

    // the doors of the gate swing inward
    const d = ease(clamp((P - DOOR[0]) / (DOOR[1] - DOOR[0])));
    if (k === 0 && d < .999) {
      const b = doors.box;
      const dx = mapX(R.x + b[0] * R.w), dy = mapY(R.y + b[1] * R.h), dw = (b[2] - b[0]) * R.w * s, dh = (b[3] - b[1]) * R.h * s;
      const ang = d * 1.45, c = Math.cos(ang), half = dw / 2;
      place(L.leafL, dx, dy, half * c, dh); place(L.leafR, dx + dw - half * c, dy, half * c, dh);
      L.leafL.material.uniforms.uU0.value = 0; L.leafL.material.uniforms.uU1.value = .5;
      L.leafR.material.uniforms.uU0.value = .5; L.leafR.material.uniforms.uU1.value = 1;
      [L.leafL, L.leafR].forEach(m => { m.material.uniforms.uShade.value = .55 * Math.sin(ang); m.material.uniforms.uBright.value = 1 - .25 * Math.sin(ang); });
    } else { L.leafL.visible = false; L.leafR.visible = false; }

    // sky and the title live behind the facade, moving with it
    if (k === 0) {
      const sk = 1 + (s - 1) * .08;
      sky.style.transform = `translate3d(${(ax - hole.cx) * .08}px, ${(ay - hole.cy) * .3}px, 0) scale(${sk})`;
      sky.style.opacity = 1;
      const tx = mapX(R.x + .5 * R.w), ty = mapY(W < 761 ? R.y + .1 * R.h : (64 + R.y + .263 * R.h) / 2);   // centred in the sky between header and roofline
      title.style.transform = `translate3d(${tx}px, ${ty}px, 0) translate(-50%, -50%) scale(${s / s0})`;
      title.style.opacity = 1 - smooth(1.04, 1.5, s);
    } else { sky.style.opacity = 0; title.style.opacity = 0; }

    Object.values(L).forEach(m => (m.material.uniforms.uTime.value = time));
    renderer.render(scene, cam);
    return { k, zooming, local, p, s, vis };
  }

  resize();
  return { frame, resize };
}
