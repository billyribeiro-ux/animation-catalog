/**
 * Popover. The panel hangs from its anchor button. Opening unrolls it out of the anchor's
 * bottom edge: a clip-path inset shrinks from the top, the panel drops the last few pixels and
 * its options follow in a quick stagger. The clip is cleared at the end so the shadow shows.
 * Choosing an option, clicking outside or Escape tucks it back up into the anchor.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OPEN = 0.42; // seconds for the panel to unroll
const EXIT = 0.2; // seconds for it to tuck back
const DROP = 10; // pixels the panel drops as it opens
const STAGGER = 0.035; // seconds between options
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const anchor = document.querySelector('[data-anchor]');
const label = document.querySelector('[data-label]');
const pop = document.querySelector('[data-pop]');
const parts = gsap.utils.toArray(pop.children);
let open = false;
let tween = null;

function show() {
  open = true;
  anchor.setAttribute('aria-expanded', 'true');
  tween?.kill();
  tween = gsap
    .timeline()
    .fromTo(
      pop,
      { autoAlpha: 0, clipPath: 'inset(0% 0% 100% 0%)', y: -DROP },
      { autoAlpha: 1, clipPath: 'inset(0% 0% 0% 0%)', y: 0, duration: OPEN, ease: EASE, clearProps: 'clipPath' },
      0,
    )
    .fromTo(parts, { autoAlpha: 0, y: -8 }, { autoAlpha: 1, y: 0, duration: 0.32, ease: 'power2.out', stagger: STAGGER }, 0.07);
}

function hide() {
  open = false;
  anchor.setAttribute('aria-expanded', 'false');
  tween?.kill();
  tween = gsap.to(pop, { autoAlpha: 0, y: -DROP / 2, duration: EXIT, ease: 'power2.in' });
}

anchor.addEventListener('click', () => (open ? hide() : show()));
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') hide();
});
document.addEventListener('pointerdown', (event) => {
  if (open && !pop.contains(event.target) && !anchor.contains(event.target)) hide();
});

gsap.utils.toArray('[data-order]').forEach((item) =>
  item.addEventListener('click', () => {
    pop.querySelectorAll('[data-order]').forEach((other) => other.classList.toggle('is-selected', other === item));
    label.textContent = `Sort: ${item.dataset.order}`;
    hide();
  }),
);
gsap.utils.toArray('[data-density]').forEach((item) =>
  item.addEventListener('click', () => {
    pop.querySelectorAll('[data-density]').forEach((other) => other.classList.toggle('is-selected', other === item));
  }),
);
