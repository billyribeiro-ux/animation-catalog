/**
 * Red giant engulfment, played in fast-forward.
 *
 * Everything on the page is a pure function of one clock t (seconds since the fonts are
 * ready): the star's radius and ember palette, each planet's orbital angle, its evaporation
 * tail, the breakup at the limb, the scorched debris belt and every readout in the copy
 * column. Swallowing a planet is a real event: the engulfed counter and the ledger rows flip
 * at the exact moment the limb reaches that orbit.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SWELL_KEYS = [[0, 1.5], [1.0, 1.7], [1.25, 2.95], [1.45, 3.63], [2.0, 3.7], [2.45, 4.15]];
const BASE_R = 1.5; // main-sequence radius in scene units (readout shows 1.00 × Sun)
const HOLD_T = 2.6; // seconds before the giant settles and only breathes
const BREATHE_AMP = 0.015;
const BREATHE_W = 2.1;
const HEAT_START = 1.15; // radius where the yellow begins to warm
const HEAT_END = 3.3; // radius at which the colour is fully crimson
const AGE_KEYS = [[0, 4.6], [1.0, 7.4], [1.25, 9.6], [1.45, 10.9], [2.0, 12.0], [2.45, 12.7]];
const ORBITS = [1.8, 2.35, 3.0, 3.75]; // rocky orbits, all inside the final giant
const GIANT_ORBIT = 5.8; // survives: 5.8 - 0.45 > 4.15
const TAIL_GAP = 0.5; // gap to the limb at which an evaporation tail starts
const TAIL_MAX = 1.15; // longest tail in scene units
const TAIL_N = 64; // particles per tail
const BURST_N = 26; // embers per breakup
const BREAKUP = 0.08; // seconds a planet takes to shrink away at the limb
const EMBERS = 115; // embers per scorched orbit band, revealed as that world is swallowed
const FRINGE = 130; // scattered debris drifting just past the final limb
const STARFIELD_N = 1800;
const CAM = { pos: [0, 5.2, 15.5], look: [-3.9, 0, 0], fov: 42 };
// ---------------------------------------------------------------------------------------------

const PLANETS = [
  { a: ORBITS[0], r: 0.10, w: 2.6, th0: 2.1, color: 0xcdb9a5, name: 'Cinder' },
  { a: ORBITS[1], r: 0.12, w: 2.0, th0: 4.4, color: 0xd9a06b, name: 'Aurum' },
  { a: ORBITS[2], r: 0.13, w: 1.55, th0: 0.8, color: 0x8fb0cf, name: 'Thalassa' },
  { a: ORBITS[3], r: 0.11, w: 1.2, th0: -1.36, color: 0xc46a3c, name: 'Rust' },
];
const GIANT = { a: GIANT_ORBIT, r: 0.45, w: 0.15, th0: 1.84 };
const MOONS = [
  { a: 0.85, r: 0.09, w: 4.4, th0: 0.6 },
  { a: 1.25, r: 0.07, w: 2.9, th0: -1.18 },
];

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b, u) => a + (b - a) * u;
const fract = (x) => x - Math.floor(x);
const hash = (n) => fract(Math.sin(n * 127.1 + 0.7) * 43758.5453);
const smooth = (a, b, x) => {
  const u = clamp01((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};

function keyEval(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i];
    const [t1, v1] = keys[i + 1];
    if (t < t1) {
      const u = (t - t0) / (t1 - t0);
      return v0 + (v1 - v0) * (u * u * (3 - 2 * u));
    }
  }
  return keys[keys.length - 1][1];
}
const radiusAt = (t) => {
  const base = keyEval(SWELL_KEYS, t);
  return t > HOLD_T ? base * (1 + BREATHE_AMP * Math.sin((t - HOLD_T) * BREATHE_W)) : base;
};
const heatAt = (r) => 1 - smooth(HEAT_START, HEAT_END, r);
const ageAt = (t) => keyEval(AGE_KEYS, t);
const posAt = (a, w, th0, t) => {
  const th = th0 + w * t;
  return [Math.cos(th) * a, 0, Math.sin(th) * a];
};

// When does the limb reach each orbit, and when does its ruin begin? Scan once at build time.
PLANETS.forEach((p, i) => {
  p.index = i;
  p.tEng = 99;
  p.tIgn = 99;
  for (let t = 0; t < 4; t += 0.004) {
    if (p.tIgn === 99 && radiusAt(t) >= p.a - p.r - TAIL_GAP) {
      p.tIgn = t;
    }
    if (radiusAt(t) >= p.a - p.r * 0.4) {
      p.tEng = t;
      break;
    }
  }
  p.ringGone = false;
});
const engulfedAt = (t) => PLANETS.reduce((n, p) => n + (t >= p.tEng ? 1 : 0), 0);

// --- DOM hooks --------------------------------------------------------------------------------
const stage = document.querySelector('[data-stage]');
const elAge = document.querySelector('[data-age]');
const elCls = document.querySelector('[data-cls]');
const elRad = document.querySelector('[data-rad]');
const elCnt = document.querySelector('[data-cnt]');
const rows = [...document.querySelectorAll('[data-row]')];
PLANETS.forEach((p, i) => {
  p.stEl = rows[i] ? rows[i].querySelector('.st') : null;
});
const setText = (el, s) => {
  if (el && el.__t !== s) {
    el.__t = s;
    el.textContent = s;
  }
};

// --- Renderer ---------------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0605);
const camera = new THREE.PerspectiveCamera(CAM.fov, 1, 0.1, 200);
camera.position.set(...CAM.pos);

function sizeStage() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
sizeStage();
window.addEventListener('resize', sizeStage);
stage.appendChild(renderer.domElement);

// --- Lights -----------------------------------------------------------------------------------
// Physical falloff with a gentle decay so the inner rocks are not blown out: ~2.2 at the
// innermost orbit, ~1.3 at the giant.
const sunLight = new THREE.PointLight(0xfff2d8, 2.6, 0, 0.4);
scene.add(sunLight);
scene.add(new THREE.AmbientLight(0x3a4054, 0.85));
const fill = new THREE.DirectionalLight(0x9ab4d8, 0.45);
fill.position.set(-6, 4, 8);
scene.add(fill);

// --- The star ---------------------------------------------------------------------------------
const starVert = /* glsl */ `
  varying vec3 vN;
  varying vec3 vW;
  varying vec3 vPos;
  void main() {
    vN = normalize(mat3(modelMatrix) * normal);
    vW = (modelMatrix * vec4(position, 1.0)).xyz;
    vPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const starFrag = /* glsl */ `
  uniform float uTime;
  uniform float uHeat;
  varying vec3 vN;
  varying vec3 vW;
  varying vec3 vPos;
  float hashf(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noisf(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hashf(i);
    float n100 = hashf(i + vec3(1.0, 0.0, 0.0));
    float n010 = hashf(i + vec3(0.0, 1.0, 0.0));
    float n110 = hashf(i + vec3(1.0, 1.0, 0.0));
    float n001 = hashf(i + vec3(0.0, 0.0, 1.0));
    float n101 = hashf(i + vec3(1.0, 0.0, 1.0));
    float n011 = hashf(i + vec3(0.0, 1.0, 1.0));
    float n111 = hashf(i + vec3(1.0, 1.0, 1.0));
    return mix(mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
               mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y), f.z);
  }
  void main() {
    vec3 viewDir = normalize(cameraPosition - vW);
    float ndv = clamp(dot(normalize(vN), viewDir), 0.0, 1.0);
    float limb = smoothstep(0.0, 0.58, ndv);
    float n = noisf(vPos * 2.6 + vec3(0.0, uTime * 0.20, uTime * 0.12));
    n = n * 0.72 + 0.28 * noisf(vPos * 6.1 - vec3(uTime * 0.26, 0.0, uTime * 0.15));
    vec3 coreC = mix(vec3(1.0, 0.50, 0.26), vec3(1.0, 0.94, 0.80), uHeat);
    vec3 midC  = mix(vec3(0.83, 0.21, 0.09), vec3(1.0, 0.72, 0.34), uHeat);
    vec3 edgeC = mix(vec3(0.42, 0.06, 0.05), vec3(0.98, 0.56, 0.20), uHeat);
    float glowN = clamp(n * 1.5 - 0.25, 0.0, 1.0);
    vec3 col = mix(edgeC, mix(midC, coreC, glowN), limb);
    col += vec3(1.0, 0.42, 0.14) * pow(1.0 - ndv, 3.0) * (0.5 + 0.3 * uHeat);
    gl_FragColor = vec4(col, 1.0);
  }
