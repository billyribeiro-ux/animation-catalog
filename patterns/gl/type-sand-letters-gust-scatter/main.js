/**
 * Sand letters. The word is rasterised once and its ink pixels become the home positions of a
 * points cloud of about twenty thousand grains. A pointer gust — the pointer's own velocity,
 * blown outward with a radial kick and per-grain turbulence — scatters the heap; every grain
 * is on a damped spring to its home, so the letters quietly re-form after each swipe.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'DUNE';
const COUNT = 20000; // grains
const LETTER_H = 34; // letter height in view units (the viewport is 100 units tall)
const GUST_RADIUS = 24; // gust reach around the pointer, in view units
const GUST_POWER = 2.4; // strength of the push
const RADIAL = 0.55; // outward blast added to the directional push
const TURBULENCE = 1.4; // per-grain randomness of the gust
const SPRING = 10.0; // pull back home
const DAMPING = 4.2; // per-second damping of grain velocity
const WANDER = 0.55; // idle drift so the heap never freezes
const MAX_GUST = 1.7; // cap on the stored gust energy
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-scene]');
const windEl = document.querySelector('[data-wind]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight, false);

const VIEW_H = 100;
let aspect = window.innerWidth / window.innerHeight;
const camera = new THREE.OrthographicCamera((-VIEW_H * aspect) / 2, (VIEW_H * aspect) / 2, VIEW_H / 2, -VIEW_H / 2, -20, 20);
camera.position.z = 5;

const home = new Float32Array(COUNT * 2);
const pos = new Float32Array(COUNT * 2);
const vel = new Float32Array(COUNT * 2);
const seed = new Float32Array(COUNT);
const pos3 = new Float32Array(COUNT * 3);
const sizes = new Float32Array(COUNT);
const shades = new Float32Array(COUNT);

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(pos3, 3));
geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
geometry.setAttribute('aShade', new THREE.BufferAttribute(shades, 1));

const material = new THREE.ShaderMaterial({
  transparent: true,
  depthTest: false,
  uniforms: { uScale: { value: 1 } },
  vertexShader: /* glsl */ `
    attribute float aSize;
    attribute float aShade;
    varying float vShade;
    uniform float uScale;
    void main() {
      vShade = aShade;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = aSize * uScale;
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying float vShade;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.28, d);
      if (a < 0.02) discard;
      vec3 col = mix(vec3(0.24, 0.15, 0.08), vec3(0.55, 0.37, 0.18), vShade);
      if (vShade > 0.94) col = vec3(1.0, 0.82, 0.52);
      gl_FragColor = vec4(col, a);
    }
  `,
});

const points = new THREE.Points(geometry, material);
points.frustumCulled = false;
const scene = new THREE.Scene();
scene.add(points);

let inkPixels = [];
function layoutHomes() {
  const lettersW = Math.min(LETTER_H * 4, VIEW_H * aspect * 0.86);
  const k = lettersW / 1000;
  for (let i = 0; i < COUNT; i++) {
    const p = (Math.random() * (inkPixels.length / 2) | 0) * 2;
    home[i * 2] = (inkPixels[p] - 512) * k;
    home[i * 2 + 1] = (128 - inkPixels[p + 1]) * k;
    if (pos[i * 2] === 0 && pos[i * 2 + 1] === 0) {
      pos[i * 2] = home[i * 2];
      pos[i * 2 + 1] = home[i * 2 + 1];
    }
  }
}

async function build() {
  await document.fonts.ready;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000';
  g.fillRect(0, 0, 1024, 256);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = 190;
  g.font = `900 ${size}px 'Mona Sans Var', 'Inter Var', sans-serif`;
  size = Math.max(60, Math.floor(size * Math.min(1, 960 / g.measureText(WORD).width)));
  g.font = `900 ${size}px 'Mona Sans Var', 'Inter Var', sans-serif`;
  g.fillStyle = '#fff';
  g.fillText(WORD, 512, 132);
  const data = g.getImageData(0, 0, 1024, 256).data;
  for (let y = 0; y < 256; y += 2) {
    for (let x = 0; x < 1024; x += 2) {
      if (data[(y * 1024 + x) * 4] > 100) inkPixels.push(x, y);
    }
  }
  for (let i = 0; i < COUNT; i++) {
    seed[i] = Math.random();
    sizes[i] = 0.26 + Math.random() * 0.4;
    const r = Math.random();
    shades[i] = r > 0.965 ? 1 : Math.pow(r, 1.6) * 0.95;
  }
  layoutHomes();
  renderer.render(scene, camera);
  last = performance.now();
  requestAnimationFrame(frame);
}

