/**
 * Diamond iris reveal: a rotated square diamond clip-path expands from the viewport center
 * to full-bleed while rotating 45 degrees into orthogonal alignment with the viewport edges.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.75; // seconds for the diamond mask to expand and rotate into alignment
const START_ANGLE = 45; // initial diamond rotation in degrees before aligning to 0
const EASE = 'sine.inOut'; // expansion and rotation curve
const INNER_SCALE = 1.09; // subtle incoming zoom settling inside the expanding diamond
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');
const outline = document.querySelector('[data-outline]');
const poly = document.querySelector('[data-poly]');

let activeIndex = 0;
let tween = null;

function setDiamondMask(element, progress) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const cx = w / 2;
  const cy = h / 2;

  // Half-side length needed so an aligned square fully clears the viewport plus margin.
  // Power curve holds the diamond clearly inside the frame through mid-flight before opening full-bleed.
  const maxHalf = Math.hypot(cx, cy) * 1.04;
  const half = maxHalf * Math.pow(progress, 1.38);
  const rad = ((START_ANGLE * (1 - progress)) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const corners = [
    [-half, -half],
    [half, -half],
    [half, half],
    [-half, half],
  ].map(([x, y]) => [cx + x * cos - y * sin, cy + x * sin + y * cos]);

  element.style.clipPath = `polygon(${corners.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(', ')})`;
  poly.setAttribute('points', corners.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' '));
}

function transitionTo(nextIndex) {
  if (tween) tween.kill();

  const outgoing = scenes[activeIndex];
  const incoming = scenes[nextIndex];

  outgoing.style.zIndex = '2';
  outgoing.style.clipPath = 'none';
  incoming.style.zIndex = '5';

  gsap.set(incoming, { scale: INNER_SCALE });
  gsap.set(outline, { opacity: 1 });
  setDiamondMask(incoming, 0.001);

  const state = { progress: 0 };
  tween = gsap.to(state, {
    progress: 1,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      const p = state.progress;
      setDiamondMask(incoming, p);
      gsap.set(incoming, { scale: INNER_SCALE + (1 - INNER_SCALE) * p });
      gsap.set(outgoing, { scale: 1 - 0.04 * p });
      // Fade the crisp diamond stroke as it clears the viewport corners.
      outline.style.opacity = String(Math.max(0, 1 - Math.max(0, (p - 0.72) / 0.28)));
      document.body.classList.toggle('is-light', p > 0.48 ? nextIndex === 1 : activeIndex === 1);
    },
    onComplete() {
      activeIndex = nextIndex;
      incoming.style.clipPath = 'none';
      incoming.style.zIndex = '2';
      outgoing.style.zIndex = '1';
      gsap.set([incoming, outgoing], { scale: 1 });
      gsap.set(outline, { opacity: 0 });
      document.body.classList.toggle('is-light', activeIndex === 1);
      triggerLabel.textContent = activeIndex === 0 ? 'Next exhibition' : 'Previous exhibition';
      tween = null;
    },
  });
}

trigger.addEventListener('click', () => {
  transitionTo(1 - activeIndex);
});

window.addEventListener('resize', () => {
  if (!tween) {
    scenes.forEach((scene) => {
      scene.style.clipPath = 'none';
    });
  }
});
