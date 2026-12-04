/**
 * Iron filings on a magnet. A grid of short steel lines covers the hero; each relaxes toward
 * a lazy rest angle and snaps into the radial field of a magnet that chases the pointer, then
 * eases back when it moves on. Filings inside the letterforms are inked copper and read as
 * the word; the rest stay faint.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'MAGNET';
const GAP = 15; // px between filings
const FIELD_R = 240; // px reach of the field
const PULL = 9; // px a filing shifts toward the magnet at full strength
const FOLLOW = 5.5; // how fast the magnet chases the pointer, per second
const WIGGLE = 0.38; // radians of idle jitter outside the word
const WIGGLE_GLYPH = 0.16; // calmer jitter inside the letterforms, keeps the word sharp
const ROAM = 0.3; // share of the stage the idle magnet roams
const PAPER = '#ede8dc';
const FAINT = 'rgba(32, 27, 18, 0.14)';
const COPPER = '#b8451a';
const STEEL = '#221c12';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let filings = []; // { x, y, rest, phase, glyph }
let halo = null; // pre-rendered glow sprite for the magnet
const magnet = { x: 0, y: 0 };
const pointer = { x: 0, y: 0, seen: -10 };
let lastNow = performance.now();

function buildHalo() {
  const size = 340;
  halo = document.createElement('canvas');
  halo.width = size;
  halo.height = size;
  const hc = halo.getContext('2d');
  const g = hc.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(184, 69, 26, 0.2)');
  g.addColorStop(0.55, 'rgba(184, 69, 26, 0.05)');
  g.addColorStop(1, 'rgba(184, 69, 26, 0)');
  hc.fillStyle = g;
  hc.fillRect(0, 0, size, size);
}

function buildGrid() {
  filings = [];
  const mask = document.createElement('canvas');
  mask.width = W;
  mask.height = H;
  const mc = mask.getContext('2d');
  let size = Math.round(H * 0.3);
  mc.font = `900 ${size}px "Mona Sans Var"`;
  const limit = W * 0.8;
  const wide = mc.measureText(WORD).width;
  if (wide > limit) size = Math.max(20, Math.floor((size * limit) / wide));
  mc.font = `900 ${size}px "Mona Sans Var"`;
  mc.textBaseline = 'alphabetic';
  mc.fillStyle = '#000';
  mc.fillText(WORD, (W - mc.measureText(WORD).width) / 2, H / 2 + size * 0.35);
  const data = mc.getImageData(0, 0, W, H).data;
  let seed = 11;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let gy = GAP * 0.5; gy < H; gy += GAP) {
    for (let gx = GAP * 0.5; gx < W; gx += GAP) {
      const px = Math.min(W - 1, Math.max(0, Math.round(gx)));
      const py = Math.min(H - 1, Math.max(0, Math.round(gy)));
      filings.push({
        x: gx + (rand() - 0.5) * 3,
        y: gy + (rand() - 0.5) * 3,
        rest: rand() * Math.PI * 2,
        phase: rand() * Math.PI * 2,
        glyph: data[(py * W + px) * 4 + 3] > 120,
      });
    }
  }
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  magnet.x = W * 0.5;
  magnet.y = H * 0.44;
  buildGrid();
}

hero.addEventListener('pointermove', (event) => {
  const box = hero.getBoundingClientRect();
  pointer.x = event.clientX - box.left;
  pointer.y = event.clientY - box.top;
  pointer.seen = performance.now() / 1000;
});

function render(now) {
  const t = now / 1000;
  const dt = Math.min(0.5, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;
  const idle = t - pointer.seen > 1.1;
  const tx = idle ? W * (0.5 + ROAM * 0.9 * Math.sin(t * 0.21)) : pointer.x;
  const ty = idle ? H * (0.44 + ROAM * 0.8 * Math.sin(t * 0.29 + 1.7)) : pointer.y;
  const k = 1 - Math.exp(-FOLLOW * dt);
  magnet.x += (tx - magnet.x) * k;
  magnet.y += (ty - magnet.y) * k;

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  const r2 = FIELD_R * FIELD_R;
  const faint = new Path2D();
  const inked = new Path2D();
  for (const f of filings) {
    const dx = magnet.x - f.x;
    const dy = magnet.y - f.y;
    const d2 = dx * dx + dy * dy;
    const w = Math.exp(-d2 / r2);
    const d = Math.sqrt(d2) + 0.001;
    const toward = Math.atan2(dy, dx);
    const delta = Math.atan2(Math.sin(toward - f.rest), Math.cos(toward - f.rest));
    const ang =
      f.rest +
      delta * w +
      Math.sin(t * 2.3 + f.phase) * (f.glyph ? WIGGLE_GLYPH : WIGGLE) * (1 - w) * 0.5;
    const ox = (dx / d) * w * PULL;
    const oy = (dy / d) * w * PULL;
    const hl = (f.glyph ? 6.4 : 3.8) * (1 + w * 0.5);
    const ca = Math.cos(ang) * hl;
    const sa = Math.sin(ang) * hl;
    const p = f.glyph ? inked : faint;
    p.moveTo(f.x + ox - ca, f.y + oy - sa);
    p.lineTo(f.x + ox + ca, f.y + oy + sa);
  }
  ctx.lineCap = 'round';
  ctx.strokeStyle = FAINT;
  ctx.lineWidth = 1.4;
  ctx.stroke(faint);
  ctx.strokeStyle = COPPER;
  ctx.lineWidth = 2.2;
  ctx.stroke(inked);
  ctx.drawImage(halo, magnet.x - 170, magnet.y - 170);
  ctx.beginPath();
  ctx.arc(magnet.x, magnet.y, 7, 0, Math.PI * 2);
  ctx.fillStyle = STEEL;
  ctx.fill();
  ctx.strokeStyle = 'rgba(237, 232, 220, 0.9)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
buildHalo();
layout();
render(performance.now());
requestAnimationFrame(frame);
document.fonts.ready.then(() => document.fonts.load('900 100px "Mona Sans Var"')).then(buildGrid);
