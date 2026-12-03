/**
 * Organic film-burn flash cut transition.
 *
 * Pre-renders soft warm amber, vermilion and incandescent flare sprites onto tiny offscreen
 * canvases, then composites them onto a low-resolution overlay canvas so the light-leak
 * exposure blooms organically across the frame, hides the cut at peak burn, and recedes.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.25; // total seconds for bloom, splice cut and recede
const CANVAS_W = 320; // internal render width scaled smoothly by CSS
const CANVAS_H = 180; // internal render height
const SWAP_AT = 0.46; // normalized progress when the cut swaps to the incoming reel
const BLOB_COUNT = 11; // number of organic light-leak exposure lobes
// ---------------------------------------------------------------------------------------------

const reels = [...document.querySelectorAll('[data-reel]')];
const canvas = document.querySelector('[data-burn]');
const ctx = canvas.getContext('2d');
const button = document.querySelector('[data-transition-btn]');

canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

function makeGlowSprite(stops) {
  const size = 128;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  const grad = octx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([offset, color]) => grad.addColorStop(offset, color));
  octx.fillStyle = grad;
  octx.fillRect(0, 0, size, size);
  return off;
}

const sprites = [
  makeGlowSprite([
    [0, 'rgba(255, 222, 152, 0.9)'],
    [0.28, 'rgba(246, 128, 22, 0.84)'],
    [0.64, 'rgba(184, 38, 10, 0.52)'],
    [1, 'rgba(64, 10, 4, 0)'],
  ]),
  makeGlowSprite([
    [0, 'rgba(255, 190, 96, 0.88)'],
    [0.36, 'rgba(224, 86, 16, 0.8)'],
    [0.72, 'rgba(128, 20, 8, 0.44)'],
    [1, 'rgba(38, 6, 2, 0)'],
  ]),
  makeGlowSprite([
    [0, 'rgba(255, 240, 204, 0.84)'],
    [0.24, 'rgba(242, 146, 36, 0.78)'],
    [0.62, 'rgba(176, 44, 12, 0.46)'],
    [1, 'rgba(54, 8, 2, 0)'],
  ]),
];

// Deterministic organic light-leak seeds anchored around sprocket edges and frame center.
const blobs = Array.from({ length: BLOB_COUNT }, (_, i) => {
  const angle = (i / BLOB_COUNT) * Math.PI * 2 + 0.35;
  const edge = i % 3 === 0 ? 0.18 : 0.48;
  return {
    sx: CANVAS_W * (0.5 + Math.cos(angle) * edge),
    sy: CANVAS_H * (0.5 + Math.sin(angle) * edge),
    dx: Math.cos(angle + 1.1) * 52,
    dy: Math.sin(angle + 0.9) * 34,
    baseR: 48 + (i % 4) * 24,
    delay: (i % 5) * 0.04,
    sprite: sprites[i % sprites.length],
  };
});

let activeIndex = 0;
let busy = false;
const state = { t: 0 };

function renderBurn(t) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  if (t <= 0 || t >= 1) return;

  // Asymmetric cinema burn envelope: rises organically, swells across the splice, tapers cleanly.
  const envelope =
    t < SWAP_AT
      ? Math.pow(t / SWAP_AT, 1.35)
      : Math.pow(1 - (t - SWAP_AT) / (1 - SWAP_AT), 1.45);

  // Deep burnt-sienna & amber emulsion base wash so peak exposure stays cinematic and textured.
  const veilAlpha = Math.min(0.84, envelope * 0.9);
  const wash = ctx.createRadialGradient(
    CANVAS_W * (0.36 + t * 0.28),
    CANVAS_H * 0.46,
    8,
    CANVAS_W * 0.5,
    CANVAS_H * 0.5,
    CANVAS_W * 0.68
  );
  wash.addColorStop(0, `rgba(255, 178, 72, ${(veilAlpha * 0.92).toFixed(3)})`);
  wash.addColorStop(0.42, `rgba(196, 64, 14, ${(veilAlpha * 0.88).toFixed(3)})`);
  wash.addColorStop(0.78, `rgba(72, 16, 6, ${(veilAlpha * 0.85).toFixed(3)})`);
  wash.addColorStop(1, `rgba(18, 6, 4, ${(veilAlpha * 0.9).toFixed(3)})`);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Additive organic light-leak flares and edge sprocket blooms.
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < blobs.length; i++) {
    const b = blobs[i];
    const local = Math.max(0, Math.min(1, envelope * 1.12 - b.delay));
    if (local <= 0.01) continue;
    const x = b.sx + b.dx * (t - 0.5);
    const y = b.sy + b.dy * (t - 0.5);
    const rx = b.baseR * (0.55 + local * 1.35);
    const ry = rx * (0.68 + (i % 3) * 0.24);
    ctx.globalAlpha = Math.min(0.82, local * 0.8);
    ctx.drawImage(b.sprite, x - rx, y - ry, rx * 2, ry * 2);
  }

  // Subtle horizontal emulsion scorch streaks near peak exposure.
  ctx.globalAlpha = envelope * 0.42;
  ctx.fillStyle = '#ffbe66';
  ctx.fillRect(0, CANVAS_H * (0.28 + t * 0.12), CANVAS_W, 2.5);
  ctx.fillRect(0, CANVAS_H * (0.74 - t * 0.14), CANVAS_W, 2);
  ctx.globalAlpha = 1;
}

function swapReel(nextIndex) {
  reels[activeIndex].classList.remove('is-active');
  reels[nextIndex].classList.add('is-active');
  activeIndex = nextIndex;
  button.textContent = activeIndex === 0 ? 'Splice to Reel 02' : 'Splice to Reel 01';
}

function runTransition() {
  if (busy) return;
  busy = true;
  const nextIndex = (activeIndex + 1) % reels.length;
  let swapped = false;
  state.t = 0;

  gsap.to(state, {
    t: 1,
    duration: DURATION,
    ease: 'none',
    onUpdate() {
      if (!swapped && state.t >= SWAP_AT) {
        swapped = true;
        swapReel(nextIndex);
      }
      renderBurn(state.t);
    },
    onComplete() {
      state.t = 0;
      renderBurn(0);
      busy = false;
    },
  });
}

button.addEventListener('click', runTransition);
