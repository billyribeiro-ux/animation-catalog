/**
 * Time of day. The scroll is the clock: the sun arcs across a shader sky from a peach dawn to
 * a starry dusk while the key light, hemisphere fill, fog, hillside colour and the star field
 * all sample the same ramps, and the rail keeps local time. Sky colours are passed to the
 * shader as raw sRGB vectors and to the fog through setRGB(…, SRGBColorSpace), so the lit
 * ground fades into exactly the sky band it meets — no horizon seam.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the sky lags behind the scroll
const SKY_KEYS = [
  { top: '#7b86c9', horizon: '#f4c09a', sun: '#ffd2a0', glow: 1.0 },
  { top: '#6fa9de', horizon: '#dce9ee', sun: '#fff3da', glow: 0.6 },
  { top: '#4a89d4', horizon: '#d2e5ef', sun: '#fff8e8', glow: 0.5 },
  { top: '#5e6cae', horizon: '#f2a75f', sun: '#ff9a52', glow: 0.95 },
  { top: '#251f52', horizon: '#c65f3e', sun: '#ff7a45', glow: 1.15 },
];
const LIGHT_KEYS = [
  { sun: '#ffc9a0', sunI: 0.85, hemi: '#8f9cd8', hemiI: 0.55, ground: '#5d6b58', ambient: 0.16 },
  { sun: '#ffedd2', sunI: 1.2, hemi: '#bcd8ee', hemiI: 0.75, ground: '#6f9455', ambient: 0.2 },
  { sun: '#fff6e4', sunI: 1.35, hemi: '#cfe4f2', hemiI: 0.85, ground: '#77a05e', ambient: 0.24 },
  { sun: '#ffb066', sunI: 1.05, hemi: '#d8a878', hemiI: 0.6, ground: '#8a7a4c', ambient: 0.2 },
  { sun: '#ff8448', sunI: 0.7, hemi: '#5a4a8a', hemiI: 0.4, ground: '#46425a', ambient: 0.14 },
];
const STAR_KEYS = [0.5, 0, 0, 0.05, 1]; // star opacity at each stop; stars live at the ends of the day
const CLOCK_START = 340; // minutes past midnight at the first stop (05:40)
const CLOCK_END = 1160; // minutes past midnight at the last stop (19:20)
// ---------------------------------------------------------------------------------------------

const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const hexToVec = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};
const ramp = (values) => values.map(hexToVec);
const TOPS = ramp(SKY_KEYS.map((k) => k.top));
const HORIZONS = ramp(SKY_KEYS.map((k) => k.horizon));
const SUNCOLS = ramp(SKY_KEYS.map((k) => k.sun));
const GLOWS = SKY_KEYS.map((k) => k.glow);
const SUNLIGHTS = ramp(LIGHT_KEYS.map((k) => k.sun));
const SUN_INTS = LIGHT_KEYS.map((k) => k.sunI);
const HEMIS = ramp(LIGHT_KEYS.map((k) => k.hemi));
const HEMI_INTS = LIGHT_KEYS.map((k) => k.hemiI);
const GROUNDS = ramp(LIGHT_KEYS.map((k) => k.ground));
const AMBIENTS = LIGHT_KEYS.map((k) => k.ambient);

function sampleVec(list, t, out) {
  const x = clamp01(t) * (list.length - 1);
  const i = Math.min(list.length - 2, Math.floor(x));
  return out.lerpVectors(list[i], list[i + 1], x - i);
}
function sampleNum(list, t) {
  const x = clamp01(t) * (list.length - 1);
  const i = Math.min(list.length - 2, Math.floor(x));
  return list[i] + (list[i + 1] - list[i]) * (x - i);
}

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const fog = new THREE.Fog(SKY_KEYS[0].horizon, 60, 310);
scene.fog = fog;
scene.background = new THREE.Color(SKY_KEYS[0].horizon);
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 1200);
camera.position.set(0, 7.5, 52);

// Sky dome: a gradient plus a sun disc drawn in the shader, untouched by scene fog.
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    uTop: { value: hexToVec(SKY_KEYS[0].top) },
    uHorizon: { value: hexToVec(SKY_KEYS[0].horizon) },
    uSunColor: { value: hexToVec(SKY_KEYS[0].sun) },
    uSunDir: { value: new THREE.Vector3(1, 0.1, -0.4).normalize() },
    uGlow: { value: 1 },
  },
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vDir;
    uniform vec3 uTop;
    uniform vec3 uHorizon;
    uniform vec3 uSunColor;
    uniform vec3 uSunDir;
    uniform float uGlow;
    void main() {
      vec3 dir = normalize(vDir);
      vec3 col = mix(uHorizon, uTop, pow(clamp(dir.y, 0.0, 1.0), 0.62));
      float sun = max(dot(dir, normalize(uSunDir)), 0.0);
      col += uSunColor * (pow(sun, 900.0) * 1.25 + pow(sun, 16.0) * 0.32 * uGlow);
      col = mix(col, uHorizon * 0.55, smoothstep(0.0, -0.16, dir.y));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.SphereGeometry(480, 32, 18), skyMat));

// Rolling low-poly hills, flattened along the view corridor.
const hill = (x, z) => {
  const base =
    Math.sin(x * 0.017) * Math.cos(z * 0.019) * 5.5 +
    Math.sin(x * 0.043 + z * 0.031) * 2.1 +
    Math.cos(x * 0.009 - z * 0.013) * 3.4;
  const flat = THREE.MathUtils.smoothstep(Math.hypot(x, z - 14), 12, 52);
  return base * (0.16 + 0.84 * flat);
};
const groundGeo = new THREE.PlaneGeometry(620, 620, 104, 104);
groundGeo.rotateX(-Math.PI / 2);
const groundPos = groundGeo.attributes.position;
for (let i = 0; i < groundPos.count; i++) groundPos.setY(i, hill(groundPos.getX(i), groundPos.getZ(i)));
groundGeo.computeVertexNormals();
const groundMat = new THREE.MeshStandardMaterial({ color: LIGHT_KEYS[2].ground, roughness: 1, flatShading: true });
scene.add(new THREE.Mesh(groundGeo, groundMat));

let seed = 21;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Pine silhouettes around the corridor.
const pines = new THREE.InstancedMesh(
  new THREE.ConeGeometry(1.3, 4.6, 5),
  new THREE.MeshStandardMaterial({ color: '#2f3a30', roughness: 1, flatShading: true }),
  110
);
const dummy = new THREE.Object3D();
let placed = 0;
while (placed < 110) {
  const side = rnd() > 0.5 ? 1 : -1;
  const x = side * (16 + rnd() * 116);
  const z = 30 - rnd() * 190;
  if (Math.hypot(x, z - 14) < 26) continue;
  const s = 0.8 + rnd() * 1.7;
  dummy.position.set(x, hill(x, z) + 2.3 * s, z);
  dummy.scale.setScalar(s);
  dummy.rotation.y = rnd() * Math.PI;
  dummy.updateMatrix();
  pines.setMatrixAt(placed, dummy.matrix);
  placed++;
}
pines.frustumCulled = false;
scene.add(pines);

// Standing stones near the corridor for the mid-ground to frame.
[[-9, -26, 9], [9.5, -34, 11], [-15, -44, 8], [14, -52, 10.5], [-5, -58, 8.5]].forEach(([x, z, h]) => {
  const stone = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, h, 1.3),
    new THREE.MeshStandardMaterial({ color: '#3d414c', roughness: 0.85, flatShading: true })
  );
  stone.position.set(x, hill(x, z) + h / 2 - 0.5, z);
  stone.rotation.set(0.02, 0.4 * Math.sign(x), 0.05 * Math.sign(x));
  scene.add(stone);
});

// A star dome; its opacity is keyed to the same clock.
const starPos = new Float32Array(520 * 3);
for (let i = 0; i < 520; i++) {
  const az = rnd() * Math.PI * 2;
  const el = 0.08 + rnd() * 1.45;
  starPos[i * 3] = Math.cos(az) * Math.cos(el) * 468;
  starPos[i * 3 + 1] = Math.sin(el) * 468;
  starPos[i * 3 + 2] = Math.sin(az) * Math.cos(el) * 468;
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const starMat = new THREE.PointsMaterial({
  color: '#e9edff',
  size: 2.6,
  map: softDisc(),
  transparent: true,
  opacity: 0,
  depthWrite: false,
  fog: false,
});
const stars = new THREE.Points(starGeo, starMat);
stars.frustumCulled = false;
scene.add(stars);

function softDisc() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.8)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

const keyLight = new THREE.DirectionalLight(LIGHT_KEYS[2].sun, LIGHT_KEYS[2].sunI);
keyLight.position.set(80, 90, -50);
scene.add(keyLight);
const hemi = new THREE.HemisphereLight(LIGHT_KEYS[2].hemi, '#4a4038', LIGHT_KEYS[2].hemiI);
scene.add(hemi);
const ambient = new THREE.AmbientLight('#ffffff', LIGHT_KEYS[2].ambient);
scene.add(ambient);

// One timeline spans the track: progress 0-1 plus the caption fades; the rail keeps local time.
const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const minutes = CLOCK_START + (CLOCK_END - CLOCK_START) * self.progress;
      readout.textContent = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(Math.floor(minutes % 60)).padStart(2, '0')}`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

captions.forEach((caption, index) => {
  const stop = index / (captions.length - 1);
  const first = index === 0;
  const last = index === captions.length - 1;
  if (first) gsap.set(caption, { autoAlpha: 1 });
  else
    timeline.fromTo(
      caption,
      { autoAlpha: 0, yPercent: 18 },
      { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out' },
      Math.max(0.02, stop - 0.1)
    );
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -14, duration: 0.07, ease: 'power2.in' }, stop + 0.14);
});

const sunDir = new THREE.Vector3();
const topV = new THREE.Vector3();
const horV = new THREE.Vector3();
const sunColV = new THREE.Vector3();
const tmpV = new THREE.Vector3();
const setSRGB = (target, v) => target.setRGB(v.x, v.y, v.z, THREE.SRGBColorSpace);

renderer.setAnimationLoop(() => {
  const t = state.progress;

  // Sky, fog and background move as one pair so the horizon never seams.
  sampleVec(TOPS, t, topV);
  sampleVec(HORIZONS, t, horV);
  sampleVec(SUNCOLS, t, sunColV);
  const u = skyMat.uniforms;
  u.uTop.value.copy(topV);
  u.uHorizon.value.copy(horV);
  u.uSunColor.value.copy(sunColV);
  u.uGlow.value = sampleNum(GLOWS, t);
  sunDir.set(Math.cos(t * Math.PI) * 0.4, Math.sin(t * Math.PI) * 0.85 + 0.08, -0.9).normalize();
  u.uSunDir.value.copy(sunDir);
  setSRGB(fog.color, horV);
  scene.background.copy(fog.color);

  // Lights and surfaces follow the same clock.
  sampleVec(SUNLIGHTS, t, tmpV);
  setSRGB(keyLight.color, tmpV);
  keyLight.intensity = sampleNum(SUN_INTS, t);
  keyLight.position.copy(sunDir).multiplyScalar(150);
  sampleVec(HEMIS, t, tmpV);
  setSRGB(hemi.color, tmpV);
  hemi.intensity = sampleNum(HEMI_INTS, t);
  sampleVec(GROUNDS, t, tmpV);
  setSRGB(groundMat.color, tmpV);
  ambient.intensity = sampleNum(AMBIENTS, t);
  starMat.opacity = sampleNum(STAR_KEYS, t);

  camera.position.z = 52 - t * 9;
  camera.lookAt(0, 5.5, 0);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
