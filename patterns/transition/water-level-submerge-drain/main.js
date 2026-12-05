/**
 * Water level submerge drain. Turning the tap pours a stream from the spout and the water
 * level rises over the whole page; the current view sinks, bobs underwater among bubbles
 * while fully submerged, and is quietly swapped for the next view in the murk. The tap
 * closes, the level drains away fast, and the dry next view is left behind.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FILL_TIME = 1.05; // seconds for the tank to fill
const HOLD_TIME = 0.95; // seconds held fully underwater
const DRAIN_TIME = 0.75; // seconds for the drain
const MAX_LEVEL = 1.12; // fill height, 1 = full viewport
const BUBBLE_COUNT = 70; // bubbles alive at once while filling or submerged
const WAVE_A = 9; // px amplitude of the surface swell
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('canvas.water');
const ctx = canvas.getContext('2d');
const oldView = document.querySelector('.view-old');
const nextView = document.querySelector('.view-next');
const tap = document.querySelector('.tap');
const handle = document.querySelector('.tap .handle');
const fillAgain = document.querySelector('.fill-again');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let spoutX = 0;
let spoutY = 0;

function resize() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const box = tap.getBoundingClientRect();
  spoutX = box.left + 28;
  spoutY = box.top + 94;
}
window.addEventListener('resize', resize);
resize();

const state = { level: 0, pouring: false };
let oldGone = false;
let bubbles = [];
let clock = 0;

function spawnBubble() {
  bubbles.push({
    x: 8 + Math.random() * (W - 16),
    y: H + 12,
    vy: 46 + Math.random() * 90,
    wob: Math.random() * Math.PI * 2,
    r: 1.6 + Math.random() * 3.4,
  });
}

function drawWater(dt) {
  ctx.clearRect(0, 0, W, H);
  const surf = H * (1 - state.level);

  // The stream from the spout while the tap is open.
  if (state.pouring && surf > spoutY) {
    const wig = Math.sin(clock * 9) * 2;
    ctx.fillStyle = 'rgba(160, 224, 246, 0.8)';
    ctx.fillRect(spoutX - 4 + wig, spoutY, 8, surf - spoutY);
    ctx.beginPath();
    ctx.fillStyle = 'rgba(190, 236, 250, 0.5)';
    ctx.ellipse(spoutX + wig, surf + 2, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (state.level > 0.01) {
    // Wavy surface, two superposed sines drifting apart.
    ctx.beginPath();
    ctx.moveTo(0, surf + waveAt(0));
    for (let x = 0; x <= W; x += 26) {
      ctx.lineTo(x, surf + waveAt(x));
    }
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    const body = ctx.createLinearGradient(0, surf, 0, H);
    body.addColorStop(0, 'rgba(66, 162, 200, 0.44)');
    body.addColorStop(1, 'rgba(13, 66, 102, 0.93)');
    ctx.fillStyle = body;
    ctx.fill();

    ctx.beginPath();
    for (let x = 0; x <= W; x += 26) {
      const y = surf + waveAt(x);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(222, 248, 255, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Bubbles rise and pop at the surface.
  if (state.level > 0.12 && bubbles.length < BUBBLE_COUNT && Math.random() < 0.45) spawnBubble();
  ctx.lineWidth = 1.2;
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    b.y -= b.vy * dt;
    if (b.y < surf + 5 || state.level <= 0.02) {
      bubbles.splice(i, 1);
      continue;
    }
    const bx = b.x + Math.sin(clock * 2.2 + b.wob) * 6;
    ctx.beginPath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.arc(bx, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(226, 248, 255, 0.55)';
    ctx.stroke();
  }
}

function waveAt(x) {
  return WAVE_A * Math.sin(x * 0.012 + clock * 1.7) + WAVE_A * 0.55 * Math.sin(x * 0.021 - clock * 1.15);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  clock += dt;

  // The submerged view sinks and bobs, tinted by the water.
  const sub = Math.max(0, Math.min(1, (state.level - 0.4) / 0.6));
  const bob = Math.sin(clock * 1.4) * 8 * sub;
  const view = oldGone ? nextView : oldView;
  view.style.transform = 'translateY(' + bob.toFixed(2) + 'px)';
  if (!oldGone) {
    oldView.style.filter =
      sub > 0.01
        ? 'saturate(' + (1 - 0.3 * sub).toFixed(3) + ') brightness(' + (1 - 0.22 * sub).toFixed(3) + ') hue-rotate(-8deg)'
        : '';
  }

  drawWater(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

gsap.set(fillAgain, { autoAlpha: 0 });

let tl = null;

function openTap() {
  if (tl) tl.kill();
  tl = gsap.timeline();

  // Reset any previous fill.
  tl.set(handle, { rotation: 0 }, 0);
  tl.set(fillAgain, { autoAlpha: 0 }, 0);
  tl.set(oldView, { autoAlpha: 1 }, 0);
  tl.call(() => {
    state.level = 0;
    state.pouring = true;
    oldGone = false;
    bubbles = [];
  }, null, 0);

  // The tap opens, the stream pours, the level rises over the page.
  tl.to(handle, { rotation: 150, duration: 0.35, ease: 'back.out(1.6)' }, 0);
  tl.to(state, { level: MAX_LEVEL, duration: FILL_TIME, ease: 'power1.inOut' }, 0);

  // Hold a beat underwater, quietly swapping the views in the murk.
  tl.to(oldView, { autoAlpha: 0, duration: 0.4, ease: 'power1.in' }, FILL_TIME + 0.35);
  tl.call(() => {
    oldGone = true;
    oldView.style.filter = '';
  }, null, FILL_TIME + 0.8);

  // The tap closes and the tank drains fast.
  tl.to(state, { level: -0.08, duration: DRAIN_TIME, ease: 'power2.in' }, FILL_TIME + HOLD_TIME);
  tl.call(() => {
    state.pouring = false;
  }, null, FILL_TIME + HOLD_TIME);
  tl.to(handle, { rotation: 0, duration: 0.45, ease: 'power2.inOut' }, FILL_TIME + HOLD_TIME);

  tl.to(fillAgain, { autoAlpha: 1, duration: 0.3 }, FILL_TIME + HOLD_TIME + DRAIN_TIME + 0.1);
}

function resetTank() {
  if (tl) tl.kill();
  state.level = 0;
  state.pouring = false;
  oldGone = false;
  bubbles = [];
  gsap.set(handle, { rotation: 0 });
  gsap.set(fillAgain, { autoAlpha: 0 });
  gsap.set(oldView, { autoAlpha: 1 });
  oldView.style.filter = '';
}

tap.addEventListener('click', openTap);
fillAgain.addEventListener('click', resetTank);
