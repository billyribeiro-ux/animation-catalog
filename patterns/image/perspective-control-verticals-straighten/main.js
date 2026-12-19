/**
 * Perspective-control verticals. A scroll-scrubbed architectural plate: at the top of the
 * scroll the camera is pitched up, so the tower verticals keystone inward and the towers
 * read as falling. As the scroll advances, the camera pitches level while the film window
 * slides UP through a taller virtual frame (three.js setViewOffset standing in for the
 * shifted lens): the keystone dies out, the street crops out of the bottom and the sky
 * widens over true verticals. Every readout is a pure function of scroll progress.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PITCH_DEG = 24;   // camera pitch at scroll 0; the keystone source
const SHIFT_MM = 11;    // lens shift reported at full progress
const FOV_LENS = 58;    // vertical field of view of the (shifted) captured frame
const VIEW_SPAN = 1.9;  // virtual image-circle frame as a multiple of the viewport height
const SCRUB = 1.2;      // seconds the plate lags behind the scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const shiftEl = document.querySelector('[data-shift]');
const pitchEl = document.querySelector('[data-pitch]');
const vertsEl = document.querySelector('[data-verts]');
const readoutEl = document.querySelector('[data-readout]');
const fillEl = document.querySelector('[data-fill]');
const stageEls = [...document.querySelectorAll('[data-stage]')];

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

const scene = new THREE.Scene();
scene.background = new THREE.Color('#dfe4e8');
scene.fog = new THREE.Fog('#dfe4e8', 70, 190);

// The camera carries the FULL image-circle projection; the captured frame is a window inside
// it, so the window's own vertical fov is FOV_LENS.
const FOV_FULL = (2 * Math.atan(Math.tan(((FOV_LENS * Math.PI) / 180) / 2) * VIEW_SPAN) * 180) / Math.PI;
const camera = new THREE.PerspectiveCamera(FOV_FULL, 1, 0.5, 400);
camera.position.set(-3, 1.7, 34);

// --- Facade and ground textures ---------------------------------------------------------------
function facadeTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#a9b2b8';
  g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 240; i++) {
    g.fillStyle = `rgba(255, 255, 255, ${(Math.random() * 0.06).toFixed(3)})`;
    g.fillRect(Math.random() * 256, Math.random() * 512, 16, 7);
  }
  g.strokeStyle = 'rgba(62, 74, 82, 0.3)';
  g.lineWidth = 2;
  for (let x = 0; x <= 256; x += 64) {
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke();
  }
  for (let y = 0; y <= 512; y += 128) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke();
  }
  for (let r = 0; r < 8; r++) {
    for (let col = 0; col < 5; col++) {
      const wx = 16 + col * 48;
      const wy = 20 + r * 62;
      g.fillStyle = Math.random() < 0.15 ? '#93a9b6' : '#2e3a44';
      g.fillRect(wx, wy, 32, 40);
      g.fillStyle = 'rgba(18, 24, 30, 0.4)';
      g.fillRect(wx, wy + 40, 32, 4);
      g.fillStyle = 'rgba(255, 255, 255, 0.12)';
      g.fillRect(wx, wy, 32, 5);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
const facades = [facadeTexture(), facadeTexture()];

const builds = [
  [6, -10, 8, 8, 23, 0],
  [16, -20, 7, 7, 19, 1],
  [-2, -46, 10, 10, 30, 0],
  [22, -6, 9, 8, 7, 1],
  [-14, -16, 9, 7, 6, 1],
];
for (const [x, z, w, d, h, ti] of builds) {
  const tex = facades[ti].clone();
  tex.repeat.set(Math.max(1, Math.round(w / 4)), Math.max(1, Math.round(h / 8)));
  tex.needsUpdate = true;
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0.02 })
  );
  mesh.position.set(x, h / 2, z);
  scene.add(mesh);
}

// Rooftop detail on the hero tower, so the final high frame has a silhouette against the sky.
const cap = new THREE.Mesh(
  new THREE.BoxGeometry(8.6, 0.9, 8.6),
  new THREE.MeshStandardMaterial({ color: 0x8d979e, roughness: 0.9 })
);
cap.position.set(6, 23.4, -10);
scene.add(cap);
const hut = new THREE.Mesh(
  new THREE.BoxGeometry(2.4, 1.5, 2),
  new THREE.MeshStandardMaterial({ color: 0x77828a, roughness: 0.9 })
);
hut.position.set(7.4, 24.6, -9);
scene.add(hut);
const mast = new THREE.Mesh(
  new THREE.CylinderGeometry(0.07, 0.1, 6, 6),
  new THREE.MeshStandardMaterial({ color: 0x5d686f, roughness: 0.7 })
);
mast.position.set(4.6, 26.3, -10.6);
scene.add(mast);

const groundCanvas = document.createElement('canvas');
groundCanvas.width = 256;
groundCanvas.height = 256;
{
  const g = groundCanvas.getContext('2d');
  g.fillStyle = '#b4babe';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(84, 92, 98, 0.35)';
  g.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
  }
  for (let i = 0; i < 14; i++) {
    g.beginPath();
    g.arc(Math.random() * 256, Math.random() * 256, 8 + Math.random() * 24, 0, Math.PI * 2);
    g.fillStyle = 'rgba(70, 78, 84, 0.1)';
    g.fill();
  }
}
const groundTex = new THREE.CanvasTexture(groundCanvas);
groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping;
groundTex.repeat.set(26, 26);
groundTex.colorSpace = THREE.SRGBColorSpace;
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(500, 500),
  new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.96 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

scene.add(new THREE.HemisphereLight(0xd6dee4, 0x6e757c, 1.0));
const sun = new THREE.DirectionalLight(0xeef3f6, 1.35);
sun.position.set(24, 42, 30);
scene.add(sun);
scene.add(new THREE.AmbientLight(0xcfd6da, 0.35));

// --- Scroll scrub -----------------------------------------------------------------------------
const move = { progress: 0 };
gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: { trigger: '.track', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
}).to(move, { progress: 1 }, 0);

// --- Readouts ---------------------------------------------------------------------------------
let lastShift = '';
let lastPitch = '';
let lastVerts = '';
let lastPct = -1;
let lastStage = -1;

function updateReadouts(p) {
  const shift = `+${(SHIFT_MM * p).toFixed(1)} mm`;
  const deg = PITCH_DEG * (1 - p);
  const pitch = `${deg.toFixed(1)}°`;
  const verts = deg > 3 ? 'Converging' : deg > 0.8 ? 'Settling' : 'Parallel';
  if (shift !== lastShift) { shiftEl.textContent = shift; lastShift = shift; }
  if (pitch !== lastPitch) { pitchEl.textContent = pitch; lastPitch = pitch; }
  if (verts !== lastVerts) { vertsEl.textContent = verts; lastVerts = verts; }
  const idx = p < 0.28 ? 0 : p < 0.72 ? 1 : 2;
  if (idx !== lastStage) {
    stageEls.forEach((el, i) => el.classList.toggle('on', i === idx));
    lastStage = idx;
  }
  const pct = Math.round(p * 100);
  if (pct !== lastPct) {
    readoutEl.textContent = String(pct).padStart(3, '0');
    gsap.set(fillEl, { scaleX: p });
    lastPct = pct;
  }
}

// --- Frame loop -------------------------------------------------------------------------------
let W = 1;
let H = 1;

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
}

function frame() {
  const p = move.progress;
  camera.rotation.x = ((PITCH_DEG * (1 - p)) * Math.PI) / 180;
  // The film window slides up through the virtual frame: u is the window's top offset.
  const u = 0.7 + (0.02 - 0.7) * p;
  camera.setViewOffset(W, H * VIEW_SPAN, 0, u * H, W, H);
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  updateReadouts(p);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);
