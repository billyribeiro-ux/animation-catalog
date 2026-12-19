/**
 * Ambigram half-turn identity. A dial holds the word NOON and its needle; the rotor
 * turns a full half turn in the plane, holds, and turns back. Because every glyph is
 * chosen to survive inversion (N, O are 180-degree symmetric; P/D, M/W are rotation
 * pairs), the word reads the same at 180 degrees. POD, SUNS, MOW and SONS follow in a
 * staggered row. As the rotor passes the midpoint of its turn the dial inverts to dark,
 * and a stamp marks the second reading, so the upside-down state is unmistakably a new
 * page. Everything is a pure function of a clock that latches when the fonts are ready.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'NOON'; // the hero ambigram: must read the same upside down
const ROW = ['POD', 'SUNS', 'MOW', 'SONS']; // smaller ambigram words that follow the turn
const HOLD_UPRIGHT = 0.7; // seconds held at 0 degrees before the turn
const TURN_DURATION = 2.15; // seconds for the half turn
const HOLD_INVERTED = 1.3; // seconds held at 180 degrees
const TURN_BACK = 2.15; // seconds for the turn back to upright
const STAGGER = 0.08; // seconds between row words starting their turn
const FLIP_START = 140; // angle where the dial begins inverting to dark
const FLIP_END = 170; // angle where the inversion completes
const TICKS = 36; // ticks around the dial
const DISC_LIGHT = '#eee5d0';
const DISC_DARK = '#181510';
const WORD_LIGHT = '#1d1a13';
const WORD_DARK = '#f4efe2';
const NEEDLE_LIGHT = '#b8451a';
const NEEDLE_DARK = '#ff7a45';
const TICK_LIGHT = [29, 26, 19, 0.45];
const TICK_DARK = [244, 239, 226, 0.55];
// ---------------------------------------------------------------------------------------------

const T1 = HOLD_UPRIGHT + TURN_DURATION; // half turn complete
const T2 = T1 + HOLD_INVERTED; // inverted hold complete
const T3 = T2 + TURN_BACK; // back upright
const LOOP = T3 + HOLD_UPRIGHT + 0.4;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const inOutQuad = (p) => (p < 0.5 ? 2 * p * p : 1 - 2 * Math.pow(1 - p, 2));
const outCubic = (p) => 1 - Math.pow(1 - p, 3);
const smooth = (v, a, b) => clamp01((v - a) / (b - a));
const pad3 = (n) => String(n).padStart(3, '0');

function angleAt(t) {
  if (t < HOLD_UPRIGHT) return 0;
  if (t < T1) return 180 * inOutQuad((t - HOLD_UPRIGHT) / TURN_DURATION);
  if (t < T2) return 180;
  if (t < T3) return 180 + 180 * inOutQuad((t - T2) / TURN_BACK);
  return 360;
}

function stateAt(t) {
  const angle = angleAt(t);
  let flip;
  if (t < T2) flip = smooth(angle, FLIP_START, FLIP_END);
  else flip = 1 - smooth(angle, 360 - FLIP_END, 360 - FLIP_START);
  let phase;
  if (t < HOLD_UPRIGHT || t >= T3) phase = 'FIRST READING';
  else if (t < T1) phase = 'IN FLIGHT';
  else if (t < T2) phase = 'READS AGAIN';
  else phase = 'RETURNING';
  const stampP = t >= T1 && t < T2 ? clamp01((t - T1) / 0.3) : 0;
  return { angle, flip, phase, stampP };
}

const channel = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mixNum = (a, b, t) => a + (b - a) * t;
function hexMix(a, b, t) {
  const A = channel(a);
  const B = channel(b);
  return `rgb(${Math.round(mixNum(A[0], B[0], t))}, ${Math.round(mixNum(A[1], B[1], t))}, ${Math.round(mixNum(A[2], B[2], t))})`;
}
function tickMix(a, b, t) {
  return `rgba(${Math.round(mixNum(a[0], b[0], t))}, ${Math.round(mixNum(a[1], b[1], t))}, ${Math.round(mixNum(a[2], b[2], t))}, ${mixNum(a[3], b[3], t).toFixed(3)})`;
}

const dial = document.querySelector('[data-dial]');
const rotor = document.querySelector('[data-rotor]');
const needle = document.querySelector('[data-needle]');
const word = document.querySelector('[data-word]');
const chip = document.querySelector('[data-chip]');
const stamp = document.querySelector('[data-stamp]');
const flips = [...document.querySelectorAll('[data-flip]')];

// Build the tick ring once; the ticks do not rotate, the needle does.
const ticksBox = document.querySelector('[data-ticks]');
for (let i = 0; i < TICKS; i += 1) {
  const tick = document.createElement('div');
  tick.className = i % 9 === 0 ? 'tick major' : 'tick';
  tick.style.opacity = i % 9 === 0 ? '1' : '0.55';
  tick.style.transform = `rotate(${(i * 360) / TICKS}deg) translateY(-${i % 9 === 0 ? 224 : 227}px)`;
  ticksBox.appendChild(tick);
}

// The row words turn inside fixed cells, so while they turn each one is scaled by the
// factor that keeps its turned bounding box inside the cell: full size at 0 and 180
// degrees, narrowed at the quarter turn. Sizes are the words' own unturned layout boxes,
// re-measured once the real fonts are ready.
let rowFit = null;
function measureRow() {
  rowFit = flips.map((el) => {
    const cell = el.parentElement;
    return {
      w: el.offsetWidth,
      h: el.offsetHeight,
      cw: cell.clientWidth - 6,
      ch: cell.clientHeight - 6,
    };
  });
}

// The loop's time zero latches when the fonts are ready, so the gate's captures land on
// the planned stages: upright hold, mid-turn, the upside-down reading.
let t0 = null;
document.fonts.ready.then(() => {
  measureRow();
  t0 = performance.now();
});

function apply(t) {
  const s = stateAt(t);
  rotor.style.transform = `rotate(${s.angle}deg)`;
  dial.style.background = hexMix(DISC_LIGHT, DISC_DARK, s.flip);
  word.style.color = hexMix(WORD_LIGHT, WORD_DARK, s.flip);
  needle.style.background = hexMix(NEEDLE_LIGHT, NEEDLE_DARK, s.flip);
  dial.style.setProperty('--tickc', tickMix(TICK_LIGHT, TICK_DARK, s.flip));
  chip.textContent = `ANGLE ${pad3(Math.round(s.angle) % 360)}° · ${s.phase}`;
  if (s.stampP > 0) {
    stamp.style.opacity = String(s.stampP);
    stamp.style.transform = `rotate(-6deg) scale(${(1.45 - 0.45 * outCubic(s.stampP)).toFixed(4)})`;
  } else {
    stamp.style.opacity = '0';
  }
  flips.forEach((el, i) => {
    const a = angleAt((((t - i * STAGGER) % LOOP) + LOOP) % LOOP);
    if (!rowFit) measureRow();
    const f = rowFit[i];
    const rad = (a * Math.PI) / 180;
    const c = Math.abs(Math.cos(rad));
    const s = Math.abs(Math.sin(rad));
    const k = Math.min(1, f.cw / (f.w * c + f.h * s), f.ch / (f.w * s + f.h * c));
    el.style.transform = `rotate(${a}deg) scale(${k.toFixed(4)})`;
  });
}

function frame(now) {
  const t = t0 === null ? 0 : ((((now - t0) / 1000) % LOOP) + LOOP) % LOOP;
  apply(t);
  requestAnimationFrame(frame);
}
apply(0);
requestAnimationFrame(frame);
