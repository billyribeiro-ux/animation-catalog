/**
 * Glitch scanline tear swap: drives a 2D canvas overlay of horizontal RGB chromatic tears,
 * shifted artwork slices, and CRT scanline pulses while snapping cleanly from Scene A to
 * Scene B at the peak of the interference burst.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.05; // total seconds for tear ramp-up, scene snap, and decay
const SWAP_AT = 0.56; // normalized point (0-1) where Scene A snaps into Scene B
const TEAR_BANDS = 24; // horizontal RGB tear strips active at peak interference
const MAX_OFFSET = 96; // px maximum horizontal tear displacement
const RGB_SPLIT = 18; // px red/cyan horizontal chromatic aberration offset
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = window.innerWidth;
let height = window.innerHeight;

// Preload both scene textures so horizontal slice tears carry real image fragments.
const textures = ['/assets/abstract-04.jpg', '/assets/abstract-06.jpg'].map((src) => {
  const img = new Image();
  img.src = src;
  return img;
});

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

// Fast deterministic hash so glitch frames step crisply at 18 fps without jittering identically.
function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const labels = ['Tear to Feed B', 'Tear to Feed A'];
const anim = { t: 0 };
let current = 0;
let targetIndex = 1;
let swapped = false;
let tween = null;

function setActiveView(index) {
  views.forEach((v, i) => v.classList.toggle('is-active', i === index));
  label.textContent = labels[index];
}

function drawGlitch(t) {
  ctx.clearRect(0, 0, width, height);
  if (t <= 0.01 || t >= 0.99) {
    views.forEach((v) => gsap.set(v, { x: 0 }));
    return;
  }

  // Bell envelope peaking right around SWAP_AT, staying strong across 0.2..0.75.
  const dist = Math.abs(t - SWAP_AT) / SWAP_AT;
  const intensity = Math.max(0, 1 - dist ** 1.45);
  const step = Math.floor(t * 26);

  // Subtle horizontal sync shake on the active DOM view.
  const jitter = (hash(step * 3.1) - 0.5) * 28 * intensity;
  gsap.set(views[current], { x: jitter });

  // Horizontal CRT scanline grid across the viewport.
  ctx.fillStyle = `rgba(8, 12, 20, ${(0.22 * intensity).toFixed(3)})`;
  for (let y = 0; y < height; y += 6) {
    ctx.fillRect(0, y, width, 2);
  }

  const activeImg = textures[t < SWAP_AT ? (targetIndex === 1 ? 0 : 1) : targetIndex];
  const imgReady = activeImg && activeImg.complete && activeImg.naturalWidth > 0;
  const bandCount = Math.max(4, Math.round(TEAR_BANDS * intensity));

  for (let i = 0; i < bandCount; i++) {
    const seed = step * 97 + i * 19;
    const y = hash(seed) * height;
    const h = 5 + hash(seed + 1) * (38 * intensity + 8);
    const shift = (hash(seed + 2) - 0.5) * 2 * MAX_OFFSET * intensity;
    const split = RGB_SPLIT * intensity;

    // Red and cyan RGB chromatic tear channels.
    ctx.fillStyle = `rgba(255, 42, 95, ${(0.42 * intensity).toFixed(3)})`;
    ctx.fillRect(shift - split, y, width, h);

    ctx.fillStyle = `rgba(0, 229, 255, ${(0.42 * intensity).toFixed(3)})`;
    ctx.fillRect(shift + split, y + 1, width, h);

    // Sliced image displacement strip inside selected tear bands.
    if (imgReady && i % 2 === 0) {
      const sy = (y / height) * activeImg.naturalHeight;
      const sh = Math.max(4, (h / height) * activeImg.naturalHeight);
      ctx.save();
      ctx.globalAlpha = 0.72 * intensity;
      ctx.drawImage(activeImg, 0, sy, activeImg.naturalWidth, sh, shift, y, width, h);
      ctx.restore();
    }

    // Bright horizontal video-sync hairline flash.
    if (hash(seed + 4) > 0.62) {
      ctx.fillStyle = `rgba(244, 248, 255, ${(0.65 * intensity).toFixed(3)})`;
      ctx.fillRect(0, y, width, 2);
    }
  }
}

function runGlitchSwap() {
  if (tween) tween.kill();
  targetIndex = current === 0 ? 1 : 0;
  anim.t = 0;
  swapped = false;

  tween = gsap.to(anim, {
    t: 1,
    duration: DURATION,
    ease: 'none',
    onUpdate() {
      if (!swapped && anim.t >= SWAP_AT) {
        swapped = true;
        current = targetIndex;
        setActiveView(current);
      }
      drawGlitch(anim.t);
    },
    onComplete() {
      ctx.clearRect(0, 0, width, height);
      views.forEach((v) => gsap.set(v, { x: 0 }));
      tween = null;
    },
  });
}

trigger.addEventListener('click', runGlitchSwap);
window.addEventListener('resize', () => {
  resize();
  if (tween) drawGlitch(anim.t);
});
resize();
