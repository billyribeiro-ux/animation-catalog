/**
 * Manga speed lines transition: a 2D canvas draws tapered radial action wedges (shūchūsen)
 * converging from the viewport perimeter toward the focal point while the view surges inward,
 * swaps at the peak burst, and retracts outward as the new scene lands.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.15; // total seconds for the full speed-line cut
const LINE_COUNT = 170; // number of radial tapered ink wedges around the perimeter
const INNER_RADIUS = 0.16; // minimum open eye radius (fraction of viewport half-diagonal)
const JITTER_FPS = 24; // stepped manga-frame rate for line flicker
const ZOOM_AMOUNT = 0.12; // subtle camera punch-in on outgoing and incoming views
const ACCENT_RATIO = 0.12; // share of wedges drawn in the accent hue
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const triggers = [...document.querySelectorAll('[data-trigger]')];
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let activeIndex = 0;
let busy = false;

// Deterministic ray blueprint so each wedge keeps a distinct thickness and phase.
let seed = 42;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const rays = Array.from({ length: LINE_COUNT }, (_, index) => ({
  angle: (index / LINE_COUNT) * Math.PI * 2 + (rand() - 0.5) * 0.03,
  spread: 0.008 + rand() * 0.022,
  reach: 0.55 + rand() * 0.45,
  phase: rand() * 100,
  accent: rand() < ACCENT_RATIO,
  bright: rand() < 0.34,
}));

function resize() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

resize();
window.addEventListener('resize', resize);

function swapView(nextIndex) {
  views.forEach((view, index) => {
    const active = index === nextIndex;
    view.classList.toggle('is-active', active);
    view.setAttribute('aria-hidden', String(!active));
  });
  activeIndex = nextIndex;
}

function drawSpeedLines(progress, toDark) {
  ctx.clearRect(0, 0, width, height);
  if (progress <= 0.002 || progress >= 0.998) return;

  // Bell curve: builds strongly from 0 -> 0.5, peaks around 0.46..0.54, clears 0.5 -> 1.
  const intensity = Math.sin(progress * Math.PI);
  const punch = Math.pow(intensity, 0.72);
  const cx = width * 0.5;
  const cy = height * 0.5;
  const diag = Math.hypot(cx, cy) * 1.12;

  // Stepped clock gives authentic hand-drawn 24fps manga flutter.
  const tick = Math.floor(progress * DURATION * JITTER_FPS);

  // Subtle radial darkening / paper ring around the perimeter at high intensity.
  const bgRing = ctx.createRadialGradient(cx, cy, diag * 0.14, cx, cy, diag);
  if (toDark) {
    bgRing.addColorStop(0, `rgba(12, 13, 17, ${0.08 * punch})`);
    bgRing.addColorStop(0.65, `rgba(12, 13, 17, ${0.65 * punch})`);
    bgRing.addColorStop(1, `rgba(12, 13, 17, ${0.95 * punch})`);
  } else {
    bgRing.addColorStop(0, `rgba(247, 245, 240, ${0.08 * punch})`);
    bgRing.addColorStop(0.65, `rgba(247, 245, 240, ${0.62 * punch})`);
    bgRing.addColorStop(1, `rgba(247, 245, 240, ${0.94 * punch})`);
  }
  ctx.fillStyle = bgRing;
  ctx.fillRect(0, 0, width, height);

  // Inner clear eye shrinks as intensity peaks, letting wedges stab deep toward center.
  const eyeScale = 1.05 - punch * (1.05 - INNER_RADIUS);
  const accentColor = toDark ? '#35e0be' : '#d92638';
  const inkColor = toDark ? '#0b0c10' : '#0e0e11';
  const paperColor = toDark ? '#f4f3ee' : '#ffffff';

  for (let i = 0; i < rays.length; i++) {
    const ray = rays[i];
    const jitter = Math.sin(tick * 12.9898 + ray.phase * 78.233);
    const angle = ray.angle + jitter * 0.008;
    const tipJitter = 0.8 + 0.36 * Math.abs(Math.cos(tick * 4.3 + ray.phase));
    const inner = Math.max(24, diag * eyeScale * (0.72 + (1 - ray.reach) * 0.65) * tipJitter);
    const halfSpread = ray.spread * (0.55 + punch * 1.15);

    if (inner >= diag * 0.98) continue;

    const tipX = cx + Math.cos(angle) * inner;
    const tipY = cy + Math.sin(angle) * inner;
    const leftX = cx + Math.cos(angle - halfSpread) * diag;
    const leftY = cy + Math.sin(angle - halfSpread) * diag;
    const rightX = cx + Math.cos(angle + halfSpread) * diag;
    const rightY = cy + Math.sin(angle + halfSpread) * diag;

    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(leftX, leftY);
    ctx.lineTo(rightX, rightY);
    ctx.closePath();

    if (ray.accent) {
      ctx.fillStyle = accentColor;
      ctx.globalAlpha = 0.88 * punch;
    } else if (ray.bright) {
      ctx.fillStyle = paperColor;
      ctx.globalAlpha = 0.85 * punch;
    } else {
      ctx.fillStyle = inkColor;
      ctx.globalAlpha = 0.94 * punch;
    }
    ctx.fill();
  }

  // Crisp shockwave rings expanding through the midpoint burst.
  const burst = Math.max(0, 1 - Math.abs(progress - 0.5) / 0.22);
  if (burst > 0.01) {
    ctx.globalAlpha = burst * 0.85;
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 3 + burst * 8;
    ctx.beginPath();
    ctx.arc(cx, cy, diag * (0.12 + (progress - 0.28) * 1.15), 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = burst * 0.6;
    ctx.strokeStyle = paperColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, diag * (0.06 + (progress - 0.3) * 0.9), 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.globalAlpha = 1;
}

function transitionTo(nextIndex) {
  if (busy || nextIndex === activeIndex) return;
  busy = true;

  const outgoing = views[activeIndex];
  const incoming = views[nextIndex];
  const toDark = nextIndex === 1;
  const state = { progress: 0 };
  let swapped = false;

  gsap.to(state, {
    progress: 1,
    duration: DURATION,
    ease: 'power1.inOut',
    onUpdate() {
      const p = state.progress;
      if (!swapped && p >= 0.5) {
        swapped = true;
        gsap.set(outgoing, { clearProps: 'transform' });
        swapView(nextIndex);
      }

      if (!swapped) {
        const local = p / 0.5;
        gsap.set(outgoing, { scale: 1 + local * ZOOM_AMOUNT });
      } else {
        const local = (p - 0.5) / 0.5;
        gsap.set(incoming, { scale: 1 + (1 - local) * ZOOM_AMOUNT });
      }

      drawSpeedLines(p, toDark);
    },
    onComplete() {
      ctx.clearRect(0, 0, width, height);
      gsap.set(incoming, { clearProps: 'transform' });
      busy = false;
    },
  });
}

triggers.forEach((button) => {
  button.addEventListener('click', () => {
    transitionTo((activeIndex + 1) % views.length);
  });
});
