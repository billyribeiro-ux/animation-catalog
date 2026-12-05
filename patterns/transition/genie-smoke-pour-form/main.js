/**
 * Genie smoke pour transition.
 *
 * Clicking the lamp rocks it and starts a coil of smoke pouring from the spout. The
 * plume thickens until it hazes the old view away, then the next view condenses through
 * the smoke while the plume thins and drifts off. Puffs are a single pre-rendered soft
 * sprite; every puff's position, size and alpha are analytic functions of its age, so
 * the pour reads the same even when the shared gate renders at a few frames per second.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const POUR_STOP = 2.1;      // seconds after the click that fresh smoke stops rising
const RATE_START = 110;     // puffs per second when the pour begins
const RATE_PEAK = 300;      // puffs per second once the plume is thick
const RATE_RAMP = 0.9;      // seconds to go from RATE_START to RATE_PEAK
const EXIT_AT = 0.55;       // second the old view starts sinking into the haze
const ENTER_AT = 1.0;       // second the next view starts condensing
const LIFE = [0.9, 1.7];    // puff lifetime range, seconds
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('#haze');
const ctx = canvas.getContext('2d');
const bazaarView = document.querySelector('.view--bazaar');
const vaultView = document.querySelector('.view--vault');
const lampSvg = document.querySelector('.lamp-svg');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let cssW = 1;
let cssH = 1;

function layout() {
  cssW = Math.max(1, window.innerWidth);
  cssH = Math.max(1, window.innerHeight);
  canvas.width = Math.round(cssW * DPR);
  canvas.height = Math.round(cssH * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
layout();
window.addEventListener('resize', layout);

// One soft smoke sprite, built once.
const puffSprite = (() => {
  const s = document.createElement('canvas');
  s.width = 64;
  s.height = 64;
  const c = s.getContext('2d');
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(198, 212, 228, 0.85)');
  g.addColorStop(0.55, 'rgba(176, 194, 214, 0.32)');
  g.addColorStop(1, 'rgba(176, 194, 214, 0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  return s;
})();

const puffs = [];
const TAU = Math.PI * 2;
let pouring = false;
let clickT = -1;
let emitAcc = 0;
let lastMs = 0;

function spoutPoint() {
  const box = lampSvg.getBoundingClientRect();
  return {
    x: box.left + (box.width * 36) / 200,
    y: box.top + (box.height * 34) / 130,
  };
}

function spawnPuff(now) {
  if (puffs.length > 950) puffs.shift();
  const sp = spoutPoint();
  puffs.push({
    x0: sp.x + (Math.random() - 0.5) * 10,
    y0: sp.y + (Math.random() - 0.5) * 8,
    born: now,
    life: LIFE[0] + Math.random() * (LIFE[1] - LIFE[0]),
    vx: -26 - Math.random() * 34,           // the spout aims up and to the left
    vy: -110 - Math.random() * 90,          // buoyant rise
    ph: Math.random() * TAU,
    s0: 14 + Math.random() * 26,
  });
}

function draw(now, dt) {
  ctx.clearRect(0, 0, cssW, cssH);
  const t = pouring ? now - clickT : Infinity;

  if (pouring && t < POUR_STOP) {
    const ramp = Math.min(1, t / RATE_RAMP);
    emitAcc += dt * (RATE_START + (RATE_PEAK - RATE_START) * ramp);
    while (emitAcc >= 1) {
      emitAcc -= 1;
      spawnPuff(now);
    }
  }

  ctx.globalCompositeOperation = 'screen';
  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i];
    const age = now - p.born;
    if (age >= p.life) {
      puffs[i] = puffs[puffs.length - 1];
      puffs.pop();
      continue;
    }
    const a = age / p.life;
    const alpha = a < 0.12 ? a / 0.12 : 1 - (a - 0.12) / 0.88;
    const x = p.x0 + p.vx * age + Math.sin(age * 2.6 + p.ph) * (4 + age * 26);
    const y = p.y0 + p.vy * age - 14 * age * age;
    const s = p.s0 * (1 + age * 1.7);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha)) * 0.4;
    ctx.drawImage(puffSprite, x - s / 2, y - s / 2, s, s);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, Math.max(0.001, now - lastMs));
  lastMs = now;
  draw(now, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

const tl = gsap.timeline({ paused: true });
tl.to(lampSvg, { rotation: -7, xPercent: -2, transformOrigin: '70% 85%', duration: 0.45, ease: 'power2.out' }, 0)
  .to(lampSvg, { rotation: 0, xPercent: 0, duration: 0.7, ease: 'elastic.out(1, 0.45)' }, 0.45)
  .to(bazaarView, { autoAlpha: 0, scale: 0.965, yPercent: 5, duration: 0.6, ease: 'power2.in' }, EXIT_AT)
  .fromTo(vaultView, { autoAlpha: 0, scale: 1.06 }, { autoAlpha: 1, scale: 1, duration: 0.85, ease: 'power2.out', immediateRender: false }, ENTER_AT);

function resetViews() {
  gsap.set(bazaarView, { autoAlpha: 1, scale: 1, yPercent: 0 });
  gsap.set(vaultView, { autoAlpha: 0, scale: 1.06 });
}

let rubbing = false;
function rub() {
  if (tl.isActive()) return;
  rubbing = true;
  pouring = true;
  clickT = performance.now() / 1000;
  emitAcc = 0;
  resetViews();
  tl.restart();
}

function cork() {
  rubbing = false;
  pouring = false;
  clickT = -1;
  puffs.length = 0;
  tl.pause(0);
  resetViews();
}

document.querySelector('.rub-btn').addEventListener('click', rub);
