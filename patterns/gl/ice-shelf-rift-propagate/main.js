/**
 * Ice shelf rift propagation. The shelf is two extruded slabs — near shore and future berg —
 * split by a jagged rift. Crack ribbons are flat quads whose half-width is grown in the vertex
 * shader from a per-segment birth time and a widening window, so a hairline at scroll 0 becomes
 * a branching, glowing race mid-way and an open bay once the berg drifts off. Everything is a
 * pure function of the scrubbed scroll progress.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6;                 // seconds the rift lags behind the scroll
const RACE_T0 = [0.08, 0.52];      // birth times spanned by the branches
const WIDEN_WINDOW = [0.3, 0.62];  // the main rift widens into a channel here
const CALVE_WINDOW = [0.58, 0.9];  // the berg drifts off across this window
const DRIFT_Z = 9;                 // how far the berg calves, metres
const DRIFT_X = 1.6;
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

let seed = 9;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/* the rift: a jagged polyline across the shelf (x right, z seaward) */
const RIFT = [[-22, -4.5], [-15.5, -1.5], [-9, -4.5], [-3, -0.5], [3, 2.5], [8.5, -0.5], [14, 2.5]];

/* --- renderer, scene, camera ---------------------------------------------------------------- */
const stage = document.querySelector('[data-stage]');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xdfe9f0, 48, 130);
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 400);
const lookTarget = new THREE.Vector3();

/* pale polar sky dome, matching the fog below the horizon */
const dome = new THREE.Mesh(
  new THREE.SphereGeometry(170, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color(0.66, 0.78, 0.86) },
      uHorizon: { value: new THREE.Color(0.93, 0.96, 0.97) },
      uBelow: { value: new THREE.Color(0.875, 0.914, 0.941) },
    },
    vertexShader: `varying vec3 vP;
void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uBelow;
varying vec3 vP;
void main() {
  float h = normalize(vP).y;
  vec3 sky = mix(uHorizon, uZenith, smoothstep(0.03, 0.5, h));
  gl_FragColor = vec4(mix(uBelow, sky, smoothstep(-0.04, 0.03, h)), 1.0);
}`,
  })
);
scene.add(dome);

scene.add(new THREE.HemisphereLight('#dfeaf4', '#9db4c4', 0.95));
const sun = new THREE.DirectionalLight('#fff3e2', 1.35);
sun.position.set(-20, 26, -14);
scene.add(sun);

/* --- dark sea --------------------------------------------------------------------------------- */
const ocean = new THREE.Mesh(
  new THREE.PlaneGeometry(150, 150),
  new THREE.MeshStandardMaterial({ color: '#0c3352', roughness: 0.35, metalness: 0.05 })
);
ocean.rotation.x = -Math.PI / 2;
ocean.position.set(5, -1.35, 4);
scene.add(ocean);

/* a soft cerulean glow welling up through the bay water */
const bayGlow = new THREE.Mesh(
  new THREE.CircleGeometry(10, 40),
  new THREE.MeshBasicMaterial({ color: '#46c8ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
);
bayGlow.rotation.x = -Math.PI / 2;
bayGlow.position.set(1, -1.3, 5);
scene.add(bayGlow);

/* --- the two slabs ------------------------------------------------------------------------------ */
function iceTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#e9f3f8';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 140; i++) {
    g.fillStyle = `rgba(186, 212, 226, ${0.05 + rnd() * 0.07})`;
    g.beginPath();
    g.arc(rnd() * 256, rnd() * 256, 4 + rnd() * 11, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 30; i++) {
    g.fillStyle = 'rgba(250, 253, 255, 0.2)';
    g.fillRect(rnd() * 256, rnd() * 256, 20 + rnd() * 60, 2 + rnd() * 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.09, 0.09);
  return tex;
}

const vec = (list) => list.map(([x, z]) => new THREE.Vector2(x, -z));
const NEAR_OUTLINE = [[16.5, -2], [15.5, -8], [9, -12.5], [-4, -13.2], [-15, -12], [-22, -7]];
const BERG_OUTLINE = [[-22.5, 3], [-20, 8.5], [-14, 12], [-4, 14], [6, 14.2], [13, 12], [16.5, 7], [17, 3.5]];

const extrudeOpts = { depth: 0.85, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 1, curveSegments: 4 };
const iceTopMat = new THREE.MeshStandardMaterial({ map: iceTexture(), roughness: 0.6, metalness: 0.02, side: THREE.DoubleSide });
const iceSideMat = new THREE.MeshStandardMaterial({ color: '#9fc9dc', roughness: 0.7, side: THREE.DoubleSide });

function slab(shapePts) {
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(vec(shapePts)), extrudeOpts);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -0.85, 0);
  return new THREE.Mesh(geo, [iceTopMat, iceSideMat]);
}

scene.add(slab([RIFT[0], ...RIFT.slice(1), ...NEAR_OUTLINE]));

const berg = new THREE.Group();
// The rift runs first and reversed, then the berg's outline: that order winds the caps the same
// way as the near shelf, so the berg is lit as ice and not inside out.
berg.add(slab([...[...RIFT].reverse(), ...BERG_OUTLINE]));
scene.add(berg);

