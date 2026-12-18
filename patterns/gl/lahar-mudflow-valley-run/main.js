/**
 * Lahar — mudflow valley run.
 *
 * Scroll scrubs one progress value through three stages: a quiet ravine under a snow-capped
 * cone, a grey slurry surge running the ravine with its boulders, and the graded deposit fan
 * left on the valley floor. The mud is a second heightfield whose thickness is a pure function
 * of (x, z, progress); boulders ride the front, tumble, and settle graded; steam rises where
 * the front crosses the snow band. Everything renders from progress plus a clock in seconds.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CONE = { x: 0, z: -36 }; // summit axis of the volcano
const SNOW_LINE = 31; // altitude of the snowcap's lower edge
const MUD_START_Z = -30; // where the surge leaves the crater
const MUD_END_Z = 18; // where the front comes to rest
const SURGE_LIP = 3.0; // height of the moving front's lip
const ROCK_COUNT = 110;
const STEAM_COUNT = 420;
const CAM_STOPS = [
  { pos: [-30, 27, 12], look: [3, 20, -34] },
  { pos: [-24, 15, 28], look: [1, 11, -6] },
  { pos: [-18, 10, 44], look: [3, 4, 12] },
];
// ---------------------------------------------------------------------------------------------

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
function smooth(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
const frac = (v) => v - Math.floor(v);
const hash2 = (x, z) => frac(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453);
let seed = 9;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// --- Terrain ----------------------------------------------------------------------------------
function baseH(z) {
  return Math.max(0, 26 * (1 - (z + 62) / 96));
}
function coneH(x, z) {
  const r = Math.hypot(x - CONE.x, z - CONE.z);
  return 27 * Math.exp(-Math.pow(r / 27, 2.1)) - 9 * Math.exp(-Math.pow(r / 7, 4));
}
function channelW(z) {
  return 6 + Math.max(0, z + 26) * 0.14;
}
function ravine(x, z) {
  const r = Math.hypot(x - CONE.x, z - CONE.z);
  return -8.5 * Math.exp(-((x * x) / (channelW(z) * channelW(z))) * 0.9) * smooth(6, 26, r);
}
function H(x, z) {
  const r = Math.hypot(x - CONE.x, z - CONE.z);
  const n = 1.5 * Math.sin(x * 0.11 + 1.7) * Math.sin(z * 0.09 + 0.6) + 0.7 * Math.sin(x * 0.23 + 0.3) * Math.sin(z * 0.19 + 2.0);
  return Math.max(0.2, baseH(z) + coneH(x, z) + ravine(x, z) + n * smooth(9, 20, r));
}
function mudT(x, z, front, moving, dep) {
  if (z > front) return 0;
  const w = channelW(z);
  const edge = smooth(w + 2.4, w - 0.6, Math.abs(x));
  if (edge <= 0.001) return 0;
  const base = 2.0 * Math.exp(-((x * x) / (w * w)) * 0.5) * edge;
  const lip = SURGE_LIP * Math.exp(-Math.pow((z - (front - 1.8)) / 2.2, 2)) * moving;
  const lev = 1.4 * Math.exp(-Math.pow((Math.abs(x) - w * 0.85) / 1.6, 2)) * dep;
  return base + lip + lev;
}
function mudSurface(x, z, p) {
  const front = MUD_START_Z + (MUD_END_Z - MUD_START_Z) * p;
  const moving = smooth(0.05, 0.25, p) * (1 - smooth(0.82, 0.985, p));
  const dep = smooth(0.72, 1, p);
  const t = mudT(x, z, front, moving, dep);
  return t > 0.3 ? H(x, z) + Math.max(t - 0.18, 0.12) : H(x, z);
}

// --- Renderer, scene, camera ------------------------------------------------------------------
const stage = document.querySelector('[data-stage]');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#cfc9bd');
scene.fog = new THREE.Fog('#cfc9bd', 55, 165);

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 400);

scene.add(new THREE.HemisphereLight(0xdfd9cc, 0x57524a, 1.0));
const sun = new THREE.DirectionalLight(0xfff1dc, 0.9);
sun.position.set(-42, 58, 26);
scene.add(sun);

// --- Terrain mesh with baked ash / snow colours ----------------------------------------------
const terrGeo = new THREE.PlaneGeometry(96, 96, 104, 104);
terrGeo.rotateX(-Math.PI / 2);
terrGeo.translate(0, 0, -16);
{
  const pos = terrGeo.attributes.position;
  const arr = pos.array;
  for (let i = 0; i < arr.length; i += 3) {
    arr[i + 1] = H(arr[i], arr[i + 2]);
  }
  terrGeo.computeVertexNormals();
  const colours = new Float32Array(arr.length);
  const cAshA = new THREE.Color('#6d675e');
  const cAshB = new THREE.Color('#55514a');
  const cScorch = new THREE.Color('#443f38');
  const cRavine = new THREE.Color('#4b4741');
  const cSnow = new THREE.Color('#eef2f4');
  const c = new THREE.Color();
  for (let i = 0; i < arr.length; i += 3) {
    const x = arr[i];
    const z = arr[i + 2];
    const y = arr[i + 1];
    const n = hash2(x, z);
    c.copy(cAshA).lerp(cAshB, n * 0.85);
    const r = Math.hypot(x - CONE.x, z - CONE.z);
    c.lerp(cScorch, smooth(16, 7, r));
    const inRavine = smooth(channelW(z) + 1.5, channelW(z) - 1.5, Math.abs(x)) * smooth(8, 20, r);
    c.lerp(cRavine, inRavine * 0.8);
    c.lerp(cSnow, smooth(SNOW_LINE - 3, SNOW_LINE + 1.5, y + (n - 0.5) * 3));
    colours[i] = c.r;
    colours[i + 1] = c.g;
    colours[i + 2] = c.b;
  }
  terrGeo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
}
const terrain = new THREE.Mesh(
  terrGeo,
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0 })
);
terrain.frustumCulled = false;
scene.add(terrain);

// --- Mud heightfield --------------------------------------------------------------------------
const mudGeo = new THREE.PlaneGeometry(38, 58, 52, 72);
mudGeo.rotateX(-Math.PI / 2);
mudGeo.translate(0, 0, -3);
const mudPos = mudGeo.attributes.position;
const mudBase = mudPos.array.slice();
const mud = new THREE.Mesh(
  mudGeo,
    new THREE.MeshStandardMaterial({ color: 0x96928b, roughness: 0.3, metalness: 0.05 })
);
mud.frustumCulled = false;
scene.add(mud);

function stageParams(p) {
  return {
    front: MUD_START_Z + (MUD_END_Z - MUD_START_Z) * p,
    moving: smooth(0.05, 0.25, p) * (1 - smooth(0.82, 0.985, p)),
    dep: smooth(0.72, 1, p),
  };
}
let mudP = -1;
function updateMud(p) {
  const s = stageParams(p);
  const arr = mudPos.array;
  for (let i = 0; i < arr.length; i += 3) {
    const x = mudBase[i];
    const z = mudBase[i + 2];
    const t = mudT(x, z, s.front, s.moving, s.dep);
    arr[i + 1] = t > 0.3 ? H(x, z) + Math.max(t - 0.18, 0.12) : H(x, z) - 0.9;
  }
  mudPos.needsUpdate = true;
  mudGeo.computeVertexNormals();
}

// --- Boulders ---------------------------------------------------------------------------------
const rocks = new THREE.InstancedMesh(
  new THREE.IcosahedronGeometry(1, 0),
  new THREE.MeshStandardMaterial({ color: 0x57514a, roughness: 0.85, metalness: 0.04 }),
  ROCK_COUNT
);
rocks.frustumCulled = false;
scene.add(rocks);
const rockData = [];
for (let i = 0; i < ROCK_COUNT; i++) {
  const big = i < 10;
  const r = (big ? 1.15 : 0.4) + rnd() * (big ? 0.6 : 0.75);
  const hz = -27 + rnd() * 26;
  const hx = (rnd() * 2 - 1) * channelW(hz) * 0.7;
  const u = rnd();
  const sizeN = (r - 0.4) / 1.35;
  const fz = Math.min(22, MUD_END_Z - 9 + (1 - sizeN) * 24 * u);
  const fx = (rnd() * 2 - 1) * channelW(fz) * 1.05;
  rockData.push({
    r, hx, hz, u, fx, fz,
    spin: 0.4 + rnd() * 1.6,
    ax: rnd() * 2 - 1,
    ay: rnd() * 2 - 1,
    rot: rnd() * Math.PI * 2,
  });
}
const dummy = new THREE.Object3D();
function updateRocks(p, time) {
  const s = stageParams(p);
  const settle = smooth(0.8, 0.985, p);
  for (let i = 0; i < ROCK_COUNT; i++) {
    const d = rockData[i];
    const pickup = smooth(d.hz + 2, d.hz + 6, s.front);
    const rz = Math.min(s.front - 2 - d.u * 6.5, MUD_END_Z - 1);
    const rx = d.ax * channelW(rz) * 0.62;
    let x = lerp(d.hx, rx, pickup);
    let z = lerp(d.hz, rz, pickup);
    let y = lerp(H(d.hx, d.hz) + d.r * 0.35, mudSurface(rx, rz, p) + d.r * 0.5, pickup);
    x = lerp(x, d.fx, settle);
    z = lerp(z, d.fz, settle);
    y = lerp(y, mudSurface(d.fx, d.fz, p) + d.r * 0.45, settle);
    const ang = d.rot + d.spin * time * pickup * (1 - settle);
    dummy.position.set(x, y, z);
    dummy.rotation.set(ang * (0.6 + d.ax * 0.4), ang * 0.8, ang * (0.4 + d.ay * 0.3));
    dummy.scale.setScalar(d.r);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  rocks.instanceMatrix.needsUpdate = true;
}

// --- Steam ------------------------------------------------------------------------------------
const steamGeo = new THREE.BufferGeometry();
steamGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STEAM_COUNT * 3), 3));
const steamSeed = new Float32Array(STEAM_COUNT);
for (let i = 0; i < STEAM_COUNT; i++) steamSeed[i] = (i + 0.5) / STEAM_COUNT;
steamGeo.setAttribute('aSeed', new THREE.BufferAttribute(steamSeed, 1));
const steamMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uFront: { value: MUD_START_Z },
    uBaseY: { value: 40 },
    uWidth: { value: 5 },
    uScale: { value: 800 },
    uStrength: { value: 0.3 },
  },
  vertexShader: `
    attribute float aSeed;
    uniform float uTime;
    uniform float uFront;
    uniform float uBaseY;
    uniform float uWidth;
    uniform float uScale;
    varying float vLife;
    void main() {
      float speed = 0.10 + fract(aSeed * 13.7) * 0.08;
      float life = fract(uTime * speed + aSeed);
      vLife = life;
      float s1 = fract(aSeed * 7.31);
      float s2 = fract(aSeed * 3.17);
      vec3 p;
      p.x = (s1 * 2.0 - 1.0) * uWidth * (1.0 + life * 0.8) + sin(uTime * 0.7 + aSeed * 40.0) * 0.6 * life;
      p.y = uBaseY + life * (4.5 + s2 * 4.5);
      p.z = uFront - 1.0 - s2 * 3.0 - life * 1.2;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = (0.5 + 1.6 * life) * uScale / max(1.0, -mv.z);
    }
  `,
  fragmentShader: `
    uniform float uStrength;
    varying float vLife;
    void main() {
      float d = length(gl_PointCoord - vec2(0.5));
      float a = sin(3.14159 * vLife) * uStrength * smoothstep(0.5, 0.1, d);
      if (a < 0.01) discard;
      gl_FragColor = vec4(0.97, 0.95, 0.9, a * 0.4);
    }
  `,
  transparent: true,
  depthWrite: false,
});
const steam = new THREE.Points(steamGeo, steamMat);
steam.frustumCulled = false;
scene.add(steam);

function updateSteam(p, time) {
  const s = stageParams(p);
  const baseZ = Math.max(s.front - 1.5, MUD_START_Z + 1);
  const alt = mudSurface(0, baseZ, p);
  const onSnow = smooth(24, 30, alt);
  const surge = smooth(0.06, 0.3, p) * (1 - 0.55 * smooth(0.82, 1, p));
  const u = steamMat.uniforms;
  u.uTime.value = time;
  u.uFront.value = s.front;
  u.uBaseY.value = mudSurface(0, baseZ, p) + 0.5;
  u.uWidth.value = channelW(s.front) * 0.75;
  u.uStrength.value = onSnow * (0.25 + 0.85 * surge) + 0.6 * surge;
}

// --- Scroll choreography ----------------------------------------------------------------------
const chipLine = document.querySelector('[data-chip-line]');
const chipVal = document.querySelector('[data-chip-val]');
const notes = [...document.querySelectorAll('[data-note]')];
const page = { p: 0 };
function dwell(u) {
  const s = u * 2;
  const i = Math.min(1, Math.floor(s));
  const l = s - i;
  return (i + l * l * (3 - 2 * l)) / 2;
}
gsap.set(notes[0], { autoAlpha: 1 });
const tl = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate(self) {
      const p = self.progress;
      const q = Math.round(4 + 500 * smooth(0.15, 0.45, p) * (1 - smooth(0.72, 0.95, p)) + 40 * smooth(0.9, 1, p));
      chipLine.textContent = p < 0.3 ? 'Phase 01 · Quiet ravine' : p < 0.8 ? 'Phase 02 · The surge' : 'Phase 03 · Graded deposits';
      chipVal.textContent = `discharge ${String(q).padStart(3, '0')} m³/s`;
    },
  },
});
tl.to(page, { p: 1, duration: 1 }, 0);
tl.to(notes[0], { autoAlpha: 0, y: -12, duration: 0.08 }, 0.18)
  .fromTo(notes[1], { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.1 }, 0.24)
  .to(notes[1], { autoAlpha: 0, y: -12, duration: 0.08 }, 0.6)
  .fromTo(notes[2], { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.1 }, 0.66);

const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
function placeCamera(p) {
  const s = p * 2;
  const i = Math.min(1, Math.floor(s));
  const l = s - i;
  const a = CAM_STOPS[i];
  const b = CAM_STOPS[i + 1];
  camPos.set(lerp(a.pos[0], b.pos[0], l), lerp(a.pos[1], b.pos[1], l), lerp(a.pos[2], b.pos[2], l));
  camLook.set(lerp(a.look[0], b.look[0], l), lerp(a.look[1], b.look[1], l), lerp(a.look[2], b.look[2], l));
  camera.position.copy(camPos);
  camera.lookAt(camLook);
}
function setScales() {
  steamMat.uniforms.uScale.value = window.innerHeight / (2 * Math.tan((camera.fov * Math.PI) / 360));
}
setScales();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  setScales();
});

updateMud(0);
updateRocks(0, 0);
placeCamera(0);
renderer.render(scene, camera);

renderer.setAnimationLoop((tms) => {
  const time = tms / 1000;
  const p = dwell(page.p);
  if (p !== mudP) {
    updateMud(p);
    mudP = p;
  }
  updateRocks(p, time);
  updateSteam(p, time);
  placeCamera(p);
  renderer.render(scene, camera);
});
