/**
 * Line-boil hatching over a toon-shaded 3D still life.
 *
 * A mug (lathe body with a real cavity, torus handle, saucer) turns through three held
 * poses under a fixed key light. A screen-space hatch shader turns the toon tone into pen
 * strokes: four layers of wobbling ink lines, each layer visible below a tone threshold, so
 * stroke density follows the light. Every 1/BOIL_FPS seconds each layer re-draws itself —
 * a new phase offset, a new wobble and a new stroke width from a per-phase hash — which is
 * the line boil of a pencil test. The paper ground carries grain, a hatched cast shadow and
 * a hand-ruled plate frame in the same shader.
 *
 * Capture plan: the gate's three frames (firstMs, +stepMs, +2·stepMs = 700 / 3300 / 5900 ms
 * on the page clock, which latches at fonts-ready) land mid-dwell on the three poses —
 * three-quarter, handle to camera, handle away — each with roughly a second of dwell margin.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const BOIL_FPS = 8; // re-jitters of every stroke per second (the boil)
const LOOP = 9.2; // seconds before the turn returns to its first pose
// seconds in → handle heading in degrees (0 = handle to camera); repeated angles are dwells.
const TURN_KEYS = [
  [0.0, 42],
  [1.6, 42],
  [2.9, 0],
  [4.3, 0],
  [5.5, 180],
  [7.2, 180],
  [9.2, 42],
];
const FIRST_MS = 700; // mirror of pattern.json firstMs
const STEP_MS = 2600; // mirror of pattern.json stepMs
const HATCH_SPACING = 13.5; // px between strokes of the middle layer, at a 720 px-tall frame
const LIGHT_DIR = new THREE.Vector3(0.55, 0.72, 0.42).normalize(); // toward the key light
const MUG_X_FRAC = 0.7; // screen fraction the mug axis sits at on wide layouts
const INK = '#43301c';
const PAPER = '#f3e9d4';
const WASH = '#ecdcbc';
// -----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const boilEl = document.querySelector('[data-boil]');
const turnEl = document.querySelector('[data-turn]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 40);
camera.position.set(0, 0.9, 6.2);

const scene = new THREE.Scene();

const COL_INK = new THREE.Color(INK);
const COL_PAPER = new THREE.Color(PAPER);
const COL_WASH = new THREE.Color(WASH);

const H1S = (HATCH_SPACING * 1.26).toFixed(1);
const H2S = HATCH_SPACING.toFixed(1);
const H3S = (HATCH_SPACING * 0.815).toFixed(1);
const H4S = (HATCH_SPACING * 0.667).toFixed(1);

// Shared GLSL: paper/ink uniforms, hashes, one wobbling hatch layer, paper grain.
const CHUNK = `
  uniform vec2 uRes;
  uniform float uSeed;
  uniform vec3 uInkC;
  uniform vec3 uPaperC;
  float hash11(float n) {
    return fract(sin(n * 127.1 + 19.7) * 43758.5453123);
  }
  float hash21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float hatch(vec2 q, float angleDeg, float spacing, float halfW, float seedK) {
    float a = radians(angleDeg) + (hash11(seedK * 7.31 + uSeed * 2.17) - 0.5) * 0.07;
    vec2 dir = vec2(cos(a), sin(a));
    vec2 nrm = vec2(-dir.y, dir.x);
    float along = dot(q, dir) / spacing;
    float k = dot(q, nrm) / spacing + hash11(seedK * 3.7 + uSeed * 1.63) * 1.4 - 0.7;
    k += sin(along * 0.62 + seedK * 4.1 + uSeed * 0.8) * 0.16
       + sin(along * 2.1 - seedK * 2.3 - uSeed * 1.4) * 0.06;
    float w = halfW * (0.62 + 0.5 * sin(along * 0.83 + seedK * 9.2 + uSeed * 1.1));
    float f = abs(fract(k) - 0.5) * 2.0;
    return 1.0 - smoothstep(w - 0.16, w + 0.16, f);
  }
  vec3 grainPaper(vec3 col, vec2 q) {
    float g0 = hash21(floor(q * 0.16) + 3.0);
    float g1 = hash21(floor(q * 1.35));
    float g2 = hash21(floor(q * 3.6) + 7.0);
    col *= 1.0 - g0 * 0.028 - (g1 * 0.55 + g2 * 0.45) * 0.058;
    col += vec3(0.014, 0.011, 0.006) * (g2 - 0.5) * 1.6;
    return col;
  }
`;

const mugVert = `
  varying vec3 vN;
  varying vec3 vW;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const mugFrag = `
  ${CHUNK}
  uniform vec3 uWashC;
  uniform vec3 uLight;
  uniform vec2 uMugXZ;
  uniform float uUnit;
  varying vec3 vN;
  varying vec3 vW;
  void main() {
    vec2 q = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
    vec3 N = normalize(vN);
    vec3 L = normalize(uLight);
    float lam = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);
    lam = pow(lam, 1.15);
    float toon = floor(lam * 4.0 + 0.5) / 4.0;
    float tone = mix(lam, toon, 0.72);
    float ax = length(vW.xz - uMugXZ);
    float ao = (1.0 - smoothstep(0.55, 1.1, ax)) * (1.0 - smoothstep(-0.4, 1.15, vW.y)) * 0.38;
    float tone2 = clamp(tone - ao, 0.0, 1.0);
    vec3 col = uWashC;
    float cov = 0.0;
    cov = max(cov, hatch(q, 78.0, ${H1S} * uUnit, 0.16, 1.0) * (1.0 - smoothstep(0.80, 0.90, tone2)));
    cov = max(cov, hatch(q, -38.0, ${H2S} * uUnit, 0.17, 2.0) * (1.0 - smoothstep(0.52, 0.63, tone2)));
    cov = max(cov, hatch(q, 21.0, ${H3S} * uUnit, 0.18, 3.0) * (1.0 - smoothstep(0.31, 0.41, tone2)));
    cov = max(cov, hatch(q, -71.0, ${H4S} * uUnit, 0.20, 4.0) * (1.0 - smoothstep(0.14, 0.23, tone2)));
    vec3 V = normalize(cameraPosition - vW);
    float spec = pow(max(dot(reflect(-L, N), V), 0.0), 26.0);
    cov *= 1.0 - 0.85 * smoothstep(0.18, 0.55, spec);
    col = mix(col, uPaperC, smoothstep(0.25, 0.65, spec) * 0.85);
    col = mix(col, uInkC, cov * 0.92);
    float facing = abs(dot(N, V));
    col = mix(col, uInkC, (1.0 - smoothstep(0.20, 0.42, facing)) * 0.88);
    col = grainPaper(col, q);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const bgVert = `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const bgFrag = `
  ${CHUNK}
  uniform vec2 uShadowC;
  uniform vec2 uShadowR;
  uniform vec2 uFrameA;
  uniform vec2 uFrameB;
  uniform float uUnit;
  float rule(vec2 q, vec2 a, vec2 b, float th, float amp, float seedK) {
    float wob = (sin(q.x * 0.011 + q.y * 0.017 + seedK * 3.1 + uSeed * 0.9)
               + 0.6 * sin(q.x * 0.027 - q.y * 0.021 - uSeed * 1.3)) * amp;
    vec2 cen = (a + b) * 0.5;
    vec2 hf = (b - a) * 0.5;
    vec2 dd = abs(q - cen + vec2(wob * 0.6, wob)) - hf;
    float sd = length(max(dd, vec2(0.0))) + min(max(dd.x, dd.y), 0.0);
    return 1.0 - smoothstep(th * 0.5 - 0.7, th * 0.5 + 0.7, abs(sd));
  }
  void main() {
    vec2 q = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
    vec3 col = uPaperC;
    vec2 inMask = step(uFrameA, q) * step(q, uFrameB);
    col *= 1.0 + 0.02 * inMask.x * inMask.y;
    float vg = length((q - uRes * 0.5) / uRes.y);
    col *= 0.952 + 0.055 * (1.0 - smoothstep(0.25, 1.2, vg));
    vec2 sp2 = (q - uShadowC) / uShadowR;
    float e = length(sp2);
    float smask = 1.0 - smoothstep(0.45, 1.0, e);
    float core = 1.0 - smoothstep(0.10, 0.62, e);
    float sh = hatch(q, -55.0, 15.0 * uUnit, 0.17, 6.0);
    float ink = clamp(smask * (0.15 + sh * 0.5) + core * 0.12, 0.0, 0.72);
    col = mix(col, uInkC, ink * 0.85);
    col = mix(col, uInkC, rule(q, uFrameA, uFrameB, 2.4 * uUnit, 1.5 * uUnit, 10.0) * 0.82);
    vec2 iA = uFrameA + vec2(7.0 * uUnit);
    vec2 iB = uFrameB - vec2(7.0 * uUnit);
    col = mix(col, uInkC, rule(q, iA, iB, 1.1 * uUnit, 1.2 * uUnit, 11.0) * 0.42);
    col = grainPaper(col, q);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const mugMat = new THREE.ShaderMaterial({
  vertexShader: mugVert,
  fragmentShader: mugFrag,
  uniforms: {
    uRes: { value: new THREE.Vector2(1, 1) },
    uSeed: { value: 0 },
    uUnit: { value: 1 },
    uInkC: { value: COL_INK },
    uPaperC: { value: COL_PAPER },
    uWashC: { value: COL_WASH },
    uLight: { value: LIGHT_DIR },
    uMugXZ: { value: new THREE.Vector2(0, 0) },
  },
});

const bgMat = new THREE.ShaderMaterial({
  vertexShader: bgVert,
  fragmentShader: bgFrag,
  uniforms: {
    uRes: { value: new THREE.Vector2(1, 1) },
    uSeed: { value: 0 },
    uUnit: { value: 1 },
    uInkC: { value: COL_INK },
    uPaperC: { value: COL_PAPER },
    uShadowC: { value: new THREE.Vector2(0, 0) },
    uShadowR: { value: new THREE.Vector2(150, 22) },
    uFrameA: { value: new THREE.Vector2(0, 0) },
    uFrameB: { value: new THREE.Vector2(0, 0) },
  },
  depthTest: false,
  depthWrite: false,
});

// Paper ground: a full-screen triangle behind everything.
const bgGeo = new THREE.BufferGeometry();
bgGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const bg = new THREE.Mesh(bgGeo, bgMat);
bg.frustumCulled = false;
bg.renderOrder = -1;
scene.add(bg);

// The still life: lathe body with foot, belly and a rim that opens into a dark cavity;
// a torus handle whose ends are buried in the wall; a shallow saucer underneath.
const bodyPts = [
  [0.001, -0.62], [0.4, -0.62], [0.53, -0.575], [0.63, -0.42], [0.745, -0.04],
  [0.78, 0.42], [0.735, 0.92], [0.7, 1.3], [0.715, 1.52], [0.72, 1.6],
  [0.665, 1.635], [0.6, 1.6], [0.565, 1.5], [0.545, 1.1], [0.545, 0.8],
  [0.42, 0.7], [0.001, 0.685],
].map(([x, y]) => new THREE.Vector2(x, y));
const saucerPts = [
  [0.001, -0.115], [0.52, -0.118], [0.7, -0.095], [1.02, -0.045], [1.26, 0.02],
  [1.35, 0.075], [1.315, 0.09], [1.14, 0.035], [0.72, -0.018], [0.34, -0.026],
  [0.001, -0.028],
].map(([x, y]) => new THREE.Vector2(x, y));

const mug = new THREE.Group();
const body = new THREE.Mesh(new THREE.LatheGeometry(bodyPts, 72), mugMat);
const handle = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.105, 18, 42), mugMat);
handle.position.set(0.72, 0.62, 0);
const saucer = new THREE.Mesh(new THREE.LatheGeometry(saucerPts, 72), mugMat);
saucer.position.y = -0.585;
mug.add(body, handle, saucer);
scene.add(mug);

let W = 2;
let H = 2;
let unit = 1;
const basePt = new THREE.Vector3();

function layout() {
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
  unit = H / 720;
  const visH = 2 * camera.position.z * Math.tan(camera.fov * 0.5 * Math.PI / 180);
  const mugFrac = camera.aspect < 1 ? 0.5 : MUG_X_FRAC;
  const mugX = (mugFrac - 0.5) * visH * camera.aspect;
  mug.position.set(mugX, 0.2, 0);
  for (const m of [mugMat, bgMat]) {
    m.uniforms.uRes.value.set(W, H);
    m.uniforms.uUnit.value = unit;
  }
  mugMat.uniforms.uMugXZ.value.set(mugX, 0);
  bgMat.uniforms.uFrameA.value.set(0.485 * W, 0.115 * H);
  bgMat.uniforms.uFrameB.value.set(Math.min(0.92 * W, W - 40), 0.9 * H);
  bgMat.uniforms.uShadowR.value.set(150 * unit, 22 * unit);
}

function turnAngle(t) {
  const K = TURN_KEYS;
  for (let i = 0; i < K.length - 1; i++) {
    const ta = K[i][0];
    const aa = K[i][1];
    const tb = K[i + 1][0];
    const ab = K[i + 1][1];
    if (t < tb || i === K.length - 2) {
      const u = Math.min(1, Math.max(0, (t - ta) / (tb - ta)));
      return aa + (ab - aa) * (u * u * (3 - 2 * u));
    }
  }
  return K[K.length - 1][1];
}

let lastBoil = '';
let lastTurn = '';

function draw(t) {
  const heading = turnAngle(t);
  mug.rotation.y = ((heading - 90) * Math.PI) / 180;
  const seed = Math.floor(t * BOIL_FPS);
  mugMat.uniforms.uSeed.value = seed;
  bgMat.uniforms.uSeed.value = seed;
  basePt.set(mug.position.x, -0.5, 0).project(camera);
  const bx = (basePt.x * 0.5 + 0.5) * W;
  const by = (1 - (basePt.y * 0.5 + 0.5)) * H;
  bgMat.uniforms.uShadowC.value.set(bx - 0.066 * W, by + 10 * unit);
  const boilText = String(Math.min(999, seed)).padStart(3, '0');
  if (boilText !== lastBoil) {
    boilEl.textContent = boilText;
    lastBoil = boilText;
  }
  const turnText = String(Math.round(((heading % 360) + 360) % 360)).padStart(3, '0');
  if (turnText !== lastTurn) {
    turnEl.textContent = turnText;
    lastTurn = turnText;
  }
  renderer.render(scene, camera);
}

new ResizeObserver(layout).observe(hero);
layout();

// The page clock latches when the fonts are ready, like the gate's clock.
let t0 = -1;
function frame(now) {
  const t = t0 < 0 ? 0 : Math.max(0, now - t0) / 1000;
  draw(t % LOOP);
  requestAnimationFrame(frame);
}
document.fonts.ready.then(() => {
  requestAnimationFrame(() => {
    t0 = performance.now();
  });
});
requestAnimationFrame(frame);
