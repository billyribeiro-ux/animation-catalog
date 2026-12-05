/**
 * Tesseract: the 16-vertex, 32-edge four-dimensional hypercube is rotated through three
 * four-dimensional planes (XW, YW, ZW), projected from 4D to 3D and from 3D to the page.
 * Scroll scrubs the angles, so the inner cube swells, passes through the outer one and
 * swaps places with it — the signature four-dimensional move.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the scene lags behind the scroll
const D4 = 3.2; // 4D camera distance for the hypercube-to-3D projection
const D3 = 5.0; // 3D camera distance for the final perspective
const TRACK_VH = 600; // scroll range in viewport heights
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const xwOut = document.querySelector('[data-xw]');
const ywOut = document.querySelector('[data-yw]');
const zwOut = document.querySelector('[data-zw]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

// The 16 vertices at (±1, ±1, ±1, ±1) and the 32 edges joining vertices one coordinate apart.
const VERTS = [];
for (let i = 0; i < 16; i++) {
  VERTS.push([(i & 1) * 2 - 1, ((i >> 1) & 1) * 2 - 1, ((i >> 2) & 1) * 2 - 1, ((i >> 3) & 1) * 2 - 1]);
}
const EDGES = [];
for (let a = 0; a < 16; a++) {
  for (let b = a + 1; b < 16; b++) {
    const diff = a ^ b;
    if (diff === 1 || diff === 2 || diff === 4 || diff === 8) EDGES.push([a, b]);
  }
}

const rotated = VERTS.map(() => [0, 0, 0, 0]);
const flat = VERTS.map(() => ({ x: 0, y: 0, s: 1, w: 0 }));

const mix = (a, b, t) => a + (b - a) * t;
const TEAL = [94, 200, 190];
const BONE = [214, 208, 196];
const EMBER = [255, 122, 61];

function edgeColor(t) {
  const c = t < 0.5
    ? TEAL.map((v, i) => mix(v, BONE[i], t * 2))
    : BONE.map((v, i) => mix(v, EMBER[i], (t - 0.5) * 2));
  return `rgb(${c[0] | 0}, ${c[1] | 0}, ${c[2] | 0})`;
}

function rotPlane(v, i, j, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const a = v[i];
  const b = v[j];
  v[i] = a * c - b * s;
  v[j] = a * s + b * c;
}

const deg = (radians) => `${String(Math.round(radians * 180 / Math.PI)).padStart(3, '0')}°`;

function draw(progress) {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const width = canvas.clientWidth || 1;
  const height = canvas.clientHeight || 1;
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const cx = width * 0.58;
  const cy = height * 0.54;
  const scale = Math.min(width, height) * 0.135;

  const ax = progress * Math.PI; // XW: the inner/outer swap
  const ay = progress * Math.PI * 0.5; // YW double rotation
  const az = progress * Math.PI * 0.25; // ZW double rotation
  const yaw = progress * Math.PI * 0.5;
  const pitch = -0.34 + progress * 0.18;
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  for (let i = 0; i < 16; i++) {
    const v = rotated[i];
    v[0] = VERTS[i][0];
    v[1] = VERTS[i][1];
    v[2] = VERTS[i][2];
    v[3] = VERTS[i][3];
    rotPlane(v, 0, 3, ax);
    rotPlane(v, 1, 3, ay);
    rotPlane(v, 2, 3, az);
    const k4 = D4 / (D4 - v[3]);
    const x = v[0] * k4;
    const y = v[1] * k4;
    const z = v[2] * k4;
    const x1 = x * cosY + z * sinY;
    const z1 = z * cosY - x * sinY;
    const y2 = y * cosP - z1 * sinP;
    const z2 = y * sinP + z1 * cosP;
    const k3 = D3 / (D3 - z2);
    flat[i].x = cx + x1 * scale * k3;
    flat[i].y = cy - y2 * scale * k3;
    flat[i].s = k3 * k4;
    flat[i].w = v[3];
  }

  ctx.lineCap = 'round';
  for (const [a, b] of EDGES) {
    const t = ((flat[a].w + flat[b].w) / 4 + 2) / 2;
    ctx.strokeStyle = edgeColor(t);
    ctx.globalAlpha = 0.24 + 0.6 * t;
    ctx.lineWidth = 1.1 + t * 1.8;
    ctx.beginPath();
    ctx.moveTo(flat[a].x, flat[a].y);
    ctx.lineTo(flat[b].x, flat[b].y);
    ctx.stroke();
  }

  for (let i = 0; i < 16; i++) {
    const p = flat[i];
    ctx.globalAlpha = Math.min(1, 0.35 + 0.2 * p.s);
    ctx.fillStyle = '#f4f1ea';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 1.6 + p.s * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  xwOut.textContent = deg(ax);
  ywOut.textContent = deg(ay);
  zwOut.textContent = deg(az);
  readout.textContent = String(Math.round(progress * 100)).padStart(3, '0');
  fill.style.transform = `scaleX(${progress})`;
}

let progress = 0;
ScrollTrigger.create({
  trigger: track,
  start: 'top top',
  end: 'bottom bottom',
  scrub: SCRUB,
  onUpdate(self) {
    progress = self.progress;
    draw(progress);
  },
});

draw(0);
window.addEventListener('resize', () => draw(progress));
