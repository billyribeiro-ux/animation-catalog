/**
 * Leaf drift pile-cover transition. Autumn leaves tumble down with sway and spin, land on
 * a rising drift and stick; the pile banks up from the floor until it blankets the screen,
 * the views swap beneath it, then the pile collapses away to reveal the new page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COVER_TIME = 2.1; // seconds for the pile to blanket the screen
const HOLD = 0.3; // seconds the full pile holds before it collapses
const RELEASE_TIME = 0.8; // seconds for the pile to fall away
const SPAWN_RATE = 48; // falling leaves per second while rising
const MAX_LIVE = 140;
const PALETTE = [
  ['#d98e32', '#a8641a'],
  ['#c1502e', '#8f341c'],
  ['#e6b34c', '#b98424'],
  ['#a63d2a', '#7c2a1c'],
  ['#8a5a2b', '#5e3c1c'],
  ['#e2834a', '#b25a26'],
];
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('.view-a');
const replay = document.querySelector('#replay');
const canvas = document.querySelector('#fall');
const ctx = canvas.getContext('2d');
const pile = document.createElement('canvas'); // persistent landed-leaf layer
const pctx = pile.getContext('2d');

let W = 1;
let H = 1;
let wob = [];
const sprites = [];
const live = [];
const state = { P: 0, rel: 0 };
let running = false;
let raf = 0;
let last = 0;
let elapsed = 0;
let spawnAcc = 0;
let tl = null;

function makeSprite([fill, vein]) {
  const c = document.createElement('canvas');
  c.width = c.height = 48;
  const g = c.getContext('2d');
  g.translate(24, 24);
  g.fillStyle = fill;
  g.beginPath();
  g.moveTo(0, -18);
  g.bezierCurveTo(15, -10, 15, 9, 0, 18);
  g.bezierCurveTo(-15, 9, -15, -10, 0, -18);
  g.fill();
  g.strokeStyle = vein;
  g.globalAlpha = 0.55;
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(0, -14);
  g.lineTo(0, 14);
  g.stroke();
  return c;
}
for (const pair of PALETTE) sprites.push(makeSprite(pair));

function resize() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = pile.width = W;
  canvas.height = pile.height = H;
  wob = [];
  const cols = Math.ceil(W / 16) + 2;
  for (let i = 0; i < cols; i++) wob.push((Math.random() - 0.5) * 20 + Math.sin(i * 0.8) * 6);
}

function surfaceAt(x) {
  const i = Math.max(0, Math.min(wob.length - 1, Math.floor(x / 16)));
  return H - state.P + wob[i];
}

function spawnLeaf(fromTop = true) {
  live.push({
    x: Math.random() * W,
    y: fromTop ? -30 - Math.random() * 90 : Math.random() * H * 0.5,
    vy: 120 + Math.random() * 150,
    vx: (Math.random() - 0.5) * 30,
    sway: Math.random() * Math.PI * 2,
    swayF: 1.2 + Math.random() * 1.8,
    swayA: 24 + Math.random() * 40,
    rot: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 3.4,
    s: 0.5 + Math.random() * 0.6,
    spr: sprites[(Math.random() * sprites.length) | 0],
  });
}

function frame(now) {
  raf = requestAnimationFrame(frame);
  const dt = Math.min(0.3, (now - last) / 1000);
  last = now;
  elapsed += dt;

  if (running && elapsed < COVER_TIME + 0.2 && live.length < MAX_LIVE) {
    spawnAcc += SPAWN_RATE * dt;
    while (spawnAcc >= 1) {
      spawnAcc -= 1;
      spawnLeaf();
    }
  }

  ctx.clearRect(0, 0, W, H);

  // The drift: solid mass with a noisy surface, then every leaf that has landed.
  if (state.P > 2) {
    const yOff = state.rel * (H + 90);
    ctx.save();
    ctx.translate(0, yOff);
    const top = H - state.P;
    const grad = ctx.createLinearGradient(0, top, 0, H);
    grad.addColorStop(0, '#8a5a28');
    grad.addColorStop(1, '#38220e');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-4, H + 8);
    ctx.lineTo(-4, surfaceAt(0));
    for (let x = 0; x <= W + 24; x += 24) ctx.lineTo(x, surfaceAt(x));
    ctx.lineTo(W + 4, H + 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(226, 160, 80, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, surfaceAt(0));
    for (let x = 0; x <= W + 24; x += 24) ctx.lineTo(x, surfaceAt(x));
    ctx.stroke();
    ctx.drawImage(pile, 0, 0);
    ctx.restore();
  }

  // Falling leaves.
  for (let i = live.length - 1; i >= 0; i--) {
    const f = live[i];
    f.vy = Math.min(340, f.vy + 90 * dt);
    f.y += f.vy * dt;
    f.x += f.vx * dt + Math.cos(f.sway + elapsed * f.swayF) * f.swayA * dt;
    f.rot += f.spin * dt;
    if (state.rel === 0 && f.y >= surfaceAt(f.x)) {
      pctx.save();
      pctx.translate(f.x, surfaceAt(f.x));
      pctx.rotate(f.rot);
      pctx.scale(f.s, f.s);
      pctx.drawImage(f.spr, -24, -24);
      pctx.restore();
      live.splice(i, 1);
      continue;
    }
    if (f.y > H + 60) {
      live.splice(i, 1);
      continue;
    }
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.rot);
    ctx.scale(f.s, f.s);
    ctx.drawImage(f.spr, -24, -24);
    ctx.restore();
  }

  if (!running && state.rel >= 1 && !live.length) {
    cancelAnimationFrame(raf);
    ctx.clearRect(0, 0, W, H);
    gsap.fromTo(replay, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 });
  }
}

function play() {
  reset();
  running = true;
  elapsed = 0;
  spawnAcc = 0;
  last = performance.now();
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(frame);
  tl = gsap.timeline({ onComplete() {} });
  tl.to(state, { P: H * 1.06, duration: COVER_TIME, ease: 'none' });
  tl.to(viewA, { autoAlpha: 0, duration: 0.4, ease: 'power1.in' }, COVER_TIME - 0.45);
  tl.add(() => {
    for (let i = 0; i < 40; i++) spawnLeaf(false);
  }, `+=${HOLD}`);
  tl.to(state, { rel: 1, duration: RELEASE_TIME, ease: 'power2.in' });
}

function reset() {
  if (tl) tl.kill();
  running = false;
  state.P = 0;
  state.rel = 0;
  live.length = 0;
  pctx.clearRect(0, 0, W, H);
  ctx.clearRect(0, 0, W, H);
  gsap.set(viewA, { autoAlpha: 1 });
  gsap.set(replay, { autoAlpha: 0 });
}

document.querySelector('#go').addEventListener('click', play);
replay.addEventListener('click', () => {
  reset();
  cancelAnimationFrame(raf);
});

window.addEventListener('resize', () => {
  resize();
  reset();
  cancelAnimationFrame(raf);
});

resize();
gsap.set(replay, { autoAlpha: 0 });
