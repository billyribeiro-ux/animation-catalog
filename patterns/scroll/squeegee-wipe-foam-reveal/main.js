/**
 * Squeegee wipe foam reveal. A fogged pane hides the next chapter; scroll drags a full-height
 * squeegee across the glass. The blade scrapes the foam off in streaked lanes, a band of loose
 * foam gathers ahead of it, and the pane clears edge to edge into the next chapter.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TILT = 0.06; // lean of the blade and the wipe edge, dx per dy
const STRIPS = 9; // streak lanes left behind the blade
const FOAM_BAND = 0.08; // foam band gathered ahead of the blade, share of width
const EDGE_FEATHER = 80; // px over which the foam thins behind the blade
const DROPLETS = 130; // droplets baked into the fog
const SEED = 55219;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.scene');
const canvas = document.querySelector('[data-glass]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const noise = new Image();
noise.src = '/assets/noise.png';

const fog = document.createElement('canvas');
const fctx = fog.getContext('2d');
const work = document.createElement('canvas');
const wctx = work.getContext('2d');
const erase = document.createElement('canvas');
const ectx = erase.getContext('2d');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let foamDots = [];
let fogReady = false;
let progress = 0;

let state = SEED;
const random = () => {
  state = (state * 16807) % 2147483647;
  return state / 2147483647;
};

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  for (const c of [canvas, fog, work, erase]) {
    c.width = Math.round(W * DPR);
    c.height = Math.round(H * DPR);
  }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  fctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  wctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ectx.setTransform(DPR, 0, 0, DPR, 0, 0);

  state = SEED;
  foamDots = Array.from({ length: 26 }, () => ({
    u: random(),
    v: random() * 0.92 + 0.02,
    r: 4 + random() * 9,
  }));
  buildFog();
  draw(progress);
}

function buildFog() {
  fctx.globalCompositeOperation = 'source-over';
  fctx.clearRect(0, 0, W, H);
  const g = fctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#eef3f8');
  g.addColorStop(0.5, '#dfe7ee');
  g.addColorStop(1, '#e9eff5');
  fctx.fillStyle = g;
  fctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 16; i++) {
    const x = random() * W;
    const y = random() * H;
    const r = 90 + random() * 170;
    const blob = fctx.createRadialGradient(x, y, 0, x, y, r);
    blob.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
    blob.addColorStop(1, 'rgba(255, 255, 255, 0)');
    fctx.fillStyle = blob;
    fctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  if (noise.complete && noise.naturalWidth) {
    fctx.globalCompositeOperation = 'overlay';
    fctx.globalAlpha = 0.35;
    fctx.fillStyle = fctx.createPattern(noise, 'repeat');
    fctx.fillRect(0, 0, W, H);
    fctx.globalCompositeOperation = 'source-over';
    fctx.globalAlpha = 1;
  }
  for (let i = 0; i < DROPLETS; i++) {
    const x = random() * W;
    const y = random() * H;
    const r = 1.5 + random() * 3;
    fctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    fctx.beginPath();
    fctx.arc(x, y, r, 0, Math.PI * 2);
    fctx.fill();
    fctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    fctx.beginPath();
    fctx.arc(x - r * 0.32, y - r * 0.32, r * 0.3, 0, Math.PI * 2);
    fctx.fill();
    fctx.strokeStyle = 'rgba(150, 165, 180, 0.35)';
    fctx.lineWidth = 1;
    fctx.beginPath();
    fctx.arc(x, y, r, 0, Math.PI * 2);
    fctx.stroke();
  }
  fctx.letterSpacing = '7px';
  fctx.textAlign = 'center';
  fctx.font = `500 ${Math.max(11, Math.round(H * 0.02))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  fctx.fillStyle = 'rgba(96, 106, 120, 0.55)';
  fctx.fillText('CHAPTER 04 — THE CLEARING', W * 0.5, H * 0.5);
  fctx.letterSpacing = '0px';
  fogReady = true;
}

function draw(p) {
  progress = p;
  ctx.clearRect(0, 0, W, H);
  if (!fogReady) return;
  const fx = -0.25 * W + p * 1.6 * W;
  const xf = (y) => fx + (y - H / 2) * TILT;

  // 1. Erase mask: everything left of the blade, feathered into streaks behind it.
  ectx.globalCompositeOperation = 'source-over';
  ectx.clearRect(0, 0, W, H);
  ectx.fillStyle = '#fff';
  ectx.beginPath();
  ectx.moveTo(xf(0), 0);
  ectx.lineTo(xf(H), H);
  ectx.lineTo(-90, H);
  ectx.lineTo(-90, 0);
  ectx.closePath();
  ectx.fill();
  ectx.save();
  ectx.translate(fx, H / 2);
  ectx.rotate(Math.atan(TILT));
  const feather = ectx.createLinearGradient(-EDGE_FEATHER, 0, EDGE_FEATHER * 0.25, 0);
  feather.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
  feather.addColorStop(0.6, 'rgba(255, 255, 255, 0.65)');
  feather.addColorStop(1, 'rgba(255, 255, 255, 1)');
  ectx.fillStyle = feather;
  ectx.fillRect(-EDGE_FEATHER, -H, EDGE_FEATHER * 1.25, H * 2);
  ectx.restore();

  // 2. Fog minus erase, then the streak lanes the blade left behind.
  wctx.globalCompositeOperation = 'source-over';
  wctx.clearRect(0, 0, W, H);
  wctx.drawImage(fog, 0, 0, W, H);
  wctx.globalCompositeOperation = 'destination-out';
  wctx.drawImage(erase, 0, 0, W, H);
  wctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < STRIPS; i++) {
    const sx = ((i + 0.5) / STRIPS) * W + (H / 2) * TILT;
    if (sx >= fx) continue;
    wctx.save();
    wctx.translate(sx, H / 2);
    wctx.rotate(Math.atan(TILT));
    const streak = wctx.createLinearGradient(0, -H / 2, 0, H / 2);
    streak.addColorStop(0, 'rgba(233, 239, 245, 0.1)');
    streak.addColorStop(0.5, 'rgba(233, 239, 245, 0.5)');
    streak.addColorStop(1, 'rgba(233, 239, 245, 0.18)');
    wctx.fillStyle = streak;
    wctx.fillRect(-3.5, -H / 2, 7, H);
    wctx.restore();
  }
  ctx.drawImage(work, 0, 0, W, H);

  // 3. Foam gathering ahead of the blade.
  if (fx < W + 200) {
    const band = ctx.createLinearGradient(fx, 0, fx + W * FOAM_BAND, 0);
    band.addColorStop(0, 'rgba(244, 248, 252, 0.55)');
    band.addColorStop(1, 'rgba(244, 248, 252, 0)');
    ctx.fillStyle = band;
    ctx.fillRect(fx, 0, W * FOAM_BAND, H);
    for (const d of foamDots) {
      const x = fx + 6 + d.u * W * FOAM_BAND;
      const y = d.v * H;
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.5 + d.r / 26).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x, y, d.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(178, 196, 210, 0.4)';
      ctx.beginPath();
      ctx.arc(x + d.r * 0.3, y + d.r * 0.35, d.r * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 4. The squeegee itself.
  if (fx > -130 && fx < W + 130) {
    ctx.save();
    ctx.translate(fx, H / 2);
    ctx.rotate(Math.atan(TILT));
    ctx.fillStyle = '#8a939e';
    ctx.fillRect(-4, -H / 2 - 76, 8, 58);
    ctx.fillStyle = '#2b333d';
    ctx.beginPath();
    ctx.roundRect(-27, -H / 2 - 98, 54, 26, 13);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.beginPath();
    ctx.roundRect(-27, -H / 2 - 98, 54, 9, [13, 13, 0, 0]);
    ctx.fill();
    ctx.fillStyle = '#1d242d';
    ctx.beginPath();
    ctx.roundRect(-6, -H / 2 - 20, 12, H + 40, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(-6, -H / 2 - 20, 3, H + 40);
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
