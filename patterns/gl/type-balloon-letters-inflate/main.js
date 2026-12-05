/**
 * Balloon letters inflate word by word, scrubbed by scroll.
 *
 * Each glyph is drawn once to a canvas with baked latex shading (gradient fill, specular
 * blob, round-joined rim) and mapped onto a plane in a three.js scene. Scroll progress
 * inflates the words in sequence: every letter gets a local progress that drives an
 * ease-out-back squash-and-stretch scale, a settling rotation, and a sliding sheen sprite.
 * Every visual is a pure function of scroll progress, so scrubbed frames settle cleanly.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the inflation lags behind the scroll
const WORDS = [
  { text: 'LIGHTER', y: 1.55, from: -0.2 },
  { text: 'THAN', y: 0.1, from: 0.34 },
  { text: 'AIR', y: -1.35, from: 0.64 },
];
const LETTER_STAG = 0.03; // scroll progress between consecutive letters of a word
const INFLATE_LEN = 0.14; // scroll progress each letter takes to inflate
const LETTER_H = 1.15; // world height of a glyph plane
const LETTER_GAP = 0.14;
const MAX_WORD_W = 8.4; // words wider than this are scaled down
const PALETTE = ['#ef5340', '#ff9b2f', '#2ba88f', '#4d6ee3', '#e05a9d', '#8a63d2'];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const track = document.querySelector('[data-track]') || document.body;
const gauge = document.querySelector('[data-gauge]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0.9, 0, 8);

/* Morning-sky backdrop, painted once. */
{
  const cv = document.createElement('canvas');
  cv.width = 32;
  cv.height = 256;
  const c = cv.getContext('2d');
  const grad = c.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#9fc3e8');
  grad.addColorStop(0.62, '#e9d6c4');
  grad.addColorStop(1, '#f6e3cd');
  c.fillStyle = grad;
  c.fillRect(0, 0, 32, 256);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), new THREE.MeshBasicMaterial({ map: tex }));
  sky.position.set(0.9, 0, -7.6);
  scene.add(sky);

  const blob = document.createElement('canvas');
  blob.width = 220;
  blob.height = 130;
  const b = blob.getContext('2d');
  for (const [bx, by, br] of [[70, 80, 42], [120, 62, 52], [165, 84, 40], [100, 92, 46]]) {
    const g = b.createRadialGradient(bx, by, 2, bx, by, br);
    g.addColorStop(0, 'rgba(255,253,248,0.95)');
    g.addColorStop(1, 'rgba(255,253,248,0)');
    b.fillStyle = g;
    b.fillRect(0, 0, 220, 130);
  }
  const cloudTex = new THREE.CanvasTexture(blob);
  window.__clouds = [[-3.4, 2.1, 3.4, 0.9], [2.6, -1.9, 4.2, 2.1], [4.9, 1.5, 2.7, 4.2]].map(([x, y, s, ph]) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0.9, depthWrite: false }));
    sp.position.set(x, y, -4.2);
    sp.scale.set(s * 2.2, s * 1.3, 1);
    sp.userData.phase = ph;
    sp.userData.baseX = x;
    scene.add(sp);
    return sp;
  });
}

/* Latex glyph textures. */
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const mix = (ch, target) => Math.round(ch + (target - ch) * amt);
  return `rgb(${mix(r, 255)}, ${mix(g, 255)}, ${mix(b, 255)})`;
}
function shadeDark(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const mix = (ch, target) => Math.round(ch + (target - ch) * amt);
  return `rgb(${mix(r, 0)}, ${mix(g, 0)}, ${mix(b, 0)})`;
}
function makeLetter(char, color) {
  const cv = document.createElement('canvas');
  cv.width = 288;
  cv.height = 360;
  const c = cv.getContext('2d');
  c.font = '900 240px "Mona Sans Var", "Inter Var", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#ffffff';
  c.fillText(char, 144, 190);
  c.globalCompositeOperation = 'source-atop';
  const grad = c.createLinearGradient(0, 40, 0, 330);
  grad.addColorStop(0, shade(color, 0.4));
  grad.addColorStop(0.55, color);
  grad.addColorStop(1, shadeDark(color, 0.28));
  c.fillStyle = grad;
  c.fillRect(0, 0, 288, 360);
  const hl = c.createRadialGradient(100, 96, 4, 100, 96, 118);
  hl.addColorStop(0, 'rgba(255,255,255,0.95)');
  hl.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = hl;
  c.fillRect(0, 0, 288, 360);
  const sh = c.createRadialGradient(150, 356, 10, 150, 356, 215);
  sh.addColorStop(0, 'rgba(46, 12, 24, 0.5)');
  sh.addColorStop(1, 'rgba(46, 12, 24, 0)');
  c.fillStyle = sh;
  c.fillRect(0, 0, 288, 360);
  c.globalCompositeOperation = 'source-over';
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.lineWidth = 22;
  c.strokeStyle = shadeDark(color, 0.42);
  c.strokeText(char, 144, 190);
  const metrics = c.measureText(char);
  const wRatio = Math.min(1.25, Math.max(0.3, (metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight) / 240 || 0.6));
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { tex, wRatio };
}

