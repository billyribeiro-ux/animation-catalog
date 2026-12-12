/**
 * Liquefaction ground ripple. Scroll progress drives one scrubbed value; every visible state
 * is a pure function of it: the soil's wave field, each building's sink and lean, the sand
 * boils that rise as the surface sets and the grains they throw. The ground mesh is displaced
 * on the CPU and re-normalised only when progress moves, so settled frames are stable.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6;                // seconds the scene lags behind the scroll
const LIQUEFY_IN = [0.08, 0.3];   // shake grows across this scroll window
const LIQUEFY_OUT = [0.58, 0.84]; // surface sets across this scroll window
const MOUND_IN = [0.6, 0.92];     // sand boils rise across this scroll window
const WAVE_AMP = 1.55;            // peak ripple height, metres
const EPICENTRE = [5, -2];        // where the ripples radiate from
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

let seed = 41;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/* sand boil sites: cone radius and height */
const BOILS = [
  { x: -2.5, z: 4.3, r: 1.7, h: 1.05 },
  { x: 2.0, z: -4.6, r: 1.5, h: 0.9 },
  { x: 8.5, z: 3.9, r: 1.9, h: 1.3 },
  { x: 13.0, z: -4.3, r: 1.4, h: 0.85 },
  { x: 6.0, z: 5.2, r: 1.6, h: 1.0 },
  { x: 16.0, z: 3.2, r: 1.35, h: 0.8 },
  { x: 10.5, z: 1.8, r: 1.5, h: 1.05 },
  { x: 0.5, z: -1.5, r: 1.4, h: 0.95 },
];

function groundH(x, z, p) {
  const shake = sstep(LIQUEFY_IN[0], LIQUEFY_IN[1], p) * (1 - sstep(LIQUEFY_OUT[0], LIQUEFY_OUT[1], p));
  const d = Math.hypot(x - EPICENTRE[0], z - EPICENTRE[1]);
  let h = 0;
  if (shake > 0.001) {
    const ring = Math.sin(d * 0.85 - p * 26);
    const swell = Math.sin(x * 0.35 + z * 0.22 + p * 9);
    h += shake * WAVE_AMP * Math.exp(-d * 0.028) * (0.72 * ring + 0.5 * swell);
    h += shake * 0.15 * Math.sin(x * 1.7 + p * 61) * Math.sin(z * 1.9 - p * 47);
  }
  return h;
}

/* --- renderer, scene, camera ---------------------------------------------------------------- */
const stage = document.querySelector('[data-stage]');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x54485a, 24, 58);
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 300);
const lookTarget = new THREE.Vector3();

/* sky dome: dusk gradient whose below-horizon colour matches the fog */
const dome = new THREE.Mesh(
  new THREE.SphereGeometry(140, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color(0.075, 0.11, 0.17) },
      uWarm: { value: new THREE.Color(0.62, 0.36, 0.24) },
      uBelow: { value: new THREE.Color(0.33, 0.283, 0.353) },
    },
    vertexShader: `varying vec3 vP;
void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uZenith; uniform vec3 uWarm; uniform vec3 uBelow;
varying vec3 vP;
void main() {
  float h = normalize(vP).y;
  vec3 sky = mix(uWarm, uZenith, smoothstep(0.02, 0.45, h));
  gl_FragColor = vec4(mix(uBelow, sky, smoothstep(-0.05, 0.02, h)), 1.0);
}`,
  })
);
scene.add(dome);

scene.add(new THREE.HemisphereLight('#3d4c68', '#20262e', 1.0));
const sun = new THREE.DirectionalLight('#ffb37a', 1.8);
sun.position.set(-18, 8, -5);
scene.add(sun);

/* --- ground: asphalt street baked into one texture, displaced per stop ----------------------- */
function groundTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#424a54';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 700; i++) {
    const v = 40 + Math.floor(rnd() * 40);
    g.fillStyle = `rgba(${v}, ${v + 6}, ${v + 14}, 0.14)`;
    g.fillRect(rnd() * 512, rnd() * 512, 2 + rnd() * 5, 2 + rnd() * 5);
  }
  // road band (street runs along world X), sidewalks and kerbs
  g.fillStyle = '#555c66';
  g.fillRect(0, 256 - 34, 512, 68);
  g.fillStyle = '#606772';
  g.fillRect(0, 256 - 44, 512, 10);
  g.fillRect(0, 256 + 34, 512, 10);
  g.fillStyle = '#767e88';
  g.fillRect(0, 256 - 35, 512, 2);
  g.fillRect(0, 256 + 33, 512, 2);
  // centre dashes
  g.fillStyle = '#c8a35c';
  for (let x = 8; x < 512; x += 48) g.fillRect(x, 255, 24, 3);
  // a zebra crossing
  g.fillStyle = 'rgba(222, 226, 231, 0.85)';
  for (let i = 0; i < 6; i++) g.fillRect(296 + i * 15, 256 - 26, 9, 52);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const groundGeo = new THREE.PlaneGeometry(64, 64, 88, 88);
