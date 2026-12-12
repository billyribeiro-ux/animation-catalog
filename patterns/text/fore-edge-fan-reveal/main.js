/**
 * Fore-edge fan reveal. A closed book with gilded page edges is drawn on a 2D canvas.
 * Scroll fans the pages open around the spine pivot, and a word painted across the fanned
 * fore-edge — one thin slice of the painting per page, exactly how a real fore-edge painting
 * is laid onto the edges — blooms into view. The fan shuts again to plain gold.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the fan lags behind the scroll
const PAGE_COUNT = 88; // pages drawn in the gilt block
const FAN_ANGLE = 0.94; // total sweep of the opened fan, radians
const FAN_IN = 0.14; // scroll progress where the fan starts to open
const FAN_FULL = 0.44; // progress where it is fully open
const FAN_HOLD = 0.6; // progress where it starts to close
const FAN_SHUT = 0.88; // progress where it is shut again
const WORD = 'ARCANA'; // the hidden fore-edge painting
const GOLD = ['#caa448', '#e2c26e', '#b78f3a', '#eed78f', '#c39d43'];
// ---------------------------------------------------------------------------------------------

const state = { p: 0 };
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readoutEl = document.querySelector('[data-readout]');
const fillEl = document.querySelector('[data-fill]');
let vw = 1;
let vh = 1;

function resize() {
  vw = Math.max(1, window.innerWidth);
  vh = Math.max(1, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

let seed = 11;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const jitter = Array.from({ length: PAGE_COUNT }, rand);

// The hidden painting, drawn once offscreen once the serif font is ready. It is mapped onto
// the fanned edges one horizontal slice per page, so only an open fan can spell it.
const wordCanvas = document.createElement('canvas');
let wordReady = false;
function buildWord() {
  if (wordReady) return;
  wordCanvas.width = 1200;
  wordCanvas.height = 1080;
  const c = wordCanvas.getContext('2d');
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '600 280px "Lora Var", Georgia, serif';
  c.fillStyle = '#9c3417';
  c.fillText(WORD, 600, 540);
  wordReady = true;
}
document.fonts.load('600 280px "Lora Var"').then(buildWord).catch(() => {});
document.fonts.ready.then(buildWord);

const seg = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

function spreadAt(p) {
  if (p <= FAN_IN) return 0;
  if (p < FAN_FULL) return smooth(seg(p, FAN_IN, FAN_FULL));
  if (p <= FAN_HOLD) return 1;
  if (p < FAN_SHUT) return 1 - smooth(seg(p, FAN_HOLD, FAN_SHUT));
  return 0;
}

function drawThumb(x, y, tilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.fillStyle = 'rgba(90, 62, 28, 0.16)';
  ctx.beginPath();
  ctx.ellipse(12, 2, 27, 46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-17, -66, 34, 128, 17);
  ctx.fillStyle = '#c9916d';
  ctx.fill();
  ctx.strokeStyle = 'rgba(122, 74, 51, 0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -46, 10, 15, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#dcac89';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-12, -4);
  ctx.quadraticCurveTo(0, 0, 12, -6);
  ctx.strokeStyle = 'rgba(122, 74, 51, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function draw() {
  const p = state.p;
  const spread = spreadAt(p);
  const wordAlpha = smooth(seg(spread, 0.3, 0.95));

  ctx.fillStyle = '#f3ecda';
  ctx.fillRect(0, 0, vw, vh);
  const desk = ctx.createLinearGradient(0, vh * 0.82, 0, vh);
  desk.addColorStop(0, 'rgba(122, 90, 52, 0)');
  desk.addColorStop(1, 'rgba(122, 90, 52, 0.16)');
  ctx.fillStyle = desk;
  ctx.fillRect(0, vh * 0.82, vw, vh * 0.18);

  const px = vw * 0.4;
  const py = vh * 0.6;
  const L = Math.min(vw * 0.44, vh * 0.78);
  const H = L * 0.5;
  const t = H / PAGE_COUNT;
  const u0 = L * 0.3;

  // floor shadow
  ctx.fillStyle = 'rgba(90, 62, 28, 0.18)';
  ctx.beginPath();
  ctx.ellipse(px + L * 0.52, py + H * 0.5 + 40, L * 0.55, 24, 0, 0, Math.PI * 2);
  ctx.fill();

  // warm halo behind the fan while the word blooms
  if (wordAlpha > 0.01) {
    const glow = ctx.createRadialGradient(px + L * 0.62, py, 24, px + L * 0.62, py, L * 0.74);
    glow.addColorStop(0, 'rgba(214, 154, 48, ' + (0.3 * wordAlpha).toFixed(3) + ')');
    glow.addColorStop(1, 'rgba(214, 154, 48, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(px - 60, py - L, L * 1.6, L * 2);
  }

  // walnut cover boards
  ctx.fillStyle = '#4a2f1c';
  ctx.fillRect(px - 46, py - H * 0.5 - 16, L + 66, 16);
  ctx.fillRect(px - 46, py + H * 0.5, L + 66, 16);
  ctx.fillStyle = 'rgba(238, 216, 143, 0.22)';
  ctx.fillRect(px - 46, py - H * 0.5 - 2, L + 66, 2);

  // the pages: one rotated gilt edge per page; each carries its slice of the painting
  for (let i = 0; i < PAGE_COUNT; i++) {
    const f = i / (PAGE_COUNT - 1);
    const ang = (-FAN_ANGLE / 2 + f * FAN_ANGLE) * spread;
    const len = L * (1 + 0.035 * Math.sin(f * Math.PI));
    ctx.save();
    // shut, the pages stack into a solid block; open, they pivot from the spine
    ctx.translate(px, py + (f - 0.5) * H * (1 - spread));
    ctx.rotate(ang);
    ctx.fillStyle = GOLD[Math.floor(jitter[i] * GOLD.length)];
    ctx.fillRect(0, -t * 0.62, len, t * 1.24);
    if (wordReady && wordAlpha > 0.01) {
      const sw = wordCanvas.height / PAGE_COUNT;
      const sy = f * (wordCanvas.height - sw);
      ctx.globalAlpha = wordAlpha;
      ctx.drawImage(wordCanvas, 0, sy, wordCanvas.width, sw, u0, -t * 0.62, len - u0, t * 1.24);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // sheen across the shut block
  const sheenA = 0.15 * (1 - spread);
  if (sheenA > 0.01) {
    const g = ctx.createLinearGradient(px, py - H * 0.5, px + L, py + H * 0.5);
    g.addColorStop(0, 'rgba(255, 244, 214, 0)');
    g.addColorStop(0.45, 'rgba(255, 244, 214, ' + sheenA.toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255, 244, 214, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(px, py - H * 0.5, L, H);
  }

  // spine with raised bands and gilt tooling
  ctx.beginPath();
  ctx.roundRect(px - 50, py - H * 0.5 - 18, 54, H + 36, 10);
  ctx.fillStyle = '#3d2817';
  ctx.fill();
  ctx.fillStyle = 'rgba(238, 216, 143, 0.28)';
  for (let b = 0; b < 4; b++) {
    ctx.fillRect(px - 50, py - H * 0.5 - 18 + ((b + 1) * (H + 36)) / 5 - 3, 54, 5);
  }
  ctx.fillStyle = 'rgba(226, 194, 110, 0.55)';
  ctx.fillRect(px - 34, py - H * 0.22, 22, 2);
  ctx.fillRect(px - 34, py + H * 0.22, 22, 2);

  // the thumb: enters to hold the fan open, then rests on the shut cover
  const hideX = vw + 220;
  const pressX = px + L * 0.58;
  const pressY = py - H * 0.72;
  const restX = px + L * 0.46;
  const restY = py - H * 0.5 - 76;
  let tx = hideX;
  let ty = pressY;
  let tilt = -0.16;
  if (p >= FAN_IN && p < 0.32) {
    const q = smooth(seg(p, FAN_IN, 0.32));
    tx = lerp(hideX, pressX, q);
    ty = lerp(pressY + 150, pressY, q);
  } else if (p >= 0.32 && p < FAN_HOLD) {
    tx = pressX;
    ty = pressY;
  } else if (p >= FAN_HOLD && p < FAN_SHUT) {
    const q = smooth(seg(p, FAN_HOLD, FAN_SHUT));
    tx = lerp(pressX, restX, q);
    ty = lerp(pressY, restY, q);
    tilt = lerp(-0.16, -0.04, q);
  } else if (p >= FAN_SHUT) {
    tx = restX;
    ty = restY;
    tilt = -0.04;
  }
  drawThumb(tx, ty, tilt);

  readoutEl.textContent = String(Math.round(spread * 100)).padStart(3, '0');
  fillEl.style.transform = 'scaleX(' + p + ')';
}

const caps = Array.from(document.querySelectorAll('[data-caption]'));
gsap.set(caps[0], { autoAlpha: 1 });

const tl = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});
tl.to(state, { p: 1, ease: 'none', duration: 1 }, 0);
tl.to(caps[0], { autoAlpha: 0, y: -14, duration: 0.07, ease: 'power2.in' }, 0.16);
tl.fromTo(caps[1], { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.07, ease: 'power2.out' }, 0.26);
tl.to(caps[1], { autoAlpha: 0, y: -14, duration: 0.07, ease: 'power2.in' }, 0.66);
tl.fromTo(caps[2], { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.07, ease: 'power2.out' }, 0.76);

function frame() {
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
