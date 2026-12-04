/**
 * Wax seal melt. A burgundy wax blob presses itself onto the paper, the engraved crest
 * rings draw themselves around it, and then the monogram melts into focus: drawn in
 * slices with a wobbling displacement and a sag that both relax to zero, plus ghost
 * copies that converge as the wax sets. A squash lands the monogram, a sheen sweeps the
 * seal, and the piece fades and re-pours on a loop. Everything is a function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEAL_R = 150; // seal radius in px at reference scale
const POUR_END = 0.6; // seconds for the blob to press in
const CREST = [
  [0.6, 1.5], // outer engraved ring draw window
  [1.4, 2.3], // inner engraved ring draw window
];
const MELT = [2.3, 4.3]; // monogram melt-to-focus window
const SQUASH = [4.3, 4.9]; // the soft squash when the monogram lands
const SHEEN = [4.6, 5.8]; // sheen band sweep window
const HOLD_END = 6.8; // idle hold ends here
const LOOP = 7.4; // fade finishes and the seal re-pours
const MONO = 'S'; // the monogram letter
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const clamp01 = (u) => Math.max(0, Math.min(1, u));
const easeInOutCubic = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const easeOutBack = (u) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
};

let width = 1;
let height = 1;
let scale = 1;
let cx = 0;
let cy = 0;
let R = SEAL_R;

// Seeded edge wobble for the wax blob, stable within one loop.
const S1 = 1.7;
const S2 = 4.2;
const S3 = 2.6;
const edge = (a) => 1 + 0.028 * Math.sin(3 * a + S1) + 0.02 * Math.sin(5 * a + S2) + 0.014 * Math.sin(8 * a + S3);

// Offscreen: the monogram in wax-engraving colours (highlight below, dark above).
const mono = document.createElement('canvas');
const monoSize = 460;
mono.width = monoSize;
mono.height = monoSize;
let monoReady = false;

function drawMono() {
  const m = mono.getContext('2d');
  m.clearRect(0, 0, monoSize, monoSize);
  m.textAlign = 'center';
  m.textBaseline = 'middle';
  m.font = '700 300px "Lora Var"';
  m.globalAlpha = 0.5;
  m.fillStyle = '#b25263';
  m.fillText(MONO, monoSize / 2 + 5, monoSize / 2 + 7);
  m.globalAlpha = 1;
  m.fillStyle = '#43101c';
  m.fillText(MONO, monoSize / 2, monoSize / 2);
  monoReady = true;
}

// The monogram drawn with melt distortion: sagging slices, wobbling offset, ghost copies.
function drawMonogram(t, amp, squash) {
  const drawW = monoSize * 0.8 * scale;
  const x0 = cx - drawW / 2;
  const y0 = cy - drawW / 2;
  const map = drawW / monoSize;
  const slice = 4;
  const destH = slice * map;
  const ghosts = amp > 0.03;
  for (let sy = 0; sy < monoSize; sy += slice) {
    const yn = (sy - monoSize / 2) / monoSize;
    const wob = Math.sin(sy * 0.045 + t * 2.6) * 5 * scale + Math.sin(sy * 0.011 - t * 1.3) * 8 * scale;
    const off = amp * wob;
    const sag = amp * yn * 30 * scale;
    const dy = y0 + sy * map + sag + yn * drawW * (squash - 1);
    if (ghosts) {
      ctx.globalAlpha = 0.3;
      ctx.drawImage(mono, 0, sy, monoSize, slice, x0 - 2.4 * amp, dy, drawW, destH);
      ctx.globalAlpha = 0.3;
      ctx.drawImage(mono, 0, sy, monoSize, slice, x0 + 2.4 * amp, dy, drawW, destH);
      ctx.globalAlpha = 0.55;
      ctx.drawImage(mono, 0, sy, monoSize, slice, x0 + off, dy, drawW, destH);
    } else {
      ctx.globalAlpha = 1;
      ctx.drawImage(mono, 0, sy, monoSize, slice, x0 + off, dy, drawW, destH);
    }
  }
  ctx.globalAlpha = 1;
}

function blobPath(r) {
  ctx.beginPath();
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const rr = r * edge(a);
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr * 0.985;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function render(now) {
  const t = now % LOOP;
  ctx.clearRect(0, 0, width, height);
  ctx.globalAlpha = 1;

  const fade = t > HOLD_END ? Math.max(0, 1 - (t - HOLD_END) / (LOOP - HOLD_END)) : 1;
  const pour = easeOutBack(clamp01(t / POUR_END));
  const wobble = t > SHEEN[1] && t < HOLD_END ? 1 + 0.005 * Math.sin(t * 5) : 1;
  const sqT = clamp01((t - SQUASH[0]) / (SQUASH[1] - SQUASH[0]));
  const squash = 1 - 0.1 * Math.sin(Math.PI * sqT);

  // Paper shadow.
  ctx.save();
  ctx.translate(cx, cy + R * 0.06);
  ctx.scale(wobble, 2 - wobble);
  ctx.fillStyle = `rgba(36, 27, 18, ${0.22 * fade})`;
  ctx.beginPath();
  ctx.ellipse(0, R * 0.82, R * 0.94, R * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(pour * wobble, pour * wobble);
  ctx.translate(-cx, -cy);

  // Wax blob.
  blobPath(R);
  const grad = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.15, cx, cy, R * 1.12);
  grad.addColorStop(0, '#93303f');
  grad.addColorStop(0.55, '#6e1c2a');
  grad.addColorStop(1, '#571220');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#430e19';
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(176, 74, 88, 0.5)';
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.97, Math.PI * 1.05, Math.PI * 1.6);
  ctx.stroke();

  // Engraved crest rings, drawn as sweeping arcs.
  CREST.forEach(([from, to], i) => {
    const u = clamp01((t - from) / (to - from));
    if (u <= 0) return;
    const rr = i === 0 ? R * 0.8 : R * 0.64;
    const sweep = easeInOutCubic(u) * Math.PI * 2;
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#43101c';
    ctx.beginPath();
    ctx.arc(cx, cy, rr, -Math.PI / 2, -Math.PI / 2 + sweep);
    ctx.stroke();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(178, 82, 99, 0.45)';
    ctx.beginPath();
    ctx.arc(cx, cy, rr + 2.4, -Math.PI / 2, -Math.PI / 2 + sweep);
    ctx.stroke();
  });

  // The monogram, melting into focus.
  const meltU = clamp01((t - MELT[0]) / (MELT[1] - MELT[0]));
  if (t > MELT[0] - 0.05 && monoReady) {
    drawMonogram(t, (1 - easeInOutCubic(meltU)) * clamp01((t - (MELT[0] - 0.05)) / 0.25), squash);
  }
  ctx.restore();

  // Sheen band sweeping across the seal, clipped to the seal's own alpha.
  const sheenU = clamp01((t - SHEEN[0]) / (SHEEN[1] - SHEEN[0]));
  if (sheenU > 0 && sheenU < 1 && fade > 0) {
    const band = (sheenU * 2 - 1) * (R * 2.4);
    ctx.save();
    blobPath(R);
    ctx.clip();
    const gx = cx + band * 0.8;
    const g = ctx.createLinearGradient(gx - 70 * scale, cy - R, gx + 70 * scale, cy + R);
    const strength = Math.sin(Math.PI * sheenU) * 0.4 * fade;
    g.addColorStop(0, 'rgba(255, 228, 200, 0)');
    g.addColorStop(0.5, `rgba(255, 228, 200, ${strength.toFixed(3)})`);
    g.addColorStop(1, 'rgba(255, 228, 200, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - R * 1.3, cy - R * 1.3, R * 2.6, R * 2.6);
    ctx.restore();
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  scale = Math.min(1.15, Math.min(width, height) / 760);
  cx = width / 2;
  cy = height * 0.52;
  R = SEAL_R * scale;
}

new ResizeObserver(layout).observe(hero);
layout();

document.fonts.load('700 300px "Lora Var"').then(() => {
  drawMono();
  render(0);
});

const frame = (ms) => {
  render(ms / 1000);
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
