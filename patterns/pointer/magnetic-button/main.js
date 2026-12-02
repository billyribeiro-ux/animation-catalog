/**
 * Magnetic button: inside a radius around its resting centre the button leans toward the
 * pointer, its label leans a little further, and both spring home when the pointer leaves.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STRENGTH = 0.4; // share of the pointer's offset from the centre that the button follows
const INNER = 0.5; // extra share for the label, relative to the button's own move
const RADIUS = 420; // px from the button's centre at which the pull reaches zero
const CORE = 0.4; // share of RADIUS inside which the pull is at full strength
const FOLLOW = 0.45; // seconds the button takes to catch up with the pointer
const FOLLOW_EASE = 'power3.out';
const SPRING = { duration: 1.1, ease: 'elastic.out(1, 0.45)' }; // the way home on leave
// ---------------------------------------------------------------------------------------------

const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const button = document.querySelector('[data-magnetic]');
const label = button.querySelector('[data-magnetic-inner]');

if (finePointer && !reducedMotion) {
  const clamp01 = gsap.utils.clamp(0, 1);
  // The eased followers live only while the pointer is inside the radius.
  let follow = null;

  // The resting centre: the element's current box minus however far it has been pulled.
  const restCenter = () => {
    const box = button.getBoundingClientRect();
    return {
      x: box.left + box.width / 2 - Number(gsap.getProperty(button, 'x')),
      y: box.top + box.height / 2 - Number(gsap.getProperty(button, 'y')),
    };
  };

  const grab = () => {
    const to = (target, axis) => gsap.quickTo(target, axis, { duration: FOLLOW, ease: FOLLOW_EASE });
    follow = {
      x: to(button, 'x'),
      y: to(button, 'y'),
      innerX: to(label, 'x'),
      innerY: to(label, 'y'),
    };
  };

  const release = () => {
    if (!follow) return;
    Object.values(follow).forEach((fn) => fn.tween.kill());
    follow = null;
    gsap.to(button, { x: 0, y: 0, ...SPRING, overwrite: 'auto' });
    gsap.to(label, { x: 0, y: 0, ...SPRING, overwrite: 'auto' });
  };

  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return;
      const center = restCenter();
      const dx = event.clientX - center.x;
      const dy = event.clientY - center.y;
      const distance = Math.hypot(dx, dy);
      if (distance > RADIUS) return release();
      if (!follow) grab();

      // Full strength inside the core, easing to nothing at the edge of the radius.
      const edge = clamp01((1 - distance / RADIUS) / (1 - CORE));
      const reach = edge * edge * (3 - 2 * edge);
      follow.x(dx * STRENGTH * reach);
      follow.y(dy * STRENGTH * reach);
      follow.innerX(dx * STRENGTH * INNER * reach);
      follow.innerY(dy * STRENGTH * INNER * reach);
    },
    { passive: true },
  );

  // Leaving the window sends no further move; spring home then too.
  window.addEventListener('pointerout', (event) => {
    if (!event.relatedTarget) release();
  });
}
