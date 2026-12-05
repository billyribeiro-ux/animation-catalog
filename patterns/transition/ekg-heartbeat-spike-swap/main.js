/**
 * EKG heartbeat spike swap. A lead-II trace idles across the monitor strip; pressing the
 * defib pad charges the line until it fires one giant QRS spike that sweeps the whole
 * viewport, whites the screen out at its peak, and lands on the post-shock view where a
 * calm rhythm resumes. Everything on the overlay canvas is drawn from the state each
 * frame, so replays and interrupts are safe.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BPM_A = 72; // resting rhythm on the first view
const BPM_B = 64; // recovered rhythm on the second view
const BPM_CHARGED = 122; // heart rate the readout climbs to while the pad charges
const CHARGE_TIME = 0.5; // seconds of charging before the spike fires
const SPIKE_TRAVEL = 0.72; // seconds for the giant spike to sweep the viewport
const FLASH_IN = 0.3; // seconds to reach full white at the spike peak
const FLASH_OUT = 0.55; // seconds the white fades off the next view
const SWAP_AT = 1.04; // timeline second where the views swap under the white
const TRACE_SPEED = 165; // px per second the strip trace scrolls
const SPIKE_HEIGHT = 1.5; // spike peak height, in viewport heights
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('[data-view="a"]');
const viewB = document.querySelector('[data-view="b"]');
const strips = [...document.querySelectorAll('[data-strip]')];
const hrs = [...document.querySelectorAll('[data-hr]')];
const rhythms = [...document.querySelectorAll('[data-rhythm]')];
const pad = document.querySelector('[data-pad]');
const replayBtn = document.querySelector('[data-replay]');
const canvas = document.querySelector('[data-fx]');
const ctx = canvas.getContext('2d');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;
let W = 1;
let H = 1;
let stripRect = null;

const state = { charge: 0, front: 0, flash: 0 };
let mode = 'A'; // which view's strip is live
let spikeOn = false;
let playing = false;
let shownHr = -1;

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  measureStrip();
}

function measureStrip() {
  const strip = strips[mode === 'A' ? 0 : 1];
  const r = strip.getBoundingClientRect();
  stripRect = { left: r.left, right: r.right, top: r.top, height: r.height };
}

// Synthetic PQRST complex: a sum of narrow gaussian bumps over one normalised beat.
const gauss = (x, w) => Math.exp(-(x * x) / (w * w));
function beat(phase) {
  return (
    0.13 * gauss(phase - 0.16, 0.034) -
    0.08 * gauss(phase - 0.318, 0.013) +
    1.0 * gauss(phase - 0.342, 0.013) -
    0.26 * gauss(phase - 0.372, 0.016) +
    0.3 * gauss(phase - 0.56, 0.052)
  );
}

function bpmNow() {
  if (mode === 'B') return BPM_B;
  return BPM_A + state.charge * (BPM_CHARGED - BPM_A);
}

function drawStrip(now) {
  if (!stripRect) return;
  const period = 60 / bpmNow();
  const amp = stripRect.height * 0.34 * (1 + state.charge * 0.35);
  const base = stripRect.top + stripRect.height * 0.62;
  const color = mode === 'A' ? '#c3271f' : '#0c7f66';
  ctx.beginPath();
  for (let x = stripRect.left; x <= stripRect.right; x += 2) {
    const t = now - (stripRect.right - x) / TRACE_SPEED;
    const phase = ((t / period) % 1 + 1) % 1;
    const y = base - beat(phase) * amp;
    if (x <= stripRect.left) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.shadowColor = color;
  ctx.shadowBlur = 7;
  ctx.stroke();
  ctx.shadowBlur = 0;
}

function drawSpike() {
  const base = H * 0.42;
  const front = state.front * (W + 260) - 130;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 2) {
    const d = (x - front) / W;
    const y =
      base -
      H * SPIKE_HEIGHT * gauss(d, 0.075) +
      H * 0.34 * gauss(d - 0.085, 0.045) -
      H * 0.16 * gauss(d + 0.05, 0.04);
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = '#a3160f';
  ctx.lineWidth = 3.5;
  ctx.lineJoin = 'round';
  ctx.shadowColor = '#ff5a44';
  ctx.shadowBlur = 18;
  ctx.stroke();
  ctx.shadowBlur = 0;
  // bright head riding the R peak
  ctx.beginPath();
  ctx.arc(front, base - H * SPIKE_HEIGHT * 0.92, 7, 0, TAU);
  ctx.fillStyle = 'rgba(255, 244, 230, 0.95)';
  ctx.fill();
}

function drawFlash() {
  if (state.flash <= 0.001) return;
  const front = state.front * (W + 260) - 130;
  const px = front;
  const py = H * 0.42 - H * SPIKE_HEIGHT * 0.7;
  const r = 140 + state.flash * Math.hypot(W, H) * 0.8;
  const g = ctx.createRadialGradient(px, py, 0, px, py, r);
  g.addColorStop(0, `rgba(255, 255, 255, ${0.98 * state.flash})`);
  g.addColorStop(0.55, `rgba(255, 253, 248, ${0.9 * state.flash})`);
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function frame(ms) {
  const now = ms / 1000;
  ctx.clearRect(0, 0, W, H);
  drawStrip(now);
  if (spikeOn) drawSpike();
  drawFlash();
  pad.style.setProperty('--charge', state.charge.toFixed(3));
  const target = Math.round(bpmNow());
  if (target !== shownHr) {
    shownHr = target;
    hrs.forEach((el) => {
      el.textContent = target;
    });
  }
  requestAnimationFrame(frame);
}

function swapToB() {
  mode = 'B';
  viewA.hidden = true;
  viewB.hidden = false;
  rhythms.forEach((el) => {
    el.textContent = 'sinus · post-shock · steady';
  });
  measureStrip();
}

function reset() {
  playing = false;
  spikeOn = false;
  tl.pause(0);
  state.charge = 0;
  state.front = 0;
  state.flash = 0;
  mode = 'A';
  viewB.hidden = true;
  viewA.hidden = false;
  rhythms.forEach((el) => {
    el.textContent = 'sinus · stable';
  });
  measureStrip();
}

const tl = gsap.timeline({ paused: true });
tl.to(state, { charge: 1, duration: CHARGE_TIME, ease: 'power2.in' }, 0)
  .call(() => {
    spikeOn = true;
  }, null, CHARGE_TIME)
  .to(state, { front: 1, duration: SPIKE_TRAVEL, ease: 'power1.in' }, CHARGE_TIME)
  .to(state, { flash: 1, duration: FLASH_IN, ease: 'power2.in' }, CHARGE_TIME + SPIKE_TRAVEL - 0.28)
  .call(swapToB, null, SWAP_AT)
  .to(state, { flash: 0, duration: FLASH_OUT, ease: 'power2.out' }, SWAP_AT + 0.24)
  .call(() => {
    spikeOn = false;
    playing = false;
  }, null, SWAP_AT + 0.24 + FLASH_OUT);

pad.addEventListener('click', () => {
  if (playing) return;
  playing = true;
  tl.restart();
});
replayBtn.addEventListener('click', reset);

window.addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);
