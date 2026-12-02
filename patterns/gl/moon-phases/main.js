/**
 * Moon phases.
 *
 * A sun-coloured directional light orbits the moon; the fraction of the disc the camera sees
 * lit is the phase, so the terminator is honest. The surface is a canvas-painted equirect
 * texture (maria, craters, speckle) used as both map and bump map, stars twinkle in two
 * layers, and a readout names the phase, its illuminated fraction and the night of the cycle.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE = 18; // seconds for one full lap of phases
const START_ANGLE = 4.22; // sun azimuth at load; picks the phase you land on
const MOON_RADIUS = 1.35;
const TEX_SIZE = 1024;
const SUN_INTENSITY = 3.4;
const AMBIENT = 0.55;
const STAR_LAYERS = [
  { count: 900, size: 0.5 },
  { count: 500, size: 0.85 },
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const stage = document.querySelector('[data-stage]');
const phaseEl = document.querySelector('[data-phase]');
const illumEl = document.querySelector('[data-illum]');
const nightEl = document.querySelector('[data-night]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(hero.clientWidth, hero.clientHeight);
renderer.setClearColor(0x000000, 0);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, hero.clientWidth / hero.clientHeight, 0.1, 300);
camera.position.set(-2.4, 0.4, 5.4);
camera.lookAt(-1.5, 0.05, 0);

// Paint the moon: bright regolith, dark maria in the upper hemisphere, craters with a lit rim.
function paintMoon() {
  const w = TEX_SIZE;
  const h = TEX_SIZE / 2;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#a3a5a2';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const r = 30 + Math.random() * 90;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    const tone = Math.random() < 0.5 ? '190,192,188' : '130,133,131';
    grad.addColorStop(0, `rgba(${tone},${0.1 + Math.random() * 0.12})`);
    grad.addColorStop(1, `rgba(${tone},0)`);
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (const [fx, fy, r] of [[0.22, 0.3, 120], [0.35, 0.24, 90], [0.48, 0.34, 140], [0.6, 0.28, 100], [0.3, 0.46, 70], [0.55, 0.44, 80]]) {
    const x = fx * w;
    const y = fy * h;
    const grad = g.createRadialGradient(x, y, r * 0.2, x, y, r);
    grad.addColorStop(0, 'rgba(96,99,104,0.55)');
    grad.addColorStop(0.8, 'rgba(105,108,112,0.35)');
    grad.addColorStop(1, 'rgba(105,108,112,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  const crater = (x, y, r) => {
    for (const ox of [x - w, x, x + w]) {
      if (ox + r < 0 || ox - r > w) continue;
      g.beginPath();
      g.arc(ox, y, r, 0, Math.PI * 2);
      g.fillStyle = 'rgba(84,86,88,0.4)';
      g.fill();
      g.beginPath();
      g.arc(ox, y, r * 0.62, 0, Math.PI * 2);
      g.fillStyle = 'rgba(140,142,140,0.45)';
      g.fill();
      g.beginPath();
      g.arc(ox, y, r, Math.PI * 0.95, Math.PI * 1.75);
      g.strokeStyle = 'rgba(226,228,222,0.55)';
      g.lineWidth = Math.max(1.5, r * 0.22);
      g.stroke();
    }
  };
  for (let i = 0; i < 150; i++) crater(Math.random() * w, Math.random() * h, 3 + Math.random() * Math.random() * 26);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(60,62,64,0.16)' : 'rgba(214,216,210,0.14)';
    g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
  return c;
}

const texture = new THREE.CanvasTexture(paintMoon());
texture.colorSpace = THREE.SRGBColorSpace;
const orbit = new THREE.Group();
orbit.rotation.z = 0.1;
const moon = new THREE.Mesh(
  new THREE.SphereGeometry(MOON_RADIUS, 64, 48),
  new THREE.MeshStandardMaterial({ map: texture, bumpMap: texture, bumpScale: 0.35, roughness: 0.96, metalness: 0 })
);
orbit.add(moon);
scene.add(orbit);

const sun = new THREE.DirectionalLight('#fff2dd', SUN_INTENSITY);
scene.add(sun);
scene.add(new THREE.AmbientLight('#3b4a6b', AMBIENT));

function starLayer({ count, size }) {
  const pos = new Float32Array(count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    v.randomDirection().multiplyScalar(60 + Math.random() * 40);
    pos[i * 3] = v.x;
    pos[i * 3 + 1] = v.y;
    pos[i * 3 + 2] = v.z;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: '#dfe6ff', size, transparent: true, opacity: 0.7, depthWrite: false });
  scene.add(new THREE.Points(geo, mat));
  return mat;
}
const starMats = STAR_LAYERS.map(starLayer);

const PHASE_NAMES = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
function phaseName(f, waxing) {
  if (f < 0.03) return PHASE_NAMES[0];
  if (f > 0.97) return PHASE_NAMES[4];
  if (Math.abs(f - 0.5) < 0.055) return waxing ? PHASE_NAMES[2] : PHASE_NAMES[6];
  if (f < 0.5) return waxing ? PHASE_NAMES[1] : PHASE_NAMES[7];
  return waxing ? PHASE_NAMES[3] : PHASE_NAMES[5];
}

const toCam = camera.position.clone().normalize();
const toSun = new THREE.Vector3();

renderer.render(scene, camera);

let lastText = '';
renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const a = START_ANGLE + (t / CYCLE) * Math.PI * 2;
  sun.position.set(Math.sin(a) * 12, 2.2, Math.cos(a) * 12);
  moon.rotation.y = t * 0.02;
  starMats.forEach((m, i) => {
    m.opacity = 0.5 + 0.3 * Math.sin(t * (1.1 + i * 0.35) + i * 2.4);
  });

  toSun.copy(sun.position).normalize();
  const f = (1 + toSun.dot(toCam)) / 2;
  const waxing = Math.sin(a) < 0;
  const arc = Math.acos(Math.min(1, Math.max(-1, 2 * f - 1))) / (Math.PI * 2) * 30;
  const night = waxing ? Math.max(1, Math.round(arc)) : Math.max(1, Math.round(30 - arc));
  const text = `${phaseName(f, waxing)}|${Math.round(f * 100)}|${night}`;
  if (text !== lastText) {
    lastText = text;
    const [name, lit, day] = text.split('|');
    phaseEl.textContent = name;
    illumEl.textContent = `${lit}% lit`;
    nightEl.textContent = `night ${day} of 30`;
  }

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = hero.clientWidth / hero.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(hero.clientWidth, hero.clientHeight);
});