const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ map: groundTexture(), roughness: 0.95 }));
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

/* --- buildings ------------------------------------------------------------------------------- */
function facadeTextures(litRatio) {
  const albedo = document.createElement('canvas');
  albedo.width = 128;
  albedo.height = 128;
  const glow = document.createElement('canvas');
  glow.width = 128;
  glow.height = 128;
  const a = albedo.getContext('2d');
  const g = glow.getContext('2d');
  a.fillStyle = '#3a4560';
  a.fillRect(0, 0, 128, 128);
  a.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 5; i++) a.fillRect(i * 26 + 4, 0, 2, 128);
  g.fillStyle = '#000';
  g.fillRect(0, 0, 128, 128);
  const cols = 6;
  const rows = 5;
  const cw = 128 / cols;
  const ch = 128 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw + 4;
      const y = r * ch + 4;
      const w = cw - 8;
      const h = ch - 8;
      if (rnd() < litRatio) {
        const warm = 0.7 + rnd() * 0.3;
        a.fillStyle = `rgb(${Math.round(255 * warm)}, ${Math.round(205 * warm)}, ${Math.round(150 * warm)})`;
        a.fillRect(x, y, w, h);
        g.fillStyle = `rgba(255, 190, 120, ${0.55 + rnd() * 0.45})`;
        g.fillRect(x, y, w, h);
      } else {
        a.fillStyle = rnd() < 0.5 ? '#1d2432' : '#232c3e';
        a.fillRect(x, y, w, h);
      }
    }
  }
  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  const glowMap = new THREE.CanvasTexture(glow);
  glowMap.colorSpace = THREE.SRGBColorSpace;
  return { map, glowMap };
}

const BUILD_SPECS = [
  // x, z, w, d, h, sink(m), lean(rad), phase(0..0.7)
  [-13.5, 9.5, 3.2, 3.2, 4.2, 1.1, 0.055, 0.55],
  [-8.0, 10.5, 3.6, 3.0, 6.0, 1.6, 0.075, 0.2],
  [-2.5, 9.0, 2.8, 2.8, 3.4, 0.9, 0.05, 0.7],
  [3.0, 10.0, 3.4, 3.4, 7.6, 2.1, 0.085, 0.35],
  [8.5, 9.2, 3.0, 2.6, 5.2, 1.4, 0.062, 0.1],
  [14.0, 10.4, 3.8, 3.2, 8.8, 1.9, 0.07, 0.45],
  [-11.0, -9.0, 3.4, 3.0, 6.8, 1.5, 0.068, 0.3],
  [-5.0, -9.8, 3.0, 3.0, 4.6, 1.0, 0.052, 0.65],
  [0.5, -8.6, 3.6, 3.2, 9.4, 2.0, 0.08, 0.15],
  [6.0, -9.6, 3.2, 2.8, 6.2, 1.5, 0.066, 0.5],
  [11.5, -8.8, 3.4, 3.4, 7.4, 1.7, 0.072, 0.25],
  [16.5, -9.6, 3.0, 2.6, 5.0, 1.2, 0.058, 0.6],
];

const buildings = [];
for (const [x, z, w, d, h, sink, lean, phase] of BUILD_SPECS) {
  const { map, glowMap } = facadeTextures(0.28 + rnd() * 0.16);
  for (const t of [map, glowMap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(w / 3.2, h / 3.2);
  }
  const wall = new THREE.MeshStandardMaterial({
    map,
    emissiveMap: glowMap,
    emissive: '#ffc79a',
    emissiveIntensity: 1.15,
    roughness: 0.85,
    metalness: 0.05,
  });
  const roof = new THREE.MeshStandardMaterial({ color: '#1a2028', roughness: 0.92 });
  const geo = new THREE.BoxGeometry(w, h, d);
  geo.translate(0, h / 2, 0); // pivot at the base so sinking and leaning read as foundations
  const mesh = new THREE.Mesh(geo, [wall, wall, roof, roof, wall, wall]);
  mesh.position.set(x, 0, z);
  scene.add(mesh);
  buildings.push({ mesh, x, z, sink, lean, phase, rz: (rnd() - 0.5) * 0.05, sinkNow: 0 });
}

/* --- street lamps ----------------------------------------------------------------------------- */
const LAMP_SPOTS = [[-4, 3.8], [3, -3.9], [10, 3.8], [16.5, -3.9]];
const lamps = [];
LAMP_SPOTS.forEach(([x, z], i) => {
  const group = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.08, 3.4, 8),
    new THREE.MeshStandardMaterial({ color: '#22282f', roughness: 0.7 })
  );
  pole.position.y = 1.7;
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 10, 10),
    new THREE.MeshStandardMaterial({ color: '#3a2f22', emissive: '#ffb46a', emissiveIntensity: 2.4 })
  );
  bulb.position.y = 3.5;
  group.add(pole, bulb);
  if (i === 1 || i === 2) {
    const pl = new THREE.PointLight('#ff9d55', 26, 22, 2);
    pl.position.y = 3.4;
    group.add(pl);
  }
  group.position.set(x, 0, z);
  scene.add(group);
  lamps.push({ group, x, z });
});