`;
const starMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uHeat: { value: 1 } },
  vertexShader: starVert,
  fragmentShader: starFrag,
});
const star = new THREE.Mesh(new THREE.SphereGeometry(1, 56, 40), starMat);
scene.add(star);

// --- Glow sprites -----------------------------------------------------------------------------
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,255,255,0.95)');
  gr.addColorStop(0.22, 'rgba(255,255,255,0.42)');
  gr.addColorStop(0.55, 'rgba(255,255,255,0.10)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}
const glowTex = glowTexture();
const haze = new THREE.Sprite(new THREE.SpriteMaterial({
  map: glowTex, color: 0xffd9a0, transparent: true, opacity: 0.38,
  blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
}));
haze.renderOrder = 3;
scene.add(haze);
const coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({
  map: glowTex, color: 0xffd9a0, transparent: true, opacity: 0.85,
  blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
}));
coreGlow.renderOrder = 4;
scene.add(coreGlow);

// --- Orbits, planets, giant, moons ------------------------------------------------------------
function orbitLine(a, color, opacity) {
  const pts = [];
  for (let i = 0; i < 128; i++) {
    const th = (i / 128) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(th) * a, 0, Math.sin(th) * a));
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity });
  return new THREE.LineLoop(geo, mat);
}

PLANETS.forEach((p) => {
  p.mesh = new THREE.Mesh(
    new THREE.SphereGeometry(p.r, 20, 14),
    new THREE.MeshStandardMaterial({
      color: p.color, roughness: 0.9, metalness: 0.05,
      emissive: p.color, emissiveIntensity: 0.16,
    }),
  );
  scene.add(p.mesh);
  p.ring = orbitLine(p.a, 0xcaa27a, 0.16);
  scene.add(p.ring);

  // Evaporation tail: a pure function of t, hot at the base, ember at the end.
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TAIL_N * 3), 3));
  tg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TAIL_N * 3), 3));
  p.tailGeo = tg;
  p.tail = new THREE.Points(tg, new THREE.PointsMaterial({
    size: 3.5, sizeAttenuation: false, map: glowTex, vertexColors: true,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  p.tail.renderOrder = 6;
  scene.add(p.tail);

  // Breakup burst at the limb.
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BURST_N * 3), 3));
  bg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(BURST_N * 3), 3));
  p.burstGeo = bg;
  p.burst = new THREE.Points(bg, new THREE.PointsMaterial({
    size: 5, sizeAttenuation: false, map: glowTex, vertexColors: true,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  p.burst.renderOrder = 6;
  scene.add(p.burst);
});

function bandTexture() {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 128;
  const g = c.getContext('2d');
  for (let y = 0; y < 128; y++) {
    const v = Math.sin(y * 0.22) * 0.5 + Math.sin(y * 0.07 + 1.7) * 0.5;
    const warm = 0.55 + 0.2 * v;
    g.fillStyle = `rgb(${Math.round(216 * warm)}, ${Math.round(158 * warm)}, ${Math.round(96 * warm)})`;
    g.fillRect(0, y, 16, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const giantTex = bandTexture();
const giant = new THREE.Mesh(
  new THREE.SphereGeometry(GIANT.r, 28, 20),
  new THREE.MeshStandardMaterial({
    map: giantTex, emissive: 0x8a5a32, emissiveMap: giantTex, emissiveIntensity: 0.3,
    roughness: 0.75, metalness: 0.02,
  }),
);
scene.add(giant);
const moons = MOONS.map((m) => {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(m.r, 12, 10),
    new THREE.MeshStandardMaterial({
      color: 0xb9b2a9, roughness: 0.95,
      emissive: 0x8a8378, emissiveIntensity: 0.22,
    }),
  );
  scene.add(mesh);
  return mesh;
});

// --- Scorched remains: an ember band on each devoured orbit, plus debris past the final limb ---
function emberPoints(n, seed, radOf, fLo, fHi, size) {
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const ang = hash(i * 1.7 + seed * 13.7) * Math.PI * 2;
    const rad = radOf(i);
    pos[i * 3] = Math.cos(ang) * rad;
    pos[i * 3 + 1] = (hash(i * 3.3 + seed) - 0.5) * 0.34;
    pos[i * 3 + 2] = Math.sin(ang) * rad;
    const c = hash(i * 4.1 + seed);
    const base = c < 0.4 ? [1.0, 0.42, 0.16] : c < 0.8 ? [1.0, 0.62, 0.30] : [1.0, 0.78, 0.52];
    const f = fLo + (fHi - fLo) * hash(i * 5.7 + seed);
    col[i * 3] = base[0] * f;
    col[i * 3 + 1] = base[1] * f;
    col[i * 3 + 2] = base[2] * f;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({
    size, sizeAttenuation: false, map: glowTex, vertexColors: true,
    transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
    depthWrite: false, depthTest: false, // drawn over the giant's face: these remains hang in front of it
  }));
  pts.renderOrder = 6;
  scene.add(pts);
  return pts;
}
const beltBands = PLANETS.map((p, i) =>
  emberPoints(EMBERS, i, (k) => p.a + (hash(k * 2.9 + i) - 0.5) * 0.74, 0.4, 1.0, 5.2)
);
const beltFringe = emberPoints(FRINGE, 9, (k) => 4.28 + hash(k * 2.9 + 9) * 0.44, 0.35, 0.95, 5);

// --- Starfield and nebula backdrop ------------------------------------------------------------
const sfGeo = new THREE.BufferGeometry();
{
  const pos = new Float32Array(STARFIELD_N * 3);
  const col = new Float32Array(STARFIELD_N * 3);
  for (let i = 0; i < STARFIELD_N; i++) {
    pos[i * 3] = (hash(i * 1.3) - 0.5) * 68;
    pos[i * 3 + 1] = (hash(i * 2.7) - 0.5) * 38;
    pos[i * 3 + 2] = -26;
    const warm = hash(i * 3.9) > 0.6;
    const f = 0.3 + 0.72 * hash(i * 5.3);
    col[i * 3] = (warm ? 1.0 : 0.8) * f;
    col[i * 3 + 1] = (warm ? 0.95 : 0.87) * f;
    col[i * 3 + 2] = (warm ? 0.86 : 1.0) * f;
  }
  sfGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sfGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
}
scene.add(new THREE.Points(sfGeo, new THREE.PointsMaterial({
  size: 2.3, sizeAttenuation: false, vertexColors: true,
  transparent: true, opacity: 0.95, depthWrite: false,
})));

function nebulaTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#0d0706';
  g.fillRect(0, 0, 512, 512);
  const lobe = (x, y, r, rgba) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, rgba);
    gr.addColorStop(1, 'rgba(13, 7, 6, 0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 512, 512);
  };
  lobe(190, 220, 300, 'rgba(86, 44, 28, 0.5)');
  lobe(390, 330, 280, 'rgba(30, 40, 72, 0.45)');
  lobe(440, 160, 220, 'rgba(96, 46, 22, 0.4)');
  lobe(70, 400, 240, 'rgba(64, 30, 40, 0.35)');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
// Sits behind the starfield so the stars stay on top of the haze.
const nebula = new THREE.Mesh(
  new THREE.PlaneGeometry(96, 54),
  new THREE.MeshBasicMaterial({ map: nebulaTexture() }),
);
nebula.position.z = -27;
scene.add(nebula);

// --- Per-frame update: everything reads off one clock ----------------------------------------
function update(t) {
  const r = radiusAt(t);
  const heat = heatAt(r);
  const n = engulfedAt(t);

  star.scale.setScalar(r);
  starMat.uniforms.uTime.value = t;
  starMat.uniforms.uHeat.value = heat;

  const coreScale = r * 2.3 * (1 + 0.015 * Math.sin(t * 5.1));
  coreGlow.scale.set(coreScale, coreScale, 1);
  haze.scale.set(r * 4.5, r * 4.5, 1);
  coreGlow.material.color.setRGB(lerp(0.95, 1.0, heat), lerp(0.22, 0.85, heat), lerp(0.10, 0.58, heat));
  haze.material.color.setRGB(lerp(0.5, 1.0, heat), lerp(0.10, 0.62, heat), lerp(0.06, 0.30, heat));
  sunLight.color.setRGB(1, lerp(0.45, 0.93, heat), lerp(0.22, 0.80, heat));

  PLANETS.forEach((p) => {
    const [px, , pz] = posAt(p.a, p.w, p.th0, t);
    const alive = t < p.tEng;
    p.mesh.visible = alive;
    if (alive) {
      p.mesh.position.set(px, 0, pz);
      const shrink = t >= p.tEng - BREAKUP
        ? Math.max(0.02, 1 - (t - (p.tEng - BREAKUP)) / BREAKUP)
        : 1;
      p.mesh.scale.setScalar(shrink);
    }

    const pl = Math.hypot(px, pz) || 1;
    const dx = px / pl;
    const dz = pz / pl;
    const perx = -dz;
    const perz = dx;

    // Evaporation tail while the limb closes in.
    const gap = p.a - r - p.r;
    const inten = alive ? Math.pow(clamp01(1 - gap / TAIL_GAP), 1.3) : 0;
    const posA = p.tailGeo.attributes.position;
    const colA = p.tailGeo.attributes.color;
    if (inten > 0.01) {
      const len = TAIL_MAX * inten;
      for (let i = 0; i < TAIL_N; i++) {
        const s = fract(t * 1.15 + i / TAIL_N + hash(i + p.index * 17) * 0.13);
        const d = s * len;
        const o1 = (hash(i * 3.1 + p.index) - 0.5) * 0.26 * s;
        const o2 = (hash(i * 7.7 + p.index) - 0.5) * 0.26 * s;
        posA.setXYZ(i, px + dx * d + perx * o1, o2, pz + dz * d + perz * o1);
        const f = (1 - s) * inten * 0.9;
        colA.setXYZ(i, f, f * lerp(0.4, 0.85, 1 - s), f * lerp(0.16, 0.6, 1 - s));
      }
    } else {
      for (let i = 0; i < TAIL_N; i++) colA.setXYZ(i, 0, 0, 0);
    }
    posA.needsUpdate = true;
    colA.needsUpdate = true;

    // Breakup embers: they ignite with the evaporation tail and die just after the swallow.
    const eA = p.burstGeo.attributes.position;
    const eC = p.burstGeo.attributes.color;
    const k0 = t - p.tIgn;
    const kEnd = p.tEng + 0.35 - p.tIgn;
    if (k0 >= 0 && k0 <= kEnd) {
      const k = k0 / kEnd;
      const dist = 0.12 + k * 0.95;
      for (let j = 0; j < BURST_N; j++) {
        const spread = hash(j * 5.1 + p.index * 3) - 0.5;
        const upA = hash(j * 9.7 + p.index * 7) - 0.5;
        eA.setXYZ(
          j,
          px + dx * dist + perx * spread * dist * 0.7,
          upA * dist * 0.45,
          pz + dz * dist + perz * spread * dist * 0.7,
        );
        const f = Math.pow(1 - k, 1.2) * (0.5 + 0.5 * hash(j * 2.3 + p.index));
        eC.setXYZ(j, f, f * 0.55, f * 0.2);
      }
    } else {
      for (let j = 0; j < BURST_N; j++) eC.setXYZ(j, 0, 0, 0);
    }
    eA.needsUpdate = true;
    eC.needsUpdate = true;

    // Scorched orbit line once the planet is going.
    const gone = t >= p.tEng - BREAKUP;
    if (p.ringGone !== gone) {
      p.ringGone = gone;
      p.ring.material.color.setHex(gone ? 0x7a2414 : 0xcaa27a);
      p.ring.material.opacity = gone ? 0.1 : 0.16;
    }
  });

  const [gx, gy, gz] = posAt(GIANT.a, GIANT.w, GIANT.th0, t);
  giant.position.set(gx, gy, gz);
  MOONS.forEach((m, j) => {
    const th = m.th0 + m.w * t;
    moons[j].position.set(
      gx + Math.cos(th) * m.a,
      0.05 * Math.sin(th * 1.7),
      gz + Math.sin(th) * m.a,
    );
  });

  beltBands.forEach((pts, i) => {
    pts.rotation.y = t * (0.16 - i * 0.03);
    pts.material.opacity = clamp01((t - (PLANETS[i].tEng - 0.05)) / 0.35) * 0.95;
  });
  beltFringe.rotation.y = t * 0.05;
  beltFringe.material.opacity = (n / 4) * 0.85;

  camera.position.set(
    CAM.pos[0] + Math.sin(t * 0.11) * 0.35,
    CAM.pos[1] + Math.sin(t * 0.07) * 0.22,
    CAM.pos[2],
  );
  camera.lookAt(CAM.look[0], CAM.look[1], CAM.look[2]);

  // Readouts — driven by the same clock, so they always agree with the drawing.
  setText(elAge, `${ageAt(t).toFixed(2)} Gyr`);
  setText(elCls, r < 1.9 ? 'G2 V' : r < 3.4 ? 'K0 IV' : 'M2 III');
  setText(elRad, `${(r / BASE_R).toFixed(2)} × Sun`);
  setText(elCnt, `${n} / 4`);
  PLANETS.forEach((p) => {
    if (!p.stEl) return;
    let s;
    let c;
    if (t >= p.tEng) {
      s = 'ENGULFED';
      c = 'gone';
    } else if (t >= p.tEng - BREAKUP) {
      s = 'ENGULFING';
      c = 'eating';
    } else {
      s = 'IN ORBIT';
      c = '';
    }
    if (p.stEl.__t !== s) {
      p.stEl.__t = s;
      p.stEl.textContent = s;
      p.stEl.className = `st ${c}`;
    }
  });

  renderer.render(scene, camera);
}

// --- Loop: one clock, started where the gate's clock starts -----------------------------------
update(0); // one settled frame before the fonts resolve
let t0 = null;
function frame(nowMs) {
  if (t0 === null) t0 = nowMs;
  update((nowMs - t0) / 1000);
  requestAnimationFrame(frame);
}
document.fonts.ready.then(() => {
  requestAnimationFrame(frame);
});
