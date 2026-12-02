/**
 * Shine sweep button: hovering sends a skewed specular light band and synchronized top-edge
 * rim glint sweeping across the clipped metallic button surface, echoed softly across the
 * titanium card preview beside it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_DURATION = 2.6; // seconds for the diagonal shine ribbon to cross the button
const REPEAT_DELAY = 0.35; // pause between sweeps while the pointer stays hovered
const SHEEN_ANGLE = -24; // skew angle in degrees for the specular light beam
const LIFT_PX = 3; // subtle elevation on hover
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-shine-btn]');
const beam = document.querySelector('[data-beam]');
const rim = document.querySelector('[data-rim]');
const cardSheen = document.querySelector('[data-card-sheen]');
const card = document.querySelector('.metal-card');

let sweepTl = null;

function resetBeams() {
  gsap.set(beam, { x: -180, skewX: SHEEN_ANGLE, opacity: 0 });
  gsap.set(rim, { x: -160, opacity: 0 });
  gsap.set(cardSheen, { x: -200, skewX: SHEEN_ANGLE, opacity: 0 });
}

resetBeams();

btn.addEventListener('pointerenter', () => {
  if (sweepTl) sweepTl.kill();
  const btnW = btn.offsetWidth || 410;
  const cardW = card.offsetWidth || 460;

  gsap.to(btn, {
    y: -LIFT_PX,
    borderColor: 'rgba(230, 240, 255, 0.55)',
    duration: 0.35,
    ease: 'power2.out',
  });

  sweepTl = gsap.timeline({ repeat: -1, repeatDelay: REPEAT_DELAY });
  sweepTl
    .fromTo(
      beam,
      { x: -110, opacity: 0.96, skewX: SHEEN_ANGLE },
      { x: btnW + 25, opacity: 0.96, skewX: SHEEN_ANGLE, duration: SWEEP_DURATION, ease: 'none' },
      0
    )
    .fromTo(
      rim,
      { x: -100, opacity: 1 },
      { x: btnW + 20, opacity: 1, duration: SWEEP_DURATION, ease: 'none' },
      0
    )
    .fromTo(
      cardSheen,
      { x: -140, opacity: 0.88, skewX: SHEEN_ANGLE },
      { x: cardW + 30, opacity: 0.88, skewX: SHEEN_ANGLE, duration: SWEEP_DURATION, ease: 'none' },
      0.08
    );
});

btn.addEventListener('pointerleave', () => {
  if (sweepTl) sweepTl.kill();
  gsap.to(btn, {
    y: 0,
    borderColor: 'rgba(214, 226, 255, 0.24)',
    duration: 0.35,
    ease: 'power2.out',
  });
  gsap.to([beam, rim, cardSheen], {
    opacity: 0,
    duration: 0.28,
    ease: 'power2.out',
    onComplete: resetBeams,
  });
});
