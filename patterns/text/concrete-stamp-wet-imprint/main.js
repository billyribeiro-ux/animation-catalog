/**
 * Concrete stamp. Scroll progress drives one continuous job on a wet sidewalk pour: a
 * screed strikes the slab level, letter stamps tamp the street name in one by one with
 * bleed water glinting in the fresh impressions, then the concrete cures light around
 * the word. Every frame is a pure function of scroll progress, so each stop settles the
 * instant the scroll lands.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 420;      // scroll range of the page, in viewport heights (matches .track)
const SCREED_END = 0.3;    // progress when the screed reaches its parked corner
const STAMP_START = 0.3;   // progress when the first stamp presses
const STAMP_PITCH = 0.075; // progress between the starts of successive stamps
const STAMP_DUR = 0.11;    // progress span of one press: descend, seat, lift
const CURE_START = 0.72;   // progress where the cure begins
const WORD = 'ELM ST';     // stamped into the walk, one stamp per glyph
// ---------------------------------------------------------------------------------------------

const WET = [150, 145, 136];   // wet concrete base colour
const CURED = [204, 198, 187]; // cured concrete base colour
const PRESS = [86, 82, 74];    // pressed impression colour

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipLabel = document.querySelector('[data-chip-label]');
const chipValue = document.querySelector('[data-chip-value]');
const chipBar = document.querySelector('[data-chip-bar]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const state = { p: 0 };
let W = 1;
let H = 1;
let slab = null;
let metrics = null;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (p, a, b) => clamp01((p - a) / (b - a));
const smooth = (t) => t * t * (3 - 2 * t);
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// The concrete grain, pre-rendered once in grayscale and multiplied over the base tint.
function buildSlab() {
  slab = document.createElement('canvas');
  slab.width = canvas.width;
  slab.height = canvas.height;
  const s = slab.getContext('2d');
  s.setTransform(DPR, 0, 0, DPR, 0, 0);
  s.fillStyle = '#fff';
  s.fillRect(0, 0, W, H);
  seed = 11;
  for (let i = 0; i < 26; i++) {
    s.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,252' : '52,48,42'},${(0.02 + rnd() * 0.045).toFixed(3)})`;
    s.beginPath();
    s.ellipse(rnd() * W, rnd() * H, 60 + rnd() * 190, 40 + rnd() * 130, rnd() * 3, 0, Math.PI * 2);
    s.fill();
  }
  for (let i = 0; i < 1200; i++) {
    const g = 55 + Math.floor(rnd() * 160);
    s.fillStyle = `rgba(${g},${g},${g - 8},${(0.05 + rnd() * 0.1).toFixed(3)})`;
    s.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 1.6, 1 + rnd() * 1.6);
  }
  s.strokeStyle = 'rgba(255,255,250,0.05)';
  s.lineWidth = 30;
  for (let i = 0; i < 8; i++) {
    s.beginPath();
    s.arc(rnd() * W, rnd() * H, 150 + rnd() * 420, rnd() * 6, rnd() * 6 + 1.2);
    s.stroke();
  }
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildSlab();
  const font = Math.min(W * 0.155, H * 0.27);
  const track = font * 0.1;
  ctx.font = `800 ${Math.round(font)}px "Mona Sans Var", sans-serif`;
  const chars = [...WORD];
  const widths = chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + track * (chars.length - 1);
  let x = (W - total) / 2;
  const stamps = [];
  chars.forEach((c, i) => {
    if (c !== ' ') stamps.push({ c, x: x + widths[i] / 2, w: widths[i] });
    x += widths[i] + track;
  });
  metrics = { font, wordY: H * 0.58, stamps, joints: [H * 0.36, H * 0.78] };
}

function drawStampTool(st, desc, lift) {
  const m = metrics;
  const dy = -(1 - desc) * 330 - lift * 330;
  const bw = st.w * 1.4;
  const bh = m.font * 0.82;
  const yb = m.wordY + 6 + dy;
  const x = st.x;
  ctx.fillStyle = `rgba(28,26,22,${(0.26 * desc * (1 - lift)).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(x, m.wordY + 8, bw * 0.6, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b08a5c';
  ctx.beginPath();
  ctx.roundRect(x - bw / 2, yb - bh, bw, bh, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(84,60,32,0.85)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#8a6d45';
  ctx.fillRect(x - 9, yb - bh - 30, 18, 30);
  ctx.fillStyle = '#6e5535';
  ctx.beginPath();
  ctx.roundRect(x - 26, yb - bh - 44, 52, 16, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(58,42,22,0.9)';
  ctx.font = `800 ${Math.round(m.font * 0.58)}px "Mona Sans Var", sans-serif`;
  ctx.fillText(st.c, x, yb - bh * 0.24);
  ctx.font = `800 ${Math.round(m.font)}px "Mona Sans Var", sans-serif`;
}

function drawStamps(p, cure) {
  const m = metrics;
  ctx.font = `800 ${Math.round(m.font)}px "Mona Sans Var", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  m.stamps.forEach((st, i) => {
    const s = STAMP_START + i * STAMP_PITCH;
    const e = s + STAMP_DUR;
    const desc = ramp(p, s, s + STAMP_DUR * 0.45);
    const lift = p < s + STAMP_DUR * 0.45 ? 0 : ramp(p, s + STAMP_DUR * 0.62, e);
    const a = ramp(p, s + STAMP_DUR * 0.4, s + STAMP_DUR * 0.55);
    if (a > 0) {
      ctx.fillStyle = `rgba(255,252,242,${(0.45 * a).toFixed(3)})`;
      ctx.fillText(st.c, st.x, m.wordY + m.font * 0.024);
      ctx.fillStyle = `rgba(${PRESS[0]},${PRESS[1]},${PRESS[2]},${(0.88 * a).toFixed(3)})`;
      ctx.fillText(st.c, st.x, m.wordY);
      // bleed water glinting in the fresh impression, fading as the walk cures
      const glint = Math.max(0, 1 - Math.max(0, p - e) * 6.5) * (1 - cure * 1.15);
      if (glint > 0.03) {
        seed = 200 + i * 17;
        ctx.fillStyle = `rgba(255,255,250,${(0.16 * glint).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(st.x, m.wordY - m.font * 0.26, st.w * 0.34, m.font * 0.09, 0, 0, Math.PI * 2);
        ctx.fill();
        for (let k = 0; k < 6; k++) {
          ctx.fillStyle = `rgba(255,255,252,${(0.75 * glint).toFixed(3)})`;
          ctx.fillRect(st.x + (rnd() - 0.5) * st.w * 0.72, m.wordY - rnd() * m.font * 0.62, 2 + rnd() * 2.4, 1.6 + rnd() * 1.6);
        }
      }
    }
    if (p >= s && p <= e && (desc < 1 || lift < 1)) drawStampTool(st, desc, lift);
  });
}

function drawScreed(p) {
  const t = smooth(ramp(p, 0.02, SCREED_END));
  const x = W * (0.24 + 0.38 * t);
  const y = H * (0.845 - 0.125 * t);
  const bw = W * 0.4;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.15);
  ctx.fillStyle = 'rgba(28,26,22,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 26, bw * 0.52, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9cfb8';
  ctx.beginPath();
  ctx.roundRect(-bw / 2, -11, bw, 22, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(92,78,56,0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#8a7452';
  ctx.fillRect(-bw * 0.17, -44, 7, 34);
  ctx.fillRect(bw * 0.17 - 7, -44, 7, 34);
  ctx.fillStyle = '#6e5b3e';
  ctx.beginPath();
  ctx.roundRect(-bw * 0.17 - 12, -56, bw * 0.34 + 24, 13, 6);
  ctx.fill();
  ctx.restore();
}

// The stamp rack waits at the top right and empties as the word is tamped in.
function drawRack(p) {
  const m = metrics;
  const count = m.stamps.length;
  const bw = 30;
  const tw = count * (bw + 8) + 20;
  const x = W * 0.86 - tw / 2;
  const y = H * 0.135;
  ctx.fillStyle = 'rgba(30,28,24,0.18)';
  ctx.beginPath();
  ctx.ellipse(W * 0.86, y + 16, tw * 0.55, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a1825a';
  ctx.beginPath();
  ctx.roundRect(x, y, tw, 22, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(84,62,36,0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  let k = 0;
  ctx.font = '700 15px "Mona Sans Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  m.stamps.forEach((st, i) => {
    if (STAMP_START + i * STAMP_PITCH <= p + 0.004) return;
    const bx = x + 10 + k * (bw + 8);
    const by = y - 32;
    ctx.fillStyle = '#c09a6a';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, 32, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(84,62,36,0.7)';
    ctx.stroke();
    ctx.fillStyle = '#4c3a20';
    ctx.fillText(st.c, bx + bw / 2, by + 17);
    k += 1;
  });
  ctx.textBaseline = 'alphabetic';
}

function draw() {
  const p = state.p;
  const cure = smooth(ramp(p, CURE_START, 1));
  const base = WET.map((c, i) => Math.round(c + (CURED[i] - c) * cure));
  ctx.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(slab, 0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = `rgba(255,254,246,${(0.1 * (1 - cure)).toFixed(3)})`;
  ctx.fillRect(0, 0, W, H);
  metrics.joints.forEach((y) => {
    const d = Math.max(3, H * 0.011);
    ctx.fillStyle = 'rgba(56,52,46,0.5)';
    ctx.fillRect(0, y, W, d);
    ctx.fillStyle = 'rgba(255,252,242,0.3)';
    ctx.fillRect(0, y + d, W, 2);
  });
  drawStamps(p, cure);
  drawScreed(p);
  drawRack(p);
}

function updateChip(p) {
  let label = 'Striking off';
  if (p >= CURE_START) label = 'Curing';
  else if (p >= STAMP_START) {
    const done = metrics.stamps.filter((_, i) => p >= STAMP_START + i * STAMP_PITCH + STAMP_DUR).length;
    label = `Stamping ${done} of ${metrics.stamps.length}`;
  }
  chipLabel.textContent = label;
  chipValue.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  chipBar.style.transform = `scaleX(${p})`;
}

ScrollTrigger.create({
  trigger: '.track',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    state.p = self.progress;
    updateChip(self.progress);
  },
});

function frame() {
  if (metrics) draw();
  requestAnimationFrame(frame);
}

layout();
updateChip(state.p);
requestAnimationFrame(frame);
document.fonts.load('800 80px "Mona Sans Var"').then(layout);
window.addEventListener('resize', layout);
