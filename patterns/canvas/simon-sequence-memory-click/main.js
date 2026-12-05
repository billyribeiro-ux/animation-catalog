/**
 * Simon-style sequence memory. Four pads flash a pattern that grows by one step each round;
 * pad clicks echo it back with a per-pad glow (or a red fail flash) and the hub replays the
 * pattern. Every glow is an envelope over a timestamp, so the shared render loop cannot
 * stretch or shrink the timing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STEP = 0.74; // seconds between two pattern flashes
const ATTACK = 0.1; // seconds for a pad to reach full glow
const HOLD = 0.3; // seconds the glow holds before fading
const DECAY = 0.62; // seconds the glow takes to fade out
const FIRST_DELAY = 0.5; // seconds before the first flash of a replay
const FAIL_HOLD = 1.15; // seconds of fail flash before the pattern replays
const CLEAR_HOLD = 0.95; // seconds of celebration before the next round grows
const START_LEN = 3; // steps in the first round
const GAP = 16; // px between pads at full board size
const HUB_R = 0.13; // hub radius as a fraction of the board
const PAD_COLORS = ['#ff5a5f', '#ffb454', '#3fd2c7', '#a78bfa'];
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-board]');
const ctx = canvas.getContext('2d');
const roundEl = document.querySelector('[data-round]');
const stepsEl = document.querySelector('[data-steps]');
const stateEl = document.querySelector('[data-state]');
const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

let S = 100;
let now = 0;
let seq = [];
let flashes = []; // { pad, at, win }
let phase = 'show'; // show | input | wait
let echo = 0;
let round = 1;
let showEnd = 0;
let nextAt = 0;
let cleared = false;
let failAt = -10;
let clearAt = -10;
let hubAt = -10;

function layout() {
  S = Math.max(80, stage.clientWidth);
  canvas.width = Math.round(S * dpr);
  canvas.height = Math.round(S * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
new ResizeObserver(layout).observe(stage);
layout();

function scheduleShow(at) {
  flashes = seq.map((pad, i) => ({ pad, at: at + FIRST_DELAY + i * STEP, win: false }));
  phase = 'show';
  showEnd = at + FIRST_DELAY + seq.length * STEP;
  echo = 0;
  stateEl.textContent = 'watching';
}

function press(x, y) {
  if (Math.hypot(x - S / 2, y - S / 2) < S * HUB_R) {
    hubAt = now;
    scheduleShow(now + 0.05);
    return;
  }
  if (phase === 'wait') return;
  const pad = (x < S / 2 ? 0 : 2) + (y < S / 2 ? 0 : 1);
  if (pad === seq[echo]) {
    flashes.push({ pad, at: now, win: true });
    echo++;
    if (echo >= seq.length) {
      phase = 'wait';
      cleared = true;
      clearAt = now;
      nextAt = now + CLEAR_HOLD;
      round++;
      roundEl.textContent = String(round);
      stateEl.textContent = 'cleared';
    } else {
      stateEl.textContent = 'echoing';
    }
  } else {
    failAt = now;
    phase = 'wait';
    nextAt = now + FAIL_HOLD;
    echo = 0;
    stateEl.textContent = 'missed';
  }
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  const r = canvas.getBoundingClientRect();
  press(e.clientX - r.left, e.clientY - r.top);
});

for (let i = 0; i < START_LEN; i++) seq.push((Math.random() * 4) | 0);
stepsEl.textContent = String(seq.length);
scheduleShow(0.55);

function env(f) {
  const dt = now - f.at;
  if (dt <= 0 || dt >= ATTACK + HOLD + DECAY) return 0;
  if (dt < ATTACK) return dt / ATTACK;
  if (dt < ATTACK + HOLD) return 1;
  return 1 - (dt - ATTACK - HOLD) / DECAY;
}

function glow(pad) {
  let g = 0;
  for (let i = 0; i < flashes.length; i++) {
    if (flashes[i].pad === pad) g = Math.max(g, env(flashes[i]));
  }
  return g;
}

function render() {
  let w = 0;
  for (let i = 0; i < flashes.length; i++) {
    if (now - flashes[i].at < ATTACK + HOLD + DECAY) flashes[w++] = flashes[i];
  }
  flashes.length = w;

  if (phase === 'show' && now >= showEnd) {
    phase = 'input';
    echo = 0;
    stateEl.textContent = 'your turn';
  }
  if (phase === 'wait' && now >= nextAt) {
    if (cleared) {
      cleared = false;
      seq.push((Math.random() * 4) | 0);
      stepsEl.textContent = String(seq.length);
    }
    scheduleShow(nextAt);
  }

  const shakeT = now - failAt;
  const shake = shakeT > 0 && shakeT < 0.5 ? Math.sin(shakeT * 46) * 7 * (1 - shakeT / 0.5) : 0;
  const fail = Math.max(0, 1 - (now - failAt) / FAIL_HOLD);
  const clear = Math.max(0, 1 - (now - clearAt) / 0.8);

  ctx.clearRect(0, 0, S, S);
  ctx.save();
  ctx.translate(shake, 0);

  ctx.beginPath();
  ctx.roundRect(0, 0, S, S, Math.max(10, S * 0.03));
  ctx.fillStyle = '#13151b';
  ctx.fill();
  ctx.strokeStyle = 'rgba(244,241,234,0.09)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const half = S / 2;
  const q = half - GAP * 1.5;
  const big = Math.max(10, S * 0.05);
  const rects = [
    [GAP, GAP, [big, 10, 10, 10]],
    [half + GAP * 0.5, GAP, [10, big, 10, 10]],
    [GAP, half + GAP * 0.5, [10, 10, 10, big]],
    [half + GAP * 0.5, half + GAP * 0.5, [10, 10, big, 10]],
  ];
  for (let p = 0; p < 4; p++) {
    const rect = rects[p];
    const breathe = 0.17 + 0.05 * Math.sin(now * 1.4 + p * 1.7);
    const g = Math.max(glow(p), clear * 0.45);
    ctx.beginPath();
    ctx.roundRect(rect[0], rect[1], q, q, rect[2]);
    ctx.fillStyle = PAD_COLORS[p];
    ctx.globalAlpha = breathe;
    ctx.fill();
    if (g > 0) {
      ctx.globalAlpha = g * 0.92;
      ctx.shadowColor = PAD_COLORS[p];
      ctx.shadowBlur = 44 * g;
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(244,241,234,0.10)';
    ctx.stroke();
    if (fail > 0) {
      ctx.fillStyle = 'rgba(255,64,52,' + (0.55 * fail).toFixed(3) + ')';
      ctx.fill();
    }
  }

  const hr = S * HUB_R;
  ctx.beginPath();
  ctx.arc(half, half, hr, 0, Math.PI * 2);
  ctx.fillStyle = '#0e1015';
  ctx.fill();
  ctx.strokeStyle = 'rgba(244,241,234,0.12)';
  ctx.stroke();
  const hubG = Math.max(0, 1 - (now - hubAt) / 0.6);
  if (hubG > 0) {
    ctx.beginPath();
    ctx.arc(half, half, hr + (1 - hubG) * 30, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,180,84,' + (hubG * 0.55).toFixed(3) + ')';
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(half, half, 6.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(244,241,234,' + (0.42 + 0.25 * Math.sin(now * 2.4)).toFixed(3) + ')';
  ctx.fill();

  ctx.restore();
}

function frame(ms) {
  now = ms / 1000;
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