/* --- sand boils and their grains --------------------------------------------------------------- */
const boilCones = [];
const boilMouths = [];
for (const b of BOILS) {
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(b.r, b.h, 20),
    new THREE.MeshStandardMaterial({ color: '#a3835e', roughness: 1, flatShading: true })
  );
  const mouth = new THREE.Mesh(
    new THREE.CircleGeometry(b.r * 0.45, 20),
    new THREE.MeshStandardMaterial({ color: '#1d140c', roughness: 1 })
  );
  mouth.rotation.x = -Math.PI / 2;
  cone.visible = mouth.visible = false;
  scene.add(cone, mouth);
  boilCones.push(cone);
  boilMouths.push(mouth);
}

const grains = [];
for (let bi = 0; bi < BOILS.length; bi++) {
  for (let i = 0; i < 30; i++) {
    grains.push({ bi, th: rnd() * Math.PI * 2, r: 0.5 + rnd() * 1.8, hf: 0.7 + rnd() * 1.5, s: rnd() });
  }
}
const grainGeo = new THREE.BufferGeometry();
grainGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(grains.length * 3), 3));
const grainMat = new THREE.PointsMaterial({ color: '#4a3620', size: 0.2 });
const grainPts = new THREE.Points(grainGeo, grainMat);
grainPts.frustumCulled = false;
scene.add(grainPts);

/* --- readouts ---------------------------------------------------------------------------------- */
const stageEl = document.querySelector('[data-chip-stage]');
const valEl = document.querySelector('[data-chip-val]');

/* --- apply a progress value to everything it drives -------------------------------------------- */
function applyScene(p) {
  const pos = groundGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setZ(i, groundH(pos.getX(i), -pos.getY(i), p));
  }
  pos.needsUpdate = true;
  groundGeo.computeVertexNormals();

  for (const b of buildings) {
    const sinkT = sstep(0.1 + 0.15 * b.phase, 0.55 + 0.15 * b.phase, p);
    const tiltT = sstep(0.16 + 0.18 * b.phase, 0.66 + 0.18 * b.phase, p);
    b.sinkNow = b.sink * sinkT;
    b.mesh.position.y = groundH(b.x, b.z, p) - b.sinkNow;
    b.mesh.rotation.x = -Math.sign(b.z) * b.lean * tiltT;
    b.mesh.rotation.z = b.rz * tiltT;
  }

  for (const lamp of lamps) lamp.group.position.y = groundH(lamp.x, lamp.z, p);

  const mt = sstep(MOUND_IN[0], MOUND_IN[1], p);
  const tips = BOILS.map((b) => groundH(b.x, b.z, p));
  BOILS.forEach((b, i) => {
    const on = mt > 0.01;
    boilCones[i].visible = on;
    boilMouths[i].visible = on;
    boilCones[i].scale.setScalar(Math.max(mt, 0.001));
    boilCones[i].position.set(b.x, tips[i] + mt * b.h * 0.5 - 0.02, b.z);
    boilMouths[i].position.set(b.x, tips[i] + mt * b.h + 0.015, b.z);
  });

  const u = clamp01((p - 0.64) / 0.34);
  grainMat.size = 0.2 * sstep(0.6, 0.7, p);
  const gp = grainGeo.attributes.position;
  grains.forEach((gr, i) => {
    const uu = clamp01((u - gr.s * 0.6) / (1 - gr.s * 0.6));
    const rad = gr.r * uu;
    const b = BOILS[gr.bi];
    const surface = tips[gr.bi] + mt * b.h * (1 - clamp01(rad / (b.r * 1.15)));
    gp.setXYZ(
      i,
      b.x + Math.cos(gr.th) * rad,
      surface + gr.hf * 4 * uu * (1 - uu) * mt,
      b.z + Math.sin(gr.th) * rad
    );
  });
  gp.needsUpdate = true;

  const meanSink = buildings.reduce((s, b) => s + b.sinkNow, 0) / buildings.length;
  stageEl.textContent = p < 0.22 ? '01 · INTACT STREET' : p < 0.62 ? '02 · SOIL LIQUEFIED' : '03 · SETTLED · SAND BOILS';
  valEl.textContent = `SETTLEMENT ${meanSink.toFixed(1)} M`;
}

/* --- camera keys: the subject stays right of the copy panel at every stop ----------------------- */
const CAM = [
  { pos: new THREE.Vector3(-13.0, 8.0, 20.0), look: new THREE.Vector3(5.0, 0.8, -2.0) },
  { pos: new THREE.Vector3(-11.0, 6.6, 17.5), look: new THREE.Vector3(5.5, 0.2, -2.2) },
  { pos: new THREE.Vector3(-15.0, 9.8, 22.0), look: new THREE.Vector3(5.0, -0.2, -2.6) },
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
