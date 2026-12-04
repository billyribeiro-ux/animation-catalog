/**
 * Ember spark flame-lick transition. Embers ignite along the bottom edge and a ragged
 * fire front licks up the screen: the old view is clipped away above the front while
 * flame sprites, sparks and smoke burn over the new view that is revealed beneath.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BURN_TIME = 3.2; // seconds for the front to cross the screen
const FLAME_RATE = 210; // flame puffs per second
const EMBER_RATE = 62; // sparks per second
const SMOKE_RATE = 26; // smoke puffs per second
const RAGGED = 26; // px of raggedness in the burn front
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('.view-a');
const replay = document.querySelector('#replay');
const canvas = document.querySelector('#fire');
const ctx = canvas.getContext('2d');

let W = 1;
let H = 1;
let jag = [];
const state = { p: 0 };
const flames = [];
const embers = [];
const smokes = [];
let running = false;
let raf = 0;
let last = 0;
let tween = null;

// Pre-rendered additive sprites: a white-hot core, an orange body, a deep red edge.
function makeSprite(stops) {
  const c = document.createElement('canvas');
  c.width = c.height = 48;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, 48, 48);
  return c;
}
const SPRITES = [
  makeSprite([[0, 'rgba(255,248,224,0.95)'], [0.45, 'rgba(255,215,110,0.55)'], [1, 'rgba(255,160,40,0)']]),
  makeSprite([[0, 'rgba(255,207,94,0.9)'], [0.5, 'rgba(255,122,30,0.5)'], [1, 'rgba(230,70,10,0)']]),
  makeSprite([[0, 'rgba(255,106,30,0.8)'], [0.55, 'rgba(194,46,8,0.4)'], [1, 'rgba(120,20,4,0)']]),
];

function resize() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = W;
  canvas.height = H;
  jag = [];
  const cols = Math.ceil(W / 26) + 2;
  for (let i = 0; i < cols; i++) jag.push(Math.random());
}

function noiseAt(x) {
  const i = Math.max(0, Math.min(jag.length - 1, Math.floor(x / 26)));
  const smooth = (Math.sin(x * 0.014 + 1.3) + Math.sin(x * 0.037 + 4.1)) * 8;
  return smooth + (jag[i] - 0.5) * 2 * RAGGED;
}

function frontAt(x) {
  return H + 70 - (H + 150) * state.p + noiseAt(x);
}

function frontAvg() {
  return H + 70 - (H + 150) * state.p;
}

function spawn(dt) {
  let n = FLAME_RATE * dt;
  while (n > 0) {
    if (Math.random() < n - Math.floor(n) + (n >= 1 ? 0 : 0) || n >= 1) {
      const x = Math.random() * W;
      flames.push({
        x,
        y: frontAt(x) + Math.random() * 34,
        vx: (Math.random() - 0.5) * 34,
        vy: -(120 + Math.random() * 190),
        life: 0.45 + Math.random() * 0.5,
        age: 0,
        r: 9 + Math.random() * 17,
        seed: Math.random() * 10,
      });
    }
    n -= 1;
  }
  let e = EMBER_RATE * dt * (state.p < 0.95 ? 1 : 0);
  while (e-- > 0) {
    const x = Math.random() * W;
    embers.push({
      x,
      y: frontAt(x) + Math.random() * 20,
      vx: (Math.random() - 0.5) * 60,
      vy: -(160 + Math.random() * 260),
      life: 0.8 + Math.random() * 1.3,
      age: 0,
      r: 1.3 + Math.random() * 2.2,
      seed: Math.random() * 10,
    });
  }
  let s = SMOKE_RATE * dt * (state.p > 0.1 && state.p < 0.9 ? 1 : 0);
  while (s-- > 0) {
    const x = Math.random() * W;
    smokes.push({
      x,
      y: frontAt(x) - 40,
      vx: (Math.random() - 0.5) * 20,
      vy: -(60 + Math.random() * 70),
      life: 1 + Math.random() * 1.2,
      age: 0,
      r: 14 + Math.random() * 26,
    });
  }
}

function frame(now) {
  raf = requestAnimationFrame(frame);
  const dt = Math.min(0.35, (now - last) / 1000);
  last = now;
  if (running) spawn(dt);

  ctx.clearRect(0, 0, W, H);
  const avg = frontAvg();

  // Heat glow rising off the front.
  if (state.p > 0 && state.p < 1) {
    const band = ctx.createLinearGradient(0, avg - 150, 0, avg + 46);
    band.addColorStop(0, 'rgba(255,120,30,0)');
    band.addColorStop(0.75, 'rgba(255,120,30,0.26)');
    band.addColorStop(1, 'rgba(255,150,60,0.05)');
    ctx.fillStyle = band;
    ctx.fillRect(0, avg - 150, W, 200);
  }

  // Smoke (normal blend, behind the fire).
  for (let i = smokes.length - 1; i >= 0; i--) {
    const s = smokes[i];
    s.age += dt;
    if (s.age >= s.life) { smokes.splice(i, 1); continue; }
    s.y += s.vy * dt;
    s.x += s.vx * dt;
    s.r += 16 * dt;
    const t = s.age / s.life;
    ctx.globalAlpha = 0.09 * (1 - t);
    ctx.fillStyle = '#6b625a';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Flames and sparks, additive.
  ctx.globalCompositeOperation = 'lighter';
  for (let i = flames.length - 1; i >= 0; i--) {
    const f = flames[i];
    f.age += dt;
    if (f.age >= f.life) { flames.splice(i, 1); continue; }
    f.vy -= 40 * dt;
    f.y += f.vy * dt;
    f.x += f.vx * dt + Math.sin(f.age * 8 + f.seed) * 16 * dt;
    const t = f.age / f.life;
    const fade = t < 0.14 ? t / 0.14 : 1 - (t - 0.14) / 0.86;
    const r = f.r * (1 - t * 0.65);
    ctx.globalAlpha = Math.max(0, fade) * 0.85;
    const spr = t < 0.28 ? SPRITES[0] : t < 0.62 ? SPRITES[1] : SPRITES[2];
    ctx.drawImage(spr, f.x - r, f.y - r, r * 2, r * 2);
  }
  for (let i = embers.length - 1; i >= 0; i--) {
    const e = embers[i];
    e.age += dt;
    if (e.age >= e.life) { embers.splice(i, 1); continue; }
    e.y += e.vy * dt;
    e.x += e.vx * dt + Math.sin(e.age * 6 + e.seed) * 30 * dt;
    const t = e.age / e.life;
    ctx.globalAlpha = (0.45 + 0.55 * Math.abs(Math.sin(e.age * 14 + e.seed))) * (1 - t);
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  // Scorched edge on the old view, right at the front.
  if (state.p > 0 && state.p < 1) {
    ctx.fillStyle = 'rgba(22, 11, 5, 0.92)';
    for (let x = 0; x < W; x += 26) {
      const y = frontAt(x);
      ctx.fillRect(x, y - 14, 26, 24 + noiseAt(x) * 0.4);
    }
    ctx.fillStyle = 'rgba(255, 140, 40, 0.5)';
    for (let x = 0; x < W; x += 26) {
      const y = frontAt(x);
      ctx.fillRect(x, y + 8, 26, 3);
    }
  }

  viewA.style.clipPath = `inset(0px 0px ${Math.max(0, H - avg)}px 0px)`;

  if (!running && state.p >= 1 && !flames.length && !embers.length && !smokes.length) {
    cancelAnimationFrame(raf);
    ctx.clearRect(0, 0, W, H);
    gsap.fromTo(replay, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 });
  }
}

function play() {
  reset();
  running = true;
  last = performance.now();
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(frame);
  tween = gsap.to(state, { p: 1, duration: BURN_TIME, ease: 'none', onComplete: () => { viewA.style.visibility = 'hidden'; } });
}

function reset() {
  if (tween) tween.kill();
  state.p = 0;
  flames.length = 0;
  embers.length = 0;
  smokes.length = 0;
  viewA.style.visibility = 'visible';
  viewA.style.clipPath = '';
  ctx.clearRect(0, 0, W, H);
  gsap.set(replay, { autoAlpha: 0 });
}

document.querySelector('#go').addEventListener('click', play);
replay.addEventListener('click', () => {
  reset();
  running = false;
});

window.addEventListener('resize', () => {
  resize();
  reset();
  running = false;
});

resize();
gsap.set(replay, { autoAlpha: 0 });