/* --- crack ribbons ------------------------------------------------------------------------------ */
const crackVert = `attribute vec2 aPerp;
attribute float aSide;
attribute float aHalf;
attribute float aT0;
attribute float aGrow;
uniform float uP;
uniform float uWMul;
uniform vec2 uWiden;
varying float vBirth;
void main() {
  float birth = smoothstep(aT0, aT0 + 0.05, uP);
  float widen = mix(1.0, aGrow, smoothstep(uWiden.x, uWiden.y, uP));
  float halfW = aHalf * widen * birth * uWMul;
  vec3 p = position;
  p.x += aPerp.x * aSide * halfW;
  p.z += aPerp.y * aSide * halfW;
  vBirth = birth;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const darkFrag = `uniform vec3 uCol;
varying float vBirth;
void main() { gl_FragColor = vec4(uCol, 1.0); }`;
const glowFrag = `uniform float uA;
varying float vBirth;
void main() { gl_FragColor = vec4(0.275, 0.784, 1.0, uA * vBirth); }`;

const crackMat = new THREE.ShaderMaterial({
  uniforms: { uP: { value: 0 }, uWMul: { value: 1 }, uWiden: { value: new THREE.Vector2(WIDEN_WINDOW[0], WIDEN_WINDOW[1]) }, uCol: { value: new THREE.Vector3(0.02, 0.1, 0.17) } },
  vertexShader: crackVert,
  fragmentShader: darkFrag,
  side: THREE.DoubleSide,
});
const glowMat = new THREE.ShaderMaterial({
  uniforms: { uP: { value: 0 }, uWMul: { value: 1.9 }, uWiden: { value: new THREE.Vector2(WIDEN_WINDOW[0], WIDEN_WINDOW[1]) }, uA: { value: 0.16 } },
  vertexShader: crackVert,
  fragmentShader: glowFrag,
  side: THREE.DoubleSide,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});

const riftSegs = []; // logical segments, for the readout
function toGeometry(logs, y) {
  const n = logs.length;
  const pos = new Float32Array(n * 4 * 3);
  const side = new Float32Array(n * 4);
  const perp = new Float32Array(n * 4 * 2);
  const half = new Float32Array(n * 4);
  const t0 = new Float32Array(n * 4);
  const grow = new Float32Array(n * 4);
  const index = [];
  let v = 0;
  for (const s of logs) {
    const dx = s.b[0] - s.a[0];
    const dz = s.b[1] - s.a[1];
    const len = Math.hypot(dx, dz) || 1;
    const px = -dz / len;
    const pz = dx / len;
    for (const [x, z, sd] of [[s.a[0], s.a[1], -1], [s.a[0], s.a[1], 1], [s.b[0], s.b[1], -1], [s.b[0], s.b[1], 1]]) {
      pos.set([x, y, z], v * 3);
      side[v] = sd;
      perp.set([px, pz], v * 2);
      half[v] = s.half;
      t0[v] = s.t0;
      grow[v] = s.grow;
      v++;
    }
    index.push(v - 4, v - 3, v - 2, v - 3, v - 1, v - 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSide', new THREE.BufferAttribute(side, 1));
  g.setAttribute('aPerp', new THREE.BufferAttribute(perp, 2));
  g.setAttribute('aHalf', new THREE.BufferAttribute(half, 1));
  g.setAttribute('aT0', new THREE.BufferAttribute(t0, 1));
  g.setAttribute('aGrow', new THREE.BufferAttribute(grow, 1));
  g.setIndex(index);
  return g;
}

/* main rift: born before scroll 0, so stop 1 shows the hairline */
const trunkLog = [];
for (let i = 0; i < RIFT.length - 1; i++) {
  const len = Math.hypot(RIFT[i + 1][0] - RIFT[i][0], RIFT[i + 1][1] - RIFT[i][1]);
  trunkLog.push({ a: RIFT[i], b: RIFT[i + 1], half: 0.07, t0: -0.06, grow: 16 });
  riftSegs.push({ len, t0: -0.06 });
}

/* branches: two per interior rift point, one to each side, plus twigs */
const nearLog = [];
const bergLog = [];
for (let i = 1; i < RIFT.length - 1; i++) {
  const [px, pz] = RIFT[i];
  const dx = RIFT[i + 1][0] - RIFT[i - 1][0];
  const dz = RIFT[i + 1][1] - RIFT[i - 1][1];
  const dl = Math.hypot(dx, dz) || 1;
  const bx = dx / dl;
  const bz = dz / dl;
  for (const s of [1, -1]) {
    const ang = (0.85 + rnd() * 0.5) * s;
    const d1x = bx * Math.cos(ang) - bz * Math.sin(ang);
    const d1z = bx * Math.sin(ang) + bz * Math.cos(ang);
    const l1 = 3 + rnd() * 2.5;
    const m1 = [px + d1x * l1, pz + d1z * l1];
    const t0 = 0.08 + i * 0.055 + rnd() * 0.05;
    const seg = { a: [px, pz], b: m1, half: 0.035, t0, grow: 3 };
    riftSegs.push({ len: l1, t0 });
    (s > 0 ? bergLog : nearLog).push(seg);
    const e2 = (0.3 + rnd() * 0.4) * (rnd() < 0.5 ? 1 : -1);
    const d2x = d1x * Math.cos(e2) - d1z * Math.sin(e2);
    const d2z = d1x * Math.sin(e2) + d1z * Math.cos(e2);
    const l2 = 2 + rnd() * 1.5;
    const m2 = [m1[0] + d2x * l2, m1[1] + d2z * l2];
    riftSegs.push({ len: l2, t0: t0 + 0.06 });
    (s > 0 ? bergLog : nearLog).push({ a: m1, b: m2, half: 0.03, t0: t0 + 0.06, grow: 2.4 });
    if (rnd() < 0.7) {
      const mid = [px + d1x * l1 * 0.55, pz + d1z * l1 * 0.55];
      const tw = e2 + (1.1 + rnd() * 0.5) * (rnd() < 0.5 ? 1 : -1);
      const ltw = 1.2 + rnd() * 0.9;
      const mtx = d1x * Math.cos(tw) - d1z * Math.sin(tw);
      const mtz = d1x * Math.sin(tw) + d1z * Math.cos(tw);
      riftSegs.push({ len: ltw, t0: t0 + 0.12 });
      (s > 0 ? bergLog : nearLog).push({ a: mid, b: [mid[0] + mtx * ltw, mid[1] + mtz * ltw], half: 0.022, t0: t0 + 0.12, grow: 1.6 });
    }
  }
}

function crackMesh(logs, y, mat) {
  const m = new THREE.Mesh(toGeometry(logs, y), mat);
  m.frustumCulled = false;
  return m;
}
scene.add(crackMesh(trunkLog.concat(nearLog), 0.02, crackMat));
scene.add(crackMesh(trunkLog.concat(nearLog), 0.055, glowMat));
berg.add(crackMesh(trunkLog.concat(bergLog), 0.03, crackMat));
berg.add(crackMesh(trunkLog.concat(bergLog), 0.065, glowMat));

/* --- readouts ---------------------------------------------------------------------------------- */
const stageEl = document.querySelector('[data-chip-stage]');
const valEl = document.querySelector('[data-chip-val]');
const totalKm = riftSegs.reduce((s, r) => s + r.len, 0);

function applyScene(p) {
  crackMat.uniforms.uP.value = p;
  glowMat.uniforms.uP.value = p;
  glowMat.uniforms.uA.value = 0.16 + 0.08 * sstep(0.08, 0.3, p) * (1 - 0.5 * sstep(0.85, 1, p));

  const du = sstep(CALVE_WINDOW[0], CALVE_WINDOW[1], p);
  const e = 1 - (1 - du) ** 2;
  berg.position.set(DRIFT_X * e, 0, DRIFT_Z * e);
  berg.rotation.y = 0.14 * e;
  berg.rotation.x = 0.03 * e;

  bayGlow.material.opacity = 0.16 * sstep(0.4, 0.75, p);

  let revealed = 0;
  for (const r of riftSegs) revealed += r.len * sstep(r.t0, r.t0 + 0.05, p);
  const bergState = p < 0.58 ? 'ATTACHED' : p < 0.9 ? 'CALVING' : 'ADRIFT';
  stageEl.textContent = p < 0.25 ? '01 · HAIRLINE CRACK' : p < 0.62 ? '02 · BRANCHING RACE' : '03 · OPEN BAY';
  valEl.textContent = `RIFT ${String(Math.round(revealed)).padStart(3, '0')} KM · BERG ${bergState}`;
}

/* --- camera keys: near shore in front, berg beyond the bay -------------------------------------- */
const CAM = [
  { pos: new THREE.Vector3(-4.0, 8.5, -22.0), look: new THREE.Vector3(1.5, 0.0, 1.5) },
  { pos: new THREE.Vector3(-2.0, 11.5, -25.0), look: new THREE.Vector3(0.5, -0.3, 3.0) },
  { pos: new THREE.Vector3(1.0, 14.0, -28.5), look: new THREE.Vector3(1.0, -0.5, 6.0) },
];
function placeCamera(p) {
  const s = sstep(0, 1, p < 0.5 ? p * 2 : (p - 0.5) * 2);
  const a = p < 0.5 ? CAM[0] : CAM[1];
  const b = p < 0.5 ? CAM[1] : CAM[2];
  camera.position.lerpVectors(a.pos, b.pos, s);
  lookTarget.lerpVectors(a.look, b.look, s);
  camera.lookAt(lookTarget);
}

/* --- scrubbed timeline -------------------------------------------------------------------------- */
const state = { p: 0 };
const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});
timeline.to(state, { p: 1, ease: 'none' }, 0);

let appliedP = -1;
renderer.setAnimationLoop(() => {
  if (Math.abs(state.p - appliedP) > 0.0005) {
    appliedP = state.p;
    applyScene(appliedP);
  }
  placeCamera(state.p);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

applyScene(0);
