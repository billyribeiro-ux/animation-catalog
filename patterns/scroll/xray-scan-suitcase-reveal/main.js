/**
 * X-ray scan suitcase reveal. A suitcase sits on the inspection belt; scroll drags the scan
 * head across it, and everything the beam has already passed shows up as a glowing x-ray
 * view — shell ribs, contents and their labels appear item by item.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BAND_WIDTH = 0.14; // scan beam width, as a share of viewport width
const SCAN_PAD = 0.12; // head travels between 12% and 88% of the width
const LABEL_FADE = 0.05; // share of width a label takes to fade in once its item is scanned
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let progress = 0;

const CYAN = '#7df2ff';
const CYAN_DIM = 'rgba(125, 242, 255, 0.13)';
const CASE = { x: 0.34, y: 0.32, w: 0.32, h: 0.4 }; // suitcase bounds, shares of the viewport

function bottle(g, x, y, s) {
  g.beginPath();
  g.roundRect(x - 4 * s, y - 10 * s, 8 * s, 20 * s, 2.5 * s);
  g.fill();
  g.stroke();
  g.beginPath();
  g.rect(x - 1.6 * s, y - 14 * s, 3.2 * s, 4 * s);
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(x - 4 * s, y + 2 * s);
  g.lineTo(x + 4 * s, y + 2 * s);
  g.stroke();
}

function coil(g, x, y, s) {
  g.beginPath();
  g.arc(x, y, 5 * s, 0, Math.PI * 1.7);
  g.stroke();
  g.beginPath();
  g.arc(x, y, 2.8 * s, 0.6, Math.PI * 1.9);
  g.stroke();
  g.beginPath();
  g.moveTo(x + 5 * s, y - 1 * s);
  g.quadraticCurveTo(x + 9 * s, y + 2 * s, x + 7 * s, y + 6 * s);
  g.stroke();
}

function camera(g, x, y, s) {
  g.beginPath();
  g.roundRect(x - 8 * s, y - 5 * s, 16 * s, 10 * s, 1.5 * s);
  g.fill();
  g.stroke();
  g.beginPath();
  g.arc(x, y, 3.4 * s, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(x, y, 1.4 * s, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.strokeRect(x + 5 * s, y - 7 * s, 3 * s, 2 * s);
}

function shoe(g, x, y, s) {
  g.beginPath();
  g.moveTo(x - 10 * s, y + 3 * s);
  g.quadraticCurveTo(x - 9 * s, y - 4 * s, x - 3 * s, y - 3 * s);
  g.quadraticCurveTo(x + 4 * s, y - 2 * s, x + 9 * s, y - 5 * s);
  g.quadraticCurveTo(x + 11 * s, y - 4 * s, x + 10 * s, y + 3 * s);
  g.closePath();
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(x - 10 * s, y + 3 * s);
  g.lineTo(x + 10 * s, y + 3 * s);
  g.stroke();
}

function book(g, x, y, s) {
  g.save();
  g.translate(x, y);
  g.rotate(-0.18);
  g.beginPath();
  g.roundRect(-7 * s, -2.4 * s, 14 * s, 4.8 * s, 0.8 * s);
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(-7 * s, -0.6 * s);
  g.lineTo(7 * s, -0.6 * s);
  g.stroke();
  g.restore();
}

function keys(g, x, y, s) {
  g.beginPath();
  g.arc(x - 2 * s, y - 1.5 * s, 2.4 * s, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(x + 2.6 * s, y + 1 * s, 1.6 * s, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.moveTo(x + 4 * s, y + 2.2 * s);
  g.lineTo(x + 7 * s, y + 5 * s);
  g.stroke();
}

const ITEMS = [
  { x: 0.395, y: 0.42, label: 'LIQUIDS · 100 ML', draw: bottle },
  { x: 0.45, y: 0.62, label: 'CHARGER CABLE', draw: coil },
  { x: 0.5, y: 0.4, label: 'MIRRORLESS BODY', draw: camera },
  { x: 0.545, y: 0.62, label: 'SNEAKERS · EU 43', draw: shoe },
  { x: 0.575, y: 0.38, label: 'FIELD NOTES A5', draw: book },
  { x: 0.625, y: 0.56, label: 'KEYS · 2 RINGS', draw: keys },
];

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  draw(progress);
}

function draw(p) {
  progress = p;
  const cx = CASE.x * W;
  const cy = CASE.y * H;
  const cw = CASE.w * W;
  const ch = CASE.h * H;
  const s = ch / 60;
  const sx = (SCAN_PAD + (1 - 2 * SCAN_PAD) * p) * W;
  const bw = W * BAND_WIDTH * 0.5;

  // Inspection room.
  ctx.fillStyle = '#070b0e';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(125, 242, 255, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0.5; x < W; x += 120) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let y = 0.5; y < H; y += 120) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();

  // Conveyor belt and rollers.
  const beltY = cy + ch + 30;
  ctx.strokeStyle = 'rgba(159, 180, 196, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W * 0.04, beltY);
  ctx.lineTo(W * 0.96, beltY);
  ctx.stroke();
  ctx.fillStyle = 'rgba(159, 180, 196, 0.16)';
  for (let x = W * 0.08; x < W * 0.94; x += 90) {
    ctx.beginPath();
    ctx.arc(x, beltY + 12, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Suitcase silhouette: shell, handle, wheels, tag.
  ctx.fillStyle = '#11161c';
  ctx.strokeStyle = '#2b333c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(cx, cy, cw, ch, 14);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(cx + cw * 0.4, cy - 16, cw * 0.2, 16, 6);
  ctx.stroke();
  for (const wx of [cx + cw * 0.16, cx + cw * 0.84]) {
    ctx.beginPath();
    ctx.arc(wx, cy + ch + 10, 7, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.roundRect(cx + cw * 0.88, cy + ch * 0.2, 16, 26, 4);
  ctx.stroke();

  // X-ray view of everything the beam has already passed.
  const edge = sx + bw * 0.55;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, edge, H);
  ctx.clip();
  ctx.beginPath();
  ctx.roundRect(cx, cy, cw, ch, 14);
  ctx.clip();
  ctx.strokeStyle = 'rgba(125, 242, 255, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx + cw * 0.5, cy);
  ctx.lineTo(cx + cw * 0.5, cy + ch);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(125, 242, 255, 0.2)';
  for (let k = 1; k < 4; k++) {
    ctx.beginPath();
    ctx.moveTo(cx + (cw * k) / 4, cy + 4);
    ctx.lineTo(cx + (cw * k) / 4, cy + ch - 4);
    ctx.stroke();
  }
  for (const item of ITEMS) {
    ctx.fillStyle = CYAN_DIM;
    ctx.strokeStyle = CYAN;
    ctx.lineWidth = 1.4;
    item.draw(ctx, item.x * W, item.y * H, s);
  }
  ctx.restore();

  // The scan head: beam, centre line, carriages.
  const beam = ctx.createLinearGradient(sx - bw, 0, sx + bw, 0);
  beam.addColorStop(0, 'rgba(125, 242, 255, 0)');
  beam.addColorStop(0.5, 'rgba(125, 242, 255, 0.1)');
  beam.addColorStop(1, 'rgba(125, 242, 255, 0)');
  ctx.fillStyle = beam;
  ctx.fillRect(sx - bw, 0, bw * 2, H);
  ctx.fillStyle = 'rgba(125, 242, 255, 0.5)';
  ctx.fillRect(sx - 1, 0, 2, H);
  for (const ry of [H * 0.05, H * 0.9]) {
    ctx.fillStyle = '#10161c';
    ctx.strokeStyle = 'rgba(125, 242, 255, 0.7)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(sx - 26, ry, 52, 30, 6);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx, ry + 15, 7, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.font = `500 ${Math.max(9, Math.round(H * 0.013))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(125, 242, 255, 0.75)';
  ctx.fillText('kV 140 · mA 1.2', sx, H * 0.05 - 8);

  // Labels for the items the beam has fully read.
  ITEMS.forEach((item, idx) => {
    const ix = item.x * W;
    const iy = item.y * H;
    const alpha = Math.max(0, Math.min(1, (sx - (item.x + 0.045) * W) / (W * LABEL_FADE)));
    if (alpha <= 0) return;
    const above = idx % 2 === 0;
    const ty = above ? iy - 14 * s : iy + 21 * s;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = 'rgba(191, 233, 255, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ix, ty + (above ? 5 : -7));
    ctx.lineTo(ix, ty + (above ? 10 : -12));
    ctx.stroke();
    ctx.fillStyle = '#bfe9ff';
    ctx.fillText(item.label, ix, ty);
    ctx.globalAlpha = 1;
  });

  readout.textContent = `${String(Math.round(p * 100)).padStart(3, '0')} %`;
  gsap.set(fill, { scaleX: p });
}

layout();

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    draw(self.progress);
  },
});

window.addEventListener('resize', layout);
