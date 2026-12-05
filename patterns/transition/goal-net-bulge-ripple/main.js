/**
 * Goal-net transition. A full-screen net drawn on a 2D canvas hangs over the match view; on
 * strike a ball flies in from the spot, the hit bursts a deep radial bulge through the mesh
 * with an impact flash, a whole-mesh jolt and a series of rebound rings that keep rolling
 * outward while the full-time replay view slides in beneath, and only then does the settled
 * net dissolve to leave the replay page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPACING = 34;          // px between net cords
const WAVE_SPEED = 520;      // px/s a ripple travels through the mesh
const DECAY = 400;           // px falloff of the bulge around the impact
const DAMP = 1.05;           // per-second decay of ripple amplitude
const FREQ = 3.0;            // Hz of the mesh oscillation (low, so snaps catch mid-swing)
const MAIN_AMP = 150;        // px the first impact pushes the mesh out
const REBOUND_AMPS = [90, 115, 85, 95];       // px of each rebound ring after the main hit
const REBOUND_DELAYS = [0.16, 0.53, 0.88, 1.18];// seconds after the hit of each rebound ring
const JOLT = 9;              // px of whole-mesh shake at the hit
const FLASH_SECONDS = 0.22;  // life of the bright ring at the moment of impact
const NET_FADE_AT = 2.1;     // second the settled net starts dissolving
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
let joltT = -1;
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
  joltT = -1;
  netFaded = false;
}

function displace(now) {
  const joltAge = joltT >= 0 ? now - joltT : -1;
  const jolt = joltAge >= 0 && joltAge < 0.55 ? JOLT * Math.exp(-joltAge * 5) * Math.sin(joltAge * 34) : 0;
  for (let i = 0; i < px.length; i++) {
    const x = baseX[i];
    const y = baseY[i];
    let ox = jolt * 0.55;
    let oy = jolt;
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

function drawFlash(now) {
  for (const rp of ripples) {
    const age = now - rp.t0;
    if (age <= 0 || age >= FLASH_SECONDS) continue;
    const k = 1 - age / FLASH_SECONDS;
    ctx.beginPath();
    ctx.arc(rp.x, rp.y, 34 + age * 560, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 243, 210, ${0.55 * k})`;
    ctx.lineWidth = 1 + 3 * k;
    ctx.stroke();
  }
}

function drawNet(now) {
  ctx.clearRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(238, 244, 236, 0.66)';
  ctx.lineWidth = 1.25;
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
  drawFlash(now);
}

function impact(amp) {
  ripples.push({ x: W * 0.52, y: H * 0.4, t0: performance.now() / 1000, amp });
}

function hit() {
  impact(MAIN_AMP);
  joltT = performance.now() / 1000;
}

function reset() {
  if (tl) tl.kill();
  ripples.length = 0;
  joltT = -1;
  netFaded = false;
  gsap.set(canvas, { autoAlpha: 1 });
  gsap.set(ball, { x: W * 0.1, y: H - 86, scale: 1.35, rotation: 0, opacity: 1 });
  gsap.set(viewA, { autoAlpha: 1, xPercent: 0, y: 0 });
  gsap.set(viewB, { autoAlpha: 0, xPercent: -103, y: 0 });
  displace(performance.now() / 1000);
  drawNet(performance.now() / 1000);
}

function play() {
  reset();
  const ix = W * 0.52;
  const iy = H * 0.4;
  tl = gsap.timeline();
  // The ball arcs in from the spot, spinning, shrinking with distance — and then it stays,
  // resting in the pocket the hit pushed into the mesh until the net itself dissolves.
  tl.to(ball, { x: ix, duration: 0.62, ease: 'power1.in' }, 0)
    .to(ball, { y: iy - H * 0.09, duration: 0.3, ease: 'power2.out' }, 0)
    .to(ball, { y: iy, duration: 0.32, ease: 'power2.in' }, 0.3)
    .to(ball, { rotation: 520, duration: 0.62, ease: 'none' }, 0)
    .to(ball, { scale: 1, duration: 0.62, ease: 'power1.in' }, 0)
    .to(ball, { y: iy + 8, duration: 0.1, ease: 'power2.out' }, 0.62)
    .to(ball, { y: iy, duration: 0.55, ease: 'elastic.out(1, 0.55)' }, 0.72)
    // The hit: a deep bulge, a flash, a jolt, then the net keeps rebounding.
    .add(hit, 0.62)
    .to(viewB, { autoAlpha: 1, duration: 0.01, ease: 'none' }, 0.5)
    .fromTo(viewB, { xPercent: -103 }, { xPercent: 0, duration: 0.85, ease: 'power3.out' }, 0.5)
    // The replay view pushes the match view out to the right as it arrives, so the two
    // text columns never sit on top of each other.
    .to(viewA, { xPercent: 24, autoAlpha: 0, duration: 0.5, ease: 'power2.in' }, 0.6);
  REBOUND_DELAYS.forEach((delay, i) => {
    tl.add(() => impact(REBOUND_AMPS[i]), 0.62 + delay);
  });
  tl.to(canvas, {
    autoAlpha: 0,
    duration: 0.7,
    ease: 'power1.inOut',
    onComplete() {
      netFaded = true;
    },
  }, NET_FADE_AT)
    .to(ball, { autoAlpha: 0, duration: 0.7, ease: 'power1.inOut' }, NET_FADE_AT);
}

strikeBtn.addEventListener('click', play);
replayBtn.addEventListener('click', play);
window.addEventListener('resize', () => {
  layout();
  displace(performance.now() / 1000);
  drawNet(performance.now() / 1000);
});
layout();
displace(performance.now() / 1000);
drawNet(performance.now() / 1000);

function frame(nowMs) {
  const now = nowMs / 1000;
  if (!netFaded && ripples.length) {
    displace(now);
    drawNet(now);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
