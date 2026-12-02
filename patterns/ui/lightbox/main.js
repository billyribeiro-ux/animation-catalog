/**
 * Lightbox with a shared-element zoom. The large image is laid out at its final size; it starts
 * exactly on the clicked thumbnail's rectangle (x, y, scale) and travels to rest while the scrim
 * darkens. Closing measures the thumbnail again and travels back into it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ZOOM = 0.75; // seconds for the image to travel between its thumbnail and the full view
const EASE = 'power3.inOut'; // travel curve
const CAPTIONS = 0.45; // seconds for the caption and the close button to arrive
const CAPTIONS_AT = 0.55; // share of the travel after which they begin
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
const lightbox = document.querySelector('[data-lightbox]');
const scrim = lightbox.querySelector('[data-scrim]');
const big = lightbox.querySelector('[data-big]');
const caption = lightbox.querySelector('[data-caption]');
const closeButton = lightbox.querySelector('[data-close]');
const page = document.querySelector('[data-page]');

// Under reduced motion every move takes no time, so the lightbox still opens and closes.
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds = (value) => (reduced ? 0 : value);

let isOpen = false;
let tile = null;

function open(button) {
  if (isOpen) return;
  isOpen = true;
  tile = button;
  const thumb = button.querySelector('img');
  const from = thumb.getBoundingClientRect();

  big.src = thumb.src;
  big.alt = thumb.alt;
  caption.querySelector('b').textContent = button.dataset.title;
  caption.querySelector('span').textContent = button.dataset.meta;
  gsap.set(lightbox, { visibility: 'visible' });
  gsap.set(big, { transformOrigin: '0 0' });
  const to = big.getBoundingClientRect(); // the full view, at rest
  const ratio = from.width / to.width; // both share one aspect ratio, so a single scale serves

  root.style.overflow = 'hidden';
  page.inert = true;

  gsap
    .timeline({ onComplete: () => closeButton.focus({ preventScroll: true }) })
    .to(scrim, { opacity: 1, duration: seconds(ZOOM * 0.7), ease: 'power2.out' }, 0)
    .fromTo(
      big,
      { x: from.left - to.left, y: from.top - to.top, scale: ratio },
      { x: 0, y: 0, scale: 1, duration: seconds(ZOOM), ease: EASE },
      0,
    )
    .fromTo(
      [caption, closeButton],
      { autoAlpha: 0, y: 10 },
      { autoAlpha: 1, y: 0, duration: seconds(CAPTIONS), ease: 'power3.out' },
      seconds(ZOOM * CAPTIONS_AT),
    );
}

function close() {
  if (!isOpen) return;
  isOpen = false;
  const to = tile.querySelector('img').getBoundingClientRect(); // measured again: the page may have scrolled
  const base = big.getBoundingClientRect(); // the full view, at rest

  gsap
    .timeline({
      onComplete: () => {
        gsap.set([lightbox, big, caption, closeButton], { clearProps: 'all' });
        root.style.overflow = '';
        page.inert = false;
        tile.focus({ preventScroll: true });
      },
    })
    .to([caption, closeButton], { autoAlpha: 0, y: 10, duration: seconds(0.25), ease: 'power2.in' }, 0)
    .to(scrim, { opacity: 0, duration: seconds(ZOOM), ease: 'power2.inOut' }, 0.05)
    .to(
      big,
      { x: to.left - base.left, y: to.top - base.top, scale: to.width / base.width, duration: seconds(ZOOM), ease: EASE },
      0.05,
    );
}

document.querySelectorAll('[data-tile]').forEach((button) => button.addEventListener('click', () => open(button)));
closeButton.addEventListener('click', close);
scrim.addEventListener('click', close);
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') close();
});
