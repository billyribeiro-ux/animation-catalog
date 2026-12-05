/**
 * Chroma-key green flood.
 *
 * One click floods the frame flat chroma green from the clicked corner, the edge ragged
 * with key noise. At full cover the pages swap underneath, then the green drains out the
 * far corner with a soft matte fringe while the new scene shows through — leaving the
 * telltale green spill on the new page's type. A broadcast key, played straight.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GREEN = '#00b140'; // the key colour
const FLOOD_SECONDS = 0.5; // seconds for the green to cover the frame
const SWAP_AT = 0.5; // the swap happens once the frame is fully green
const DRAIN_DELAY = 0.05; // beat between full cover and the drain
const DRAIN_SECONDS = 0.5; // seconds for the green to drain out the far corner
const TOTAL = 1.25; // the whole pass
const SPECK_SPREAD = 28; // px of key noise ahead of and behind the edge
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-key]');
const ctx = canvas.getContext('2d');
const pageA = document.querySelector('[data-page-a]');
const pageB = document.querySelector('[data-page-b]');
const headline = document.querySelector('[data-headline]');
const button = document.querySelector('[data-go]');
const TAU = Math.PI * 2;

let W = 1;
let H = 1;
let anim = null;

function setupCanvas() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(window.devicePixelRatio ? Math.min(window.devicePixelRatio, 1.5) * W : W);
  canvas.height = Math.round(window.devicePixelRatio ? Math.min(window.devicePixelRatio, 1.5) * H : H);
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
}

const SPECK_COLORS = [GREEN, '#9fe870', '#eaffea', '#00521f'];

function specks(cx, cy, radius, n, spread) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU;
    const rr = radius + (Math.random() - 0.3) * spread;
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    if (x < -10 || y < -10 || x > W + 10 || y > H + 10) continue;
    const s = 2 + Math.random() * 7;
    ctx.globalAlpha = 0.35 + Math.random() * 0.65;
    ctx.fillStyle = SPECK_COLORS[(Math.random() * SPECK_COLORS.length) | 0];
    ctx.fillRect(x, y, s, s);
  }
  ctx.globalAlpha = 1;
}

function draw(t, origin, far, rmax) {
  ctx.clearRect(0, 0, W, H);
  if (t < SWAP_AT) {
    const p = Math.min(1, t / FLOOD_SECONDS);
    const r = rmax * Math.pow(p, 1.6);
    ctx.fillStyle = GREEN;
    ctx.beginPath();
    ctx.arc(origin.x, origin.y, r + 0.5, 0, TAU);
    ctx.fill();
    if (p < 1) specks(origin.x, origin.y, r, 90, SPECK_SPREAD);
    return;
  }
  const p = Math.min(1, (t - SWAP_AT - DRAIN_DELAY) / DRAIN_SECONDS);
  const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  const r = rmax * e;
  ctx.fillStyle = GREEN;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(far.x, far.y, Math.max(0.1, r - 2), 0, TAU);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  if (r > 16 && r < rmax - 4) {
    ctx.strokeStyle = 'rgba(130, 240, 160, 0.25)';
    ctx.lineWidth = 30;
    ctx.beginPath();
    ctx.arc(far.x, far.y, Math.max(1, r - 8), 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(222, 255, 230, 0.4)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(far.x, far.y, r + 6, 0, TAU);
    ctx.stroke();
    specks(far.x, far.y, r, 110, SPECK_SPREAD + 8);
  }
}

function swap(toB) {
  pageA.classList.toggle('is-off', toB);
  pageB.classList.toggle('is-off', !toB);
  if (toB) headline.classList.add('spill');
  button.textContent = toB ? 'Reset the feed' : 'Roll the key';
}

function tick(now) {
  if (!anim) return;
  const t = (now - anim.t0) / 1000;
  if (!anim.swapped && t >= SWAP_AT) {
    anim.swapped = true;
    swap(anim.toB);
  }
  draw(t, anim.origin, anim.far, anim.rmax);
  if (t >= TOTAL) {
    ctx.clearRect(0, 0, W, H);
    anim = null;
    return;
  }
  requestAnimationFrame(tick);
}

function run(toB) {
  if (anim) return;
  const origin = toB ? { x: 0, y: H } : { x: W, y: 0 };
  const far = toB ? { x: W, y: 0 } : { x: 0, y: H };
  anim = { t0: performance.now(), toB, origin, far, rmax: Math.hypot(W, H), swapped: false };
  requestAnimationFrame(tick);
}

setupCanvas();
window.addEventListener('resize', () => {
  setupCanvas();
  if (!anim) ctx.clearRect(0, 0, W, H);
});

button.addEventListener('click', () => {
  run(pageB.classList.contains('is-off'));
});
