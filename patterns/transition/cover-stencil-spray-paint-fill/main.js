/**
 * Stencil spray-paint fill. The next page's tag is spray-painted through a letter stencil:
 * droplets accumulate inside the mask with drifting overspray, then the stencil lifts —
 * drips run, the wet paint slides away and the crisp new view fades in underneath.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'FRESH'; // the stencil tag
const SPRAY_TIME = 1.5; // seconds of spraying
const LIFT_TIME = 0.95; // seconds for the stencil to lift
const RATE = 1900; // droplets per second while spraying
const OVERSPRAY_SHARE = 0.3; // share of droplets that scatter past the stencil edge
const JITTER = 48; // px the overspray scatters from the stencil edge
const COLORS = ['#ff5a1f', '#ff5a1f', '#ff7a3c', '#ffc7a0', '#f4f1ea'];
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('.view-a');
const viewB = document.querySelector('.view-b');
const canvas = document.querySelector('#spray');
const replay = document.querySelector('#replay');
const ctx = canvas.getContext('2d');

const paint = document.createElement('canvas'); // persistent droplet layer
const pctx = paint.getContext('2d');
const stencil = document.createElement('canvas'); // the mask, rendered once

let W = 1;
let H = 1;
let mask = null; // stencil alpha bytes
let recent = []; // recently accepted stencil points, a fallback reservoir
const state = { lift: 0 };
let running = false;
let raf = 0;
let last = 0;
let elapsed = 0;
let acc = 0;
const drips = [];

function sizeCanvases() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = paint.width = stencil.width = W;
  canvas.height = paint.height = stencil.height = H;
}

function buildStencil() {
  const c = stencil.getContext('2d');
  c.clearRect(0, 0, W, H);
  c.fillStyle = '#fff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `900 200px "Mona Sans Var", "Inter Var", sans-serif`;
  const probe = c.measureText(WORD).width || 1;
  const size = Math.min(H * 0.46, (W * 0.86 * 200) / probe);
  c.font = `900 ${size}px "Mona Sans Var", "Inter Var", sans-serif`;
  c.fillText(WORD, W / 2, H * 0.42);
  c.fillRect(W * 0.16, H * 0.64, W * 0.68, Math.max(12, size * 0.1));
  mask = c.getImageData(0, 0, W, H).data;
  recent = [];
}

function inStencil(x, y) {
  x |= 0;
  y |= 0;
  if (x < 0 || y < 0 || x >= W || y >= H) return false;
  return mask[(y * W + x) * 4 + 3] > 110;
}

function samplePoint() {
  for (let i = 0; i < 60; i++) {
    const x = Math.random() * W;
    const y = Math.random() * H;
    if (inStencil(x, y)) {
      recent.push([x, y]);
      if (recent.length > 260) recent.shift();
      return [x, y];
    }
  }
  const r = recent.length ? recent[(Math.random() * recent.length) | 0] : [W / 2, H * 0.42];
  return [r[0] + (Math.random() - 0.5) * 46, r[1] + (Math.random() - 0.5) * 46];
}

function paintDot(x, y, r, alpha) {
  if (x < -4 || y < -4 || x > W + 4 || y > H + 4) return;
  pctx.globalAlpha = alpha;
  pctx.fillStyle = COLORS[(Math.random() * COLORS.length) | 0];
  pctx.beginPath();
  pctx.arc(x, y, r, 0, Math.PI * 2);
  pctx.fill();
}

function emit(dt) {
  acc += RATE * dt;
  let n = Math.min(240, Math.floor(acc));
  acc -= n;
  while (n--) {
    const [sx, sy] = samplePoint();
    if (Math.random() < OVERSPRAY_SHARE) {
      const a = Math.random() * Math.PI * 2;
      const r = 8 + Math.random() * JITTER;
      paintDot(sx + Math.cos(a) * r, sy + Math.sin(a) * r, 0.7 + Math.random() * 1.7, 0.14 + Math.random() * 0.3);
    } else {
      paintDot(sx + (Math.random() - 0.5) * 3, sy + (Math.random() - 0.5) * 3, 2 + Math.random() * 4.6, 0.5 + Math.random() * 0.4);
      if (Math.random() < 0.14) drips.push([sx, sy, 26 + Math.random() * 120]);
    }
  }
}

function frame(now) {
  raf = requestAnimationFrame(frame);
  const dt = Math.min(0.4, (now - last) / 1000);
  last = now;
  elapsed += dt;
  if (running && elapsed <= SPRAY_TIME) emit(dt);

  ctx.clearRect(0, 0, W, H);
  const lift = state.lift;
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - lift);
  ctx.drawImage(paint, 0, -lift * 90);
  if (drips.length && lift > 0) {
    ctx.strokeStyle = '#e84e12';
    ctx.lineCap = 'round';
    for (const [dx, dy, len] of drips) {
      ctx.globalAlpha = Math.max(0, 0.85 * (1 - lift));
      ctx.lineWidth = 2.5 + Math.random() * 1.5;
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.lineTo(dx, dy + lift * lift * len);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function play() {
  reset();
  running = true;
  elapsed = 0;
  acc = 0;
  last = performance.now();
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(frame);
  gsap.timeline({ onComplete: finish })
    .to(viewA, { autoAlpha: 0, duration: LIFT_TIME * 0.8, ease: 'power1.inOut' }, SPRAY_TIME * 0.82)
    .to(state, { lift: 1, duration: LIFT_TIME, ease: 'power2.in' }, SPRAY_TIME * 0.85)
    .fromTo(viewB, { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: LIFT_TIME * 0.85, ease: 'power2.out' }, SPRAY_TIME * 0.9);
}

function finish() {
  running = false;
  cancelAnimationFrame(raf);
  ctx.clearRect(0, 0, W, H);
  gsap.fromTo(replay, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out' });
}

function reset() {
  gsap.killTweensOf([viewA, viewB, state, replay]);
  state.lift = 0;
  drips.length = 0;
  pctx.clearRect(0, 0, W, H);
  ctx.clearRect(0, 0, W, H);
  gsap.set(viewA, { autoAlpha: 1, y: 0 });
  gsap.set(viewB, { autoAlpha: 0, y: 30 });
  gsap.set(replay, { autoAlpha: 0 });
}

document.querySelector('#go').addEventListener('click', play);
replay.addEventListener('click', () => {
  reset();
  running = false;
});

window.addEventListener('resize', () => {
  sizeCanvases();
  buildStencil();
  reset();
});

sizeCanvases();
buildStencil();
reset();
document.fonts.ready.then(buildStencil);
