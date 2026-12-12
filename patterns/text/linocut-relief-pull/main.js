/**
 * Linocut relief pull.
 *
 * Scroll runs the print three times over: a gouge clears the linoleum ground away from the
 * raised word (curling chips falling to the bench), a brayer inks the raised letters in one
 * pass, and a burnished pull lifts the proof sheet printed with the crisp black headline.
 * Every frame is drawn from the scrub progress, so the page settles as soon as scrolling
 * stops.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CARVE = [0.0, 0.4];   // progress span of the carving pass
const INK = [0.4, 0.62];    // progress span of the brayer pass
const PULL = [0.66, 0.94];  // paper on, burnish, lift
const CARVE_HEAD = 0.38;    // share of the ground already cut when the page opens
const CHIPS = 7;            // chips in the carving debris
// ---------------------------------------------------------------------------------------------

// Chunky slab letterforms drawn as strokes in a unit box (0..1).
const GLYPHS = {
  P: { w: 0.72, closed: false, polys: [[[0.10, 0.00], [0.10, 1.00]], [[0.10, 0.03], [0.72, 0.03], [0.72, 0.50], [0.10, 0.50]]] },
  R: { w: 0.80, closed: false, polys: [[[0.10, 0.00], [0.10, 1.00]], [[0.10, 0.03], [0.72, 0.03], [0.72, 0.50], [0.10, 0.50]], [[0.40, 0.50], [0.80, 1.00]]] },
  O: { w: 0.94, closed: true, polys: [[[0.06, 0.03], [0.94, 0.03], [0.94, 0.97], [0.06, 0.97]]] },
  F: { w: 0.86, closed: false, polys: [[[0.12, 0.00], [0.12, 1.00]], [[0.12, 0.03], [0.86, 0.03]], [[0.12, 0.46], [0.72, 0.46]]] },
};
const WORD = 'PROOF';

const BG = '#191510';
const BENCH = '#241c12';
const RAW = '#cfc2a6';
const CUT = '#f6edda';
const CUTLINE = '#4a4234';
const INKBLACK = '#0e0b08';
const WOOD = '#b38054';
const PAPER = '#f7f2e4';

const stage = document.querySelector('[data-stage]');
const ctx = stage.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let progress = 0;
let lastLabel = '';
let block = null;
let benchY = 0;
let letters = [];
let wordW = 0;
let L = 100;
let lw = 30;
let gap = 12;
let sheet = null;
let steps = [];
let chips = [];

let seed = 5;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const norm = (p, win) => Math.max(0, Math.min(1, (p - win[0]) / (win[1] - win[0])));
const smooth = (x) => x * x * (3 - 2 * x);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (x) => Math.max(0, Math.min(1, x));

function rr(x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function strokeGlyph(ch, ox, oy, size, weight, color, alpha) {
  const g = GLYPHS[ch];
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = weight;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
  g.polys.forEach((poly) => {
    ctx.beginPath();
    poly.forEach((pt, i) => {
      const x = ox + pt[0] * size;
      const y = oy + pt[1] * size;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    if (g.closed) ctx.closePath();
    ctx.stroke();
  });
  ctx.restore();
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  stage.width = Math.round(W * dpr);
  stage.height = Math.round(H * dpr);
  block = { w: W * 0.5, h: H * 0.48, cx: W * 0.62, cy: H * 0.572, rot: -0.035 };
  block.x = block.cx - block.w / 2;
  block.y = block.cy - block.h / 2;
  benchY = H * 0.8;
  L = block.h * 0.335;
  lw = L * 0.34;
  gap = L * 0.12;
  seed = 5;
  letters = [];
  const chars = WORD.split('');
  const widths = chars.map((ch) => GLYPHS[ch].w * L);
  wordW = widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
  let x = block.cx - wordW / 2;
  chars.forEach((ch, i) => {
    letters.push({ ch, x0: x, x1: x + widths[i] });
    x += widths[i] + gap;
  });
  sheet = { w: block.w * 0.84, h: block.h * 0.84, fx: W * 0.775, fy: H * 0.25, frot: 0.05 };
  steps = [];
  for (let sx = 0; sx < block.w + 40; sx += 26) steps.push((rnd() - 0.5) * 10);
  chips = [];
  for (let i = 0; i < CHIPS; i++) {
    chips.push({
      dx: 70 + rnd() * (block.w - 180),
      delay: 0.08 + (i / CHIPS) * 0.5 + rnd() * 0.06,
      spin: (rnd() - 0.5) * 9,
      size: 9 + rnd() * 8,
      restY: benchY + 16 + rnd() * 42,
    });
  }
}

function drawChip(chip, cleared) {
  const ft = clamp01((cleared - chip.delay) / 0.16);
  if (ft <= 0) return;
  const originX = block.cx + (chip.dx - block.w / 2);
  const originY = block.y + block.h * 0.66;
  const x = lerp(originX, originX + 70, ft);
  const y = lerp(originY, chip.restY, smooth(ft)) - 130 * Math.sin(Math.PI * ft);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(chip.spin * ft);
  rr(-chip.size, -chip.size * 0.38, chip.size * 2, chip.size * 0.76, chip.size * 0.38);
  ctx.fillStyle = '#e3d5b8';
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 50, 36, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function draw() {
  const p = progress;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);

  // Lamp glow behind the press bench.
  const glow = ctx.createRadialGradient(block.cx, block.cy * 0.8, 0, block.cx, block.cy * 0.8, H * 0.85);
  glow.addColorStop(0, 'rgba(255, 214, 160, 0.10)');
  glow.addColorStop(1, 'rgba(255, 214, 160, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Bench.
  ctx.fillStyle = BENCH;
  ctx.fillRect(0, benchY, W, H - benchY);
  ctx.strokeStyle = 'rgba(255, 226, 180, 0.10)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, benchY + 1);
  ctx.lineTo(W, benchY + 1);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 2;
  for (let y = benchY + 38; y < H; y += 38) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Ink slab on the bench.
  rr(block.x + block.w - 190, benchY + 22, 150, 24, 6);
  ctx.fillStyle = '#0a0908';
  ctx.fill();

  // Block shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(block.cx + 18, block.y + block.h + 10, block.w * 0.55, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  const cleared = CARVE_HEAD + (1 - CARVE_HEAD) * smooth(norm(p, CARVE));
  const inkF = smooth(norm(p, INK));
  const brayerX = lerp(block.x + 80, letters[letters.length - 1].x1 + 8, inkF);

  // The lino block, drawn in its own rotated frame.
  ctx.save();
  ctx.translate(block.cx, block.cy);
  ctx.rotate(block.rot);
  const bw = block.w;
  const bh = block.h;
  rr(-bw / 2, -bh / 2, bw, bh, 8);
  ctx.fillStyle = RAW;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Cleared ground: lighter cut-away lino sweeping across behind the gouge.
  const xF = -bw / 2 + cleared * bw;
  ctx.save();
  rr(-bw / 2, -bh / 2, bw, bh, 8);
  ctx.clip();
  ctx.fillStyle = CUT;
  ctx.fillRect(-bw / 2, -bh / 2, xF + bw / 2, bh);
  ctx.strokeStyle = 'rgba(74, 66, 52, 0.10)';
  ctx.lineWidth = 1.5;
  for (let x = -bw / 2 + 8; x < xF; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, -bh / 2);
    ctx.lineTo(x - 18, bh / 2);
    ctx.stroke();
  }
  ctx.strokeStyle = CUTLINE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  const segs = 12;
  for (let i = 0; i <= segs; i++) {
    const y = -bh / 2 + (i / segs) * bh;
    const x = xF + steps[Math.min(steps.length - 1, Math.floor((i / segs) * steps.length))];
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();

  // Raised letters: dark cut border where the ground has been cleared, ink where the
  // brayer has passed.
  letters.forEach((letter) => {
    const lx = letter.x0 - block.cx;
    const passed = clamp01((xF - lx) / L);
    if (passed > 0) strokeGlyph(letter.ch, lx, -L / 2, L, lw * 1.16, CUTLINE, 0.85 * passed);
    strokeGlyph(letter.ch, lx, -L / 2, L, lw, RAW, 1);
    if (brayerX >= letter.x1 - 1) strokeGlyph(letter.ch, lx, -L / 2, L, lw, INKBLACK, 1);
  });

  // The gouge at the cut frontier.
  const gougeA = 1 - norm(p, [CARVE[1] - 0.03, CARVE[1] + 0.02]);
  if (gougeA > 0.01) {
    ctx.save();
    ctx.globalAlpha = gougeA;
    ctx.translate(xF, -bh * 0.1);
    ctx.rotate(-0.55);
    ctx.beginPath();
    ctx.moveTo(-26, 0);
    ctx.lineTo(10, -7);
    ctx.lineTo(10, 7);
    ctx.closePath();
    ctx.fillStyle = '#3a3a3e';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    rr(10, -5, 120, 10, 5);
    ctx.fillStyle = WOOD;
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  chips.forEach((chip) => drawChip(chip, cleared));

  // Brayer: crossing the block during the ink pass, parked on the bench afterwards.
  const inking = norm(p, INK);
  const parked = p > INK[1];
  if (inking > 0 || parked) {
    ctx.save();
    if (parked) {
      ctx.translate(block.cx + block.w * 0.42, benchY + 40);
      ctx.rotate(1.35);
    } else {
      ctx.globalAlpha = Math.min(1, norm(p, [INK[0] - 0.02, INK[0] + 0.04]));
      ctx.translate(brayerX, block.cy);
    }
    rr(30, -92, 16, 72, 7);
    ctx.fillStyle = '#54575c';
    ctx.fill();
    ctx.save();
    ctx.translate(38, -92);
    ctx.rotate(-0.35);
    rr(-32, -9, 64, 18, 9);
    ctx.fillStyle = WOOD;
    ctx.fill();
    ctx.restore();
    rr(-75, -23, 150, 46, 23);
    ctx.fillStyle = '#17130e';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-52, -12);
    ctx.lineTo(52, -12);
    ctx.stroke();
    ctx.restore();
  }

  // Proof sheet: laid on the block, burnished, then lifted with the print.
  const q = norm(p, PULL);
  if (q > 0) {
    const qOn = smooth(norm(q, [0, 0.3]));
    const qL = smooth(norm(q, [0.55, 0.92]));
    const sx = lerp(lerp(block.cx + 60, block.cx, qOn), sheet.fx, qL);
    const sy = lerp(lerp(benchY + sheet.h * 0.55, block.cy, qOn), sheet.fy, qL);
    const rot = lerp(-0.01, sheet.frot, qL);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.12 + 0.25 * qL})`;
    ctx.beginPath();
    ctx.ellipse(sx + 16, sy + sheet.h * 0.52 + 18, sheet.w * 0.5, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rot);
    rr(-sheet.w / 2, -sheet.h / 2, sheet.w, sheet.h, 6);
    ctx.fillStyle = PAPER;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.lineWidth = 2;
    ctx.stroke();
    const printA = qL;
    if (printA > 0.01) {
      const s0 = letters[0].x0;
      letters.forEach((letter) => {
        const ox = -wordW * 0.42 + (letter.x0 - s0) * 0.84;
        strokeGlyph(letter.ch, ox, -L * 0.42, L * 0.84, lw * 0.84, INKBLACK, printA);
      });
    }
    ctx.restore();
    // Burnisher rubbing the sheet down.
    const qB = norm(q, [0.32, 0.54]);
    if (qB > 0 && qB < 1) {
      const dx2 = block.cx + Math.sin(qB * Math.PI * 2) * block.w * 0.3;
      const dy2 = block.cy + Math.sin(qB * Math.PI * 4) * 20;
      const fade = Math.sin(qB * Math.PI);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(dx2, dy2);
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.fillStyle = '#787d84';
      ctx.fill();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.lineWidth = 2;
      ctx.stroke();
      rr(-5, -86, 10, 60, 5);
      ctx.fillStyle = WOOD;
      ctx.fill();
      ctx.restore();
    }
  }

  let label;
  if (p < CARVE[1]) label = `CUT ${String(Math.round(cleared * 100)).padStart(2, '0')}%`;
  else if (p < INK[1]) label = `INK ${String(Math.round(inkF * 100)).padStart(2, '0')}%`;
  else if (q < 0.55) label = 'PULL · BURNISHING';
  else label = 'PROOF PULLED';
  if (label !== lastLabel) {
    lastLabel = label;
    readout.textContent = label;
  }
  fill.style.transform = `scaleX(${p})`;
}

function frame() {
  draw();
  requestAnimationFrame(frame);
}

layout();
draw();
ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    progress = self.progress;
  },
});
window.addEventListener('resize', () => {
  layout();
});
requestAnimationFrame(frame);
