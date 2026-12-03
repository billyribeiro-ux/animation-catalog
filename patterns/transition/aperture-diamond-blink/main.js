/**
 * Aperture diamond blink transition.
 *
 * A true 45-degree diamond CSS clip-path closes toward the viewport center to conceal the
 * outgoing view, swaps to the incoming view at the apex, and blooms back open. A synced SVG
 * double diamond rim tracks the aperture edge throughout the blink.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CLOSE_DURATION = 1.35; // seconds for the diamond aperture to close to center
const HOLD_DURATION = 0.2; // brief beat at the closed apex while views swap
const OPEN_DURATION = 1.5; // seconds for the aperture to bloom back open
const CLOSE_EASE = 'power1.inOut';
const OPEN_EASE = 'power1.inOut';
const INNER_RIM_RATIO = 0.92; // scale of the secondary hairline diamond inside the aperture edge
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const views = [...document.querySelectorAll('[data-view]')];
const rimSvg = document.querySelector('[data-rim]');
const rimOuter = document.querySelector('[data-rim-outer]');
const rimInner = document.querySelector('[data-rim-inner]');
const trigger = document.querySelector('[data-transition-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');
const indexLabel = document.querySelector('[data-index]');

const LABELS = ['Plate 01 — Nocturne', 'Plate 02 — Porcelain'];
const aperture = { progress: 1 }; // 1 = fully open, 0 = closed at center
let activeIndex = 0;
let busy = false;

function diamondPoints(cx, cy, radius) {
  return `${cx},${cy - radius} ${cx + radius},${cy} ${cx},${cy + radius} ${cx - radius},${cy}`;
}

function syncViewBox() {
  rimSvg.setAttribute('viewBox', `0 0 ${window.innerWidth} ${window.innerHeight}`);
}

function renderAperture() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const cx = w / 2;
  const cy = h / 2;
  const maxRadius = (cx + cy) * 1.04;
  const radius = Math.max(0, aperture.progress * maxRadius);

  if (aperture.progress >= 0.999) {
    stage.style.clipPath = 'none';
    rimSvg.style.opacity = '0';
    return;
  }

  stage.style.clipPath = `polygon(${cx}px ${cy - radius}px, ${cx + radius}px ${cy}px, ${cx}px ${cy + radius}px, ${cx - radius}px ${cy}px)`;
  rimSvg.style.opacity = String(Math.min(1, (1 - aperture.progress) * 4));
  rimOuter.setAttribute('points', diamondPoints(cx, cy, radius));
  rimInner.setAttribute('points', diamondPoints(cx, cy, radius * INNER_RIM_RATIO));
}

function swapView(nextIndex) {
  views[activeIndex].classList.remove('is-active');
  views[nextIndex].classList.add('is-active');
  activeIndex = nextIndex;
  indexLabel.textContent = LABELS[activeIndex];
  triggerLabel.textContent = activeIndex === 0 ? 'Next Plate' : 'Previous Plate';
}

function runTransition() {
  if (busy) return;
  busy = true;
  const nextIndex = (activeIndex + 1) % views.length;
  const nextImg = views[nextIndex].querySelector('img');

  const tl = gsap.timeline({
    onComplete() {
      busy = false;
      renderAperture();
    },
  });

  tl.to(aperture, {
    progress: 0.02,
    duration: CLOSE_DURATION,
    ease: CLOSE_EASE,
    onUpdate: renderAperture,
  })
    .call(() => {
      swapView(nextIndex);
      gsap.set(nextImg, { scale: 1.08 });
    }, null, CLOSE_DURATION + HOLD_DURATION * 0.5)
    .to(
      aperture,
      {
        progress: 1,
        duration: OPEN_DURATION,
        ease: OPEN_EASE,
        onUpdate: renderAperture,
      },
      CLOSE_DURATION + HOLD_DURATION
    )
    .to(
      nextImg,
      {
        scale: 1,
        duration: OPEN_DURATION * 1.1,
        ease: 'power2.out',
      },
      CLOSE_DURATION + HOLD_DURATION
    );
}

trigger.addEventListener('click', runTransition);
window.addEventListener('resize', () => {
  syncViewBox();
  renderAperture();
});
syncViewBox();
renderAperture();
