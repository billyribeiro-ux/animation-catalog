/**
 * Hangul jamo assembly.
 *
 * Korean is composed, not handwritten: consonant and vowel strokes (jamo) start loose on the
 * plate, fly into square syllable blocks, and the finished blocks kern into one running word.
 * Scroll scrubs the whole assembly; every frame is a pure function of the scrub progress, so
 * the page settles the instant the scroll stops.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BLOCK = 0.4;             // syllable block side, fraction of viewport height
const SCATTER = 120;           // px radius of the loose scatter around each seat
const LOOSE = 1.18;            // scale of a jamo while it is still loose (1 = seated)
const SEAT_A = [0.06, 0.34];   // progress window in which the first syllable seats
const SEAT_B = [0.42, 0.68];   // progress window in which the second syllable seats
const KERN = [0.72, 0.92];     // progress window in which the blocks slide into the word
const JIG_FADE = [0.72, 0.86]; // progress window in which the dashed seat guides fade
// ---------------------------------------------------------------------------------------------

// Jamo drawn as strokes in a unit box (0..1); a circle is [cx, cy, r] in the same units.
const JAMO = {
  'ㅎ': { strokes: [[[0.62, 0.02], [0.62, 0.98]], [[0.46, 0.44], [0.88, 0.44]]], circle: [0.25, 0.25, 0.24] },
  'ㅏ': { strokes: [[[0.24, 0.02], [0.24, 0.98]], [[0.24, 0.40], [0.98, 0.40]]] },
  'ㄴ': { strokes: [[[0.08, 0.02], [0.08, 0.98], [0.92, 0.98]]] },
  'ㄱ': { strokes: [[[0.06, 0.03], [0.94, 0.03], [0.94, 0.97]]] },
  'ㅡ': { strokes: [[[0.02, 0.50], [0.98, 0.50]]] },
  'ㄹ': { strokes: [[[0.08, 0.03], [0.92, 0.03], [0.92, 0.50], [0.08, 0.50], [0.08, 0.97], [0.92, 0.97]]] },
};

// Each syllable: the slot each jamo occupies inside the square block, in fractions of the side.
const SYLLABLES = [
  { order: ['ㅎ', 'ㅏ', 'ㄴ'], slots: { 'ㅎ': [0.02, 0.02, 0.50, 0.55], 'ㅏ': [0.53, 0.02, 0.98, 0.58], 'ㄴ': [0.06, 0.58, 0.94, 0.98] } },
  { order: ['ㄱ', 'ㅡ', 'ㄹ'], slots: { 'ㄱ': [0.08, 0.02, 0.92, 0.32], 'ㅡ': [0.14, 0.40, 0.86, 0.58], 'ㄹ': [0.06, 0.62, 0.94, 0.98] } },
];

const CREAM = '#f4efe4';
const INK = '#221c13';

const stage = document.querySelector('[data-stage]');
const ctx = stage.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let B = 100;
let pieces = [];
let finals = [];
let apart = [];
let progress = 0;
let lastLabel = '';

// Deterministic scatter so every load composes the same frames.
let seed = 11;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const norm = (p, win) => Math.max(0, Math.min(1, (p - win[0]) / (win[1] - win[0])));
const smooth = (x) => x * x * (3 - 2 * x);
const lerp = (a, b, t) => a + (b - a) * t;

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  stage.width = Math.round(W * dpr);
  stage.height = Math.round(H * dpr);
  B = H * BLOCK;
  const sx = W * 0.7;
  const cy = H * 0.5;
  finals = [[sx - B * 0.53, cy], [sx + B * 0.53, cy]];
  apart = [[sx - B * 0.72, cy - B * 0.24], [sx + B * 0.72, cy + B * 0.24]];
  seed = 11;
  pieces = [];
  const windows = [SEAT_A, SEAT_B];
  SYLLABLES.forEach((syl, si) => {
    syl.order.forEach((g, gi) => {
      const start = lerp(windows[si][0], windows[si][1] - 0.14, gi / 2);
      const angle = rnd() * Math.PI * 2;
      const rad = SCATTER * (0.45 + 0.55 * rnd());
      const rot = (rnd() - 0.5) * 1.3;
      const slot = syl.slots[g];
      // How far the loose stroke reaches right of its own center at the loose scale and this
      // rotation, so the scatter can be clamped inside the plate's right border instead of
      // running off the frame edge.
      const bw = (slot[2] - slot[0]) * B * LOOSE;
      const bh = (slot[3] - slot[1]) * B * LOOSE;
      const shape = JAMO[g];
      const cr = Math.cos(rot);
      const sr = Math.sin(rot);
      let reach = 0;
      shape.strokes.forEach((poly) => poly.forEach((pt) => {
        reach = Math.max(reach, cr * (pt[0] - 0.5) * bw - sr * (pt[1] - 0.5) * bh);
      }));
      if (shape.circle) {
        reach = Math.max(reach, cr * (shape.circle[0] - 0.5) * bw - sr * (shape.circle[1] - 0.5) * bh + shape.circle[2] * Math.min(bw, bh));
      }
      reach += Math.max(6, B * 0.13 * LOOSE) / 2 + 26; // round caps plus the drop shadow
      pieces.push({
        g,
        si,
        box: slot,
        seatOffset: [(slot[0] + slot[2]) / 2 - 0.5, (slot[1] + slot[3]) / 2 - 0.5],
        scatter: {
          x: Math.max(W * 0.42, Math.min(W * 0.98 - reach, apart[si][0] + Math.cos(angle) * rad)),
          y: Math.max(H * 0.11, Math.min(H * 0.89, apart[si][1] + Math.sin(angle) * rad)),
          rot,
        },
        win: [start, start + 0.14],
      });
    });
  });
}

function drawJamo(piece, x, y, rot, scale, e) {
  const slot = piece.box;
  const bw = (slot[2] - slot[0]) * B * scale;
  const bh = (slot[3] - slot[1]) * B * scale;
  const shape = JAMO[piece.g];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  if (e < 0.98) {
    ctx.shadowColor = `rgba(32, 26, 18, ${0.3 * (1 - e)})`;
    ctx.shadowBlur = 16;
    ctx.shadowOffsetX = 6;
    ctx.shadowOffsetY = 10;
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(6, B * 0.13 * scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  shape.strokes.forEach((poly) => {
    ctx.beginPath();
    poly.forEach((pt, i) => {
      const px = (pt[0] - 0.5) * bw;
      const py = (pt[1] - 0.5) * bh;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  });
  if (shape.circle) {
    ctx.beginPath();
    ctx.arc((shape.circle[0] - 0.5) * bw, (shape.circle[1] - 0.5) * bh, shape.circle[2] * Math.min(bw, bh), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function draw() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, W, H);

  // Type-specimen plate the assembly is built on, clear of the copy column.
  ctx.fillStyle = '#ece5d1';
  ctx.fillRect(W * 0.4, H * 0.1, W * 0.58, H * 0.8);
  ctx.strokeStyle = 'rgba(34, 28, 19, 0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(W * 0.4 + 0.5, H * 0.1 + 0.5, W * 0.58 - 1, H * 0.8 - 1);
  ctx.strokeStyle = 'rgba(194, 71, 46, 0.55)';
  ctx.lineWidth = 2;
  [[0.4, 0.1, 1, 1], [0.98, 0.1, -1, 1], [0.4, 0.9, 1, -1], [0.98, 0.9, -1, -1]].forEach(([fx, fy, dx, dy]) => {
    const tx = W * fx;
    const ty = H * fy;
    ctx.beginPath();
    ctx.moveTo(tx + dx * 16, ty);
    ctx.lineTo(tx, ty);
    ctx.lineTo(tx, ty + dy * 16);
    ctx.stroke();
  });

  const kern = smooth(norm(progress, KERN));
  const jig = 1 - smooth(norm(progress, JIG_FADE));
  if (jig > 0.01) {
    ctx.save();
    ctx.setLineDash([10, 12]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = `rgba(194, 71, 46, ${0.5 * jig})`;
    finals.forEach((c) => ctx.strokeRect(c[0] - B / 2, c[1] - B / 2, B, B));
    ctx.restore();
  }

  let seated = 0;
  pieces.forEach((piece) => {
    const e = smooth(norm(progress, piece.win));
    if (e >= 1) seated++;
    const bx = lerp(apart[piece.si][0], finals[piece.si][0], kern) + piece.seatOffset[0] * B;
    const by = lerp(apart[piece.si][1], finals[piece.si][1], kern) + piece.seatOffset[1] * B;
    const x = lerp(piece.scatter.x, bx, e);
    const y = lerp(piece.scatter.y, by, e);
    drawJamo(piece, x, y, piece.scatter.rot * (1 - e), 1 + (LOOSE - 1) * (1 - e), e);
  });

  const label = `SEATED ${seated}/6 · KERN ${String(Math.round(kern * 100)).padStart(3, '0')}%`;
  if (label !== lastLabel) {
    lastLabel = label;
    readout.textContent = label;
  }
  fill.style.transform = `scaleX(${progress})`;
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
