/**
 * Goal-net transition. A full-screen net drawn on a 2D canvas hangs over the match view; on
 * strike a ball flies in from the spot, the impact pushes a radial bulge and a rebound
 * ripple through the mesh while the full-time replay view fades in beneath, and the settled
 * net dissolves to leave the replay page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPACING = 34; // px between net cords
const WAVE_SPEED = 560; // px/s a ripple travels through the mesh
const DECAY = 230; // px falloff of the bulge around the impact
const DAMP = 2.4; // per-second decay of ripple amplitude
const FREQ = 7.0; // Hz of the mesh oscillation
const MAIN_AMP = 58; // px the first impact pushes the mesh out
const FOLLOW_AMP = 20; // px of the rebound ripple
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-net]');
const ctx = canvas.getContext('2d');
const ball = document.querySelector('[data-ball]');
const viewA = document.querySelector('[data-view-a]');
const viewB = document.querySelector('[data-view-b]');
const strikeBtn = document.querySelector('[data-strike]');
const replayBtn = document.querySelector('[data-replay]');

let W = 1;
let H = 1;
let cols = 0;
let rows = 0;
let baseX = new Float32Array(0);
let baseY = new Float32Array(0);
let px = new Float32Array(0);
let py = new Float32Array(0);
const ripples = [];
let netFaded = false;
let tl = null;

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cols = Math.ceil(W / SPACING) + 2;
  rows = Math.ceil(H / SPACING) + 2;
  const n = cols * rows;
  baseX = new Float32Array(n);
  baseY = new Float32Array(n);
  px = new Float32Array(n);
  py = new Float32Array(n);
  let i = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++, i++) {
      baseX[i] = c * SPACING - SPACING / 2;
      baseY[i] = r * SPACING - SPACING / 2;
    }
  }
  ripples.length = 0;
  netFaded = false;
}

function displace(now) {
  for (let i = 0; i < px.length; i++) {
    const x = baseX[i];
    const y = baseY[i];
    let ox = 0;
    let oy = 0;
    for (let k = 0; k < ripples.length; k++) {
      const rp = ripples[k];
      const ddx = x - rp.x;
      const ddy = y - rp.y;
      const d = Math.sqrt(ddx * ddx + ddy * ddy) || 0.001;
      const local = now - rp.t0 - d / WAVE_SPEED;
      if (local <= 0) continue;
      const a = rp.amp * Math.exp(-d / DECAY) * Math.exp(-local * DAMP) * Math.sin(local * FREQ);
      ox += (ddx / d) * a;
      oy += (ddy / d) * a;
    }
    px[i] = x + ox;
    py[i] = y + oy;
  }
}

function drawNet() {
  ctx.clearRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(236, 242, 234, 0.5)';
  ctx.lineWidth = 1.1;
  for (let r = 0; r < rows; r++) {
    ctx.beginPath();
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      if (c === 0) ctx.moveTo(px[i], py[i]);
      else ctx.lineTo(px[i], py[i]);
    }
    ctx.stroke();
  }
  for (let c = 0; c < cols; c++) {
    ctx.beginPath();
    for (let r = 0; r < rows; r++) {
      const i = r * cols + c;
      if (r === 0) ctx.moveTo(px[i], py[i]);
      else ctx.lineTo(px[i], py[i]);
    }
    ctx.stroke();
  }
}

function impact(amp) {
  ripples.push({ x: W * 0.52, y: H * 0.4, t0: performance.now() / 1000, amp });
}

function reset() {
  if (tl) tl.kill();
  ripples.length = 0;
  netFaded = false;
  gsap.set(canvas, { autoAlpha: 1 });
  gsap.set(ball, { x: W * 0.1, y: H - 86, scale: 1, opacity: 1 });
  gsap.set(viewA, { autoAlpha: 1, y: 0 });
  gsap.set(viewB, { autoAlpha: 0, xPercent: -102, y: 0 });
  displace(0);
  drawNet();
}

function play() {
  reset();
  const ix = W * 0.52;
  const iy = H * 0.4;
  tl = gsap.timeline();
  tl.fromTo(
    ball,
    { x: W * 0.1, y: H - 86, scale: 1.06 },
    { x: ix, y: iy, scale: 0.42, duration: 0.62, ease: 'power2.in' },
    0
  )
    .to(ball, { scale: 0, opacity: 0, duration: 0.16, ease: 'power2.in' }, 0.56)
    .add(() => impact(MAIN_AMP), 0.62)
    .fromTo(viewB, { xPercent: -102, autoAlpha: 1 }, { xPercent: 0, duration: 0.85, ease: 'power3.out' }, 0.66)
    .to(viewA, { autoAlpha: 0, duration: 0.01, ease: 'none' }, 1.55)
    .add(() => impact(FOLLOW_AMP), 0.98)
    .to(
      canvas,
      { autoAlpha: 0, duration: 0.8, ease: 'power1.inOut', onComplete() { netFaded = true; } },
      1.85
    );
}

strikeBtn.addEventListener('click', play);
replayBtn.addEventListener('click', play);
window.addEventListener('resize', () => {
  layout();
  displace(0);
  drawNet();
});
layout();
displace(0);
drawNet();

function frame(nowMs) {
  if (!netFaded && ripples.length) {
    displace(nowMs / 1000);
    drawNet();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
