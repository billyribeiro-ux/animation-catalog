/**
 * Low-poly terrain flyover.
 *
 * The terrain is one plane displaced by layered value noise, given per-vertex height tints
 * and rendered flat-shaded so every facet catches the light. Lakes flood everything below
 * the water level, and instanced cone pines colonise the lower slopes. A scrubbed
 * ScrollTrigger rides the camera along a Catmull-Rom spline while a second spline carries
 * its look-at target, so the framing and the flight path are composed independently.
 * Distance fog is tuned to the sky horizon so the far terrain dissolves without a seam.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1;        // seconds the camera lags behind the scroll
const HEIGHT_GAIN = 9.0;  // amplitude of the main terrain noise
const RIDGE_GAIN = 6.5;   // amplitude of the low-frequency mountain mask
const WATER_LEVEL = 1.15; // terrain below this height floods
const TREE_COUNT = 260;
const FOG_COLOR = '#d5e6ee';
const FOG_NEAR = 42;
const FOG_FAR = 125;
const CAM_STOPS = [
  [-20, 8.4, 27],
  [-7, 9.6, 8],
  [9, 7.4, -9],
  [22, 10.8, -27],
];
const TARGET_STOPS = [
  [-11, 3.2, 11],
  [0, 3.6, -7],
  [15, 3.2, -23],
  [32, 5.5, -42],
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

// Deterministic value noise.
function hash2(ix, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n = n ^ (n >>> 16);
  return (n >>> 0) / 4294967295;
}
function vnoise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx);
  const sz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
function fbm(x, z) {
  let v = 0;
  let amp = 0.5;
  let f = 1;
  for (let o = 0; o < 4; o++) {
    v += amp * vnoise(x * f, z * f);
    amp *= 0.5;
    f *= 2.03;
  }
  return v;
}
function terrainH(x, z) {
  const base = fbm(x * 0.034 + 11.2, z * 0.034 + 4.7);
  const ridged = Math.max(0, fbm(x * 0.015 + 5.1, z * 0.015 + 8.3) - 0.5) * 2.0;
  return (base - 0.42) * HEIGHT_GAIN + ridged * RIDGE_GAIN;
}

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(new THREE.Color(FOG_COLOR), 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(FOG_COLOR);
scene.fog = new THREE.Fog(FOG_COLOR, FOG_NEAR, FOG_FAR);

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 420);

scene.add(new THREE.HemisphereLight('#cfe4f2', '#51684a', 0.85));
const sunLight = new THREE.DirectionalLight('#ffe2b0', 1.5);
sunLight.position.set(35, 55, -28);
scene.add(sunLight);

// Terrain: displaced plane, height-tinted vertex colors, flat shading via derivatives.
const SIZE = 115;
const SEG = 120;
const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
geo.rotateX(-Math.PI / 2);
const pos = geo.attributes.position;
const colors = new Float32Array(pos.count * 3);
const cSand = new THREE.Color('#d4bd8a');
const cGrass = new THREE.Color('#79a65e');
const cGrass2 = new THREE.Color('#517f4c');
const cRock = new THREE.Color('#8d8477');
const cSnow = new THREE.Color('#eef2f4');
const tmp = new THREE.Color();
for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i);
  const z = pos.getZ(i);
  const h = terrainH(x, z);
  pos.setY(i, h);
  const jitter = h + (fbm(x * 0.6 + 31, z * 0.6 + 17) - 0.5) * 0.9;
  if (jitter < WATER_LEVEL + 0.35) tmp.copy(cSand);
  else if (jitter < 2.6) tmp.lerpColors(cSand, cGrass, (jitter - WATER_LEVEL - 0.35) / (2.6 - WATER_LEVEL - 0.35));
  else if (jitter < 4.2) tmp.lerpColors(cGrass, cGrass2, (jitter - 2.6) / 1.6);
  else if (jitter < 6.2) tmp.lerpColors(cGrass2, cRock, (jitter - 4.2) / 2);
  else tmp.lerpColors(cRock, cSnow, Math.min(1, (jitter - 6.2) / 2.2));
  colors[i * 3] = tmp.r;
  colors[i * 3 + 1] = tmp.g;
  colors[i * 3 + 2] = tmp.b;
}
geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
geo.computeVertexNormals();
const terrain = new THREE.Mesh(
  geo,
  new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 })
);
scene.add(terrain);

// Lakes: one flat plane; terrain below WATER_LEVEL floods.
const water = new THREE.Mesh(
  new THREE.PlaneGeometry(SIZE + 20, SIZE + 20),
  new THREE.MeshStandardMaterial({ color: '#2f6f79', roughness: 0.38, metalness: 0.05 })
);
water.rotation.x = -Math.PI / 2;
water.position.y = WATER_LEVEL - 0.05;
scene.add(water);

// Pines on the lower slopes.
let seed = 41;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const trees = new THREE.InstancedMesh(
  new THREE.ConeGeometry(0.55, 1.9, 5),
  new THREE.MeshStandardMaterial({ color: '#2f5d3c', flatShading: true, roughness: 1 }),
  TREE_COUNT
);
const dummy = new THREE.Object3D();
let placed = 0;
while (placed < TREE_COUNT) {
  const x = (random() - 0.5) * (SIZE - 12);
  const z = (random() - 0.5) * (SIZE - 12);
  const h = terrainH(x, z);
  if (h < WATER_LEVEL + 0.45 || h > 6.4) continue;
  const s = 0.7 + random() * 0.9;
  dummy.position.set(x, h + 0.85 * s, z);
  dummy.scale.set(s, s, s);
  dummy.rotation.y = random() * Math.PI;
  dummy.updateMatrix();
  trees.setMatrixAt(placed, dummy.matrix);
  placed++;
}
trees.frustumCulled = false;
scene.add(trees);

// Sky dome: raw gradient whose bottom stop equals the fog colour, so there is no seam.
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vec3 d = normalize(vDir);
      float h = clamp(d.y, 0.0, 1.0);
      vec3 col = mix(vec3(0.835, 0.902, 0.933), vec3(0.510, 0.718, 0.855), pow(h, 0.75));
      float sun = pow(max(dot(d, normalize(vec3(0.42, 0.5, -0.42))), 0.0), 30.0);
      col += vec3(1.0, 0.88, 0.7) * sun * 0.5;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(170, 24, 12), skyMat);
sky.renderOrder = -1;
scene.add(sky);

// Scroll scrubs one value; position and look-at each ride their own spline.
const state = { progress: 0 };
const smooth01 = (x) => x * x * (3 - 2 * x);
const camPath = new THREE.CatmullRomCurve3(CAM_STOPS.map((s) => new THREE.Vector3(...s)), false, 'centripetal');
const targetPath = new THREE.CatmullRomCurve3(TARGET_STOPS.map((s) => new THREE.Vector3(...s)), false, 'centripetal');

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

const camPos = new THREE.Vector3();
const tgtPos = new THREE.Vector3();
renderer.setAnimationLoop(() => {
  const p = smooth01(state.progress);
  camPath.getPointAt(p, camPos);
  targetPath.getPointAt(p, tgtPos);
  // never let the flight path dip into a ridge
  const clear = terrainH(camPos.x, camPos.z) + 2.6;
  if (camPos.y < clear) camPos.y = clear;
  camera.position.copy(camPos);
  camera.lookAt(tgtPos);
  const elev = Math.max(0, Math.round((camPos.y - WATER_LEVEL) * 40));
  readout.textContent = 'ELEV ' + String(elev).padStart(3, '0') + ' m';
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
