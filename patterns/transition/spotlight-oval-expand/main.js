/**
 * Soft elliptical spotlight expand transition.
 *
 * Uses a feathered CSS radial-gradient ellipse mask on the incoming view that expands
 * horizontally first from the viewport center before blooming vertically to fill the frame,
 * accompanied by a subtle glowing oval halo around the feathered boundary.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.7; // seconds for the elliptical spotlight to fill the viewport
const X_POWER = 0.72; // lower exponent makes the ellipse stretch horizontally first
const Y_POWER = 1.55; // higher exponent delays vertical fill for a wide cinema oval
const FEATHER_CORE = 52; // starting solid core percentage inside the feathered radial mask
const EASE = 'power1.inOut';
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const halo = document.querySelector('[data-halo]');
const trigger = document.querySelector('[data-transition-trigger]');
const btnLabel = document.querySelector('[data-btn-label]');
const programLabel = document.querySelector('[data-program]');

const spot = { progress: 0 };
let activeIndex = 0;
let animating = false;

gsap.set(scenes[0], { zIndex: 2, autoAlpha: 1 });
gsap.set(scenes[1], { zIndex: 1, autoAlpha: 0 });

function setMask(element, value) {
  element.style.maskImage = value;
  element.style.webkitMaskImage = value;
}

function updateSpotlight(incoming) {
  const p = spot.progress;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const maxRx = w * 1.18;
  const maxRy = h * 1.18;

  const rx = maxRx * Math.pow(p, X_POWER);
  const ry = maxRy * Math.pow(p, Y_POWER);
  const core = FEATHER_CORE + (100 - FEATHER_CORE) * Math.pow(p, 2.2);
  const mid = Math.min(100, core + (100 - core) * 0.45);

  const gradient = `radial-gradient(ellipse ${rx.toFixed(1)}px ${ry.toFixed(1)}px at 50% 50%, #000 ${core.toFixed(1)}%, rgba(0, 0, 0, 0.72) ${mid.toFixed(1)}%, transparent 100%)`;
  setMask(incoming, gradient);

  const sx = Math.max(0.01, (rx * 2.05) / 400);
  const sy = Math.max(0.01, (ry * 2.05) / 400);
  halo.style.transform = `translate(-50%, -50%) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
  halo.style.opacity = String(Math.sin(p * Math.PI) * 0.95);
}

function expandSpotlight() {
  if (animating) return;
  animating = true;

  const outgoing = scenes[activeIndex];
  const nextIndex = (activeIndex + 1) % scenes.length;
  const incoming = scenes[nextIndex];
  const inImg = incoming.querySelector('img');

  gsap.set(outgoing, { zIndex: 1, autoAlpha: 1 });
  gsap.set(incoming, { zIndex: 3, autoAlpha: 1 });
  gsap.set(inImg, { scale: 1.06 });

  spot.progress = 0.001;
  updateSpotlight(incoming);

  programLabel.textContent = nextIndex === 0 ? 'Program 01 — Nocturne' : 'Program 02 — Matinee';
  btnLabel.textContent = nextIndex === 0 ? 'Reveal Matinee Program' : 'Return to Nocturne';

  const tl = gsap.timeline({
    onComplete() {
      setMask(incoming, 'none');
      halo.style.opacity = '0';
      gsap.set(incoming, { zIndex: 2 });
      gsap.set(outgoing, { zIndex: 1, autoAlpha: 0 });
      activeIndex = nextIndex;
      animating = false;
    },
  });

  tl.to(
    spot,
    {
      progress: 1,
      duration: DURATION,
      ease: EASE,
      onUpdate: () => updateSpotlight(incoming),
    },
    0
  ).to(
    inImg,
    {
      scale: 1,
      duration: DURATION,
      ease: 'power2.out',
    },
    0
  );
}

trigger.addEventListener('click', expandSpotlight);
