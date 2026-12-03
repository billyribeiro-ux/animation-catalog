/**
 * Velocity motion blur. Each photograph is paired with a canvas that overshoots its box.
 * While the page travels, the photo is restacked as ghost copies sampled back along the
 * scroll velocity, so fast scrolling reads as a directional shutter smear; when the page
 * comes to rest the ghosts fade and the sharp image underneath shows through again.
 */

// --- Tunables ---------------------------------------------------------------------------------
const VMAX = 4000; // px/s of scroll speed that maps to the full smear
const STRETCH = 0.048; // seconds of travel averaged into the trail (length = speed × this)
const SMEAR_MAX = 150; // px cap on the trail length
const SAMPLES = 10; // ghost copies drawn per photo
const ATTACK = 0.85; // 0–1, how fast the smoothed speed jumps onto a fresh spike
const TAU = 1.0; // seconds the streaks take to decay after scrolling stops
const OVERSCAN = 0.36; // extra canvas above/below the photo for the tails, share of height
const REST = 40; // px/s below which the photo is shown perfectly sharp
// ---------------------------------------------------------------------------------------------

const speedOut = document.querySelector('[data-speed]');
const arrowOut = document.querySelector('[data-arrow]');
const photos = [...document.querySelectorAll('[data-photo]')].map((fig) => {
  const img = fig.querySelector('img');
  const canvas = fig.querySelector('canvas');
  return { fig, img, canvas, ctx: canvas.getContext('2d'), w: 1, h: 1, pad: 0 };
});

function measure() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  for (const p of photos) {
    p.w = Math.max(2, p.fig.clientWidth);
    p.h = Math.max(2, p.fig.clientHeight);
    p.pad = Math.round(p.h * OVERSCAN);
    p.canvas.style.top = `${-p.pad}px`;
    p.canvas.style.height = `${p.h + p.pad * 2}px`;
    p.canvas.width = Math.round(p.w * dpr);
    p.canvas.height = Math.round((p.h + p.pad * 2) * dpr);
    p.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
}
measure();
window.addEventListener('resize', measure);

let lastY = window.scrollY;
let lastT = performance.now();
let speed = 0; // smoothed scroll speed in px/s
let dir = 1; // +1 travelling down, -1 travelling up

function frame(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - lastT) / 1000));
  const dy = window.scrollY - lastY;
  lastY = window.scrollY;
  lastT = now;
  if (Math.abs(dy) > 0.5) dir = dy > 0 ? 1 : -1;
  const spike = Math.min(VMAX, Math.abs(dy) / dt);
  speed = spike > speed ? speed + (spike - speed) * ATTACK : speed * Math.exp(-dt / TAU);

  for (const p of photos) {
    const { ctx, w, h, pad } = p;
    ctx.clearRect(0, 0, w, h + pad * 2);
    const loaded = p.img.complete && p.img.naturalWidth > 0;
    // Fade the sharp original as speed rises so the ghost stack carries the frame.
    p.img.style.opacity =
      loaded && speed > REST ? String(1 - Math.min(0.62, (speed / VMAX) * 0.62)) : '1';
    if (!loaded || speed <= REST) continue;
    const max = Math.min(SMEAR_MAX, pad * 0.9);
    const smear = Math.min(max, speed * STRETCH);
    for (let i = SAMPLES; i >= 1; i--) {
      const t = i / SAMPLES;
      const off = dir * smear * t; // tails trail behind the direction of travel
      ctx.globalAlpha = 0.06 + 0.5 * (1 - t) ** 1.3;
      ctx.drawImage(p.img, 0, pad + off, w, h);
    }
    ctx.globalAlpha = 1;
  }

  speedOut.textContent = Math.round(speed).toLocaleString('en-US');
  arrowOut.textContent = dir === 1 ? '↓' : '↑';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