// Pointer gust: the pointer's velocity, stored as a decaying energy with a direction.
let px = 0;
let py = 0;
let gust = 0;
let gvx = 0;
let gvy = 0;
let lastEvt = 0;
let lx = 0;
let ly = 0;
function toWorld(cx, cy) {
  return [(cx / window.innerWidth - 0.5) * VIEW_H * aspect, (0.5 - cy / window.innerHeight) * VIEW_H];
}
window.addEventListener('pointermove', (e) => {
  const [wx, wy] = toWorld(e.clientX, e.clientY);
  const now = performance.now();
  if (lastEvt) {
    const dt = Math.max(8, now - lastEvt) / 1000;
    const dx = wx - lx;
    const dy = wy - ly;
    const len = Math.hypot(dx, dy);
    const speed = len / dt;
    gust = Math.min(MAX_GUST, gust + speed * 0.0035);
    const dirS = Math.min(speed, 110);
    if (len > 0.001) {
      gvx = gvx * 0.6 + (dx / len) * dirS * 0.4;
      gvy = gvy * 0.6 + (dy / len) * dirS * 0.4;
    }
  }
  lx = wx;
  ly = wy;
  lastEvt = now;
  px = wx;
  py = wy;
});

let last = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  gust *= Math.exp(-2.1 * dt);
  const damp = Math.exp(-DAMPING * dt);
  const R = GUST_RADIUS;
  const R2 = R * R;
  const gOn = gust > 0.02;
  for (let i = 0; i < COUNT; i++) {
    const j = i * 2;
    const x = pos[j];
    const y = pos[j + 1];
    let ax = (home[j] - x) * SPRING;
    let ay = (home[j + 1] - y) * SPRING;
    const sd = seed[i] * 6.2831853;
    ax += Math.sin(t * 1.6 + sd * 3.1) * WANDER;
    ay += Math.cos(t * 1.15 + sd * 5.3) * WANDER;
    if (gOn) {
      const dx = x - px;
      const dy = y - py;
      const d2 = dx * dx + dy * dy;
      if (d2 < R2) {
        const d = Math.sqrt(d2) + 0.001;
        const fall = 1 - d / R;
        const k = fall * fall * gust * GUST_POWER;
        const s1 = seed[(i + 11) % COUNT] - 0.5;
        const s2 = seed[(i * 7 + 3) % COUNT] - 0.5;
        ax += gvx * k + (dx / d) * k * RADIAL * R * 2.2 + s1 * k * TURBULENCE * R;
        ay += gvy * k + (dy / d) * k * RADIAL * R * 2.2 + s2 * k * TURBULENCE * R;
      }
    }
    let vx = (vel[j] + ax * dt) * damp;
    let vy = (vel[j + 1] + ay * dt) * damp;
    const sp2 = vx * vx + vy * vy;
    if (sp2 > 3600) {
      const s = 60 / Math.sqrt(sp2);
      vx *= s;
      vy *= s;
    }
    vel[j] = vx;
    vel[j + 1] = vy;
    pos[j] = x + vx * dt;
    pos[j + 1] = y + vy * dt;
    pos3[j] = x + vx * dt;
    pos3[j + 1] = y + vy * dt;
  }
  geometry.attributes.position.needsUpdate = true;
  windEl.textContent = `wind ${gust.toFixed(2)}`;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

let resizeTimer = 0;
window.addEventListener('resize', () => {
  aspect = window.innerWidth / window.innerHeight;
  camera.left = (-VIEW_H * aspect) / 2;
  camera.right = (VIEW_H * aspect) / 2;
  camera.updateProjectionMatrix();
  material.uniforms.uScale.value = (window.innerHeight * renderer.getPixelRatio()) / VIEW_H;
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(layoutHomes, 150);
});
material.uniforms.uScale.value = (window.innerHeight * renderer.getPixelRatio()) / VIEW_H;

build();
