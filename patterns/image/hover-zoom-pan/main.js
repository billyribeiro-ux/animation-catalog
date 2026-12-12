/**
 * Hover zoom and pan. On hover a picture eases into a decisive zoom while panning so its
 * focal point (data-focus) stays where it is and everything around it grows away, then keeps
 * pushing in slowly for as long as the pointer rests. A corner readout ticks with the current
 * scale so the zoom is legible even in a still. On leave it settles back to rest.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ZOOM = 1.5; // scale reached on hover
const PUSH = 1.4; // extra zoom the slow push adds while the pointer rests
const ENTER = 0.65; // seconds the zoom-in takes
const PUSH_TIME = 2.2; // seconds the push keeps going before it would top out
const LEAVE = 0.9; // seconds the settle back takes
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

gsap.utils.toArray('.card').forEach((card) => {
  if (reduced) return;
  const picture = card.querySelector('img');
  const readout = card.querySelector('[data-zoom]');
  const [fx, fy] = (card.dataset.focus ?? '50 50').split(' ').map(Number);
  // Scaling about the centre would drag the focal point away; shift by exactly that much.
  const pan = (scale) => ({
    xPercent: (0.5 - fx / 100) * (scale - 1) * 100,
    yPercent: (0.5 - fy / 100) * (scale - 1) * 100,
  });
  const readScale = () => {
    if (readout) readout.textContent = `${gsap.getProperty(picture, 'scale').toFixed(2)}×`;
  };
  const push = gsap
    .timeline({ paused: true, onUpdate: readScale })
    .to(picture, { scale: ZOOM, ...pan(ZOOM), duration: ENTER, ease: EASE })
    .to(picture, { scale: ZOOM * PUSH, ...pan(ZOOM * PUSH), duration: PUSH_TIME, ease: 'power1.inOut' });

  card.addEventListener('pointerenter', () => push.timeScale(1).play());
  // Reverse from wherever the push has got to, stretched so the return always takes LEAVE.
  card.addEventListener('pointerleave', () => push.timeScale(push.duration() / LEAVE).reverse());
});
