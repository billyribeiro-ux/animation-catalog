/**
 * Morph pill fullscreen: a compact floating action pill expands into a full-viewport modal
 * surface using a closed-form underdamped spring driven by wall-clock time, and collapses
 * cleanly back to the pill geometry on close.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STIFFNESS = 2.9; // spring constant k controlling expansion speed
const DAMPING = 2.2; // damping coefficient c controlling overshoot and settle
const MASS = 1.0; // virtual mass of the morphing surface
const SETTLE_SECONDS = 3.0; // duration after which the spring snaps cleanly to rest
const BASE_RECEDE_SCALE = 0.94; // gentle depth push on the underlying page while expanded
// ---------------------------------------------------------------------------------------------

const basePage = document.querySelector('[data-base]');
const pillBtn = document.querySelector('[data-trigger]');
const surface = document.querySelector('[data-surface]');
const modalBody = document.querySelector('[data-modal-body]');
const closeBtn = document.querySelector('[data-close]');

let isOpen = false;
let animFrame = null;
let startTime = 0;
let fromRect = null;
let animatingToOpen = false;

// Analytic solution of a unit-step underdamped harmonic oscillator:
// frame-rate independent even under low-FPS software rendering.
function evalSpring(t) {
  if (t <= 0) return 0;
  if (t >= SETTLE_SECONDS) return 1;
  const omega0 = Math.sqrt(STIFFNESS / MASS);
  const zeta = DAMPING / (2 * Math.sqrt(STIFFNESS * MASS));
  if (zeta < 1) {
    const omegaD = omega0 * Math.sqrt(1 - zeta * zeta);
    const decay = Math.exp(-zeta * omega0 * t);
    return 1 - decay * (Math.cos(omegaD * t) + (zeta / Math.sqrt(1 - zeta * zeta)) * Math.sin(omegaD * t));
  }
  const decay = Math.exp(-omega0 * t);
  return 1 - decay * (1 + omega0 * t);
}

function measurePill() {
  const rect = pillBtn.getBoundingClientRect();
  return {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
    radius: rect.height / 2,
  };
}

function applyGeometry(progress) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const s = progress;

  // Interpolate from the pill rectangle to full viewport; allow subtle spring overshoot.
  const left = fromRect.left + (0 - fromRect.left) * s;
  const top = fromRect.top + (0 - fromRect.top) * s;
  const width = fromRect.width + (vw - fromRect.width) * s;
  const height = fromRect.height + (vh - fromRect.height) * s;
  const radius = Math.max(0, fromRect.radius * (1 - Math.min(1, s * 1.05)));

  surface.style.left = `${left.toFixed(1)}px`;
  surface.style.top = `${top.toFixed(1)}px`;
  surface.style.width = `${Math.max(40, width).toFixed(1)}px`;
  surface.style.height = `${Math.max(40, height).toFixed(1)}px`;
  surface.style.borderRadius = `${radius.toFixed(1)}px`;

  // Reveal the full-viewport workspace content once the surface opens past 38%.
  const contentT = Math.max(0, Math.min(1, (s - 0.38) / 0.56));
  modalBody.style.opacity = contentT.toFixed(3);
  modalBody.style.transform = `translateY(${((1 - contentT) * 24).toFixed(1)}px) scale(${(0.97 + 0.03 * contentT).toFixed(4)})`;

  const clamped = Math.max(0, Math.min(1, s));
  const bgScale = 1 - (1 - BASE_RECEDE_SCALE) * clamped;
  basePage.style.transform = `scale(${bgScale.toFixed(4)})`;
  basePage.style.opacity = (1 - 0.35 * clamped).toFixed(3);
}

function step(now) {
  const elapsed = (now - startTime) / 1000;
  const raw = evalSpring(elapsed);
  const progress = animatingToOpen ? raw : 1 - raw;

  applyGeometry(progress);

  if (elapsed < SETTLE_SECONDS) {
    animFrame = requestAnimationFrame(step);
  } else {
    animFrame = null;
    isOpen = animatingToOpen;
    if (isOpen) {
      applyGeometry(1);
    } else {
      surface.classList.remove('is-active');
      surface.setAttribute('aria-hidden', 'true');
      pillBtn.classList.remove('is-hidden');
      basePage.style.transform = 'scale(1)';
      basePage.style.opacity = '1';
    }
  }
}

function startMorph(open) {
  if (animFrame) cancelAnimationFrame(animFrame);
  fromRect = measurePill();
  animatingToOpen = open;
  startTime = performance.now();

  if (open) {
    pillBtn.classList.add('is-hidden');
    surface.classList.add('is-active');
    surface.setAttribute('aria-hidden', 'false');
    applyGeometry(0);
  }
  animFrame = requestAnimationFrame(step);
}

pillBtn.addEventListener('click', () => startMorph(true));
closeBtn.addEventListener('click', () => startMorph(false));
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && isOpen) startMorph(false);
});
window.addEventListener('resize', () => {
  if (isOpen && !animFrame) {
    fromRect = measurePill();
    applyGeometry(1);
  }
});