/* Sheen sprite texture. */
const sheenTex = (() => {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 64;
  const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 128, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.9)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 64);
  return new THREE.CanvasTexture(cv);
})();

/* Build all glyph planes once fonts are ready. */
const letters = [];
async function build() {
  try {
    await Promise.race([
      document.fonts.load('900 240px "Mona Sans Var"').then(() => document.fonts.ready),
      new Promise((resolve) => setTimeout(resolve, 1800)),
    ]);
  } catch {
    /* fall back to the fallback face rather than blocking */
  }
  WORDS.forEach((word, wi) => {
    const color = PALETTE[wi % PALETTE.length];
    const metas = [...word.text].map((ch) => makeLetter(ch, color));
    let width = 0;
    metas.forEach((m, i) => {
      width += LETTER_H * 0.8 * m.wRatio + (i ? LETTER_GAP : 0);
    });
    const fit = Math.min(1, MAX_WORD_W / width);
    let cursor = 0.9 - (width * fit) / 2;
    metas.forEach((m, i) => {
      const w = LETTER_H * 0.8 * m.wRatio * fit;
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, LETTER_H * fit),
        new THREE.MeshBasicMaterial({ map: m.tex, transparent: true, alphaTest: 0.02 })
      );
      mesh.position.set(cursor + w / 2, word.y, 0.05 * (i % 3));
      mesh.rotation.z = 0.04 * (i % 2 ? 1 : -1);
      mesh.scale.set(0.28, 0.2, 1);
      scene.add(mesh);
      const sheen = new THREE.Sprite(new THREE.SpriteMaterial({ map: sheenTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      sheen.scale.set(w * 0.9, LETTER_H * 0.5 * fit, 1);
      sheen.position.set(mesh.position.x, word.y, mesh.position.z + 0.01);
      scene.add(sheen);
      letters.push({
        mesh, sheen, width: w,
        from: word.from + i * LETTER_STAG,
        dir: i % 2 ? 1 : -1,
      });
      cursor += w + LETTER_GAP * fit;
    });
  });
}

/* Master scrubbed timeline: progress 0..1, everything else derives from it. */
const state = { p: 0 };
gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
}).to(state, { p: 1, ease: 'none', duration: 1 }, 0);

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const backOut = (q) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const t = q - 1;
  return 1 + c3 * t * t * t + c1 * t * t;
};

let built = false;
function render() {
  const p = state.p;
  let maxQ = 0;
  for (const item of letters) {
    const q = clamp01((p - item.from) / INFLATE_LEN);
    maxQ = Math.max(maxQ, q);
    const qy = clamp01(q - 0.05);
    const sx = 0.28 + 0.72 * backOut(q);
    const sy = 0.2 + 0.8 * backOut(qy);
    item.mesh.scale.set(sx, sy, 1);
    item.mesh.rotation.z = 0.04 * item.dir + (1 - q) * 0.32 * item.dir;
    const q01 = clamp01((q - 0.18) / 0.55);
    const glow = Math.sin(q01 * Math.PI);
    item.sheen.material.opacity = glow * 0.8;
    item.sheen.position.x = item.mesh.position.x + (q01 - 0.5) * item.width * 1.15;
  }
  for (const cloud of window.__clouds || []) {
    cloud.position.x = cloud.userData.baseX + Math.sin(p * Math.PI * 2 + cloud.userData.phase) * 1.2;
  }
  camera.position.x = 0.9 + (p - 0.5) * 0.55;
  camera.lookAt(0.9, 0, 0);
  if (gauge) gauge.textContent = (maxQ * 14).toFixed(1) + ' psi';
  renderer.render(scene, camera);
}

build().then(() => {
  built = true;
  render();
});
renderer.setAnimationLoop(() => render());

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
