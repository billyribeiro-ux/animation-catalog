/**
 * Flip-dot board: a 5×7 dot-matrix font is rendered as electromechanical dots. Scroll
 * resolves each chapter message with a left-to-right flip wave — every dot squashes flat
 * mid-flip like a real solenoid disc — sweeps the board clear between chapters, while a
 * route strip and caption track the chapter. Every frame is a pure function of progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the board lags behind the scroll
const TRACK_VH = 520; // scroll range in viewport heights
const FLIP_SPREAD = 0.42; // share of the wave the whole board spends flipping
const INK = '#ffb545'; // lit dot
const OFF = '#262a31'; // resting dot
const MESSAGES = ['DEPARTS 18:42', 'PLATFORM TWO', 'MIND THE GAP'];
// ---------------------------------------------------------------------------------------------

// 5×7 glyphs as 7 rows of 5-bit values, most significant bit = leftmost column.
const FONT = {
  A: [14, 17, 17, 31, 17, 17, 17],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  W: [17, 17, 17, 21, 21, 21, 10],
  1: [4, 12, 4, 4, 4, 4, 14],
  2: [14, 17, 1, 2, 4, 8, 31],
  4: [2, 6, 10, 18, 31, 2, 2],
  8: [14, 17, 17, 14, 17, 17, 14],
  ':': [0, 4, 0, 0, 0, 4, 0],
  ' ': [0, 0, 0, 0, 0, 0, 0],
};

const run = document.querySelector('[data-run]');
const canvas = document.querySelector('[data-board]');
const ctx = canvas.getContext('2d');
const caption = document.querySelector('[data-caption]');
const nodes = [...document.querySelectorAll('[data-node]')];
const links = [...document.querySelectorAll('[data-link]')];

const PAD = 2;
const cols = Math.max(...MESSAGES.map((m) => m.length)) * 6 - 1 + PAD * 2;
const rows = 11; // 7 glyph rows plus 2 rows of margin top and bottom
const N = cols * rows;

// Chapter windows: message resolves across [s, e]; null sweeps the board clear.
const CH = [
  { s: -0.3, e: -0.05, text: MESSAGES[0] },
  { s: 0.28, e: 0.36, text: null },
  { s: 0.36, e: 0.62, text: MESSAGES[1] },
  { s: 0.62, e: 0.7, text: null },
  { s: 0.7, e: 0.96, text: MESSAGES[2] },
];

function dotMap(text) {
  const map = new Array(N).fill(false);
  [...text].forEach((ch, ci) => {
    const glyph = FONT[ch] || FONT[' '];
    for (let gy = 0; gy < 7; gy++) {
      for (let gx = 0; gx < 5; gx++) {
        if ((glyph[gy] >> (4 - gx)) & 1) map[(gy + PAD) * cols + PAD + ci * 6 + gx] = true;
      }
    }
  });
  return map;
}
const MAPS = new Map(MESSAGES.map((m) => [m, dotMap(m)]));

// Fixed per-dot jitter so the wave reads as individual solenoids, not a hard wavefront.
let seed = 41;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const jitter = new Array(N).fill(0).map(() => rand() * 0.05);

let pitch = 12;
let offDot = null;
let onDot = null;

function makeDot(color, bright) {
  const sprite = document.createElement('canvas');
  sprite.width = pitch;
  sprite.height = pitch;
  const g = sprite.getContext('2d');
  g.fillStyle = color;
  g.beginPath();
  g.arc(pitch / 2, pitch / 2, pitch * 0.36, 0, Math.PI * 2);
  g.fill();
  if (bright) {
    g.fillStyle = 'rgba(255, 255, 255, 0.28)';
    g.beginPath();
    g.arc(pitch / 2 - pitch * 0.06, pitch / 2 - pitch * 0.08, pitch * 0.15, 0, Math.PI * 2);
    g.fill();
  }
  return sprite;
}

function layout() {
  const available = Math.max(320, canvas.parentElement.clientWidth - 52);
  pitch = Math.max(7, Math.min(14, Math.floor(available / cols)));
  canvas.width = cols * pitch;
  canvas.height = rows * pitch;
  canvas.style.width = `${canvas.width}px`;
  canvas.style.height = `${canvas.height}px`;
  offDot = makeDot(OFF, false);
  onDot = makeDot(INK, true);
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));

function draw(mp) {
  let index = 0;
  for (let i = 0; i < CH.length; i++) if (mp >= CH[i].s) index = i;
  const seg = CH[index];
  const fromMap = index > 0 && CH[index - 1].text ? MAPS.get(CH[index - 1].text) : null;
  const targetMap = seg.text ? MAPS.get(seg.text) : null;
  const wave = clamp01((mp - seg.s) / (seg.e - seg.s));

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const i = row * cols + col;
      const base = col / (cols - 1);
      const prog = wave * (1 + FLIP_SPREAD) - base * FLIP_SPREAD - jitter[i];
      const phase = clamp01(prog);
      const on = phase < 0.5 ? Boolean(fromMap && fromMap[i]) : Boolean(targetMap && targetMap[i]);
      const x = col * pitch;
      const y = row * pitch;
      if (phase === 0 || phase === 1) {
        ctx.drawImage(on ? onDot : offDot, x, y);
      } else {
        const h = 1.5 + (pitch * 0.72 - 1.5) * (1 - Math.abs(phase * 2 - 1));
        ctx.fillStyle = on ? INK : OFF;
        ctx.fillRect(x + pitch * 0.18, y + (pitch - h) / 2, pitch * 0.64, h);
      }
    }
  }

  caption.textContent = seg.text
    ? wave >= 1
      ? `NOW SHOWING — ${seg.text}`
      : `RESOLVING — ${seg.text}`
    : 'CLEARING THE BOARD';

  nodes.forEach((node, i) => node.classList.toggle('lit', mp >= [0, 0.34, 0.68][i]));
  links[0].style.transform = `scaleX(${clamp01(mp / 0.5)})`;
  links[1].style.transform = `scaleX(${clamp01((mp - 0.5) / 0.5)})`;
}

let progress = 0;
ScrollTrigger.create({
  trigger: run,
  start: 'top top',
  end: 'bottom bottom',
  scrub: SCRUB,
  onUpdate(self) {
    progress = self.progress;
    draw(progress);
  },
});

layout();
draw(0);
window.addEventListener('resize', () => {
  layout();
  draw(progress);
});
