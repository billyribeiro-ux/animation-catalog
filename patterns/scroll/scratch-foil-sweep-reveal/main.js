/**
 * Scratch foil sweep reveal. A sheet of metallic scratch foil covers the artwork; scroll
 * scrubs a tilted sweep mask across it, tearing the foil away along a soft ragged edge
 * while loose flakes curl off the front and pile along the bottom of the frame.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TILT = 0.16; // sweep edge angle, as horizontal drift per vertical pixel
const FLAKES = 150; // loose flakes torn from the surface
const FLAKE_LEAD = 70; // ragged scatter ahead of the clean edge, px
const EDGE_FEATHER = 70; // soft transition at the wipe front, px
const PILE_TILT = 0.35; // how far a flake slides down per pixel of wipe past it
const SEED = 99173;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.scene');
const canvas = document.querySelector('[data-foil]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const noise = new Image();
noise.src = '/assets/noise.png';

const foil = document.createElement('canvas');
const fctx = foil.getContext('2d');
const work = document.createElement('canvas');
const wctx = work.getContext('2d');
const erase = document.createElement('canvas');
const ectx = erase.getContext('2d');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let flakes = [];
let foilReady = false;
let progress = 0;

let state = SEED;
const random = () => {
  state = (state * 16807) % 2147483647;
  return state / 2147483647;
};
const frontAt = (p) => -0.2 * W + p * 1.5 * W;

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  for (const c of [canvas, foil, work, erase]) {
    c.width = Math.round(W * DPR);
    c.height = Math.round(H * DPR);
  }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  fctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  wctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ectx.setTransform(DPR, 0, 0, DPR, 0, 0);

  state = SEED;
  flakes = Array.from({ length: FLAKES }, () => ({
    x: (random() * 1.5 - 0.2) * W,
    y: random() * (H - 40) + 20,
    r: 2 + random() * 5.5,
    a: random() * Math.PI,
    jx: (random() - 0.5) * 26,
    jy: (random() - 0.5) * 26,
  }));
  buildFoil();
  draw(progress);
}

function buildFoil() {
  const g = fctx.createLinearGradient(0, H, W, 0);
  g.addColorStop(0, '#c7cad1');
  g.addColorStop(0.22, '#9ba1ab');
  g.addColorStop(0.45, '#e3e6ea');
  g.addColorStop(0.62, '#878d98');
  g.addColorStop(0.8, '#d4d7dd');
  g.addColorStop(1, '#a6acb6');
  fctx.globalCompositeOperation = 'source-over';
  fctx.globalAlpha = 1;
  fctx.fillStyle = g;
  fctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 60; i++) {
    const y = random() * H;
    const h = 1 + random() * 3;
    fctx.fillStyle =
      random() < 0.5
        ? `rgba(255, 255, 255, ${(0.03 + random() * 0.05).toFixed(3)})`
        : `rgba(47, 52, 62, ${(0.03 + random() * 0.05).toFixed(3)})`;
    fctx.fillRect(0, y, W, h);
  }
  if (noise.complete && noise.naturalWidth) {
    fctx.globalCompositeOperation = 'overlay';
    fctx.globalAlpha = 0.4;
    fctx.fillStyle = fctx.createPattern(noise, 'repeat');
    fctx.fillRect(0, 0, W, H);
    fctx.globalCompositeOperation = 'source-over';
    fctx.globalAlpha = 1;
  }

  const bx = W * 0.4;
  const by = H * 0.32;
  const bw = W * 0.46;
  const bh = H * 0.36;
  fctx.setLineDash([10, 12]);
  fctx.strokeStyle = 'rgba(64, 70, 80, 0.55)';
  fctx.lineWidth = 1.5;
  fctx.strokeRect(bx, by, bw, bh);
  fctx.setLineDash([]);
  fctx.letterSpacing = '6px';
  fctx.textAlign = 'center';
  const titleY = by + bh / 2;
  fctx.font = `600 ${Math.max(12, Math.round(H * 0.024))}px 'Inter Var', sans-serif`;
  fctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  fctx.fillText('SCRATCH HERE', bx + bw / 2, titleY - 1);
  fctx.fillStyle = 'rgba(74, 80, 90, 0.85)';
  fctx.fillText('SCRATCH HERE', bx + bw / 2, titleY + 1.5);
  fctx.letterSpacing = '3px';
  fctx.font = `500 ${Math.max(10, Math.round(H * 0.016))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  fctx.fillStyle = 'rgba(74, 80, 90, 0.7)';
  fctx.fillText('ONE CLEAR VIEW UNDERNEATH', bx + bw / 2, titleY + Math.round(H * 0.045));
  fctx.letterSpacing = '0px';
  foilReady = true;
}

function draw(p) {
  progress = p;
  ctx.clearRect(0, 0, W, H);
  if (!foilReady) return;
  const fx = frontAt(p);
  const xf = (y) => fx + (y - H / 2) * TILT;

  // 1. The erase mask: a solid sweep with a feathered front and ragged flake holes.
  ectx.globalCompositeOperation = 'source-over';
  ectx.clearRect(0, 0, W, H);
  ectx.fillStyle = '#fff';
  ectx.beginPath();
  ectx.moveTo(xf(0), 0);
  ectx.lineTo(xf(H), H);
  ectx.lineTo(W + 90, H);
  ectx.lineTo(W + 90, 0);
  ectx.closePath();
  ectx.fill();
  ectx.save();
  ectx.translate(fx, H / 2);
  ectx.rotate(Math.atan(TILT));
  const feather = ectx.createLinearGradient(-EDGE_FEATHER, 0, EDGE_FEATHER, 0);
  feather.addColorStop(0, 'rgba(255, 255, 255, 0)');
  feather.addColorStop(0.6, 'rgba(255, 255, 255, 0.55)');
  feather.addColorStop(1, 'rgba(255, 255, 255, 1)');
  ectx.fillStyle = feather;
  ectx.fillRect(-EDGE_FEATHER, -H, EDGE_FEATHER * 2, H * 2);
  ectx.restore();
  for (const f of flakes) {
    const ss = f.x + (f.y - H / 2) * TILT;
    if (ss < fx + FLAKE_LEAD) {
      ectx.beginPath();
      ectx.arc(f.x + f.jx, f.y + f.jy, f.r * 1.15, 0, Math.PI * 2);
      ectx.fill();
    }
  }

  // 2. Foil minus erase, over the artwork.
  wctx.globalCompositeOperation = 'source-over';
  wctx.clearRect(0, 0, W, H);
  wctx.drawImage(foil, 0, 0, W, H);
  wctx.globalCompositeOperation = 'destination-out';
  wctx.drawImage(erase, 0, 0, W, H);
  wctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(work, 0, 0, W, H);

  // 3. A glint of light on the live edge.
  ctx.save();
  ctx.translate(fx, H / 2);
  ctx.rotate(Math.atan(TILT));
  const glint = ctx.createLinearGradient(-30, 0, 30, 0);
  glint.addColorStop(0, 'rgba(255, 255, 255, 0)');
  glint.addColorStop(0.5, 'rgba(255, 255, 255, 0.5)');
  glint.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glint;
  ctx.fillRect(-30, -H, 60, H * 2);
  ctx.restore();

  // 4. Loose flakes curl off the front and slide down into a pile.
  for (const f of flakes) {
    const ss = f.x + (f.y - H / 2) * TILT;
    if (ss >= fx) continue;
    const slide = Math.min((fx - ss) * PILE_TILT, H - f.y - 12);
    if (slide <= 0) continue;
    const x = f.x + f.jx + slide * TILT * 0.5;
    const y = Math.min(f.y + f.jy + slide, H - 10 - f.r);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(f.a + slide * 0.012);
    ctx.fillStyle = 'rgba(150, 156, 166, 0.95)';
    ctx.beginPath();
    ctx.roundRect(-f.r, -f.r * 0.42, f.r * 2, f.r * 0.84, f.r * 0.42);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fillRect(-f.r * 0.6, -f.r * 0.3, f.r * 0.9, f.r * 0.2);
    ctx.restore();
  }

  readout.textContent = `${String(Math.round(p * 100)).padStart(3, '0')} %`;
  gsap.set(fill, { scaleX: p });
}

const noiseReady = new Promise((res) => {
  if (noise.complete) return res();
  noise.onload = () => res();
  noise.onerror = () => res();
});

Promise.all([document.fonts.ready, noiseReady]).then(layout);

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    draw(self.progress);
  },
});

window.addEventListener('resize', layout);
