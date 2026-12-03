/**
 * Portal Arch Expand.
 *
 * A centered architectural arch clip-path expands smoothly outward on scroll until the inner
 * studio photograph fills 100% of the viewport, while flanking editorial titles part outward
 * and a full-bleed caption surfaces at arrival.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the arch expansion lags behind scroll
const START_INSET_X = 33.5; // initial left/right arch inset (%)
const START_INSET_TOP = 9; // initial top arch inset (%)
const START_INSET_BOTTOM = 7; // initial bottom arch inset (%)
const START_RADIUS_PX = 340; // initial semicircular arch crown radius (px)
const START_PHOTO_SCALE = 1.18; // initial inner photograph zoom for subtle parallax depth
// ---------------------------------------------------------------------------------------------

const arch = document.querySelector('[data-arch]');
const photo = document.querySelector('[data-photo]');
const outline = document.querySelector('[data-outline]');
const flankLeft = document.querySelector('[data-flank-left]');
const flankRight = document.querySelector('[data-flank-right]');
const innerCaption = document.querySelector('[data-inner-caption]');
const topBar = document.querySelector('[data-topbar]');
const apertureEl = document.querySelector('[data-aperture]');

function render(progress) {
  const ease = progress * progress * (3 - 2 * progress);
  const inv = 1 - ease;

  const ix = START_INSET_X * inv;
  const it = START_INSET_TOP * inv;
  const ib = START_INSET_BOTTOM * inv;
  const rad = START_RADIUS_PX * Math.pow(inv, 1.25);

  arch.style.clipPath = `inset(${it.toFixed(2)}% ${ix.toFixed(2)}% ${ib.toFixed(2)}% ${ix.toFixed(2)}% round ${rad.toFixed(1)}px ${rad.toFixed(1)}px 0px 0px)`;

  const scale = 1 + (START_PHOTO_SCALE - 1) * inv;
  gsap.set(photo, { scale });

  // Outline ring expands and fades ahead of the portal opening.
  gsap.set(outline, {
    scale: 1.045 + ease * 0.45,
    opacity: Math.max(0, 1 - ease * 1.6),
  });

  // Flanking columns glide outward smoothly as the arch claims the viewport.
  const drift = ease * 110;
  const flankOpacity = Math.max(0, 1 - ease * 1.45);
  gsap.set(flankLeft, { x: -drift, opacity: flankOpacity });
  gsap.set(flankRight, { x: drift, opacity: flankOpacity });

  // Full-frame caption surfaces during the final third of the expansion.
  const capProgress = Math.max(0, Math.min(1, (progress - 0.62) / 0.32));
  gsap.set(innerCaption, {
    opacity: capProgress,
    y: (1 - capProgress) * 26,
  });

  // Adapt top bar ink once the dark photo reaches the top edge.
  const openPct = Math.round(33 + 67 * ease);
  apertureEl.textContent = `${openPct}%`;
  const onPhoto = progress > 0.72;
  topBar.style.color = onPhoto ? 'rgba(248, 244, 238, 0.85)' : '#6b5e51';
  apertureEl.style.color = onPhoto ? '#ffffff' : '#1c1814';
}

render(0);

const state = { progress: 0 };

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  state,
  {
    progress: 1,
    ease: 'none',
    onUpdate() {
      render(state.progress);
    },
  },
  0,
);
