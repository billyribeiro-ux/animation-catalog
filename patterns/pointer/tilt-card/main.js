/**
 * Tilt card: the cover leans in 3D as the pointer crosses it, the side under the cursor rising
 * toward the viewer, while a glare tracks the pointer across its surface and the layers that
 * float above the face slide against it. On leave it springs flat.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_TILT = 14; // degrees of lean at the card's edge
const FOLLOW = 0.5; // seconds the tilt takes to catch up with the pointer
const FOLLOW_EASE = 'power3.out';
const SPRING = { duration: 1.2, ease: 'elastic.out(1, 0.5)' }; // the way flat on leave
const LIFT = 1.035; // scale of the cover while hovered
// ---------------------------------------------------------------------------------------------

const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const card = document.querySelector('[data-tilt]');
const shadow = card.parentElement.querySelector('.shadow');

if (finePointer && !reducedMotion) {
  const clamp01 = gsap.utils.clamp(0, 1);
  // The eased followers live only while the pointer is over the card.
  let follow = null;
  let box = null;

  const grab = () => ({
    rotationX: gsap.quickTo(card, 'rotationX', { duration: FOLLOW, ease: FOLLOW_EASE }),
    rotationY: gsap.quickTo(card, 'rotationY', { duration: FOLLOW, ease: FOLLOW_EASE }),
  });

  const leave = () => {
    if (!follow) return;
    Object.values(follow).forEach((fn) => fn.tween.kill());
    follow = null;
    box = null;
    card.classList.remove('is-tilting');
    gsap.to(card, { rotationX: 0, rotationY: 0, scale: 1, ...SPRING, overwrite: 'auto' });
    gsap.to(shadow, { scale: 1, opacity: 1, duration: 0.6, ease: 'power2.out' });
  };

  card.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse' || follow) return;
    // Measured once per visit, while the card is flat: its own lean must not shift the box.
    box = card.getBoundingClientRect();
    follow = grab();
    card.classList.add('is-tilting');
    gsap.to(card, { scale: LIFT, duration: 0.4, ease: 'power2.out' });
    gsap.to(shadow, { scale: 1.12, opacity: 0.7, duration: 0.5, ease: 'power2.out' });
  });

  card.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse' || !follow) return;
      if (!box) box = card.getBoundingClientRect();
      const px = clamp01((event.clientX - box.left) / box.width);
      const py = clamp01((event.clientY - box.top) / box.height);
      // Positive rotation pushes a side away, so the side under the pointer gets the negative.
      follow.rotationX((0.5 - py) * 2 * MAX_TILT);
      follow.rotationY((0.5 - px) * 2 * MAX_TILT);
      card.style.setProperty('--px', `${px * 100}%`);
      card.style.setProperty('--py', `${py * 100}%`);
    },
    { passive: true },
  );

  card.addEventListener('pointerleave', leave);
  // Leaving the window sends no further move; spring flat then too.
  window.addEventListener('pointerout', (event) => {
    if (!event.relatedTarget) leave();
  });

  // The save button is a plain toggle; the tilt never gates it.
  const save = card.querySelector('.card__save');
  save.addEventListener('click', () => {
    save.setAttribute('aria-pressed', save.getAttribute('aria-pressed') !== 'true');
  });
}
