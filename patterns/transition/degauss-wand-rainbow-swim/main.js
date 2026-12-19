/**
 * Degauss-wand transition. One press sends a wand across the tube: the plate swims in
 * rainbow interference rings and displaced scan-lines while the coil hums, then the field
 * collapses in a white blink and the incoming image locks sharp under the scanlines.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_START = 0.5; // seconds after the press when the wand touches the glass
const SWEEP_END = 1.6; // seconds after the press when the sweep reaches the far edge
const COLLAPSE_AT = 1.62; // moment the field collapses and the incoming image cuts in
const RING_LIFE = 0.5; // seconds an interference ring lives
const RING_SPEED = 300; // px per second a ring expands
const DISPLACE = 30; // largest sideways shift a scan-line takes while swimming
const STRIP = 4; // px per scan-line strip
// ---------------------------------------------------------------------------------------------

const q = (s) => document.querySelector(s);
const wrap = q('[data-wrap]');
const screenEl = q('[data-screen]');
const canvas = q('[data-canvas]');
const wand = q('[data-wand]');
const led = q('[data-led]');
const ledLabel = q('[data-led-label]');
const viewA = q('[data-view-a]');
const viewB = q('[data-view-b]');
const ctx = canvas.getContext('2d');

const imgA = new Image();
imgA.src = '/assets/abstract-08.jpg';
const imgB = new Image();
imgB.src = '/assets/depth-color.jpg';

let W = 2;
let H = 2;
let DPR = 1;
let offX = 24;
let offY = 22;
let sweepX0 = 80;
let sweepX1 = 500;
const park = { x: 400, y: 445 };

function measure() {
  const r = screenEl.getBoundingClientRect();
  W = Math.max(8, Math.round(r.width));
  H = Math.max(8, Math.round(r.height));
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const wr = wrap.getBoundingClientRect();
  const sr = screenEl.getBoundingClientRect();
  offX = sr.left - wr.left;
  offY = sr.top - wr.top;
  sweepX0 = offX + 56;
  sweepX1 = offX + W - 56;
  park.x = wr.width - 46;
  park.y = wr.height - 43;
}
measure();
window.addEventListener('resize', measure);

const pose = { x: park.x, y: park.y, r: 176, u: 0 };
const strength = { s: 0 };
const flash = { a: 0 };
let src = 'a';
let sweeping = false;
let spawnOn = false;

const rings = [];
for (let i = 0; i < 14; i++) rings.push({ born: -9, x: 0, y: 0 });
let ringI = 0;
let lastSpawn = -9;

function setLED(mode) {
  led.className = `led ${mode === 'locked' ? 'locked' : 'crawl'}`;
  ledLabel.textContent = `field · ${mode}`;
}

let now = 0;
function draw(tipX, tipY) {
  ctx.fillStyle = '#060608';
  ctx.fillRect(0, 0, W, H);
  const img = src === 'b' ? imgB : imgA;
  if (img.complete && img.naturalWidth > 0) {
    const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    const dw = img.naturalWidth * s;
    const dh = img.naturalHeight * s;
    const ox = (W - dw) / 2;
    const oy = (H - dh) / 2;
    for (let y = 0; y < H; y += STRIP) {
      let dx = 0;
      let band = 0;
      if (strength.s > 0.003) {
        band = Math.exp(-(((y - tipY) / 130) ** 2));
        dx = (Math.sin(y * 0.05 + now * 9) * 0.42 + Math.sin(y * 0.013 - now * 5.5) * 0.6) * DISPLACE * strength.s * (0.3 + 0.7 * band);
      }
      const sy = (y / H) * img.naturalHeight;
      const sh = (STRIP / H) * img.naturalHeight + 1;
      ctx.drawImage(img, 0, sy, img.naturalWidth, sh, ox + dx, oy + y, dw, STRIP + 0.6);
      if (strength.s > 0.05) {
        const hue = (y * 1.9 + now * 240) % 360;
        ctx.fillStyle = `hsla(${hue.toFixed(0)}, 92%, 60%, ${(0.18 * strength.s * (0.35 + 0.65 * band)).toFixed(3)})`;
        ctx.fillRect(ox + dx, oy + y, dw, STRIP + 0.6);
      }
    }
  } else {
    ctx.fillStyle = '#101319';
    for (let i = 0; i < 12; i++) ctx.fillRect((i * W) / 12 + 6, 12, W / 24, H - 24);
  }
  for (const ring of rings) {
    const age = now - ring.born;
    if (age < 0 || age > RING_LIFE) continue;
    const rad = age * RING_SPEED;
    const alpha = 1 - age / RING_LIFE;
    ctx.lineWidth = 9;
    ctx.strokeStyle = `rgba(5, 6, 8, ${(alpha * 0.55).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, rad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 4.5;
    for (let k = 0; k < 8; k++) {
      const a0 = (k / 8) * Math.PI * 2;
      ctx.strokeStyle = `hsla(${((k * 45 + now * 260) % 360).toFixed(0)}, 95%, 62%, ${(alpha * 0.95).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, rad, a0 + 0.04, a0 + Math.PI / 4 - 0.04);
      ctx.stroke();
    }
  }
  if (flash.a > 0.004) {
    ctx.fillStyle = `rgba(255, 255, 255, ${flash.a.toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  }
}

gsap.ticker.add(() => {
  now = performance.now() / 1000;
  let x = pose.x;
  let y = pose.y;
  let r = pose.r;
  if (sweeping) {
    const u = pose.u;
    x = sweepX0 + u * (sweepX1 - sweepX0);
    y = offY + 96 + Math.sin(u * Math.PI) * 110;
    r = -34 - Math.sin(u * Math.PI) * 16;
  }
  gsap.set(wand, { x, y, rotation: r });
  const tipX = x + 22 - offX;
  const tipY = y + 20 - offY;
  if (sweeping && spawnOn && strength.s > 0.25 && now - lastSpawn > 0.07) {
    lastSpawn = now;
    const ring = rings[ringI % rings.length];
    ringI += 1;
    ring.born = now;
    ring.x = tipX;
    ring.y = tipY;
  }
  draw(tipX, tipY);
});

wand.style.visibility = 'visible';

const tl = gsap.timeline({ paused: true });
tl.call(() => {
    wand.classList.add('hot');
    setLED('sweep');
  }, null, 0.25)
  .to(pose, { x: () => sweepX0 - 22, y: () => offY + 76, r: -34, duration: 0.25, ease: 'power2.inOut' }, 0.25)
  .call(() => {
    sweeping = true;
    spawnOn = true;
  }, null, SWEEP_START)
  .to(strength, { s: 1, duration: 0.25, ease: 'power1.out' }, SWEEP_START)
  .to(pose, { u: 1, duration: SWEEP_END - SWEEP_START, ease: 'none' }, SWEEP_START)
  .call(() => {
    spawnOn = false;
  }, null, 1.45)
  .call(() => {
    sweeping = false;
    pose.u = 0;
    wand.classList.remove('hot');
  }, null, 1.58)
  .to(pose, { x: () => offX + W - 52, y: -60, r: -64, duration: 0.26, ease: 'power2.in' }, 1.58)
  .call(() => {
    src = 'b';
  }, null, COLLAPSE_AT)
  .to(strength, { s: 0, duration: 0.26, ease: 'power3.out' }, COLLAPSE_AT)
  .fromTo(flash, { a: 0.85 }, { a: 0, duration: 0.2, ease: 'power2.out', immediateRender: false }, COLLAPSE_AT)
  .call(() => setLED('locked'), null, 1.78)
  .to(pose, { x: () => park.x, y: () => park.y, r: 176, duration: 0.22, ease: 'power2.inOut' }, 1.84)
  .to(viewA, { autoAlpha: 0, y: -16, duration: 0.12, ease: 'power2.in' }, 1.56)
  .fromTo(viewB, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.26, ease: 'power3.out' }, 1.7);

function recue() {
  tl.pause(0);
  sweeping = false;
  spawnOn = false;
  src = 'a';
  strength.s = 0;
  flash.a = 0;
  pose.x = park.x;
  pose.y = park.y;
  pose.r = 176;
  pose.u = 0;
  for (const ring of rings) ring.born = -9;
  wand.classList.remove('hot');
  setLED('crawl');
  gsap.set(viewA, { autoAlpha: 1, y: 0 });
  gsap.set(viewB, { autoAlpha: 0, y: 18 });
}

q('.sweep').addEventListener('click', () => {
  if (!tl.isActive()) tl.restart();
});
document.querySelectorAll('.recue').forEach((b) => b.addEventListener('click', recue));
