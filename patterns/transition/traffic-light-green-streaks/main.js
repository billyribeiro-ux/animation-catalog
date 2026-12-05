/**
 * Traffic light green streaks. A crossing button cycles the fixture red -> amber -> green;
 * the moment it snaps green, long-exposure headlight and taillight streaks sweep across
 * the viewport, and the next view is painted in behind the sweep with a synced clip-path
 * wipe. Streaks are additive gradient strokes on a transparent overlay canvas.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const AMBER_AT = 0.05; // show-clock second amber comes on
const GREEN_AT = 0.45; // second the light snaps green and the sweep starts
const SWEEP = 1.6; // seconds for the streak front to cross the viewport
const STREAK_FADE = 0.4; // seconds the streaks fade after the sweep
const LANES = 8; // light lanes across the frame
const TAIL = [0.28, 0.52]; // tail length range, as a fraction of the viewport width
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('[data-view="a"]');
const viewB = document.querySelector('[data-view="b"]');
const lamps = [...document.querySelectorAll('[data-lamp]')];
const crossingBtn = document.querySelector('[data-crossing]');
const crossingDot = document.querySelector('[data-crossing-dot]');
const tint = document.querySelector('[data-tint]');
const canvas = document.querySelector('[data-fx]');
const ctx = canvas.getContext('2d');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let clock = 0;
let showTime = -1;
let swept = false;

const state = { sweep: 0, alpha: 1 };
const lanes = [];

function seedLanes() {
  lanes.length = 0;
  let seed = 11;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < LANES; i++) {
    lanes.push({
      yf: 0.14 + (i / (LANES - 1)) * 0.72 + (rand() - 0.5) * 0.04,
      dir: i < 5 ? 1 : -1,
      offsetf: (rand() - 0.5) * 0.34,
      tailf: TAIL[0] + rand() * (TAIL[1] - TAIL[0]),
      wf: 2 + rand() * 3,
    });
  }
}

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function setLamp(name) {
  lamps.forEach((l) => l.classList.toggle('on', l.dataset.lamp === name));
}

function drawStreaks() {
  if (state.alpha <= 0.01) return;
  const front = -0.12 * W + state.sweep * 1.24 * W;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const lane of lanes) {
    const y = lane.yf * H;
    const head = front + lane.offsetf * W;
    const tail = head - lane.dir * lane.tailf * W;
    const c = lane.dir === 1 ? '255, 233, 196' : '255, 106, 94';
    const grad = ctx.createLinearGradient(tail, 0, head, 0);
    grad.addColorStop(0, `rgba(${c}, 0)`);
    grad.addColorStop(0.72, `rgba(${c}, ${0.5 * state.alpha})`);
    grad.addColorStop(1, `rgba(${c}, ${0.9 * state.alpha})`);
    ctx.strokeStyle = grad;
    ctx.lineWidth = lane.wf;
    ctx.beginPath();
    ctx.moveTo(tail, y);
    ctx.lineTo(head, y);
    ctx.stroke();
    const glow = ctx.createRadialGradient(head, y, 0, head, y, 32);
    glow.addColorStop(0, `rgba(${c}, ${0.5 * state.alpha})`);
    glow.addColorStop(1, `rgba(${c}, 0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(head - 32, y - 32, 64, 64);
  }
  ctx.restore();
}

function frame(ms) {
  const dt = Math.min(0.1, (ms - (frame.last || ms)) / 1000);
  frame.last = ms;
  clock += dt;
  ctx.clearRect(0, 0, W, H);
  drawStreaks();
  requestAnimationFrame(frame);
}

function reset() {
  showTime = -1;
  swept = false;
  tl.pause(0);
  state.sweep = 0;
  state.alpha = 1;
  setLamp('red');
  crossingDot.classList.remove('walk');
  gsap.set(tint, { opacity: 0 });
  viewB.hidden = true;
  viewA.hidden = false;
  gsap.set(viewB, { clipPath: 'inset(0% 100% 0% 0%)' });
}

gsap.set(viewB, { clipPath: 'inset(0% 100% 0% 0%)' });

const tl = gsap.timeline({ paused: true });
tl.call(() => setLamp('amber'), null, AMBER_AT)
  .call(() => {
    setLamp('green');
    crossingDot.classList.add('walk');
  }, null, GREEN_AT)
  .fromTo(tint, { opacity: 0 }, { opacity: 0.12, duration: 0.22, ease: 'power2.out' }, GREEN_AT)
  .to(tint, { opacity: 0, duration: 0.7, ease: 'power1.out' }, GREEN_AT + 0.22)
  .to(state, { sweep: 1, duration: SWEEP, ease: 'power1.inOut' }, GREEN_AT)
  .call(() => {
    viewB.hidden = false;
  }, null, GREEN_AT)
  .to(viewB, { clipPath: 'inset(0% 0% 0% 0%)', duration: SWEEP, ease: 'power1.inOut' }, GREEN_AT)
  .call(() => {
    viewA.hidden = true;
  }, null, GREEN_AT + SWEEP + STREAK_FADE)
  .to(state, { alpha: 0, duration: STREAK_FADE, ease: 'power1.out' }, GREEN_AT + SWEEP)
  .call(() => {
    swept = true;
  }, null, GREEN_AT + SWEEP + STREAK_FADE);

crossingBtn.addEventListener('click', () => {
  if (showTime >= 0 && !swept) return;
  reset();
  showTime = clock;
  tl.restart();
});

window.addEventListener('resize', () => {
  layout();
  seedLanes();
});
layout();
seedLanes();
requestAnimationFrame(frame);
