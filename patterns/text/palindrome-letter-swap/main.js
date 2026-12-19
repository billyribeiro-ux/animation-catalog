/**
 * Palindrome letter swap. The fourteen letters of NEVER ODD OR EVEN pair off about the
 * centre of the string and trade places, each letter carrying its colour; because the
 * sentence is a palindrome, the line they leave behind reads exactly as it did — with the
 * colour ramp running the other way as the only trace of the commute. Every frame is a
 * pure function of a clock latched when the fonts are ready, so the loop's stages land
 * where the captures are scheduled.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'NEVERODDOREVEN';
const SPACE_AFTER = [4, 7, 9]; // letter index followed by a word space
const SWAP_START = 1.65;       // seconds in, when the first pair lifts off
const STAGGER = 0.3;           // seconds between launches, outermost pair first
const FLIGHT = 0.7;            // seconds for one pair to trade places
const AXIS_AT = 4.0;           // seconds in, when the mirror line draws itself
const HOLD_END = 7.6;          // seconds the settled proof holds before the fade
const FADE_END = 8.15;         // seconds the fade-out completes
const LOOP = 8.6;              // seconds of the whole loop
const ARC_SAG = 44;            // px the idle pair arcs sag under the line
const FLIGHT_ARC = [64, 40];   // px the two travellers rise, one above the other
const RAMP = ['#9c3a24', '#b8551e', '#c2882a', '#7f8c3a', '#2e7d6b', '#22638e', '#5a4a7d'];
// ---------------------------------------------------------------------------------------------

const N = WORD.length;
const PAIR_COUNT = N / 2;
const PAIRS = Array.from({ length: PAIR_COUNT }, (_, k) => [k, N - 1 - k]);
const INK = '#1c180e';

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseText = document.querySelector('[data-phase] b');
const countText = document.querySelector('[data-count]');
const deltaChip = document.querySelector('[data-delta]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const toRgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const mix = (a, b, t) => {
  const A = toRgb(a);
  const B = toRgb(b);
  return `rgb(${Math.round(A[0] + (B[0] - A[0]) * t)}, ${Math.round(A[1] + (B[1] - A[1]) * t)}, ${Math.round(A[2] + (B[2] - A[2]) * t)})`;
};
// One hue per letter, warm at the left edge cooling to the right; the hue travels with the letter.
const HUES = Array.from({ length: N }, (_, i) => {
  const x = (i / (N - 1)) * (RAMP.length - 1);
  const k = Math.min(RAMP.length - 2, Math.floor(x));
  return mix(RAMP[k], RAMP[k + 1], x - k);
});

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeInOut = (p) => (p < 0.5 ? 2 * p * p : 1 - ((-2 * p + 2) ** 2) / 2);
const flightP = (k, t) => clamp01((t - (SWAP_START + k * STAGGER)) / FLIGHT);

let W = 1;
let H = 1;
let U = 1;
let fs = 90;
let baseY = 0;
let capTop = 0;
let axisX = 0;
const slots = [];

function layout() {
  W = Math.max(320, hero.clientWidth);
  H = Math.max(240, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.max(0.55, Math.min(1.25, Math.min(W / 1280, H / 720)));
  const margin = W * 0.07;
  const units = N + SPACE_AFTER.length * 0.62;
  const cell = (W - margin * 2) / units;
  let x = margin;
  for (let i = 0; i < N; i++) {
    slots[i] = x + cell / 2;
    x += cell;
    if (SPACE_AFTER.includes(i)) x += cell * 0.62;
  }
  fs = Math.max(28, Math.min(cell * 1.3, H * 0.18));
  baseY = H * 0.62 + fs * 0.36;
  capTop = baseY - fs * 0.72;
  axisX = (slots[6] + slots[7]) / 2;
}

let t0 = null;
document.fonts.ready.then(() => {
  t0 = performance.now();
});

let lastPhase = '';
let lastCount = -1;

function render(now) {
  const t = t0 === null ? 0 : (Math.max(0, now - t0) / 1000) % LOOP;
  const env = t <= HOLD_END ? 1 : Math.max(0, 1 - (t - HOLD_END) / (FADE_END - HOLD_END));
  ctx.clearRect(0, 0, W, H);
  if (env <= 0) return;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  const arcY = baseY + fs * 0.2;
  const sag = ARC_SAG * U;

  // The specimen plate: its own ground for the word, the arcs and the mirror line.
  const plateX = W * 0.07;
  const plateW = W * 0.86;
  const plateTop = capTop - 90 * U;
  const plateBot = arcY + sag + 46 * U;
  ctx.globalAlpha = env;
  ctx.fillStyle = '#e5d8b4';
  ctx.beginPath();
  ctx.roundRect(plateX, plateTop, plateW, plateBot - plateTop, 14 * U);
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(28, 24, 14, 0.3)';
  ctx.stroke();
  ctx.font = `600 ${Math.round(11 * U)}px 'Inter Var'`;
  ctx.letterSpacing = `${Math.round(3 * U)}px`;
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.globalAlpha = 0.62 * env;
  ctx.fillText('PALINDROME · 14 LETTERS · 7 PAIRS', plateX + 26 * U, plateTop + 34 * U);
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'center';

  // Pair arcs under the line: faint before a swap, dashed while it flies, sealed after.
  for (let k = 0; k < PAIR_COUNT; k++) {
    const [a, b] = PAIRS[k];
    const p = flightP(k, t);
    const x1 = slots[a];
    const x2 = slots[b];
    ctx.beginPath();
    ctx.moveTo(x1, arcY);
    ctx.quadraticCurveTo((x1 + x2) / 2, arcY + sag, x2, arcY);
    ctx.strokeStyle = INK;
    if (p > 0 && p < 1) {
      ctx.setLineDash([7, 6]);
      ctx.globalAlpha = 0.75 * env;
      ctx.lineWidth = 2.2;
    } else if (p >= 1) {
      ctx.globalAlpha = 0.62 * env;
      ctx.lineWidth = 1.8;
    } else {
      ctx.globalAlpha = 0.4 * env;
      ctx.lineWidth = 1.8;
    }
    ctx.stroke();
    ctx.setLineDash([]);
    if (p >= 1) {
      ctx.beginPath();
      ctx.arc((x1 + x2) / 2, arcY + sag * 0.72, 2.6 * U, 0, Math.PI * 2);
      ctx.fillStyle = INK;
      ctx.globalAlpha = 0.55 * env;
      ctx.fill();
    }
  }

  ctx.font = `800 ${Math.round(fs)}px 'Mona Sans Var'`;
  if ('fontStretch' in ctx) ctx.fontStretch = 'semi-expanded';

  const drawLetter = (glyph, hue, x, y, rot) => {
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    ctx.globalAlpha = env;
    ctx.fillStyle = hue;
    ctx.fillText(glyph, 0, 0);
    ctx.restore();
  };

  // Seated letters: each slot holds its own letter until its pair has flown, then its twin's.
  for (let i = 0; i < N; i++) {
    const k = Math.min(i, N - 1 - i);
    const p = flightP(k, t);
    if (p > 0 && p < 1) continue;
    const src = p >= 1 ? N - 1 - i : i;
    const sway = Math.sin(t * 1.3 + i * 0.7) * 1.8 * U;
    drawLetter(WORD[src], HUES[src], slots[i], baseY + sway, 0);
  }

  // Travellers: the left letter takes the high arc, its twin the low one; they cross at the axis.
  for (let k = 0; k < PAIR_COUNT; k++) {
    const p = flightP(k, t);
    if (p <= 0 || p >= 1) continue;
    const [a, b] = PAIRS[k];
    const e = easeInOut(p);
    const lift = Math.sin(Math.PI * p);
    drawLetter(WORD[a], HUES[a], slots[a] + (slots[b] - slots[a]) * e, baseY - FLIGHT_ARC[0] * U * lift, 0.14 * lift);
    drawLetter(WORD[b], HUES[b], slots[b] + (slots[a] - slots[b]) * e, baseY - FLIGHT_ARC[1] * U * lift, -0.14 * lift);
  }

  // The mirror line, drawn in as the last pair settles.
  if (t >= AXIS_AT) {
    const a = clamp01((t - AXIS_AT) / 0.35) * env;
    ctx.strokeStyle = INK;
    ctx.globalAlpha = 0.8 * a;
    ctx.lineWidth = 2 * U;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(axisX, capTop - 34 * U);
    ctx.lineTo(axisX, arcY + sag + 24 * U);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.save();
    ctx.translate(axisX, capTop - 34 * U);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = INK;
    ctx.globalAlpha = 0.85 * a;
    ctx.fillRect(-4 * U, -4 * U, 8 * U, 8 * U);
    ctx.restore();
    ctx.font = `600 ${Math.round(11 * U)}px 'Inter Var'`;
    ctx.letterSpacing = `${Math.round(4 * U)}px`;
    ctx.fillStyle = INK;
    ctx.globalAlpha = 0.7 * a;
    ctx.fillText('SAME BOTH WAYS', axisX, capTop - 48 * U);
    ctx.letterSpacing = '0px';
  }

  // Chips follow the drawing: the count is derived from the pairs that are home.
  const done = PAIRS.reduce((n, _, k) => n + (flightP(k, t) >= 1 ? 1 : 0), 0);
  const phase = t < SWAP_START ? 'reading forward' : t < SWAP_START + (PAIR_COUNT - 1) * STAGGER + FLIGHT ? 'commuting pairs' : 'mirror holds';
  if (phase !== lastPhase) {
    lastPhase = phase;
    phaseText.textContent = phase;
    deltaChip.classList.toggle('on', phase === 'mirror holds');
  }
  if (done !== lastCount) {
    lastCount = done;
    countText.textContent = `${done}/${PAIR_COUNT}`;
  }
}

new ResizeObserver(layout).observe(hero);
layout();
render(performance.now());

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
