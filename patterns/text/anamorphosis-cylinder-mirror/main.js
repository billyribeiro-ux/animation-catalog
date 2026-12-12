/**
 * Cylindrical anamorphosis. The headline is rasterised once, stretched through the cylinder's
 * forward mapping into a radial smear printed on the plate, and the standing cylinder shows
 * the readable word again in its curved reflection. Scroll rolls the cylinder in along its
 * track; the reflection sharpens as it seats, then annotation leaders ink in.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the roll lags behind the scroll
const WORD = 'LUX'; // the headline the mirror restores
const DESIGN_W = 1280;
const DESIGN_H = 720;
const FOCAL = { x: 880, y: 505 }; // where the cylinder seats, design coordinates
const CYL_R = 100; // cylinder radius, design px
const CYL_H = 265; // cylinder height
const BASE_RY = 26; // vertical radius of the base ellipse
const ROLL_FROM = 1240; // where the roll starts
const ROLL_START = 0.02; // progress where the cylinder enters
const ROLL_END = 0.42; // progress where it seats
const RESOLVE_END = 0.56; // progress where the reflected word is crisp
const PHI0 = 0.5; // smear start angle, radians (~29 deg)
const PHI1 = 3.73; // smear end angle (~214 deg)
const RHO_NEAR = 118; // print radius hugging the base
const RHO_FAR = 272; // print radius at the top of the letters
const Y_SQUASH = 0.72; // perspective squash of the plate
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fillEl = document.querySelector('[data-fill]');

const view = { w: 1, h: 1, dpr: 1, scale: 1, ox: 0, oy: 0 };

const wordC = document.createElement('canvas');
wordC.width = 320;
wordC.height = 170;
const smearC = document.createElement('canvas');
smearC.width = DESIGN_W;
smearC.height = DESIGN_H;
const bgC = document.createElement('canvas');
bgC.width = DESIGN_W;
bgC.height = DESIGN_H;

let ready = false;
const state = { p: 0 };
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function fit() {
  view.w = Math.max(1, stage.clientWidth);
  view.h = Math.max(1, stage.clientHeight);
  view.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(view.w * view.dpr);
  canvas.height = Math.round(view.h * view.dpr);
  view.scale = Math.min(view.w / DESIGN_W, view.h / DESIGN_H);
  view.ox = (view.w - DESIGN_W * view.scale) / 2;
  view.oy = (view.h - DESIGN_H * view.scale) / 2;
}

// The readable word, drawn once; its pixels feed the anamorphic stretch.
function buildWord() {
  const w = wordC.getContext('2d');
  w.clearRect(0, 0, wordC.width, wordC.height);
  w.font = '800 130px "Mona Sans Var"';
  w.textAlign = 'center';
  w.textBaseline = 'middle';
  w.fillStyle = '#f6f9fb';
  w.fillText(WORD, wordC.width / 2, 84);
}

// Forward anamorphic map: source column -> angle around the base, source row -> radius, so
// the top of each letter flings far out and the foot hugs the cylinder.
function buildSmear() {
  const src = wordC.getContext('2d').getImageData(0, 0, wordC.width, wordC.height).data;
  const out = smearC.getContext('2d').createImageData(DESIGN_W, DESIGN_H);
  const sw = wordC.width;
  const sh = wordC.height;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const a = src[(y * sw + x) * 4 + 3];
      if (a < 40) continue;
      const u = x / sw;
      const v = y / sh;
      const phi = PHI0 + (PHI1 - PHI0) * u;
      const rho = RHO_NEAR + (RHO_FAR - RHO_NEAR) * Math.pow(1 - v, 0.85);
      const px = FOCAL.x + Math.cos(phi) * rho;
      const py = FOCAL.y + Math.sin(phi) * rho * Y_SQUASH;
      const fade = 1 - clamp01((rho - 215) / 57);
      const ink = a * 0.9 * fade;
      for (let dx = 0; dx < 2; dx++) {
        const ix = Math.round(px) + dx;
        const iy = Math.round(py);
        if (ix < 0 || iy < 0 || ix >= DESIGN_W || iy >= DESIGN_H) continue;
        const o = (iy * DESIGN_W + ix) * 4 + 3;
        out.data[o] = Math.max(out.data[o], dx === 0 ? ink : ink * 0.7);
      }
    }
  }
  for (let i = 0; i < out.data.length; i += 4) {
    out.data[i] = 232;
    out.data[i + 1] = 226;
    out.data[i + 2] = 212;
  }
  smearC.getContext('2d').putImageData(out, 0, 0);
}

// Static plate: floor light, vignette, grain, the roll track and the seat ring.
function buildBg() {
  const b = bgC.getContext('2d');
  b.fillStyle = '#141210';
  b.fillRect(0, 0, DESIGN_W, DESIGN_H);
  let g = b.createRadialGradient(880, 560, 40, 880, 560, 640);
  g.addColorStop(0, 'rgba(96, 80, 58, 0.42)');
  g.addColorStop(1, 'rgba(96, 80, 58, 0)');
  b.fillStyle = g;
  b.fillRect(0, 0, DESIGN_W, DESIGN_H);
  g = b.createRadialGradient(640, 360, 260, 640, 360, 780);
  g.addColorStop(0, 'rgba(0, 0, 0, 0)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0.5)');
  b.fillStyle = g;
  b.fillRect(0, 0, DESIGN_W, DESIGN_H);
  b.strokeStyle = 'rgba(201, 164, 65, 0.3)';
  b.lineWidth = 1.5;
  b.setLineDash([2, 7]);
  b.beginPath();
  b.moveTo(FOCAL.x + CYL_R + 16, FOCAL.y);
  b.lineTo(1246, FOCAL.y);
  b.stroke();
  b.setLineDash([]);
  b.fillStyle = 'rgba(201, 164, 65, 0.16)';
  for (let x = 960; x <= 1240; x += 32) b.fillRect(x, FOCAL.y - 4, 1.5, 8);
  b.strokeStyle = 'rgba(201, 164, 65, 0.28)';
  b.setLineDash([5, 6]);
  b.beginPath();
  b.ellipse(FOCAL.x, FOCAL.y, CYL_R + 10, (CYL_R + 10) * 0.28, 0, 0, Math.PI * 2);
  b.stroke();
  b.setLineDash([]);
  const noise = new Image();
  noise.onload = () => {
    b.globalAlpha = 0.07;
    b.fillStyle = b.createPattern(noise, 'repeat');
    b.fillRect(0, 0, DESIGN_W, DESIGN_H);
    b.globalAlpha = 1;
  };
  noise.src = '/assets/noise.png';
}

// One slice column of the word, squeezed onto the curved front of the cylinder.
function drawWordOnCyl(x0) {
  const cols = 96;
  const sw = wordC.width;
  const sh = wordC.height;
  for (let i = 0; i < cols; i++) {
    const u = i / (cols - 1);
    const sx = u * (sw - 2) + 1;
    const dx = x0 + Math.sin((u - 0.5) * 2.0) * 92;
    const dy = 300 + (1 - Math.cos((u - 0.5) * 2.0)) * 15;
    ctx.drawImage(wordC, sx - 1, 8, sw / cols + 2, sh - 16, dx - 1.3, dy, 2.6, 108);
  }
}

function drawCylinder(cx, resolve) {
  const top = FOCAL.y - CYL_H;
  // reflection pool and contact shadow seat it on the plate
  let g = ctx.createLinearGradient(0, FOCAL.y + 8, 0, FOCAL.y + 52);
  g.addColorStop(0, 'rgba(240, 244, 248, 0.14)');
  g.addColorStop(1, 'rgba(240, 244, 248, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, FOCAL.y + 26, CYL_R * 0.92, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  g = ctx.createRadialGradient(cx, FOCAL.y + 10, 4, cx, FOCAL.y + 10, CYL_R * 1.4);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, FOCAL.y + 10, CYL_R * 1.4, 24, 0, 0, Math.PI * 2);
  ctx.fill();

  // chrome side with the reflected word inside it
  const side = new Path2D();
  side.moveTo(cx - CYL_R, top);
  side.lineTo(cx - CYL_R, FOCAL.y);
  side.ellipse(cx, FOCAL.y, CYL_R, BASE_RY, 0, Math.PI, 0, true);
  side.lineTo(cx + CYL_R, top);
  side.ellipse(cx, top, CYL_R, BASE_RY, 0, 0, Math.PI, false);
  ctx.save();
  g = ctx.createLinearGradient(0, top, 0, FOCAL.y);
  g.addColorStop(0, '#23262b');
  g.addColorStop(0.16, '#7e858f');
  g.addColorStop(0.3, '#f2f5f8');
  g.addColorStop(0.5, '#5a5f67');
  g.addColorStop(0.74, '#2b2e34');
  g.addColorStop(1, '#16181c');
  ctx.fillStyle = g;
  ctx.fill(side);
  ctx.clip(side);
  const streak = (1 - resolve) * 24;
  ctx.globalAlpha = (0.25 + 0.75 * resolve) / 3;
  for (let k = -2; k <= 2; k++) drawWordOnCyl(cx + k * streak);
  ctx.globalAlpha = 1;
  const mod = ctx.createLinearGradient(0, top, 0, FOCAL.y);
  mod.addColorStop(0, 'rgba(16, 18, 22, 0.5)');
  mod.addColorStop(0.3, 'rgba(16, 18, 22, 0.12)');
  mod.addColorStop(0.5, 'rgba(16, 18, 22, 0.42)');
  mod.addColorStop(1, 'rgba(16, 18, 22, 0.6)');
  ctx.fillStyle = mod;
  ctx.fillRect(cx - CYL_R, top, CYL_R * 2, CYL_H);
  const spec = ctx.createLinearGradient(cx - 40, 0, cx - 6, 0);
  spec.addColorStop(0, 'rgba(255, 255, 255, 0)');
  spec.addColorStop(0.5, 'rgba(255, 255, 255, 0.26)');
  spec.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = spec;
  ctx.fillRect(cx - 40, top + BASE_RY, 34, CYL_H - BASE_RY);
  ctx.restore();

  // edges, base rim, top ellipse
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - CYL_R, top + 2);
  ctx.lineTo(cx - CYL_R, FOCAL.y);
  ctx.moveTo(cx + CYL_R, top + 2);
  ctx.lineTo(cx + CYL_R, FOCAL.y);
  ctx.stroke();
  ctx.fillStyle = '#101215';
  ctx.beginPath();
  ctx.ellipse(cx, FOCAL.y, CYL_R, BASE_RY, 0, 0, Math.PI, false);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(cx, FOCAL.y, CYL_R, BASE_RY, 0, Math.PI * 0.12, Math.PI * 0.88, false);
  ctx.stroke();
  g = ctx.createRadialGradient(cx - 26, top - 6, 6, cx, top, CYL_R);
  g.addColorStop(0, '#eef1f4');
  g.addColorStop(0.55, '#b9bfc7');
  g.addColorStop(1, '#767c86');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, top, CYL_R, BASE_RY, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(cx, top, CYL_R, BASE_RY, 0, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
}

const ANNOTATIONS = [
  { text: 'the stretched print', lx: 488, ly: 428, tip: { x: 700, y: 478 }, at: 0.58 },
  { text: 'the cylindrical mirror', lx: 1012, ly: 246, tip: { x: 974, y: 258 }, at: 0.66 },
  { text: 'the word, restored', lx: 1024, ly: 376, tip: { x: 962, y: 360 }, at: 0.74 },
];

function drawAnnotations(p) {
  ctx.font = '500 13px "Inter Var"';
  ctx.letterSpacing = '0.06em';
  ANNOTATIONS.forEach((it) => {
    const d = clamp01((p - it.at) / 0.08);
    if (d <= 0) return;
    ctx.globalAlpha = d;
    // leader starts at the label's near edge, a few px clear of the text, so it never
    // crosses its own label on the way to its dot
    const sx = it.tip.x < it.lx ? it.lx - 8 : it.lx + ctx.measureText(it.text).width + 8;
    const lx = sx + (it.tip.x - sx) * d;
    const ly = it.ly + (it.tip.y - it.ly) * d;
    ctx.strokeStyle = 'rgba(214, 208, 194, 0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx, it.ly);
    ctx.lineTo(lx, ly);
    ctx.stroke();
    if (d > 0.95) {
      ctx.fillStyle = '#c9a441';
      ctx.beginPath();
      ctx.arc(it.tip.x, it.tip.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#d6d0c2';
    ctx.fillText(it.text, it.lx, it.ly + 4);
    ctx.globalAlpha = 1;
  });
  ctx.letterSpacing = '0px';
}

function render(p) {
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.clearRect(0, 0, view.w, view.h);
  ctx.setTransform(view.dpr * view.scale, 0, 0, view.dpr * view.scale, view.dpr * view.ox, view.dpr * view.oy);
  ctx.drawImage(bgC, 0, 0);
  ctx.drawImage(smearC, 0, 0);
  const t = clamp01((p - ROLL_START) / (ROLL_END - ROLL_START));
  if (p > ROLL_START) {
    const cx = ROLL_FROM + (FOCAL.x - ROLL_FROM) * t;
    drawCylinder(cx, clamp01((p - ROLL_END) / (RESOLVE_END - ROLL_END)));
  }
  drawAnnotations(p);
}

gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fillEl, { scaleX: self.progress });
    },
  },
}).to(state, { p: 1, duration: 1 }, 0);

function frame() {
  render(state.p);
  requestAnimationFrame(frame);
}

async function boot() {
  try {
    await Promise.all([
      document.fonts.load('800 130px "Mona Sans Var"'),
      document.fonts.load('500 13px "Inter Var"'),
    ]);
  } catch (error) {
    /* fall back to whatever the browser resolves */
  }
  buildWord();
  buildSmear();
  ready = true;
}

new ResizeObserver(fit).observe(stage);
fit();
buildBg();
boot();
requestAnimationFrame(frame);
